# frost-machine

OWL sources of Max Bruckert's `frost-machine` gen~ model, from both routes.

- `faust/frost-machine.dsp` (OwlProgram `FAUST=frost-machine`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/frost-machine.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/frost_machine.cpp`, `.h` (OwlProgram `GEN=frost_machine`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | p_size | 0 .. 1 | 0.6 | 0 .. 1 |
| Parameter B | p_decay_pct | 0 .. 100 | 94 | 0 .. 100 |
| Parameter AC | p_damp_hz | 100 .. 16000 (log) | 3000 | 100 .. 16000 (log) |
| Parameter AA | p_mod_ms | 0 .. 20 | 6 | 0 .. 20 |
| Parameter AB | p_mod_hz | 0 .. 5 | 0.2 | 0 .. 5 |
| Parameter C | p_fuzz_db | 0 .. 60 | 35 | 0 .. 60 |
| Parameter AD | p_fuzz_hz | 100 .. 8000 | 800 | 100 .. 8000 |
| Parameter AE | p_pump_db | -60 .. 0 | -30 | -60 .. 0 |
| Parameter AF | p_release_ms | 10 .. 5000 | 2000 | 10 .. 5000 |
| Parameter E | p_gain_wet_db | -60 .. 24 | 0 | -60 .. 24 |
| Parameter D | p_mix_pct | 0 .. 100 | 50 | 0 .. 100 |

## Builds

`scripts/build-patches.sh -m frost-machine` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 57484 | 57484 | 55412 | 151208 | 150312 | 75823 |
| gen | 25596 | 25596 | 24076 | 151560 | 150664 | 73952 |

## Notes

<!-- notes -->
- Ids by importance (D32, by hand, a MODEL_FIXES note in `prepare-patch.py`): p_fuzz_db on C, p_mix_pct
  on D, p_gain_wet_db on E, p_mod_ms, p_mod_hz, p_damp_hz, p_fuzz_hz, p_pump_db, p_release_ms on AA..AF
  (`prepare-patch.py` had given them in declaration order). No menu parameters (issue 0b92aa72, D37).
- **Design** (DESIGN.md, cycle 5): route **Faust** (D37); the level is kept and p_gain_wet_db is the trim
  (D34).
- Log taper (D4, by `prepare-patch.py`): `p_damp_hz` (100 .. 16000 Hz). `p_fuzz_hz` (100 .. 8000 Hz, 1.9
  decades) is under D4's two decades and `p_mod_hz` (0 .. 5 Hz) starts at 0: both linear. `p_mod_ms` and
  `p_release_ms` are times: linear (D19). Choices for the design.
- **Level above 0 dBFS**: at the defaults the impulse render peaks at +0.2 dBFS (1.026) on both routes, the
  model's own level (fuzz 35 dB into the reverb, mix 50 %); the burst and sweep renders peak at -9.1 and
  -5.7 dBFS. `p_gain_wet_db` goes to +24 dB: with it, `p_fuzz_db` 60, `p_size` 1, `p_decay_pct` 100 and
  `p_mix_pct` 100 the output peaks at +30.8 dBFS; at p_mix_pct 100 alone, +6.3 dBFS (the fuzz's rails x 2).
  The OWL saturates at full scale. Kept by the design (D34): p_gain_wet_db -6 dB keeps every setting under
  +0.9 dBFS.
- Heap: Faust 816 KB of arrays (genops.lib bounds each loop delay at twice its ring), Gen about 430 KB;
  both under OWL1's 1M of external RAM (`docs/devices.md`). OWL1 `patch.bin`: Faust 57484, Gen 24940
  bytes, under 64K.
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines are identical on the two routes).
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), no noise, 2026-11-17; also finite at the settings above and
  at `p_mod_ms` 20, `p_mod_hz` 5, `p_release_ms` 10, `p_pump_db` -60. Faust vs Gen agreement -47.3 dB re
  RMS (max abs error 1.2e-3, on the impulse).
- `faust/genops.lib` has the float-safe `keep()` of `scripts/prepare-patch.py`; this model does not call it.
<!-- /notes -->
