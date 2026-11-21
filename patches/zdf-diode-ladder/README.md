# zdf-diode-ladder

OWL sources of Max Bruckert's `zdf-diode-ladder` gen~ model, from both routes.

- `faust/zdf-diode-ladder.dsp` (OwlProgram `FAUST=zdf-diode-ladder`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/zdf-diode-ladder.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/zdf_diode_ladder.cpp`, `.h` (OwlProgram `GEN=zdf_diode_ladder`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | cutoff | 20 .. 20000 (log) | 1200 | 20 .. 20000 (log) |
| Parameter B | resonance | 0 .. 1.2 | 0.75 | 0 .. 1.2 |
| Parameter C | drive | 0 .. 100 | 20 | 0 .. 100 |
| Parameter D | env_mod | -100 .. 100 | 0 | -100 .. 100 |
| Parameter E | accent | 0 .. 100 | 0 | 0 .. 100 |

## Builds

`scripts/build-patches.sh -m zdf-diode-ladder` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 60100 | 60100 | 56212 | 151224 | 150344 | 72924 |
| gen | 23628 | 23628 | 21852 | 151464 | 134056 | 59369 |

## Notes

<!-- notes -->
- Both routes register the five parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines).
- cutoff has a log taper on both routes: `[scale:log]` on the Faust widget, `GEN_SCALE_LOG` in
  `gen/GenParameterMap.h`, which need OwlProgram's support for them (commit "Exponential knob response"); the
  default 1200 Hz is at 59% of the travel instead of 6% (docs/decisions.md D4, D8). Range and default unchanged:
  no native re-render needed.
- Adaptation (cycle 2): `faust/genops.lib`'s `keep(x)` bounds with -3.0e38 instead of -1e308, written by
  `scripts/prepare-patch.py` (the comment in the file says why). `faust -single` (2.88, the precision of
  OwlProgram `FAUST=` builds) prints -1e308 as `INFINITY`, sign lost, so every `keep()` was `max(x, +inf)` and
  the Faust route was NaN from frame 0 (issue 28ffba43). With the fix the Faust route is finite and agrees with
  the Gen route to 1.2e-38 (`results/native.md`, 2026-11-17). keep() stays an identity for any x above -3.0e38.
- Builds: the table above is from 2026-11-17 (cycle 3), with the log taper and the keep() fix. OWL1 (the
  Modular, D1; in the table since cycle 4): Faust 60100, Gen 23236 bytes, both under the 64K limit.
<!-- /notes -->
