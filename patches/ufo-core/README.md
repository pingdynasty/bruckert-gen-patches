# ufo-core

OWL sources of Max Bruckert's `ufo-core` gen~ model, from both routes.

- `faust/ufo-core.dsp` (OwlProgram `FAUST=ufo-core`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/ufo-core.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/ufo_core.cpp`, `.h` (OwlProgram `GEN=ufo_core`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, edited by hand by `scripts/prepare-patch.py` (MODEL_FIXES "gen", `docs/decisions.md` D47, the edits marked at the top of the file). Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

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

`scripts/build-patches.sh -m ufo-core` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 59876 | 59876 | 55252 | 151224 | 150344 | 71664 |
| gen | 26676 | 26676 | 24260 | 151288 | 150392 | 68673 |

## Notes

<!-- notes -->
- The Faust OWL1 build, 59876 bytes, is under the OWL1 patch limit (64K, tools/owl-build). Each Faust target takes 5½ to 6¾ minutes to build (ufo's Faust compile), the six Gen targets 1 minute together (2026-11-18).
- Native (`results/native.md`, 2026-11-18): both routes finite and not silent, bit-exact (deterministic noise), 13.9 ns/sample Faust and 24.6 ns/sample Gen on the host. `tools/native/check-steps.py ufo-core --ranges` passes: lfosel in 6 equal steps, oneshot, invert, unipolar in 2, the defaults exact, and every continuous parameter reaches the Faust range and taper on the Gen route.
- The trigger is the larger of the parameter trig (AG) and button B1 on both routes (`docs/decisions.md` D68): the Faust route's `button("ButtonA [OWL:B1]")`, the Gen route's export parameter `ButtonA`, which GenPatch maps to `BUTTON_A` by its name.
<!-- /notes -->
