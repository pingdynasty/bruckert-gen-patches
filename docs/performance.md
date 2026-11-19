# Performance: why the Gen route is lighter than the Faust route

On the Genius (OWL3, [results/device-genius.md](../results/device-genius.md)) the Gen route uses less CPU than
the Faust route on 18 of 23 models and ties on 5; Faust never wins. The Faust binaries are also about twice the
size (35..75 kB against 17..38 kB). On the host ([results/native.md](../results/native.md), Apple M1 Pro) the
order is mixed. This document explains both from the generated code (backlog 9e4b09ad, task perf-research,
cycle 17). It is research only: no patch, script or OwlProgram file was changed for it.

## 1. Method

Tools: faust 2.88.0 (Homebrew), arm-none-eabi-gcc 14.3.1 (Arm GNU Toolchain 14.3.rel1), Apple clang (the host),
OwlProgram branch `feature/bruckert` at `a2965e69`. Everything below was built on 2026-11-19 under `build/perf/`
of the worker's checkout (scratch, not committed); only excerpts are quoted here.

- **Device code.** Each model's routes built for OWL3 with `tools/owl-build faust|gen patches/<model>/<route> <name>
  OWL3 <out>`, that is with OwlProgram's flags: `-mcpu=cortex-m7 -mfloat-abi=hard -mfpu=fpv5-d16
  -fsingle-precision-constant -mthumb -mtune=cortex-m4 -O3 -ffast-math -flto -fpic -fpie -nostdlib -fno-builtin
  -fno-omit-frame-pointer -mno-unaligned-access` (`compile.mk`), and for Faust `faust -light -i -inpl -mem -a
  FaustSource/owl.cpp -fm faustmath.h` plus the model's `faustflags` (`faust.mk`, `tools/owl-build`). The
  aether-particle builds are byte for byte the size of the measured ones (Faust 75292, Gen 37876 bytes); for
  the other models the sources changed a little since the Genius run of 2026-11-17 (binaries within 4%), which
  does not change the code discussed here.
- **Disassembly.** `arm-none-eabi-objdump -d -C patch.elf`, `arm-none-eabi-nm -C -S --size-sort patch.elf`,
  `arm-none-eabi-size -A`. With `-flto` the DSP is inlined: the Faust inner loop is `mydsp::compute(int, float**,
  float**)`, the Gen one `<export>::State::perform(float**, float**, int)` (or, for small exports, inlined into
  `GenPatch::processAudio`). A small script counted each function's instructions by class (loads and stores,
  FP arithmetic, conversions, divisions, branches, calls and their targets). The counts are *static* (the
  instructions in the function), not executed counts: no emulator was available, and no device was connected.
- **Native timings.** `tools/native-render`'s harness (`tools/native/render.py`: `-O3 -ffast-math`, block 64,
  48 kHz, the sweep input, the minimum of 11..15 runs), driven by a scratch script that builds variants: other
  faust options, other compiler flags, other parameter values, or a scratch copy of a port with one part
  removed (ablation, with `-pn` on a sub-program). The Faust programs and exports are the ones in
  `patches/<model>/` (the OWL builds'), so the native timings are a few % off `results/native.md`, which
  renders the vendored sources; run-to-run noise is about ±5%.
- **OwlProgram experiments.** To see what an OwlProgram change would do, a scratch copy of OwlProgram (in
  `build/perf/`, never the worktree) was built with `OWLPROGRAM=<copy> tools/owl-build ...`: (a) `faustmath.h`
  with `fast_floorf`, `fast_ceilf`, `fast_sqrtf`, `fast_rintf` and `fast_roundf` as `__builtin_*` (called
  *faust-fm* below); (b) `faust.mk` without `-inpl -mem` and `owl.cpp` with `new mydsp()` (*faust-nomem*).

Models: aether-particle (the biggest gap), lorenz-rossler-chaos, poisson-cloud and pulsar-synth (2x on the
device), hp_butterworth and cswitch-tremolo (ties), curvature-shaper (host and device disagree), and, for the
"a few points more" group, aether-drift, erbeverb-clone, sature-delay and volt-drama (libm calls only).

Cycle budget, for reading the device numbers: the Genius' STM32H743 runs at 480 MHz, so at 48 kHz one sample has
10000 cycles and 1% CPU is 100 cycles per sample. The firmware reports CPU in whole percent, and the idle patch
reads 1% (`tools/owl/idle-OWL3.bin`).

## 2. Analysis

### aether-particle (Genius: Faust 61%, Gen 31%; host: 117 / 59 ns per sample)

A granular processor: a 20 s stereo grain buffer, a grain scheduler (a clock with a Gaussian jitter, a
probability gate, four voices each with a duration, a start offset, a pitch, a bit-crush hold and a window), and
a 4-delay FDN reverb after it.

**The cause: event-rate work done at audio rate.** The export's `perform()` is a gen~ codebox with `if` blocks.
The scheduler's expensive part, a new grain (two Gaussian draws, a Box-Muller with `log`, `sqrt` and `cos`, four
`noise()` calls, the start offset's `wrap`, `pow` for the skew), runs only when the clock fires, at the grain
rate (4 Hz by default: once every 12000 samples), and each voice's read, window and crush only while that voice
is playing:

```cpp
// patches/aether-particle/gen/aether_particle.cpp, perform(), once per sample
if ((m_h_g_clock_52 >= m_h_g_next_51)) {          // the grain clock: a few times per second
    ...
    t_sample jt = (((int)1) + (box_muller_() * (m_g_std_density_74 * ((t_sample)0.01))));
    if ((((noise() * ((t_sample)0.5)) + ((t_sample)0.5)) < (m_g_prob_76 * ((t_sample)0.01)))) {
        ...
        if ((v_idx > ((int)0))) {
            t_sample gauss = box_muller_();
...
if ((m_v1_tmr_50 < m_v1_dur_49)) {                 // voice 1 only while it plays
```

Faust has no control flow: `select2(c, a, b)` (and the port's `g.clip`, `g.wrap`, `g.safediv`, which are made
of it) computes both `a` and `b` on every sample and keeps one. The Faust compiler hoists the branches into
temporaries before the select, so the generated `compute()` runs the whole scheduler every sample: the seven
noise streams (`g.noises(7, k)`: seven LCG steps), both Box-Muller draws, the start offsets of all four voices
with their wraps, and every voice's buffer read, window polynomial and crush hold, whether or not a grain
starts or a voice plays:

```cpp
// FaustPatch.hpp (faust -light -i -inpl -mem), mydsp::compute(), every sample
int iTemp6 = faust_wrap_mul(1103515245, faust_wrap_add(12345, iRec3[1]));
...                                                // seven LCG steps
iRec3[0] = faust_wrap_mul(1103515245, faust_wrap_add(12345, iTemp11));
float fTemp12 = fast_fabsf(4.656613e-10f * static_cast<float>(iTemp9));
float fTemp13 = fSlow5 * (1.0f + fSlow6 * fast_sqrtf(-(2.0f * fast_logf(...))) * fast_cosf(1.4629181e-09f * ...));
fRec2[0] = ((iTemp5) ? ((fTemp13 <= 4e+01f) ? 4e+01f : ...) : fTemp4);   // kept only when the clock fires
```

The native ablation (scratch copies of the port, `-pn` on a sub-program, host ns per sample) puts the cost
where this predicts:

| Program (Faust route) | ns/sample |
|---|---:|
| `process` (the whole model) | 118.6 |
| the seven noise streams alone (`g.noises(7, k)`) | 15.6 |
| the scheduler `ctrl` (noises, Box-Muller, the four voices' state) | 80.3 |
| scheduler and grains (`ctrl : grains`) | 79.7 |
| the reverb alone | 49.9 |
| *Gen route, whole model, for comparison* | 61.4 |

The scheduler alone costs the Faust route more than the whole Gen route. The Gen route's own cost barely moves
with the grains: 57.0 ns with `g_prob=0` (no grain ever starts), 61.4 at the defaults, 68.5 with
`g_density=60 g_size=2000` (all four voices busy); the Faust route stays at 118..125 whatever the settings.
This is also why the Genius readings spread more on the Gen route (19..31% against 51..61%, the
`device-genius.md` note): Gen's cost follows the grains, Faust's does not.

**Instruction mix** (static, the OWL3 inner loop):

| | Faust `compute()` | Gen `perform()` |
|---|---:|---:|
| bytes | 22318 | 13714 |
| instructions | 6176 | 3732 |
| integer loads / stores | 769 / 282 | 312 / 65 |
| FP loads / stores | 750 / 235 | 498 / 182 |
| FP arithmetic | 1971 | 1581 |
| branches / IT blocks | 620 / 206 | 236 / 54 |
| divisions (`vdiv`, `sdiv`) | 14 | 13 |
| calls | 85: `floorf` x43, `ceilf` x22, `tanhf` x16, `sqrtf` x4 | 22: `tanhf` x18, `sqrtf` x4 |
| double-precision instructions | 0 | 0 |

**Double vs float.** Neither route has a double-precision instruction or a soft-float call (`__aeabi_d*`) in the
whole binary: `-fsingle-precision-constant`, Faust's `-single` default for FAUSTFLOAT float, and genlib's
`GENLIB_USE_FLOAT32` keep everything in single precision. (The M7's FPv5-D16 has double precision in hardware
anyway, but at several times the latency.)

**libm calls.** OwlProgram compiles with `-fno-builtin`, so a plain C call to `floorf`, `ceilf` or `sqrtf` is
not turned into the M7's single instruction (`vrintm`, `vrintp`, `vsqrt`) but stays a call into newlib. Faust's
`-fm faustmath.h` maps `fast_floorf(x)` to `floorf(x)` and `fast_ceilf` to `ceilf` (`FaustSource/faustmath.h`),
and the port's `g.wrap` / truncation (genlib's `wrap()` emulated as `(x < 0) ? ceil(x) : floor(x)`) puts a
pair of them in every wrap, one of which runs. newlib's `floorf` is 20..30 instructions of bit manipulation, with a call, a return
and the spills of the caller-saved `s0..s15` around it:

```
; mydsp::compute, OWL3: a wrap's truncation, through the -mem state pointer
24006826:  eeb0 0a6b   vmov.f32  s0, s23
2400682a:  f009 ff9d   bl        24010768 <ceilf>
2400682e:  f8db 3124   ldr.w     r3, [fp, #292]     ; the address of a state array (-mem)
24006832:  edd3 7a01   vldr      s15, [r3, #4]      ; then its value
```

Gen's `floor()` is genlib's, on `t_sample` (float): it goes through `std::floor(float)`, which libstdc++ writes
as `__builtin_floorf`, and is one `vrintm.f32` instruction (14 in Gen's loop, none in Faust's). `sqrtf` is a call on both routes
(newlib's wrapper around `vsqrt.f32`). `tanhf` is newlib's (it calls `expm1f`) on both routes, at the same
number of sites. `sin`, `cos`, `exp`, `log` and `pow` are OwlProgram's table versions on both routes
(`basicmaths.h`: `arm_sin_f32`, `arm_cos_f32`, `fast_expf`, `fast_logf`, `fast_powf`), inlined.

With the `__builtin` faustmath.h (*faust-fm*), the Faust loop's 85 calls drop to 16 (`tanhf` only), and 82
`vrintm` and 22 `vrintp` take their place; the binary grows by 328 bytes.

**Memory layout.** Both routes allocate about 8 MB, nearly all of it the two 3.84 MB grain buffers
([results/heap.md](../results/heap.md)): Faust in 74 allocations, Gen in 11. The firmware gives the patch
its heap as on-chip RAM first (the CCM RAM, the rest of the 512 KB AXI SRAM it runs from, the "plus" RAM)
and the 8 MB SDRAM last (OpenWare `Source/ProgramManager.cpp`), and FreeRTOS' heap_5 allocates first fit in that
order; the grain buffers land in SDRAM on both routes, behind the M7's data cache (`USE_DCACHE`,
`Genius/Inc/hardware.h`). The grain reads are random access into 3.84 MB, so they miss the cache on both
routes; Gen only reads for the voices that play, Faust reads for all four every sample. With `-mem` every Faust
state array, even a two-float recursion (`fRec2[2]`), is a separate heap block reached through a pointer in the
`mydsp` object: one more load per access (`ldr r3, [fp, #292]` above), and the compiler cannot keep the state in
registers across the loop because the pointers may alias each other and the in-place audio buffers (`-inpl`).
The *faust-nomem* build (state arrays inside `mydsp`) halves the loop's integer loads, 741 to 385 (with the
`__builtin` faustmath.h on both).

**The OwlProgram wrappers.** Per block of 128 samples, `FaustPatch::processAudio` (`FaustSource/owl.cpp`) points
the inputs and outputs at the same buffers (`-inpl`), calls `fUI.update()` (each parameter's
`OwlParameter::update`, about 110 instructions) and `compute()`. `GenPatch::processAudio`
(`GenSource/GenPatch.hpp`) calls each `GenParameter::update` (about 270 instructions, the tapers of D4) and
`gen::perform()`. With 23 parameters that is 2500..6000 cycles a block, 20..50 cycles a sample: under 0.5% of
the Genius on either route, and about the same on both. The wrappers do not explain the gap.

**Code size** (bytes, symbol sizes from `nm`; aliases counted once):

| | Faust | Gen |
|---|---:|---:|
| `patch.bin` | 75292 | 37876 |
| the inner loop (`compute` / `perform`) | 22318 | 13714 |
| `-mem` state management (`memoryCreate` 3500, `memoryDestroy` 11380, `instanceClear`, `instanceInit`, ...) | 17572 | 326 |
| UI and metadata (`buildUserInterface` 7604, `metadata` 3296, `OwlUI::add*` 4 x 808, `MetaData::declare` 836, ...) | 16924 | (in the wrapper) |
| the wrapper (`FaustPatch` / `GenPatch`, `GenParameter`, `setup`, MIDI) | 5392 | 11962 |
| tables (`sinTable_f32` 2052, `fast_log_table` 1024, `fast_pow_table`) | 3532 | 3340 |
| newlib (libm and libc) | 3664 | 4326 |
| Faust architecture: sound files (`SampleBuffer16/32`, `WaveReader`) | 2936 | 1888 |

The Faust route's extra 37 kB is the bigger loop (+8.6 kB), `-mem`'s one `allocate` and one `destroy` call per
state array (+17 kB: `memoryDestroy` alone is 11 kB of 74 virtual calls with their inlined destructors), and the
Faust UI: `buildUserInterface` and `metadata` declare each widget and each `[OWL:..]` / `[unit:..]` key as
string calls through `OwlUI`, inlined by LTO (+13 kB over Gen's parameter table). The static tables are the
same OwlProgram tables on both routes (the Faust program declares none of its own:
[results/heap.md](../results/heap.md), *Static tables* 0). Without `-mem` (*faust-nomem*) the binary is only
500 bytes smaller (75100): `memoryDestroy` goes, but LTO then inlines more of the UI into `metadata` (13 kB).

### lorenz-rossler-chaos (Genius: Faust 8%, Gen 4%; host: 53 / 24 ns)

One RK4 step per sample of either the Lorenz or the Rössler system, chosen by the `system` parameter.

- **Both systems on every sample.** The export branches on the parameter (`if ((m_system_9 < ((t_sample)0.5)))
  { ...Lorenz... } else { ...Rössler... }`) and runs one RK4 step. The Faust port selects the result
  (`xs = select2(lor, (rx : _, !, !), (lx : _, !, !))`), so `compute()` runs both RK4 steps, four derivative
  evaluations of each system, and throws one away. The Gen loop is 613 instructions for both branches, of
  which a sample executes one; the Faust loop is 832, all executed.
- **The bit-exactness guard.** The port wraps every operation in `K = g.keep`, an identity (`max(x, -3e38)`) that
  Faust's normalizer does not see through, so that it computes gen's expressions in gen's order and the chaotic
  trajectories stay bit-exact (results/native.md: bit-exact). Each is a `vmaxnm.f32`: 120 in the Faust loop
  (10 in Gen's). Natively, a scratch copy with `K = _` runs in 36.4 ns instead of 56.6 (Gen: 28.1); on the
  in-order M7 each `vmaxnm` is one more issue slot in a serial chain.
- No libm call on either route, no double, no memory to speak of (1.8 kB). The gap is the double work plus the
  guard.

### poisson-cloud (Genius: Faust 3%, Gen 2%; host: 10.3 / 5.5 ns)

A burst of N gates at Poisson intervals. Same cause as aether-particle at a smaller scale: the next interval
(an exponential draw: three LCG steps, `fast_logf`, a division) is computed by the Faust loop on every sample
and kept only at a gate; the export computes it in the `if` of a new gate (`maxa_13 = ((noise() + 1) * 0.5)`
under `if ((m_phase_8 >= 1))`). Natively the Faust route is 2.2x the Gen route (12.8 / 5.9 ns), on the Genius
3% against 2%, close to the idle patch's 1%: most of either reading is the firmware's own per-block work, and
whole percents cannot show more.

### pulsar-synth (Genius: Faust 6%, Gen 3%; host: 15.1 / 9.3 ns)

A pulsar train: a pulsaret (one of four waveforms under one of four windows) at the start of each period, then
silence, with a pan that alternates per pulse.

- The export computes the pulsaret and its window only inside `if ((in_pulsaret && m_h_pulsar_active_9))`, and
  only the selected waveform and window (`if ((m_wave_shape_4 == 0)) ... else if ...`); Faust computes the
  waveforms and windows that the selects need on every sample, in and out of the pulsaret.
- Three phase wraps (`g.wrap`, a `floorf` / `ceilf` pair each) and an `fmod(h_pulse_count, 2)` for the pan
  direction, each sample: on the device 9 libm calls in the loop (`floorf` x5, `ceilf` x3, `fmodf` x1); newlib's
  `fmodf` is an iterative bit loop, the most expensive of them. The Gen route has none (genlib's `wrap` is
  inline, its floor a `vrintm`).

### hp_butterworth (tie: 4% and 4%; host: 16.8 / 10.9 ns)

A 4-pole Butterworth high-pass whose coefficients follow a smoothed cutoff, recomputed every sample on both
routes (`cos`, `sin`, four divisions: OwlProgram's `arm_cos_f32` / `arm_sin_f32` tables on the device, inline,
no libm call). Both loops are straight-line code with no selects to speak of, the same algorithm. The Faust
route does twice the filtering (dual-mono, D13: the export is 1-in / 1-out and filters only the left channel,
patches/hp_butterworth/README.md), which is the host's 1.5x; on the Genius the coefficient update, shared by
both channels, dominates, and the difference stays inside the 1% resolution.

### cswitch-tremolo (tie: 7% and 7%; host: Faust faster, 17.0 / 23.2 ns)

Both routes have libm calls here: Faust's `g.wrap`s give `floorf` x3 and `ceilf` x2, Gen's `fract()` is genlib's
`modff` call (`genlib_ops.h`: `fract(x) = modff(x, &unused)`). On the M7 the libm calls on both sides even it
out. Why the Faust route is ahead on the host was not traced further (the host build has neither route's libm
calls: Apple's `floorf` and `modff` are cheap, or inlined).

### curvature-shaper (host and device disagree: Genius 2% / 1%, host 6.5 / 11.4 ns)

A waveshaper with two `pow` per sample and no state: the same arithmetic on both routes. On the device both
routes' `pow` is OwlProgram's `fast_powf` (a table, `basicmaths.h`, which genlib.h includes too), and the
readings are 2% and 1% against the idle patch's 1%: the difference is at the firmware's resolution. On the host
the two routes use different `pow`s (Faust `std::pow`; the export genlib's `safepow`, a `powf` plus a NaN fix,
and a third output), which is where the host's order comes from. This is the pattern of every model where the
host has Faust ahead and the device does not (bernoulli-gate, curvature-shaper, offset-spline-random,
ufo-core-simple): small loops whose host cost is decided by host libm and genlib's host guards, which the
device build replaces by the same OwlProgram functions on both routes.

### aether-drift, erbeverb-clone, sature-delay, volt-drama (Faust 4..5 points more on the Genius, equal on the host)

The models that are within ±5% on the host but where the Faust route reads 4..5 points more on the Genius (23 /
18, 22 / 18, 23 / 19, 25 / 21) have no structural select problem; what is left is device-only. Their Faust loops
call newlib where the Gen loops do not:

| Model | Faust loop calls besides `tanhf` | Gen loop calls besides `tanhf` |
|---|---|---|
| aether-drift | `fmodf` x4, `floorf` x2 | none |
| erbeverb-clone | `floorf` x2, `ceilf` x2 | none |
| sature-delay | `floorf` x3 | none |
| volt-drama | `floorf` x4, `ceilf` x4 | none |

plus the `-mem` state indirection of section [aether-particle](#aether-particle-genius-faust-61-gen-31-host-117--59-ns-per-sample),
which the host build does not have. A `floorf` call costs roughly 25..40 cycles on the M7 (the call and return,
the bit manipulation, the caller-saved register spills around it), against 1 for `vrintm`: volt-drama's loop has 4
`floorf` / `ceilf` pairs, of which 4 calls run per sample: 100..160 cycles, 1..1.6 points of the Genius, with
the `-mem` loads about half of its 4-point gap. For aether-drift
the `fmodf`s cost more still.
