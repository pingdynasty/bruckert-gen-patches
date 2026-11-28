# Patching several devices on the web page (spec, approved)

**Operator's answer (ESC10, dd2421c9, 2026-11-23).** The recommendations of section 8 are approved, with these
changes, which this document now follows: several audio cables into one input are summed (question 1, (a));
multi-device patching is on a separate rack page (`index.html` stays the patch page); a virtual audio player
(the page's input loops: the test signals, the file, the microphone) and a speaker (the system's audio output) are
rack modules, patched in by default; a new device takes the previous device's outputs and feeds the speaker; the
Witch's audio in and out are stereo jacks where two cables take one channel each (not summed). The speaker is the
master of question 8, which replaces its "to master" switch and the source menu's "source in" of section 4. The
work is scheduled as tasks R1-R6 (section 7; loop PLAN.md PH9). Where the text below still says "proposal" for an
item of section 8, read "approved".

A specification of graphical patching phases 2 (CV and gates between devices) and 3 (audio cables) of
[patching.md](patching.md) section 4, for the operator to approve before any of it is built (PH9, v2; backlog
6672c95a). It refines that plan into what the user sees (1), what the rack worklet does (2), the saved forms:
the URL hash, JSON files and example patches (3), audio cables (4), the tests (5), the risks (6), a task breakdown
(7) and the operator's questions (8, answered). Each item enters [decisions.md](decisions.md) as the task that
builds it lands (R1: D126-D128).

Written 2026-11-21 against this repository's `bruckert-patching` branch (`web/app.js`, `web/devices.js`,
`web/owl-worklet.js` after patching phase 1 tasks 1 and 2, D114-D121) and OwlProgram `develop` (`c10975fe`). It
uses only the measurements of [patching.md](patching.md) section 2 (2026-11-19, Apple M1 Pro, node 24.9.0,
headless Chrome 157); nothing new was measured, on a device or in a browser. GPLv3, as the other docs.

What phase 1 gives (the starting point): one device on the page; a rack worklet (`owl-worklet.js`) holding a list
of builds of length one, with a list of cables between the build's jacks by their stable ids (D114), applied after
every build has run, for the next block; volts per device (`volts` in `devices.js`: CV in and out, gate threshold
and level, audio), cables summed into an input and limited to its range (D105, D116), gates ORed with the page's
presses (D117); the cable layer in the panel's SVG (D118), pick-up and put-down by pointer and keyboard (D119), a
device or model change keeping the cables it still can (D120), live attenuators and a second arc (D121); and,
landing in parallel in task rack-hash, the hash `v=2` with `device`, `patch`, `route`, `cables` and `vals`.

## 1. The user's view

### The rack page

- **A page of its own** (ESC10): the rack is a separate page of the site, linked from the patch page;
  `index.html` keeps one device as now (phase 1), and its links keep working. Everything below is the rack page.
- **The player and the speaker** are two modules of the row, drawn as small panels of their own: the **player**
  (left end) has the page's input loops (the test signals, the file, the microphone: today's source menu, moved
  onto it) and two audio outs, L and R; the **speaker** (right end) has two audio ins, L and R, the master volume
  and the master meter. They are patched like the devices and can be removed and added back like them (a rack
  without a speaker is silent).
- **Default cables.** A new rack is the player, one device and the speaker, with the player's outs into the
  device's audio ins and its audio outs into the speaker. Adding a device puts it after the last one and moves the
  speaker's cables: the cables that fed the speaker from the previous device now feed the new device's ins, and the
  new device's outs feed the speaker; the user can then repatch. Removing a device removes its cables (below,
  Removing); whether the page then joins its neighbours again is task R3's choice. On the Witch, whose audio in
  and out are stereo jacks, the default cables are two, one per channel (section 4).

### The rack row

- **One row of panels**, left to right, as in a Eurorack case, at one scale (millimetres, as every drawing is
  now): the Modular, Genius, Magus and Lich are 128.5 mm high (101.3, 50.5, 101.3 and 60.6 mm wide); the Witch, a
  desktop box (119.5 x 94 mm), sits in the row bottom-aligned with the others. A gap of 4 mm between panels; no
  case rails are drawn.
