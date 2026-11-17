# Native results

Generated from `results/native.json` by `tools/results.py md`; do not edit. Written by `tools/native-render`. Formats: [README.md](README.md).

Each model renders three fixed inputs (impulse, noise burst, sine sweep; `none` for a model without inputs) at 48 kHz in single precision. *Peak* and *RMS* are the largest over the signals and outputs. *Error* compares the Faust route with the Gen route on the same input (and the same noise streams in the deterministic mode): the largest absolute difference, and that error in dB of the Gen output's RMS (worst output and signal); *lag* is the alignment applied. *CPU* is the host time of the playable program at the given block size: ns per sample, % of real time at 48 kHz, µs per block.

| Model | Route | Status | Peak dBFS | RMS dBFS | Noise | Max abs error | Error dB re RMS | Lag | ns/sample | % RT | µs/block (block) | Params | Date | Host | Note |
|---|---|---|---:|---:|---|---:|---:|---:|---:|---:|---:|---|---|---|---|
| curvature-shaper | faust | ok | 0.0 | -15.0 | none | 0 (bit-exact) | – | 0 | 6.5 | 0.03 | 0.42 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| curvature-shaper | gen | ok | 0.0 | -15.0 | none | 0 (bit-exact) | – | 0 | 11.4 | 0.06 | 0.73 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| erbeverb-clone | faust | ok | -3.9 | -14.1 | none | 0.000522 | -51.3 | 0 | 51.1 | 0.24 | 3.27 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| erbeverb-clone | gen | ok | -3.9 | -14.1 | none | 0.000522 | -51.3 | 0 | 52.3 | 0.25 | 3.35 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| zdf-diode-ladder | faust | not-finite | – | – | none | n/a (not finite) | – | – | 6.4 | 0.03 | 0.41 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro | not finite from frame 0 of impulse; not finite from frame 0 of burst; not finite from frame 0 of sweep |
| zdf-diode-ladder | gen | ok | -7.2 | -18.6 | none | n/a (not finite) | – | – | 54.5 | 0.26 | 3.48 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |

Hosts and tools:

- Apple M1 Pro (arm64, Darwin 25.6.0): FAUST Version 2.88.0; Apple clang version 21.0.0 (clang-2100.3.34.2); Python 3.14.0, numpy 2.5.5

Sources: faust-gen-patches 5600be9.
