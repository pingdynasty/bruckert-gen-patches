# aether-particle

OWL sources of Max Bruckert's `aether-particle` gen~ model, from both routes.

- `faust/aether-particle.dsp` (OwlProgram `FAUST=aether-particle`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/aether-particle.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/aether_particle.cpp`, `.h` (OwlProgram `GEN=aether_particle`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). Device-specific mappings come with `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| A | gainout | -60 .. 12 | 0 | -60 .. 12 |
| B | clear | 0 .. 1 | 0 | 0 .. 1 |
| C | freeze | 0 .. 1 | 0 | 0 .. 1 |
| D | g_mix | 0 .. 100 | 50 | 0 .. 100 |
| E | g_prob | 0 .. 100 | 100 | 0 .. 100 |
| AA | g_density | 0.001 .. 60 (log) | 4 | 0.001 .. 60 (log) |
| AB | g_std_density | 0 .. 100 | 20 | 0 .. 100 |
| AC | g_pos | 0 .. 100 | 10 | 0 .. 100 |
| AD | g_std_pos | 0 .. 100 | 5 | 0 .. 100 |
| AE | g_size | 2 .. 2000 | 200 | 2 .. 2000 |
| AF | g_std_size | 0 .. 1000 | 50 | 0 .. 1000 |
| AG | g_pitch | -4 .. 4 | 1 | -4 .. 4 |
| AH | g_window | 0 .. 1 | 0.5 | 0 .. 1 |
| BA | g_crush | 0 .. 100 | 30 | 0 .. 100 |
| BB | g_regen | 0 .. 100 | 40 | 0 .. 100 |
| BC | g_skew | 0 .. 100 | 0 | 0 .. 100 |
| BD | r_mix | 0 .. 100 | 40 | 0 .. 100 |
| BE | r_size | 0.5 .. 100 | 50 | 0.5 .. 100 |
| BF | r_decay | 0 .. 110 | 60 | 0 .. 110 |
| BG | r_absorb | 0 .. 100 | 40 | 0 .. 100 |
| BH | r_tilt | -1 .. 1 | 0 | -1 .. 1 |
| CA | r_speed | 0.1 .. 10 (log) | 1 | 0.1 .. 10 (log) |
| CB | r_depth | 0 .. 20 | 2 | 0 .. 20 |

## Builds

`scripts/build-patches.sh -m aether-particle` (tools/owl-build, OwlProgram `develop` with the GenPatch fixes), 2026-11-17. Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 33268 | 76556 | 75228 | 167800 | 150424 | 101334 |
| gen | 42236 | 42236 | 37876 | 151880 | 150984 | 86301 |

## Notes

<!-- notes -->
- PH2 batch 5 (task gen-menus-batch5, cycle 6): both routes prepared and built; no DESIGN.md or device
  mappings yet (its paging design is next cycle), so the ids are those of `scripts/prepare-patch.py`.
- Ids (D3): 23 parameters in declaration order, `A`..`E`, `AA`..`AH`, `BA`..`BH`, then `CA`, `CB` (r_speed,
  r_depth): never `F`, `G`, `H`. The Magus3 firmware has 20 parameters (`NOF_PARAMETERS`), the other OWL
  firmwares 40: `CA` and `CB` are beyond the Magus3's. The design will order them by importance.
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
  not offered on OWL1 (the Modular) with 20 s buffers; whether a shorter buffer is designed for it is next
  cycle's design. `scripts/check-heap.py` does not read `faust/faustflags` yet, so it still estimates the
  Faust route at 9078020 bytes.
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), deterministic noise, peak -10.7 dBFS at the defaults, Faust vs
  Gen error -82.9 dB re RMS (max abs error 6.5e-6); host CPU 122.0 ns/sample (Faust) and 59.2 (Gen), 2026-11-17.
- OWL1 (64K, D1): the Faust build fits at -Os only (33268 bytes, `patch.opt`), the Gen build is 42236 bytes;
  its heap does not fit the Modular (above).
<!-- /notes -->
