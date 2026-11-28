# householder-fdn-16

OWL sources of Max Bruckert's `householder-fdn-16` gen~ model, from both routes.

- `faust/householder-fdn-16.dsp` (OwlProgram `FAUST=householder-fdn-16`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/householder-fdn-16.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/householder_fdn_16.cpp`, `.h` (OwlProgram `GEN=householder_fdn_16`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | size | 0.1 .. 2 | 1 | 0.1 .. 2 |
| Parameter B | decay | 0.1 .. 30 | 4.5 | 0.1 .. 30 |
| Parameter C | damping | 0 .. 1 | 0.35 | 0 .. 1 |
| Parameter E | mod_amt | 0 .. 20 | 3 | 0 .. 20 |
| Parameter AA | mod_rate | 0.1 .. 5 | 0.7 | 0.1 .. 5 |
| Parameter D | mix | 0 .. 100 | 50 | 0 .. 100 |

## Builds

`scripts/build-patches.sh -m householder-fdn-16` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 61948 | 61948 | 60708 | 151208 | 150328 | 82332 |
| gen | 28060 | 28060 | 26668 | 151736 | 150856 | 73831 |

## Notes

<!-- notes -->
- Route: **Gen** (DESIGN.md, docs/decisions.md D29): smaller on OWL1 and cheaper on the host; the routes
  differ by single precision only (D28).
- Ids by importance (docs/decisions.md D24), by hand: mix on `D`, mod_amt on `E`, mod_rate on `AA`
  (`scripts/prepare-patch.py` had given mod_amt, mod_rate, mix `D`, `E`, `AA` in declaration order).
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines are identical on the two routes).
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), peak -4.3 dBFS, Faust vs Gen error -38.1 dB re RMS
  (max abs error 1.3e-4), 2026-11-17. A 16-line FDN with modulated delays: float32 rounding of the
  fractional read positions differs between the routes (not investigated further).
- OWL1 (Modular, 64K, D1): the Faust build is 61884 bytes, under the limit by 3.6K; the Gen build 27668. Not
  offered on the Modular all the same: the heap of either route is over its 1M (D45).
- `faust/genops.lib` has the float-safe `keep()` of `scripts/prepare-patch.py`; this model does not call it.
<!-- /notes -->
