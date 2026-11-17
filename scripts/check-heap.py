#!/usr/bin/env python3
"""Estimate the heap each prepared model allocates at load, per route, and check it against the device RAM.

    scripts/check-heap.py [--write] [<model>...]
    scripts/check-heap.py --check


A patch's delay lines and tables are allocated on the heap when it loads, in the device's external RAM: 1M on
OWL1 (the Modular), 8M on OWL2 and OWL3 (OwlProgram Source/owl1.ld, owl2.ld, owl3.ld; docs/devices.md). The
patch.bin size limit (tools/owl-build) does not see it. For every model under patches/ (default) or those given:

- Faust route: `faust -inpl -mem` (the code generation of OwlProgram's faust.mk) on patches/<model>/faust/; with
  -mem, mydsp::create() allocates the object and each of its arrays through the memory manager
  (FaustSource/owl.cpp OwlMemoryManager, `new uint8_t[size]`), and mydsp::memoryInfo() lists every allocation
  with its size in bytes: their sum is the estimate (the object's size is the host's, 64-bit pointers).
  Static tables (`static float t[N]`, in the patch's RAM, not the heap) are counted apart.
- Gen route: the export's State object (its members: genlib's sizes on 32-bit ARM, below), plus what reset()
  allocates at 48 kHz: each `Delay.reset(name, d)` a ring of next_power_of_two(max(d, 2)) samples, each
  `Data.reset(name, s, c)` s * c samples (GenSource/genlib_ops.h, genlib.cpp), 4 bytes each (float32), a
  16-byte t_dsp_gen_data each, a SineData's 16384-sample cosine table, and the ParamInfo array.
  Requires nothing but the export.

The OwlProgram patch around them (parameters, buffers) adds a few KB; the measured memory of the Genius rows
(results/device-genius.json) less the idle patch's is the reference the estimates are compared with.

A route fails when its estimate exceeds a platform's RAM, unless the model's README.md or DESIGN.md records that
it is not offered there: a line with "not offered on OWL1" (or "on the Modular"; OWL2, OWL3 likewise). The
exit status is 1 then (0 when everything fits or is recorded). --write writes results/heap.json and regenerates
results/heap.md (tools/results.py). Standard library only; needs `faust` for the Faust route (skipped without).

Each row records `sources_sha256`, a hash of what its estimate is made from: this script, and the route's
sources (every file of patches/<model>/faust/, or the Gen export's .cpp and params.json). --check, the gate's
cheap check (no faust, under a second), compares results/heap.json with the sources instead of estimating:
every model has both rows and no other model is listed, each row's hash matches, each row's platforms follow
from its heap_bytes and the model's "not offered" lines today, and no route is over a platform's RAM. When it
fails, regenerate with the full run, `scripts/check-heap.py --write` (about 4 minutes, ufo's Faust compile).
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import results  # noqa: E402

SR = 48000
VS = 128  # the Genius block size; no export sizes a delay by it
RAM = {"OWL1": 1 << 20, "OWL2": 8 << 20, "OWL3": 8 << 20}
FAUST = os.environ.get("FAUST", "faust")
# genlib member sizes on 32-bit ARM (t_sample float32, long and pointers 4 bytes): GenSource/genlib_ops.h,
# genlib_common.h. CommonState: sr, vs, numins, numouts, 2 name pointers, numparams, params, parammap, api.
GEN_SIZES = {"CommonState": 40, "Delay": 28, "Data": 24, "DCBlock": 8, "Delta": 4, "Phasor": 4, "PlusEquals": 4,
             "MulEquals": 4, "Change": 4, "Sah": 8, "SineCycle": 12, "SineData": 20, "Noise": 4,
             "t_sample": 4, "t_param": 4, "float": 4, "int": 4, "long": 4, "bool": 4, "double": 8}
GEN_DATA_STRUCT = 16    # t_dsp_gen_data, one per Delay and Data (genlib.cpp)
GEN_PARAMINFO = 44      # ParamInfo (genlib_common.h)
SINEDATA = (1 << 14) * 4
INFO = re.compile(r'fManager->info\("([^"]+)",\s*dsp_memory_manager::(\w+),\s*(\d+),\s*(\d+)')
STATIC = re.compile(r'^\s*static\s+(float|int|double)\s+(\w+)\[(\d+)\];', re.M)
NOT_OFFERED = {"OWL1": re.compile(r"not offered on (?:OWL1|the Modular)", re.I),
               "OWL2": re.compile(r"not offered on OWL2", re.I),
               "OWL3": re.compile(r"not offered on OWL3", re.I)}


def models():
    pdir = os.path.join(ROOT, "patches")
    return sorted(m for m in os.listdir(pdir) if os.path.isfile(os.path.join(pdir, m, "params.json")))


def faust_heap(model, tmp):
    """{heap, largest, allocations, static} of the Faust route, or None without faust."""
    if not shutil.which(FAUST):
        return None
    src = os.path.join(ROOT, "patches", model, "faust")
    out = os.path.join(tmp, model + ".cpp")
    # the model's own faust options for its OWL builds (faust/faustflags, read by tools/owl-build too)
    ff = os.path.join(src, "faustflags")
    extra = open(ff).read().split() if os.path.exists(ff) else []
    r = subprocess.run([FAUST, "-t", "0", "-inpl", "-mem"] + extra + ["-I", src, os.path.join(src, model + ".dsp"), "-o", out],
                       capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit("check-heap: faust failed on %s:\n%s" % (model, r.stderr.strip()))
    code = open(out).read()
    allocs = [(m.group(1), int(m.group(4))) for m in INFO.finditer(code)]
    if not allocs:
        raise SystemExit("check-heap: %s: no memoryInfo() in the faust -mem output" % model)
    static = sum(int(m.group(3)) * (8 if m.group(1) == "double" else 4) for m in STATIC.finditer(code))
    big = max(allocs, key=lambda a: a[1])
    return {"heap_bytes": sum(b for _, b in allocs), "largest": {"name": big[0], "bytes": big[1]},
            "allocations": len(allocs), "static_bytes": static}


def _int_expr(expr, where):
    e = re.sub(r"\(\s*(?:int|long|t_sample|t_param)\s*\)", "", expr).strip()
    if not re.fullmatch(r"[\w\s.*+\-/()]+", e):
        raise SystemExit("check-heap: %s: cannot size %r" % (where, expr))
    try:
        v = eval(e, {"__builtins__": {}}, {"samplerate": SR, "__sr": SR, "vectorsize": VS, "__vs": VS})
    except Exception:
        raise SystemExit("check-heap: %s: cannot size %r" % (where, expr))
    return int(v)


def _npow2(n):
    p = 1
    while p < n:
        p <<= 1
    return p


def _args(s):
    """The comma-separated arguments of a call, s starting after its "(": [str], up to the closing ")"."""
    out, depth, cur = [], 0, ""
    for ch in s:
        if ch == "(":
            depth += 1
        elif ch == ")":
            if depth == 0:
                out.append(cur)
                return out
            depth -= 1
        elif ch == "," and depth == 0:
            out.append(cur)
            cur = ""
            continue
        cur += ch
    raise ValueError("unbalanced call")


def gen_heap(model):
    d = os.path.join(ROOT, "patches", model)
    gen = json.load(open(os.path.join(d, "params.json")))["gen"]
    cpp = open(os.path.join(d, "gen", gen + ".cpp")).read()
    where = "%s/gen/%s.cpp" % (model, gen)
    m = re.search(r"typedef struct State \{\n(.*?)\n\s*// re-initialize", cpp, re.S)
    if not m:
        raise SystemExit("check-heap: %s: no State struct" % where)
    state, types = 0, {}
    for line in m.group(1).splitlines():
        f = line.split()
        if len(f) < 2 or f[0].startswith("//"):
            continue
        if f[0] not in GEN_SIZES:
            raise SystemExit("check-heap: %s: State member of unknown size: %s" % (where, line.strip()))
        state += GEN_SIZES[f[0]]
        types[f[1].rstrip(";")] = f[0]
    allocs = [("State", state)]
    for c in re.finditer(r"\b(\w+)\.reset\(\"[^\"]*\",", cpp):
        name, kind = c.group(1), types.get(c.group(1))
        args = _args(cpp[c.end():])
        if kind == "Delay" and len(args) == 1:
            allocs.append((name, _npow2(max(_int_expr(args[0], where), 2)) * 4 + GEN_DATA_STRUCT))
        elif kind == "Data" and len(args) == 2:
            allocs.append((name, _int_expr(args[0], where) * _int_expr(args[1], where) * 4 + GEN_DATA_STRUCT))
        else:
            raise SystemExit("check-heap: %s: cannot size %s.reset(%s)" % (where, name, ", ".join(args)))
    allocs += [(n, SINEDATA) for n, t in types.items() if t == "SineData"]
    np_ = re.search(r"genlib_sysmem_newptr\((\d+) \* sizeof\(ParamInfo\)\)", cpp)
    if np_:
        allocs.append(("params", int(np_.group(1)) * GEN_PARAMINFO))
    big = max(allocs, key=lambda a: a[1])
    return {"heap_bytes": sum(b for _, b in allocs), "largest": {"name": big[0], "bytes": big[1]},
            "allocations": len(allocs), "static_bytes": None}


def sources_sha256(model, route):
    """The hash of what a route's estimate is made from (this script and the route's sources)."""
    d = os.path.join(ROOT, "patches", model)
    if route == "faust":
        files = [os.path.join(d, "faust", f) for f in sorted(os.listdir(os.path.join(d, "faust")))]
    else:
        gen = json.load(open(os.path.join(d, "params.json")))["gen"]
        files = [os.path.join(d, "gen", gen + ".cpp"), os.path.join(d, "params.json")]
    h = hashlib.sha256()
    for f in [os.path.abspath(__file__)] + files:
        if os.path.isfile(f):
            h.update(os.path.relpath(f, ROOT).encode() + b"\0")
            h.update(open(f, "rb").read())
            h.update(b"\0")
    return h.hexdigest()


def check(argv):
    """The cheap check of results/heap.json against the sources (--check); 0 if it is current and fits."""
    regen = "regenerate it with scripts/check-heap.py --write (the full run, about 4 minutes)"
    path = os.path.join(results.RESULTS, "heap.json")
    if not os.path.exists(path):
        print("check-heap: results/heap.json is missing; " + regen)
        return 1
    d = json.load(open(path))
    errs = []
    if d.get("ram_bytes") != RAM or d.get("sample_rate") != SR:
        errs.append("ram_bytes or sample_rate differ from this script's")
    rows = {(r["model"], r["route"]): r for r in d["rows"]}
    want = {(m, route) for m in models() for route in ("faust", "gen")}
    for k in sorted(want - set(rows)):
        errs.append("%s %s: no row" % k)
    for k in sorted(set(rows) - want):
        errs.append("%s %s: a row for a model that is not under patches/" % k)
    stale = []
    for k in sorted(want & set(rows)):
        r, (m, route) = rows[k], k
        if r.get("sources_sha256") != sources_sha256(m, route):
            stale.append("%s %s" % k)
            continue
        off = not_offered(m)
        for p in RAM:
            s = "not-offered" if off[p] else ("fits" if r["heap_bytes"] <= RAM[p] else "over")
            if r["platforms"][p] != s:
                errs.append("%s %s: %s is %s in heap.json, %s by the model's README/DESIGN today" % (
                    m, route, p, r["platforms"][p], s))
            elif s == "over":
                errs.append("%s %s: %d bytes, over the %s RAM of %d, and the model does not say it is not offered"
                            " there (\"not offered on %s\")" % (m, route, r["heap_bytes"], p, RAM[p],
                                                               "the Modular" if p == "OWL1" else p))
    if stale:
        errs.append("sources changed since the estimate (%s)" % ", ".join(stale))
    for e in errs:
        print("check-heap: FAIL", e)
    if errs:
        print("check-heap: results/heap.json is not current; " + regen)
        return 1
    print("check-heap: results/heap.json current (%d rows)" % len(rows))
    return 0


def not_offered(model):
    text = ""
    for f in ("README.md", "DESIGN.md"):
        p = os.path.join(ROOT, "patches", model, f)
        if os.path.exists(p):
            text += open(p).read()
    return {p: bool(rx.search(text)) for p, rx in NOT_OFFERED.items()}


def genius():
    """{(model, route): measured memory_bytes} and the idle patch's, from results/device-genius.json."""
    p = os.path.join(results.RESULTS, "device-genius.json")
    meas, idle = {}, None
    if os.path.exists(p):
        for r in json.load(open(p))["rows"]:
            if r["status"] != "ok" or r["memory_bytes"] is None:
                continue
            if r["route"] == "idle":
                idle = r["memory_bytes"]
            else:
                meas[(r["model"], r["route"])] = r["memory_bytes"]
    return meas, idle


