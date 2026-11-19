#!/usr/bin/env python3
"""Fast, hardware-free checks of the design docs (G2, DEL2, DEL5). Exits 1 on any problem.

- Every patches/<model>/DESIGN.md has the sections of docs/design-template.md (its skeleton), in order, with a
  subsection per device under Devices; its Parameters and Mapping tables list every parameter of params.json
  with its OWL id (and taper, "scale" in params.json), and the Mapping table names a control on every device.
- docs/mappings.md has one table per device, with a row for every parameter of every model that has a
  DESIGN.md: its OwlProgram id (PARAMETER_<id of params.json>), and the control of the DESIGN.md's Mapping table.
  A parameter on a control must use an id that device reads (docs/devices.md, summary by OwlProgram id); on the
  Genius, CV A in and CV B in go to the first two parameters in alphabetical order (D11).
- The routed outputs of an adapted model (params.json "outputs" other than left and right: output parameters
  F, G, H and gate outputs PUSH, B2, B6; D49, D54) have a row each in its Mapping table (the name ending with
  '>', the "to" as OWL id) and in docs/mappings.md on every device (OwlProgram id PARAMETER_F ..., PUSHBUTTON,
  BUTTON_B, BUTTON_F), with the same jack; a jack must be one the device writes (docs/devices.md), and on the
  Genius the first two output parameters take CV A out and CV B out, in the order params.json lists them.
- The buttons a model reads (params.json "buttons": B1 ..., issue a13e3dbd) have a row each in its Mapping table
  (Button A ..., GenPatch's ButtonA ... readable, and the "owl" id) and in docs/mappings.md on every device (BUTTON_A ...), with
  the same control, one that sets that button on the device (docs/devices.md), or "none (...)".
- Every model (params.json, with or without a DESIGN.md): a parameter on BA..BD starts within 0.05 of 0.53 of its
  travel on both routes, the Witch's default CV in 1-4 attenuation, which the parameter's default overwrites at
  load (issue 7adb8c30, docs/devices.md Witch).
- docs/decisions.md numbers its decisions D1, D2, ... without gaps, each dated; every D<n> the design docs cite
  exists.
"""
import datetime
import json
import math
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEVICES = ["Modular", "Genius", "Witch", "Magus", "Lich"]


def ids(prefix, letters, seconds=""):
    return {prefix + a + b for a in letters for b in (seconds or [""])}


# The parameter ids each device reads from a control, from docs/devices.md ("The same table by OwlProgram id").
# The Modular's E is uncertain there and not counted; the Witch's BA..BD are CV attenuations, not inputs.
_AH = "ABCDEFGH"
READS = {
    "Modular": ids("PARAMETER_", "ABCD"),
    "Genius": ids("PARAMETER_", _AH) | ids("PARAMETER_", "ABCD", _AH),  # any parameter, by encoder select
    "Witch": ids("PARAMETER_", "ABCDE"),
    "Magus": ids("PARAMETER_", _AH) | ids("PARAMETER_", "A", _AH) | ids("PARAMETER_", "B", "ABCD"),
    "Lich": ids("PARAMETER_", "ABCD"),
}
ALL_IDS = ids("PARAMETER_", _AH) | ids("PARAMETER_", "ABCD", _AH)
# The outputs (D49, D54): the OwlProgram id of each params.json "to", and the ids each device writes to a jack
# or LED (docs/devices.md, "Parameters a patch writes" and "Buttons a patch writes").
OUT_IDS = {"F": "PARAMETER_F", "G": "PARAMETER_G", "H": "PARAMETER_H", "PUSH": "PUSHBUTTON", "B2": "BUTTON_B",
           "B6": "BUTTON_F"}
WRITES = {
    "Modular": {"PUSHBUTTON"},
    "Genius": {"PUSHBUTTON", "BUTTON_B"} | ALL_IDS,
    "Witch": {"PARAMETER_F", "PARAMETER_G", "PUSHBUTTON", "BUTTON_B", "BUTTON_F"},
    "Magus": READS["Magus"],
    "Lich": {"PARAMETER_F", "PARAMETER_G", "PUSHBUTTON", "BUTTON_B"},
}


