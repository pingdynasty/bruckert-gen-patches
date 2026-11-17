# volt-syphon: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A "starving battery" ring modulator (`gendsp/volt-syphon.gendsp`, `dsp/volt-syphon.dsp`). Two internal carriers,
a fixed sine (`freq_main`, at level `freq_main_amp`) and a sine whose pitch follows the loudness of audio in 1
between `freq_min` and `freq_max`, are crossfaded by `autofollow` and switched off while the input is silent.
Each channel's input envelope opens a gate (threshold `gate`, jittered by `instability` noise), sags (`sag`, a
tanh drop of the envelope), is smoothed (`tone`) and multiplies the carrier, into which `selfmod` mixes the input
itself. An envelope compressor with makeup (`compression`), `gainout` into a tanh, a DC blocker and the dry/wet
`mix` follow. For sputtering, voltage-starved ring modulation: tones that stutter and drop out with the input,
pitch that tracks the playing, broken-radio textures. Found while porting: nothing to fix; the output passes full
scale only through `gainout` (D43).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| freq_main | A | 20 .. 5000 | Hz | 800 | log | the fixed carrier's frequency |
| freq_main_amp | B | 0 .. 1 | | 0.05 | linear | the fixed carrier's level |
| autofollow | C | 0 .. 100 | % | 0 | linear | fixed carrier (0) to the input-following carrier (100) |
| sag | D | 0 .. 100 | % | 0 | linear | how far the envelope sags when the gate opens: the dying battery |
| mix | E | 0 .. 100 | % | 100 | linear | dry (0) to wet (100) |
| freq_min | AA | 20 .. 2000 | Hz | 80 | log | the following carrier's pitch at silence |
| freq_max | AB | 20 .. 5000 | Hz | 800 | log | the following carrier's pitch at full level |
| gate | AC | 0 .. 100 | % | 0 | linear | the gate threshold (0: open, and a larger output scale) |
| instability | AD | 0 .. 100 | % | 20 | linear | noise on the gate threshold |
| tone | AE | 0 .. 100 | % | 50 | linear | smoothing of the envelope |
| compression | AF | 0 .. 100 | % | 50 | linear | the envelope compressor, with makeup |
| selfmod | AG | 0 .. 100 | % | 0 | linear | the input mixed into the carrier |
| gainout | AH | -60 .. 12 | dB | 0 | linear | the level into the final tanh (D43) |
| rise | BE | 2 .. 2000 | ms | 2 | log | the envelope's rise time (D42) |
| fall | BF | 2 .. 2000 | ms | 500 | log | the envelope's fall time (D42) |
| gate_gainin | BG | 0 .. 15 | | 3 | linear | the input gain into the envelopes and the pitch follower |

freq_main, freq_min and freq_max have a log taper (D4): freq_main 800 Hz at 67% of the travel. rise and fall
also (D42): 20 ms at 33%, 200 ms at 67%, the default fall 500 ms at 80%.

## Inputs and outputs

- Audio in 1: the modulator (its envelope, and its loudness for the following carrier); in 2: the right channel,
  through its own envelope and selfmod. Out 1, 2: the modulated left and right, mixed with the dry input. 2 in /
  2 out: no adaptation. With nothing at in 1 the carrier is off.
- Level (D43): -9.1 dBFS at the defaults, and at most +0.02 dBFS with gainout at 0 dB (the fixed carrier at full
  level, compression 0, rise 2000 and fall 2 ms, freq_main 4000 Hz); +0.2 and +0.7 dBFS need gainout +12 dB at
  the extremes. The output is a tanh, then a DC blocker: only the blocker's overshoot passes full scale, and the
  OWL clips it there.
- No CV or gate outputs.

## Devices

### Modular

freq_main, freq_main_amp, autofollow and sag on knobs A-D with their CV: the carrier's pitch and level, the
blend to the following carrier, and the battery's sag. CV on freq_main is exponential (the log taper). mix
(100 %), the following carrier's range (80..800 Hz), the gate (open), the instability, tone, compression,
selfmod, gainout (0 dB) and the envelope stay at their defaults. Platform OWL1 (D1): the Faust build is 55268
bytes at -O3 (8.7K under 64K), and the heap a few hundred bytes.

### Genius

Encoder 1 on freq_main and encoder 2 on freq_main_amp at load; every other parameter by encoder select, gainout,
rise, fall and gate_gainin included. CV A in and B in go to autofollow and compression, the first two names in
alphabetical order (D11): CV sweeps between the two carriers, and squeezes the envelope.

### Witch

