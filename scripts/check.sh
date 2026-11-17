#!/usr/bin/env bash
# The loop's gate (WORKER_GATES and VALIDATION_GATES). Extend it as the project grows: every check that a
# task's output must pass goes here. Keep it fast (under a few minutes) and free of hardware access.
set -eu
cd "$(dirname "$0")/.."
fail=0
for f in README.md LICENSE LICENSE-MIT ATTRIBUTIONS.md tools/owl-build tools/owl-bench; do
  [ -e "$f" ] || { echo "check: missing $f"; fail=1; }
done
bash -n tools/owl-build tools/owl-bench || fail=1
for f in tools/owl/*.py scripts/*.py; do [ -e "$f" ] && { python3 -m py_compile "$f" || fail=1; }; done
[ $fail -eq 0 ] && echo "check: ok"
exit $fail
