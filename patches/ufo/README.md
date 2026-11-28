# ufo

OWL sources of Max Bruckert's `ufo` gen~ model, from both routes.

- `faust/ufo.dsp` (OwlProgram `FAUST=ufo`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/ufo.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/ufo.cpp`, `.h` (OwlProgram `GEN=ufo`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, edited by hand by `scripts/prepare-patch.py` (MODEL_FIXES "gen", `docs/decisions.md` D47, the edits marked at the top of the file). Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | freq | 0.01 .. 1000 (log) | 1 | 0.01 .. 1000 (log) |
| Parameter B | lfosel | 0 .. 5 (6 steps) | 0 | 0 .. 5 (6 steps) |
| Parameter C | exp1 | 0.1 .. 20 | 1 | 0.1 .. 20 |
| Parameter AA | expc | 0 .. 4 | 1 | 0 .. 4 |
| Parameter D | exp2 | 0.1 .. 20 | 1 | 0.1 .. 20 |
| Parameter AC | oneshot | 0 .. 1 (2 steps) | 0 | 0 .. 1 (2 steps) |
| Parameter AD | shotnumbers | 0 .. 128 | 1 | 0 .. 128 |
| Parameter E | gain | 0 .. 10 | 1 | 0 .. 10 |
| Parameter AB | offset | -100 .. 100 | 0 | -100 .. 100 |
| Parameter AE | invert | 0 .. 1 (2 steps) | 0 | 0 .. 1 (2 steps) |
| Parameter AF | unipolar | 0 .. 1 (2 steps) | 0 | 0 .. 1 (2 steps) |
| Parameter AG | trig | 0 .. 1 | 0 | 0 .. 1 |

## Builds

`scripts/build-patches.sh -m ufo` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 59860 | 59860 | 55228 | 151224 | 150344 | 71640 |
| gen | 30228 | 30228 | 27620 | 151160 | 150264 | 68531 |

## Notes

<!-- notes -->
- Ids by `scripts/prepare-patch.py` in declaration order per D3 (A..E, then AA..AE; never F, G). No Hz
  parameter (the frequency is the first audio input), so no log taper (D4). The device design (DESIGN.md) is
  next.
- **An LFO, 2 in / 1 out**: in1 is the frequency in Hz (clipped to 0.0001 .. 1000), in2 a trigger (a rising
  edge above 0.5 restarts the cycle), out1 the LFO (-1 .. 1, or 0 .. 1 unipolar). On an OWL the audio inputs
  are near 0, so as built the LFO runs at 0.0001 Hz (out1 holds near cos(0) = 1) unless a large enough signal
  reaches in1. For the design (G1, "extra inputs become parameters"): the frequency as a parameter (log taper)
  and the trigger as a button or gate, and the output to a CV out where a device has one; what the OWL routes
  send to the second audio output of a 1-output program is not checked yet.
- **Ranges differ between the routes**: the export declares no min/max, so every Gen parameter is 0 .. 1
  (GenPatch's linear map); the Faust port has the gendsp ranges. The defaults are the same values (exp1, exp2,
  expc, gain, shotnumbers 1; the rest 0), at different knob positions.
- **Menu parameters (issue 0b92aa72)**: `lfosel` (6 waveforms), `oneshot`, `invert`, `unipolar` are chosen by
  int(x + 1) (`ufo.lib` `_sel2`, `_sel6`; the export the same), a floor, not an `==`. An OWL parameter tops out
  at 4095/4096 of its range, so the last entry is never reached: on the Faust route `lfosel` gives cos ..
  random (S&H) but never `random smooth`, and `oneshot`, `invert`, `unipolar` never switch on; on the Gen route
  (0 .. 1) `lfosel` is always cos and the three switches always off. To fix in the design (e.g. D26's menu
  segments on Faust; the Gen route needs the OwlProgram change of 0b92aa72).
- **Faust compile time**: `faust` takes about 4 minutes on `ufo.dsp` (the 6-state `rampsmooth` recursion of
  `ufo.lib`), over faust's default 120 s timeout. `tools/owl-build` passes `FAUSTFLAGS="-light -t 0"` and
  `tools/native-render` and `scripts/check-heap.py` pass `-t 0`, so a build of the Faust route takes minutes
  per target.
- Memory: a few hundred bytes on both routes (`results/heap.md`); fits every platform. OWL1 `patch.bin`: Faust
  59516, Gen 27812 bytes, both at -O3.
- Both routes register the parameters with the ids above (the `test` target's `Register parameter` lines are
  identical; the `Set parameter` values differ as the ranges do).
- Single precision (backlog: Precision): `tools/native-render` (`results/native.md`) renders both routes
  finite, bit-exact, deterministic noise, 2026-11-17, but its audio test inputs mean about 0 Hz, so that row
  only shows a held output. With the control inputs of faust-gen-patches' `scripts/models/ufo.py` (3.7 Hz,
  frequency steps, FM, triggers; 13 of its 14 settings, all but the mid-render `switch`) through the same float32
  hosts, Faust `det` and the export are bit-exact on every setting, finite, peak 1.0. The port does not call
  `keep()`.
- The trigger is the larger of the parameter trig (AG) and button B1 on both routes (`docs/decisions.md` D68,
  issue ff2d6b1a, 2026-11-18): the Faust route's `button("ButtonA [OWL:B1]")`, the Gen route's export parameter
  `ButtonA`, which GenPatch maps to `BUTTON_A` by its name. Native rows re-rendered: bit-exact (also with Button A held,
  one-shot, 7 Hz).
<!-- /notes -->