# The buttons a model reads (params.json "buttons", issue a13e3dbd): the OwlProgram id of each "owl" (FaustSource
# [OWL:B1] is BUTTON_A, ...), and the buttons each device's buttons and gate inputs set (docs/devices.md, "Buttons a
# patch reads").
BUTTON_IDS = {"B1": "BUTTON_A", "B2": "BUTTON_B", "B3": "BUTTON_C", "B4": "BUTTON_D"}
# a DESIGN.md Mapping table names a button as the page does, Button A, not as GenPatch does, ButtonA (issue 2470592c)
READABLE_BUTTONS = {"Button %s" % c: "Button%s" % c for c in "ABCD"}
BUTTON_READS = {
    "Modular": {"PUSHBUTTON", "BUTTON_A"},
    "Genius": {"PUSHBUTTON", "BUTTON_A", "BUTTON_B"},
    "Witch": {"PUSHBUTTON", "BUTTON_A", "BUTTON_B", "BUTTON_C", "BUTTON_D"},
    "Magus": set(),
    "Lich": {"PUSHBUTTON", "BUTTON_A", "BUTTON_B"},
}


def routed_outputs(pj):
    """[(name, to)] of params.json's outputs that are not audio: the Faust bargraph's name (gate<n>> by default)."""
    return [(o.get("name") or "gate%d>" % o["output"], o["to"]) for o in pj.get("outputs", [])
            if o["to"] not in ("left", "right")]
# The Witch's CV in 1-4 attenuations (issue 7adb8c30): both routes send every parameter's default at load
# (OwlProgram FaustSource/owl.cpp OwlParameter, GenSource/GenPatch.hpp GenParameter), and the Witch firmware
# writes PARAMETER_BA..BD into the attenuations of CV in 1-4 (OpenWare Witch/Src/Witch.cpp setAnalogValue,
# gain = value / 4096 in getAttenuatedCV; firmware default CV_ATTENUATION_DEFAULT 2186, x0.53). So a parameter
# on BA..BD must start within WITCH_ATT_TOL of 2186/4096 of its travel on both routes, or loading the patch
# changes the CV response of the Witch (volt-syphon's rise on BA made CV in 1 dead).
WITCH_ATT = {"BA": 1, "BB": 2, "BC": 3, "BD": 4}
WITCH_ATT_DEFAULT = 2186 / 4096
WITCH_ATT_TOL = 0.05
_NUM = r"\s*(-?[0-9.eE+-]+)\s*"
FAUST_SLIDER = re.compile(r'\b(?:hslider|vslider|nentry)\(\s*"(\w+)[^"]*"\s*,' + ",".join([_NUM] * 3) + ",")
_webdata = None


def gen_params(model):
    """The Gen route's range and default of each parameter (scripts/web-data.py gen_params, no faust needed)."""
    global _webdata
    if _webdata is None:
        import importlib.util
        spec = importlib.util.spec_from_file_location("web_data", os.path.join(ROOT, "scripts", "web-data.py"))
        _webdata = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(_webdata)
    return _webdata.gen_params(model)


def travel(p, lo, hi, init):
    """The 0..1 position a route sends for a parameter's default (the OwlProgram code named above)."""
    if p.get("scale") == "int" and p.get("steps", 0) > 1:
        k = round((init - lo) * (p["steps"] - 1) / (hi - lo))
        return min(1, max(0, k / (p["steps"] - 1)))
    if p.get("scale") == "log" and lo > 0 and hi > lo and init > 0:
        return math.log(init / lo) / math.log(hi / lo)
    return (init - lo) / (hi - lo) if hi != lo else 0


def check_witch_attenuations(model, params):
    """Every parameter on BA..BD starts near the Witch's default CV attenuation, on both routes."""
    errors = []
    on = [p for p in params if p["owl"] in WITCH_ATT]
    if not on:
        return errors
    d = os.path.join(ROOT, "patches", model)
    dsp = read(os.path.join(d, "faust", model + ".dsp"))
    faust = {m.group(1): tuple(float(m.group(i)) for i in (3, 4, 2)) for m in FAUST_SLIDER.finditer(dsp)}
    try:
        gen = {n: (g["min"], g["max"], g["init"]) for n, g in gen_params(model).items()}
    except (OSError, RuntimeError, ValueError, KeyError) as e:
        return ["the Gen route's defaults: %s" % e]
    for p in on:
        for route, values in (("faust", faust), ("gen", gen)):
            if p["name"] not in values or values[p["name"]][2] is None:
                errors.append("%s on %s: cannot read the %s route's default" % (p["name"], p["owl"], route))
                continue
            pos = travel(p, *values[p["name"]])
            if abs(pos - WITCH_ATT_DEFAULT) > WITCH_ATT_TOL:
                errors.append("%s on %s starts at %.2f of its travel on the %s route: on the Witch that sets CV in %d's "
                              "attenuation to x%.2f at load (firmware default x%.2f; issue 7adb8c30). Move it off "
                              "BA..BD, or give BA..BD a parameter whose default is within %.2f of %.2f"
                              % (p["name"], p["owl"], pos, route, WITCH_ATT[p["owl"]], pos, WITCH_ATT_DEFAULT,
                                 WITCH_ATT_TOL, WITCH_ATT_DEFAULT))
    return errors


