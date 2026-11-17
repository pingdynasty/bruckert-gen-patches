# waveguide-string: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A four-voice plucked and struck string, an extended Karplus-Strong (`gendsp/waveguide-string.gendsp`,
`dsp/waveguide-string.dsp`). An exciter (a decaying noise burst started by a trigger, plus audio in 1 itself)
goes through a pick-position comb (a cubic-interpolated delay at `pick_pos` of the period, wobbling +-5 % with two
slow LFOs), then into four detuned waveguide loops. Each loop is a delay of one period, a first-order allpass
(`stiffness`, the inharmonicity of a stiff string), a one-pole low-pass (`damping`), the loop gain that gives the
T60 `decay_time`, and a tanh bridge saturation (`nl_bridge`). `detune` spreads the four voices from a slight
chorus to 2.5 octaves apart. The voices are panned to two outputs, through a tanh, and mixed with the dry
input. A string synthesizer you play by sending it hits: drums, clicks, envelopes or gates into audio in 1, and
a pitch offset into audio in 2. Found while porting: the port's delays were sized for 96 kHz (8 MB on the Faust
route, D31), and every string frequency is clamped to 10 Hz or more, so a string delay is never read more than
4798 samples back, while both routes allocate a 2-second ring per string (D36).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| freq | A | 20 .. 2000 | Hz | 110 | log | the pitch of the string (audio in 2 adds to it, in Hz) |
| detune | B | 0 .. 100 | % | 5 | linear | the four voices' spread: a fine detune up to 4.5 Hz plus up to 2.5 octaves apart |
| decay_time | C | 0.1 .. 20 | s | 3.5 | log | the ring time (T60) of every voice |
| damping | D | 0 .. 1 | | 0.3 | linear | the loop's low-pass: bright (0) to dull (1) |
| stiffness | E | 0 .. 1 | | 0.15 | linear | the allpass dispersion: a stiffer, more bell-like, less harmonic string |
| pick_pos | AA | 0.01 .. 0.99 | | 0.22 | linear | where the string is picked, as a fraction of the period (a comb on the excitation) |
| strike_res | AB | 0 .. 1 | | 0.5 | linear | the noise burst's length, 0.5 to 8 ms: a hard click to a soft strike |
| nl_bridge | AC | 0 .. 1 | | 0.25 | linear | the drive of the bridge saturation in each loop |
| trig | AD | 0 .. 1 | | 0 | linear | a strike: while above 0 the burst restarts every sample (a held, bowed-like noise) |
| mix_pct | AE | 0 .. 100 | % | 100 | linear | dry (0) to string (100) |

freq has a log taper (D4): 110 Hz at 37% of the travel. decay_time has one too (D33): 3.5 s at 67%, 1 s at
43%. trig is a 0/1 parameter compared with `> 0` (a threshold, issue 0b92aa72, D37): every value above the bottom
holds it.

## Inputs and outputs

- Audio in 1: the excitation. A rise above 0.1 starts a burst (a trigger or gate edge, a drum hit), and the
  signal itself is fed to the strings at half level (an envelope or a sound to resonate). Audio in 2: a pitch
  offset in Hz added to freq (not V/oct; the result is clamped to 10 Hz .. 0.45 x SR).
- Out 1, 2: the strings, left and right (the four voices panned), mixed with in 1 dry: both outputs carry in 1 as
  their dry part, as in gen~, never in 2 (the pitch input). 2 in / 2 out: no adaptation.
- No CV or gate outputs. The strike comes in on audio in 1, so a device's gate inputs (buttons) are not used.

## Devices

### Modular

Not offered on the Modular (D36, issue 10d9e002). The chosen Gen route allocates about 2 MB of string delays against the
Modular's 1M of external RAM, and either route is expected over the OWL1 CPU budget (the STM32F405 at 168 MHz):
a Faust build with a tighter bound would fit the RAM (about 160 KB) and the 64K at -Os, but not, by estimate, the
CPU. The Modular table lists every parameter as not on the Modular. If it were: freq, detune, decay_time and
damping on the four knobs, the strike on audio in 1, as on the Lich.

### Genius

