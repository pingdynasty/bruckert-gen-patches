# ufo-core-simple: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

The phase core of the UFO LFO (`gendsp/ufo-core-simple.gendsp`, `dsp/ufo-core-simple.dsp`; ufo is the full LFO,
D48): a ramp at `freq`, multiplied by `expc`, raised to the power `exp1` and mapped to -1..1. exp1 bends the
ramp (below 1 a fast rise and a slow top, above 1 the reverse, towards a spike); expc above 1 cuts the ramp
into a steeper one that overshoots, since the core does not wrap after the power. In one-shot mode the ramp
runs downward for `shotnumbers` cycles after a trigger and stops: an envelope. A trigger restarts the cycle.
Slow, a shaped LFO or a triggered envelope; at audio rate a bright, buzzy oscillator. The source has six inputs
(the frequency, four offsets added to the parameters, the trigger) and one output; on OWL the frequency and the
trigger are parameters and the output is on both audio outputs (G1, D63). Found while porting: with expc above 1
the output passes full scale (+26.7 dBFS at exp1 3.5, expc 2), kept (D63, as D43).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| freq | A | 0.01 .. 1000 | Hz | 1 | log | the rate of the ramp (in one-shot, of each of its cycles) |
| exp1 | B | 0.1 .. 20 | | 1 | linear | the curve: the power the ramp is raised to (1: a straight ramp) |
| expc | C | 0 .. 4 | | 1 | linear | the ramp's multiplier before the power (above 1 it overshoots full scale) |
| shotnumbers | D | 0 .. 128 | | 1 | linear | the cycles a one-shot runs before it stops |
| oneshot | E | 0 .. 1 | | 0 | int | free running (lower half of the knob) or one-shot (upper half), D39 |
| trig | AA | 0 .. 1 | | 0 | linear | the trigger as a parameter: a rise above 0.5 restarts the cycle or the one-shot |

freq has the D4 log taper (five decades), as ufo's: its default 1 Hz sits at 40% of the travel, 10 Hz at 60%.

## Inputs and outputs

- Audio in 1, 2: not used (G1, D63). In the source in 1 is the frequency and in 6 the trigger, which an OWL
  would feed with audio; they are the parameters freq and trig, and in 2..5 (offsets on exp1, expc, oneshot and
  shotnumbers) are 0. On both routes the trigger is also the first button (Button A, `[OWL:B1]`, `BUTTON_A`,
  D68): the
  Modular's pushbutton and push gate in, the Genius's button A and trigger in A, the Witch's button 1, the
  Lich's button 1 and gate in 1. The Magus has no button; its port 9 (trig) takes a gate as 0-10 V CV (above
  5 V). The trigger is the larger of trig and the button.
- Out 1 and out 2 both carry the shaped ramp, -1..1 with expc at or below 1 (G1, D63): the source has one
  output, and a copy on out 2 gives the same signal on either jack. The audio outputs pass DC (a slow LFO) on
  the Genius and the Modular (DC coupled; not stated for the others: devices.md, Voltages); at audio rate they play it as an oscillator.
- No CV or gate outputs: with one output and two audio channels, nothing is left to route (an output parameter
  copy of the ramp on F would be possible with D65's bipolar option; not done, as ufo's).

## Devices

### Modular

freq, exp1, expc and shotnumbers on knobs A-D with their CV: the rate (by octaves under CV, the log taper), the
curve, the overshoot and the one-shot's length. The pushbutton and the push gate in restart the cycle (the
trigger button); oneshot stays free running (0), so shotnumbers matters only once the one-shot is
chosen elsewhere: on the Modular the knob D is idle and the model a shaped, resettable LFO. Platform OWL1 (D1):
the Faust build is 50268 bytes (14.9K under 64K), the heap 100 bytes.

### Genius

