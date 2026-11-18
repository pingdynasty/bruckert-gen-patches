# ufo-core

OWL sources of Max Bruckert's `ufo-core` gen~ model, from both routes.

- `faust/ufo-core.dsp` (OwlProgram `FAUST=ufo-core`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/ufo-core.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/ufo_core.cpp`, `.h` (OwlProgram `GEN=ufo_core`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, edited by hand by `scripts/prepare-patch.py` (MODEL_FIXES "gen", `docs/decisions.md` D47, the edits marked at the top of the file). Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). Device-specific mappings come with `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| A | freq | 0.01 .. 1000 (log) | 1 | 0.01 .. 1000 (log) |
| B | lfosel | 0 .. 5 (6 steps) | 0 | 0 .. 5 (6 steps) |
| C | exp1 | 0.1 .. 20 | 1 | 0.1 .. 20 |
| AA | expc | 0 .. 4 | 1 | 0 .. 4 |
| D | exp2 | 0.1 .. 20 | 1 | 0.1 .. 20 |
| AC | oneshot | 0 .. 1 (2 steps) | 0 | 0 .. 1 (2 steps) |
| AD | shotnumbers | 0 .. 128 | 1 | 0 .. 128 |
| E | gain | 0 .. 10 | 1 | 0 .. 10 |
| AB | offset | -100 .. 100 | 0 | -100 .. 100 |
| AE | invert | 0 .. 1 (2 steps) | 0 | 0 .. 1 (2 steps) |
| AF | unipolar | 0 .. 1 (2 steps) | 0 | 0 .. 1 (2 steps) |
| AG | trig | 0 .. 1 | 0 | 0 .. 1 |

## Builds

`scripts/build-patches.sh -m ufo-core` (tools/owl-build), 2026-11-18, with OwlProgram `feature/bruckert`: this project's changes on upstream `develop`, pending an upstream pull request (on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | not built | not built | not built | not built | not built | not built |
| gen | not built | not built | not built | not built | not built | not built |

## Notes

<!-- notes -->
<!-- /notes -->
