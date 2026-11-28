#!/usr/bin/env python3
"""Generate the web page's data (DEL6, web page): web/data/models.json and web/patches/<model>.<route>.js.

    scripts/web-data.py [--build]

A model is on the page when docs/mappings.md maps it on every device (Modular, Genius, Witch, Magus, Lich) and
both its routes have an OwlProgram web build (build/patches/<model>/<route>/web/web/patch.js; --build makes the
missing ones with scripts/build-patches.sh -t web). Without --build it refuses, writing nothing, when there is
no web build at all or when a model on the page would be dropped for want of one (it used to write 0 models and
delete web/patches/*.js). Nothing about a model is written by hand: for each one the script reads

  patches/<model>/params.json            the parameters and their OWL ids
  patches/<model>/faust/<model>.dsp      the range, default, unit and taper of each parameter (faust -json)
  patches/<model>/gen/<gen>.cpp          the Gen route's own range and default of each parameter
  patches/<model>/DESIGN.md              the description (## Model), what each parameter does, the route chosen
  docs/mappings.md                       the control of each parameter on each device

An adapted model also gets its routed outputs (params.json "outputs" and the output rows of docs/mappings.md,
D54, D56: `outputs`, each with its jack per device, and `audio`, the port outputs on left and right); a model
that reads the device buttons its `buttons` (params.json "buttons" and the button rows of docs/mappings.md,
issue a13e3dbd: each with its control per device, and its kind, BUTTON_KINDS: trigger, reset or stop; named
"Button A" ..., as the page shows it, with GenPatch's name ButtonA ... as "param", issue 2470592c). It
copies the two web builds (the patch as the device runs it, compiled to JavaScript by emscripten) into
web/patches/. The control strings of docs/mappings.md are parsed into structured controls (CONTROL_FORMS);
an unknown form is an error, so a new kind of mapping needs a rule here and a drawing in web/devices.js.
scripts/check-web.py checks the result against docs/mappings.md without rebuilding. Needs faust; standard
library only otherwise.
"""
import argparse, json, os, re, shutil, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEVICES = ["Modular", "Genius", "Witch", "Magus", "Lich"]
ROUTES = ["faust", "gen"]
WEB = os.path.join(ROOT, "web")


def pid(owl):
    """OwlProgram PatchParameterId of an id: A..H = 0..7, AA..AH = 8..15, BA..BH = 16..23, ... DH = 39."""
    if re.fullmatch(r"[A-H]", owl):
        return ord(owl) - ord("A")
    m = re.fullmatch(r"([A-D])([A-H])", owl)
    if not m:
        raise ValueError(f"not an OWL parameter id: {owl}")
    return 8 * (ord(m.group(1)) - ord("A") + 1) + ord(m.group(2)) - ord("A")


# the routed outputs of an adapted model (params.json "outputs", D49, D54): the OwlProgram id of each "to", and
# the button number of a gate output (OpenWareMidiControl.h: PUSHBUTTON 1, BUTTON_A..H 4..11)
OUT_IDS = {"F": "PARAMETER_F", "G": "PARAMETER_G", "H": "PARAMETER_H", "PUSH": "PUSHBUTTON", "B2": "BUTTON_B",
           "B6": "BUTTON_F"}
BUTTON_NUMBERS = {"PUSHBUTTON": 1, "BUTTON_B": 5, "BUTTON_F": 9}


def routed_outputs(pj):
    """[(name, to, output)] of params.json's outputs that are not audio (name: gate<n>> by default)."""
    return [(o.get("name") or "gate%d>" % o["output"], o["to"], o["output"]) for o in pj.get("outputs", [])
            if o["to"] not in ("left", "right")]


