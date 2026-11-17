# cswitch-tremolo: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A trapezoidal tremolo and granular chopper on a stereo input (`gendsp/cswitch-tremolo.gendsp`,
`dsp/cswitch-tremolo.dsp`). A phase accumulator at `rate` cuts the audio into grains, each shaped by a
trapezoid (`pwm` the duty cycle, `slope` its fades in ms) and applied at `depth`. At every grain start three
noises are held: a jitter of the next grains' rate (`time_rand`), an equal-power pan position (`rand_pan`), and
the centre of a resonant band-pass between `min_freq` and `max_freq` (`q`), mixed in by `filter_depth`. Slow, it
is a tremolo with random pans; fast, a stuttering chopper with every grain a different colour. `reset` holds the
phase. The source has four outputs; on OWL the audio is the two audio outputs, the envelope a CV and the grain
start a trigger (G1, D52). Found while porting: the gen~ band-pass's gain is not normalized (+25.6 dB at 200 Hz,
q 10), so with the filter on the output peaks at +8.5 dBFS, which the codec clips; kept (D52).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| rate | A | 0.01 .. 500 | Hz | 10 | log | the grain rate |
| depth | B | 0 .. 1 | | 1 | linear | how far the envelope cuts the audio (0: no tremolo) |
| pwm | C | 0.01 .. 0.99 | | 0.5 | linear | the duty cycle of each grain |
| filter_depth | D | 0 .. 1 | | 1 | linear | the band-pass's share of the output (0: no filter) |
| slope | E | 0 .. 100 | ms | 2 | linear | the fade in and out of each grain (0: hard cuts) |
| time_rand | AA | 0 .. 1 | | 0 | linear | the random jitter of the grain rate, by 2^noise |
| rand_pan | AB | 0 .. 1 | | 1 | linear | the random pan of each grain |
| min_freq | AC | 20 .. 20000 | Hz | 200 | log | the lowest band-pass centre |
| max_freq | AD | 20 .. 20000 | Hz | 4000 | log | the highest band-pass centre |
| q | AE | 0.1 .. 50 | | 10 | linear | the band-pass's resonance |
| reset | AF | 0 .. 1 | | 0 | int | holds the phase at its first step (upper half of the knob), D39 |

rate, min_freq and max_freq have the D4 log taper: 10 Hz at 64% of the travel; 200 and 4000 Hz at 33% and 77%.

## Inputs and outputs

- Audio in 1, 2: the stereo input (left, right). Out 1, 2 (left, right): the processed audio.
- The trapezoidal envelope (port out 4, 0..1) is output parameter F, `env>` (D52): CV out 1 on the Witch and
  Lich, CV A out on the Genius (its first output parameter), port 6 on the Magus; it can drive another module in
  time with the grains. The Modular has no CV output: the envelope is lost there.
- The grain start impulse (port out 3) is on the gate output PUSH: the Modular's push gate out and LED, the
  Genius's trigger out A, the Witch's gate out 1, the Lich's gate out (none on the Magus). While reset is on
  every sample is a grain start and the gate stays high.
- The trigger differs by route (D49): on the Faust route (chosen) each grain start is held 256 samples (5.3 ms);
  on the Gen route it is one block (0.67 ms at block 32). The envelope is the block's last sample on Faust, its
  mean on Gen.

## Devices

### Modular

rate, depth, pwm and filter_depth on knobs A-D with CV: the speed, the amount, the grain length and how much
of the random band-pass is heard (fully on by default, as the source). slope (2 ms), time_rand (0), rand_pan
(1), the filter's range and q, and reset stay at their defaults. The grain starts on the push gate out. Platform
OWL1 (D1): the Faust build is 57652 bytes (6.3K under 64K), the heap 236 bytes.

### Genius

Encoder 1 on rate and encoder 2 on depth at load, every other parameter by encoder select. CV A in goes to
depth and CV B in to filter_depth, the first two names in alphabetical order (D11): CV over the amount and the
filter; reassign CV A to rate on the assign page for CV over the speed. The grain start on trigger out A, the
envelope on CV A out. Measured on the Genius (v22.4.0, block 128): 7% CPU on both routes.

