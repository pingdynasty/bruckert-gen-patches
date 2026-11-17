# zdf-diode-ladder: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A stereo TB-303 style diode ladder low-pass (`gendsp/zdf-diode-ladder.gendsp`, `dsp/zdf-diode-ladder.dsp`): per
channel a 4-pole zero-delay-feedback ladder with unequal stage gains (G, 0.9 G, 0.8 G, 0.7 G), a tanh input
drive, a tanh in the feedback and a ~40 Hz high-pass on the output. An envelope follower on the louder input
(1.5 ms attack, 55 ms release) sweeps the cutoff by up to +-5 octaves (`env_mod`) and adds an accent: a cutoff
punch, more resonance and more drive. Resonance goes up to self-oscillation (k up to 4.9). A filter for bass
lines and drums, squelchy at high resonance and env_mod.

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| cutoff | A | 20 .. 20000 | Hz | 1200 | log | the ladder's cutoff, before the envelope |
| resonance | B | 0 .. 1.2 | | 0.75 | linear | feedback, k = 4.2 x resonance; self-oscillates near the top |
| drive | C | 0 .. 100 | % | 20 | linear | input gain into the tanh, 1 + 0.08 x drive |
| env_mod | D | -100 .. 100 | % | 0 | linear | envelope sweep of the cutoff, up to +-5 octaves |
| accent | E | 0 .. 100 | % | 0 | linear | envelope-driven cutoff punch and resonance, and static extra drive |

With the log taper, the default 1200 Hz sits at 59% of the knob's travel instead of 6%, and each tenth of the
travel is about an octave (D8).

## Inputs and outputs

- Audio in 1, 2: the left and right signals; the envelope follows the louder of the two.
- Out 1, 2: the filtered left and right signals.
- 2 in / 2 out: no adaptation. A mono source on in 1 gives a filtered out 1 only; out 2 follows in 2.
- No CV or gate outputs. There is no envelope trigger input: the envelope follows the audio.

## Devices

### Modular

Four knobs with CV: cutoff, resonance, drive, env_mod. accent (E) has no control and stays at 0, so the accent
character is lost; env_mod still gives the envelope sweep. CV on cutoff makes it a voltage-controlled filter,
and with the log taper the CV spans the audio range evenly (not 1 V/octave tracking: the CV scaling of the
Modular is not in the sources). Platform OWL1 (D1): the Gen build is 22K, well under 64K.

### Genius

Encoder 1 and 2 select cutoff and resonance at load, the two hands-on filter controls. drive, env_mod and
accent are reached by encoder select. CV A in and B in go to accent and cutoff, the first two names in
alphabetical order (D11): CV B in on cutoff is the useful one; CV A in on accent gives a voltage-controlled
accent amount. The screen shows the selected values.

### Witch

Knobs 1-4 with attenuverted CV on cutoff, resonance, drive, env_mod, and knob 5 on accent: every parameter has
a knob, the four main ones CV. The Witch's default CV attenuation (1 V/octave over 5 V, devices.md) does not make
the cutoff track 1 V/octave: the knob is log over 10 octaves, not calibrated. Buttons, gates and CV outs are
unused. The best fit of the five for this model.

### Magus

Every parameter on a port with CV and an encoder: cutoff on port 1 (encoder 1 at load), resonance on port 2
(encoder 1, select), drive on port 3 (encoder 2 at load), env_mod on port 4 (encoder 2, select), accent on port 5
(encoder 3 at load). The 0-10 V CV is unipolar: it raises the cutoff from the knob setting, and env_mod from its
setting towards +100%.

### Lich

As the Modular: cutoff, resonance, drive and env_mod on the four knobs with CV; accent stays at 0. Buttons and
gates unused.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| cutoff | A | Knob + CV A | Encoder 1 (at load), CV B in | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| resonance | B | Knob + CV B | Encoder 2 (at load) | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| drive | C | Knob + CV C | Encoder (select) | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| env_mod | D | Knob + CV D | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| accent | E | none (default 0) | Encoder (select), CV A in | Knob 5 | Port 5 (encoder 3 at load) | none (default 0) |

## Adaptations

- cutoff has a log taper on both routes: `[scale:log]` on the Faust widget, `GEN_SCALE_LOG` in
  `gen/GenParameterMap.h`, both added to OwlProgram for this (D4, D8). The range and default are unchanged.
- Ids as the port declares them: the declaration order is already the order of importance.

## Route

**Gen, provisional** (D10). The Faust route is not finite in single precision (genops.lib's `keep()`, issue
28ffba43, fixed by the cycle 2 task keep-batch1), so there is no agreement or Faust CPU figure to compare yet.
The Gen route renders finite and not silent at 54.5 ns/sample on the host, and its OWL2 build is 22.5K against
the Faust route's 59K, the safer fit for the Modular's 64K. Revisit when the Faust row is re-run: if it agrees
with Gen and costs much less on the device, choose Faust.
