# volt-drama

OWL sources of Max Bruckert's `volt-drama` gen~ model, from both routes.

- `faust/volt-drama.dsp` (OwlProgram `FAUST=volt-drama`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/volt-drama.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/volt_drama.cpp`, `.h` (OwlProgram `GEN=volt_drama`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | drive | 0 .. 1 | 0.3 | 0 .. 1 |
| Parameter AA | shape | 0 .. 1 | 0.5 | 0 .. 1 |
| Parameter C | feedback | 0 .. 1 | 0.4 | 0 .. 1 |
| Parameter D | time | 1 .. 1000 | 250 | 1 .. 1000 |
| Parameter AC | spread | 0 .. 50 | 10 | 0 .. 50 |
| Parameter B | cutoff | 50 .. 20000 (log) | 20000 | 50 .. 20000 (log) |
| Parameter E | mix_global | 0 .. 100 | 50 | 0 .. 100 |
| Parameter AB | gainout | -60 .. 12 | 0 | -60 .. 12 |
| Parameter AD | uni_mix | 0 .. 100 | 50 | 0 .. 100 |
| Parameter AE | uni_detune | 0 .. 100 | 30 | 0 .. 100 |
| Parameter AF | uni_width | 0 .. 100 | 100 | 0 .. 100 |

## Builds

`scripts/build-patches.sh -m volt-drama` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 62332 | 62332 | 60452 | 151240 | 150376 | 79736 |
| gen | 30260 | 30260 | 27780 | 151480 | 150568 | 74128 |

## Notes

<!-- notes -->
- Ids by importance (D32, by hand, a MODEL_FIXES note in `prepare-patch.py`): cutoff on B, time on D,
  mix_global on E, shape, gainout, spread on AA, AB, AC (`prepare-patch.py` had given them in declaration
  order). No menu parameters: shape is a crossfade (issue 0b92aa72, D37).
- **Design** (DESIGN.md, cycle 5): route **Gen** (D37); the level is kept (D35): with gainout at 0 dB the
  output stays under full scale at every setting checked.
- Log taper (D4, by `prepare-patch.py`): `cutoff` (50 .. 20000 Hz). `time` (1 .. 1000 ms) and `spread`
  are delay times: linear (D19).
- **Memory (by hand, `MODEL_FIXES`):** genops.lib bounds a Faust delay at twice its ring, so the two main
  delays (ring 65536, read at most `DMAX` = 48000 back) were 131072-float arrays, 1040 KB in all, over OWL1's
  1M of external RAM (`docs/devices.md`). Their static bound is now `DBUF = 32766` (2 * DBUF + 2 = 65534):
  528 KB in all. The renders are bit-identical to the vendored port's (defaults, and time 1000 ms, spread
  50 ms, feedback 0.9). Gen: about 576 KB. Both fit OWL1's 1M; OWL1 `patch.bin`: Faust 62332 (close to the
  64K), Gen 29548 bytes.
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines are identical on the two routes).
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), no noise, peak -5.6 dBFS, 2026-11-17. Faust vs Gen
  agreement -46.0 dB re RMS. At the extremes (feedback 1, drive 1, time 1 ms, gainout +12 dB) both stay
  finite but peak at +3.0 dBFS and the routes diverge (error +6.1 dB re RMS): the saturated feedback loop
  amplifies the float32 differences. At time 1000 ms, spread 50 ms and cutoff 50 Hz they agree (-104 dB).
- `faust/genops.lib` has the float-safe `keep()` of `scripts/prepare-patch.py`; this model does not call it.
<!-- /notes -->
