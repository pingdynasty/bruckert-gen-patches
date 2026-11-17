# waveguide-string

OWL sources of Max Bruckert's `waveguide-string` gen~ model, from both routes.

- `faust/waveguide-string.dsp` (OwlProgram `FAUST=waveguide-string`): Stéphane Letz's Faust port, faust-gen-patches commit `5600be9`, `dsp/waveguide-string.dsp`, with `[OWL:<id>]` metadata on the parameters (by `scripts/prepare-patch.py`). MIT, notice kept (`LICENSE-MIT`).
- `gen/waveguide_string.cpp`, `.h` (OwlProgram `GEN=waveguide_string`): the C++ Max 9 exports from the gen~ patch, faust-gen-patches `ref/export/`, unchanged. Dual-licensed by Cycling '74 (Cycling '74 License for Max-Generated Code for Export, or GPLv3; see the header of the files) and **used here under GPLv3**. `gen/GenParameterMap.h` (MIT) maps its parameter names to OWL ids; it needs OwlProgram's `GenParameterMap.h` support in `GenSource/GenPatch.hpp`.

## Parameters

The same OWL parameter on both routes, in the order of the Faust port's declarations (`params.json`). Device-specific mappings come with `docs/mappings.md`.

| OWL | name | Faust range | Faust default | Gen range |
|---|---|---|---|---|
| A | freq | 20 .. 2000 (log) | 110 | 20 .. 2000 (log) |
| B | detune | 0 .. 100 | 5 | 0 .. 100 |
| C | decay_time | 0.1 .. 20 | 3.5 | 0.1 .. 20 |
| D | damping | 0 .. 1 | 0.3 | 0 .. 1 |
| E | stiffness | 0 .. 1 | 0.15 | 0 .. 1 |
| AA | pick_pos | 0.01 .. 0.99 | 0.22 | 0.01 .. 0.99 |
| AB | strike_res | 0 .. 1 | 0.5 | 0 .. 1 |
| AC | nl_bridge | 0 .. 1 | 0.25 | 0 .. 1 |
| AD | trig | 0 .. 1 | 0 | 0 .. 1 |
| AE | mix_pct | 0 .. 100 | 100 | 0 .. 100 |

## Builds

`scripts/build-patches.sh -m waveguide-string` (tools/owl-build, OwlProgram `develop` with the GenPatch fixes), 2026-11-17. Size in bytes of the target's output.

| route | OWL1 (`patch.bin`) | OWL2 (`patch.bin`) | OWL3 (`patch.bin`) | native (`Test/patch`) | test (`Test/test`) | web (`web/patch.js`) |
|---|---|---|---|---|---|---|
| faust | **fails** | 64772 | 62420 | 151240 | 150376 | 78781 |
| gen | 30044 | 30044 | 27436 | 151624 | 150728 | 74263 |

## Notes

<!-- notes -->
- Ids by `scripts/prepare-patch.py` in declaration order per D3 (A..E, then AA..AE; never F, G). `trig`
  (AD) is a 0/1 parameter (step 1: while it is 1 the burst restarts every sample), a button candidate.
  in1 is the excitation (a rise above 0.1 starts a burst) and in2 a pitch modulation in Hz; both outputs
  carry in1 dry, as in gen. The device design (DESIGN.md) is next.
- Log taper (D4, by `prepare-patch.py`): `freq` (20 .. 2000 Hz). `decay_time` (0.1 .. 20 s) spans more
  than two decades but is a time, so it stays linear (as delay times, D19): a choice for the design.
- **Memory (by hand, `MODEL_FIXES`):** the port's `MAXD = 192000` (for up to 96 kHz) made each of the four
  string delays a 524288-float Faust array, 8.03 MB in all, more than the 8M of external RAM on OWL2 and
  OWL3, so the Faust route could not have run on any device. `MAXD = 65534` is sized for the OWL's 48 kHz
  (the ring is 131072 samples, read at most 96000 back): 2080 KB in all. The renders are bit-identical to
  the vendored port's (defaults, and freq 20 Hz, decay_time 20 s, detune 100 %).
- Heap, both routes about 2 MB (Faust 2080 KB of arrays; Gen four `samplerate * 2` delays, 131072 floats
  each after genlib's power-of-two rounding, 2064 KB): over OWL1's 1M of external RAM (`docs/devices.md`),
  so **neither route can run on the Modular**, though the Gen route links for OWL1. OWL2 and OWL3 have 8M.
- **The Faust route does not build for OWL1**: at OwlProgram's `-O3` it overflows the 64K `PATCHRAM` by
  480 bytes; with `CPPFLAGS="-Os -ffast-math -DNDEBUG"` it is 23092 bytes (as sature-delay, issue
  c3faff16). Moot on the Modular given the heap above.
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
