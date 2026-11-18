// OWL: faust-gen-patches 5600be9 dsp/ufo.dsp, with [OWL:] parameter ids added by
// owl-gen-patches scripts/prepare-patch.py (see ../README.md). By hand: freq and trig as
// parameters instead of the audio inputs, trig also on button B1, out 1 and out 2 both the LFO
// (G1), the menus in equal segments of the knob (owl-gen-patches docs/decisions.md D39), and
// the ids by importance (D3).
// UFO: multi-waveform LFO with curvature shaping and rampsmooth (gen~: gendsp/ufo.gendsp)
//
// A phase accumulator (frequency from in1, clipped to 0.0001..1000 Hz) reset
// by a rising edge of in2 above 0.5, free running or limited to `shotnumbers`
// cycles in one-shot mode (where the phase runs downward), wrapped,
// multiplied by `expc` (2: two cycles per period), raised to `exp1`,
// wrapped again, then read by one of six waveforms (`lfosel`): 0 cosine,
// 1 triangle, 2 saw, 3 square, 4 sample and hold of noise (new value when the
// phase crosses 0.5), 5 that S&H through a linear rampsmooth over one period.
// The output stage maps to 0..1, raises to `exp2`, back to -1..1, scales by
// `gain`, subtracts `offset` percent, clips to -1..1, then optionally
// inverts and maps to 0..1 (`unipolar`).
//
// in1: frequency in Hz (0.0001..1000)    in2: trigger (reset / restart in one-shot)
// out1: the LFO (bipolar, or unipolar)
//
// The gen~ params have no min/max (the export clamps them to [0, 1]); the
// ranges here are those of the demo patch (ufo.maxpat).

declare name "ufo";
declare author "Max Bruckert, after Dric and Maurizio Giri (gen~), Faust port";
declare license "MIT";

g = library("genops.lib");
u = library("ufo.lib");

// owl-gen-patches (G1): the frequency and the trigger are parameters (the OWL cannot feed them as
// audio), and the trigger is also the first button (B1: the pushbutton, gate or trigger in A where a
// device has one). The menus are chosen by int(x + 1), which a 12-bit OWL parameter (n/4096 of the
// range) never takes to the last entry: they are stepped parameters (docs/decisions.md D39), in equal
// segments of the knob's travel, and an integer stays itself (as pulsar-synth's menu4, D26).
menu6(x) = min(5, floor(x * 6 / 5));
menu2(x) = min(1, floor(x * 2));
freq = hslider("freq [OWL:A] [unit:Hz] [scale:log]", 1, 0.01, 1000, 0.001);
lfosel = hslider("lfosel [OWL:B] [style:menu{'cos':0;'triangle':1;'saw':2;'square':3;'random':4;'random smooth':5}]", 0, 0, 5, 1) : menu6;
exp1 = hslider("exp1 [OWL:C]", 1, 0.1, 20, 0.01);
expc = hslider("expc [OWL:AA]", 1, 0, 4, 0.01);
exp2 = hslider("exp2 [OWL:D]", 1, 0.1, 20, 0.01);
oneshot = hslider("oneshot [OWL:AC] [style:menu{'free':0;'one-shot':1}]", 0, 0, 1, 1) : menu2;
shotnumbers = hslider("shotnumbers [OWL:AD]", 1, 0, 128, 0.01);
gain = hslider("gain [OWL:E]", 1, 0, 10, 0.01);
offset = hslider("offset [OWL:AB] [unit:%]", 0, -100, 100, 0.01);
invert = hslider("invert [OWL:AE] [style:menu{'off':0;'on':1}]", 0, 0, 1, 1) : menu2;
unipolar = hslider("unipolar [OWL:AF] [style:menu{'off':0;'on':1}]", 0, 0, 1, 1) : menu2;
trig = hslider("trig [OWL:AG]", 0, 0, 1, 1);
// owl-gen-patches (D68, issue a13e3dbd): the button has the Gen route's name, ButtonA
trigger = max(trig, button("ButtonA [OWL:B1]"));

lfo(nz) = u.ufo(freq, trigger, lfosel, exp1, expc, exp2, oneshot, shotnumbers, gain, offset, invert, unipolar, nz);

// owl-gen-patches (G1): audio in 1 and 2 are not used; out 1 and out 2 both carry the LFO
process = !, ! : (lfo(g.noises(1, 0)) <: _, _);
// the program with its noise as an input, for tools/native-render: in1, in2 (not used), noise
det = !, !, _ : (lfo <: _, _);
