#!/usr/bin/env python3
"""Generate the data sections of README.md and ATTRIBUTIONS.md (DEL7, release) from the committed data.

    scripts/readme.py [--check]

Writes the text between `<!-- readme.py:NAME -->` and `<!-- /readme.py:NAME -->` marker lines, leaving the
prose around them alone; idempotent. --check writes nothing and exits 1 when a section is not the one the data
gives (scripts/check.sh runs it): after a merge that adds a model or results, rerun the script. Nothing about a
model is written by hand. The sections and what they read:

  README.md models        patches/*/params.json, patches/*/DESIGN.md (the first sentence of Model, the in / out
                          and G1 adaptation of Inputs and outputs and Adaptations, the route of Route; a model
                          without DESIGN.md gets a row saying its design is pending), the Max export's in / out
                          counts when DESIGN.md gives none, docs/mappings.md (the devices it is mapped on),
                          results/heap.json (not offered on OWL1: not on the Modular), results/device-genius.json
  README.md devices       docs/devices.md (its Summary table)
  README.md results       results/*.json, docs/decisions.md, docs/mappings.md
  ATTRIBUTIONS.md rules   the license rules of scripts/check-license.py (RULES)
  ATTRIBUTIONS.md models  patches/*/: the files of each route, and whether the export is edited by hand (the
                          "owl-gen-patches: edited by hand" line at the top of the .cpp)

Standard library only.
"""
import argparse, glob, importlib.util, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# the page's order (web/app.js DEVICE_ORDER, issue bde5fcd9)
DEVICES = ["Witch", "Modular", "Lich", "Genius", "Magus"]
PLATFORM_OF = {"Modular": "OWL1"}  # D1; the others are OWL2 or OWL3, all offered when the model fits OWL2/OWL3
# the devices with both an OWL2 and an OWL3 firmware (docs/devices.md); the Genius runs OWL3 only
DUAL_FIRMWARE = ["Witch", "Magus", "Lich"]


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(ROOT, "scripts", file))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


webdata = _load("webdata", "web-data.py")
license_ = _load("checklicense", "check-license.py")


def read(*p):
    with open(os.path.join(ROOT, *p), encoding="utf-8") as fh:
        return fh.read()


def jload(*p):
    try:
        return json.loads(read(*p))
    except (OSError, ValueError):
        return None


def models():
    d = os.path.join(ROOT, "patches")
    return sorted(m for m in os.listdir(d) if os.path.isfile(os.path.join(d, m, "params.json")))


def section(text, name):
    m = re.search(rf"^## {re.escape(name)}\s*\n(.*?)(?=^## |\Z)", text, re.M | re.S)
    return m.group(1) if m else ""


def first_sentence(desc):
    s = re.split(r"(?<=[.!?])\s+(?=[A-Z])", desc.strip())[0]
    s = re.sub(r"\s*\([^()]*\)", "", s)
    for sep in (": ", "; "):
        if len(s) > 90 and sep in s:
            s = s.split(sep)[0] + "."
    s = s.rstrip(".") + "."
    return s.replace("|", "/")


def export_io(m, gen):
    try:
        cpp = read("patches", m, "gen", gen + ".cpp")
    except OSError:
        return None
    i = re.search(r"gen_kernel_numins = (\d+);", cpp)
    o = re.search(r"gen_kernel_numouts = (\d+);", cpp)
    return (int(i.group(1)), int(o.group(1))) if i and o else None


def decision_ids(text):
    out = []
    for d in re.findall(r"\bD(\d+)\b", text):
        if "D" + d not in out:
            out.append("D" + d)
    return out


