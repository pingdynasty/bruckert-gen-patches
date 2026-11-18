#!/usr/bin/env python3
"""Hardware-free test of scripts/prepare-patch.py, for the gate (scripts/check.sh). Standard library only.

- Idempotent: re-preparing every model under patches/ into a scratch tree (--out, --force) writes exactly the
  committed sources (the Faust port and its libraries, the export, GenParameterMap.h, params.json), so
  re-running the script never undoes a hand choice. A difference is a bug in the script.
- A new model (no params.json) gets ids A..E, then AA, AB, ... (never F, G, H: D3), and a log taper on a Hz
  parameter spanning two decades or more (D4); [OWL:] and [scale:log] land in the Faust labels, and a stepped
  parameter ("scale": "int", issue 0b92aa72) gets no [scale:] there (pulsar-synth's idempotence covers its
  GEN_SCALE_INT line).
Skipped (exit 0) when the vendored faust-gen-patches is not here.
"""
import filecmp
import importlib.util
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location("prepare_patch", os.path.join(ROOT, "scripts", "prepare-patch.py"))
pp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pp)

fails = []


def expect(cond, what):
    if not cond:
        fails.append(what)


# a new model's assignment, from a synthetic port
dsp = "".join('p%d = hslider("p%d", 0, 0, 1, 0.01);\n' % (i, i) for i in range(7))
dsp += 'f = hslider("f [unit:Hz]", 100, 20, 20000, 1);\nr = hslider("r [unit:Hz]", 1, 0.5, 5, 0.01);\n'
names = [n for _, n in pp.parameters(dsp)]
params = pp.assignment("no-such-model-test", dsp, names)
expect([p["owl"] for p in params] == ["A", "B", "C", "D", "E", "AA", "AB", "AC", "AD"],
       "a new model's ids are A..E then AA.. (got %s)" % [p["owl"] for p in params])
expect([p["name"] for p in params if p.get("scale") == "log"] == ["f"],
       "only the Hz parameter spanning two decades gets a log taper")
labelled = pp.add_owl_metadata(dsp, params)
expect('hslider("f [OWL:AC] [unit:Hz] [scale:log]"' in labelled, "[OWL:] and [scale:log] in the Faust label")
expect('hslider("r [OWL:AD] [unit:Hz]"' in labelled, "no taper on a narrow Hz range")
# a stepped parameter (issue 0b92aa72) quantizes the Gen route only: no [scale:int] in the Faust label
stepped = pp.add_owl_metadata('m = hslider("m", 1, 0, 3, 1) : menu4;\n',
                              [{"name": "m", "owl": "E", "scale": "int", "steps": 4}])
expect('hslider("m [OWL:E]", 1, 0, 3, 1) : menu4;' in stepped, "no [scale:] on a stepped Faust widget (got %r)" % stepped)

# idempotence on every prepared model
pdir = os.path.join(ROOT, "patches")
models = sorted(m for m in os.listdir(pdir) if os.path.isfile(os.path.join(pdir, m, "params.json")))
idem = pp.have_vendor()
if not idem:
    print("test-prepare: idempotence skipped (no faust-gen-patches sources: set FAUST_GEN_PATCHES)")
else:
    with tempfile.TemporaryDirectory() as tmp:
        r = subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "prepare-patch.py"), "--force",
                            "--out", tmp] + models, capture_output=True, text=True)
        expect(r.returncode == 0, "prepare-patch runs on %s: %s" % (models, r.stderr.strip()))
        for m in models:
            for dirpath, _, files in os.walk(os.path.join(tmp, m)):
                for f in files:
                    rel = os.path.relpath(os.path.join(dirpath, f), tmp)
                    ref = os.path.join(pdir, rel)
                    expect(os.path.isfile(ref), "patches/%s is committed" % rel)
                    if os.path.isfile(ref):
                        expect(filecmp.cmp(os.path.join(tmp, rel), ref, shallow=False),
                               "re-preparing writes patches/%s unchanged" % rel)

for f in fails:
    print("test-prepare: FAIL", f)
if not fails:
    print("test-prepare: ok" + (" (%d models idempotent)" % len(models) if idem else ""))
sys.exit(1 if fails else 0)
