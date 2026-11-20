# curvature-shaper: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A symmetric S-curve and its exact inverse, as a signal processor (`gendsp/curvature-shaper.gendsp`,
`dsp/curvature-shaper.dsp`). Input 1 is a phase, 0 to 1; the model bends it along a dual-power curve: `shape`
above 0 eases in on the first half and out on the second (an S-curve), 0 is a straight line, below 0 is the
exact inverse of the S-curve (steep in the middle, flat at the ends). The exponent is 2^(shape x steepness),
so `steepness` sets how far the extreme settings go. Input 2 adds to `shape` at audio rate. Output 2 is the
curve, 0 to 1; output 1 is the same curve scaled from `a` to `b`.

It is a utility in Max: an envelope or LFO shaper fed by a ramp. On an OWL it becomes a waveshaper of a
unipolar signal at audio in 1, with audio in 2 as a shape modulation input.

Found while porting: `clamp_in` has no effect on either output. The curve is set to 0 for a phase at or below
0 and to 1 at or above 1 whether the phase is clamped or not, so clamping changes nothing (both routes; D7).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| shape | A | -1 .. 1 | | 0 | linear | the curve: S-curve above 0, linear at 0, inverse S below 0 |
| steepness | B | 0.5 .. 10 | | 4 | linear | how far the curve bends at the extremes of shape (exponent 2^(shape x steepness)) |
| a | C | 0 .. 1 | | 0 | linear | output 1 at the start of the curve |
| b | D | 0 .. 1 | | 1 | linear | output 1 at the end of the curve |
| clamp_in | E | 0 .. 1 (switch) | | 1 | linear | clamps the phase to 0..1; no audible effect (D7) |

## Inputs and outputs

- Audio in 1: the phase. Only 0..1 is shaped; a bipolar audio signal has its negative half set to 0 (output
  2) or `a` (output 1). To use it as a waveshaper, feed a unipolar signal, or a ramp or triangle LFO for an
  envelope shape. The audio inputs pass DC (a slow ramp) on the Genius and the Modular, which are DC
  coupled (devices.md, Voltages; operator, 2026-11-20); not stated for the Witch, Magus and Lich.
- Audio in 2: adds to `shape`, then clamped to -1..1. Silence leaves `shape` as set.
- Out 1: the curve from `a` to `b`. Out 2: the curve, 0..1.
- 2 in / 2 out: no adaptation. No CV or gate outputs are used.

## Devices

### Modular

Four knobs with CV (A-D): shape, steepness, a and b each get a knob and a CV jack, which covers every parameter
that matters; clamp_in (E) has no control and needs none. Nothing is lost. The knob direction on the Modular is
uncertain (devices.md, open question 3): check that shape goes from inverse to S-curve clockwise. Platform OWL1
(D1): the Faust build is 36K, under the 64K limit.

### Genius

Two encoders, which select `A` and `B` at load: shape on encoder 1 and steepness on encoder 2, the two controls
that change the sound, so the patch plays at once. a and b are reached by pushing an encoder to select them;
they are set-and-forget. CV A in and B in go to the first two parameters in alphabetical order, here a and b
(D11): for CV on shape, reassign CV A in to shape on the assign page. The screen shows the two encoder values.

### Witch

Knobs 1-4 with attenuverted CV: shape, steepness, a, b. Knob 5 drives clamp_in, which does nothing; it is left
there rather than moved to a dead id, since the model has nothing else to put on it. Buttons and gate outputs
are unused. CV outs 1 and 2 are not written by the patch. Playable as it is.

### Magus

Every parameter is a port with a 0-10 V CV input and an encoder: shape on port 1 (encoder 1 at load), steepness
on port 2 (encoder 1, by select), a on port 3 (encoder 2 at load), b on port 4 (encoder 2, by select),
clamp_in on port 5 (encoder 3 at load). The LEDs of ports 1-5 show the values. The most CV of any device; a 0-10 V
CV is unipolar, so CV on shape sweeps from the knob value upwards only.

### Lich

Four knobs with CV (A-D): shape, steepness, a, b, as on the Modular. clamp_in is not on a control. Buttons,
gates and CV outs are unused. Nothing is lost.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| shape | A | Knob + CV A | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| steepness | B | Knob + CV B | Encoder 2 (at load) | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| a | C | Knob + CV C | Encoder (select), CV A in | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| b | D | Knob + CV D | Encoder (select), CV B in | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| clamp_in | E | none (default 1) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 1) |

## Adaptations

- a and b range 0..1 on both routes, the export's range, instead of the Faust port's -10..10 (D5).
- Ids ordered by importance: shape and steepness on A and B, a and b on C and D (D6).
- clamp_in stays a parameter on E, not a button (D7).
- Defaults are unchanged (the native rows, rendered at the defaults, still hold).

## Route

**Faust** (D10). The two routes are bit-exact on every test signal (`results/native.md`), so the choice is on
cost and reach: the Faust build costs 6.5 ns/sample on the host against 11.4 for the Gen export, and both fit
every platform (Faust 36K on OWL2, under OWL1's 64K). The Faust route is also the one the web page can run as
Faust WebAssembly. The Genius benchmark of the Faust OWL3 build (2%, README) agrees. Settled unless the device
benchmarks show the Gen build cheaper on the Cortex-M.
