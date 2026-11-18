# Control mappings

DEL5 (decisions and mappings), G2: every model's parameters on every device, one table per device (Modular,
Genius, Witch, Magus, Lich), a row per (model, parameter). The OwlProgram id is the parameter's id on both routes
(`patches/<model>/params.json`, `[OWL:]` in the Faust program, `gen/GenParameterMap.h`); the controls and the ids
they drive are those of [devices.md](devices.md). Each model's `DESIGN.md` explains its choices; its Mapping table
gives the same controls (`scripts/check-design.py` checks that they agree).

How to read the Control column:

- `Knob + CV A`: the panel knob and its CV jack, summed (Modular, Lich). `Knob 1 + CV in 1`: the Witch's knob and
  its attenuverted CV input.
- `Encoder 1 (at load)`, `Encoder 2 (at load)`: the Genius encoder that selects this parameter when the patch
  loads. `Encoder (select)`: reached by pushing an encoder and choosing it. `CV A in`, `CV B in`: the Genius CV
  input assigned to it at load (the first two parameters in alphabetical order, D11; reassignable on the
  device).
- `Port n (encoder k ...)`: the Magus port (0-10 V CV in, LED) of the parameter, and the encoder that adjusts it,
  at load or by select (encoder k can select only its own block of ids, devices.md). Ports 17-20 (`BA`..`BD`)
  are adjusted by encoder L (`encoder L at load` for `BA`, `encoder L, select` for the others).
- `none (default x)`: no control on that device; the parameter stays at its default (D2).

An adapted model's routed outputs (D49, D54) have rows too, named with a final `>` as their Faust bargraph
(`state>`, `gate1>`), with the OwlProgram id the patch writes (`PARAMETER_F`, `PARAMETER_G`: an output
parameter; `PUSHBUTTON`, `BUTTON_B`, `BUTTON_F`: a gate output) and, in the Control column, the jack or LED it
drives: `CV out 1`, `CV out 2` (Witch, Lich), `CV A out`, `CV B out` (Genius: its first two output parameters),
`Port n (output)` (Magus: the port becomes a 0-10 V output), `Push gate out + LED` (Modular), `Trigger out A`,
`Trigger out B` (Genius), `Gate out 1`, `Gate out 2` (Witch), `Gate out` (Lich), `Button 2 LED` (Witch, Lich);
`none (...)` where the device has no such jack, saying where the signal still is (an audio output).

