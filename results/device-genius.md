# Device results: Genius (OWL3)

Generated from `results/device-genius.json` by `tools/results.py md`; do not edit. Measured with `tools/owl-bench` (RAM only, one run at a time). Formats: [README.md](README.md).

| Model | Route | Status | CPU % | Memory (bytes) | Block size | Sample rate | Firmware | Binary (bytes) | Params | Date | Note |
|---|---|---|---:|---:|---:|---:|---|---:|---|---|---|
| curvature-shaper | faust | ok | 2 | 1432 | 128 | 48000 | Genius v22.4.0 | 35652 | all (5) | 2026-11-17 | PLATFORM=OWL3 build of patches/curvature-shaper/faust (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| curvature-shaper | gen | ok | 1 | 1656 | 128 | 48000 | Genius v22.4.0 | 17524 | all (5) | 2026-11-17 | PLATFORM=OWL3 build of patches/curvature-shaper/gen (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| erbeverb-clone | faust | ok | 22 | 690112 | 128 | 48000 | Genius v22.4.0 | 59924 | all (8) | 2026-11-17 | PLATFORM=OWL3 build of patches/erbeverb-clone/faust (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| erbeverb-clone | gen | ok | 18 | 346424 | 128 | 48000 | Genius v22.4.0 | 22652 | all (8) | 2026-11-17 | PLATFORM=OWL3 build of patches/erbeverb-clone/gen (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| householder-fdn-16 | faust | ok | 53 | 2099232 | 128 | 48000 | Genius v22.4.0 | 60876 | all (6) | 2026-11-17 | PLATFORM=OWL3 build of patches/householder-fdn-16/faust (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| householder-fdn-16 | gen | ok | 51 | 1051376 | 128 | 48000 | Genius v22.4.0 | 25948 | all (6) | 2026-11-17 | PLATFORM=OWL3 build of patches/householder-fdn-16/gen (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| hp_butterworth | faust | ok | 4 | 1480 | 128 | 48000 | Genius v22.4.0 | 44260 | all (2) | 2026-11-17 | PLATFORM=OWL3 build of patches/hp_butterworth/faust (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| hp_butterworth | gen | ok | 4 | 1472 | 128 | 48000 | Genius v22.4.0 | 19100 | all (2) | 2026-11-17 | PLATFORM=OWL3 build of patches/hp_butterworth/gen (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| idle | idle | ok | 1 | 1248 | 128 | 48000 | Genius v22.4.0 | 20204 | – | 2026-11-17 | the empty patch of the CPU guard (tools/owl/idle-OWL3.bin), loaded to RAM by tools/owl-bench; CPU 2% and memory 1432 before upload (the previous patch) |
| lp_butterworth | faust | ok | 4 | 1480 | 128 | 48000 | Genius v22.4.0 | 44260 | all (2) | 2026-11-17 | PLATFORM=OWL3 build of patches/lp_butterworth/faust (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| lp_butterworth | gen | ok | 4 | 1472 | 128 | 48000 | Genius v22.4.0 | 19100 | all (2) | 2026-11-17 | PLATFORM=OWL3 build of patches/lp_butterworth/gen (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| precision-svf-48db | faust | ok | 26 | 2400 | 128 | 48000 | Genius v22.4.0 | 65644 | all (8) | 2026-11-17 | PLATFORM=OWL3 build of patches/precision-svf-48db/faust (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| precision-svf-48db | gen | ok | 23 | 2112 | 128 | 48000 | Genius v22.4.0 | 24436 | all (8) | 2026-11-17 | PLATFORM=OWL3 build of patches/precision-svf-48db/gen (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| pulsar-synth | faust | ok | 6 | 1672 | 128 | 48000 | Genius v22.4.0 | 52508 | all (7) | 2026-11-17 | PLATFORM=OWL3 build of patches/pulsar-synth/faust (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| pulsar-synth | gen | ok | 3 | 1880 | 128 | 48000 | Genius v22.4.0 | 24668 | all (7) | 2026-11-17 | PLATFORM=OWL3 build of patches/pulsar-synth/gen (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| sature-delay | faust | ok | 23 | 4327632 | 128 | 48000 | Genius v22.4.0 | 65732 | all (9) | 2026-11-17 | PLATFORM=OWL3 build of patches/sature-delay/faust (scripts/build-patches.sh), run from RAM by tools/owl-bench; parameter pingpong (id AC, byte 0x0A) printed on a line of its own by owl-bench, registered |
| sature-delay | gen | ok | 19 | 1116584 | 128 | 48000 | Genius v22.4.0 | 27004 | all (9) | 2026-11-17 | PLATFORM=OWL3 build of patches/sature-delay/gen (scripts/build-patches.sh), run from RAM by tools/owl-bench; parameter pingpong (id AC, byte 0x0A) printed on a line of its own by owl-bench, registered |
| tape-hysteresis | faust | ok | 7 | 1728 | 128 | 48000 | Genius v22.4.0 | 50148 | all (7) | 2026-11-17 | PLATFORM=OWL3 build of patches/tape-hysteresis/faust (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| tape-hysteresis | gen | ok | 7 | 1904 | 128 | 48000 | Genius v22.4.0 | 20404 | all (7) | 2026-11-17 | PLATFORM=OWL3 build of patches/tape-hysteresis/gen (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| zdf-diode-ladder | faust | ok | 15 | 1760 | 128 | 48000 | Genius v22.4.0 | 56212 | all (5) | 2026-11-17 | PLATFORM=OWL3 build of patches/zdf-diode-ladder/faust (scripts/build-patches.sh), run from RAM by tools/owl-bench |
| zdf-diode-ladder | gen | ok | 13 | 1752 | 128 | 48000 | Genius v22.4.0 | 21068 | all (5) | 2026-11-17 | PLATFORM=OWL3 build of patches/zdf-diode-ladder/gen (scripts/build-patches.sh), run from RAM by tools/owl-bench |
