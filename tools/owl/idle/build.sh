#!/bin/sh
# build.sh: rebuild the empty patches of the CPU guard, tools/owl/idle-OWL1.bin, idle-OWL2.bin and idle-OWL3.bin,
# from idle.dsp with tools/owl-build (OwlProgram FAUST=idle). The binaries are committed: tools/owl-bench
# loads the one for the platform the device reports when a patch goes over the CPU limit.
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../../.." && pwd)"
for p in OWL1 OWL2 OWL3; do
  out="$repo/build/idle-$p"
  rm -rf "$out"
  "$repo/tools/owl-build" faust "$here" idle "$p" "$out" patch > "$out.log" 2>&1 || { cat "$out.log" >&2; exit 1; }
  cp "$out/patch.bin" "$repo/tools/owl/idle-$p.bin"
  echo "tools/owl/idle-$p.bin: $(wc -c < "$repo/tools/owl/idle-$p.bin") bytes"
done
