# lorenz-rossler-chaos: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

A chaotic oscillator (`gendsp/lorenz-rossler-chaos.gendsp`, `dsp/lorenz-rossler-chaos.dsp`): one Runge-Kutta
step per sample of the Lorenz system (`system` below half) or of the Rössler system (upper half), its three
coordinates x, y, z scaled to -1..1. `speed` sets the time step, so the same attractor plays from a slow,
never-repeating modulation source (under 1) to a buzzing, noisy oscillator (hundreds); `param_rho` is the Lorenz
rho (the Rössler c, mapped 4..9), `drive` the Lorenz sigma. Audio in 1 perturbs x (scaled by `inject`), audio in
2 adds to the speed (+200 per unit), so a module can push the system around. A fourth output fires on every
upward zero crossing of x: an irregular clock in time with the chaos. On OWL x and y are the stereo pair, z a CV
and the zero crossings a trigger (G1, D61, D65). Found while porting: with Lorenz and `param_rho` above about 51-55
the first excursion leaves the state's bounds, so the system restarts forever, a periodic burst (gen~ behaviour,
kept).

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|
| speed | A | 0.01 .. 1000 | | 150 | log | the time step: how fast the attractor turns (plus 200 per unit of audio in 2) |
| param_rho | B | 10 .. 60 | | 28 | linear | Lorenz rho (Rössler c, 4..9): the shape; above about 51 in Lorenz the bursts |
| drive | C | 0 .. 2 | | 1 | linear | Lorenz sigma (x 10, at least 0.5): how hard x follows y |
| system | D | 0 .. 1 | | 0 | linear | Lorenz (lower half of the knob) or Rössler (upper half), a threshold at 0.5 |
| inject | E | 0 .. 1 | | 0 | linear | how much audio in 1 perturbs x (0: the input is ignored) |

speed has the D4 log taper (five decades): its default 150 sits at 84% of the travel, 1 at 40%, 10 at 60%.

## Inputs and outputs

- Audio in 1: a signal that perturbs x, by `inject` (0 by default: nothing patched or not, the knobs play the
  model). Audio in 2: a speed CV, +200 per unit, added to the knob. Both stay audio inputs (D61): a module or a
  line feeds them.
- Out 1 (left): x, out 2 (right): y, -1..1: the attractor as a stereo pair, audio at high speeds, a slow chaotic
  modulation at low ones (the audio outputs pass DC on the Genius and the Modular, DC coupled; not stated for the
  others: devices.md, Voltages).
- z (port out 3, -1..1) is output parameter F, `z>`, sent as (z + 1) / 2 (a bipolar output, D65): CV out 1 on
  the Witch and Lich, CV A out on the Genius (its first output parameter), port 6 on the Magus. A third chaotic
  CV, correlated with x and y. The Modular has no CV output: z is lost there.
- The zero-crossing trigger (port out 4, one sample) is on the gate output PUSH: the Modular's push gate out and
  LED, the Genius's trigger out A, the Witch's gate out 1, the Lich's gate out (none on the Magus). About 47 per
  second at the defaults (13 at speed 50, 105 at 300, 336 at 1000; 31 in Rössler at 150; native renders of x).
- The trigger differs by route (D49): on the Faust route (chosen) each crossing is held 256 samples (5.3 ms), so
  above about speed 300, where crossings come less than 10 ms apart, many merge into a longer gate; on the Gen
  route it is one block (0.67 ms at block 32, 2.7 ms at 128). z is the block's last sample on Faust, its mean on
  Gen.
- No trigger input: the device's gate inputs and buttons (PUSHBUTTON, BUTTON_B) are not read.

## Devices

### Modular

speed, param_rho, drive and system on knobs A-D with their CV: CV on speed is exponential (the log taper), so a
CV sweeps the attractor by octaves; CV on system flips between the two attractors. inject stays at 0, so audio
in 1 does nothing; audio in 2 still adds to the speed. x and y on audio out L and R, the zero crossings on the
push gate out (and the LED flickers with them). z is lost (no CV out). Platform OWL1 (D1): the Faust build is
51172 bytes (14.0K under 64K), the heap 148 bytes.

### Genius

