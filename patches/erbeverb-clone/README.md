# erbeverb-clone

OWL sources of Max Bruckert's `erbeverb-clone` gen~ model, from both routes.

- `faust/erbeverb-clone.dsp` (OwlProgram `FAUST=erbeverb-clone`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/erbeverb-clone.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/erbeverb_clone.cpp`, `.h` (OwlProgram `GEN=erbeverb_clone`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | size | 0.5 .. 100 | 50 | 0.5 .. 100 |
| Parameter B | decay | 0 .. 110 | 60 | 0 .. 110 |
| Parameter C | absorb | 0 .. 100 | 40 | 0 .. 100 |
| Parameter AC | tilt | -1 .. 1 | 0 | -1 .. 1 |
| Parameter E | predelay | 0 .. 100 | 10 | 0 .. 100 |
| Parameter AA | speed | 0.1 .. 10 (log) | 1 | 0.1 .. 10 (log) |
| Parameter AB | depth | 0 .. 20 | 2 | 0 .. 20 |
| Parameter D | mix_rev | 0 .. 100 | 50 | 0 .. 100 |

## Builds

`scripts/build-patches.sh -m erbeverb-clone` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 62548 | 62548 | 60476 | 151240 | 150360 | 76705 |
| gen | 27452 | 27452 | 25100 | 151576 | 150680 | 70697 |

## Notes

<!-- notes -->
- Both routes register the eight parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines).
- Ids by importance, and none on F or G (the Witch's and Lich's CV outputs): mix_rev on D, predelay on E,
  speed, depth and tilt on AA, AB, AC; speed has a log taper (`[scale:log]`, `GEN_SCALE_LOG`; docs/decisions.md
  D3, D4, D9). Ranges and defaults unchanged: no native re-render needed.
- Builds: the table above is from 2026-11-17 (cycle 3), with the log taper. OWL1 (the Modular, D1; in the
  table since cycle 4): Faust 62548, Gen 26868 bytes, both under the 64K limit.
<!-- /notes -->
