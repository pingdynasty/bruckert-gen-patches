#!/usr/bin/env python3
"""Write web/panel-art.js: the Rebel Technology panels' printed artwork, as path data in each panel's millimetres.

    scripts/panel-art.py [--repo DIR] [--witch FILE] [--out FILE]

The device drawings of the web page (web/devices.js) draw their controls themselves; their print comes from here:
the Rebel Technology logo, and on the Modular, Genius, Witch and Magus the device name and control labels as
outlined paths (the panel files hold the lettering converted to paths, so no font is needed) and the line art.
Sources (owned by the operator, published under GPLv3 with the source cited: prompts/common.md, Rights):

- `--repo`: github.com/RebelTechnology/RebelTechnology at commit f01210b (default
  $LOOP_ROOT/vendor/RebelTechnology): `drawings/RebelTechnologyLogo.svg` (the logo), `OwlModular/drawings/
  OwlModular.svg`, `Genius/drawings/GeniusMockup.svg` and `Magus/designs/MagusEurorack.svg` and `Magus.svg`;
- `--witch`: `img/WitchSubTract.svg` from witch.rebeltech.org, the Witch's print with its lettering outlined (the
  repo's `Witch/drawings/Witch.svg` holds its labels as text in an unnamed sans-serif). Default: the copy
  committed as `scripts/data/WitchSubTract.svg` (https://witch.rebeltech.org/img/WitchSubTract.svg, fetched
  2026-11-19, 260276 bytes, sha256 943ddb23...f7371edc; the operator's, GPLv3), so the script reruns with no
  download and reproduces web/panel-art.js byte for byte.

The Genius labels are text in the panel file (Helvetica; the name in Caviar Dreams) with no outlines, so the page
sets them in Helvetica (the panel's font, a system font: nothing is copied) and draws the name itself
(devices.js). Each item: `d` (path data, mm), `cls` (how devices.js paints it: devices.js ART_CLASSES), `sw` (a
stroke width, mm). Run it again only if a source changes; scripts/check-web.py checks the output is well formed.

GPLv3, owl-gen-patches (see ../LICENSE, ../ATTRIBUTIONS.md).
"""
import argparse
import json
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import svgpaths as S  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ND = 2  # decimals of a millimetre in the output


def prop(doc, e, name):
    """A presentation property as the element inherits it (its style or attribute, else an ancestor's)."""
    x = e
    while x is not None:
        v = re.search(rf"(?:^|;)\s*{name}:([^;]+)", x.get("style") or "")
        if v or x.get(name):
            return (v.group(1) if v else x.get(name)).strip()
        x = doc.parent.get(x)
    return None


def stroke_width(doc, e, m):
    """The stroke width an element draws with, in the units `m` maps to."""
    w = prop(doc, e, "stroke-width")
    t = S.mul(m, doc.ctm(e))
    return float(re.match(r"[\d.]+", w or "1").group()) * math.sqrt(abs(t[0] * t[3] - t[1] * t[2]))


def items(doc, ids, m, cls, sw=None, nd=None):
    """The shapes under `ids`: [{d, cls, sw, rule}], one path per fill rule (`rule`: "evenodd", else nonzero).
    `sw`: 'own' takes the first shape's stroke width. cls "auto": the filled shapes as "print" and the stroked
    ones as "print-sym" (with their stroke width). Shapes that paint nothing (fill and stroke none) are left out."""
    if nd is None:  # the line art to 0.1 mm, the lettering to 0.01 mm
        nd = 1 if cls in ("art-line", "art-web") else ND
    fills, strokes, first = {"nonzero": [], "evenodd": []}, [], None
    for i in ids:
        for e, s in doc.shapes(doc.ids[i], m):
            f, st = prop(doc, e, "fill") or "#000", prop(doc, e, "stroke") or "none"
            if f == "none" and st == "none":
                continue
            if cls != "auto" or f != "none":
                # an evenodd shape stays a path of its own: in one path, overlapping shapes would cut each other
                if f != "none" and (prop(doc, e, "fill-rule") or "nonzero") == "evenodd":
                    fills["evenodd"].append(s)
                else:
                    fills["nonzero"] += s
            if cls == "auto" and st != "none":
                strokes += s
                first = first if first is not None else e
            if cls != "auto" and first is None:
                first = e
    out = []
    for rule, subs in [("nonzero", fills["nonzero"])] + [("evenodd", x) for x in fills["evenodd"]]:
        if not subs:
            continue
        it = {"d": S.fmt(subs, nd), "cls": "print" if cls == "auto" else cls}
        if cls != "auto" and sw == "own":
            it["sw"] = round(stroke_width(doc, first, m), 3)
        elif cls != "auto" and sw:
            it["sw"] = sw
        if rule == "evenodd":
            it["rule"] = rule
        out.append(it)
    if strokes:
        out.append({"d": S.fmt(strokes, nd), "cls": "print-sym", "sw": round(stroke_width(doc, first, m), 3)})
    return out


def logo(repo):
    """The logo, its width scaled to 100: {w, h, d}; placed on each panel at the box its panel file gives it."""
    doc = S.Doc(os.path.join(repo, "drawings/RebelTechnologyLogo.svg"))
    subs = [s for _, ss in doc.shapes(doc.root) for s in ss]
    x0, y0, x1, y1 = S.bbox(subs)
    k = 100 / (x1 - x0)
    subs = S.transformed(subs, S.mul(S.scale(k), S.translate(-x0, -y0)))
    return {"w": 100, "h": round((y1 - y0) * k, 2), "d": S.fmt(subs, 1)}


