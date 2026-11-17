# sature-delay

OWL sources of Max Bruckert's `sature-delay` gen~ model, from both routes.

- `faust/sature-delay.dsp` (OwlProgram `FAUST=sature-delay`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/sature-delay.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/sature_delay.cpp`, `.h` (OwlProgram `GEN=sature_delay`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). Device-specific mappings come with `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| A | time | 1 .. 2000 | 250 | 1 .. 2000 |
| B | fb | 0 .. 1.2 | 0.5 | 0 .. 1.2 |
| C | tilt | -1 .. 1 | 0 | -1 .. 1 |
| D | freq | 40 .. 15000 (log) | 1000 | 40 .. 15000 (log) |
| E | diff | 0 .. 1 | 0 | 0 .. 1 |
| AA | crush | 0 .. 1 | 0 | 0 .. 1 |
| AB | mode | 0 .. 1 | 0 | 0 .. 1 |
| AC | pingpong | 0 .. 1 | 0 | 0 .. 1 |
| AD | mix_bal | 0 .. 1 | 0.5 | 0 .. 1 |

## Builds

`scripts/build-patches.sh -m sature-delay` (tools/owl-build, OwlProgram `develop` with the GenPatch fixes), 2026-11-17. Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | **fails** | 67316 | 65732 | 151240 | 150376 | 80650 |
| gen | 30020 | 30020 | 27004 | 151560 | 150680 | 67153 |

## Notes

<!-- notes -->
- Ids by `scripts/prepare-patch.py` in declaration order per D3 (A..E, then AA..AD; never F, G): `crush`,
  `mode`, `pingpong` and `mix_bal` are on `AA`..`AD`, which only the Magus reaches (encoders); `mode` is a
  2-way menu on a continuous knob. The device design (DESIGN.md) is next cycle.
- Log taper (D4, by `prepare-patch.py`): `freq` (40 .. 15000 Hz). `time` (1 .. 2000 ms) also spans three
  decades but is a delay time, not a frequency or rate, so it stays linear: a choice for the design.
- **The Faust route does not build for OWL1** (Modular): at OwlProgram's `-O3` the patch overflows the 64K
  `PATCHRAM` by 3024 bytes (`ld: region 'PATCHRAM' overflowed`). Built with `CPPFLAGS="-Os -ffast-math
  -DNDEBUG"` (`tools/owl-build` passes it to OwlProgram's `compile.mk`) it is 26100 bytes, so it would fit;
  `tools/owl-build` does not do that by default. The Gen route builds for OWL1 (30020 bytes).
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines are identical on the two routes).
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), deterministic noise, peak -4.6 dBFS, 2026-11-17. Faust vs
  Gen agreement is weak, -10.2 dB re RMS (max abs error 9.7e-3): the dry path is bit-exact (`mix_bal=0`),
  the error is in the wet path, largest at the start of the impulse render and growing with frequency on the
  sweep (2.8e-5 at 20 Hz to 1.9e-2 near 20 kHz), as a small difference in the fractional delay read
  position would. faust-gen-patches reports the routes agree at -221 dB in double precision, so this is
  likely float32 rounding of the delay position (12000 samples at 250 ms, where a float's step is 1e-3
  samples) computed differently by the two routes; not investigated further.
- `faust/genops.lib` has the float-safe `keep()` of `scripts/prepare-patch.py`; this model does not call it.
<!-- /notes -->
