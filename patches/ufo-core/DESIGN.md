# ufo-core: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

The UFO LFO flattened for RNBO (`gendsp/ufo-core.gendsp`, `dsp/ufo-core.dsp` with `ufo.lib`): ufo's program
without its nested gen, every parameter with a signal inlet added to it, so that each can be modulated at audio
rate. A phase accumulator runs at `freq`, is wrapped, multiplied by `expc` and bent by `exp1`, then read by one of
six waveforms (`lfosel`: cosine, triangle, saw, square, a sample and hold of noise, and that S&H through a linear
ramp over one period); the output is bent again by `exp2`, scaled by `gain`, shifted by `offset`, clipped to
-1..1, and optionally inverted and made unipolar. A trigger restarts the cycle; in one-shot mode the phase runs
`shotnumbers` cycles from each trigger, then holds. Slow sweeps, stepped random, shaped envelopes from a trigger,
or an audio-rate waveshaped oscillator up to 1000 Hz. The source has twelve inputs (the frequency, ten offsets
added to the parameters, the trigger) and one output. On OWL the frequency and the trigger are parameters and the
offsets are 0 (D72), so the model computes what ufo does (the source's header says so, and the ids are ufo's):
it is ufo with the trigger on the first button on both routes from the start (D73). Found while porting: the
export dereferenced twelve input pointers where GenPatch gives two (D72).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| freq | A | 0.01 .. 1000 | Hz | 1 | log | the LFO's rate (audio in 1 in the source, G1) |
| lfosel | B | 0 .. 5 | | 0 | int | the waveform: cos, triangle, saw, square, random (S&H), random smooth; six equal segments of the knob (D39) |
| exp1 | C | 0.1 .. 20 | | 1 | linear | the phase curve: under 1 bends the cycle early, over 1 late |
| exp2 | D | 0.1 .. 20 | | 1 | linear | the output curve, on the waveform mapped to 0..1 |
| gain | E | 0 .. 10 | | 1 | linear | the depth, before the clip to -1..1 (over 1 flattens the peaks) |
| expc | AA | 0 .. 4 | | 1 | linear | cycles per period of the phase (2: two cycles) |
| offset | AB | -100 .. 100 | % | 0 | linear | subtracted from the output, in percent of full scale |
| oneshot | AC | 0 .. 1 | | 0 | int | free running (off) or one-shot from each trigger (on); two halves of the knob (D39) |
| shotnumbers | AD | 0 .. 128 | | 1 | linear | the number of cycles a one-shot runs |
| invert | AE | 0 .. 1 | | 0 | int | inverts the output (on in the top half, D39) |
| unipolar | AF | 0 .. 1 | | 0 | int | maps the output to 0..1 (on in the top half, D39) |
| trig | AG | 0 .. 1 | | 0 | linear | the trigger (audio in 12 in the source, G1): a rising edge above 0.5 restarts the cycle |

freq has a log taper (D4): 1 Hz at 40% of the travel, 10 Hz at 60%, 100 Hz at 80%. On both routes the trigger
is also the first button (Button A, `[OWL:B1]`: `BUTTON_A`; D73): the trigger is the larger of the button and
trig, read once per block (up to 2.7 ms late at block 128).

## Inputs and outputs

- Audio in 1, 2: not used (G1, D72). In the source in 1 is the frequency in Hz, in 2..11 are added to lfosel,
  exp1, expc, exp2, oneshot, shotnumbers, gain, offset, invert and unipolar, and in 12 is the trigger; an OWL
  has two audio inputs, near 0 when unpatched, and an LFO wants its rate and trigger as controls. The frequency
  is the parameter freq, the trigger the parameter trig and the first button: the Modular's pushbutton and push
  gate in, the Genius's button A and trigger in A, the Witch's button 1 (its firmware reads no gate input), the
  Lich's button 1 and gate in 1. The Magus has no button; its port 15 (trig) takes a gate as 0-10 V CV (above
  5 V). The ten offsets are 0: each knob gives its parameter the whole range, and CV on a knob does what an
  offset inlet did.
- Out 1 and out 2 both carry the LFO, -1..1 (or 0..1 unipolar) (G1, D72): the source has one output, and a copy
  on out 2 gives the same modulation on either jack. The audio outputs pass DC (a slow LFO) on the Genius and
  the Modular (DC coupled; not stated for the others: devices.md, Voltages); at audio rate they play it as an oscillator.
