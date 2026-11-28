#!/usr/bin/env bash
# The loop's gate (WORKER_GATES and VALIDATION_GATES). Extend it as the project grows: every check that a
# task's output must pass goes here. Keep it fast (under a few minutes) and free of hardware access.
set -eu
cd "$(dirname "$0")/.."
fail=0
for f in README.md LICENSE LICENSE-MIT ATTRIBUTIONS.md tools/owl-build tools/owl-bench tools/native-render \
         tools/owl/idle/idle.dsp tools/owl/idle-OWL1.bin tools/owl/idle-OWL2.bin tools/owl/idle-OWL3.bin \
         results/README.md results/schema/native.schema.json results/schema/device.schema.json; do
  [ -e "$f" ] || { echo "check: missing $f"; fail=1; }
done
bash -n tools/owl-build tools/owl-bench || fail=1
sh -n tools/native-render tools/owl/idle/build.sh || fail=1
for f in tools/owl/*.py tools/*.py tools/native/*.py tools/owlserver/*.py scripts/*.py; do
  [ -e "$f" ] && { python3 -m py_compile "$f" || fail=1; }
done
for f in results/schema/*.json; do
  python3 -m json.tool "$f" > /dev/null || { echo "check: $f is not JSON"; fail=1; }
done

# the idle patches of the CPU guard: small, and the only committed binaries besides the web assets
for p in OWL1 OWL2 OWL3; do
  f="tools/owl/idle-$p.bin"
  [ -f "$f" ] && [ "$(wc -c < "$f")" -lt 65536 ] || { echo "check: $f missing or not small"; fail=1; }
done
bins="$(git ls-files -- '*.bin' '*.elf' '*.o' '*.a' '*.wasm' | grep -v -e '^tools/owl/idle-OWL[123]\.bin$' -e '^web/' || true)"
[ -z "$bins" ] || { echo "check: binaries committed outside web/: $bins"; fail=1; }

# results: every JSON valid against its schema, every .md regenerated from its JSON; the tools' own tests
python3 tools/results.py check || fail=1
python3 scripts/test_tools.py || fail=1
# prepare-patch keeps the hand choices: re-preparing every model writes the committed sources (D3 ids, D4 tapers)
python3 scripts/test-prepare.py || fail=1

# the device inventory (DEL1), the model ports (DEL2): structure and the same OWL ids on both routes, and the
# designs (G2, DEL5): DESIGN.md sections, docs/mappings.md coverage and ids, numbered docs/decisions.md
python3 scripts/check_devices.py || fail=1
python3 scripts/check-patches.py || fail=1
python3 scripts/check-design.py || fail=1
# the heap (results/heap.json): current against every model's sources, every route within its platform's
# RAM or the model says it is not offered there; the cheap check, the full estimate is scripts/check-heap.py --write
python3 scripts/check-heap.py --check || fail=1
# the web page (DEL6): its files, the data of every model on every device, matching docs/mappings.md; strict:
# a model mapped on every device must be on the page (the task that maps it runs scripts/web-data.py --build)
python3 scripts/check-web.py --strict || fail=1
# the rack worklet (graphical patching): the jacks' data, the scaling table for every pair of jacks, a CV and a
# gate cable on one build, the slots (cables between builds, unload, the fade), and audio (cables, the player and
# speaker modules, the Witch's stereo jacks, a 60 s feedback loop), in node (no browser; about 4 s)
if command -v node > /dev/null; then
  node scripts/test-rack.mjs || fail=1
  # the page's link (web/hash.js, the URL hash v=2): round trips, today's links, bad links left out with a note
  node scripts/test-hash.mjs || fail=1
  # the rack page's link (web/rack-state.js, the hash's rack form, task R6): round trips of one to four devices,
  # phase 1's links both ways, the drops with their notes, the characters of every jack id and name
  node scripts/test-rack-state.mjs || fail=1
  # the rack page's example patches (web/examples/, task R6): the index, each file's format, checks (no note),
  # CPU budget and link, and a 4 s render each through the worklet, finite and not silent (about 1 s)
  node scripts/test-examples.mjs || fail=1
  # the rack's CPU cost table (web/data/rack-cost.json, each build's cost in node for the estimate before a load,
  # task R5): valid and covering exactly the page's builds, no timing (after a model or build changes, rerun
  # scripts/rack-cost.mjs --write, about 20 s); and that --check fails on a missing, extra or broken entry
  node scripts/rack-cost.mjs --check || fail=1
  node scripts/test-rack-cost.mjs || fail=1
  # the rack's CPU budget (task R5): the worklet's per-slot timing and its watchdog (a test clock, a test limit),
  # and web/rack-budget.js's estimate and refusal on fixed tables (under a second)
  node scripts/test-rack-budget.mjs || fail=1
  # the rack page's CPU glue (web/rack-cpu.js): the running builds, the refusal, the shown shares (no browser)
  node scripts/test-rack-cpu.mjs || fail=1
  # the patch page's Web MIDI loading (web/owl-midi.js, D183): the device builds' uploads, and connect, load and RUN
  # on a fake device, never a store
  node scripts/test-owl-midi.mjs || fail=1
else
  echo "check: no node: scripts/test-rack.mjs, test-hash.mjs, test-rack-state.mjs, test-examples.mjs, rack-cost.mjs, test-rack-cost.mjs, test-rack-budget.mjs and test-rack-cpu.mjs not run"; fail=1
fi
# the patch page's device builds (web/syx/, D183): one per model, its chosen route for OWL2, current against its
# sources (rerun scripts/web-syx.py --build after a model changes; it needs the ARM toolchain and FirmwareSender)
python3 scripts/web-syx.py --check || fail=1
# the benchmark page (web/benchmarks.html): current against results/device-*.json (rerun scripts/web-bench.py)
python3 scripts/web-bench.py --check || fail=1
# the release (DEL7): README.md's and ATTRIBUTIONS.md's generated tables current against the data (rerun
# scripts/readme.py after a merge), and every file under a license rule with its notice
python3 scripts/readme.py --check || fail=1
python3 scripts/check-license.py || fail=1
# the OWL server's patch records (docs/owlserver.md): its table current against every model's params.json
python3 tools/owlserver/record.py --check || fail=1

# the native harness, when its toolchain is here (faust, a C++ compiler, the faust-gen-patches sources and a
# Python with numpy, as tools/native-render finds them): one model through both routes, no timing;
# curvature-shaper is bit-exact between the routes
py="${NATIVE_PYTHON:-python3}"
if [ -z "${NATIVE_PYTHON:-}" ] && [ -n "${LOOP_ROOT:-}" ] && [ -x "$LOOP_ROOT/vendor/venv/bin/python" ]; then
  py="$LOOP_ROOT/vendor/venv/bin/python"
fi
src="${FAUST_GEN_PATCHES:-${LOOP_ROOT:+$LOOP_ROOT/vendor/faust-gen-patches}}"
if command -v faust > /dev/null && command -v c++ > /dev/null && [ -n "$src" ] && [ -d "$src/scripts/models" ] \
   && "$py" -c 'import numpy' 2> /dev/null; then
  mkdir -p build
  if tools/native-render curvature-shaper --no-bench --json > build/check-native.json 2> build/check-native.log; then
    "$py" -c '
import json, sys
rows = json.load(open("build/check-native.json"))
ok = len(rows) == 2 and all(r["status"] == "ok" and r["agreement"]["max_abs_err"] == 0 for r in rows)
sys.exit(0 if ok else 1)' || { echo "check: native-render curvature-shaper: not ok and bit-exact"; fail=1; }
  else
    echo "check: native-render failed:"; tail -20 build/check-native.log; fail=1
  fi
else
  echo "check: native harness smoke test skipped (no faust, c++, numpy (NATIVE_PYTHON) or sources (FAUST_GEN_PATCHES))"
fi
[ $fail -eq 0 ] && echo "check: ok"
exit $fail
