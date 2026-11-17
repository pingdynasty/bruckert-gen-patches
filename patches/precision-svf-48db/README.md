# precision-svf-48db

OWL sources of Max Bruckert's `precision-svf-48db` gen~ model, from both routes.

- `faust/precision-svf-48db.dsp` (OwlProgram `FAUST=precision-svf-48db`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/precision-svf-48db.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/precision_svf_48db.cpp`, `.h` (OwlProgram `GEN=precision_svf_48db`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). Device-specific mappings come with `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| A | frequency | 20 .. 20000 | 1000 | 20 .. 20000 |
| B | mode | 0 .. 1 | 1 | 0 .. 1 |
| C | mix | 0 .. 1 | 1 | 0 .. 1 |
| D | gain | 0 .. 24 | 0 | 0 .. 24 |
| E | drive | 0 .. 24 | 0 | 0 .. 24 |
| F | width | 0 .. 1 | 0 | 0 .. 1 |
| G | agc | 0 .. 1 | 0.5 | 0 .. 1 |
| H | smooth | 0 .. 1000 | 50 | 0 .. 1000 |

## Builds

`scripts/build-patches.sh -m precision-svf-48db` (tools/owl-build, OwlProgram `develop` with the GenPatch fixes), 2026-11-17. Size in bytes of the target's output.

| route | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|
| faust | 66516 | 65436 | 151240 | 150360 | 78559 |
| gen | 26084 | 23732 | 151496 | 150600 | 71270 |

## Notes

<!-- notes -->
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines).
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), Faust vs Gen error -90.5 dB re RMS, 2026-11-17.
- `faust/genops.lib` has the float-safe `keep()` of `scripts/prepare-patch.py` (-3.0e38 for -1e308,
  which `faust -single` prints as `INFINITY`); this model does not call `keep()`.
- The OWL2 Faust build is 66516 bytes, over the 64K an OWL1 (Modular) patch must fit (D1); the Gen
  build is 26084.
<!-- /notes -->