DECISION = re.compile(r"^## D(\d+)\. .+ \((\d{4}-\d{2}-\d{2})\)$")
CITE = re.compile(r"\bD(\d+)\b")


def read(path):
    with open(path) as f:
        return f.read()


def sections(text, level):
    """[(heading, body)] for the headings of exactly this level, outside code fences."""
    out, head, body, fence = [], None, [], False
    mark = "#" * level + " "
    for line in text.splitlines():
        if line.startswith("```"):
            fence = not fence
        if not fence and line.startswith(mark):
            if head is not None:
                out.append((head, "\n".join(body)))
            head, body = line[len(mark):].strip(), []
        elif head is not None:
            body.append(line)
    if head is not None:
        out.append((head, "\n".join(body)))
    return out


def table(body):
    """The rows of the first Markdown table in body, as lists of stripped cells, header and rule dropped."""
    rows = [l for l in body.splitlines() if l.startswith("|")]
    return [[c.strip() for c in r.strip().strip("|").split("|")] for r in rows[2:]]


def template():
    text = read(os.path.join(ROOT, "docs", "design-template.md"))
    m = re.search(r"```markdown\n(.*?)```", text, re.S)
    if not m:
        return None, None
    skel = m.group(1)
    h2 = [h for h, _ in sections(skel, 2)]
    h3 = [h for h, _ in sections(dict(sections(skel, 2)).get("Devices", ""), 3)]
    return h2, h3


def check_design(model, params, h2, h3, outs=()):
    errors = []
    text = read(os.path.join(ROOT, "patches", model, "DESIGN.md"))
    if "LICENSE-MIT" not in text:
        errors.append("no MIT notice (LICENSE-MIT)")
    secs = sections(text, 2)
    if [h for h, _ in secs] != h2:
        errors.append("sections %s, the template has %s" % ([h for h, _ in secs], h2))
    secs = dict(secs)
    devs = [h for h, _ in sections(secs.get("Devices", ""), 3)]
    if devs != h3:
        errors.append("Devices subsections %s, the template has %s" % (devs, h3))
    for h, b in sections(secs.get("Devices", ""), 3):
        if not b.strip():
            errors.append("Devices: %s is empty" % h)
    for h in h2:
        if h in secs and not secs[h].strip():
            errors.append("section %s is empty" % h)
    want = {p["name"]: p["owl"] for p in params}
    rows = table(secs.get("Parameters", ""))
    got = {r[0]: r[1] for r in rows if len(r) >= 2}
    if got != want or len(rows) != len(want):
        errors.append("Parameters table %s differs from params.json %s" % (got, want))
    for r in rows:
        if len(r) >= 6 and r[0] in want:
            scale = next(p.get("scale", "linear") for p in params if p["name"] == r[0])
            if r[5] != scale:
                errors.append("Parameters: %s taper %s, params.json scale %s" % (r[0], r[5], scale))
    mapping = {}
    owant = dict(outs)
    for r in table(secs.get("Mapping", "")):
        if len(r) != 2 + len(DEVICES):
            errors.append("Mapping: row %s does not have a column per device" % r)
            continue
        # a button's row has its readable name, Button A, for GenPatch's ButtonA (issue 2470592c)
        if r[0] in READABLE_BUTTONS.values():
            errors.append("Mapping: %s: name the button %s" % (r[0], next(k for k, v in READABLE_BUTTONS.items() if v == r[0])))
        r = [READABLE_BUTTONS.get(r[0], r[0])] + r[1:]
        if dict(want, **owant).get(r[0]) != r[1]:
            errors.append("Mapping: %s on %s, params.json has %s" % (r[0], r[1], dict(want, **owant).get(r[0])))
        if any(not c for c in r[2:]):
            errors.append("Mapping: %s has an empty control" % r[0])
        mapping[r[0]] = dict(zip(DEVICES, r[2:]))
    if sorted(mapping) != sorted(list(want) + list(owant)):
        errors.append("Mapping table rows %s differ from params.json's parameters and routed outputs"
                      % sorted(mapping))
    return errors, mapping, text