- **Each panel has a header strip** above it: the device's name and its slot number when the same device is in
  the row twice ("Lich 2"), the patch menu and the route switch (today's, one per device), a "move left" and a
  "move right" button, and a remove button (x). All are buttons or selects in the tab order, with labels
  ("Move Lich 2 left"). No drag to reorder in phase 2 (the buttons do it; a drag can come later).
- **Adding**: a "+ Add device" button at the row's right end opens a device menu (Witch, OWL Modular,
  Lich, Genius, Magus: the patch page's order, issue bde5fcd9); the new panel loads the first model of the menu (or the last one used) on its chosen route, with no
  cables. It is refused with a message if the row is full (question 5) or the CPU budget would be exceeded
  (section 2, CPU). The same device may appear more than once.
- **Removing** a device removes its cables (with a notice naming them, as D120's) and unloads its build; the
  others keep playing. Removing the last device leaves an empty row with the Add button.
- **Reordering** moves the panel and keeps its build, values and cables (the cables follow their jacks). Under
  the proposal of section 2 (CV and gates one block late everywhere) the order changes nothing audible for CV and
  gates; for audio it can (section 4).
- **The focused device.** The legend, the parameter table and the patch's description are shown for one device
  at a time, the focused one (a click or Enter on its header or any of its controls; its header is highlighted).
  The other panels stay live (knobs, encoders, buttons and cables all work); only their tables are folded. This
  keeps the page as long as today's with four devices of up to 20 parameters each.
- **The cable table** lists every cable of the row, under the panels: from, to (each "jack on device n"), its
  colour, a remove button; the status line (`aria-live`, D119) announces every change.
- **Global controls** stay single: Play/Stop, the cables' opacity and Hide (D118), copy link, Export, Import and
  the Examples menu (section 3); the source menu is the player's and the master volume the speaker's (above).

### Cables across panels

- **One cable layer for the row.** D118 draws the cables as the last group of the panel's own SVG; with several
  panels the row becomes one SVG whose children are the panels (each a group translated to its x), and the cable
  layer is the row SVG's last group, in row millimetres. A cable between two panels is the same cubic Bezier as
  now (control points 3 mm + 0.35 x length below its ends), its sag cut above the lowest panel bottom.
- **Pick-up and put-down** (D119) work across panels unchanged: a drag from a jack of one panel to a jack of
  another; the keyboard picks a jack up and Tab or the arrow keys move between panels (the arrows go to the
  nearest jack that way, across a panel edge too); the compatible jacks light up on every panel.
- **Compatibility** is D106's and D120's per slot: like to like (CV, gate; audio in phase 3), output to input, a
  Magus port's direction from the patch loaded in that slot. A model change on one panel drops only the cables
  that panel can no longer make.

### Scrolling and zoom

- The row is as wide as its panels at the zoom; when it is wider than the page it scrolls sideways (a scroll
  container with a visible scrollbar), and the header strips scroll with it.
- **Zoom**: a control with "Fit" (the row fits the page's width, the default), 100% (CSS millimetres, 1 mm =
  3.78 CSS px) and 200% (close to today's single panel, up to about 5.6 CSS px per mm); Ctrl/Cmd + and - keep their browser meaning. The drawings
  are vector, so every zoom is sharp. Hit areas keep D119's minimum (12 CSS px radius) at every zoom.
- **While dragging a cable** near the row's left or right edge, the row scrolls that way (autoscroll), so a cable
  can reach a panel off screen; the keyboard path needs no scrolling (the focused jack is scrolled into view).

### Narrow screens

Below the page's existing breakpoint (860 px, `style.css`), the panels stack vertically in the row's order, at the
page's width, and a cable between two panels runs down the side of the upper one. At most two devices there
(question 4): the Add button says why when two are loaded. A link or file with more devices opens the first two
with a notice. The cable table is the reliable view on a phone; tap-tap (D119) patches without dragging across a
scrolling page.

## 2. The worklet

### Several builds

- **Slots.** The worklet holds a map from a slot id (a small integer the page assigns and never reuses while the
  page is open) to a build, and the row's order as a list of slot ids. Messages name a slot: `load {slot, code,
  values}`, `unload {slot}`, `param {slot, pid, value}`, `button {slot, ids, value}`, `order {slots}`, and
  `cables {builds, cables, gains}`, where a cable's ends are `{build: slot, jack}` (D114's form, with the slot id
  in place of the index 0) and `gains` are keyed `"<slot>:<jack>"` (D115, D121). The answers (`ready`, `error`,
  `meter`, `cables`) name the slot too. Phase 1's messages without a slot mean slot 0, so the page can switch over
  in one task.
- **Load and unload without stopping the others.** A `load` instantiates the new build while the others keep
  running; the slot plays silence (its outputs 0 V, its audio out 0) until its build is ready, then joins the
  order. Loading into a slot that has a build replaces it (a model or route change). `unload` drops the build from
  the map and the order, and its cables go with it (the worklet answers with them dropped, reason "no such
  build").
- **The stall of a load.** `instantiate` evaluates the build's code (`new Function`) and runs `WEB_setup` on the
  one rendering thread (patching.md, experiment 3), so the other builds miss their quanta while it runs: a load is
  an audible gap for the whole rack, not only for the new device. Measured in task R1 (node, every build: median
  6.6 ms, the longest 27 ms, D128). Approved (question 7): the master fades out over one quantum before the load
  and in over four after it, so a gap is a short dropout, not a click (D128).
- **Memory.** Every build has its own emscripten heap of 16.19 MiB (patching.md, experiment 1), so four devices
  take about 65 MiB; an unload frees its build when the worklet drops its references. A smaller `INITIAL_MEMORY`
  for the web build would need an OwlProgram change (a separate, minimal commit on its `bruckert-patching`); not
  proposed while four devices fit.

### Processing order and delays

- **CV and gates: one block late on every cable** (proposal). As now (D114), every build of the quantum runs, then
  the cables set the inputs for the next block. A cable from a device processed earlier in the quantum could take
  this block's value (patching.md section 2), but making it depend on the order means that reordering the row
  changes the timing of a patch. On the hardware two devices' blocks are not in step, and a CV output reaches
  another device's ADC within about a block anyway (each reads its ADCs and writes its DACs once per block). So the
  proposal keeps the one rule: every CV and gate cable takes the previous block's value, forward, backward or a
  self-patch alike (2.67 ms at 128 frames). Question 2 offers the alternative.
- **Audio: in order, one block late on loops only.** Audio cables need the order (section 4): the worklet runs the
  slots (the player, the builds, the speaker) in a topological order of the audio cables between slots (ties
  broken by the row's order), so a forward chain, player to speaker, adds no latency; a cable that closes a loop is
  cut, and takes its source's previous block (one quantum, 2.67 ms). Which cable of a loop is cut: the one into
  the slot of the loop that comes first in the row's order (so a right-to-left cable, or a self-patch). The order
  is recomputed on every `cables`, `order`, load and unload, not per quantum.
- **The modules.** The player and the speaker are slots of their own kinds in the same map (`load {slot, module:
  "player"}`, `load {slot, module: "speaker"}`, no code, so no stall and no fade): the player's outs carry the
  source; once a rack has a player, a build hears only its audio cables (an input without a cable is silent);
  the speaker's ins, summed over every speaker, are the master (DC blocker, volume, the fade around a load, soft
  clip). Without them the rack is phase 1's and R1's (D127): every build hears the source and the master is the
  sum of every build, so the patch page runs unchanged.
- **Block size**: 128 frames for every device, as now (D108); a device's own block (32 on the Lich, Magus and
  Modular) multiplies the per-call cost (patching.md, experiment 2: median build 1.6% at 128, 3.7% at 32) and is
  not proposed for phase 2.

### Scaling between devices

The volts are those of `web/devices.js` (`volts`, from docs/devices.md, Voltages; ESC6, c8c16bf7), with D116's
rule: an output's 0..1 is `v x cvOut` volts; an input sums its cables' volts, limits them to 0..`cvIn`, divides by
`cvIn`, multiplies by the attenuation (Lich, Modular: the pot, D115; Witch: BA..BD or 2186/4096, D67) and adds the
control's value, clamped 0..1. Between devices this gives the fraction of an input's range that a full-scale
output reaches (attenuation 1):

| from (CV out) \ to (CV in) | Modular (10 V) | Genius (10 V) | Witch (5 V) | Magus (10 V) | Lich (10 V) |
|---|---|---|---|---|---|
| Modular (none) | - | - | - | - | - |
| Genius (10 V) | 1 | 1 | 1, reached at half the source's range | 1 | 1 |
| Witch (5 V) | 0.5 | 0.5 | 1 | 0.5 | 0.5 |
| Magus (10 V) | 1 | 1 | 1, reached at half | 1 | 1 |
| Lich (10 V) | 1 | 1 | 1, reached at half | 1 | 1 |

Gates: a gate output is 5 V high (every device with gate outs), a gate input high at 2 V or more (Modular,
Genius, Lich); the Witch's trigger jacks take a cable and do nothing, and the Magus has no gates (D117). So every
gate cable that can be made works between any two devices. The node test `scripts/test-rack.mjs` already checks
the like-to-like pairs of one device (964 pairs); R1 extended it to every pair of devices.

### The CPU budget

- **Measured in the worklet.** Each build's `WEB_processBlock` is timed with `performance.now()` where the
  AudioWorkletGlobalScope has it, else `Date.now()` (millisecond steps, but summed over the 375 quanta of a second
  the error averages out); `owl-worklet.js` substitutes `currentTime` for emscripten's clock, which is not a wall
  clock and cannot be used. The meter reports each slot's share of the quantum (its time over 2.67 ms), averaged
  over a second, and the rack's sum; the header strip shows it ("CPU 12%").
- **An estimate before loading.** A build's cost is not known until it runs, and a heavy one can stall the rack at
  once. The page's data would carry each build's cost measured in node (patching.md, experiment 2: median 1.6%,
  delays-delays Faust 48.1%, aether-particle Faust 23.9%), generated by a script and checked by `make check`; the
  page scales it by this machine's ratio of measured to node cost over the builds already running (1 when none).
- **Refusing.** A device (or a model change) whose estimate would push the rack's sum past the limit is refused
  with a message naming the cost ("delays-delays would take about 48% of the audio thread; the rack is at 40% of
  70%"); the row stays as it was. If the measured sum stays over the limit for two seconds after a load, the
  worklet unloads the newest build and the page says so, as `owl-bench` unloads a patch over 85%. The limit:
  question 3.
- Two heavy builds (delays-delays with aether-particle) already take about 75% of an M1 Pro core (experiment 2);
  four typical devices take under 10%.

## 3. The saved forms

### The URL hash: `rack`

Phase 1 (task rack-hash, in parallel with this spec) writes the one-device form of patching.md section 3:
`#v=2&device=...&patch=...[&route=...]&cables=...&vals=...`, with each cable `jack-jack.colour` by the jacks' ids
and each value in `vals` keyed by a control. Phase 2 extends it without changing it:

```
#v=2&rack=Lich:offset-spline-random:gen,Genius:zdf-diode-ladder&cables=0.cv1o-1.cvAi.0,0.go-1.g1i.2&vals=0.A:0.42,1.A:0.3
```

- `rack`: the devices left to right, comma-separated, each `device:patch[:route]`, the route only when it is not
  the model's chosen one (as `route` now). The position in `rack` is the device's number, from 0.
- `cables`: each end gets its device's number and a dot, `n.jack`: `0.cv1o-1.cvAi.0` is CV out 1 on device 0 to
  CV A in on device 1, colour 0. A self-patch is `1.go-1.g1i.2`.
- `vals`: each key gets the same prefix, `n.`, before phase 1's key, whatever rack-hash settles for it (a
  control's key, an attenuator's jack).
- **Compatibility with phase 1, both ways.** A hash without `rack` is a rack of one device, and its unprefixed
  cable ends and `vals` keys are device 0's: every phase-1 link loads unchanged. A rack of one device is written
  in phase 1's form, so a one-device link written after phase 2 still reads in a phase-1 page. A hash with both
  `rack` and `device` takes `rack` and drops the other with a notice. A v1 link (no `v`) loads as today.
- **The characters.** The form relies on jack ids, device names and model names containing none of `.`, `-` (in
  jack ids), `,`, `:` and `&`. The jack ids (`cvAi`, `cv1o`, `g1i`, `go`, `p6`, `inL`) and device names already
  hold that; model names have `-` and `_`, which only appear after a `:`. A `make check` test (R6) asserts it
  for every id and name in `devices.js` and `models.json`, so a later rename cannot break the parser.
- **Dropped with a notice, never an error** (as D107 and rack-hash): an unknown device, model or route drops that
  device (its cables with it, the others renumbered); a device past the maximum (question 5) is dropped; an
  unknown jack, an incompatible cable, a value out of range drop that item.
- **Length.** Four devices, eight cables and twenty values come to about 400 characters, which every browser and
  chat client keeps; the JSON file is for longer patches.
- **As built (task rack-hash, cycle 29, D159-D163; `web/rack-state.js`).** Where the form above left a gap or
  differs: the player's and the speaker's ends are `p.outL` and `s.inR`, and `modules=player|speaker|none` is
  written only when the row lacks one (D160); a `rack` link lists every cable, the audio chain included, so the
  example above, which lists only CV and gate cables, opens with its devices unpatched to the modules (silent);
  a cable end on the Witch's stereo `in` or `out` carries its channel, `0.out/R` (D162), and the characters check
  also excludes `/`. A rack of one device is written in phase 1's form only when it has both modules and the
  default chain (player -> device -> speaker, coloured from 0) and no other audio cable; the chain is then implied,
  and a hash without `rack` is read as that rack (D161). An unreadable `rack` entry keeps its number until it is
  dropped (D162). A link of four devices in a chain with a CV and a gate cable and twenty values is about 500 characters.

### JSON export and import

- **Export** writes the row as a file (`<first model>-rack.json`, a Blob download; no server):

  ```json
  {"format": "owl-gen-patches-rack", "version": 1,
   "devices": [{"device": "Lich", "patch": "offset-spline-random", "route": "gen", "vals": {"A": 0.42}},
               {"device": "Genius", "patch": "zdf-diode-ladder", "vals": {"A": 0.3}}],
   "cables": [{"from": {"dev": 0, "jack": "cv1o"}, "to": {"dev": 1, "jack": "cvAi"}, "color": 0}]}
  ```

  `vals` per device with phase 1's keys (the attenuators' too); `route` only when not the chosen one. The same
  data as the hash, by the same functions, so one round-trip test covers both.