def model_info(m, mapped, heap, genius):
    pj = json.loads(read("patches", m, "params.json"))
    has_design = os.path.exists(os.path.join(ROOT, "patches", m, "DESIGN.md"))
    design = read("patches", m, "DESIGN.md") if has_design else ""
    desc, _, route = webdata.design_info(m)
    info = {"model": m, "design": has_design}
    info["what"] = first_sentence(desc) if desc else "Ported; design pending."
    # in / out: the source's, as DESIGN.md states it, then what the OWL port has
    io_text = section(design, "Inputs and outputs") + section(design, "Adaptations")
    adapted = re.search(r"(\d+) in / (\d+) out to 2 / 2", io_text)
    src = re.search(r"(\d+) in / (\d+) out", io_text)
    words = {"one": 1, "two": 2, "three": 3, "four": 4}
    outs = re.search(r"the source has (one|two|three|four|\d+) outputs?", io_text)
    e = export_io(m, pj.get("gen", m.replace("-", "_")))
    if adapted:
        io = "%s / %s → 2 / 2" % adapted.groups()
    elif src and src.groups() != ("2", "2"):
        io = "%s / %s → 2 / 2" % src.groups()
    elif outs and e:
        n = outs.group(1)
        io = "%d / %s → 2 / 2" % (e[0], words.get(n, n))
    else:
        io = ("%d / %d" % e if e == (2, 2) else "%d / %d → 2 / 2" % e) if e else "?"
    extra = [o["to"] for o in pj.get("outputs", []) if o["to"] not in ("left", "right")]
    if extra:
        io += " + " + ", ".join(dict.fromkeys(extra))
    info["io"] = io if has_design else "pending"
    if not has_design:
        info["adaptation"] = "pending"
    else:
        bullets = re.split(r"\n- ", "\n" + section(design, "Adaptations"))
        ids = []
        for b in bullets:
            if re.search(r"\bG1\b", b):
                # the decisions of the adaptation, not those of an aside in parentheses (a taper, D4)
                b = re.sub(r"\((?![^()]*\bG1\b)[^()]*\)", "", b)
                ids += [d for d in decision_ids(b) if d not in ids]
        info["adaptation"] = ", ".join(ids) if ids else "none"
    if route:
        rd = re.search(r"\*\*(?:Faust|Gen)\*\*\s*\(([^)]*)\)", section(design, "Route"))
        ids = decision_ids(rd.group(1)) if rd else []
        info["route"] = route.capitalize() + (" (%s)" % ", ".join(ids) if ids else "")
    else:
        info["route"] = "pending"
    # devices: those docs/mappings.md maps it on; not the Modular when it is not offered on OWL1 (heap.json)
    devs = [d for d in DEVICES if m in mapped.get(d, set())]
    rows = [r for r in heap if r["model"] == m and (not route or r["route"] == route)]
    for d, p in PLATFORM_OF.items():
        if any(r["platforms"].get(p) == "not-offered" for r in rows) and d in devs:
            devs.remove(d)
    info["devices"] = ("all five" if devs == DEVICES else ", ".join(devs)) if devs else "not mapped yet"
    # not offered on OWL2 (D111): the dual-firmware devices on their OWL3 firmware only
    dual = [d for d in devs if d in DUAL_FIRMWARE]
    if dual and any(r["platforms"].get("OWL2") == "not-offered" for r in rows):
        rest = [d for d in devs if d not in dual]
        info["devices"] = "; ".join(([", ".join(rest)] if rest else []) + [", ".join(dual) + " on OWL3 firmware"])
    # Genius CPU %, the chosen route first
    cpu = {r["route"]: r["cpu_pct"] for r in genius if r["model"] == m and r["status"] == "ok"
           and r.get("cpu_pct") is not None}
    if not cpu:
        info["genius"] = "not run"
    elif route in cpu:
        other = [f"{r.capitalize()} {v}" for r, v in sorted(cpu.items()) if r != route]
        info["genius"] = f"**{cpu[route]}**" + (f" ({', '.join(other)})" if other else "")
    else:
        info["genius"] = ", ".join(f"{r.capitalize()} {v}" for r, v in sorted(cpu.items()))
    return info


def mapped_models():
    tables = webdata.parse_mappings(os.path.join(ROOT, "docs", "mappings.md"))
    return {d: {r[0] for r in rows} for d, rows in tables.items()}


