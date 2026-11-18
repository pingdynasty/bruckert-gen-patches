#!/usr/bin/env python3
"""The OWL server patch record of a model, and the Source/metadata.h the server's patch builder makes from it.

    tools/owlserver/record.py <model> [--route faust|gen] [--json | --metadata | --github]
    tools/owlserver/record.py --table | --write | --check

The live OWL server (RebelTechnology/OwlServer) keeps each patch as a MongoDB record and builds it with
web/scripts/patch-builder/patch-builder.php (docs/owlserver.md). Only the record's `parameters` list (each
{id, name, io, type}), `inputs`, `outputs`, `name` and `github` (the source files, the first one built) reach the
build. This script writes the record a model needs from its patches/<model>/params.json:

  - every parameter of params.json: type "float", io "input", id the OWL parameter's index (A = 0 .. H = 7,
    AA = 8 .. DH = 39, as the server's availableParameterIds), its name;
  - every output to a parameter (params.json outputs, "to" a parameter id): type "float", io "output", named
    after params.json or, without a name there, the Faust port's bargraph label for that id;
  - every button input (params.json buttons, "owl" B1..B8): type "bool", io "input", id 79 + n (the server's
    80..87 for BUTTON_1..BUTTON_8);
  - every output to a button B1..B8: type "bool", io "output", id 79 + n. An output to PUSH (the push button
    gate, PatchButtonId 1) has no record id: the server's bool ids start at BUTTON_1 (80 - 80 + 4 = 4).

--metadata prints the Source/metadata.h that patch-builder.php writes for that record, byte for byte (its
"Generate metadata.h" block: parameters of type float, then buttons of type bool with id - 80 + 4, in record
order). --github prints the source files the record must list, the built one first. --table prints the
Markdown table of every model's record; --write puts it in docs/owlserver.md (between its records markers) and
--check (make check) exits 1 when the table there is not current.

GPLv3, owl-gen-patches (see ../../LICENSE, ../../ATTRIBUTIONS.md).
"""
import argparse
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
IDS = [c for c in "ABCDEFGH"] + [a + b for a in "ABCD" for b in "ABCDEFGH"]
DOC = os.path.join(ROOT, "docs", "owlserver.md")
BEGIN, END = "<!-- records: tools/owlserver/record.py --write -->", "<!-- /records -->"


def load(model):
    with open(os.path.join(ROOT, "patches", model, "params.json")) as f:
        return json.load(f)


def faust_labels(model):
    """{OWL id: label} of the Faust port's widgets and bargraphs, label without its metadata."""
    path = os.path.join(ROOT, "patches", model, "faust", model + ".dsp")
    labels = {}
    if os.path.exists(path):
        with open(path) as f:
            for m in re.finditer(r'"([^"\[]*?)\s*((?:\[[^\]]*\]\s*)*)"', f.read()):
                owl = re.search(r"\[OWL:([A-Z0-9]+)\]", m.group(2))
                if owl:
                    labels.setdefault(owl.group(1), m.group(1).strip())
    return labels


def record(model):
    """The server record's name, inputs, outputs and parameters, and the outputs it cannot hold."""
    d = load(model)
    labels = faust_labels(model)
    params, missing = [], []
    for p in d["parameters"]:
        params.append({"id": IDS.index(p["owl"]), "name": p["name"], "io": "input", "type": "float"})
    for o in d.get("outputs", []):
        to = o["to"]
        name = o.get("name") or labels.get(to) or "out%d>" % o["output"]
        if to in IDS:
            params.append({"id": IDS.index(to), "name": name, "io": "output", "type": "float"})
        elif re.fullmatch(r"B[1-8]", to):
            params.append({"id": 79 + int(to[1]), "name": name, "io": "output", "type": "bool"})
        elif to not in ("left", "right"):
            missing.append("out%d to %s" % (o["output"], to))
    for b in d.get("buttons", []):
        if re.fullmatch(r"B[1-8]", b["owl"]):
            params.append({"id": 79 + int(b["owl"][1]), "name": b["name"], "io": "input", "type": "bool"})
        else:
            missing.append("button %s on %s" % (b["name"], b["owl"]))
    return {"name": model, "inputs": 2, "outputs": 2, "parameters": params}, missing


def github(model, route):
    """The record's source files for a route, the built one first (patch-builder.php builds sourceFiles[0])."""
    d = load(model)
    src = os.path.join("patches", model, route)
    first = model + ".dsp" if route == "faust" else d["gen"] + ".cpp"
    rest = sorted(f for f in os.listdir(os.path.join(ROOT, src)) if f != first and f != "faustflags")
    return [os.path.join(src, f) for f in [first] + rest]


