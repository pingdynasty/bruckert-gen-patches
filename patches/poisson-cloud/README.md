# poisson-cloud

OWL sources of Max Bruckert's `poisson-cloud` gen~ model, from both routes.

- `faust/poisson-cloud.dsp` (OwlProgram `FAUST=poisson-cloud`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/poisson-cloud.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/poisson_cloud.cpp`, `.h` (OwlProgram `GEN=poisson_cloud`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). Device-specific mappings come with `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| A | occurrences | 1 .. 1000 | 16 | 1 .. 1 |
| B | interval | 1 .. 30000 (log) | 250 | 1 .. 30000 (log) |
| C | width | 0.01 .. 0.99 | 0.5 | 0.01 .. 0.99 |
| D | loop | 0 .. 1 (2 steps) | 0 | 0 .. 1 (2 steps) |
| E | jitter | 0 .. 1 | 0 | 0 .. 1 |

## Builds

`scripts/build-patches.sh -m poisson-cloud` (tools/owl-build, OwlProgram `develop` with the GenPatch fixes), 2026-11-17. Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 57244 | 57244 | 55276 | 151192 | 150296 | 59844 |
| gen | 19196 | 19196 | 20172 | 151432 | 134024 | 56015 |

## Notes

<!-- notes -->
Adaptation (G1, 2 in / 3 out to 2 / 2, PROPOSED decision): the pulse stream (out1) on the left, sample-exact,
and on the gate output PUSH; the activity (out3, 1 while a burst runs) on the right and on output parameter G
(`active>`); the counter (out2, 1..occurrences) on output parameter F as count / occurrences (`count>`, the
burst's progress, 0..1). The start and stop triggers stay the left and right inputs. loop (0/1, compared with
0.5) is stepped (D39, menu2 / GEN_SCALE_INT, 2); interval (1..30000 ms) gets a log taper by hand (PROPOSED: D4
covers Hz parameters only; linear, the default 250 ms would sit at 0.8 % of the knob).

Known difference: the export declares occurrences `min=1` without a max and clamps it to [1, 1]
(setparameter). OwlProgram's GenPatch sets every mapped parameter each block, so on the Gen route occurrences
is always 1 (bursts of one pulse) whatever knob A says; the native rows compare the defaults (16, never set).
The Faust route has 1..1000. Left open for the Planner (unmap occurrences on the Gen route, which keeps the
export's 16, or another fix).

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
button LED elsewhere).

Native check (`tools/native-render poisson-cloud --faust-dir patches/poisson-cloud/faust`, results/native.*): every routed output
and the adapted Faust `process`'s two audio outputs are finite and not silent over the three signals; heap
(`scripts/check-heap.py`, not committed this cycle): Faust 152 bytes, Gen 312 bytes.
<!-- /notes -->
