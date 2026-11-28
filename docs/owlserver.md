# Building on the OWL server

How the models build on the live OWL server (Rebel Technology's patch library, [OwlServer]), and what each
model's server patch record must contain. Checked on 2026-11-18
against OwlServer `master` read on that day and OwlProgram `feature/bruckert` (this project's changes on upstream
`develop`), natively and for OWL2 and the web; no device runs. GPLv3, as the other docs. Since 2026-11-21
`feature/bruckert` is merged into upstream `develop` (`c10975fe`, RebelTechnology/OwlProgram#131), so the
commits named below are in `develop`; the server's open items (ESC4) are unchanged.

[OwlServer]: https://github.com/RebelTechnology/OwlServer

## What the server does

A patch on the server is a MongoDB record. Its build, `web/scripts/patch-builder/patch-builder.php`, uses:

- `parameters`: a list of `{id, name, io, type}` (`web/api/lib/patch-field-validators.js`: `id` a number, `name`
  1..255 characters, `io` `input` or `output`, `type` `float` or `bool`; no limit on their number or ids). The
  patch page offers float ids 0..39 (`PARAMETER_A` .. `PARAMETER_DH`) and bool ids 80..87 (`BUTTON_1` ..
  `BUTTON_8`), `web/owlspa/src/lib/availableParameterIds.js`.
- `inputs`, `outputs` (`PATCHIN`, `PATCHOUT`), `name` (`PATCHNAME`) and `github`: the source files, downloaded
  into `PATCHSOURCE`; the first is the one built (`FAUST=` for a `.dsp`, `GEN=` with `--gen`).

It writes `BUILD/Source/metadata.h` from the record: `#define OWL_METADATA 1`, the name and channel counts, and
`PatchMetadata::parameters[]` (the `float` entries, `{id, CONTROL_INPUT or CONTROL_OUTPUT, name}`) and
`PatchMetadata::buttons[]` (the `bool` entries, id `id - 80 + 4`: 80 is `BUTTON_1` = 4). It has no scale,
range, unit, step or default. Then it runs `make sysex` (or `make gen`) plus the minified web build, with no
`PLATFORM` (OwlProgram's default, `OWL2`) and no `FAUSTFLAGS` (OwlProgram's `-light`, faust's 120 s timeout).

`tools/owlserver/record.py <model>` writes the record a model needs (`--metadata`: the `metadata.h` the server
makes from it, as patch-builder.php does; `--github`: the files to list), and `tools/owlserver/compare.py <model>
faust gen [--patch OWL2]` builds the model natively with and without that `metadata.h` and compares what it
registers, its defaults and its first block (`build/owlserver/`).

## Faust route

`FaustSource/owl.cpp` never includes `metadata.h`: the knobs, buttons, names, ids, tapers and output
parameters come from the `[OWL:..]` widget labels of the `.dsp` only. The record has no effect on the firmware or
web build; aether-particle and offset-spline-random register the same 23 and 6 parameters, with the same
defaults and first block, with and without the server's `metadata.h` (`compare.py`).

The issue's questions:

1. **Ids beyond A..H, more than 20 controls** (OwlProgram "FaustSource: map up to 48 widgets, not 20"). The
   record holds them: float ids up to 39 (`DH`), any number of entries; aether-particle's 23 (ids up to 25,
   `CB`) fit. The build does not need them, but the patch page does: it shows a knob for each record entry
   only, and sends only those to the web build (`WEB_setParameter(id, value)`, ids under 40). So the record
   must list every parameter, at the build's ids, for the page to offer it.
   On a connected device the page sends a knob as a MIDI control change (`owlCmd.js` `setParameter`), and there
   it fails beyond `H` (server issue, below): every id from 8 (`AA`) is sent as the parameter of id `id % 8`
   (`AA` as `A`, `BC` as `C`), and ids 24..39 (`CA`..`DH`) have no control change in the page's
   `openWareMidi.js`. 15 of aether-particle's 23 parameters are past `H`, two past `BH` (table below).
2. **`[scale:log]`**. No server or web UI shows or sets a value in widget units: the record has no range, the
   page's knob shows 0..100 (percent of its travel) and sends its position (0..1 to the web build, a 0..127
   control change to a device). The patch maps that position through its own taper, as a device knob does, so a
   log knob behaves the same on the page, the web build and the device. What the page cannot show is the value
   in Hz or ms, nor the default: its knobs start at 0 whatever the patch's default (the patch keeps its default
   until a knob is moved).