Encoder 1 on freq and encoder 2 on detune at load; every other parameter by encoder select, trig included
(turning it up from 0 holds the strike, back to 0 releases it). CV A in and B in go to damping and decay_time, the
first two names in alphabetical order (D11): a voltage on the brightness and the ring time, both useful under an
envelope; reassign CV A to freq for a voltage-controlled pitch. The strike comes in on audio in 1: the trigger
inputs drive buttons, which the model has none of.

### Witch

Knobs 1-4 with attenuverted CV on freq, detune, decay_time and damping, knob 5 on stiffness. pick_pos (0.22),
strike_res (0.5), nl_bridge (0.25), trig (0) and mix_pct (100, strings only) stay at their defaults. The strike
comes in on audio in 1; the buttons, gate outs and CV outs are unused.

### Magus

Every parameter on a port with CV and an encoder: freq on port 1 (encoder 1 at load), detune on port 2 (encoder 1,
select), decay_time on port 3 (encoder 2 at load), damping on port 4 (encoder 2, select), stiffness on port 5
(encoder 3 at load), pick_pos on port 9 and strike_res on port 10 (encoder 1, select), nl_bridge on port 11 and
trig on port 12 (encoder 2, select), mix_pct on port 13 (encoder 3, select). A gate on port 12 holds the strike
while high; with nothing patched, an ADC offset above 0 on that port would hold it too (trig is compared with
`> 0`), so check it at 0 V if the strings drone without input.

### Lich

As the Modular would have it: freq, detune, decay_time and damping on the four knobs with CV; stiffness,
pick_pos, strike_res, nl_bridge, trig and mix_pct at their defaults. The strike comes in on audio in 1: the gate
inputs drive buttons, which the model has none of. Buttons, gate out and CV outs unused.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| freq | A | none (default 110; not on the Modular, D36) | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| detune | B | none (default 5; not on the Modular, D36) | Encoder 2 (at load) | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| decay_time | C | none (default 3.5; not on the Modular, D36) | Encoder (select), CV B in | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| damping | D | none (default 0.3; not on the Modular, D36) | Encoder (select), CV A in | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| stiffness | E | none (default 0.15; not on the Modular, D36) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 0.15) |
| pick_pos | AA | none (default 0.22; not on the Modular, D36) | Encoder (select) | none (default 0.22) | Port 9 (encoder 1, select) | none (default 0.22) |
| strike_res | AB | none (default 0.5; not on the Modular, D36) | Encoder (select) | none (default 0.5) | Port 10 (encoder 1, select) | none (default 0.5) |
| nl_bridge | AC | none (default 0.25; not on the Modular, D36) | Encoder (select) | none (default 0.25) | Port 11 (encoder 2, select) | none (default 0.25) |
| trig | AD | none (default 0; not on the Modular, D36) | Encoder (select) | none (default 0) | Port 12 (encoder 2, select) | none (default 0) |
| mix_pct | AE | none (default 100; not on the Modular, D36) | Encoder (select) | none (default 100) | Port 13 (encoder 3, select) | none (default 100) |

## Adaptations

- Ids in declaration order, already by importance (D32, D3): no change from `scripts/prepare-patch.py`.
- decay_time has a log taper on both routes (D33); freq a log taper (D4). Ranges and defaults unchanged.
- The Faust route's MAXD is 65534, sized for the OWL's 48 kHz (D31, by prepare-batch3), bit-identical to the
  port's 192000. It could be 2399 for the same output (D36); not done, as the Faust route is not chosen.
- Not built for the Modular (D36).

## Route

**Gen** (D37). The routes agree to -15.7 dB re RMS on the impulse render (`results/native.md`): one transient at
sample 430, the first round trip of the 110 Hz loop (436 samples), max abs error 4.1e-4 against a peak of 0.52
(-62 dB); the RMS error is -50 dB, and the burst and sweep renders agree to -63.6 and -70.8 dB. It is a float32
difference of the fractional delay at the first reflection, not of the port, and does not matter. With agreement
equal, Gen is smaller (OWL2 30044 against 64644 bytes) and cheaper on the host (75.2 against 104.2 ns/sample).
Both routes need about 2 MB of heap as prepared (8M on OWL2/OWL3). The Genius rows of batch 3 (task genius-web)
can confirm it.
