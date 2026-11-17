#!/bin/sh
# build-patches.sh [-m model]... [-r faust|gen]... [-t target]...
#
# Build patches/<model>/ with tools/owl-build, for each model, route and target given (default: every model
# under patches/, both routes, every target). Targets:
#   OWL1, OWL2, OWL3   the device patch (patch.bin) for that platform (owl-build fails one over its limit)
#   native       the native build (OwlProgram `native`, OWL3 settings)
#   test         the native test program (OwlProgram `test`, Test/test: runs the patch once)
#   web          the web build (OwlProgram `web`, web/patch.js)
# Output: build/patches/<model>/<route>/<target>/, with build.log. A summary line per build goes to stdout and
# to build/patches/summary.tsv (model, route, target, ok|FAIL, size in bytes of the main output, log).
# Exits 1 if any build failed.
set -u
cd "$(dirname "$0")/.."
models=""; routes=""; targets=""
while getopts m:r:t: opt; do
  case "$opt" in
    m) models="$models $OPTARG" ;;
    r) routes="$routes $OPTARG" ;;
    t) targets="$targets $OPTARG" ;;
    *) sed -n '2,12p' "$0"; exit 2 ;;
  esac
done
[ -n "$models" ] || models="$(ls patches)"
[ -n "$routes" ] || routes="faust gen"
[ -n "$targets" ] || targets="OWL1 OWL2 OWL3 native test web"
out=build/patches
mkdir -p "$out"
summary="$out/summary.tsv"
[ -f "$summary" ] || printf 'model\troute\ttarget\tstatus\tbytes\tlog\n' > "$summary"
fail=0
for m in $models; do
  [ -d "patches/$m" ] || { echo "build-patches: no patches/$m" >&2; fail=1; continue; }
  for r in $routes; do
    case "$r" in
      faust) name="$m" ;;
      gen) name="$(echo "$m" | tr - _)" ;;
      *) echo "build-patches: route must be faust or gen" >&2; exit 2 ;;
    esac
    for t in $targets; do
      case "$t" in
        OWL1|OWL2|OWL3) platform="$t"; mk=patch; main=patch.bin ;;
        native) platform=OWL3; mk=native; main=Test/patch ;;
        test) platform=OWL3; mk=test; main=Test/test ;;
        web) platform=OWL3; mk=web; main=web/patch.js ;;
        *) echo "build-patches: unknown target $t" >&2; exit 2 ;;
      esac
      dir="$out/$m/$r/$t"
      rm -rf "$dir"; mkdir -p "$dir"
      log="$dir/build.log"
      if tools/owl-build "$r" "patches/$m/$r" "$name" "$platform" "$dir" "$mk" > "$log" 2>&1 && [ -f "$dir/$main" ]; then
        status=ok; bytes="$(wc -c < "$dir/$main" | tr -d ' ')"
      else
        status=FAIL; bytes=-; fail=1
      fi
      line="$(printf '%s\t%s\t%s\t%s\t%s\t%s' "$m" "$r" "$t" "$status" "$bytes" "$log")"
      echo "$line"; echo "$line" >> "$summary"
    done
  done
done
exit $fail
