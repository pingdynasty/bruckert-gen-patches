#!/usr/bin/env python3
"""Hardware-free tests of the harness tools, for the gate (scripts/check.sh). Standard library only.

- tools/results.py: the schemas accept the committed results and reject broken rows; the Markdown is a pure
  function of the JSON.
- tools/owl/owlplatform.py: firmware version strings give the right platform, unknown names give none.
"""
import copy, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
sys.path.insert(0, os.path.join(ROOT, "tools", "owl"))
import results  # noqa: E402
import owlplatform  # noqa: E402

fails = []


def expect(cond, what):
    if not cond:
        fails.append(what)


# results: the committed native file is valid, and each kind of breakage is caught
native = os.path.join(ROOT, "results", "native.json")
with open(native) as f:
    d = json.load(f)
schema = results.load_schema("native")
expect(results.validate(d, schema) == [], "results/native.json is valid")
expect(len(d["rows"]) > 0, "results/native.json has rows")
for mutate, what in [
    (lambda r: r.pop("model"), "a missing field"),
    (lambda r: r.update(route="soul"), "an unknown route"),
    (lambda r: r.update(date="17/11/2026"), "a malformed date"),
    (lambda r: r.update(finite="yes"), "a non-boolean"),
    (lambda r: r.update(extra=1), "an unexpected field"),
    (lambda r: r["signals"][0].update(peak=[-1.0]), "a negative peak"),
]:
    bad = copy.deepcopy(d)
    mutate(bad["rows"][0])
    expect(results.validate(bad, schema) != [], f"the native schema rejects {what}")
expect(results.validate(True, {"type": "integer"}) != [], "a boolean is not an integer")

device = {"schema": "owl-gen-patches/device/1", "device": "Genius", "platform": "OWL3", "rows": [
    {"model": "idle", "route": "idle", "firmware": "Genius v22.5.0", "block_size": 64, "sample_rate": 48000,
     "date": "2026-11-17", "status": "ok", "cpu_pct": 1, "memory_bytes": 0}]}
dschema = results.load_schema("device")
expect(results.validate(device, dschema) == [], "a device file is valid")
bad = copy.deepcopy(device)
bad["device"] = "Pedal"
expect(results.validate(bad, dschema) != [], "the device schema rejects an unknown device")
md1 = results.md_device(device)
expect(md1 == results.md_device(copy.deepcopy(device)) and "| idle | idle | ok | 1 |" in md1, "device Markdown")
expect(results.md_native(d) == results.md_native(copy.deepcopy(d)), "native Markdown is deterministic")

# owlplatform
for s, plat in [("Genius v22.5.0", "OWL3"), ("Witch v22.4.1", None), ("Magus3 v22.5.0", "OWL3"),
                ("Magus v22.5.0", "OWL2"), ("Lich v22.5.0", None), ("OWL Modular v21.0", "OWL2"),
                ("Wizard v22.5.0", None), ("OWL Pedal mkII v22.5.0", None), ("", None)]:
    expect(owlplatform.device_of(s)[1] == plat, f"owlplatform {s!r} -> {plat}")
expect(owlplatform.device_of("Witch v22.4.1")[0] == "Witch", "an ambiguous name still names the device")
expect(owlplatform.parse_version("Genius v22.5.0") == ("Genius", "v22.5.0"), "parse_version")

for f in fails:
    print("test_tools: FAIL:", f)
print("test_tools:", "ok" if not fails else f"{len(fails)} failure(s)")
sys.exit(1 if fails else 0)
