# volt-syphon

OWL sources of Max Bruckert's `volt-syphon` gen~ model, from both routes.

- `faust/volt-syphon.dsp` (OwlProgram `FAUST=volt-syphon`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/volt-syphon.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/volt_syphon.cpp`, `.h` (OwlProgram `GEN=volt_syphon`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). Device-specific mappings come with `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| A | freq_main | 20 .. 5000 (log) | 800 | 20 .. 5000 (log) |
| B | freq_main_amp | 0 .. 1 | 0.05 | 0 .. 1 |
| C | freq_min | 20 .. 2000 (log) | 80 | 20 .. 2000 (log) |
| D | freq_max | 20 .. 5000 (log) | 800 | 20 .. 5000 (log) |
| E | autofollow | 0 .. 100 | 0 | 0 .. 100 |
| AA | mix | 0 .. 100 | 100 | 0 .. 100 |
| AB | gate | 0 .. 100 | 0 | 0 .. 100 |
| AC | sag | 0 .. 100 | 0 | 0 .. 100 |
| AD | tone | 0 .. 100 | 50 | 0 .. 100 |
| AE | instability | 0 .. 100 | 20 | 0 .. 100 |
| AF | compression | 0 .. 100 | 50 | 0 .. 100 |
| AG | selfmod | 0 .. 100 | 0 | 0 .. 100 |
| AH | gainout | -60 .. 12 | 0 | -60 .. 12 |
| BA | rise | 2 .. 2000 | 2 | 2 .. 2000 |
| BB | fall | 2 .. 2000 | 500 | 2 .. 2000 |
| BC | gate_gainin | 0 .. 15 | 3 | 0 .. 15 |

## Builds

`scripts/build-patches.sh -m volt-syphon` (tools/owl-build, OwlProgram `develop` with the GenPatch fixes), 2026-11-17. Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 55204 | 55204 | 54708 | 151240 | 150344 | 74444 |
| gen | 26444 | 26444 | 23900 | 151384 | 150488 | 70481 |

## Notes

<!-- notes -->
- Ids by `scripts/prepare-patch.py` in declaration order per D3 (A..E, AA..AH, then BA..BC; never F, G, H).
  16 parameters: the last three (`rise`, `fall`, `gate_gainin`) are on BA..BC, which few device controls
  reach; the device design (DESIGN.md, next) chooses which parameters get knobs.
- Log taper (D4, by `prepare-patch.py`): `freq_main` (20 .. 5000 Hz), `freq_min` (20 .. 2000 Hz), `freq_max`
  (20 .. 5000 Hz). `rise` and `fall` (2 .. 2000 ms) are envelope times, not Hz: linear by D4, though they span
  three decades; a log taper for them is a design choice. No menu parameters (issue 0b92aa72 does not apply).
- Memory: a few hundred bytes on both routes, no delay lines (`results/heap.md`); fits every platform. OWL1
  `patch.bin`: Faust 55204, Gen 26444 bytes, both at -O3.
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
