#!/usr/bin/env python3
"""Check the web page (DEL6) without a browser, a build or hardware: fast, standard library only.

    scripts/check-web.py [--strict]

- the page's files exist (index.html, style.css, tables.css, app.js, devices.js, names.js, owl-worklet.js,
  data/models.json) and reference each other;
- data/models.json lists the five devices, and every model in it has a control for every parameter on every
  device, and both routes' patch files (web/patches/<model>.<route>.js, OwlProgram web builds);
- the data matches docs/mappings.md (the same parameters, OwlProgram ids and control text per device, and the
  structured control that scripts/web-data.py derives from the text) and patches/<model>/params.json, and each
  parameter's per-route range and default match the Faust data and the gen~ export, and its `unquantized`
  routes the hand-quantized menus of the Faust program that the Gen route does not quantize (web-data.py
  unquantized; a route the data marks but the sources now quantize is a note until web-data.py --build);
- an adapted model's routed outputs (params.json "outputs", D49) are in the data with their jack on every
  device, as docs/mappings.md's output rows give them (scripts/web-data.py model_outputs), and its audio
  routing (which port outputs the page plays on left and right);
- the buttons a model reads (params.json "buttons", issue a13e3dbd) are in the data with their control on every
  device, as docs/mappings.md's button rows give them (scripts/web-data.py model_buttons);
- web/patches/ holds no file the data does not use.

A model that docs/mappings.md maps on every device but that is not on the page yet is reported; with --strict
it is an error (DEL6 is done when every model plays). Exit 1 on any error.
"""
import importlib.util, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, "web")
FILES = ["index.html", "style.css", "tables.css", "app.js", "devices.js", "names.js", "owl-worklet.js", "data/models.json"]

spec = importlib.util.spec_from_file_location("web_data", os.path.join(ROOT, "scripts", "web-data.py"))
wd = importlib.util.module_from_spec(spec)
spec.loader.exec_module(wd)