Encoder 1 on speed and encoder 2 on param_rho at load, drive, system and inject by encoder select. CV A in goes
to drive and CV B in to inject, the first two names in alphabetical order (D11): CV over sigma and over how much
of audio in 1 gets in; reassign CV A to speed on the assign page for CV over the rate. z on CV A out, the zero
crossings on trigger out A. Measured on the Genius (v22.4.0, block 128): 8% CPU (Faust), 4% (Gen).

### Witch

Knobs 1-4 with attenuverted CV on speed, param_rho, drive and system, knob 5 on inject: every parameter on the
panel. z on CV out 1, the zero crossings on gate out 1. No parameter on BA..BD, so the CV in 1-4 attenuations
keep the firmware's default at load (x0.53, devices.md).

### Magus

Every parameter on a port with CV and an encoder: encoder 1 the motion (speed on port 1 at load, param_rho on
port 2), encoder 2 the system (drive on port 3 at load, system on port 4), encoder 3 inject on port 5 (at load).
z is port 6, a 0-10 V output whose LED follows it. The zero crossings have no gate output on the Magus (x is on
audio out L).

### Lich

As the Modular: speed, param_rho, drive and system on the four knobs with CV, inject at 0. z on CV out 1, the
zero crossings on the gate out.

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|
| speed | A | Knob + CV A | Encoder 1 (at load) | Knob 1 + CV in 1 | Port 1 (encoder 1 at load) | Knob + CV A |
| param_rho | B | Knob + CV B | Encoder 2 (at load) | Knob 2 + CV in 2 | Port 2 (encoder 1, select) | Knob + CV B |
| drive | C | Knob + CV C | Encoder (select), CV A in | Knob 3 + CV in 3 | Port 3 (encoder 2 at load) | Knob + CV C |
| system | D | Knob + CV D | Encoder (select) | Knob 4 + CV in 4 | Port 4 (encoder 2, select) | Knob + CV D |
| inject | E | none (default 0) | Encoder (select), CV B in | Knob 5 | Port 5 (encoder 3 at load) | none (default 0) |
| z> | F | none (no CV out) | CV A out | CV out 1 | Port 6 (output) | CV out 1 |
| gate4> | PUSH | Push gate out + LED | Trigger out A | Gate out 1 | none (no gate out) | Gate out |

The last two rows are the routed outputs (D49, D54): an output parameter or a gate output, and the jack it
drives on each device.

## Adaptations

- 2 in / 4 out to 2 / 2 (G1, D61, routing D49): x on out L, y on out R, z on output parameter F, the zero
  crossings on PUSH. z is bipolar, so it goes to F as (z + 1) / 2 (D65, `"bipolar": true`); D61 had left it
  unrouted.
- The inputs stay audio inputs (D61): the injection on x and the speed CV.
- speed (0.01..1000) has the D4 log taper. system, a threshold at 0.5, is not stepped (it is not compared with
  integers). Ids by importance (D61): speed A, param_rho B, drive C, system D, inject E.

## Route

**Faust** (D66). The routes are bit-exact in float32 at the defaults (`results/native.md`, rendered from both
patched sources; also bit-exact in Rössler and with the injection, README), and cost 53.1 (Faust) against 23.6
(Gen) ns/sample on the host, 8% and 4% CPU on the Genius (v22.4.0, block 128, `results/device-genius.md`): the
Faust port passes every operation through `keep()` to hold gen's order. Both fit every platform: Faust 51172
bytes on OWL1 and OWL2 and 48180 on OWL3, Gen 20036 and 20884 (limits 64K, 144K, 512K); the heap is 148 and 308
bytes. What decides is the trigger, as for bernoulli-gate (D55): a one-sample pulse, which the Gen route turns
into one block, 0.67 ms on the Modular, Magus and Lich, shorter than many modules see, while the Faust route
holds it 5.3 ms. The price is the merging of crossings above about speed 300 (over 100 a second), where the
trigger is an audio-rate texture rather than a clock; both costs are small. Settled unless a device shows the
Faust route's CPU too high on OWL1 or OWL2 (not measured; the Modular, Witch, Magus and Lich are not connected).
Under the device flags (`-O3 -ffast-math`) the routes do not stay sample-equal: compiled so on the host, they part
at sample 34 and differ by more than 0.1 after 0.14 s, each also leaving its own `-O2` render by sample 33; the
levels stay alike (README). Chaos amplifies the rounding, so this does not weigh on the choice.
