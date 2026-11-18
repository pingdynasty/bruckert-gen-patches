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
port's recursive MC bus did not compile in faust 2.88 (rewritten as wires, D70), and the model is too heavy
for any OWL device: about 1100 ns a sample on the host, an estimated 1.5 to 6 times a Genius's CPU (Route).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| mix | A | 0 .. 1 | | 0.5 | linear | dry/wet, constant power (0 dry, 1 wet) |
| feedback | B | 0 .. 100 | % | 0 | linear | the saturated tap sum fed back into both lines (rescaled to 0..0.75, curve 1.2) |
| f_mix | C | 0 .. 100 | % | 0 | linear | each tap raw (0) or through its ladder filter (100) |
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
| smooth_time | BF | 0 .. 1 | | 0.9 | linear | the taps' glide towards their times (constant times: no audible effect, kept as gen computes it) |

f_start and f_end have the D4 log taper (nearly three decades): f_end's default 800 Hz sits at 55% of the
travel, f_start's 16 kHz at the top. With the defaults (feedback 0, f_mix 0) the taps are unfiltered echoes.

## Inputs and outputs

- Audio in 1 and 2: the left and right delay lines (each DC-blocked); their mean absolute level drives the
  onset trigger (over 0.005, 100 ms lockout) and the ducking envelope. Both stay audio inputs: nothing becomes
  a parameter (D46, D70).
- Out 1 (left) and out 2 (right): the port's odd outputs (out1, out3 .. out15) summed on the left, the even
  ones on the right (D70). In stereo mode out3 .. out16 are silent, so these are the port's two outputs; in
  16-channel mode neighbouring ring positions alternate sides.
- The tap hit pulse (port out18, one sample per tap hit) is on the gate output PUSH, `gate18>`: the Genius's
  trigger out A, the Witch's gate out 1, the Lich's gate out. An onset into a 32-tap pattern gives a burst of
  up to 32 triggers over 5 s, a rhythm following the tap times.
- The input onset (port out17, 4800 samples high) is on B2, `gate17>` (`BUTTON_B`: the Genius's trigger out B,
  the button 2 LED of the Witch and Lich) and on B6, `gate17f>` (`BUTTON_F`: the Witch's gate out 2, D54).
- The last hit tap's amplitude (port out20, 0..1, held until the next hit) is output parameter F, `hit_amp>`:
  CV out 1 on the Witch and Lich, CV A out on the Genius (its only output parameter), port 6 on the Magus. A
  stepped CV that follows the window's shape as the hits pass along it.
- The hit tap's index (port out19, 0..31) is not routed (D70).
- The gates differ by route (D49): on the Faust route a pulse is held 256 samples (5.3 ms); on the Gen route
  (chosen) the gate is high for the one block that holds the pulse, 0.67 ms at block 32, 2.7 ms at 128.
- No trigger input: the model's triggers are its own outputs, so the devices' buttons and gate inputs are not
  read (D68 does not apply, D70). clear is a parameter held in its upper half, not a trigger; on the Genius
  and the Magus a gate on its CV input clears the lines while it is high.

## Devices

The model is mapped on every device as it would play, but it is **not playable on any OWL device as ported**:
its CPU cost is over every device's budget (Route). The mappings below are the design for a lighter adaptation
with the same parameters (backlog), and they are what the web page plays.

### Modular

Not offered on the Modular (D71). The Gen build fits OWL1's 64K (33156 bytes; the Faust build does not, 121052
bytes even at -Os, D23), but each route needs 3.15 MB of heap (three
1 MB delay lines, `results/heap.md`), three times the Modular's 1M of external RAM, and the CPU is far over a
168 MHz STM32F405's. Its rows in the Modular table are listed with their defaults and "not on the Modular". Had
it fitted, the four knobs would have taken mix, feedback, f_mix and f_end, the panel of the Lich below, and the
tap hits the push gate out.

### Genius

Encoder 1 on mix and encoder 2 on feedback at load; every other parameter by encoder select, f_direction and
clear included (the encoder steps them). CV A in goes to clear and CV B in to ducking, the first two names in
alphabetical order (D11): a gate into CV A in clears the lines (a useful one), CV B in moves the ducking; a
player may reassign them to f_end or spread. The tap hits on trigger out A, the onset on trigger out B, the hit
amplitude on CV A out: every routed output has a jack. Estimated 150..500% CPU on either route (Route): not
loaded.