def parse_mappings(path, outputs=False, buttons=False):
    """{device: [(model, parameter, id, control)]}, the rows of docs/mappings.md's per-device tables. A row whose
    name ends with '>' is a routed output (its id PARAMETER_F ..., PUSHBUTTON, BUTTON_B or BUTTON_F, its control
    the jack): with outputs=True only those, as (model, output, OwlProgram id, jack). A row with a BUTTON_ id and
    no '>' is a button the model reads (params.json "buttons", issue a13e3dbd): with buttons=True only those, as
    (model, button, OwlProgram id, control). Otherwise only the rest, the parameters."""
    tables, device = {}, None
    for line in open(path, encoding="utf-8"):
        h = re.match(r"^## (\S+)\s*$", line)
        if h:
            device = h.group(1) if h.group(1) in DEVICES else None
            continue
        if device and line.startswith("|"):
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            if len(cells) != 4 or cells[0] in ("Model", "") or set(cells[0]) <= set("-: "):
                continue
            if cells[1].endswith(">"):
                if outputs:
                    if cells[2].strip("`") not in OUT_IDS.values():
                        raise ValueError(f"mappings.md {device}: bad output id {cells[2]!r}")
                    tables.setdefault(device, []).append((cells[0], cells[1], cells[2].strip("`"), cells[3]))
                continue
            if outputs:
                continue
            if re.fullmatch(r"`BUTTON_[A-H]`", cells[2]):
                if buttons:
                    tables.setdefault(device, []).append((cells[0], cells[1], cells[2].strip("`"), cells[3]))
                continue
            if buttons:
                continue
            m = re.fullmatch(r"`PARAMETER_([A-D]?[A-H])`", cells[2])
            if not m:
                raise ValueError(f"mappings.md {device}: bad id {cells[2]!r}")
            tables.setdefault(device, []).append((cells[0], cells[1], m.group(1), cells[3]))
    return tables


# The control forms of docs/mappings.md, per device: (regex, function of the match -> structured control).
def _genius(s):
    c = {"kind": "encoder", "encoder": None, "cv": None}
    for part in [p.strip() for p in s.split(",")]:
        m = re.fullmatch(r"Encoder ([12]) \(at load\)", part)
        if m:
            c["encoder"] = int(m.group(1)); continue
        if part == "Encoder (select)":
            continue
        m = re.fullmatch(r"CV ([AB]) in", part)
        if m:
            c["cv"] = m.group(1); continue
        return None
    return c


CONTROL_FORMS = {
    "Modular": [(r"Knob \+ CV ([A-D])", lambda m: {"kind": "knob", "knob": m.group(1)})],
    "Lich": [(r"Knob \+ CV ([A-D])", lambda m: {"kind": "knob", "knob": m.group(1)})],
    "Witch": [(r"Knob ([1-4]) \+ CV in \1", lambda m: {"kind": "knob", "knob": int(m.group(1)), "cv": int(m.group(1))}),
              (r"Knob (5)", lambda m: {"kind": "knob", "knob": 5, "cv": None})],
    "Magus": [(r"Port (\d+) \(encoder ([1-4]) at load\)",
               lambda m: {"kind": "port", "port": int(m.group(1)), "encoder": int(m.group(2)), "at_load": True}),
              (r"Port (\d+) \(encoder ([1-4]), select\)",
               lambda m: {"kind": "port", "port": int(m.group(1)), "encoder": int(m.group(2)), "at_load": False}),
              # ports 17-20 (BA..BD): encoder L, which selects BA at load (devices.md)
              (r"Port (1[7-9]|20) \(encoder L at load\)",
               lambda m: {"kind": "port", "port": int(m.group(1)), "encoder": "L", "at_load": True}),
              (r"Port (1[7-9]|20) \(encoder L, select\)",
               lambda m: {"kind": "port", "port": int(m.group(1)), "encoder": "L", "at_load": False})],
}


def parse_control(device, text):
    """The structured control of a docs/mappings.md Control cell, or ValueError."""
    m = re.fullmatch(r"none \(default (.+)\)", text)
    if m:
        return {"kind": "none"}
    if device == "Genius":
        c = _genius(text)
        if c:
            return c
    for rx, f in CONTROL_FORMS.get(device, []):
        m = re.fullmatch(rx, text)
        if m:
            return f(m)
    raise ValueError(f"mappings.md {device}: unknown control form {text!r} (add it to CONTROL_FORMS)")


def faust_params(model):
    """{label: {min, max, init, step, unit, scale}} from faust -json of the model's Faust program."""
    src = os.path.join(ROOT, "patches", model, "faust", model + ".dsp")
    with tempfile.TemporaryDirectory() as tmp:
        # -t 0: no compile timeout (faust 2.88 stops at 120 s by default; ufo takes longer, as in tools/owl-build)
        r = subprocess.run(["faust", "-t", "0", "-json", "-O", tmp, "-o", "x.cpp", src],
                           capture_output=True, text=True)
        if r.returncode:
            raise RuntimeError(f"faust -json {src}: {r.stderr.strip()}")
        js = json.load(open(os.path.join(tmp, model + ".dsp.json"), encoding="utf-8"))
    out = {}

    def walk(items):
        for i in items:
            if "items" in i:
                walk(i["items"])
            elif "min" in i and "init" in i:  # an input widget (an output bargraph has no init: D49)
                meta = {k: v for d in i.get("meta", []) for k, v in d.items()}
                out[i["label"]] = {"min": i["min"], "max": i["max"], "init": i["init"], "step": i.get("step"),
                                   "unit": meta.get("unit", ""), "scale": meta.get("scale", "linear"),
                                   "owl": meta.get("OWL")}
    walk(js.get("ui", []))
    return out


