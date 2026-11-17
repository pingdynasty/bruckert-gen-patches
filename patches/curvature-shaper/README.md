# curvature-shaper

OWL sources of Max Bruckert's `curvature-shaper` gen~ model, from both routes.

- `faust/curvature-shaper.dsp` (OwlProgram `FAUST=curvature-shaper`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/curvature-shaper.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/curvature_shaper.cpp`, `.h` (OwlProgram `GEN=curvature_shaper`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). Device-specific mappings come with `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| A | a | -10 .. 10 | 0 | 0 .. 1 |
| B | b | -10 .. 10 | 1 | 0 .. 1 |
| C | shape | -1 .. 1 | 0 | -1 .. 1 |
| D | steepness | 0.5 .. 10 | 4 | 0.5 .. 10 |
| E | clamp_in | 0 .. 1 | 1 | 0 .. 1 |

## Builds

`scripts/build-patches.sh -m curvature-shaper` (tools/owl-build, OwlProgram `develop` with the GenPatch fixes), 2026-11-17. Size in bytes of the target's output.

| route | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|
| faust | 36404 | 35652 | 151080 | 133672 | 54959 |
| gen | 19620 | 17524 | 134872 | 133976 | 52945 |

## Notes

<!-- notes -->
- Both routes register the five parameters with the ids above (the `test` target's `Register parameter` lines).
  Defaults agree for shape, steepness and clamp_in. a and b do not: the gendsp declares no range for them, so
  the export clamps them to 0..1 while the Faust port takes the demo patch's -10..10; the same knob position
  gives different values (A starts at 0.5 on Faust, 0 on Gen; B at 0.55 and 1). To settle in `DESIGN.md`.
- clamp_in is a 0/1 switch, here on a knob (on above half): a candidate for a button in the device mappings.
- in1 is a phase (0..1) and in2 a modulation of shape: on an OWL both are audio inputs, so the patch needs a
  ramp at in1 to do anything; to consider in `DESIGN.md`.
- OWL Genius, 2026-11-17, Faust route, OWL3 `patch.bin` (`tools/owl-bench`, 5 s, RAM): runs, CPU 2%, memory
  1432; the parameters register (`params:` a, b, shape, steepness, clamp_in). Firmware version and block size
  are not reported by `owl-bench` yet.
<!-- /notes -->