def rows_for(names):
    meas, idle = genius()
    rows = []
    with tempfile.TemporaryDirectory() as tmp:
        for m in names:
            off = not_offered(m)
            for route, est in (("faust", faust_heap(m, tmp)), ("gen", gen_heap(m))):
                if est is None:
                    print("check-heap: %s faust: skipped (no %s)" % (m, FAUST))
                    continue
                fit = {p: ("not-offered" if off[p] else ("fits" if est["heap_bytes"] <= RAM[p] else "over"))
                       for p in RAM}
                g = meas.get((m, route))
                rows.append(dict(model=m, route=route, **est, platforms=fit,
                                 sources_sha256=sources_sha256(m, route),
                                 genius_bytes=g, genius_idle_bytes=idle if g is not None else None,
                                 genius_ratio=(round(est["heap_bytes"] / (g - idle), 4)
                                               if g is not None and idle is not None and g > idle else None)))
    return rows


def main(argv):
    if "--check" in argv:
        return check(argv)
    write = "--write" in argv
    names = [a for a in argv if not a.startswith("--")] or models()
    rows = rows_for(names)
    bad = []
    for r in rows:
        over = [p for p, s in r["platforms"].items() if s == "over"]
        offered = [p for p, s in r["platforms"].items() if s == "not-offered"]
        g = ""
        if r["genius_bytes"] is not None:
            g = "; Genius measured %d (%d less idle), estimate %.2f%%" % (
                r["genius_bytes"], r["genius_bytes"] - r["genius_idle_bytes"], 100 * r["genius_ratio"])
        print("check-heap: %-20s %-5s %9d bytes (largest %s %d)%s%s%s" % (
            r["model"], r["route"], r["heap_bytes"], r["largest"]["name"], r["largest"]["bytes"],
            " OVER " + ",".join(over) if over else "",
            " (not offered on %s)" % ",".join(offered) if offered else "", g))
        bad += ["%s %s: %d bytes, over the %s RAM of %d" % (r["model"], r["route"], r["heap_bytes"], p, RAM[p])
                for p in over]
    if write:
        path = os.path.join(results.RESULTS, "heap.json")
        d = {"schema": "owl-gen-patches/heap/1", "generated_by": "scripts/check-heap.py", "sample_rate": SR,
             "ram_bytes": RAM, "rows": []}
        if os.path.exists(path) and names != models():
            d["rows"] = [r for r in json.load(open(path))["rows"] if r["model"] not in names]
        d["rows"] = sorted(d["rows"] + rows, key=lambda r: (r["model"], r["route"]))
        errs = results.validate(d, results.load_schema("heap"))
        if errs:
            raise SystemExit("check-heap: the rows do not match the schema:\n  " + "\n  ".join(errs[:20]))
        results.dump(path, d)
        print("write", os.path.relpath(path, ROOT), os.path.relpath(results.write_md(path), ROOT))
    for b in bad:
        print("check-heap: FAIL", b)
    if not bad:
        print("check-heap: ok (%d models)" % len(names))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
