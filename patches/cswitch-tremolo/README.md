# cswitch-tremolo

OWL sources of Max Bruckert's `cswitch-tremolo` gen~ model, from both routes.

- `faust/cswitch-tremolo.dsp` (OwlProgram `FAUST=cswitch-tremolo`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/cswitch-tremolo.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/cswitch_tremolo.cpp`, `.h` (OwlProgram `GEN=cswitch_tremolo`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | rate | 0.01 .. 500 (log) | 10 | 0.01 .. 500 (log) |
| Parameter AA | time_rand | 0 .. 1 | 0 | 0 .. 1 |
| Parameter C | pwm | 0.01 .. 0.99 | 0.5 | 0.01 .. 0.99 |
| Parameter E | slope | 0 .. 100 | 2 | 0 .. 100 |
| Parameter B | depth | 0 .. 1 | 1 | 0 .. 1 |
| Parameter AB | rand_pan | 0 .. 1 | 1 | 0 .. 1 |
| Parameter D | filter_depth | 0 .. 1 | 1 | 0 .. 1 |
| Parameter AC | min_freq | 20 .. 20000 (log) | 200 | 20 .. 20000 (log) |
| Parameter AD | max_freq | 20 .. 20000 (log) | 4000 | 20 .. 20000 (log) |
| Parameter AE | q | 0.1 .. 50 | 10 | 0.1 .. 50 |
| Parameter AF | reset | 0 .. 1 (2 steps) | 0 | 0 .. 1 (2 steps) |

## Builds

`scripts/build-patches.sh -m cswitch-tremolo` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 57652 | 57652 | 53532 | 151224 | 150344 | 71787 |
| gen | 24596 | 24596 | 24868 | 151560 | 150664 | 68516 |

## Notes

<!-- notes -->
Adaptation (G1, 2 in / 4 out to 2 / 2, D52, routing D49): the processed audio (out1, out2) on left and right;
the trapezoidal envelope (out4, 0..1) on output parameter F (`env>`), a CV; the grain start impulse (out3) on
the gate output PUSH. reset (compared with 0: any value above 0 holds the phase) is stepped (D39, menu2 /
GEN_SCALE_INT, 2), so the lower half of the knob is off. rate, min_freq and max_freq have the D4 log taper. Ids by importance (D55): rate, depth, pwm, filter_depth,
slope on A..E, the rest on AA..AF.
The gen~ resonator gain is kept (the port's header): the sweep peaks at +8.5 dBFS, which the codec clips.

The OWL routing (both routes, `params.json` `"outputs"`, written by `scripts/prepare-patch.py`): on the Faust
route the `owl_outputs` stage after `process` (bargraphs with `[OWL:<id>]`), on the Gen route `gen_output_map` in
`gen/GenParameterMap.h` (OwlProgram `GenSource/GenPatch.hpp`, `GEN_OUTPUT_MAP`, OwlProgram commit `0c97c840`;
without it GenPatch would send out1, out2 to the audio channels and the rest to F, G, ... as block means). The
two routes differ in how a block is read: an output parameter is the block's mean on the Gen route and its last
sample on the Faust route; a gate output is high for a block whose maximum is over 0.5 on the Gen route, and on
the Faust route the pulse is held 256 samples (`owl_hold`) so that a block's last sample sees it (a gate of
256..256+block samples, about 5.3 ms at 48 kHz, where the Gen route gives one block). Device outputs:
`docs/devices.md` (F, G: CV out 1, 2 on Witch and Lich, the first two output parameters on Genius's CV A/B
out, any port on Magus; PUSH: the push gate / trigger / gate out of every device; B2: Genius's trigger out B, a
button LED elsewhere; B6: the Witch's gate out 2, D54). Each device's jack per output: DESIGN.md, `docs/mappings.md`.

Native check (`tools/native-render cswitch-tremolo --faust-dir patches/cswitch-tremolo/faust`, results/native.*): every routed output
and the adapted Faust `process`'s two audio outputs are finite and not silent over the three signals; heap
(`scripts/check-heap.py`, `results/heap.md`): Faust 236 bytes, Gen 620 bytes. Route: Faust (DESIGN.md, D55).
<!-- /notes -->