Encoder 1 on freq and encoder 2 on exp1 at load, every other parameter by encoder select. CV A in goes to exp1
and CV B in to expc, the first two names in alphabetical order (D11): CV over the curve; reassign CV A to freq
on the assign page for CV over the rate. Button A and trigger in A restart the cycle or fire the one-shot.
Measured on the Genius (v22.4.0, block 128, before the Gen route's Button A): 3% CPU on both routes.

### Witch

Knobs 1-4 with attenuverted CV on freq, exp1, expc and shotnumbers, knob 5 on oneshot: every parameter but trig
on the panel, and button 1 is the trigger, so the Witch plays the envelope mode too. The CV and
gate outputs are unused. No parameter on BA..BD, so the CV in 1-4 attenuations keep the firmware's default at
load (x0.53, devices.md).

### Magus

Every parameter on a port with CV and an encoder: encoder 1 the rate and the trigger (freq on port 1 at load,
exp1 on port 2, trig on port 9 by select, which a 0-10 V gate on the port drives), encoder 2 the shape (expc on
port 3 at load, shotnumbers on port 4), encoder 3 oneshot on port 5 (at load).

### Lich

As the Modular: freq, exp1, expc and shotnumbers on the four knobs with CV, and button 1 and gate in 1 restart
the cycle. oneshot free running.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| freq | A | Knob + CV A | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| exp1 | B | Knob + CV B | Encoder 2 (at load), CV A in | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| expc | C | Knob + CV C | Encoder (select), CV B in | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| shotnumbers | D | Knob + CV D | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| oneshot | E | none (default 0) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 0) |
| trig | AA | none (default 0) | Encoder (select) | none (default 0) | Port 9 (encoder 1, select) | none (default 0) |
| Button A | B1 | Pushbutton + push gate in | Button A + trigger in A | Button 1 | none (no buttons; trig on port 9) | Button 1 + gate in 1 |

Button A, the trigger button (`BUTTON_A`, both routes, D68), is not a parameter (no OWL parameter id).

## Adaptations

- 6 in / 1 out to 2 / 2 (G1, D63, as ufo's D46): freq and trig replace inputs 1 and 6, on both routes; the
  trigger is the larger of trig and the first button, Button A (D68, issue ff2d6b1a: the Faust route's
  `button("ButtonA [OWL:B1]")`, the Gen route's export parameter `ButtonA`, which GenPatch maps to `BUTTON_A`). Inputs 2..5 are 0, the audio inputs are not read, and out 2
  repeats out 1. The Gen export is edited by hand for it (D47): no input read, a second output, every parameter
  with the Faust port's range instead of the 0..1 the export gives a parameter declared without one.
- oneshot, which the core selects with int(oneshot + 1), is stepped (D39): two halves of the knob, `menu2` /
  `GEN_SCALE_INT, 2` (`tools/native/check-steps.py ufo-core-simple`: 2048 positions each, the default exact).
- freq has the D4 log taper. The level is kept (D63): with expc over 1 the output passes full scale. Ids by
  importance (D63): freq A, exp1 B, expc C, shotnumbers D, oneshot E, trig AA.

## Route

**Faust** (D66). The routes are bit-exact in float32 (`results/native.md`, both patched sources; also in the
one-shot and at 1000 Hz, README, and with Button A held, one-shot, 7 Hz), cost 5.1 (Faust) against 8.6 (Gen)
ns/sample on the host (2026-11-18) and 3% CPU each on the Genius (v22.4.0, block 128, `results/device-genius.md`,
before the Gen route's Button A). Both fit every platform: Faust 50268 bytes on OWL1 and OWL2 and 48940 on OWL3,
Gen 20588 and 18812 (limits 64K, 144K, 512K); the heap is 100 and 396 bytes. D66 chose Faust for the trigger, as
D48 for ufo, which only the Faust route put on the first button; since D79 (issue ff2d6b1a) both routes read
Button A, the Modular's pushbutton and push gate in, the Genius's button A and trigger in A, the Witch's and Lich's
button 1, so the trigger no longer decides. Faust is kept: the cheaper on the host, the same on the Genius, and
the route the web page and device rows already use.
