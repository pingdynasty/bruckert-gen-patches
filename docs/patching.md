# Graphical patching on the web page (research)

Backlog 74b707e5 (operator, 2026-11-19): a post-launch feature for DEL6 (the web page, `web/`). The user
connects an output jack to an input jack of the device drawing with a virtual cable, by dragging from one to
the other: CV first, then audio. This document is research only: no web, script, patch or OwlProgram file
changes with it. Its four parts: prior art (1), feasibility on the current page and the OwlProgram web build
(2), design options and a recommendation (3), and a plan in phases for after the release, DEL7 (4).
GPLv3, as the other docs. Written 2026-11-19, against `web/` and OwlProgram `feature/bruckert` (`a2965e69`).

## 1. Prior art

How modular patching UIs, desktop and browser, draw and edit cables, and how they save patches. Read from each
product's public documentation (all accessed 2026-11-19); where a manual says nothing, the entry says "not
documented" rather than guess. Nothing is copied from them; the summaries are ours.

| Product | Cable look | Making a cable | Several cables per jack | Removing | Saving and sharing |
|---|---|---|---|---|---|
| VCV Rack 2 | View menu sliders for cable opacity and tension (sag); polyphonic cables drawn thicker | drag from a port to a port, any output to any input; drag a plug to move it | Ctrl/Cmd-drag from an output stacks another cable on it; inputs: not documented; up to 16 channels per cable (polyphony) | drag a plug off | `.vcv` files, autosave every 15 s |
| Cardinal (VCV Rack as a plugin and in the browser) | as VCV Rack (it is based on it; its docs say no more) | as VCV Rack | as VCV Rack | as VCV Rack | files only, no autosave, no online library; the web build opens a local file, no patch in the URL |
| Max/MSP, gen~ | curved by default, or segmented cords; per-cord colour (context menu) or a patcher-wide colour; can hide on lock | drag from an inlet or outlet, or click one end then the other; Shift starts another cord from the same port | fan-out allowed; in gen~ several cords into an inlet add up; MC: many channels per cord | select and Delete, drag an end into empty space, or Cmd/Ctrl-click | `.maxpat`, `.gendsp`, compressed text to paste anywhere, project archives, packages |
| Pure Data | signal cords thicker than control cords | in edit mode, drag from an outlet onto an inlet (the nearest inlet of the box) | fan-out with Shift; shortcuts to connect or duplicate the connections of a selection | select one cord, Delete | the `.pd` text file: objects and connections |
| PlugData | not documented (homepage: "connect them with cables") | not documented | not documented | not documented | the same `.pd` format; a community patch section |
| Reaktor 6 Blocks | colour per wire from its context menu; new wires take the last colour | from an output (right of a block) to an input (left) | one output to two inputs (an example) | not documented | the Rack as a file, or inside the host's project |
| Bitwig Grid | not documented; a lock mode stops cable edits | from an in or an out port to the opposite kind, snapping to near ports; a modifier inserts an attenuator | outputs fan out; **an input takes one cable**; patching onto a used input with a modifier inserts a mixer | double-click the port, or drag the cord into empty space | presets in Bitwig's browser |
| Softube Modular | cords fade out when the pointer leaves and come back near a jack; a patched jack shows its cord's colour | press and hold a jack, input or output; valid destinations light up (inputs green, outputs red) | outputs fan out; **an input takes one cord** | drag the cord from its input to no jack | DAW presets |
| Cherry Audio Voltage Modular | settings for animated (sagging, swinging) cables, shading, shadows, thickness, moving hovered cables aside, a transparency slider (all cables, or all but the current jack or module); global or random colour, per-cable colour; Cmd/Ctrl-D hides all | drag from either end; jacks of the same direction grey out; Shift-drag moves all cables of a jack; Cmd/Ctrl-click a source then many destinations | a jack's ring takes any number of cables, "for routing (or mixing)" (inputs presumably sum) | drag an end off, or a jack's context menu, or Shift-drag to unplug all | named presets in a library and store |
| patchcab (a browser modular, Web Audio; from its public source, the README says little) | an SVG layer over the whole page, each cable a curve approximating a hanging cable, random colour | press a jack, input or output; pressing a patched jack picks its cable up; Shift adds another | with Shift, several in either direction (inputs sum, as Web Audio connections do) | release anywhere but a compatible jack | a JSON file, or a server short link ("Share") |
| Rebel Technology: OwlServer patch library, "Emulate" tab | no cables | — | — | — | patches on the server; builds downloaded as SysEx, JS or C; no state in the URL beyond the patch's page |
| Rebel Technology: OwlProgram web player (`WebSource/patch.html`, `webaudio.js`) | no cables: five sliders, the buttons, an input menu (none, microphone, file) | — | — | — | — |

