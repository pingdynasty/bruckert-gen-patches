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
  at the device's 128-frame block, the device drawing). Neither has cables.