def main():
    strict = "--strict" in sys.argv[1:]
    errs, notes = [], []
    for f in FILES:
        if not os.path.isfile(os.path.join(WEB, f)):
            errs.append(f"web/{f} missing")
    if errs:
        return report(errs, notes)
    read = lambda f: open(os.path.join(WEB, f), encoding="utf-8").read()
    html, app = read("index.html"), read("app.js")
    for ref in ("style.css", "tables.css", "app.js"):
        if ref not in html:
            errs.append(f"web/index.html does not load {ref}")
    for ref in ("./devices.js", "./names.js", "owl-worklet.js", "data/models.json"):
        if ref not in app:
            errs.append(f"web/app.js does not use {ref}")
    for f in ("app.js", "devices.js", "names.js", "owl-worklet.js", "style.css", "tables.css", "index.html"):
        if "GPLv3" not in read(f)[:400]:
            errs.append(f"web/{f}: no license line in its header")

    data = json.loads(read("data/models.json"))
    if data.get("schema") != "owl-gen-patches/web/1":
        errs.append("data/models.json: schema is not owl-gen-patches/web/1")
    if "MIT" not in data.get("notice", ""):
        errs.append("data/models.json: no MIT notice (its model data derives from the models and the Faust ports)")
    if data.get("devices") != wd.DEVICES:
        errs.append(f"data/models.json: devices {data.get('devices')} are not {wd.DEVICES}")
    devjs = read("devices.js")
    for d in wd.DEVICES:
        if not re.search(rf"^\s*{d}: \{{", devjs, re.M):
            errs.append(f"web/devices.js has no drawing of the {d}")

    tables = wd.parse_mappings(os.path.join(ROOT, "docs", "mappings.md"))
    jacks = wd.parse_mappings(os.path.join(ROOT, "docs", "mappings.md"), outputs=True)
    btn_rows = wd.parse_mappings(os.path.join(ROOT, "docs", "mappings.md"), buttons=True)
    used = set()
    page = set()
    for m in data.get("models", []):
        name = m.get("model")
        page.add(name)
        where = f"data/models.json {name}"
        pj_path = os.path.join(ROOT, "patches", name, "params.json")
        if not os.path.isfile(pj_path):
            errs.append(f"{where}: no patches/{name}/params.json")
            continue
        pjall = json.load(open(pj_path, encoding="utf-8"))
        pj = {p["name"]: p for p in pjall["parameters"]}
        try:
            want_outs = wd.model_outputs(name, pjall, jacks) if pjall.get("outputs") else None
        except SystemExit as e:
            errs.append(f"{where}: {e}")
            want_outs = m.get("outputs")
        if m.get("outputs") != want_outs:
            errs.append(f"{where}: outputs {m.get('outputs')}, params.json and docs/mappings.md give {want_outs}")
        try:
            want_btns = wd.model_buttons(name, pjall, btn_rows) or None
        except SystemExit as e:
            errs.append(f"{where}: {e}")
            want_btns = m.get("buttons")
        if m.get("buttons") != want_btns:
            errs.append(f"{where}: buttons {m.get('buttons')}, params.json and docs/mappings.md give {want_btns}")
        if pjall.get("outputs"):
            audio = {side: [o["output"] for o in pjall["outputs"] if o["to"] == side] for side in ("left", "right")}
            if m.get("audio") != audio:
                errs.append(f"{where}: audio {m.get('audio')}, params.json routes {audio}")
        params = {p["name"]: p for p in m.get("parameters", [])}
        try:
            gp = wd.gen_params(name)
        except (OSError, KeyError, RuntimeError, ValueError, AttributeError) as e:
            errs.append(f"{where}: cannot read the gen~ export's parameters: {e}")
            gp = {}
        try:
            uq = wd.unquantized(name)
        except OSError as e:
            errs.append(f"{where}: cannot read the Faust program: {e}")
            uq = {}
        for pn, p in params.items():
            if p.get("unquantized") != uq.get(pn):
                if set(uq.get(pn) or []) < set(p.get("unquantized") or []):
                    # the sources now quantize a route the data still marks: its patch file was built before,
                    # and is as unquantized as the data says until web-data.py --build rebuilds it
                    notes.append(f"{where}: {pn} unquantized {p.get('unquantized')}, the sources quantize it "
                                 f"({uq.get(pn)}): rerun scripts/web-data.py --build")
                else:
                    errs.append(f"{where}: {pn} unquantized {p.get('unquantized')}, the sources give {uq.get(pn)}")
            routes = p.get("routes") or {}
            own = {k: p.get(k) for k in ("min", "max", "init")}
            if routes.get("faust") != own:
                errs.append(f"{where}: {pn} routes.faust {routes.get('faust')} is not its Faust range and default {own}")
            if gp and routes.get("gen") != gp.get(pn):
                errs.append(f"{where}: {pn} routes.gen {routes.get('gen')}, the gen~ export has {gp.get(pn)}")
        if list(params) != list(pj):
            errs.append(f"{where}: parameters {list(params)} are not params.json's {list(pj)}")
        for pn, p in params.items():
            q = pj.get(pn)
            if q and (p.get("id") != q["owl"] or p.get("pid") != wd.pid(q["owl"])):
                errs.append(f"{where}: {pn} is {p.get('id')}/{p.get('pid')}, params.json {q['owl']}")
            for k in ("min", "max", "init"):
                if not isinstance(p.get(k), (int, float)):
                    errs.append(f"{where}: {pn} has no {k}")
            if isinstance(p.get("min"), (int, float)) and isinstance(p.get("max"), (int, float)) and not p["min"] < p["max"]:
                errs.append(f"{where}: {pn} range {p['min']}..{p['max']}")
        for r in wd.ROUTES:
            f = (m.get("files") or {}).get(r)
            if not f or not os.path.isfile(os.path.join(WEB, f)):
                errs.append(f"{where}: no {r} patch file ({f})")
                continue
            used.add(os.path.normpath(f))
            with open(os.path.join(WEB, f), encoding="utf-8", errors="replace") as fh:
                if "WEB_setup" not in fh.read():
                    errs.append(f"{where}: web/{f} is not an OwlProgram web build (no WEB_setup)")
        if m.get("route") not in wd.ROUTES:
            errs.append(f"{where}: route {m.get('route')!r}")
        for d in wd.DEVICES:
            ctl = (m.get("devices") or {}).get(d)
            rows = {r[1]: r for r in tables.get(d, []) if r[0] == name}
            if not ctl:
                errs.append(f"{where}: no data for the {d}")
                continue
            if set(ctl) != set(params):
                errs.append(f"{where} on the {d}: controls for {sorted(ctl)}, parameters {sorted(params)}")
            if set(rows) != set(params):
                errs.append(f"{where} on the {d}: docs/mappings.md has {sorted(rows)}, the page {sorted(params)}")
            for pn, c in ctl.items():
                row = rows.get(pn)
                if not row:
                    continue
                if pn in params and row[2] != params[pn].get("id"):
                    errs.append(f"{where} on the {d}: {pn} is PARAMETER_{row[2]} in docs/mappings.md, {params[pn].get('id')} on the page")
                if c.get("text") != row[3]:
                    errs.append(f"{where} on the {d}: {pn} control {c.get('text')!r}, docs/mappings.md {row[3]!r}")
                    continue
                try:
                    want = dict(wd.parse_control(d, row[3]), text=row[3])
                except ValueError as e:
                    errs.append(str(e))
                    continue
                if c != want:
                    errs.append(f"{where} on the {d}: {pn} control {c}, docs/mappings.md gives {want}")

    pdir = os.path.join(WEB, "patches")
    for f in sorted(os.listdir(pdir)) if os.path.isdir(pdir) else []:
        if os.path.normpath(f"patches/{f}") not in used:
            errs.append(f"web/patches/{f} is not used by data/models.json")

    mapped = None
    for d in wd.DEVICES:
        ms = {r[0] for r in tables.get(d, [])}
        mapped = ms if mapped is None else mapped & ms
    missing = sorted(m for m in (mapped or set()) - page if os.path.isdir(os.path.join(ROOT, "patches", m)))
    if missing:
        (errs if strict else notes).append(
            f"mapped on every device but not on the page: {', '.join(missing)} (scripts/web-data.py --build)")
    return report(errs, notes, len(page))


def report(errs, notes, n=0):
    for e in errs:
        print(f"check-web: {e}", file=sys.stderr)
    for e in notes:
        print(f"check-web: note: {e}")
    if errs:
        return 1
    print(f"check-web: ok ({n} models on the page, {len(wd.DEVICES)} devices)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
