# poisson-cloud: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A stochastic pulse-burst generator, Poisson or Geiger style (`gendsp/poisson-cloud.gendsp`,
`dsp/poisson-cloud.dsp`). A start trigger launches a burst of `occurrences` pulses; each inter-pulse interval
lasts `interval` ms, scaled towards an exponential (Poisson) inter-arrival time by `jitter`, and each pulse is
high for the first `width` of its interval. At the end of the burst it stops, or starts again when `loop` is on;
a stop trigger ends it at once. Regular at jitter 0, a Geiger counter's crackle at 1: for clocking, ratchets,
and clouds of triggers. The source has two inputs (start, stop) and three outputs (the pulses, a counter, the
activity); on OWL the pulses and the activity are the audio outputs, and all three also gate or CV outputs
(G1, D51). Found while porting: the gen~ export clamped `occurrences` to [1, 1] (it declares a minimum and no
maximum), so on the OWL Gen route every burst was one pulse; the export is edited to the Faust port's 1..1000
(D53, issue 98e8d8b8).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| interval | A | 1 .. 30000 | ms | 250 | log | the mean time between pulses |
| jitter | B | 0 .. 1 | | 0 | linear | regular (0) to Poisson (1): each interval scaled by mix(1, -log(r), jitter) |
| occurrences | C | 1 .. 1000 | | 16 | log | the pulses in a burst |
| loop | D | 0 .. 1 | | 0 | int | at the end of a burst, stop (lower half) or start again (upper half), D39 |
| width | E | 0.01 .. 0.99 | | 0.5 | linear | the duty cycle of each pulse, a share of its interval |

interval and occurrences have log tapers (D51, D53): 250 ms at 54% of the travel, 16 pulses at 40%.

## Inputs and outputs

- Audio in 1: the start trigger (above 0.1; while it stays high the burst restarts at every sample). Audio in 2:
  the stop trigger (above 0.1). Nothing runs until a start: with no input the model is silent, so on every
  device a trigger has to be patched into audio in 1 (with loop on, one start runs forever). The devices' gate
  inputs reach a patch as buttons, which this model does not read.
- Out 1 (left): the pulses, 0 or 1, sample-exact. Out 2 (right): the activity, 1 while a burst runs.
- The counter (port out 2, 1..occurrences) is output parameter F as count / occurrences, `count>`, the burst's
  progress 0..1; the activity is also output parameter G, `active>` (D51): CV out 1 and 2 on the Witch and Lich,
  CV A out and CV B out on the Genius (its first two output parameters), ports 6 and 7 on the Magus. The Modular
  has no CV output: the counter is lost there, the activity is on audio out R.
- The pulses are also on the gate output PUSH: the Modular's push gate out and LED, the Genius's trigger out A,
  the Witch's gate out 1, the Lich's gate out. The Magus has no gate output (the pulses are on audio out L).
- The gates and CVs differ by route (D49). On the Gen route (chosen) the gate is high for every block that holds
  a pulse sample, so it follows the pulse's width to the block (0.67 ms at block 32, 2.7 ms at 128), and F and
  G are block means. On the Faust route each pulse is held 256 samples more (5.3 ms), and F and G are the
  block's last sample.

## Devices

### Modular

interval, jitter, occurrences and loop on knobs A-D with their CV: the rate (CV by octaves, log taper), the
Poisson character, the burst length and one-shot or looping. width stays at 0.5. A start trigger into audio in
1 (and a stop into audio in 2) runs it; the pulses come out on the push gate out (the LED blinks) and audio out
L, the activity on audio out R. The counter is lost. Platform OWL1 (D1): the Gen build is 19324 bytes, the heap
312 bytes.

### Genius

Encoder 1 on interval and encoder 2 on jitter at load, with CV A in on interval and CV B in on jitter (the first
two names in alphabetical order, D11; they are also the first two ids); occurrences, loop and width by encoder
select. The pulses on trigger out A, the burst's progress on CV A out and the activity on CV B out. Measured on
the Genius (v22.4.0, block 128): 2% CPU (Gen), 3% (Faust).

### Witch

Knobs 1-4 with attenuverted CV on interval, jitter, occurrences and loop, knob 5 on width: every parameter on a
knob. The pulses on gate out 1, the progress on CV out 1 and the activity on CV out 2. The buttons are not
used.

### Magus

interval on port 1 (encoder 1 at load), jitter on port 2 (encoder 1, select), occurrences on port 3 (encoder 2
at load), loop on port 4 (encoder 2, select), width on port 5 (encoder 3 at load), each with 0-10 V CV. The
progress and the activity are ports 6 and 7, 0-10 V outputs with their LEDs. Encoder 4 selects port 7 at load,
an output here, so it has nothing to adjust.

### Lich

As the Modular: interval, jitter, occurrences and loop on the four knobs with CV, width at 0.5. The pulses on
the gate out, the progress on CV out 1 and the activity on CV out 2.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| interval | A | Knob + CV A | Encoder 1 (at load), CV A in | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| jitter | B | Knob + CV B | Encoder 2 (at load), CV B in | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| occurrences | C | Knob + CV C | Encoder (select) | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| loop | D | Knob + CV D | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| width | E | none (default 0.5) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 0.5) |
| count> | F | none (no CV out) | CV A out | CV out 1 | Port 6 (output) | CV out 1 |
| active> | G | none (no CV out; activity on audio out R) | CV B out | CV out 2 | Port 7 (output) | CV out 2 |
| gate1> | PUSH | Push gate out + LED | Trigger out A | Gate out 1 | none (no gate out; pulses on audio out L) | Gate out |

The last three rows are the routed outputs (D49, D54): an output parameter or a gate output, and the jack it
drives on each device.

## Adaptations

- 2 in / 3 out to 2 / 2 (G1, D51, routing D49): the pulses on out L and PUSH, the activity on out R and G, the
  counter on F divided by occurrences. The start and stop triggers stay the audio inputs.
- occurrences: the Gen export is edited by hand (MODEL_FIXES "gen", D47) to clamp it to 1..1000, the Faust
  port's range, instead of [1, 1] (D53, issue 98e8d8b8); `tools/native/check-steps.py poisson-cloud --ranges`
  checks that every parameter reaches the Faust range and taper on the Gen route. occurrences has a log taper
  (D53), interval too (D51).
- loop is stepped (D39): two halves of the knob, `menu2` / `GEN_SCALE_INT, 2` (check-steps: 2048 positions each).
- Ids by importance (D55): interval A, jitter B, occurrences C, loop D, width E, so the four-knob devices play
  the rate, the randomness, the burst and the loop.

## Route

**Gen** (D55). With occurrences fixed the routes are bit-exact in float32 (`results/native.md`, rendered on
both patched sources) and cost 5.0 (Gen) against 9.8 (Faust) ns/sample on the host, 2% and 3% CPU on the Genius
(v22.4.0, block 128, `results/device-genius.md`). Both fit every platform: Gen 19324 bytes on OWL1 and OWL2 and
20236 on OWL3, Faust 55964 and 54188 (limits 64K, 144K, 512K); the heap is 312 and 152 bytes. What decides is
the gate output: the pulses have a width, which the Gen route's gate follows block by block, while the Faust
route's 256-sample hold adds 5.3 ms to every pulse and merges pulses less than about 11 ms apart (interval 10
ms, width 0.5: 240 samples high and 240 low become one gate); for a slow burst the two are alike. Settled.