def gen_models():
    mapped = mapped_models()
    heap = (jload("results", "heap.json") or {}).get("rows", [])
    genius = (jload("results", "device-genius.json") or {}).get("rows", [])
    infos = [model_info(m, mapped, heap, genius) for m in models()]
    web = {x["model"] for x in (jload("web", "data", "models.json") or {}).get("models", [])}
    out = ["| Model | What it does | In / out | Adaptation (G1) | Route | Devices | Genius CPU % |",
           "|---|---|---|---|---|---|---:|"]
    for i in infos:
        link = f"patches/{i['model']}/" + ("DESIGN.md" if i["design"] else "")
        out.append(f"| [{i['model']}]({link}) | {i['what']} | {i['io']} | {i['adaptation']} | {i['route']} "
                   f"| {i['devices']} | {i['genius']} |")
    designed = sum(i["design"] for i in infos)
    on_web = sum(i["model"] in web for i in infos)
    pending = [i["model"] for i in infos if not i["design"]]
    out += ["", f"{len(infos)} models with the sources of both routes, {designed} with a design and mapping, {on_web} on the "
            "web page" + (f"; design pending: {', '.join(pending)}" if pending else "") + "."]
    out += ["", "*In / out*: the source's audio inputs and outputs, then the OWL port's (2 / 2), with the outputs "
            "routed to output parameters (F, G) or gate outputs (PUSH, B2, B6), D49. *Adaptation*: the decisions "
            "of the 2 in / 2 out adaptation (G1), in [docs/decisions.md](docs/decisions.md). *Route*: the source "
            "chosen for the device, the Faust port or the Max export, and the decision. *Devices*: those "
            "[docs/mappings.md](docs/mappings.md) maps it on (not on the Modular when its memory does not fit "
            "OWL1, [results/heap.md](results/heap.md); *on OWL3 firmware*: not offered on OWL2 firmware, so the "
            "Witch, Magus and Lich run it on their OWL3 firmware only, D111). *Genius CPU %*: the chosen route in bold, measured on the "
            "Genius ([results/device-genius.md](results/device-genius.md))."]
    return "\n".join(out)


def gen_devices():
    text = section(read("docs", "devices.md"), "Summary")
    lines = [l for l in text.splitlines() if l.startswith("|")]
    rows = [[c.strip() for c in l.strip().strip("|").split("|")] for l in lines]
    head = rows[0]
    want = ["Device", "Platform", "MCU", "Audio in/out", "Knobs", "Encoders", "CV in", "CV out", "Buttons",
            "Gate in", "Gate out", "Screen"]
    idx = [head.index(w) for w in want]
    out = ["| " + " | ".join(want) + " |", "|" + "---|" * len(want)]
    for r in rows[2:]:
        if r[0] in DEVICES:
            out.append("| " + " | ".join(r[i] for i in idx) + " |")
        if len(out) == 2 + len(DEVICES):
            break
    return "\n".join(out)


def _range(vals):
    vals = sorted(vals)
    return "–" if not vals else (f"{vals[0]}" if vals[0] == vals[-1] else f"{vals[0]}..{vals[-1]}")


def gen_results():
    out = []
    nat = (jload("results", "native.json") or {}).get("rows", [])
    if nat:
        ms = sorted({r["model"] for r in nat})
        ok = sum(r["status"] == "ok" for r in nat)
        exact = sorted({r["model"] for r in nat if (r.get("agreement") or {}).get("max_abs_err") == 0})
        out.append(f"- **Native** ([results/native.md](results/native.md)): {len(ms)} models, {len(nat)} rows "
                   f"(model and route), {ok} ok (finite, not silent); the two routes bit-exact on {len(exact)} "
                   f"models. Host: {', '.join(sorted({r['host']['cpu'] for r in nat}))}.")
    for d in DEVICES:
        dev = jload("results", f"device-{d.lower()}.json")
        if not dev:
            continue
        rows = [r for r in dev["rows"] if r["route"] != "idle"]
        ok = [r for r in rows if r["status"] == "ok"]
        fw = ", ".join(sorted({r["firmware"] for r in rows if r.get("firmware")}))
        bs = ", ".join(str(b) for b in sorted({r["block_size"] for r in rows if r.get("block_size")}))
        out.append(f"- **{d}** ({dev['platform']}, [results/device-{d.lower()}.md](results/device-{d.lower()}.md)): "
                   f"{len({r['model'] for r in rows})} models, {len(rows)} rows, {len(ok)} ok; CPU "
                   f"{_range([r['cpu_pct'] for r in ok if r.get('cpu_pct') is not None])} %; firmware {fw}, "
                   f"block size {bs}.")
    missing = [d for d in DEVICES if not jload("results", f"device-{d.lower()}.json")]
    if missing:
        out.append(f"- No device results yet for: {', '.join(missing)}.")
    heap = (jload("results", "heap.json") or {}).get("rows", [])
    if heap:
        over = [f"{r['model']} {r['route']}" for r in heap if "over" in r["platforms"].values()]
        no1 = sorted({r["model"] for r in heap if r["platforms"].get("OWL1") == "not-offered"})
        no2 = sorted({r["model"] for r in heap if r["platforms"].get("OWL2") == "not-offered"})
        out.append(f"- **Memory** ([results/heap.md](results/heap.md)): {len({r['model'] for r in heap})} models, "
                   f"the heap each route allocates at load against each platform's RAM; "
                   f"{len(over) or 'none'} over" + (f" ({', '.join(over)})" if over else "") +
                   f"; not offered on OWL1 (the Modular, 1M): {', '.join(no1) or 'none'}" +
                   (f"; not offered on OWL2 firmware (the Witch, Magus and Lich on their OWL3 firmware only): "
                    f"{', '.join(no2)}" if no2 else "") + ".")
    dec = re.findall(r"^## (D\d+)\.", read("docs", "decisions.md"), re.M)
    if dec:
        out.append(f"- **Decisions** ([docs/decisions.md](docs/decisions.md)): {dec[0]}..{dec[-1]}, numbered and "
                   "dated. **Mappings** ([docs/mappings.md](docs/mappings.md)): every designed model's controls on "
                   "every device, one table per device.")
    return "\n".join(out)


