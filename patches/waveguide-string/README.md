# waveguide-string

OWL sources of Max Bruckert's `waveguide-string` gen~ model, from both routes.

- `faust/waveguide-string.dsp` (OwlProgram `FAUST=waveguide-string`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/waveguide-string.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/waveguide_string.cpp`, `.h` (OwlProgram `GEN=waveguide_string`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). The design, the device mappings and the route chosen: [DESIGN.md](DESIGN.md), `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| Parameter A | freq | 20 .. 2000 (log) | 110 | 20 .. 2000 (log) |
| Parameter B | detune | 0 .. 100 | 5 | 0 .. 100 |
| Parameter C | decay_time | 0.1 .. 20 (log) | 3.5 | 0.1 .. 20 (log) |
| Parameter D | damping | 0 .. 1 | 0.3 | 0 .. 1 |
| Parameter E | stiffness | 0 .. 1 | 0.15 | 0 .. 1 |
| Parameter AA | pick_pos | 0.01 .. 0.99 | 0.22 | 0.01 .. 0.99 |
| Parameter AB | strike_res | 0 .. 1 | 0.5 | 0 .. 1 |
| Parameter AC | nl_bridge | 0 .. 1 | 0.25 | 0 .. 1 |
| Parameter AD | trig | 0 .. 1 | 0 | 0 .. 1 |
| Parameter AE | mix_pct | 0 .. 100 | 100 | 0 .. 100 |

## Builds

`scripts/build-patches.sh -m waveguide-string` (tools/owl-build), 2026-11-20, with this project's OwlProgram changes, which are in upstream `develop` from `c10975fe` (RebelTechnology/OwlProgram#131; on the OWL server: [docs/owlserver.md](../../docs/owlserver.md)). Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | 23156 | 64708 | 62060 | 151240 | 150376 | 78890 |
| gen | 30700 | 30700 | 28148 | 151624 | 150728 | 75187 |

## Notes

<!-- notes -->
- Ids by `scripts/prepare-patch.py` in declaration order per D3 (A..E, then AA..AE; never F, G), kept
  by the design (D32). `trig` (AD) is a 0/1 parameter compared with `> 0` (a threshold, not a menu: issue
  0b92aa72, D37): any value above 0 restarts the burst every sample. in1 is the excitation (a rise above 0.1
  starts a burst) and in2 a pitch modulation in Hz; both outputs carry in1 dry, as in gen.
- Log tapers: `freq` (20 .. 2000 Hz, D4, by `prepare-patch.py`) and `decay_time` (0.1 .. 20 s, by hand,
  D33, a MODEL_FIXES note in `prepare-patch.py`): 3.5 s at 67% of the travel.
- **Design** (DESIGN.md, cycle 5): route **Gen** (D37); **not built for the Modular** (D36).
- **Memory (by hand, `MODEL_FIXES`):** the port's `MAXD = 192000` (for up to 96 kHz) made each of the four
  string delays a 524288-float Faust array, 8.03 MB in all, more than the 8M of external RAM on OWL2 and
  OWL3, so the Faust route could not have run on any device. `MAXD = 65534` is sized for the OWL's 48 kHz
  (the ring is 131072 samples, read at most 96000 back): 2080 KB in all. The renders are bit-identical to
  the vendored port's (defaults, and freq 20 Hz, decay_time 20 s, detune 100 %).
- Heap, both routes about 2 MB (Faust 2080 KB of arrays; Gen four `samplerate * 2` delays, 131072 floats
  each after genlib's power-of-two rounding, 2064 KB): over OWL1's 1M of external RAM (`docs/devices.md`),
  so **neither route can run on the Modular** as prepared, though both link for OWL1. OWL2 and OWL3 have
  8M. Every string frequency is clamped to 10 Hz or more, so a string is read at most SR/10 - 2 = 4798
  samples back: a Faust `MAXD = 2399` renders bit-identically (defaults, and freq 20 Hz with detune 100 %)
  in about 160 KB. Not applied: the Faust route is not chosen, and the Modular's CPU is the other limit (D36).
- **The Faust route's OWL1 build is at -Os** (D23): at OwlProgram's `-O3` it overflows the 64K `PATCHRAM` by
  480 bytes; `tools/owl-build` rebuilds it with `CPPFLAGS="-Os -ffast-math -DNDEBUG"`: 23156 bytes, recorded
  in `patch.opt` next to `patch.bin`.
- Both routes register the parameters with the ids above, with the same defaults (the `test` target's
  `Register parameter` and `Set parameter` lines are identical on the two routes).
- Single precision (backlog: Precision): both routes render finite and not silent in float32
  (`tools/native-render`, `results/native.md`), deterministic noise, peak -5.6 dBFS, 2026-11-17; also
  finite at freq 2000 Hz with decay_time 20 s and stiffness 1, at freq 20 Hz with detune 100 % and
  nl_bridge 1, and with trig held. Faust vs Gen: burst -63.6 dB, sweep -70.8 dB re RMS; the impulse render's
  -15.7 dB (max abs error 4.1e-4) is a transient at sample 430, the first round trip of the 110 Hz loop
  (436 samples), and its RMS error is -50 dB re its RMS. Likely float32 rounding of the fractional loop
  delay, computed differently by the routes; not investigated further.
- `faust/genops.lib` has the float-safe `keep()` of `scripts/prepare-patch.py`; this model does not call it.
<!-- /notes -->
