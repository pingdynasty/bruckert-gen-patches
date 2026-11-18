# delays-delays

OWL sources of Max Bruckert's `delays-delays` gen~ model, from both routes.

- `faust/delays-delays.dsp` (OwlProgram `FAUST=delays-delays`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/delays-delays.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/delays_delays.cpp`, `.h` (OwlProgram `GEN=delays_delays`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, edited by hand by `scripts/prepare-patch.py` (MODEL_FIXES "gen", `docs/decisions.md` D47, the edits marked at the top of the file). Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| A | mix | 0 .. 1 | 0.5 | 0 .. 1 |
| AG | mc_mode | 0 .. 1 | 0 | 0 .. 1 |
| AE | gain | 0 .. 5 | 1 | 0 .. 5 |
| E | spread | -100 .. 100 | 0 | -100 .. 100 |
| BE | offset | 0 .. 1 | 0 | 0 .. 1 |
| AF | ducking | 0 .. 1 | 0 | 0 .. 1 |
| BF | smooth_time | 0 .. 1 | 0.9 | 0 .. 1 |
| AH | clear | 0 .. 1 (2 steps) | 0 | 0 .. 1 (2 steps) |
| AA | f_type | 0 .. 2 | 0 | 0 .. 2 |
| AC | f_start | 20 .. 16000 (log) | 16000 | 20 .. 16000 (log) |
| D | f_end | 20 .. 16000 (log) | 800 | 20 .. 16000 (log) |
| AD | f_direction | 0 .. 3 (4 steps) | 0 | 0 .. 3 (4 steps) |
| B | feedback | 0 .. 100 | 0 | 0 .. 100 |
| C | f_mix | 0 .. 100 | 0 | 0 .. 100 |
| AB | res | 0 .. 100 | 0 | 0 .. 100 |

## Builds

`scripts/build-patches.sh -m delays-delays` (tools/owl-build), 2026-11-18, with OwlProgram `feature/bruckert`: this project's changes on upstream `develop`, pending an upstream pull request (on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | **fails** | **fails** | 197244 | 233848 | 232984 | 256297 |
| gen | 33156 | 33156 | 31036 | 151912 | 151032 | 86560 |

## Notes

<!-- notes -->
- **Adapted to 2 in / 2 out (G1, `MODEL_FIXES`, params.json `"outputs"`, D49):** the odd outputs (out1, out3 ..
  out15) summed on the left, the even ones (out2 .. out16) on the right: in stereo mode out3 .. out16 are 0, so
  the channels are the port's out1, out2; in 16-channel mode (`mc_mode`) neighbouring ring positions alternate
  sides. The tap hit pulse (out18) on the gate output PUSH, the input onset trigger (out17) on B2 and B6, the
  last hit tap's amplitude (out20, 0 .. 1) on the output parameter F; the hit tap's index (out19, 0 .. 31) is
  not routed. No trigger input: the model's triggers are its own outputs (D68 does not apply).
- **Ids (D42/D57):** mix, feedback, f_mix, f_end, spread on A..E; offset and smooth_time on BE, BF, not BA, BB
  (the Witch's CV attenuations, D67: their defaults 0 and 0.9 would set CV in 1 and 2 to x0.00 and x0.90 at
  load). clear (2 steps) and f_direction (4 steps) are stepped (D39); mc_mode is a crossfade of the two modes,
  continuous. Log tapers on f_start and f_end (20 .. 16000 Hz, D4).
- **Memory (by hand, D47):** the port's three delay lines are 1500000 samples (31 s; 18 MB on the Faust route,
  24 MB on the Gen route); the taps read at most 5000 + 250 ms back, 252000 samples at 48 kHz, so 262143 (a
  262144-sample ring) gives the same output in 1 MB a line. The Gen export also declares `buf_taps` (read but not
  declared by Max's export), with the content the patch loads, and its parameters get the Faust ranges.
- **Faust source (by hand, `MODEL_FIXES`):** the MC bus (`bus(c, n) = bstep(c, n, bus(c, n - 1))`, 16 channels
  x 32 taps) is rewritten as a bank of wires (`mcbank`), the same sums in the same order: faust 2.88's C++
  compiler did not finish the port's form (killed after 28 minutes at 18 GB of memory; `check-heap.py` and
  every Faust build need it), and compiles the rewrite in 9 s.
- **Over OWL1's 1M of external RAM on both routes** (`scripts/check-heap.py`: Faust 3151496, Gen 3148596
  bytes, three 1 MB delay lines): not offered on the Modular (D45). OWL2/OWL3 (8M): fits.
- **Faust OWL1, OWL2 builds fail on flash:** the Faust `patch.bin` is 197244 bytes on OWL3 (32 taps unrolled),
  over OWL2's 144K at -O3 (by 52680 bytes); at `-Os -ffast-math` (as D23 does for OWL1) it is 121052 bytes and
  fits OWL2, but owl-build uses -Os for OWL1 only, so the OWL2 Faust build fails. The design keeps it so: the
  Faust route is not built for OWL2 and the Witch, Magus and Lich get the Gen route, which builds for every
  platform (OWL1 33156 bytes); an OWL2 Faust build could not run on a 168 MHz F427 anyway (DESIGN.md, Route).
- **Native (float32, `results/native.md`, 2026-11-18):** both routes finite and not silent on every routed
  output (left, right, PUSH, B2, B6, F), the same peaks; host CPU Faust 5.2 %, Gen 6.7 % of real time (Apple M1
  Pro). Faust vs Gen: the error is at most 0.0021 (absolute) on any output, at the first sample of each tap's
  arrival only (9 of 48000 samples of the impulse; the next sample agrees to 1e-5): -6.8 dB re the impulse's
  small RMS, -30 dB on the burst, -42 dB (left) and -111 dB (right) on the sweep. Its size matches a read
  fraction quantized to the float32 ulp of the 262144-sample ring index (1/64 sample; the port's 2^21 ring had
  1/4); the same with `mc_mode` 1, `offset` 0.3, `spread` 40 (max 0.0021 on every ring output, so the MC bus
  rewrite routes the taps as the export does). Not a port error.
- **Over every device's CPU (design, cycle 12):** the native cost, 5.2 % (Faust) and 6.7 % (Gen) of real time on
  the host, is an estimated 150..600 % of a Genius (the other models run at 30..90 times their host % there), so
  neither route was loaded (`results/device-genius.md`: not run). Route Gen, provisional, until a lighter
  adaptation runs on a device (DESIGN.md).
- `tools/native/check-steps.py --ranges`: clear (2 steps) and f_direction (4 steps) reach their values in equal
  shares with their defaults; every continuous parameter reaches the Faust range on the Gen route.
<!-- /notes -->
