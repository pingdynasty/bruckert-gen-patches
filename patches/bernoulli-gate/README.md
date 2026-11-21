# bernoulli-gate

OWL sources of Max Bruckert's `bernoulli-gate` gen~ model, from both routes.

- `faust/bernoulli-gate.dsp` (OwlProgram `FAUST=bernoulli-gate`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/bernoulli-gate.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/bernoulli_gate.cpp`, `.h` (OwlProgram `GEN=bernoulli_gate`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, edited by hand by `scripts/prepare-patch.py` (MODEL_FIXES "gen", `docs/decisions.md` D47, the edits marked at the top of the file). Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | probability | 0 .. 1 | 0.5 | 0 .. 1 |
| Parameter B | trigmode | 0 .. 1 (2 steps) | 0 | 0 .. 1 (2 steps) |
| Parameter C | frequency | 0.1 .. 100 (log) | 1 | 0.1 .. 100 (log) |

## Builds

`scripts/build-patches.sh -m bernoulli-gate` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 54036 | 54036 | 51388 | 151192 | 150296 | 59293 |
| gen | 18804 | 18804 | 19716 | 151448 | 134056 | 54968 |

## Notes

<!-- notes -->
Adaptation (G1, 1 in / 3 out to 1 / 2, D50, routing D49): the two outcomes are triggers, kept sample-exact
on the audio outputs, pulse A (out1) on the left and pulse B (out2) on the right; the same pulses on the gate
outputs, A on PUSH and B on B2 (BUTTON_B) and B6 (BUTTON_F, the Witch's gate out 2, D54), for the trigger jacks; the latched state (out3, 0 = A, 1 = B) on
output parameter F (`state>`), a CV. The trigger input is the left input (the export's one input), and the
device's first button and gate in (issue a13e3dbd): the external trigger is a rising edge of in1 through 0.1
or of Button A (`BUTTON_A`; `[OWL:B1]` on the Faust route, an export parameter added through MODEL_FIXES
"gen" that GenPatch maps by its name), instead of the port's every falling sample or upward zero crossing,
which fire on an audio input's noise floor (params.json `"buttons"`, DESIGN.md Adaptations). trigmode,
a menu the port compares with 0.5, is stepped (D39): two halves of the knob, menu2 / GEN_SCALE_INT, 2.
frequency (0.1..100 Hz) has the D4 log taper.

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

Native check (`tools/native-render bernoulli-gate --faust-dir patches/bernoulli-gate/faust`, results/native.*): every routed output
and the adapted Faust `process`'s two audio outputs are finite and not silent over the three signals; heap
(`scripts/check-heap.py`, `results/heap.md`): Faust 168 bytes, Gen 268 bytes. Route: Faust (DESIGN.md, D55).
The routes are bit-exact, also with the button pressed (`--set ButtonA=1`).
<!-- /notes -->