def _gen_number(text):
    """The value of a gen~ export literal: `((int)1200)`, `((t_sample)0.75)`, `-24`, `0`."""
    s = re.sub(r"\(\((?:int|t_sample|t_param|double|float)\)\s*([^()]+)\)", r"\1", text.strip())
    return float(s.strip("() "))


def gen_params(model):
    """{name: {min, max, init}} of the Gen route, from the gen~ export patches/<model>/gen/<gen>.cpp.

    The Gen route's OWL parameter is 0..1 over the export's own outputmin..outputmax (0..1 without
    hasminmax), and starts at the export's initial value (OwlProgram GenSource/GenPatch.hpp, GenParameter),
    which can differ from the Faust port's range and default."""
    gen = json.load(open(os.path.join(ROOT, "patches", model, "params.json"), encoding="utf-8"))["gen"]
    src = open(os.path.join(ROOT, "patches", model, "gen", gen + ".cpp"), encoding="utf-8").read()
    out, cur = {}, None
    for line in src.splitlines():
        m = re.search(r'pi->name = "([^"]+)";', line)
        if m:
            cur = out.setdefault(m.group(1), {"min": 0.0, "max": 1.0, "init": None, "hasminmax": False})
            continue
        if cur is None:
            continue
        m = re.search(r"pi->defaultvalue = self->(m_\w+);", line)
        if m:
            init = re.search(rf"^\s*{m.group(1)} = (.+);\s*$", src, re.M)
            if not init:
                raise RuntimeError(f"{model}: no initial value of {m.group(1)} in the gen~ export")
            cur["init"] = _gen_number(init.group(1))
        m = re.search(r"pi->hasminmax = (\w+);", line)
        if m:
            cur["hasminmax"] = m.group(1) == "true"
        m = re.search(r"pi->output(min|max) = (.+);", line)
        if m:
            cur["_" + m.group(1)] = _gen_number(m.group(2))
    for p in out.values():
        if p.pop("hasminmax"):
            p["min"], p["max"] = p.pop("_min", 0.0), p.pop("_max", 1.0)
        p.pop("_min", None); p.pop("_max", None)
        p.update({k: int(v) for k, v in p.items() if isinstance(v, float) and v.is_integer()})
    return out


def unquantized(model):
    """{parameter: [route]}: the menus the Faust program quantizes by hand (`hslider(...) : menu<N>`, D26), as
    FaustSource does not quantize a stepped parameter, and that the Gen route leaves unquantized: there GenPatch
    maps the knob linearly (issue 0b92aa72) unless params.json makes the parameter stepped ("scale": "int",
    "steps": N, GEN_SCALE_INT in GenParameterMap.h, OwlProgram's GenPatch), with the same N. The page marks
    what is left."""
    src = open(os.path.join(ROOT, "patches", model, "faust", model + ".dsp"), encoding="utf-8").read()
    params = json.load(open(os.path.join(ROOT, "patches", model, "params.json"), encoding="utf-8"))["parameters"]
    steps = {p["name"]: p.get("steps") for p in params if p.get("scale") == "int"}
    out = {}
    for m in re.finditer(r'hslider\(\s*"(\w+)[^"]*\[style:menu[^"]*"[^)]*\)\s*:\s*menu(\d+)\b', src):
        if steps.get(m.group(1)) != int(m.group(2)):
            out[m.group(1)] = ["gen"]
    return out


