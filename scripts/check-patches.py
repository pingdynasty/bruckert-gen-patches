#!/usr/bin/env python3
"""Fast, hardware-free checks of patches/<model>/ (no build). Exits 1 on any problem.

Every patches/<model>/ must have:
  README.md, params.json;
  faust/<model>.dsp, with an [OWL:<id>] on every parameter, the ids of params.json, and its local .libs;
  gen/<model_>.cpp and .h (the export), and gen/GenParameterMap.h with the same name -> id assignment;
and the export's parameter names must be those of params.json. A parameter with "scale": "log" in params.json
(an exponential knob) has [scale:log] on the Faust route and GEN_SCALE_LOG in GenParameterMap.h, and no other
parameter has either.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIDGET = re.compile(r'\b(?:hslider|vslider|nentry)\(\s*"([^"\[]*?)\s*((?:\[[^\]]*\]\s*)*)"')
OWL = re.compile(r'\[OWL:([^\]]+)\]')
LOCAL_LIBS = ("genops.lib", "ufo.lib", "butterworth.lib")  # faust-gen-patches' own; the rest come with faust
MAP = re.compile(r'\{"([^"]+)",\s*PARAMETER_([A-H]{1,2})\s*(?:,\s*(GEN_SCALE_\w+)\s*)?\}')
SCALE = re.compile(r'\[scale:(\w+)\]')


def check(model):
    errors = []
    d = os.path.join(ROOT, "patches", model)
    gen = model.replace("-", "_")
    need = ["README.md", "params.json", "faust/%s.dsp" % model, "gen/%s.cpp" % gen, "gen/%s.h" % gen,
            "gen/GenParameterMap.h"]
    missing = [f for f in need if not os.path.isfile(os.path.join(d, f))]
    if missing:
        return ["missing " + ", ".join(missing)]
    try:
        params = json.load(open(os.path.join(d, "params.json")))["parameters"]
        want = {p["name"]: p["owl"] for p in params}
        logs = sorted(p["name"] for p in params if p.get("scale", "linear") == "log")
        bad = [p["name"] for p in params if p.get("scale", "linear") not in ("linear", "log")]
        if bad:
            errors.append("params.json: scale not linear or log: %s" % bad)
    except (ValueError, KeyError, TypeError) as e:
        return ["params.json: %s" % e]
    if len(set(want.values())) != len(want):
        errors.append("params.json: an OWL id is used twice")
    dsp = open(os.path.join(d, "faust", model + ".dsp")).read()
    faust = {}
    faust_logs = []
    for m in WIDGET.finditer(dsp):
        if "log" in SCALE.findall(m.group(2)):
            faust_logs.append(m.group(1))
        ids = OWL.findall(m.group(2))
        if len(ids) != 1:
            errors.append("faust: parameter %s has %d [OWL:] ids" % (m.group(1), len(ids)))
        else:
            faust[m.group(1)] = ids[0]
    if faust != want:
        errors.append("faust: [OWL:] ids %s differ from params.json %s" % (faust, want))
    for lib in re.findall(r'(?:library|import)\("([^"]+)"\)', dsp):
        if lib in LOCAL_LIBS and not os.path.isfile(os.path.join(d, "faust", lib)):
            errors.append("faust: missing %s" % lib)
    if sorted(faust_logs) != logs:
        errors.append("faust: [scale:log] on %s, params.json has log scale on %s" % (sorted(faust_logs), logs))
    entries = MAP.findall(open(os.path.join(d, "gen", "GenParameterMap.h")).read())
    gmap = {name: pid for name, pid, _ in entries}
    if gmap != want:
        errors.append("gen: GenParameterMap.h %s differs from params.json %s" % (gmap, want))
    gen_logs = sorted(name for name, _, scale in entries if scale == "GEN_SCALE_LOG")
    if gen_logs != logs:
        errors.append("gen: GEN_SCALE_LOG on %s, params.json has log scale on %s" % (gen_logs, logs))
    names = re.findall(r'pi->name = "([^"]*)";', open(os.path.join(d, "gen", gen + ".cpp")).read())
    if sorted(names) != sorted(want):
        errors.append("gen: export parameters %s differ from params.json" % names)
    return errors


def main():
    pdir = os.path.join(ROOT, "patches")
    models = sorted(m for m in os.listdir(pdir) if os.path.isdir(os.path.join(pdir, m))) \
        if os.path.isdir(pdir) else []
    fail = 0
    for m in models:
        for e in check(m):
            print("check-patches: %s: %s" % (m, e))
            fail = 1
    if not fail:
        print("check-patches: ok (%d models)" % len(models))
    return fail


if __name__ == "__main__":
    sys.exit(main())
