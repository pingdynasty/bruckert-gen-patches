# Decisions

DEL5 (decisions and mappings): the project's design decisions, numbered and dated. Numbers are never reused or
renumbered; a decision that changes is superseded by a new entry that says so. Each entry: the decision, why,
and where it applies. `scripts/check-design.py` checks that the entries are numbered from D1 without gaps, each
with a date, and that every `D<n>` a `DESIGN.md` cites is here.

## D1. Device platforms (2026-11-17)

Planner decision, cycle 2, issue c5a9284e (the platform question of [devices.md](devices.md), open question 1):

- The Modular is built with `PLATFORM=OWL1` (its firmware is OwlPedal on an STM32F405), and its patch must fit
  64K. OWL2 is no longer the Modular's platform.
- The Witch, Magus and Lich are built for both OWL2 and OWL3. The platform a unit runs is read from the device at
  benchmark time (`owlprobe.py`: `Magus3` names itself; the Witch and Lich need `OWL_PLATFORM` from the
  operator). An unknown platform is a blocked task, not a guess.
- Mappings follow each device's panel as the OWL2 firmware project defines it (`Witch/`, `Magus/`, `Lich/`), the
  same ids on OWL3. The Witch3 firmware has no panel code (generic defaults); this is recorded, not designed for.
- DEL2's targets become OWL1, OWL2, OWL3, native and web.

## D2. The design and mapping formats (2026-11-17)

Every model's `patches/<model>/DESIGN.md` follows [design-template.md](design-template.md): Model, Parameters,
Inputs and outputs, Devices (Modular, Genius, Witch, Magus, Lich), Mapping, Adaptations, Route.
[mappings.md](mappings.md) has one table per device with a row per (model, parameter): the OwlProgram id and
the control. A parameter with no control on a device is listed as `none (default x)` and stays at its default
there; it is not folded onto another control. Why: a row for every parameter on every device makes the loss on
small panels explicit, and lets the gate check coverage. Settled on the three pilots (curvature-shaper,
zdf-diode-ladder, erbeverb-clone).

## D3. Input parameters skip F and G (2026-11-17)

A model's input parameters take ids `A`..`E`, then `AA`, `AB`, ... (then `AC`..`AH`, `BA`, ...), never `F`, `G`
or `H` unless they are outputs. Why: the Witch and Lich write `PARAMETER_F` and `G` to their CV outputs whatever
the parameter's name (devices.md), so an input parameter there puts its default on a CV jack and has no knob;
`H` is left free with them so that `F`..`H` stay the output block. `A`..`E` are the knobs of every panel;
`AA`..`AH` are ports 9-16 of the Magus and are reached by its encoders 1-4 (devices.md). Applies to every
model; the pilots follow it. The OWL ids of a new model are written by `scripts/prepare-patch.py` in
declaration order (`A`, `B`, ...): models with more than five parameters need their ids set per this decision
until the script does it.

## D4. Exponential knob response (2026-11-17)

A frequency or rate parameter whose range spans two decades or more has a log taper: the 0..1 parameter maps to
min x (max/min)^v. Both routes do it the same way, so the same knob gives the same value: `[scale:log]` on the
Faust widget (the standard Faust metadata) and `GEN_SCALE_LOG` in `gen/GenParameterMap.h`, both added to
OwlProgram (`FaustSource/owl.cpp`, `GenSource/GenPatch.hpp`, commit "Exponential knob response", branch of
cycle 2's pilot-design). `params.json` records it as `"scale": "log"`, and `scripts/check-patches.py` checks the
three agree. The range and default are unchanged, so native renders at the defaults are unaffected. Why: a linear
20..20000 Hz knob puts 1200 Hz at 6% of its travel and the musical range in the first fifth.

## D5. curvature-shaper: a and b range 0..1 (2026-11-17)

The Faust route's `a` and `b` range 0..1, the Gen export's range, instead of the Faust port's -10..10. Why: the
gendsp declares no range for them, so the export clamps them to 0..1 and cannot be widened without editing the
export; with different ranges the same knob gave different values on the two routes (A at 0.5 on Faust, 0 on
Gen). 0..1 also matches the curve (out 2) and an audio output. Defaults (0, 1) unchanged.

## D6. curvature-shaper: shape and steepness on A and B (2026-11-17)

Ids by importance: shape `A`, steepness `B`, a `C`, b `D`, clamp_in `E` (the port declared a, b, shape,
steepness, clamp_in as A..E). Why: shape and steepness are the controls that change the sound; on the Genius
encoders 1 and 2 select `A` and `B` at load, and on the Magus encoder 1 starts on `A`.

## D7. curvature-shaper: clamp_in stays a parameter (2026-11-17)

clamp_in stays a 0/1 parameter on `E` (default 1, on), not a button. Why: it has no effect on the output. The
curve is set to 0 for a phase at or below 0 and to 1 at or above 1, so clamping the phase to 0..1 first changes
nothing, on both routes (read from the Faust port and the export). A button would also need OwlProgram changes for
nothing: `GenParameterMap.h` maps names to parameter ids only, the Gen route's buttons are momentary
(`GenButton`), and the switch would need a toggle to keep its default on. It is left on knob 5 of the
Witch, which has nothing else to carry.

## D8. zdf-diode-ladder: log cutoff (2026-11-17)

cutoff (20..20000 Hz, default 1200) has a log taper on both routes (D4): 1200 Hz at 59% of the travel, about an
octave per tenth. resonance, drive, env_mod and accent stay linear.

## D9. erbeverb-clone: ids and the speed taper (2026-11-17)

Ids by importance, per D3: size `A`, decay `B`, absorb `C`, mix_rev `D`, predelay `E`, speed `AA`, depth `AB`,
tilt `AC` (the port had tilt on D and speed, depth, mix_rev on F, G, H). Why: on the four-knob Modular and Lich a
reverb without its mix is not usable in a patch; predelay on `E` gets the Witch's knob 5; the modulation and tilt
are refinements that can stay at their defaults. speed (0.1..10 Hz) has a log taper (D4), 1 Hz at mid-travel.

## D10. Routes of the pilots (2026-11-17)

- curvature-shaper: **Faust**. Bit-exact with Gen; 6.5 against 11.4 ns/sample on the host; fits OWL1.
- erbeverb-clone: **Gen**. Agreement -51 dB, same host CPU; the Gen build is 25K on OWL2 against 61K for Faust,
  which would sit at the Modular's 64K limit.
- zdf-diode-ladder: **Gen, provisional**. The Faust route is NaN in single precision until the `keep()` fix
  (issue 28ffba43, task keep-batch1); Gen is finite and 22K on OWL2. Revisit with the re-run Faust row.

Why, in general: choose on agreement first (a route that disagrees with the export needs a reason), then on the
platform limits (OWL1's 64K), then on CPU, on the device when measured and on the host until then.

## D11. Genius CV inputs follow alphabetical order (2026-11-17)

On the Genius the first two input parameters registered take CV A in and CV B in. Both routes register in
alphabetical order of the parameter names (the Faust compiler sorts the widgets of a box; the Gen export lists
its parameters sorted), so CV A and B go to the first two names alphabetically, whatever their ids. This is
accepted, not worked around: the user can reassign the CV inputs on the device's assign page, and renaming
parameters would break the link with the sources. Each model's mapping records where the CVs land (for
zdf-diode-ladder: accent and cutoff).

## D12. Butterworths: smooth in ms, the Faust route (2026-11-17)

lp_butterworth and hp_butterworth keep `smooth` 0..1000 ms (default 100), the Faust port's range, and take the
**Faust** route. The Gen route is not fixed by its mapping, because it cannot be: the gen~ export declares
`smooth` 0..1 (`pi->outputmax = 1`) with a default of 100, and its `set_smooth` clamps every value to 0..1, so
whatever `GenParameterMap.h` or `GenPatch` send, the Gen route's glide is at most 1 ms (48 samples), and its
default (100 on a 0..1 scale, `Set parameter B: 409500`) is out of range. Widening it would mean editing the
export, which is used unchanged, or narrowing the Faust route to a glide too short to hear. Why the Faust route:
it is the only one where the knob does what the model's `smooth` is for (the gendsp's own default, 100, is in
ms), the routes otherwise agree (-44.1 dB lp, -54.0 dB hp) and cost about the same on the host, and its build
fits the Modular (OWL1 50004 bytes against 64K). The Gen route keeps the export's range, recorded in the
READMEs. Closes the backlog item "Butterworth findings" (smooth).

## D13. Butterworths: dual-mono on a stereo device (2026-11-17)

On the Faust route lp_butterworth and hp_butterworth are dual-mono: `process = mono, mono`, the port's filter on
each channel with the same freq and smooth (each channel has its own filter state; the glide is shared). `det`
stays the port's mono program, the one the native harness compares with the export. Why: every device has two
audio inputs and outputs, and with the source's 1 in / 1 out a stereo signal came out filtered on the left and
dry on the right, and a mono source on in 1 gave nothing filtered at out 2; the second filter costs a few ns per
sample. Left only was rejected: it leaves a dry channel that a player would take for a bug. The Gen route (not
chosen) stays 1 in / 1 out as the export is (`GenPatch` maps channels by index: right passes dry), as making it
dual-mono needs a second gen~ state in OwlProgram. The native rows (vendored, mono port) are unaffected.

## D14. Log tapers of PH2 batch 1 (2026-11-17)

Per D4, on both routes (`[scale:log]`, `GEN_SCALE_LOG`, `"scale": "log"` in params.json): lp_butterworth and
hp_butterworth `freq` (10..1000 Hz, two decades; 80 Hz at 45% of the travel) and precision-svf-48db `frequency`
(20..20000 Hz; 1000 Hz at 57%). No other batch 1 parameter spans two decades: smooth starts at 0 (a log taper
needs min > 0), tape-hysteresis speed_khz is 4..20 kHz. Ranges and defaults unchanged.

## D15. precision-svf-48db: ids and the Gen route (2026-11-17)

Ids per D3: frequency `A`, mode `B`, mix `C`, gain `D`, drive `E` (the declaration order, already by importance),
width `AA`, agc `AB`, smooth `AC` (prepare-patch gave them `F`, `G`, `H`, the Witch's and Lich's CV outputs).
Route **Gen**: the routes agree to -90.5 dB, and the Faust route does not fit the Modular (its OWL1 build fails
to link, `PATCHRAM` overflowed by 3128 bytes; OWL2 `patch.bin` 67420 bytes), while the Gen route is 26532 bytes
on OWL1 and cheaper on the host (68.4 against 86.0 ns/sample). Closes the backlog item "Butterworth findings"
(precision-svf-48db against 64K).

## D16. tape-hysteresis: ids by importance (2026-11-17)

drive `A`, bias `B`, coercivity `C`, gainout `D`, mix_pct `E`, remanence `AA`, speed_khz `AB` (the port declared
remanence, speed_khz, mix_pct, gainout as D..G). Why: with the output level at the defaults over full scale
(D17), the four-knob Modular and Lich need the output gain on a knob; drive, bias and coercivity are the
character of the model. mix_pct gets the Witch's knob 5; remanence (a subtle feedback) and speed_khz (the head
tone) can stay at their defaults. F and G stay free per D3.

## D17. tape-hysteresis: the level at the defaults is kept (2026-11-17)

The output peaks at +1.5 dBFS (1.19) at the defaults on both routes and on every native test signal, the
-6 dBFS sweep included: the magnetization is bounded at +-1.2 and the wet path has no trim but gainout (default
0 dB). Accepted, not changed: changing gainout's default would need the export's initial value edited for the
Gen route to agree, and the source's default is the source's sound. On the OWL the output saturates at full
scale (OwlProgram `Source/SampleBuffer.hpp`, `__SSAT` on ARM), a hard clip of peaks that are already
tanh-shaped, not a wrap. gainout is on knob D of every panel (D16) and on an encoder on the Genius and Magus:
-2 dB brings the peak under 0 dBFS. Native rows unchanged. Closes the backlog item "Butterworth findings"
(tape-hysteresis level).

## D18. Routes of PH2 batch 1 (2026-11-17)

By D10's order (agreement, then the platform limits, then CPU):

- lp_butterworth, hp_butterworth: **Faust** (D12): the only route with the model's smooth range.
- precision-svf-48db: **Gen** (D15): the Faust build does not fit OWL1's 64K.
- tape-hysteresis: **Faust, provisional**. Agreement -68.0 dB; both fit OWL1 (Faust 52380 bytes, Gen 22564);
  Faust is slightly cheaper on the host (33.6 against 36.1 ns/sample). The Genius rows of both routes settle it:
  choose Gen if it is cheaper on the device.

## D19. Delay times keep a linear taper (2026-11-17)

Proposed by task prepare-batch2 (cycle 3), numbered by the Curator. D4's log taper covers frequencies and rates
(a `[unit:Hz]` parameter spanning two decades or more, as `scripts/prepare-patch.py` applies it). Delay times are
not covered: sature-delay's time (1..2000 ms) stays linear on both routes. A later model whose delay time needs a
log taper says so in its DESIGN.md and gets a new decision.

## D20. The web page plays the OwlProgram web build (2026-11-17)

Proposed by task genius-web (cycle 3), numbered by the Curator. DEL6 (the web page, `web/`) plays each patch's
OwlProgram web build (emscripten, `web/patches/<model>.<route>.js`), not Faust WebAssembly. Why: it is the C++ the
device runs, with the same parameter ids, 0..1 scaling and tapers (OwlParameter, GenPatch, `GEN_SCALE_LOG`),
buttons and block processing; it is the only option that plays the Gen route too, so the page shows each model's
chosen route and Gen-only models play; and DEL2 already builds it for every route (55 to 77 KB of JavaScript per
route, no separate wasm file). The cost: OwlProgram's web build is asm.js (`WASM=0` in `web.mk`), slower than
wasm, and runs in an AudioWorklet with its own Module scope and shims (`web/owl-worklet.js`).

## D21. tape-hysteresis: the Faust route, settled (2026-11-17)

Settles D18's provisional choice (issue ea767994, part 2). The Genius rows (v22.4.0, OWL3, block 128,
`results/device-genius.md`) give 7% CPU on both routes, so D18's condition (choose Gen if it is cheaper on the
device) does not hold, and the Modular is not crowded (Faust OWL1 52380 bytes against 64K). tape-hysteresis
stays **Faust**, no longer provisional: the routes agree (-68.0 dB), both fit, and the host CPU, the only figure
that tells them apart, favours Faust (33.6 against 36.1 ns/sample). The web page is unchanged (it already plays
the Faust route).

## D22. zdf-diode-ladder: the Gen route, settled (2026-11-17)

Supersedes D10's provisional choice for zdf-diode-ladder (issue ea767994, part 2). With the float-safe `keep()`
(issue 28ffba43) the Faust route is finite and the routes are bit-exact in effect (max abs error 1.2e-38,
`results/native.md`), so agreement does not decide. Both fit the Modular (OWL1: Faust 60100, Gen 23236 bytes),
but the Faust route leaves 5K of the 64K; and the Gen route is the cheaper one on the device (Genius v22.4.0,
OWL3, block 128: Gen 13% against Faust 15%) and on the host (71.7 against 78.9 ns/sample). zdf-diode-ladder stays
**Gen**, no longer provisional. The web page is unchanged (it already plays the Gen route).

## D23. OWL1 builds over 64K at -O3 are built again at -Os (2026-11-17)

Issue c3faff16. When an OWL1 (Modular) patch does not fit the 64K `PATCHRAM` at OwlProgram's flags (`-O3
-ffast-math -DNDEBUG`, `compile.mk`), `tools/owl-build` builds it again with `CPPFLAGS="-Os -ffast-math
-DNDEBUG"` in `<out>/Os`, copies its `patch.bin` and `patch.elf` to `<out>`, writes `<out>/patch.opt` ("-Os"),
and says so in its output (the build log). Only for OWL1, only on that overflow (a link error `region
'PATCHRAM' overflowed`, or a `patch.bin` over 64K), and never when the caller sets `CPPFLAGS`; OWL2 and OWL3 keep
OwlProgram's flags. Why: an OwlProgram build at -O3 can be more than twice the size of the same program at -Os
(sature-delay Faust: over 64K by 3024 bytes at -O3, 26100 bytes at -Os), so the Modular can run a route that
would otherwise not build, and DEL2's "both routes build for OWL1" holds. A route that fits only at -Os is still
a weaker fit under D10's platform criterion than one that fits at -O3, because -Os code is usually slower; its
Modular benchmark is of the -Os build, which a device result records. Using the Gen route on the Modular instead
was rejected as a rule: the route is chosen per model (D10), not per device.

## D24. householder-fdn-16: ids by importance (2026-11-17)

size `A`, decay `B`, damping `C`, mix `D`, mod_amt `E`, mod_rate `AA` (`scripts/prepare-patch.py` gave mod_amt,
mod_rate, mix `D`, `E`, `AA` in declaration order). Why: as for erbeverb-clone (D9), a reverb without its mix on
the four-knob Modular and Lich is not usable in a patch; mod_amt, the chorus in the tail, gets the Witch's knob 5,
and mod_rate can stay at its default. On both routes. mod_rate (0.1..5 Hz) is under two decades: linear (D4).

## D25. pulsar-synth: ids by importance (2026-11-17)

f0 `A`, formant_f `B`, duty_ratio `C`, masking `D`, wave_shape `E`, win_type `AA`, pan_spread `AB` (the
declaration order gave wave_shape, win_type, masking `D`, `E`, `AA`). Why: on the four-knob Modular and Lich the
four continuous controls that play the model and take CV well (rate or pitch, formant, duty, the stochastic
masking) beat the waveform and window menus, which suit set-and-forget; wave_shape gets the Witch's knob 5.
On both routes.

## D26. pulsar-synth: the menus in four equal segments (2026-11-17)

On the Faust route, wave_shape and win_type (0..3, step 1) pass through `menu4(x) = min(3, floor(x * 4 / 3))`:
four equal segments of the knob's travel give 0, 1, 2, 3, and an integer stays itself. Why: the program compares
each with 0, 1 and 2 (`==`, and the last entry otherwise), and neither OwlProgram route quantizes a stepped
parameter (`FaustSource/owl.cpp` ignores the widget's step; `GenPatch` maps 0..1 linearly). An OWL parameter is
n/4096 of the range, so it never gives an exact 1 or 2: without menu4, every knob position but the bottom chose
the last entry, and the default Hann window loaded as exponential decay (`Set parameter AA: 1365`,
1365/4096 x 3 = 0.99976). The native renders are unchanged (they set exact integers). The Gen route, which runs
the export unchanged, keeps the bug; fixing it needs an OwlProgram change (a stepped `GenParameterMapping`) and
is recorded, not done, as the Faust route is chosen (D29). sature-delay's `mode` needs no change: it is compared
with 0.5.

## D27. sature-delay: ids by importance (2026-11-17)

time `A`, fb `B`, crush `C`, mix_bal `D`, tilt `E`, mode `AA`, freq `AB`, diff `AC`, pingpong `AD` (the
declaration order gave tilt, freq, diff `C`, `D`, `E` and crush, mode, pingpong, mix_bal `AA`..`AD`). Why: a
delay without its mix is not usable on the four-knob Modular and Lich, and crush is the degradation the model is
named for; tilt, the tone of the repeats, gets the Witch's knob 5. The battery engine (mode), the tilt hinge,
diffusion and ping-pong stay at their defaults there. On both routes.

## D28. sature-delay: the routes differ by single precision, not by the port (2026-11-17)

The routes agree to only -10.2 dB re RMS in float32 (`results/native.md`), against -221 dB in double
(faust-gen-patches). The cause is the time glide, `sl += (target - sl) / 15000` in float32: it stops once the
step falls under half a float step at the delay length, 7.3 samples (0.15 ms) short of 250 ms and 59 samples
(1.2 ms) short of 2 s, at a point that differs slightly between the routes; the error is largest at high
frequencies, as a delay offset gives. A double-precision render of the Faust program differs from each float32
route by more (max abs 0.47, at the top of the sweep) than the two float32 routes differ from each other (0.0097),
so neither route is the faithful one: both are the model in single precision, a repeat 0.06% early. Accepted, not
fixed (it would mean editing the export). The same check on householder-fdn-16 (-38.1 dB: double against float32
max 3.5e-3, float32 routes 1.3e-4) and on pulsar-synth's hard-edged menu settings (rectangle window +10 dB:
double against float32 max 0.86, as large as between the routes) finds single precision there too.

## D29. Routes of PH2 batch 2 (2026-11-17)

By D10's order (agreement, then the platform limits, then CPU), with agreement equal on all three (D28):

- householder-fdn-16: **Gen**. Smaller (OWL1 27668 bytes against Faust 61884, 3.6K under 64K) and cheaper on the
  host (104.3 against 124.1 ns/sample).
- pulsar-synth: **Faust**. The only route whose menus work on a device (D26), as D12 chose the only route where a
  knob does what it is for. It fits every platform (OWL1 54476 bytes), though Gen is smaller (26764) and cheaper
  on the host (9.3 against 15.1 ns/sample: Faust computes every waveform and window). Revisit if the Faust
  route is too dear on the device, or if OwlProgram's Gen route gets stepped parameters.
