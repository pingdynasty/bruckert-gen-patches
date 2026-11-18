#!/usr/bin/env python3
"""Native render and timing harness: each model through its Faust and its Gen route, on the host.

    tools/native-render [MODEL...] [options]

For each model and route (faust: the Faust program; gen: the Max gen~ export), the harness builds a small host
(tools/native/faust_host.cpp, gen_host.cpp) in single precision, as the OWL builds are, and

  1. renders fixed, deterministic inputs at 48 kHz with the given parameter values (the defaults by default):
     impulse (1 s), burst (100 ms of white noise, seed 1, then silence; 1 s) and sweep (an exponential sine
     sweep 20 Hz to 20 kHz at -6 dBFS over 2 s, then 0.5 s of silence). A model without audio inputs renders
     one signal, `none` (2 s of nothing in);
  2. reports, per route and signal, whether the output is finite and not silent (peak above -120 dBFS), with
     each output's peak and RMS;
  3. compares the two routes on the same input: the largest absolute difference on each output and that error
     in dB of the reference (gen) output's RMS, after an optional latency alignment (--align MAXLAG);
  4. times each route (the playable program: Faust `process`, the export as Max runs it) at a block size of 64
     (--block): ns per sample, % of real time at 48 kHz, and microseconds per block.

Noise. genlib's noise() is seeded from the clock. In the deterministic mode, the default whenever the Faust
program defines `det` (the port with its noises as extra inputs, see faust-gen-patches' AGENTS.md), the export's
noise() sites are served from fixed streams (faust-gen-patches' scripts/patch_export.py, read-only) and the same
streams (uniform in [-1, 1), seed 2) go to `det`: the comparison is sample by sample. Without `det`, or when
its inputs do not match the export's noise sites, the harness falls back to a statistical comparison: each
route renders its playable program with its own noise, and the agreement is the RMS ratio of each output in dB
(max_abs_err is then null). The mode is recorded in each row (`noise`: none, deterministic, statistical).

Adapted models (G1). A model whose patches/<model>/params.json has "outputs" (the routing of a port with more
than 2 outputs to the OWL's 2 audio channels, output parameters and gate outputs; scripts/prepare-patch.py) is
also rendered as the OWL program runs it: each route's outputs through that routing, as OwlProgram's GenPatch
does it (an audio channel: the sum of its outputs; an output parameter: each block's mean, divided by the "per"
parameter's value; a gate: high for a block whose maximum is over 0.5), and on the Faust route its adapted
`process` itself (its 2 audio outputs). Each row's `outputs` lists every routed output (a channel that sums
several outputs once, its `output` the list of them), and the program's
audio outputs ("process:left", "process:right") on the Faust row, with its peak over the signals and whether
it is silent on all of them; a silent one makes the row's status "silent". --faust-dir patches/<model>/faust
gives the Faust route the adapted program.

Compilation. Renders: -O2 -ffp-contract=off (reproducible, no fused multiply-add). Timing: -O3 -ffast-math, the
OwlProgram flags. Both: float, FAUSTFLOAT float, genlib with GENLIB_USE_FLOAT32 (t_sample float, as on ARM).

Sources (read only): the Faust programs in --faust-dir (default: dsp/ of the faust-gen-patches checkout,
$FAUST_GEN_PATCHES, else the loop's vendored copy when LOOP_ROOT is set) and the
exports in --gen-dir (default: its ref/export/), with the model's metadata (export name, inputs, noise sites,
extra renderer arguments) from its scripts/models/<model>.py. Build output: build/native/<model>/, each host
rebuilt unless its stamp (<host>.stamp) records the same build: its commands, source paths and their contents
(so a --faust-dir/--gen-dir run never reuses a host built from other sources).

Options:
  --routes faust,gen   routes to run (default both; the comparison needs both)
  --set NAME=VALUE     a parameter value (gen~ name), given to both routes; repeatable
  --signals LIST       impulse,burst,sweep (default all)
  --align MAXLAG       align the Faust render on the Gen render, searching lags up to MAXLAG samples (default 0)
  --block N            block size for rendering and timing (default 64)
  --reps N             timing repetitions, the minimum is kept (default 7)
  --no-bench           skip timing
  --write              merge the rows into results/native.json and regenerate results/native.md
  --json               print the rows as JSON (default: a short summary)
"""
import argparse, datetime, glob, hashlib, importlib.util, json, os, platform, re, shutil, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import results  # noqa: E402