- **Import**: a button opening a file picker, and a file dropped on the row. The file is parsed with `JSON.parse`
  only (never evaluated), its size limited (64 KiB), and checked as the hash is: unknown items dropped with a
  notice, a file of another `format` or a later `version` refused with a message. Importing replaces the row.
- **Example patches**: a few committed files under `web/examples/` (fetched by relative path, so they work on
  GitHub Pages), offered in an Examples menu, each with a one-line description. Proposed:
  1. *Spline LFO into a ladder filter*: offset-spline-random on the Lich (CV out 1) into zdf-diode-ladder's
     cutoff on the Genius (CV A in).
  2. *Random gates*: offset-spline-random's gate out on the Lich triggering bernoulli-gate on the Genius
     (trigger in A, which presses Button A; bernoulli-gate in external mode, its DESIGN.md).
  3. *Chaos on a Magus*: lorenz-rossler-chaos's `z>` (port 6) into a port of a second Magus that the second
     model reads as an input.
  4. (phase 3) *A chain*: ufo on the Genius into frost-machine (audio) on the Lich.

  patching.md's "a Witch's gate clocking a Magus" cannot be made: the Magus has no gate inputs (D117). A
  `make check` test loads every example through the import checks and fails on any dropped item.
- **As built (task rack-io, cycle 30, D166-D168; `web/rack-state.js` `toFile`, `fromFile`; `web/rack.js`).**
  Where the form above left a gap or differs: the file also has `"player"` and `"speaker"` (booleans, both always
  written; a missing one reads as true) and lists every cable, the audio chain included, for one device too (as a
  `rack` link, D160: nothing is implied, so the example above opens with its devices unpatched to the modules); a
  stereo end carries `"ch"` (0, 1). The 64 KiB are UTF-8 bytes, measured before parsing (a larger File is refused
  unread); `version` must be the integer 1 (a later one says a later page wrote it; none or another value is
  refused too); a key the form does not have (at the top, in a device, a cable or an end) is left out with a note;
  a device without `device` or `patch` is dropped (no fallback, unlike a phase-1 link). A refused file leaves the
  row and the hash as they were, with the reason in the notice. Export with no device writes `empty-rack.json`.
  The Examples menu reads `web/examples/index.json`, `[{"file", "title", "description"}]` (file names
  `[A-Za-z0-9_-]+.json` only), and hides itself when the index is missing, empty or not a list; the description is
  the entry's tooltip and, once opened, the notice. The `make check` tests of the examples are
  `scripts/test-rack-state.mjs` (each read through `fromFile` with no note) and `scripts/test-examples.mjs` (below).
