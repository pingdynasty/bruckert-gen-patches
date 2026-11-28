# curvature-shaper

OWL sources of Max Bruckert's `curvature-shaper` gen~ model, from both routes.

- `faust/curvature-shaper.dsp` (OwlProgram `FAUST=curvature-shaper`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/curvature-shaper.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/curvature_shaper.cpp`, `.h` (OwlProgram `GEN=curvature_shaper`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter C | a | 0 .. 1 | 0 | 0 .. 1 |
| Parameter D | b | 0 .. 1 | 1 | 0 .. 1 |
| Parameter A | shape | -1 .. 1 | 0 | -1 .. 1 |
| Parameter B | steepness | 0.5 .. 10 | 4 | 0.5 .. 10 |
| Parameter E | clamp_in | 0 .. 1 | 1 | 0 .. 1 |

## Builds

`scripts/build-patches.sh -m curvature-shaper` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 37436 | 37436 | 36876 | 151096 | 133688 | 56078 |
| gen | 20652 | 20652 | 18940 | 151416 | 134008 | 55359 |

## Notes

<!-- notes -->
- Both routes register the five parameters with the ids above (the `test` target's `Register parameter` lines).
  The gendsp declares no range for a and b, so the export clamps them to 0..1; the Faust port's -10..10 is
  narrowed to 0..1 so that both routes give the same value for a knob (docs/decisions.md D5). The defaults
  agree on every parameter.
- Ids by importance, shape and steepness on A and B (D6), on both routes (cycle 2, pilot-design).
- clamp_in has no effect on the output (the curve is 0 at or below phase 0 and 1 at or above 1 either way), so it
  stays a parameter on E and gets no button (D7).
- in1 is a phase (0..1) and in2 a modulation of shape: see DESIGN.md, Inputs and outputs.
- The id changes and the a/b range need no native re-render: the native rows use the defaults, which are
  unchanged.
- Builds: the table above is from 2026-11-17 (cycle 3), after the id changes and with OwlProgram's log taper
  support. OWL1 (the Modular, D1; in the table since cycle 4): Faust 37436, Gen 20260 bytes, both
  under the 64K limit.
- Genius, 2026-11-17, Faust route, OWL3 `patch.bin` (`tools/owl-bench`, 5 s, RAM): runs, CPU 2%, memory
  1432; the parameters register (`params:` a, b, shape, steepness, clamp_in). Firmware version and block size
  are not reported by `owl-bench` yet.
<!-- /notes -->
