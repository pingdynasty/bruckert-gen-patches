# pulsar-synth: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

Pulsar synthesis after Curtis Roads (`gendsp/pulsar-synth.gendsp`, `dsp/pulsar-synth.dsp`), a sound source. A
phasor at the pulsar rate `f0` (0.1 to 500 Hz: from a rhythm of clicks to a pitch) starts a period; the first
`duty_ratio` of each period holds a pulsaret, a waveform at the formant frequency `formant_f` (`wave_shape`:
sine, triangle, chirp or harmonics) under a window (`win_type`: rectangle, Hann, Gaussian or exponential decay),
and the rest of the period is silence. At each new period a noise draw decides whether the pulsar sounds
(`masking`, the probability of a silent period) and the pulse alternates left and right by `pan_spread`. The
result is a formant-rich buzz whose pitch is f0 and whose vowel is the formant, breaking into stochastic rhythms
as masking rises or f0 falls below 20 Hz. Found while porting: the "reset / sync" input (in1 above 0.5) does not
reset the phase; it redraws the mask and flips the pan at every sample it is high. The formant input (in2) is
added in Hz, so an audio signal of +-1 moves the formant by +-1 Hz only. Both menus are compared to integers by
the program, which an OWL parameter never gives exactly (D26).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| f0 | A | 0.1 .. 500 | Hz | 25 | log | the pulsar rate: rhythm below about 20 Hz, pitch above |
| formant_f | B | 20 .. 8000 | Hz | 650 | log | the pulsaret's frequency: the formant, the vowel |
| duty_ratio | C | 0.01 .. 1 | | 0.3 | linear | the part of each period the pulsaret fills: short is bright and clicky |
| masking | D | 0 .. 1 | | 0 | linear | the probability that a period is silent: stochastic rhythm |
| wave_shape | E | 0 .. 3 | | 0 | int | the pulsaret's waveform: sine, triangle, chirp, harmonics (four equal segments, D26) |
| win_type | AA | 0 .. 3 | | 1 | int | the pulsaret's window: rectangle, Hann, Gaussian, exponential decay (four segments, D26) |
| pan_spread | AB | 0 .. 1 | | 0.5 | linear | how far the pulses alternate left and right |

f0 and formant_f span more than two decades and have a log taper on both routes (D4, by
`scripts/prepare-patch.py`): 25 Hz at 65% of f0's travel, 650 Hz at 58% of formant_f's.

## Inputs and outputs

- Audio in 1: a trigger (above 0.5): redraws the mask and flips the pan while high, without resetting the phase.
  The audio inputs pass a gate's DC on the Genius and the Modular (DC coupled; not stated
  for the others: devices.md, Voltages). Audio in 2: added to formant_f in
  Hz, so +-1 Hz at full scale: in practice no effect. Out 1, 2: the pulsars, panned left and right. 2 in /
  2 out: no adaptation.
- No CV or gate outputs.

## Devices

### Modular

f0, formant_f, duty_ratio and masking on knobs A-D with their CV: pitch or rhythm, vowel, brightness and the
stochastic density, all four good under CV (a sequenced f0, a swept formant, an envelope on masking). wave_shape
stays on sine, win_type on Hann and pan_spread at 0.5: the waveform and window choices are lost, both menus
that suit set-and-forget better than a CV. Platform OWL1 (D1): the Faust build is 54476 bytes, under 64K.

### Genius

Encoder 1 on f0 and encoder 2 on formant_f at load, the two that play it; the rest by encoder select, the
encoders stepping the menus. CV A in and B in go to duty_ratio and f0, the first two names in alphabetical order
(D11): CV on f0 is the one a player wants, and duty_ratio a good second; kept.

### Witch

Knobs 1-4 with attenuverted CV on f0, formant_f, duty_ratio and masking, and knob 5 on wave_shape, in four
segments of its travel. win_type stays on Hann and pan_spread at 0.5. Buttons, gates and CV outs unused.

### Magus

Every parameter on a port with CV and an encoder: f0 on port 1 (encoder 1 at load), formant_f on port 2
(encoder 1, select), duty_ratio on port 3 (encoder 2 at load), masking on port 4 (encoder 2, select),
wave_shape on port 5 (encoder 3 at load), win_type on port 9 and pan_spread on port 10 (encoder 1, select). The
0-10 V CV is unipolar: on a menu it steps up from the encoder's choice.

### Lich

As the Modular: f0, formant_f, duty_ratio and masking on the four knobs with CV; wave_shape, win_type and
pan_spread at their defaults. Buttons and gates unused.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| f0 | A | Knob + CV A | Encoder 1 (at load), CV B in | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| formant_f | B | Knob + CV B | Encoder 2 (at load) | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| duty_ratio | C | Knob + CV C | Encoder (select), CV A in | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| masking | D | Knob + CV D | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| wave_shape | E | none (default 0) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 0) |
| win_type | AA | none (default 1) | Encoder (select) | none (default 1) | Port 9 (encoder 1, select) | none (default 1) |
| pan_spread | AB | none (default 0.5) | Encoder (select) | none (default 0.5) | Port 10 (encoder 1, select) | none (default 0.5) |

## Adaptations

- Ids by importance, per D3 (D25): masking on D, wave_shape on E, win_type on AA (the port declared wave_shape,
  win_type, masking on D, E and AA, by `scripts/prepare-patch.py`), on both routes.
- wave_shape and win_type in four equal segments of their travel on the Faust route (`menu4`, D26): the program
  compares them to 0, 1 and 2, and an OWL parameter (n/4096 of the range) never gives an exact 1 or 2, so
  without it nearly every knob position chose the last entry and the default Hann window loaded as exponential
  decay (1365/4096 x 3 = 0.99976). An integer value stays itself, so the native renders are unchanged. On the
  Gen route, the same four segments by OwlProgram's stepped Gen parameter (`GEN_SCALE_INT, 4` in
  `gen/GenParameterMap.h`, `"scale": "int", "steps": 4` in `params.json`, the taper `int` above; issue
  0b92aa72, cycle 6): `tools/native/check-steps.py` runs the Gen build's own GenPatch natively and finds each
  entry on 1024 of the 4096 knob positions, at the same positions as `menu4`, and both defaults (sine, Hann)
  exact.
- f0 and formant_f log (D4). Ranges and defaults unchanged.

## Route

**Faust** (D26, D29). The routes agree to -43.9 dB re RMS at the defaults (`results/native.md`). At other menu
settings they agree less (rectangle window +10 dB, chirp -1.6 dB): those are the waveforms with hard edges,
where single precision moves an edge by a sample; a double-precision render of the Faust program differs from
each float32 route by as much (max 0.86) as the two differ from each other, and faust-gen-patches reports -239 dB in double.
The Gen route is smaller (27420 bytes on OWL1 against 54476) and cheaper on the host (9.3 against 15.1
ns/sample; Faust computes every waveform and window where gen~ runs only the branch taken), but its menus do
not work on a device (D26) without an OwlProgram change, while the Faust route's do, and both fit every
platform. The Genius rows (task genius-web) measure the cost on the device; only if the Faust route is too dear
there, or OwlProgram's Gen route learns stepped parameters, revisit. Cycle 6: it has (`GEN_SCALE_INT`, issue
0b92aa72), and the Gen route's menus now select the same entries as the Faust route's; the choice is not
revisited here.
