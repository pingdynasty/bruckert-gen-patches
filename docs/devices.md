# OWL devices

DEL1 (device inventory): the controls of the five target devices (Witch, OWL Modular, Lich, Genius, Magus),
and which OwlProgram parameter or button id each one drives. Every fact is read from the sources, never from a
device:

- **OpenWare** (firmware), a checkout of [OpenWare](https://github.com/RebelTechnology/OpenWare), commit `36eaf1c4` (2026-11-15), `FIRMWARE_VERSION "v22.5.0"`
  (`Source/device.h:7`). Paths below starting with a device directory or `Source/` are in this tree.
- **OwlProgram** (patch SDK), branch `develop`, commit `e8fcb701` (2026-11-17). Paths below starting with
  `LibSource/`, `Source/Patch.cpp`, `FaustSource/` or `GenSource/` are in this tree.

Facts the sources don't settle are marked **Uncertain** and collected in [Open questions](#open-questions).

## Summary

The table later tasks use for mappings. "Knobs" counts controls a patch reads as parameters; "CV in" counts CV
jacks; "Gate in/out" counts trigger/gate jacks. The OpenWare project is the firmware directory the counts were
read from.

| Device  | OpenWare project | Platform | MCU                | Audio in/out | Knobs | Encoders | CV in | CV out | Buttons | Gate in | Gate out | LEDs        | Screen          | Default block / rate |
|---------|------------------|----------|--------------------|--------------|-------|----------|-------|--------|---------|---------|----------|-------------|-----------------|----------------------|
| Witch   | Witch            | OWL2     | STM32F427, 168 MHz | 2 / 2        | 5     | 0        | 4 (attenuverted) | 2 | 4 + mode | 0     | 2        | 4 button + 6 level | none     | 128 / 48000          |
| Modular | OwlPedal (PLATFORM=Modular) | OWL1 | STM32F405, 168 MHz | 2 / 2 | 4 | 0 | 4 (summed with knobs, uncertain) | 0 | 1 | 1 | 1 | 1 red/green | none | 32 / 48000 |
| Lich    | Lich             | OWL2     | STM32F427, 168 MHz | 2 / 2        | 4     | 1 (push, patch select) | 4 (summed with knobs, 0-10 V, attenuated) | 2 (about 0-10 V) | 2 | 2 | 1 | 2 button + gate out | 7-segment digit | 32 / 48000 |
| Genius  | Genius           | OWL3     | STM32H743, 480 MHz | 2 / 2        | 0     | 2 (push) | 2     | 2      | 2       | 2       | 2        | none        | OLED 128x64     | 128 / 48000          |
| Magus   | Magus            | OWL2     | STM32F427, 168 MHz | 2 / 2        | 0     | 6 (push) | 20 ports, each in or out | (same 20 ports) | 0 | 0 | 0 | 16 RGB | OLED 128x64 | 32 / 48000 |

OWL3 variants exist in OpenWare for three of these: `Witch3`, `Magus3` and `Lich3` (STM32H743, 480 MHz). See
[Platform](#platform-owl1-owl2-owl3): the tree does not say which firmware a given unit runs.

The same table by OwlProgram id, for mappings:

| Device  | Parameters a patch reads                                   | Parameters a patch writes (CV out)        | Buttons a patch reads                          | Buttons a patch writes (gate out, LED)          |
|---------|------------------------------------------------------------|-------------------------------------------|------------------------------------------------|-------------------------------------------------|
| Witch   | A, B, C, D (knob + attenuverted CV); E (knob 5)            | F: CV out 1; G: CV out 2; BA..BD: CV in 1-4 attenuation | PUSHBUTTON = BUTTON_A, BUTTON_B, BUTTON_C, BUTTON_D | BUTTON_A..D: button LEDs; PUSHBUTTON / BUTTON_E: gate out 1; BUTTON_F: gate out 2 |
| Modular | A, B, C, D (knob + CV); E (uncertain, see Modular)         | none                                      | PUSHBUTTON = BUTTON_A (button or push gate in) | PUSHBUTTON / BUTTON_A: push gate out + LED; GREEN_BUTTON, RED_BUTTON: LED |
| Lich    | A, B, C, D                                                 | F: CV out 1; G: CV out 2                  | PUSHBUTTON = BUTTON_A (button 1 or gate in 1); BUTTON_B (button 2 or gate in 2) | BUTTON_A, BUTTON_B: button LEDs; PUSHBUTTON / BUTTON_C: gate out |
| Genius  | any 2 input parameters: by encoder; the first two registered inputs also get CV A/B in | the first two registered outputs (name ending `>`) on CV A/B out | PUSHBUTTON = BUTTON_A (SW A or trigger in A); BUTTON_B (SW B or trigger in B) | PUSHBUTTON / BUTTON_A: trigger out A; BUTTON_B: trigger out B |
| Magus   | A..H, AA..AH, BA..BD (20 ports; knob value by encoder + 0-10 V CV on the port) | any of the same 20, if its name ends with `>` (port becomes a 0-10 V output) | none | none |

## OwlProgram ids

From `LibSource/OpenWareMidiControl.h` (identical to OpenWare `Source/OpenWareMidiControl.h` for these enums):

- **Parameters** (`enum PatchParameterId`, lines 9-54): `PARAMETER_A`..`PARAMETER_H` = 0..7, `PARAMETER_AA`..`AH`
  = 8..15, `BA`..`BH` = 16..23, `CA`..`CH` = 24..31, `DA`..`DH` = 32..39. Values are 12-bit in firmware (0..4095)
  and 0.0..1.0 in a patch (`Source/Patch.cpp:43-61`).
- **Buttons** (`enum PatchButtonId`, lines 65-77): `PUSHBUTTON` = 1, `GREEN_BUTTON` = 2, `RED_BUTTON` = 3,
  `BUTTON_1`..`BUTTON_8` = 4..11, with `BUTTON_A`..`BUTTON_H` defined as `BUTTON_1`..`BUTTON_8` (lines 56-63). Id 0
  is the bypass button, which the firmware never reports to a patch (`Source/ProgramManager.cpp:308`).
- **Patch API** (`LibSource/Patch.h:40-53`): `getParameterValue(pid)`, `setParameterValue(pid, v)`,
  `isButtonPressed(bid)`, `setButton(bid, value)`, `getBlockSize()`, `getSampleRate()`, and the
  `buttonChanged()` callback (line 60).
- **Outputs.** A patch drives a CV output with `setParameterValue()`; the firmware passes every value to the
  device's `setAnalogValue()` (`Source/ProgramManager.cpp:321-329`). It drives a gate output or LED with
  `setButton()`, which reaches the device's `setGateValue()` (`Source/ProgramManager.cpp:337-340`). A parameter
  whose registered name ends with `>` is an output (`Source/ParameterController.hpp:45-52`); Genius and Magus
  need this to route it to a jack (see their sections); Witch and Lich route `PARAMETER_F` and `G` to the DACs
  regardless of the name.
- **Default `setAnalogValue`** (`Source/callbacks.cpp:240-252`): on devices with a DAC, `PARAMETER_F` goes to DAC
  channel 1 and `PARAMETER_G` to DAC channel 2.

How the two routes name these ids:

- **Faust** (`FaustSource/owl.cpp:844-921`): metadata `[OWL:A]`..`[OWL:H]` (also `[OWL:PARAMETER_A]`; `I`..`P`
  are aliases for `AA`..`AH`), `[OWL:AA]`..`[OWL:DH]`, buttons `[OWL:B1]`..`[OWL:B8]` = `BUTTON_A`..`BUTTON_H`,
  `[OWL:PUSH]`, `[OWL:ButtonA]`..`[OWL:ButtonD]`. Output widgets (bargraphs) should have labels ending in `>`
  (line 638 warns otherwise).
- **Gen** (`GenSource/GenPatch.hpp:13-22`, `192-220`): gen~ `param` names `A`..`H`, two-letter `AA`..`DH`, `Exp`
  (= `PARAMETER_E`), `Push`, `ButtonA`..`ButtonD`, and `freq`/`gain`/`gate`/`bend` for MIDI. Gen outputs beyond the
  audio channels become output parameters `PARAMETER_F`, `G`, ... named `Out3>`, `Out4>`, ... (lines 262-268),
  written each block with the block mean (lines 300-304). On Witch and Lich that puts gen outs 3 and 4 on the two
  CV outputs.

## Platform (OWL1, OWL2, OWL3)

The platform is the OwlProgram `PLATFORM=` value (`OwlProgram/compile.mk:59-80`); it follows the MCU of the
firmware build (`Hardware/owl1.mk`, `owl2.mk`, `owl3.mk`, which set `-DSTM32F405xx`, `-DSTM32F427xx` and
`-DSTM32H743xx`).

| Firmware project | Makefile include | MCU | Platform | In top-level `make all` |
|------------------|------------------|-----|----------|-------------------------|
| `OwlPedal/` with `PLATFORM=Modular` | `owl1.mk` (`OwlPedal/Makefile:4`, `17-19`) | STM32F405 | OWL1 | yes, as `owlpedal` (default `PLATFORM=Pedal`) |
| `Genius/`  | `owl3.mk` (`Genius/Makefile`) | STM32H743 | OWL3 | yes |
| `Witch/`   | `owl2.mk` (`Witch/Makefile`)  | STM32F427 | OWL2 | yes |
| `Witch3/`  | `owl3.mk` (`Witch3/Makefile`) | STM32H743 | OWL3 | no |
| `Magus/`   | `owl2.mk` (`Magus/Makefile`)  | STM32F427 | OWL2 | yes |
| `Magus3/`  | `owl3.mk` (`Magus3/Makefile`) | STM32H743 | OWL3 | no |
| `Lich/`    | `owl2.mk` (`Lich/Makefile`)   | STM32F427 | OWL2 | yes |
| `Lich3/`   | `owl3.mk` (`Lich3/Makefile`)  | STM32H743 | OWL3 | no |

(Top-level targets: OpenWare `Makefile:15`.) Patch size limits from OwlProgram `README.md:161-173`: OWL1 64K,
OWL2 144K, OWL3 80K (or 512K when built with `PLATFORM=OWL3`). The OWL1 and OWL2 patch linker scripts put the
patch at the same address (`OwlProgram/Source/owl1.ld:11`, `owl2.ld:11`), so per the README an OWL2 build up to
64K also runs on OWL1, with 1M of external RAM instead of 8M (`owl1.ld:12`, `owl2.ld:12`).

**Decided (D1, `docs/decisions.md`):** the Modular is built with `PLATFORM=OWL1` and must fit 64K; the Witch, Magus
and Lich, which have both an OWL2 project (the one `make all` builds) and an OWL3 project, are built for both, and
the platform a unit runs is read from the device. `tools/owl-build` takes OWL1, OWL2 or OWL3 and fails a
`patch.bin` over 64K, 144K or 512K; `tools/owl-bench` chooses the platform with `tools/owl/owlplatform.py`
(`choose`). The prebuilt `libowlprg.a` and `libdaisysp.a` (the loop's vendored copy) are Cortex-M4 with
fpv4-sp-d16 (`arm-none-eabi-readelf -A`: `Tag_CPU_name: "7E-M"`, `Tag_FP_arch: VFPv4-D16`), the same flags as
OWL1 and OWL2 in `compile.mk`, so they link for OWL1 unchanged. OWL1 has 1M of external RAM (`owl1.ld:12`), so a
patch's heap (delay lines) must fit 1M there. `HARDWARE_VERSION` is `"Magus3"` on Magus3
(`Magus3/Inc/hardware.h:6`) but `"Witch"` and `"Lich"` on both platforms (`Witch3/Core/Inc/hardware.h:6`,
`Lich3/Core/Inc/hardware.h:6`), so the version string alone won't tell OWL2 and OWL3 apart for those two.
Hardware ids (`Source/hardware_ids.h`): Magus 0x19, Lich 0x1e, Witch 0x1f, Genius 0x20, OWL Modular 0x22.

## Audio defaults

- Sample rate: `AUDIO_SAMPLINGRATE` 48000 (`Source/device.h:153-155`), not overridden by any of these devices
  (`Lich3/Core/Inc/hardware.h:40` sets the same 48000). The Modular's WM8731 codec is set to 48 kHz
  (`Source/wm8731.h:144`, `WM8731_SR_48_48`).
- Block size: `AUDIO_BLOCK_SIZE` defaults to 32 (`Source/device.h:157-159`); Genius sets 128
  (`Genius/Inc/hardware.h:62`) and Witch sets 128 (`Witch/Inc/hardware.h:30`). Witch3, Magus, Magus3, Lich, Lich3
  and the Modular use the default 32. This is only the default: the block size is the stored setting
  `settings.audio_blocksize` (`Source/ApplicationSettings.cpp:22`), changeable over MIDI
  (`Source/MidiHandler.cpp:199`) and clamped to 4..`CODEC_BLOCKSIZE` (`Source/Codec.cpp:54`; 512 by default,
  256 on Magus, `Magus/Inc/hardware.h:38`). A benchmark has to record the block size the device reports.
- CPU budget for the CPU % figure: `ARM_CYCLES_PER_SAMPLE` is 480 MHz / rate on the H743 devices
  (`Genius/Inc/hardware.h:59`, `Witch3/Core/Inc/hardware.h:21`, `Magus3/Inc/hardware.h:43`,
  `Lich3/Core/Inc/hardware.h:21`) and 168 MHz / rate otherwise (`Source/device.h:196-198`).
- Audio channels: 2 in, 2 out on every device (`AUDIO_CHANNELS 2` in each `hardware.h`). Codec: WM8731 on the
  Modular (`OwlPedal/Inc/hardware.h:37-38`), CS4271 on the others (`USE_CS4271` in each `hardware.h`).

## OWL Modular

Firmware: `OwlPedal/` built with `PLATFORM=Modular` (defines `OWL_MODULAR`; `OwlPedal/Makefile:17-19`).
`HARDWARE_VERSION "OWL Modular"`, USB name `OWL-MODULAR` (`OwlPedal/Inc/hardware.h:10-15`). Platform OWL1.
Pins from `OwlPedal/Inc/main.h`.

| Control | Pin / channel | OwlProgram id | Source |
|---------|---------------|---------------|--------|
| Audio in L/R, out L/R | WM8731 codec | audio channels 0, 1 | `OwlPedal/Inc/hardware.h:37-38`, `45` |
| Knob + CV A | `ADC_A` (ADC1) | `PARAMETER_A`, inverted (4095 - adc) | `OwlPedal/Src/OwlPedal.cpp:275` |
| Knob + CV B | `ADC_B` | `PARAMETER_B`, inverted | `OwlPedal/Src/OwlPedal.cpp:276` |
| Knob + CV C | `ADC_C` | `PARAMETER_C`, inverted | `OwlPedal/Src/OwlPedal.cpp:277` |
| Knob + CV D | `ADC_D` | `PARAMETER_D`, inverted | `OwlPedal/Src/OwlPedal.cpp:278` |
| ADC E | `ADC_E` (= ADC 5) | `PARAMETER_E`, not inverted | `OwlPedal/Src/OwlPedal.cpp:279`, `OwlPedal/Inc/hardware.h:69` |
| Pushbutton | `SW1` | `PUSHBUTTON` and `BUTTON_1` (= `BUTTON_A`); also sends MIDI CC `PATCH_BUTTON` (25) | `OwlPedal/Src/OwlPedal.cpp:201-207` |
| Push gate in | `PUSH_GATE_IN` | `PUSHBUTTON` and `BUTTON_1`, same as the button | `OwlPedal/Src/OwlPedal.cpp:209-216` |
| Push gate out | `PUSH_GATE_OUT` | written by `setButton(PUSHBUTTON or BUTTON_1)` | `OwlPedal/Src/OwlPedal.cpp:241-250` |
| LED (red/green) | `LED_RED`, `LED_GREEN` (not PWM on this build) | green by default: set green when a patch starts, and red only while the pushbutton is pressed or the push gate in is high (back to green on release), while the patch sets `PUSHBUTTON` or `BUTTON_1` (red at 512 or more, green below) and while it sets `RED_BUTTON`; `GREEN_BUTTON` lights it green; red at boot until the first patch starts; off in configure mode. The page draws it so (issue 755bfbf7) | `OwlPedal/Src/OwlPedal.cpp:47-48`, `160-184` (setLed), `201-215` (press, gate in), `241-264` (setGateValue), `340` (boot), `346-348` (onStartProgram), `350-363` (mode) |
| CV out | none (no `USE_DAC`) | none | `OwlPedal/Inc/hardware.h` |
| Screen, encoders | none | | |

UI: holding the pushbutton for about 3 s (`PATCH_CONFIG_COUNTER`, 3072 ms) enters configure mode, where knob A
selects the patch and knob D sets the output volume (`OwlPedal/Src/OwlPedal.cpp:14`, `23-24`, `396-475`).

**Uncertain:**
- The knob/CV summing is not in the firmware: each of A-D is one ADC channel. That each is a knob plus a CV jack
  summed in hardware comes from the product, not from these sources.
- Whether `ADC_E` is connected on the Modular (it is the expression input on the Pedal, `OwlPedal.cpp:288-296`).
  Treat `PARAMETER_E` as absent until a device shows otherwise.
- The firmware inverts A-D (`OwlPedal.cpp:275-278`) and OwlProgram inverts them again for
  `OWL_MODULAR_HARDWARE` in both `getParameterValue` and `setParameterValue` (`Source/Patch.cpp:47-48`, `57-58`).
  The net direction of the knobs needs a check on a device.
- The footswitch (bypass) pin is read on this build too (`OwlPedal.cpp:68-75`, `186-189`); whether the Modular has
  a bypass control is not in the sources.

## Genius

Firmware: `Genius/` (`OWL_GENIUS`, `HARDWARE_VERSION "Genius"`, USB name `OWL-GENIUS`,
`Genius/Inc/hardware.h:4-7`). Platform OWL3. Pins from `Genius/Inc/main.h`. The parameter handling is in
`Genius/Inc/GeniusParameterController.hpp` (below, "GPC").

| Control | Pin / channel | OwlProgram id | Source |
|---------|---------------|---------------|--------|
| Audio in L/R, out L/R | CS4271 (DAC inverted) | audio channels 0, 1 | `Genius/Inc/hardware.h:34-42` |
| Encoder 1 (top) | `ENC1_CH1/CH2`, timer `htim3` | adds to the parameter it selects; selects `PARAMETER_A` at reset | GPC `349-356`, `632-641`; `Genius/Inc/hardware.h:25`; `Genius/Src/Genius.cpp:186-192` |
| Encoder 2 (bottom) | `ENC2_CH1/CH2`, timer `htim2` | same; selects `PARAMETER_B` at reset | GPC `349-356`, `632-641`; `Genius/Inc/hardware.h:26` |
| Encoder 1 push | `ENC1_SW` | none: UI only (choose encoder 1's parameter; short press opens status/patch/volume pages) | GPC `62-64`, `146-148`, `224-242`, `357-361` |
| Encoder 2 push | `ENC2_SW` | none: UI only (choose encoder 2's parameter; short press opens the CV assign page) | GPC `65-67`, `224-242`, `304-347` |
| CV in A | `ADC0` (`ADC_A`) | added to the user value of the parameter assigned to "CV A In" | GPC `207-212`; `Genius/Src/Genius.cpp:157-166`, `172-174` |
| CV in B | `ADC1` (`ADC_B`) | same, for "CV B In" | GPC `207-212` |
| CV out A | DAC channel 1 | the parameter assigned to "CV A Out"; 0 V when none | `Genius/Src/Genius.cpp:177-179` |
| CV out B | DAC channel 2 | the parameter assigned to "CV B Out"; 0 V when none | `Genius/Src/Genius.cpp:180-182` |
| Button A | `SW_A` | `PUSHBUTTON` and `BUTTON_A`, ORed with trigger in A | `Genius/Src/Genius.cpp:136-143` |
| Trigger in A | `TR_IN_A` | `PUSHBUTTON` and `BUTTON_A`, ORed with button A | `Genius/Src/Genius.cpp:136-143` |
| Button B | `SW_B` | `BUTTON_B`, ORed with trigger in B | `Genius/Src/Genius.cpp:145-150` |
| Trigger in B | `TR_IN_B` | `BUTTON_B`, ORed with button B | `Genius/Src/Genius.cpp:145-150` |
| Trigger out A | `TR_OUT_A` (PD4) | `setButton(PUSHBUTTON or BUTTON_A)` | `Genius/Src/Genius.cpp:42`, `101-106` |
| Trigger out B | `TR_OUT_B` (PD3) | `setButton(BUTTON_B)` | `Genius/Src/Genius.cpp:43`, `107-109` |
| Screen | SSD1309 OLED, 128x64, mono | the patch can draw on it (screen patches); the standard page shows the two encoder parameters' names and values | `Genius/Inc/hardware.h:28-32`; `Source/device.h:95-98`; GPC `363-370` |
| LEDs | none in `main.h` | | `Genius/Inc/main.h` |
| MIDI | TRS serial MIDI in and out (`huart5`), USB device, USB host | | `Genius/Inc/hardware.h:55-68` |

CV assignment (GPC `184-197`): when a patch registers a parameter, the first two input parameters (name not ending
with `>`) take "CV A In" and "CV B In", and the first two output parameters (name ending with `>`) take "CV A Out"
and "CV B Out", in registration order. The user can reassign them on the assign page (GPC `304-347`). An assigned
CV input adds to the encoder's value: parameter = clamp(user + CV + `GENIUS_ADC_OFFSET` (-120)) (GPC `42`,
`207-212`). The default `setAnalogValue` also writes `PARAMETER_F`/`G` to the DACs (`Source/callbacks.cpp:240-252`;
the Genius override is commented out, `Genius/Src/Genius.cpp:120-132`), but every block `updateParameters`
overwrites both DACs with the assigned outputs, so only the assignment counts.

## Witch

Firmware: `Witch/` (`OWL_WITCH`, `HARDWARE_VERSION "Witch"`, USB name `OWL-WITCH`, `Witch/Inc/hardware.h:4-7`).
Platform OWL2. Pins from `Witch/Inc/main.h`. Knobs and CVs share the ADC: CV inputs on even channels, knobs on
odd ones (`Witch/Src/Witch.cpp:240-243`, `286-306`, `389-395`).

| Control | Pin / channel | OwlProgram id | Source |
|---------|---------------|---------------|--------|
| Audio in L/R, out L/R | CS4271 | audio channels 0, 1 | `Witch/Inc/hardware.h:14`, `53-56` |
| Knob 1 + CV in 1 | knob `ADC_B`, CV `ADC_A` | `PARAMETER_A` = knob + CV x attenuation | `Witch/Src/Witch.cpp:286-305` |
| Knob 2 + CV in 2 | knob `ADC_D`, CV `ADC_C` | `PARAMETER_B` | same |
| Knob 3 + CV in 3 | knob `ADC_F`, CV `ADC_E` | `PARAMETER_C` | same |
| Knob 4 + CV in 4 | knob `ADC_H`, CV `ADC_G` | `PARAMETER_D` | same |
| Knob 5 | `ADC_I` | `PARAMETER_E` | `Witch/Src/Witch.cpp:293`, `306` |
| CV in 1-4 attenuverters | knobs 1-4 while the mode button is held (bipolar, squared curve) | patch can set them with `setParameterValue(PARAMETER_BA..BD)` | `Witch/Src/Witch.cpp:127-138`, `262-276`; default `CV_ATTENUATION_DEFAULT` 2186 (1 V/oct over 5 V), lines `31`, `437-440` |
| CV out 1 | DAC channel 1 (`DAC1`) | `setParameterValue(PARAMETER_F)` (calibrated: `(v+70)*3521/4096`) | `Witch/Src/Witch.cpp:111-126` |
| CV out 2 | DAC channel 2 (`DAC2`) | `setParameterValue(PARAMETER_G)` | `Witch/Src/Witch.cpp:123-126` |
| Button 1 | `SW1` | `BUTTON_A` and `PUSHBUTTON` | `Witch/Src/Witch.cpp:79-84`, `99-101` |
| Button 2 | `SW2` | `BUTTON_B` | `Witch/Src/Witch.cpp:102-104` |
| Button 3 | `SW3` | `BUTTON_C` | `Witch/Src/Witch.cpp:105-107` |
| Button 4 | `SW4` (polled) | `BUTTON_D` | `Witch/Src/Witch.cpp:454-456` |
| Mode button | `SW5` | none: holds attenuverter mode, configure mode (patch select with buttons 1-4, volume with knob 5) | `Witch/Src/Witch.cpp:236-238`, `337-371` |
| Button LEDs 1-4 | `LEDSW1`..`LEDSW4` | lit red by the button press, and by `setButton(BUTTON_A..BUTTON_D)` | `Witch/Src/Witch.cpp:43-46`, `84`, `146-157` |
| Gate out 1 | `TR_OUT1` | `setButton(PUSHBUTTON or BUTTON_E)` | `Witch/Src/Witch.cpp:158-161` |
| Gate out 2 | `TR_OUT2` | `setButton(BUTTON_F)` | `Witch/Src/Witch.cpp:162-164` |
| Level LEDs 1-4 (by CV in A-D) | PWM (TIM3, TIM4, TIM13) | none: show the absolute value of CV in 1-4 x attenuation (the CV alone, not the knob); fully lit while the knob is in takeover; with Mode held, fully lit until the knob takes over the attenuation, then off | `Witch/Src/Witch.cpp:198-214`, `240-243`, `262-276`, `284-292` |
| Level LEDs 5-6 (by CV out F, G) | PWM (TIM3, TIM1) | none: show CV out 1, 2 (the DAC values, `PARAMETER_F`, `G`); both fully lit while knob 5 is in takeover; with Mode held, fully lit until knob 5 takes over the volume, then off | `Witch/Src/Witch.cpp:215-220`, `277-283`, `293-300` |
| LEDs by gate out 5, 6 | not in `setLed()` (LEDs 1-6 are the PWM ones) | none: presumably wired to the gate outs in hardware | `Witch/Src/Witch.cpp:33-36`, `198-233` |
| Gate in | none: `TRIG1`/`TRIG2` are defined (`hardware.h:45-48`) but not read in `Witch.cpp` | | |
| Screen, encoders | none | | |
| MIDI | USB device and USB host | | `Witch/Inc/hardware.h:25-28` |

Knobs 1-5 use takeover: after a patch change or a `setParameterValue()` on A-E, the knob does nothing until it
passes the stored value (`Witch/Src/Witch.cpp:54`, `61-77`, `389-400`).

**The panel and the manual** ([witch.rebeltech.org](https://witch.rebeltech.org/), `instructions.html` and the
panel drawings `img/WitchSubTract.svg` etc., read 2026-11-18; issue 7909e08c). The panel prints the knobs
**A**-**D** (knobs 1-4 above) and **E** (knob 5), the CV outs **F**, **G** (CV out 1, 2), the gate outs **5**,
**6** (gate out 1, 2) and the buttons **1**-**4** (with the trigger jacks over them); the CV in jacks are
unlabelled, under the letters A-D by their LEDs, and the audio and 9 V jacks carry symbols, not words (the
drawings, `Witch.svg`). The web page names the controls as printed.

Specifications (`instructions.html`, "Specifications"):

| | |
|---|---|
| ADC, DAC | 48 kHz, 24 bits |
| Audio processing | 48 kHz, 32 bits; USB audio out 48 kHz, 16 bits |
| Processor, memory | ARM Cortex-M4 at 168 MHz; 8 MB non-volatile patch and sample storage; 8 MB audio RAM |
| CV and trigger inputs | 0 to 5 V, Eurorack compatible |
| CV and trigger outputs | 0 to 5 V, Eurorack compatible |
| Stereo input | line level, 100 kOhm |
| Stereo output | headphone or line level, 22 Ohm |

Mode functions (`instructions.html`, "Mode Functions" and after): with the Mode button held, the buttons change
patches, knob E the output volume and knobs A-D the attenuation of CV in A-D.

- **Patches**: holding Mode shows the active slot on the buttons, yellow for patches 1-4 and red for 5-8; a
  press selects a slot, a second press toggles yellow and red; the new patch starts when Mode is released. Also
  MIDI Program Change.
- **Volume**: hold Mode, turn knob E until the two middle LEDs (by F and G) go out, then to the volume; also
  MIDI CC7.
- **CV attenuation**: hold Mode and turn knob A-D until its LED goes out (the value, by default about
  2 o'clock), then set it: centre is x0, clockwise up to x2, anticlockwise down to -x2 (`Witch.cpp:262-276`:
  the squared curve). Also MIDI CC83-86 (63-127 positive, below 63 inverted; 97 is 1 V/oct over 5 V).
- **Takeover LEDs**: the LED above a knob (above A-D: the CV in level LEDs 1-4; for E the two middle LEDs, by
  F and G: the CV out level LEDs 5-6) is fully lit while its parameter differs from the knob's position, after
  a turn with Mode held or a MIDI change (the manual gives CC75-79 for A-E in its text and CC20-24 in its
  MIDI chart); turning the knob to the value takes it back and the
  LED returns to showing the level. This is the firmware's takeover (`Witch.cpp:262-297`: `setLed(i+1, 4095)`
  while not taken, the attenuated CV or `dac_values` once taken). The LEDs by gate outs 5 and 6 are not in the
  firmware's `setLed()` (LEDs 1-6 are the PWM ones above), so they presumably follow the gate in hardware.
- **Other indications**: the top row of LEDs shows progress (left to right) while loading; flashing middle and
  flanking lights mean an error (Mode suppresses it); the bootloader (Mode held at power-on) alternates F and G.

**A patch's parameters on `BA`..`BD` set the CV attenuations** (issue 7adb8c30). Every `setParameterValue()` of
a patch reaches the device's `setAnalogValue()` (`Source/ProgramManager.cpp:321-329`), and the Witch's writes
`PARAMETER_BA`..`BD` into the takeover slots 5-8 (`Witch/Src/Witch.cpp:127-138`), the attenuations of CV in 1-4:
CV x value / 4096 (`getAttenuatedCV`, lines 240-243), so 0..1 of the parameter is x0..x1, never negative. Both
routes send every input parameter's default once at load (OwlProgram `FaustSource/owl.cpp` `OwlParameter`,
`GenSource/GenPatch.hpp` `GenParameter`). The attenuations start at `CV_ATTENUATION_DEFAULT` 2186 (x0.53,
1 V/oct over 5 V) at power-on only (`onSetup`, lines 436-440); a patch change keeps them (`onStartProgram`,
lines 389-402, resets knobs 1-5 only), so a value a patch sets stays for the next patches until the user turns
the attenuverter (mode button held, lines 262-276). Rule for this project (D67, issue
7adb8c30): a parameter on `BA`..`BD` must start within 0.05 of 0.53 of its travel on both routes (taper and
steps applied, as OwlProgram computes it), so that loading the patch leaves CV in 1-4 at about the firmware's
scaling; any other parameter takes an id from `BE` on. `scripts/check-design.py` checks every model. Today
only aether-particle uses `BA`..`BD` (r_size, r_decay, r_tilt, r_speed: x0.50..0.55); volt-syphon's rise, fall
and gate_gainin moved from `BA`..`BC` to `BE`..`BG` (rise at 2 ms had set CV in 1 to x0, leaving freq_main
with no CV). `BA`..`BD` stay usable because they are the Magus's ports 17-20.

**Witch3 (OWL3)**: `Witch3/` has `Witch3/Core/Inc/hardware.h` (5 ADC values instead of 9, line 70; one
`TR_OUT1` and no `TR_OUT2`, no `LEDPWM1`..`6` in `Witch3/Core/Inc/main.h`) but no device `.cpp` file
(`Witch3/Core/Src/` has only CubeMX files), so it runs the weak defaults in `Source/callbacks.cpp`: `ADC_A`..`D` to
`PARAMETER_A`..`D` and `ADC_E` to `PARAMETER_E` (lines 355-369), DAC 1/2 from `PARAMETER_F`/`G` (lines 240-252), and
no button handling. **Uncertain:** that mapping does not match the Witch panel, so the Witch3 project looks
unfinished in this tree; if the Witch on the bench is an OWL3 unit, its controls need checking on the device.

## Magus

Firmware: `Magus/` (OWL2, `HARDWARE_VERSION "Magus"`) and `Magus3/` (OWL3, `HARDWARE_VERSION "Magus3"`). Their
`Magus.cpp` files are the same except that Magus3 also enables USB host power (`Magus3/Src/Magus.cpp:148-151`);
lines below are from `Magus3/Src/Magus.cpp`. The parameter handling is in `Source/MagusParameterController.hpp`
(below, "MPC"). Magus has no ADC, DAC or buttons as the firmware counts them: `NOF_ADC_VALUES 0`,
`NOF_BUTTONS 0`, `USE_DAC` off (`Magus/Inc/hardware.h:51-55`, `Magus3/Inc/hardware.h:64-68`). Its CV goes through
a MAX11300 with 20 configurable ports.

| Control | Pin / channel | OwlProgram id | Source |
|---------|---------------|---------------|--------|
| Audio in L/R, out L/R | CS4271 | audio channels 0, 1 | `Magus3/Inc/hardware.h:28-35` |
| Ports 1-16 | MAX11300 ports 1-16 | `PARAMETER_A`..`H`, `AA`..`AH` (port n = pid n-1) | `Magus3/Src/Magus.cpp:200-211` |
| Ports 17-20 | MAX11300 ports 17-20 | `PARAMETER_BA`..`BD` (pid 16-19) | `Magus3/Src/Magus.cpp:212-219` |
| Port as input | 0..+10 V ADC (default for every port) | parameter = smoothed (encoder user value + CV) | `Magus3/Src/Magus.cpp:188-191`, `201-202`; MPC `161-164`, `331-334` |
| Port as output | 0..+10 V DAC, when the patch registers that parameter with a name ending in `>` | `setParameterValue(pid)` | MPC `297-303`; `Magus3/Src/Magus.cpp:185-187`, `203-210` |
| Encoder L (top left) | MAX encoder chip (`HAL_Encoders`) | adds to its selected parameter (default `PARAMETER_BA`) | MPC `45`, `155`, `343-346`, `369-375` |
| Encoder R (top right) | same | selects encoder L's parameter (any of the 20/40) | MPC `46`, `348-351`, `370-372` |
| Encoders 1-4 (bottom row) | same | add to their selected parameter; defaults `PARAMETER_A`, `C`, `E`, `G`; encoder n can select only `{2n-2, 2n-1, 2n+6, 2n+7}` (1: A, B, AA, AB; 2: C, D, AC, AD; 3: E, F, AE, AF; 4: G, H, AG, AH) | MPC `47-50`, `156-160`, `353-362` |
| Encoder pushes (6) | same | none: UI only (L: global select, R: status, 1-4: block select) | MPC `54-61`, `376-406` |
| LEDs 1-16 | TLC5946, RGB | none: colour shows the value of port 1-16 (input or output palette) | `Magus3/Src/Magus.cpp:73-77`, `166-177` |
| Screen | SSD1309 OLED, 128x64, mono | patch can draw on it | `Magus3/Inc/hardware.h:22-25`; `Source/device.h:95-98` |
| Gates, buttons | none (any port can carry a gate as a 0-10 V input or output) | | `Magus3/Inc/hardware.h:67` |
| MIDI | USB device, USB host; TRS MIDI out on Magus (OWL2) only | | `Magus/Inc/hardware.h:33-43`; `Magus3/Inc/hardware.h:53-56` (disabled) |

Parameter count: Magus (OWL2) has 40 parameters (`Magus/Inc/hardware.h:53`), Magus3 only 20 (`A`..`BD`,
`Magus3/Inc/hardware.h:66`): on Magus3 a patch cannot use `BE`..`DH`. On both, only the first 20 have a jack.

## Lich

Firmware: `Lich/` (OWL2) and `Lich3/` (OWL3); `OWL_LICH`, `HARDWARE_VERSION "Lich"` in both
(`Lich/Inc/hardware.h:4-6`, `Lich3/Core/Inc/hardware.h:4-6`). The two `Lich.cpp` files differ only in a comment
(line 61), so the line numbers below hold for `Lich/Src/Lich.cpp` and `Lich3/Core/Src/Lich.cpp`. Pins from
`Lich/Inc/main.h`.

| Control | Pin / channel | OwlProgram id | Source |
|---------|---------------|---------------|--------|
| Audio in L/R, out L/R | CS4271 | audio channels 0, 1 | `Lich/Inc/hardware.h:14`, `49-50` |
| Knob + CV A | `ADC_A` (ADC1) | `PARAMETER_A`, inverted | `Source/callbacks.cpp:336-340`; `Lich/Inc/hardware.h:36-39` |
| Knob + CV B | `ADC_B` | `PARAMETER_B`, inverted | same |
| Knob + CV C | `ADC_C` | `PARAMETER_C`, inverted | same |
| Knob + CV D | `ADC_D` | `PARAMETER_D`, inverted | same |
| Button 1 | `SW1` | `BUTTON_A` and `PUSHBUTTON`, ORed with gate in 1 | `Lich.cpp:70-78` |
| Gate in 1 | `GATE_IN1` | `BUTTON_A` and `PUSHBUTTON`, ORed with button 1 | `Lich.cpp:70-78` |
| Button 2 | `SW2` | `BUTTON_B`, ORed with gate in 2 | `Lich.cpp:79-86` |
| Gate in 2 | `GATE_IN2` | `BUTTON_B`, ORed with button 2 | `Lich.cpp:79-86` |
| Button LEDs 1, 2 | `LED_SW1`, `LED_SW2` | lit by the button/gate, and by `setButton(BUTTON_A)`, `setButton(BUTTON_B)` | `Lich.cpp:76`, `84`, `102-109`, `117-126` |
| Gate out | `GATE_OUT` | `setButton(PUSHBUTTON or BUTTON_C)` | `Lich.cpp:110-113` |
| CV out 1 | DAC channel 1 | `setParameterValue(PARAMETER_F)` | `Lich.cpp:90-100` |
| CV out 2 | DAC channel 2 | `setParameterValue(PARAMETER_G)` | `Lich.cpp:90-100` |
| Encoder + push | `htim2` encoder, `ENC_SW` | none: patch select (push to load, hold to save as default) | `Lich.cpp:128-138`, `163-208` |
| Display | one 7-segment digit with dot (`DISPLAY_A`..`G`, `DP`) | none: patch number in hex, status letters | `Lich.cpp:28-66`, `163-225` |
| MIDI | USB device and USB host | | `Lich/Inc/hardware.h:26-27` |

**Knob + CV** (Befaco's [Lich v1 user manual](https://befaco.org/docs/Lich/Lich_v1_User_Manual.pdf), Rev
12/2020, page 3, read 2026-11-19): each of A-D is one ADC channel in the firmware, and the hardware sums the knob
with its CV input: "the voltage applied to these inputs is summed with the Pot values", a CV range of 10 V peak to
peak (0-10 V). Each CV input has a hardware attenuator (the four small pots over the CV jacks, part 7), which no
patch reads. The CV outs 1, 2 give "approximately 10 V positive" (0 to about 10 V). The gate out has an LED over
its jack (the manual's panel, page 2). The panel, top to bottom (page 2; `web/devices.js` draws it): USB A (host)
and USB B (device); the digit and the PATCH encoder in one frame; knob A (the largest) and B; buttons 1, 2 beside
knobs C, D; the four attenuators; CV in A-D; then in columns IN L/R, GATE 1/2, GATE OUT, CV OUT 1/2, OUT L/R, the
outputs with red jacks.

## Voltages

The jacks' voltage ranges, levels and impedances, which the firmware and OwlProgram sources do not give. From the
operator (Rebel Technology, answer to ESC6, escalation c8c16bf7, 2026-11-20; "operator, 2026-11-20" below), and
for the Witch also its manual ([witch.rebeltech.org](https://witch.rebeltech.org/), `instructions.html`,
"Specifications", see Witch), which agrees. The Lich's are Befaco's manual's (see Lich).

| Device | CV in | CV out | Gate / trigger in | Gate / trigger out | Audio in, out | Source |
|---|---|---|---|---|---|---|
| Witch | 4, 0 to 5 V | 2, 0 to 5 V | none (the CV in 1-4 take triggers, 0 to 5 V) | 2, 5 V | line in 100 kOhm; headphone or line out 22 Ohm; coupling not stated | operator, 2026-11-20; Witch manual |
| OWL Modular | 4 (with the knobs), 0 to 10 V, unipolar | none | 1 (push gate in), Schmitt trigger at 2 V | 1 (push gate out), 5 V | as the Genius: DC coupled, 10 V peak to peak, inputs 100 kOhm or more, outputs 1 kOhm or less | operator, 2026-11-20 (the Modular taken to be the same as the Genius) |
| Lich | 4 (summed with the knobs), 0 to 10 V | 2, about 0 to 10 V | 2, Schmitt trigger at 2 V | 1, 5 V | not stated | Befaco's Lich manual; gates: operator, 2026-11-20 |
| Genius | 2, 0 to 10 V, unipolar | 2, 0 to 10 V, unipolar | 2, Schmitt trigger at 2 V | 2, 5 V | DC coupled, 10 V peak to peak; inputs 100 kOhm or more, outputs 1 kOhm or less | operator, 2026-11-20 |
| Magus | 20 ports, each input or output, each bipolar or unipolar (the firmware sets every port 0 to +10 V, see Magus) | (the same ports) | none (a port as a CV input) | none (a port as a CV output) | not stated | operator, 2026-11-20 |

- **Gates, every device** (operator, 2026-11-20): gate and trigger outputs give 5 V; gate and trigger inputs are
  Schmitt triggers switching at 2 V. A 5 V gate into a 0 to 10 V CV input therefore reads about half scale
  (0.5), and into the Witch's 0 to 5 V CV input full scale.
- **Audio and DC**: the Genius's audio inputs and outputs are DC coupled (operator, 2026-11-20), and the Modular is
  taken to be the same, so on those two a slow ramp, a gate or an LFO passes through the audio jacks (the patches'
  DESIGN.md notes on whether the OWL audio inputs or outputs pass DC). For the Witch, Magus and Lich the coupling
  is not stated: [Open questions](#open-questions) 6.
- The Magus's ports: the operator's answer is that each port can be bipolar or unipolar and an input or an output;
  OpenWare (`Magus3/Src/Magus.cpp:188-191`, `201-202`) configures every port as 0 to +10 V, input by default and
  output for a parameter whose name ends in `>`, so a patch sees the unipolar range.

## Open questions

1. **Platforms.** The sources put the Modular on OWL1 (not OWL2) and give the Witch, Magus and Lich an OWL2
   project (built by `make all`) besides an OWL3 one. Which firmware each unit runs has to be read from the
   device (`tools/owl/owlprobe.py` and the device's stats) before choosing the build platform. An OWL2 build of up
   to 64K should run on the OWL1 Modular.
2. **Witch3** has no device code in this tree, so on an OWL3 Witch the controls would follow the generic defaults,
   not the panel (see Witch).
3. **Modular knob direction**: inverted in both firmware and OwlProgram; check on a device. Whether `PARAMETER_E`
   and the bypass footswitch exist on the Modular.
4. **Knob + CV summing** on the Modular is hardware, outside these sources. On the Lich it is settled by Befaco's
   manual: the CV (0-10 V, through a hardware attenuator) is summed with the knob (see Lich).
5. **Block size** is a stored setting; the defaults above may not be what a unit runs.
6. **Audio DC coupling**: settled for the Genius (DC coupled, operator, 2026-11-20) and, by the operator's
   assumption, the Modular ([Voltages](#voltages)); not stated for the Witch, Magus and Lich.
