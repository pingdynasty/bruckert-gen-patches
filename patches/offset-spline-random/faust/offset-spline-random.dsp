// OWL: faust-gen-patches 5600be9 dsp/offset-spline-random.dsp, with [OWL:] parameter ids added by
// owl-gen-patches scripts/prepare-patch.py (see ../README.md). By hand (adapted to 2 / 2, G1):
// the mix on the left, the stepped walk on the right, the trigger on the gate output PUSH, the
// spline walk on F as (x + 1) / 2 (owl_outputs, ../README.md, D65); trigmode and mode in two
// halves (menu2); frequency on A with [scale:log], range on B, amp on C, mode on D, trigmode on E.
// OFFSET-SPLINE-RANDOM: continuous drunk walk through a 6-point spline
// (gen~: gendsp/offset-spline-random.gendsp)
//
// A random walk folded into [-1, 1] takes a Gaussian step (Box-Muller, scaled
// by range) at each trigger: a wrap of the internal phasor, or a jump of more
// than 0.5 of in2 when trigmode is on. The last six points of the walk are
// kept in a shift register and read by genlib's 6-point, 5th-order B-spline
// (interp mode "spline6") with the phase itself as the fraction. in1 passes
// through a 120-sample feedback comb (y = in1 + 0.5*(y[n-120] - in1)) and is
// added to the walk scaled by amp.
//
// in1: audio / signal thru    in2: external phase / clock (trigmode on)
// out1: fold(comb(in1) + amp * (mode ? spline : stepped), -1, 1)
// out2: trigger   out3: spline output   out4: stepped (sample-and-hold) walk
// (the gendsp header comment documents another outlet order: spline CV,
// stepped, trigger, phasor; the code's is above.)
//
// Parameters: amp (0..1, def 0.2), trigmode (0/1, def 0: internal phasor),
// frequency (def 20 Hz: internal phasor), range (0..100, def 50: step size),
// mode (0/1, def 1: spline, 0: stepped). trigmode and mode are tested for
// nonzero, not >= 0.5, as gen does.
// frequency is declared without min/max: the export clamps it to [0, 1]
// (setparameter), gen~ in Max does not; the range here is 0.01..500 Hz.

declare name "offset-spline-random";
declare author "Max Bruckert (gen~), Faust port";
declare license "MIT";

ma = library("maths.lib");
g = library("genops.lib");

amp = hslider("amp [OWL:C]", 0.2, 0, 1, 0.001);
// owl-gen-patches (D39, stepped parameters): the switch in two equal halves of the knob's travel, as
// GEN_SCALE_INT, 2 on the Gen route.
menu2(x) = min(1, floor(x * 2));
trigmode = hslider("trigmode [OWL:E]", 0, 0, 1, 1) : menu2;
frequency = hslider("frequency [OWL:A] [unit:Hz] [scale:log]", 20, 0.01, 500, 0.01);
range = hslider("range [OWL:B]", 50, 0, 100, 0.01);
mode = hslider("mode [OWL:D]", 1, 0, 1, 1) : menu2;

walker(in1, in2, n1, n2) = out1, trig, sig_spline, sig_stepped
with {
    phasor_int = g.phasor(frequency);
    phase = select2(trigmode != 0, phasor_int, in2);
    trig = abs(g.delta(phase)) > 0.5;

    // Box-Muller (with -0.25 where the textbook form has -2)
    u1 = abs(n1);
    u2 = n2 * ma.PI;
    gen_noise = sqrt(log(u1) * -0.25) * cos(u2);
    scale_amt = g.scale(range, 0, 100, 0, 4, 1);
    step = gen_noise * scale_amt;
    h_rand_walk = (\(h).(g.fold(-1, 1, h + select2(trig, 0, step)))) ~ _;

    // shift register p0..p5, shifted at a trigger (p0 = the new walk value)
    sh(x) = (\(h).(select2(trig, h, x))) ~ _;
    p0 = sh(h_rand_walk);
    p1 = sh(p0');
    p2 = sh(p1');
    p3 = sh(p2');
    p4 = sh(p3');
    p5 = sh(p4');

    sig_spline = g.spline6_interp(phase, p5, p4, p3, p2, p1, p0);
    sig_stepped = p0;
    sig_final = select2(mode != 0, sig_stepped, sig_spline);
    audio_out = g.fixdenorm(sig_final * amp);

    // Delay delay_fb(120), read_step(120) before the write
    mixed_input = (\(xd).(g.mix(in1, g.rd_step_fb(128, 120, xd, 120), 0.5))) ~ _;
    out1 = g.fold(-1, 1, mixed_input + audio_out);
};

process(in1, in2) = walker(in1, in2, g.noises(2, 0), g.noises(2, 1)) : owl_outputs;
// the port with its noises as inputs: in1, in2, n1, n2
det = walker;

// owl-gen-patches (G1): the port's 4 outputs adapted to the OWL's 2 audio channels, its output
// parameters and gate outputs (scripts/prepare-patch.py, params.json "outputs", ../README.md). A gate
// output's pulse is held 256 samples, so that the bargraph's value at the end of a block sees it.
owl_hold(x) = (\(c).(select2(x > 0.5, max(c - 1, 0), 256))) ~ _ : >(0);
owl_outputs(o1, o2, o3, o4) = attach(attach(o1,
      ((o3 + 1) / 2 : hbargraph("spline>[OWL:F]", 0, 1))),
      (o2 : owl_hold : hbargraph("gate2>[OWL:PUSH]", 0, 1))),
    o4;
