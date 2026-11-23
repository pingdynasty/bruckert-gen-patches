# Patching several devices on the web page (spec, for review)

A specification of graphical patching phases 2 (CV and gates between devices) and 3 (audio cables) of
[patching.md](patching.md) section 4, for the operator to approve before any of it is built (PH9, v2; backlog
6672c95a). It refines that plan into what the user sees (1), what the rack worklet does (2), the saved forms:
the URL hash, JSON files and example patches (3), audio cables (4), the tests (5), the risks (6), a task breakdown
(7) and the open questions for the operator (8). Proposals, not decisions: nothing here is in
[decisions.md](decisions.md) until the operator answers section 8 and the tasks land.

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
  Lich, Genius, Magus: the one-device page's order, issue bde5fcd9); the new panel loads the first model of the menu (or the last one used) on its chosen route, with no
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
- **Global controls** stay single: Play/Stop, the master volume, the source menu (section 4), the cables'
  opacity and Hide (D118), copy link, Export, Import and the Examples menu (section 3).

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
  an audible gap for the whole rack, not only for the new device. Not measured yet (task P2.1 measures each
  build's instantiate time in node). Proposal: fade the master out over one quantum before the load and in over
  a few after it, so a gap is a short dropout, not a click (question 7).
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
  builds in a topological order of the audio cables between slots (ties broken by the row's order), so a forward
  chain adds no latency; a cable that closes a loop is cut, and takes its source's previous block (one quantum,
  2.67 ms). Which cable of a loop is cut: the one that goes against the row's order (right to left, or a
  self-patch). The order is recomputed on every `cables` or `order` message, not per quantum.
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
the like-to-like pairs of one device (964 pairs); P2.1 extends it to every pair of devices.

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
  hold that; model names have `-` and `_`, which only appear after a `:`. A `make check` test (P2.2) asserts it
  for every id and name in `devices.js` and `models.json`, so a later rename cannot break the parser.
- **Dropped with a notice, never an error** (as D107 and rack-hash): an unknown device, model or route drops that
  device (its cables with it, the others renumbered); a device past the maximum (question 5) is dropped; an
  unknown jack, an incompatible cable, a value out of range drop that item.
- **Length.** Four devices, eight cables and twenty values come to about 400 characters, which every browser and
  chat client keeps; the JSON file is for longer patches.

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

## 4. Audio cables (phase 3)

