# lp_butterworth

OWL sources of Max Bruckert's `lp_butterworth` gen~ model, from both routes.

- `faust/lp_butterworth.dsp` (OwlProgram `FAUST=lp_butterworth`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/lp_butterworth.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/lp_butterworth.cpp`, `.h` (OwlProgram `GEN=lp_butterworth`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). Device-specific mappings come with `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| A | freq | 10 .. 1000 | 80 | 10 .. 1000 |
| B | smooth | 0 .. 1000 | 100 | 0 .. 1 |

## Builds

`scripts/build-patches.sh -m lp_butterworth` (tools/owl-build, OwlProgram `develop` with the GenPatch fixes), 2026-11-17. Size in bytes of the target's output.

| route | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|
| faust | 44236 | 42076 | 151192 | 150280 | 64958 |
| gen | 18828 | 17308 | 134888 | 133992 | 60468 |

## Notes

<!-- notes -->
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines) except `smooth`, below.
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), Faust vs Gen error -44.1 dB re RMS, 2026-11-17.
- `faust/genops.lib` has the float-safe `keep()` of `scripts/prepare-patch.py` (-3.0e38 for -1e308,
  which `faust -single` prints as `INFINITY`); this model does not call `keep()`.
- A 1-in / 1-out utility. On the OWL both routes process the left channel in place and pass the right
  channel through dry (OwlProgram's `owl.cpp` and `GenPatch` map channels by index). Stereo is for the
  design.
- `smooth`: the gen~ export declares the parameter 0 .. 1 with a default of 100, outside its own range
  (`pi->outputmax = 1`, `set_smooth` clamps to 0 .. 1), while the Faust port reads it as 0 .. 1000 ms.
  The native renders agree because both start at 100 ms (the export's initial value is not clamped).
  On the OWL the Gen route's `smooth` knob spans 0 .. 1 ms only, and `GenPatch` writes the default as
  100 times the full scale (`Set parameter B: 409500`); the Faust route spans 0 .. 1000 ms. A reason to
  prefer the Faust route when the route is chosen.
- Agreement is the weakest of the batch (-44 dB): the coefficients are recomputed every sample from
  a gliding 80 Hz cutoff, likely where float32 rounding differs most between the routes (not investigated).
<!-- /notes -->
