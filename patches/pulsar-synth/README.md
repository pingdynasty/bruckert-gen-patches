# pulsar-synth

OWL sources of Max Bruckert's `pulsar-synth` gen~ model, from both routes.

- `faust/pulsar-synth.dsp` (OwlProgram `FAUST=pulsar-synth`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/pulsar-synth.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/pulsar_synth.cpp`, `.h` (OwlProgram `GEN=pulsar_synth`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | f0 | 0.1 .. 500 (log) | 25 | 0.1 .. 500 (log) |
| Parameter B | formant_f | 20 .. 8000 (log) | 650 | 20 .. 8000 (log) |
| Parameter C | duty_ratio | 0.01 .. 1 | 0.3 | 0.01 .. 1 |
| Parameter E | wave_shape | 0 .. 3 (4 steps) | 0 | 0 .. 3 (4 steps) |
| Parameter AA | win_type | 0 .. 3 (4 steps) | 1 | 0 .. 3 (4 steps) |
| Parameter D | masking | 0 .. 1 | 0 | 0 .. 1 |
| Parameter AB | pan_spread | 0 .. 1 | 0.5 | 0 .. 1 |

## Builds

`scripts/build-patches.sh -m pulsar-synth` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 54476 | 54476 | 52084 | 151256 | 150392 | 69719 |
| gen | 27420 | 27420 | 25388 | 151448 | 134040 | 65643 |

## Notes

<!-- notes -->
- Route: **Faust** (DESIGN.md, docs/decisions.md D29): the only route whose menus work on a device (D26).
- Ids by importance (docs/decisions.md D25), by hand: masking on `D`, wave_shape on `E`, win_type on `AA`
  (`scripts/prepare-patch.py` had given wave_shape, win_type, masking `D`, `E`, `AA` in declaration order).
- Menus (D26): the program compares `wave_shape` and `win_type` with 0, 1 and 2, and an OWL parameter
  (n/4096) never gives an exact 1 or 2, so the default Hann window loaded as exponential decay. The Faust
  route maps each in four equal segments of the knob (`menu4`, by hand); the Gen route does the same with
  OwlProgram's stepped Gen parameter (`GEN_SCALE_INT, 4`, `"scale": "int"` in `params.json`, issue 0b92aa72):
  `tools/native/check-steps.py pulsar-synth` finds each entry on 1024 of the 4096 positions, the same as
  `menu4`, and the defaults (sine, Hann at 1365) exact, 2026-11-17.
- Log taper (D4, by `prepare-patch.py`): `f0` (0.1 .. 500 Hz) and `formant_f` (20 .. 8000 Hz) span more
  than two decades: `[scale:log]` on the Faust route, `GEN_SCALE_LOG` on the Gen route. The defaults are
  unchanged, so the native renders are not affected.
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines are identical on the two routes).
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), deterministic noise, peak -0.9 dBFS, Faust vs Gen error
  -43.9 dB re RMS (max abs error 1.1e-3), 2026-11-17.
- OWL1 (Modular, 64K, D1): the Faust build is 54476 bytes, the Gen build 27420 (26764 before GEN_SCALE_INT).
- `faust/genops.lib` has the float-safe `keep()` of `scripts/prepare-patch.py`; this model does not call it.
<!-- /notes -->