- **What a cable carries.** One audio jack is one channel (In L, Out R), except the Witch's stereo jacks (In L/R,
  Out L/R), which carry two. Stereo into stereo carries both; a stereo output into a mono input carries the left
  channel (a TRS plug's tip in a mono jack); a mono output into the Witch's stereo input feeds its left channel and
  leaves the right at 0, as a mono cable in a stereo jack does.
- **Several cables into one input: summed** (D105, provisional for audio as for CV), each sample, then limited
  (below). The alternative is one cable per input (question 1).
- **Levels.** The web build's samples are the codec's full scale, -1..1. `volts.audio` is 10 V peak to peak for
  the Modular and the Genius and not stated for the Witch, Magus and Lich (D116). Proposal: an audio cable copies
  the samples unscaled (full scale to full scale) between every pair of devices until the levels are known;
  question 6 asks for them.
- **Limiting.** A device's codec clips its input at full scale; the worklet does the same: after summing, each
  input sample is clamped to -1..1, and a value that is not finite becomes 0. This bounds a feedback loop at full
  scale, as on the hardware (patching.md section 2 proposed a soft clip at +-8; clamping at the codec's full scale
  is simpler and what a device does). The master keeps its DC blocker and soft clip (`owl-worklet.js`).
- **The master** (question 8): by default, the sum of the audio outputs that have no outgoing audio cable (the
  ends of the chains), each device with a "to master" switch on its header to override, so a device feeding
  another can also be heard. Summing several devices can clip the master; the master soft clip and the volume
  stay as now.
- **The source menu** (test signals, the microphone, a file) feeds every audio input that has no cable, of the
  devices whose header has "source in" checked: by default the leftmost device only, so a chain is not fed twice.
- **Meters**: a peak meter per device (its audio out, at the 20 Hz of today's meter message, which reports each
  slot's peaks), drawn on its header strip; the master meter stays.
- **Audio to CV and CV to audio** stay out (D106) unless the operator asks for them (question 9).

## 5. The tests

Every task keeps `make check` free of browsers and hardware; the page's behaviour is tested in `tools/webtest`
(headless Chrome and Firefox), and all of its existing views (250) still pass with one device and no cables.

- **P2.1 (worklet)**, in node (`scripts/test-rack.mjs`, in `make check`): two and three builds with cables between
  them change the destination per block, each cable one block late in both orders; unloading a build drops its
  cables and leaves the others running (their output unchanged block by block); the scaling table of section 2 for
  every pair of devices; gates across devices count their edges; phase 1's slotless messages still work. The
  instantiate time of every build is measured and printed (for question 7).
- **P2.2 (row)**, in webtest: add, remove and reorder (buttons and keyboard only) with the build list the worklet
  reports agreeing with the row; removing a device drops its cables with a notice; the focused device's tables;
  the hash: a `rack` link of three devices loads and writes the same hash back, a phase-1 link loads as a rack of
  one and is written back unchanged, a link with an unknown device loads the rest with a notice. In node (make
  check): the hash parse/format round trip and the characters check.
- **P2.3 (cables across panels)**, in webtest: a cable dragged from a jack of one panel to a jack of another (the
  pointer, then the keyboard) reaches the worklet; it survives a reorder; zoom and scroll keep jacks hittable (a
  drag at each zoom); the narrow layout stacks two devices and refuses a third with a message.
- **P2.4 (CPU)**: in node, the cost table is current (`make check`, as `check-heap` for heap sizes); in webtest,
  each slot reports a CPU share, four light builds play without the audio clock falling behind (the check
  webtest already makes), and a build whose estimate exceeds the limit is refused (with a test limit set low).
- **P2.5 (files)**: in node, every example and an exported file round-trip through the import checks with
  nothing dropped; a bad file (unknown device, wrong format, too large) is refused or trimmed with notices; in
  webtest, export then import reproduces the row and the hash.
- **P3.1 (audio worklet)**, in node: an impulse through a chain of two builds arrives in the same quantum, with
  the level of the same chain run block by block offline within a tolerance; a loop is one quantum late and stays
  finite and within -1..1 at every input for a minute of audio; summing two cables into one input; the stereo and
  mono rules; the topological order with ties.
- **P3.2 (audio page)**, in webtest: audio jacks patch, the master and source switches route as section 4 says
  (read back as per-device peaks), the meters move.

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

One deliverable step per task, each under three hours as the loop sizes them, in this order (each depends on the
ones before it, except P2.4 and P2.5, which only need P2.2):

| task | what | needs |
|---|---|---|
| P2.1 | **Rack worklet, several builds**: slots, `load`/`unload`/`order`, per-slot `param`, `button`, `gains`, meter; cables between slots, one block late; the scaling across devices; instantiate time measured; node tests | phase 1 |
| P2.2 | **The rack row and `rack` in the hash**: panels in a row with header strips (patch menu, route, move, remove), Add, the focused device's tables; cables per slot, drawn within each panel as now; the hash's `rack` form; webtest and node tests | P2.1 |
| P2.3 | **Cables across panels**: the row SVG and its cable layer, drag and keyboard across panels, scrolling, zoom and autoscroll, the narrow-screen layout; webtest | P2.2 |
| P2.4 | **The CPU budget**: per-slot timing in the worklet, the cost table (script, data, check), the estimate and refusal, the header's CPU share; tests | P2.2 |
| P2.5 | **Export, import and examples**: the JSON form, the file picker and drop, `web/examples/` and their menu, the checks; tests | P2.2 |
| P3.1 | **Audio cables in the worklet**: topological order, loops cut a block late, summing, stereo and mono, clamping, master and source routing by slot; node tests | P2.1 |
| P3.2 | **Audio on the page**: audio jacks patchable, the "to master" and "source in" switches, per-device meters, examples with audio; webtest | P3.1, P2.3 |
| P3.3 | (only if question 9 says so) audio to CV and CV to audio | P3.2 |

Each task records its choices as decisions through the Curator and updates `web/README.md`. No task needs a
device or an OwlProgram change.

## 8. Questions for the operator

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
4. **Phone support**: (a) phones get the one-device page only (phase 1); (b) up to two devices, stacked, with the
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
