# volt-syphon

OWL sources of Max Bruckert's `volt-syphon` gen~ model, from both routes.

- `faust/volt-syphon.dsp` (OwlProgram `FAUST=volt-syphon`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/volt-syphon.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/volt_syphon.cpp`, `.h` (OwlProgram `GEN=volt_syphon`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | freq_main | 20 .. 5000 (log) | 800 | 20 .. 5000 (log) |
| Parameter B | freq_main_amp | 0 .. 1 | 0.05 | 0 .. 1 |
| Parameter AA | freq_min | 20 .. 2000 (log) | 80 | 20 .. 2000 (log) |
| Parameter AB | freq_max | 20 .. 5000 (log) | 800 | 20 .. 5000 (log) |
| Parameter C | autofollow | 0 .. 100 | 0 | 0 .. 100 |
| Parameter E | mix | 0 .. 100 | 100 | 0 .. 100 |
| Parameter AC | gate | 0 .. 100 | 0 | 0 .. 100 |
| Parameter D | sag | 0 .. 100 | 0 | 0 .. 100 |
| Parameter AE | tone | 0 .. 100 | 50 | 0 .. 100 |
| Parameter AD | instability | 0 .. 100 | 20 | 0 .. 100 |
| Parameter AF | compression | 0 .. 100 | 50 | 0 .. 100 |
| Parameter AG | selfmod | 0 .. 100 | 0 | 0 .. 100 |
| Parameter AH | gainout | -60 .. 12 | 0 | -60 .. 12 |
| Parameter BE | rise | 2 .. 2000 (log) | 2 | 2 .. 2000 (log) |
| Parameter BF | fall | 2 .. 2000 (log) | 500 | 2 .. 2000 (log) |
| Parameter BG | gate_gainin | 0 .. 15 | 3 | 0 .. 15 |

## Builds

`scripts/build-patches.sh -m volt-syphon` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 55268 | 55268 | 54644 | 151240 | 150344 | 74592 |
| gen | 27164 | 27164 | 24612 | 151384 | 150488 | 71466 |

## Notes

<!-- notes -->
- Ids by importance (D42, DESIGN.md), per D3 (A..E, AA..AH, never F, G, H). 16 parameters: the last three
  (`rise`, `fall`, `gate_gainin`) are on BE..BG, which few device controls reach. Not on BA..BC, their ids
  until cycle 9: the Witch writes BA..BD into its CV in 1-4 attenuations, and these defaults would set them at
  load (issue 7adb8c30).
- Log taper (D4, by `prepare-patch.py`): `freq_main` (20 .. 5000 Hz), `freq_min` (20 .. 2000 Hz), `freq_max`
  (20 .. 5000 Hz); and `rise` and `fall` (2 .. 2000 ms, three decades), by the design (D42). No menu parameters
  (issue 0b92aa72 does not apply).
- Memory: a few hundred bytes on both routes, no delay lines (`results/heap.md`); fits every platform. OWL1
  `patch.bin`: Faust 55268, Gen 27164 bytes, both at -O3.
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines are identical on the two routes).
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), deterministic noise, peak -9.1 dBFS at the defaults,
  2026-11-17; the port does not call `keep()`. Faust vs Gen agreement -42.2 dB re RMS.
- Level and extremes: with `compression` 0, `freq_main` 4000, `freq_main_amp` 1, `gainout` +12, `rise` 2000,
  `fall` 2, `instability` 0 both routes peak at +0.2 dBFS (agreement -27.7 dB); with `gate` 20, `sag` 70,
  `instability` 100, `tone` 100, `autofollow` 50, `freq_main_amp` 0.8, `selfmod` 100, `gate_gainin` 15,
  `gainout` +12 at +0.7 dBFS (-104.8 dB). Both finite: a level choice for the design.
<!-- /notes -->
