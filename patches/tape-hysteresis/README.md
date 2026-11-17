# tape-hysteresis

OWL sources of Max Bruckert's `tape-hysteresis` gen~ model, from both routes.

- `faust/tape-hysteresis.dsp` (OwlProgram `FAUST=tape-hysteresis`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/tape-hysteresis.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/tape_hysteresis.cpp`, `.h` (OwlProgram `GEN=tape_hysteresis`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). Device-specific mappings come with `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| A | drive | 0 .. 100 | 40 | 0 .. 100 |
| B | bias | 0 .. 100 | 50 | 0 .. 100 |
| C | coercivity | 0.01 .. 1 | 0.3 | 0.01 .. 1 |
| D | remanence | 0 .. 1 | 0.25 | 0 .. 1 |
| E | speed_khz | 4 .. 20 | 15 | 4 .. 20 |
| F | mix_pct | 0 .. 100 | 100 | 0 .. 100 |
| G | gainout | -24 .. 12 | 0 | -24 .. 12 |

## Builds

`scripts/build-patches.sh -m tape-hysteresis` (tools/owl-build, OwlProgram `develop` with the GenPatch fixes), 2026-11-17. Size in bytes of the target's output.

| route | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|
| faust | 51020 | 48476 | 151192 | 150296 | 60056 |
| gen | 22052 | 19764 | 151416 | 134008 | 55682 |

## Notes

<!-- notes -->
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines).
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), Faust vs Gen error -68.0 dB re RMS, 2026-11-17.
- `faust/genops.lib` has the float-safe `keep()` of `scripts/prepare-patch.py` (-3.0e38 for -1e308,
  which `faust -single` prints as `INFINITY`); this model does not call `keep()`.
- Peak +1.5 dBFS at the defaults (makeup gain): the output can clip on the device.
<!-- /notes -->
