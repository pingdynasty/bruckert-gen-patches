// OWL: faust-gen-patches 5600be9 dsp/bernoulli-gate.dsp, with [OWL:] parameter ids added by
// owl-gen-patches scripts/prepare-patch.py (see ../README.md). By hand (adapted to 2 / 2, G1):
// pulse A on the left, pulse B on the right, the latched state on F, pulse A and B on the gate
// outputs PUSH, and B2 and B6 (see owl_outputs and ../README.md); trigmode in two halves (menu2).
// BERNOULLI-GATE: probabilistic clock and gate router (gen~: gendsp/bernoulli-gate.gendsp)
//
// On each trigger (in1 crossing zero upward or falling, or the internal clock),
// a Bernoulli trial against `probability` sends a one-sample pulse to out1
// (outcome A) or out2 (outcome B); out3 holds the last outcome (0 = A, 1 = B).
//
// in1: trigger / clock    out1: pulse A, out2: pulse B, out3: latched state

declare name "bernoulli-gate";
declare author "Max Bruckert (gen~), Faust port";
declare license "MIT";

g = library("genops.lib");

probability = hslider("probability [OWL:A]", 0.5, 0, 1, 0.001);
// owl-gen-patches (D39, stepped parameters): the switch in two equal halves of the knob's travel, as
// GEN_SCALE_INT, 2 on the Gen route.
menu2(x) = min(1, floor(x * 2));
trigmode = hslider("trigmode [OWL:B] [style:menu{'external':0;'internal':1}]", 0, 0, 1, 1) : menu2;
frequency = hslider("frequency [OWL:C] [unit:Hz] [scale:log]", 1, 0.1, 100, 0.01);

// nz: the noise drawn at a trigger (gen's noise(), uniform in [-1, 1))
gate(nz, in1) = pulseA, pulseB, state
with {
    p = g.phasor(frequency);
    trig_int = p < p';
    trig_ext = (in1 < in1') | ((in1 > 0) & (in1' <= 0));
    trig = select2(trigmode >= 0.5, trig_ext, trig_int);
    isB = nz < (probability * 2) - 1;
    pulseB = trig & isB;
    pulseA = trig & (1 - isB);
    state = (\(s).(select2(trig, s, isB))) ~ _;
};

process = gate(g.noises(1, 0)) : owl_outputs;
// the port with its noise as an input, for scripts/test_gen.py: in1, noise
det(in1, nz) = gate(nz, in1);

// owl-gen-patches (G1): the port's 3 outputs adapted to the OWL's 2 audio channels, its output
// parameters and gate outputs (scripts/prepare-patch.py, params.json "outputs", ../README.md). A gate
// output's pulse is held 256 samples, so that the bargraph's value at the end of a block sees it.
owl_hold(x) = (\(c).(select2(x > 0.5, max(c - 1, 0), 256))) ~ _ : >(0);
owl_outputs(o1, o2, o3) = attach(attach(attach(attach(o1,
      (o3 : hbargraph("state>[OWL:F]", 0, 1))),
      (o1 : owl_hold : hbargraph("gate1>[OWL:PUSH]", 0, 1))),
      (o2 : owl_hold : hbargraph("gate2>[OWL:B2]", 0, 1))),
      (o2 : owl_hold : hbargraph("gate2f>[OWL:B6]", 0, 1))),
    o2;
