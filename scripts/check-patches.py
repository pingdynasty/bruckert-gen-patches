#!/usr/bin/env python3
"""Fast, hardware-free checks of patches/<model>/ (no build). Exits 1 on any problem.

Every patches/<model>/ must have:
  README.md, params.json;
  faust/<model>.dsp, with an [OWL:<id>] on every parameter, the ids of params.json, and its local .libs;
  gen/<model_>.cpp and .h (the export), and gen/GenParameterMap.h with the same name -> id assignment;
and the export's parameter names must be those of params.json. A parameter with "scale": "log" in params.json
(an exponential knob) has [scale:log] on the Faust route and GEN_SCALE_LOG in GenParameterMap.h, and no other
parameter has either. A stepped parameter ("scale": "int", "steps": N in params.json: a menu or switch the
program compares with integers, issue 0b92aa72) has GEN_SCALE_INT, N in GenParameterMap.h and, on the Faust
route, its widget passes through the hand quantizer menu<N> (docs/decisions.md D26), with no [scale:] of its own.
A model adapted to 2 in / 2 out (G1: "outputs" in params.json, the routing of the port's outputs) has the
same routing on both routes: the Faust owl_outputs stage after `process` (its output widgets, [OWL:<id>] on a
bargraph) and the Gen route's gen_output_map, as scripts/prepare-patch.py writes them; a model whose export has
more than 2 outputs must have one. A "bipolar" parameter output (D65) is (x + 1) / 2 on both routes. A device
button a model reads (params.json "buttons": {"name", "owl": B1 ...}, issue a13e3dbd) is a Faust
button("<name> [OWL:<owl>]") and an export parameter of that name, GenPatch's name for the button (ButtonA for
B1 ...), and not an OWL parameter.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIDGET = re.compile(r'\b(?:hslider|vslider|nentry)\(\s*"([^"\[]*?)\s*((?:\[[^\]]*\]\s*)*)"')
OWL = re.compile(r'\[OWL:([^\]]+)\]')
LOCAL_LIBS = ("genops.lib", "ufo.lib", "butterworth.lib")  # faust-gen-patches' own; the rest come with faust
MAP = re.compile(r'\{"([^"]+)",\s*PARAMETER_([A-H]{1,2})\s*(?:,\s*(GEN_SCALE_\w+)\s*(?:,\s*(\d+)\s*)?)?\}')
SCALE = re.compile(r'\[scale:(\w+)\]')


GEN_BUTTONS = {"B1": "ButtonA", "B2": "ButtonB", "B3": "ButtonC", "B4": "ButtonD"}  # OwlProgram GenPatch's names
BARGRAPH = re.compile(r'hbargraph\("([^"\[]*)\[OWL:([^\]]+)\]"')
OUTMAP = re.compile(r'\{(NULL|"[^"]*"), (\d+), GEN_OUTPUT_(\w+), (\w+)(?:, (?:"([^"]*)"|NULL))?(?:, (true|false))?\}')


def params_json(d):
    return json.load(open(os.path.join(d, "params.json")))


def check_outputs(d, model, gen, pj, dsp):
    """G1: the routing of the outputs, the same on both routes."""
    errors = []
    export = open(os.path.join(d, "gen", gen + ".cpp")).read()
    m = re.search(r"gen_kernel_numouts = (\d+);", export)
    nout = int(m.group(1)) if m else 0
    outs = pj.get("outputs")
    gmap = open(os.path.join(d, "gen", "GenParameterMap.h")).read()
    if not outs:
        if nout > 2:
            errors.append("the export has %d outputs and params.json no \"outputs\" (G1)" % nout)
        if "gen_output_map" in gmap or "owl_outputs" in dsp:
            errors.append("an output map without \"outputs\" in params.json")
        return errors
    if not re.search(r"^process\b[^\n]*: owl_outputs;$", dsp, re.M):
        errors.append("faust: process does not end with owl_outputs")
    want_f = sorted((o["to"], (o.get("name") or "gate%d>" % o["output"])) for o in outs
                    if o["to"] not in ("left", "right"))
    got_f = sorted((i, n) for n, i in BARGRAPH.findall(dsp))
    if want_f != got_f:
        errors.append("faust: output widgets %s, params.json has %s" % (got_f, want_f))
    ids = {"0": "left", "1": "right", "PUSHBUTTON": "PUSH", "BUTTON_B": "B2", "BUTTON_F": "B6"}
    bad = [o["output"] for o in outs if "bipolar" in o
           and (o["to"] not in ("F", "G", "H") or not isinstance(o["bipolar"], bool))]
    if bad:
        errors.append("params.json: \"bipolar\" is true or false, on a parameter output only: %s" % bad)
    for o in outs:
        # a bipolar output (D65) reaches its bargraph as (x + 1) / 2, and only it
        if o["to"] in ("F", "G", "H"):
            x = "o%d / %s" % (o["output"], o["per"]) if o.get("per") else "o%d" % o["output"]
            arg = "(%s + 1) / 2" % x if o.get("bipolar") else x
            if '(%s : hbargraph("%s[OWL:%s]"' % (arg, o["name"], o["to"]) not in dsp:
                errors.append("faust: %s is not %s" % (o["name"], arg))
    want_g = sorted((o["output"] - 1, o["to"], o.get("per"), bool(o.get("bipolar"))) for o in outs)
    got_g = sorted((int(i), ids.get(t, t.replace("PARAMETER_", "")), per or None, bip == "true")
                   for _, i, _, t, per, bip in OUTMAP.findall(gmap))
    if "#define GEN_OUTPUT_MAP" not in gmap or want_g != got_g:
        errors.append("gen: gen_output_map %s, params.json has %s" % (got_g, want_g))
    return errors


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
        bad = [p["name"] for p in params if p.get("scale", "linear") not in ("linear", "log", "int")]
        if bad:
            errors.append("params.json: scale not linear, log or int: %s" % bad)
        steps = {p["name"]: p.get("steps") for p in params if p.get("scale") == "int" or "steps" in p}
        bad = sorted(n for n, k in steps.items() if not isinstance(k, int) or not 2 <= k <= 255
                     or next(p for p in params if p["name"] == n).get("scale") != "int")
        if bad:
            errors.append("params.json: \"scale\": \"int\" needs \"steps\" 2..255, and only it: %s" % bad)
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
    for name, k in sorted(steps.items()):
        if not re.search(r'\b(?:hslider|vslider|nentry)\(\s*"%s\s*\[[^"]*"[^;]*\)\s*:\s*menu%s\s*;'
                         % (re.escape(name), k), dsp):
            errors.append("faust: stepped parameter %s does not pass through menu%s (D26)" % (name, k))
    if sorted(faust_logs) != logs:
        errors.append("faust: [scale:log] on %s, params.json has log scale on %s" % (sorted(faust_logs), logs))
    entries = MAP.findall(open(os.path.join(d, "gen", "GenParameterMap.h")).read())
    gmap = {name: pid for name, pid, _, _ in entries}
    if gmap != want:
        errors.append("gen: GenParameterMap.h %s differs from params.json %s" % (gmap, want))
    gen_logs = sorted(name for name, _, scale, _ in entries if scale == "GEN_SCALE_LOG")
    if gen_logs != logs:
        errors.append("gen: GEN_SCALE_LOG on %s, params.json has log scale on %s" % (gen_logs, logs))
    gen_steps = {name: int(k) if k else None for name, _, scale, k in entries if scale == "GEN_SCALE_INT"}
    if gen_steps != steps:
        errors.append("gen: GEN_SCALE_INT steps %s, params.json has %s" % (gen_steps, steps))
    other = sorted(name for name, _, scale, _ in entries
                   if scale not in ("", "GEN_SCALE_LINEAR", "GEN_SCALE_LOG", "GEN_SCALE_INT"))
    if other:
        errors.append("gen: unknown GEN_SCALE on %s" % other)
    errors += check_outputs(d, model, gen, params_json(d), dsp)
    # the float parameters (a buffer reference, GENLIB_PARAMTYPE_SYM, is not a knob)
    names = re.findall(r'pi->name = "([^"]*)";\s*pi->paramtype = GENLIB_PARAMTYPE_FLOAT;',
                       open(os.path.join(d, "gen", gen + ".cpp")).read())
    # the buttons a model reads (params.json "buttons", issue a13e3dbd): a Faust button [OWL:B<n>] and an export
    # parameter with GenPatch's name for the same button, not OWL parameters
    for b in params_json(d).get("buttons", []):
        if GEN_BUTTONS.get(b.get("owl")) != b.get("name"):
            errors.append("params.json: button %s: GenPatch's name for %s is %s" % (b, b.get("owl"), GEN_BUTTONS.get(b.get("owl"))))
        if not re.search(r'\bbutton\(\s*"%s \[OWL:%s\]"\)' % (re.escape(b.get("name", "")), b.get("owl")), dsp):
            errors.append("faust: no button(\"%s [OWL:%s]\") for params.json's button" % (b.get("name"), b.get("owl")))
        if b.get("name") in names:
            names.remove(b["name"])
        else:
            errors.append("gen: the export has no parameter %s for params.json's button %s" % (b.get("name"), b.get("owl")))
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