def design_info(model):
    """(description, {parameter: what it does}, route chosen or None) from patches/<model>/DESIGN.md."""
    path = os.path.join(ROOT, "patches", model, "DESIGN.md")
    if not os.path.exists(path):
        return "", {}, None
    text = open(path, encoding="utf-8").read()
    sec = lambda name: (re.search(rf"^## {name}\s*\n(.*?)(?=^## |\Z)", text, re.M | re.S) or [None, ""])[1]
    para = sec("Model").strip().split("\n\n")[0]
    desc = re.sub(r"\s+", " ", re.sub(r"\s*\(`[^)]*`\)", "", para).replace("`", "")).strip()
    does, cols = {}, None
    for line in sec("Parameters").splitlines():
        if not line.startswith("|"):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if cols is None:
            cols = cells
        elif "What it does" in cols and not set(cells[0]) <= set("-: "):
            does[cells[0]] = cells[cols.index("What it does")]
    m = re.search(r"\*\*(Faust|Gen)\b", sec("Route"))
    return desc, does, (m.group(1).lower() if m else None)


def firmware_only(model):
    """{device: {platform, not, decision, note}}: the devices on which patches/<model>/DESIGN.md offers the model on
    one firmware only (delays-delays: "On the Witch's OWL3 firmware only", D111), with the firmware it is not
    offered on and the decision ("not offered on OWL2 firmware (D111)"); {} for a model offered on every firmware.
    The page shows the note on the device's view (web/app.js, web/rack.js)."""
    path = os.path.join(ROOT, "patches", model, "DESIGN.md")
    if not os.path.exists(path):
        return {}
    text = open(path, encoding="utf-8").read()
    only = {}
    for m in re.finditer(r"On\s+the\s+(\w+)'s\s+(OWL\d)\s+firmware\s+only", text):
        if m.group(1) not in DEVICES:
            raise SystemExit(f"web-data: {model}: DESIGN.md names no device in {m.group(0)!r}")
        if only.get(m.group(1), m.group(2)) != m.group(2):
            raise SystemExit(f"web-data: {model}: DESIGN.md gives the {m.group(1)} two firmwares")
        only[m.group(1)] = m.group(2)
    if not only:
        return {}
    nots = set(re.findall(r"not\s+offered\s+on\s+(OWL\d)\s+firmware\s+\((D\d+)\)", text))
    if len(nots) != 1:
        raise SystemExit(f"web-data: {model}: DESIGN.md has a firmware-only device but {len(nots)} "
                         "\"not offered on OWL<n> firmware (D<n>)\" sentences (want one)")
    (no, dec), = nots
    return {d: {"platform": p, "not": no, "decision": dec,
                "note": f"On the {d}, {model} runs on the {p} firmware only: its {no} build is not offered "
                        f"(docs/decisions.md {dec}; patches/{model}/DESIGN.md)."}
            for d, p in sorted(only.items(), key=lambda x: DEVICES.index(x[0]))}


def model_outputs(model, pj, jacks):
    """The routed outputs of a model for the page: name, params.json "to", the port's output number, the
    OwlProgram id, the parameter (pid) or button number the page reads, and the jack on each device."""
    outs = []
    for name, to, k in routed_outputs(pj):
        oid = OUT_IDS.get(to)
        if not oid:
            raise SystemExit(f"web-data: {model}: output {name} to {to!r}")
        o = {"name": name, "to": to, "output": k, "id": oid}
        if oid.startswith("PARAMETER_"):
            o["pid"] = pid(oid[len("PARAMETER_"):])
        else:
            o["button"] = BUTTON_NUMBERS[oid]
        o["devices"] = {}
        for d in DEVICES:
            rows = [r for r in jacks.get(d, []) if r[0] == model and r[1] == name]
            if len(rows) != 1 or rows[0][2] != oid:
                raise SystemExit(f"web-data: {model} on {d}: mappings.md has {rows} for output {name} ({oid})")
            o["devices"][d] = rows[0][3]
        outs.append(o)
    for d in DEVICES:
        extra = sorted({r[1] for r in jacks.get(d, []) if r[0] == model} - {o["name"] for o in outs})
        if extra:
            raise SystemExit(f"web-data: {model} on {d}: mappings.md has outputs {extra} that params.json does not route")
    return outs


# the buttons a model reads (params.json "buttons", issue a13e3dbd): the OwlProgram id of each "owl", and its
# button number (OpenWareMidiControl.h: BUTTON_A..D 4..7), which the device drawings' buttons press
BUTTON_IDS = {"B1": "BUTTON_A", "B2": "BUTTON_B", "B3": "BUTTON_C", "B4": "BUTTON_D"}