def metadata(rec):
    """Source/metadata.h as patch-builder.php writes it (OwlServer master, read 2026-11-18)."""
    eol = "\n"
    params = [p for p in rec["parameters"] if p["type"] == "float"]
    buttons = [p for p in rec["parameters"] if p["type"] == "bool"]
    data = ("#define OWL_METADATA 1\n"
            'const char* PatchMetadata::name = "' + rec["name"] + '";\n'
            "const int PatchMetadata::channels_in = " + str(rec["inputs"]) + ";\n"
            "const int PatchMetadata::channels_out = " + str(rec["outputs"]) + ";\n"
            "const int PatchMetadata::parameter_count = " + str(len(params)) + ";\n"
            "const int PatchMetadata::button_count = " + str(len(buttons)) + ";" + eol)
    data += "const PatchMetadata::Control PatchMetadata::parameters[] = {" + eol
    for p in params:
        data += "{" + str(p["id"]) + ", "
        data += "CONTROL_INPUT" if p["io"] == "input" else "CONTROL_OUTPUT"
        data += ', "' + p["name"] + '"},' + eol
    data += "};" + eol
    data += "const PatchMetadata::Control PatchMetadata::buttons[] = {" + eol
    for b in buttons:
        data += "{ " + str(int(b["id"]) - 80 + 4) + ", "
        data += "CONTROL_INPUT" if b["io"] == "input" else "CONTROL_OUTPUT"
        data += ', "' + b["name"] + '"},' + eol
    data += "};" + eol
    return data


def owl_name(p):
    return IDS[p["id"]] if p["type"] == "float" else "B%d" % (p["id"] - 79)


def table():
    rows = ["| model | float inputs (id name) | float outputs | bool (id io name) | over 20 | past H / past BH "
            "| not in a record |",
            "|---|---|---|---|---|---|---|"]
    for model in sorted(os.listdir(os.path.join(ROOT, "patches"))):
        if not os.path.exists(os.path.join(ROOT, "patches", model, "params.json")):
            continue
        rec, missing = record(model)
        ps = rec["parameters"]
        fin = [p for p in ps if p["type"] == "float" and p["io"] == "input"]
        fout = [p for p in ps if p["type"] == "float" and p["io"] == "output"]
        bools = [p for p in ps if p["type"] == "bool"]
        nfloat = len(fin) + len(fout)
        cell = lambda l: ", ".join("%d %s" % (p["id"], p["name"]) for p in l) or "-"
        fin_ids = [p["id"] for p in fin]
        rows.append("| %s | %d: %s | %s | %s | %s | %d / %d | %s |" % (
            model, len(fin), cell(fin), cell(fout),
            ", ".join("%d %s %s" % (p["id"], p["io"], p["name"]) for p in bools) or "-",
            "yes (%d)" % nfloat if nfloat > 20 else "-", sum(i > 7 for i in fin_ids), sum(i > 23 for i in fin_ids),
            "; ".join(missing) or "-"))
    return "\n".join(rows) + "\n"


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("model", nargs="?")
    ap.add_argument("--route", choices=("faust", "gen"), default="gen")
    g = ap.add_mutually_exclusive_group()
    g.add_argument("--json", action="store_true")
    g.add_argument("--metadata", action="store_true")
    g.add_argument("--github", action="store_true")
    g.add_argument("--table", action="store_true")
    g.add_argument("--check", action="store_true")
    g.add_argument("--write", action="store_true")
    a = ap.parse_args()
    if a.table:
        sys.stdout.write(table())
        return
    if a.check or a.write:
        with open(DOC) as f:
            text = f.read()
        m = re.search(re.escape(BEGIN) + r"\n(.*?)" + re.escape(END), text, re.S)
        if not m:
            sys.exit("record.py: docs/owlserver.md has no %s ... %s section" % (BEGIN, END))
        if m.group(1) == table():
            return
        if a.check:
            sys.exit("record.py: docs/owlserver.md's record table is not current: tools/owlserver/record.py --write")
        with open(DOC, "w") as f:
            f.write(text[:m.start(1)] + table() + text[m.end(1):])
        return
    if not a.model:
        ap.error("a model, or --table")
    rec, missing = record(a.model)
    if a.metadata:
        sys.stdout.write(metadata(rec))
    elif a.github:
        print("\n".join(github(a.model, a.route)))
    else:
        rec["github"] = github(a.model, a.route)
        json.dump({"record": rec, "not_in_record": missing}, sys.stdout, indent=1)
        print()


if __name__ == "__main__":
    main()