- sature-delay: **Gen**. It fits the Modular at OwlProgram's flags (OWL1 30020 bytes); the Faust route only at
  -Os (D23). The host CPU is the same (55.3 against 57.6 ns/sample).

None is provisional: the Genius rows of batch 2 (task genius-web, cycle 4) can confirm them, or reopen one whose
other route is much cheaper on the device. Confirmed by the Curator (cycle 4) from `results/device-genius.md`
(v22.4.0, OWL3, block 128): householder-fdn-16 Gen 51% against Faust 53%, sature-delay Gen 19% against Faust
23%, pulsar-synth Faust 6% (Gen 3%, both far under the limit). The pulsar-synth rows were measured before D25 and
D26 were applied (old ids, no menu4); the menu4 change adds a few operations per block, not a new route.

## D30. The web page plays each route with its own ranges and defaults (2026-11-17)

Proposed by task genius-web (cycle 4), numbered by the Curator. The page sets each parameter to the range and
default of the route it plays, as the device does on loading that build: the Faust route's from the Faust
program, the Gen route's from the gen~ export (`outputmin`, `outputmax` and the initial value, which OwlProgram's
GenPatch uses), not the Faust port's for both. `scripts/web-data.py` writes both per parameter
(`routes.faust`, `routes.gen`) and `scripts/check-web.py` checks each against its source. Today they differ only in
the butterworths' `smooth` (Faust 0..1000 ms, Gen 0..1, D13).

## D31. Faust delay bounds may be sized for the OWL's 48 kHz (2026-11-17)

Proposed by task prepare-batch3 (cycle 4), numbered by the Curator. A Faust port may size a delay's static bound
for the OWL's fixed 48 kHz and the ring it actually reads, by a MODEL_FIXES entry in `scripts/prepare-patch.py`,
when the native render stays bit-identical to the vendored port at the defaults and at the maximum delay settings.
Why: `genops.lib` bounds each delay at 2*MAXD+2, twice the ring it serves, and ports sized for 96 kHz allocate
more than the device RAM (waveguide-string 8.03 MB against 8M on OWL2/OWL3; volt-drama 1040 KB against 1M on
OWL1). Applied to waveguide-string (MAXD 65534, 2 MB) and volt-drama (DBUF 32766, 528 KB). A generic fix in
`genops.lib` and a heap check against device RAM are backlog item 10d9e002. Whether waveguide-string, still about
2 MB on both routes, is built for the Modular is a design choice for its DESIGN.md.

## D32. Ids of PH2 batch 3 by importance (2026-11-17)

Per D3, on both routes (`params.json`, `[OWL:]`, `gen/GenParameterMap.h`; MODEL_FIXES notes in
`scripts/prepare-patch.py`):

- waveguide-string: unchanged, the declaration order is already by importance: freq `A`, detune `B`,
  decay_time `C`, damping `D`, stiffness `E`, pick_pos `AA`, strike_res `AB`, nl_bridge `AC`, trig `AD`, mix_pct
  `AE`. The four knobs of the Modular and Lich play the string (pitch, the four voices' spread, the decay, the
  brightness); the excitation comes from audio in 1, so trig and the pick refinements can stay at their defaults.
- frost-machine: p_size `A`, p_decay_pct `B`, p_fuzz_db `C`, p_mix_pct `D`, p_gain_wet_db `E`, then p_mod_ms,
  p_mod_hz, p_damp_hz, p_fuzz_hz, p_pump_db, p_release_ms on `AA`..`AF` (the declaration order had p_damp_hz,
  p_mod_ms, p_mod_hz on C, D, E and the fuzz, the mix and the wet gain on AA..AF). Why: as for the reverbs
  (D9, D24), the mix belongs on a four-knob panel, and the fuzz is the model's character; p_gain_wet_db, the
  model's output trim (D34), gets the Witch's knob 5. On the Magus each encoder gets a block: encoder 1 the
  reverb (size, decay, modulation depth and rate), encoder 2 the fuzz (amount, mix, the input damping and the fuzz
  tone), encoder 3 the level and "la vague" (wet gain, pump threshold, release).
- volt-drama: drive `A`, cutoff `B`, feedback `C`, time `D`, mix_global `E`, then shape, gainout, spread,
  uni_mix, uni_detune, uni_width on `AA`..`AF` (the declaration order had shape on B, time on D, spread on E,
  cutoff, mix_global, gainout on AA, AB, AC). Why: the grit, the ladder filter and the delay (feedback, time) are
  the four controls that make the sound; at mix_global's default (50 %) the blend is usable on a four-knob panel,
  and the Witch's knob 5 takes it. On the Magus: encoder 1 drive, cutoff, shape and gainout (the tone and level),
  encoder 2 feedback, time, spread and uni_mix, encoder 3 mix_global, uni_detune and uni_width.

Ranges and defaults are unchanged; the native renders (set by name) are unaffected.

## D33. waveguide-string: a log taper on decay_time (2026-11-17)

decay_time (T60, 0.1..20 s, default 3.5) has a log taper on both routes (`[scale:log]`, `GEN_SCALE_LOG`,
`"scale": "log"`): 3.5 s at 67% of the travel, 1 s at 43%, 0.5 s at 30%. Linear, the default sat at 17% and every
plucked decay under 1 s in the first 5% of a knob. It is a time, not a frequency, so D4 does not cover it, and
D19 keeps delay times linear; this is the exception D19 asks for: a decay time is heard on a log scale (each
step multiplies the ring time), and the range spans more than two decades with min > 0. Range and default are
unchanged (the native renders are unaffected). frost-machine's p_release_ms (10..5000 ms) and p_mod_ms, and
volt-drama's time and spread, stay linear (D19).

## D34. frost-machine: the level is kept, p_gain_wet_db is the trim (2026-11-17)

The defaults and ranges are kept on both routes. At the defaults the output peaks at +0.2 dBFS on the impulse
render (+0.8 dBFS at most with p_fuzz_db 60, p_size 1, p_decay_pct 100) and at +6.3 dBFS with p_mix_pct 100
(+6.8 with the fuzz at 60): the fuzz clamps the reverb to -1.1..+0.8 and the export doubles the wet signal (x 2
before p_gain_wet_db), so the wet path alone reaches 2.2 by design; p_gain_wet_db +24 gives +30.8 dBFS.
`tools/native-render`, both routes alike. Not changed: a new default or range on the Gen route would need the
export edited (`GenPatch` takes both from it), and an output trim on one route only would break the routes'
agreement. On the OWL the output saturates at full scale (OwlProgram `Source/SampleBuffer.hpp`, `__SSAT`): a
hard clip of a signal already hard-clipped by the fuzz, which makes the asymmetric rails symmetric at high mix.
The trim is the model's own p_gain_wet_db, on `E` (D32): -6 dB keeps every setting under +0.9 dBFS
(p_mix_pct 100, fuzz 60: +0.84). It is on the Witch's knob 5 and on an encoder on the Genius and Magus; the
Modular and Lich have no trim, and with p_mix_pct (knob D) up to about 50 % the peaks stay within 1 dB of full
scale. The native rows are unchanged.

## D35. volt-drama: the level is kept (2026-11-17)

The defaults and ranges are kept on both routes. The output is a tanh after gainout, then a DC blocker, so it
passes 0 dBFS only when gainout drives the tanh into saturation: at the defaults it peaks at -5.6 dBFS, and with
gainout at 0 dB it stays under full scale at every setting checked (the highest, -0.1 dBFS, at mix_global 100,
feedback 1, drive 1, shape 0, uni_mix 0; -3.5 dBFS with time 1 ms instead of shape and uni_mix). With gainout
+6 dB the extremes peak at -1.1 dBFS, and with gainout +12 dB at +0.8 (other parameters at their defaults) to
+3.0 dBFS (feedback 1, drive 1, time 1 ms): the DC blocker's overshoot on a saturated, square-like signal
(`tools/native-render`, both routes alike). The top of gainout's range is a deliberate output drive, and the
OWL's saturation at full scale (`__SSAT`) clips only the overshoot of a tanh. Not changed, for the reasons of D34
(a Gen default or range needs the export edited). gainout is on `AB` (D32): on the Modular, Witch and Lich it
stays at 0 dB and the output under full scale at every knob setting; on the Genius and Magus an encoder
reaches it. At the extremes the routes diverge (error +6.1 dB re RMS), as a saturated feedback loop amplifies
float32 differences; that is the model's chaos, not a port difference. The native rows are unchanged.

## D36. waveguide-string is not built for the Modular (2026-11-17)

Issue 10d9e002 (b). waveguide-string is not offered on the Modular (OWL1): the Modular table of
[mappings.md](mappings.md) lists its parameters as not on the Modular, and its OWL1 builds are not loaded there.
Why:

- The chosen route (Gen, D37) allocates four `samplerate * 2` string delays at load, 131072 floats each after
  genlib's power-of-two rounding (about 2 MB), whatever the settings, against the Modular's 1M of external RAM.
  A smaller ring means editing the export, which is used unchanged, and could not be made per platform without
  OwlProgram support; the OWL2/OWL3 builds would change with it.
- The ring is far larger than the model reads: every string frequency is clamped to 10 Hz or more (both routes),
  so a string delay is read at most SR/10 - 2 = 4798 samples back. A Faust bound of `MAXD = 2399` (D31) gives the
  same output (renders bit-identical to `MAXD = 65534` at the defaults and at freq 20 Hz with detune 100 %, the
  longest strings, checked on this design) and about 160 KB of heap, and the Faust route fits OWL1's 64K at -Os
  (23156 bytes, D23). It is not done: the route is chosen per model (D23), and the Faust route is the dearer
  one (104 against 75 ns/sample on the host). From the Genius rows of comparable models (host ns/sample against
  Genius %: 0.30 to 0.43), the Faust route would take 30 to 45% of a Genius and the Gen route 23 to 32%, and the Modular's STM32F405 at 168 MHz has a fraction of the
  H743's 480 MHz throughput, so either route is expected over the Modular's CPU budget.

This is an estimate, not a measurement. Revisit it if a Modular is connected: build the Faust route for OWL1 with
`MAXD = 2399` (a MODEL_FIXES entry) and measure it with `tools/owl-bench` only if the Genius rows put it well
under the limit.

## D37. Routes of PH2 batch 3 (2026-11-17)

By D10's order (agreement, then the platform limits, then CPU):

- waveguide-string: **Gen**. The routes agree to -15.7 dB re RMS (max abs error) on the impulse render
  (`results/native.md`), but that is one transient at sample 430, the first round trip of the 110 Hz loop (436
  samples): the max abs error is 4.1e-4 against a peak of 0.52 (-62 dB), the impulse render's RMS error is
  -50 dB re its RMS, and the burst and sweep renders agree to -63.6 and -70.8 dB. A float32 difference of the
  fractional delay at the first reflection, not a difference of the port: it does not matter. With agreement
  equal, Gen is smaller (OWL2 30044 bytes against 64644, OWL3 27436 against 62420) and cheaper on the host (75.2
  against 104.2 ns/sample). Neither route runs on the Modular (D36).
- frost-machine: **Faust**. Agreement -47.3 dB. Both fit the Modular: Faust OWL1 57484 bytes (6.5K under 64K)
  and about 816 KB of heap, Gen 24940 bytes and about 430 KB, both under 1M; the Faust route is cheaper on the
  host (22.6 against 30.8 ns/sample), which decides it, as the platform limits do not.
- volt-drama: **Gen**. Agreement -46.0 dB. The Faust build sits at the Modular's limit (OWL1 62332 bytes, 3.2K
  under 64K), as erbeverb-clone's did (D10); Gen is 29548 bytes and cheaper on the host (61.9 against 68.9
  ns/sample). Heap: Faust 528 KB, Gen about 576 KB, both under 1M.

Menus (issue 0b92aa72): none of the three has a parameter compared to integers. waveguide-string's trig (0..1,
step 1) is compared with `> 0` on both routes, a threshold: any knob position above the bottom holds the burst
(retriggered every sample), so trig is left at its default (0) on every device but the Genius and Magus, where it
is reached by encoder (D2). frost-machine's and volt-drama's parameters are all continuous (volt-drama's shape is
a crossfade). No hand fix is needed.

None is provisional: the Genius rows of batch 3 (task genius-web, cycle 5) can confirm them, or reopen
frost-machine if the Gen route is much cheaper on the device.

