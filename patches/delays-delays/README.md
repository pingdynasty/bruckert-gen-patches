# delays-delays

OWL sources of Max Bruckert's `delays-delays` gen~ model, from both routes.

- `faust/delays-delays.dsp` (OwlProgram `FAUST=delays-delays`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/delays-delays.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/delays_delays.cpp`, `.h` (OwlProgram `GEN=delays_delays`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, edited by hand by `scripts/prepare-patch.py` (MODEL_FIXES "gen", `docs/decisions.md` D47, the edits marked at the top of the file). Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). Device-specific mappings come with `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| A | mix | 0 .. 1 | 0.5 | 0 .. 1 |
| AG | mc_mode | 0 .. 1 | 0 | 0 .. 1 |
| AE | gain | 0 .. 5 | 1 | 0 .. 5 |
| E | spread | -100 .. 100 | 0 | -100 .. 100 |
| BE | offset | 0 .. 1 | 0 | 0 .. 1 |
| AF | ducking | 0 .. 1 | 0 | 0 .. 1 |
| BF | smooth_time | 0 .. 1 | 0.9 | 0 .. 1 |
| AH | clear | 0 .. 1 (2 steps) | 0 | 0 .. 1 (2 steps) |
| AA | f_type | 0 .. 2 | 0 | 0 .. 2 |
| AC | f_start | 20 .. 16000 (log) | 16000 | 20 .. 16000 (log) |
| D | f_end | 20 .. 16000 (log) | 800 | 20 .. 16000 (log) |
| AD | f_direction | 0 .. 3 (4 steps) | 0 | 0 .. 3 (4 steps) |
| B | feedback | 0 .. 100 | 0 | 0 .. 100 |
| C | f_mix | 0 .. 100 | 0 | 0 .. 100 |
| AB | res | 0 .. 100 | 0 | 0 .. 100 |

## Builds

`scripts/build-patches.sh -m delays-delays` (tools/owl-build, OwlProgram `develop` with the GenPatch fixes), 2026-11-18. Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | not built | not built | not built | not built | not built | not built |
| gen | not built | not built | not built | not built | not built | not built |

## Notes

<!-- notes -->
<!-- /notes -->
