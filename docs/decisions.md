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
