# householder-fdn-16: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A 16-line feedback delay network reverb (`gendsp/householder-fdn-16.gendsp`, `dsp/householder-fdn-16.dsp`).
Sixteen delay lines of 509 to 4409 samples (prime lengths, scaled by `size`) are read with linear interpolation,
their lengths swung by a sine/cosine LFO (`mod_rate`, `mod_amt` samples), each tap damped by a one-pole low-pass
(`damping`), mixed by a Householder reflection (every line minus an eighth of the sum of all), scaled by the
feedback gain set by `decay` and written back through a tanh. The stereo input is injected into the lines with
alternating signs, and the left and right wet outputs are alternating-sign sums of the even and odd taps; `mix`
crossfades dry and wet. A dense, smooth, slightly chorused room-to-hall reverb with a soft-saturating tail, for
pads, drums and anything that wants space. Found while porting: `decay` is not a T60 in seconds as the gendsp's
comment says; the gain `0.001^(1/max(decay x SR/2000, 10))` is applied once per trip through a line, so the tail
length depends on `size` and on the sample rate as well (the Faust port keeps it, as a quirk).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| size | A | 0.1 .. 2 | | 1 | linear | the delay lengths' factor (509..4409 samples at 1): the room size |
| decay | B | 0.1 .. 30 | | 4.5 | linear | the feedback gain per trip through a line: the tail length (not seconds) |
| damping | C | 0 .. 1 | | 0.35 | linear | the one-pole low-pass in each line (0.7 x damping): a darker tail |
| mix | D | 0 .. 100 | % | 50 | linear | dry (0) to wet (100), linear |
| mod_amt | E | 0 .. 20 | samples | 3 | linear | the LFO's swing of the delay lengths: chorus in the tail |
| mod_rate | AA | 0.1 .. 5 | Hz | 0.7 | linear | the LFO's rate |

mod_rate spans 0.1..5 Hz, under two decades: linear (D4).

## Inputs and outputs

- Audio in 1, 2: left and right, injected into the 16 lines with alternating signs; out 1, 2: dry/wet left and
  right. 2 in / 2 out: no adaptation.
- No CV or gate outputs.

## Devices

### Modular

Not offered on the Modular (D44, issue 10d9e002). Its patch fits OWL1's 64K (the Gen build is 27668 bytes, the
Faust build 61884), but its heap does not fit the Modular's RAM: the chosen Gen route allocates sixteen delays
of 16000 samples, each rounded up by genlib to 16384 floats (64 KB), 1049688 bytes in all, 1112 bytes over OWL1's
1M of external RAM (the Faust route 2.1 MB). The firmware's other heap segments do not help: the 64K of CCM RAM
and the rest of the 80K patch RAM are each smaller than one 64 KB delay with its allocation header, and the
external RAM holds fifteen of them. A smaller OWL1 delay would change the room (the lines are read up to 16000
samples back at size 2) and need the export edited, which cannot be made per platform without changing the
OWL2/OWL3 builds; and at 51% of a Genius (480 MHz H743) the model is far over the Modular's 168 MHz F405 budget
anyway (D44). Its rows in the Modular table are listed with their defaults and "not on the Modular".

### Genius

Encoder 1 on size and encoder 2 on decay at load; damping, mix, mod_amt and mod_rate by encoder select. CV A in
and B in go to damping and decay, the first two names in alphabetical order (D11): a voltage-controlled tail and
tone, a useful pairing for a reverb, kept.

### Witch

Knobs 1-4 with attenuverted CV on size, decay, damping and mix, and knob 5 on mod_amt: the chorus depth at hand
too. mod_rate stays at 0.7 Hz. The buttons, gates and CV outs are unused.

### Magus

Every parameter on a port with CV and an encoder: size on port 1 (encoder 1 at load), decay on port 2 (encoder
1, select), damping on port 3 (encoder 2 at load), mix on port 4 (encoder 2, select), mod_amt on port 5
(encoder 3 at load), mod_rate on port 9 (encoder 1, select). The 0-10 V CV is unipolar: on mix it moves from the
encoder's setting towards wet.

### Lich

As the Modular: size, decay, damping and mix on the four knobs with CV; mod_amt and mod_rate at their defaults.
Buttons and gates unused.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| size | A | none (default 1; not on the Modular, D44) | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| decay | B | none (default 4.5; not on the Modular, D44) | Encoder 2 (at load), CV B in | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| damping | C | none (default 0.35; not on the Modular, D44) | Encoder (select), CV A in | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| mix | D | none (default 50; not on the Modular, D44) | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| mod_amt | E | none (default 3; not on the Modular, D44) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 3) |
| mod_rate | AA | none (default 0.7; not on the Modular, D44) | Encoder (select) | none (default 0.7) | Port 9 (encoder 1, select) | none (default 0.7) |

## Adaptations

- Ids by importance, per D3 (D24): mix on D, mod_amt on E, mod_rate on AA (the port declared mod_amt, mod_rate,
  mix on D, E and AA, by `scripts/prepare-patch.py`), on both routes. As for erbeverb-clone (D9), a reverb
  without its mix on the four-knob Modular and Lich is not usable in a patch.
- Ranges, defaults and tapers unchanged.

## Route

**Gen** (D29). The routes agree to -38.1 dB re RMS (`results/native.md`), and the difference is single
precision, not the port: a double-precision render of the Faust program differs from each float32 route by more
(max 3.5e-3) than the two float32 routes differ from each other (max 1.3e-4); faust-gen-patches reports the port
and the export agree to -242 dB in double. With agreement equal, the platform limits and CPU decide:
the Gen build is 27668 bytes on OWL1 against the Faust route's 61884 (3.6K under the Modular's 64K), and cheaper
on the host (104.3 against 124.1 ns/sample). Not provisional: the Genius rows (task genius-web) can only confirm
it, unless the Faust route turns out much cheaper there.