3. **Names and ids**. owl.cpp registers the label without its metadata (`"g_density [OWL:A] [scale:log]"`
   registers `g_density` on A); the record's names are only the page's labels, and should be the same names at
   the same ids. Output parameters keep their `>` (the bargraphs `spline>`, `z>`, `env>`; the record names them
   the same, `io: output`). Buttons: a `button("ButtonA [OWL:B1]")` is `BUTTON_1` (4) in the patch and 80 in the
   record (80 - 80 + 4 = 4), so the offset agrees. A bargraph to a button output (`[OWL:B2]`, bernoulli-gate's
   gate2>) is a bool output, id 81. The push button (`[OWL:PUSH]`, `PUSHBUTTON` = 1) has no record id (the
   page's bool ids start at `BUTTON_1`): the five models that send a gate there (bernoulli-gate, cswitch-tremolo, lorenz-rossler-chaos,
   offset-spline-random, poisson-cloud) cannot list it.

What does not work on the server for the Faust route, from its build command:

- aether-particle: its `faust/faustflags` (`-dlt 4096`, delay lines sized exactly) is not passed, so its two
  20 s grain buffers take power-of-two delay lines: 9078020 bytes of heap (`scripts/check-heap.py`), over the
  8 MB of OWL2 and OWL3: by that estimate the server's build cannot allocate them on any device.
- ufo: faust takes about 4 minutes on `ufo.dsp`, over the default 120 s timeout the server keeps (`tools/owl-build`
  passes `-t 0`).
- The Genius and the OWL3 firmwares of Witch, Magus and Lich need `PLATFORM=OWL3`; the server's command builds
  OWL2 unless its environment sets `PLATFORM`.

## Gen route

`GenSource/GenPatch.hpp` includes `metadata.h` when there is one, and then (`OWL_METADATA`) registers the
record's parameters (`PatchMetadata::parameters`) instead of each `GenParameter`'s own name; the
`GenParameterMap.h` ids, scales (`GEN_SCALE_LOG`, `GEN_SCALE_INT` with its steps) and the 0..1 defaults are
applied as without it (`GenParameter`'s constructor), and so is the output map (`GEN_OUTPUT_MAP`, bipolar outputs
included), which routes in `processAudio` before the metadata's outputs would. Two things broke, both fixed by
OwlProgram commits on `feature/bruckert` (2026-11-18):

- **More than 20 parameters did not compile.** `Source/PatchMetadata.h` declared `parameters[NOF_PARAMETERS]`
  with `NOF_PARAMETERS` 20, so aether-particle's 23-entry record failed: "too many initializers for 'const
  PatchMetadata::Control [20]'" (OWL2 `patch.bin`), "excess elements in array initializer" (native). Commit
  "PatchMetadata: room for 40 parameters, not 20" (`b993c2cf`): the 40 ids A..DH, the page's float ids. This is
  in upstream OwlProgram too (`PatchMetadata.h` is unchanged since `e8fcb701`).
- **The output map's outputs were registered twice, with an error message.** With `GEN_OUTPUT_MAP`, `nof_outs`
  is 0, so the metadata loop assigned none of the record's outputs, registered them again and sent "Output
  parameters not matching n 0" on every load (offset-spline-random, lorenz-rossler-chaos, cswitch-tremolo: 1;
  poisson-cloud: 2; bernoulli-gate: 3). Commit "GenPatch: with GEN_OUTPUT_MAP, the metadata branch leaves the
  outputs to the map" (`c3f68a56`): the map registers and routes them; the record's outputs are for the page.

With both, every model's Gen build with the server's `metadata.h` registers the same parameters (each once), at
the same ids, with the same defaults and the same first block (output parameters and buttons) as the build
without it: `compare.py <model> gen`, all 24 models, 2026-11-18. aether-particle's also builds for OWL2 and the
web. Before them (OwlProgram `28c0611b`): aether-particle did not build, and the five models with an output map
and an output parameter registered it twice with the message.

