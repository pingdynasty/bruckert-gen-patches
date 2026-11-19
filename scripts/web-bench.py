#!/usr/bin/env python3
"""Generate the web page's benchmark page, web/benchmarks.html, from the device results (results/device-*.json).

    scripts/web-bench.py [--check]

One section per device file, one row per model: the Faust and Gen routes' CPU %, memory and binary size as the
device measured them (tools/owl-bench), side by side. Nothing is written by hand: after new device results, rerun
the script. --check writes nothing and exits 1 when web/benchmarks.html is not the one the results give
(scripts/check.sh runs it). Standard library only.
"""
import argparse, glob, html, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "web", "benchmarks.html")
DEVICES = ["Modular", "Genius", "Witch", "Magus", "Lich"]
ROUTES = ["faust", "gen"]


def esc(x):
    return html.escape(str(x), quote=True)


def size(n):
    if n is None:
        return "–"
    if n >= 1 << 20:
        return f"{n / (1 << 20):.1f} MB"
    if n >= 1 << 10:
        return f"{n / (1 << 10):.1f} kB"
    return f"{n} B"


def load():
    files = []
    for path in sorted(glob.glob(os.path.join(ROOT, "results", "device-*.json"))):
        with open(path) as f:
            files.append((os.path.basename(path), json.load(f)))
    order = {d: i for i, d in enumerate(DEVICES)}
    files.sort(key=lambda f: (order.get(f[1]["device"], len(DEVICES)), f[1].get("platform", "")))
    return files


def cpu_cell(row, best):
    if row is None:
        return '<td class="num na">–</td>'
    if row["status"] != "ok" or row.get("cpu_pct") is None:
        return f'<td class="num na">{esc(row["status"].replace("-", " "))}</td>'
    c = row["cpu_pct"]
    cls = "num best" if best else "num"
    return (f'<td class="{cls}"><span class="cpu"><span class="cpu-bar" style="width:{min(c, 100)}%"></span></span>'
            f'<span class="cpu-val">{c}%</span></td>')


def section(name, data):
    rows = data["rows"]
    by = {}
    for r in rows:
        by.setdefault(r["model"], {})[r["route"]] = r
    idle = by.pop("idle", {}).get("idle")
    meta = sorted({(r["firmware"], r.get("block_size"), r.get("sample_rate")) for r in rows})
    dates = sorted({r["date"] for r in rows})
    ok = {m: {k: v for k, v in rs.items() if v["status"] == "ok" and v.get("cpu_pct") is not None}
          for m, rs in by.items()}
    both = [m for m in by if len(ok[m]) == 2]
    gen_lighter = sum(ok[m]["gen"]["cpu_pct"] < ok[m]["faust"]["cpu_pct"] for m in both)
    faust_lighter = sum(ok[m]["faust"]["cpu_pct"] < ok[m]["gen"]["cpu_pct"] for m in both)
    out = [f'<section class="bench">',
           f'<h2>{esc(data["device"])} <span class="plat">{esc(data.get("platform", ""))}</span></h2>',
           '<p class="note">' + "; ".join(
               f"firmware {esc(fw)}, block size {esc(bs)}, {esc(sr)} Hz" for fw, bs, sr in meta)
           + f"; measured {esc(dates[0])}" + (f" to {esc(dates[-1])}" if len(dates) > 1 else "") + "."
           + (f" The empty patch uses {idle['cpu_pct']}% CPU." if idle and idle.get("cpu_pct") is not None else "")
           + "</p>",
           f'<p class="note">Of the {len(both)} models measured on both routes, the Gen route uses less CPU on '
           f"{gen_lighter}, the Faust route on {faust_lighter}, and they tie on {len(both) - gen_lighter - faust_lighter}."
           " The lighter route is highlighted.</p>",
           '<table class="mapping bench-table">',
           "<thead><tr><th>Model</th><th>Faust CPU</th><th>Gen CPU</th><th>Faust memory</th><th>Gen memory</th>"
           "<th>Faust binary</th><th>Gen binary</th></tr></thead>", "<tbody>"]
    for m in sorted(by):
        rs = by[m]
        f, g = rs.get("faust"), rs.get("gen")
        best = {}
        if m in both:
            fc, gc = ok[m]["faust"]["cpu_pct"], ok[m]["gen"]["cpu_pct"]
            best = {"faust": fc < gc, "gen": gc < fc}
        cells = [f"<td>{esc(m)}</td>", cpu_cell(f, best.get("faust")), cpu_cell(g, best.get("gen"))]
        for key in ("memory_bytes", "binary_bytes"):
            for r in (f, g):
                cells.append(f'<td class="num">{size(r.get(key) if r else None)}</td>')
        out.append("<tr>" + "".join(cells) + "</tr>")
    out += ["</tbody>", "</table>", "</section>"]
    return "\n".join(out)


def page():
    files = load()
    srcs = ", ".join(f"<code>results/{esc(n)}</code>" for n, _ in files)
    body = "\n".join(section(n, d) for n, d in files) or '<p class="note">No device results yet.</p>'
    return f"""<!DOCTYPE html>
<!-- owl-gen-patches benchmark page (DEL6). GPLv3, owl-gen-patches (see ../LICENSE, ../ATTRIBUTIONS.md).
     Generated from results/device-*.json by scripts/web-bench.py; do not edit. -->
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>GEN-patches on OWL | benchmarks</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header>
    <div class="header-top">
      <span class="badge">OWL &bull; measured on the hardware</span>
      <a class="credit" href="index.html">&larr; play the patches</a>
    </div>
    <h1>Benchmarks: Faust and Gen on the OWL</h1>
    <p class="intro">
      Each model is built twice, from its Faust port and from its Max gen~ export, and run on the device from RAM
      by <code>tools/owl-bench</code>. CPU is the share of the audio block the patch uses, as the firmware reports
      it; memory is the heap the patch allocates; binary is the size of the uploaded patch. Data: {srcs}.
    </p>
  </header>
  <main class="bench-main">
{body}
  </main>
  <footer>
    <div>owl-gen-patches &bull; GPLv3 &bull; <a href="https://github.com/pingdynasty/bruckert-gen-patches">source on GitHub</a></div>
    <div>Written by <a href="https://github.com/pingdynasty/10km">ten thousand monkeys</a></div>
  </footer>
</body>
</html>
"""


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true", help="write nothing; exit 1 if web/benchmarks.html is stale")
    a = ap.parse_args()
    text = page()
    if a.check:
        cur = open(OUT).read() if os.path.exists(OUT) else None
        if cur != text:
            print("web-bench: web/benchmarks.html is not current: run scripts/web-bench.py")
            return 1
        return 0
    with open(OUT, "w") as f:
        f.write(text)
    print(f"web-bench: wrote {os.path.relpath(OUT, ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
