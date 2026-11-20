# delays-delays: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A sculptural multi-tap delay (`gendsp/delays-delays.gendsp`, `dsp/delays-delays.dsp`). Two delay lines (left
and right input) are read by 32 taps, spread from 0.1 ms to 5 s on a curve with a Gaussian amplitude window
(the `buf_taps` buffer the Max patch loads at start, held as constants on both routes). Each tap runs its own
four-pole ladder filter (LP, HP or BP, by `f_type`) whose cutoff steps from `f_start` to `f_end` across the
taps (descending, ascending, pseudo-random or by tap amplitude: `f_direction`), blended with the raw tap by
`f_mix`; `res` sets the ladders' resonance. The taps are summed, saturated and fed back (`feedback`), with
ducking from the input's envelope; `spread` delays the right line's taps by up to 250 ms more. In stereo mode
the outputs are a constant-power dry/wet mix (`mix`) of the two sums; in 16-channel mode (`mc_mode`) each tap
is panned on a ring of 16 outputs (`offset` rotates it, `spread` sets the step). A third line carries the
input's onset, so each tap reports when the onset reaches it: a pulse per tap hit and the hit tap's amplitude.
On OWL the ring is folded to stereo, and the onset and hit pulses and the amplitude go to the gate and CV
outputs (G1, D70). Found while porting: the port's 31 s lines are cut to the 5.25 s the taps read (D70), the
port's recursive MC bus did not compile in faust 2.88 (rewritten as wires, D70), and the port is too heavy for
any OWL device: about 1100 ns a sample on the host, an estimated 1.5 to 6 times a Genius's CPU. So the OWL
program is a lighter adaptation of it (backlog a653ddb0, Adaptations): 8 of the 32 taps, one ladder a tap on
the tap's mono, the ring folded to stereo per tap, the cutoffs once a block and a rational tanh, with the same
parameters, inputs and outputs; about 85 ns a sample on the host, 54% of a Genius (Route).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| mix | A | 0 .. 1 | | 0.5 | linear | dry/wet, constant power (0 dry, 1 wet) |
| feedback | B | 0 .. 100 | % | 0 | linear | the saturated tap sum fed back into both lines (rescaled to 0..0.75, curve 1.2) |
| f_mix | C | 0 .. 100 | % | 0 | linear | each tap raw (0) or through its ladder filter (100; one ladder a tap, on its mono) |
| f_end | D | 20 .. 16000 | Hz | 800 | log | the cutoff of the last tap in the f_direction order |
| spread | E | -100 .. 100 | | 0 | linear | the right line read later, by up to 250 ms on the last tap; in 16-channel mode the ring step |
| f_type | AA | 0 .. 2 | | 0 | linear | the ladders' shape, a morph LP (0), HP (1), BP (2) |
| res | AB | 0 .. 100 | % | 0 | linear | the ladders' resonance (feedback k 0.6 .. 0.98, through tanh) |
| f_start | AC | 20 .. 16000 | Hz | 16000 | log | the cutoff of the first tap in the f_direction order |
| f_direction | AD | 0 .. 3 | | 0 | int | the cutoffs over the taps: descending, ascending, pseudo-random, by tap amplitude (four quarters of the travel, D39) |
| gain | AE | 0 .. 5 | | 1 | linear | the wet level |
| ducking | AF | 0 .. 1 | | 0 | linear | how much the input's envelope lowers the wet signal and the feedback |
| mc_mode | AG | 0 .. 1 | | 0 | linear | stereo (0) or the 16-channel ring folded to stereo (1), a crossfade between |
| clear | AH | 0 .. 1 | | 0 | int | held in the upper half (D39): mutes the input and the wet signal, so the lines empty |
| offset | BE | 0 .. 1 | | 0 | linear | the ring's rotation in 16-channel mode |
| smooth_time | BF | 0 .. 1 | | 0.9 | linear | the taps' glide towards their times in the port; none on OWL: the times are constant, so the glide was the identity and is dropped |

f_start and f_end have the D4 log taper (nearly three decades): f_end's default 800 Hz sits at 55% of the
travel, f_start's 16 kHz at the top. With the defaults (feedback 0, f_mix 0) the taps are unfiltered echoes.

## Inputs and outputs

- Audio in 1 and 2: the left and right delay lines (each DC-blocked); their mean absolute level drives the
  onset trigger (over 0.005, 100 ms lockout) and the ducking envelope. Both stay audio inputs: nothing becomes
  a parameter (D46, D70).
