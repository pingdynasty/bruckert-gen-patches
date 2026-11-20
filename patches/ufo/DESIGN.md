# ufo: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A multi-waveform LFO with curvature shaping (`gendsp/ufo.gendsp`, `dsp/ufo.dsp` and `ufo.lib`; the original LFO
by Dric, the rampsmooth codebox by Maurizio Giri, modified by Max Bruckert). A phase accumulator runs at `freq`,
is wrapped, multiplied by `expc` (2: two cycles per period) and bent by `exp1`, then read by one of six
waveforms (`lfosel`: cosine, triangle, saw, square, a sample and hold of noise, and that S&H through a linear
ramp over one period). The output is bent again by `exp2`, scaled by `gain`, shifted by `offset`, clipped to
-1..1, and optionally inverted and made unipolar. A trigger restarts the cycle; in one-shot mode the phase runs
`shotnumbers` cycles from each trigger, then holds. For modulation: slow sweeps, stepped random, shaped
envelopes from a trigger, or an audio-rate waveshaped oscillator up to 1000 Hz. Found while porting: in the
source the frequency and the trigger are audio inputs, which an OWL cannot give an LFO, so both became
parameters (G1); the four menus never reached their last entry on a device (issue 0b92aa72) and are now
stepped parameters on both routes (D39).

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
| trig | AG | 0 .. 1 | | 0 | linear | the trigger (audio in 2 in the source, G1): a rising edge above 0.5 restarts the cycle |

freq has a log taper (D4): 1 Hz at 40% of the travel, 10 Hz at 60%, 100 Hz at 80%. On both routes the
trigger is also the first button (Button A, `[OWL:B1]`: `BUTTON_A`, the pushbutton; D68): the trigger is the
larger of the button and trig.

## Inputs and outputs

- Audio in 1, 2: not used (G1). In the source in 1 is the frequency in Hz and in 2 the trigger; on an OWL they
  carry audio near 0, so as ported the LFO ran at its floor, 0.0001 Hz. The frequency is now the parameter
  freq and the trigger the parameter trig, and on both routes also the first button: the Modular's
  pushbutton and push gate in, the Genius's button A and trigger in A, the Witch's button 1, the Lich's button 1
  and gate in 1. The Magus has no button; its port 15 (trig) takes a gate as 0-10 V CV (above 5 V).
- Out 1 and out 2 both carry the LFO, -1..1 (or 0..1 unipolar) (G1): the source has one output, and a copy on
  out 2 gives the same modulation on either jack. The audio outputs pass DC (a slow LFO) on the Genius and
  the Modular (DC coupled; not stated for the others: devices.md, Voltages); at audio rate they play it as an oscillator.
- No CV or gate outputs. The LFO on a CV output (the Witch's and Lich's `PARAMETER_F`, the Genius's CV out A, a
  Magus port) would suit the model; it needs an output parameter on both routes and the web page's support for
  one, and is left for later.

## Devices

### Modular

freq, lfosel, exp1 and exp2 on knobs A-D with their CV: the rate, the waveform and the two curves. CV on freq
is exponential (the log taper), so a CV sweeps the rate by octaves. The pushbutton and the push gate in restart
the cycle (the trigger button). gain (1), expc (1), offset (0), the one-shot mode and the switches
stay at their defaults: a free-running, full-scale, bipolar LFO. Platform OWL1 (D1): the Faust build is 59860
bytes at -O3 (5.5K under 64K), and the heap a few hundred bytes.

### Genius

Encoder 1 on freq and encoder 2 on lfosel at load; every other parameter by encoder select. CV A in and B in go
to exp1 and exp2, the first two names in alphabetical order (D11): CV bends the curves; reassign CV A to freq on
the device's assign page for CV over the rate. Button A and trigger in A restart the cycle.

### Witch

Knobs 1-4 with attenuverted CV on freq, lfosel, exp1 and exp2, and knob 5 on gain (the depth). Button 1 restarts
the cycle. The one-shot mode, offset and the switches stay at their defaults. The CV and gate outputs are unused
(see Inputs and outputs).

