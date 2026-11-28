# ufo-core-simple

OWL sources of Max Bruckert's `ufo-core-simple` gen~ model, from both routes.

- `faust/ufo-core-simple.dsp` (OwlProgram `FAUST=ufo-core-simple`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/ufo-core-simple.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/ufo_core_simple.cpp`, `.h` (OwlProgram `GEN=ufo_core_simple`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, edited by hand by `scripts/prepare-patch.py` (MODEL_FIXES "gen", `docs/decisions.md` D47, the edits marked at the top of the file). Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter B | exp1 | 0.1 .. 20 | 1 | 0.1 .. 20 |
| Parameter C | expc | 0 .. 4 | 1 | 0 .. 4 |
| Parameter E | oneshot | 0 .. 1 (2 steps) | 0 | 0 .. 1 (2 steps) |
| Parameter D | shotnumbers | 0 .. 128 | 1 | 0 .. 128 |
| Parameter A | freq | 0.01 .. 1000 (log) | 1 | 0.01 .. 1000 (log) |
| Parameter AA | trig | 0 .. 1 | 0 | 0 .. 1 |

## Builds

`scripts/build-patches.sh -m ufo-core-simple` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 50268 | 50268 | 48964 | 151176 | 150280 | 58014 |
| gen | 20588 | 20588 | 18812 | 151384 | 133976 | 56507 |

## Notes

<!-- notes -->
Adaptation (G1, 6 in / 1 out to 2 / 2, as ufo's in D46; D63): the port is ufo's
phase core. Its frequency (in1) and its trigger (in6, a rising edge above 0.5 resets the phase or restarts a
one-shot) are control signals an OWL would feed with audio, so they become the parameters freq (0.01..1000 Hz,
default 1 Hz, the D4 log taper, as ufo's) and trig (0/1), on both routes; the trigger is also
the first button (`[OWL:B1]`: the pushbutton, or the gate / trigger in where a device has one) on both routes (D68,
issue ff2d6b1a): the Faust route's `button("ButtonA [OWL:B1]")`, the Gen route's export parameter `ButtonA`, which
GenPatch maps to `BUTTON_A` by its name; the trigger is the larger of trig and the button. in2..in5 add to exp1, expc, oneshot and
shotnumbers in the port; they are 0 here, and the knobs give each parameter its whole range. The audio inputs are
not read; out 1 and out 2 both carry the phase. oneshot is stepped (D39, menu2 / GEN_SCALE_INT, 2): the core
selects with int(oneshot + 1), which a 12-bit knob never takes to the one-shot mode. The ids by importance: freq A,
exp1 B, expc C, shotnumbers D, oneshot E, trig AA.

The Gen export is edited by hand (D47, `scripts/prepare-patch.py` MODEL_FIXES `"gen"`, as ufo's): the two
parameters, no input read (GenPatch gives a patch its 2 audio buffers, and the export dereferenced 6 input
pointers), the second output, and every parameter clamped to the Faust port's range instead of the 0..1 the
export gives a parameter declared without one. `gen_kernel_numins` stays 6, the export's interface as
tools/native-render reads it.

Level: the port's output is pow(phase * expc, exp1) * 2 - 1, not wrapped after the pow, so with expc above 1 it
exceeds 1 (up to 4^20 * 2 - 1 at the top of expc and exp1; +26.7 dBFS at exp1 3.5, expc 2). It is kept, as the
levels of batch 4 are (D43): the codec clips it, and expc at or below 1 keeps it in -1..1.

Native check (`tools/native-render ufo-core-simple --faust-dir patches/ufo-core-simple/faust --gen-dir
patches/ufo-core-simple/gen`, results/native.*): both routes finite and not silent, bit-exact. Also bit-exact, not
written to the results: `exp1=3.5 expc=2 freq=5.1`, `oneshot=1 freq=6.1 trig=1`, `oneshot=1 shotnumbers=2.5
freq=40`, `freq=1000 exp1=0.4 expc=0.8`. Steps (`tools/native/check-steps.py`): oneshot in two equal halves, the
default exact. Heap (`scripts/check-heap.py`, results/heap.*): Faust 100 bytes, Gen 348 bytes, fits every platform.
<!-- /notes -->
