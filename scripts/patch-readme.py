#!/usr/bin/env python3
"""Write patches/<model>/README.md from params.json, the two route sources and a build summary.

    scripts/patch-readme.py [--summary build/patches/summary.tsv] [--date YYYY-MM-DD] <model>...

The README records the source commit, the licensing of each route, the parameter -> OWL id assignment (with
each route's range and default), and the targets that build with their binary sizes (from the summary of
scripts/build-patches.sh). Text between `<!-- notes -->` and `<!-- /notes -->` in an existing README is kept;
when patches/<model>/DESIGN.md exists, the Parameters section links to it. A model the summary has no build of
keeps its README's Builds table and date (regenerating the text only).
"""
import argparse
import datetime
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIDGET = re.compile(r'\b(?:hslider|vslider|nentry)\(\s*"([^"\[]*?)\s*(?:\[[^"]*)?"\s*,\s*([^,]+),\s*([^,]+),\s*([^,]+),')
NOTES = re.compile(r"<!-- notes -->\n(.*?)<!-- /notes -->", re.S)
# an existing README's Builds section: its date and its table
BUILDS = re.compile(r"## Builds\n\n`scripts/build-patches\.sh[^\n]*?(\d{4}-\d\d-\d\d)[^\n]*\n\n(.*?)\n\n## ", re.S)
TARGETS = ["OWL1", "OWL2", "OWL3", "native", "test", "web"]  # DEL2's targets (docs/decisions.md D1)
OUTPUT = {"OWL1": "patch.bin", "OWL2": "patch.bin", "OWL3": "patch.bin", "native": "Test/patch", "test": "Test/test",
          "web": "web/patch.js"}


def num(s):
    # an export literal's cast goes: ((t_sample)0.01) is 0.01
    s = re.sub(r"^\(\((?:int|t_sample|t_param|double|float)\)\s*([^()]+)\)$", r"\1", s.strip())
    try:
        v = float(s)
        return ("%g" % v)
    except ValueError:
        return s


def gen_params(cpp):
    out = {}
    for block in cpp.split("pi = self->__commonstate.params + ")[1:]:
        name = re.search(r'pi->name = "([^"]*)"', block).group(1)
        lo = re.search(r"pi->outputmin = ([^;]+);", block)
        hi = re.search(r"pi->outputmax = ([^;]+);", block)
        has = re.search(r"pi->hasminmax = (\w+);", block)
        out[name] = (num(lo.group(1)), num(hi.group(1))) if has and has.group(1) == "true" else None
    return out


def summary(path):
    rows = {}
    if os.path.exists(path):
        for line in open(path).read().splitlines()[1:]:
            f = line.split("\t")
            if len(f) >= 5:
                rows[(f[0], f[1], f[2])] = (f[3], f[4])  # the last line for a build wins
    return rows


def readme(model, rows, date):
    d = os.path.join(ROOT, "patches", model)
    p = json.load(open(os.path.join(d, "params.json")))
    gen = p["gen"]
    dsp = open(os.path.join(d, "faust", model + ".dsp")).read()
    faust = {m.group(1): (num(m.group(3)), num(m.group(4)), num(m.group(2))) for m in WIDGET.finditer(dsp)}
    cpp = open(os.path.join(d, "gen", gen + ".cpp")).read()
    genp = gen_params(cpp)
    # an export edited by scripts/prepare-patch.py (MODEL_FIXES "gen", docs/decisions.md D47) says so at its top
    export = ("edited by hand by `scripts/prepare-patch.py` (MODEL_FIXES \"gen\", `docs/decisions.md` D47, the"
              " edits marked at the top of the file)" if "owl-gen-patches: edited by hand" in cpp else "unchanged")
    old = open(os.path.join(d, "README.md")).read() if os.path.exists(os.path.join(d, "README.md")) else ""
    m = NOTES.search(old)
    notes = m.group(1) if m else "\n"
    L = ["# %s" % model, "",
         "OWL sources of Max Bruckert's `%s` gen~ model, from both routes." % model, "",
         "- `faust/%s.dsp` (OwlProgram `FAUST=%s`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`,"
         " `dsp/%s.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`)."
         " MIT, notice kept (`LICENSE-MIT`)." % (model, model, model),
         "- `gen/%s.cpp`, `.h` (OwlProgram `GEN=%s`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches"
         " `ref/export/`, %s. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for"
         " Export, or GPLv3; see the header of the files) and **used here under GPLv3**."
         " `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it"
         " needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`." % (gen, gen, export),
         "", "## Parameters", "",
         "The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`)."
         + (" The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`."
            if os.path.exists(os.path.join(d, "DESIGN.md")) else " Device-specific mappings come with `docs/mappings.md`."),
         "",
         "| OWL | name | Faust range | Faust default | Gen range |", "|---|---|---|---|---|"]
    for q in p["parameters"]:
        f = faust.get(q["name"], ("?", "?", "?"))
        g = genp.get(q["name"])
        # D4: the same taper on both routes; a stepped parameter (GEN_SCALE_INT, the Faust route's menu<N>, D26)
        log = " (log)" if q.get("scale") == "log" else " (%d steps)" % q["steps"] if q.get("scale") == "int" else ""
        # the readable OwlProgram id, "Parameter AA" (issue 2470592c)
        L.append("| Parameter %s | %s | %s .. %s%s | %s | %s |" % (q["owl"], q["name"], f[0], f[1], log, f[2],
                                                        (("%s .. %s" % g) + log) if g else "0 .. 1 (no range)"))
    # no build of the model in the summary: keep the README's table and its date (a text-only regeneration)
    built = any(k[0] == model for k in rows)
    kept = BUILDS.search(old)
    if not built and kept:
        date = kept.group(1)
    L += ["", "## Builds", "",
          "`scripts/build-patches.sh -m %s` (tools/owl-build), %s, with this project's OwlProgram changes, which"
          " are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server:"
          " [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output." % (model, date), "",
          "| route | " + " | ".join("%s (`%s`)" % (t, OUTPUT[t]) for t in TARGETS) + " |",
          "|---|" + "---|" * len(TARGETS)]
    for r in ("faust", "gen"):
        if not built and kept:
            row = re.search(r"^\| %s \|.*\|$" % r, kept.group(2), re.M)
            if row:
                L.append(row.group(0))
                continue
        cells = []
        for t in TARGETS:
            st = rows.get((model, r, t))
            cells.append("not built" if not st else (st[1] if st[0] == "ok" else "**fails**"))
        L.append("| %s | %s |" % (r, " | ".join(cells)))
    L += ["", "## Notes", "", "<!-- notes -->" + ("\n" if not notes.startswith("\n") else "") + notes
          + "<!-- /notes -->", ""]
    with open(os.path.join(d, "README.md"), "w") as f:
        f.write("\n".join(L))
    print("write patches/%s/README.md" % model)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--summary", default=os.path.join(ROOT, "build", "patches", "summary.tsv"))
    ap.add_argument("--date", default=datetime.date.today().isoformat())
    ap.add_argument("models", nargs="+")
    a = ap.parse_args()
    rows = summary(a.summary)
    for m in a.models:
        readme(m, rows, a.date)


if __name__ == "__main__":
    main()
