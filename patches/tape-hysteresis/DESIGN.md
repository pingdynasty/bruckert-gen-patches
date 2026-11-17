# tape-hysteresis: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A magnetic tape saturator built on the Jiles-Atherton hysteresis model (`gendsp/tape-hysteresis.gendsp`,
`dsp/tape-hysteresis.dsp`). Per channel the input, scaled by `drive` and offset by `bias`, is the magnetic field
of a discrete Jiles-Atherton step: a tanh anhysteretic magnetization, irreversible pinning set by `coercivity`
when the domains lag the sweep, reversible bowing, a feedback of the magnetization set by `remanence`, and the
magnetization bounded to +-1.2. A one-pole playback-head low-pass set by the tape speed (`speed_khz`), a DC
blocker, an output gain (`gainout`) and a dry/wet `mix_pct` follow. The sound is tape compression and soft
saturation with the memory of hysteresis: a level-dependent, slightly asymmetric thickening with `bias`, darker at
low tape speeds. Found while porting: the output peaks at +1.5 dBFS at the defaults, for the -6 dBFS test sweep as
for a full-scale impulse (D17).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| drive | A | 0 .. 100 | | 40 | linear | input field scale, 1 + 0.06 x drive |
| bias | B | 0 .. 100 | | 50 | linear | field offset, (bias - 50) x 0.005: asymmetry, 50 is symmetric |
| coercivity | C | 0.01 .. 1 | | 0.3 | linear | the Jiles-Atherton k: how hard the domains pin, the width of the loop |
| gainout | D | -24 .. 12 | dB | 0 | linear | output gain of the wet signal |
| mix_pct | E | 0 .. 100 | % | 100 | linear | dry (0) to wet (100) |
| remanence | AA | 0 .. 1 | | 0.25 | linear | the Jiles-Atherton alpha (0.45 x): feedback of the magnetization |
| speed_khz | AB | 4 .. 20 | kHz | 15 | linear | playback-head low-pass, the tape speed |

speed_khz spans 4..20 kHz, under a decade: linear (D4).

## Inputs and outputs

- Audio in 1, 2: left and right; out 1, 2: each through its own tape channel with the same controls. 2 in /
  2 out: no adaptation.
- No CV or gate outputs.

## Devices

### Modular

drive, bias, coercivity and gainout on knobs A-D with their CV: the saturation, its asymmetry, the loop width and
the output level, so the level can be trimmed below full scale (D17). mix_pct stays at 100% (fully wet),
remanence at 0.25 and speed_khz at 15 kHz: no parallel blend and no head tone control, both refinements. CV on
drive gives a voltage-controlled saturation. Platform OWL1 (D1): the Faust build is 52380 bytes, under 64K.

### Genius

Encoder 1 on drive and encoder 2 on bias at load; coercivity, gainout, mix_pct, remanence and speed_khz by
encoder select. CV A in and B in go to bias and coercivity, the first two names in alphabetical order (D11):
both shape the character under CV, a usable pairing; reassign CV A to drive for a voltage-controlled saturation.

### Witch

Knobs 1-4 with attenuverted CV on drive, bias, coercivity and gainout, and knob 5 on mix_pct: everything but
remanence and speed_khz at hand. The buttons, gates and CV outs are unused.

### Magus

Every parameter on a port with CV and an encoder: drive on port 1 (encoder 1 at load), bias on port 2 (encoder
1, select), coercivity on port 3 (encoder 2 at load), gainout on port 4 (encoder 2, select), mix_pct on port 5
(encoder 3 at load), remanence on port 9 and speed_khz on port 10 (encoder 1, select). The 0-10 V CV is
unipolar: on bias it moves the asymmetry one way from the encoder's setting.

### Lich

As the Modular: drive, bias, coercivity and gainout on the four knobs with CV; mix_pct, remanence and speed_khz
at their defaults. Buttons and gates unused.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| drive | A | Knob + CV A | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| bias | B | Knob + CV B | Encoder 2 (at load), CV A in | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| coercivity | C | Knob + CV C | Encoder (select), CV B in | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| gainout | D | Knob + CV D | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| mix_pct | E | none (default 100) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 100) |
| remanence | AA | none (default 0.25) | Encoder (select) | none (default 0.25) | Port 9 (encoder 1, select) | none (default 0.25) |
| speed_khz | AB | none (default 15) | Encoder (select) | none (default 15) | Port 10 (encoder 1, select) | none (default 15) |

## Adaptations

- Ids by importance and per D3 (D16): gainout on D and mix_pct on E, remanence and speed_khz on AA, AB (the
  port declared remanence, speed_khz, mix_pct, gainout on D, E, F, G; F and G are the Witch's and Lich's CV
  outputs). On both routes.
- The level at the defaults is kept as the source has it, peaks at +1.5 dBFS; gainout, on a knob of every
  panel, trims it (D17). Ranges and defaults unchanged.

## Route

**Faust, provisional** (D18). The routes agree to -68.0 dB re RMS (`results/native.md`) and both fit every
platform (OWL1: Faust 52380 bytes, Gen 22564, against 64K), so by D10's order CPU decides: on the host the Faust
route is slightly cheaper (33.6 ns/sample against 36.1). The difference is small, so the choice is provisional:
the Genius rows of both routes (task genius-web, `results/device-genius.md`) settle it; if Gen is cheaper on the
device, or the Faust build crowds the Modular, choose Gen.
