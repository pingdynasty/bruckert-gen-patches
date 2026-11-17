#!/usr/bin/env python3
"""Check a model's stepped Gen parameters natively, through OwlProgram's own GenPatch (issue 0b92aa72).

    tools/native/check-steps.py <model>... [--json] [--ranges]

For each model with stepped parameters ("scale": "int", "steps": N in patches/<model>/params.json), builds
the Gen route natively with OwlProgram (`make native`, GEN=, with tools/native/steps/PatchRun.cpp as the
host program) and runs it: every gen~ parameter is read before and after the first block, and every stepped
parameter is swept over the 4096 positions of its 12-bit OWL parameter. Checks, for each stepped parameter:

  - every one of its N values is reached, each over an equal share of the travel (4096/N positions, give or
    take one), in order, and they are the values min + k (max - min) / (N - 1) of the export's range;
  - the Faust route's quantizer menu<N> (floor(v N), docs/decisions.md D26) selects the same entry at every
    position;
  - its default loads exactly: on the host (the first block) and at the position the firmware stores it,
    int(v * 4096) for the 0..1 default GenPatch sets.

With --ranges, also sweeps every continuous (not stepped) parameter of params.json and checks that the Gen
route reaches the range of the Faust route's slider (faust/<model>.dsp): the minimum at position 0, the value
of the taper at the last position (linear, or "scale": "log" as GenPatch's GEN_SCALE_LOG), and the value at
every position within 1e-4 of the taper's, so an export that clamps a parameter tighter than the Faust
port (poisson-cloud's occurrences, issue 98e8d8b8) fails. A model whose routes have different ranges by
design (the butterworths' smooth, D12) fails it too, so the gate does not run it on every model.

Prints one line per parameter (or JSON with --json) and exits 1 on any failure. Build output: build/steps/.
OwlProgram is $OWLPROGRAM, else the OwlProgram worktree next to this repo.
"""
import json
import math
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OWL = os.environ.get("OWLPROGRAM", os.path.join(os.path.dirname(ROOT), "OwlProgram"))
IDS = [c for c in "ABCDEFGH"] + [a + b for a in "ABCD" for b in "ABCDEFGH"]


def pid(owl_id):
    return IDS.index(owl_id)


def build(model, gen):
    out = os.path.join(ROOT, "build", "steps", model)
    tp = os.path.join(out, "testpatches")
    os.makedirs(tp, exist_ok=True)
    shutil.copyfile(os.path.join(HERE, "steps", "PatchRun.cpp"), os.path.join(tp, "PatchRun.cpp"))
    for h in ("DummyPatch.hpp", "fileio.h"):
        shutil.copyfile(os.path.join(OWL, "TestPatches", h), os.path.join(tp, h))
    log = os.path.join(out, "build.log")
    with open(log, "w") as f:
        r = subprocess.run(["make", "-s", "PLATFORM=OWL3", "PATCHSOURCE=" + os.path.join(ROOT, "patches", model, "gen"),
                            "BUILD=" + out, "GEN=" + gen, "TESTPATCHES=" + tp, "native"],
                           cwd=OWL, stdout=f, stderr=subprocess.STDOUT)
    if r.returncode != 0:
        sys.exit("check-steps: %s: the native build failed, see %s" % (model, log))
    return os.path.join(out, "Test", "patch")


# a Faust slider: label, default, min, max
WIDGET = re.compile(r'\b(?:hslider|vslider|nentry)\(\s*"([^"\[]*?)\s*(?:\[[^"]*)?"\s*,\s*([^,]+),\s*([^,]+),\s*([^,]+),')


def faust_ranges(model):
    dsp = open(os.path.join(ROOT, "patches", model, "faust", model + ".dsp")).read()
    out = {}
    for m in WIDGET.finditer(dsp):
        try:
            out[m.group(1)] = (float(m.group(3)), float(m.group(4)))
        except ValueError:
            pass
    return out


def check_range(model, p, values, faust):
    """The Gen route's value at each of the 4096 positions against the Faust slider's range and taper."""
    name = p["name"]
    if name not in faust:
        return {"model": model, "name": name, "owl": p["owl"], "ok": False,
                "errors": ["no Faust slider %s in faust/%s.dsp" % (name, model)]}
    lo, hi = faust[name]
    log = p.get("scale") == "log"
    errors = []
    if len(values) != 4096:
        errors.append("swept %d positions, not 4096" % len(values))
    else:
        want = [lo * math.exp(math.log(hi / lo) * n / 4096.0) if log else lo + (hi - lo) * n / 4096.0
                for n in range(4096)]
        bad = [n for n in range(4096) if abs(values[n] - want[n]) > 1e-4 * max(1.0, abs(want[n]))]
        if bad:
            n = bad[0]
            errors.append("%d positions off the Faust range %g .. %g (%s): at n = %d, %g instead of %g; "
                          "the Gen route spans %g .. %g" % (len(bad), lo, hi, "log" if log else "linear", n,
                                                           values[n], want[n], min(values), max(values)))
    return {"model": model, "name": name, "owl": p["owl"], "range": [lo, hi], "taper": "log" if log else "linear",
            "first": values[0] if values else None, "last": values[-1] if values else None,
            "ok": not errors, "errors": errors}


