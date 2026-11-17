#!/usr/bin/env python3
"""Prepare the OWL sources of both routes for a model, from the vendored faust-gen-patches.

    scripts/prepare-patch.py <model> [<model>...] [--force]

For each model, writes patches/<model>/:
  faust/<model>.dsp     the Faust port, with [OWL:<id>] metadata added to each parameter's label
  faust/*.lib           the faust-gen-patches libraries it imports (genops.lib, ufo.lib, ...), with the
                        single-precision adaptations of LIB_FIXES (a float-safe keep() in genops.lib)
  gen/<model_>.cpp, .h  the Max gen~ export, unchanged (dual-licensed by Cycling '74; used under GPLv3)
  gen/GenParameterMap.h the gen~ parameter name -> OWL parameter id map (read by OwlProgram's GenPatch)
  params.json           the assignment: parameters in the order of the Faust port's declarations, ids A, B, ...

Both routes get the same assignment. Existing files are kept unless --force (they may have been edited by
hand, e.g. for a device mapping); --libs rewrites only the faust/*.lib files (for a new LIB_FIXES entry). The sources are $LOOP_ROOT/vendor/faust-gen-patches (commit 5600be9).
"""
import json
import os
import re
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VENDOR = os.path.join(os.environ.get("LOOP_ROOT", os.path.expanduser("~/devel/10km-bruckert")),
                      "vendor", "faust-gen-patches")
# OWL parameter ids in order: A..H, then AA..AH, BA..BH (the names GenPatch and owl.cpp both accept)
OWL_IDS = [c for c in "ABCDEFGH"] + [a + b for a in "AB" for b in "ABCDEFGH"]
PID = {i: ("PARAMETER_" + i) for i in OWL_IDS}
# Adaptations of the faust-gen-patches libraries for single precision (OwlProgram FAUST= builds use
# faust -single): (library, the vendored text, the replacement). Each must match, or prepare-patch stops.
KEEP_NOTE = ("// owl-gen-patches (scripts/prepare-patch.py): keep() bounds with -3.0e38 instead of\n"
             "// -1e308. faust -single (2.88) prints -1e308 as INFINITY, sign lost, so max(x, -1e308)\n"
             "// became max(x, +inf) = +inf and every keep() user was NaN on the OWL Faust route.\n"
             "// -3.0e38 is finite in float (FLT_MAX is 3.4e38) and still below any value a port\n"
             "// passes through keep(), which stays an identity for x > -3.0e38 in both precisions.\n")
LIB_FIXES = [("genops.lib", "keep(x) = max(x, -1e308);\n", KEEP_NOTE + "keep(x) = max(x, -3.0e38);\n")]
WIDGET = re.compile(r'\b(hslider|vslider|nentry)\(\s*"([^"\[]*?)\s*((?:\[[^\]]*\]\s*)*)"')


def parameters(dsp):
    """The parameter widgets of a Faust program, in declaration order: [(kind, name)]."""
    return [(m.group(1), m.group(2).strip()) for m in WIDGET.finditer(dsp)]


def add_owl_metadata(dsp, ids):
    def sub(m):
        kind, name, meta = m.group(1), m.group(2).strip(), m.group(3).strip()
        if "[OWL:" in meta:
            return m.group(0)
        label = name + " [OWL:" + ids[name] + "]" + ((" " + meta) if meta else "")
        return '%s("%s"' % (kind, label)
    return WIDGET.sub(sub, dsp)


def libraries(text):
    """The faust-gen-patches libraries a Faust text imports, and those they import, in order."""
    out = []
    todo = [lib[0] or lib[1] for lib in re.findall(r'library\("([^"]+)"\)|import\("([^"]+)"\)', text)]
    while todo:
        lib = todo.pop(0)
        local = os.path.join(VENDOR, "dsp", lib)
        if lib not in out and os.path.exists(local):  # the standard libraries come with faust
            out.append(lib)
            todo += [m[0] or m[1] for m in re.findall(r'library\("([^"]+)"\)|import\("([^"]+)"\)',
                                                       open(local).read())]
    return out