- **The examples as built (task rack-examples, cycle 30, D169-D171).** `web/examples/index.json` lists them
  ({file, title, description}); each file is the export format above with `player` and `speaker` written out:
  1. `spline-lfo-ladder.json`: offset-spline-random on the Lich (2 Hz, range 100), CV out 1 into CV B in on the
     Genius, which is zdf-diode-ladder's cutoff there (CV A in is accent); cutoff at 0 and resonance 1.0, so the
     spline sweeps it over about 340 Hz to 2.2 kHz; the bass through the filter.
  2. `random-gates.json` (replaced by D177's three racks, 2026-11-28): offset-spline-random's gate out on the Lich
     (6 Hz) into trigger in A of bernoulli-gate on the Genius (external mode, its default); pulses A and B to the
     speaker's left and right.
  3. `chaos-magus.json`: lorenz-rossler-chaos's z (port 6) into port 1 of cswitch-tremolo (rate) on a second
     Magus, rate's own value 0 and the band-pass off; the bass chopped at a chaotic speed.
  4. `ufo-frost.json` (replaced by D177, 2026-11-28): ufo on the Genius at 55 Hz (saw, gain 0.5: an oscillator, not an LFO, so that it is
     heard) into frost-machine on the Lich (fuzz 18 dB), audio.

  The player stays in every row, also where nothing is patched from it: without a player the source would reach
  every unpatched input, and would trigger bernoulli-gate (D170). `scripts/test-examples.mjs` (make check, about
  1 s) checks the index, each file (no note, the CPU budget, the link the same state) and renders each 4 s
  through the worklet in node; `tools/webtest --rack` opens each by its link (D171). Levels at the speaker in
  node, after the first second: spline-lfo-ladder -19.8 dBFS RMS, random-gates -42.0 (single-sample clicks at
  full scale), chaos-magus -24.5, ufo-frost -16.9.
- **The examples since D177 (operator, 2026-11-28).** Random gates and UFO into the Frost Machine (single clicks,
  a raw saw) are replaced by three racks chosen to sound good at once: `sympathetic-strings.json`
  (waveguide-string tuned to the bass's A into householder-fdn-16), `tape-echo.json` (tape-hysteresis into
  sature-delay's dotted-eighth ping-pong) and `pulsar-cloud.json` (pulsar-synth at A2, its formant wandered by
  offset-spline-random, into aether-drift on a Magus). The menu: Blank, Spline LFO into a ladder filter,
  Sympathetic strings, Tape echo, Pulsar cloud, Chaos on a Magus. `scripts/test-examples.mjs --wav DIR
  [--seconds S]` writes each render as a WAV to listen to.

## 4. Audio cables (task R2)

- **What a cable carries: one channel.** An audio jack is one channel (In L, Out R; the player's outs and the
  speaker's ins too), except the Witch's stereo jacks (In L/R, Out L/R), which take two cables, one channel each,
  not summed (ESC10). On a stereo jack a cable's end names its channel (`ch`: 0 left, 1 right) or takes the first
  one free, in the order of the `cables` list: the first cable on the Witch's In takes L and the second R, the
  first cable from its Out carries L and the second R; a third is refused (its jack has a cable on each channel).
  So one cable into the Witch's In feeds its left channel and leaves the right at 0, as a mono plug does; a cable
  from the Witch's Out into a mono input carries the channel it was given.
- **Several cables into one input: summed** (ESC10, question 1 (a), as CV, D105), each sample, then limited
  (below). The speaker's ins sum too: several devices into the speaker are mixed.
- **Levels.** The web build's samples are the codec's full scale, -1..1. Approved (question 6 (b)): an audio cable
  copies the samples unscaled, full scale to full scale, between every pair of devices, until the Witch's,
  Magus's and Lich's levels are known.
- **Limiting.** A device's codec clips its input at full scale; the worklet does the same: after summing, each
  input sample of a build is clamped to -1..1, and a value that is not finite becomes 0. This bounds a feedback
  loop at full scale, as on the hardware. The speaker's ins are summed and sanitised (not finite: 0) but not
  clamped: the master's DC blocker and soft clip follow, as on the patch page.
- **The player** (ESC10) is the source of the rack: its outs L and R carry the test signal, the file or the
  microphone (the patch page's source menu, on the player). Once a rack has a player, a build hears only its
  audio cables: an input without a cable is silent, so a chain is never fed twice.
- **The speaker** (ESC10; question 8's master) is the rack's output: the sum of its ins, then the DC blocker, the
  master volume, the fade around a load (D128) and the soft clip. What reaches the speaker is heard, nothing else:
  no "to master" switch (the user patches a second cable into the speaker to hear a device that also feeds
  another). Without a speaker the rack is silent on the rack page; the worklet keeps R1's rule (the master is the
  sum of every build, D127) only for a rack without a speaker slot, the patch page.
- **Order and loops** (section 2): the slots run in a topological order of the audio cables, ties by the row's
  order; a cable whose source runs later in the quantum, or a self-patch, takes its source's previous block.
- **Meters**: the meter message reports each slot's peaks (a build's outs, the player's outs, the speaker's ins)
  at about 20 Hz; the page draws them on the headers and the speaker (R3).
- **Audio to CV and CV to audio** stay out (D106; question 9 (a)).

## 5. The tests

Every task keeps `make check` free of browsers and hardware; the page's behaviour is tested in `tools/webtest`
(headless Chrome and Firefox), and all of its existing views (250) still pass with one device and no cables.

- **R1 (worklet slots, done: D126-D128)**, in node (`scripts/test-rack.mjs`, in `make check`): two and three builds with cables between
  them change the destination per block, each cable one block late in both orders; unloading a build drops its
  cables and leaves the others running (their output unchanged block by block); the scaling table of section 2 for
  every pair of devices; gates across devices count their edges; phase 1's slotless messages still work. The
  instantiate time of every build is measured and printed (for question 7).
- **R3 (the rack page) and R6 (the hash's `rack` form)**, in webtest: add, remove and reorder (buttons and keyboard only) with the build list the worklet
  reports agreeing with the row; removing a device drops its cables with a notice; the focused device's tables;
  the hash: a `rack` link of three devices loads and writes the same hash back, a phase-1 link loads as a rack of
  one and is written back unchanged, a link with an unknown device loads the rest with a notice. In node (make
  check): the hash parse/format round trip and the characters check. The hash's half is done (task rack-hash,
  D159-D163): `scripts/test-rack-state.mjs` (round trips of one, two and four devices, phase-1 links both ways, 21
  drops with their notes, the characters) and webtest's `rackHashCheck` (the three tests above, a phase-1 link by
  hashchange too, a turned knob reaching the hash).
- **R4 (cables across panels, done: D151-D154)**, in webtest: a cable dragged from a jack of one panel to a jack of another (the
  pointer, then the keyboard) reaches the worklet; it survives a reorder; zoom and scroll keep jacks hittable (a
  drag at each zoom); the narrow layout stacks two devices and refuses a third with a message.
- **R5 (CPU)**: in node, the cost table is current (`make check`, as `check-heap` for heap sizes); in webtest,
  each slot reports a CPU share, four light builds play without the audio clock falling behind (the check
  webtest already makes), and a build whose estimate exceeds the limit is refused (with a test limit set low).
  The worklet half is done (task rack-budget, D148-D150): in node (`scripts/test-rack-budget.mjs`, make check),
  each slot reports a CPU share and the rack their sum; the watchdog unloads the newest build with a test limit
  set low and spares a light rack, the only build and a build in its transient; `web/rack-budget.js`'s scaling
  and refusal on fixed tables. The page half is done too (task rack-cpu, D155-D158; R5 done): in node
  (`scripts/test-rack-cpu.mjs`, make check), `web/rack-cpu.js`'s running builds, refusals (and that no table or
  entry never refuses) and shown shares; in webtest (`rackCpuCheck`, after the rack check), each device's header
  shows a CPU share and the bar their sum within rounding, a low test limit (the `budget` message) refuses an Add
  and a patch change with the message and the row unchanged, and the watchdog at a low limit unloads the newest
  build, which leaves the row with the worklet's reason as the notice. Four light builds without the audio clock
  falling behind stay the rack check's.