### Magus

Every parameter on a port with CV and an encoder: encoder 1 the rate and the waveform, freq on port 1 (at load),
lfosel on port 2, expc on port 9 and offset on port 10 (select); encoder 2 the curves and the one-shot, exp1 on
port 3 (at load), exp2 on port 4, oneshot on port 11 and shotnumbers on port 12 (select); encoder 3 the output,
gain on port 5 (at load), invert on port 13 and unipolar on port 14 (select); encoder 4 the trigger, trig on
port 15 (select), which a 0-10 V gate on the port drives (no button on the Magus). The 0-10 V CV moves each one
up from the encoder's setting.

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

Button A, the trigger button (`BUTTON_A`, both routes, D68), is not a parameter (no OWL parameter id).

## Adaptations

- The frequency and the trigger, audio inputs in the source, are the parameters freq (0.01..1000 Hz, default
  1, log, D4) and trig (0/1), on both routes (G1: extra inputs become parameters); the trigger is the larger
  of trig and the first button, Button A (D68, issue ff2d6b1a): the Faust route's `button("ButtonA [OWL:B1]")`,
  on the Gen route an export parameter `ButtonA`, which GenPatch maps to `BUTTON_A` by its name. The audio inputs are not used, and out 2 repeats out 1. The Gen route's export is
  edited by hand for it (a MODEL_FIXES "gen" entry in `scripts/prepare-patch.py`). The input made a parameter is D46, the hand-edited export D47.
- The menus: lfosel, oneshot, invert and unipolar are chosen by int(x + 1), which a 12-bit OWL parameter never
  takes to the last entry. They are stepped parameters on both routes (D39, as D26): `menu6` and `menu2` on the
  Faust route, `GEN_SCALE_INT` with 6 and 2 steps on the Gen route, equal segments of the knob's travel, the
  same entry at every position (`tools/native/check-steps.py ufo`: every entry reached, 683 or 682 positions
  each for lfosel, 2048 for the switches, the defaults exact).
- The Gen export declares no range, so GenPatch mapped every knob to 0..1 there; its parameters now have the
  Faust ranges, so the same knob gives the same value on both routes (and GEN_SCALE_INT steps the menus over
  0..5 and 0..1).
- Ids by importance (D3): freq A, lfosel B, exp1 C, exp2 D, gain E, then expc, offset, oneshot, shotnumbers,
  invert, unipolar, trig on AA..AG. Defaults unchanged.

## Route

**Faust** (D48). With freq and trig as parameters
and the menus stepped, the routes are bit-exact in float32 (`results/native.md`: at the defaults, and checked
at random smooth at 3.7 Hz; square, inverted, unipolar, gain 0.6, offset 10; random at 200 Hz with exp1 3 and
exp2 0.5; with Button A held, one-shot, 7 Hz), and `tools/native/check-steps.py ufo` gives the same entry on both
at every knob position. On the host they cost 16.2 (Faust) against 19.2 (Gen) ns/sample (2026-11-18), under 0.1%
of real time; on the Genius (v22.4.0, block 128, `results/device-genius.md`, before the Gen route's Button A) 7%
and 6% CPU. Both fit every platform: Faust 59860 bytes on OWL1 and OWL2 and 55716 on OWL3, Gen 30228 and 27620
(limits 64K, 144K, 512K); the heap is a few hundred bytes (`results/heap.md`). D48 chose Faust for the trigger,
which only the Faust route put on the first button; since D79 (issue ff2d6b1a) both routes read Button A, so the
routes play alike on every device and the trigger no longer decides. Faust is kept: the cost differs by a point
on the Genius one way and by 3 ns/sample on the host the other, the Faust build keeps 5.5K under OWL1's 64K, and
the web page and device rows already use it. Provisional on an OWL2 device row (Witch, Magus, Lich at 168 MHz),
where 7% on the Genius is about 20%: still far under the limit on either route.
