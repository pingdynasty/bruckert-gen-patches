// OWL: faust-gen-patches 5600be9 dsp/ufo-core-simple.dsp, with [OWL:] parameter ids added by
// owl-gen-patches scripts/prepare-patch.py (see ../README.md). By hand: freq and trig as
// parameters instead of audio in 1 and 6, trig also on button B1, in 2..5 (added to exp1, expc,
// oneshot, shotnumbers) not used, out 1 and out 2 both the phase (G1, owl-gen-patches
// docs/decisions.md D46), oneshot in two halves (menu2, D39), the ids by importance (D3).
// UFO-CORE-SIMPLE: the phase core of the UFO LFO (gen~: gendsp/ufo-core-simple.gendsp)
//
// The phase generator of ufo / ufo-core alone: an accumulator of f/SR (in1
// clipped to 0.0001..1000 Hz) reset by a rising edge of in6 above 0.5, free
// running, or in one-shot mode clipped to `shotnumbers` cycles and negated
// (the phase runs downward), wrapped to 0..1, multiplied by `expc`, raised
// to `exp1`, then mapped to x*2-1. Unlike ufo it is not wrapped after the
// pow: with expc > 1 the output exceeds 1 (up to expc^exp1*2-1).
//
// in1: frequency in Hz (0.0001..1000)   in2: + exp1 ("exponant")
// in3: + expc ("exponant cycle")   in4: + oneshot   in5: + shotnumbers
// in6: trigger (reset / restart in one-shot)
// out1: the shaped phase, -1..1
//
// The gen~ params have no min/max (the export clamps them to [0, 1]); the
// ranges here are those of the demo patch (ufo.maxpat).

declare name "ufo-core-simple";
declare author "Max Bruckert, after Dric and Maurizio Giri (gen~), Faust port";
declare license "MIT";

g = library("genops.lib");
u = library("ufo.lib");

exp1 = hslider("exp1 [OWL:B]", 1, 0.1, 20, 0.01);
expc = hslider("expc [OWL:C]", 1, 0, 4, 0.01);
// owl-gen-patches (D39, stepped parameters): the switch in two equal halves of the knob's travel, as
// GEN_SCALE_INT, 2 on the Gen route.
menu2(x) = min(1, floor(x * 2));
oneshot = hslider("oneshot [OWL:E] [style:menu{'free':0;'one-shot':1}]", 0, 0, 1, 1) : menu2;
shotnumbers = hslider("shotnumbers [OWL:D]", 1, 0, 128, 0.01);
// owl-gen-patches (G1, D46): the frequency and the trigger are parameters (the OWL cannot feed them as
// audio), the trigger also the first button (B1: the pushbutton, gate or trigger in A where a device
// has one); inlets 2..5, added to exp1, expc, oneshot and shotnumbers, are not used.
freq = hslider("freq [OWL:A] [unit:Hz] [scale:log]", 1, 0.01, 1000, 0.001);
trig = hslider("trig [OWL:AA]", 0, 0, 1, 1);
// owl-gen-patches (D68, issue a13e3dbd): the button has the Gen route's name, ButtonA
trigger = max(trig, button("ButtonA [OWL:B1]"));

core = u.core(freq, trigger, exp1, expc, oneshot, shotnumbers);
// owl-gen-patches (G1): audio in 1 and 2 are not used; out 1 and out 2 both carry the phase
process = !, ! : (core <: _, _);
// the program with the port's 6 inputs (not used), for tools/native-render
det = !, !, !, !, !, ! : (core <: _, _);
