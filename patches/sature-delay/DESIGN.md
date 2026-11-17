# sature-delay: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A stereo character delay with two degradation engines in its feedback loop (`gendsp/sature-delay.gendsp`,
`dsp/sature-delay.dsp`). The delay time glides (a one-pole over 15000 samples) with a small noise jitter, so
moving `time` gives tape-like pitch bends. The repeats go through the engine `mode` selects, with `crush` as its
amount: digital (a bitcrusher from 24 down to 4.5 bits and a sample-rate reduction of up to 32 samples) or
battery (a dying 9 V supply: sag that follows the signal, asymmetric rails, a gate that sputters with crackle,
a low-pass closing as the supply sags, and a clock droop of the delay time). Then a tilt EQ (`tilt`, dark to
bright around `freq`), two allpasses per channel for diffusion (`diff`), a DC blocker, a tanh limiter and a
feedback AGC that holds high `fb` at the edge of self-oscillation; `pingpong` routes the mono sum through left
then right. `mix_bal` crossfades dry and wet. A lo-fi echo for dub, tape and broken-gear sounds. Found while
porting: the "40 Hz high-pass" is an FIR of gain 0.998, not a high-pass (kept as in gen~), and in single
precision the time glide stops short of its target (D28).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| time | A | 1 .. 2000 | ms | 250 | linear | the delay time, reached by a glide (D19: delay times stay linear) |
| fb | B | 0 .. 1.2 | | 0.5 | linear | feedback, held by the AGC above about 1 |
| crush | C | 0 .. 1 | | 0 | linear | the amount of the selected engine: bitcrush and rate reduction, or battery sag |
| mix_bal | D | 0 .. 1 | | 0.5 | linear | dry (0) to wet (1), linear |
| tilt | E | -1 .. 1 | | 0 | linear | the tilt EQ in the loop: dark (-1) to bright (+1) |
| mode | AA | 0 .. 1 | | 0 | linear | the engine: digital below 0.5, battery from 0.5 |
| freq | AB | 40 .. 15000 | Hz | 1000 | log | the tilt EQ's hinge frequency |
| diff | AC | 0 .. 1 | | 0 | linear | diffusion: the allpasses' amount, smearing the repeats |
| pingpong | AD | 0 .. 1 | | 0 | linear | straight stereo (0) to ping-pong (1) |

freq has a log taper (D4, by `scripts/prepare-patch.py`): 1000 Hz at 54% of the travel. mode is a two-way
switch on a continuous parameter: the program compares it with 0.5, so any knob position works.

## Inputs and outputs

- Audio in 1, 2: left and right; out 1, 2: dry/wet left and right. 2 in / 2 out: no adaptation. With
  pingpong, the input's mono sum feeds the left line only and the repeats alternate.
- No CV or gate outputs.

## Devices

### Modular

