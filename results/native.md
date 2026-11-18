# Native results

Generated from `results/native.json` by `tools/results.py md`; do not edit. Written by `tools/native-render`. Formats: [README.md](README.md).

Each model renders three fixed inputs (impulse, noise burst, sine sweep; `none` for a model without inputs) at 48 kHz in single precision. *Peak* and *RMS* are the largest over the signals and outputs. *Error* compares the Faust route with the Gen route on the same input (and the same noise streams in the deterministic mode): the largest absolute difference, and that error in dB of the Gen output's RMS (worst output and signal); *lag* is the alignment applied. *CPU* is the host time of the playable program at the given block size: ns per sample, % of real time at 48 kHz, µs per block.

| Model | Route | Status | Peak dBFS | RMS dBFS | Noise | Max abs error | Error dB re RMS | Lag | ns/sample | % RT | µs/block (block) | Params | Date | Host | Note |
|---|---|---|---:|---:|---|---:|---:|---:|---:|---:|---:|---|---|---|---|
| aether-drift | faust | ok | -0.2 | -11.9 | none | 0.469 | 5.4 | 0 | 55.6 | 0.27 | 3.56 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| aether-drift | gen | ok | -0.2 | -11.9 | none | 0.469 | 5.4 | 0 | 57.9 | 0.28 | 3.70 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| aether-particle | faust | ok | -10.7 | -20.8 | deterministic | 6.45e-06 | -82.9 | 0 | 117.4 | 0.56 | 7.51 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| aether-particle | gen | ok | -10.7 | -20.8 | deterministic | 6.45e-06 | -82.9 | 0 | 59.3 | 0.28 | 3.79 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| bernoulli-gate | faust | ok | 0.0 | 0.0 | deterministic | 0 (bit-exact) | – | 0 | 5.1 | 0.02 | 0.32 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| bernoulli-gate | gen | ok | 0.0 | 0.0 | deterministic | 0 (bit-exact) | – | 0 | 5.3 | 0.03 | 0.34 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| cswitch-tremolo | faust | ok | 8.5 | -3.2 | deterministic | 0.000345 | -54.2 | 0 | 17.0 | 0.08 | 1.09 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| cswitch-tremolo | gen | ok | 8.5 | -3.2 | deterministic | 0.000345 | -54.2 | 0 | 23.2 | 0.11 | 1.48 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| curvature-shaper | faust | ok | 0.0 | -15.0 | none | 0 (bit-exact) | – | 0 | 6.5 | 0.03 | 0.42 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| curvature-shaper | gen | ok | 0.0 | -15.0 | none | 0 (bit-exact) | – | 0 | 11.4 | 0.06 | 0.73 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| delays-delays | faust | ok | 27.2 | 21.1 | none | 0.00212 | -6.8 | 0 | 1084.6 | 5.21 | 69.41 (64) | defaults | 2026-11-18 | arm64 Apple M1 Pro |  |
| delays-delays | gen | ok | 27.2 | 21.1 | none | 0.00212 | -6.8 | 0 | 1397.1 | 6.71 | 89.42 (64) | defaults | 2026-11-18 | arm64 Apple M1 Pro |  |
| erbeverb-clone | faust | ok | -3.9 | -14.1 | none | 0.000522 | -51.3 | 0 | 51.1 | 0.24 | 3.27 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| erbeverb-clone | gen | ok | -3.9 | -14.1 | none | 0.000522 | -51.3 | 0 | 52.3 | 0.25 | 3.35 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| frost-machine | faust | ok | 0.2 | -11.3 | none | 0.00116 | -47.3 | 0 | 22.6 | 0.11 | 1.45 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| frost-machine | gen | ok | 0.2 | -11.3 | none | 0.00116 | -47.3 | 0 | 30.8 | 0.15 | 1.97 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| householder-fdn-16 | faust | ok | -4.3 | -15.1 | none | 0.000134 | -38.1 | 0 | 124.1 | 0.60 | 7.95 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| householder-fdn-16 | gen | ok | -4.3 | -15.1 | none | 0.000134 | -38.1 | 0 | 104.3 | 0.50 | 6.67 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| hp_butterworth | faust | ok | -0.1 | -11.0 | none | 0.000246 | -54.0 | 0 | 16.8 | 0.08 | 1.07 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| hp_butterworth | gen | ok | -0.1 | -11.0 | none | 0.000246 | -54.0 | 0 | 10.9 | 0.05 | 0.70 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| lorenz-rossler-chaos | faust | ok | 0.0 | -8.0 | none | 0 (bit-exact) | – | 0 | 53.1 | 0.26 | 3.40 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| lorenz-rossler-chaos | gen | ok | 0.0 | -8.0 | none | 0 (bit-exact) | – | 0 | 23.6 | 0.11 | 1.51 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| lp_butterworth | faust | ok | -6.0 | -17.0 | none | 0.000339 | -44.1 | 0 | 12.0 | 0.06 | 0.77 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| lp_butterworth | gen | ok | -6.0 | -17.0 | none | 0.000339 | -44.1 | 0 | 10.2 | 0.05 | 0.65 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| offset-spline-random | faust | ok | 0.0 | -3.9 | deterministic | 2.29e-06 | -106.5 | 0 | 14.4 | 0.07 | 0.92 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| offset-spline-random | gen | ok | 0.0 | -3.9 | deterministic | 2.29e-06 | -106.5 | 0 | 21.6 | 0.10 | 1.38 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| poisson-cloud | faust | ok | 0.0 | -14.6 | deterministic | 0 (bit-exact) | – | 0 | 10.3 | 0.05 | 0.66 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| poisson-cloud | gen | ok | 0.0 | -14.6 | deterministic | 0 (bit-exact) | – | 0 | 5.5 | 0.03 | 0.35 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| precision-svf-48db | faust | ok | -4.5 | -11.8 | none | 6.47e-06 | -90.5 | 0 | 86.0 | 0.41 | 5.51 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| precision-svf-48db | gen | ok | -4.5 | -11.8 | none | 6.47e-06 | -90.5 | 0 | 68.4 | 0.33 | 4.38 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| pulsar-synth | faust | ok | -0.9 | -15.4 | deterministic | 0.00108 | -43.9 | 0 | 15.1 | 0.07 | 0.96 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| pulsar-synth | gen | ok | -0.9 | -15.4 | deterministic | 0.00108 | -43.9 | 0 | 9.3 | 0.04 | 0.60 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| sature-delay | faust | ok | -4.6 | -12.8 | deterministic | 0.0097 | -10.2 | 0 | 55.3 | 0.27 | 3.54 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| sature-delay | gen | ok | -4.6 | -12.8 | deterministic | 0.0097 | -10.2 | 0 | 57.6 | 0.28 | 3.69 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| tape-hysteresis | faust | ok | 1.5 | -2.8 | none | 3.97e-05 | -68.0 | 0 | 33.6 | 0.16 | 2.15 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| tape-hysteresis | gen | ok | 1.5 | -2.8 | none | 3.97e-05 | -68.0 | 0 | 36.1 | 0.17 | 2.31 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| ufo | faust | ok | 0.0 | -3.0 | deterministic | 0 (bit-exact) | – | 0 | 14.0 | 0.07 | 0.90 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| ufo | gen | ok | 0.0 | -3.0 | deterministic | 0 (bit-exact) | – | 0 | 18.6 | 0.09 | 1.19 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| ufo-core | faust | ok | 0.0 | -3.0 | deterministic | 0 (bit-exact) | – | 0 | 13.8 | 0.07 | 0.89 (64) | defaults | 2026-11-18 | arm64 Apple M1 Pro |  |
| ufo-core | gen | ok | 0.0 | -3.0 | deterministic | 0 (bit-exact) | – | 0 | 24.6 | 0.12 | 1.58 (64) | defaults | 2026-11-18 | arm64 Apple M1 Pro |  |
| ufo-core-simple | faust | ok | -0.0 | -4.8 | none | 0 (bit-exact) | – | 0 | 5.5 | 0.03 | 0.35 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| ufo-core-simple | gen | ok | -0.0 | -4.8 | none | 0 (bit-exact) | – | 0 | 8.8 | 0.04 | 0.56 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| volt-drama | faust | ok | -5.6 | -13.0 | none | 0.000764 | -46.0 | 0 | 68.9 | 0.33 | 4.41 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| volt-drama | gen | ok | -5.6 | -13.0 | none | 0.000764 | -46.0 | 0 | 61.9 | 0.30 | 3.96 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| volt-syphon | faust | ok | -9.1 | -14.8 | deterministic | 0.00142 | -42.2 | 0 | 58.7 | 0.28 | 3.76 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| volt-syphon | gen | ok | -9.1 | -14.8 | deterministic | 0.00142 | -42.2 | 0 | 65.3 | 0.31 | 4.18 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| waveguide-string | faust | ok | -5.6 | -15.9 | deterministic | 0.000405 | -15.7 | 0 | 104.2 | 0.50 | 6.67 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| waveguide-string | gen | ok | -5.6 | -15.9 | deterministic | 0.000405 | -15.7 | 0 | 75.2 | 0.36 | 4.81 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| zdf-diode-ladder | faust | ok | -7.2 | -18.6 | none | 1.18e-38 | -693.4 | 0 | 78.9 | 0.38 | 5.05 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |
| zdf-diode-ladder | gen | ok | -7.2 | -18.6 | none | 1.18e-38 | -693.4 | 0 | 71.7 | 0.34 | 4.58 (64) | defaults | 2026-11-17 | arm64 Apple M1 Pro |  |

Hosts and tools:

- Apple M1 Pro (arm64, Darwin 25.6.0): FAUST Version 2.88.0; Apple clang version 21.0.0 (clang-2100.3.34.2); Python 3.14.0, numpy 2.5.5

Sources: faust-gen-patches 5600be9; owl-gen-patches 0c0937c; owl-gen-patches 10f622a; owl-gen-patches 2215f6c; owl-gen-patches 224b88f; owl-gen-patches 46bac73; owl-gen-patches 6bc04d4; owl-gen-patches abf2dee; owl-gen-patches b5d8ea3; owl-gen-patches caa8439; owl-gen-patches eabdbb2; owl-gen-patches f3e978d.
