#!/usr/bin/env python3
"""Hardware-free tests of the harness tools, for the gate (scripts/check.sh). Standard library only.

- tools/results.py: the schemas accept the committed results and reject broken rows; the Markdown is a pure
  function of the JSON.
- tools/owl/owlplatform.py: firmware version strings give the right platform, unknown names give none; the
  platform choice of tools/owl-bench follows D1 (Genius and Magus3 OWL3, Modular OWL1, Witch and Lich only with
  OWL_PLATFORM, anything else refused).
- tools/owl/owlsend.py: a PARAM reply's id byte prints as the parameter's name (A..H, AA..), never raw.
- scripts/check-heap.py --check: the committed results/heap.json passes; stale, missing or over rows fail.
- tools/native/check-steps.py --ranges: a sweep off the Faust slider's range or taper fails.
"""
import copy, json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
sys.path.insert(0, os.path.join(ROOT, "tools", "owl"))
import results  # noqa: E402
import owlplatform  # noqa: E402
import owlsend  # noqa: E402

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
ok1 = copy.deepcopy(device)
ok1.update(device="Modular", platform="OWL1")
ok1["rows"][0].update(params=["a", "b"], params_registered=True)
expect(results.validate(ok1, dschema) == [], "a Modular OWL1 file with registered params is valid")
expect("| all (2) |" in results.md_device(ok1), "device Markdown shows the registered params")
bad = copy.deepcopy(ok1)
bad["rows"][0]["params"] = "a b"
expect(results.validate(bad, dschema) != [], "the device schema rejects params that are not a list")
md1 = results.md_device(device)
expect(md1 == results.md_device(copy.deepcopy(device)) and "| idle | idle | ok | 1 |" in md1, "device Markdown")
expect(results.md_native(d) == results.md_native(copy.deepcopy(d)), "native Markdown is deterministic")

# owlplatform
for s, plat in [("Genius v22.5.0", "OWL3"), ("Witch v22.4.1", None), ("Magus3 v22.5.0", "OWL3"),
                ("Magus v22.5.0", "OWL2"), ("Lich v22.5.0", None), ("OWL Modular v21.0", "OWL1"),
                ("Wizard v22.5.0", None), ("OWL Pedal mkII v22.5.0", None), ("", None)]:
    expect(owlplatform.device_of(s)[1] == plat, f"owlplatform {s!r} -> {plat}")
expect(owlplatform.device_of("Witch v22.4.1")[0] == "Witch", "an ambiguous name still names the device")
expect(owlplatform.parse_version("Genius v22.5.0") == ("Genius", "v22.5.0"), "parse_version")

# the platform choice (D1): (version, OWL_PLATFORM) -> platform, or None (refused)
for s, env, plat in [
    ("Genius v22.4.0", None, "OWL3"), ("Genius v22.4.0", "OWL3", "OWL3"), ("Genius v22.4.0", "OWL2", None),
    ("Magus3 v22.5.0", None, "OWL3"), ("Magus3 v22.5.0", "OWL2", None), ("Magus v22.5.0", None, "OWL2"),
    ("OWL Modular v21.0", None, "OWL1"), ("OWL Modular v21.0", "OWL2", None),
    ("Witch v22.5.0", None, None), ("Witch v22.5.0", "OWL2", "OWL2"), ("Witch v22.5.0", "OWL3", "OWL3"),
    ("Witch v22.5.0", "OWL1", None), ("Witch v22.5.0", "OWL4", None), ("Lich v22.5.0", "", None),
    ("Lich v22.5.0", "OWL3", "OWL3"), ("Wizard v22.5.0", "OWL2", None), ("", None, None), ("no response", None, None),
]:
    got, why = owlplatform.choose(s, env)
    expect(got == plat, f"choose({s!r}, OWL_PLATFORM={env!r}) -> {plat}, got {got}")
    expect((why is None) == (plat is not None), f"choose({s!r}, {env!r}) gives a reason exactly when it refuses")
expect("OWL_PLATFORM" in owlplatform.choose("Witch v22.5.0")[1], "the Witch refusal says to set OWL_PLATFORM")
# the command line owl-bench calls: platform on stdout, exit 0; refused: exit 1, nothing on stdout
cli = os.path.join(ROOT, "tools", "owl", "owlplatform.py")
for s, env, out, rc in [("Genius v22.4.0", "", "OWL3", 0), ("OWL Modular v21.0", "", "OWL1", 0),
                        ("Lich v22.5.0", "", "", 1), ("Lich v22.5.0", "OWL2", "OWL2", 0), ("Genius v22.4.0", "OWL1", "", 1)]:
    r = subprocess.run([sys.executable, cli, s], capture_output=True, text=True,
                       env={**os.environ, "OWL_PLATFORM": env})
    expect((r.returncode, r.stdout.strip()) == (rc, out), f"owlplatform.py {s!r} OWL_PLATFORM={env!r} -> {out or 'refused'}")

# owlsend: PARAM bodies are <id byte><name>; ids 0x09 and 0x0A must not become a tab or a line break
for i, name in [(0, "A"), (7, "H"), (8, "AA"), (9, "AB"), (10, "AC"), (15, "AH"), (16, "BA"), (23, "BH")]:
    expect(owlsend.param_id(i) == name, f"owlsend.param_id({i}) == {name}")
