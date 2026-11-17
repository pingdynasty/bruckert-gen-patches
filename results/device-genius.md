# Device results: Genius (OWL3)

Generated from `results/device-genius.json` by `tools/results.py md`; do not edit. Measured with `tools/owl-bench` (RAM only, one run at a time). Formats: [README.md](README.md).

| Model | Route | Status | CPU % | Memory (bytes) | Block size | Sample rate | Firmware | Binary (bytes) | Params | Date | Note |
|---|---|---|---:|---:|---:|---:|---|---:|---|---|---|
| curvature-shaper | faust | ok | 2 | 1432 | 128 | 48000 | Genius v22.4.0 | 35652 | all (5) | 2026-11-17 | PLATFORM=OWL3 build of patches/curvature-shaper/faust (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| curvature-shaper | gen | ok | 1 | 1656 | 128 | 48000 | Genius v22.4.0 | 17524 | all (5) | 2026-11-17 | PLATFORM=OWL3 build of patches/curvature-shaper/gen (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| erbeverb-clone | faust | ok | 22 | 690112 | 128 | 48000 | Genius v22.4.0 | 59924 | all (8) | 2026-11-17 | PLATFORM=OWL3 build of patches/erbeverb-clone/faust (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| erbeverb-clone | gen | ok | 18 | 346424 | 128 | 48000 | Genius v22.4.0 | 22652 | all (8) | 2026-11-17 | PLATFORM=OWL3 build of patches/erbeverb-clone/gen (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| idle | idle | ok | 1 | 1248 | 128 | 48000 | Genius v22.4.0 | 20204 | – | 2026-11-17 | the empty patch of the CPU guard (tools/owl/idle-OWL3.bin), loaded to RAM by tools/owl-bench; CPU 2% and memory 1432 before upload (the previous patch) |
| zdf-diode-ladder | faust | not-run | – | – | – | – | not reported | 55300 | – | 2026-11-17 | pending: the Faust route renders NaN (genops.lib keep() under faust -single, issue 28ffba43) until task keep-batch1's keep() fix lands |
| zdf-diode-ladder | gen | failed | – | – | – | – | not reported | 20428 | – | 2026-11-17 | not uploaded: owl-bench exit 2 before upload, the host could not open MIDI (RtMidiError: MidiInCore::initialize: error creating OS-X MIDI client object (-304)), after four good runs; not retried (hardware rules), backlog item for the Planner |