def check_outputs(dev, model, outs, mapping, seen):
    errors = []
    cv = [n for n, to in outs if OUT_IDS[to].startswith("PARAMETER_")][:2]
    for name, to in outs:
        if (model, name) not in seen:
            errors.append("mappings.md: %s: no row for %s output %s" % (dev, model, name))
            continue
        pid, control = seen[(model, name)]
        if pid != OUT_IDS[to]:
            errors.append("mappings.md: %s: %s output %s is %s, params.json routes it to %s (%s)"
                          % (dev, model, name, pid, to, OUT_IDS[to]))
        if not control.startswith("none") and pid not in WRITES[dev]:
            errors.append("mappings.md: %s: %s output %s: the %s does not write %s" % (dev, model, name, dev, pid))
        if mapping.get(name, {}).get(dev) != control:
            errors.append("mappings.md: %s: %s output %s jack %r, DESIGN.md has %r"
                          % (dev, model, name, control, mapping.get(name, {}).get(dev)))
        if dev == "Genius":
            for i, c in enumerate(("CV A out", "CV B out")):
                if (c in control) != (cv[i:i + 1] == [name]):
                    errors.append("mappings.md: Genius: %s %s: %s goes to the output parameter registered %s, %s"
                                  % (model, name, c, ("first", "second")[i], cv[i:i + 1]))
    return errors


def check_mappings(designs):
    """designs: {model: (params, mapping of the DESIGN.md, routed outputs, buttons)}"""
    errors = []
    text = read(os.path.join(ROOT, "docs", "mappings.md"))
    secs = sections(text, 2)
    if [h for h, _ in secs] != DEVICES:
        errors.append("mappings.md: device tables %s, want %s" % ([h for h, _ in secs], DEVICES))
    for dev, body in secs:
        if dev not in DEVICES:
            continue
        seen = {}
        for r in table(body):
            if len(r) != 4:
                errors.append("mappings.md: %s: row %s does not have 4 columns" % (dev, r))
                continue
            model, name, pid, control = r[0], r[1], r[2].strip("`"), r[3]
            if model not in designs:
                errors.append("mappings.md: %s: %s has no patches/%s/DESIGN.md" % (dev, model, model))
                continue
            if (model, name) in seen:
                errors.append("mappings.md: %s: %s %s listed twice" % (dev, model, name))
            seen[(model, name)] = (pid, control)
        for model, (params, mapping, outs, btns) in sorted(designs.items()):
            errors += check_outputs(dev, model, outs, mapping, seen)
            for name, owl in btns:
                if (model, name) not in seen:
                    errors.append("mappings.md: %s: no row for %s button %s" % (dev, model, name))
                    continue
                pid, control = seen[(model, name)]
                if pid != BUTTON_IDS[owl]:
                    errors.append("mappings.md: %s: %s button %s is %s, params.json has %s (%s)"
                                  % (dev, model, name, pid, owl, BUTTON_IDS[owl]))
                if not control.startswith("none") and pid not in BUTTON_READS[dev]:
                    errors.append("mappings.md: %s: %s button %s: the %s does not read %s"
                                  % (dev, model, name, dev, pid))
                if mapping.get(name, {}).get(dev) != control:
                    errors.append("mappings.md: %s: %s button %s control %r, DESIGN.md has %r"
                                  % (dev, model, name, control, mapping.get(name, {}).get(dev)))
            names = sorted(p["name"] for p in params)
            if dev == "Genius":
                cv = dict(zip(names[:2], ("CV A in", "CV B in")))
            for p in params:
                name = p["name"]
                if (model, name) not in seen:
                    errors.append("mappings.md: %s: no row for %s %s" % (dev, model, name))
                    continue
                pid, control = seen[(model, name)]
                if pid not in ALL_IDS:
                    errors.append("mappings.md: %s: %s %s: %s is not an OwlProgram parameter id"
                                  % (dev, model, name, pid))
                if pid != "PARAMETER_" + p["owl"]:
                    errors.append("mappings.md: %s: %s %s is %s, params.json has %s"
                                  % (dev, model, name, pid, p["owl"]))
                if not control.startswith("none") and pid not in READS[dev]:
                    errors.append("mappings.md: %s: %s %s: the %s does not read %s"
                                  % (dev, model, name, dev, pid))
                if mapping.get(name, {}).get(dev) != control:
                    errors.append("mappings.md: %s: %s %s control %r, DESIGN.md has %r"
                                  % (dev, model, name, control, mapping.get(name, {}).get(dev)))
                if dev == "Genius":
                    for c in ("CV A in", "CV B in"):
                        if (c in control) != (cv.get(name) == c):
                            errors.append("mappings.md: Genius: %s %s: %s goes to %s (D11)"
                                          % (model, name, c, [n for n, v in cv.items() if v == c]))
    return errors