for i, want in [(0x00, "A p_size"), (0x09, "AB p_fuzz_hz"), (0x0A, "AC pingpong")]:
    got = owlsend.format_body(0x02, bytes([i]) + want.split()[1].encode())
    expect(got == want, f"owlsend PARAM id {i:#04x} prints {want!r}, got {got!r}")
expect("\n" not in owlsend.format_body(0x01, b"\x0afrost-machine\x00") and
       owlsend.format_body(0x01, b"\x0afrost-machine\x00").startswith("10 frost-machine"),
       "owlsend PRESET index prints as a number")

# check-heap --check: the committed heap.json passes; a stale hash, a missing row, a route over its RAM fail
import contextlib, importlib.util, io, tempfile  # noqa: E401,E402
spec = importlib.util.spec_from_file_location("check_heap", os.path.join(ROOT, "scripts", "check-heap.py"))
check_heap = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_heap)
with open(os.path.join(ROOT, "results", "heap.json")) as f:
    heap = json.load(f)


def heap_check(d):
    saved = results.RESULTS
    with tempfile.TemporaryDirectory() as tmp:
        with open(os.path.join(tmp, "heap.json"), "w") as f:
            json.dump(d, f)
        results.RESULTS = tmp
        try:
            with contextlib.redirect_stdout(io.StringIO()):
                return check_heap.check([])
        finally:
            results.RESULTS = saved


expect(heap_check(heap) == 0, "check-heap --check passes on the committed results/heap.json")
small = next(i for i, r in enumerate(heap["rows"]) if r["platforms"]["OWL1"] == "fits")
for mutate, what in [
    (lambda d: d["rows"][0].update(sources_sha256="0" * 64), "a stale sources hash"),
    (lambda d: d["rows"].pop(0), "a missing row"),
    (lambda d: d["rows"][small].update(heap_bytes=2 << 20, platforms=dict(d["rows"][small]["platforms"], OWL1="over")),
     "a route over OWL1's RAM, not recorded as not offered"),
    (lambda d: d["rows"][small].update(platforms=dict(d["rows"][small]["platforms"], OWL1="not-offered")),
     "a platform status the README/DESIGN does not say"),
]:
    bad = copy.deepcopy(heap)
    mutate(bad)
    expect(heap_check(bad) == 1, f"check-heap --check rejects {what}")

# check-steps --ranges: a Gen sweep that follows the Faust slider's taper passes; one clamped at the minimum
# (poisson-cloud's occurrences before D53, issue 98e8d8b8) or with the wrong taper fails
spec = importlib.util.spec_from_file_location("check_steps", os.path.join(ROOT, "tools", "native", "check-steps.py"))
check_steps = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_steps)
logp = {"name": "occurrences", "owl": "A", "scale": "log"}
faust = {"occurrences": (1.0, 1000.0)}
good = [1000.0 ** (n / 4096.0) for n in range(4096)]
expect(check_steps.check_range("m", logp, good, faust)["ok"], "check-steps --ranges passes a log sweep of 1..1000")
expect(not check_steps.check_range("m", logp, [1.0] * 4096, faust)["ok"],
       "check-steps --ranges rejects a parameter clamped to [1, 1]")
expect(not check_steps.check_range("m", {"name": "occurrences", "owl": "A"}, good, faust)["ok"],
       "check-steps --ranges rejects a log sweep where the taper is linear")
expect(check_steps.faust_ranges("poisson-cloud").get("occurrences") == (1.0, 1000.0),
       "check-steps reads poisson-cloud's occurrences slider as 1..1000")

# bipolar outputs (D65, issue 41230a9f): a -1..1 output on an output parameter is (x + 1) / 2 on both routes;
# "bipolar" on an audio or gate output is refused
spec = importlib.util.spec_from_file_location("prepare_patch", os.path.join(ROOT, "scripts", "prepare-patch.py"))
prepare_patch = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prepare_patch)
bip = [dict(output=1, to="left"), dict(output=2, to="right"), dict(output=3, to="F", name="z>", bipolar=True),
       dict(output=3, to="G", name="zp>", per="speed", bipolar=True), dict(output=4, to="PUSH")]
prepare_patch.check_outputs("m", bip, 4)
fo = prepare_patch.faust_outputs(bip, 4)
expect('((o3 + 1) / 2 : hbargraph("z>[OWL:F]", 0, 1))' in fo, "prepare-patch: a bipolar Faust output is (x + 1) / 2")
expect('((o3 / speed + 1) / 2 : hbargraph("zp>[OWL:G]", 0, 1))' in fo,
       "prepare-patch: a bipolar output with \"per\" is (x / per + 1) / 2")
go = prepare_patch.gen_outputs(bip)
expect('  {"z>", 2, GEN_OUTPUT_PARAMETER, PARAMETER_F, NULL, true},' in go
       and '  {"zp>", 2, GEN_OUTPUT_PARAMETER, PARAMETER_G, "speed", true},' in go,
       "prepare-patch: a bipolar Gen output map entry ends with true")
for bad in (dict(output=4, to="PUSH", bipolar=True), dict(output=1, to="left", bipolar=True),
            dict(output=3, to="F", name="z>", bipolar=1)):
    try:
        with contextlib.redirect_stderr(io.StringIO()):
            prepare_patch.check_outputs("m", [bad], 4)
        expect(False, f"prepare-patch refuses {bad}")
    except SystemExit:
        pass

for f in fails:
    print("test_tools: FAIL:", f)
print("test_tools:", "ok" if not fails else f"{len(fails)} failure(s)")
sys.exit(1 if fails else 0)
