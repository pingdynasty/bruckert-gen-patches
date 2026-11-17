# aether-particle: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A granular microsound cloud into a reverb (`gendsp/aether-particle.gendsp`, `dsp/aether-particle.dsp`). The
input, plus the cloud fed back through a tanh (`g_regen`), is written into a 20-second ring buffer per channel.
A clock of `g_density` Hz, jittered by a Gaussian (`g_std_density`), fires grains with probability `g_prob`;
each takes the first free of four voices, with a Gaussian length (`g_size` +- `g_std_size` ms), a read position
`g_pos` % of the buffer behind the write head (+- `g_std_pos`), a right-channel offset (`g_skew`) and, with
probability `g_crush`, a sample-and-hold of 2..81 samples (a bit-crushed grain). A voice reads at `g_pitch`
times the speed (negative: backwards; no interpolation) under a window that morphs from percussive (0) through
a smooth spline (0.5) to a trapezoid (1) (`g_window`). The cloud goes through a 10 ms predelay, two allpasses
and a 4x4 Hadamard feedback delay network (sizes `r_size`, sine-modulated by `r_speed` and `r_depth`, feedback
`r_decay` through a tanh, damping `r_absorb`), a tilt EQ (`r_tilt`), then the mixes (`g_mix` dry to grains,
`r_mix` to the reverb), `gainout`, a DC blocker and a tanh. For clouds of pitched or reversed fragments of what
was played seconds ago, sparse crackle at low density, smeared pads at high density with long grains, and
self-feeding textures with `g_regen` up. Found while porting: the two 20 s buffers are 2 x 3.84 MB, all but
350 KB of OWL2/OWL3's 8M (D40), and far over the Modular's 1M; `freeze` and `clear` do not hold or flush the
buffer at once (below).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| g_density | A | 0.001 .. 60 | Hz | 4 | log | the grain clock's rate (D4) |
| g_size | B | 2 .. 2000 | ms | 200 | linear | the grains' mean length (D19) |
| g_pos | C | 0 .. 100 | % | 10 | linear | how far behind the write head a grain starts, in percent of 20 s |
| g_pitch | D | -4 .. 4 | x | 1 | linear | the grains' playback speed: 1 as played, 2 an octave up, negative backwards, 0 frozen |
| g_mix | E | 0 .. 100 | % | 50 | linear | dry (0) to grains (100) |
| g_std_density | AA | 0 .. 100 | % | 20 | linear | the clock's Gaussian jitter |
| g_std_size | AB | 0 .. 1000 | ms | 50 | linear | the spread of the grain lengths |
| g_std_pos | AC | 0 .. 100 | % | 5 | linear | the spread of the start positions |
| g_window | AD | 0 .. 1 | | 0.5 | linear | the grain window: percussive (0), spline (0.5), trapezoid (1) |
| g_regen | AE | 0 .. 100 | % | 40 | linear | how much of the cloud is written back into the buffer |
| g_prob | AF | 0 .. 100 | % | 100 | linear | the chance that a clock tick fires a grain |
| r_mix | AG | 0 .. 100 | % | 40 | linear | the reverb's share of the output |
| freeze | AH | 0 .. 1 | | 0 | linear | over half: the input is no longer written (switch, compared with 0.5) |
| r_size | BA | 0.5 .. 100 | % | 50 | linear | the reverb's delay sizes (glided) |
| r_decay | BB | 0 .. 110 | % | 60 | linear | the reverb's feedback, through a tanh (over 100: it sustains) |
| r_tilt | BC | -1 .. 1 | | 0 | linear | the reverb's tilt: toward its low-pass, darker (-1), or its high-pass, thinner (+1) |
| r_speed | BD | 0.1 .. 10 | Hz | 1 | log | the reverb delays' modulation rate (D4) |
| g_crush | BE | 0 .. 100 | % | 30 | linear | the chance that a grain is sample-and-held (crushed) |
| r_absorb | BF | 0 .. 100 | % | 40 | linear | the reverb's damping |
| r_depth | BG | 0 .. 20 | | 2 | linear | the reverb delays' modulation depth (x 5 samples) |
| g_skew | BH | 0 .. 100 | % | 0 | linear | the right channel's read offset (cubic, up to 1 s): stereo width |
| clear | CA | 0 .. 1 | | 0 | linear | over half: no input and no regeneration (switch, compared with 0.5) |
| gainout | CB | -60 .. 12 | dB | 0 | linear | the level into the final tanh |

No menu: `freeze` and `clear` are compared with 0.5 on both routes, so a continuous knob is a switch at half its
travel and needs no stepped parameter (D39; `tools/native/check-steps.py aether-particle`: none). g_size spans
three decades but is a time, linear by D19, like g_std_size.

## Inputs and outputs

- Audio in 1, 2: left and right, each written into its own buffer; out 1, 2: left and right. 2 in / 2 out: no
  adaptation. The reverb takes the mono sum of the cloud.