- No CV or gate outputs: with one output and two audio channels, nothing is left to route (the LFO as an output
  parameter on F, with D65's bipolar option, would be possible; not done, as for ufo and ufo-core-simple).

## Devices

### Modular

freq, lfosel, exp1 and exp2 on knobs A-D with their CV: the rate, the waveform and the two curves. CV on freq is
exponential (the log taper), so a CV sweeps the rate by octaves. The pushbutton and the push gate in restart the
cycle. gain (1), expc (1), offset (0), the one-shot mode and the switches stay at their defaults: a free-running,
full-scale, bipolar LFO. Platform OWL1 (D1): the Faust build is 59876 bytes (5.5K under 64K), the Gen build 26676,
the heap 268 and 720 bytes (`results/heap.md`).

### Genius

Encoder 1 on freq and encoder 2 on lfosel at load; every other parameter by encoder select. CV A in and B in go to
exp1 and exp2, the first two names in alphabetical order (D11): CV bends the curves; reassign CV A to freq on the
device's assign page for CV over the rate. Button A and trigger in A restart the cycle, or fire the one-shot when
oneshot is on (both routes). On the Genius (v22.4.0, OWL3, block 128, 2026-11-20) it runs at 7% (Faust) and 6%
(Gen), as ufo, the same program.

### Witch

Knobs 1-4 with attenuverted CV on freq, lfosel, exp1 and exp2, and knob 5 on gain (the depth). Button 1 restarts
the cycle. The one-shot mode, offset and the switches stay at their defaults. The CV and gate outputs are unused
(see Inputs and outputs). No parameter on BA..BD (D67), so the CV in 1-4 attenuations keep the firmware's
default at load (x0.53, devices.md).

### Magus

Every parameter on a port with CV and an encoder: encoder 1 the rate and the waveform, freq on port 1 (at load),
lfosel on port 2, expc on port 9 and offset on port 10 (select); encoder 2 the curves and the one-shot, exp1 on
port 3 (at load), exp2 on port 4, oneshot on port 11 and shotnumbers on port 12 (select); encoder 3 the output,
gain on port 5 (at load), invert on port 13 and unipolar on port 14 (select); encoder 4 the trigger, trig on port
15 (select), which a 0-10 V gate on the port drives (no button on the Magus). The 0-10 V CV moves each one up from
the encoder's setting: on the Magus the model is closest to its source, CV on every parameter.

### Lich

As the Modular: freq, lfosel, exp1 and exp2 on the four knobs with CV, and button 1 and gate in 1 restart the
cycle. The rest at their defaults.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| freq | A | Knob + CV A | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| lfosel | B | Knob + CV B | Encoder 2 (at load) | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| exp1 | C | Knob + CV C | Encoder (select), CV A in | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| exp2 | D | Knob + CV D | Encoder (select), CV B in | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| gain | E | none (default 1) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 1) |
| expc | AA | none (default 1) | Encoder (select) | none (default 1) | Port 9 (encoder 1, select) | none (default 1) |
| offset | AB | none (default 0) | Encoder (select) | none (default 0) | Port 10 (encoder 1, select) | none (default 0) |
| oneshot | AC | none (default 0) | Encoder (select) | none (default 0) | Port 11 (encoder 2, select) | none (default 0) |
| shotnumbers | AD | none (default 1) | Encoder (select) | none (default 1) | Port 12 (encoder 2, select) | none (default 1) |
| invert | AE | none (default 0) | Encoder (select) | none (default 0) | Port 13 (encoder 3, select) | none (default 0) |
| unipolar | AF | none (default 0) | Encoder (select) | none (default 0) | Port 14 (encoder 3, select) | none (default 0) |
| trig | AG | none (default 0) | Encoder (select) | none (default 0) | Port 15 (encoder 4, select) | none (default 0) |
| Button A | B1 | Pushbutton + push gate in | Button A + trigger in A | Button 1 | none (no buttons; trig on port 15) | Button 1 + gate in 1 |

Button A, the trigger button (`BUTTON_A`, both routes, D73), is not a parameter (no OWL parameter id).

## Adaptations

- 12 in / 1 out to 2 / 2 (G1, D72, as ufo's D46 and ufo-core-simple's D63): in1 (the frequency) and in12 (the
  trigger) become the parameters freq (0.01..1000 Hz, default 1, log, D4) and trig (0/1), on both routes; in2..in11
  are 0; the audio inputs are not read, and out 2 repeats out 1.
- The trigger is the larger of trig and the first button, Button A (D73): the Faust route's
  `button("ButtonA [OWL:B1]")`, on the Gen route an export parameter `ButtonA`, which GenPatch maps to `BUTTON_A` by
  its name (as D68's bernoulli-gate and poisson-cloud).
- The Gen export is edited by hand (D47, `scripts/prepare-patch.py` MODEL_FIXES "gen", ufo's edits): no input
  read (it dereferenced 12 input pointers), a second output, the two parameters and Button A, and every parameter
  clamped to the Faust range instead of the 0..1 the export gives a parameter declared without one.
- The menus lfosel, oneshot, invert and unipolar, chosen by int(x + 1), are stepped (D39): `menu6` and `menu2` on
  the Faust route, `GEN_SCALE_INT` 6 and 2 on the Gen route (`tools/native/check-steps.py ufo-core --ranges`:
  equal segments, the defaults exact, every continuous parameter at the Faust range and taper on both routes).
- Ids as ufo's, by importance (D3, D72): freq A, lfosel B, exp1 C, exp2 D, gain E, then expc, offset, oneshot,
  shotnumbers, invert, unipolar, trig on AA..AG. Defaults unchanged.

## Route

**Faust** (D78; provisional until the Genius rows, which confirm it on 2026-11-20: proposed to settle D78). The routes are bit-exact in float32 at the defaults with
deterministic noise (`results/native.md`, both patched sources), and `tools/native/check-steps.py ufo-core
--ranges` gives the same entry and value on both at every knob position. Both fit every platform: Faust 59876
bytes on OWL1 and OWL2 and 55740 on OWL3, Gen 26676 and 24260 (limits 64K, 144K, 512K); the heap is 268 and 720
bytes. Both routes read the trigger button (D73), so, unlike ufo (D48) and ufo-core-simple (D66), the trigger
does not decide and the routes play alike on every device. What decides is the cost: on the host the Faust route
takes 13.8 against 24.6 ns/sample (the Gen export of the flattened patch is heavier than ufo's, 19.2), and it is
the route of ufo, the same program. On the Genius (v22.4.0, OWL3, block 128, `results/device-genius.md`,
2026-11-20) the Faust route runs at 7% (2160 bytes) and Gen at 6% (2408 bytes), ufo's figures: the Gen route is
not clearly cheaper there (one point, within the spread of a run's readings), so the route stays Faust.
