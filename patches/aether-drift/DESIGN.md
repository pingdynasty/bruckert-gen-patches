# aether-drift: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A parallel cloud echo and reverb (`gendsp/aether-drift.gendsp`, `dsp/aether-drift.dsp`). A stereo delay of up to
2 s (`del_time`, glided, with one-pole damping and a DC blocker in its feedback) and an allpass reverb run side by
side: the dry mono sum and part of the echoes (`del_to_rev`) go through eight fixed allpasses into a
cross-coupled "cloud" tank of allpass pairs (`rev_diff`), damped (`rev_damp`) and sine-modulated (`rev_mod`)
delays, whose feedback is `rev_size`. Echoes (`del_vol`) and reverb (`rev_vol`) are summed, mixed with the dry
signal (`mix`), gained (`gainout`), soft-clipped by tanh and DC-blocked. For ambient washes, long drifting
echoes into a diffuse tail, and self-oscillating clouds at full feedback. Found while porting: the Faust delay
was sized for 192 kHz (D31); the 2-second stereo delay alone is 1 MB, so the model is not offered on the
Modular (D45); the modulation only shortens the tank delays (a gen~ quirk the port keeps).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| mix | A | 0 .. 100 | % | 50 | linear | dry (0) to effect (100) |
| del_time | B | 0 .. 100 | % | 40 | linear | the delay time, in percent of 2 s, glided (D19) |
| del_fb | C | 0 .. 100 | % | 60 | linear | the echoes' feedback (100: endless, self-sustaining) |
| rev_size | D | 0 .. 99 | % | 85 | linear | the tank's feedback: the length of the tail |
| rev_mod | E | 0 .. 100 | % | 40 | linear | the tank's modulation depth: the drift |
| del_damp | AA | 0 .. 100 | % | 30 | linear | one-pole damping of the echoes |
| del_to_rev | AB | 0 .. 100 | % | 50 | linear | how much of the echoes feeds the reverb |
| del_vol | AC | -60 .. 6 | dB | -6 | linear | the echoes' level |
| rev_vol | AD | -60 .. 6 | dB | -6 | linear | the reverb's level |
| rev_diff | AE | 0 .. 100 | % | 85 | linear | the tank's allpass diffusion |
| rev_damp | AF | 0 .. 100 | % | 40 | linear | the tank's damping |
| gainout | AG | -60 .. 12 | dB | 0 | linear | the level into the final tanh (D43) |

No Hz parameter and no menu: every taper is linear (D4, D19 for del_time).

## Inputs and outputs

- Audio in 1, 2: left and right; out 1, 2: dry/effect left and right. 2 in / 2 out: no adaptation. The reverb
  takes the mono sum; the right echo is 5 samples longer.