Sources: VCV Rack <https://vcvrack.com/manual/> (GettingStarted, MenuBar, KeyCommands, Polyphony); Cardinal
<https://github.com/DISTRHO/Cardinal> (README, docs/DIFFERENCES.md, docs/FAQ.md) and
<https://cardinal.kx.studio/live>; Max <https://docs.cycling74.com/userguide/patch_cords/> (and patching,
patching_mechanics, sharing, gen/_gen_overview, mc); Pure Data
<https://msp.ucsd.edu/Pd_documentation/2.theory.of.operation.htm>; PlugData <https://plugdata.org/docs.html>;
Reaktor Blocks <https://www.native-instruments.com/pages/reaktor-blocks-quickstart-connecting-blocks> (and
…-saving-your-rack); Bitwig <https://www.bitwig.com/userguide/latest/welcome_to_the_grid>; Softube
<https://www.softube.com/user-manuals/modular>; Voltage Modular
<https://docs.cherryaudio.com/voltage-modular-user-guide/working-with-cables-and-cable-buses> (and settings,
shortcuts-and-mouse-control, library); patchcab <https://github.com/spectrome/patchcab> (core/src/rack/Cables.svelte,
core/src/helpers/Catenary.ts, core/src/rack/Share.svelte); the OWL patch library <https://patch.rebeltech.org/>
(from <https://www.rebeltech.org/patch-library/>) and OwlProgram `WebSource/` (Rebel Technology's, the
operator's).

What they share, and what it suggests for this page:

- **Making a cable**: almost all let a drag start at either end and end on a compatible jack, lighting the
  valid targets (Softube, Voltage Modular); dropping elsewhere cancels. Pressing a patched jack picks its cable
  up (VCV Rack, patchcab); a modifier adds another cable instead (VCV Rack, Max, Voltage Modular, patchcab).
- **Fan-out** from an output is universal. **Into an input** they split: one cable only (Bitwig, Softube; a
  mixer is inserted to merge), or several summed (gen~, Voltage Modular, Web Audio-based patchers).
- **Removing**: dragging a plug into empty space works almost everywhere; Max and Pd add select-and-Delete;
  Voltage Modular a context menu.
- **The look**: a sagging curve (fixed, or a tension setting, or animated physics), a colour per cable (in turn,
  random, or chosen), and some way of keeping cables from hiding the panel: an opacity setting (VCV Rack,
  Voltage Modular), fading when the pointer is away (Softube), hiding all (Voltage Modular).
- **Saving**: desktop tools save files or presets; the browser ones a file or a server link. None keeps a patch
  in the URL; for a static page with no server (DEL6), the URL hash is the natural place.
- **Keyboard and touch**: only Max and Pd document keyboard ways to select or make cords; Bitwig documents
  tablet use. There is little to follow here; section 3 proposes a keyboard path and a cable table.
- **Rebel Technology's own** web players run one patch with sliders and a source menu, through a
  ScriptProcessorNode of 2048 frames (`webaudio.js`); this project's page already goes further (an AudioWorklet
  at 128-frame blocks, the Genius's, and the device drawing). Neither has cables.

## 2. Feasibility

### What the page has now

- **One build per AudioWorklet.** `web/app.js` (`start`) makes one `AudioContext` at 48 kHz and one
  `AudioWorkletNode` (`owl-processor`, `web/owl-worklet.js`), input 1, output 1 (2 channels). `load` fetches the
  patch's code as text and posts it; the worklet's `instantiate` evaluates it with `new Function` into a fresh
  emscripten `Module` and calls `WEB_setup(48000, 128)`. One `process()` call is one `WEB_processBlock` of 128
  frames, the AudioWorklet quantum.
- **CV inputs are parameters.** A knob, encoder, Magus port or table Value posts `{type: "param", pid, value}`
  (0..1) and the worklet calls `WEB_setParameter`. The CV jacks are drawn (`devices.js`, `jack()`: a jack with
  `cv` says which parameter it adds to) but carry nothing: the page does not simulate CV, and the Lich's and
  Modular's attenuator pots are drawn inert.
- **Outputs are read back at about 20 Hz.** Every `sampleRate / 20` frames the worklet posts a `meter` message
  with the peaks, the buttons the patch set in any block since the last one (`WEB_getButtons`, ORed per block so
  a short gate shows), and `WEB_getParameter` of all 40 ids. `app.js` keeps them in `state.outValues` and the
  drawing marks the jack, port or LED each output drives (`outs` in `devices.js`: "CV A out", "Gate out 1",
  "Port 6 (output)"). 20 Hz is fine for a display; as a CV path it would be a 50 ms sample-and-hold with the
  main thread's jitter, so patching must not go through it.
- **The jacks know their role.** Every jack in `devices.js` has a `key` or name, `out` (an output socket), `cv`
  (the CV input that sums into a parameter: knob letter, Genius A/B, Witch 1-4) and `outs` (the data's names of
  what it can carry out). A Magus port is an input or an output depending on the loaded patch (an output when
  the patch registers its parameter with a name ending in `>`, docs/devices.md, Magus).

### The OwlProgram web build

`WebSource/web.cpp` in OwlProgram (`feature/bruckert`, unchanged from upstream `develop` there) exports
`WEB_setup`, `WEB_processBlock`, `WEB_setParameter`, `WEB_getParameter`, `WEB_setButton`, `WEB_getButtons`,
`WEB_processMidi`, the name and status getters and `_malloc` (`web.mk`, `EXPORTED_FUNCTIONS`). What patching
needs from it:

- **One parameter array, in and out.** `parameters[40]` (`int16_t`, 0..4096 for 0..1) is the program vector's
  `parameters`. `WEB_setParameter(pid, v)` writes `v * 4096` into it; a patch's `setParameterValue()` (an output)
  reaches `setPatchParameterCallback`, which writes the same array; `WEB_getParameter` reads it. So after a block,
  `WEB_getParameter(F)` is the CV the patch put on F, at 12 bits, as a device's DAC gets it.
- **When values are read and written.** `WEB_processBlock` first calls `setParameterValues(pv->parameters)`
  (every registered input takes the array's value), then `processAudio`, during which the outputs are written.
  A value set between two blocks is used by the next block; an output written in block *n* can be read after
  block *n* and fed to any input for block *n*+1. This is the device's own granularity: the firmware also reads
  its ADCs and writes its DACs once per block (docs/devices.md: block 128 on the Genius and Witch, 32 on the
  others).
- **Gates.** A patch's `setButton()` sets a bit of the build's `buttons`, which `WEB_getButtons()` returns; the
  project's Faust ports hold a gate output's pulse 256 samples (`owl_hold`, for example in
  `patches/bernoulli-gate/faust/bernoulli-gate.dsp`) so that the value at the end of a block sees it, and the Gen
  route writes its outputs once per block (OwlProgram `GenSource/GenPatch.hpp`). `WEB_setButton(id, v)` calls the
  patch's `buttonChanged()` and sets the bit that `isButtonPressed()` reads in the next block. So a gate cable
  is: after each block, read the source's bit, and on a change call `WEB_setButton` on the destination.
- **Instances are independent.** Each `instantiate` evaluates the code into its own `Module` with its own heap
  and statics (`parameters`, `buttons`, the patch), so two builds, or two copies of the same build, can live in
  one AudioWorkletGlobalScope.
- **Block size is a parameter.** `WEB_setup(rate, bs)` takes any block size; the worklet could run a device's
  own block (32 on the Lich, Magus and Modular) as four `WEB_processBlock` calls per 128-frame quantum.

Nothing in the build needs to change for CV or gate patching, or for audio routing: the page owns the buffers
it passes to `WEB_processBlock`. Two small OwlProgram changes could help later, each a separate, minimal commit,
only if a phase needs it: `WEB_setButtons` (declared in `web.cpp` but neither defined nor exported; it would set
all gate inputs in one call), and a smaller emscripten `INITIAL_MEMORY` for the web build (every instance
reserves 16 MiB, below).

### Experiments

Throwaway scripts under `build/` in the worker's worktree, not committed; 2026-11-19, Apple M1 Pro, node 24.9.0,
headless Chrome 157, the committed builds in `web/patches/`.

1. **Several builds in one scope** (node, with the worklet's `instantiate`): offset-spline-random,
   cswitch-tremolo and bernoulli-gate (Faust route) and a second offset-spline-random, all at 48 kHz, block 128.
   - Isolation: `WEB_setParameter(0, 0.9)` on one copy and `0.1` on the other read back 0.900 and 0.100.
   - Per-block CV: offset-spline-random's `spline>` (F), read after each block and written, plus a knob value
     of 0.2 and clamped, into cswitch-tremolo's `rate` (A) before its block: the value changed in 1997 of 2000
     blocks (a new CV every block, not every 50 ms). Self-patching (`spline>` into the same instance's
     frequency, one block late) ran without trouble.
   - Gates: bernoulli-gate (probability 0.5, external trigger, 43 one-sample triggers on input 1 in 4000
     blocks) showed 20 rising edges of `gate1>` (PUSHBUTTON) read once per block, and its other gate outputs
     (BUTTON_B, BUTTON_F, the coin's other side) were set too: with the 256-sample hold, a one-sample trigger's
     gate is seen at the end of a block. (Only `gate1>`'s edges were counted.)
   - Audio: bernoulli-gate's audio out copied into cswitch-tremolo's audio in, in the same quantum: the second
     build's output followed (mean block RMS 0.0069 in, 0.0006 out), with no added latency.
   - Memory: every instance's heap is 16.19 MiB (asm.js, emscripten's default), so four devices take about
     65 MiB.
2. **Cost of every web build** (node, asm.js, noise in, defaults, 2000 blocks after 200 to warm up): per
   128-frame block, the median build takes 1.6% of a quantum's 2.67 ms; the heaviest, delays-delays (Faust),
   48.1%, aether-particle (Faust) 23.9%, householder-fdn-16 11.6%; all 50 builds together 216%. At block 32 the
   per-call overhead grows (median 3.7%, delays-delays 41.8%, all 50 together 308%), and every build runs. So
   two to four typical devices fit easily; two heavy ones (delays-delays with aether-particle) take about 75% of
   one core on this machine, which a slower laptop or a phone would not have. Browsers differ from node; the
   page should measure (below).
3. **Two AudioWorkletNodes in one context** (headless Chrome, OfflineAudioContext, 48 kHz; a node A emits an
   impulse at frame 1000 plus half its input, a node B passes its input on):
   - A to B: the impulse leaves B at frame 1000: a connection without a cycle adds no latency.
   - A feedback loop B to A with no DelayNode: echoes at frames 1128, 1256, 1384 (one 128-frame quantum per
     round trip). The Web Audio API specification ([W3C Recommendation](https://www.w3.org/TR/webaudio/), read
     2026-11-19, 2.6 "Rendering an Audio Graph") breaks a cycle only at a DelayNode and mutes the nodes of a
     cycle without one; Chrome did not mute this one, so a page must not rely on either behaviour.
   - With a DelayNode of 0 s in the loop: 128 frames per round trip (the specification clamps a DelayNode's
     delay in a cycle to at least one render quantum, 1.18.2); with 256 frames: 384 frames (256 + one quantum).
   - The specification also associates one AudioWorkletGlobalScope with a context and its single rendering
     thread (1.32.3): every worklet of a context runs on that one thread.

### CV

- **In one patch (self-patching) and between patches** the mechanism is the same: after each block, for every
  cable from an output parameter (or a gate bit), read it from its build; before the next block, compute every
  input's value and write it. Done in the worklet, this is per block (2.67 ms at 128), without the main thread.
  A cable whose source is processed earlier in the same quantum (another build, in order) can take this block's
  value; a self-patch, or any loop, takes the previous block's, which is what the device does too.
- **Scaling.** A cable carries volts, as on the hardware; each jack converts with its own range
  (docs/devices.md): Lich CV in 0..10 V (through its attenuator, summed with the knob), Lich CV out 0..about
  10 V; Magus ports 0..+10 V in and out; Witch CV in and out 0..5 V (its manual's specifications); Genius and
  Modular: **not in docs/devices.md** (the Genius's CV ranges and the Modular's CV input range need the
  operator or a manual: section 3, questions). An output's 0..1 is `v * Vout_max` volts; an input's
  contribution is `volts / Vin_max`, clamped. So a Witch CV out at full scale (5 V) into a Magus port (10 V)
  moves its parameter by 0.5, as on the bench. Gates: a gate out is high at its device's gate level and a gate
  in fires above a threshold; gate to gate needs no level, gate to CV needs one (the same question).
- **Summed with the control, as on the hardware.** Each input jack adds to the parameter its control sets:
  - Lich A-D and Modular A-D: knob + CV x the attenuator pot (hardware; the pots, now inert on the drawing,
    would become live controls, each scaling its jack's CV 0..1), clamped 0..1;
  - Genius CV A/B in: clamp(encoder value + CV + `GENIUS_ADC_OFFSET`, -120 of 4096) on the parameter assigned
    to "CV A In" / "CV B In" (the first two registered inputs, the page's data `cv`);
  - Witch CV in 1-4: knob + CV x its attenuation (`BA`..`BD`, default x0.53, which a patch may set; D67);
  - Magus port as input: the encoder's value + CV (smoothed by the firmware).

  The page keeps a parameter's *control* value (what the knob or encoder says, `state.values`) apart from its
  *effective* value (control + CV), sends the effective one to the build, and draws both (the knob where the
  user left it, a second arc for the modulated value). An unpatched jack adds 0 V.
- **Update rate.** The worklet computes every effective value per block; the main thread only gets them with the
  meter (20 Hz) for drawing. No message per block crosses threads.

### Audio

- **Routing** a patch's audio outputs into another's inputs, or into its own (a feedback patch), two ways:
  - *Several worklets* (one `AudioWorkletNode` per device, connected in the Web Audio graph): the browser
    routes, mixes several cables into one input, and handles stereo. A cycle needs a `DelayNode` (at least one
    quantum, 2.67 ms; experiment 3). CV between worklets cannot reach `WEB_setParameter` through the graph and
    would need extra channels per node (CV as audio-rate signals) or a SharedArrayBuffer; a SharedArrayBuffer
    needs cross-origin isolation (the COOP and COEP response headers), which a plain static host such as GitHub
    Pages does not let a page set (a service worker can add them, at the cost of a reload and more moving parts).
  - *Several builds in one worklet* (one rack processor holding every device's build, in a list): the worklet
    runs the builds once per quantum in a fixed order, copies each cable's buffer to its destination's input,
    and feeds a cable that goes against the order one block late. Audio, CV and gates use the same mechanism;
    the order is the devices' left to right, or a topological order of the cables with a one-block delay only
    where a loop must be cut.
- **Latency and feedback.** A forward cable adds nothing; a loop adds one block (2.67 ms at 128 frames, 0.67 ms
  at a device's 32; on a device, audio fed back through a cable also takes the codec's latency). A feedback loop
  with gain above 1 runs away as on the hardware; the page's DC blocker and soft clip are only at the master
  output, so a runaway loop would put huge or non-finite values into the patches: the worklet should clamp every
  cable's samples (a soft clip at the jack, for example at +-8) and replace non-finite values with 0.
- **Audio into a CV input, CV into an audio input.** On a device a CV jack is read by an ADC once per block and
  an audio jack goes through the codec at the sample rate. A cable from an audio out to a CV in can take the
  block's last sample (or mean) as volts; a CV out into an audio in is a step signal, held per block. Both are
  possible and rarely what the user wants; the first phases allow only like to like (CV to CV, gate to gate,
  audio to audio).
- **CPU.** All the worklets of one context run on its one rendering thread (experiment 3), so splitting into
  several worklets brings no parallelism; the cost is the sum of the builds (experiment 2). The page should
  measure it in the worklet: the wall time of each build's `WEB_processBlock` where the worklet scope has a
  clock (`performance` is not in every AudioWorkletGlobalScope; `owl-worklet.js` substitutes `currentTime`,
  which is not a wall clock), else a count of late quanta; `WEB_getStatus`'s CPU figure is made for a device's
  cycle counter. It should refuse a device that pushes the sum past a budget, as `owl-bench` unloads a patch
  over 85%.

**Verdict.** Everything patching needs is there: per-block CV and gates between any builds, in one worklet,
with no change to OwlProgram; audio routing in the same worklet, zero latency forward and one block in a loop;
memory and CPU fine for two to four typical devices on a laptop. The limits are CPU on slow machines and two
facts missing from docs/devices.md (the Genius's and the Modular's CV ranges).