What a Gen record must still get right:

- The `github` list: the export's `.cpp` first, then its `.h` and `GenParameterMap.h` (`record.py --github`);
  without the map, the parameters keep their gen~ names, which are not OWL ids, and get no knob.
- Every parameter at its `GenParameterMap.h` id, named as its gen~ parameter: the record's name is what the
  device shows, registered at the record's id, while the patch reads the map's id. A parameter missing from the
  record is not registered (no name on the device); one at another id shows its name on the wrong knob.
- Buttons in the record are not used by GenPatch (`GenButton` reads its gen~ name, `ButtonA` ..); list them for
  the page only.

## Server changes

These need a change on the server, not in this project (to be reported to Rebel Technology; ESC4, issue 9b1f72b8):

- The patch page's device control (`web/owlspa/src/lib/owlCmd.js`, `setParameter`): `P = I > -1 ? I : ""`
  compares a letter with -1, which is always false, so ids 8..39 are sent as the control change of `A`..`H`; and
  `web/owlspa/src/lib/openWareMidi.js` lacks `PATCH_PARAMETER_CA` .. `DH` (OpenWare's control changes 91..106).
- Per-model build options: the server cannot pass a model's `faustflags`, a longer faust timeout or
  `PLATFORM=OWL3`.
- The push button (`PUSHBUTTON`) and the patch's defaults and ranges have no place in the record.

## Records

What each model's record lists (`tools/owlserver/record.py --write`, from `patches/*/params.json`): float
inputs and outputs by id (A = 0 .. H = 7, AA = 8 .. DH = 39), bool entries (80 + n - 1 for `B<n>`), whether the
floats exceed the 20 that OwlProgram held before `b993c2cf`, how many inputs are past `H` (sent to the wrong
parameter of a device from the page) and past `BH` (not sent at all), and what a record cannot hold. Inputs and
outputs are 2 and 2 for every model.

<!-- records: tools/owlserver/record.py --write -->
| model | float inputs (id name) | float outputs | bool (id io name) | over 20 | past H / past BH | not in a record |
|---|---|---|---|---|---|---|
| aether-drift | 12: 0 mix, 14 gainout, 10 del_vol, 1 del_time, 2 del_fb, 8 del_damp, 9 del_to_rev, 11 rev_vol, 3 rev_size, 12 rev_diff, 13 rev_damp, 4 rev_mod | - | - | - | 7 / 0 | - |
| aether-particle | 23: 25 gainout, 24 clear, 15 freeze, 4 g_mix, 13 g_prob, 0 g_density, 8 g_std_density, 2 g_pos, 10 g_std_pos, 1 g_size, 9 g_std_size, 3 g_pitch, 11 g_window, 20 g_crush, 12 g_regen, 23 g_skew, 14 r_mix, 16 r_size, 17 r_decay, 21 r_absorb, 18 r_tilt, 19 r_speed, 22 r_depth | - | - | yes (23) | 18 / 2 | - |
| bernoulli-gate | 3: 0 probability, 1 trigmode, 2 frequency | 5 state> | 81 output gate2>, 85 output gate2f>, 80 input ButtonA | - | 0 / 0 | out1 to PUSH |
| cswitch-tremolo | 11: 0 rate, 8 time_rand, 2 pwm, 4 slope, 1 depth, 9 rand_pan, 3 filter_depth, 10 min_freq, 11 max_freq, 12 q, 13 reset | 5 env> | - | - | 6 / 0 | out3 to PUSH |
| curvature-shaper | 5: 2 a, 3 b, 0 shape, 1 steepness, 4 clamp_in | - | - | - | 0 / 0 | - |
| delays-delays | 15: 0 mix, 14 mc_mode, 12 gain, 4 spread, 20 offset, 13 ducking, 21 smooth_time, 15 clear, 8 f_type, 10 f_start, 3 f_end, 11 f_direction, 1 feedback, 2 f_mix, 9 res | 5 hit_amp> | 81 output gate17>, 85 output gate17f> | - | 10 / 0 | out18 to PUSH |
| erbeverb-clone | 8: 0 size, 1 decay, 2 absorb, 10 tilt, 4 predelay, 8 speed, 9 depth, 3 mix_rev | - | - | - | 3 / 0 | - |
| frost-machine | 11: 0 p_size, 1 p_decay_pct, 10 p_damp_hz, 8 p_mod_ms, 9 p_mod_hz, 2 p_fuzz_db, 11 p_fuzz_hz, 12 p_pump_db, 13 p_release_ms, 4 p_gain_wet_db, 3 p_mix_pct | - | - | - | 6 / 0 | - |
| householder-fdn-16 | 6: 0 size, 1 decay, 2 damping, 4 mod_amt, 8 mod_rate, 3 mix | - | - | - | 1 / 0 | - |
| hp_butterworth | 2: 0 freq, 1 smooth | - | - | - | 0 / 0 | - |
| lorenz-rossler-chaos | 5: 3 system, 0 speed, 2 drive, 1 param_rho, 4 inject | 5 z> | - | - | 0 / 0 | out4 to PUSH |
| lp_butterworth | 2: 0 freq, 1 smooth | - | - | - | 0 / 0 | - |
| offset-spline-random | 5: 2 amp, 4 trigmode, 0 frequency, 1 range, 3 mode | 5 spline> | - | - | 0 / 0 | out2 to PUSH |
| poisson-cloud | 5: 2 occurrences, 0 interval, 4 width, 3 loop, 1 jitter | 5 count>, 6 active> | 80 input ButtonA, 81 input ButtonB | - | 0 / 0 | out1 to PUSH |
| precision-svf-48db | 8: 0 frequency, 1 mode, 2 mix, 3 gain, 4 drive, 8 width, 9 agc, 10 smooth | - | - | - | 3 / 0 | - |
| pulsar-synth | 7: 0 f0, 1 formant_f, 2 duty_ratio, 4 wave_shape, 8 win_type, 3 masking, 9 pan_spread | - | - | - | 2 / 0 | - |
| sature-delay | 9: 0 time, 1 fb, 4 tilt, 9 freq, 10 diff, 2 crush, 8 mode, 11 pingpong, 3 mix_bal | - | - | - | 4 / 0 | - |
| tape-hysteresis | 7: 0 drive, 1 bias, 2 coercivity, 8 remanence, 9 speed_khz, 4 mix_pct, 3 gainout | - | - | - | 2 / 0 | - |
| ufo | 12: 0 freq, 1 lfosel, 2 exp1, 8 expc, 3 exp2, 10 oneshot, 11 shotnumbers, 4 gain, 9 offset, 12 invert, 13 unipolar, 14 trig | - | 80 input ButtonA | - | 7 / 0 | - |
| ufo-core | 12: 0 freq, 1 lfosel, 2 exp1, 8 expc, 3 exp2, 10 oneshot, 11 shotnumbers, 4 gain, 9 offset, 12 invert, 13 unipolar, 14 trig | - | 80 input ButtonA | - | 7 / 0 | - |
| ufo-core-simple | 6: 1 exp1, 2 expc, 4 oneshot, 3 shotnumbers, 0 freq, 8 trig | - | 80 input ButtonA | - | 1 / 0 | - |
| volt-drama | 11: 0 drive, 8 shape, 2 feedback, 3 time, 10 spread, 1 cutoff, 4 mix_global, 9 gainout, 11 uni_mix, 12 uni_detune, 13 uni_width | - | - | - | 6 / 0 | - |
| volt-syphon | 16: 0 freq_main, 1 freq_main_amp, 8 freq_min, 9 freq_max, 2 autofollow, 4 mix, 10 gate, 3 sag, 12 tone, 11 instability, 13 compression, 14 selfmod, 15 gainout, 20 rise, 21 fall, 22 gate_gainin | - | - | - | 11 / 0 | - |
| waveguide-string | 10: 0 freq, 1 detune, 2 decay_time, 3 damping, 4 stiffness, 8 pick_pos, 9 strike_res, 10 nl_bridge, 11 trig, 12 mix_pct | - | - | - | 5 / 0 | - |
| zdf-diode-ladder | 5: 0 cutoff, 1 resonance, 2 drive, 3 env_mod, 4 accent | - | - | - | 0 / 0 | - |
<!-- /records -->