def gen_attr_rules():
    out = ["| Files | License | What |", "|---|---|---|"]
    for g, lic, what in license_.RULES:
        out.append(f"| `{g}` | {lic} | {what} |")
    out += ["", "The first rule a file matches applies; `scripts/check-license.py` fails on a file no rule matches, "
            "and checks the notices marked *checked*."]
    return "\n".join(out)


def gen_attr_models():
    out = ["| Model | Faust route (MIT) | Gen route: Max export (GPLv3) | Export edited for OWL |", "|---|---|---|---|"]
    for m in sorted(d for d in os.listdir(os.path.join(ROOT, "patches"))
                    if os.path.isdir(os.path.join(ROOT, "patches", d))):
        base = os.path.join(ROOT, "patches", m)
        faust = sorted(os.path.basename(p) for p in glob.glob(os.path.join(base, "faust", "*")))
        gen = sorted(os.path.basename(p) for p in glob.glob(os.path.join(base, "gen", "*"))
                     if os.path.basename(p) != "GenParameterMap.h")
        edited = any("owl-gen-patches: edited by hand" in open(p, encoding="utf-8", errors="replace").read(2000)
                     for p in glob.glob(os.path.join(base, "gen", "*.cpp")))
        out.append(f"| {m} | {', '.join(f'`{f}`' for f in faust) or '–'} | "
                   f"{', '.join(f'`{f}`' for f in gen) or '–'} | "
                   f"{'yes (its changes at the top of the `.cpp`)' if edited else 'no'} |")
    return "\n".join(out)


SECTIONS = {"README.md": {"models": gen_models, "devices": gen_devices, "results": gen_results},
            "ATTRIBUTIONS.md": {"rules": gen_attr_rules, "models": gen_attr_models}}


def render(text, gens, path):
    for name, fn in gens.items():
        pat = re.compile(rf"(<!-- readme\.py:{name} -->\n)(.*?)(<!-- /readme\.py:{name} -->)", re.S)
        if not pat.search(text):
            raise SystemExit(f"readme: {path}: no <!-- readme.py:{name} --> ... <!-- /readme.py:{name} --> markers")
        body = fn().rstrip("\n") + "\n"
        text = pat.sub(lambda mm: mm.group(1) + body + mm.group(3), text, count=1)
    return text


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--check", action="store_true", help="write nothing; exit 1 if a section is out of date")
    a = ap.parse_args()
    stale = []
    for path, gens in SECTIONS.items():
        old = read(path)
        new = render(old, gens, path)
        if new != old:
            if a.check:
                stale.append(path)
            else:
                with open(os.path.join(ROOT, path), "w", encoding="utf-8") as fh:
                    fh.write(new)
                print(f"readme: wrote {path}")
    if stale:
        print(f"readme: {', '.join(stale)} out of date: run scripts/readme.py")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
