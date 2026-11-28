# sature-delay

OWL sources of Max Bruckert's `sature-delay` gen~ model, from both routes.

- `faust/sature-delay.dsp` (OwlProgram `FAUST=sature-delay`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/sature-delay.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/sature_delay.cpp`, `.h` (OwlProgram `GEN=sature_delay`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | time | 1 .. 2000 | 250 | 1 .. 2000 |
| Parameter B | fb | 0 .. 1.2 | 0.5 | 0 .. 1.2 |
| Parameter E | tilt | -1 .. 1 | 0 | -1 .. 1 |
| Parameter AB | freq | 40 .. 15000 (log) | 1000 | 40 .. 15000 (log) |
| Parameter AC | diff | 0 .. 1 | 0 | 0 .. 1 |
| Parameter C | crush | 0 .. 1 | 0 | 0 .. 1 |
| Parameter AA | mode | 0 .. 1 | 0 | 0 .. 1 |
| Parameter AD | pingpong | 0 .. 1 | 0 | 0 .. 1 |
| Parameter D | mix_bal | 0 .. 1 | 0.5 | 0 .. 1 |

## Builds

`scripts/build-patches.sh -m sature-delay` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 26164 | 67380 | 65452 | 151240 | 150376 | 80720 |
| gen | 30612 | 30612 | 27660 | 151576 | 150680 | 68169 |

## Notes

<!-- notes -->
- Route: **Gen** (DESIGN.md, docs/decisions.md D29): its patch fits OWL1's 64K at OwlProgram's flags; the
  routes differ by single precision only (D28). Not offered on the Modular: the heap of either route is over its
  1M (D45).
- Ids by importance (docs/decisions.md D27), by hand: crush on `C`, mix_bal on `D`, tilt on `E`, then mode,
  freq, diff, pingpong on `AA`..`AD` (`scripts/prepare-patch.py` had given them in declaration order).
  `mode` is a 2-way switch compared with 0.5, so any knob position works.
- Log taper (D4, by `prepare-patch.py`): `freq` (40 .. 15000 Hz). `time` (1 .. 2000 ms) stays linear (D19).
- **The Faust route's OWL1 build is at -Os** (Modular): at OwlProgram's `-O3` the patch overflows the 64K
  `PATCHRAM` by 3024 bytes (`ld: region 'PATCHRAM' overflowed`). Since D23 `tools/owl-build` then builds it
  again with `CPPFLAGS="-Os -ffast-math -DNDEBUG"`: 26100 bytes, recorded in `patch.opt` next to `patch.bin`
  and in the build log (the Builds table's OWL1 cell predates it). The Gen route builds for OWL1 at -O3
  (30020 bytes).
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines are identical on the two routes).
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), deterministic noise, peak -4.6 dBFS, 2026-11-17. Faust vs
  Gen agreement is weak, -10.2 dB re RMS (max abs error 9.7e-3): the dry path is bit-exact (`mix_bal=0`),
  the error is in the wet path, largest at the start of the impulse render and growing with frequency on the
  sweep (2.8e-5 at 20 Hz to 1.9e-2 near 20 kHz), as a small difference in the fractional delay read
  position would. faust-gen-patches reports the routes agree at -221 dB in double precision. The cause
  (docs/decisions.md D28): the float32 time glide stops 7.3 samples short of 250 ms, slightly differently
  on each route; a double-precision render differs from both float32 routes by more than they differ from
  each other, so neither is the faithful one.
- `faust/genops.lib` has the float-safe `keep()` of `scripts/prepare-patch.py`; this model does not call it.
<!-- /notes -->