- **R6 (files)**: in node, every example and an exported file round-trip through the import checks with
  nothing dropped; a bad file (unknown device, wrong format, too large) is refused or trimmed with notices; in
  webtest, export then import reproduces the row and the hash.
- **R2 (audio in the worklet)**, in node: a player -> device -> speaker chain matches an offline render of the
  same build fed the source; two devices in a chain, in both row orders, give the same output; two cables summed
  into one mono input; the Witch's stereo In with one and two cables, and its Out; a feedback loop of two builds
  stays finite and within -1..1 at every input for a minute of audio; unloading a middle device silences its
  downstream input while the others run; the slotless (one-device) tests still pass.
- **R3 (the rack page)**, in webtest: the default cables (player, device, speaker; a new device in the chain),
  audio jacks patch, the meters move (read back as per-slot peaks).

## 6. Risks

- **CPU on slower machines and phones**: two heavy builds take most of an M1 Pro core; the budget refuses them,
  but a refusal is a worse experience than a slower patch. The estimate before loading can be wrong on another
  browser (node and browsers differ).
- **The load stall**: every build's instantiate runs on the audio thread and stops the whole rack while it runs
  (section 2); a large build may make a long gap.
- **`performance.now()` may be missing** in a browser's AudioWorkletGlobalScope; `Date.now()` is coarse and some
  browsers coarsen it further (privacy), so the CPU share is approximate there.
