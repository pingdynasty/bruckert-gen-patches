# lp_butterworth

OWL sources of Max Bruckert's `lp_butterworth` gen~ model, from both routes.

- `faust/lp_butterworth.dsp` (OwlProgram `FAUST=lp_butterworth`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/lp_butterworth.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/lp_butterworth.cpp`, `.h` (OwlProgram `GEN=lp_butterworth`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | freq | 10 .. 1000 (log) | 80 | 10 .. 1000 (log) |
| Parameter B | smooth | 0 .. 1000 | 100 | 0 .. 1 |

## Builds

`scripts/build-patches.sh -m lp_butterworth` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 50004 | 50004 | 47396 | 151192 | 150296 | 67762 |
| gen | 21140 | 21140 | 19684 | 151416 | 134008 | 63037 |

## Notes

<!-- notes -->
- Route: **Faust** (DESIGN.md, docs/decisions.md D12): only the Faust route has the 0 .. 1000 ms `smooth`.
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines) except `smooth`, below.
- freq has a log taper on both routes (`[scale:log]`, `GEN_SCALE_LOG`; docs/decisions.md D4, D14): the
  default 80 Hz is at 45% of the travel (`Set parameter A: 1849` on both routes). Range and default unchanged.
- Dual-mono on the Faust route (D13): `process` runs the filter on both channels with the same controls; `det`
  stays the port's mono program, the one the export is compared with. The Gen route is the export's 1-in / 1-out
  as it is: on the OWL it filters the left channel and passes the right channel through dry (`GenPatch` maps
  channels by index).
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), Faust vs Gen error -44.1 dB re RMS, 2026-11-17. The native
  rows render the vendored sources at their defaults, so the taper and dual-mono need no re-render.
- `faust/genops.lib` has the float-safe `keep()` of `scripts/prepare-patch.py` (-3.0e38 for -1e308,
  which `faust -single` prints as `INFINITY`); this model does not call `keep()`.
- `smooth`: the gen~ export declares the parameter 0 .. 1 with a default of 100, outside its own range
  (`pi->outputmax = 1`, `set_smooth` clamps to 0 .. 1), while the Faust port reads it as 0 .. 1000 ms.
  The native renders agree because both start at 100 ms (the export's initial value is not clamped).
  On the OWL the Gen route's `smooth` knob spans 0 .. 1 ms only, and `GenPatch` writes the default as
  100 times the full scale (`Set parameter B: 409500`); the Faust route spans 0 .. 1000 ms. No mapping can
  widen it: `set_smooth` in the export clamps whatever `GenPatch` sends (D12).
- Agreement is the weakest of the batch (-44 dB): the coefficients are recomputed every sample from
  a gliding 80 Hz cutoff, likely where float32 rounding differs most between the routes (not investigated).
- Builds: the table above is from 2026-11-17 (cycle 3), with the log taper and dual-mono. OWL1 (the Modular,
  D1; in the table since cycle 4): Faust 50004, Gen 20684 bytes, both under the 64K limit.
<!-- /notes -->
