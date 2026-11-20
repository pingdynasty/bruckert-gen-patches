# precision-svf-48db: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A stereo 48 dB/octave state-variable filter (`gendsp/precision-svf-48db.gendsp`, `dsp/precision-svf-48db.dsp`):
per channel, four cascaded 2-pole TPT SVF stages in a low-pass chain and four in a high-pass chain (Butterworth
damping, no resonance), crossfaded by `mode` from high-pass (0) to low-pass (1) with an equal-power morph in
between. Before the filter a `gain` into a tanh saturates the input; after it an AGC (`agc`) makes up the level
lost away from 1 kHz, a `drive` pushes an asymmetric tanh, and the wet signal is clipped at +-0.97. An
equal-power `mix` blends dry and wet, and a DC blocker ends the chain. `width` spreads the left and right cutoffs
by up to +-12%, and every parameter glides by a one-pole of `smooth` ms (the cutoff in log). A very steep,
clean-to-gritty filter for mixing and sound design: brick-wall low or high cuts, band-limited drive, and a stereo
spread. Found while porting: the gendsp's header comment documents other parameters (cutoff, resonance, a 0..3
mode with band-pass and notch, slope_db) than its code has; the code is what both routes implement.

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| frequency | A | 20 .. 20000 | Hz | 1000 | log | the cutoff of both chains |
| mode | B | 0 .. 1 | | 1 | linear | high-pass (0) to low-pass (1), an equal-power morph |
| mix | C | 0 .. 1 | | 1 | linear | dry (0) to wet (1), equal power |
| gain | D | 0 .. 24 | dB | 0 | linear | input gain into the tanh before the filter |
| drive | E | 0 .. 24 | dB | 0 | linear | gain into the asymmetric tanh after the filter |
| width | AA | 0 .. 1 | | 0 | linear | left/right cutoff spread, up to +-12% |
| agc | AB | 0 .. 1 | | 0.5 | linear | level make-up away from 1 kHz, by octaves from it |
| smooth | AC | 0 .. 1000 | ms | 50 | linear | glide time of every parameter |

frequency's log taper (D4, D14) puts the default 1000 Hz at 57% of the travel, about an octave every tenth.

## Inputs and outputs

- Audio in 1, 2: left and right; out 1, 2: filtered left and right. 2 in / 2 out: no adaptation.
- No CV or gate outputs.

## Devices

### Modular

frequency, mode, mix and gain on knobs A-D with their CV: a voltage-controlled 48 dB filter that morphs from
high-pass to low-pass, with a wet/dry and an input saturation. drive (0 dB), width (0), agc (0.5) and smooth
(50 ms) stay at their defaults: the post-filter drive and the stereo spread are lost, the rest are set-and-forget.
Platform OWL1 (D1): only the Gen route fits (26532 bytes; the Faust route overflows 64K, Route).

### Genius

Encoder 1 on frequency and encoder 2 on mode at load, the two controls that shape the filter; every other
parameter is reached by encoder select. CV A in and B in go to agc and drive, the first two names in
alphabetical order (D11): CV on drive is useful (voltage-controlled grit); CV on agc is not, and a player will
want to reassign CV A to frequency on the assign page.

### Witch

Knobs 1-4 with attenuverted CV on frequency, mode, mix and gain, and knob 5 on drive: both saturations at hand.
width, agc and smooth stay at their defaults. The buttons, gates and CV outs are unused.

### Magus

Every parameter on a port with CV and an encoder: frequency on port 1 (encoder 1 at load), mode on port 2
(encoder 1, select), mix on port 3 (encoder 2 at load), gain on port 4 (encoder 2, select), drive on port 5
(encoder 3 at load), width on port 9 and agc on port 10 (encoder 1, select), smooth on port 11 (encoder 2,
select). The 0-10 V CV is unipolar: on mode it morphs from the encoder's setting towards low-pass.

### Lich

As the Modular: frequency, mode, mix and gain on the four knobs with CV; drive, width, agc and smooth at their
defaults. Buttons and gates unused.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| frequency | A | Knob + CV A | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| mode | B | Knob + CV B | Encoder 2 (at load) | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| mix | C | Knob + CV C | Encoder (select) | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| gain | D | Knob + CV D | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| drive | E | none (default 0) | Encoder (select), CV B in | Knob 5 | Port 5 (encoder 3 at load) | none (default 0) |
| width | AA | none (default 0) | Encoder (select) | none (default 0) | Port 9 (encoder 1, select) | none (default 0) |
| agc | AB | none (default 0.5) | Encoder (select), CV A in | none (default 0.5) | Port 10 (encoder 1, select) | none (default 0.5) |
| smooth | AC | none (default 50) | Encoder (select) | none (default 50) | Port 11 (encoder 2, select) | none (default 50) |

## Adaptations

- Ids per D3: width, agc and smooth on AA, AB, AC instead of the F, G, H the port's declaration order gave
  them (F and G are the Witch's and Lich's CV outputs), on both routes (D15). A..E keep the declaration order,
  which is already the order of importance.
- frequency has a log taper on both routes: `[scale:log]` on the Faust widget, `GEN_SCALE_LOG` in
  `gen/GenParameterMap.h` (D4, D14). Range and default unchanged.

## Route

**Gen** (D15, D18). The routes agree to -90.5 dB re RMS (`results/native.md`), so either is faithful; the
platform limit decides. The Faust route's OWL1 build fails to link for the Modular (`PATCHRAM` overflowed by 3128
bytes at -O3; its OWL2 `patch.bin` is 67420 bytes), while the Gen route is 26532 bytes on OWL1. (At -Os, D23,
the Faust route fits OWL1 too: 25892 bytes, 2026-11-20; the other reasons below keep Gen.) The Gen route is also
the cheaper one on the host (68.4 ns/sample against 86.0). Not provisional: a device measurement could only
confirm it.