def place(doc, ids, m):
    """Where a panel file puts its logo: [x, y, w] (its box's top left and width, mm)."""
    b = S.union(S.bbox(s) for i in ids for _, s in doc.shapes(doc.ids[i], m))
    return [round(b[0], 2), round(b[1], 2), round(b[2] - b[0], 2)]


def modular(repo):
    doc = S.Doc(os.path.join(repo, "OwlModular/drawings/OwlModular.svg"))
    m = S.translate(-51.96, -85.32)  # the panel's outline (layer8, g18125) at 0,0
    layer = doc.ids["layer5"]
    text = [e.get("id") for e in layer if e.get("id", "").startswith("flowRoot") or e.get("id") == "g9991"]
    # the owl (brows, cheeks, eyes, beak) and the drips along the bottom (layer9, g10698), then the lettering
    return {"art": [*items(doc, ["g10698"], m, "art-line", "own"), *items(doc, text, m, "print")],
            "logo": place(doc, ["path3810"], m)}


def genius(repo):
    doc = S.Doc(os.path.join(repo, "Genius/drawings/GeniusMockup.svg"))
    m = S.ID  # the panel's outline (Cut, rect11811) is at 0,0, in mm
    return {"art": [*items(doc, ["g9"], m, "art-line", "own"), *items(doc, ["g4644", "g4639"], m, "art-line", "own")],
            "logo": place(doc, ["g10555"], m)}


def magus(repo):
    doc = S.Doc(os.path.join(repo, "Magus/designs/MagusEurorack.svg"))
    m = S.inv(doc.ctm(doc.ids["g8443"]))  # g8443: the panel's holes, in panel mm
    # the web: the print file clips it to the holes (clipPath5301); Magus.svg (the desktop panel, the same layout
    # and web) prints it whole, as the photos show: drawn whole here, clipped to the face by devices.js
    desk = S.Doc(os.path.join(repo, "Magus/designs/Magus.svg"))
    dm = S.inv(desk.ctm(desk.ids["g8443"]))
    lines = ["path4251", "path4253", "path4259", "path4263", "path4265", "path4273", "path4275", "path4277",
             "path4279", "path4281", "path4283"]
    (title,) = items(doc, ["g6686"], m, "print-halo")
    title["sw"] = round(stroke_width(doc, doc.ids["g9076"], m), 3)
    return {"art": [*items(desk, ["g4861"], dm, "art-web", "own"), *items(doc, lines, m, "art-line", "own"), title],
            "logo": place(doc, ["g9696"], m),
            # the logo's rim of the face's colour where the web crosses it (g9552, stroked under the letters)
            "logoHalo": round(stroke_width(doc, doc.ids["path9554"], m), 3)}


def witch(path):
    doc = S.Doc(path)
    # the lid's outline (path13956) is 17.35, 0.02 to 136.85, 94.02 mm; the holes (layer3) sit 0.95 mm lower than
    # on Witch.xml, which the page's controls follow: the print goes with the holes
    m = S.mul(S.translate(-17.35, 0.93), S.scale(25.4 / 90))
    labels = ["path8359"] + [f"text{n}" for n in (6083, 6087, 6091, 6095, 6099, 6103, 6107, 6111, 1417, 1421, 1425, 1429)]
    (title,) = items(doc, ["text6123"], m, "print-halo")
    title["sw"] = round(stroke_width(doc, doc.ids["g9970"], m), 3)
    # the web of lines (g4861), clipped to the face by devices.js; the labels, the name and the symbols
    return {"art": [*items(doc, ["g4861"], m, "art-web", "own"), *items(doc, labels, m, "print-bold", "own"), title,
                    *items(doc, ["g2546", "g2381", "g2646"], m, "auto")],
            "logo": place(doc, ["g5589"], m), "knockout": place(doc, ["rect1729"], m)}


HEAD = """// owl-gen-patches web page (DEL6): the Rebel Technology panels' printed artwork, generated by
// scripts/panel-art.py (do not edit). Path data in each panel's millimetres; the logo scaled to a width of 100.
// Sources (Rebel Technology, the operator's; GPLv3, cited in ../ATTRIBUTIONS.md and web/README.md):
// github.com/RebelTechnology/RebelTechnology at commit f01210b (drawings/RebelTechnologyLogo.svg,
// OwlModular/drawings/OwlModular.svg, Genius/drawings/GeniusMockup.svg, Magus/designs/MagusEurorack.svg and
// Magus.svg) and witch.rebeltech.org (img/WitchSubTract.svg).
"""


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--repo", default=os.path.join(os.environ.get("LOOP_ROOT", ""), "vendor/RebelTechnology"))
    ap.add_argument("--witch", default=os.path.join(ROOT, "scripts/data/WitchSubTract.svg"),
                    help="WitchSubTract.svg from witch.rebeltech.org/img/ (default: the committed copy)")
    ap.add_argument("--out", default=os.path.join(ROOT, "web/panel-art.js"))
    a = ap.parse_args()
    data = {"Modular": modular(a.repo), "Genius": genius(a.repo), "Witch": witch(a.witch), "Magus": magus(a.repo)}
    body = HEAD + f"export const LOGO = {json.dumps(logo(a.repo))};\n"
    body += "export const PANEL_ART = {\n"
    for dev, v in data.items():
        body += f"  {dev}: {json.dumps(v, separators=(',', ':'))},\n"
    body += "};\n"
    with open(a.out, "w", encoding="utf-8") as fh:
        fh.write(body)
    print(f"panel-art: {os.path.relpath(a.out, ROOT)} ({len(body.encode())} bytes)")


if __name__ == "__main__":
    main()