# What each button does (issue 2fa19418), as each model's DESIGN.md says, for tools/webtest's button test:
#   trigger  the model is silent with the input silent until a press fires it (a pulse, a burst);
#   reset    a free-running model whose press restarts its phase (a jump of the output, the ramp from its start);
#   stop     a press ends what a trigger started.
# Kept here, not in params.json, as scripts/prepare-patch.py writes params.json's buttons. A model with a button
# missing here is an error: a new button needs its kind.
BUTTON_KINDS = {
    "bernoulli-gate": {"ButtonA": "trigger"},  # tosses the coin: pulse A or B
    "poisson-cloud": {"ButtonA": "trigger", "ButtonB": "stop"},  # starts a burst; ends it
    "ufo": {"ButtonA": "reset"},  # the trigger: restarts the cycle (D68)
    "ufo-core": {"ButtonA": "reset"},  # the trigger: restarts the cycle (D73)
    "ufo-core-simple": {"ButtonA": "reset"},  # the trigger: restarts the cycle (D68)
}


def model_buttons(model, pj, rows):
    """The buttons a model reads, for the page: name, OwlProgram id, button number, kind (BUTTON_KINDS) and the
    control on each device (docs/mappings.md's button rows, parse_mappings(buttons=True))."""
    out = []
    for b in pj.get("buttons", []):
        bid = BUTTON_IDS.get(b["owl"])
        if not bid:
            raise SystemExit(f"web-data: {model}: button {b}")
        kind = BUTTON_KINDS.get(model, {}).get(b["name"])
        if kind not in ("trigger", "reset", "stop"):
            raise SystemExit(f"web-data: {model}: button {b['name']} has no kind in BUTTON_KINDS (trigger, reset, stop)")
        # the readable name the page shows, "Button A" (issue 2470592c); "param" is GenPatch's name, ButtonA
        e = {"name": "Button " + bid[-1], "param": b["name"], "id": bid, "button": 4 + "ABCD".index(bid[-1]),
             "kind": kind, "devices": {}}
        for d in DEVICES:
            got = [r for r in rows.get(d, []) if r[0] == model and r[1] == b["name"]]
            if len(got) != 1 or got[0][2] != bid:
                raise SystemExit(f"web-data: {model} on {d}: mappings.md has {got} for button {b['name']} ({bid})")
            e["devices"][d] = got[0][3]
        out.append(e)
    for d in DEVICES:
        extra = sorted({r[1] for r in rows.get(d, []) if r[0] == model} - {b["param"] for b in out})
        if extra:
            raise SystemExit(f"web-data: {model} on {d}: mappings.md has buttons {extra} that params.json does not list")
    return out


