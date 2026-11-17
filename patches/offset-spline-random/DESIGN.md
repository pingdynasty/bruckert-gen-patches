# offset-spline-random: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A smooth random voltage and a sample-and-hold in one (`gendsp/offset-spline-random.gendsp`,
`dsp/offset-spline-random.dsp`). At each trigger, a wrap of an internal phasor at `frequency` or a jump in an
external phase on audio in 2, a random walk folded into -1..1 takes a Gaussian step scaled by `range`; the last
six points are read through a 6-point B-spline with the phase as the fraction, so the walk glides from point to
point instead of jumping. The stepped walk (the newest point) and the spline walk come out separately, and the
first output adds the walk (spline or stepped, by `mode`, scaled by `amp`) to audio in 1 passed through a short
feedback comb, folded to -1..1: a drifting offset on a signal, or, with nothing patched, the walk alone. Slow,
it is a random modulation source; at audio rates a noisy, wandering oscillator. On OWL the mix and the stepped
walk are the audio outputs, the spline walk a CV and the triggers a gate (G1, D62, D65). Found while porting: the
export clamps `frequency` to 0..1 Hz (declared without a range), leaving the 20 Hz default out of reach on the
Gen route; edited (D47, D62).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| frequency | A | 0.01 .. 500 | Hz | 20 | log | the internal phasor's rate: the steps per second (trigmode internal) |
| range | B | 0 .. 100 | | 50 | linear | the size of each Gaussian step (0: the walk stands still) |
| amp | C | 0 .. 1 | | 0.2 | linear | the walk's level in out 1, on top of audio in 1 |
| mode | D | 0 .. 1 | | 1 | int | the walk in out 1: stepped (lower half of the knob) or spline (upper half), D39 |
| trigmode | E | 0 .. 1 | | 0 | int | the trigger: the internal phasor (lower half) or audio in 2 (upper half), D39 |

frequency has the D4 log taper (four and a half decades): its default 20 Hz sits at 70% of the travel, 1 Hz at
43%.

## Inputs and outputs

- Audio in 1: a signal through the feedback comb (120 samples, 2.5 ms; feedback 0.5) into out 1, under the walk.
  Nothing patched: out 1 is the walk alone.
- Audio in 2: the external phase / clock (trigmode upper half): a jump of more than 0.5 between two samples is a
  trigger, and the value itself is the spline's fraction, so a 0..1 ramp (a phasor) is the intended input; a
  gate triggers on both its edges. Both inputs stay audio inputs (D62, as D51). The devices' gate inputs and
  buttons (PUSHBUTTON, BUTTON_B) are not read: an external clock goes to audio in 2.
- Out 1 (left): the mix, -1..1. Out 2 (right): the stepped (sample-and-hold) walk, -1..1. With the defaults
  (mode spline, no input) out 1 is the spline walk at 0.2 and out 2 the stepped one at full scale.
- The spline walk (port out 3, -1..1) is output parameter F, `spline>`, sent as (x + 1) / 2 (a bipolar output,
  D65): CV out 1 on the Witch and Lich, CV A out on the Genius (its first output parameter), port 6 on the Magus.
  The Modular has no CV output: there the spline walk is on out 1 only (mode spline, by amp).
- The trigger (port out 2, one sample per step) is on the gate output PUSH: the Modular's push gate out and LED,
  the Genius's trigger out A, the Witch's gate out 1, the Lich's gate out (none on the Magus). One per period of
  the phasor: 20 a second at the default.
- The trigger differs by route (D49): on the Faust route (chosen) each one is held 256 samples (5.3 ms), so above
  about 180 Hz the gate stays high; on the Gen route it is one block (0.67 ms at block 32, 2.7 ms at 128). The
  spline walk is the block's last sample on Faust, its mean on Gen.

## Devices

### Modular

frequency, range, amp and mode on knobs A-D with their CV: the rate (by octaves under CV, the log taper), the
step size, the walk's level in out 1 and its shape. trigmode stays internal (0), so audio in 2 is not read and
the phasor clocks the walk. Out 1 the mix, out 2 the stepped walk, the steps on the push gate out (the LED
flickers with them); the spline walk on out 1 (mode spline). Platform OWL1 (D1): the Faust build is 58956 bytes
(6.4K under 64K), the heap 1280 bytes.