- Level: -10.7 dBFS peak at the defaults (`results/native.md`); the final tanh bounds it at full scale.
- `freeze` and `clear` (gen~ quirks the port keeps): both write zeros at the write head instead of the input,
  `clear` also stops the regeneration. Neither holds nor empties the buffer at once: the grains go on reading
  what was written, and once the write head has moved `g_pos` % of 20 s on (2 s at the default), they read the
  zeros. A gate on a CV input that reaches either is a mute of the input, with a tail of `g_pos`.
- No CV or gate outputs.

## Devices

### Modular

Not offered on the Modular, as D45's models (proposed in this design; Adaptations). Each route fits OWL1's 64K
(Faust 33268 bytes at -Os, Gen 42236), but its heap is 8.0 MB on either route (`results/heap.md`: the two
20-second buffers, 2 x 3.84 MB), eight times the Modular's 1M of external RAM; the firmware's other heap
segments (64K of CCM RAM, the rest of the 80K patch RAM) are far smaller. A buffer short enough for 1M (about
2.5 s per channel) changes the model (`g_pos` is a percentage of the buffer), and it cannot be per platform: the
Gen export is used unchanged and the Faust source and options are the same for every platform (D45). Its rows in
the Modular table are listed with their defaults and "not on the Modular".

### Genius

Encoder 1 on g_density and encoder 2 on g_size at load; every other parameter by encoder select. CV A in and B
in go to clear and freeze, the first two names in alphabetical order (D11): a gate on either mutes the input
(above), which suits the cloud well, a gate on CV B freezing what it plays from; the assign page moves them to
g_density or g_pos for modulation. All 23 are reached, as the Genius reaches every registered parameter.

### Witch

Knobs 1-4 with attenuverted CV on g_density, g_size, g_pos and g_pitch, the four that shape the cloud, and knob 5
on g_mix. The other 18 stay at their defaults: a fixed reverb (40% mix, size 50, decay 60), 40% regeneration,
every grain fired, 30% crushed. The buttons, gates and CV outs are unused. The Witch firmware takes a patch's
values of `BA`..`BD` as the CV in 1-4 attenuations (`setAnalogValue`, `Witch/Src/Witch.cpp:127-138`), and both
routes send each parameter's default at load: the parameters on `BA`..`BD` (r_size, r_decay, r_tilt, r_speed)
were chosen for defaults at half travel (0.497, 0.545, 0.5, 0.5 of the range), so the CV inputs load at about
x0.5 instead of the firmware's x0.53 (`CV_ATTENUATION_DEFAULT` 2186/4096), not at zero (by the source; not
measured on a Witch).

### Magus

17 parameters on a port with CV and an encoder: encoder 1 the clock and the length, g_density on port 1 (at
load), g_size on port 2, g_std_density on port 9 and g_std_size on port 10 (select); encoder 2 where and how,
g_pos on port 3 (at load), g_pitch on port 4, g_std_pos on port 11 and g_window on port 12 (select); encoder 3
the amount, g_mix on port 5 (at load), g_regen on port 13 and g_prob on port 14 (select); encoder 4 the reverb's
share and freeze, r_mix on port 15 and freeze on port 16 (select; a gate on port 16 freezes, at over 5 V with the
encoder at zero); encoder L the reverb, r_size on port 17 (at load), r_decay on port 18, r_tilt on port 19 and
r_speed on port 20 (select). The six least needed, g_crush, r_absorb, r_depth, g_skew, clear and gainout
(`BE`..`BH`, `CA`, `CB`), have no port: on the Magus (OWL2, 40 parameters) encoder L reaches them by select (encoder
R), on a Magus3 (20 parameters, `A`..`BD`) they stay at their defaults. The 0-10 V CV moves each ported one up
from the encoder's setting.

### Lich

