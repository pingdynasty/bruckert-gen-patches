# lorenz-rossler-chaos

OWL sources of Max Bruckert's `lorenz-rossler-chaos` gen~ model, from both routes.

- `faust/lorenz-rossler-chaos.dsp` (OwlProgram `FAUST=lorenz-rossler-chaos`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/lorenz-rossler-chaos.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/lorenz_rossler_chaos.cpp`, `.h` (OwlProgram `GEN=lorenz_rossler_chaos`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter D | system | 0 .. 1 | 0 | 0 .. 1 |
| Parameter A | speed | 0.01 .. 1000 (log) | 150 | 0.01 .. 1000 (log) |
| Parameter C | drive | 0 .. 2 | 1 | 0 .. 2 |
| Parameter B | param_rho | 10 .. 60 | 28 | 10 .. 60 |
| Parameter E | inject | 0 .. 1 | 0 | 0 .. 1 |

## Builds

`scripts/build-patches.sh -m lorenz-rossler-chaos` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 51172 | 51172 | 48180 | 151192 | 150312 | 69119 |
| gen | 20036 | 20036 | 20884 | 151608 | 134200 | 57143 |

## Notes

<!-- notes -->
Adaptation (G1, 2 in / 4 out to 2 / 2, routing D49; D61): x (out1) on the left,
y (out2) on the right, the trigger on the upward zero crossing of x (out4) on the gate output PUSH, z (out3) on
the output parameter F as (z + 1) / 2: z is bipolar (-1..1, about -0.8..0.8 on the Lorenz attractor) and an
output parameter is 0..1, so it is sent as a bipolar output (`"bipolar": true`, D65; a CV out where the device
has one, see DESIGN.md); x and y carry the attractor as a stereo pair. The two inputs stay audio inputs: the
left (in1) is the injection on x (scaled by inject), the right (in2) the speed CV (+200 per unit); with nothing
patched they are silent and the knobs alone play the model. speed (0.01..1000, five decades) has a log taper, as
D4 gives a frequency: linear, its default 150 sat at 15% of the knob's travel. system (< 0.5 Lorenz, else Rössler)
is a threshold, not an integer comparison, so it stays continuous (the lower half of the knob is Lorenz). The ids
by importance: speed A, param_rho B, drive C, system D, inject E.

The OWL routing (both routes, `params.json` `"outputs"`, `scripts/prepare-patch.py`): on the Faust route the
`owl_outputs` stage after `process`, on the Gen route `gen_output_map` in `gen/GenParameterMap.h` (OwlProgram
`GEN_OUTPUT_MAP`, commit `0c97c840`; the bipolar flag, commit `e9a9c94f`). The gate output differs by route as for the other adapted models (D49): one
block on the Gen route, 256 samples plus up to one block on the Faust route.

Native check (`tools/native-render lorenz-rossler-chaos --faust-dir patches/lorenz-rossler-chaos/faust`,
results/native.*): both routes finite and not silent, and bit-exact on all four outputs over the three signals (the
port's `keep()` wrapper holds gen's order of operations, and the float-safe `keep()` of `genops.lib` keeps it
finite in single precision). Also bit-exact, not written to the results: Rössler (`--set system=1 --set speed=600
--set param_rho=45 --set inject=1`) and Lorenz with the injection (`--set speed=300 --set drive=1.6 --set inject=1`).
The renders are built with `-O2 -ffp-contract=off`; the device builds use `-O3 -ffast-math`, under which a
chaotic system's two routes do not stay sample-equal. Measured on the host (cycle 9, the renders compiled with
`-O3 -ffast-math`, impulse at the defaults): Faust and Gen part at sample 34, differ by more than 1e-3 at sample
5190 and by more than 0.1 at 6615 (0.14 s), then are uncorrelated; each route also leaves its own `-O2 -ffp-contract=off`
render by sample 33 (fused multiply-adds and reassociation change the rounding, which the attractor amplifies).
The levels stay alike (x RMS 0.400 and 0.398 against 0.398; the outputs are clamped to -1..1 on both), and Rössler
and Lorenz with the injection diverge the same way (max difference 1.95 and 1.94). The Faust route costs about twice the Gen route on the host (every operation through
`keep()`). Heap (`scripts/check-heap.py`, results/heap.*): Faust 148 bytes, Gen 308 bytes, fits every platform.
<!-- /notes -->
