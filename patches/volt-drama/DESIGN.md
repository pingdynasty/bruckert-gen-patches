# volt-drama: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A high-grit distortion with a Moog-style ladder in an evolving drone delay (`gendsp/volt-drama.gendsp`,
`dsp/volt-drama.dsp`). Each channel adds a two-tap delay to the input (the main tap at `time`, the right one
`spread` later, and a "ghost" tap at 0.618 of the time, mixed in when the feedback is low), shapes it with a blend
of two waveshapers (`shape`: a warm polynomial at 0, a Tarrabia diode clipper at 1, driven by `drive`), blocks DC,
and filters it with four one-pole low-passes (`cutoff`). The filtered signal, tanh-saturated and scaled by
`feedback` squared (ducked to 20 % while the input is loud), is written back into the delay, so the repeats are
distorted and filtered again each time. A four-voice unison of short modulated delays widens the result
(`uni_mix`, `uni_detune`, `uni_width`); then the dry/wet `mix_global`, `gainout` into a final tanh, and a DC
blocker. time, spread, uni_detune and feedback glide. For distorted drones, feedback textures and dirty
filtered echoes. Found while porting: the Faust delays were twice the size they need (D31); the output passes
0 dBFS only when gainout drives the final tanh (D35).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| drive | A | 0 .. 1 | | 0.3 | linear | the waveshapers' drive (x 8) |
| cutoff | B | 50 .. 20000 | Hz | 20000 | log | the ladder's cutoff (four one-pole stages), in the loop |
| feedback | C | 0 .. 1 | | 0.4 | linear | the repeats (squared x 1.15, saturated); low values bring in the ghost tap |
| time | D | 1 .. 1000 | ms | 250 | linear | the delay time, glided (D19: delay times stay linear) |
| mix_global | E | 0 .. 100 | % | 50 | linear | dry (0) to wet (100) |
| shape | AA | 0 .. 1 | | 0.5 | linear | warm polynomial (0) to diode clipper (1), a crossfade |
| gainout | AB | -60 .. 12 | dB | 0 | linear | the output level into the final tanh (D35) |
| spread | AC | 0 .. 50 | ms | 10 | linear | the right channel's extra delay |
| uni_mix | AD | 0 .. 100 | % | 50 | linear | the unison's share of the wet signal |
| uni_detune | AE | 0 .. 100 | % | 30 | linear | the unison voices' modulation depth (up to 20 ms) |
| uni_width | AF | 0 .. 100 | % | 100 | linear | the unison's stereo width |

cutoff has a log taper (D4): 1000 Hz at mid-travel, the default 20000 Hz (open) at the top. time and spread are
delay times: linear (D19).

## Inputs and outputs

- Audio in 1, 2: left and right; out 1, 2: dry/wet left and right. 2 in / 2 out: no adaptation. The feedback
  ducking follows the mean of the two inputs.
- Level: -5.6 dBFS at the defaults, and under full scale at every setting checked with gainout at its default
  0 dB (at most -0.1 dBFS, at mix_global 100 with feedback and drive at 1); gainout above about +9 dB passes
  0 dBFS (D35).
- No CV or gate outputs.

## Devices

### Modular

drive, cutoff, feedback and time on knobs A-D with their CV: the grit, the ladder, the repeats and their time.
CV on cutoff sweeps the filter inside the loop, CV on time bends the repeats through the glide. mix_global (50 %),
shape (0.5), gainout (0 dB), spread (10 ms) and the unison (50 %, 30 %, 100 %) stay at their defaults: an even
blend, a level that never clips (D35). Platform OWL1 (D1): the Gen build is 29548 bytes, about 576 KB of heap
against 1M.

### Genius

Encoder 1 on drive and encoder 2 on cutoff at load; every other parameter by encoder select, gainout included.
CV A in and B in go to cutoff and drive, the first two names in alphabetical order (D11), which are also the two
encoders at load: the best pair for CV in this model.

### Witch

Knobs 1-4 with attenuverted CV on drive, cutoff, feedback and time, and knob 5 on mix_global. shape, gainout,
spread and the unison stay at their defaults. The buttons, gates and CV outs are unused.

### Magus

Every parameter on a port with CV and an encoder, in three blocks (D32): encoder 1 the tone and level, drive on
port 1 (at load), cutoff on port 2, shape on port 9 and gainout on port 10 (select); encoder 2 the delay, feedback
on port 3 (at load), time on port 4, spread on port 11 and uni_mix on port 12 (select); encoder 3 the blend and
the unison, mix_global on port 5 (at load), uni_detune on port 13 and uni_width on port 14 (select). The 0-10 V
CV moves each one up from the encoder's setting.

### Lich

As the Modular: drive, cutoff, feedback and time on the four knobs with CV; mix_global, shape, gainout, spread
and the unison at their defaults. Buttons and gates unused.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| drive | A | Knob + CV A | Encoder 1 (at load), CV B in | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| cutoff | B | Knob + CV B | Encoder 2 (at load), CV A in | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| feedback | C | Knob + CV C | Encoder (select) | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| time | D | Knob + CV D | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| mix_global | E | none (default 50) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 50) |
| shape | AA | none (default 0.5) | Encoder (select) | none (default 0.5) | Port 9 (encoder 1, select) | none (default 0.5) |
| gainout | AB | none (default 0) | Encoder (select) | none (default 0) | Port 10 (encoder 1, select) | none (default 0) |
| spread | AC | none (default 10) | Encoder (select) | none (default 10) | Port 11 (encoder 2, select) | none (default 10) |
| uni_mix | AD | none (default 50) | Encoder (select) | none (default 50) | Port 12 (encoder 2, select) | none (default 50) |
| uni_detune | AE | none (default 30) | Encoder (select) | none (default 30) | Port 13 (encoder 3, select) | none (default 30) |
| uni_width | AF | none (default 100) | Encoder (select) | none (default 100) | Port 14 (encoder 3, select) | none (default 100) |

## Adaptations

- Ids by importance, per D3 (D32): cutoff on B, time on D, mix_global on E, then shape, gainout, spread, uni_mix,
  uni_detune, uni_width on AA..AF (the declaration order had shape on B, spread on E and cutoff, mix_global,
  gainout on AA, AB, AC), on both routes.
- The level is kept (D35). Tapers: cutoff log (D4), the rest linear (D19 for time and spread).
- The Faust route's main delays are bounded at DBUF 32766 (D31, by prepare-batch3), bit-identical; it is not the
  chosen route.

## Route

**Gen** (D37). The routes agree to -46.0 dB re RMS at the defaults (`results/native.md`); at the extremes
(feedback 1, drive 1, time 1 ms) they diverge, as the saturated loop amplifies float32 differences on either
route (D35). The Faust build sits at the Modular's limit (OWL1 62332 bytes, 3.2K under 64K), as erbeverb-clone's
did (D10); the Gen build is 29548 bytes and cheaper on the host (61.9 against 68.9 ns/sample). Heap: Faust 528 KB,
Gen about 576 KB, both under 1M. The Genius rows of batch 3 (task genius-web) can confirm it.
