# bernoulli-gate: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A probabilistic clock and gate router (`gendsp/bernoulli-gate.gendsp`, `dsp/bernoulli-gate.dsp`). On each
trigger, from audio in 1 (external mode) or from an internal clock at `frequency` (internal mode), a Bernoulli
trial against `probability` sends a one-sample pulse to outcome A or outcome B, and a latched state remembers the
last outcome (0 = A, 1 = B). For a modular rig: a coin toss on every clock, splitting one rhythm into two
complementary ones, or a random gate that is high when B came up last. The source has one input and three
outputs; on OWL the two pulse streams are the audio outputs and the gate outputs, and the state a CV output
(G1, D50). Found while porting: in external mode the port triggers on an upward zero crossing and also on every
sample where the input falls (`in1 < in1'`), so it wants a clean trigger, not audio. On an OWL that fires on
the noise floor of an unpatched audio input, so the external trigger is now a rising edge of audio in 1 through
0.1, or a press of the first button or gate in (issue a13e3dbd; Adaptations).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| probability | A | 0 .. 1 | | 0.5 | linear | the chance of outcome B on each trigger (0: always A, 1: always B) |
| trigmode | B | 0 .. 1 | | 0 | int | the trigger: external (audio in 1, lower half of the knob) or the internal clock (upper half), D39 |
| frequency | C | 0.1 .. 100 | Hz | 1 | log | the internal clock's rate (internal mode only) |

frequency has a log taper (D4): 1 Hz at a third of the travel, 10 Hz at two thirds.

## Inputs and outputs

- The external trigger (trigmode external), two sources ORed: a rising edge of audio in 1 through 0.1 (-20
  dBFS; a gate, a clock or a 0..1 phasor gives one trigger per rise), and a rising edge of `ButtonA`, the
  first button (`BUTTON_A`, `[OWL:B1]`), which the devices' first gate input also sets: the Modular's
  pushbutton and push gate in, the Genius's button A and trigger in A, the Witch's button 1 (the Witch reads no
  gate input), the Lich's button 1 and gate in 1. The Magus has no buttons. A patch reads the buttons once per
  block, so a button or gate in triggers at the start of the block after its edge (up to 2.7 ms late at block
  128, 0.67 ms at 32); audio in 1 is sample-exact. Audio in 2: not used. In internal mode none of them is used.
- Out 1 (left): pulse A, one sample at full scale, sample-exact. Out 2 (right): pulse B. A module downstream can
  take them from the audio outputs on every device.
- The latched state (port out 3, 0 or 1) is output parameter F, `state>` (D50): CV out 1 on the Witch and Lich,
  CV A out on the Genius (its first output parameter), port 6 on the Magus. The Modular has no CV output, so
  the state is lost there.
- Pulse A is also on the gate output PUSH (`setButton(PUSHBUTTON)`): the Modular's push gate out and LED, the
  Genius's trigger out A, the Witch's gate out 1, the Lich's gate out. Pulse B is on B2 (`BUTTON_B`: the
  Genius's trigger out B, the button 2 LED of the Witch and Lich) and on B6 (`BUTTON_F`: the Witch's gate out 2,
  D54). So the two outcomes have two gate jacks on the Genius and the Witch; the Modular and the Lich have one
  gate output (A), and B is on audio out R only. The Magus has no gate outputs (its ports could carry them as
  0-10 V; not done).
- The gates differ by route (D49): on the Faust route (chosen) a pulse is held 256 samples, a trigger of 5.3 ms
  plus up to a block; on the Gen route the gate is high for the one block that holds the pulse, 0.67 ms at the
  block of 32 of the Modular, Magus and Lich, 2.7 ms at the Genius's and Witch's 128.

## Devices

### Modular

probability, trigmode and frequency on knobs A-C with their CV; knob D is unused. CV on probability makes the
coin toss voltage-controlled, CV on frequency sweeps the clock by octaves (log taper). In external mode a clock
into the push gate in, or the pushbutton, tosses the coin (or audio in 1). Pulse A on the push gate
out (and the LED blinks red with it), pulse A and B on audio out L and R; the state is lost (no CV output).
Platform OWL1 (D1): the Faust build is 54036 bytes (11.2K under 64K), the heap 168 bytes.

### Genius

Encoder 1 on probability and encoder 2 on trigmode at load; frequency by encoder select. CV A in goes to
frequency and CV B in to probability, the first two names in alphabetical order (D11). In external mode a
clock into trigger in A, or button A, tosses the coin; trigger in B and button B are unused. Pulse A on trigger
out A, pulse B on trigger out B, the state on CV A out: the Genius gives every output a jack. Measured on the
Genius (v22.4.0, block 128, cycle 9 with the button): 3% CPU (Faust), 2% (Gen).