Knobs 1-4 with attenuverted CV on freq_main, freq_main_amp, autofollow and sag, and knob 5 on mix. The rest stay
at their defaults. The buttons, gates and CV outs are unused. rise, fall and gate_gainin are on `BE`..`BG`, not
`BA`..`BC`: the Witch firmware writes `PARAMETER_BA`..`BD` into the CV in 1-4 attenuations, and both routes send
every default at load, so rise (2 ms, 0% of its log travel) on `BA` set CV in 1's attenuation to 0 and left
freq_main with no CV (issue 7adb8c30, devices.md Witch; `scripts/check-design.py` checks every model).

### Magus

Thirteen parameters on a port with CV and an encoder: encoder 1 the carriers, freq_main on port 1 (at load),
freq_main_amp on port 2, freq_min on port 9 and freq_max on port 10 (select); encoder 2 the battery, autofollow
on port 3 (at load), sag on port 4, gate on port 11 and instability on port 12 (select); encoder 3 the envelope
and the blend, mix on port 5 (at load), tone on port 13 and compression on port 14 (select); encoder 4 the
output, selfmod on port 15 and gainout on port 16 (select). rise, fall and gate_gainin are on `BE`..`BG`, past
the Magus's 20 ports, so they stay at their defaults; ports 17-20 are unused. (They were on `BA`..`BC`, ports
17-19, until cycle 9: reachable there only by port CV and the top-left encoder's global select, which the
mapping did not list. They moved for the Witch, below and issue 7adb8c30.)

### Lich

As the Modular: freq_main, freq_main_amp, autofollow and sag on the four knobs with CV; the rest at their
defaults. Buttons and gates unused.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| freq_main | A | Knob + CV A | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| freq_main_amp | B | Knob + CV B | Encoder 2 (at load) | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| autofollow | C | Knob + CV C | Encoder (select), CV A in | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| sag | D | Knob + CV D | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| mix | E | none (default 100) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 100) |
| freq_min | AA | none (default 80) | Encoder (select) | none (default 80) | Port 9 (encoder 1, select) | none (default 80) |
| freq_max | AB | none (default 800) | Encoder (select) | none (default 800) | Port 10 (encoder 1, select) | none (default 800) |
| gate | AC | none (default 0) | Encoder (select) | none (default 0) | Port 11 (encoder 2, select) | none (default 0) |
| instability | AD | none (default 20) | Encoder (select) | none (default 20) | Port 12 (encoder 2, select) | none (default 20) |
| tone | AE | none (default 50) | Encoder (select) | none (default 50) | Port 13 (encoder 3, select) | none (default 50) |
| compression | AF | none (default 50) | Encoder (select), CV B in | none (default 50) | Port 14 (encoder 3, select) | none (default 50) |
| selfmod | AG | none (default 0) | Encoder (select) | none (default 0) | Port 15 (encoder 4, select) | none (default 0) |
| gainout | AH | none (default 0) | Encoder (select) | none (default 0) | Port 16 (encoder 4, select) | none (default 0) |
| rise | BE | none (default 2) | Encoder (select) | none (default 2) | none (default 2) | none (default 2) |
| fall | BF | none (default 500) | Encoder (select) | none (default 500) | none (default 500) | none (default 500) |
| gate_gainin | BG | none (default 3) | Encoder (select) | none (default 3) | none (default 3) | none (default 3) |

## Adaptations

- Ids by importance, per D3 (D42): autofollow C, sag D, mix E, then freq_min, freq_max, gate, instability, tone,
  compression, selfmod, gainout on AA..AH, rise, fall, gate_gainin on BE..BG (the declaration order had
  freq_min, freq_max, autofollow on C, D, E and mix, gate, sag on AA, AB, AC), on both routes. BE..BG and not
  BA..BC (their ids until cycle 9): on the Witch, BA..BD are the CV in 1-4 attenuations, which these defaults
  would set at load (issue 7adb8c30).
- A log taper on rise and fall (D42), besides the three frequencies (D4). Ranges and defaults unchanged.
- The level is kept (D43).

## Route

**Faust** (D44). The routes agree to -42.2 dB re RMS at the defaults (`results/native.md`), deterministic noise
(both routes in float32), and to -39 to -105 dB at the extreme settings checked for the level (D43). Both fit every platform (OWL1: Faust 55268 bytes at -O3, Gen 27164; heap a
few hundred bytes), and the Faust route is cheaper on the host (58.7 against 65.3 ns/sample), which decides it, as
for frost-machine (D37). Confirmed by the Genius rows (v22.4.0, OWL3, block 128, cycle 7):
Faust 16% against Gen 15%, not much cheaper (D44).