### Witch

Knobs 1-4 with attenuverted CV on mix, feedback, f_mix and f_end (the echo, its repeats, the filters' share and
the cutoff sweep's end), knob 5 on spread. The rest stay at their defaults: the ladders low-pass (f_type 0), no
resonance, the sweep from 16 kHz descending, stereo mode. The tap hits on gate out 1, the onset on gate out 2
and the button 2 LED, the hit amplitude on CV out 1. No parameter on BA..BD, so the CV in 1-4 attenuations
keep the firmware's default at load (D67). The buttons are not read. An OWL2 Witch gets the Gen route only
(the Faust build is over OWL2's flash, Route).

### Magus

Every parameter but two on a port with 0-10 V CV and an encoder: encoder 1 the echo, mix on port 1 (at load),
feedback on port 2, f_type on port 9 and res on port 10 (select); encoder 2 the filters, f_mix on port 3 (at
load), f_end on port 4, f_start on port 11 and f_direction on port 12 (select); encoder 3 the level, spread on
port 5 (at load), gain on port 13 and ducking on port 14 (select); encoder 4 mc_mode on port 15 and clear on
port 16 (select; a gate over 5 V on port 16 clears). The hit amplitude is port 6, a 0-10 V output whose LED
follows it. offset and smooth_time (`BE`, `BF`) have no port and stay at their defaults: a Magus3 (20
parameters, `A`..`BD`) cannot reach them, and on a Magus (OWL2, 40) encoder L can still select them; offset only
acts in 16-channel mode and smooth_time not at all with the constant tap times. The gates have no output on the
Magus (no gate jacks).

### Lich

As the Modular would: mix, feedback, f_mix and f_end on the four knobs with CV. spread (0), the filter shape,
resonance, start and direction, gain, ducking and mode stay at their defaults, so the Lich plays it as a
stereo multi-tap echo with a low-pass sweep across the taps. The tap hits on the gate out, the onset on the
button 2 LED, the hit amplitude on CV out 1. The buttons and gate inputs are not read. An OWL2 Lich gets the
Gen route only.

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
- Not built for the Modular (D71). The Faust route is not built for OWL2 (Route).

## Route

**Gen**, provisional (D75). The routes agree within 0.0021, at the first sample of each tap's arrival only (a read
fraction quantized to the float32 ulp of the ring index, D70; `results/native.md`), so agreement does not
decide. The host cost is 1084.6 (Faust) against 1397.1 (Gen) ns/sample, 5.2% and 6.7% of real time on an Apple
M1 Pro: twenty times the dearest other model (aether-particle's Faust route, 0.56%). Over the 46 rows measured on
both the host and the Genius, the Genius's CPU % is 18 to 125 times the host's % of real time (about 30 or more
for every model over 1% on the Genius); at 30 to 90 times, delays-delays would take 150 to 600% of a Genius
(v22.4.0, OWL3, 480 MHz) on either route: the 64 ladders, each with a tanh and an exp a sample, and 64
interpolated reads. So neither route is loaded (D77, `results/device-genius.md`: not run), and the 168 MHz OWL2
devices are further over. With no route that runs, the builds decide: the Gen route builds for OWL1, OWL2 and
OWL3 (33156, 33156 and 31036 bytes); the Faust route only for OWL3 (197244 bytes, the 32 taps unrolled), over
OWL2's 144K at -O3 by 52680 bytes. The Faust route would fit OWL2 at `-Os -ffast-math` (121052 bytes), but
`tools/owl-build` keeps -Os for OWL1 only (D23): an OWL2 Faust build of a patch that cannot run on a 168 MHz
F427 gains nothing, and -Os on OWL2 would change other models' OWL2 builds or need a per-model option. So the
Faust route is not built for OWL2 (D76) and the Witch, Magus and Lich get the Gen route on either platform. The heap is
the same (Faust 3151496, Gen 3148596 bytes; OWL2 and OWL3 have 8M). The Faust route's held gates (5.3 ms
against one block) and its lower host cost would favour it if a lighter adaptation (fewer taps or one ladder a
tap) ran on the Genius: that adaptation and its Genius rows would settle the route.
