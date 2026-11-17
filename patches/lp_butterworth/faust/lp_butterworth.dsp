// OWL: faust-gen-patches 5600be9 dsp/lp_butterworth.dsp, with [OWL:] parameter ids added by
// owl-gen-patches scripts/prepare-patch.py (see ../README.md).
// LP_BUTTERWORTH: 24 dB/oct low-pass, two RBJ biquads (gen~: gendsp/lp_butterworth.gendsp)
//
// Utility of GEN-patches: a 4th-order Butterworth low-pass whose cutoff glides
// to `freq` with a one-pole of `smooth` ms; the biquad coefficients follow the
// glide at every sample.

declare name "lp_butterworth";
declare author "Max Bruckert (gen~), Faust port";
declare license "MIT";

g = library("genops.lib");
bw = library("butterworth.lib");

freq = hslider("freq [OWL:A] [unit:Hz]", 80, 10, 1000, 0.1);
smooth = hslider("smooth [OWL:B] [unit:ms]", 100, 0, 1000, 1);

process = bw.lp(freq, smooth);
det = process;
