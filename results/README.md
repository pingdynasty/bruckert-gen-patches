# Results

Three kinds of results, each as JSON (the data) and Markdown (a table generated from the JSON by
`tools/results.py md <file.json>`, never edited by hand). `make check` validates every JSON file against its
schema in [schema/](schema/) and fails if a `.md` is not the one its JSON generates.

| File | What | Written by | Schema |
|---|---|---|---|
| `native.json`, `native.md` | one row per model and route: native render, Faust vs Gen agreement, host CPU cost | `tools/native-render --write` | [native.schema.json](schema/native.schema.json) |
| `device-<device>.json`, `.md` | one file per device (`modular`, `genius`, `witch`, `magus`, `lich`), one row per model, route and block size | from `tools/owl-bench` runs | [device.schema.json](schema/device.schema.json) |
| `heap.json`, `heap.md` | one row per model and route: the heap it allocates at load (estimated from the sources), against each platform's RAM, and the Genius's measured memory | `scripts/check-heap.py --write` | [heap.schema.json](schema/heap.schema.json) |

Results from different devices are never mixed: a device file holds one device, named after it.

## Heap estimates (`heap.json`)

`scripts/check-heap.py` (its header has the method) estimates, per model and route, the memory a patch
allocates when it loads: the Faust route's allocations as `faust -mem` lists them in `memoryInfo()`, the Gen
route's State and the Delay and Data memory its `reset()` asks genlib for (rings rounded up to a power of two).
Fields per row: `heap_bytes`, `largest` (`name`, `bytes`), `allocations`, `static_bytes` (Faust static tables,
in patch RAM; null on Gen), `platforms` (`OWL1`, `OWL2`, `OWL3`: `fits`, `over`, or `not-offered` when the
model's README or DESIGN.md says "not offered on OWL1" / "on the Modular"), `genius_bytes` and
`genius_idle_bytes` (the measured memory of the model and of the idle patch, `device-genius.json`) and
`genius_ratio` (the estimate over their difference). Top level: `sample_rate`, `ram_bytes` per platform
(OwlProgram `Source/owl*.ld` EXTRAM: 1M, 8M, 8M). The script exits 1 when a row is `over`.

## Native results (`native.json`)

```
{"schema": "owl-gen-patches/native/1", "generated_by": "tools/native-render", "rows": [ROW, ...]}
```

`tools/native-render MODEL... --write` replaces the rows of the same model and route and keeps the others.
Each ROW:

| Field | Meaning |
|---|---|
| `model`, `route` | the model (faust-gen-patches name) and the route: `faust` (the Faust program) or `gen` (the Max gen~ export) |
| `date` | the date of the run, `YYYY-MM-DD` |
| `host` | `os`, `machine`, `cpu` of the machine that ran it |
| `tools` | `faust`, `cxx` (first line of `--version`), `python`, `numpy` |
| `source` | `path` (in `repo`), `repo` (`faust-gen-patches`, the vendored sources, or `owl-gen-patches`), `commit` |
| `sr`, `precision`, `block` | 48000, `float32` (as the OWL builds), the block size of rendering and timing |
| `params` | the parameter values set (gen~ names); `{}` = the defaults |
| `noise` | `none` (the export has no `noise()`), `deterministic` (fixed noise streams, both routes), `statistical` (each route its own noise) |
| `signals` | per input signal: `name` (`impulse`, `burst`, `sweep`, or `none` for a model without inputs), `frames`, `finite`, `first_nonfinite` (frame, or null), `silent`, and per output `peak` and `rms` (linear) |
| `finite`, `silent` | over all signals: every sample finite; every output of every signal at or below -120 dBFS |
| `peak_db`, `rms_db` | the largest peak and RMS over signals and outputs, dBFS (null if silent or not finite) |
| `agreement` | Faust vs Gen on the same input (both rows carry the same object, null if one route ran): see below |
| `cpu` | the host cost of the route's playable program, see below (null with `--no-bench`) |
| `status` | `ok` (finite and not silent), `silent`, `not-finite` |
| `note` | optional: what went wrong (`not finite from frame N of SIGNAL`) |

`agreement`: `reference` (`gen`), `mode` (`sample`: sample by sample; `statistical`: RMS ratio), `align_max`
(the lag search range, `--align`; 0 = none), `lag` (the lag applied to the Faust render on the first signal),
`max_abs_err` (largest absolute difference, worst signal and output; 0 = bit-exact), `err_db_rms` (that error in
dB of the Gen output's RMS, worst signal and output; null when bit-exact), `comparable` (false when a render is
not finite: the errors are then null), `rms_ratio_db` (statistical mode: the largest |RMS ratio| in dB),
`signals` (the same per signal, per output).

`cpu`: `flags` (`-O3 -ffast-math`, as OwlProgram), `block`, `reps`, `frames` (per repetition), `ns_per_sample`
(per frame, all channels; the fastest repetition), `rt_pct` (% of real time at 48 kHz), `us_per_block`,
`block_budget_us` (the time a block lasts at 48 kHz: 1333 µs at 64), `block_pct`. Host numbers: they rank the
models and routes, they do not predict the OWL's CPU %, which `device-*.json` measures.

### How the harness works

`tools/native-render` (`tools/native/render.py`, `--help`) builds, per model, two hosts in single precision:
the Faust program through `faust -lang cpp -single -a tools/native/faust_host.cpp`, and the gen~ export with
`tools/native/gen_host.cpp` and genlib built with `GENLIB_USE_FLOAT32` (`t_sample` float, as genlib on ARM).
Renders are compiled with `-O2 -ffp-contract=off` (reproducible), timing builds with `-O3 -ffast-math`. Build
output goes to `build/native/<model>/`.

The inputs are fixed: `impulse` (1.0 on every input at frame 0, 1 s), `burst` (100 ms of uniform white noise in
±0.5, seed 1, then silence, 1 s), `sweep` (exponential sine sweep 20 Hz-20 kHz at 0.5 over 2 s, then 0.5 s of
silence). Timing loops the sweep through the playable program for 1 s of audio, 7 times, and keeps the fastest.

**Noise.** genlib's `noise()` is seeded from the clock. The harness uses faust-gen-patches' deterministic
mode: each Faust program defines `det`, the port with its noises as extra inputs, one per `noise()` call of the
export in file order; `scripts/patch_export.py` (vendored, read-only) rewrites the export's `noise()` calls to
read fixed streams. The harness feeds the same streams (uniform in [-1, 1), seed 2) to `det` and to the export,
so the routes are compared sample by sample (`noise: deterministic`). If a program has no `det`, or its inputs
do not match the export's noise sites, the harness falls back to a statistical comparison (`noise:
statistical`): each route renders its playable program with its own noise, and the agreement is the RMS ratio
of each output. Timing always uses the playable programs (Faust `process`, the export with genlib's noise).

## Device results (`device-<device>.json`)

```
{"schema": "owl-gen-patches/device/1", "device": "Genius", "platform": "OWL3", "rows": [ROW, ...]}
```

`device` is one of `Modular`, `Genius`, `Witch`, `Magus`, `Lich`; `platform` the one the device runs per D1 (docs/decisions.md): `OWL1` (Modular), `OWL3` (Genius, Magus3), `OWL2` or
`OWL3` (Witch, Lich, Magus: read from the device, or `OWL_PLATFORM`). Each ROW:

| Field | Meaning |
|---|---|
| `model`, `route` | the model and route (`faust`, `gen`; `idle` for the empty patch of the CPU guard) |
| `firmware` | the version string the device reports, e.g. `Genius v22.5.0` (`owl-bench`'s `firmware:` line) |
| `block_size`, `sample_rate` | the device's audio block size and rate (`blocksize:`, `samplerate:`), null if not reported |
| `date` | `YYYY-MM-DD` |
| `status` | `ok`, `cpu-guard` (over the limit, unloaded: `owl-bench` exit 3), `failed` (upload or hardware failure), `too-big` (does not fit), `not-run` |
| `cpu_pct`, `memory_bytes` | the patch's `PROGRAM_STATS` (`cpu=`, `memory=`), null if none |
| `params`, `params_registered` | optional: the parameter names the patch registered (`owl-bench`'s `params:` lines), and whether they are every parameter of the model's `params.json` (null if not run) |
| `binary_bytes`, `seconds`, `session`, `note` | optional: the size of `patch.bin`, the run length, the loop session, what happened |

Write the JSON, then `tools/results.py md results/device-<device>.json`.