def web_build(model, route):
    return os.path.join(ROOT, "build", "patches", model, route, "web", "web", "patch.js")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--build", action="store_true", help="build the missing web builds (scripts/build-patches.sh)")
    a = ap.parse_args()

    tables = parse_mappings(os.path.join(ROOT, "docs", "mappings.md"))
    jacks = parse_mappings(os.path.join(ROOT, "docs", "mappings.md"), outputs=True)
    btn_rows = parse_mappings(os.path.join(ROOT, "docs", "mappings.md"), buttons=True)
    mapped = None
    for d in DEVICES:
        ms = {row[0] for row in tables.get(d, [])}
        mapped = ms if mapped is None else mapped & ms
    models = sorted(mapped or [])
    models = [m for m in models if os.path.isdir(os.path.join(ROOT, "patches", m))]

    out_models, skipped, ready = [], [], []
    for m in models:
        missing = [r for r in ROUTES if not os.path.exists(web_build(m, r))]
        if missing and a.build:
            cmd = [os.path.join(ROOT, "scripts", "build-patches.sh"), "-m", m, "-t", "web"]
            for r in missing:
                cmd += ["-r", r]
            subprocess.run(cmd, cwd=ROOT, check=False)
            missing = [r for r in ROUTES if not os.path.exists(web_build(m, r))]
        if missing:
            skipped.append((m, f"{m} (no web build of {', '.join(missing)}; run with --build)"))
        else:
            ready.append(m)
    # the guard: never empty the page or drop a model from it for want of a build (only an unmapped model leaves)
    try:
        on_page = {x["model"] for x in json.load(open(os.path.join(WEB, "data", "models.json"), encoding="utf-8"))["models"]}
    except (OSError, ValueError, KeyError, TypeError):
        on_page = set()
    dropped = sorted(m for m, _ in skipped if m in on_page)
    if models and not ready or dropped:
        why = ("no web builds under build/patches/" if not ready
               else f"would drop {', '.join(dropped)} from the page (no web build)")
        raise SystemExit(f"web-data: {why}: nothing written (run scripts/web-data.py --build)")
    os.makedirs(os.path.join(WEB, "patches"), exist_ok=True)
    for m in ready:
        pj = json.load(open(os.path.join(ROOT, "patches", m, "params.json"), encoding="utf-8"))
        params = pj["parameters"]
        fp, gp, uq = faust_params(m), gen_params(m), unquantized(m)
        desc, does, route = design_info(m)
        plist = []
        for p in params:
            f, g = fp.get(p["name"]), gp.get(p["name"])
            if f is None:
                raise SystemExit(f"web-data: {m}: parameter {p['name']} not in the Faust program")
            if g is None or g["init"] is None:
                raise SystemExit(f"web-data: {m}: parameter {p['name']} not in the gen~ export")
            if f["owl"] != p["owl"]:
                raise SystemExit(f"web-data: {m}: {p['name']} is [OWL:{f['owl']}] in Faust, {p['owl']} in params.json")
            # min, max and init are the Faust route's; routes gives each route's own (the page uses those)
            plist.append({"name": p["name"], "id": p["owl"], "pid": pid(p["owl"]),
                          "min": f["min"], "max": f["max"], "init": f["init"], "step": f["step"],
                          "unit": f["unit"], "scale": p.get("scale", f["scale"]), "does": does.get(p["name"], ""),
                          "routes": {"faust": {"min": f["min"], "max": f["max"], "init": f["init"]}, "gen": g}})
            if p["name"] in uq:
                plist[-1]["unquantized"] = uq[p["name"]]
        names = {p["name"]: p for p in plist}
        devices = {}
        for d in DEVICES:
            rows = [r for r in tables[d] if r[0] == m]
            got = {r[1] for r in rows}
            if got != set(names):
                raise SystemExit(f"web-data: {m} on {d}: mappings.md has {sorted(got)}, params.json {sorted(names)}")
            ctl = {}
            for _, name, owl, text in rows:
                if owl != names[name]["id"]:
                    raise SystemExit(f"web-data: {m} on {d}: {name} is {owl} in mappings.md, {names[name]['id']} in params.json")
                ctl[name] = dict(parse_control(d, text), text=text)
            devices[d] = ctl
        outs = model_outputs(m, pj, jacks)
        files = {}
        for r in ROUTES:
            rel = f"patches/{m}.{r}.js"
            shutil.copyfile(web_build(m, r), os.path.join(WEB, rel))
            files[r] = rel
        entry = {"model": m, "description": desc, "route": route or "faust", "route_chosen": bool(route),
                 "files": files, "parameters": plist, "devices": devices}
        if pj.get("outputs"):
            entry["audio"] = {side: [o["output"] for o in pj["outputs"] if o["to"] == side] for side in ("left", "right")}
            entry["outputs"] = outs
        btns = model_buttons(m, pj, btn_rows)
        if btns:
            entry["buttons"] = btns
        fw = firmware_only(m)
        if fw:
            entry["firmware"] = fw
        out_models.append(entry)

    keep = {os.path.basename(f) for mm in out_models for f in mm["files"].values()}
    for f in os.listdir(os.path.join(WEB, "patches")):
        if f.endswith(".js") and f not in keep:
            os.remove(os.path.join(WEB, "patches", f))
    data = {"schema": "owl-gen-patches/web/1", "generated_by": "scripts/web-data.py",
            "notice": "The model data (parameters, descriptions) derives from Max Bruckert's GEN-patches and "
                      "GRAME's Faust ports (faust-gen-patches), MIT: see ../LICENSE-MIT and ../ATTRIBUTIONS.md.",
            "devices": DEVICES, "models": out_models}
    os.makedirs(os.path.join(WEB, "data"), exist_ok=True)
    with open(os.path.join(WEB, "data", "models.json"), "w", encoding="utf-8") as fh:
        json.dump(data, fh, indent=1, ensure_ascii=False)
        fh.write("\n")
    print(f"web-data: {len(out_models)} models: {', '.join(x['model'] for x in out_models)}")
    for _, s in skipped:
        print(f"web-data: skipped {s}", file=sys.stderr)


if __name__ == "__main__":
    main()
