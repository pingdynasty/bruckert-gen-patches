// OWL: faust-gen-patches 5600be9 dsp/hp_butterworth.dsp, with [OWL:] parameter ids added by
// owl-gen-patches scripts/prepare-patch.py (see ../README.md). By hand (docs/decisions.md D13,
// D14): a log taper on freq, and `process` dual-mono (the same filter on both channels; `det`
// stays the port's mono program, the one the export is compared with).
// HP_BUTTERWORTH: 24 dB/oct high-pass, two RBJ biquads (gen~: gendsp/hp_butterworth.gendsp)
//
// Utility of GEN-patches: a 4th-order Butterworth high-pass whose cutoff glides
// to `freq` with a one-pole of `smooth` ms; the biquad coefficients follow the
// glide at every sample.

declare name "hp_butterworth";
declare author "Max Bruckert (gen~), Faust port";
declare license "MIT";

g = library("genops.lib");
bw = library("butterworth.lib");

freq = hslider("freq [OWL:A] [unit:Hz] [scale:log]", 80, 10, 1000, 0.1);
smooth = hslider("smooth [OWL:B] [unit:ms]", 100, 0, 1000, 1);

mono = bw.hp(freq, smooth);
process = mono, mono;
det = mono;
