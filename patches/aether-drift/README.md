# aether-drift

OWL sources of Max Bruckert's `aether-drift` gen~ model, from both routes.

- `faust/aether-drift.dsp` (OwlProgram `FAUST=aether-drift`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/aether-drift.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/aether_drift.cpp`, `.h` (OwlProgram `GEN=aether_drift`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | mix | 0 .. 100 | 50 | 0 .. 100 |
| Parameter AG | gainout | -60 .. 12 | 0 | -60 .. 12 |
| Parameter AC | del_vol | -60 .. 6 | -6 | -60 .. 6 |
| Parameter B | del_time | 0 .. 100 | 40 | 0 .. 100 |
| Parameter C | del_fb | 0 .. 100 | 60 | 0 .. 100 |
| Parameter AA | del_damp | 0 .. 100 | 30 | 0 .. 100 |
| Parameter AB | del_to_rev | 0 .. 100 | 50 | 0 .. 100 |
| Parameter AD | rev_vol | -60 .. 6 | -6 | -60 .. 6 |
| Parameter D | rev_size | 0 .. 99 | 85 | 0 .. 99 |
| Parameter AE | rev_diff | 0 .. 100 | 85 | 0 .. 100 |
| Parameter AF | rev_damp | 0 .. 100 | 40 | 0 .. 100 |
| Parameter E | rev_mod | 0 .. 100 | 40 | 0 .. 100 |

## Builds

`scripts/build-patches.sh -m aether-drift` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 62500 | 62500 | 60740 | 151240 | 150376 | 80335 |
| gen | 26700 | 26700 | 25884 | 151992 | 151080 | 82132 |

## Notes

<!-- notes -->
- Ids by `scripts/prepare-patch.py` in declaration order per D3 (A..E, then AA..AG; never F, G). No Hz
  parameter, so no log taper (D4); `del_time` (0 .. 100 % of 2 s) is a delay time: linear (D19). No menu
  parameters (issue 0b92aa72 does not apply). The device design is in DESIGN.md.
- **Memory (by hand, `MODEL_FIXES`, D31):** the port's `DMAX = 2 * 192000` (2 s at up to 192 kHz) gave each
  channel's Faust delay 524288 floats, 4.4 MB in all. It is now `DMAX = 65534` (2 * 65534 + 2 = 131070 bounds
  the ring npow2(2 * SR) = 131072 at the OWL's 48 kHz, whose reads are clamped at 96000): 1.2 MB in all
  (`results/heap.md`). The native Faust renders are bit-identical to the vendored port's at the defaults and at
  `del_time` 100, `del_fb` 100, `del_damp` 0 (the longest delay), 2026-11-17.
- **Over OWL1's 1M of external RAM on both routes** (`scripts/check-heap.py`: Faust 1227252, Gen 1277436 bytes):
  the 2-second stereo delay alone is 2 x 512 KB. OWL1 `patch.bin` links (Faust 62500, Gen 26700 bytes, both at
  -O3) but would not load on the Modular: not offered on the Modular (D45, DESIGN.md). OWL2/OWL3 (8M): fits.
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines are identical on the two routes).
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), no noise, peak -0.2 dBFS at the defaults, 2026-11-17; the port
  does not call `keep()`. Faust vs Gen agreement: impulse -106 dB, burst -107 dB re RMS, but the sweep
  diverges at 2.27 s (+5.4 dB re RMS from there): with `rev_mod` 0 the sweep agrees at -103 dB, so it is the
  modulated reverb delays, where a float32 difference flips a fractional read index by one sample and the
  reverb keeps the difference. Not a port error; the design keeps it (D44).
- Level: at `gainout` +12, `del_vol` and `rev_vol` +6, `del_fb` 100, `del_damp` 0, `rev_size` 0 both routes
  peak at +4.4 dBFS (agreeing at -97 dB): kept (D43).
<!-- /notes -->