- **Memory**: 16 MiB per build, 65 MiB for four; a phone may kill the page's audio process.
- **Layout**: the panels' shapes differ (the Witch is a desktop box, the Genius 50 mm wide), and long cables across
  four panels hide controls; the opacity and Hide (D118) are the remedy, the focused device keeps tables short.
- **The hash and rack-hash**: rack-hash lands in parallel; if its `vals` keys or cable form differ from
  patching.md's, section 3's extension follows what it merges (the prefix rule does not depend on the key's form).
- **Audio feedback**: a loop with gain runs to full scale and stays there (clamped), loud at the master; the master
  volume and soft clip limit what reaches the speakers.
- **Unknown audio levels** of the Witch, Magus and Lich: unscaled copies may be wrong by a few dB between devices.

## 7. Task breakdown

One deliverable step per task, each under three hours as the loop sizes them, in this order (loop PLAN.md PH9,
after ESC10; it replaces the P2.x and P3.x tasks first proposed here, with audio from the start):

| task | what | needs |
|---|---|---|
| R1 | **Rack worklet slots** (done, cycle 25, D126-D128): slots, `load`/`unload`/`order`, per-slot `param`, `button`, `gains`, meter; CV and gate cables between slots, one block late; the scaling across devices; the fade around a load; instantiate times; node tests | phase 1 |
| R2 | **Audio in the worklet**: audio cables summed per input and clamped, the Witch's stereo jacks one channel per cable, the topological order with loops a block late; the player and speaker modules; node tests | R1 |
| R3 | **The rack page**: a separate page, the row of panels with header strips (patch menu, route, move, remove), Add, the focused device's tables, the player and speaker panels, the default cables; cables per slot, drawn within each panel; webtest | R2 |
| R4 | **Cables across panels**: the row SVG and its cable layer, drag and keyboard across panels, scrolling, zoom and autoscroll, the narrow-screen layout (two stacked); webtest | R3 |
| R5 | **The CPU budget** (70%): per-slot timing in the worklet, the cost table (script, data, check), the estimate and refusal, the header's CPU share; tests | R3 |
| R6 | **The hash's `rack` form, export, import and examples**: section 3; tests | R3 |

Audio to CV and CV to audio (the old P3.3) is not built (question 9 (a)).

Each task records its choices as decisions through the Curator and updates `web/README.md`. No task needs a
device or an OwlProgram change.

## 8. Questions for the operator (answered, ESC10, 2026-11-23)

Every recommendation is approved; the answers in short, then the questions as asked:

1. Summed, (a). 2. One block late on every CV and gate cable, (a). 3. 70%, (b). 4. Phones: two devices stacked,
(b). 5. At most 4 devices, (a). 6. Full scale to full scale, (b), until the levels are known. 7. Fade the master
around a load, (a) (D128). 8. The master is now the speaker module: what is patched into it is heard (section 4),
which replaces (c)'s per-device switch. 9. Not built, (a). Besides: the rack is a separate page, the player and
the speaker are modules patched in by default, a new device takes the previous device's outputs and feeds the
speaker, and the Witch's stereo jacks take one channel per cable.

1. **Several audio cables into one input**: (a) summed, as CV (D105) and as gen~ and Voltage Modular; (b) one
   cable per input, as Bitwig Grid and Softube Modular (to mix, a mixer patch). Recommendation: (a), since the page
   has no mixer module, and every input clamps at full scale.
2. **CV and gate timing between devices**: (a) one block late on every cable, whatever the order (the proposal:
   reordering changes nothing, and a device's own blocks are not in step with another's either); (b) a cable from
   a device processed earlier takes the same block's value, a backward one a block later (patching.md's phase-2
   test). Recommendation: (a).
