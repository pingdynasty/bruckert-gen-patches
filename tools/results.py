#!/usr/bin/env python3
"""The results files: validation against their schemas, and the Markdown tables regenerated from the JSON.

    tools/results.py md results/native.json            rewrite results/native.md from the JSON
    tools/results.py md results/device-genius.json     rewrite results/device-genius.md
    tools/results.py md results/heap.json              rewrite results/heap.md (scripts/check-heap.py --write)
    tools/results.py check                              every results/*.json valid, every .md up to date

The JSON is the data; the .md is generated from it and never edited by hand. Formats: results/README.md,
schemas: results/schema/. Standard library only (the gate runs it with the system python3).
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RESULTS = os.path.join(ROOT, "results")
SCHEMAS = {"native": "native.schema.json", "device": "device.schema.json", "heap": "heap.schema.json"}


# ------------------------------------------------------------------ validation (the JSON Schema subset the schemas use)

def _type_ok(v, t):
    if t == "null":
        return v is None
    if t == "boolean":
        return isinstance(v, bool)
    if t == "integer":
        return isinstance(v, int) and not isinstance(v, bool)
    if t == "number":
        return isinstance(v, (int, float)) and not isinstance(v, bool)
    if t == "string":
        return isinstance(v, str)
    if t == "array":
        return isinstance(v, list)
    if t == "object":
        return isinstance(v, dict)
    raise ValueError(f"schema type {t}")


def validate(v, s, path="$"):
    """The list of errors of value v against schema s."""
    errs = []
    if "type" in s:
        ts = s["type"] if isinstance(s["type"], list) else [s["type"]]
        if not any(_type_ok(v, t) for t in ts):
            return [f"{path}: {json.dumps(v)[:60]} is not {'/'.join(ts)}"]
    if "enum" in s and v not in s["enum"]:
        errs.append(f"{path}: {json.dumps(v)[:60]} not in {s['enum']}")
    if v is None:
        return errs
    if "pattern" in s and isinstance(v, str) and not re.search(s["pattern"], v):
        errs.append(f"{path}: {v!r} does not match {s['pattern']}")
    if "minimum" in s and _type_ok(v, "number") and v < s["minimum"]:
        errs.append(f"{path}: {v} < {s['minimum']}")
    if isinstance(v, dict):
        for k in s.get("required", []):
            if k not in v:
                errs.append(f"{path}: missing {k}")
        props = s.get("properties", {})
        extra = s.get("additionalProperties", True)
        for k, x in v.items():
            if k in props:
                errs += validate(x, props[k], f"{path}.{k}")
            elif extra is False:
                errs.append(f"{path}: unexpected {k}")
            elif isinstance(extra, dict):
                errs += validate(x, extra, f"{path}.{k}")
    if isinstance(v, list):
        if len(v) < s.get("minItems", 0):
            errs.append(f"{path}: fewer than {s['minItems']} items")
        if "items" in s:
            for i, x in enumerate(v):
                errs += validate(x, s["items"], f"{path}[{i}]")
    return errs


def kind_of(path):
    b = os.path.basename(path)
    if b == "native.json":
        return "native"
    if b == "heap.json":
        return "heap"
    if re.fullmatch(r"device-[a-z0-9]+\.json", b):
        return "device"
    return None


def load_schema(kind):
    with open(os.path.join(RESULTS, "schema", SCHEMAS[kind])) as f:
        return json.load(f)


# ------------------------------------------------------------------ Markdown

def _f(x, fmt="{:.1f}", none="–"):
    return none if x is None else fmt.format(x)


def _err(a):
    if a is None:
        return "–", "–", "–"
    if not a["comparable"]:
        return "n/a (not finite)", "–", "–"
    if a["mode"] == "statistical":
        return "(stat.)", _f(a.get("rms_ratio_db"), "±{:.2f} dB RMS"), "–"
    if a["max_abs_err"] == 0:
        return "0 (bit-exact)", "–", str(a["lag"])
    return f"{a['max_abs_err']:.3g}", _f(a["err_db_rms"]), str(a["lag"])


def md_native(d):
    rows = d["rows"]
    out = ["# Native results", "",
           f"Generated from `results/native.json` by `tools/results.py md`; do not edit. Written by "
           f"`{d['generated_by']}`. Formats: [README.md](README.md).", "",
           "Each model renders three fixed inputs (impulse, noise burst, sine sweep; `none` for a model without "
           "inputs) at 48 kHz in single precision. *Peak* and *RMS* are the largest over the signals and outputs. "
           "*Error* compares the Faust route with the Gen route on the same input (and the same noise streams in "
           "the deterministic mode): the largest absolute difference, and that error in dB of the Gen output's "
           "RMS (worst output and signal); *lag* is the alignment applied. *CPU* is the host time of the playable "
           "program at the given block size: ns per sample, % of real time at 48 kHz, µs per block.", "",
           "| Model | Route | Status | Peak dBFS | RMS dBFS | Noise | Max abs error | Error dB re RMS | Lag "
           "| ns/sample | % RT | µs/block (block) | Params | Date | Host | Note |",
           "|---|---|---|---:|---:|---|---:|---:|---:|---:|---:|---:|---|---|---|---|"]
    for r in sorted(rows, key=lambda r: (r["model"], r["route"])):
        e, edb, lag = _err(r["agreement"])
        c = r["cpu"]
        params = ", ".join(f"{k}={v:g}" for k, v in sorted(r["params"].items())) or "defaults"
        out.append(" | ".join([
            f"| {r['model']}", r["route"], r["status"], _f(r["peak_db"]), _f(r["rms_db"]), r["noise"], e, edb, lag,
            _f(c and c["ns_per_sample"]), _f(c and c["rt_pct"], "{:.2f}"),
            f"{c['us_per_block']:.2f} ({c['block']})" if c else "–",
            params, r["date"], f"{r['host']['machine']} {r['host']['cpu'] or ''}".strip(), r.get("note", "")]) + " |")
    hosts = sorted({(r["host"]["os"], r["host"]["machine"], r["host"]["cpu"] or "", r["tools"]["faust"] or "",
                     r["tools"]["cxx"] or "", r["tools"]["python"], r["tools"]["numpy"]) for r in rows})
    if hosts:
        out += ["", "Hosts and tools:", ""]
        for h in hosts:
            out.append(f"- {h[2]} ({h[1]}, {h[0]}): {h[3]}; {h[4]}; Python {h[5]}, numpy {h[6]}")
    srcs = sorted({(r["source"]["repo"], r["source"]["commit"] or "") for r in rows})
    if srcs:
        out += ["", "Sources: " + "; ".join(f"{a} {b}".strip() for a, b in srcs) + "."]
    return "\n".join(out) + "\n"


def _params(r):
    """The Params cell: how many registered, and whether that is all of the model's."""
    reg, names = r.get("params_registered"), r.get("params")
    if reg is None:
        return f"{len(names)}" if names else "–"
    return f"{'all' if reg else 'missing'} ({len(names or [])})"


