# poisson-cloud

OWL sources of Max Bruckert's `poisson-cloud` gen~ model, from both routes.

- `faust/poisson-cloud.dsp` (OwlProgram `FAUST=poisson-cloud`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/poisson-cloud.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/poisson_cloud.cpp`, `.h` (OwlProgram `GEN=poisson_cloud`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, edited by hand by `scripts/prepare-patch.py` (MODEL_FIXES "gen", `docs/decisions.md` D47, the edits marked at the top of the file). Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter C | occurrences | 1 .. 1000 (log) | 16 | 1 .. 1000 (log) |
| Parameter A | interval | 1 .. 30000 (log) | 250 | 1 .. 30000 (log) |
| Parameter E | width | 0.01 .. 0.99 | 0.5 | 0.01 .. 0.99 |
| Parameter D | loop | 0 .. 1 (2 steps) | 0 | 0 .. 1 (2 steps) |
| Parameter B | jitter | 0 .. 1 | 0 | 0 .. 1 |

## Builds

`scripts/build-patches.sh -m poisson-cloud` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 53924 | 53924 | 50652 | 151192 | 150312 | 60390 |
| gen | 19988 | 19988 | 20516 | 151432 | 134024 | 56842 |

## Notes

<!-- notes -->
Adaptation (G1, 2 in / 3 out to 2 / 2, D51, routing D49): the pulse stream (out1) on the left, sample-exact,
and on the gate output PUSH; the activity (out3, 1 while a burst runs) on the right and on output parameter G
(`active>`); the counter (out2, 1..occurrences) on output parameter F as count / occurrences (`count>`, the
burst's progress, 0..1). The start and stop triggers stay the left and right inputs, ORed with the device's
buttons and gate ins (issue a13e3dbd): a rising edge of Button A (`BUTTON_A`) also starts a burst and
Button B (`BUTTON_B`) held also stops it (`[OWL:B1]`, `[OWL:B2]` on the Faust route; export parameters added
through MODEL_FIXES "gen" that GenPatch maps by their names; params.json `"buttons"`). loop (0/1, compared with
0.5) is stepped (D39, menu2 / GEN_SCALE_INT, 2); interval (1..30000 ms) gets a log taper by hand (D51: D4
covers Hz parameters only; linear, the default 250 ms would sit at 0.8 % of the knob).

occurrences: the export declares it `min=1` without a max and clamps it to [1, 1] (setparameter), so on the
Gen route every burst was one pulse; `gen/poisson_cloud.cpp` is edited by hand (MODEL_FIXES "gen", D47) to
1..1000, the Faust port's range, with a log taper on both routes (D53, issue 98e8d8b8; checked by
`tools/native/check-steps.py poisson-cloud --ranges`). Ids by importance (D55): interval A, jitter B,
occurrences C, loop D, width E.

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

Native check (`tools/native-render poisson-cloud --faust-dir patches/poisson-cloud/faust --gen-dir patches/poisson-cloud/gen`, results/native.*): every routed output
and the adapted Faust `process`'s two audio outputs are finite and not silent over the three signals; heap
(`scripts/check-heap.py`, `results/heap.md`): Faust 176 bytes, Gen 412 bytes. Route: Gen (DESIGN.md, D55).
The routes are bit-exact, also with the buttons pressed (`--set ButtonA=1`, `ButtonB=1`).
<!-- /notes -->