3. **The CPU limit** for the rack, as a share of the audio thread: (a) 50%, safe on slow machines; (b) 70%; (c)
   85%, as `owl-bench`. Recommendation: (b): the browser's own audio work shares the thread, and the estimate
   before loading is approximate.
4. **Phone support**: (a) phones get the patch page only (phase 1); (b) up to two devices, stacked, with the
   cable table; (c) as on a desktop. Recommendation: (b), with the CPU refusal deciding what plays.
5. **The maximum number of devices** on a desktop: (a) 4; (b) 6; (c) no fixed limit, only the CPU budget.
   Recommendation: (a): four panels fit a laptop at Fit zoom (at most about 435 mm with the gaps, the Witch and three
   20HP panels; about 2.8 CSS px per mm on the page's 1240 px, half of today's single panel), take
   about 65 MiB, and keep the hash short; raising it later breaks no link.
6. **The audio levels** of the Witch, Magus and Lich (D116 leaves them open), for scaling audio between devices:
   (a) the operator gives them; (b) copy full scale to full scale between all devices. Recommendation: (b) until
   (a) is known.
7. **A load while others play**: (a) fade the master out and in around the load, accepting a short dropout for the
   whole rack; (b) stop the rack during a load and restart it; (c) load only while stopped. Recommendation: (a),
   after P2.1 has measured the instantiate times; if a build takes over about 200 ms, reconsider (b).
8. **The master**: (a) the sum of every device's audio out; (b) only the outs with no outgoing audio cable; (c) (b)
   by default, with a per-device "to master" switch. Recommendation: (c).
9. **Audio to CV and CV to audio** (phase 3 task 3, D106): (a) not built; (b) built, an audio out into a CV in
   taking the block's last sample, a CV out into an audio in a step per block. Recommendation: (a) until someone
   asks for it: it is rarely what a user wants, and like-to-like keeps the rules simple.