Not offered on the Modular (D44, issue 10d9e002). Its patch fits OWL1's 64K (the Gen build is 30020 bytes; the
Faust build fits only at -Os, 26100 bytes, D23), but its heap does not fit the Modular's RAM: the chosen Gen
route allocates two 2-second delays of 131072 floats (512 KB each after genlib's power-of-two rounding), 1.11 MB
in all, and the Faust route 4.3 MB, against OWL1's 1M of external RAM; the firmware's other heap segments (64K of
CCM RAM, the rest of the 80K patch RAM) cannot hold one of those delays. A shorter OWL1 delay would need the export
edited, which cannot be made per platform without changing the OWL2/OWL3 builds (D44). Its rows in the Modular
table are listed with their defaults and "not on the Modular". Had it fitted, the four knobs would have taken
time, fb, crush and mix_bal, the panel of the Lich below.

### Genius

Encoder 1 on time and encoder 2 on fb at load; every other parameter by encoder select, mode included (the
encoder flips it at mid-travel). CV A in and B in go to crush and diff, the first two names in alphabetical order
(D11): CV on crush is a good one (voltage-controlled grit); diff under CV less so, and a player may reassign CV B
to time.

### Witch

Knobs 1-4 with attenuverted CV on time, fb, crush and mix_bal, and knob 5 on tilt, the tone of the repeats.
mode stays digital, freq at 1 kHz, diff and pingpong at 0. The buttons, gates and CV outs are unused.

### Magus

Every parameter on a port with CV and an encoder: time on port 1 (encoder 1 at load), fb on port 2 (encoder 1,
select), crush on port 3 (encoder 2 at load), mix_bal on port 4 (encoder 2, select), tilt on port 5 (encoder 3
at load), mode on port 9 and freq on port 10 (encoder 1, select), diff on port 11 and pingpong on port 12
(encoder 2, select). A gate on port 9 switches the engine; the 0-10 V CV on tilt moves it one way from the
encoder's setting.

### Lich

time, fb, crush and mix_bal on the four knobs with CV: the echo, its repeats, the degradation and the blend. CV on
time bends the repeats (the glide makes it tape-like). tilt (0), mode (digital), freq (1 kHz), diff (0) and
pingpong (0) stay at their defaults: the battery engine, the tone and the stereo tricks are lost, so the Lich
plays it as a clean-to-bitcrushed delay. Buttons and gates unused.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| time | A | none (default 250; not on the Modular, D44) | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| fb | B | none (default 0.5; not on the Modular, D44) | Encoder 2 (at load) | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| crush | C | none (default 0; not on the Modular, D44) | Encoder (select), CV A in | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| mix_bal | D | none (default 0.5; not on the Modular, D44) | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| tilt | E | none (default 0; not on the Modular, D44) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 0) |
| mode | AA | none (default 0; not on the Modular, D44) | Encoder (select) | none (default 0) | Port 9 (encoder 1, select) | none (default 0) |
| freq | AB | none (default 1000; not on the Modular, D44) | Encoder (select) | none (default 1000) | Port 10 (encoder 1, select) | none (default 1000) |
| diff | AC | none (default 0; not on the Modular, D44) | Encoder (select), CV B in | none (default 0) | Port 11 (encoder 2, select) | none (default 0) |
| pingpong | AD | none (default 0; not on the Modular, D44) | Encoder (select) | none (default 0) | Port 12 (encoder 2, select) | none (default 0) |

## Adaptations

- Ids by importance, per D3 (D27): crush on C, mix_bal on D, tilt on E, then mode, freq, diff, pingpong on
  AA..AD (the port declared tilt, freq, diff on C, D, E and crush, mode, pingpong, mix_bal on AA..AD, by
  `scripts/prepare-patch.py`), on both routes. A delay without its mix on the four-knob Modular and Lich is not
  usable in a patch, and crush is the character the model is named for.
- time stays linear (D19), freq log (D4). Ranges and defaults unchanged.
- Not offered on the Modular (D44): the heap of either route is over OWL1's 1M.

## Route

**Gen** (D28, D29). The routes agree to only -10.2 dB re RMS (`results/native.md`), but that is single
precision, not a difference between the port and the export (D28): the time glide, a one-pole of 1/15000 in
float32, stops where its step falls under half a float step, 7.3 samples (0.15 ms) short of 250 ms and 59
samples (1.2 ms) short of 2 s, slightly differently on each route. A double-precision render of the Faust
program differs from each float32 route by more (max 0.47, at the top of the sweep) than the two float32 routes differ from each
other (max 0.0097), and faust-gen-patches reports -221 dB in double. The difference is a repeat 0.06% early,
not audible. With agreement equal, the platform limits decide: the Gen build fits the Modular's 64K at
OwlProgram's flags (30020 bytes on OWL1), the Faust build only at -Os (D23); the host CPU is the same (55.3
against 57.6 ns/sample). The Genius rows (task genius-web) can revisit it only if the Faust route is much
cheaper there. Neither route is offered on the Modular: both need more heap than its 1M (D44).