### Witch

Knobs 1-4 with attenuverted CV on rate, depth, pwm and filter_depth, knob 5 on slope. The grain start on gate
out 1, the envelope on CV out 1. The randomness and the filter's range stay at their defaults.

### Magus

Every parameter on a port with CV and an encoder: encoder 1 the time (rate on port 1 at load, depth on port 2,
time_rand on port 9, rand_pan on port 10); encoder 2 the grain and the filter's range (pwm on port 3 at load,
filter_depth on port 4, min_freq on port 11, max_freq on port 12); encoder 3 the shape (slope on port 5 at load,
q on port 13, reset on port 14). The envelope is port 6, a 0-10 V output with its LED.

### Lich

As the Modular: rate, depth, pwm and filter_depth on the four knobs with CV. The grain start on the gate out,
the envelope on CV out 1.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| rate | A | Knob + CV A | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| depth | B | Knob + CV B | Encoder 2 (at load), CV A in | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| pwm | C | Knob + CV C | Encoder (select) | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| filter_depth | D | Knob + CV D | Encoder (select), CV B in | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| slope | E | none (default 2) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 2) |
| time_rand | AA | none (default 0) | Encoder (select) | none (default 0) | Port 9 (encoder 1, select) | none (default 0) |
| rand_pan | AB | none (default 1) | Encoder (select) | none (default 1) | Port 10 (encoder 1, select) | none (default 1) |
| min_freq | AC | none (default 200) | Encoder (select) | none (default 200) | Port 11 (encoder 2, select) | none (default 200) |
| max_freq | AD | none (default 4000) | Encoder (select) | none (default 4000) | Port 12 (encoder 2, select) | none (default 4000) |
| q | AE | none (default 10) | Encoder (select) | none (default 10) | Port 13 (encoder 3, select) | none (default 10) |
| reset | AF | none (default 0) | Encoder (select) | none (default 0) | Port 14 (encoder 3, select) | none (default 0) |
| env> | F | none (no CV out) | CV A out | CV out 1 | Port 6 (output) | CV out 1 |
| gate3> | PUSH | Push gate out + LED | Trigger out A | Gate out 1 | none (no gate out) | Gate out |

The last two rows are the routed outputs (D49, D54): an output parameter or a gate output, and the jack it
drives on each device.

## Adaptations

- 2 in / 4 out to 2 / 2 (G1, D52, routing D49): the audio on out L and R, the envelope on output parameter F,
  the grain start on PUSH. The resonator's gain is kept (D52).
- reset, compared with 0 by the port, is stepped (D39): two halves of the knob, `menu2` / `GEN_SCALE_INT, 2`, so
  the lower half is off (`tools/native/check-steps.py cswitch-tremolo`: 2048 positions each; `--ranges`: every
  other parameter reaches the Faust range and taper on the Gen route).
- Ids by importance (D55): rate, depth, pwm, filter_depth, slope on A..E, then time_rand, rand_pan, min_freq,
  max_freq, q, reset on AA..AF (the port's order put time_rand on B and filter_depth on AB).

## Route

**Faust** (D55). The routes agree within 0.000345 (-54.2 dB re RMS, single precision through the resonator;
`results/native.md`) and cost 17.0 (Faust) against 23.2 (Gen) ns/sample on the host, 7% CPU each on the Genius
(v22.4.0, block 128, `results/device-genius.md`). Both fit every platform: Faust 57652 bytes on OWL1 and OWL2
and 53956 on OWL3, Gen 24516 and 24852 (limits 64K, 144K, 512K); the heap is 236 and 620 bytes. What decides
is the grain start trigger: a one-sample impulse, which the Faust route holds 5.3 ms and the Gen route turns
into one block, 0.67 ms on the 32-sample devices (as bernoulli-gate); the Faust route is also the cheaper on
the host. Settled; the Gen route would only be reconsidered if the OWL1 build outgrew 64K.
