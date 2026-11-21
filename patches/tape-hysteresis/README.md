# tape-hysteresis

OWL sources of Max Bruckert's `tape-hysteresis` gen~ model, from both routes.

- `faust/tape-hysteresis.dsp` (OwlProgram `FAUST=tape-hysteresis`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/tape-hysteresis.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/tape_hysteresis.cpp`, `.h` (OwlProgram `GEN=tape_hysteresis`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | drive | 0 .. 100 | 40 | 0 .. 100 |
| Parameter B | bias | 0 .. 100 | 50 | 0 .. 100 |
| Parameter C | coercivity | 0.01 .. 1 | 0.3 | 0.01 .. 1 |
| Parameter AA | remanence | 0 .. 1 | 0.25 | 0 .. 1 |
| Parameter AB | speed_khz | 4 .. 20 | 15 | 4 .. 20 |
| Parameter E | mix_pct | 0 .. 100 | 100 | 0 .. 100 |
| Parameter D | gainout | -24 .. 12 | 0 | -24 .. 12 |

## Builds

`scripts/build-patches.sh -m tape-hysteresis` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 52380 | 52380 | 50148 | 151192 | 150296 | 61430 |
| gen | 23156 | 23156 | 21116 | 151448 | 134040 | 58167 |

## Notes

<!-- notes -->
- Route: **Faust** (DESIGN.md, docs/decisions.md D18, settled in D21).
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines; `I`, `J` are OwlProgram's names for `AA`, `AB`).
- Ids by importance and per D3 (docs/decisions.md D16): gainout on D and mix_pct on E, remanence and
  speed_khz on AA, AB (the port had them on D, E, F, G; F and G are the Witch's and Lich's CV outputs).
  Ranges and defaults unchanged: no native re-render needed.
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), Faust vs Gen error -68.0 dB re RMS, 2026-11-17.
- `faust/genops.lib` has the float-safe `keep()` of `scripts/prepare-patch.py` (-3.0e38 for -1e308,
  which `faust -single` prints as `INFINITY`); this model does not call `keep()`.
- Level (D17): peak +1.5 dBFS (1.19) at the defaults on every test signal, the -6 dBFS sweep too: the
  magnetization is bounded at +-1.2 and the model has no output trim but gainout. Kept as the source has it;
  on the device the output saturates at full scale (OwlProgram `SampleBuffer.hpp`, `__SSAT` on ARM), and
  gainout, on knob D of every panel, trims it (-2 dB puts the peak under 0 dBFS).
- Builds: the table above is from 2026-11-17 (cycle 3), after the id changes. OWL1 (the Modular, D1; in the
  table since cycle 4): Faust 52380, Gen 22564 bytes, both under the 64K limit.
<!-- /notes -->