def check(model, ranges=False):
    params = json.load(open(os.path.join(ROOT, "patches", model, "params.json")))
    stepped = [p for p in params["parameters"] if p.get("scale") == "int"]
    continuous = [p for p in params["parameters"] if p.get("scale") != "int"] if ranges else []
    if not stepped and not continuous:
        return []
    exe = build(model, params["gen"])
    args = ["%s:%d" % (p["name"], pid(p["owl"])) for p in stepped + continuous]
    run = subprocess.run([exe] + args, capture_output=True, text=True)
    if run.returncode != 0:
        sys.exit("check-steps: %s: the probe failed (%d): %s" % (model, run.returncode, run.stdout[-500:]))
    defaults, sweeps = {}, {}
    for line in run.stdout.splitlines():
        f = line.split()
        if f and f[0] == "default":
            defaults[f[1]] = (float(f[2]), float(f[3]), int(f[4]))
        elif f and f[0] == "sweep":
            sweeps.setdefault(f[1], []).append(float(f[3]))
    rows = []
    for p in stepped:
        name, n = p["name"], p["steps"]
        values = sweeps.get(name, [])
        errors = []
        if len(values) != 4096:
            errors.append("swept %d positions, not 4096" % len(values))
            rows.append({"model": model, "name": name, "steps": n, "ok": False, "errors": errors})
            continue
        entries = sorted(set(values))
        lo, hi = entries[0], entries[-1]
        want = [lo + k * (hi - lo) / (n - 1) for k in range(n)]
        if len(entries) != n or any(abs(a - b) > 1e-6 * max(1.0, abs(b)) for a, b in zip(entries, want)):
            errors.append("%d values %s, not %d equal steps" % (len(entries), entries[:6] + (["..."] if len(entries) > 6 else []), n))
        index = [min(range(len(entries)), key=lambda k: abs(entries[k] - v)) for v in values]
        if index != sorted(index):
            errors.append("the values are not in order of the knob")
        share = [index.count(k) for k in range(len(entries))]
        if max(share) - min(share) > 1:
            errors.append("unequal shares of the travel %s" % share)
        menu = [min(n - 1, (i * n) // 4096) for i in range(4096)]
        if len(entries) == n and index != menu:
            errors.append("differs from the Faust route's menu%d at %d positions"
                          % (n, sum(a != b for a, b in zip(index, menu))))
        export_default, host_default, host_n = defaults.get(name, (None, None, -1))
        if host_default != export_default:
            errors.append("default %s loads as %s on the host" % (export_default, host_default))
        k = round((export_default - lo) * (n - 1) / (hi - lo)) if hi > lo and export_default is not None else 0
        device_n = min(4095, int(k / (n - 1) * 4096))
        if values[device_n] != export_default:
            errors.append("default %s loads as %s on the device (n = %d)" % (export_default, values[device_n], device_n))
        rows.append({"model": model, "name": name, "owl": p["owl"], "steps": n, "values": entries, "share": share,
                     "default": export_default, "host_n": host_n, "device_n": device_n, "ok": not errors,
                     "errors": errors})
    if continuous:
        faust = faust_ranges(model)
        for p in continuous:
            rows.append(check_range(model, p, sweeps.get(p["name"], []), faust))
    return rows


def main(argv):
    models = [a for a in argv if not a.startswith("--")]
    if not models:
        sys.exit(__doc__)
    rows = []
    for m in models:
        rows += check(m, "--ranges" in argv)
    if "--json" in argv:
        print(json.dumps(rows, indent=2))
    else:
        for r in rows:
            if r["ok"] and "range" in r:
                print("check-steps: %s %s (%s): reaches %g .. %g (%s) on the Gen route, %g at n = 0 and %g at n = 4095: ok"
                      % (r["model"], r["name"], r["owl"], r["range"][0], r["range"][1], r["taper"], r["first"],
                         r["last"]))
            elif r["ok"]:
                print("check-steps: %s %s (%s): %d steps %s, shares %s, default %g at n = %d (device) and %d (host): ok"
                      % (r["model"], r["name"], r["owl"], r["steps"], r["values"], r["share"], r["default"],
                         r["device_n"], r["host_n"]))
            else:
                print("check-steps: %s %s: %s" % (r["model"], r["name"], "; ".join(r["errors"])))
        if not rows:
            print("check-steps: no stepped parameters in %s" % " ".join(models))
    return 0 if all(r["ok"] for r in rows) else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