def check_decisions(cited):
    errors = []
    text = read(os.path.join(ROOT, "docs", "decisions.md"))
    nums = []
    for line in text.splitlines():
        if line.startswith("## "):
            m = DECISION.match(line)
            if not m:
                errors.append("decisions.md: heading %r is not '## D<n>. <title> (YYYY-MM-DD)'" % line)
                continue
            try:
                datetime.date.fromisoformat(m.group(2))
            except ValueError:
                errors.append("decisions.md: D%s: bad date %s" % (m.group(1), m.group(2)))
            nums.append(int(m.group(1)))
    if nums != list(range(1, len(nums) + 1)):
        errors.append("decisions.md: numbered %s, want D1..D%d in order" % (nums, len(nums)))
    for where, n in sorted(cited):
        if n not in nums:
            errors.append("%s cites D%d, not in decisions.md" % (where, n))
    return errors


def main():
    errors = []
    h2, h3 = template()
    if not h2:
        print("check-design: docs/design-template.md has no ```markdown skeleton")
        return 1
    if h3 != DEVICES:
        errors.append("design-template.md: Devices subsections %s, want %s" % (h3, DEVICES))
    devtext = read(os.path.join(ROOT, "docs", "devices.md"))
    for dev in DEVICES:
        if not re.search(r"^## (OWL )?%s\b" % dev, devtext, re.M):
            errors.append("devices.md has no section for %s" % dev)
    pdir = os.path.join(ROOT, "patches")
    designs, cited = {}, set()
    for model in sorted(os.listdir(pdir)):
        try:
            if os.path.isfile(os.path.join(pdir, model, "params.json")):
                errors += ["%s: Witch: %s" % (model, e) for e in
                           check_witch_attenuations(model, json.load(open(os.path.join(pdir, model, "params.json")))["parameters"])]
        except (OSError, ValueError, KeyError) as e:
            errors.append("%s: params.json: %s" % (model, e))
        if not os.path.isfile(os.path.join(pdir, model, "DESIGN.md")):
            continue
        try:
            pj = json.load(open(os.path.join(pdir, model, "params.json")))
            params, outs = pj["parameters"], routed_outputs(pj)
            if any(to not in OUT_IDS for _, to in outs):
                raise ValueError("an output to %s" % [to for _, to in outs if to not in OUT_IDS])
            btns = [(b["name"], b["owl"]) for b in pj.get("buttons", [])]
            if any(owl not in BUTTON_IDS for _, owl in btns):
                raise ValueError("a button %s" % [owl for _, owl in btns if owl not in BUTTON_IDS])
        except (OSError, ValueError, KeyError) as e:
            errors.append("%s: params.json: %s" % (model, e))
            continue
        errs, mapping, text = check_design(model, params, h2, h3, outs + btns)
        errors += ["%s: DESIGN.md: %s" % (model, e) for e in errs]
        designs[model] = (params, mapping, outs, btns)
        cited |= {("patches/%s/DESIGN.md" % model, int(n)) for n in CITE.findall(text)}
    for doc in ("mappings.md", "design-template.md"):
        cited |= {("docs/" + doc, int(n)) for n in CITE.findall(read(os.path.join(ROOT, "docs", doc)))}
    errors += check_mappings(designs)
    errors += check_decisions(cited)
    for e in errors:
        print("check-design: " + e)
    if not errors:
        print("check-design: ok (%d models)" % len(designs))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