# The faust-gen-patches checkout (the sources): $FAUST_GEN_PATCHES, else the loop's vendored copy
# ($LOOP_ROOT/vendor/faust-gen-patches) when LOOP_ROOT is set, else none (main() says what to set).
VENDOR = os.environ.get("FAUST_GEN_PATCHES") or (
    os.path.join(os.environ["LOOP_ROOT"], "vendor", "faust-gen-patches") if os.environ.get("LOOP_ROOT") else "")
SR = 48000
SILENT_DB = -120.0
CXX = os.environ.get("CXX", "c++")
CC = os.environ.get("CC", "cc")
FAUST = os.environ.get("FAUST", "faust")
RENDER_FLAGS = ["-std=c++17", "-O2", "-ffp-contract=off"]
BENCH_FLAGS = ["-std=c++17", "-O3", "-ffast-math"]
SIGNALS = ("impulse", "burst", "sweep")


# ------------------------------------------------------------------ inputs

def make_signal(kind, ch):
    """(frames, ch) float32: the fixed test inputs."""
    if kind == "none":
        return np.zeros((2 * SR, ch), np.float32)
    if kind == "impulse":
        x = np.zeros((SR, ch))
        x[0, :] = 1.0
    elif kind == "burst":
        x = np.zeros((SR, ch))
        n = SR // 10
        x[:n] = np.random.default_rng(1).uniform(-0.5, 0.5, (n, ch))
    elif kind == "sweep":
        n, f0, f1 = 2 * SR, 20.0, 20000.0
        t = np.arange(n) / SR
        k = np.log(f1 / f0)
        s = 0.5 * np.sin(2 * np.pi * f0 * (n / SR) / k * (np.exp(t * k / (n / SR)) - 1))
        x = np.zeros((n + SR // 2, ch))
        x[:n] = s[:, None]
    else:
        raise ValueError(kind)
    return x.astype(np.float32)


def make_noise(frames, ch):
    return np.random.default_rng(2).uniform(-1.0, 1.0, (frames, ch)).astype(np.float32)


# ------------------------------------------------------------------ builds

def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode:
        raise RuntimeError(f"failed ({r.returncode}): {' '.join(cmd)}\n{r.stderr[-3000:]}")
    return r.stdout


def build_key(cmds, deps):
    """A key of a build: its commands (with the source paths in them) and the paths and contents of its inputs."""
    h = hashlib.sha256()
    h.update(json.dumps(cmds).encode())
    for d in deps:
        h.update(b"\0" + os.path.abspath(d).encode() + b"\0")
        if os.path.exists(d):
            with open(d, "rb") as f:
                h.update(hashlib.sha256(f.read()).digest())
        else:
            h.update(b"missing")
    return h.hexdigest()


def fresh(dst, key):
    """dst was built with this key (its stamp, dst.stamp, records it): a build from other sources is not reused."""
    st = dst + ".stamp"
    return os.path.exists(dst) and os.path.exists(st) and open(st).read().strip() == key


def stamp(dst, key):
    with open(dst + ".stamp", "w") as f:
        f.write(key + "\n")


_FAUST_VERSION = []


def faust_version():
    if not _FAUST_VERSION:
        _FAUST_VERSION.append(subprocess.run([FAUST, "--version"], capture_output=True, text=True).stdout.split("\n")[0])
    return _FAUST_VERSION[0]


def load_model(name):
    p = os.path.join(VENDOR, "scripts", "models", name + ".py")
    if not os.path.exists(p):
        raise SystemExit(f"native-render: no model metadata {p}")
    spec = importlib.util.spec_from_file_location("model_" + name.replace("-", "_"), p)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.MODEL


class Builder:
    def __init__(self, model, faust_dir, gen_dir):
        self.m = model
        self.name = model["name"]
        self.faust_dir, self.gen_dir = faust_dir, gen_dir
        self.dsp = os.path.join(faust_dir, self.name + ".dsp")
        self.export = os.path.join(gen_dir, model["export"] + ".cpp")
        gd = os.path.join(gen_dir, "gen_dsp")
        self.gen_dsp = gd if os.path.isdir(gd) else os.path.join(VENDOR, "ref", "export", "gen_dsp")
        self.out = os.path.join(ROOT, "build", "native", self.name)
        os.makedirs(self.out, exist_ok=True)

    def faust(self, defn, flags, tag):
        cpp = os.path.join(self.out, f"faust-{tag}.cpp")
        exe = os.path.join(self.out, f"faust-{tag}")
        arch = os.path.join(HERE, "faust_host.cpp")
        deps = [self.dsp, arch, os.path.join(HERE, "host_common.h")]
        # the libraries next to the program (patches/<model>/faust/*.lib) are part of it
        deps += sorted(glob.glob(os.path.join(self.faust_dir, "*.lib")))
        deps += sorted(glob.glob(os.path.join(VENDOR, "dsp", "*.lib")))
        # faust searches the last -I first: the program's own libraries before the vendored ones
        # -t 0: no compile timeout (faust stops at 120 s by default; ufo takes about 4 minutes)
        cmd = [FAUST, "-lang", "cpp", "-single", "-t", "0", "-a", arch, "-I", VENDOR + "/dsp", "-I", self.faust_dir]
        if defn != "process":
            cmd += ["-pn", defn]
        cmd += [self.dsp, "-o", cpp]
        key = build_key([cmd, [CXX] + flags, faust_version()], deps)
        if not fresh(exe, key):
            run(cmd)
            inc = run([FAUST, "--includedir"]).strip()
            run([CXX] + flags + ["-I", HERE, "-I", inc, cpp, "-o", exe])
            stamp(exe, key)
        return exe

    def genlib(self, flags, tag):
        """genlib.cpp in single precision, and the JSON helpers it links against (C)."""
        objs = []
        for src in ("genlib.cpp", "json.c", "json_builder.c"):
            # shared by the models: one object per gen_dsp directory (an owl-gen-patches export may bring its own)
            gd = hashlib.sha256(os.path.abspath(self.gen_dsp).encode()).hexdigest()[:10]
            obj = os.path.join(ROOT, "build", "native", f"_{src.split('.')[0]}-{tag}-{gd}.o")
            path = os.path.join(self.gen_dsp, src)
            if src.endswith(".cpp"):
                cmd = [CXX] + flags + ["-DGENLIB_USE_FLOAT32", "-I", HERE, "-I", self.gen_dsp, "-c",
                                       os.path.join(HERE, "genlib_f32.cpp"), "-o", obj]
            else:
                cmd = [CC, "-O2", "-I", self.gen_dsp, "-c", path, "-o", obj]
            deps = [path, os.path.join(HERE, "genlib_f32.h")]
            if src.endswith(".cpp"):
                deps += [os.path.join(HERE, "genlib_f32.cpp"), os.path.join(self.gen_dsp, "genlib.h")]
            key = build_key([cmd], deps)
            if not fresh(obj, key):
                run(cmd)
                stamp(obj, key)
            objs.append(obj)
        return objs

    def gen(self, deterministic, flags, tag):
        src = os.path.join(self.out, f"gen-{tag}.cpp")
        exe = os.path.join(self.out, f"gen-{tag}")
        patcher = os.path.join(VENDOR, "scripts", "patch_export.py")
        deps = [self.export, os.path.splitext(self.export)[0] + ".h", patcher,
                os.path.join(HERE, "gen_host.cpp"), os.path.join(HERE, "host_common.h")]
        cmd = [sys.executable, patcher, self.export, src]
        if not deterministic:
            cmd.insert(2, "--buffers-only")
        objs = self.genlib(flags, tag)
        cxx = ([CXX] + flags + ["-DGENLIB_USE_FLOAT32", f"-DGEN_MODEL={self.m['export']}",
                                f'-DGEN_SRC="{src}"', "-I", HERE, "-I", os.path.join(VENDOR, "ref"),
                                "-I", self.gen_dir, "-I", self.gen_dsp, os.path.join(HERE, "gen_host.cpp")]
               + objs + ["-o", exe])
        key = build_key([cmd[1:], cxx], deps + objs)
        if not fresh(exe, key):
            run(cmd)
            run(cxx)
            stamp(exe, key)
        return exe


def has_det(dsp):
    return re.search(r"^\s*det\s*(\(|=)", open(dsp).read(), re.M) is not None


def host_list(exe):
    return json.loads(run([exe, "--list"]))


def render(exe, inp, frames, block, sets, extra=(), noise=None, tag="x"):
    d = os.path.dirname(exe)
    pin = os.path.join(d, f"{tag}.in.f32")
    pout = os.path.join(d, f"{tag}.out.f32")
    cmd = [exe, "--sr", str(SR), "--vs", str(block), "-n", str(frames), "--out", pout] + list(extra)
    if inp is not None and inp.shape[1]:
        np.ascontiguousarray(inp, np.float32).tofile(pin)
        cmd += ["--in", pin]
    if noise is not None:
        pn = os.path.join(d, f"{tag}.noise.f32")
        np.ascontiguousarray(noise, np.float32).tofile(pn)
        cmd += ["--noise", pn]
    for k, v in sets.items():
        cmd += ["--set", f"{k}={v}"]
    run(cmd)
    return np.fromfile(pout, np.float32).reshape(frames, -1).astype(np.float64)


def bench(exe, inp, block, sets, reps, extra=()):
    d = os.path.dirname(exe)
    cmd = [exe, "--sr", str(SR), "--vs", str(block), "-n", str(SR), "--bench", str(reps)] + list(extra)
    if inp is not None and inp.shape[1]:
        p = os.path.join(d, "bench.in.f32")
        np.ascontiguousarray(inp, np.float32).tofile(p)
        cmd += ["--in", p]
    for k, v in sets.items():
        cmd += ["--set", f"{k}={v}"]
    b = json.loads(run(cmd))
    ns = b["ns_per_frame_min"]
    us_block = ns * block / 1000.0
    budget = block / SR * 1e6
    return dict(flags=" ".join(BENCH_FLAGS[1:]), block=block, reps=reps, frames=b["frames"],
                ns_per_sample=round(ns, 2), rt_pct=round(ns * SR / 1e9 * 100, 3),
                us_per_block=round(us_block, 3), block_budget_us=round(budget, 3),
                block_pct=round(us_block / budget * 100, 3))


# ------------------------------------------------------------------ metrics

def db(x):
    return round(20 * np.log10(x), 2) if x > 0 else None


def levels(y):
    bad = ~np.isfinite(y).all(axis=1)
    finite = not bool(bad.any())
    z = np.where(np.isfinite(y), y, 0.0)
    peak = [float(np.max(np.abs(z[:, c]))) for c in range(y.shape[1])]
    rms = [float(np.sqrt(np.mean(z[:, c] ** 2))) for c in range(y.shape[1])]
    silent = all(p <= 10 ** (SILENT_DB / 20) for p in peak)
    return dict(finite=finite, first_nonfinite=None if finite else int(np.argmax(bad)), silent=silent, peak=[round(p, 9) for p in peak], rms=[round(r, 9) for r in rms])


def best_lag(a, b, maxlag):
    """The lag L (|L| <= maxlag) that best aligns b[n + L] on a[n], from the cross-correlation of the channel sums."""
    x, y = a.sum(axis=1), b.sum(axis=1)
    n = 1 << int(np.ceil(np.log2(len(x) + len(y))))
    c = np.fft.irfft(np.fft.rfft(y, n) * np.conj(np.fft.rfft(x, n)), n)
    lags = np.r_[np.arange(0, maxlag + 1), np.arange(-maxlag, 0)]
    vals = np.r_[c[:maxlag + 1], c[n - maxlag:]] if maxlag else c[:1]
    return int(lags[int(np.argmax(vals))]) if maxlag else 0


def shift(b, lag):
    if lag == 0:
        return b
    out = np.zeros_like(b)
    if lag > 0:
        out[:-lag] = b[lag:]
    else:
        out[-lag:] = b[:lag]
    return out


def agree_det(ref, fau, maxlag):
    if not (np.isfinite(ref).all() and np.isfinite(fau).all()):
        return dict(lag=0, max_abs_err=None, err_db_rms=None)
    lag = best_lag(ref, fau, maxlag) if maxlag else 0
    f = shift(fau, lag)
    errs, dbs = [], []
    for c in range(ref.shape[1]):
        e = float(np.max(np.abs(ref[:, c] - f[:, c])))
        r = float(np.sqrt(np.mean(ref[:, c] ** 2)))
        errs.append(e)
        dbs.append(round(20 * np.log10(e / r), 2) if e > 0 and r > 0 else (None if e == 0 else 0.0))
    return dict(lag=lag, max_abs_err=[float(f"{e:.6g}") for e in errs], err_db_rms=dbs)


def agree_stat(ref, fau):
    out = []
    for c in range(ref.shape[1]):
        r = float(np.sqrt(np.mean(ref[:, c] ** 2)))
        s = float(np.sqrt(np.mean(fau[:, c] ** 2)))
        out.append(round(20 * np.log10(s / r), 2) if r > 0 and s > 0 else None)
    return dict(lag=0, max_abs_err=None, err_db_rms=None, rms_ratio_db=out)


def worst(vals):
    v = [x for x in vals if x is not None]
    return max(v) if v else None


# ------------------------------------------------------------------ the run

def tool_versions():
    def first(cmd):
        try:
            return subprocess.run(cmd, capture_output=True, text=True).stdout.splitlines()[0].strip()
        except (OSError, IndexError):
            return None
    return dict(faust=first([FAUST, "--version"]), cxx=first([CXX, "--version"]),
                python=platform.python_version(), numpy=np.__version__)


def host_info():
    cpu = None
    if sys.platform == "darwin":
        cpu = subprocess.run(["sysctl", "-n", "machdep.cpu.brand_string"], capture_output=True, text=True).stdout.strip()
    elif os.path.exists("/proc/cpuinfo"):
        m = re.search(r"model name\s*:\s*(.*)", open("/proc/cpuinfo").read())
        cpu = m.group(1).strip() if m else None
    return dict(os=f"{platform.system()} {platform.release()}", machine=platform.machine(), cpu=cpu or None)


def git_commit(path):
    r = subprocess.run(["git", "-C", path, "rev-parse", "--short", "HEAD"], capture_output=True, text=True)
    return r.stdout.strip() or None


def routing(name):
    p = os.path.join(ROOT, "patches", name, "params.json")
    return json.load(open(p)).get("outputs") if os.path.exists(p) else None


def adapted(y, outs, block, per):
    """Each routed output as the OWL program gives it: [(to, signal)] (a parameter or gate: one value per block)."""
    nb = len(y) // block
    out = []
    # an audio channel that sums several outputs (delays-delays) is one entry, its "output" the list of them
    summed = {to: [o["output"] for o in outs if o["to"] == to] for to in ("left", "right")}
    summed = {to: ks for to, ks in summed.items() if len(ks) > 1}
    for o in outs:
        x = np.where(np.isfinite(y[:, o["output"] - 1]), y[:, o["output"] - 1], 0.0)
        to = o["to"]
        if to in summed:
            if o["output"] == summed[to][0]:
                z = y[:, [k - 1 for k in summed[to]]]
                out.append((summed[to], to, np.where(np.isfinite(z), z, 0.0).sum(axis=1)))
            continue
        if to in ("left", "right"):
            v = x
        else:
            blocks = x[:nb * block].reshape(nb, block)
            if to in ("F", "G", "H"):
                v = blocks.mean(axis=1)
                if o.get("per"):
                    v = v / per[o["per"]] if per[o["per"]] else v * 0
                if o.get("bipolar"):
                    v = (v + 1) / 2
            else:
                v = (blocks.max(axis=1) > 0.5).astype(np.float64)
        out.append((o["output"], to, v))
    return out


def output_levels(per_signal):
    """[(output, to, signal)] per signal -> the rows' `outputs`: peak over the signals, silent on all."""
    rows = {}
    for sig in per_signal:
        for o, to, v in sig:
            pk = float(np.max(np.abs(v))) if len(v) else 0.0
            key = (tuple(o) if isinstance(o, list) else o, to)
            r = rows.setdefault(key, dict(output=o, to=to, peak=0.0))
            r["peak"] = max(r["peak"], pk)
    for r in rows.values():
        r["silent"] = r["peak"] <= 10 ** (SILENT_DB / 20)
        r["peak"] = round(r["peak"], 9)
    first = lambda k: k[0][0] if isinstance(k[0], tuple) else k[0]  # noqa: E731
    return [rows[k] for k in sorted(rows, key=lambda k: (first(k), k[1]))]


def run_model(name, args):
    m = load_model(name)
    b = Builder(m, args.faust_dir, args.gen_dir)
    routes = args.routes
    nin, sites = m["inputs"], list(m.get("sites", []))
    nnoise = sum(sites)
    ref_args = list(m.get("ref_args", []))
    # --buffer NAME=FILE is faust-gen-patches' gen_ref option for a Buffer the export reads undeclared; gen_host
    # has none: an owl-gen-patches export declares its buffer content itself (delays-delays' buf_taps, D47)
    while "--buffer" in ref_args:
        i = ref_args.index("--buffer")
        del ref_args[i:i + 2]
    sigs = ["none"] if nin == 0 else args.signals
    sets = dict(args.set)

    # noise mode
    mode = "none" if nnoise == 0 else "deterministic"
    exes = {}
    if "faust" in routes:
        defn = "det" if has_det(b.dsp) else "process"
        exes["faust"] = b.faust(defn, RENDER_FLAGS, "render")
        fl = host_list(exes["faust"])
        if nnoise and (defn != "det" or fl["inputs"] != nin + nnoise):
            mode = "statistical"
            exes["faust"] = b.faust("process", RENDER_FLAGS, "render-process")
    if "gen" in routes:
        exes["gen"] = b.gen(mode != "statistical", RENDER_FLAGS, "render")
        gl = host_list(exes["gen"])
        if gl["inputs"] != nin:
            raise RuntimeError(f"{name}: the export has {gl['inputs']} inputs, the model metadata {nin}")
        if mode == "deterministic" and gl["noise_sites"] != len(sites):
            mode = "statistical"
            exes["gen"] = b.gen(False, RENDER_FLAGS, "render-run")
            if "faust" in exes:
                exes["faust"] = b.faust("process", RENDER_FLAGS, "render-process")

    per = {r: [] for r in routes}
    renders = {r: {} for r in routes}
    for s in sigs:
        x = make_signal(s, nin)
        frames = len(x)
        noise = make_noise(frames, nnoise) if nnoise and mode == "deterministic" else None
        for r in routes:
            if r == "faust":
                inp = np.concatenate([x, noise], axis=1) if noise is not None else x
                y = render(exes[r], inp, frames, args.block, sets, tag=f"{r}-{s}")
            else:
                extra = ref_args + (["--sites", ",".join(map(str, sites))] if noise is not None else [])
                y = render(exes[r], x, frames, args.block, sets, extra=extra, noise=noise, tag=f"{r}-{s}")
            renders[r][s] = y
            per[r].append(dict(name=s, frames=frames, **levels(y)))

    # G1: the routed outputs, and the Faust route's adapted process
    outs = routing(name)
    routed = {}
    if outs:
        lists = [host_list(exes[r]) for r in routes]
        defaults = {q["name"]: q["default"] for lst in lists for q in lst["params"]}
        divisors = {o["per"]: sets.get(o["per"], defaults[o["per"]]) for o in outs if o.get("per")}
        for r in routes:
            routed[r] = output_levels([adapted(renders[r][s], outs, args.block, divisors) for s in sigs])
        if "faust" in routes:
            exe = b.faust("process", RENDER_FLAGS, "render-process")
            ys = [render(exe, make_signal(s, nin), len(make_signal(s, nin)), args.block, sets, tag=f"process-{s}")
                  for s in sigs]
            routed["faust"] += output_levels([[(i + 1, "process:" + ("left", "right")[i], y[:, i])
                                               for i in range(min(2, y.shape[1]))] for y in ys])
            for y, s in zip(ys, sigs):
                if not np.isfinite(y).all():
                    raise RuntimeError(f"{name}: the adapted Faust process is not finite on {s}")

    agreement = None
    if len(routes) == 2:
        sig_rows = []
        for s in sigs:
            ref, fau = renders["gen"][s], renders["faust"][s]
            a = agree_det(ref, fau, args.align) if mode != "statistical" else agree_stat(ref, fau)
            sig_rows.append(dict(name=s, **a))
        if mode != "statistical":
            agreement = dict(reference="gen", mode="sample", align_max=args.align,
                             lag=sig_rows[0]["lag"],
                             max_abs_err=worst(e for r in sig_rows for e in r["max_abs_err"] or [None]),
                             err_db_rms=worst(e for r in sig_rows for e in r["err_db_rms"] or [None]),
                             comparable=all(r["max_abs_err"] is not None for r in sig_rows),
                             signals=sig_rows)
        else:
            ratios = [abs(e) for r in sig_rows for e in r["rms_ratio_db"] if e is not None]
            agreement = dict(reference="gen", mode="statistical", align_max=0, lag=0, max_abs_err=None,
                             err_db_rms=None, comparable=bool(ratios), rms_ratio_db=max(ratios) if ratios else None, signals=sig_rows)

    cpu = {}
    if not args.no_bench:
        bx = make_signal(sigs[-1], nin)
        for r in routes:
            if r == "faust":
                exe = b.faust("process", BENCH_FLAGS, "bench")
                cpu[r] = bench(exe, bx, args.block, sets, args.reps)
            else:
                exe = b.gen(False, BENCH_FLAGS, "bench")
                cpu[r] = bench(exe, bx, args.block, sets, args.reps, extra=ref_args)

    date = datetime.date.today().isoformat()
    tools, host = tool_versions(), host_info()
    vcommit = git_commit(VENDOR)
    rows = []
    for r in routes:
        notes = [f"not finite from frame {p['first_nonfinite']} of {p['name']}" for p in per[r] if not p["finite"]]
        src = b.dsp if r == "faust" else b.export
        finite = all(p["finite"] for p in per[r])
        silent = all(p["silent"] for p in per[r])
        rel = os.path.relpath(src, VENDOR) if src.startswith(VENDOR + os.sep) else os.path.relpath(src, ROOT)
        rows.append(dict(
            model=name, route=r, date=date, host=host, tools=tools,
            source=dict(path=rel, repo="faust-gen-patches" if src.startswith(VENDOR + os.sep) else "owl-gen-patches",
                        commit=vcommit if src.startswith(VENDOR + os.sep) else git_commit(ROOT)),
            sr=SR, precision="float32", block=args.block, params=sets, noise=mode,
            signals=per[r], finite=finite, silent=silent,
            peak_db=db(max(max(p["peak"]) for p in per[r])), rms_db=db(max(max(p["rms"]) for p in per[r])),
            agreement=agreement, cpu=cpu.get(r),
            status="ok" if finite and not silent else ("not-finite" if not finite else "silent")))
        if r in routed:
            rows[-1]["outputs"] = routed[r]
            quiet = [f"{o['to']} (out{'+'.join(map(str, o['output'])) if isinstance(o['output'], list) else o['output']})"
                     for o in routed[r] if o["silent"]]
            if quiet:
                notes.append("silent routed outputs: " + ", ".join(quiet))
                if rows[-1]["status"] == "ok":
                    rows[-1]["status"] = "silent"
        if notes:
            rows[-1]["note"] = "; ".join(notes)
    return rows


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("models", nargs="*")
    ap.add_argument("--routes", default="faust,gen")
    ap.add_argument("--set", action="append", default=[], type=lambda s: (s.split("=", 1)[0], float(s.split("=", 1)[1])))
    ap.add_argument("--signals", default=",".join(SIGNALS))
    ap.add_argument("--align", type=int, default=0)
    ap.add_argument("--block", type=int, default=64)
    ap.add_argument("--reps", type=int, default=7)
    ap.add_argument("--no-bench", action="store_true")
    ap.add_argument("--write", action="store_true")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--faust-dir", default=os.path.join(VENDOR, "dsp"))
    ap.add_argument("--gen-dir", default=os.path.join(VENDOR, "ref", "export"))
    args = ap.parse_args()
    if not (VENDOR and os.path.isdir(os.path.join(VENDOR, "scripts", "models"))):
        ap.error("the faust-gen-patches sources are not found (%s): set FAUST_GEN_PATCHES to a checkout of "
                 "faust-gen-patches" % (VENDOR or "FAUST_GEN_PATCHES and LOOP_ROOT unset"))
    args.routes = [r for r in args.routes.split(",") if r]
    args.signals = [s for s in args.signals.split(",") if s]
    if not args.models:
        ap.error("give at least one model (e.g. curvature-shaper)")
    for r in args.routes:
        if r not in ("faust", "gen"):
            ap.error(f"unknown route {r}")
    for s in args.signals:
        if s not in SIGNALS:
            ap.error(f"unknown signal {s}")
    if shutil.which(FAUST) is None and "faust" in args.routes:
        ap.error("faust not found")
    rows = []
    for name in args.models:
        rows += run_model(name, args)
    if args.json:
        print(json.dumps(rows, indent=1))
    else:
        for r in rows:
            a = r["agreement"] or {}
            c = r["cpu"] or {}
            print(f"{r['model']:22} {r['route']:5} {r['status']:10} peak {r['peak_db']} dB  rms {r['rms_db']} dB  "
                  f"err {'exact' if a.get('max_abs_err') == 0 else a.get('err_db_rms')} dB re RMS (noise {r['noise']})  "
                  f"{c.get('ns_per_sample')} ns/sample {c.get('rt_pct')}% RT")
    if args.write:
        path = os.path.join(ROOT, "results", "native.json")
        results.merge_native(path, rows)
        results.write_md(path)
        print(f"wrote {os.path.relpath(path, ROOT)} and native.md")


if __name__ == "__main__":
    main()