def md_device(d):
    out = [f"# Device results: {d['device']} ({d['platform']})", "",
           f"Generated from `results/device-{d['device'].lower()}.json` by `tools/results.py md`; do not edit. "
           "Measured with `tools/owl-bench` (RAM only, one run at a time). Formats: [README.md](README.md).", "",
           "| Model | Route | Status | CPU % | Memory (bytes) | Block size | Sample rate | Firmware | Binary (bytes) "
           "| Params | Date | Note |",
           "|---|---|---|---:|---:|---:|---:|---|---:|---|---|---|"]
    for r in sorted(d["rows"], key=lambda r: (r["model"], r["route"], r["block_size"] or 0, r["date"])):
        out.append(" | ".join([
            f"| {r['model']}", r["route"], r["status"], _f(r["cpu_pct"], "{}"), _f(r["memory_bytes"], "{}"),
            _f(r["block_size"], "{}"), _f(r.get("sample_rate"), "{}"), r["firmware"],
            _f(r.get("binary_bytes"), "{}"), _params(r), r["date"], r.get("note", "")]) + " |")
    return "\n".join(out) + "\n"


def md_heap(d):
    ram = d["ram_bytes"]
    out = ["# Heap estimates", "",
           "Generated from `results/heap.json` by `tools/results.py md`; do not edit. Written by "
           f"`{d['generated_by']}` (see its header for the method). Formats: [README.md](README.md).", "",
           "The memory each model's route allocates when it loads (delay lines, tables, the DSP object), at "
           f"{d['sample_rate']} Hz, against the external RAM of each platform: OWL1 {ram['OWL1']} bytes (the "
           f"Modular), OWL2 {ram['OWL2']}, OWL3 {ram['OWL3']}. *not offered*: the model's README or DESIGN.md "
           "records that it is not built for that platform. *Genius* is the measured memory of the OWL3 build "
           "(`results/device-genius.json`) and *Estimate / (Genius - idle)* the estimate over that memory less "
           "the idle patch's.", "",
           "| Model | Route | Heap (bytes) | Largest allocation (bytes) | Allocations | Static tables (bytes) "
           "| OWL1 | OWL2 | OWL3 | Genius (bytes) | Estimate / (Genius - idle) |",
           "|---|---|---:|---|---:|---:|---|---|---|---:|---:|"]
    label = {"fits": "fits", "over": "**over**", "not-offered": "not offered"}
    for r in sorted(d["rows"], key=lambda r: (r["model"], r["route"])):
        out.append(" | ".join([
            f"| {r['model']}", r["route"], str(r["heap_bytes"]), f"{r['largest']['name']} {r['largest']['bytes']}",
            str(r["allocations"]), _f(r["static_bytes"], "{}"),
            label[r["platforms"]["OWL1"]], label[r["platforms"]["OWL2"]], label[r["platforms"]["OWL3"]],
            _f(r["genius_bytes"], "{}"), _f(r["genius_ratio"], "{:.4f}")]) + " |")
    return "\n".join(out) + "\n"