A model that reads the device's buttons (params.json `"buttons"`, issue a13e3dbd: bernoulli-gate, poisson-cloud,
ufo, ufo-core, ufo-core-simple) has a row per button, named as GenPatch names it (`ButtonA`, `ButtonB`), with the
OwlProgram id it reads (`BUTTON_A`, `BUTTON_B`) and, in the Control column, the buttons and gate inputs that set it
(devices.md, "Buttons a patch reads"): `Pushbutton + push gate in` (Modular), `Button A + trigger in A`, `Button B
+ trigger in B` (Genius), `Button 1`, `Button 2` (Witch: its firmware reads no gate input), `Button 1 + gate in 1`,
`Button 2 + gate in 2` (Lich); `none (...)` where the device has none (the Magus; the Modular's second button).

Platforms (D1): Modular OWL1; Genius OWL3; Witch, Magus and Lich OWL2 or OWL3 as the unit runs, with the
OWL2 panels' ids. The Witch3 firmware has no panel code, so on an OWL3 Witch these mappings do not hold; that is
recorded (devices.md), not designed for.

## Modular

waveguide-string is not built for the Modular (D36: about 2 MB of string delays on its Gen route against the
Modular's 1M, and over the OWL1 CPU budget by estimate), nor are householder-fdn-16, sature-delay and
aether-drift (D45: their delays need more than the Modular's 1M of external RAM on either route), nor is
aether-particle (its two 20 s grain buffers are 8 MB on either route; its DESIGN.md), nor is delays-delays (D71:
three 1 MB delay lines on either route): their rows are listed with their defaults and "not on the Modular", and
no control.

| Model | Parameter | OwlProgram id | Control |
|---|---|---|---|
| aether-drift | mix | `PARAMETER_A` | none (default 50; not on the Modular, D45) |
| aether-drift | del_time | `PARAMETER_B` | none (default 40; not on the Modular, D45) |
| aether-drift | del_fb | `PARAMETER_C` | none (default 60; not on the Modular, D45) |
| aether-drift | rev_size | `PARAMETER_D` | none (default 85; not on the Modular, D45) |
| aether-drift | rev_mod | `PARAMETER_E` | none (default 40; not on the Modular, D45) |
| aether-drift | del_damp | `PARAMETER_AA` | none (default 30; not on the Modular, D45) |
| aether-drift | del_to_rev | `PARAMETER_AB` | none (default 50; not on the Modular, D45) |
| aether-drift | del_vol | `PARAMETER_AC` | none (default -6; not on the Modular, D45) |
| aether-drift | rev_vol | `PARAMETER_AD` | none (default -6; not on the Modular, D45) |
| aether-drift | rev_diff | `PARAMETER_AE` | none (default 85; not on the Modular, D45) |
| aether-drift | rev_damp | `PARAMETER_AF` | none (default 40; not on the Modular, D45) |
| aether-drift | gainout | `PARAMETER_AG` | none (default 0; not on the Modular, D45) |
| aether-particle | g_density | `PARAMETER_A` | none (default 4; not on the Modular) |
| aether-particle | g_size | `PARAMETER_B` | none (default 200; not on the Modular) |
| aether-particle | g_pos | `PARAMETER_C` | none (default 10; not on the Modular) |
| aether-particle | g_pitch | `PARAMETER_D` | none (default 1; not on the Modular) |
| aether-particle | g_mix | `PARAMETER_E` | none (default 50; not on the Modular) |
| aether-particle | g_std_density | `PARAMETER_AA` | none (default 20; not on the Modular) |
| aether-particle | g_std_size | `PARAMETER_AB` | none (default 50; not on the Modular) |
| aether-particle | g_std_pos | `PARAMETER_AC` | none (default 5; not on the Modular) |
| aether-particle | g_window | `PARAMETER_AD` | none (default 0.5; not on the Modular) |
| aether-particle | g_regen | `PARAMETER_AE` | none (default 40; not on the Modular) |
| aether-particle | g_prob | `PARAMETER_AF` | none (default 100; not on the Modular) |
| aether-particle | r_mix | `PARAMETER_AG` | none (default 40; not on the Modular) |
| aether-particle | freeze | `PARAMETER_AH` | none (default 0; not on the Modular) |
| aether-particle | r_size | `PARAMETER_BA` | none (default 50; not on the Modular) |
| aether-particle | r_decay | `PARAMETER_BB` | none (default 60; not on the Modular) |
| aether-particle | r_tilt | `PARAMETER_BC` | none (default 0; not on the Modular) |
| aether-particle | r_speed | `PARAMETER_BD` | none (default 1; not on the Modular) |
| aether-particle | g_crush | `PARAMETER_BE` | none (default 30; not on the Modular) |
| aether-particle | r_absorb | `PARAMETER_BF` | none (default 40; not on the Modular) |
| aether-particle | r_depth | `PARAMETER_BG` | none (default 2; not on the Modular) |
| aether-particle | g_skew | `PARAMETER_BH` | none (default 0; not on the Modular) |
| aether-particle | clear | `PARAMETER_CA` | none (default 0; not on the Modular) |
| aether-particle | gainout | `PARAMETER_CB` | none (default 0; not on the Modular) |
| bernoulli-gate | probability | `PARAMETER_A` | Knob + CV A |
| bernoulli-gate | trigmode | `PARAMETER_B` | Knob + CV B |
| bernoulli-gate | frequency | `PARAMETER_C` | Knob + CV C |
| bernoulli-gate | state> | `PARAMETER_F` | none (no CV out) |
| bernoulli-gate | gate1> | `PUSHBUTTON` | Push gate out + LED |
| bernoulli-gate | gate2> | `BUTTON_B` | none (pulse B on audio out R) |
| bernoulli-gate | gate2f> | `BUTTON_F` | none (pulse B on audio out R) |
| bernoulli-gate | ButtonA | `BUTTON_A` | Pushbutton + push gate in |
| cswitch-tremolo | rate | `PARAMETER_A` | Knob + CV A |
| cswitch-tremolo | depth | `PARAMETER_B` | Knob + CV B |
| cswitch-tremolo | pwm | `PARAMETER_C` | Knob + CV C |
| cswitch-tremolo | filter_depth | `PARAMETER_D` | Knob + CV D |
| cswitch-tremolo | slope | `PARAMETER_E` | none (default 2) |
| cswitch-tremolo | time_rand | `PARAMETER_AA` | none (default 0) |
| cswitch-tremolo | rand_pan | `PARAMETER_AB` | none (default 1) |
| cswitch-tremolo | min_freq | `PARAMETER_AC` | none (default 200) |
| cswitch-tremolo | max_freq | `PARAMETER_AD` | none (default 4000) |
| cswitch-tremolo | q | `PARAMETER_AE` | none (default 10) |
| cswitch-tremolo | reset | `PARAMETER_AF` | none (default 0) |
| cswitch-tremolo | env> | `PARAMETER_F` | none (no CV out) |
| cswitch-tremolo | gate3> | `PUSHBUTTON` | Push gate out + LED |
| curvature-shaper | shape | `PARAMETER_A` | Knob + CV A |
| curvature-shaper | steepness | `PARAMETER_B` | Knob + CV B |
| curvature-shaper | a | `PARAMETER_C` | Knob + CV C |
| curvature-shaper | b | `PARAMETER_D` | Knob + CV D |
| curvature-shaper | clamp_in | `PARAMETER_E` | none (default 1) |
| delays-delays | mix | `PARAMETER_A` | none (default 0.5; not on the Modular, D71) |
| delays-delays | feedback | `PARAMETER_B` | none (default 0; not on the Modular, D71) |
| delays-delays | f_mix | `PARAMETER_C` | none (default 0; not on the Modular, D71) |
| delays-delays | f_end | `PARAMETER_D` | none (default 800; not on the Modular, D71) |
| delays-delays | spread | `PARAMETER_E` | none (default 0; not on the Modular, D71) |
| delays-delays | f_type | `PARAMETER_AA` | none (default 0; not on the Modular, D71) |
| delays-delays | res | `PARAMETER_AB` | none (default 0; not on the Modular, D71) |
| delays-delays | f_start | `PARAMETER_AC` | none (default 16000; not on the Modular, D71) |
| delays-delays | f_direction | `PARAMETER_AD` | none (default 0; not on the Modular, D71) |
| delays-delays | gain | `PARAMETER_AE` | none (default 1; not on the Modular, D71) |
| delays-delays | ducking | `PARAMETER_AF` | none (default 0; not on the Modular, D71) |
| delays-delays | mc_mode | `PARAMETER_AG` | none (default 0; not on the Modular, D71) |
| delays-delays | clear | `PARAMETER_AH` | none (default 0; not on the Modular, D71) |
| delays-delays | offset | `PARAMETER_BE` | none (default 0; not on the Modular, D71) |
| delays-delays | smooth_time | `PARAMETER_BF` | none (default 0.9; not on the Modular, D71) |
| delays-delays | gate18> | `PUSHBUTTON` | none (not on the Modular, D71) |
| delays-delays | gate17> | `BUTTON_B` | none (not on the Modular, D71) |
| delays-delays | gate17f> | `BUTTON_F` | none (not on the Modular, D71) |
| delays-delays | hit_amp> | `PARAMETER_F` | none (not on the Modular, D71) |
| erbeverb-clone | size | `PARAMETER_A` | Knob + CV A |
| erbeverb-clone | decay | `PARAMETER_B` | Knob + CV B |
| erbeverb-clone | absorb | `PARAMETER_C` | Knob + CV C |
| erbeverb-clone | tilt | `PARAMETER_AC` | none (default 0) |
| erbeverb-clone | predelay | `PARAMETER_E` | none (default 10) |
| erbeverb-clone | speed | `PARAMETER_AA` | none (default 1) |
| erbeverb-clone | depth | `PARAMETER_AB` | none (default 2) |
| erbeverb-clone | mix_rev | `PARAMETER_D` | Knob + CV D |
| frost-machine | p_size | `PARAMETER_A` | Knob + CV A |
| frost-machine | p_decay_pct | `PARAMETER_B` | Knob + CV B |
| frost-machine | p_fuzz_db | `PARAMETER_C` | Knob + CV C |
| frost-machine | p_mix_pct | `PARAMETER_D` | Knob + CV D |
| frost-machine | p_gain_wet_db | `PARAMETER_E` | none (default 0) |
| frost-machine | p_mod_ms | `PARAMETER_AA` | none (default 6) |
| frost-machine | p_mod_hz | `PARAMETER_AB` | none (default 0.2) |
| frost-machine | p_damp_hz | `PARAMETER_AC` | none (default 3000) |
| frost-machine | p_fuzz_hz | `PARAMETER_AD` | none (default 800) |
| frost-machine | p_pump_db | `PARAMETER_AE` | none (default -30) |
| frost-machine | p_release_ms | `PARAMETER_AF` | none (default 2000) |
| householder-fdn-16 | size | `PARAMETER_A` | none (default 1; not on the Modular, D45) |
| householder-fdn-16 | decay | `PARAMETER_B` | none (default 4.5; not on the Modular, D45) |
| householder-fdn-16 | damping | `PARAMETER_C` | none (default 0.35; not on the Modular, D45) |
| householder-fdn-16 | mix | `PARAMETER_D` | none (default 50; not on the Modular, D45) |
| householder-fdn-16 | mod_amt | `PARAMETER_E` | none (default 3; not on the Modular, D45) |
| householder-fdn-16 | mod_rate | `PARAMETER_AA` | none (default 0.7; not on the Modular, D45) |
| hp_butterworth | freq | `PARAMETER_A` | Knob + CV A |
| hp_butterworth | smooth | `PARAMETER_B` | Knob + CV B |
| lorenz-rossler-chaos | speed | `PARAMETER_A` | Knob + CV A |
| lorenz-rossler-chaos | param_rho | `PARAMETER_B` | Knob + CV B |
| lorenz-rossler-chaos | drive | `PARAMETER_C` | Knob + CV C |
| lorenz-rossler-chaos | system | `PARAMETER_D` | Knob + CV D |
| lorenz-rossler-chaos | inject | `PARAMETER_E` | none (default 0) |
| lorenz-rossler-chaos | z> | `PARAMETER_F` | none (no CV out) |
| lorenz-rossler-chaos | gate4> | `PUSHBUTTON` | Push gate out + LED |
| lp_butterworth | freq | `PARAMETER_A` | Knob + CV A |
| lp_butterworth | smooth | `PARAMETER_B` | Knob + CV B |
| offset-spline-random | frequency | `PARAMETER_A` | Knob + CV A |
| offset-spline-random | range | `PARAMETER_B` | Knob + CV B |
| offset-spline-random | amp | `PARAMETER_C` | Knob + CV C |
| offset-spline-random | mode | `PARAMETER_D` | Knob + CV D |
| offset-spline-random | trigmode | `PARAMETER_E` | none (default 0) |
| offset-spline-random | spline> | `PARAMETER_F` | none (no CV out; on audio out L) |
| offset-spline-random | gate2> | `PUSHBUTTON` | Push gate out + LED |
| poisson-cloud | interval | `PARAMETER_A` | Knob + CV A |
| poisson-cloud | jitter | `PARAMETER_B` | Knob + CV B |
| poisson-cloud | occurrences | `PARAMETER_C` | Knob + CV C |
| poisson-cloud | loop | `PARAMETER_D` | Knob + CV D |
| poisson-cloud | width | `PARAMETER_E` | none (default 0.5) |
| poisson-cloud | count> | `PARAMETER_F` | none (no CV out) |
| poisson-cloud | active> | `PARAMETER_G` | none (no CV out; activity on audio out R) |
| poisson-cloud | gate1> | `PUSHBUTTON` | Push gate out + LED |
| poisson-cloud | ButtonA | `BUTTON_A` | Pushbutton + push gate in |
| poisson-cloud | ButtonB | `BUTTON_B` | none (one button; stop on audio in 2) |
| precision-svf-48db | frequency | `PARAMETER_A` | Knob + CV A |
| precision-svf-48db | mode | `PARAMETER_B` | Knob + CV B |
| precision-svf-48db | mix | `PARAMETER_C` | Knob + CV C |
| precision-svf-48db | gain | `PARAMETER_D` | Knob + CV D |
| precision-svf-48db | drive | `PARAMETER_E` | none (default 0) |
| precision-svf-48db | width | `PARAMETER_AA` | none (default 0) |
| precision-svf-48db | agc | `PARAMETER_AB` | none (default 0.5) |
| precision-svf-48db | smooth | `PARAMETER_AC` | none (default 50) |
| pulsar-synth | f0 | `PARAMETER_A` | Knob + CV A |
| pulsar-synth | formant_f | `PARAMETER_B` | Knob + CV B |
| pulsar-synth | duty_ratio | `PARAMETER_C` | Knob + CV C |
| pulsar-synth | masking | `PARAMETER_D` | Knob + CV D |
| pulsar-synth | wave_shape | `PARAMETER_E` | none (default 0) |
| pulsar-synth | win_type | `PARAMETER_AA` | none (default 1) |
| pulsar-synth | pan_spread | `PARAMETER_AB` | none (default 0.5) |
| sature-delay | time | `PARAMETER_A` | none (default 250; not on the Modular, D45) |
| sature-delay | fb | `PARAMETER_B` | none (default 0.5; not on the Modular, D45) |
| sature-delay | crush | `PARAMETER_C` | none (default 0; not on the Modular, D45) |
| sature-delay | mix_bal | `PARAMETER_D` | none (default 0.5; not on the Modular, D45) |
| sature-delay | tilt | `PARAMETER_E` | none (default 0; not on the Modular, D45) |
| sature-delay | mode | `PARAMETER_AA` | none (default 0; not on the Modular, D45) |
| sature-delay | freq | `PARAMETER_AB` | none (default 1000; not on the Modular, D45) |
| sature-delay | diff | `PARAMETER_AC` | none (default 0; not on the Modular, D45) |
| sature-delay | pingpong | `PARAMETER_AD` | none (default 0; not on the Modular, D45) |
| tape-hysteresis | drive | `PARAMETER_A` | Knob + CV A |
| tape-hysteresis | bias | `PARAMETER_B` | Knob + CV B |
| tape-hysteresis | coercivity | `PARAMETER_C` | Knob + CV C |
| tape-hysteresis | gainout | `PARAMETER_D` | Knob + CV D |
| tape-hysteresis | mix_pct | `PARAMETER_E` | none (default 100) |
| tape-hysteresis | remanence | `PARAMETER_AA` | none (default 0.25) |
| tape-hysteresis | speed_khz | `PARAMETER_AB` | none (default 15) |
| ufo | freq | `PARAMETER_A` | Knob + CV A |
| ufo | lfosel | `PARAMETER_B` | Knob + CV B |
| ufo | exp1 | `PARAMETER_C` | Knob + CV C |
| ufo | exp2 | `PARAMETER_D` | Knob + CV D |
| ufo | gain | `PARAMETER_E` | none (default 1) |
| ufo | expc | `PARAMETER_AA` | none (default 1) |
| ufo | offset | `PARAMETER_AB` | none (default 0) |
| ufo | oneshot | `PARAMETER_AC` | none (default 0) |
| ufo | shotnumbers | `PARAMETER_AD` | none (default 1) |
| ufo | invert | `PARAMETER_AE` | none (default 0) |
| ufo | unipolar | `PARAMETER_AF` | none (default 0) |
| ufo | trig | `PARAMETER_AG` | none (default 0) |
| ufo | ButtonA | `BUTTON_A` | Pushbutton + push gate in |
| ufo-core | freq | `PARAMETER_A` | Knob + CV A |
| ufo-core | lfosel | `PARAMETER_B` | Knob + CV B |
| ufo-core | exp1 | `PARAMETER_C` | Knob + CV C |
| ufo-core | exp2 | `PARAMETER_D` | Knob + CV D |
| ufo-core | gain | `PARAMETER_E` | none (default 1) |
| ufo-core | expc | `PARAMETER_AA` | none (default 1) |
| ufo-core | offset | `PARAMETER_AB` | none (default 0) |
| ufo-core | oneshot | `PARAMETER_AC` | none (default 0) |
| ufo-core | shotnumbers | `PARAMETER_AD` | none (default 1) |
| ufo-core | invert | `PARAMETER_AE` | none (default 0) |
| ufo-core | unipolar | `PARAMETER_AF` | none (default 0) |
| ufo-core | trig | `PARAMETER_AG` | none (default 0) |
| ufo-core | ButtonA | `BUTTON_A` | Pushbutton + push gate in |
| ufo-core-simple | freq | `PARAMETER_A` | Knob + CV A |
| ufo-core-simple | exp1 | `PARAMETER_B` | Knob + CV B |
| ufo-core-simple | expc | `PARAMETER_C` | Knob + CV C |
| ufo-core-simple | shotnumbers | `PARAMETER_D` | Knob + CV D |
| ufo-core-simple | oneshot | `PARAMETER_E` | none (default 0) |
| ufo-core-simple | trig | `PARAMETER_AA` | none (default 0) |
| ufo-core-simple | ButtonA | `BUTTON_A` | Pushbutton + push gate in |
| volt-drama | drive | `PARAMETER_A` | Knob + CV A |
| volt-drama | cutoff | `PARAMETER_B` | Knob + CV B |
| volt-drama | feedback | `PARAMETER_C` | Knob + CV C |
| volt-drama | time | `PARAMETER_D` | Knob + CV D |
| volt-drama | mix_global | `PARAMETER_E` | none (default 50) |
| volt-drama | shape | `PARAMETER_AA` | none (default 0.5) |
| volt-drama | gainout | `PARAMETER_AB` | none (default 0) |
| volt-drama | spread | `PARAMETER_AC` | none (default 10) |
| volt-drama | uni_mix | `PARAMETER_AD` | none (default 50) |
| volt-drama | uni_detune | `PARAMETER_AE` | none (default 30) |
| volt-drama | uni_width | `PARAMETER_AF` | none (default 100) |
| volt-syphon | freq_main | `PARAMETER_A` | Knob + CV A |
| volt-syphon | freq_main_amp | `PARAMETER_B` | Knob + CV B |
| volt-syphon | autofollow | `PARAMETER_C` | Knob + CV C |
| volt-syphon | sag | `PARAMETER_D` | Knob + CV D |
| volt-syphon | mix | `PARAMETER_E` | none (default 100) |
| volt-syphon | freq_min | `PARAMETER_AA` | none (default 80) |
| volt-syphon | freq_max | `PARAMETER_AB` | none (default 800) |
| volt-syphon | gate | `PARAMETER_AC` | none (default 0) |
| volt-syphon | instability | `PARAMETER_AD` | none (default 20) |
| volt-syphon | tone | `PARAMETER_AE` | none (default 50) |
| volt-syphon | compression | `PARAMETER_AF` | none (default 50) |
| volt-syphon | selfmod | `PARAMETER_AG` | none (default 0) |
| volt-syphon | gainout | `PARAMETER_AH` | none (default 0) |
| volt-syphon | rise | `PARAMETER_BE` | none (default 2) |
| volt-syphon | fall | `PARAMETER_BF` | none (default 500) |
| volt-syphon | gate_gainin | `PARAMETER_BG` | none (default 3) |
| waveguide-string | freq | `PARAMETER_A` | none (default 110; not on the Modular, D36) |
| waveguide-string | detune | `PARAMETER_B` | none (default 5; not on the Modular, D36) |
| waveguide-string | decay_time | `PARAMETER_C` | none (default 3.5; not on the Modular, D36) |
| waveguide-string | damping | `PARAMETER_D` | none (default 0.3; not on the Modular, D36) |
| waveguide-string | stiffness | `PARAMETER_E` | none (default 0.15; not on the Modular, D36) |
| waveguide-string | pick_pos | `PARAMETER_AA` | none (default 0.22; not on the Modular, D36) |
| waveguide-string | strike_res | `PARAMETER_AB` | none (default 0.5; not on the Modular, D36) |
| waveguide-string | nl_bridge | `PARAMETER_AC` | none (default 0.25; not on the Modular, D36) |
| waveguide-string | trig | `PARAMETER_AD` | none (default 0; not on the Modular, D36) |
| waveguide-string | mix_pct | `PARAMETER_AE` | none (default 100; not on the Modular, D36) |
| zdf-diode-ladder | cutoff | `PARAMETER_A` | Knob + CV A |
| zdf-diode-ladder | resonance | `PARAMETER_B` | Knob + CV B |
| zdf-diode-ladder | drive | `PARAMETER_C` | Knob + CV C |
| zdf-diode-ladder | env_mod | `PARAMETER_D` | Knob + CV D |
| zdf-diode-ladder | accent | `PARAMETER_E` | none (default 0) |

## Genius

| Model | Parameter | OwlProgram id | Control |
|---|---|---|---|
| aether-drift | mix | `PARAMETER_A` | Encoder 1 (at load) |
| aether-drift | del_time | `PARAMETER_B` | Encoder 2 (at load) |
| aether-drift | del_fb | `PARAMETER_C` | Encoder (select), CV B in |
| aether-drift | rev_size | `PARAMETER_D` | Encoder (select) |
| aether-drift | rev_mod | `PARAMETER_E` | Encoder (select) |
| aether-drift | del_damp | `PARAMETER_AA` | Encoder (select), CV A in |
| aether-drift | del_to_rev | `PARAMETER_AB` | Encoder (select) |
| aether-drift | del_vol | `PARAMETER_AC` | Encoder (select) |
| aether-drift | rev_vol | `PARAMETER_AD` | Encoder (select) |
| aether-drift | rev_diff | `PARAMETER_AE` | Encoder (select) |
| aether-drift | rev_damp | `PARAMETER_AF` | Encoder (select) |
| aether-drift | gainout | `PARAMETER_AG` | Encoder (select) |
| aether-particle | g_density | `PARAMETER_A` | Encoder 1 (at load) |
| aether-particle | g_size | `PARAMETER_B` | Encoder 2 (at load) |
| aether-particle | g_pos | `PARAMETER_C` | Encoder (select) |
| aether-particle | g_pitch | `PARAMETER_D` | Encoder (select) |
| aether-particle | g_mix | `PARAMETER_E` | Encoder (select) |
| aether-particle | g_std_density | `PARAMETER_AA` | Encoder (select) |
| aether-particle | g_std_size | `PARAMETER_AB` | Encoder (select) |
| aether-particle | g_std_pos | `PARAMETER_AC` | Encoder (select) |
| aether-particle | g_window | `PARAMETER_AD` | Encoder (select) |
| aether-particle | g_regen | `PARAMETER_AE` | Encoder (select) |
| aether-particle | g_prob | `PARAMETER_AF` | Encoder (select) |
| aether-particle | r_mix | `PARAMETER_AG` | Encoder (select) |
| aether-particle | freeze | `PARAMETER_AH` | Encoder (select), CV B in |
| aether-particle | r_size | `PARAMETER_BA` | Encoder (select) |
| aether-particle | r_decay | `PARAMETER_BB` | Encoder (select) |
| aether-particle | r_tilt | `PARAMETER_BC` | Encoder (select) |
| aether-particle | r_speed | `PARAMETER_BD` | Encoder (select) |
| aether-particle | g_crush | `PARAMETER_BE` | Encoder (select) |
| aether-particle | r_absorb | `PARAMETER_BF` | Encoder (select) |
| aether-particle | r_depth | `PARAMETER_BG` | Encoder (select) |
| aether-particle | g_skew | `PARAMETER_BH` | Encoder (select) |
| aether-particle | clear | `PARAMETER_CA` | Encoder (select), CV A in |
| aether-particle | gainout | `PARAMETER_CB` | Encoder (select) |
| bernoulli-gate | probability | `PARAMETER_A` | Encoder 1 (at load), CV B in |
| bernoulli-gate | trigmode | `PARAMETER_B` | Encoder 2 (at load) |
| bernoulli-gate | frequency | `PARAMETER_C` | Encoder (select), CV A in |
| bernoulli-gate | state> | `PARAMETER_F` | CV A out |
| bernoulli-gate | gate1> | `PUSHBUTTON` | Trigger out A |
| bernoulli-gate | gate2> | `BUTTON_B` | Trigger out B |
| bernoulli-gate | gate2f> | `BUTTON_F` | none (on trigger out B) |
| bernoulli-gate | ButtonA | `BUTTON_A` | Button A + trigger in A |
| cswitch-tremolo | rate | `PARAMETER_A` | Encoder 1 (at load) |
| cswitch-tremolo | depth | `PARAMETER_B` | Encoder 2 (at load), CV A in |
| cswitch-tremolo | pwm | `PARAMETER_C` | Encoder (select) |
| cswitch-tremolo | filter_depth | `PARAMETER_D` | Encoder (select), CV B in |
| cswitch-tremolo | slope | `PARAMETER_E` | Encoder (select) |
| cswitch-tremolo | time_rand | `PARAMETER_AA` | Encoder (select) |
| cswitch-tremolo | rand_pan | `PARAMETER_AB` | Encoder (select) |
| cswitch-tremolo | min_freq | `PARAMETER_AC` | Encoder (select) |
| cswitch-tremolo | max_freq | `PARAMETER_AD` | Encoder (select) |
| cswitch-tremolo | q | `PARAMETER_AE` | Encoder (select) |
| cswitch-tremolo | reset | `PARAMETER_AF` | Encoder (select) |
| cswitch-tremolo | env> | `PARAMETER_F` | CV A out |
| cswitch-tremolo | gate3> | `PUSHBUTTON` | Trigger out A |
| curvature-shaper | shape | `PARAMETER_A` | Encoder 1 (at load) |
| curvature-shaper | steepness | `PARAMETER_B` | Encoder 2 (at load) |
| curvature-shaper | a | `PARAMETER_C` | Encoder (select), CV A in |
| curvature-shaper | b | `PARAMETER_D` | Encoder (select), CV B in |
| curvature-shaper | clamp_in | `PARAMETER_E` | Encoder (select) |
| delays-delays | mix | `PARAMETER_A` | Encoder 1 (at load) |
| delays-delays | feedback | `PARAMETER_B` | Encoder 2 (at load) |
| delays-delays | f_mix | `PARAMETER_C` | Encoder (select) |
| delays-delays | f_end | `PARAMETER_D` | Encoder (select) |
| delays-delays | spread | `PARAMETER_E` | Encoder (select) |
| delays-delays | f_type | `PARAMETER_AA` | Encoder (select) |
| delays-delays | res | `PARAMETER_AB` | Encoder (select) |
| delays-delays | f_start | `PARAMETER_AC` | Encoder (select) |
| delays-delays | f_direction | `PARAMETER_AD` | Encoder (select) |
| delays-delays | gain | `PARAMETER_AE` | Encoder (select) |
| delays-delays | ducking | `PARAMETER_AF` | Encoder (select), CV B in |
| delays-delays | mc_mode | `PARAMETER_AG` | Encoder (select) |
| delays-delays | clear | `PARAMETER_AH` | Encoder (select), CV A in |
| delays-delays | offset | `PARAMETER_BE` | Encoder (select) |
| delays-delays | smooth_time | `PARAMETER_BF` | Encoder (select) |
| delays-delays | gate18> | `PUSHBUTTON` | Trigger out A |
| delays-delays | gate17> | `BUTTON_B` | Trigger out B |
| delays-delays | gate17f> | `BUTTON_F` | none (on trigger out B) |
| delays-delays | hit_amp> | `PARAMETER_F` | CV A out |
| erbeverb-clone | size | `PARAMETER_A` | Encoder 1 (at load) |
| erbeverb-clone | decay | `PARAMETER_B` | Encoder 2 (at load), CV B in |
| erbeverb-clone | absorb | `PARAMETER_C` | Encoder (select), CV A in |
| erbeverb-clone | tilt | `PARAMETER_AC` | Encoder (select) |
| erbeverb-clone | predelay | `PARAMETER_E` | Encoder (select) |
| erbeverb-clone | speed | `PARAMETER_AA` | Encoder (select) |
| erbeverb-clone | depth | `PARAMETER_AB` | Encoder (select) |
| erbeverb-clone | mix_rev | `PARAMETER_D` | Encoder (select) |
| frost-machine | p_size | `PARAMETER_A` | Encoder 1 (at load) |
| frost-machine | p_decay_pct | `PARAMETER_B` | Encoder 2 (at load), CV B in |
| frost-machine | p_fuzz_db | `PARAMETER_C` | Encoder (select) |
| frost-machine | p_mix_pct | `PARAMETER_D` | Encoder (select) |
| frost-machine | p_gain_wet_db | `PARAMETER_E` | Encoder (select) |
| frost-machine | p_mod_ms | `PARAMETER_AA` | Encoder (select) |
| frost-machine | p_mod_hz | `PARAMETER_AB` | Encoder (select) |
| frost-machine | p_damp_hz | `PARAMETER_AC` | Encoder (select), CV A in |
| frost-machine | p_fuzz_hz | `PARAMETER_AD` | Encoder (select) |
| frost-machine | p_pump_db | `PARAMETER_AE` | Encoder (select) |
| frost-machine | p_release_ms | `PARAMETER_AF` | Encoder (select) |
| householder-fdn-16 | size | `PARAMETER_A` | Encoder 1 (at load) |
| householder-fdn-16 | decay | `PARAMETER_B` | Encoder 2 (at load), CV B in |
| householder-fdn-16 | damping | `PARAMETER_C` | Encoder (select), CV A in |
| householder-fdn-16 | mix | `PARAMETER_D` | Encoder (select) |
| householder-fdn-16 | mod_amt | `PARAMETER_E` | Encoder (select) |
| householder-fdn-16 | mod_rate | `PARAMETER_AA` | Encoder (select) |
| hp_butterworth | freq | `PARAMETER_A` | Encoder 1 (at load), CV A in |
| hp_butterworth | smooth | `PARAMETER_B` | Encoder 2 (at load), CV B in |
| lorenz-rossler-chaos | speed | `PARAMETER_A` | Encoder 1 (at load) |
| lorenz-rossler-chaos | param_rho | `PARAMETER_B` | Encoder 2 (at load) |
| lorenz-rossler-chaos | drive | `PARAMETER_C` | Encoder (select), CV A in |
| lorenz-rossler-chaos | system | `PARAMETER_D` | Encoder (select) |
| lorenz-rossler-chaos | inject | `PARAMETER_E` | Encoder (select), CV B in |
| lorenz-rossler-chaos | z> | `PARAMETER_F` | CV A out |
| lorenz-rossler-chaos | gate4> | `PUSHBUTTON` | Trigger out A |
| lp_butterworth | freq | `PARAMETER_A` | Encoder 1 (at load), CV A in |
| lp_butterworth | smooth | `PARAMETER_B` | Encoder 2 (at load), CV B in |
| offset-spline-random | frequency | `PARAMETER_A` | Encoder 1 (at load), CV B in |
| offset-spline-random | range | `PARAMETER_B` | Encoder 2 (at load) |
| offset-spline-random | amp | `PARAMETER_C` | Encoder (select), CV A in |
| offset-spline-random | mode | `PARAMETER_D` | Encoder (select) |
| offset-spline-random | trigmode | `PARAMETER_E` | Encoder (select) |
| offset-spline-random | spline> | `PARAMETER_F` | CV A out |
| offset-spline-random | gate2> | `PUSHBUTTON` | Trigger out A |
| poisson-cloud | interval | `PARAMETER_A` | Encoder 1 (at load), CV A in |
| poisson-cloud | jitter | `PARAMETER_B` | Encoder 2 (at load), CV B in |
| poisson-cloud | occurrences | `PARAMETER_C` | Encoder (select) |
| poisson-cloud | loop | `PARAMETER_D` | Encoder (select) |
| poisson-cloud | width | `PARAMETER_E` | Encoder (select) |
| poisson-cloud | count> | `PARAMETER_F` | CV A out |
| poisson-cloud | active> | `PARAMETER_G` | CV B out |
| poisson-cloud | gate1> | `PUSHBUTTON` | Trigger out A |
| poisson-cloud | ButtonA | `BUTTON_A` | Button A + trigger in A |
| poisson-cloud | ButtonB | `BUTTON_B` | Button B + trigger in B |
| precision-svf-48db | frequency | `PARAMETER_A` | Encoder 1 (at load) |
| precision-svf-48db | mode | `PARAMETER_B` | Encoder 2 (at load) |
| precision-svf-48db | mix | `PARAMETER_C` | Encoder (select) |
| precision-svf-48db | gain | `PARAMETER_D` | Encoder (select) |
| precision-svf-48db | drive | `PARAMETER_E` | Encoder (select), CV B in |
| precision-svf-48db | width | `PARAMETER_AA` | Encoder (select) |
| precision-svf-48db | agc | `PARAMETER_AB` | Encoder (select), CV A in |
| precision-svf-48db | smooth | `PARAMETER_AC` | Encoder (select) |
| pulsar-synth | f0 | `PARAMETER_A` | Encoder 1 (at load), CV B in |
| pulsar-synth | formant_f | `PARAMETER_B` | Encoder 2 (at load) |
| pulsar-synth | duty_ratio | `PARAMETER_C` | Encoder (select), CV A in |
| pulsar-synth | masking | `PARAMETER_D` | Encoder (select) |
| pulsar-synth | wave_shape | `PARAMETER_E` | Encoder (select) |
| pulsar-synth | win_type | `PARAMETER_AA` | Encoder (select) |
| pulsar-synth | pan_spread | `PARAMETER_AB` | Encoder (select) |
| sature-delay | time | `PARAMETER_A` | Encoder 1 (at load) |
| sature-delay | fb | `PARAMETER_B` | Encoder 2 (at load) |
| sature-delay | crush | `PARAMETER_C` | Encoder (select), CV A in |
| sature-delay | mix_bal | `PARAMETER_D` | Encoder (select) |
| sature-delay | tilt | `PARAMETER_E` | Encoder (select) |
| sature-delay | mode | `PARAMETER_AA` | Encoder (select) |
| sature-delay | freq | `PARAMETER_AB` | Encoder (select) |
| sature-delay | diff | `PARAMETER_AC` | Encoder (select), CV B in |
| sature-delay | pingpong | `PARAMETER_AD` | Encoder (select) |
| tape-hysteresis | drive | `PARAMETER_A` | Encoder 1 (at load) |
| tape-hysteresis | bias | `PARAMETER_B` | Encoder 2 (at load), CV A in |
| tape-hysteresis | coercivity | `PARAMETER_C` | Encoder (select), CV B in |
| tape-hysteresis | gainout | `PARAMETER_D` | Encoder (select) |
| tape-hysteresis | mix_pct | `PARAMETER_E` | Encoder (select) |
| tape-hysteresis | remanence | `PARAMETER_AA` | Encoder (select) |
| tape-hysteresis | speed_khz | `PARAMETER_AB` | Encoder (select) |
| ufo | freq | `PARAMETER_A` | Encoder 1 (at load) |
| ufo | lfosel | `PARAMETER_B` | Encoder 2 (at load) |
| ufo | exp1 | `PARAMETER_C` | Encoder (select), CV A in |
| ufo | exp2 | `PARAMETER_D` | Encoder (select), CV B in |
| ufo | gain | `PARAMETER_E` | Encoder (select) |
| ufo | expc | `PARAMETER_AA` | Encoder (select) |
| ufo | offset | `PARAMETER_AB` | Encoder (select) |
| ufo | oneshot | `PARAMETER_AC` | Encoder (select) |
| ufo | shotnumbers | `PARAMETER_AD` | Encoder (select) |
| ufo | invert | `PARAMETER_AE` | Encoder (select) |
| ufo | unipolar | `PARAMETER_AF` | Encoder (select) |
| ufo | trig | `PARAMETER_AG` | Encoder (select) |
| ufo | ButtonA | `BUTTON_A` | Button A + trigger in A |
| ufo-core | freq | `PARAMETER_A` | Encoder 1 (at load) |
| ufo-core | lfosel | `PARAMETER_B` | Encoder 2 (at load) |
| ufo-core | exp1 | `PARAMETER_C` | Encoder (select), CV A in |
| ufo-core | exp2 | `PARAMETER_D` | Encoder (select), CV B in |
| ufo-core | gain | `PARAMETER_E` | Encoder (select) |
| ufo-core | expc | `PARAMETER_AA` | Encoder (select) |
| ufo-core | offset | `PARAMETER_AB` | Encoder (select) |
| ufo-core | oneshot | `PARAMETER_AC` | Encoder (select) |
| ufo-core | shotnumbers | `PARAMETER_AD` | Encoder (select) |
| ufo-core | invert | `PARAMETER_AE` | Encoder (select) |
| ufo-core | unipolar | `PARAMETER_AF` | Encoder (select) |
| ufo-core | trig | `PARAMETER_AG` | Encoder (select) |
| ufo-core | ButtonA | `BUTTON_A` | Button A + trigger in A |
| ufo-core-simple | freq | `PARAMETER_A` | Encoder 1 (at load) |
| ufo-core-simple | exp1 | `PARAMETER_B` | Encoder 2 (at load), CV A in |
| ufo-core-simple | expc | `PARAMETER_C` | Encoder (select), CV B in |
| ufo-core-simple | shotnumbers | `PARAMETER_D` | Encoder (select) |
| ufo-core-simple | oneshot | `PARAMETER_E` | Encoder (select) |
| ufo-core-simple | trig | `PARAMETER_AA` | Encoder (select) |
| ufo-core-simple | ButtonA | `BUTTON_A` | Button A + trigger in A |
| volt-drama | drive | `PARAMETER_A` | Encoder 1 (at load), CV B in |
| volt-drama | cutoff | `PARAMETER_B` | Encoder 2 (at load), CV A in |
| volt-drama | feedback | `PARAMETER_C` | Encoder (select) |
| volt-drama | time | `PARAMETER_D` | Encoder (select) |
| volt-drama | mix_global | `PARAMETER_E` | Encoder (select) |
| volt-drama | shape | `PARAMETER_AA` | Encoder (select) |
| volt-drama | gainout | `PARAMETER_AB` | Encoder (select) |
| volt-drama | spread | `PARAMETER_AC` | Encoder (select) |
| volt-drama | uni_mix | `PARAMETER_AD` | Encoder (select) |
| volt-drama | uni_detune | `PARAMETER_AE` | Encoder (select) |
| volt-drama | uni_width | `PARAMETER_AF` | Encoder (select) |
| volt-syphon | freq_main | `PARAMETER_A` | Encoder 1 (at load) |
| volt-syphon | freq_main_amp | `PARAMETER_B` | Encoder 2 (at load) |
| volt-syphon | autofollow | `PARAMETER_C` | Encoder (select), CV A in |
| volt-syphon | sag | `PARAMETER_D` | Encoder (select) |
| volt-syphon | mix | `PARAMETER_E` | Encoder (select) |
| volt-syphon | freq_min | `PARAMETER_AA` | Encoder (select) |
| volt-syphon | freq_max | `PARAMETER_AB` | Encoder (select) |
| volt-syphon | gate | `PARAMETER_AC` | Encoder (select) |
| volt-syphon | instability | `PARAMETER_AD` | Encoder (select) |
| volt-syphon | tone | `PARAMETER_AE` | Encoder (select) |
| volt-syphon | compression | `PARAMETER_AF` | Encoder (select), CV B in |
| volt-syphon | selfmod | `PARAMETER_AG` | Encoder (select) |
| volt-syphon | gainout | `PARAMETER_AH` | Encoder (select) |
| volt-syphon | rise | `PARAMETER_BE` | Encoder (select) |
| volt-syphon | fall | `PARAMETER_BF` | Encoder (select) |
| volt-syphon | gate_gainin | `PARAMETER_BG` | Encoder (select) |
| waveguide-string | freq | `PARAMETER_A` | Encoder 1 (at load) |
| waveguide-string | detune | `PARAMETER_B` | Encoder 2 (at load) |
| waveguide-string | decay_time | `PARAMETER_C` | Encoder (select), CV B in |
| waveguide-string | damping | `PARAMETER_D` | Encoder (select), CV A in |
| waveguide-string | stiffness | `PARAMETER_E` | Encoder (select) |
| waveguide-string | pick_pos | `PARAMETER_AA` | Encoder (select) |
| waveguide-string | strike_res | `PARAMETER_AB` | Encoder (select) |
| waveguide-string | nl_bridge | `PARAMETER_AC` | Encoder (select) |
| waveguide-string | trig | `PARAMETER_AD` | Encoder (select) |
| waveguide-string | mix_pct | `PARAMETER_AE` | Encoder (select) |
| zdf-diode-ladder | cutoff | `PARAMETER_A` | Encoder 1 (at load), CV B in |
| zdf-diode-ladder | resonance | `PARAMETER_B` | Encoder 2 (at load) |
| zdf-diode-ladder | drive | `PARAMETER_C` | Encoder (select) |
| zdf-diode-ladder | env_mod | `PARAMETER_D` | Encoder (select) |
| zdf-diode-ladder | accent | `PARAMETER_E` | Encoder (select), CV A in |

## Witch

| Model | Parameter | OwlProgram id | Control |
|---|---|---|---|
| aether-drift | mix | `PARAMETER_A` | Knob 1 + CV in 1 |
| aether-drift | del_time | `PARAMETER_B` | Knob 2 + CV in 2 |
| aether-drift | del_fb | `PARAMETER_C` | Knob 3 + CV in 3 |
| aether-drift | rev_size | `PARAMETER_D` | Knob 4 + CV in 4 |
| aether-drift | rev_mod | `PARAMETER_E` | Knob 5 |
| aether-drift | del_damp | `PARAMETER_AA` | none (default 30) |
| aether-drift | del_to_rev | `PARAMETER_AB` | none (default 50) |
| aether-drift | del_vol | `PARAMETER_AC` | none (default -6) |
| aether-drift | rev_vol | `PARAMETER_AD` | none (default -6) |
| aether-drift | rev_diff | `PARAMETER_AE` | none (default 85) |
| aether-drift | rev_damp | `PARAMETER_AF` | none (default 40) |
| aether-drift | gainout | `PARAMETER_AG` | none (default 0) |
| aether-particle | g_density | `PARAMETER_A` | Knob 1 + CV in 1 |
| aether-particle | g_size | `PARAMETER_B` | Knob 2 + CV in 2 |
| aether-particle | g_pos | `PARAMETER_C` | Knob 3 + CV in 3 |
| aether-particle | g_pitch | `PARAMETER_D` | Knob 4 + CV in 4 |
| aether-particle | g_mix | `PARAMETER_E` | Knob 5 |
| aether-particle | g_std_density | `PARAMETER_AA` | none (default 20) |
| aether-particle | g_std_size | `PARAMETER_AB` | none (default 50) |
| aether-particle | g_std_pos | `PARAMETER_AC` | none (default 5) |
| aether-particle | g_window | `PARAMETER_AD` | none (default 0.5) |
| aether-particle | g_regen | `PARAMETER_AE` | none (default 40) |
| aether-particle | g_prob | `PARAMETER_AF` | none (default 100) |
| aether-particle | r_mix | `PARAMETER_AG` | none (default 40) |
| aether-particle | freeze | `PARAMETER_AH` | none (default 0) |
| aether-particle | r_size | `PARAMETER_BA` | none (default 50) |
| aether-particle | r_decay | `PARAMETER_BB` | none (default 60) |
| aether-particle | r_tilt | `PARAMETER_BC` | none (default 0) |
| aether-particle | r_speed | `PARAMETER_BD` | none (default 1) |
| aether-particle | g_crush | `PARAMETER_BE` | none (default 30) |
| aether-particle | r_absorb | `PARAMETER_BF` | none (default 40) |
| aether-particle | r_depth | `PARAMETER_BG` | none (default 2) |
| aether-particle | g_skew | `PARAMETER_BH` | none (default 0) |
| aether-particle | clear | `PARAMETER_CA` | none (default 0) |
| aether-particle | gainout | `PARAMETER_CB` | none (default 0) |
| bernoulli-gate | probability | `PARAMETER_A` | Knob 1 + CV in 1 |
| bernoulli-gate | trigmode | `PARAMETER_B` | Knob 2 + CV in 2 |
| bernoulli-gate | frequency | `PARAMETER_C` | Knob 3 + CV in 3 |
| bernoulli-gate | state> | `PARAMETER_F` | CV out 1 |
| bernoulli-gate | gate1> | `PUSHBUTTON` | Gate out 1 |
| bernoulli-gate | gate2> | `BUTTON_B` | Button 2 LED |
| bernoulli-gate | gate2f> | `BUTTON_F` | Gate out 2 |
| bernoulli-gate | ButtonA | `BUTTON_A` | Button 1 |
| cswitch-tremolo | rate | `PARAMETER_A` | Knob 1 + CV in 1 |
| cswitch-tremolo | depth | `PARAMETER_B` | Knob 2 + CV in 2 |
| cswitch-tremolo | pwm | `PARAMETER_C` | Knob 3 + CV in 3 |
| cswitch-tremolo | filter_depth | `PARAMETER_D` | Knob 4 + CV in 4 |
| cswitch-tremolo | slope | `PARAMETER_E` | Knob 5 |
| cswitch-tremolo | time_rand | `PARAMETER_AA` | none (default 0) |
| cswitch-tremolo | rand_pan | `PARAMETER_AB` | none (default 1) |
| cswitch-tremolo | min_freq | `PARAMETER_AC` | none (default 200) |
| cswitch-tremolo | max_freq | `PARAMETER_AD` | none (default 4000) |
| cswitch-tremolo | q | `PARAMETER_AE` | none (default 10) |
| cswitch-tremolo | reset | `PARAMETER_AF` | none (default 0) |
| cswitch-tremolo | env> | `PARAMETER_F` | CV out 1 |
| cswitch-tremolo | gate3> | `PUSHBUTTON` | Gate out 1 |
| curvature-shaper | shape | `PARAMETER_A` | Knob 1 + CV in 1 |
| curvature-shaper | steepness | `PARAMETER_B` | Knob 2 + CV in 2 |
| curvature-shaper | a | `PARAMETER_C` | Knob 3 + CV in 3 |
| curvature-shaper | b | `PARAMETER_D` | Knob 4 + CV in 4 |
| curvature-shaper | clamp_in | `PARAMETER_E` | Knob 5 |
| delays-delays | mix | `PARAMETER_A` | Knob 1 + CV in 1 |
| delays-delays | feedback | `PARAMETER_B` | Knob 2 + CV in 2 |
| delays-delays | f_mix | `PARAMETER_C` | Knob 3 + CV in 3 |
| delays-delays | f_end | `PARAMETER_D` | Knob 4 + CV in 4 |
| delays-delays | spread | `PARAMETER_E` | Knob 5 |
| delays-delays | f_type | `PARAMETER_AA` | none (default 0) |
| delays-delays | res | `PARAMETER_AB` | none (default 0) |
| delays-delays | f_start | `PARAMETER_AC` | none (default 16000) |
| delays-delays | f_direction | `PARAMETER_AD` | none (default 0) |
| delays-delays | gain | `PARAMETER_AE` | none (default 1) |
| delays-delays | ducking | `PARAMETER_AF` | none (default 0) |
| delays-delays | mc_mode | `PARAMETER_AG` | none (default 0) |
| delays-delays | clear | `PARAMETER_AH` | none (default 0) |
| delays-delays | offset | `PARAMETER_BE` | none (default 0) |
| delays-delays | smooth_time | `PARAMETER_BF` | none (default 0.9) |
| delays-delays | gate18> | `PUSHBUTTON` | Gate out 1 |
| delays-delays | gate17> | `BUTTON_B` | Button 2 LED |
| delays-delays | gate17f> | `BUTTON_F` | Gate out 2 |
| delays-delays | hit_amp> | `PARAMETER_F` | CV out 1 |
| erbeverb-clone | size | `PARAMETER_A` | Knob 1 + CV in 1 |
| erbeverb-clone | decay | `PARAMETER_B` | Knob 2 + CV in 2 |
| erbeverb-clone | absorb | `PARAMETER_C` | Knob 3 + CV in 3 |
| erbeverb-clone | tilt | `PARAMETER_AC` | none (default 0) |
| erbeverb-clone | predelay | `PARAMETER_E` | Knob 5 |
| erbeverb-clone | speed | `PARAMETER_AA` | none (default 1) |
| erbeverb-clone | depth | `PARAMETER_AB` | none (default 2) |
| erbeverb-clone | mix_rev | `PARAMETER_D` | Knob 4 + CV in 4 |
| frost-machine | p_size | `PARAMETER_A` | Knob 1 + CV in 1 |
| frost-machine | p_decay_pct | `PARAMETER_B` | Knob 2 + CV in 2 |
| frost-machine | p_fuzz_db | `PARAMETER_C` | Knob 3 + CV in 3 |
| frost-machine | p_mix_pct | `PARAMETER_D` | Knob 4 + CV in 4 |
| frost-machine | p_gain_wet_db | `PARAMETER_E` | Knob 5 |
| frost-machine | p_mod_ms | `PARAMETER_AA` | none (default 6) |
| frost-machine | p_mod_hz | `PARAMETER_AB` | none (default 0.2) |
| frost-machine | p_damp_hz | `PARAMETER_AC` | none (default 3000) |
| frost-machine | p_fuzz_hz | `PARAMETER_AD` | none (default 800) |
| frost-machine | p_pump_db | `PARAMETER_AE` | none (default -30) |
| frost-machine | p_release_ms | `PARAMETER_AF` | none (default 2000) |
| householder-fdn-16 | size | `PARAMETER_A` | Knob 1 + CV in 1 |
| householder-fdn-16 | decay | `PARAMETER_B` | Knob 2 + CV in 2 |
| householder-fdn-16 | damping | `PARAMETER_C` | Knob 3 + CV in 3 |
| householder-fdn-16 | mix | `PARAMETER_D` | Knob 4 + CV in 4 |
| householder-fdn-16 | mod_amt | `PARAMETER_E` | Knob 5 |
| householder-fdn-16 | mod_rate | `PARAMETER_AA` | none (default 0.7) |
| hp_butterworth | freq | `PARAMETER_A` | Knob 1 + CV in 1 |
| hp_butterworth | smooth | `PARAMETER_B` | Knob 2 + CV in 2 |
| lorenz-rossler-chaos | speed | `PARAMETER_A` | Knob 1 + CV in 1 |
| lorenz-rossler-chaos | param_rho | `PARAMETER_B` | Knob 2 + CV in 2 |
| lorenz-rossler-chaos | drive | `PARAMETER_C` | Knob 3 + CV in 3 |
| lorenz-rossler-chaos | system | `PARAMETER_D` | Knob 4 + CV in 4 |
| lorenz-rossler-chaos | inject | `PARAMETER_E` | Knob 5 |
| lorenz-rossler-chaos | z> | `PARAMETER_F` | CV out 1 |
| lorenz-rossler-chaos | gate4> | `PUSHBUTTON` | Gate out 1 |
| lp_butterworth | freq | `PARAMETER_A` | Knob 1 + CV in 1 |
| lp_butterworth | smooth | `PARAMETER_B` | Knob 2 + CV in 2 |
| offset-spline-random | frequency | `PARAMETER_A` | Knob 1 + CV in 1 |
| offset-spline-random | range | `PARAMETER_B` | Knob 2 + CV in 2 |
| offset-spline-random | amp | `PARAMETER_C` | Knob 3 + CV in 3 |
| offset-spline-random | mode | `PARAMETER_D` | Knob 4 + CV in 4 |
| offset-spline-random | trigmode | `PARAMETER_E` | Knob 5 |
| offset-spline-random | spline> | `PARAMETER_F` | CV out 1 |
| offset-spline-random | gate2> | `PUSHBUTTON` | Gate out 1 |
| poisson-cloud | interval | `PARAMETER_A` | Knob 1 + CV in 1 |
| poisson-cloud | jitter | `PARAMETER_B` | Knob 2 + CV in 2 |
| poisson-cloud | occurrences | `PARAMETER_C` | Knob 3 + CV in 3 |
| poisson-cloud | loop | `PARAMETER_D` | Knob 4 + CV in 4 |
| poisson-cloud | width | `PARAMETER_E` | Knob 5 |
| poisson-cloud | count> | `PARAMETER_F` | CV out 1 |
| poisson-cloud | active> | `PARAMETER_G` | CV out 2 |
| poisson-cloud | gate1> | `PUSHBUTTON` | Gate out 1 |
| poisson-cloud | ButtonA | `BUTTON_A` | Button 1 |
| poisson-cloud | ButtonB | `BUTTON_B` | Button 2 |
| precision-svf-48db | frequency | `PARAMETER_A` | Knob 1 + CV in 1 |
| precision-svf-48db | mode | `PARAMETER_B` | Knob 2 + CV in 2 |
| precision-svf-48db | mix | `PARAMETER_C` | Knob 3 + CV in 3 |
| precision-svf-48db | gain | `PARAMETER_D` | Knob 4 + CV in 4 |
| precision-svf-48db | drive | `PARAMETER_E` | Knob 5 |
| precision-svf-48db | width | `PARAMETER_AA` | none (default 0) |
| precision-svf-48db | agc | `PARAMETER_AB` | none (default 0.5) |
| precision-svf-48db | smooth | `PARAMETER_AC` | none (default 50) |
| pulsar-synth | f0 | `PARAMETER_A` | Knob 1 + CV in 1 |
| pulsar-synth | formant_f | `PARAMETER_B` | Knob 2 + CV in 2 |
| pulsar-synth | duty_ratio | `PARAMETER_C` | Knob 3 + CV in 3 |
| pulsar-synth | masking | `PARAMETER_D` | Knob 4 + CV in 4 |
| pulsar-synth | wave_shape | `PARAMETER_E` | Knob 5 |
| pulsar-synth | win_type | `PARAMETER_AA` | none (default 1) |
| pulsar-synth | pan_spread | `PARAMETER_AB` | none (default 0.5) |
| sature-delay | time | `PARAMETER_A` | Knob 1 + CV in 1 |
| sature-delay | fb | `PARAMETER_B` | Knob 2 + CV in 2 |
| sature-delay | crush | `PARAMETER_C` | Knob 3 + CV in 3 |
| sature-delay | mix_bal | `PARAMETER_D` | Knob 4 + CV in 4 |
| sature-delay | tilt | `PARAMETER_E` | Knob 5 |
| sature-delay | mode | `PARAMETER_AA` | none (default 0) |
| sature-delay | freq | `PARAMETER_AB` | none (default 1000) |
| sature-delay | diff | `PARAMETER_AC` | none (default 0) |
| sature-delay | pingpong | `PARAMETER_AD` | none (default 0) |
| tape-hysteresis | drive | `PARAMETER_A` | Knob 1 + CV in 1 |
| tape-hysteresis | bias | `PARAMETER_B` | Knob 2 + CV in 2 |
| tape-hysteresis | coercivity | `PARAMETER_C` | Knob 3 + CV in 3 |
| tape-hysteresis | gainout | `PARAMETER_D` | Knob 4 + CV in 4 |
| tape-hysteresis | mix_pct | `PARAMETER_E` | Knob 5 |
| tape-hysteresis | remanence | `PARAMETER_AA` | none (default 0.25) |
| tape-hysteresis | speed_khz | `PARAMETER_AB` | none (default 15) |
| ufo | freq | `PARAMETER_A` | Knob 1 + CV in 1 |
| ufo | lfosel | `PARAMETER_B` | Knob 2 + CV in 2 |
| ufo | exp1 | `PARAMETER_C` | Knob 3 + CV in 3 |
| ufo | exp2 | `PARAMETER_D` | Knob 4 + CV in 4 |
| ufo | gain | `PARAMETER_E` | Knob 5 |
| ufo | expc | `PARAMETER_AA` | none (default 1) |
| ufo | offset | `PARAMETER_AB` | none (default 0) |
| ufo | oneshot | `PARAMETER_AC` | none (default 0) |
| ufo | shotnumbers | `PARAMETER_AD` | none (default 1) |
| ufo | invert | `PARAMETER_AE` | none (default 0) |
| ufo | unipolar | `PARAMETER_AF` | none (default 0) |
| ufo | trig | `PARAMETER_AG` | none (default 0) |
| ufo | ButtonA | `BUTTON_A` | Button 1 |
| ufo-core | freq | `PARAMETER_A` | Knob 1 + CV in 1 |
| ufo-core | lfosel | `PARAMETER_B` | Knob 2 + CV in 2 |
| ufo-core | exp1 | `PARAMETER_C` | Knob 3 + CV in 3 |
| ufo-core | exp2 | `PARAMETER_D` | Knob 4 + CV in 4 |
| ufo-core | gain | `PARAMETER_E` | Knob 5 |
| ufo-core | expc | `PARAMETER_AA` | none (default 1) |
| ufo-core | offset | `PARAMETER_AB` | none (default 0) |
| ufo-core | oneshot | `PARAMETER_AC` | none (default 0) |
| ufo-core | shotnumbers | `PARAMETER_AD` | none (default 1) |
| ufo-core | invert | `PARAMETER_AE` | none (default 0) |
| ufo-core | unipolar | `PARAMETER_AF` | none (default 0) |
| ufo-core | trig | `PARAMETER_AG` | none (default 0) |
| ufo-core | ButtonA | `BUTTON_A` | Button 1 |
| ufo-core-simple | freq | `PARAMETER_A` | Knob 1 + CV in 1 |
| ufo-core-simple | exp1 | `PARAMETER_B` | Knob 2 + CV in 2 |
| ufo-core-simple | expc | `PARAMETER_C` | Knob 3 + CV in 3 |
| ufo-core-simple | shotnumbers | `PARAMETER_D` | Knob 4 + CV in 4 |
| ufo-core-simple | oneshot | `PARAMETER_E` | Knob 5 |
| ufo-core-simple | trig | `PARAMETER_AA` | none (default 0) |
| ufo-core-simple | ButtonA | `BUTTON_A` | Button 1 |
| volt-drama | drive | `PARAMETER_A` | Knob 1 + CV in 1 |
| volt-drama | cutoff | `PARAMETER_B` | Knob 2 + CV in 2 |
| volt-drama | feedback | `PARAMETER_C` | Knob 3 + CV in 3 |
| volt-drama | time | `PARAMETER_D` | Knob 4 + CV in 4 |
| volt-drama | mix_global | `PARAMETER_E` | Knob 5 |
| volt-drama | shape | `PARAMETER_AA` | none (default 0.5) |
| volt-drama | gainout | `PARAMETER_AB` | none (default 0) |
| volt-drama | spread | `PARAMETER_AC` | none (default 10) |
| volt-drama | uni_mix | `PARAMETER_AD` | none (default 50) |
| volt-drama | uni_detune | `PARAMETER_AE` | none (default 30) |
| volt-drama | uni_width | `PARAMETER_AF` | none (default 100) |
| volt-syphon | freq_main | `PARAMETER_A` | Knob 1 + CV in 1 |
| volt-syphon | freq_main_amp | `PARAMETER_B` | Knob 2 + CV in 2 |
| volt-syphon | autofollow | `PARAMETER_C` | Knob 3 + CV in 3 |
| volt-syphon | sag | `PARAMETER_D` | Knob 4 + CV in 4 |
| volt-syphon | mix | `PARAMETER_E` | Knob 5 |
| volt-syphon | freq_min | `PARAMETER_AA` | none (default 80) |
| volt-syphon | freq_max | `PARAMETER_AB` | none (default 800) |
| volt-syphon | gate | `PARAMETER_AC` | none (default 0) |
| volt-syphon | instability | `PARAMETER_AD` | none (default 20) |
| volt-syphon | tone | `PARAMETER_AE` | none (default 50) |
| volt-syphon | compression | `PARAMETER_AF` | none (default 50) |
| volt-syphon | selfmod | `PARAMETER_AG` | none (default 0) |
| volt-syphon | gainout | `PARAMETER_AH` | none (default 0) |
| volt-syphon | rise | `PARAMETER_BE` | none (default 2) |
| volt-syphon | fall | `PARAMETER_BF` | none (default 500) |
| volt-syphon | gate_gainin | `PARAMETER_BG` | none (default 3) |
| waveguide-string | freq | `PARAMETER_A` | Knob 1 + CV in 1 |
| waveguide-string | detune | `PARAMETER_B` | Knob 2 + CV in 2 |
| waveguide-string | decay_time | `PARAMETER_C` | Knob 3 + CV in 3 |
| waveguide-string | damping | `PARAMETER_D` | Knob 4 + CV in 4 |
| waveguide-string | stiffness | `PARAMETER_E` | Knob 5 |
| waveguide-string | pick_pos | `PARAMETER_AA` | none (default 0.22) |
| waveguide-string | strike_res | `PARAMETER_AB` | none (default 0.5) |
| waveguide-string | nl_bridge | `PARAMETER_AC` | none (default 0.25) |
| waveguide-string | trig | `PARAMETER_AD` | none (default 0) |
| waveguide-string | mix_pct | `PARAMETER_AE` | none (default 100) |
| zdf-diode-ladder | cutoff | `PARAMETER_A` | Knob 1 + CV in 1 |
| zdf-diode-ladder | resonance | `PARAMETER_B` | Knob 2 + CV in 2 |
| zdf-diode-ladder | drive | `PARAMETER_C` | Knob 3 + CV in 3 |
| zdf-diode-ladder | env_mod | `PARAMETER_D` | Knob 4 + CV in 4 |
| zdf-diode-ladder | accent | `PARAMETER_E` | Knob 5 |

## Magus

| Model | Parameter | OwlProgram id | Control |
|---|---|---|---|
| aether-drift | mix | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| aether-drift | del_time | `PARAMETER_B` | Port 2 (encoder 1, select) |
| aether-drift | del_fb | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| aether-drift | rev_size | `PARAMETER_D` | Port 4 (encoder 2, select) |
| aether-drift | rev_mod | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| aether-drift | del_damp | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| aether-drift | del_to_rev | `PARAMETER_AB` | Port 10 (encoder 1, select) |
| aether-drift | del_vol | `PARAMETER_AC` | Port 11 (encoder 2, select) |
| aether-drift | rev_vol | `PARAMETER_AD` | Port 12 (encoder 2, select) |
| aether-drift | rev_diff | `PARAMETER_AE` | Port 13 (encoder 3, select) |
| aether-drift | rev_damp | `PARAMETER_AF` | Port 14 (encoder 3, select) |
| aether-drift | gainout | `PARAMETER_AG` | Port 15 (encoder 4, select) |
| aether-particle | g_density | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| aether-particle | g_size | `PARAMETER_B` | Port 2 (encoder 1, select) |
| aether-particle | g_pos | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| aether-particle | g_pitch | `PARAMETER_D` | Port 4 (encoder 2, select) |
| aether-particle | g_mix | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| aether-particle | g_std_density | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| aether-particle | g_std_size | `PARAMETER_AB` | Port 10 (encoder 1, select) |
| aether-particle | g_std_pos | `PARAMETER_AC` | Port 11 (encoder 2, select) |
| aether-particle | g_window | `PARAMETER_AD` | Port 12 (encoder 2, select) |
| aether-particle | g_regen | `PARAMETER_AE` | Port 13 (encoder 3, select) |
| aether-particle | g_prob | `PARAMETER_AF` | Port 14 (encoder 3, select) |
| aether-particle | r_mix | `PARAMETER_AG` | Port 15 (encoder 4, select) |
| aether-particle | freeze | `PARAMETER_AH` | Port 16 (encoder 4, select) |
| aether-particle | r_size | `PARAMETER_BA` | Port 17 (encoder L at load) |
| aether-particle | r_decay | `PARAMETER_BB` | Port 18 (encoder L, select) |
| aether-particle | r_tilt | `PARAMETER_BC` | Port 19 (encoder L, select) |
| aether-particle | r_speed | `PARAMETER_BD` | Port 20 (encoder L, select) |
| aether-particle | g_crush | `PARAMETER_BE` | none (default 30) |
| aether-particle | r_absorb | `PARAMETER_BF` | none (default 40) |
| aether-particle | r_depth | `PARAMETER_BG` | none (default 2) |
| aether-particle | g_skew | `PARAMETER_BH` | none (default 0) |
| aether-particle | clear | `PARAMETER_CA` | none (default 0) |
| aether-particle | gainout | `PARAMETER_CB` | none (default 0) |
| bernoulli-gate | probability | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| bernoulli-gate | trigmode | `PARAMETER_B` | Port 2 (encoder 1, select) |
| bernoulli-gate | frequency | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| bernoulli-gate | state> | `PARAMETER_F` | Port 6 (output) |
| bernoulli-gate | gate1> | `PUSHBUTTON` | none (no gate out; pulse A on audio out L) |
| bernoulli-gate | gate2> | `BUTTON_B` | none (no gate out; pulse B on audio out R) |
| bernoulli-gate | gate2f> | `BUTTON_F` | none (no gate out; pulse B on audio out R) |
| bernoulli-gate | ButtonA | `BUTTON_A` | none (no buttons; audio in 1 only) |
| cswitch-tremolo | rate | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| cswitch-tremolo | depth | `PARAMETER_B` | Port 2 (encoder 1, select) |
| cswitch-tremolo | pwm | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| cswitch-tremolo | filter_depth | `PARAMETER_D` | Port 4 (encoder 2, select) |
| cswitch-tremolo | slope | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| cswitch-tremolo | time_rand | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| cswitch-tremolo | rand_pan | `PARAMETER_AB` | Port 10 (encoder 1, select) |
| cswitch-tremolo | min_freq | `PARAMETER_AC` | Port 11 (encoder 2, select) |
| cswitch-tremolo | max_freq | `PARAMETER_AD` | Port 12 (encoder 2, select) |
| cswitch-tremolo | q | `PARAMETER_AE` | Port 13 (encoder 3, select) |
| cswitch-tremolo | reset | `PARAMETER_AF` | Port 14 (encoder 3, select) |
| cswitch-tremolo | env> | `PARAMETER_F` | Port 6 (output) |
| cswitch-tremolo | gate3> | `PUSHBUTTON` | none (no gate out) |
| curvature-shaper | shape | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| curvature-shaper | steepness | `PARAMETER_B` | Port 2 (encoder 1, select) |
| curvature-shaper | a | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| curvature-shaper | b | `PARAMETER_D` | Port 4 (encoder 2, select) |
| curvature-shaper | clamp_in | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| delays-delays | mix | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| delays-delays | feedback | `PARAMETER_B` | Port 2 (encoder 1, select) |
| delays-delays | f_mix | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| delays-delays | f_end | `PARAMETER_D` | Port 4 (encoder 2, select) |
| delays-delays | spread | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| delays-delays | f_type | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| delays-delays | res | `PARAMETER_AB` | Port 10 (encoder 1, select) |
| delays-delays | f_start | `PARAMETER_AC` | Port 11 (encoder 2, select) |
| delays-delays | f_direction | `PARAMETER_AD` | Port 12 (encoder 2, select) |
| delays-delays | gain | `PARAMETER_AE` | Port 13 (encoder 3, select) |
| delays-delays | ducking | `PARAMETER_AF` | Port 14 (encoder 3, select) |
| delays-delays | mc_mode | `PARAMETER_AG` | Port 15 (encoder 4, select) |
| delays-delays | clear | `PARAMETER_AH` | Port 16 (encoder 4, select) |
| delays-delays | offset | `PARAMETER_BE` | none (default 0) |
| delays-delays | smooth_time | `PARAMETER_BF` | none (default 0.9) |
| delays-delays | gate18> | `PUSHBUTTON` | none (no gate out) |
| delays-delays | gate17> | `BUTTON_B` | none (no gate out) |
| delays-delays | gate17f> | `BUTTON_F` | none (no gate out) |
| delays-delays | hit_amp> | `PARAMETER_F` | Port 6 (output) |
| erbeverb-clone | size | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| erbeverb-clone | decay | `PARAMETER_B` | Port 2 (encoder 1, select) |
| erbeverb-clone | absorb | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| erbeverb-clone | tilt | `PARAMETER_AC` | Port 11 (encoder 2, select) |
| erbeverb-clone | predelay | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| erbeverb-clone | speed | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| erbeverb-clone | depth | `PARAMETER_AB` | Port 10 (encoder 1, select) |
| erbeverb-clone | mix_rev | `PARAMETER_D` | Port 4 (encoder 2, select) |
| frost-machine | p_size | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| frost-machine | p_decay_pct | `PARAMETER_B` | Port 2 (encoder 1, select) |
| frost-machine | p_fuzz_db | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| frost-machine | p_mix_pct | `PARAMETER_D` | Port 4 (encoder 2, select) |
| frost-machine | p_gain_wet_db | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| frost-machine | p_mod_ms | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| frost-machine | p_mod_hz | `PARAMETER_AB` | Port 10 (encoder 1, select) |
| frost-machine | p_damp_hz | `PARAMETER_AC` | Port 11 (encoder 2, select) |
| frost-machine | p_fuzz_hz | `PARAMETER_AD` | Port 12 (encoder 2, select) |
| frost-machine | p_pump_db | `PARAMETER_AE` | Port 13 (encoder 3, select) |
| frost-machine | p_release_ms | `PARAMETER_AF` | Port 14 (encoder 3, select) |
| householder-fdn-16 | size | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| householder-fdn-16 | decay | `PARAMETER_B` | Port 2 (encoder 1, select) |
| householder-fdn-16 | damping | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| householder-fdn-16 | mix | `PARAMETER_D` | Port 4 (encoder 2, select) |
| householder-fdn-16 | mod_amt | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| householder-fdn-16 | mod_rate | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| hp_butterworth | freq | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| hp_butterworth | smooth | `PARAMETER_B` | Port 2 (encoder 1, select) |
| lorenz-rossler-chaos | speed | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| lorenz-rossler-chaos | param_rho | `PARAMETER_B` | Port 2 (encoder 1, select) |
| lorenz-rossler-chaos | drive | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| lorenz-rossler-chaos | system | `PARAMETER_D` | Port 4 (encoder 2, select) |
| lorenz-rossler-chaos | inject | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| lorenz-rossler-chaos | z> | `PARAMETER_F` | Port 6 (output) |
| lorenz-rossler-chaos | gate4> | `PUSHBUTTON` | none (no gate out) |
| lp_butterworth | freq | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| lp_butterworth | smooth | `PARAMETER_B` | Port 2 (encoder 1, select) |
| offset-spline-random | frequency | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| offset-spline-random | range | `PARAMETER_B` | Port 2 (encoder 1, select) |
| offset-spline-random | amp | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| offset-spline-random | mode | `PARAMETER_D` | Port 4 (encoder 2, select) |
| offset-spline-random | trigmode | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| offset-spline-random | spline> | `PARAMETER_F` | Port 6 (output) |
| offset-spline-random | gate2> | `PUSHBUTTON` | none (no gate out) |
| poisson-cloud | interval | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| poisson-cloud | jitter | `PARAMETER_B` | Port 2 (encoder 1, select) |
| poisson-cloud | occurrences | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| poisson-cloud | loop | `PARAMETER_D` | Port 4 (encoder 2, select) |
| poisson-cloud | width | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| poisson-cloud | count> | `PARAMETER_F` | Port 6 (output) |
| poisson-cloud | active> | `PARAMETER_G` | Port 7 (output) |
| poisson-cloud | gate1> | `PUSHBUTTON` | none (no gate out; pulses on audio out L) |
| poisson-cloud | ButtonA | `BUTTON_A` | none (no buttons; start on audio in 1) |
| poisson-cloud | ButtonB | `BUTTON_B` | none (no buttons; stop on audio in 2) |
| precision-svf-48db | frequency | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| precision-svf-48db | mode | `PARAMETER_B` | Port 2 (encoder 1, select) |
| precision-svf-48db | mix | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| precision-svf-48db | gain | `PARAMETER_D` | Port 4 (encoder 2, select) |
| precision-svf-48db | drive | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| precision-svf-48db | width | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| precision-svf-48db | agc | `PARAMETER_AB` | Port 10 (encoder 1, select) |
| precision-svf-48db | smooth | `PARAMETER_AC` | Port 11 (encoder 2, select) |
| pulsar-synth | f0 | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| pulsar-synth | formant_f | `PARAMETER_B` | Port 2 (encoder 1, select) |
| pulsar-synth | duty_ratio | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| pulsar-synth | masking | `PARAMETER_D` | Port 4 (encoder 2, select) |
| pulsar-synth | wave_shape | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| pulsar-synth | win_type | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| pulsar-synth | pan_spread | `PARAMETER_AB` | Port 10 (encoder 1, select) |
| sature-delay | time | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| sature-delay | fb | `PARAMETER_B` | Port 2 (encoder 1, select) |
| sature-delay | crush | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| sature-delay | mix_bal | `PARAMETER_D` | Port 4 (encoder 2, select) |
| sature-delay | tilt | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| sature-delay | mode | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| sature-delay | freq | `PARAMETER_AB` | Port 10 (encoder 1, select) |
| sature-delay | diff | `PARAMETER_AC` | Port 11 (encoder 2, select) |
| sature-delay | pingpong | `PARAMETER_AD` | Port 12 (encoder 2, select) |
| tape-hysteresis | drive | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| tape-hysteresis | bias | `PARAMETER_B` | Port 2 (encoder 1, select) |
| tape-hysteresis | coercivity | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| tape-hysteresis | gainout | `PARAMETER_D` | Port 4 (encoder 2, select) |
| tape-hysteresis | mix_pct | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| tape-hysteresis | remanence | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| tape-hysteresis | speed_khz | `PARAMETER_AB` | Port 10 (encoder 1, select) |
| ufo | freq | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| ufo | lfosel | `PARAMETER_B` | Port 2 (encoder 1, select) |
| ufo | exp1 | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| ufo | exp2 | `PARAMETER_D` | Port 4 (encoder 2, select) |
| ufo | gain | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| ufo | expc | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| ufo | offset | `PARAMETER_AB` | Port 10 (encoder 1, select) |
| ufo | oneshot | `PARAMETER_AC` | Port 11 (encoder 2, select) |
| ufo | shotnumbers | `PARAMETER_AD` | Port 12 (encoder 2, select) |
| ufo | invert | `PARAMETER_AE` | Port 13 (encoder 3, select) |
| ufo | unipolar | `PARAMETER_AF` | Port 14 (encoder 3, select) |
| ufo | trig | `PARAMETER_AG` | Port 15 (encoder 4, select) |
| ufo | ButtonA | `BUTTON_A` | none (no buttons; trig on port 15) |
| ufo-core | freq | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| ufo-core | lfosel | `PARAMETER_B` | Port 2 (encoder 1, select) |
| ufo-core | exp1 | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| ufo-core | exp2 | `PARAMETER_D` | Port 4 (encoder 2, select) |
| ufo-core | gain | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| ufo-core | expc | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| ufo-core | offset | `PARAMETER_AB` | Port 10 (encoder 1, select) |
| ufo-core | oneshot | `PARAMETER_AC` | Port 11 (encoder 2, select) |
| ufo-core | shotnumbers | `PARAMETER_AD` | Port 12 (encoder 2, select) |
| ufo-core | invert | `PARAMETER_AE` | Port 13 (encoder 3, select) |
| ufo-core | unipolar | `PARAMETER_AF` | Port 14 (encoder 3, select) |
| ufo-core | trig | `PARAMETER_AG` | Port 15 (encoder 4, select) |
| ufo-core | ButtonA | `BUTTON_A` | none (no buttons; trig on port 15) |
| ufo-core-simple | freq | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| ufo-core-simple | exp1 | `PARAMETER_B` | Port 2 (encoder 1, select) |
| ufo-core-simple | expc | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| ufo-core-simple | shotnumbers | `PARAMETER_D` | Port 4 (encoder 2, select) |
| ufo-core-simple | oneshot | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| ufo-core-simple | trig | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| ufo-core-simple | ButtonA | `BUTTON_A` | none (no buttons; trig on port 9) |
| volt-drama | drive | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| volt-drama | cutoff | `PARAMETER_B` | Port 2 (encoder 1, select) |
| volt-drama | feedback | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| volt-drama | time | `PARAMETER_D` | Port 4 (encoder 2, select) |
| volt-drama | mix_global | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| volt-drama | shape | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| volt-drama | gainout | `PARAMETER_AB` | Port 10 (encoder 1, select) |
| volt-drama | spread | `PARAMETER_AC` | Port 11 (encoder 2, select) |
| volt-drama | uni_mix | `PARAMETER_AD` | Port 12 (encoder 2, select) |
| volt-drama | uni_detune | `PARAMETER_AE` | Port 13 (encoder 3, select) |
| volt-drama | uni_width | `PARAMETER_AF` | Port 14 (encoder 3, select) |
| volt-syphon | freq_main | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| volt-syphon | freq_main_amp | `PARAMETER_B` | Port 2 (encoder 1, select) |
| volt-syphon | autofollow | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| volt-syphon | sag | `PARAMETER_D` | Port 4 (encoder 2, select) |
| volt-syphon | mix | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| volt-syphon | freq_min | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| volt-syphon | freq_max | `PARAMETER_AB` | Port 10 (encoder 1, select) |
| volt-syphon | gate | `PARAMETER_AC` | Port 11 (encoder 2, select) |
| volt-syphon | instability | `PARAMETER_AD` | Port 12 (encoder 2, select) |
| volt-syphon | tone | `PARAMETER_AE` | Port 13 (encoder 3, select) |
| volt-syphon | compression | `PARAMETER_AF` | Port 14 (encoder 3, select) |
| volt-syphon | selfmod | `PARAMETER_AG` | Port 15 (encoder 4, select) |
| volt-syphon | gainout | `PARAMETER_AH` | Port 16 (encoder 4, select) |
| volt-syphon | rise | `PARAMETER_BE` | none (default 2) |
| volt-syphon | fall | `PARAMETER_BF` | none (default 500) |
| volt-syphon | gate_gainin | `PARAMETER_BG` | none (default 3) |
| waveguide-string | freq | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| waveguide-string | detune | `PARAMETER_B` | Port 2 (encoder 1, select) |
| waveguide-string | decay_time | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| waveguide-string | damping | `PARAMETER_D` | Port 4 (encoder 2, select) |
| waveguide-string | stiffness | `PARAMETER_E` | Port 5 (encoder 3 at load) |
| waveguide-string | pick_pos | `PARAMETER_AA` | Port 9 (encoder 1, select) |
| waveguide-string | strike_res | `PARAMETER_AB` | Port 10 (encoder 1, select) |
| waveguide-string | nl_bridge | `PARAMETER_AC` | Port 11 (encoder 2, select) |
| waveguide-string | trig | `PARAMETER_AD` | Port 12 (encoder 2, select) |
| waveguide-string | mix_pct | `PARAMETER_AE` | Port 13 (encoder 3, select) |
| zdf-diode-ladder | cutoff | `PARAMETER_A` | Port 1 (encoder 1 at load) |
| zdf-diode-ladder | resonance | `PARAMETER_B` | Port 2 (encoder 1, select) |
| zdf-diode-ladder | drive | `PARAMETER_C` | Port 3 (encoder 2 at load) |
| zdf-diode-ladder | env_mod | `PARAMETER_D` | Port 4 (encoder 2, select) |
| zdf-diode-ladder | accent | `PARAMETER_E` | Port 5 (encoder 3 at load) |

## Lich

| Model | Parameter | OwlProgram id | Control |
|---|---|---|---|
| aether-drift | mix | `PARAMETER_A` | Knob + CV A |
| aether-drift | del_time | `PARAMETER_B` | Knob + CV B |
| aether-drift | del_fb | `PARAMETER_C` | Knob + CV C |
| aether-drift | rev_size | `PARAMETER_D` | Knob + CV D |
| aether-drift | rev_mod | `PARAMETER_E` | none (default 40) |
| aether-drift | del_damp | `PARAMETER_AA` | none (default 30) |
| aether-drift | del_to_rev | `PARAMETER_AB` | none (default 50) |
| aether-drift | del_vol | `PARAMETER_AC` | none (default -6) |
| aether-drift | rev_vol | `PARAMETER_AD` | none (default -6) |
| aether-drift | rev_diff | `PARAMETER_AE` | none (default 85) |
| aether-drift | rev_damp | `PARAMETER_AF` | none (default 40) |
| aether-drift | gainout | `PARAMETER_AG` | none (default 0) |
| aether-particle | g_density | `PARAMETER_A` | Knob + CV A |
| aether-particle | g_size | `PARAMETER_B` | Knob + CV B |
| aether-particle | g_pos | `PARAMETER_C` | Knob + CV C |
| aether-particle | g_pitch | `PARAMETER_D` | Knob + CV D |
| aether-particle | g_mix | `PARAMETER_E` | none (default 50) |
| aether-particle | g_std_density | `PARAMETER_AA` | none (default 20) |
| aether-particle | g_std_size | `PARAMETER_AB` | none (default 50) |
| aether-particle | g_std_pos | `PARAMETER_AC` | none (default 5) |
| aether-particle | g_window | `PARAMETER_AD` | none (default 0.5) |
| aether-particle | g_regen | `PARAMETER_AE` | none (default 40) |
| aether-particle | g_prob | `PARAMETER_AF` | none (default 100) |
| aether-particle | r_mix | `PARAMETER_AG` | none (default 40) |
| aether-particle | freeze | `PARAMETER_AH` | none (default 0) |
| aether-particle | r_size | `PARAMETER_BA` | none (default 50) |
| aether-particle | r_decay | `PARAMETER_BB` | none (default 60) |
| aether-particle | r_tilt | `PARAMETER_BC` | none (default 0) |
| aether-particle | r_speed | `PARAMETER_BD` | none (default 1) |
| aether-particle | g_crush | `PARAMETER_BE` | none (default 30) |
| aether-particle | r_absorb | `PARAMETER_BF` | none (default 40) |
| aether-particle | r_depth | `PARAMETER_BG` | none (default 2) |
| aether-particle | g_skew | `PARAMETER_BH` | none (default 0) |
| aether-particle | clear | `PARAMETER_CA` | none (default 0) |
| aether-particle | gainout | `PARAMETER_CB` | none (default 0) |
| bernoulli-gate | probability | `PARAMETER_A` | Knob + CV A |
| bernoulli-gate | trigmode | `PARAMETER_B` | Knob + CV B |
| bernoulli-gate | frequency | `PARAMETER_C` | Knob + CV C |
| bernoulli-gate | state> | `PARAMETER_F` | CV out 1 |
| bernoulli-gate | gate1> | `PUSHBUTTON` | Gate out |
| bernoulli-gate | gate2> | `BUTTON_B` | Button 2 LED |
| bernoulli-gate | gate2f> | `BUTTON_F` | none (on the button 2 LED) |
| bernoulli-gate | ButtonA | `BUTTON_A` | Button 1 + gate in 1 |
| cswitch-tremolo | rate | `PARAMETER_A` | Knob + CV A |
| cswitch-tremolo | depth | `PARAMETER_B` | Knob + CV B |
| cswitch-tremolo | pwm | `PARAMETER_C` | Knob + CV C |
| cswitch-tremolo | filter_depth | `PARAMETER_D` | Knob + CV D |
| cswitch-tremolo | slope | `PARAMETER_E` | none (default 2) |
| cswitch-tremolo | time_rand | `PARAMETER_AA` | none (default 0) |
| cswitch-tremolo | rand_pan | `PARAMETER_AB` | none (default 1) |
| cswitch-tremolo | min_freq | `PARAMETER_AC` | none (default 200) |
| cswitch-tremolo | max_freq | `PARAMETER_AD` | none (default 4000) |
| cswitch-tremolo | q | `PARAMETER_AE` | none (default 10) |
| cswitch-tremolo | reset | `PARAMETER_AF` | none (default 0) |
| cswitch-tremolo | env> | `PARAMETER_F` | CV out 1 |
| cswitch-tremolo | gate3> | `PUSHBUTTON` | Gate out |
| curvature-shaper | shape | `PARAMETER_A` | Knob + CV A |
| curvature-shaper | steepness | `PARAMETER_B` | Knob + CV B |
| curvature-shaper | a | `PARAMETER_C` | Knob + CV C |
| curvature-shaper | b | `PARAMETER_D` | Knob + CV D |
| curvature-shaper | clamp_in | `PARAMETER_E` | none (default 1) |
| delays-delays | mix | `PARAMETER_A` | Knob + CV A |
| delays-delays | feedback | `PARAMETER_B` | Knob + CV B |
| delays-delays | f_mix | `PARAMETER_C` | Knob + CV C |
| delays-delays | f_end | `PARAMETER_D` | Knob + CV D |
| delays-delays | spread | `PARAMETER_E` | none (default 0) |
| delays-delays | f_type | `PARAMETER_AA` | none (default 0) |
| delays-delays | res | `PARAMETER_AB` | none (default 0) |
| delays-delays | f_start | `PARAMETER_AC` | none (default 16000) |
| delays-delays | f_direction | `PARAMETER_AD` | none (default 0) |
| delays-delays | gain | `PARAMETER_AE` | none (default 1) |
| delays-delays | ducking | `PARAMETER_AF` | none (default 0) |
| delays-delays | mc_mode | `PARAMETER_AG` | none (default 0) |
| delays-delays | clear | `PARAMETER_AH` | none (default 0) |
| delays-delays | offset | `PARAMETER_BE` | none (default 0) |
| delays-delays | smooth_time | `PARAMETER_BF` | none (default 0.9) |
| delays-delays | gate18> | `PUSHBUTTON` | Gate out |
| delays-delays | gate17> | `BUTTON_B` | Button 2 LED |
| delays-delays | gate17f> | `BUTTON_F` | none (on the button 2 LED) |
| delays-delays | hit_amp> | `PARAMETER_F` | CV out 1 |
| erbeverb-clone | size | `PARAMETER_A` | Knob + CV A |
| erbeverb-clone | decay | `PARAMETER_B` | Knob + CV B |
| erbeverb-clone | absorb | `PARAMETER_C` | Knob + CV C |
| erbeverb-clone | tilt | `PARAMETER_AC` | none (default 0) |
| erbeverb-clone | predelay | `PARAMETER_E` | none (default 10) |
| erbeverb-clone | speed | `PARAMETER_AA` | none (default 1) |
| erbeverb-clone | depth | `PARAMETER_AB` | none (default 2) |
| erbeverb-clone | mix_rev | `PARAMETER_D` | Knob + CV D |
| frost-machine | p_size | `PARAMETER_A` | Knob + CV A |
| frost-machine | p_decay_pct | `PARAMETER_B` | Knob + CV B |
| frost-machine | p_fuzz_db | `PARAMETER_C` | Knob + CV C |
| frost-machine | p_mix_pct | `PARAMETER_D` | Knob + CV D |
| frost-machine | p_gain_wet_db | `PARAMETER_E` | none (default 0) |
| frost-machine | p_mod_ms | `PARAMETER_AA` | none (default 6) |
| frost-machine | p_mod_hz | `PARAMETER_AB` | none (default 0.2) |
| frost-machine | p_damp_hz | `PARAMETER_AC` | none (default 3000) |
| frost-machine | p_fuzz_hz | `PARAMETER_AD` | none (default 800) |
| frost-machine | p_pump_db | `PARAMETER_AE` | none (default -30) |
| frost-machine | p_release_ms | `PARAMETER_AF` | none (default 2000) |
| householder-fdn-16 | size | `PARAMETER_A` | Knob + CV A |
| householder-fdn-16 | decay | `PARAMETER_B` | Knob + CV B |
| householder-fdn-16 | damping | `PARAMETER_C` | Knob + CV C |
| householder-fdn-16 | mix | `PARAMETER_D` | Knob + CV D |
| householder-fdn-16 | mod_amt | `PARAMETER_E` | none (default 3) |
| householder-fdn-16 | mod_rate | `PARAMETER_AA` | none (default 0.7) |
| hp_butterworth | freq | `PARAMETER_A` | Knob + CV A |
| hp_butterworth | smooth | `PARAMETER_B` | Knob + CV B |
| lorenz-rossler-chaos | speed | `PARAMETER_A` | Knob + CV A |
| lorenz-rossler-chaos | param_rho | `PARAMETER_B` | Knob + CV B |
| lorenz-rossler-chaos | drive | `PARAMETER_C` | Knob + CV C |
| lorenz-rossler-chaos | system | `PARAMETER_D` | Knob + CV D |
| lorenz-rossler-chaos | inject | `PARAMETER_E` | none (default 0) |
| lorenz-rossler-chaos | z> | `PARAMETER_F` | CV out 1 |
| lorenz-rossler-chaos | gate4> | `PUSHBUTTON` | Gate out |
| lp_butterworth | freq | `PARAMETER_A` | Knob + CV A |
| lp_butterworth | smooth | `PARAMETER_B` | Knob + CV B |
| offset-spline-random | frequency | `PARAMETER_A` | Knob + CV A |
| offset-spline-random | range | `PARAMETER_B` | Knob + CV B |
| offset-spline-random | amp | `PARAMETER_C` | Knob + CV C |
| offset-spline-random | mode | `PARAMETER_D` | Knob + CV D |
| offset-spline-random | trigmode | `PARAMETER_E` | none (default 0) |
| offset-spline-random | spline> | `PARAMETER_F` | CV out 1 |
| offset-spline-random | gate2> | `PUSHBUTTON` | Gate out |
| poisson-cloud | interval | `PARAMETER_A` | Knob + CV A |
| poisson-cloud | jitter | `PARAMETER_B` | Knob + CV B |
| poisson-cloud | occurrences | `PARAMETER_C` | Knob + CV C |
| poisson-cloud | loop | `PARAMETER_D` | Knob + CV D |
| poisson-cloud | width | `PARAMETER_E` | none (default 0.5) |
| poisson-cloud | count> | `PARAMETER_F` | CV out 1 |
| poisson-cloud | active> | `PARAMETER_G` | CV out 2 |
| poisson-cloud | gate1> | `PUSHBUTTON` | Gate out |
| poisson-cloud | ButtonA | `BUTTON_A` | Button 1 + gate in 1 |
| poisson-cloud | ButtonB | `BUTTON_B` | Button 2 + gate in 2 |
| precision-svf-48db | frequency | `PARAMETER_A` | Knob + CV A |
| precision-svf-48db | mode | `PARAMETER_B` | Knob + CV B |
| precision-svf-48db | mix | `PARAMETER_C` | Knob + CV C |
| precision-svf-48db | gain | `PARAMETER_D` | Knob + CV D |
| precision-svf-48db | drive | `PARAMETER_E` | none (default 0) |
| precision-svf-48db | width | `PARAMETER_AA` | none (default 0) |
| precision-svf-48db | agc | `PARAMETER_AB` | none (default 0.5) |
| precision-svf-48db | smooth | `PARAMETER_AC` | none (default 50) |
| pulsar-synth | f0 | `PARAMETER_A` | Knob + CV A |
| pulsar-synth | formant_f | `PARAMETER_B` | Knob + CV B |
| pulsar-synth | duty_ratio | `PARAMETER_C` | Knob + CV C |
| pulsar-synth | masking | `PARAMETER_D` | Knob + CV D |
| pulsar-synth | wave_shape | `PARAMETER_E` | none (default 0) |
| pulsar-synth | win_type | `PARAMETER_AA` | none (default 1) |
| pulsar-synth | pan_spread | `PARAMETER_AB` | none (default 0.5) |
| sature-delay | time | `PARAMETER_A` | Knob + CV A |
| sature-delay | fb | `PARAMETER_B` | Knob + CV B |
| sature-delay | crush | `PARAMETER_C` | Knob + CV C |
| sature-delay | mix_bal | `PARAMETER_D` | Knob + CV D |
| sature-delay | tilt | `PARAMETER_E` | none (default 0) |
| sature-delay | mode | `PARAMETER_AA` | none (default 0) |
| sature-delay | freq | `PARAMETER_AB` | none (default 1000) |
| sature-delay | diff | `PARAMETER_AC` | none (default 0) |
| sature-delay | pingpong | `PARAMETER_AD` | none (default 0) |
| tape-hysteresis | drive | `PARAMETER_A` | Knob + CV A |
| tape-hysteresis | bias | `PARAMETER_B` | Knob + CV B |
| tape-hysteresis | coercivity | `PARAMETER_C` | Knob + CV C |
| tape-hysteresis | gainout | `PARAMETER_D` | Knob + CV D |
| tape-hysteresis | mix_pct | `PARAMETER_E` | none (default 100) |
| tape-hysteresis | remanence | `PARAMETER_AA` | none (default 0.25) |
| tape-hysteresis | speed_khz | `PARAMETER_AB` | none (default 15) |
| ufo | freq | `PARAMETER_A` | Knob + CV A |
| ufo | lfosel | `PARAMETER_B` | Knob + CV B |
| ufo | exp1 | `PARAMETER_C` | Knob + CV C |
| ufo | exp2 | `PARAMETER_D` | Knob + CV D |
| ufo | gain | `PARAMETER_E` | none (default 1) |
| ufo | expc | `PARAMETER_AA` | none (default 1) |
| ufo | offset | `PARAMETER_AB` | none (default 0) |
| ufo | oneshot | `PARAMETER_AC` | none (default 0) |
| ufo | shotnumbers | `PARAMETER_AD` | none (default 1) |
| ufo | invert | `PARAMETER_AE` | none (default 0) |
| ufo | unipolar | `PARAMETER_AF` | none (default 0) |
| ufo | trig | `PARAMETER_AG` | none (default 0) |
| ufo | ButtonA | `BUTTON_A` | Button 1 + gate in 1 |
| ufo-core | freq | `PARAMETER_A` | Knob + CV A |
| ufo-core | lfosel | `PARAMETER_B` | Knob + CV B |
| ufo-core | exp1 | `PARAMETER_C` | Knob + CV C |
| ufo-core | exp2 | `PARAMETER_D` | Knob + CV D |
| ufo-core | gain | `PARAMETER_E` | none (default 1) |
| ufo-core | expc | `PARAMETER_AA` | none (default 1) |
| ufo-core | offset | `PARAMETER_AB` | none (default 0) |
| ufo-core | oneshot | `PARAMETER_AC` | none (default 0) |
| ufo-core | shotnumbers | `PARAMETER_AD` | none (default 1) |
| ufo-core | invert | `PARAMETER_AE` | none (default 0) |
| ufo-core | unipolar | `PARAMETER_AF` | none (default 0) |
| ufo-core | trig | `PARAMETER_AG` | none (default 0) |
| ufo-core | ButtonA | `BUTTON_A` | Button 1 + gate in 1 |
| ufo-core-simple | freq | `PARAMETER_A` | Knob + CV A |
| ufo-core-simple | exp1 | `PARAMETER_B` | Knob + CV B |
| ufo-core-simple | expc | `PARAMETER_C` | Knob + CV C |
| ufo-core-simple | shotnumbers | `PARAMETER_D` | Knob + CV D |
| ufo-core-simple | oneshot | `PARAMETER_E` | none (default 0) |
| ufo-core-simple | trig | `PARAMETER_AA` | none (default 0) |
| ufo-core-simple | ButtonA | `BUTTON_A` | Button 1 + gate in 1 |
| volt-drama | drive | `PARAMETER_A` | Knob + CV A |
| volt-drama | cutoff | `PARAMETER_B` | Knob + CV B |
| volt-drama | feedback | `PARAMETER_C` | Knob + CV C |
| volt-drama | time | `PARAMETER_D` | Knob + CV D |
| volt-drama | mix_global | `PARAMETER_E` | none (default 50) |
| volt-drama | shape | `PARAMETER_AA` | none (default 0.5) |
| volt-drama | gainout | `PARAMETER_AB` | none (default 0) |
| volt-drama | spread | `PARAMETER_AC` | none (default 10) |
| volt-drama | uni_mix | `PARAMETER_AD` | none (default 50) |
| volt-drama | uni_detune | `PARAMETER_AE` | none (default 30) |
| volt-drama | uni_width | `PARAMETER_AF` | none (default 100) |
| volt-syphon | freq_main | `PARAMETER_A` | Knob + CV A |
| volt-syphon | freq_main_amp | `PARAMETER_B` | Knob + CV B |
| volt-syphon | autofollow | `PARAMETER_C` | Knob + CV C |
| volt-syphon | sag | `PARAMETER_D` | Knob + CV D |
| volt-syphon | mix | `PARAMETER_E` | none (default 100) |
| volt-syphon | freq_min | `PARAMETER_AA` | none (default 80) |
| volt-syphon | freq_max | `PARAMETER_AB` | none (default 800) |
| volt-syphon | gate | `PARAMETER_AC` | none (default 0) |
| volt-syphon | instability | `PARAMETER_AD` | none (default 20) |
| volt-syphon | tone | `PARAMETER_AE` | none (default 50) |
| volt-syphon | compression | `PARAMETER_AF` | none (default 50) |
| volt-syphon | selfmod | `PARAMETER_AG` | none (default 0) |
| volt-syphon | gainout | `PARAMETER_AH` | none (default 0) |
| volt-syphon | rise | `PARAMETER_BE` | none (default 2) |
| volt-syphon | fall | `PARAMETER_BF` | none (default 500) |
| volt-syphon | gate_gainin | `PARAMETER_BG` | none (default 3) |
| waveguide-string | freq | `PARAMETER_A` | Knob + CV A |
| waveguide-string | detune | `PARAMETER_B` | Knob + CV B |
| waveguide-string | decay_time | `PARAMETER_C` | Knob + CV C |
| waveguide-string | damping | `PARAMETER_D` | Knob + CV D |
| waveguide-string | stiffness | `PARAMETER_E` | none (default 0.15) |
| waveguide-string | pick_pos | `PARAMETER_AA` | none (default 0.22) |
| waveguide-string | strike_res | `PARAMETER_AB` | none (default 0.5) |
| waveguide-string | nl_bridge | `PARAMETER_AC` | none (default 0.25) |
| waveguide-string | trig | `PARAMETER_AD` | none (default 0) |
| waveguide-string | mix_pct | `PARAMETER_AE` | none (default 100) |
| zdf-diode-ladder | cutoff | `PARAMETER_A` | Knob + CV A |
| zdf-diode-ladder | resonance | `PARAMETER_B` | Knob + CV B |
| zdf-diode-ladder | drive | `PARAMETER_C` | Knob + CV C |
| zdf-diode-ladder | env_mod | `PARAMETER_D` | Knob + CV D |
| zdf-diode-ladder | accent | `PARAMETER_E` | none (default 0) |