- Out 1 (left) and out 2 (right): the port's odd outputs (out1, out3 .. out15) summed on the left, the even
  ones on the right (D70). In stereo mode out3 .. out16 are silent, so these are the port's two outputs; in
  16-channel mode neighbouring ring positions alternate sides. The lighter adaptation folds the ring in the
  core (each tap's share of the even positions on out1, of the odd ones on out2, one saturation a side), so
  out3 .. out16 are always silent and the routing is unchanged.
- The tap hit pulse (port out18, one sample per tap hit) is on the gate output PUSH, `gate18>`: the Genius's
  trigger out A, the Witch's gate out 1, the Lich's gate out. An onset into a 32-tap pattern gives a burst of
  up to 32 triggers over 5 s, a rhythm following the tap times.
- The input onset (port out17, 4800 samples high) is on B2, `gate17>` (`BUTTON_B`: the Genius's trigger out B,
  the button 2 LED of the Witch and Lich) and on B6, `gate17f>` (`BUTTON_F`: the Witch's gate out 2, D54).
- The last hit tap's amplitude (port out20, 0..1, held until the next hit) is output parameter F, `hit_amp>`:
  CV out 1 on the Witch and Lich, CV A out on the Genius (its only output parameter), port 6 on the Magus. A
  stepped CV that follows the window's shape as the hits pass along it.
- The hit tap's index (port out19, 0..31) is not routed (D70).
- The gates differ by route (D49): on the Faust route (chosen) a pulse is held 256 samples (5.3 ms); on the
  Gen route the gate is high for the one block that holds the pulse, 0.67 ms at block 32, 2.7 ms at 128. With
  8 taps an onset gives up to 8 tap hits over 5 s.
- No trigger input: the model's triggers are its own outputs, so the devices' buttons and gate inputs are not
  read (D68 does not apply, D70). clear is a parameter held in its upper half, not a trigger; on the Genius
  and the Magus a gate on its CV input clears the lines while it is high.

## Devices

The model is mapped on every device but the Modular. As ported (32 taps) it was over every device's CPU
budget; the lighter adaptation (Adaptations) keeps every parameter, so the mappings below (designed in cycle
12) are unchanged, and it runs on a Genius at 54% (Faust) and 49% (Gen) of its CPU (Route, 2026-11-20). On the
168 MHz OWL2 devices it is likely over budget (Route), so it is not offered on OWL2 firmware (D111): the Witch,
Magus and Lich get it on their OWL3 firmware only.

### Modular

Not offered on the Modular (D71). Both builds of the lighter adaptation fit OWL1's 64K (Gen 31092 bytes, Faust
33036 at -Os, D23), but each route needs 3.15 MB of heap (three 1 MB delay lines, `results/heap.md`), three
times the Modular's 1M of external RAM, and the CPU would be over a 168 MHz STM32F405's (OWL2, Route). Its rows in the Modular table are listed with their defaults and "not on the Modular". Had
it fitted, the four knobs would have taken mix, feedback, f_mix and f_end, the panel of the Lich below, and the
tap hits the push gate out.

### Genius

Encoder 1 on mix and encoder 2 on feedback at load; every other parameter by encoder select, f_direction and
clear included (the encoder steps them). CV A in goes to clear and CV B in to ducking, the first two names in
alphabetical order (D11): a gate into CV A in clears the lines (a useful one), CV B in moves the ducking; a
player may reassign them to f_end or spread. The tap hits on trigger out A, the onset on trigger out B, the hit
amplitude on CV A out: every routed output has a jack. 54% CPU on the Faust route, 49% on Gen (v22.4.0, block
128, 2026-11-20; Route).

### Witch

Knobs 1-4 with attenuverted CV on mix, feedback, f_mix and f_end (the echo, its repeats, the filters' share and
the cutoff sweep's end), knob 5 on spread. The rest stay at their defaults: the ladders low-pass (f_type 0), no
resonance, the sweep from 16 kHz descending, stereo mode. The tap hits on gate out 1, the onset on gate out 2
and the button 2 LED, the hit amplitude on CV out 1. No parameter on BA..BD, so the CV in 1-4 attenuations
keep the firmware's default at load (D67). The buttons are not read. On the Witch's OWL3 firmware only: an OWL2
Witch is likely over its CPU (about 150%, Route; D111).

### Magus

Every parameter but two on a port with 0-10 V CV and an encoder: encoder 1 the echo, mix on port 1 (at load),
feedback on port 2, f_type on port 9 and res on port 10 (select); encoder 2 the filters, f_mix on port 3 (at
load), f_end on port 4, f_start on port 11 and f_direction on port 12 (select); encoder 3 the level, spread on
port 5 (at load), gain on port 13 and ducking on port 14 (select); encoder 4 mc_mode on port 15 and clear on
port 16 (select; a gate over 5 V on port 16 clears). The hit amplitude is port 6, a 0-10 V output whose LED
follows it. offset and smooth_time (`BE`, `BF`) have no port and stay at their defaults: a Magus3 (20
parameters, `A`..`BD`) cannot reach them, and on a Magus (OWL2, 40) encoder L can still select them; offset only
acts in 16-channel mode and smooth_time not at all with the constant tap times. The gates have no output on the
Magus (no gate jacks). On the Magus's OWL3 firmware only (D111, Route).

### Lich

As the Modular would: mix, feedback, f_mix and f_end on the four knobs with CV. spread (0), the filter shape,
resonance, start and direction, gain, ducking and mode stay at their defaults, so the Lich plays it as a
stereo multi-tap echo with a low-pass sweep across the taps. The tap hits on the gate out, the onset on the
button 2 LED, the hit amplitude on CV out 1. The buttons and gate inputs are not read. On the Lich's OWL3 firmware only: an OWL2 Lich is
likely over its CPU (about 150%, Route; D111).

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| mix | A | none (default 0.5; not on the Modular, D71) | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| feedback | B | none (default 0; not on the Modular, D71) | Encoder 2 (at load) | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| f_mix | C | none (default 0; not on the Modular, D71) | Encoder (select) | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| f_end | D | none (default 800; not on the Modular, D71) | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| spread | E | none (default 0; not on the Modular, D71) | Encoder (select) | Knob 5 | Port 5 (encoder 3 at load) | none (default 0) |
| f_type | AA | none (default 0; not on the Modular, D71) | Encoder (select) | none (default 0) | Port 9 (encoder 1, select) | none (default 0) |
| res | AB | none (default 0; not on the Modular, D71) | Encoder (select) | none (default 0) | Port 10 (encoder 1, select) | none (default 0) |
| f_start | AC | none (default 16000; not on the Modular, D71) | Encoder (select) | none (default 16000) | Port 11 (encoder 2, select) | none (default 16000) |
| f_direction | AD | none (default 0; not on the Modular, D71) | Encoder (select) | none (default 0) | Port 12 (encoder 2, select) | none (default 0) |
| gain | AE | none (default 1; not on the Modular, D71) | Encoder (select) | none (default 1) | Port 13 (encoder 3, select) | none (default 1) |
| ducking | AF | none (default 0; not on the Modular, D71) | Encoder (select), CV B in | none (default 0) | Port 14 (encoder 3, select) | none (default 0) |
| mc_mode | AG | none (default 0; not on the Modular, D71) | Encoder (select) | none (default 0) | Port 15 (encoder 4, select) | none (default 0) |
| clear | AH | none (default 0; not on the Modular, D71) | Encoder (select), CV A in | none (default 0) | Port 16 (encoder 4, select) | none (default 0) |
| offset | BE | none (default 0; not on the Modular, D71) | Encoder (select) | none (default 0) | none (default 0) | none (default 0) |
| smooth_time | BF | none (default 0.9; not on the Modular, D71) | Encoder (select) | none (default 0.9) | none (default 0.9) | none (default 0.9) |
| gate18> | PUSH | none (not on the Modular, D71) | Trigger out A | Gate out 1 | none (no gate out) | Gate out |
| gate17> | B2 | none (not on the Modular, D71) | Trigger out B | Button 2 LED | none (no gate out) | Button 2 LED |
| gate17f> | B6 | none (not on the Modular, D71) | none (on trigger out B) | Gate out 2 | none (no gate out) | none (on the button 2 LED) |
| hit_amp> | F | none (not on the Modular, D71) | CV A out | CV out 1 | Port 6 (output) | CV out 1 |

The last four rows are the routed outputs (D49, D54): the tap hits, the input onset (twice, for the Witch's
second gate out) and the hit tap's amplitude, and the jack each drives on each device.

## Adaptations

- 2 in / 20 out to 2 / 2 (G1, D70, routing D49): the odd ring outputs on the left, the even ones on the right,
  the tap hits on PUSH, the onset on B2 and B6, the hit amplitude on F; the hit index not routed. Both inputs
  stay audio (D46).
- The delay lines: 262144-sample rings instead of the port's 1500000 samples, the same output at 48 kHz (D70).
- The Faust route's MC bus rewritten as a bank of wires, the same sums in the same order (D70); the Gen export
  edited (D47, D70): `buf_taps` declared with the content the patch loads, the shorter lines, the Faust ranges.
- Ids by importance (D42, D57, D70): mix, feedback, f_mix, f_end, spread on A..E; offset and smooth_time on BE,
  BF, off the Witch's BA..BD (D67). clear and f_direction stepped (D39); f_start and f_end log (D4).
- The lighter adaptation (backlog a653ddb0, task delays-lite, cycle 13), on both routes (the Faust core and the
  Gen export's perform(), MODEL_FIXES): the port as ported cost 1084.6 (Faust) and 1397.1 (Gen) ns/sample on the
  host, profiled (Faust) as 38% the 16 x 32 ring scatter, 31% the 64 ladders (8% their tanh), 6% the 32 hit
  reads and under 2% the cutoffs' exp. Every parameter, id, input and output is kept, so this design's
  evaluation and docs/mappings.md stay valid. What changes:
  - 8 of the 32 taps, 0, 4, 9, 13, 18, 22, 27 and 31 (the curve re-sampled: 0.1, 37, 194, 415, 875, 1356,
    2443 and 5000 ms), each with its tap's time, window amplitude, cutoff position, spread offset and ring
    position in the 32; the tap sums times 2 (the square root of 32 / 8), so the wet level and the feedback
    are at the 32 taps' power (the wet RMS within about 1 dB of the port's on the native signals, with the
    defaults, the filters, feedback, spread and 16-channel mode). An onset gives 8 tap hits, not 32;
  - one ladder a tap, on the tap's mono (the mean of its left and right reads), f_mix's share of it added to
    each side's raw read (the port ran one a line); f_type's morph and f_mix as five weights a frame;
  - the cutoffs computed once a block from the parameters and each tap's coefficient smoothed (the port
    smoothed f_start and f_end and took an exp a tap a sample), the dry/wet gains (cos, sin) once a block and
    smoothed, the ducking's pow(b, 1.5) as b sqrt(b);
  - the 16-channel ring folded to stereo per tap: each tap's share of the even ring positions to the left,
    of the odd ones to the right (positions once a block, each share smoothed), one saturation and DC blocker
    a side instead of sixteen (the port saturated each ring output and summed them after);
  - tanh as the [3/2] Pade approximant clamped at +-3 (within 0.024 of tanh, 1 at 3) in the ladders and the
    saturations;
  - the tap times constant (the port's glide was the identity with a constant buf_taps; smooth_time has no
    effect, as before), and the delay reads in exact arithmetic, the fraction from the delay rather than from
    a float32 ring position, so the routes agree within 0.00026 (0.0021 as ported, D70);
  - the onset line carries the trigger's rising edges, so each tap's hit is what it reads (the same hits).
- Not built for the Modular (D71).

## Route

**Faust** (D84), provisional until its Genius rows (proposed by task delays-lite, cycle 13; D75 was Gen while no
route ran); the rows (2026-11-20) keep it: proposed to settle D84. The lighter adaptation's host cost is 85.1
(Faust) against 98.8 (Gen) ns/sample, 0.41% and 0.47% of real time on an Apple M1 Pro (`results/native.md`,
from 1084.6 and 1397.1 as ported), about a thirteenth. The routes agree within 0.00026 (exact reads), so
agreement does not decide. Both routes build for OWL1, OWL2 and OWL3 (Faust 33036 at -Os, 65252 and 64500
bytes; Gen 31092, 31092 and 28508), so the Faust route fits OWL2's 144K at -O3 and D76's reason is gone. The
heap is unchanged (Faust 3147376, Gen 3148624 bytes; 8M on OWL2 and OWL3).

On the Genius (v22.4.0, OWL3, 480 MHz, block 128, run from RAM by `tools/owl-bench`, `results/device-genius.md`,
2026-11-20) the Faust route runs at 54% (3149760 bytes) and Gen at 49% (3170720 bytes), well under the 85%
guard but over the estimate made from the host (12 to 37% and 14 to 43%, from the other models' 30 to 90 times
their host %; 108 for aether-particle's Faust route): here the Genius % is about 132 times the host's on the
Faust route and 104 times on Gen. Gen is about a tenth cheaper on the device, against a seventh dearer on the
host. That does not change the route: the Faust route's held 5.3 ms gates (D49; Gen's last one block, 2.7 ms at
128 and 0.67 ms at 32) decide, on every device, and both leave the Genius ample headroom. The 168 MHz OWL2
devices (Witch, Magus, Lich on their OWL2 firmware; no OWL2 rows yet) have under 0.35 of the Genius's clock
(and no M7 dual issue or cache), so about 150% on the Faust route and 140% on Gen or more: the model is likely
over budget on every OWL2 unit, on either route, and only an OWL2 row settles it (D85 builds it for OWL2). Until
then it is not offered on OWL2 firmware (D111): the Witch, Magus and Lich get it on their OWL3 firmware only, and
the OWL2 build stays, for that measurement.
