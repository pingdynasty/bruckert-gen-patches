# erbeverb-clone: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A reverb in the spirit of the Make Noise / Tom Erbe Erbe-Verb (`gendsp/erbeverb-clone.gendsp`,
`dsp/erbeverb-clone.dsp`): the mono sum of the inputs goes through a predelay and two allpasses into a 4x4
feedback delay network (delays of 1531 to 4453 samples times `size`, sine-modulated by `speed` and `depth`), mixed
by a normalised Hadamard matrix, damped by one-pole low-passes (`absorb`), fed back through a tanh (`decay`, 100%
is unity, up to 110% for a self-sustaining, saturating tail) and DC-blocked. The stereo wet signal goes through a
tilt EQ and a dry/wet mix. Large, dark-to-bright spaces, with a modulated, chorused tail; past 100% decay it
grows into drones.

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| size | A | 0.5 .. 100 | % | 50 | linear | the delay lengths: room size |
| decay | B | 0 .. 110 | % | 60 | linear | feedback; 100% is unity, above sustains and saturates |
| absorb | C | 0 .. 100 | % | 40 | linear | damping of the high frequencies in the loop |
| tilt | AC | -1 .. 1 | | 0 | linear | tilt EQ on the wet signal: dark below 0, bright above |
| predelay | E | 0 .. 100 | ms | 10 | linear | delay before the reverb |
| speed | AA | 0.1 .. 10 | Hz | 1 | log | rate of the delay modulation |
| depth | AB | 0 .. 20 | | 2 | linear | depth of the delay modulation (+-5 x depth samples) |
| mix_rev | D | 0 .. 100 | % | 50 | linear | dry/wet mix (gen's `mix_rev`, shown as "mix" in Max) |

The table is in the port's declaration order (`params.json`); the ids give the order of importance (D9).

## Inputs and outputs

- Audio in 1, 2: summed to mono into the reverb; the dry path is stereo.
- Out 1, 2: the dry/wet mix, left and right (wet L = (r1 + r3)/2, R = (r2 + r4)/2), through a tanh.
- 2 in / 2 out: no adaptation. No CV or gate outputs.

## Devices

### Modular

Four knobs with CV: size, decay, absorb and mix. That is the core of a reverb; predelay, tilt and the
modulation stay at their defaults (10 ms, flat, 1 Hz at depth 2), a fixed light chorus. With mix on a knob the
Modular can be used in a send or inline. Platform OWL1 (D1): the Gen build is 25K, under 64K (the Faust build,
61K, would be at the limit).

### Genius

Encoders 1 and 2 select size and decay at load. Every other parameter is reached by encoder select, eight in
all: playable, but slower to reach than knobs. CV A in and B in go to absorb and decay (the first two names in
alphabetical order, D11): CV on decay, the most expressive, is there at load.

### Witch

Knobs 1-4 with attenuverted CV: size, decay, absorb, mix; knob 5: predelay. The modulation and tilt stay at
their defaults (they are on AA..AC, which the Witch has no knob for). Because no input parameter is on F or G
(D3), CV outs 1 and 2 are left alone. Buttons and gates unused. The most immediate of the five.

### Magus

All eight on ports with CV: size port 1 (encoder 1 at load), decay port 2 (encoder 1, select), absorb port 3
(encoder 2 at load), mix port 4 (encoder 2, select), predelay port 5 (encoder 3 at load), speed port 9 (encoder 1,
select), depth port 10 (encoder 1, select), tilt port 11 (encoder 2, select). The only device with every parameter
under CV, including the modulation. Tilt's CV is unipolar (0-10 V): it brightens from the encoder value.

### Lich

As the Modular: size, decay, absorb and mix on the four knobs with CV; the rest at defaults.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| size | A | Knob + CV A | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| decay | B | Knob + CV B | Encoder 2 (at load), CV B in | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| absorb | C | Knob + CV C | Encoder (select), CV A in | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| tilt | AC | none (default 0) | Encoder (select) | none (default 0) | Port 11 (encoder 2, select) | none (default 0) |
| predelay | E | none (default 10) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 10) |
| speed | AA | none (default 1) | Encoder (select) | none (default 1) | Port 9 (encoder 1, select) | none (default 1) |
| depth | AB | none (default 2) | Encoder (select) | none (default 2) | Port 10 (encoder 1, select) | none (default 2) |
| mix_rev | D | Knob + CV D | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |

## Adaptations

- Ids by importance: mix_rev on D (a reverb on four knobs needs its mix), predelay on E; speed, depth and tilt on
  AA, AB and AC instead of F, G and H, so that the Witch's and Lich's CV outputs are not driven by input
  parameters (D3, D9).
- speed has a log taper on both routes (`[scale:log]`, `GEN_SCALE_LOG`): 1 Hz at mid-travel (D4, D9).
- Ranges and defaults unchanged.

## Route

**Gen** (D10). The routes agree to -51 dB re RMS (`results/native.md`: the Faust port is close but not
bit-exact) and cost the same on the host (51.1 and 52.3 ns/sample). The Gen build is much smaller: 25K on
OWL2 against 61K for Faust, which leaves the Faust build a few kilobytes under the Modular's 64K. The export is
also the reference the port is measured against. Revisit if the device benchmarks show a large CPU difference.