### Genius

Encoder 1 on frequency and encoder 2 on range at load, amp, mode and trigmode by encoder select. CV A in goes to
amp and CV B in to frequency, the first two names in alphabetical order (D11): CV over the walk's level and its
rate. The spline walk on CV A out, the steps on trigger out A: a smooth random CV and its clock. Measured on the
Genius (v22.4.0, block 128): 6% CPU (Faust), 5% (Gen).

### Witch

Knobs 1-4 with attenuverted CV on frequency, range, amp and mode, knob 5 on trigmode: every parameter on the
panel. The spline walk on CV out 1, the steps on gate out 1. No parameter on BA..BD, so the CV in 1-4
attenuations keep the firmware's default at load (x0.53, devices.md).

### Magus

Every parameter on a port with CV and an encoder: encoder 1 the walk (frequency on port 1 at load, range on
port 2), encoder 2 the output (amp on port 3 at load, mode on port 4), encoder 3 trigmode on port 5 (at load).
The spline walk is port 6, a 0-10 V output whose LED follows it. The steps have no gate output on the Magus
(the stepped walk is on audio out R).

### Lich

As the Modular: frequency, range, amp and mode on the four knobs with CV, trigmode internal. The spline walk on
CV out 1, the steps on the gate out.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| frequency | A | Knob + CV A | Encoder 1 (at load), CV B in | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| range | B | Knob + CV B | Encoder 2 (at load) | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| amp | C | Knob + CV C | Encoder (select), CV A in | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| mode | D | Knob + CV D | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| trigmode | E | none (default 0) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 0) |
| spline> | F | none (no CV out; on audio out L) | CV A out | CV out 1 | Port 6 (output) | CV out 1 |
| gate2> | PUSH | Push gate out + LED | Trigger out A | Gate out 1 | none (no gate out) | Gate out |

The last two rows are the routed outputs (D49, D54): an output parameter or a gate output, and the jack it
drives on each device.

## Adaptations

- 2 in / 4 out to 2 / 2 (G1, D62, routing D49): the mix on out L, the stepped walk on out R, the spline walk on
  output parameter F, the trigger on PUSH. The spline walk is bipolar, so it goes to F as (x + 1) / 2 (D65,
  `"bipolar": true`); D62 had left it unrouted.
- The inputs stay audio inputs (D62): the signal through the comb and the external phase.
- trigmode and mode, tested for nonzero by the port, are stepped (D39): two halves of the knob, `menu2` /
  `GEN_SCALE_INT, 2`, so the lower half is off (`tools/native/check-steps.py offset-spline-random`: 2048 positions
  each, the defaults exact).
- frequency: the Gen export is edited to the Faust range 0.01..500 Hz (D47, D62), and both routes have the D4 log
  taper. Ids by importance (D62): frequency A, range B, amp C, mode D, trigmode E.

## Route

**Faust** (D66). The routes agree within 2.3e-6 (-106.5 dB re RMS, deterministic noise; `results/native.md`,
both patched sources) and cost 14.4 (Faust) against 21.6 (Gen) ns/sample on the host, 6% and 5% CPU on the
Genius (v22.4.0, block 128, `results/device-genius.md`). Both fit every platform: Faust 58956 bytes on OWL1 and
OWL2 and 55644 on OWL3, Gen 24700 and 23116 (limits 64K, 144K, 512K); the heap is 1280 and 892 bytes. What
decides is the trigger, as for bernoulli-gate (D55): a one-sample pulse, which the Faust route holds 5.3 ms and
the Gen route turns into one block, 0.67 ms on the 32-sample devices; the Faust route is also the cheaper on the
host. Above about 180 Hz the held gate stays high, where the steps are an audio-rate texture, not a clock.
Settled; the Gen route would be reconsidered only if the OWL1 build outgrew 64K (6.4K left).