g_density, g_size, g_pos and g_pitch on the four knobs with CV; the rest at their defaults (g_mix 50). Buttons
and gates unused.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| g_density | A | none (default 4; not on the Modular) | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| g_size | B | none (default 200; not on the Modular) | Encoder 2 (at load) | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| g_pos | C | none (default 10; not on the Modular) | Encoder (select) | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| g_pitch | D | none (default 1; not on the Modular) | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| g_mix | E | none (default 50; not on the Modular) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 50) |
| g_std_density | AA | none (default 20; not on the Modular) | Encoder (select) | none (default 20) | Port 9 (encoder 1, select) | none (default 20) |
| g_std_size | AB | none (default 50; not on the Modular) | Encoder (select) | none (default 50) | Port 10 (encoder 1, select) | none (default 50) |
| g_std_pos | AC | none (default 5; not on the Modular) | Encoder (select) | none (default 5) | Port 11 (encoder 2, select) | none (default 5) |
| g_window | AD | none (default 0.5; not on the Modular) | Encoder (select) | none (default 0.5) | Port 12 (encoder 2, select) | none (default 0.5) |
| g_regen | AE | none (default 40; not on the Modular) | Encoder (select) | none (default 40) | Port 13 (encoder 3, select) | none (default 40) |
| g_prob | AF | none (default 100; not on the Modular) | Encoder (select) | none (default 100) | Port 14 (encoder 3, select) | none (default 100) |
| r_mix | AG | none (default 40; not on the Modular) | Encoder (select) | none (default 40) | Port 15 (encoder 4, select) | none (default 40) |
| freeze | AH | none (default 0; not on the Modular) | Encoder (select), CV B in | none (default 0) | Port 16 (encoder 4, select) | none (default 0) |
| r_size | BA | none (default 50; not on the Modular) | Encoder (select) | none (default 50) | Port 17 (encoder L at load) | none (default 50) |
| r_decay | BB | none (default 60; not on the Modular) | Encoder (select) | none (default 60) | Port 18 (encoder L, select) | none (default 60) |
| r_tilt | BC | none (default 0; not on the Modular) | Encoder (select) | none (default 0) | Port 19 (encoder L, select) | none (default 0) |
| r_speed | BD | none (default 1; not on the Modular) | Encoder (select) | none (default 1) | Port 20 (encoder L, select) | none (default 1) |
| g_crush | BE | none (default 30; not on the Modular) | Encoder (select) | none (default 30) | Encoder L (select) | none (default 30) |
| r_absorb | BF | none (default 40; not on the Modular) | Encoder (select) | none (default 40) | Encoder L (select) | none (default 40) |
| r_depth | BG | none (default 2; not on the Modular) | Encoder (select) | none (default 2) | Encoder L (select) | none (default 2) |
| g_skew | BH | none (default 0; not on the Modular) | Encoder (select) | none (default 0) | Encoder L (select) | none (default 0) |
| clear | CA | none (default 0; not on the Modular) | Encoder (select), CV A in | none (default 0) | Encoder L (select) | none (default 0) |
| gainout | CB | none (default 0; not on the Modular) | Encoder (select) | none (default 0) | Encoder L (select) | none (default 0) |

"Encoder L (select)" on the Magus: no port, reached by encoder L once encoder R selects it, on the Magus (OWL2)
only; on a Magus3 (20 parameters) these six stay at their defaults.

## Adaptations

- Ids by importance, per D3 (proposed with this design; `scripts/prepare-patch.py` MODEL_FIXES notes): g_density,
  g_size, g_pos, g_pitch, g_mix on `A`..`E` (the knobs of every panel); g_std_density, g_std_size, g_std_pos,
  g_window, g_regen, g_prob, r_mix, freeze on `AA`..`AH` (Magus ports 9-16, encoders 1-4); r_size, r_decay,
  r_tilt, r_speed on `BA`..`BD` (Magus ports 17-20 and the Witch's CV attenuations, so parameters whose default is
  at half travel); g_crush, r_absorb, r_depth, g_skew, clear, gainout on `BE`..`BH`, `CA`, `CB`, beyond the
  Magus3's 20. The declaration order had gainout, clear, freeze, g_mix, g_prob on `A`..`E`. Ranges and defaults
  are unchanged; the native renders (set by name) are unaffected.
- Log tapers on g_density and r_speed (D4); g_size and g_std_size linear (D19).
- The Faust grain buffers' static bound BUFMAX is 959999 (D31) and the Faust OWL builds take `-dlt 4096` (D40),
  so that both routes fit the 8M of OWL2/OWL3; the native render is bit-identical to the vendored port's.
- Not offered on the Modular (as D45; proposed with this design).
- The level is kept: -10.7 dBFS at the defaults, the final tanh bounds it.

## Route

**Gen** (proposed with this design). The routes agree to -82.9 dB re RMS at the defaults (max abs error 6.5e-6,
the same deterministic noise on both; `results/native.md`), so by D10's order the platform limits and the CPU
decide. Both fit OWL2 and OWL3 (Faust 76684 and 75292 bytes, Gen 42236 and 37876, against 144K and 512K; heap
8041780 and 8025940 bytes against 8388608) and neither fits the Modular's heap. The Gen route costs half as much,
on the host (59.3 against 117.4 ns/sample) and on the device: the Genius rows (`results/device-genius.md`,
Genius v22.4.0, OWL3, block 128, 40 s from RAM, 2026-11-17) give Gen 19 to 31% against Faust 51 to 61% (the CPU
moves as the voices fire at random). It is also the export itself. The OWL2 units (Witch, Magus, Lich at
168 MHz against the Genius's 480 MHz) are not measured: by clock alone the Gen route would take about 55 to 90%
there and the Faust route over 100%, so the Gen route is the only one that may run on OWL2, and an OWL2 device
row settles whether it does (at 85% `tools/owl-bench` unloads it).
