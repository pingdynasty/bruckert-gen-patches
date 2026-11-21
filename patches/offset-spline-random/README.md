# offset-spline-random

OWL sources of Max Bruckert's `offset-spline-random` gen~ model, from both routes.

- `faust/offset-spline-random.dsp` (OwlProgram `FAUST=offset-spline-random`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/offset-spline-random.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/offset_spline_random.cpp`, `.h` (OwlProgram `GEN=offset_spline_random`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, edited by hand by `scripts/prepare-patch.py` (MODEL_FIXES "gen", `docs/decisions.md` D47, the edits marked at the top of the file). Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter C | amp | 0 .. 1 | 0.2 | 0 .. 1 |
| Parameter E | trigmode | 0 .. 1 (2 steps) | 0 | 0 .. 1 (2 steps) |
| Parameter A | frequency | 0.01 .. 500 (log) | 20 | 0.01 .. 500 (log) |
| Parameter B | range | 0 .. 100 | 50 | 0 .. 100 |
| Parameter D | mode | 0 .. 1 (2 steps) | 1 | 0 .. 1 (2 steps) |

## Builds

`scripts/build-patches.sh -m offset-spline-random` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 58956 | 58956 | 54740 | 151224 | 150344 | 70879 |
| gen | 24700 | 24700 | 23116 | 151768 | 150872 | 67474 |

## Notes

<!-- notes -->
Adaptation (G1, 2 in / 4 out to 2 / 2, routing D49; D62): out1 (the input through
the comb plus the walk scaled by amp, folded to -1..1) on the left, the stepped (sample-and-hold) walk (out4) on the
right, the trigger (out2) on the gate output PUSH, the spline walk (out3) on the output parameter F as
(x + 1) / 2: it is bipolar and an output parameter is 0..1, so it is sent as a bipolar output (`"bipolar": true`,
D65; a CV out where the device has one, see DESIGN.md). out1 carries it too when mode is on (the default), so the
default gives the spline walk on the left and the stepped one on the right. The two inputs stay audio inputs, as poisson-cloud's triggers
(D51): the left is the signal through the comb, the right the external phase / clock that trigmode selects (a
step of more than 0.5 is a trigger, and the phase is the spline's fraction). trigmode and mode, tested for
nonzero, are stepped (D39, menu2 / GEN_SCALE_INT, 2): the lower half of the knob is off. The ids by importance:
frequency A, range B, amp C, mode D, trigmode E.

frequency: the export declares it without a range, so it clamps it to 0..1 Hz, and the port's default 20 Hz was
out of the knob's reach on the Gen route. The export is edited (D47, `scripts/prepare-patch.py` MODEL_FIXES
`"gen"`): frequency is clamped to the Faust port's 0.01..500 Hz, and both routes give it the D4 log taper.

OwlProgram: the export calls genlib's `spline6_interp` (interp mode "spline6"), which OwlProgram's older genlib
lacked; OwlProgram commit `f872cb7d` adds it from Max 9's genlib, and the Gen route builds with it.

Native check (`tools/native-render offset-spline-random --faust-dir patches/offset-spline-random/faust --gen-dir
patches/offset-spline-random/gen`, results/native.*): every routed output and the adapted Faust `process`'s two
audio outputs are finite and not silent; the routes agree to 2.3e-6 (-106.5 dB re RMS, deterministic noise). Also
checked, not written to the results: stepped (`mode=0 range=100 amp=1`, -103.9 dB), external clock
(`trigmode=1 range=80 amp=0.7`, -84.1 dB), frequency 300 Hz (-82.5 dB, the edited range). At 0.05 Hz the
trigger does not fire within a signal (2.5 s at most), so PUSH is silent there, as expected. Steps
(`tools/native/check-steps.py`): trigmode and mode in two equal halves, defaults exact. Heap
(`scripts/check-heap.py`, results/heap.*): Faust 1280 bytes, Gen 892 bytes, fits every platform.
<!-- /notes -->
