# The web page

DEL6 (web page), G5: choose an OWL device and a patch, and play the patch on a drawing of the device. Static
files; GPLv3, see [../ATTRIBUTIONS.md](../ATTRIBUTIONS.md).

## Run it

The page fetches its data and patches and runs an AudioWorklet, so it must be served over http (a `file://`
page cannot load them). Locally, bound to this machine only:

    cd web && python3 -m http.server --bind 127.0.0.1 8770

then open http://127.0.0.1:8770/ in a desktop browser and press **Play**.

## Browsers tested

| Browser | Version | How | Date | Result |
|---|---|---|---|---|
| Chrome | 157.0.8103.79 (macOS) | headless, `tools/webtest` | 2026-11-19 | all 250 views pass (25 models x 2 routes x 5 devices; 12 Modular views have no mapped control, as the mappings say), also with the panels' print; again after the outputs on the drawing, the highlight following the selection, encoder R's OLED list and the Magus LED colours (backlog dea4433a): 320 encoder selections, 118 outputs, 50 Magus LED and OLED views checked; again on 2026-11-20 after the encoders' short click (issue 74dad660), the jack click (657db4c3) and the Witch LEDs (7fbe0a23): all 250 views pass (in three runs); again on 2026-11-20 (cycle 20) on the final tree, after the USB sockets, the Modular LED, the Magus panel and the names (backlog 755bfbf7): all 250 views pass, 296 jack clicks (657db4c3) |
| Firefox | 156.0.1 (macOS) | headless, `tools/webtest --browser firefox` | 2026-11-19 | all 250 views pass; the panels draw as in Chrome, with their print (logo, lettering, line art; checked again after it, 2026-11-19); again after backlog dea4433a, the same checks as Chrome; on 2026-11-20 the new checks (issues 74dad660, 657db4c3, 7fbe0a23) on 40 views (bernoulli-gate, frost-machine, delays-delays, ufo; both routes, five devices) pass; again on 2026-11-20 (cycle 20) on the final tree: all 250 views pass, 296 jack clicks (657db4c3) included (one view group, aether-drift on the Faust route, first failed to load with the audio clock standing still, context suspended: the host's sound device, issue be6e8ae1; it passed when run again) |
| Safari | 27.2 (macOS 26.7.3) | `tools/webtest --browser safari` (safaridriver, W3C WebDriver, a visible automation window) | 2026-11-20 | all 250 views pass (25 models x 2 routes x 5 devices, in four `--model` runs of 3 to 5 minutes, the screen unlocked and awake; 12 Modular views have no mapped control, as the mappings say): every load, parameter, panel, audio (lowest peak -19.6 dBFS), control, table, output, highlight, encoder push, Magus OLED and LED check, the button tests, the Witch gate LEDs and 296 jack clicks (657db4c3) on 238 views. The jack click needed `tools/webtest` to bring the automation window to the front first (Safari sends pointer actions only to the key window). Earlier run (2026-11-20, cycle 20, screen locked): the 238 views failed only the window-dependent checks (jack click, button tests, Witch gate LEDs) |
| Chrome | 158.0.8127.37 (macOS) | headless, `tools/webtest` (two `--model` runs of 13 and 12 models) | 2026-11-21 | after the link (v=2, D122-D125): all 250 views pass, 48 CV and 4 gate cables, 48 views patched on the drawing and by keyboard; the link check (good, bad by hashchange, v1, Copy link) and the Magus port check pass in both runs |
| Firefox | 156.0.1 (macOS) | headless, `tools/webtest --browser firefox` (the same two runs) | 2026-11-21 | after the link: all 250 views pass but one, poisson-cloud Gen on the Lich, whose table remove button met the late answer of the attenuator's double-click (a race in the test, not the page: now awaited; poisson-cloud, offset-spline-random and ufo, 30 views, then pass); the link and Magus checks pass in both runs. Earlier the same day one jack click (offset-spline-random, Genius, trigger out A) failed once and passed on its next two runs |
| Chrome | 158.0.8127.37 (macOS) | headless, `tools/webtest` (one run) | 2026-11-23 | after the rack worklet's slots (task R1, D126-D128), the page on its slotless messages: all 250 views pass, 48 CV and 4 gate cables, 48 views patched on the drawing, the Magus port check and the link checks pass, lowest peak -20.2 dBFS |
| Chrome | 158.0.8127.37 (macOS) | headless, `tools/webtest` (three `--model` runs of 8, 9 and 8 models) | 2026-11-23 | after the five fixes (issues bde5fcd9, 5e61da43, 53c0e3b1, e783071a, 382ec991; D129-D132), on the final tree: all 250 views pass, 48 CV and 4 gate cables, 48 views patched; the device menu, Stop, keys (real clicks and arrow keys on all five devices), link and Magus port checks pass in every run; also on the tree before the Safari key fix (two runs). One earlier run hung at its seventh view (no answer from the page for ten minutes) and passed when run again |
| Firefox | 156.0.1 (macOS) | headless, `tools/webtest --browser firefox` (two runs of 13 and 12 models) | 2026-11-23 | after the five fixes, on the tree before the Safari key fix (`keyOf`, the only page change after it): all 250 views pass, the five once-per-run checks too. The rerun on the final tree could not run: the Mac's sound output stopped pulling audio for every process (a sounddevice stream got 0 frames in a second; Firefox's context stays suspended), as in issue be6e8ae1 |
| Safari | 27.2 (macOS 26.7.3) | `tools/webtest --browser safari --model ufo --route faust` | 2026-11-23 | after the five fixes, on the final tree: 5 views and the five once-per-run checks pass. Its first run found that Safari's WebDriver sends Shift and Arrow Up as the key "\u001e" (code ArrowUp): the page now reads the code for such a key (`keyOf`, D130). Not rerun on every model |
| Chrome | 158.0.8127.37 (macOS) | headless, `tools/webtest` (three `--model` runs of 9, 9 and 7 models) | 2026-11-23 | after the worklet's audio cables and modules (task R2, D133-D137), the page on its slotless messages: all 250 views pass, 48 CV and 4 gate cables, 48 views patched on the drawing; the Magus port, link, device menu, Stop and keys checks pass in every run; lowest peak -20.1 dBFS |
| Firefox | 156.0.1 (macOS) | headless, `tools/webtest --browser firefox --model ufo --route faust --device Genius` | 2026-11-23 | after task R2: not run. The Mac's sound output still pulls no audio (a sounddevice stream got 0 frames in a second, "MacBook Pro Speakers"), so Firefox's context stays suspended and the view fails at load ("the audio clock does not advance"); the device menu and keys checks pass. Backlog 7c7c1eac stays open |
| Chrome | 158.0.8127.37 (macOS) | headless, `tools/webtest` (three `--model` runs of 9, 8 and 8 models) | 2026-11-23 | after the rack page (task R3, D141-D147) and `web/patching.js` factored out of `app.js`: all 250 views pass, 48 CV and 4 gate cables, 48 views patched on the drawing; the rack check (below, Test it) and the Magus port, link, device menu, Stop and keys checks pass in every run; lowest peak -20.1 dBFS |
| Chrome | 158.0.8127.37 (macOS) | headless, `tools/webtest` (three `--model` runs of 9, 8 and 8 models) | 2026-11-23 | after the rack page's CPU budget (task rack-cpu, R5, D155-D158): all 250 views pass, 48 CV and 4 gate cables, 48 views patched on the drawing; the rack check and the rack CPU check (shares and their sum, a refused Add and patch change at a 0.1% test limit, the overload removing the Lich) and the Magus port, link, device menu, Stop and keys checks pass in every run; lowest peak -19.5 dBFS |
| Firefox | 156.0.1 (macOS) | headless, `tools/webtest --browser firefox --model ufo --route faust`, and `--rack` | 2026-11-23 | after task R3: not run. The Mac's sound output still pulls no audio (a sounddevice stream got 0 frames in a second, "MacBook Pro Speakers"), so Firefox's context stays suspended: the views and the rack check fail at Play ("the audio clock does not advance"); the device menu and keys checks pass. Backlog 7c7c1eac stays open |
| Chrome | 158.0.8127.37 (macOS) | headless, `tools/webtest` (one run) | 2026-11-23 | after cables across panels, zoom and narrow screens (task R4, D151-D154), on the final tree: all 250 views pass, 48 CV and 4 gate cables, 48 views patched on the drawing; the rack check with its R4 part (drags across panels at Fit 4.33, 100% 3.78 and 200% 7.56 px per mm, hit radius 14.7, 12.9 and 25.7 CSS px; autoscroll; the arrow keys across panels; a reorder; the narrow layout in a 700 px viewport) and the Magus port, link, device menu, Stop and keys checks pass; lowest peak -19.5 dBFS |
| Firefox | 156.0.1 (macOS) | headless, `tools/webtest --browser firefox --rack` | 2026-11-23 | after task R4: not run. The Mac's sound output still pulls no audio (a sounddevice stream got 0 frames in a second, "MacBook Pro Speakers"), so Firefox's context stays suspended and the rack check fails at Play ("the audio clock does not advance"). Backlog 7c7c1eac stays open |
| Chrome | 158.0.8127.37 (macOS) | headless, `tools/webtest` (three `--model` runs of 8, 9 and 8 models) | 2026-11-23 | after the rack page's link (task rack-hash, R6's first half, D159-D163), on the final tree: all 250 views pass, 48 CV and 4 gate cables, 48 views patched on the drawing; the rack, rack CPU and rack link checks (three devices written back the same, phase 1 on load and by hashchange unchanged, an unknown device) and the Magus port, link, device menu, Stop and keys checks pass in every run; lowest peak -19.5 dBFS |
| Firefox | 156.0.1 (macOS) | headless, `tools/webtest --browser firefox --rack` | 2026-11-23 | after task rack-hash: the rack, rack CPU and rack link checks pass. The Mac's sound output pulls audio again (backlog 7c7c1eac); the 250 views were not rerun in Firefox |
| Chrome | 158.0.8127.37 (macOS) | headless, `tools/webtest` (one run), and `--rack` | 2026-11-23 | after the firmware note (task web-notes, D164): all 250 views pass, the firmware note on its 6 views (delays-delays on the Witch, Magus and Lich, both routes) and on no other, 48 CV and 4 gate cables, 48 views patched on the drawing; the rack, rack CPU, Magus port, link, device menu, Stop and keys checks pass; lowest peak -19.5 dBFS |
| Safari | 27.2 (macOS 26.7.3) | `tools/webtest --browser safari --rack`, `--model ufo --route faust`, `--model delays-delays` | 2026-11-23 | after the firmware note (task web-notes, D164), the screen unlocked and awake: the rack check and the rack CPU check pass (the narrow layout not checked: Safari's WebDriver has no viewport control); ufo Faust, 5 views, and delays-delays, 10 views (8 patched on the drawing and by keyboard, the firmware note on its 6 Witch, Magus and Lich views), and the once-per-run checks pass. The rack check's first run failed at its keyboard add: Safari's Tab skips buttons by default (Settings > Advanced > *Press Tab to highlight each item*), so `tools/webtest` now sends Option-Tab for Tab in Safari |
| Firefox | 156.0.1 (macOS) | headless, `tools/webtest --browser firefox --rack`, then three `--model` runs of 9, 8 and 8 models | 2026-11-23 | after the firmware note: the Mac's sound output pulls audio again; the rack check and the rack CPU check pass, and all 250 views pass (12 Modular views with no mapped control, 48 CV and 4 gate cables, 48 views patched on the drawing, the firmware note on its 6 views), the once-per-run checks in every run; lowest peak -19.5 dBFS. Backlog 7c7c1eac resolved |
| Chrome | 158.0.8127.37 (macOS) | headless, `tools/webtest --rack`, `--model delays-delays` | 2026-11-23 | the Curator, on the merged tree of tasks rack-hash and web-notes (D159-D165): the rack, rack CPU and rack link checks pass; delays-delays, 10 views (8 patched on the drawing), and the once-per-run checks pass |
| Chrome | 158.0.8127.37 (macOS) | headless, `tools/webtest --rack`, then three `--model` runs of 8, 9 and 8 models | 2026-11-23 | after export, import and the Examples menu (task rack-io, R6's second half, D166-D168), on the final tree: the rack, rack CPU, rack link and rack file checks pass (no example listed yet: the menu hidden; with a temporary, uncommitted `web/examples/` of one example the file check opened it with no notice); all 250 views pass, 48 CV and 4 gate cables, 48 views patched on the drawing, the once-per-run checks in every run; lowest peak -19.6 dBFS |
| Firefox | 156.0.1 (macOS) | headless, `tools/webtest --browser firefox --rack` | 2026-11-23 | after task rack-io: the rack link and rack file checks pass (the drop and the file input by a `DataTransfer`); the rack and rack CPU checks fail at Play ("the audio clock does not advance (context suspended)"): the Mac's sound output stopped pulling audio again, as in backlog 7c7c1eac. The 250 views were not run in Firefox |
| Chrome | 158.0.8127.37 (macOS) | headless, `tools/webtest --rack` | 2026-11-23 | after the rack examples (task rack-examples, D169-D171): the rack, rack CPU, rack link and rack examples checks pass; each example by its link with no notice, the speaker's peak spline-lfo-ladder -10.8, random-gates 0.0, chaos-magus -16.9, ufo-frost -10.5 dBFS. Device views not rerun (no page change) |

The Safari run in numbers: 250 views (25 models x 2 routes x 5 devices), 250 pass; Chrome and Firefox on the same
tree: 250 of 250.

To run the Safari test (macOS; once, by the user: `safaridriver --enable`, or Develop > Developer Settings >
*Allow remote automation*): unlock the screen, keep the display awake, and run `tools/webtest --browser safari`
(three or four runs of eight or nine models each, `--model`, keep each under ten minutes), and
`tools/webtest --browser safari --rack` for the rack page (its keyboard steps use Option-Tab, as Safari's Tab
alone skips buttons). Safari opens its own
automation window (its own ephemeral storage, not your tabs): don't touch it while the test runs. To test Safari by
hand instead:

1. In Safari, turn on Settings > Advanced > *Show features for web developers* (the Develop menu).
2. Serve the page on this machine only: `cd web && python3 -m http.server --bind 127.0.0.1 8770`, open
   http://127.0.0.1:8770/ in Safari and Develop > *Show JavaScript Console*.
3. The page loads with no error in the console, and each device in the device menu draws its panel.
4. On the Genius, choose ufo, Route Faust, and press **Play**: it plays (the meter moves). Turn a mapped knob or
   encoder and hear the change; double-click it to restore its default. Press button A on the drawing: the LFO
   restarts. Click a used CV jack: it is highlighted, with no focus ring.
5. Choose Route Gen and do the same. Then choose bernoulli-gate with the input *Clock 4 Hz on input 1*: it
   plays; press button A: it fires.
6. Stop the server (Ctrl-C) and note Safari's version and the result in the table above.

## The rack page

`rack.html` (`rack.js`, `rack.css`; linked from the page's intro), docs/patching-multi.md section 1, task R3
(D141-D147): several devices patched together, on the rack worklet (below, The rack worklet: slots). One row,
left to right: the **player** (its header has the source menu: the test signals, the microphone, a file, and its
Level, -40 to +6 dB, D178; its Play
symbol plays and stops the player's own output, a square while it is heard, the rest of the rack playing on, and
on a stopped rack starts the rack, D175; audio
outs L and R), the **LFO** when the row has one (+ Add device, LFO; D178: a 0 to 10 V CV out, its header
the shape, sine, triangle, saw, square or random, and the speed, 0.01 to 20 Hz; its panel draws the shape and
its meters the value), up to four devices, and the **speaker** (the master volume in its header, the master meter on its
panel; its symbol mutes and unmutes the master, crossed out and the volume reading "muted" while muted, D173;
audio ins L and R), drawn at one scale (Fit: the row fits the page) bottom-aligned, 4 mm apart. With no link the
page opens the *Spline LFO into a ladder filter* example (D173). A new rack (the link of no hash, D141) is the
player, the Witch (on the first model) and the speaker, patched player -> Witch -> speaker (the Witch's stereo
jacks take a cable per channel).

- **Each panel's header strip**: its name ("Lich 2" when the row has two Lichs; a press focuses it), the patch menu
  and the route switch (a change loads the other build into the same slot and keeps the cables it can), move left
  and right (among the devices) and remove (x), all buttons or selects in the tab order with labels ("Move Lich 2
  left"), and the slot's peak meter.
- **+ Add device** (in the bar, D180) drops down the device menu (Witch, OWL Modular, Lich, Genius, Magus; then
  Player, Speaker and LFO: up to four players and four LFOs, one speaker; D181). The new device goes after the last one and takes the speaker's cables: the
  previous device's outs now feed its ins and its outs feed the speaker (D142). A fifth device is refused with a
  message. **Removing** a device removes its cables (the notice names them), unloads its build (the others keep
  playing) and joins its audio neighbours again, channel by channel (D143). **Reordering** keeps the build, the
  values and the cables.
- **Cables** are D118-D121's across the row (D151, D152): the row is one SVG (the panels nested at their places, the
  cable layer last), so a cable between two panels is a wire like one within a panel, its sag above the lowest
  panel bottom, redrawn at its jacks after a reorder. Drag from a jack of any panel to a lit jack of any panel;
  Enter (or a tap) on a jack picks it up and Enter on a jack of any panel patches the two; the arrow keys go to
  the nearest jack that way across panel edges, and the focused jack is scrolled into view. Audio, CV and gates,
  like to like; the Witch's stereo jacks a cable per channel, the channel kept as the worklet answers it (D145).
  The cable table lists every cable of the row ("Out L on the Lich to In L on the Genius"), its level (volts, or
  an audio source's peak in dBFS), colour and a remove button; the status line under the bar (aria-live) says
  every change.
- **Scale** (D153, D180): the row always fits the page's width (no zoom menu: a pinch or the browser's zoom scales
  the page); a jack's hit radius stays 12 CSS px or more; the cables are drawn at one opacity (no Hide, no slider).
- **Narrow screens** (below 860 px, D154): the panels stack at the page's width, a cable between two panels runs
  down a lane on the right; two devices at most (the Add column says why, a third is refused with a message).
- **The focused device** (the one added last, or the one whose name or control was pressed; its header
  highlighted) shows its legend, description and tables under the cable table (D147); the others stay live.
- **The CPU budget** (task R5, [rack-cpu.js](rack-cpu.js), D155-D158; below, The CPU budget): each device's
  header shows its share of the audio thread ("CPU 12%", "CPU 1.8%") and the bar, by Play, the rack's ("CPU 14% of
  70%", their sum and the limit, in the warning colour over it), about once a second, as plain text (a screen
  reader reads them in place; the notice is not flooded). Before Add device and a patch or route change the page
  estimates the build (`data/rack-cost.json`, fetched once) and refuses one that would take the rack past the
  limit, with the row, cables and menus left as they were and the message as the notice ("delays-delays would take
  about 48% of the audio thread; the rack is at 40% of 70%: the Genius was not added."). A missing cost file, a
  build the table lacks or the table still loading never block a load (the watchdog still applies). When the
  worklet's watchdog unloads a build (`overload`), its device leaves the row as a removal does (its cables named,
  its neighbours joined), the worklet's reason first in the notice.
- **The link** (task R6, [rack-state.js](rack-state.js), D159-D163; below, How it works): the address's hash keeps
  the row, its cables and the controls' values, written on every change (at most every 350 ms) and read on load and
  when it changes; **Copy link** in the bar copies it. A row of one device patched player -> device -> speaker is
  written as the patch page's link, and every patch-page link opens here as that rack (index.html, the entry page,
  goes here with the link's hash, D182; the patch page, patch.html, has no cables).
- **A connected OWL** (patch.html, D183): Connect OWL (Web MIDI with sysex, the `OWL-...` ports) and Load on device,
  which sends the patch's OWL2 build (`syx/<model>.syx`, `scripts/web-syx.py`) and runs it from RAM; never stored.
- **Export, Import and Examples** (task R6, [rack-state.js](rack-state.js) `toFile`/`fromFile`, D166-D168; below,
  How it works): **Export** in the bar saves the row as a JSON file, `<first model>-rack.json` (a download made in
  the page; nothing is sent anywhere); **Import** opens one (a file picker, `.json`), and so does a file dropped on
  the row. An imported file replaces the row and the hash, and is checked as a link is: what the page cannot use is
  left out and named in the notice ("Opened the file x.json: ..."); a file over 64 KiB, not JSON, of another format
  or a later version is refused with the row kept ("Could not open ...: ... The row is kept."). The **Examples**
  menu lists `examples/index.json`'s patches (each one's description as its tooltip and, once opened, as the
  notice) and shows the one the row was opened from ("Choose..." after a link, an import or a new rack; D173); it
  is hidden while there are none.
- **Examples** (task R6, [examples/](examples/), D169-D171): rack files in the export format, listed in
  `examples/index.json` ({file, title, description}) for the Examples menu, each with its audio chain and values
  set so it is heard at once; `scripts/test-examples.mjs` (make check) checks and renders them in node:
  - *Blank* (`blank.json`, D173): the player patched straight into the speaker, no devices; it clears the rack.
  - *Spline LFO into a ladder filter* (`spline-lfo-ladder.json`, the page's default, resonance 0.6): offset-spline-random on the Lich sweeps
    zdf-diode-ladder's cutoff on the Genius (CV out 1 into CV B in), the bass through the filter.
  - *Sympathetic strings* (`sympathetic-strings.json`, D177, D178): the bass plucks waveguide-string on the Lich,
    tuned to its key (A, 110 Hz), a slow sine LFO (0.1 Hz) on its damping (CV D in), into erbeverb-clone's
    hall on the OWL Modular (D179).
  - *Tape echo* (`tape-echo.json`, D177, D178): the bass through tape-hysteresis on a Witch into sature-delay's
    dotted-eighth ping-pong echo (363 ms at the loop's 124 BPM) on a second Witch.
  - *Pulsar cloud* (`pulsar-cloud.json`, D177): pulsar-synth on the Lich at A2, its formant wandered by
    offset-spline-random on the Genius (CV A out into CV B in), into aether-drift on a Magus.
  - *Chaos on a Magus* (`chaos-magus.json`): lorenz-rossler-chaos's z (port 6) drives cswitch-tremolo's rate (port
    1) on a second Magus, chopping the bass at a chaotic speed.
- Review points (R4-R6): the tab order is every header then every panel (D152); a row of more than two devices
  stays whole when the window narrows (D154); browser CPU shares run about 3x the node table's (D150).

## Benchmarks

`benchmarks.html`, linked from the main page's footer, shows the Faust and Gen routes' CPU, memory and binary
size side by side, per device, from `results/device-*.json`. It is generated: after new device results, run
`scripts/web-bench.py` (`make check` fails while it is stale).

## How it works

- **Audio: the OwlProgram web build.** Each patch is the C++ the device runs (OwlProgram with the model's Faust
  program or Max export), compiled to JavaScript by `make web` (emscripten, asm.js): the same parameter ids,
  the same 0..1 to range mapping and tapers (`[scale:log]`, `GEN_SCALE_LOG`), both routes. `owl-worklet.js`
  evaluates a patch's code in an AudioWorklet with its own emscripten `Module`, and calls `WEB_processBlock`
  every 128 frames (the AudioWorklet quantum and the Genius block size) at 48 kHz. After the patch, for
  listening only: a 5 Hz DC blocker, the master gain and a soft clip above -2 dBFS. **Stop** suspends the audio
  and shows silence (issue 5e61da43): the level meter at zero, the outputs at 0 or off and their LEDs dark, the
  cables' Level "-", until Play.
- **Inputs**: built-in test signals (a bass loop, a drum loop, a 0..1 phase ramp for curvature-shaper, a 4 Hz
  clock on input 1 for the trigger inputs of bernoulli-gate and poisson-cloud, a sine, noise), the microphone,
  or an audio file.
- **Outputs** (D56): the audio outputs play what the device's do. An adapted model's CV and gate outputs (D49)
  are not mixed in: a table under the mapping lists each, the jack it drives on the chosen device
  (docs/mappings.md, D54) and its live value; a gate set in any block shows until the next meter update (20 Hz),
  and lights a button LED it drives. The drawing marks the jack, Magus port or button LED each drives with a
  dashed ring in the highlight colour, and its legend lists it (`out: <name>`) with the same live value; pointing
  at the output's row, the control or its legend row highlights the other two (backlog dea4433a). Which control
  an output drives comes from the table's Jack text: each control lists the texts it answers to (`outs` in
  `devices.js`: "CV A out", "Gate out 1", "Button 2 LED"; a Magus port "Port 6 (output)").
- **Devices** (`devices.js`): the device menu lists them by name in the order Witch, OWL Modular, Lich, Genius,
  Magus, and a page whose link names none shows the Witch (D129, issue bde5fcd9); the platform is in the note
  under the drawing. A model offered on one firmware only of a device (data `firmware`, from the model's
  DESIGN.md: delays-delays on the Witch, Magus and Lich runs on their OWL3 firmware only, D111) says so in a note
  under it, and on the rack page at the end of that note (D164). The Witch, Modular, Lich, Genius and Magus panels, flat and lightly shaded, in
  each device's layout and proportions (the Modular 20HP = 101.3 mm, the Genius 10HP = 50.5 mm, the Magus 20HP,
  the Lich 12HP = 60.6 mm, all 128.5 mm high with Eurorack mounting holes 7.5 mm in and 3 mm from the edges; the Witch a 119.5 x 94 mm
  desktop box), the controls redrawn and the print copied, from these sources in
  [RebelTechnology/RebelTechnology](https://github.com/RebelTechnology/RebelTechnology) (commit f01210b):
  - positions in millimetres: the drill files `OwlModular/drawings/module.xml`, `Genius/drawings/Genius.xml`,
    `Witch/drawings/Witch.xml` and `Magus/drawings/Magus.xml`, checked against `OwlModularPanel.svg`,
    `Genius.svg` and `MagusEurorack.svg`;
  - the print (issues c8bd79e7, 7f75ef99), copied as outlined paths into `panel-art.js` by
    [scripts/panel-art.py](../scripts/panel-art.py) (Rebel Technology's files are the operator's, published here
    under GPLv3; no font is committed): the logo, `drawings/RebelTechnologyLogo.svg`, on the Modular, Genius,
    Witch and Magus where each panel file puts it; `OwlModular.svg` (the owl, the drips, the knob letters A-D and
    the jack labels); `GeniusMockup.svg` (the diamonds down the centre, the signal symbols; its labels are text in
    the file, so the page sets them in its font, Helvetica, and redraws its name, Caviar Dreams, as strokes);
    `Magus/designs/MagusEurorack.svg` (the name, the line joining ports 17-20, an X in each block of four: the
    Magus prints no port numbers or encoder names) and `Magus/designs/Magus.svg` (the web of lines: the desktop
    panel prints it whole, as its photo shows; the Eurorack file clips it to the holes); and for the Witch
    [witch.rebeltech.org](https://witch.rebeltech.org/) `img/WitchSubTract.svg` (fetched 2026-11-19 and committed
    unchanged as [scripts/data/WitchSubTract.svg](../scripts/data/WitchSubTract.svg), the generator's default, so
    `scripts/panel-art.py` reruns with no download and writes `panel-art.js` byte for byte: its name, labels, jack
    symbols and web, outlined; the repo's `Witch.svg` has its labels as text only).
    `OwlModularLabels.svg` and `MagusEuroLabels.svg` are sticker sheets (logo, name, barcode), not panel labels;
  - the colours and knob caps, which the line drawings do not give: the product photos on
    [rebeltech.org](https://www.rebeltech.org/) (the Modular and Genius brushed aluminium with black print and
    white knobs; the Magus white encoders) and the operator (2026-11-20, issue 755bfbf7): the Eurorack Magus's
    panel is natural aluminium with dark print, as the Modular's, its web of lines as drawn;
  - the USB sockets: their cut-outs in the drill files, and which socket, its orientation and its tongue from the
    rebeltech.org photos (`OWLModular.jpg`, `Genius-Front.png`) and the Genius board (`GeniusTop.brd`);
  - the Witch, also [witch.rebeltech.org](https://witch.rebeltech.org/): its panel drawings
    (`img/WitchSubTract.svg` and the three like it), the photo `img/WitchProfile.jpg` (black knobs with a white
    pointer, white translucent buttons, the hex-nut DC jack, the USB sockets) and `instructions.html` (the
    takeover LEDs, the Mode functions).

  The Lich, which has no drawing there, keeps a neutral lettering (a system sans; its print is Befaco's, not
  copied) and is laid out after Befaco's
  [Lich v1 user manual](https://befaco.org/docs/Lich/Lich_v1_User_Manual.pdf) (Rev 12/2020; looked at, not copied
  or committed): its page 2 panel overview, measured, for the positions and relative sizes, the grey zones, the
  printed labels and scale rings, the lines from the CV attenuators to their jacks and the red output jacks on
  white pads; page 3 for what each part does. Its four CV attenuators are hardware (no patch reads them): on the
  page they scale their jacks' cables (D121, Cables below); its gate-out LED lights while the patch sets the gate out
  (the Pushbutton or Button C). The controls are those of
  [docs/devices.md](../docs/devices.md) (knobs, push encoders, buttons with their OwlProgram button ids and
  LEDs, the OLED and the Lich's digit, the jacks; the Magus ports with their LEDs). Which parameter a control
  drives comes from the data, never from per-model code. The Genius and Magus encoders drive one parameter at a
  time and a short click (a push: no drag, released within 300 ms, `SHORT_CLICK_MS`) chooses the next one
  they can reach, as on the devices; a drag only turns them and a long press without a drag does nothing. They
  are Davies 1900H knobs, drawn in the knobs' own look with a dot in place of the line and no scale, track or
  value arc, since they are endless (D176, issue 382ec991); the dot turns with them (how far, not the value). A press on a knob, encoder or button focuses it, so
  the arrow keys then turn it (D130, issue 53c0e3b1; Tab reaches them too, and the accent stroke shows the focus).
  The Magus OLED's standard page shows, as the firmware's does (OpenWare `Source/MagusParameterController.hpp`,
  `drawParameter`), the patch and the last edited parameter: its name, its value and a bar across the screen
  (D131, issue e783071a). The Magus encoder R chooses
  encoder L's parameter (a push steps to the next here; on the device it opens the Status page, and the list
  stops at its ends where the page wraps round): turning or pushing it shows L's parameters on the OLED as the firmware's selection list
  does (`drawGlobalParameterNames`: the title, then the previous,
  the selected, inverted on the left half of the screen, and the next), until 1.5 s after its last step
  (`OLED_LIST_MS`) or until another control moves (on the drawing or in a table), which brings back the standard
  page.
- **The Magus port LEDs** light as the firmware lights them (OpenWare `Magus/Src/Magus.cpp` and
  `Magus3/Src/Magus.cpp`, `onScreenDraw`): the port's value, 10 bits, indexes a colour table, the input table for
  a port the patch reads (and an unused one, at 0) and the output table for a port it sends an output to (data:
  outputs, "Port 6 (output)", from the meter's values about 20 times a second). The tables are the firmware's,
  copied by [scripts/magus-leds.py](../scripts/magus-leds.py) into `magus-leds.js` (every 16th of their 1024
  entries and the last, interpolated; RebelTechnology/OpenWare, the operator's): `Source/purple-blue-cyan.h`
  (inputs) and `Source/orange-red-pink.h` (outputs), the pair the firmware builds with, and the alternatives it
  can load as a resource, `purple-indigo-violet-pink.h` (inputs) and `crimson-orangered-gold-darkorange.h`
  (outputs). The choice is one line, `MAGUS_LEDS` in `devices.js`. A table entry is the LED driver's PWM level
  per colour (light, linear), so the page shows it sRGB-encoded.
- **The Witch LEDs** follow the patch (issue 7fbe0a23), as the operator asked: by CV in A-D the value of the
  parameter knob A-D drives (knob plus CV, as the patch gets it), by CV out F and G the patch's CV outs, by gate
  out 5 and 6 the gates (the Pushbutton or Button E, Button F). On the device the firmware lights A-D by the
  attenuated CV alone, and A-D (or F and G, for knob E) fully during a knob's takeover, which the page does not
  have (no Mode functions); [docs/devices.md](../docs/devices.md), Witch.
- **Labels and the mapping** (issue 818e719a), the same on every device: the panel shows only what the device
  prints, and nothing covers it. What a control drives is shown apart: a mapped control is marked in the
  highlight colour (a knob's value arc, a CV jack's or Magus port's ring, an encoder's dot; unmapped controls
  are dimmed), its tooltip gives the parameter, id and value, and the legend under the panel lists each mapped
  control (as the device names it: Knob A, Encoder 1, Port 3, CV in A) with its parameter and live value.
  Pointing at a control, its legend row or its row in the mapping table highlights the other two, and every
  control driving the same parameter (the Magus encoders L and R and a port). The highlight follows the
  selection: pushing an encoder, or turning the Magus encoder R, while pointing at it moves the row, the halo
  and the legend row to the parameter it now drives (backlog dea4433a).
- **Names and tables** (D95, D96): [names.js](names.js) names the OwlProgram ids readably ("Parameter AA",
  "Button A", "Pushbutton"; never `PARAMETER_AA` or GenPatch's `ButtonA`), in the tables and the drawing's
  tooltips, and sorts the parameter, button and output tables by OwlProgram number (A..H, AA..AH, BA..BH,
  CA..CH, DA..DH, then the buttons). In the parameters table every Value, mapped or not, is an up-down control
  like the drawing's knobs (drag up and down, the wheel or the arrow keys, shift for fine, Page Up/Down, Home,
  End; double-click for the default); in the buttons table every State is a held button (the pointer, Space or
  Enter) that presses the button in the patch on every device, also one without it (the first button presses
  the Pushbutton with Button A, as the devices' first buttons do). Their look is [tables.css](tables.css).
- **Data** (`data/models.json`, `patches/<model>.<route>.js`): generated by
  [scripts/web-data.py](../scripts/web-data.py) from `patches/<model>/params.json`, the Faust program (ranges,
  defaults, units, taper), `DESIGN.md` (description, route chosen) and [docs/mappings.md](../docs/mappings.md);
  never edited by hand. A model is on the page when docs/mappings.md maps it on every device.
- **Each route with its own ranges and defaults.** The Gen route maps its 0..1 parameter over the gen~
  export's range and starts at the export's value (OwlProgram `GenPatch.hpp`), which can differ from the
  Faust port's (lp_butterworth and hp_butterworth: `smooth` is 0..1000 ms on Faust, 0..1 on Gen). The data
  gives both (`routes` per parameter, the Gen side read from `patches/<model>/gen/<gen>.cpp`); loading a
  patch or switching its route sets every parameter to that route's default and shows values in its range.
  [scripts/check-web.py](../scripts/check-web.py) checks the files and that the data matches docs/mappings.md.
- **Menus as the route quantizes them.** Neither OwlProgram route quantizes a stepped parameter; where the Faust
  program quantizes a menu by hand (`hslider(...) : menu4`, docs/decisions.md D26), the Gen route, which runs
  the gen~ export unchanged, does not (issue 0b92aa72). The data marks such a parameter (`unquantized:
  ["gen"]`) and the page plays the Gen route as the device does, with a note and the parameter marked `*`.
  Today: pulsar-synth's wave_shape and win_type (its chosen route is Faust, D29).

- **Cables (graphical patching, phase 1).** `owl-worklet.js` is a rack: it holds the builds
  (one, the page's device) and a list of CV and gate cables between their jacks, named by the jacks' stable ids
  in `devices.js` ("cv1o", "cvAi", "go", "g1i", "p6"). After each block it reads every cable's source and sets
  the inputs for the next one as the device would: a cable carries volts (each device's ranges in `devices.js`
  `volts`, from docs/devices.md, Voltages), an input adds volts over its range times its attenuation to its
  control's value, cables into one input sum and gates OR (docs/decisions.md D104-D106, D114-D117). The meter
  reports each parameter's effective value. On the drawing (`app.js`, D118-D121): drag from a CV or gate jack to a
  lit jack of the same kind to patch a cable (an output to an input), drag a plug to move it or onto nothing to
  remove it, Ctrl/Cmd-drag a patched jack for another cable; or Tab to a jack, Enter, Enter on another, Delete,
  Escape. The cable table under the panel lists each cable ("CV out 1 to CV A in on the Lich") with its level,
  colour and a remove button; an opacity slider and H fade or hide the cables. The Lich's and Modular's attenuator
  pots set their jacks' gains (fully open at first), and a thin orange arc on a modulated knob or encoder shows the
  parameter's effective value. A device or model change keeps the cables it can still make and drops the others
  with a notice (a Magus port that becomes an input). The console hook stays:
  `owlPage.setCables([{from: {build: 0, jack: "cv1o"}, to: {build: 0, jack: "cvAi"}}])`.

  The rules in short: a cable joins an output and an input of the same kind (CV to CV, gate to gate; this page
  does not patch audio and MIDI jacks, D106: the worklet's audio cables are for the rack page, below), whichever end the drag starts at; an output feeds any number of inputs; an
  input sums the volts of its cables (gates OR, D105). The scaling (D104, D116): a CV output sends its value 0..1
  times its device's full scale (`volts.cvOut`: 10 V on the Lich, 5 V on the Witch); a CV input limits the sum of its
  cables to 0..its range (`volts.cvIn`, 10 V; the Witch 5 V), divides by the range, multiplies by its attenuation
  (the Lich's and Modular's pots, the Witch's BA..BD, else 1) and adds that to its control's position, clamped
  0..1. A gate output is 5 V while the patch sets its gate; a gate input is high from 2 V and presses its buttons,
  ORed with the page's presses (D117). Cables are applied after each block, for the next (128 samples, D108).
  `scripts/test-rack.mjs` checks the table for every pair of jacks.
- **The rack worklet: slots** (tasks R1 and R2 of the rack page, docs/patching-multi.md sections 2 and 4,
  D126-D128, D133-D137). The worklet holds a map from a slot id (an integer the page assigns, 0..65535) to a
  build or a module (the player, the speaker), and the order of the slots. Each quantum it fills the source once,
  runs every slot in the processing order (below, Audio), then applies the CV and gate cables for the next block: every cable, between
  slots or within one, forward or backward, is one block late whatever the order (ESC10), so reordering the row
  never changes a patch. The scaling between devices is D116's with each slot's own volts (docs/patching-multi.md
  section 2's table, checked for every pair of devices through real cables between slots). The messages:

  | message | what it does | answer |
  |---|---|---|
  | `load {id, slot, code, values}` | instantiates a build into the slot; a new slot joins the end of the order, a slot with a build is replaced in place (its cables go; send them again after `ready`) | `ready {id, slot, name, names, values, ms}` or `error {id, slot, message}` |
  | `load {id, slot, module}` | a module, `"player"` or `"speaker"`, into the slot, at once (no code, no fade), replacing what it held | `ready {id, slot, module, name, names: {}, values: {}, ms: 0}` or `error` |
  | `unload {id, slot}` | drops the slot from the map and the order, and its cables | `cables {id, slot, cables, dropped, run}`, the slot's cables dropped as "no such build" |
  | `param {slot, pid, value}`, `button {slot, ids, value}` | a control's value, a press on the page, in that slot | none |
  | `order {id, slots}` | the row's order: the named slots in the rack, then those left out | `order {id, slots, run}` (`run`: the processing order) |
  | `cables {id, builds, cables, gains}` | the whole list; `builds` an array by slot id (or an object keyed by it; a module's entry is ignored), ends `{build: slot, jack}` (`ch` 0 or 1 on a stereo jack, D133), gains keyed `"<slot>:<jack>"` | `cables {id, cables, dropped, run}`, the stereo ends with their `ch` |
  | `source {kind}`, `gain {db}` | the test signal or the input, the master volume | none |
  | `budget {id, limit, grace, hold}` | the CPU watchdog (below, The CPU budget): the limit as a share of the quantum (0.7; `null` turns it off), the grace and hold in seconds (5, 2); a field left out keeps its value | `budget {id, limit, grace, hold}` |
  | (none: the watchdog) | the rack's sum stayed over the limit: its newest build is unloaded | `overload {slot, name, cpu, limit, slots, message}`, then `cables {slot, cables, dropped, run}` as for an `unload` |

  About 20 times a second the worklet posts `meter {peak, slot, buttons, values, effective, presses, cables,
  cpu, slots}`: the master's peaks, slot 0's (else the first slot's, named by `slot`) state at the top level as the
  patch page reads it, every cable's volts and edges, the rack's CPU share `cpu` (the sum of its builds'),
  and `slots: {<slot>: {peak, buttons, values, effective, presses, cpu, age}}`, each with its `kind` (a module's
  entry has only `kind` and `peak`: the player's outs, the speaker's ins; D137). The CPU fields:

  | field | what it is |
  |---|---|
  | `cpu` | the rack's share of the audio thread: the sum of its builds' `slots[s].cpu` (0 with no build) |
  | `slots[s].cpu` | the build's `WEB_processBlock` time over the quantum (128 / sampleRate, 2.67 ms at 48 kHz), averaged over the last whole window of about a second (375 quanta); before its first, the share so far (D148) |
  | `slots[s].age` | the build's seconds since it joined the rack (for the estimate's young builds, D150) |

  A message without `slot` means slot 0, so the patch page (`app.js`) runs unchanged on the same worklet
  (its output and its meters but for the new fields bit for bit the previous worklet's: 200 renders, D148).

  **A load stalls the rack**: `instantiate` evaluates the build's code on the one audio thread, so every slot
  misses the quanta it takes. So a load while another slot plays waits for one quantum in which the master fades
  out, instantiates, and the master fades back in over 4 quanta (10.7 ms) once every pending build is ready
  (D128); a load into an empty rack, or replacing the only build, loads at once. The instantiate times in node
  24 (M1 Pro; `scripts/test-rack.mjs` prints them on every run, `ready.ms` in the browser), 2026-11-23:

  | builds | median | longest |
  |---|---|---|
  | all 50 (25 models x 2 routes) | 6.6 ms | aether-particle Faust 27.4 ms, householder-fdn-16 Faust 16.6 ms, delays-delays Faust 12.8 ms, aether-drift Gen 12.6 ms; every other under 11 ms |

  **Audio** (task R2, D133-D137). Audio cables are cables like the others, between `signal: "audio"` jacks: one
  channel each (`ch` in `devices.js`: In L and Out L 0, In R and Out R 1), except the Witch's stereo `in` and
  `out`, which take two cables, a channel each (ESC10): a cable's end there names its channel (`ch`) or takes the
  first free one, so the first cable into the Witch's In feeds L and the second R, the first from its Out carries
  L and the second R, and a third is dropped (D133). The cables into one input are summed, sample by sample, a
  value not finite counting as 0, full scale to full scale between devices, then clamped to -1..1 (D136). Audio
  needs the order: the slots run in a topological order of the audio cables, ties by `order`, so a chain from the
  player to the speaker is heard in the same quantum; a cable whose source runs later in the quantum (one closing
  a loop, cut at the loop's first slot in the row, or a self-patch) carries its source's previous block (D134).
  The modules (D135) have the worklet's own jacks: the **player**'s audio outs `outL` and `outR` carry the source
  (the test signals, the file, the microphone), and once a rack has a player a build input without a cable is
  silent; the **speaker**'s audio ins `inL` and `inR` are the master (summed over every speaker, not clamped, then
  the DC blocker, the volume, the fade and the soft clip), and once a rack has a speaker a build is heard only
  through it. Without modules the rack is R1's: every build hears the source and the master is the sum of every
  build (D127), so the patch page sounds as before, sample for sample. A rack page (task R3) loads
  `{slot: 0, module: "player"}`, the devices and a speaker, and patches player -> first device -> speaker:

      {type: "cables", builds: {1: spec}, cables: [
        {from: {build: 0, jack: "outL"}, to: {build: 1, jack: "inL"}}, {from: {build: 0, jack: "outR"}, to: {build: 1, jack: "inR"}},
        {from: {build: 1, jack: "outL"}, to: {build: 2, jack: "inL"}}, {from: {build: 1, jack: "outR"}, to: {build: 2, jack: "inR"}}]}

  The worklet reads `Math` and `Number.isFinite` through bindings of its own (`M`, `isFin`): in node's `vm`, where
  `scripts/test-rack.mjs` runs it, every global lookup in a per-sample loop is a slow interceptor call.
- **The CPU cost table** (`data/rack-cost.json`, for task R5's budget, docs/patching-multi.md section 2, D138-D140).
  A build's cost is not known until it runs, and a heavy one can stall the rack at once, so the rack page will
  estimate it before loading from this table: every build of the page (each model on each route with a file in
  `patches/`) measured in node by `scripts/rack-cost.mjs`, alone in `owl-worklet.js` (its text, unchanged) as the
  page runs it: 48 kHz, 128-frame quanta, the bass line, the model's defaults on that route. Per build:
  - `share`: the median, over 3 s of audio after a warm-up of 10 s, of its `WEB_processBlock` time over the
    quantum's 2.67 ms: the steady-state cost (D138);
  - `p90`: the 90th percentile over the same quanta; `start`: the median over the first second after the load
    (D139), for the transient while V8 optimises the build;
  - at the top, the machine, the node version and the date, and `overhead`, the worklet's own work per quantum
    (the source, the mix, the DC blocker, the clip; 0.2%).

  Regenerate it after a model or a build changes (a new model, a rebuilt `patches/*.js`): `node
  scripts/rack-cost.mjs --write` (about 20 s on an M1 Pro; without `--write` it prints the table, `--only
  <model>[.<route>]` times one). `make check` runs `--check`, no timing: the file is valid and covers exactly the
  page's builds, so a model added without it fails the gate. `rack-budget.js` scales the table by the machine: over
  the builds already running and past their transient, the ratio of their measured cost in the worklet to their
  `share` here (1 when none runs), times the new build's `share` (D140, D150; below, The CPU budget).

  The figures, 2026-11-23, Apple M1 Pro, node 24.9.0 (two runs back to back: the median build differs by under
  1%, the largest difference zdf-diode-ladder Faust's, 1.95% and 2.32%, 0.4 percentage points; every `start`
  within 2.6 points; the sum 64.0% and 64.3%):

  | | steady state (`share`) | first second (`start`) |
  |---|---|---|
  | median build | 0.6% | 3.0% |
  | heaviest | householder-fdn-16 Gen 4.2%, precision-svf-48db Faust 3.6%, householder-fdn-16 Faust 3.6%, aether-particle Faust 3.2%; delays-delays 1.8% (Faust), 3.0% (Gen) | aether-particle Faust 59.5%, delays-delays Faust 25.9%, householder-fdn-16 14.0% (Faust), 10.5% (Gen) |
  | all 50 together | 64% | 269% |

  These are far below docs/patching.md's experiment 2 (median 1.6%, delays-delays Faust 48.1%, aether-particle
  Faust 23.9%, householder-fdn-16 11.6%, all 50 together 216%), which timed 2000 quanta after 200: mostly while V8
  was still optimising the builds' code. V8 compiles a build in steps, so its cost falls over the first seconds:
  delays-delays Faust takes about 25% of the quantum for its first 5 s (over 100% in its first 0.4 s) and under 2%
  after; most builds settle within 2 s, a few (aether-drift Gen, frost-machine Gen) take up to 11 s, hence the
  10 s warm-up. Experiment 2's figures are of the order of the `start` column. A browser's V8 (Chrome) does the
  same; Firefox and Safari have other engines, which R5's ratio absorbs once a build runs.
- **The CPU budget** (task R5, docs/patching-multi.md section 2, D148-D150; the limit 70%, ESC10). Three parts:
  - **Timing, in the worklet** (D148): each build's `WEB_processBlock` is timed with `performance.now()` where the
    AudioWorkletGlobalScope has it, else `Date.now()` (millisecond steps that average out over a window's 375
    calls; emscripten's own clock is `currentTime`, not a wall clock), and reported as its share of the quantum,
    averaged over windows of about a second: the meter's `slots[s].cpu` and their sum `cpu` (the table above).
  - **The watchdog, in the worklet** (D149): at the end of each window, if the rack's sum is over the limit, the
    rack has two builds or more, none is loading and the newest is at least `grace` (5 s) old, the window counts;
    after `hold` (2 s) of counted windows in a row the newest build is unloaded and the worklet posts `overload`
    with a message ("ufo was unloaded: the rack took 85% of the audio thread for 2 s, over its limit of 70%"),
    then the unload's `cables` answer. The grace lets V8's transient after a load pass (D139: delays-delays Faust
    takes about 25% for its first 5 s), so a build that really overloads the rack goes 7 to 8 s after its load.
    The only build of a rack is never unloaded (the patch page). `budget {limit, grace, hold}` changes them.
  - **The estimate, on the page** ([rack-budget.js](rack-budget.js), D150; no DOM, node tests it): before a load
    or a model change, `checkLoad(table, {model, route, name}, running, {limit, replaces})` with `table` the
    parsed `data/rack-cost.json` and `running` the rack's builds from the meter (`[{slot, model, route, cpu,
    age}]`) estimates the build at its `share` times this machine's ratio (the measured shares over the node
    shares of the builds at least 5 s old; 1 when none, or when their shares sum to under 1%), adds the rack's
    share (each build's measured share, or its estimate while young) without the slot a model change replaces,
    and refuses past the limit: `{ok: false, message: "delays-delays would take about 48% of the audio thread;
    the rack is at 40% of 70%"}`. The rack page ([rack-cpu.js](rack-cpu.js), D156) runs it before Add device and a
    patch or route change, with the limit of the worklet's last `budget` answer (none when the watchdog is off),
    shows the message and leaves the row as it was; nothing known (no table, no entry) never refuses.
  - **On the rack page** (D155, D157): the `overload` removes the device from the row; the headers' and the bar's
    CPU shares (above, The rack page).

  `scripts/test-rack-budget.mjs` (in `make check`, under a second, a test clock) checks the shares and their sum,
  the watchdog (a light rack kept, a low test limit unloading the newest after 3 s, the only build kept, a 4 s
  transient spared by the grace and not without it, a heavy build gone after 7.5 s, the watchdog off) and the
  estimate's ratio, refusal and model change on fixed tables; `scripts/test-rack-cpu.mjs` (make check) the page's
  glue in `rack-cpu.js` (the running builds from the row and the meter, the refusals and what never refuses, the
  shown shares and their sum, once a second).
- **The link** (`hash.js`, D107, D122-D125). The address keeps the page's state in its hash, so a patch is shared by
  its link (no server, no account):

      #v=2&device=Lich&patch=offset-spline-random&cables=cv1o-cvAi.2,go-g1i.0&vals=A:0.25,C:0.861,cvAi:0.5

  `device` and `patch`; `route` only when it is not the model's chosen one; `cables`, each output-input.colour by
  the jacks' ids and the palette's index; `vals`, the positions 0..1 (three decimals) of the controls that are not
  at their default: the parameters by OwlProgram id, then the Lich's or Modular's attenuators by their jack's id.
  The page writes it on every change with `history.replaceState` (no history entry; at most every 350 ms while a
  control turns) and reads it on load and when it changes (hashchange: a new patch or route loads its build, else
  the values are set in the running one). A link of the form before cables (no `v`: `#device=Genius&patch=ufo&route=gen`)
  loads as it did and is written back as v=2. What a link names that the page cannot use (a device, patch, route,
  jack, control or key it does not know, a cable it cannot make, a value outside 0..1) is left out and named in a
  notice under the bar; the rest loads. **Copy link** in the bar copies the address and says so in the same note
  (an aria-live status). The syntax alone is `hash.js` (`parseHash`, `formatHash`; no DOM, so node tests it,
  `scripts/test-hash.mjs`); `app.js` checks the names against the data and the devices. A `rack` link (below) is
  read here as far as it goes (none of its devices), with a notice pointing to the rack page.
- **The rack page's link** (`rack-state.js`, D159-D163). The same `v=2`, with the row in `rack`:

      #v=2&rack=Lich:offset-spline-random,Genius:zdf-diode-ladder&cables=p.outL-0.inL.0,p.outR-0.inR.1,0.outL-1.inL.2,0.outR-1.inR.3,1.outL-s.inL.4,1.outR-s.inR.5,0.cv1o-1.cvAi.6&vals=0.A:0.42,1.A:0.3

  `rack`: the devices left to right, each `device:patch[:route]`, numbered from 0; `cables`: each end `n.jack`, the
  player's `p.`, the speaker's `s.`, a Witch stereo end with its channel (`0.out/R`), then the colour; every cable
  is listed, the audio chain too; `vals`: `n.key:value`, phase 1's keys; `modules=player`, `speaker` or `none` only
  when the row lacks one. A rack of one device with both modules and the default chain (player -> device ->
  speaker, coloured from 0) is written in phase 1's form, the chain left implied, and a hash without `rack` (phase
  1's, a v1 link, none) is read as that rack, so patch-page links open here and come back unchanged. The page
  checks a link as it checks an Add: unknown devices, models and routes drop their device (its cables with it, the
  others renumbered), a device past four (two on a narrow screen) and one the CPU estimate refuses likewise, an
  unknown jack or control, a cable it cannot make or a value outside 0..1 drop that item; each is named in the
  notice ("This link: ..."). A hashchange replaces the row. `rack-state.js` (no DOM; `scripts/test-rack-state.mjs`
  in `make check`) is the state as the JSON file's object, its checks and the hash's parse and format; it reuses
  `hash.js`'s readers for phase 1's form.
- **The rack file** (`rack-state.js` `toFile`, `fromFile`, D166-D168). The same state as the link, as JSON:

      {"format": "owl-gen-patches-rack", "version": 1,
       "devices": [{"device": "Lich", "patch": "offset-spline-random", "vals": {"A": 0.42}},
                   {"device": "Genius", "patch": "zdf-diode-ladder", "vals": {"A": 0.3}}],
       "player": true, "speaker": true,
       "cables": [{"from": {"dev": "player", "jack": "outL"}, "to": {"dev": 0, "jack": "inL"}, "color": 0}, ...,
                  {"from": {"dev": 0, "jack": "cv1o"}, "to": {"dev": 1, "jack": "cvAi"}, "color": 6}]}

  `devices` left to right (`route` only when not the model's chosen one, `vals` phase 1's keys); `player` and
  `speaker` whether the row has them (a missing one counts as true); `cables` every cable, the audio chain too
  (nothing is implied, even for one device), an end's `dev` a device's number or `"player"`/`"speaker"`, `ch` (0, 1)
  on a Witch stereo end. Import measures the text (64 KiB; a larger File is refused unread), parses it with
  `JSON.parse` only, refuses another `format` or a `version` other than 1, leaves out a key the form does not have
  with a note, and passes the rest through the link's `validate` and the same row builder (`buildRow` in
  `rack.js`: the CPU estimate, the page's cable rules), so a file and its link give the same row, the same drops and
  the same notes. The Examples menu fetches `examples/index.json`, a list of `{"file", "title", "description"}`
  (file names `[A-Za-z0-9_-]+.json` only), and opens the chosen file by the same path; `scripts/test-rack-state.mjs`
  loads each listed example and fails on any note.

## Test it

    tools/webtest [--browser chrome|firefox] [--model M]... [--route faust|gen]... [--device D]...

runs the page in headless Chrome (CHROME=<path> if it is not in the usual place; Node 22 or later), or with
`--browser firefox` in headless Firefox (FIREFOX=<path>; driven over its built-in WebDriver BiDi, no
geckodriver, a fresh profile under `build/`), on every model, route and device view: the build loads and registers every parameter with the page's default, the panel
draws, a mapped control moves its parameter in the patch and a double-click restores it, and the output is above
-80 dBFS. A model that reads the buttons shows them in its buttons table, its note says what a press of each
does by its kind (D88), and where the device has the first
button, pressing it on the drawing does what its kind in the data says (`buttons[].kind`, scripts/web-data.py
BUTTON_KINDS, issue 2fa19418): a `trigger` button (bernoulli-gate, poisson-cloud) fires a model that is silent
before the press with the input silent; a `reset` button (ufo, ufo-core, ufo-core-simple, free-running LFOs)
restarts the phase: the test runs the LFO at 1 Hz from a press, stops it (freq at its minimum) half a cycle on,
and checks the output is quiet without a press and jumps on the next one (a `stop` button, poisson-cloud's
ButtonB, ends a burst before a trigger test). It also checks the highlight (backlog dea4433a): on every
encoder with more than one choice, a push (or a turn of the Magus encoder R) while pointing at it moves the
highlighted row, halo and legend row to the new parameter; every output the device has marks one control, and
its row and that control highlight each other; on the Magus, encoder R shows the selection list on the OLED with
L's parameter selected until a table Value moves, and the 16 port LEDs have the firmware's colours for their
values (input or output table). The encoders' pushes (issue 74dad660): a short click chooses the next parameter, a
press and drag only changes the value, a long press without a drag does nothing. A click on a used jack, with
real mouse input while playing, looks like pointing at it: nothing of the drawing takes the focus (issue 657db4c3,
Chrome's focus ring). The Witch LEDs (issue 7fbe0a23) follow knob A, the CV outs and the gates. The cables (through
`owlPage.setCables`): for every model with a CV out and every device it reaches, a cable from that CV out into a
CV in of the device makes the parameter follow its control plus the cable's CV at every meter read, and removing
it restores the control; bernoulli-gate's gate out into its own trigger in A (Genius) or gate in 1 (Lich) presses
Button A once per gate. On the drawing (each such view): a synthetic pointer drag connects the CV out to a CV in,
moves the plug to a second input, Ctrl-drags a second cable, Delete on a pointed-at jack or Backspace on a pointed-at
cable removes it, and a plug dropped on nothing removes its cable, the table (readable names, a remove button), the
drawing and the worklet's kept cables agreeing at every step; with real key presses only, Enter on the CV out,
Tab to the CV in, Enter connects and Delete removes; the second arc follows the effective value; on the Lich and
Modular the attenuator at 0 leaves the parameter at its control and at 0.5 adds half the CV. Once per run, a Magus
cable from poisson-cloud's output port 7 is dropped with a notice when offset-spline-random makes it an input. Once
per run, the link (`LINK` in `tools/webtest`): a v=2 link with two cables, three values and an attenuator opens
offset-spline-random on the Lich with them (the page, the cable table, the drawing and the worklet's kept cables
agree, the build has the values, the pot its gain) and is written back unchanged; a table Value's step is written
into the hash and back; Copy link, reached by focus and pressed with a real Enter, copies the address (a stub
clipboard) and says so in its aria-live note; a link with an unknown jack, unlike signals, a duplicate and reversed
cable, a key twice, an unknown control and a value out of range, set by hashchange, loads the rest, names every
left-out part in the notice and is written back without them; a link without `v` (`#device=Genius&patch=ufo&route=gen`)
loads and is written as v=2. Once per run each: the device menu (the five names in the order Witch, OWL Modular,
Lich, Genius, Magus; a page without a link shows the Witch and writes it into its link; v1 and v2 links naming a
device open it; issue bde5fcd9); Stop (offset-spline-random on the Witch: the meter, CV out 1, LED F and the
outputs table lit while playing go to zero, off and dark on Stop and stay so, and Play brings the meter back; issue
5e61da43); the keys (ufo on every device: a real click, held past a push, on the first knob or encoder focuses it
without scrolling, five real arrow keys move its parameter by 0.05 and Shift and an arrow by 0.002, the page does
not scroll and the control matches `:focus-visible`; on the Genius and Magus every encoder is drawn as a knob with a
dot, no line, scale or arc, and the turned one's dot has turned (D176); issues 53c0e3b1, 382ec991). On every Magus view the OLED's
standard page shows the last edited parameter (the table's), unnumbered, with its value and a bar as long as its
position, the list stays while encoder R steps within `OLED_LIST_MS` and goes after it (back to L's parameter), and
another control moving brings the standard page back at once (issue e783071a). The rack's scaling table, for every pair of jacks, and its slots (several builds with
cables between them in both orders, unload, the fade, the scaling and gates between every pair of devices through
real cables, every build's instantiate time) and its audio (player -> device -> speaker against an offline render,
a chain in both orders, summing and clamping, the Witch's stereo jacks, a 60 s feedback loop, unloading a middle
device) are `scripts/test-rack.mjs` (about 4 s), and the
link's syntax (round trips for every pair of jacks, today's links, bad links) `scripts/test-hash.mjs`, both in node
and in `make check`; so are `scripts/rack-cost.mjs --check` (the CPU cost table covers exactly the page's builds,
no timing) and `scripts/test-rack-cost.mjs` (that check fails on a missing, extra or broken entry). Once per run (and alone with `--rack`), the rack page (`rack.html`), by its buttons and real keys, the worklet's order and
kept cables agreeing with the row at every step: the default cables, every slot's peaks and the meters moving, a
device added by the button and one by the keyboard taking the speaker's cables, a fifth refused, the focused
device's legend and tables, a move by Enter and one by a click (slot, values, build and cables kept), a patch change
keeping the audio cables, an audio cable dragged within a panel and one patched across panels by the keyboard, the
Witch's right cable staying on R when its left one goes, and a device removed by its button and one by the
keyboard (their cables named in the notice, the neighbours joined); then task R4's part on the row left (the
player, the Witch, the Genius, the speaker): a cable between two panels dragged at each zoom (Fit, 100%, 200%),
dropped 9 CSS px off its jack, reaching the worklet and drawn as a wire ending at its jacks, the hit radius 12 CSS px
or more; a drag held at the row's right edge scrolling it (200%); the arrow keys patching across panels with the
target scrolled into view; the cable surviving a reorder there and back, redrawn at its jacks; and, in a 700 px
viewport, the panels stacked, the wire down the side lane, the Add column saying why and a third device refused
(`--shots` adds `rack.narrow.png`). Then the rack page's CPU budget (D158), on a
fresh rack: each device's header shows a share and the bar their sum within rounding; with a low test limit (the
`budget` message, a long grace) an Add and a patch change are refused with the estimate's message, the row and the
worklet's answers unchanged; with the watchdog's limit low and no grace the newest device is unloaded and removed
from the row, the worklet's reason first in the notice. Then the rack page's link (D163), on fresh pages: a
three-device link loads its row, cables and values, the worklet agreeing at Play, and is written back the same; a
turned knob reaches the hash; a phase-1 link opened by hashchange and one opened on load are a rack of one with the
chain and are written back unchanged; a link with an unknown device loads the others with a notice. Then the rack
file (D166-D168): the three-device row exported by the Export button (the test takes the download in the page: no
file is written) and dropped on a page showing another row gives the same row and hash, the worklet agreeing at
Play; a file with an unknown device, by the Import button's input, loads the rest with a notice; a file of another
format is refused, the row and hash kept; each example the Examples menu lists loads with no notice (the menu hidden
while `web/examples/` has none, and its index's 404 then not an error), and an example's path by a stub. It serves `web/` and runs Chrome's DevTools (or Firefox's
chain and are written back unchanged; a link with an unknown device loads the others with a notice. Then the
examples (D171): each by its link on a fresh page, no notice, the hash written back the same, the speaker not
silent once playing; `scripts/test-examples.mjs` (make check, about 1 s) checks the files and renders each 4 s in
node. It serves `web/` and runs Chrome's DevTools (or Firefox's
WebDriver BiDi) on 127.0.0.1 only and stops both at the end. Results in `build/webtest/results.json`
(`build/webtest-firefox/` for Firefox), with the browser's version; about ten seconds per model and route. Not
part of `make check` (it needs a browser).
Chrome runs with `--disable-audio-output`: the page renders into Chrome's fake output stream, in real time, so
the test does not need a working sound device on the host (on 2026-11-18 the Mac's output stopped pulling audio
and every view failed with the clock standing still, issue be6e8ae1); the test fails early, saying so, if the
audio clock does not advance. Firefox has no such fake output: it plays into the host's sound device at volume
0, so a Firefox run needs a working output (its null audio backend leaves the AudioContext suspended).

## Add a model

Once a model has its mappings in docs/mappings.md for the five devices:

    scripts/web-data.py --build     # builds the missing web builds (scripts/build-patches.sh -t web)
    scripts/check-web.py
    node scripts/rack-cost.mjs --write   # the CPU cost table (about 20 s)

and commit `web/data/models.json`, `web/data/rack-cost.json` and the new `web/patches/*.js`. Without `--build`, web-data.py only uses the
builds already under `build/patches/`, and refuses (writing nothing) if there are none or if a model on the page
has none. The gate runs `scripts/check-web.py --strict`: a model mapped on every device must be on the page, so
the task that maps a model also runs `scripts/web-data.py --build`. A new kind of control text in
docs/mappings.md needs a rule in `CONTROL_FORMS` (web-data.py) and, if it is a new control, a drawing in
`devices.js`.