Confirmed by the Genius rows (v22.4.0, OWL3, block 128, cycle 5; they predate D32's ids): waveguide-string Gen 26%
against Faust 28%, volt-drama Gen 21% against Faust 25%, frost-machine Faust 10% against Gen 9%. frost-machine's
Gen route is not much cheaper on the device, so its route stays Faust.

## D38. The web page plays a route as the device does, faults included (2026-11-17)

Proposed by task genius-web (cycle 5), numbered by the Curator. A menu that the Faust program quantizes by hand
(`hslider(...) : menu<N>`, D26) and the Gen route does not (issue 0b92aa72) stays playable on the Gen route of
the page, with a note derived from the data (`unquantized: ["gen"]` in `web/data/models.json`, checked by
`scripts/check-web.py`) and the parameter marked `*`, rather than being hidden. Today: pulsar-synth's wave_shape
and win_type (its chosen route is Faust, D29).

## D39. A stepped parameter is quantized on both routes (2026-11-17)

Proposed by task gen-menus-batch5 (cycle 6), numbered by the Curator; extends D26 and closes issue 0b92aa72 for
the Gen mechanism. A menu or switch that a program compares with integers is `"scale": "int", "steps": N` in
`params.json`: on the Gen route `GEN_SCALE_INT, N` in `GenParameterMap.h` (OwlProgram `GenPatch`, commit
`d84af871`: `k = floor(v * N)`, the default loaded exactly at `k/(N-1)`), on the Faust route the hand quantizer
`menu<N>` of D26 (FaustSource does not quantize). Both routes give the same entry at every knob position.
`scripts/check-patches.py` checks the two agree; `tools/native/check-steps.py <model>` checks it natively on the
real `GenPatch` (every position, the default exact). A stepped parameter keeps its `[style:menu]` metadata and
gets no `[scale:]`. Today: pulsar-synth's wave_shape and win_type (4 steps), so D38's note on them goes once the
page is rebuilt.

## D40. A model may carry faust options for its builds (2026-11-17)

Proposed by task gen-menus-batch5 (cycle 6), numbered by the Curator; extends D31. `patches/<model>/faust/
faustflags`, written by `scripts/prepare-patch.py` from MODEL_FIXES, adds the model's own faust options to the
OWL builds (`tools/owl-build`) and to the heap estimate (`scripts/check-heap.py`). Today: aether-particle,
`-dlt 4096` (delays over 4096 samples sized exactly, not to a power of two), so its two 20 s grain buffers take
2 x 3.84 MB rather than 2 x 4 MB and both routes fit the 8M of OWL2/OWL3 (about 350 KB headroom). Its OWL1 (the
Modular) build is a design question for its DESIGN.md.

## D41. The device views follow Rebel Technology's drawings, redrawn flat (2026-11-17)

Proposed by task genius-web (cycle 6), numbered by the Curator; issue 6edc654d. The five views of the web page
take their layout and proportions (control positions and sizes, printed labels) from the panel drawings of
[RebelTechnology/RebelTechnology](https://github.com/RebelTechnology/RebelTechnology) (GPLv3, commit `f01210b`),
redrawn flat or lightly shaded in `web/devices.js`; no artwork is copied (ATTRIBUTIONS.md). Where there is no
drawing (the Lich) the view is laid out from [devices.md](devices.md) and says so. Control ids and the data
format do not change with the drawing; `tools/webtest` checks every model, route and view.

## D42. Ids of PH2 batch 4 by importance, and a log taper on volt-syphon's envelope times (2026-11-17)

Per D3, on both routes (`params.json`, `[OWL:]`, `gen/GenParameterMap.h`; MODEL_FIXES notes in
`scripts/prepare-patch.py`), as D32 did for batch 3:

- aether-drift: mix `A`, del_time `B`, del_fb `C`, rev_size `D`, rev_mod `E`, then del_damp, del_to_rev,
  del_vol, rev_vol, rev_diff, rev_damp, gainout on `AA`..`AG` (the declaration order had gainout, del_vol,
  del_time, del_fb on B..E and rev_size, rev_mod on AD, AG). Why: the blend, the echo's time and feedback and the
  tail's length are what a four-knob panel needs; the drift (rev_mod) gets the Witch's knob 5. On the Magus:
  encoder 1 the echo, encoder 2 the feedback, tail and levels, encoder 3 the cloud's texture, encoder 4 gainout.
- volt-syphon: freq_main `A`, freq_main_amp `B`, autofollow `C`, sag `D`, mix `E`, then freq_min, freq_max,
  gate, instability, tone, compression, selfmod, gainout on `AA`..`AH`, rise, fall, gate_gainin on `BA`..`BC`
  (the declaration order had freq_min, freq_max, autofollow on C, D, E and mix, gate, sag on AA, AB, AC). Why:
  the carrier, its level, the blend to the following carrier and the sag are the "starving battery"; mix gets the
  Witch's knob 5.
- volt-syphon's rise and fall (2 .. 2000 ms, three decades) get a log taper, as D4 gives the frequencies: 20 ms
  at 33% of the travel, 200 ms at 67%, the default fall 500 ms at 80%. Linear, everything under 200 ms sat in the
  bottom tenth of the knob.

Ranges and defaults are unchanged; the native renders (set by name) are unaffected.

## D43. The levels of PH2 batch 4 are kept (2026-11-17)

Both models end in gainout, a tanh and a DC blocker: only the blocker's overshoot of a saturated tanh passes full
scale, and the OWL clips it there (as for volt-drama, D35). Native peaks, both routes alike (`tools/native-render`,
impulse, burst and sweep, cycle 7):

- aether-drift: -0.2 dBFS at the defaults; at maximum gains (del_vol, rev_vol +6 dB, gainout +12 dB) +4.4 dBFS
  with del_fb 100, del_damp 0 and rev_size 0, +5.2 dBFS with the rest at the defaults; +5.7 dBFS with mix 100, del_fb 100, del_time 0 and rev_size 99 as well. At
  mix 50 within about 1 dB of full scale.
- volt-syphon: -9.1 dBFS at the defaults, at most +0.02 dBFS with gainout at 0 dB; +0.2 to +0.7 dBFS only with
  gainout at +12 dB at the extremes.

Not changed: the overshoot is the model's saturated output, a gen~ default or range would need the export edited
(D34), and gainout is on an `A*` id, so on the Modular, Witch and Lich it stays at its 0 dB default.

## D44. Routes of PH2 batch 4 (2026-11-17)

By D10's order (agreement, then the platform limits, then CPU):

- aether-drift: **Gen**. The routes agree to -106 dB re RMS on the impulse and burst renders; the sweep
  diverges from 2.27 s (a float32 difference flips the fractional read of a modulated tank delay, and the tank
  keeps it; with rev_mod 0 the sweep agrees at -103 dB): single precision in a modulated feedback loop, as for
  sature-delay's glide (D28), not a port difference. Both fit OWL2 and OWL3 (heap 1.2 and 1.3 MB against 8M),
  neither the Modular (D45). CPU decides, on the device: the Genius rows (v22.4.0, OWL3, block 128, cycle 7)
  give Gen 18% against Faust 23%, though Faust is a little cheaper on the host (55.6 against 57.9 ns/sample).
- volt-syphon: **Faust**. Agreement -42.2 dB re RMS at the defaults. Both fit every platform (OWL1: Faust 55268
  bytes at -O3, Gen 27164; heap a few hundred bytes), and the Faust route is cheaper on the host (58.7 against
  65.3 ns/sample), as for frost-machine (D37).

volt-syphon's Genius rows (same firmware and block) give Faust 16% against Gen 15%: not much cheaper, so its
route stays Faust, as frost-machine's did (D37).

## D45. householder-fdn-16, sature-delay and aether-drift are not built for the Modular (2026-11-17)

Issues 10d9e002 and d0a24119. As waveguide-string (D36), none of the three is offered on the Modular (OWL1): the
Modular table of [mappings.md](mappings.md) lists their parameters as not on the Modular, and their OWL1 builds are
not loaded there. Each patch fits OWL1's 64K, but on either route its heap (`results/heap.md`) is over the
Modular's 1M of external RAM:

- householder-fdn-16: Gen 1049688 bytes (sixteen 16000-sample delays, each rounded up by genlib to 64 KB), 1112
  bytes over; Faust 2.1 MB.
- sature-delay: Gen 1.11 MB (two 2-second delays of 131072 floats), Faust 4.3 MB.
- aether-drift: Faust 1.23 MB, Gen 1.28 MB (the 2-second stereo delay, 2 x 512 KB).

The firmware's other heap segments (64K of CCM RAM, the rest of the 80K patch RAM) are each smaller than one of
those delays. A smaller OWL1 delay is acceptable only if it is per platform and leaves the OWL2/OWL3 builds
unchanged: the Gen exports are used unchanged, and a model's Faust source and faust options (D40) are the same for
every platform, so there is no per-platform delay without OwlProgram support (as D36 found), and none is made.
householder-fdn-16's lines are also read up to 16000 samples back at size 2 (a shorter line changes the room),
and at 51% of a Genius it is expected over the Modular's CPU budget anyway. Revisit if the builds gain
per-platform options.

## D46. An audio input an OWL cannot feed becomes a parameter (2026-11-17)

Curator, cycle 7, from task ufo-design; G1 (extra inputs become parameters). When a model reads a control signal
(a frequency, a trigger) from an audio input, it becomes a parameter on both routes, with the taper its unit
calls for (D4 for a frequency), and the input is ignored. ufo: freq (0.01..1000 Hz, log) and trig (0/1, also on
button B1 on the Faust route) replace audio in 1 and 2, which an OWL would otherwise feed with audio (ufo then
runs at about 0.0001 Hz); out 2 repeats out 1.

## D47. A Gen export may be edited by hand through MODEL_FIXES "gen" (2026-11-17)

Curator, cycle 7, from task ufo-design. Exceptions to D34 (exports used unchanged) are made only through a
MODEL_FIXES `"gen"` list in `scripts/prepare-patch.py`: replace-once edits of the export, applied when the patch
is prepared (so regenerated, never edited in `patches/`), and checked by `scripts/test-prepare.py`. An edit is
made only when the model cannot be played otherwise. Today only ufo: its inputs as parameters (D46) and its
parameters given the Faust port's ranges, so that a knob gives the same value on both routes.

## D48. Route of ufo: Faust (2026-11-17)

Curator, cycle 7, from task ufo-design (`patches/ufo/DESIGN.md`, Route). The routes are bit-exact natively
(`results/native.md`), both fit every platform, and they cost about the same on the Genius (v22.4.0, OWL3, block
128: Faust 7%, Gen 6%). What decides is the trigger: only the Faust route puts it on a button (`[OWL:B1]`);
GenPatch maps a gen~ parameter to a button only by the names `Push`, `ButtonA` and so on.

## D49. Adapted outputs: params.json "outputs" routes each output (2026-11-17)

Curator, cycle 7, from task adapted-batch1; G1 (extra outputs mixed down or routed to CV outputs). A model with
more than 2 outputs lists its routing in params.json `"outputs"`, and `scripts/prepare-patch.py` writes it for both
routes: each export output goes to the left or right audio channel (summed), to an output parameter (F, G...: the
CV outputs of the Witch and Lich, the Genius's CV A/B, any port of the Magus; the name ends with `>`; `"per"`
divides it by a parameter), or to a gate output (PUSH, B2). Faust route: an `owl_outputs` stage after `process`
(bargraphs `[OWL:F]`, `[OWL:PUSH]`...; a gate pulse held 256 samples by `owl_hold` so the block's last sample sees
it). Gen route: `gen_output_map` in `gen/GenParameterMap.h` (OwlProgram `0c97c840`, `GEN_OUTPUT_MAP`; without it
GenPatch puts out1, out2 on the audio and the rest on F, G... as block means). `scripts/check-patches.py` checks
that both routes match params.json and that an export with more than 2 outputs has a routing. Known route
difference: an output parameter is the block mean on Gen and the last sample on Faust; a gate is one block on Gen
and 256 samples plus up to one block on Faust.

## D50. bernoulli-gate's adaptation (1 in / 3 out) (2026-11-17)

Curator, cycle 7, from task adapted-batch1, by D49. Pulse A (out1) on the left and on PUSH, pulse B (out2) on
the right and on B2 (the Genius's trigger out B), the latched state (out3) on output parameter F. The trigger in
is the left input. trigmode is stepped (D39, 2 steps). Why: the outcomes are triggers, kept sample-exact on the
audio outputs for a module patched downstream, and on the gate outputs where a device has them.

## D51. poisson-cloud's adaptation (2 in / 3 out) and its interval taper (2026-11-17)

Curator, cycle 7, from task adapted-batch1, by D49. The pulses (out1) on the left and on PUSH, the activity (out3)
on the right and on G, the counter (out2) on F as count / occurrences (the burst's progress, 0..1). The start and
stop triggers stay the left and right inputs. loop is stepped (D39, 2 steps). interval (1..30000 ms) gets a log
taper, as D4 does for frequencies: linear, its 250 ms default sat at 0.8% of the knob's travel. Open: on the Gen
route occurrences is always 1 (the export clamps it to [1, 1]; issue 98e8d8b8).

## D52. cswitch-tremolo's adaptation (2 in / 4 out) (2026-11-17)

Curator, cycle 7, from task adapted-batch1, by D49. The processed audio (out1, out2) on left and right, the
envelope (out4) on F, the grain start impulse (out3) on PUSH. reset is stepped (D39, 2 steps). The gen~
resonator's gain is kept: the sweep peaks at +8.5 dBFS and the codec clips it, as D43 keeps the levels of
batch 4.

## D53. poisson-cloud: occurrences 1..1000 on the Gen route, with a log taper (2026-11-17)

Task design-adapted1, cycle 8; issue 98e8d8b8 (D51's open point). The gen~ patch declares `occurrences` with
`min=1` and no maximum, and the Max export clamps it to [1, 1] (`set_occurrences`, `outputmax = 1`). OwlProgram's
GenPatch sets every mapped parameter each block, so on the OWL Gen route every burst was one pulse. The export
is edited by hand through MODEL_FIXES "gen" (D47): the setter clamps to 1..1000 and the parameter's range is
1..1000, the Faust port's, so the knob gives the same value on both routes (the export's default 16 is kept).
`tools/native/check-steps.py --ranges` sweeps every continuous parameter of a model through GenPatch and checks
it against the Faust slider's range and taper (it fails on the unedited export); the native rows are rendered
on both patched sources (bit-exact). occurrences also gets a log taper on both routes, as interval (D51): over
three decades, linear put the default 16 at 1.5% of the knob's travel; log puts it at 40%.

## D54. The routed outputs in the mappings, and the Witch's second gate (2026-11-17)

Task design-adapted1, cycle 8, by D49. A routed output of an adapted model (params.json `"outputs"` other than
left and right) is mapped like a parameter: a row in the model's DESIGN.md Mapping table and in each device
table of [mappings.md](mappings.md), named as its Faust bargraph (`state>`, `count>`, `gate1>`, ending with `>`),
with its OwlProgram id (`PARAMETER_F`, `PARAMETER_G`, `PUSHBUTTON`, `BUTTON_B`, `BUTTON_F`) and the jack it
drives on that device (`CV out 1`, `CV A out`, `Trigger out A`, `Port 6 (output)`...), or `none (...)` where the
device has none. `scripts/check-design.py` checks the rows against params.json, that the device writes that id
(docs/devices.md), and that on the Genius the first two output parameters take CV A out and CV B out in
params.json's order. A new gate target, `"B6"` (`BUTTON_F`), is the Witch's gate out 2 (`Witch/Src/Witch.cpp`
setGateValue; the other devices ignore `BUTTON_F`), so a model with two trigger outputs has a gate jack for each
on the Witch, as on the Genius (B2, trigger out B); a gate output may then need a `"name"` of its own
(bernoulli-gate's pulse B on B6 is `gate2f>`). Why: G1 puts extra outputs on CV and gate outputs where a device
has them, and G2 records every control of a model on every device; the jacks a player patches are controls too.

## D55. PH4 batch 1: ids by importance and the routes (2026-11-17)

Task design-adapted1, cycle 8. Ids by importance (D3), so the four-knob devices play what matters:

- bernoulli-gate: the port's order is kept (probability A, trigmode B, frequency C).
- poisson-cloud: interval A, jitter B, occurrences C, loop D, width E (the port's order was occurrences,
  interval, width, loop, jitter): the rate and the Poisson character first; loop on a knob, since without it a
  burst ends and the model waits for the next start trigger; width (the pulses' duty) is the one left at its
  default on the Modular and Lich.
- cswitch-tremolo: rate, depth, pwm, filter_depth, slope on A..E, then time_rand, rand_pan, min_freq, max_freq,
  q, reset on AA..AF (the port's order had time_rand on B and filter_depth on AB): the band-pass is on by
  default and the loudest part of the sound, so its depth gets a knob everywhere.

Routes, by D10's order (agreement, the platform limits, CPU), and then by the gate outputs, the one place the
routes differ on a device (D49): the Gen route's gate is high for each block that holds a pulse, the Faust
route's holds a pulse 256 samples (5.3 ms).

- bernoulli-gate: **Faust**. Bit-exact; both fit every platform (OWL1: Faust 52116 bytes, Gen 18460); Genius
  3% against 2%. Its pulses are one sample long: the Gen route's gate is one block, 0.67 ms on the 32-sample
  devices (Modular, Magus, Lich), the Faust route's 5.3 ms on every device.
- poisson-cloud: **Gen**. Bit-exact with D53; OWL1 Gen 19324, Faust 55964 bytes; Genius 2% against 3%, and half
  the host cost. Its pulses have a width, which the Gen route's gate follows to the block; the Faust hold adds
  5.3 ms to each pulse and merges pulses less than about 11 ms apart.
- cswitch-tremolo: **Faust**. Agreement -54.2 dB re RMS (single precision); OWL1 Faust 57652, Gen 24516 bytes;
  Genius 7% on both, the host 17.0 against 23.2 ns/sample. Its grain start is a one-sample impulse, as
  bernoulli-gate's pulses.

Genius rows of both routes with these ids: v22.4.0, OWL3, block 128 (`results/device-genius.md`).

## D56. The web page shows an adapted model's routed outputs (2026-11-17)

Task design-adapted1, cycle 8, by D38 and D49. The page plays what the device's audio outputs play: the port
outputs params.json routes to left and right (summed), from the OwlProgram web build, as on a device; it does not
mix the CV and gate outputs into the audio. It shows them instead: under the mapping table, an outputs table
lists each routed output, its OwlProgram id, the jack it drives on the chosen device (docs/mappings.md, D54), and
its live value from the build (an output parameter's 0..1, a gate on or off), and says which port outputs the
left and right audio carry. `scripts/web-data.py` writes them (`outputs`, `audio` in data/models.json) and
`scripts/check-web.py` checks them against params.json and mappings.md. Why: a trigger or a slow CV mixed into
the audio would be heard as clicks and offsets the device does not make; shown, the player sees the jacks work.
The worklet keeps a gate set in any block until the next meter update (20 Hz), so a 5 ms trigger shows. The
page also gets a clock source, a 1 ms pulse on input 1 four times a second and silence on input 2, for the
trigger inputs of bernoulli-gate and poisson-cloud (the stereo loops drive poisson-cloud's start and stop at
once, which keeps it stopped, as on a device fed the same signal on both inputs); `tools/webtest` plays them
with it.

## D57. aether-particle: ids by importance (2026-11-17)

Proposed by task aether-particle-design (cycle 8), numbered by the Curator; by D3, D11, D26 and D42. The 23
parameters are ordered by how much they shape the sound, not by declaration: g_density, g_size, g_pos, g_pitch,
g_mix on `A`..`E` (the knobs of every panel); g_std_density, g_std_size, g_std_pos, g_window, g_regen, g_prob,
r_mix, freeze on `AA`..`AH` (Magus ports 9-16); r_size, r_decay, r_tilt, r_speed on `BA`..`BD` (Magus ports 17-20,
chosen with defaults near half travel because the Witch takes `BA`..`BD` as its CV in 1-4 attenuations, issue
7adb8c30); g_crush, r_absorb, r_depth, g_skew, clear, gainout on `BE`..`BH`, `CA`, `CB`, beyond a Magus3's 20.
Ranges and defaults unchanged; log tapers on g_density and r_speed (D4), g_size and g_std_size linear (D19).
Why: the declaration order put gainout, clear, freeze, g_mix and g_prob on the five knobs.
`patches/aether-particle/DESIGN.md`.

## D58. aether-particle is not built for the Modular (2026-11-17)

Proposed by task aether-particle-design (cycle 8), numbered by the Curator; issue 10d9e002, as D45. Both routes
fit OWL1's 64K of patch flash, but each needs 8.0 MB of heap (two 20-second grain buffers, 2 x 3.84 MB,
`results/heap.md`), eight times the Modular's 1M. A buffer short enough (about 2.5 s) changes the model, since
`g_pos` is a percentage of it, and it cannot be per platform (D45). Its Modular rows in `docs/mappings.md` list
the defaults and "not on the Modular".

## D59. Route of aether-particle: Gen (2026-11-17)

Proposed by task aether-particle-design (cycle 8), numbered by the Curator; by D10. The routes agree to -82.9 dB
re RMS at the defaults, both fit OWL2 and OWL3 (heap about 8.04 MB against 8M), and the Gen route costs half:
59.3 against 117.4 ns/sample on the host, and on the Genius (v22.4.0, OWL3, block 128) 19..31% against
51..61%. By the clock ratio the Faust route would be over 100% on the 168 MHz OWL2 units, so Gen is the only
route that may run there; an OWL2 device row will tell.

## D60. The web builds link a libowlweb.a built from the session's OwlProgram (2026-11-17)

Proposed by task aether-particle-design (cycle 8), numbered by the Curator; issue 524a5a0e. The prebuilt
`vendor/owl-libs/libowlweb.a` had an empty `setSystemTables`, so on the web build the fast pow/exp/log
functions (`basicmaths.c`, which the Faust architecture maps pow, exp and log to) read a null table: every Faust
web build computed them wrongly (ufo's LFO phase moved in quarter steps). OwlProgram `2ee57b7b` fills the tables
at the firmware's precisions, and `tools/owl-build` builds `Libraries/libowlweb.a` from the session's OwlProgram
whenever its library sources change, so an OwlProgram fix reaches the web builds. Every web build on the page
was rebuilt with it (Curator, cycle 8).

## D61. lorenz-rossler-chaos's adaptation (2 in / 4 out) (2026-11-17)

Proposed by task adapted-batch2 (cycle 8), numbered by the Curator; by D49. x (out1) on the left, y (out2) on
the right, the zero-crossing trigger (out4) on PUSH; z (out3) is not routed, since it is bipolar and an output
parameter is 0..1 (issue 41230a9f). Both inputs stay audio inputs (the injection on x and the speed CV). speed
(0.01..1000) gets a log taper (D4): linear, its default 150 sat at 15% of the knob. system is a threshold at 0.5,
not stepped. Ids: speed A, param_rho B, drive C, system D, inject E.

## D62. offset-spline-random's adaptation (2 in / 4 out) (2026-11-17)

Proposed by task adapted-batch2 (cycle 8), numbered by the Curator; by D49, D47, D39. The mix (out1) on the
left, the stepped walk (out4) on the right, the trigger (out2) on PUSH; the spline walk (out3) is not routed
(bipolar, issue 41230a9f; out1 carries it when mode is on, the default). The inputs stay audio inputs (the
signal through the comb and the external clock, as D51). trigmode and mode are stepped (2 steps); frequency gets
a log taper (D4). The Gen export is edited (D47): it clamped frequency to 0..1 Hz, leaving its 20 Hz default out
of reach; it now has the Faust range 0.01..500 Hz. Ids: frequency A, range B, amp C, mode D, trigmode E.

## D63. ufo-core-simple's adaptation (6 in / 1 out) (2026-11-17)

Proposed by task adapted-batch2 (cycle 8), numbered by the Curator; as ufo's (D46, D47). freq (0.01..1000 Hz,
log) and trig replace inputs 1 and 6 (trig is also button B1 on the Faust route); inputs 2..5, added to exp1,
expc, oneshot and shotnumbers, are 0; out 2 repeats out 1. oneshot is stepped (D39). The export is edited (D47):
no input is read (it dereferenced 6 input pointers where GenPatch gives 2), a second output, and the Faust
ranges. The level is kept, as D43: with expc over 1 the output passes full scale (+26.7 dBFS at exp1 3.5, expc
2). Ids: freq A, exp1 B, expc C, shotnumbers D, oneshot E, trig AA.

## D64. OwlProgram's genlib gains spline6_interp (2026-11-17)

Proposed by task adapted-batch2 (cycle 8), numbered by the Curator. OwlProgram `f872cb7d` adds
`spline6_interp` (6-point, 5th-order B-spline) to `GenSource/genlib_ops.h`, copied from Max 9's genlib (MIT):
Max 9 exports that use interp "spline6" (offset-spline-random) did not compile against OwlProgram's older
genlib.

## D65. Bipolar outputs on output parameters (2026-11-17)

Task design-adapted2 (cycle 9); issue 41230a9f; amends D49, D61, D62. An output parameter (F, G, H: a CV out)
is 0..1, so a -1..1 output routed to it lost its negative half. An entry of params.json `"outputs"` may say
`"bipolar": true` (only on a parameter output): the value sent is (x + 1) / 2, after any `"per"` division, on
both routes: the Faust bargraph reads `(x + 1) / 2`, the Gen route's `gen_output_map` entry ends with `true`
(OwlProgram `e9a9c94f`, `GenOutputMapping.bipolar`, applied to the block mean), and `tools/native/render.py`
renders it the same way; `scripts/check-patches.py` checks both routes against params.json. With it,
lorenz-rossler-chaos's z (out3) and offset-spline-random's spline walk (out3) go to F as `z>` and `spline>`.

## D66. PH4 batch 2: the routes (2026-11-17)

Task design-adapted2 (cycle 9), by D49, D55 and D48. The three are designed and mapped on the five devices with
the ids of D61-D63 (their DESIGN.md); on the Genius (v22.4.0, OWL3, block 128) every route runs at 3-8% CPU.

- lorenz-rossler-chaos: **Faust**. Bit-exact with Gen; Gen costs half (4% against 8% on the Genius, 23.6
  against 53.1 ns/sample on the host, the Faust port's `keep()`), but the zero-crossing trigger is a one-sample
  pulse, which the Gen route turns into a one-block gate (0.67 ms at block 32) and the Faust route holds 5.3 ms,
  as bernoulli-gate (D55). Above about speed 300 the crossings come under 10 ms apart and the held gate merges
  them; there the trigger is a texture, not a clock.
- offset-spline-random: **Faust**, for the same trigger, and the cheaper on the host (14.4 against 21.6
  ns/sample; 6% and 5% on the Genius). The routes agree within 2.3e-6.
- ufo-core-simple: **Faust**, as ufo (D48): only the Faust route also puts trig on the first button (the
  devices' pushbutton, button 1 and gate / trigger in A). Bit-exact, 3% on the Genius either way.

None of the three has a parameter on BA..BD, so the Witch's CV in 1-4 attenuations keep the firmware's default
at load (issue 7adb8c30). Their trigger inputs (offset-spline-random's external phase on audio in 2) stay audio
inputs (D51, D62).

## D67. The Witch's BA..BD: defaults near the CV attenuation default (2026-11-18)

Proposed by task witch-triggers (cycle 9), numbered by the Curator; issue 7adb8c30. On the Witch, PARAMETER_BA..BD
set the attenuation of CV in 1-4 (OpenWare `Witch/Src/Witch.cpp`, `setAnalogValue`: gain value / 4096, 0..x1);
the firmware sets them to `CV_ATTENUATION_DEFAULT` 2186 (x0.53) only at power-on, and a patch change keeps the
last value, so one patch's setting persists into the next. Both routes send every parameter's default at load.
Rule: a parameter on BA..BD starts within 0.05 of 2186/4096 (0.53) of its travel on both routes (taper and steps
applied as OwlProgram does); any other parameter takes an id from BE on. BA..BD are not left free, because they
are the Magus's ports 17-20. `scripts/check-design.py` checks it over every model (in `make check`). volt-syphon
broke it (its CV in 1 loaded dead): rise, fall and gate_gainin move from BA..BC to BE..BG; aether-particle passes
(x0.50..0.55).

## D68. Device buttons and gate ins reach bernoulli-gate's and poisson-cloud's triggers (2026-11-18)

Proposed by task witch-triggers (cycle 9), numbered by the Curator; issue a13e3dbd; amends D50, D53, D55. Both
models read their triggers from audio in 1 (and 2) only. params.json gains `"buttons"` ([{name, owl}]): on the
Faust route a `button("ButtonA [OWL:B1]")` (and `ButtonB [OWL:B2]`), as ufo (D48); on the Gen route a parameter
of the same name added to the export through MODEL_FIXES "gen" (D47), which OwlProgram's GenPatch maps to
BUTTON_A / BUTTON_B by name. `scripts/check-patches.py` checks both routes have them; `check-design.py` checks the
DESIGN.md and docs/mappings.md button rows against the buttons each device reads. Buttons are read once per
block (up to 2.7 ms late at block 128). They read BUTTON_A, not PUSHBUTTON, so the models' gate outputs (PUSH)
cannot feed back.

- bernoulli-gate's external trigger is a rising edge of audio in 1 through 0.1 or a rising edge of ButtonA,
  instead of the port's every falling sample or upward zero crossing, which fires on about half the samples of
  an unpatched input's noise, twice per clock period and on every sample of an AC-coupled gate's decay; a 0..1
  phasor still triggers once per cycle.
- poisson-cloud: a rising edge of ButtonA starts a burst (an edge, so a held button or long gate starts it
  once); ButtonB held stops it. Audio in 1 and 2 work as before.

## D69. Licenses by rule (2026-11-18)

Proposed by task release-draft (cycle 10), numbered by the Curator. Which file is under which license is the
RULES table of `scripts/check-license.py` (glob, license; the first match applies), shown in ATTRIBUTIONS.md by
`scripts/readme.py` with a generated row per patch dir. A new kind of file needs a rule: `make check` fails on a
file no rule matches, and on a Faust source or DESIGN.md without its MIT notice or a Gen export without its
GPLv3 header. A new model needs no hand edit of ATTRIBUTIONS.md.

## D70. delays-delays's adaptation (2 in / 20 out) (2026-11-18)

Proposed by task port-delays (cycle 11), numbered by the Curator; by D46, D47, D49, D67. The odd outputs out1,
out3..out15 are summed on the left and the even ones on the right (in stereo mode the port's out1, out2; in
16-channel mode neighbouring ring positions alternate sides); the tap hit pulse out18 goes to PUSH, the input
onset trigger out17 to B2 and B6, the last hit tap's amplitude out20 (0..1) to F; the hit tap index out19
(0..31) is not routed. Both inputs are audio, so nothing becomes a parameter (D46), and there is no trigger
input (D68 does not apply).

- Delay lines: the three 1500000-sample lines (31 s) are 262143 samples (a 262144 ring) on both routes; the taps
  read at most 5000 + 250 ms back (252000 samples at 48 kHz), so the output is the same. The Gen export is edited
  through MODEL_FIXES "gen" (D47): buf_taps declared with the content the patch loads, the shorter lines, the
  Faust ranges instead of 0..1.
- D67: offset and smooth_time move from BA, BB to BE, BF (defaults 0 and 0.9).
- The Faust route's MC bus `bus(c, n) = bstep(c, n, bus(c, n - 1))` (16 channels x 32 taps) is rewritten through
  MODEL_FIXES "faust" as a bank of wires, the same sums in the same order: faust 2.88 did not finish compiling the
  port's form (28 min, 18 GB). The routes agree within 0.0021 (at the first sample of each tap's arrival only, a
  read fraction quantized to the float32 ulp of the ring index).
- Ids by importance (D42/D57): mix, feedback, f_mix, f_end, spread on A..E; clear and f_direction stepped (D39);
  f_start and f_end log (D4); mc_mode continuous (a crossfade of the two modes).

## D71. delays-delays is not built for the Modular (2026-11-18)

Proposed by task port-delays (cycle 11), numbered by the Curator; as D45 and D58. Each route needs 3.15 MB of
heap (three 1 MB delay lines, `results/heap.md`), three times the Modular's 1M. The Faust route is also over
OWL1's and OWL2's flash at -O3 (32 taps unrolled); whether the Faust route is built at -Os on OWL2 or only the
Gen route is offered there is left to the model's design task.

## D72. ufo-core's adaptation (12 in / 1 out) (2026-11-18)

Proposed by task port-ufocore (cycle 11), numbered by the Curator; as ufo (D46, D48) and ufo-core-simple (D63).
in1 (frequency) and in12 (trigger) become the parameters freq (0.01..1000 Hz, log, default 1) and trig (0/1);
in2..in11, which the port adds to the ten parameters, are 0; out 2 repeats out 1. The export is edited (D47): no
input is read (GenPatch gives 2 buffers, the export dereferenced 12), a second output, every parameter clamped
to the Faust range. lfosel is stepped in 6, oneshot, invert and unipolar in 2 (D39). Ids as ufo (D3): freq A,
lfosel B, exp1 C, exp2 D, gain E, expc AA, offset AB, oneshot AC, shotnumbers AD, invert AE, unipolar AF, trig AG.

## D73. Button B1 reaches ufo-core's trigger on both routes (2026-11-18)

Proposed by task port-ufocore (cycle 11), numbered by the Curator; extends D68 to ufo-core. The trigger is the
larger of trig (AG) and button B1 on both routes: Faust `button("ButtonA [OWL:B1]")`, on the Gen route an export
parameter ButtonA added through MODEL_FIXES "gen", which GenPatch maps to BUTTON_A by name; read once per block.
ufo and ufo-core-simple still read B1 on the Faust route only (backlog ff2d6b1a).

## D74. OWL server patch records are generated from params.json (2026-11-18)

Proposed by task owlserver-check (cycle 11), numbered by the Curator; `docs/owlserver.md`. A model's record on the
OWL server (the parameters the server's patch builder writes into Source/metadata.h) is generated by
`tools/owlserver/record.py` from params.json: names equal to the gen~/Faust names, ids equal to the OWL ids,
output parameters listed with io output, PUSH outputs left out. For server builds to match the loop's, OwlProgram
feature/bruckert gains room for 40 parameters in PatchMetadata (`b993c2cf`) and GenPatch leaves the outputs to
the output map when a metadata.h is present (`c3f68a56`). What the server itself would need (device control past
H, per-model Faust options, OWL3) is escalation ESC4 (issue 9b1f72b8), for the operator.

## D75. delays-delays's route: Gen, provisional (2026-11-18)

Proposed by task design-delays (cycle 12), numbered by the Curator. The routes agree within 0.0021 (D70) and
both are estimated over 100% of the Genius (D77), so neither agreement nor CPU decides. Gen is the only route
that builds for OWL1, OWL2 and OWL3 (33156, 33156, 31036 bytes); Faust builds only for OWL3 (197244, D76). A
lighter adaptation (backlog a653ddb0) and its Genius rows settle it; Faust would be favoured there for its held
5.3 ms gates and its 22% lower host cost. `patches/delays-delays/DESIGN.md`.

## D76. delays-delays's Faust route is not built for OWL2 (2026-11-18)

Proposed by task design-delays (cycle 12), numbered by the Curator; settles what D71 left to the design task.
The Faust route is over OWL2's 144K at -O3 (197244 bytes); it would fit at -Os (121052), but `tools/owl-build`
keeps -Os on OWL1 only (D23): an OWL2 Faust build of a patch that cannot run on a 168 MHz F427 gains nothing,
and -Os on OWL2 would change other models' builds or need a per-model option. The Witch, Magus and Lich get the
Gen route on either platform.

## D77. delays-delays is not loaded on any device as ported (2026-11-18)

Proposed by task design-delays (cycle 12), numbered by the Curator. Its native cost is 5.2% (Faust) and 6.7%
(Gen) of real time on the host, twenty times the dearest other model; on the other models the Genius CPU % is
30..90 times the host's, so delays-delays would take an estimated 150..600% of a Genius (64 ladders with a tanh
and an exp a sample). Under the hardware rule (load only builds well under 100%) its Genius rows are `not-run`
with the estimate (`results/device-genius.md`) until a lighter adaptation's native cost says otherwise.

## D78. ufo-core's route: Faust, provisional (2026-11-18)

Proposed by task design-ufocore (cycle 12), numbered by the Curator. Both routes are bit-exact, fit every
platform and read button B1 (D73), so the trigger does not decide. Faust costs about half of Gen on the host
(13.8 against 24.6 ns/sample) and is ufo's route, the same program. A Genius row of both routes (backlog
048d43d1) settles it. `patches/ufo-core/DESIGN.md`. Settled by D110 (Genius rows, 2026-11-20).

## D79. ufo and ufo-core-simple read button B1 on both routes (2026-11-18)

Proposed by task design-ufocore (cycle 12, issue ff2d6b1a), numbered by the Curator; extends D68 and D73 to ufo
and ufo-core-simple and amends the reasons of D48 and D66. The trigger is the larger of trig and ButtonA on both
routes (Faust `button("ButtonA [OWL:B1]")`, the Gen export parameter ButtonA through `gen_button_edits`); native
rows stay bit-exact. Their routes stay Faust, now for cost and continuity rather than the trigger: ufo Faust 16.2
against Gen 19.2 ns/sample on the host (Genius 7% against 6%), ufo-core-simple 5.1 against 8.6 (3% each). Their
Gen Genius rows predate ButtonA (backlog 048d43d1).

## D80. The web page never prints a mapping on the panel (2026-11-18)

Proposed by task web-panels1 (cycle 12, issue 818e719a), numbered by the Curator. A device panel shows only what
the device prints. A mapped control is shown by a highlight (a knob's value arc, a jack's ring, an encoder's
dot), its tooltip (parameter, id, value) and a legend under the panel, linked both ways to the mapping table;
unmapped controls are dimmed. The same on every device: the Witch (7909e08c) and Lich (5ca7dc0a) build on it.

## D81. Panel colours, caps and fonts follow the product photos (2026-11-18)

Proposed by task web-panels1 (cycle 12, issue 818e719a), numbered by the Curator. Positions and print come from
Rebel Technology's drawings (`web/README.md`); colours, knob caps and fonts, which the line drawings lack, from
the rebeltech.org product photos, and the photo wins where the two differ (the Genius title font). Modular and
Genius: aluminium, black print, white knobs; Magus: black with white encoders. The web of lines on the Magus
desktop photo, absent from MagusEurorack.svg, is not drawn (revisit with the Witch's line art, 7909e08c).

## D82. tools/webtest renders into Chrome's fake audio output (2026-11-18)

Proposed by task fix-webtest (cycle 13, issue be6e8ae1), numbered by the Curator. Chrome runs with
`--disable-audio-output`, so the page, worklet and patch code run in real time into Chrome's fake output stream
and the test does not depend on the host's sound device (on 2026-11-18 the Mac's output stopped pulling audio
and every view failed with the audio clock standing still). The load step fails, saying so, if the audio clock
does not advance (over 0.02 s in 0.3 s). `tools/webtest`, `web/README.md`.

## D83. delays-delays's lighter adaptation (2026-11-18)

Proposed by task delays-lite (cycle 13, issue a653ddb0), numbered by the Curator; extends D70 and supersedes
D77. Both routes are rewritten in `MODEL_FIXES["delays-delays"]` (`scripts/prepare-patch.py`), each replaced
vendored region sha256-checked: 8 of the 32 taps (0, 4, 9, 13, 18, 22, 27, 31) with their times, amplitudes,
cutoff, spread and ring positions, the tap sums times 2 (the 32 taps' power); one ladder a tap on its mono; the
cutoffs, dry/wet gains and ring positions once a block, smoothed; the ring folded to stereo per tap (out3..out16
silent, routing unchanged); a [3/2] Pade tanh; constant tap times (smooth_time kept declared, no effect); exact
delay reads; the onset line carrying the trigger's edges. Every parameter, id, input and output is kept
(`docs/mappings.md` unchanged). Native cost 85.1 (Faust) and 98.8 (Gen) ns/sample, from 1084.6 and 1397.1: an
estimated 12..37% and 14..43% of a Genius, so its builds may be loaded; the routes agree within 0.00026.
`patches/delays-delays/DESIGN.md`.

## D84. delays-delays's route: Faust, provisional (2026-11-18)

Proposed by task delays-lite (cycle 13), numbered by the Curator; supersedes D75. With D83 both routes build
for every platform and are estimated well under a Genius; Faust is cheaper on the host (85.1 against 98.8
ns/sample) and holds 5.3 ms gates. Its Genius rows (backlog 048d43d1) settle it. Settled by D110 (Genius rows, 2026-11-20).

## D85. delays-delays's Faust route is built for OWL2 (2026-11-18)

Proposed by task delays-lite (cycle 13), numbered by the Curator; supersedes D76. The lite Faust route fits
OWL2's 144K at -O3 (65252 bytes), so the Witch, Magus and Lich get the Faust route on either platform. Its OWL2
CPU is unmeasured and may be near budget at 168 MHz. The heap (3.15 MB) still keeps it off the Modular (D71). Amended by D111: not offered on OWL2 firmware.

## D86. The Witch panel follows Witch.svg and witch.rebeltech.org (2026-11-18)

Proposed by task web-witch (cycle 13, issue 7909e08c), numbered by the Curator; builds on D80 and D81. Labels as
printed (A-E over the knobs, F, G, 5, 6 by their LEDs, 1-4 over the buttons, the printed symbols on the in, out
and 9 V jacks); the line-art web of Witch.svg (every chord of 12 points round the Mode button, clipped to the
face); black knobs with a white pointer and tick scale, white translucent buttons, a hex-nut DC jack, USB A and
B. Knob E's takeover LEDs are the two by F and G (Witch.cpp, instructions.html). Positions and styles only,
nothing copied. `web/devices.js`, `docs/devices.md`.

## D87. The Lich panel follows Befaco's Lich v1 user manual (2026-11-19)

Proposed by task web-lich (cycle 14, issue 5ca7dc0a), numbered by the Curator; builds on D80 and D81. The
manual's page 2 panel overview, the only drawing of the Lich, is measured (scaled to 60.6 x 128.5 mm, centres to
about 0.3 mm); the colours and styles come from it (grey zones, white pads under red output jacks, scale rings),
nothing is copied. The four hardware CV attenuators are drawn inert (no patch reads them, the page does not
simulate CV). The gate-out LED shows the patch's PUSHBUTTON or BUTTON_C. Page 3 settles the knob + CV summing
(0-10 V, attenuated). `web/devices.js`, `docs/devices.md`.

## D88. The web test checks each button by its kind (2026-11-19)

Proposed by task webtest-button (cycle 14, issue 2fa19418), numbered by the Curator. Each button a model reads
has a kind, in `scripts/web-data.py` `BUTTON_KINDS` and the data's `buttons[].kind`: `trigger` (silent with the
input silent, fired by a press: bernoulli-gate, poisson-cloud's ButtonA), `reset` (a free-running LFO whose
press restarts the phase: ufo, ufo-core, ufo-core-simple; tested by stopping the LFO half a cycle on and
checking the press makes a jump) and `stop` (ends a burst: poisson-cloud's ButtonB). A new button model needs a
kind; `scripts/web-data.py` fails without one. `tools/webtest`, `web/README.md`.

## D89. The tools' external paths come from environment variables (2026-11-19)

Proposed by task release-defaults (cycle 14, issue 4e8ce098), numbered by the Curator. `OWLPROGRAM`,
`OWL_LIBS`, `FAUST_GEN_PATCHES`, `NATIVE_PYTHON`, `OWL_PYTHON` and `OWL_LOCK` name the external checkouts,
Pythons and the device lock; the loop's vendored paths under `$LOOP_ROOT/vendor` are fallbacks only when
`LOOP_ROOT` is set, and no committed tool defaults to a private directory. A tool that needs a missing source
stops naming the variable to set; `make check` skips what needs them, saying why. Inside the loop the device
lock is always `$LOOP_ROOT/.owl-device.lock`. `README.md` (Building).

## D90. README's Building section is checked from a fresh clone before each release (2026-11-19)

Proposed by task fresh-build (cycle 15), numbered by the Curator. Before a release, owl-gen-patches and
OwlProgram `feature/bruckert` are cloned into a scratch directory (no prebuilt libraries, no `build/`), with
`LOOP_ROOT` unset and only the variables README tells a reader to set, and README's Building section is followed
word for word: `make libs` in OwlProgram, `make check`, both routes for OWL3, OWL2 and web, and
`tools/native-render`. First checked on macOS (Homebrew tools), 2026-11-19; not yet on Linux. `README.md`
(Building).

## D91. The docs keep their decision history; README's key explains the loop's shortnames (2026-11-19)

Proposed by task release-review (cycle 15), numbered by the Curator. The docs keep the ids of the development
loop that built the repository (cycles, tasks, issue and backlog ids, ESC, PH, G and DEL shortnames) and are not
rewritten for the release; README.md's "Decisions and mappings" section is the key to them, and says the issue
tracker is not published. `README.md`, `docs/release.md`.

## D92. The web test drives Chrome and Firefox; a browser is listed as tested only after a full run (2026-11-19)

Proposed by task web-browsers (cycle 15), numbered by the Curator; builds on D88. `tools/webtest --browser
firefox` runs the same in-page checks in headless Firefox over its built-in WebDriver BiDi (no geckodriver),
served and driven on 127.0.0.1 only. Chrome stays the default, since only Chrome has a fake audio output
(`--disable-audio-output`); a Firefox run plays into the host's sound device at volume 0 and needs a working
output. A browser is listed as tested in `web/README.md` (Browsers tested) only after a full `tools/webtest` run
on every view, or, for Safari, the hand checklist there. `tools/webtest`, `web/README.md`.

## D93. The panels' print is copied as outlined paths from Rebel Technology's panel files (2026-11-19)

Proposed by task web-artwork (cycle 16), numbered by the Curator; backlog c8bd79e7; supersedes D81's fonts for the
Rebel devices. The Rebel Technology logo, the lettering and the line art of the Modular,
Genius, Witch and Magus are copied as outlined paths from Rebel Technology's panel files (the operator's, GPLv3,
prompts/common.md Rights) into the generated `web/panel-art.js` (`scripts/panel-art.py`, `scripts/svgpaths.py`).
No font file is committed. Where a file has its labels only as text (the Genius), the page sets them in the
panel's system font (Helvetica) at the file's sizes and positions, and redraws the name as strokes. The Lich
(Befaco's) keeps a neutral lettering. `web/panel-art.js`, `web/devices.js`, `ATTRIBUTIONS.md`, `web/README.md`.

## D94. The Magus is drawn with the web of lines of its desktop design (2026-11-19)

Proposed by task web-artwork (cycle 16), numbered by the Curator; backlog 7f75ef99; supersedes D81's last
sentence (the web of lines not drawn). The Magus (Eurorack, 20HP)
is drawn with the web of lines from `Magus/designs/Magus.svg`, clipped to the face, with a rim of the face colour
where it crosses the name and logo. That design has the Eurorack layout and is the panel rebeltech.org's photo
shows; `MagusEurorack.svg` clips the same web to the panel's holes, so the printed Eurorack panel may lack it.
Confirmed by the operator, 2026-11-20 (issue e695c943). `web/panel-art.js`, `web/devices.js`.

## D95. OwlProgram ids are named readably and tables sorted by OwlProgram number (2026-11-19)

Proposed by task param-tables (cycle 16), numbered by the Curator; backlog 2470592c. The web page and the prose
name OwlProgram ids "Parameter AA", "Button A", "Pushbutton" (one helper, `web/names.js`), and the web page's
parameter, button and output tables are sorted by OwlProgram number: A..H, AA..AH, BA..BH, CA..CH, DA..DH, then
the buttons by number. Code identifiers keep their form (`BUTTON_A`, `PARAMETER_F` in backticks, GenPatch's
`ButtonA` as a parameter name, Faust labels); `docs/mappings.md` keeps GenPatch names as its documented key. The
patch READMEs' parameter tables keep the Faust declaration order; only the names change. `web/names.js`,
`web/app.js`, `scripts/patch-readme.py`, `scripts/web-data.py`, `scripts/check-design.py`.

## D96. Every parameter and button is playable from the web page's tables (2026-11-19)

Proposed by task param-tables (cycle 16), numbered by the Curator; backlog 2470592c; builds on D88. Each
parameter's Value cell, mapped or not, is an up-down control like the drawing's knobs (drag, wheel, arrow keys,
shift for fine, double-click for the default). Each button's State cell is a held button (pointer, Space/Enter)
that presses the button in the patch on every device, also one without it; a table press of the first button
sends `PUSHBUTTON` together with `BUTTON_A`, as the devices' first buttons do. `tools/webtest` checks both.
`web/app.js`, `web/tables.css`, `tools/webtest`.

## D97. The Magus port LEDs light in the firmware's colour tables (2026-11-19)

Proposed by task magus-web (cycle 17), numbered by the Curator; backlog dea4433a item 4. The web page's Magus
port LEDs use the firmware's colour tables, sampled (every 16th entry and the last) from OpenWare's `Source/*.h`
(the operator's, prompts/common.md Rights) into the generated `web/magus-leds.js` (`scripts/magus-leds.py`). The
firmware's default pair, purple-blue-cyan for inputs and orange-red-pink for outputs, is chosen in one place
(`MAGUS_LEDS` in `web/devices.js`). An input port lights from its parameter's value, an output port from the
patch's output value (the meter messages); unused ports stay dark. PWM levels are shown sRGB-encoded.
`web/magus-leds.js`, `web/devices.js`, `web/app.js`, `ATTRIBUTIONS.md`.

## D98. Routed outputs are shown and cross-highlighted on the drawing (2026-11-19)

Proposed by task magus-web (cycle 17), numbered by the Curator; backlog dea4433a items 1 and 3. A routed output
is marked (a dashed ring) on the drawing at the jack, port or LED its `docs/mappings.md` Jack text names (the
controls' `outs` lists in `web/devices.js`), with a legend row and its live value, and is cross-highlighted with
its outputs row and legend row as a parameter is. Every highlight follows each selection change of an encoder.
`web/devices.js`, `web/app.js`, `web/style.css`, `tools/webtest`.

## D99. The Magus encoder R shows encoder L's parameter list on the OLED (2026-11-19)

Proposed by task magus-web (cycle 17), numbered by the Curator; backlog dea4433a item 2. Turning or pushing the
Magus encoder R shows encoder L's parameters on the OLED as the firmware's selection list does
(`drawGlobalParameterNames`: title, previous, selected inverted, next), until another control moves. Unlike the
firmware, the page's list wraps around and a push of R steps rather than opening the Status page (`web/README.md`).
`web/devices.js`, `web/app.js`.

## D100. Sources of generated web assets are committed so the generators run offline (2026-11-19)

Proposed by task magus-web (cycle 17), numbered by the Curator; backlog 09fba841. A generator's source that is the
operator's but hosted outside the vendored repositories (the Witch print, witch.rebeltech.org
`img/WitchSubTract.svg`) is committed unchanged under `scripts/data/`, with its URL, fetch date and checksum, a
license rule and an `ATTRIBUTIONS.md` entry; the generator defaults to it and reproduces its output byte for byte.
`scripts/data/WitchSubTract.svg`, `scripts/panel-art.py`, `scripts/check-license.py`.

## D101. The Faust route's CPU excess on the OWL is structural and not chased by port changes (2026-11-19)

Proposed by task perf-research (cycle 17), numbered by the Curator; backlog 9e4b09ad; `docs/performance.md`.
The Faust route's extra CPU comes mainly from `select2` evaluating both branches every sample, where the gen~
codebox runs the work only on events or in the taken branch (finding F1); on the OWL it adds newlib calls under
`-fno-builtin` (F2) and the `-mem` pointer indirection (F3). Port source changes to close the gap are made only
where a model's chosen Faust route needs headroom (backlog da8ce7d4); route choices on CPU grounds keep
preferring Gen where it is lighter (D10's order: agreement, then the platform limits, then CPU).

## D102. faustmath.h maps the rounding and root functions to builtins on OWL3, after a device A/B (2026-11-19)

Proposed by task perf-research (cycle 17), numbered by the Curator; provisional. OwlProgram's
`FaustSource/faustmath.h` should map `floorf`, `ceilf`, `sqrtf`, `rintf` and `roundf` to `__builtin_*` on OWL3
(single Cortex-M7 instructions instead of newlib calls under `-fno-builtin`), as a separate, minimal OwlProgram
commit, once a Genius A/B confirms the gain (backlog 1ac4cde5, then 96648da9). Settled by that A/B: D112.

## D103. Graphical patching starts with self-patching on one device, then several, in one rack worklet (2026-11-19)

Proposed by task patching-research (cycle 18), numbered by the Curator; provisional, post-launch; backlog
74b707e5, [patching.md](patching.md) section 3. Graphical patching on the web page (DEL6) starts with CV and gate
self-patching on one device (phase 1), then several devices side by side (phase 2), on one cable model and a
single "rack" AudioWorklet that holds every build (not one worklet per device): one AudioWorklet runs several
OwlProgram web builds as independent instances, and audio between worklets costs a block per loop. Settled by
the answer to ESC6 (c8c16bf7) when the phases are scheduled (backlog 6672c95a).

## D104. A cable carries volts, and an input adds to its control's value as on the hardware (2026-11-19)

Proposed by task patching-research (cycle 18), numbered by the Curator; provisional, post-launch;
[patching.md](patching.md) section 3. Each jack converts with its device's range (docs/devices.md); an input adds
to its control: Lich and Modular knob + CV x attenuator, Genius encoder + CV + offset, Witch knob + CV x
attenuation (D67), Magus encoder + CV. The ranges the docs lack (Genius CV and trigger levels, Modular CV in,
Witch outputs, gate levels) are asked of the operator in ESC6. Settled with D103.

## D105. Several cables into one input are summed, gates OR-ed (2026-11-19)

Proposed by task patching-research (cycle 18), numbered by the Curator; provisional, post-launch;
[patching.md](patching.md) section 3, decision 2. As in gen~ and Voltage Modular, since the page has no mixer
module to fall back on; the sum shows on the destination's second arc. Settled with D103.

## D106. Like-to-like cables only in patching phases 1 and 2 (2026-11-19)

Proposed by task patching-research (cycle 18), numbered by the Curator; provisional, post-launch;
[patching.md](patching.md) section 3, decision 3. CV to CV, gate to gate, audio to audio; audio to CV and CV to
audio are optional in phase 3. Settled with D103.

## D107. Patches are saved in the URL hash with a version, and today's links still load (2026-11-19)

Proposed by task patching-research (cycle 18), numbered by the Curator; provisional, post-launch;
[patching.md](patching.md) section 3, "Saving in the URL hash". The hash gets `v=2` with the rack, the cables and
the controls' values; a hash without `v` is read as today's. Settled with D103.

## D108. Every device runs at block 128 in patching phase 1 (2026-11-19)

Proposed by task patching-research (cycle 18), numbered by the Curator; provisional, post-launch;
[patching.md](patching.md) section 3, decision 4. As the page does now; each device's firmware default (32 on the
Lich, Magus and Modular) is revisited with a CPU measurement in phase 2. Settled with D103.

## D109. The Witch's LEDs on the page show the patch's values, not the firmware's (2026-11-20)

Proposed by task web-v1 (cycle 19, issue 7fbe0a23), numbered by the Curator. As the operator asked, LEDs A-D show
the parameter knob A-D drives (knob plus CV, as the patch gets it), F and G the CV outs, 5 and 6 the gate outs.
The firmware lights A-D by the attenuated CV alone and fully during a knob's takeover (`Witch/Src/Witch.cpp:284-300`);
the page has no Mode, so takeover is not drawn. The tooltips state the difference. `web/devices.js`.

## D110. The Genius rows settle ufo-core's and delays-delays's routes: Faust (2026-11-20)

Proposed by task genius-rows (cycle 19, backlog 048d43d1), numbered by the Curator; settles D78 and D84. On the
Genius (v22.4.0, OWL3, block 128) ufo-core runs at 7% (Faust) against 6% (Gen), not clearly cheaper, so it stays
Faust. delays-delays (lite, D83) runs at 54% (Faust) against 49% (Gen); Gen is about 10% cheaper, but the Faust
route's held 5.3 ms gates (D49) decide and both leave ample headroom. `results/device-genius.md`.

## D111. delays-delays is not offered on OWL2 firmware until an OWL2 row says otherwise (2026-11-20)

Proposed by task genius-rows (cycle 19), numbered by the Curator; provisional; amends D85. At 54% of a Genius
(216 MHz Cortex-M7) the lite build is estimated at about 150% (Faust) and 140% (Gen) of a 168 MHz OWL2 unit, over
budget and a watchdog risk. The Witch, Magus and Lich get it on their OWL3 firmware only; the OWL2 build stays,
for a measurement. `patches/delays-delays/DESIGN.md`.

## D112. faustmath.h's builtins are adopted for the Faust route; no -mem is dropped (2026-11-20)

Proposed by task genius-rows (cycle 19, backlogs 1ac4cde5, 96648da9), numbered by the Curator; settles D102.
The Genius A/B ([performance.md](performance.md) section 5): F2 (`__builtin_*` in `FaustSource/faustmath.h`)
lowers aether-particle from 51..59% to 44..53%, volt-drama 25 to 23%, pulsar-synth 6..7 to 5..6%; OwlProgram
`db3e137f` applies it where the FPU has directed rounding (FPv5, OWL3), the Cortex-M4 keeps the library calls.
F3 (no `-mem`) puts the delay lines' state in SDRAM and costs more (volt-drama 25 to 63%): dropped in this form.
The Faust rows of `results/device-genius.md` predate `db3e137f`.

## D113. The Modular's pushbutton LED on the page follows the OWL_MODULAR firmware (2026-11-20)

Proposed by task web-panels (cycle 20, backlog 755bfbf7 part 2), numbered by the Curator; confirmed by the operator
(2026-11-20, ESC7, 7cc0814a, option (a)). Green while a patch runs and the button is up; red while the button is
pressed, the push gate in is high, or the patch sets the Pushbutton, Button A (512 or more) or RED_BUTTON
(`OwlPedal/Src/OwlPedal.cpp:201-215`, `241-264`, `346-348`). `web/devices.js`, `docs/devices.md`.

## D114. The rack worklet resolves jacks by stable ids from the page's `cables` message (2026-11-21)

Proposed by task rack-worklet (cycle 22, PH9 phase 1, backlog 6672c95a); provisional. Every jack and Magus port has
a stable `id` in `web/devices.js`, unique on its device ("cvAi", "cv1o", "g1i", "go", "p6"), with its signal
(audio, cv, gate, midi) and direction (in, out, or io for a Magus port); a cable names its ends as {build, jack id}.
The page sends the whole list in one `cables` message, with what the worklet needs to resolve each build's jacks
(the device's jack data and volts, the model's mapping on it, its parameters and its outputs' jacks), so the
worklet keeps no device knowledge of its own and the node test (`scripts/test-rack.mjs`) runs the same code. A CV
input finds its parameter by the jack's `via` in the model's mapping (Lich, Modular: `knob`; Witch, Genius: `cv`;
Magus: `port`); a source is the model output routed to that jack (`outs`), and an output jack with none carries
0 V. A Magus port is an output when the model routes an output to it, else an input. The worklet answers with the
cables it kept and those it dropped, with a reason (unknown jack, direction, unlike signals, audio). A new build
starts without cables; the page sends the list again after every load and every draw (a device or model change).
Cables are applied after every build of a quantum has run, for the next block (patching.md section 2, CV).

## D115. The Lich's and Modular's CV attenuators are fully open until the page makes them live (2026-11-21)

Proposed by task rack-worklet (cycle 22, backlog 6672c95a); provisional, until patching phase 1 task 2 draws the
pots as controls. Each CV input of the Lich and the Modular has a hardware attenuator (docs/devices.md), whose
position no source gives; the worklet scales the jack's CV by the `gains` of the `cables` message
({"<build>:<jack>": 0..1}), x1 when absent. The Witch's attenuation is the patch's parameter BA..BD of that input,
else the firmware's power-on 2186 / 4096 (D67). The Genius and Magus have none.

## D116. On the page, a CV input adds its volts over its range, limited to 0..range; GENIUS_ADC_OFFSET is the ADC's zero (2026-11-21)

Proposed by task rack-worklet (cycle 22, backlog 6672c95a); provisional. The volts of an input's cables are summed
(D105), limited to the input's unipolar range (0 to 10 V; the Witch 0 to 5 V), divided by the range, times the
attenuation (D115), and added to the control's value, clamped 0..1; a value read from a build that is not finite
counts as 0. The Genius firmware's `GENIUS_ADC_OFFSET` (-120 of 4096, docs/devices.md, Genius) is taken to cancel
the ADC's reading at 0 V, so 0 V adds 0 there as on every device: an unpatched jack, or an empty list, leaves the
page as it was. The Lich's CV out ("approximately 10 V positive") is taken as 10 V full scale; the Modular has the
Genius's ranges by the operator's assumption (docs/devices.md, Voltages). Not stated there, and open: the audio
levels of the Witch, Magus and Lich (unused until phase 3).

## D117. A gate cable reads the patch's routed gate, and presses its input's buttons ORed with the page's (2026-11-21)

Proposed by task rack-worklet (cycle 22, backlog 6672c95a); provisional. A gate output is high while the patch sets
the button of the model output routed to that jack (data: `outputs[].button`), at its device's gate level (5 V),
not by the jack's firmware bits: the web build keeps one button state for presses and the patch's gates, so a
gate in on the Pushbutton read back through a gate out on the Pushbutton would latch. A gate input is high while
any of its cables carries at least its threshold (2 V, D105 OR); going high it presses the input's buttons
(`presses`: the Lich's gate in 1 and the Genius's trigger in A press the Pushbutton and Button A, the Modular's push
gate in too; gate in 2, trigger in B Button B), going low it lets go of those the page does not hold, and a button
the page lets go stays pressed while a cable holds it (the device ORs a gate in with its button). The Witch's
trigger jacks 1-4, which its firmware does not read, take a cable and do nothing; the Magus has no gates.

## D118. Cables are drawn in the panel's SVG, Okabe-Ito colours in turn, with a dark edge and kind-shaped plugs (2026-11-21)

Proposed by task rack-cables (cycle 23, PH9 phase 1, backlog 6672c95a); provisional. The cable layer is the last
group of the panel's own SVG (web/app.js), so it is in millimetres and scales with the drawing; the SVG draws
outside its box (`overflow: visible`) and a cable's sag is cut so that it stays above the panel's bottom edge. A
cable is a cubic Bezier whose two control points hang straight below its ends by 3 mm + 0.35 x its length. The
palette is Okabe-Ito's seven colours without black (orange, sky blue, green, yellow, blue, vermilion, pink: told
apart by the common colour-blindnesses), chosen in turn and changed by the table's Colour button or C on the
pointed-at cable; every wire and plug has a dark edge, so the yellow and sky blue read on the light Modular, Genius
and Magus panels as the blue does on the dark Witch and Lich. A CV plug is a ring (the socket shows through it), a
gate plug a dot. The cables are drawn at an opacity of 0.85 (a slider, 0.15 to 1); the pointed-at and the dragged
cable are opaque and on top; H (or the Hide button) hides them all. The opacity and the hiding are not saved.

## D119. The pointer and the keyboard patch the same way: pick up, put down; a plain click on a jack does nothing (2026-11-21)

Proposed by task rack-cables (cycle 23, backlog 6672c95a); provisional. Pointer: a drag from an unpatched CV or gate
jack makes a cable to the jack it is dropped on, if compatible (D106; not the same pair twice); dropped on nothing,
no cable. A drag from a patched jack takes the plug of its last cable off: dropped on a compatible jack it moves
there (keeping its colour), on its own jack nothing changes, on nothing the cable goes; with Ctrl or Cmd held it
starts a new cable instead. A drop counts on the nearest compatible jack within its hit radius, at least 12 CSS px
(24 across, WCAG 2.2 2.5.8) and at least the socket, at most 6 mm; a move under 4 px is a click. A click on a jack
does nothing (it must not focus the jack either, issue 657db4c3) unless a jack is picked up; a tap on a touch screen
picks the jack up (tap-tap). Keyboard: every jack is focusable (Tab, in the panel's order; the arrow keys go to the
nearest jack that way), Enter or Space picks it up and lights the compatible jacks, Enter on one of them patches,
Enter on the same jack or Escape puts it back, Delete or Backspace removes all the focused jack's cables; the same
keys remove the pointed-at cable or the pointed-at jack's cables. Audio and MIDI jacks are focusable but say they
are not patchable. Announcements go to a status line (`aria-live`) under the cable table.

## D120. A device or model change keeps the cables it can still make and drops the others with a notice (2026-11-21)

Proposed by task rack-cables (cycle 23, backlog 6672c95a); provisional. The page resolves the jacks as the worklet
does (D114: a Magus port is an output when the model routes an output to it) and, at every draw, keeps each cable
whose two jack ids exist on the new device with a compatible signal and direction, and drops the others with a
notice naming them and why ("Port 7 to Port 1 on the Magus (both are inputs in this patch)"). Ids are shared where
the jacks mean the same (`cvAi` on the Lich, Modular, Witch and Genius), so a cable can survive a device change;
phase 2 will give each device its own slot instead.

## D121. The attenuators start fully open, and a second arc shows a modulated parameter's effective value (2026-11-21)

Proposed by task rack-cables (cycle 23, backlog 6672c95a); provisional. The Lich's and Modular's CV attenuator pots
are controls of their jack's gain (D115's `gains`, keyed "0:<jack>"), as the knobs are (drag, wheel, arrow keys,
Home 0, End 1); they start at 1, fully open, as the worklet assumed before, and a double-click opens one fully. Their
positions are not saved until the hash (patching phase 1 task 3). On a knob or encoder whose parameter a cable
modulates (its current one, for an encoder), a thin orange arc just outside the control shows the effective value
the worklet reports with the meter (about 20 Hz); the control's own arc keeps the control's value, so the two
differ by the cables' CV. The Magus port LEDs keep showing the control's value.

## D122. The link is one device's form of v=2, written in readable characters; several devices extend it with `rack` (2026-11-21)

Proposed by task rack-hash (cycle 24, PH9 phase 1, backlog 6672c95a); provisional; settles D107's form for one
device. `#v=2&device=Lich&patch=offset-spline-random&route=gen&cables=cv1o-cvAi.2,go-g1i.0&vals=A:0.42,cvAi:0.5`:
the keys in this order, `route` only when it is not the model's chosen one (as before), `cables` as output-input.colour
by the jacks' stable ids (D114) and the palette index (D118), `vals` as control:position. The page writes it itself
(`web/hash.js`), not with URLSearchParams, which would escape `:` and `,`; every part is letters, digits, `-`, `_`,
`.`, `:` and `,`, so the link reads as written. A hash without `v` is version 1 (device, patch, route) and loads as
before; the page then writes it as v=2. Several devices (phase 2) replace `device` and `patch` with
`rack=Genius:ufo,Lich:offset-spline-random:gen` and prefix each cable end and value with its slot (`1.cv1o-0.cvAi.3`,
`vals=0.A:0.42`), as docs/patching.md section 3 has it; the dots tell the two forms apart, and this version leaves the
slot forms out with a notice rather than guessing a slot.

## D123. The link saves the controls' positions that differ from their defaults, at three decimals (2026-11-21)

Proposed by task rack-hash (cycle 24, backlog 6672c95a); provisional. A value is the control's position 0..1 (what the
knobs, encoders and table Values set, and what the build receives), not the parameter's value in its unit: the same
on both routes, whatever their ranges (D30), and short. Three decimals (the fine step is 0.002), trailing zeros
dropped; a parameter is named by its OwlProgram id ("A", "AA"; unique in a model, stable across devices), an
attenuator (D121) by its jack's id ("cvAi"), parameters first in OwlProgram order, then the device's attenuators. Only
positions that differ from the route's default (as rounded) and attenuators not fully open are written, so a link with
nothing turned is the device, the patch and the cables; reading a link starts from the route's defaults, as choosing
the patch does. Not saved: which parameter an encoder is on, the buttons, the input, the master gain, the cables'
opacity and hiding.

## D124. The link is written with replaceState at most every 350 ms, and read on load and on hashchange (2026-11-21)

Proposed by task rack-hash (cycle 24, backlog 6672c95a); provisional. Every change (a control, an attenuator, a cable,
its colour, the device, the patch, the route) writes the hash with `history.replaceState`, so turning a knob adds no
history entry; a control being turned writes at most every 350 ms and its last position always (browsers throttle
replaceState: Safari refuses more than 100 calls in 30 s). A change of the hash by hand or by a script (hashchange)
reads it as a new link: the page shows it, loading the build only when the patch or the route changed, else setting
the build's parameters.

## D125. What a link cannot use is left out with one visible notice, and Copy link says what it copied (2026-11-21)

Proposed by task rack-hash (cycle 24, backlog 6672c95a); provisional. An unknown device, patch or route, a malformed
part, an unknown key, version or control, a value outside 0..1 or not a number, a key given twice (the first counts),
and a cable the device and model cannot make (D120: an unknown jack, unlike signals, both ends inputs, a duplicate)
are left out; the rest loads, and one notice under the bar (`#linkNote`, `role="status"`, in the warning colour) names
each part and why. Never an exception: the page always shows a device and a patch (the first, or the one shown). A
cable given input first is turned round, and one with no colour or one outside the palette gets the next in turn. The
Copy link button (in the bar, a native button, so Tab and Enter or Space reach it) writes the hash first and copies
the address with `navigator.clipboard`; the same note says what it copied ("the Lich playing offset-spline-random, 2
cables and 4 values set") or, where the clipboard is refused (a page not on https or localhost), to copy the address
bar instead.

## D126. The rack worklet's slots: ids the page assigns, slotless messages are slot 0, answers name the slot (2026-11-23)

Proposed by task rack-slots (cycle 25, PH9 task R1, backlog 6672c95a); provisional; the message set of
docs/patching-multi.md section 2, approved in ESC10, made precise. A slot id is an integer 0..65535 (a number or
its digits as a string); a message without `slot` means slot 0, so the one-device page runs unchanged; a `load`,
`unload`, `param` or `button` with any other slot value is answered `error` ("bad slot"). A `load` into a new slot
appends it to the order at once (it plays nothing until `ready`); a `load` into a slot that has a build replaces
it in place, keeping its position, and its cables go silently as D114 says for a new build (the page sends the list
again after `ready`), while an `unload` answers `cables` with the kept list and the slot's cables dropped, reason
"no such build"; a cable to a slot whose build is still loading is dropped as "its build is loading". `order
{slots}` takes the slots named that are in the rack, in that order, first occurrence counting, then every slot the
list leaves out in its previous order (so an omission never stops a build), and is answered `order` with the
result. `ready` carries `ms`, the build's instantiate time (performance.now, else Date.now). The `cables` message's
`builds` is an array indexed by slot id (an entry's `slot` overriding its index: the one-device page's `[spec]` is
slot 0) or an object keyed by slot id. The `meter` keeps the one-device fields at its top level (the master's
peaks; buttons, values, effective and presses of slot 0, else the first slot in the order, named by `slot`) and
adds `slots`, each slot's own peaks (its outputs before the master), buttons, values, effective values and
presses. A slot's record has a `kind` ("build"), so task R2's virtual modules (the player and the speaker) can be
slots of their own kinds without a second map (web/README.md, The rack worklet).

## D127. Until audio cables, every slot hears the source and the master hears the sum of every slot (2026-11-23)

Proposed by task rack-slots (cycle 25, PH9 task R1, backlog 6672c95a); provisional, until task R2 adds audio cables
and the player and speaker modules. Task R1 patches CV and gates only, so a build's audio inputs and outputs need a
rule: the source (the test signal, the microphone or the file) is generated once per quantum and copied into every
slot's inputs, and the master is the sum of every slot's outputs (each sample not finite counting as 0), then the DC
blocker, the master gain, the fade (D128) and the soft clip as before. With one slot this is the one-device page's
path, number for number. Several loud slots can drive the master into its soft clip; R2 replaces the rule (the
speaker module).

## D128. The fade around a load: out over one quantum, held while instantiating, in over four quanta (2026-11-23)

Proposed by task rack-slots (cycle 25, PH9 task R1, backlog 6672c95a); provisional; the mechanics of ESC10's
approved "fade the master out over one quantum before a load and in over a few after it". A `load` while another
slot has a build waits: the next quantum plays with the master ramped linearly from its fade to 0, then every
waiting load instantiates (the stall falls between that quantum and the next); the master stays at 0 while any
build instantiates, then ramps back linearly over 4 quanta (10.7 ms at 48 kHz; FADE_IN in owl-worklet.js). A load
into an empty rack, or replacing the only build, loads at once without a fade, as the one-device page did; a load
arriving while the master is already faded out (another load instantiating) starts at once. A load waits for a
quantum, so it waits while the AudioContext is suspended (the page's Stop) and runs on resume, when nothing is
heard. An `unload` is not faded: it does not stall, and the master loses that slot's audio at once (R2, with the
speaker, may fade a slot). Instantiate times measured in node 24 on an M1 Pro (`scripts/test-rack.mjs`, every build,
one after the other): median 6.6 ms, the longest aether-particle Faust 27 ms, householder-fdn-16 Faust 17 ms, all
others under 13 ms, so a stall is 2 to 10 quanta: the fade turns it into a dropout of a few ms, not a click.

## D129. The device menu shows the names only, in the order Witch, OWL Modular, Lich, Genius, Magus; the Witch by default (2026-11-23)

Proposed by task web-minor (cycle 25, issue bde5fcd9, the operator's order); provisional. The one-device page's device menu lists the device names
without the platform (the platform stays in the note under the drawing, "Witch, OWL2: ..."), in the operator's order
(web/app.js `DEVICE_ORDER`), and a page whose link names no device shows the first, the Witch (it was the Magus). A
link naming a device, v1 or v2, opens that device as before. The data (web/data/models.json `devices`) keeps its
order; the README (scripts/readme.py) and the device lists of the docs follow the menu's order; docs/mappings.md and
the DESIGN.md files keep their per-device sections in the order they were written (docs/design-template.md).

## D130. A press on a knob, encoder or button of the drawing focuses it, so the arrow keys then turn it (2026-11-23)

Proposed by task web-minor (cycle 25, issue 53c0e3b1); provisional. The controls had a tabindex and a key handler,
but their pointerdown calls preventDefault (no text selection, no scroll on a touch drag), which also stops the
browser's focus on press: a click left the focus where it was, and the arrow keys then scrolled the page. Only Tab
reached them. Every press on a knob, encoder (also the Magus encoder R), button or live attenuator now focuses it
(`focusOn` in web/devices.js, without scrolling). After a press the browsers do not draw the focus until a key is
used; then, and on Tab, `:focus-visible` strokes the control's body in the accent colour (style.css). Jacks and
ports still take no focus from a click (issue 657db4c3). The page's instructions say "click it (or Tab to it)".
The key handlers read an arrow key's `code` when its `key` is a control character (`keyOf`: Safari's WebDriver sends
Shift and Arrow Up as "\u001e"); a real keyboard's keys are read as before.

## D131. The Magus OLED shows the last edited parameter, and encoder L's list only while encoder R turns (2026-11-23)

Proposed by task web-minor (cycle 25, issue e783071a); provisional. As the firmware's standard page
(OpenWare `Source/MagusParameterController.hpp`, `drawParameter`: the last changed parameter's name and a 64 x 6
pixel bar), the page's Magus OLED shows the patch as its title and one parameter, the last edited one (on the
drawing or in the table; encoder L's before any): its name without a number, its value, and a bar across the screen
in an outline (larger than the firmware's, as the operator asked). Turning or pushing encoder R shows encoder L's
parameters as the firmware's selection list (backlog dea4433a), until 1.5 s after R's last step
(`OLED_LIST_MS` in web/devices.js) or until another control moves; the standard page then shows L's parameter.

## D132. The encoders are drawn as endless knurled knobs (2026-11-23)

Superseded by D176 (the operator's answer to ESC11). Proposed by task web-minor (cycle 25, issue 382ec991); provisional until the operator approves the look (the
screenshots in the task's report). The Genius and Magus encoders (and the Lich's PATCH encoder) were a dark or white
disc with 18 radial ticks, which read as a scale with end stops. They are now drawn as the devices' knurled knobs
(rebeltech.org photos), flat as the page's knobs: a knurled skirt (flat-topped teeth about 1.1 mm apart, all round,
`encoderShape` in web/devices.js), a smooth top and the accent dot, which turns with the encoder (how far it has
turned, not the value, since it is endless). Same size, position, halo, focus stroke, legend, value display and
behaviour as before.

## D133. An audio cable carries one channel; the Witch's stereo jacks take a cable per channel, named or the first free (2026-11-23)

Proposed by task rack-audio (cycle 26, PH9 task R2, backlog 6672c95a); provisional; ESC10's "the Witch's audio in
and out are stereo jacks where two cables take one channel each" made precise. Every audio jack is one channel of
its build (`ch` in web/devices.js: 0 for In L / Out L, 1 for In R / Out R; the player's outs and the speaker's ins
likewise), except the Witch's In L/R and Out L/R (`ch: "LR"`). An end of a cable on a stereo jack takes the channel
it names (`{build, jack, ch}`, `ch` 0 left or 1 right), else the first channel of that jack still free, the named
ends first, then the others in the `cables` list's order: so the first cable into the Witch's In feeds its left
channel (its right stays at 0, as a mono plug in a stereo jack) and the second its right, and the first cable from
its Out carries the left channel, the second the right. A third cable on a stereo jack, or a second naming the
same channel, is dropped ("its stereo jack has a cable on each channel"). The `cables` answer gives each kept
cable's stereo ends their channel (`ch`), so the page can keep a cable's channel when another is removed (it sends
`ch` back); without it, removing the left cable moves the right one to the left. A stereo out into a mono in, or a
mono out into the stereo in, is one channel like any other cable.

## D134. Audio runs in a topological order of the audio cables, ties by the row; a loop is cut at its first slot in the row (2026-11-23)

Proposed by task rack-audio (cycle 26, R2, backlog 6672c95a); provisional; docs/patching-multi.md section 2, approved
in ESC10. Each quantum the slots (builds and modules) run in a topological order of the audio cables between
slots (a self-patch is no edge), ties broken by the row's `order`; when every slot left has a source still to run
(a loop), the first of them in the row runs next. A build reads its audio inputs just before it runs, from its
sources' last block: a source that ran earlier in the quantum gives this block (a forward chain, player to
speaker, adds no latency), one that runs later, or the build itself, gives the previous block (2.67 ms at 48 kHz),
so in a loop the cables into its first slot in the row (right to left, or a self-patch) are the late ones. The
order is made again after every load, unload, `cables` and `order` message (not per quantum), and answered as
`run` in the `cables` and `order` answers. CV and gate cables are unchanged: all of them one block late, applied
after every slot has run (D114, D126).

## D135. The player and the speaker are slots of their own kinds, with fixed jacks; they decide what a build hears and what the master is (2026-11-23)

Proposed by task rack-audio (cycle 26, R2, backlog 6672c95a); provisional; ESC10's virtual audio player and speaker.
`load {id, slot, module: "player"}` and `load {id, slot, module: "speaker"}` (no code) put a record of that kind
in the slot at once, without the fade of D128 (nothing is instantiated, so nothing stalls), replacing whatever
the slot held (its cables go, as for a build), and are answered `ready {id, slot, module, name, names: {},
values: {}, ms: 0}`; another `module` is answered `error`. Their jacks are the worklet's own, not the page's:
the player's audio outs `outL` and `outR`, the speaker's audio ins `inL` and `inR` (the page's `builds` entry for
a module slot is ignored). The player's outs carry the source (the test signal, the file or the microphone; one
source for every player). Once a rack has a player, a build's input channel without an audio cable is silent;
without a player it hears the source as before (D127). Once a rack has a speaker, the master is the sum of every
speaker's ins (then the DC blocker, the master gain, the fade and the soft clip as before), and a build is heard
only through cables into a speaker; without a speaker the master is the sum of every build's outs (D127). So a
rack without modules, the one-device page, is R1's number for number (checked against the previous worklet over
100 renders: 25 models, four test signals). `param` and `button` to a module slot are ignored.

## D136. A build's audio input sums its cables, sanitised and clamped to -1..1; the speaker's are summed, not clamped (2026-11-23)

Proposed by task rack-audio (cycle 26, R2, backlog 6672c95a); provisional; ESC10 (summed, full scale to full
scale). Each sample of a build's input channel is the sum of its cables' samples (a value that is not finite
counting as 0), copied unscaled between every pair of devices, then clamped to -1..1, a codec's full scale: this
bounds a feedback loop at full scale (scripts/test-rack.mjs runs one for 60 s of audio). The player's test signals
reach a build through the same clamp, so on a rack with a player the drums signal's rare peaks above 1 are
clipped, as a device's codec would. The speaker's ins are summed and sanitised but not clamped, as the master was
(D127): the master's soft clip limits what is heard.

## D137. The meter names each slot's kind; modules report their peaks; the top level is slot 0's build, else the first build's (2026-11-23)

Proposed by task rack-audio (cycle 26, R2, backlog 6672c95a); provisional; extends D126's meter. Each entry of
`meter.slots` has `kind` ("build", "player" or "speaker") and `peak` (a build's outs before the master, the
player's outs, the speaker's ins, each since the last meter message); a build's entry keeps buttons, values,
effective and presses. The top-level fields are those of slot 0 when it holds a build, else of the first build in
the processing order (`slot` names it), and `slot: null` with empty fields when the rack has no build. The
`cables` list of the meter has the audio cables too, with `volts` and `edges` at 0.
## D138. A build's cost for the rack's estimate is its steady-state median in node, after a 10 s warm-up (2026-11-23)

Proposed by task rack-cost (cycle 26, the data part of task R5, backlog 6672c95a); provisional. The rack page
(docs/patching-multi.md section 2, The CPU budget) estimates a build's cost before loading it from
`web/data/rack-cost.json`, written by `scripts/rack-cost.mjs --write`: each build of the page alone in
web/owl-worklet.js (its text, unchanged), 48 kHz, 128-frame quanta, the page's default source (the bass line) and
the model's defaults on that route. The figure, `share`, is the median over 3 s of audio after 10 s of warm-up of
the build's `WEB_processBlock` time, over the quantum's 2.67 ms; the 90th percentile is kept beside it (`p90`).

- **The build's call, not the whole quantum**: the rack's sum is the sum of its builds' calls, which is what the
  worklet will time per slot (R5); the worklet's own work (the source, the mix, the DC blocker, the clip) is one
  figure at the top (`overhead`, 0.2% on an M1 Pro), the same whatever the builds.
- **The median, not a mean or a high percentile**: a quantum's time in node has rare spikes (garbage collection,
  the OS) that a mean follows and that are not the build's. The p90 is within 20% of the median for 40 of the 50
  builds; the others are mostly light ones (under 1%, where a microsecond is a large part of the figure), with
  aether-drift Gen (2.5%, p90 3.7%) and frost-machine Gen (1.0%, p90 4.3%, its cost alternating) the widest. Two runs back to back agree to under 1% for the median build and to 0.4 percentage points for every
  build.
- **10 s of warm-up**: V8 optimises a build's code in steps, so its cost falls over its first seconds (delays-delays
  Faust: about 25% of the quantum for 5 s, then under 2%; aether-drift and frost-machine Gen settle only after
  about 11 s); measured earlier, the figure would be the transient's (D139). docs/patching.md's experiment 2
  (2000 quanta after 200) measured mostly the transient: median 1.6% and delays-delays Faust 48.1% there, 0.6%
  and 1.8% here.
- **In this realm, not in a vm context**: the script evaluates the worklet's text with `new Function` and the
  scope's names as arguments, not with `vm.runInContext` as scripts/test-rack.mjs does: a vm context's global
  object makes the worklet's every global lookup (Math, Number) slow, which put its own work at 4.9% of the
  quantum instead of 0.2%. The builds' own times are the same either way.

## D139. The table also keeps each build's cost in its first second after the load (2026-11-23)

Proposed by task rack-cost (cycle 26); provisional. `start` in `web/data/rack-cost.json` is the median over the
first second after the load: median 3.0%, aether-particle Faust 59.5%, delays-delays Faust 25.9%,
householder-fdn-16 Faust 14.0%, all 50 together 269% (the steady state: 64%). Task R5 refuses on the steady
state (`share`, D138), but its watchdog ("the measured sum over the limit for two seconds after a load unloads the
newest build", docs/patching-multi.md section 2) would see the transient: aether-particle Faust loaded into a
rack at 20% passes the estimate and then runs at about 80% for its first second. So R5 should either start the
watchdog's two seconds after the newest build's transient (about 5 s, the slowest settling heavy build), or
compare against the sum of the running builds' `start` while they are young. R5 decides; the table carries both.

## D140. R5 scales the node figures by the machine's measured ratio over the running builds (2026-11-23)

Proposed by task rack-cost (cycle 26); provisional, for task R5 to confirm. The estimate of a new build on this
machine and browser is its `share` times the ratio, over the builds already running and past their transient
(D139), of their measured cost in the worklet (summed) to their `share` (summed); 1 when none runs. A sum of ratios
weights the heavy builds, whose times are the least noisy. The table is regenerated (`scripts/rack-cost.mjs
--write`, about 20 s) after a model or a build changes; `make check` runs `--check` (no timing), which fails when
a build of the page is missing from it or one it has is not on the page. The machine, node version and date are
at the top of the file; the ratio makes the machine that wrote it unimportant, so the table is not rewritten per
machine.

## D141. The rack page is a page of its own; a new rack is the player, the Witch and the speaker, patched in a chain (2026-11-23)

Proposed by task rack-page (cycle 27, R3, backlog 6672c95a); provisional; ESC10 and docs/patching-multi.md
section 1. `web/rack.html` with its own script `web/rack.js` and style `web/rack.css`, linked from `index.html`
(its intro) and linking back; `index.html` and its links are unchanged. What both pages need is in
`web/patching.js`, factored out of `app.js` unchanged (a model as a route plays it, the defaults, a device's jacks
and their channels, the `cables` message's build entry, the cable palette, curve and plugs, the tables' Value and
State cells): all 250 one-device views pass after it. A new rack is the player, the one-device page's first device
(the Witch, D129) on the first model of the menu on its chosen route, and the speaker, patched player -> device ->
speaker, a cable per channel (on the Witch's stereo jacks, two). The page assigns slot ids from 0 in the order it
creates slots and never reuses one while it is open; the player and the speaker stay at the row's ends (their
"move" buttons are left out, a device moves only among the devices). The row is drawn at one scale, Fit (the row,
the gaps and the Add column fit the page's width, the panels 80% of the window's height, at most 5.6 CSS px per
mm), bottom-aligned with 4 mm gaps; zoom is task R4's. Nothing is loaded into the worklet until Play; the page
then loads the modules, the builds and sends the row's order and the cables, and sends the order again after each
load (a new slot joins the end of the worklet's order, D126).

## D142. Adding a device moves the speaker's cables to it; the row holds four devices; the modules can be added back (2026-11-23)

Proposed by task rack-page (cycle 27, R3); provisional; ESC10. "+ Add device" opens a menu of the devices in the
one-device page's order (Witch, OWL Modular, Lich, Genius, Magus; issue bde5fcd9); the new device goes after the
last device (before the speaker), on the last model chosen in any patch menu (else the first) on its chosen
route, and becomes the focused device. The audio cables into the speaker from the previous device (the last one,
else the player) move to the new device's ins, each to the input of its speaker channel (In L to In L, the
Witch's In on that channel), keeping their source's channel; the new device's outs feed the speaker. A fifth
device is refused with a message naming the limit ("The row is full: at most 4 devices"), the row unchanged. The
player and the speaker are removed like a device; while one is missing the Add menu offers it back, the player at
the left end feeding the first device, the speaker at the right end fed by the last.

## D143. Removing a device joins its audio neighbours again (2026-11-23)

Proposed by task rack-page (cycle 27, R3); provisional; the spec's open choice (docs/patching-multi.md, Default
cables). Removing a device unloads its build (the others keep playing) and removes every cable at it, with a
notice naming each (as D120's); then every audio cable that came into it is joined to every audio cable that left
it on the same channel (the input's channel, the output's), as one cable from the first's source to the second's
destination, where that cable can be made (D145). So removing an effect from a chain keeps the chain playing, as
pulling a module out of a patched chain and bridging it would; the notice names the joined cables ("Joined in its
place: ..."). CV and gate cables are not joined: a modulation through a device does not mean the same without it.

## D144. A device's name is its device's, numbered by its kind when the row has several; cables are named per device (2026-11-23)

Proposed by task rack-page (cycle 27, R3); provisional. The header, the labels ("Move Lich 2 left", "Remove Lich
2", "Patch on Lich 2"), the cable table and the notices name a device by its device's title, followed by its
number among the row's devices of that kind (from 1, left to right) only when the row has more than one ("Lich 1",
"Lich 2"); the numbers follow a reorder. A cable is "jack on the device to jack on the device" ("Out L on the
Lich to In L on the Genius"), a stereo end with its channel ("Out L/R (R) on the Witch"); an audio cable's Level
in the table is its source channel's peak (dBFS) from the meter, a CV or gate cable's its volts.

## D145. Every stereo end carries its channel; the page refuses what the worklet would drop (2026-11-23)

Proposed by task rack-page (cycle 27, R3); provisional; D133 and the Curator's cycle 26 note. A cable's end on a
stereo jack (the Witch's In and Out) is given a channel when the page makes it: the one asked for (a moved cable
keeps its own, a joined one its old ends'), else the first channel free at that jack; the page sends it with every
`cables` message and takes back the channel of each kept cable from the worklet's answer (matched by a page id,
`uid`, which the worklet returns untouched), so removing the left cable never moves the right one to the left
(checked in webtest). The page refuses, with the reason, a cable the worklet would drop: a stereo end whose
channel already has a cable, or a third cable at a stereo jack. So the Witch's Out feeds at most one input per
channel (two in all); an output into several inputs needs a mono out.

## D146. Cables between panels are plugs and table rows until R4; drags stay within a panel, pick-up crosses panels (2026-11-23)

Proposed by task rack-page (cycle 27, R3); provisional; the task's choice (docs/patching-multi.md, Cables across
panels, is R4's). Each panel keeps D118's cable layer in its own SVG: a cable with both ends on the panel is drawn
as a wire, a cable to another panel as its plug on the jack (with the cable's colour) and its row in the cable
table, which lists every cable of the row. A drag (D119) connects, moves and removes cables within one panel; its
fixed end may be on another panel (a plug pulled off a jack of a cable between panels), then the dragged wire is
drawn from the jack it left. Pick-up and put-down (Enter, a tap) work across panels already: the compatible jacks
light on every panel, Tab goes across, and Enter on a jack of another panel patches the cable.

## D147. The focused device shows its legend and tables; the others stay live (2026-11-23)

Proposed by task rack-page (cycle 27, R3); provisional; docs/patching-multi.md, The focused device. One device
is focused: a new rack's, the one just added, else the one whose name button was pressed or any of whose
controls took a press or the focus (the next one in the row when it is removed). Its header is highlighted
(`aria-pressed` on its name button), and the info section under the cable table shows its legend (the one
`devices.js` draws under a panel, moved there), its description, its parameter, button and output tables and its
notes. The other panels stay live (knobs, encoders, buttons, cables, LEDs); only their tables are folded. Each
header shows its slot's peaks (a build's outs, the player's outs, the speaker's ins) and the speaker's panel the
master's, from the meter.

## D148. Each build's CPU share is its WEB_processBlock time over the quantum, averaged over one-second windows (2026-11-23)

Proposed by task rack-budget (cycle 27, the worklet half of R5, backlog 6672c95a); provisional. web/owl-worklet.js
times each build's `WEB_processBlock` call (performance.now where the AudioWorkletGlobalScope has it, else
Date.now: millisecond steps, which average out over a window's 375 calls) and divides the sum over a window of
`WINDOW` quanta (round(sampleRate / 128): 375, 1.0 s at 48 kHz) by the build's quanta in it times the quantum
(2.67 ms). The meter's `slots[s].cpu` is the last whole window's share (before the first, the share so far, so the
page has a figure within 50 ms), `slots[s].age` the build's seconds since it joined, and the top-level `cpu` the
sum over the rack's builds. Only the builds' calls are timed, as `web/data/rack-cost.json`'s `share` is (D138), so
the measured and node figures compare one to one; the worklet's own work (the source, the mix, the DC blocker,
the clip, about 0.2%) and the modules are not counted. The one-device page's output, meters (but for the new
fields) and `ready` answers are bit for bit the previous worklet's: 200 renders compared (50 builds x the bass,
drums, ramp and clock signals, 400 quanta with a parameter change).

## D149. The watchdog unloads the newest build after 2 s of whole windows over the limit, once it is 5 s old; never the only build (2026-11-23)

Proposed by task rack-budget (cycle 27, R5); provisional; docs/patching-multi.md section 2's "if the measured sum
stays over the limit for two seconds after a load, the worklet unloads the newest build", with D139's transient.
At the end of each window the worklet counts it when the rack's sum is over the limit (70%, ESC10), the rack has
two builds or more, no load is waiting or instantiating, and the newest build (the latest to join) was at least
`grace` seconds old when the window began; any other window sets the count back to 0. When the count makes
`hold` seconds (2 windows), the newest build is unloaded: the worklet posts `overload {slot, name, cpu, limit,
slots, message}` ("delays-delays was unloaded: the rack took 85% of the audio thread for 2 s, over its limit of
70%"), then the unload's `cables` answer (its cables dropped as "no such build", `run` without it); the slot leaves
the order, so the page removes its device from the row. `grace` is 5 s, D139's first option: delays-delays Faust
takes about 25% for its first 5 s, aether-particle Faust about 60% in its first second, so a rack that fits in
the steady state is not cut by a transient; a build that really overloads the rack is unloaded 7 to 8 s after its
load (the window under way when its grace ends is not whole). The second option of D139 (comparing with the
young builds' `start`) needs the table in the worklet and was not taken. A rack of one build is never unloaded:
nothing would be left to play, the estimate (D150) has already let it in, and the one-device page keeps its
behaviour. Any time, not only after a load: a rack that becomes too heavy later (a slower machine, a parameter)
loses its newest build the same way, as tools/owl-bench unloads a patch over 85%. `budget {id, limit, grace,
hold}` sets them (a field left out keeps its value; `limit: null` turns the watchdog off) and is answered
`budget` with the settings; the tests set a low limit.

## D150. The estimate: the node share times the machine's ratio over builds past 5 s; a young build counts at its estimate (2026-11-23)

Proposed by task rack-budget (cycle 27, R5); confirms D140 and makes it precise, in web/rack-budget.js (no DOM; the
page and node use it). The ratio is the sum of the measured shares (the meter's `slots[s].cpu`) of the running
builds at least `YOUNG_S` (5 s, D149's grace) old and in the table, over the sum of their `share`s; 1 when there
are none or their shares sum to under 1% (`MIN_BASIS`: below that a browser's Date.now timing is mostly noise).
A build's estimate is its `share` times the ratio; a build the table lacks takes the table's median share (the gate
keeps the table complete, D140, so this is a fallback). The rack's share is the sum of each running build's
measured share, or its estimate while it is younger than 5 s or unmeasured, so a build in its transient neither
inflates the rack nor the ratio. `checkLoad(table, build, running, {limit, replaces})` refuses when the rack's share
plus the estimate exceeds the limit (70%), with the message "delays-delays would take about 48% of the audio thread;
the rack is at 40% of 70%" (a share under 10% with a decimal: "1.8%"); a model change passes `replaces: slot`, so
the slot's own share is not counted in the rack (its build still counts in the ratio, being this machine's). The
worklet's own work (`overhead`) is in neither side. The rack page (R3) wires it in: the refusal's notice and the
header's CPU share are a later task's.

## D151. The row is one SVG: the panels nested at their places, one cable layer last; a cable between panels is a wire (2026-11-23)

Proposed by task rack-cables (cycle 28, R4, backlog 6672c95a); provisional; docs/patching-multi.md section 1
(Cables across panels); replaces D146. `web/rack.js` draws the row as one SVG in row millimetres: each panel is
drawn as on the one-device page (`renderDevice`, the player's and speaker's own) and moved into it as a nested SVG
at its place (x, y, its width and height in mm), so its controls, ids and events are unchanged; the cable layer
is the row SVG's last group. Every cable is D118's Bezier between its jacks' places in the row, its sag cut above
its panel's bottom for a cable within a panel and above the row's lowest panel bottom for one between two panels
(side by side the panels are bottom-aligned, so that is the common bottom). The header strips stay HTML (buttons
and selects), each as wide as its panel and placed just above it over the SVG; the Add column sits at the row's
end. A reorder, a zoom or a resize lays the row out again and redraws every cable at its jacks' new places.

## D152. Drag and arrow keys cross panels; a press takes the nearest jack; the headers come first in the tab order (2026-11-23)

Proposed by task rack-cables (cycle 28, R4); provisional; D119 across the row. A drag from a jack of any panel
connects to, moves to or drops on a compatible jack of any panel (the compatible jacks lit on every panel); the
press and the drop take the nearest jack within the hit radius (hit areas overlap at a small zoom), not the one
whose area took the event. The arrow keys go to the nearest jack that way among every panel's jacks (the distance
along the direction plus twice the distance across), so they cross a panel's edge; Tab goes through the panels'
controls in the row's order. A focused jack is scrolled into the row's view and the page's. As the row is one SVG
after the header strips, the tab order is every header (left to right), then every panel's controls: one stop
before the panels rather than a header before each.

## D153. Zoom Fit, 100%, 200%; the row scrolls sideways; hit areas 12 CSS px at every zoom; autoscroll while dragging (2026-11-23)

Proposed by task rack-cables (cycle 28, R4); provisional; docs/patching-multi.md, Scrolling and zoom. A Zoom menu
in the bar: Fit (the default: the row and the Add column fit the page's width, the panels at most 80% of the
window's height, 1.6 to 5.6 CSS px per mm, as D141), 100% (CSS millimetres, 96 / 25.4 = 3.78 px per mm) and 200%
(7.56 px per mm). It is not saved. The row (the header strips with it) is in a sideways scroll container. A jack's
hit radius is max(3.4 mm, 12.5 CSS px) at every zoom: D119's 6 mm cap gives way where it would leave less than
12 px (at Fit with four devices, about 4 px per mm, it is 3.4 mm = 14.7 px). While a cable is dragged within
40 px of the row view's left or right edge, the view scrolls that way (up to 18 px a frame, faster nearer the
edge) and the drag follows the pointer, so a cable reaches a panel off screen.

## D154. Narrow screens: the panels stacked at the page's width, wires down a side lane, two devices (2026-11-23)

Proposed by task rack-cables (cycle 28, R4); provisional; docs/patching-multi.md, Narrow screens, and ESC10
question 4. Below the page's breakpoint (max-width 860 px, `style.css`), the row is laid out stacked: each panel
under its header, left-aligned, 4 mm apart, at one scale (Fit: the widest panel and the lane fill the page's
width). A cable within a panel is D118's; one between two panels leaves its upper jack for a lane 3 mm right of
the widest panel (a wire per cable, 1.6 mm apart, four in turn), runs down it and comes into its lower jack from
below. At most two devices: with two the Add column says why ("2 devices fit a narrow screen: widen the window to
add more") and a third is refused with a message naming the limit, the row unchanged. A row of more devices made
wide stays whole when the window narrows (stacked, nothing removed; only adding is refused); a link or file with
more devices is R6's. A change of the breakpoint redraws the row; any other resize lays it out again.

## D155. The worklet's overload removes its device from the row as a removal does, its reason first in the notice (2026-11-23)

Proposed by task rack-cpu (cycle 28, the page half of R5, backlog 6672c95a); provisional. Numbered D155-D158 by
the Curator (cycle 28) after rack-cables' D151-D154. When the worklet's watchdog (D149) unloads a build it posts
`overload {slot, name, cpu, limit, slots, message}`; the rack page (`web/rack.js` `overloaded`) removes that slot's
device through the same path as its remove button (D143: its cables dropped and named, its audio neighbours joined
again, the focus moved), so the row and the worklet's build list agree again, and puts the worklet's message first
in the aria-live notice: "aether_drift was unloaded: the rack took 85% of the audio thread for 2 s, over its limit
of 70%. Removed the Lich and its 4 cables: ...; Joined in its place: ...". The worklet names the build by its
patch name (`aether_drift`), not the menu's model id; the notice keeps it as sent. The page's own `unload` for the
slot is then a no-op in the worklet. An overload naming a slot the row no longer has only shows the message.

## D156. The estimate runs before Add device and a patch or route change, with the worklet's limit; nothing known never blocks (2026-11-23)

Proposed by task rack-cpu (cycle 28, R5); provisional; docs/patching-multi.md section 2, Refusing. The page fetches
`data/rack-cost.json` once at start (`web/rack-cpu.js` `fetchCosts`, not awaited) and calls rack-budget.js's
`checkLoad` (D150) before Add device (with the model and route the new device would get: the last model chosen,
on its chosen route) and before a patch or route change (`replaces` the slot). The running builds are the row's
devices with the worklet's last meter: a device whose loaded build is the row's model and route and is in the
meter counts at its measured share and age, any other (loading, not measured, or before Play, with no meter)
at its estimate. A refusal sends the worklet nothing and leaves the row, the cables and the menus as they were
(the patch menu and route switch are set back), and says the message in the aria-live notice: "delays-delays would
take about 48% of the audio thread; the rack is at 40% of 70%: the Genius was not added." or "...: the Lich keeps
ufo.". The limit is the worklet's: the page keeps the `budget` answer's `limit` (70% until one comes), so a test
limit set by the `budget` message applies to both; `limit: null` (the watchdog off) turns the estimate off too.
Nothing known never blocks a load: while the table is being fetched, when it cannot be fetched or read (the
status line says "no CPU estimate before a load (...); the worklet's watchdog still applies"), and for a build
the table lacks (rack-budget.js would take the median; the page lets it in instead, since the gate keeps the table
complete, D140), the load goes ahead and the watchdog is the only guard. Adding the player or the speaker is not
checked (the modules cost no build). The builds of a rack loaded at Play are not checked: they are already in the
row.

## D157. Each header shows its device's CPU share and the bar the rack's sum, as plain text about once a second (2026-11-23)

Proposed by task rack-cpu (cycle 28, R5); provisional; docs/patching-multi.md section 2, Measured in the worklet.
A device's header strip ends with "CPU 12%" (a share under 10% with a decimal, "CPU 1.8%"; rack-budget.js
`formatShare`), its meter's `slots[s].cpu`; the bar, by the Play button, shows the rack's "CPU 14% of 70%" (the
sum of the shares the headers show, so the figures add up within rounding even while the meter still counts a
build just removed, and the limit), in the warning colour when the sum is over the limit. They change at most once
a second (the worklet's window, D148), from the meter, and show "-" before a figure and when stopped. They are
plain text in the header group and the bar, not a live region: a screen reader reads them where they are, and the
aria-live notice is not flooded every second.

## D158. The webtest's rack CPU check sets the worklet's budget: a low limit with a long grace to refuse, no grace to overload (2026-11-23)

Proposed by task rack-cpu (cycle 28, R5); provisional; docs/patching-multi.md section 5, R5. `tools/webtest`'s
`rackCpuCheck` runs after the rack check on a fresh rack page: the Lich added, its and the Witch's headers show a
share and the bar their sum within rounding (half a point per figure); then `budget {limit: 0.001, grace: 100000}`
(the watchdog waits, the estimate refuses) and an Add of the Genius and a patch change of the Lich are refused with
the message, the row, the cables, the menu and the worklet's answers unchanged; then `budget {limit: 0.001, grace: 0,
hold: 0}`, and within a window or two the watchdog unloads the Lich (the newest build) and the page removes it from
the row, the Witch joined to the speaker, the notice starting with the worklet's reason; then the defaults (0.7, 5,
2) again. A real heavy build is not used: the node shares are now all under 5% (D138), so a refusal at 70% needs
the low test limit, as the worklet's node test does (scripts/test-rack-budget.mjs).

## D159. The rack's state is plain data in the JSON file's shape; one check for the link and the file, drops never errors (2026-11-23)

Proposed by task rack-hash (cycle 29, R6's first half, backlog 6672c95a); provisional; docs/patching-multi.md
section 3. `web/rack-state.js` (no DOM, node tests it: `scripts/test-rack-state.mjs`, in `make check`) holds the
rack as the JSON file's object: `devices` left to right (`device`, `patch`, `route` only when not the chosen one,
`vals` keyed as phase 1's link), `player` and `speaker` (whether the row has them) and `cables` (`from` and `to`
as `{dev, jack, ch?}`, `dev` a device's number or "player" / "speaker", `ch` only on a stereo end; `color`).
`validate(state, devices, models, {max, colors, fallback, offered})` returns the cleaned state and notes, never an
exception: an unknown device, model or route drops that device and its cables (the others renumbered), a device
past `max` likewise; an unknown jack or control, a cable between unlike jacks or two outputs, a taken stereo
channel, a duplicate and a value outside 0..1 drop that item; a cable given input first is turned round, a missing
colour is the one after the cable before it (D123). The export and import (R6's second half) are to read and
write the same state through the same `validate`, so one set of drop tests covers both. web/hash.js exports its
readers (`readFields`, `readVersion`, `readColor`, `readVals`) for this module; its own behaviour is unchanged.

## D160. The player and the speaker in the link: `p.` and `s.` ends, `modules` only when one is missing; a rack link lists every cable (2026-11-23)

Proposed by task rack-hash (cycle 29, R6); provisional; the spec's form (section 3) has no place for the modules
(D135, D141), which can be removed and patched. A cable end on the player is `p.outL`, on the speaker `s.inR`
(letters, so never a device's number); `modules=player`, `modules=speaker` or `modules=none` is written only when
the row lacks one (no `modules`: both). A `rack` link lists all its cables, the audio chain included:
`#v=2&rack=Lich:offset-spline-random,Genius:zdf-diode-ladder&cables=p.outL-0.inL.0,...,1.outR-s.inR.5,0.cv1o-1.cvAi.6`.
So the spec's example, which lists only its CV and gate cables, opens silent (its devices unpatched to the
modules); the explicit form keeps a round trip exact (a removed or repatched chain cable stays so) at about 12
characters per audio cable (a chain of four devices: 10 cables, about 120 characters).

## D161. A rack of one device with the default chain is written in phase 1's form; a hash without `rack` is that rack (2026-11-23)

Proposed by task rack-hash (cycle 29, R6); provisional; section 3's compatibility rule made precise. A hash
without `rack` (v=2 or v1, as web/hash.js reads it) is a rack of the player, its one device and the speaker with
the default chain of D141 (player -> device -> speaker, a cable per channel, coloured 0, 1, ... in that order, as a
new rack patches it) followed by its own cables and values, unprefixed, on device 0. The page writes phase 1's form
(device, patch, route, cables, vals) exactly when the row is one device, both modules, every default chain cable
with its colour and channels, and only other cables on that device that are not audio; anything else (a module
removed, a chain cable recoloured, removed or added to, an audio self-patch) is written as a `rack` link. So
every one-device link reads on both pages and comes back unchanged; a v1 link comes back as v=2 (as on the
one-device page), and no hash at all is the new rack (the Witch on the first model), written as its phase 1 link.
A hash with `rack` and `device`, `patch` or `route` reads `rack` and names the others in the notice; `rack`
without v=2 is read as phase 1's form with a notice.

## D162. Stereo ends carry `/L` or `/R` in the link; a bad entry keeps its number; the characters are checked (2026-11-23)

Proposed by task rack-hash (cycle 29, R6); provisional; D133, D145. The Witch's stereo jacks are `in` and `out`, so
a cable end there carries its channel after a slash, `2.out/R-s.inL.3`, written for every stereo end (the page
always knows it, D145); read without one, it takes the first channel free. A device's number is its place in
`rack`: an entry that cannot be read (`Lich:a:b:c`) or names an unknown device keeps its place until `validate`
drops it, so the cables after it still find their devices, then are renumbered. A cable end without its number in
a `rack` link is left out with a notice (only phase 1's form has unprefixed ends). `scripts/test-rack-state.mjs`
asserts the characters the form relies on: no `.`, `,`, `:`, `&`, `/` or `-` in any jack or control id
(web/devices.js, the modules) and no `.`, `,`, `:`, `&` or `/` in any device, model or route name or `-` in a
parameter id (web/data/models.json).

## D163. The rack page reads the link at load and on hashchange, each device through the CPU estimate, and writes it on every change (2026-11-23)

Proposed by task rack-hash (cycle 29, R6); provisional; section 3, D156. `web/rack.js` waits for
`data/rack-cost.json` (a small local file; a missing one still never blocks), then builds the row from the hash:
`validate` with the row's limit (4, or 2 on a narrow screen, D154, with a notice saying why), then each device in
order through `refusal` as an Add is (a refused one is left out with its cables and the estimate's message), then
each cable through the page's own rules (D145). What was left out is the notice under the bar ("This link: ...").
A hashchange replaces the row: every slot is unloaded, the new ones are loaded at once while playing. The hash is
written with replaceState (no history entry) on every change of the row (add, remove, move, a patch or route), a
cable (made, moved, removed, recoloured) or a value (a knob, encoder or table control, an attenuator), at most
every 350 ms (LINK_MS, as app.js: Safari refuses more than 100 replaceState calls in 30 s); Copy link in the bar
copies the address and says so in the notice. The webtest's `rackHashCheck` checks a three-device link, a phase-1
link on load and by hashchange, and a link with an unknown device.

## D164. A model offered on one firmware only of a device says so on its view, from its DESIGN.md (2026-11-23)

Proposed by task web-notes (cycle 29; numbered D159 in the task, renumbered D164 by the Curator after task
rack-hash's D159-D163); provisional; follows D111.
`scripts/web-data.py` (`firmware_only`) reads the model's DESIGN.md: each "On the <device>'s OWL<n> firmware only"
names a device and its firmware, and its one "not offered on OWL<n> firmware (D<n>)" the firmware left out and the
decision. The model's entry in `web/data/models.json` gets `firmware`: per device, `platform`, `not`, `decision`
and the `note` the page shows (delays-delays: the Witch, Magus and Lich, OWL3, not OWL2, D111). Nothing is written
by hand, as for the rest of the data, and `scripts/check-web.py` checks the entry against the DESIGN.md. The page
shows the note under the device note (`#firmwareNote`) on those views only; the rack page appends it to the
focused device's note, its only change to `web/rack.js` (one line). `tools/webtest` checks it on every view: shown
with the data's text where the data has it, hidden elsewhere. The device note itself still names the device's
default platform (the Witch, Magus and Lich OWL2, `web/devices.js`).

## D165. tools/webtest sends Option-Tab for Tab in Safari; the page's Tab order is left as it is (2026-11-23)

Proposed by task web-notes (cycle 29; numbered D160 in the task, renumbered as D164 is); provisional. Safari's
Tab alone moves between form fields only, skipping buttons and links (its default; Settings > Advanced > *Press
Tab to highlight each item*), and Option-Tab moves through every focusable element, as Tab does in Chrome and
Firefox. The rack check's keyboard add (Enter on Add device, three Tabs to the Genius in the menu) reached nothing
in Safari, and the rest of the check failed after it. The page is not changed: a Safari user who browses by the
keyboard has the setting on or uses Option-Tab, and the page's buttons and jacks are in its Tab order for them.
The test's Safari driver sends Tab with Option held (`keyActions`, the W3C Alt key); the one-device page's
keyboard patching (Tab to an SVG jack) passes with it too.

## D166. The rack file is the link's state as JSON, read through the link's checks; a file the page cannot read is refused whole (2026-11-23)

Proposed by task rack-io (cycle 30, R6's second half); provisional; docs/patching-multi.md section 3 (JSON export
and import), D159-D163. `web/rack-state.js` `toFile(state)` writes `{"format": "owl-gen-patches-rack", "version":
1, "devices", "player", "speaker", "cables"}` from a clean state: each device's `device`, `patch`, `route` (only off
the model's chosen one) and `vals` (phase 1's keys); both module flags always; every cable, the audio chain
included, for one device too (the file implies nothing, unlike phase 1's form of the link, D161); `ch` on a stereo
end. `fromFile(text, devices, models, opts)` returns `{state, notes, error}`. It refuses, with `error` and no state
(the page keeps its row and its hash), a text over 64 KiB (UTF-8 bytes, measured before parsing), one `JSON.parse`
rejects (the only parser: the file is never evaluated), a value that is not an object, a `format` other than the
rack's, and a `version` other than the integer 1 (a later one says a later page wrote it). Anything else is read:
a key the form does not have, at any level, is left out with a note (so a link's own `chain` and `invalid` never
reach the checks), and the rest goes through the link's `validate` with no fallback device or patch (a file names
its own). So a file and its link give the same state, the same drops and the same notes; `scripts/test-rack-state.mjs`
checks that for the link drop cases, round trips of one, two and four devices, fourteen refusals and sixteen file
drops. Refusing a wrong format or version whole, rather than reading what it can, keeps a file of another program
or a later layout from being half-read into a row that looks right.

## D167. Export downloads the row's file; Import, a dropped file and the examples rebuild the row by the link's builder (2026-11-23)

Proposed by task rack-io (cycle 30); provisional; D163, D166. `web/rack.js`'s `readLink` is split: the parse and
`validate` stay, and `buildRow(state, notes)` (the slots unloaded, each device through the CPU estimate, D156, the
cables through the page's rules, D145, the narrow screen's note) is shared by the link, Import and the Examples
menu. **Export** (the bar) writes `fileText(rowState())` as a Blob download named `<first device's model>-rack.json`
(`empty-rack.json` for a row without devices), with "Exported <name>: n devices, m cables." as the notice; a test
may set `rack.exportSink` to take the file instead of a download. **Import** opens a file picker (`accept=".json,
application/json"`), and a file dragged from the desktop and dropped on the row (its view, outlined while one is
over it; the cables' pointer drags are not HTML drag and drop, so they do not meet) is read the same way: a File
over 64 KiB is refused unread, else its text goes through `fromFile`. An imported file replaces the row, the
playing builds included, and writes the hash with the next change (replaceState, D163: no history entry); the
notice says "Opened the file <name>." or, with what was left out, "Opened the file <name>: ...", and a refusal
"Could not open the file <name>: <why>. The row is kept." The webtest's `rackFileCheck` exports the three-device
link's row, drops the file on a page showing another row (the same hash comes back, the worklet agreeing at Play),
imports a file with an unknown device by the input and refuses one of another format.

## D168. The Examples menu lists web/examples/index.json and hides itself without it (2026-11-23)

Proposed by task rack-io (cycle 30); provisional; D167. The bar's Examples menu fetches `examples/index.json`
(relative, so it works on GitHub Pages), a JSON array of `{"file": "<name>.json", "title", "description"}`; an entry
whose file is not `[A-Za-z0-9_-]+.json` (no path, no other directory) or has no title is not offered, and the menu
stays hidden while the index is missing, empty or not a list (so the page works before task rack-examples' files
exist). Each entry's description is its option's tooltip; choosing one fetches the file and opens it as Import
does (D167), the menu returns to "Choose...", and the notice is "<title>: <description>." alone when nothing was
left out. `scripts/test-rack-state.mjs` reads every listed example through `fromFile` and fails on any note, and
`tools/webtest`'s rack file check opens each from the menu and fails on any notice; while `web/examples/index.json`
does not exist, the page's 404 for it is not counted as a page error (`QUIET` in the webtest, as the favicon's).

## D169. The four rack examples as built, and where they differ from the proposal (2026-11-23)

Proposed by task rack-examples (cycle 30, R6; numbered D166 in the task, renumbered after rack-io's); provisional; section 3 of docs/patching-multi.md, Example patches.
`web/examples/` holds the four proposed examples as rack files (the export format, `web/rack-state.js`'s state)
and `index.json`, a JSON array of {file, title, description}, which the rack page's Examples menu reads. Each has
its audio chain to the speaker (D160) and values chosen so that its idea is heard at once:

- *spline-lfo-ladder*: offset-spline-random on the Lich (frequency 2 Hz, range 100) into zdf-diode-ladder on the
  Genius, the bass through it. Not CV A in, as proposed: on the Genius zdf-diode-ladder's cutoff is encoder 1 and
  CV B in (CV A in is accent, the D11 order). The spline (sent as (x + 1) / 2, D65) sits around 5 V, about half
  the cutoff's travel, so the cutoff's own value is 0 and the cable sweeps it over about 340 Hz to 2.2 kHz
  (effective 0.41 to 0.68), resonance 1.0.
- *random-gates*: offset-spline-random's gate out on the Lich (6 Hz) into trigger in A of bernoulli-gate on the
  Genius (trigmode external, its default), whose pulses A and B (one sample each, D50) go to the speaker's left and
  right: each step clicks on one side at the toss of the coin. The clicks are full scale by the model's design.
- *chaos-magus*: lorenz-rossler-chaos's z (port 6) on one Magus into port 1 of cswitch-tremolo on a second Magus,
  which reads it as rate (the proposal left the second model open): rate's own value 0 and the band-pass off
  (filter_depth 0), so z (about 0 to 6 V) moves the chop between still and about 6 Hz, chaotically.
- *ufo-frost*: ufo on the Genius into frost-machine on the Lich, audio. ufo is an LFO and its outputs at 1 Hz
  are not heard, so it runs at 55 Hz (saw) as an oscillator, at gain 0.5; frost-machine's fuzz at 18 dB instead of
  35 keeps its first second under 0 dBFS (35 dB peaked at +0.7 dBFS while the reverb filled).

patching.md's Witch gate clocking a Magus still cannot be made (D117). All four fit the CPU budget by far (the
estimate 0.3% to 2.7% of the audio thread, D156).

## D170. Every example keeps the player, patched or not; values as positions to three decimals (2026-11-23)

Proposed by task rack-examples (cycle 30, R6; numbered D167 in the task, renumbered after rack-io's); provisional; D135, D160. random-gates and ufo-frost patch nothing
from the player, but keep it in the row: a rack without a player feeds the source to every unpatched input (D135),
and the bass on the Genius's In L would trigger bernoulli-gate too (external mode ORs a rising edge of audio in 1
with Button A); with the player there an input without a cable is silent. The files write `player` and `speaker`
explicitly, no `route` (each model's chosen one), and each value as a control's position (0..1, the link's
`vals`) with at most three decimals, so the link carries it exactly and the file and its link are the same state.

## D171. scripts/test-examples.mjs in make check, with a render of each example; the webtest opens each by its link (2026-11-23)

Proposed by task rack-examples (cycle 30, R6; numbered D168 in the task, renumbered after rack-io's); provisional; section 5 of docs/patching-multi.md. In the gate
(about 1 s, the renders included): the index (every entry's file there, every file of `web/examples/` listed but
`index.json` and `test-io.json`, the export and import task's), each file's `format` and `version`, `validate`
with no note and the state unchanged (nothing dropped), an audio cable into the speaker, each device through
`checkLoad` with `web/data/rack-cost.json` as the page adds it and the rack's estimate under 70%, and the link
(formatRack, parseRack, validate) giving the same state and the same link. The render runs each rack 4 s through
the worklet as `scripts/test-rack.mjs` drives it (the player on the bass, the page's default source): the speaker
finite and over -50 dBFS RMS after the first second, each CV cable's destination moving (its effective value's
5th to 95th percentile over 0.05), each gate cable pressing; the levels are printed (`--no-render` skips it).
`tools/webtest --rack` adds `rackExamplesCheck`: each example's link on a fresh rack page, no notice, the row and
cables the file's, the hash written back the same, and the speaker's peak over -60 dBFS once playing. The rack
page itself is unchanged by this task.

## D172. The player's symbol plays and stops the rack; index.html is the patch page (2026-11-28)

Operator, 2026-11-28 (operator session operator-martin-jrty5awr). The first part is replaced by D175 (the
symbol plays and stops the player alone). On the rack page the player's Play symbol is a
Play/Stop button, in step with the bar's Play button: a triangle (Play) when stopped, a filled square (Stop) when
playing; a click, Enter or Space toggles it (`showPlaying` in web/rack.js). The one-device page (`index.html`) is
called the patch page in the pages, the docs and the code comments; older decisions keep the name they were
written with.

## D173. The speaker's symbol mutes; the rack opens the spline LFO example; the Examples menu shows the example; a Blank example (2026-11-28)

Operator, 2026-11-28 (operator session operator-martin-jrty5awr).
- The speaker's symbol is a mute button (click, Enter or Space): the master gain to nothing while muted, the volume
  kept and given back on unmute; the symbol crossed out and the volume reading "muted". Not part of the link.
- With no link, the rack page opens the *Spline LFO into a ladder filter* example (`DEFAULT_EXAMPLE` in
  web/rack.js) instead of D141's new rack; without the examples list, or if the example cannot be opened, D141's
  rack as before. D141's rack stays the link of no hash (a hash cleared by hand, `openLink("")`).
- That example's resonance (zdf-diode-ladder on the Genius, B) is 0.6: position 0.5 of 0..1.2 (it was 0.833, 1.0).
- The Examples menu shows the example the row was opened from (it went back to "Choose..."); a link, an import
  or a new rack shows "Choose...". Choosing the shown example again does not reopen it (use Blank, or another).
- `blank.json`, *Blank*, first in the menu: the player patched straight into the speaker, no devices, to clear the
  rack. scripts/test-examples.mjs allows no device for it alone; its render checks the speaker is heard.

## D174. The parameter tables keep their column widths; a click on a rack panel focuses no panel (2026-11-28)

Operator, 2026-11-28 (operator session operator-martin-jrty5awr). The tables (`table.mapping`: parameters, buttons,
outputs, cables, on both pages) have fixed layout: the id column 9 em and the value column 10.5 em (the cables'
level 9 em, colour 7.5 em, remove 6 em), the rest shared; values in tabular figures; so a turning value never
moves the columns (it did: the cutoff's "524 Hz" to "20000 Hz" moved them by up to 20 px). `tools/webtest` sets
every parameter of each view to its minimum and maximum and checks the column widths stay and the value is not
cut off. On the rack page the panels' `focusin` listener moves from each panel's SVG to the document: Chrome made
an SVG with a focus listener focusable, so a click on a panel (the player, the speaker, a device) drew Chrome's
blue-and-white focus ring round it, as issue 657db4c3 did for the jacks. The rack webtest clicks each panel with
real mouse input and checks no panel takes the focus.

## D175. The player's symbol plays and stops the player's own output (2026-11-28)

Operator, 2026-11-28; replaces D172's first part. The player's symbol plays and stops the player alone: stopped,
its outs are silent (the worklet's `play {slot, on}` message) and the rest of the rack plays on (a build's tail,
an oscillator patch). It shows a square (Stop the player) while the player is heard, a triangle (Play the player)
when it is stopped or the rack is; Play on a stopped rack also starts the rack. The bar's Play button still starts
and stops the whole rack. Not part of the link.

## D176. The encoders are drawn as the knobs, with a dot (2026-11-28)

Operator, 2026-11-28, the answer to ESC11 (388e2f2e): the encoders are Davies 1900H knobs; D132's knurled look did
not look good. They are drawn in the knobs' stylised look (the skirt and the cap in the device's knob colours,
`.knob-body` and `.knob-cap`) with a dot in the pointer's colour in place of the knob's line, and no turnable-range
indication (no scale, track or value arc), since an encoder is endless. The dot turns with the encoder as before
(how far it turned, not the value). Same size, position, halo, focus stroke and behaviour.

## D177. Three new example racks replace Random gates and UFO into the Frost Machine (2026-11-28)

Operator, 2026-11-28: nicer sounding examples in place of random-gates (single-sample clicks, -42 dBFS RMS) and
ufo-frost (a raw saw into the reverb). All three are in the bass loop's key or tempo (A, 124 BPM) and checked by
scripts/test-examples.mjs as before; rendered in node (after the first second, at the master): spectral centroid
about 180, 210 and 540 Hz, no clipping.
- *Sympathetic strings*: the player's bass into waveguide-string on the Lich (freq 110 Hz, detune 3, decay 6 s,
  damping 0.3), whose exciter is audio in 1, into householder-fdn-16 on the Genius (size 1.4, decay 7 s, damping
  0.5, mix 35).
- *Tape echo*: the bass into tape-hysteresis on the Lich (drive 55, gain -6 dB) into sature-delay on the Genius
  (363 ms, a dotted eighth at 124 BPM; feedback 0.45, tilt -0.2, filter 2.5 kHz, ping-pong, balance 0.35).
- *Pulsar cloud*: offset-spline-random on the Genius (2 Hz, range 100), CV A out into CV B in (formant) of
  pulsar-synth on the Lich (f0 110 Hz, formant 220 Hz, duty 0.4, masking 0.1; the CV B attenuator at 0.3, so the
  formant wanders about 220 to 700 Hz without the harsh top the full sweep gave), into aether-drift on a Magus
  (mix 45, delay 45, feedback 55, reverb size 85). The player stays in the row, unpatched (D170).
scripts/test-examples.mjs gains `--wav DIR` and `--seconds S` (renders to listen to; not used by the gate).

## D178. An LFO module and a level on the player; the examples' devices varied (2026-11-28)

Operator, 2026-11-28 (operator session operator-martin-jrty5awr).
- **The LFO** is a module as the player and the speaker are (30 x 128.5 mm, the same style): one CV out, `out`,
  of 0 to 10 V (the devices' CV inputs are 0 to 10 V, the Witch's 0 to 5 V, clamped as for any cable); its header
  has the shape (sine, triangle, saw, square, random: a new random step each cycle) and the speed (a log slider,
  0.01 to 20 Hz, default 0.5; double-click for the default); its panel draws the shape, its meters show the value.
  At most one, after the player; "+ Add device" offers "an LFO", unpatched. The worklet computes it once a
  quantum (control rate) and reads it as a cable's source (`lfo {slot, hz, shape}`). In the state, the link and
  the file: `lfo: {shape, hz}` when the row has one (the link's `lfo=shape:hz`, hz to three significant figures;
  a cable end's `l`); a bad shape or speed reads as the default with a note.
- **The player's level** (its header's Level, -40 to +6 dB in 0.5 dB steps, default 0): `level {slot, db}` in the
  worklet, `playerDb` in the state and the file and `pdb` in the link, only when it is not 0. A link with the LFO
  or a level is never written in phase 1's form.
- **The examples**: *Sympathetic strings* is the Lich into the OWL Modular (householder-fdn-16 there), the LFO
  (sine, 0.1 Hz) into the Lich's CV D in, the strings' damping (knob 0.1, attenuator 0.5: about 0.1 to 0.6);
  *Tape echo* is two Witches (the stereo In and Out a cable per channel).
- Tests: test-rack-state round-trips a link and a file with the LFO and a level, and three bad values;
  test-examples renders the LFO; the rack webtest checks the LFO's cable moves within 0 to 10 V, its header's
  shape and speed reach the worklet and the link, and on the blank rack the player at -12 dB takes the speaker's
  peak to about a quarter.

## D179. The CV attenuators start closed; the Add menu's modules; the examples' devices fixed (2026-11-28)

Operator, 2026-11-28 (operator session operator-martin-jrty5awr).
- The Lich's and Modular's CV attenuator pots (the Modular's second row, the Lich's row over its CV jacks) start
  closed, 0 (`POT_DEFAULT` in web/devices.js; D115's fully open before): a cable into a CV in moves nothing until
  its attenuator is turned up. A double-click closes it again. A link or file gives a pot's value only when it is
  not 0, so an older link's attenuator left out now reads as closed. The node scaling tests open the pots
  themselves (they are D104's table, fully open); the webtest checks the default, End (fully open) and the
  double-click.
- On the rack page every device's controls are drawn at their values when the row is drawn (a device other than
  the focused one showed its knobs with no value arc and no tooltip, as if inactive, until touched).
- "+ Add device" lists the modules the row lacks at its bottom, by their names: Player, Speaker, LFO.
- *Sympathetic strings*: householder-fdn-16 is not built for the Modular (D45: over its 1 MB of RAM), so no control
  of the Modular drove it; the Modular runs erbeverb-clone (size 70, decay 80, absorb 50, mix 35) instead. The
  Lich's CV D attenuator is fully open and damping's knob at 0, so the LFO sweeps damping over 0 to 1; the other
  attenuators, and the Modular's, are closed. *Pulsar cloud* has no player (pulsar-synth reads no input).

## D180. The rack page's bar: Add device in it, no zoom and no Hide cables (2026-11-28)

Operator, 2026-11-28 (operator session operator-martin-jrty5awr). On the rack page:
- "+ Add device" is in the bar, its menu dropping down over the page, so the row has no Add column (it took a
  column of the rack's width, and its menu, longer than the row was tall, was cut off at the bottom: Player,
  Speaker and LFO could not be seen). The menu lists the devices, then Player, Speaker and LFO, each disabled
  while the row has one; a press outside it or Escape closes it. On a narrow screen the bar says why it adds no
  more (D154).
- No zoom menu (D153's 100% and 200% are gone): the row always fits the page's width; a pinch or the browser's
  zoom scales the page. The autoscroll of a drag near the row's edge stays for a row wider than the view.
- No Hide cables button and no H key; the opacity slider stays. The patch page keeps its Hide cables.

## D181. Several players and LFOs; no cable opacity on the rack page (2026-11-28)

Operator, 2026-11-28 (operator session operator-martin-jrty5awr).
- A rack holds up to four players (`MAX_MODULES`) and four LFOs, and one speaker. The players sit at the row's
  start, the LFOs after them; the Add menu adds one after the last of its kind (the first player patched to the
  first device, as before; the others and every LFO unpatched) and disables it at four. More than one of a kind
  are named "Player 1", "Player 2", "LFO 1", ...
- Each player has its own source (its header's menu: the test signals, the microphone, a file) and level: the
  worklet's `source {slot, kind}` gives a player its own `Source`; a `source` without a slot is the rack's (the
  patch page's, and a rack without a player, D127), and a new player starts on it. The page has one input, so
  the microphone and a file are shared: the latest choice of either is the input of every player on mic or file.
- The state, file and link: `players: [{source, db}]` and `lfos: [{shape, hz}]` (lists) replace `player`,
  `playerDb` and `lfo` (an older file's keys and a link's `pdb` still read); a cable end's `n` is the module's
  index among its kind when it is not the first (the link's `p1`, `l2`). The link writes `players=source:db,...`
  when the row has more than one player or one off its default (bass, 0 dB), and `lfo=shape:hz,...`. The
  examples are in the new form.
- The rack page's cables' opacity slider is gone (D180 took Hide); the cables are drawn at the one opacity, the
  pointed-at one opaque. The patch page keeps its opacity slider and Hide.

## D182. The rack is the entry page; the patch page is patch.html, without cables (2026-11-28)

Operator, 2026-11-28 (operator session operator-martin-jrty5awr).
- `web/index.html` goes to `rack.html` at once (`location.replace`, with the link's query and hash; a meta refresh
  and two links without script), so the site opens on the rack, and an older patch-page link
  (`#device=...&patch=...`, v1 or v2) opens there as a rack of one with its cables (D161).
- The patch page moves to `web/patch.html` and has no cables and no patching: no cable layer, jacks, cable table,
  opacity or Hide, attenuator controls (the pots are drawn inert) or modulation arcs (app.js loses its cable
  section). Its link keeps the device, patch, route and values; a link's cables and attenuator values are left out
  with a notice saying the same link opens with them on rack.html. The webtest's patch-page cable checks are gone
  (the rack's cover patching); its link check covers the notice and the entry page's redirect.
- The links to the patch page (the rack page's intro and footer) go to patch.html; benchmarks.html's back link
  goes to rack.html.

## D183. The patch page loads its patch into a connected OWL over Web MIDI (load and run, never store) (2026-11-28)

Operator, 2026-11-28 (operator session operator-martin-jrty5awr), after patch.rebeltech.org's way.
- **The builds.** Each model's chosen route is built for OWL2 by OwlProgram (`tools/owl-build ... OWL2 ... sysex`:
  OwlProgram's `sysex` target, its FirmwareSender writing the upload to a file, never to a device) by
  `scripts/web-syx.py --build` (FIRMWARESENDER: the tool's path) into `web/syx/<model>.syx` (1.3 MB for the 25),
  with `web/syx/index.json` (route, platform, the binary's size and CRC-32, a hash of its sources). One OWL2 build
  is sent to every device; a device it does not fit (the Modular's OWL1) says so itself. `make check` runs
  `scripts/web-syx.py --check` (every model's build there, for its chosen route, current against its sources, its
  data and CRC the index's) and `scripts/test-owl-midi.mjs`.
- **The page** (`web/owl-midi.js`, patch.html's bar): Connect OWL asks for MIDI with sysex and takes the first
  ports named `OWL-...` (as patch.rebeltech.org), asks for the firmware version; Load on device fetches the model's
  `.syx`, sends its messages as they are, 3 ms apart, then RUN (`F0 7D 52 12 F7`: the device runs it from RAM),
  then asks for the program's message and stats (REQUEST_SETTINGS, CC 67) a few times; the device's firmware,
  program message, stats and errors show beside the buttons. No Store: no SYSEX_FIRMWARE_STORE or any command that
  writes the device's flash is sent (the node test checks every message on a fake device). Without Web MIDI the
  Connect button is disabled and says why.
- The device itself is the operator's to test: the loop's agents reach a device only through `tools/owl-bench`.
