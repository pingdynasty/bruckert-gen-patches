# pulsar-synth

OWL sources of Max Bruckert's `pulsar-synth` gen~ model, from both routes.

- `faust/pulsar-synth.dsp` (OwlProgram `FAUST=pulsar-synth`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/pulsar-synth.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/pulsar_synth.cpp`, `.h` (OwlProgram `GEN=pulsar_synth`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). Device-specific mappings come with `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| A | f0 | 0.1 .. 500 (log) | 25 | 0.1 .. 500 (log) |
| B | formant_f | 20 .. 8000 (log) | 650 | 20 .. 8000 (log) |
| C | duty_ratio | 0.01 .. 1 | 0.3 | 0.01 .. 1 |
| D | wave_shape | 0 .. 3 | 0 | 0 .. 3 |
| E | win_type | 0 .. 3 | 1 | 0 .. 3 |
| AA | masking | 0 .. 1 | 0 | 0 .. 1 |
| AB | pan_spread | 0 .. 1 | 0.5 | 0 .. 1 |

## Builds

`scripts/build-patches.sh -m pulsar-synth` (tools/owl-build, OwlProgram `develop` with the GenPatch fixes), 2026-11-17. Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 54476 | 54476 | 52508 | 151256 | 150392 | 69549 |
| gen | 26764 | 26764 | 24668 | 151448 | 134040 | 64671 |

## Notes

<!-- notes -->
- Ids by `scripts/prepare-patch.py` in declaration order per D3 (A..E, then AA, AB; never F, G):
  `masking` and `pan_spread` are on `AA`, `AB`, which only the Magus reaches (encoders). `wave_shape` and
  `win_type` (D, E) are 4-way menus on a continuous knob. The device design (DESIGN.md) is next cycle.
- Log taper (D4, by `prepare-patch.py`): `f0` (0.1 .. 500 Hz) and `formant_f` (20 .. 8000 Hz) span more
  than two decades: `[scale:log]` on the Faust route, `GEN_SCALE_LOG` on the Gen route. The defaults are
  unchanged, so the native renders are not affected.
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines are identical on the two routes).
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), deterministic noise, peak -0.9 dBFS, Faust vs Gen error
  -43.9 dB re RMS (max abs error 1.1e-3), 2026-11-17.
- OWL1 (Modular, 64K, D1): the Faust build is 54476 bytes, the Gen build 26764.
- `faust/genops.lib` has the float-safe `keep()` of `scripts/prepare-patch.py`; this model does not call it.
<!-- /notes -->