- Level (D43): -0.2 dBFS at the defaults. The output is tanh-shaped, then DC-blocked, so it passes full scale only
  when the tanh saturates and the DC blocker overshoots: with mix toward 100 and a full tail (del_fb 90..100,
  rev_size 99) it peaks at +3.3 dBFS, at most +5.3 (del_fb 100, del_time 0); at mix 50 within about 1 dB of full
  scale (+1.1 dBFS at del_fb 100, rev_size 99). At maximum gains (gainout +12, del_vol and rev_vol +6): +4.4 dBFS
  with del_fb 100, del_damp 0 and rev_size 0 (the port's check), +5.2 with the rest at the defaults, +5.7 with mix
  100, del_fb 100, del_time 0 and rev_size 99 as well (cycle 7, both routes alike). The OWL clips that overshoot
  at full scale.
- No CV or gate outputs.

## Devices

### Modular

Not offered on the Modular (D45). The 2-second stereo delay is 2 x 512 KB on either route (genlib rounds
2 x 96000 samples up to 131072 floats each), 1.23 MB (Faust) and 1.28 MB (Gen) of heap in all, against OWL1's 1M
of external RAM; the firmware's other heap segments (64K of CCM RAM, the rest of the 80K patch RAM) are too small
for one of those delays, and a shorter OWL1 delay cannot be per platform without changing the OWL2/OWL3 builds.
Its rows in the Modular table are listed with their defaults and "not on the Modular".

### Genius

Encoder 1 on mix and encoder 2 on del_time at load; every other parameter by encoder select, gainout included.
CV A in and B in go to del_damp and del_fb, the first two names in alphabetical order (D11): CV on the
feedback swells and cuts the echoes, CV on the damping darkens them.

### Witch

Knobs 1-4 with attenuverted CV on mix, del_time, del_fb and rev_size, and knob 5 on rev_mod (the drift). The
damping, the routing to the reverb, the two levels, the diffusion and gainout stay at their defaults. The buttons,
gates and CV outs are unused.

### Magus

Every parameter on a port with CV and an encoder: encoder 1 the echo, mix on port 1 (at load), del_time on port
2, del_damp on port 9 and del_to_rev on port 10 (select); encoder 2 the feedback, the tail and the levels, del_fb
on port 3 (at load), rev_size on port 4, del_vol on port 11 and rev_vol on port 12 (select); encoder 3 the
cloud's texture, rev_mod on port 5 (at load), rev_diff on port 13 and rev_damp on port 14 (select); encoder 4 the
output, gainout on port 15 (select). The 0-10 V CV moves each one up from the encoder's setting.

### Lich

mix, del_time, del_fb and rev_size on the four knobs with CV; the rest at their defaults. Buttons and gates
unused.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| mix | A | none (default 50; not on the Modular, D45) | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| del_time | B | none (default 40; not on the Modular, D45) | Encoder 2 (at load) | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| del_fb | C | none (default 60; not on the Modular, D45) | Encoder (select), CV B in | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| rev_size | D | none (default 85; not on the Modular, D45) | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| rev_mod | E | none (default 40; not on the Modular, D45) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 40) |
| del_damp | AA | none (default 30; not on the Modular, D45) | Encoder (select), CV A in | none (default 30) | Port 9 (encoder 1, select) | none (default 30) |
| del_to_rev | AB | none (default 50; not on the Modular, D45) | Encoder (select) | none (default 50) | Port 10 (encoder 1, select) | none (default 50) |
| del_vol | AC | none (default -6; not on the Modular, D45) | Encoder (select) | none (default -6) | Port 11 (encoder 2, select) | none (default -6) |
| rev_vol | AD | none (default -6; not on the Modular, D45) | Encoder (select) | none (default -6) | Port 12 (encoder 2, select) | none (default -6) |
| rev_diff | AE | none (default 85; not on the Modular, D45) | Encoder (select) | none (default 85) | Port 13 (encoder 3, select) | none (default 85) |
| rev_damp | AF | none (default 40; not on the Modular, D45) | Encoder (select) | none (default 40) | Port 14 (encoder 3, select) | none (default 40) |
| gainout | AG | none (default 0; not on the Modular, D45) | Encoder (select) | none (default 0) | Port 15 (encoder 4, select) | none (default 0) |

## Adaptations

- Ids by importance, per D3 (D42): del_time B, del_fb C, rev_size D, rev_mod E, then del_damp, del_to_rev,
  del_vol, rev_vol, rev_diff, rev_damp, gainout on AA..AG (the declaration order had gainout, del_vol, del_time,
  del_fb on B..E and rev_size, rev_mod on AD, AG), on both routes.
- The level is kept (D43). Every taper linear (D19 for del_time).
- The Faust delay's static bound is DMAX 65534 (D31, by prepare-batch4), bit-identical to the vendored port.
- Not offered on the Modular (D45).

## Route

**Gen** (D44). The routes agree to -106 dB re RMS on the impulse and burst renders (`results/native.md`). The
sweep diverges from 2.27 s (+5.4 dB re RMS from there, both routes at the same peak and RMS): a float32
difference flips the fractional read index of a modulated tank delay by one sample and the tank keeps the
difference; with rev_mod 0 the sweep agrees at -103 dB, and at the levels and feedback extremes with rev_size 0
at -97 dB. That does not matter (D44): it is single precision in a modulated feedback loop, as sature-delay's
glide is (D28), not a port difference, and it changes the fine structure of a diffuse tail, not its level or
colour. With agreement equal, both fit OWL2 and OWL3 (Faust 62500 and 61100 bytes, Gen 26700 and 25884; heap 1.2
and 1.3 MB against 8M) and neither the Modular (D45), so CPU decides, on the device as measured (D10): the Genius
rows (v22.4.0, OWL3, block 128, cycle 7) give Gen 18% against Faust 23%, though the Faust route is a little
cheaper on the host (55.6 against 57.9 ns/sample). The Gen route is also the export itself.