### Witch

Knobs 1-3 with attenuverted CV on probability, trigmode and frequency; knobs 4 and 5 unused. Pulse A on gate
out 1, pulse B on gate out 2 and on the button 2 LED, the state on CV out 1. In external mode button 1 tosses
the coin by hand; a clock goes to audio in 1 (the Witch firmware reads no gate input). Buttons 2-4 are unused.

### Magus

probability on port 1 (encoder 1 at load), trigmode on port 2 (encoder 1, select) and frequency on port 3
(encoder 2 at load), each with 0-10 V CV. The state is port 6, a 0-10 V output, and its LED shows it. The pulses
are on the audio outputs only. The Magus has no buttons or gate inputs: in external mode the trigger is audio
in 1 only.

### Lich

As the Modular: probability, trigmode and frequency on knobs A-C with CV, and in external mode a clock into
gate in 1, or button 1, tosses the coin (gate in 2 and button 2 unused). Pulse A on the gate out, pulse B on
the button 2 LED and audio out R, the state on CV out 1.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| probability | A | Knob + CV A | Encoder 1 (at load), CV B in | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| trigmode | B | Knob + CV B | Encoder 2 (at load) | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| frequency | C | Knob + CV C | Encoder (select), CV A in | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| state> | F | none (no CV out) | CV A out | CV out 1 | Port 6 (output) | CV out 1 |
| gate1> | PUSH | Push gate out + LED | Trigger out A | Gate out 1 | none (no gate out; pulse A on audio out L) | Gate out |
| gate2> | B2 | none (pulse B on audio out R) | Trigger out B | Button 2 LED | none (no gate out; pulse B on audio out R) | Button 2 LED |
| gate2f> | B6 | none (pulse B on audio out R) | none (on trigger out B) | Gate out 2 | none (no gate out; pulse B on audio out R) | none (on the button 2 LED) |
| ButtonA | B1 | Pushbutton + push gate in | Button A + trigger in A | Button 1 | none (no buttons; audio in 1 only) | Button 1 + gate in 1 |

The rows state> to gate2f> are the routed outputs (D49, D54): an output parameter or a gate output, and the
jack it drives on each device. The last row is the button that triggers in external mode (issue a13e3dbd), and
the controls that set it.

## Adaptations

- 1 in / 3 out to 2 / 2 (G1, D50, routing D49): pulse A on out L and PUSH, pulse B on out R, B2 and B6, the state
  on output parameter F. B6 (`BUTTON_F`, the Witch's gate out 2) is added by D54.
- trigmode, a menu the port compares with 0.5, is stepped (D39): two halves of the knob, `menu2` on the Faust
  route and `GEN_SCALE_INT, 2` on the Gen route (`tools/native/check-steps.py bernoulli-gate`: 2048 positions
  each, the default exact; `--ranges`: probability and frequency reach the Faust range on the Gen route).
- frequency (0.1..100 Hz) has the D4 log taper. Ids in the port's order, which is already by importance (D3).
- The external trigger (issue a13e3dbd, cycle 9; proposed as a decision): a rising edge of audio in 1 through
  0.1 (`in1 > 0.1` after `in1' <= 0.1`) ORed with a rising edge of the button `ButtonA` (`BUTTON_A`), on both
  routes: `button("ButtonA [OWL:B1]")` on the Faust route, and on the Gen route a parameter `ButtonA` added
  to the export (MODEL_FIXES "gen", D47), which GenPatch maps to `BUTTON_A` by its name. The port's trigger,
  every falling sample or an upward zero crossing of in1, fires on about half the samples of an unpatched OWL
  audio input (its noise), twice per period of a clock (its rise and its fall) and on every sample of an
  AC-coupled gate's decay, so a device would toss the coin constantly; a 0..1 phasor still triggers once per
  cycle. The routes stay bit-exact natively, with the button too (`--set ButtonA=1`).

## Route

**Faust** (D55). The routes are bit-exact in float32 (`results/native.md`), cost 5.1 (Faust) and 5.3 (Gen)
ns/sample on the host and 3% and 2% CPU on the Genius (v22.4.0, block 128, `results/device-genius.md`). Both
fit every platform: Faust 54036 bytes on OWL1 and OWL2 and 52004 on OWL3, Gen 18716 and 19692 (limits 64K,
144K, 512K); the heap is under 300 bytes (`results/heap.md`). What decides is the gate outputs: the model's
pulses are one sample long, and the Gen route makes a gate of one block from them, 0.67 ms on the Modular, Magus
and Lich (block 32), shorter than many modules need to see a trigger; the Faust route holds each pulse 256
samples (5.3 ms) on every device, and pulses still come apart up to the clock's 100 Hz (480 samples). Settled
unless a device shows the hold too long for a fast external clock.
