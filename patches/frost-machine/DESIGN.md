# frost-machine: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A dark-ambient, industrial reverb in the manner of Ben Frost's music (`gendsp/frost-machine.gendsp`,
`dsp/frost-machine.dsp`). The input is darkened by a one-pole low-pass (`p_damp_hz`), smeared by four allpasses
per channel, and sent into a cross-coupled stereo loop of allpass delays (`p_size` sets 50 to 450 ms, modulated
by a sine/cosine LFO, `p_mod_ms` and `p_mod_hz`; `p_decay_pct` the feedback). The reverb then goes through a hard
asymmetric fuzz (`p_fuzz_db` of gain into a clamp at -1.1..+0.8), a low-pass for its tone (`p_fuzz_hz`), and
"la vague": the wet signal ducks while the dry input is above `p_pump_db` and swells back with `p_release_ms`.
`p_gain_wet_db` and `p_mix_pct` set the wet level and the blend. A distorted wash that breathes against the
playing, for drones, pads and noise. Found while porting: the gendsp's header comment describes another version
(4 inputs, a limiter); the port follows the code. The wet signal is doubled in the export before the wet gain,
so the model reaches +6.8 dBFS at full mix by design (D34).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| p_size | A | 0 .. 1 | | 0.6 | linear | the loop delays, 50 to 450 ms: a room to a cavern |
| p_decay_pct | B | 0 .. 100 | % | 94 | linear | the loop feedback (clipped at 98 %) |
| p_fuzz_db | C | 0 .. 60 | dB | 35 | linear | the fuzz gain into the clamp |
| p_mix_pct | D | 0 .. 100 | % | 50 | linear | dry (0) to wet (100) |
| p_gain_wet_db | E | -60 .. 24 | dB | 0 | linear | the wet level: the model's output trim (D34) |
| p_mod_ms | AA | 0 .. 20 | ms | 6 | linear | the depth of the loop delays' modulation |
| p_mod_hz | AB | 0 .. 5 | Hz | 0.2 | linear | the rate of that modulation |
| p_damp_hz | AC | 100 .. 16000 | Hz | 3000 | log | the input low-pass: how dark the reverb's input is |
| p_fuzz_hz | AD | 100 .. 8000 | Hz | 800 | linear | the low-pass after the fuzz: its tone |
| p_pump_db | AE | -60 .. 0 | dB | -30 | linear | la vague: the dry level above which the wet ducks |
| p_release_ms | AF | 10 .. 5000 | ms | 2000 | linear | la vague: how slowly the wet swells back |

p_damp_hz has a log taper (D4): 3000 Hz at 67% of the travel. p_fuzz_hz spans 1.9 decades, under D4's two, and
p_mod_hz starts at 0: both linear. p_mod_ms and p_release_ms are times: linear (D19, D33).

## Inputs and outputs

- Audio in 1, 2: left and right; out 1, 2: dry/wet left and right. 2 in / 2 out: no adaptation. The ducking
  follows the dry input's mean level (|in 1| + |in 2|) / 2.
- Level: +0.2 dBFS at the defaults, up to +6.8 dBFS at p_mix_pct 100 (D34); the OWL clips at full scale.
- No CV or gate outputs.

## Devices

### Modular

p_size, p_decay_pct, p_fuzz_db and p_mix_pct on knobs A-D with their CV: the space, its length, the grit and the
blend. The wet trim, the modulation, the tone filters and la vague stay at their defaults (0 dB, 6 ms at 0.2 Hz,
3 kHz, 800 Hz, -30 dB, 2 s), so the ducking works but is not adjustable. With p_mix_pct past about 50 % the peaks
go over full scale and are clipped (D34): keep the mix knob under noon for a clean level, or lower the input.
Platform OWL1 (D1): the Faust build is 57484 bytes, about 816 KB of heap against 1M.

### Genius

Encoder 1 on p_size and encoder 2 on p_decay_pct at load; every other parameter by encoder select, p_gain_wet_db
(the trim) included. CV A in and B in go to p_damp_hz and p_decay_pct, the first two names in alphabetical order
(D11): a voltage on the input darkness and on the length, both good under slow modulation; a player may reassign
CV A to p_fuzz_db.

### Witch

Knobs 1-4 with attenuverted CV on p_size, p_decay_pct, p_fuzz_db and p_mix_pct, and knob 5 on p_gain_wet_db, the
trim (D34): at -6 dB (64% of the travel) every setting stays under +0.9 dBFS. The modulation, the tone filters
and la vague stay at their defaults. The buttons, gates and CV outs are unused.

### Magus

Every parameter on a port with CV and an encoder, in three blocks (D32): encoder 1 the reverb, p_size on port 1
(at load), p_decay_pct on port 2, p_mod_ms on port 9 and p_mod_hz on port 10 (select); encoder 2 the fuzz,
p_fuzz_db on port 3 (at load), p_mix_pct on port 4, p_damp_hz on port 11 and p_fuzz_hz on port 12 (select);
encoder 3 the level and la vague, p_gain_wet_db on port 5 (at load), p_pump_db on port 13 and p_release_ms on
port 14 (select). The 0-10 V CV moves each one up from the encoder's setting.

### Lich

As the Modular: p_size, p_decay_pct, p_fuzz_db and p_mix_pct on the four knobs with CV; the rest at their
defaults, no trim. Buttons and gates unused.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| p_size | A | Knob + CV A | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| p_decay_pct | B | Knob + CV B | Encoder 2 (at load), CV B in | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| p_fuzz_db | C | Knob + CV C | Encoder (select) | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| p_mix_pct | D | Knob + CV D | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| p_gain_wet_db | E | none (default 0) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 0) |
| p_mod_ms | AA | none (default 6) | Encoder (select) | none (default 6) | Port 9 (encoder 1, select) | none (default 6) |
| p_mod_hz | AB | none (default 0.2) | Encoder (select) | none (default 0.2) | Port 10 (encoder 1, select) | none (default 0.2) |
| p_damp_hz | AC | none (default 3000) | Encoder (select), CV A in | none (default 3000) | Port 11 (encoder 2, select) | none (default 3000) |
| p_fuzz_hz | AD | none (default 800) | Encoder (select) | none (default 800) | Port 12 (encoder 2, select) | none (default 800) |
| p_pump_db | AE | none (default -30) | Encoder (select) | none (default -30) | Port 13 (encoder 3, select) | none (default -30) |
| p_release_ms | AF | none (default 2000) | Encoder (select) | none (default 2000) | Port 14 (encoder 3, select) | none (default 2000) |

## Adaptations

- Ids by importance, per D3 (D32): p_fuzz_db on C, p_mix_pct on D, p_gain_wet_db on E, then p_mod_ms, p_mod_hz,
  p_damp_hz, p_fuzz_hz, p_pump_db, p_release_ms on AA..AF (the declaration order had p_damp_hz, p_mod_ms,
  p_mod_hz on C, D, E), on both routes.
- The level is kept (D34): no default, range or trim changed; p_gain_wet_db is the trim. Tapers: p_damp_hz log
  (D4), the rest linear.

## Route

**Faust** (D37). The routes agree to -47.3 dB re RMS (`results/native.md`). Both fit the Modular: the Faust build
is 57484 bytes on OWL1 (6.5K under 64K) with about 816 KB of heap, the Gen build 24940 bytes with about 430 KB,
both under 1M. With the platform limits met on both, the host CPU decides: Faust 22.6 against Gen 30.8
ns/sample. The Genius rows of batch 3 (task genius-web) can confirm it, or reopen it if the Gen route is much
cheaper on the device.
