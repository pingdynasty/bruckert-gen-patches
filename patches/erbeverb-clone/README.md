# erbeverb-clone

OWL sources of Max Bruckert's `erbeverb-clone` gen~ model, from both routes.

- `faust/erbeverb-clone.dsp` (OwlProgram `FAUST=erbeverb-clone`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/erbeverb-clone.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/erbeverb_clone.cpp`, `.h` (OwlProgram `GEN=erbeverb_clone`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). Device-specific mappings come with `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| A | size | 0.5 .. 100 | 50 | 0.5 .. 100 |
| B | decay | 0 .. 110 | 60 | 0 .. 110 |
| C | absorb | 0 .. 100 | 40 | 0 .. 100 |
| D | tilt | -1 .. 1 | 0 | -1 .. 1 |
| E | predelay | 0 .. 100 | 10 | 0 .. 100 |
| F | speed | 0.1 .. 10 | 1 | 0.1 .. 10 |
| G | depth | 0 .. 20 | 2 | 0 .. 20 |
| H | mix_rev | 0 .. 100 | 50 | 0 .. 100 |

## Builds

`scripts/build-patches.sh -m erbeverb-clone` (tools/owl-build, OwlProgram `develop` with the GenPatch fixes), 2026-11-17. Size in bytes of the target's output.

| route | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|
| faust | 60876 | 59924 | 151240 | 150344 | 74769 |
| gen | 25332 | 22652 | 151544 | 150648 | 68080 |

## Notes

<!-- notes -->
- Both routes register the eight parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines).
- Eight parameters use A..H; devices with fewer knobs need a choice of which are on knobs (`docs/mappings.md`).
<!-- /notes -->