def render_md(path):
    with open(path) as f:
        d = json.load(f)
    k = kind_of(path)
    return md_native(d) if k == "native" else md_heap(d) if k == "heap" else md_device(d)


def write_md(path):
    md = os.path.splitext(path)[0] + ".md"
    with open(md, "w") as f:
        f.write(render_md(path))
    return md


def dump(path, d):
    with open(path, "w") as f:
        json.dump(d, f, indent=1, ensure_ascii=False)
        f.write("\n")


def merge_native(path, rows):
    """Replace the rows of the same model and route, keep the others."""
    d = {"schema": "owl-gen-patches/native/1", "generated_by": "tools/native-render", "rows": []}
    if os.path.exists(path):
        with open(path) as f:
            d = json.load(f)
    keys = {(r["model"], r["route"]) for r in rows}
    d["rows"] = [r for r in d["rows"] if (r["model"], r["route"]) not in keys] + rows
    d["rows"].sort(key=lambda r: (r["model"], r["route"]))
    errs = validate(d, load_schema("native"))
    if errs:
        raise SystemExit("results: the new rows do not match the schema:\n  " + "\n  ".join(errs[:20]))
    dump(path, d)


def check(results_dir=RESULTS):
    errs = []
    for b in sorted(os.listdir(results_dir)):
        p = os.path.join(results_dir, b)
        if not b.endswith(".json"):
            continue
        k = kind_of(p)
        if k is None:
            errs.append(f"{b}: not a results file name (native.json, device-<device>.json, heap.json)")
            continue
        try:
            with open(p) as f:
                d = json.load(f)
        except ValueError as e:
            errs.append(f"{b}: {e}")
            continue
        errs += [f"{b}: {e}" for e in validate(d, load_schema(k))]
        if k == "device" and f"device-{str(d.get('device', '')).lower()}.json" != b:
            errs.append(f"{b}: holds device {d.get('device')!r}; one file per device, named after it")
        md = os.path.splitext(p)[0] + ".md"
        if not os.path.exists(md):
            errs.append(f"{b}: no {os.path.basename(md)} (tools/results.py md {b})")
        elif not errs or not any(e.startswith(b) for e in errs):
            with open(md) as f:
                if f.read() != render_md(p):
                    errs.append(f"{os.path.basename(md)}: not regenerated from {b} (tools/results.py md results/{b})")
    return errs


def main(argv):
    if len(argv) >= 2 and argv[0] == "md":
        for p in argv[1:]:
            k = kind_of(p)
            if k is None:
                raise SystemExit(f"results: {p}: not native.json, device-<device>.json or heap.json")
            with open(p) as f:
                errs = validate(json.load(f), load_schema(k))
            if errs:
                raise SystemExit(f"results: {p} is not valid:\n  " + "\n  ".join(errs[:20]))
            print(write_md(p))
        return 0
    if argv[:1] == ["check"]:
        errs = check(argv[1] if len(argv) > 1 else RESULTS)
        for e in errs:
            print("results:", e)
        return 1 if errs else 0
    print(__doc__)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