def library_text(lib):
    text = open(os.path.join(VENDOR, "dsp", lib)).read()
    for name, old, new in LIB_FIXES:
        if name == lib:
            if text.count(old) != 1:
                sys.exit("prepare-patch: %s: expected one %r to adapt" % (lib, old.strip()))
            text = text.replace(old, new)
    return text


def write(path, text, force):
    if os.path.exists(path) and not force:
        print("keep", os.path.relpath(path, ROOT))
        return
    with open(path, "w") as f:
        f.write(text)
    print("write", os.path.relpath(path, ROOT))


def prepare(model, force, libs_only=False):
    src = os.path.join(VENDOR, "dsp", model + ".dsp")
    gen = model.replace("-", "_")
    exp = os.path.join(VENDOR, "ref", "export", gen)
    if not os.path.exists(src) or not os.path.exists(exp + ".cpp"):
        sys.exit("prepare-patch: no source for %s (%s, %s.cpp)" % (model, src, exp))
    out = os.path.join(ROOT, "patches", model)
    os.makedirs(os.path.join(out, "faust"), exist_ok=True)
    os.makedirs(os.path.join(out, "gen"), exist_ok=True)
    dsp = open(src).read()
    params = parameters(dsp)
    if len(params) > len(OWL_IDS):
        sys.exit("prepare-patch: %s has %d parameters, more than %d ids" % (model, len(params), len(OWL_IDS)))
    if libs_only:
        for lib in libraries(dsp):
            write(os.path.join(out, "faust", lib), library_text(lib), True)
        return
    names = [n for _, n in params]
    ids = dict(zip(names, OWL_IDS))
    export_cpp = open(exp + ".cpp").read()
    gen_names = re.findall(r'pi->name = "([^"]*)";', export_cpp)
    if sorted(gen_names) != sorted(names):
        sys.exit("prepare-patch: %s: Faust parameters %s differ from the export's %s" % (model, names, gen_names))
    # Faust route
    note = ("// OWL: faust-gen-patches 5600be9 dsp/%s.dsp, with [OWL:] parameter ids added by\n"
            "// owl-gen-patches scripts/prepare-patch.py (see ../README.md).\n" % model)
    write(os.path.join(out, "faust", model + ".dsp"), note + add_owl_metadata(dsp, ids), force)
    for lib in libraries(dsp):
        write(os.path.join(out, "faust", lib), library_text(lib), force)
    # Gen route
    for ext in (".cpp", ".h"):
        dst = os.path.join(out, "gen", gen + ext)
        if force or not os.path.exists(dst):
            shutil.copyfile(exp + ext, dst)
            print("write", os.path.relpath(dst, ROOT))
    lines = ["// gen~ parameter name -> OWL parameter id, for OwlProgram's GenPatch (GenSource/GenPatch.hpp).",
             "// Generated by scripts/prepare-patch.py; the same assignment as the Faust route's [OWL:] metadata.",
             "// MIT, owl-gen-patches.",
             "static const GenParameterMapping gen_parameter_map[] = {"]
    lines += ['  {"%s", %s},' % (n, PID[ids[n]]) for n in names]
    lines += ["};", ""]
    write(os.path.join(out, "gen", "GenParameterMap.h"), "\n".join(lines), force)
    write(os.path.join(out, "params.json"),
          json.dumps({"model": model, "gen": gen,
                      "parameters": [{"name": n, "owl": ids[n]} for n in names]}, indent=2) + "\n", force)


def main(argv):
    force = "--force" in argv
    models = [a for a in argv if not a.startswith("--")]
    if not models:
        sys.exit(__doc__)
    for m in models:
        prepare(m, force, "--libs" in argv)


if __name__ == "__main__":
    main(sys.argv[1:])
