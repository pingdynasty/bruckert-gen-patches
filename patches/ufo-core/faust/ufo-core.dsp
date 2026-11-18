// OWL: faust-gen-patches 5600be9 dsp/ufo-core.dsp, with [OWL:] parameter ids added by
// owl-gen-patches scripts/prepare-patch.py (see ../README.md). By hand: freq and trig as
// parameters instead of audio in 1 and 12, trig also on button B1, in 2..11 (added to the ten
// parameters) not used, out 1 and out 2 both the LFO (G1, owl-gen-patches docs/decisions.md D46),
// the menus in equal segments of the knob (D39), the ids of ufo (D3).
// UFO-CORE: the UFO LFO flattened for RNBO, every parameter with a signal inlet
// (gen~: gendsp/ufo-core.gendsp)
//
// ufo.gendsp without its nested gen (RNBO cannot nest gen abstractions), and
// with inlets 2..11 summed with the parameters (in + param), so that each
// can be modulated at audio rate; with those inlets at zero it computes
// exactly what ufo does (see ufo.dsp, ufo.lib).
//
// in1: frequency in Hz (0.0001..1000)   in2: + lfosel   in3: + exp1
// in4: + expc   in5: + exp2   in6: + oneshot   in7: + shotnumbers   in8: + gain
// in9: + offset   in10: + invert   in11: + unipolar
// in12: trigger (reset / restart in one-shot)
// out1: the LFO ("bipolar", or unipolar)
//
// The gen~ params have no min/max (the export clamps them to [0, 1]); the
// ranges here are those of the demo patch (ufo.maxpat).

declare name "ufo-core";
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
// the program with the port's 12 inputs (not used) and its noise as an input, for tools/native-render
det = par(i, 12, !), _ : (lfo <: _, _);
