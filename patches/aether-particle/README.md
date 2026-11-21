# aether-particle

OWL sources of Max Bruckert's `aether-particle` gen~ model, from both routes.

- `faust/aether-particle.dsp` (OwlProgram `FAUST=aether-particle`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/aether-particle.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/aether_particle.cpp`, `.h` (OwlProgram `GEN=aether_particle`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter CB | gainout | -60 .. 12 | 0 | -60 .. 12 |
| Parameter CA | clear | 0 .. 1 | 0 | 0 .. 1 |
| Parameter AH | freeze | 0 .. 1 | 0 | 0 .. 1 |
| Parameter E | g_mix | 0 .. 100 | 50 | 0 .. 100 |
| Parameter AF | g_prob | 0 .. 100 | 100 | 0 .. 100 |
| Parameter A | g_density | 0.001 .. 60 (log) | 4 | 0.001 .. 60 (log) |
| Parameter AA | g_std_density | 0 .. 100 | 20 | 0 .. 100 |
| Parameter C | g_pos | 0 .. 100 | 10 | 0 .. 100 |
| Parameter AC | g_std_pos | 0 .. 100 | 5 | 0 .. 100 |
| Parameter B | g_size | 2 .. 2000 | 200 | 2 .. 2000 |
| Parameter AB | g_std_size | 0 .. 1000 | 50 | 0 .. 1000 |
| Parameter D | g_pitch | -4 .. 4 | 1 | -4 .. 4 |
| Parameter AD | g_window | 0 .. 1 | 0.5 | 0 .. 1 |
| Parameter BE | g_crush | 0 .. 100 | 30 | 0 .. 100 |
| Parameter AE | g_regen | 0 .. 100 | 40 | 0 .. 100 |
| Parameter BH | g_skew | 0 .. 100 | 0 | 0 .. 100 |
| Parameter AG | r_mix | 0 .. 100 | 40 | 0 .. 100 |
| Parameter BA | r_size | 0.5 .. 100 | 50 | 0.5 .. 100 |
| Parameter BB | r_decay | 0 .. 110 | 60 | 0 .. 110 |
| Parameter BF | r_absorb | 0 .. 100 | 40 | 0 .. 100 |
| Parameter BC | r_tilt | -1 .. 1 | 0 | -1 .. 1 |
| Parameter BD | r_speed | 0.1 .. 10 (log) | 1 | 0.1 .. 10 (log) |
| Parameter BG | r_depth | 0 .. 20 | 2 | 0 .. 20 |

## Builds

`scripts/build-patches.sh -m aether-particle` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 33268 | 76684 | 75620 | 167800 | 150424 | 101406 |
| gen | 42236 | 42236 | 37876 | 151880 | 150984 | 86376 |

## Notes

<!-- notes -->
- PH2 batch 5 (task gen-menus-batch5, cycle 6): both routes prepared and built. Designed by task
  aether-particle-design (cycle 8): `DESIGN.md`, the rows of `docs/mappings.md`.
- Ids (D3), by importance (`DESIGN.md`, cycle 8): the grain cloud's four main controls and its mix on `A`..`E`,
  then `AA`..`AH` (ports 9-16 of the Magus, encoders 1-4), `BA`..`BD` (ports 17-20, the Witch's CV
  attenuations: parameters whose default is at half travel), and the six least needed on `BE`..`BH`, `CA`,
  `CB`, beyond the Magus3's 20 parameters (`NOF_PARAMETERS`; the other OWL firmwares have 40). Never `F`, `G`,
  `H`. The declaration order had gainout, clear, freeze, g_mix, g_prob on `A`..`E`.
- Faust route: OwlProgram's Faust architecture mapped at most 20 widgets (`MAXOWLPARAMETERS`), so the last
  three it registers (r_size, r_speed, r_tilt) had no OWL parameter; OwlProgram commit "FaustSource: map up
  to 48 widgets, not 20" fixes it (the `test` target registers all 23 on both routes, with the same
  defaults).
- Log taper (D4, by `prepare-patch.py`): g_density (0.001 .. 60 Hz) and r_speed (0.1 .. 10 Hz). g_size
  (2 .. 2000 ms) spans three decades too, but is a time: left linear for the design.
- Menus (issue 0b92aa72): none. `clear` and `freeze` (0 .. 1, step 1) are compared with 0.5 on both routes
  (a switch at half the knob's travel), not with integers, so they need no stepped parameter.
- Delays (D31): the grain buffers' static bound BUFMAX is sized for the OWL's 48 kHz (959999, not
  20 * 192000: the buffer is dim = SR * 20 = 960000 samples and a read is less than dim back). The native
  render is bit-identical to the vendored port's at the defaults and with g_pos, g_std_pos 100, g_size 2000,
  g_std_size 1000, g_density 60, g_pitch -4 (2026-11-17).
- Heap (`scripts/check-heap.py`, estimate): the two 20 s grain buffers are 2 x 3.84 MB. Gen route 8025940
  bytes. Faust route: with Faust's power-of-two delay lines 9078020 bytes (2 x 4 MB grain buffers), over the
  8M of OWL2 and OWL3; `faust/faustflags` adds `-dlt 4096` to the OWL builds (`tools/owl-build`), so that
  delay lines over 4096 samples are sized exactly: 8041684 bytes (960000-float grain buffers). Both fit
  OWL2/OWL3 (8388608) with about 350 KB to spare, and neither fits OWL1's 1M:
  not offered on OWL1 (the Modular) with 20 s buffers, and no shorter buffer is designed for it (D58).
  `scripts/check-heap.py` reads `faust/faustflags` too, and estimates the Faust route at 8041780 bytes
  (`results/heap.md`).
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), deterministic noise, peak -10.7 dBFS at the defaults, Faust vs
  Gen error -82.9 dB re RMS (max abs error 6.5e-6); host CPU 122.0 ns/sample (Faust) and 59.2 (Gen), 2026-11-17.
- OWL1 (64K, D1): the Faust build fits at -Os only (33268 bytes, `patch.opt`), the Gen build is 42236 bytes;
  its heap does not fit the Modular (above).
<!-- /notes -->
