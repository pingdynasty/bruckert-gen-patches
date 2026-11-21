# precision-svf-48db

OWL sources of Max Bruckert's `precision-svf-48db` gen~ model, from both routes.

- `faust/precision-svf-48db.dsp` (OwlProgram `FAUST=precision-svf-48db`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/precision-svf-48db.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/precision_svf_48db.cpp`, `.h` (OwlProgram `GEN=precision_svf_48db`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | frequency | 20 .. 20000 (log) | 1000 | 20 .. 20000 (log) |
| Parameter B | mode | 0 .. 1 | 1 | 0 .. 1 |
| Parameter C | mix | 0 .. 1 | 1 | 0 .. 1 |
| Parameter D | gain | 0 .. 24 | 0 | 0 .. 24 |
| Parameter E | drive | 0 .. 24 | 0 | 0 .. 24 |
| Parameter AA | width | 0 .. 1 | 0 | 0 .. 1 |
| Parameter AB | agc | 0 .. 1 | 0.5 | 0 .. 1 |
| Parameter AC | smooth | 0 .. 1000 | 50 | 0 .. 1000 |

## Builds

`scripts/build-patches.sh -m precision-svf-48db` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 25892 | 67420 | 65772 | 151240 | 150376 | 80010 |
| gen | 27124 | 27124 | 25148 | 151512 | 150632 | 72578 |

## Notes

<!-- notes -->
- Route: **Gen** (DESIGN.md, docs/decisions.md D15): the Faust route does not fit the Modular's 64K.
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines; `I`, `J`, `K` are OwlProgram's names for `AA`, `AB`, `AC`).
- Ids per D3: width, agc and smooth on AA, AB, AC instead of F, G, H (the Witch's and Lich's CV outputs).
  frequency has a log taper on both routes (`[scale:log]`, `GEN_SCALE_LOG`; D4, D14): the default 1000 Hz is
  at 57% of the travel (`Set parameter A: 2319`). Ranges and defaults unchanged: no native re-render needed.
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), Faust vs Gen error -90.5 dB re RMS, 2026-11-17.
- `faust/genops.lib` has the float-safe `keep()` of `scripts/prepare-patch.py` (-3.0e38 for -1e308,
  which `faust -single` prints as `INFINITY`); this model does not call `keep()`.
- OWL1 (the Modular, D1; in the table since cycle 4), 2026-11-17: the Faust route fails to link,
  `region 'PATCHRAM' overflowed by 3128 bytes` (its OWL2 `patch.bin` is 67420 bytes); the Gen route is 26532 bytes.
  Since `tools/owl-build` builds an OWL1 patch over 64K again at -Os (D23), the Faust route builds for OWL1 too
  (25892 bytes, `patch.opt` -Os, 2026-11-20); the route stays Gen (DESIGN.md).
<!-- /notes -->
