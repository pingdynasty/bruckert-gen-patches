# hp_butterworth: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A 24 dB/octave Butterworth high-pass, the twin of lp_butterworth (`gendsp/hp_butterworth.gendsp`,
`dsp/hp_butterworth.dsp` with `dsp/butterworth.lib`): two RBJ biquad sections in series (Q 0.5412 and 1.3066,
a 4th-order Butterworth response, no resonance), whose cutoff glides to `freq` through a one-pole of `smooth`
milliseconds, the coefficients recomputed at every sample. A steep, clean low cut: rumble and DC removal, thinning
a pad or a drum bus, or a slow high-pass build-up with a long `smooth`. The model is mono: one in, one out. Found
while porting: the gen~ export declares `smooth` 0..1 with a default of 100 (the Faust port's 0..1000 ms), which
settles the route (D12).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| freq | A | 10 .. 1000 | Hz | 80 | log | the cutoff the filter glides to (the -3 dB point) |
| smooth | B | 0 .. 1000 | ms | 100 | linear | the glide time of the cutoff, a one-pole of this many ms |

freq's log taper (D4, D14) puts the default 80 Hz at 45% of the knob's travel, an octave about every 15%; the
low end, where a high-pass is set most often, gets most of the travel. smooth's range is the Faust route's; on
the Gen route it is 0..1 ms (Adaptations).

## Inputs and outputs

- Audio in 1, 2: left and right; out 1, 2: each filtered by the same filter (dual-mono on the Faust route,
  D13): one cutoff and glide for both channels, each with its own filter state.
- The source is 1 in / 1 out. On the Gen route (not chosen) in 1 is filtered to out 1 and out 2 carries in 2
  dry.
- No CV or gate outputs.

## Devices

### Modular

freq and smooth on knobs A and B with their CV: a voltage-controlled high-pass with a slew on the cutoff. C and
D are unused. Platform OWL1 (D1): the Faust build is 50004 bytes, under 64K.

### Genius

Encoder 1 on freq and encoder 2 on smooth at load, with their values on the screen. CV A in drives freq and CV B
in smooth (D11: freq and smooth are already in alphabetical order).

### Witch

Knob 1 + CV in 1 on freq, knob 2 + CV in 2 on smooth. Knobs 3-5, the buttons and the CV outs are unused.

### Magus

freq on port 1 (encoder 1 at load), smooth on port 2 (encoder 1, select). A 0-10 V CV on port 1 raises the
cutoff from the encoder's setting.

### Lich

As the Modular: freq and smooth on knobs A and B with CV; C and D, the buttons and gates unused.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| freq | A | Knob + CV A | Encoder 1 (at load), CV A in | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| smooth | B | Knob + CV B | Encoder 2 (at load), CV B in | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |

## Adaptations

- freq has a log taper on both routes: `[scale:log]` on the Faust widget, `GEN_SCALE_LOG` in
  `gen/GenParameterMap.h` (D4, D14). Range and default unchanged.
- Dual-mono on the Faust route: `process = mono, mono`, the port's filter on each channel with the same
  controls; `det` stays the port's mono program for the comparison with the export (D13).
- smooth spans 0..1000 ms on the Faust route, the port's range. The Gen route keeps the export's 0..1 (its
  `set_smooth` clamps there, whatever the mapping) and is not chosen (D12).

## Route

**Faust** (D12, D18). Only the Faust route has a usable `smooth`: the export declares it 0..1 and clamps every
value set to 0..1 ms, so on the OWL the Gen route's knob would span 0..1 ms and its default is out of range; no
`GenParameterMap.h` entry can widen it without editing the export. Otherwise the routes agree (-54.0 dB re RMS)
and cost about the same on the host (16.8 ns/sample for Faust, 10.9 for Gen, `results/native.md`, both well
under 0.1% of real time). The Faust build fits every platform (OWL1 50004 bytes against 64K; Gen 20684). The
native rows render the vendored, mono port at its defaults; the dual-mono program and the taper are not in them.
