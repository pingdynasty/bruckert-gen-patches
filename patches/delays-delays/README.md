# delays-delays

OWL sources of Max Bruckert's `delays-delays` gen~ model, from both routes.

- `faust/delays-delays.dsp` (OwlProgram `FAUST=delays-delays`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/delays-delays.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/delays_delays.cpp`, `.h` (OwlProgram `GEN=delays_delays`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, edited by hand by `scripts/prepare-patch.py` (MODEL_FIXES "gen", `docs/decisions.md` D47, the edits marked at the top of the file). Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | mix | 0 .. 1 | 0.5 | 0 .. 1 |
| Parameter AG | mc_mode | 0 .. 1 | 0 | 0 .. 1 |
| Parameter AE | gain | 0 .. 5 | 1 | 0 .. 5 |
| Parameter E | spread | -100 .. 100 | 0 | -100 .. 100 |
| Parameter BE | offset | 0 .. 1 | 0 | 0 .. 1 |
| Parameter AF | ducking | 0 .. 1 | 0 | 0 .. 1 |
| Parameter BF | smooth_time | 0 .. 1 | 0.9 | 0 .. 1 |
| Parameter AH | clear | 0 .. 1 (2 steps) | 0 | 0 .. 1 (2 steps) |
| Parameter AA | f_type | 0 .. 2 | 0 | 0 .. 2 |
| Parameter AC | f_start | 20 .. 16000 (log) | 16000 | 20 .. 16000 (log) |
| Parameter D | f_end | 20 .. 16000 (log) | 800 | 20 .. 16000 (log) |
| Parameter AD | f_direction | 0 .. 3 (4 steps) | 0 | 0 .. 3 (4 steps) |
| Parameter B | feedback | 0 .. 100 | 0 | 0 .. 100 |
| Parameter C | f_mix | 0 .. 100 | 0 | 0 .. 100 |
| Parameter AB | res | 0 .. 100 | 0 | 0 .. 100 |

## Builds

`scripts/build-patches.sh -m delays-delays` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 33036 | 65252 | 63788 | 167720 | 150344 | 102245 |
| gen | 31092 | 31092 | 28508 | 151960 | 151080 | 81766 |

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
- **The lighter adaptation (by hand, `MODEL_FIXES`, backlog a653ddb0, cycle 13):** as ported (32 taps, a
  ladder a tap and a line, a 16 x 32 ring bus) the model cost 1084.6 (Faust) and 1397.1 (Gen) ns/sample on the
  host, an estimated 1.5 to 6 Geniuses. The Faust core and the Gen export's `perform()` are rewritten alike
  (DESIGN.md, Adaptations): 8 of the 32 taps (0, 4, 9, 13, 18, 22, 27, 31) with their times, amplitudes,
  cutoff, spread and ring positions, the sums times 2 (the 32 taps' power); one ladder a tap on its mono; the
  cutoffs, the dry/wet gains and the ring positions once a block, smoothed; the ring folded to stereo per tap
  (out3 .. out16 silent); a [3/2] Pade tanh; exact delay reads; the onset line carrying the trigger's edges.
  Every parameter, id, input and output is kept. The vendored code it replaces is checked by its sha256
  (`_dd_region`). The port's MC bus, which faust 2.88 did not compile (D70), is gone with it.
- **Over OWL1's 1M of external RAM on both routes** (`scripts/check-heap.py`: Faust 3147376, Gen 3148624
  bytes, three 1 MB delay lines): not offered on the Modular (D45, D71). OWL2/OWL3 (8M): fits (OWL2 not offered for its CPU, D111).
- **Builds:** every target on both routes; the Faust `patch.bin` is 64500 bytes on OWL3 and 65252 on OWL2 at
  -O3 (the 32 taps' 197244 was over OWL2's 144K), 33036 on OWL1 at -Os (D23).
- **Native (float32, `results/native.md`, 2026-11-18):** both routes finite and not silent on every routed
  output (left, right, PUSH, B2, B6, F), the same peaks; host CPU Faust 0.41 %, Gen 0.47 % of real time (85.1
  and 98.8 ns/sample, Apple M1 Pro). Faust vs Gen: at most 0.00026 (absolute) on any output (0.0021 as ported,
  from the float32 ring index; the exact reads removed it), -24.6 dB re the impulse's small RMS. The wet RMS is
  within about 1 dB of the 32-tap port's with the defaults, the filters, feedback, spread and 16-channel mode.
- **CPU (Genius v22.4.0, OWL3, block 128, 2026-11-20, `results/device-genius.md`):** 54 % (Faust) and 49 %
  (Gen), over the estimate from the host (12..37 % and 14..43 %) but well under 100 %. Route Faust, its held
  gates deciding (DESIGN.md). Likely over budget on a 168 MHz OWL2 unit (about 150 %, not measured): not
  offered on OWL2 firmware (D111), so the Witch, Magus and Lich get it on their OWL3 firmware only.
- `tools/native/check-steps.py --ranges`: clear (2 steps) and f_direction (4 steps) reach their values in equal
  shares with their defaults; every continuous parameter reaches the Faust range on the Gen route.
<!-- /notes -->
