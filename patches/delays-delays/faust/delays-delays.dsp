// OWL: faust-gen-patches 5600be9 dsp/delays-delays.dsp, with [OWL:] parameter ids added by
// owl-gen-patches scripts/prepare-patch.py (see ../README.md). By hand (adapted to 2 / 2, G1):
// the odd outputs on the left, the even ones on the right, the tap hit on the gate output PUSH,
// the input onset on B2 and B6, the hit tap's amplitude on F (owl_outputs, ../README.md); the
// delay lines sized for the OWL's 48 kHz (262143, not 1500000: 3 MB instead of 18 MB); clear in
// two halves (menu2), f_direction in four (menu4); [scale:log] on f_start and f_end; the ids by
// importance (mix, feedback, f_mix, f_end, spread on A..E), offset and smooth_time on BE, BF
// (not BA..BD, the Witch's CV attenuations, issue 7adb8c30, D67); the core lighter, so that it
// runs on an OWL (8 of the 32 taps, one ladder a tap, the ring folded: core, backlog a653ddb0).
// DELAYS-DELAYS: 32-tap sculptural delay with ladder filters and 16-channel
// spatialization (gen~: gendsp/delays-delays.gendsp)
//
// Two delay lines (L, R) are read by 32 taps whose times and amplitudes come
// from a 2-channel buffer~ `buf_taps` (ch 0: time in ms, ch 1: amplitude). Each
// tap is glided towards its time (smooth_time), the right line is read later
// by up to 250 ms * i/31 depending on spread, and each tap runs a 4-pole
// "ladder" (four one-poles, tanh feedback k = 4*res mapped to 0.6..0.98) whose
// cutoff is spread between f_start and f_end over the taps (f_direction:
// 0 descending, 1 ascending, 2 pseudo-random, 3 by the tap amplitude); f_type
// morphs LP (0) -> HP (1) -> BP (2), f_mix blends raw and filtered taps. The
// tap sum, tanh-saturated and DC-blocked, is fed back (feedback, rescaled to
// 0..0.75), with input-envelope ducking. Stereo mode: out1, out2 = dry/wet
// (constant-power mix) of the sums; mc_mode 1: each tap is panned on a ring of
// 16 outputs (offset, spread = rotation). A third line carries the input
// onset trigger (100 ms lockout) so that each tap reports its hit.
//
// in1, in2: audio
// out1..out16: audio (stereo on 1-2, or 16 channels), out17: input onset
// trigger (4800 samples), out18: tap hit pulse, out19: index of the last tap
// hit, out20: its amplitude
//
// Parameters (gen Params without min/max: ranges from the gendsp comment):
// mix, mc_mode, gain, spread, offset, ducking, smooth_time, clear, feedback,
// f_mix, f_type, f_start, f_end, f_direction, res.
//
// The buffer: in GEN-patches/delays-delays.maxpat, `buffer~ ---buf_taps @samps
// 32 @chans 2` is filled by the v8ui tap_manager.js from its parameters (max
// delay, gravity in/out, sphere position, window...), which the UI changes at
// run time. This port holds the content the patch loads (pattr ma_sphere
// restore: 5000 ms, gravity -70/34, Gaussian window around 0.328), as float32,
// as constants: scripts/delays_delays_buffer.py computes them (and the file
// ref/buffers/delays_delays.buf_taps.txt the reference reads). With a constant
// buffer the glissando (smooth_ms) is the identity: c_ms = t_target from the
// first frame; it is kept as gen computes it.
//
// Quirks kept from gen~:
// - the 16 output channels share ONE dcblock (a single DCBlock object called
//   16 times per frame): its state runs through out1..out16 and on to the next
//   frame;
// - pos = wrap(..., 0, 15) never reaches 15 and idx2 = wrap(idx + 1, 0, 15):
//   output 16 (bus 15) never receives a tap;
// - the comments' "f_on" toggle does not exist in the GenExpr, and the doc's
//   ranges for f_mix, feedback, res (0..100) and f_start/f_end (Hz) are those
//   of gen~ in Max: the C++ export clamps these min/max-less Params to [0, 1].

declare name "delays-delays";
declare author "Max Bruckert (gen~), Faust port";
declare license "MIT";

ma = library("maths.lib");
ba = library("basics.lib");
g = library("genops.lib");

mix = hslider("mix [OWL:A]", 0.5, 0, 1, 0.001);
mc_mode = hslider("mc_mode [OWL:AG] [style:menu{'stereo':0;'16 channels':1}]", 0, 0, 1, 1);
gain = hslider("gain [OWL:AE]", 1, 0, 5, 0.001);
spread = hslider("spread [OWL:E]", 0, -100, 100, 0.01);
offset = hslider("offset [OWL:BE]", 0, 0, 1, 0.001);
ducking = hslider("ducking [OWL:AF]", 0, 0, 1, 0.001);
smooth_time = hslider("smooth_time [OWL:BF]", 0.9, 0, 1, 0.001);
// owl-gen-patches (D39, stepped parameters): the switch in two equal halves of the knob's travel, as
// GEN_SCALE_INT, 2 on the Gen route.
menu2(x) = min(1, floor(x * 2));
// f_direction in four equal segments of the knob's travel (D39), as pulsar-synth's menu4 (D26).
menu4(x) = min(3, floor(x * 4 / 3));
clear = hslider("clear [OWL:AH]", 0, 0, 1, 1) : menu2;
f_type = hslider("f_type [OWL:AA]", 0, 0, 2, 0.001);
f_start = hslider("f_start [OWL:AC] [unit:Hz] [scale:log]", 16000, 20, 16000, 1);
f_end = hslider("f_end [OWL:D] [unit:Hz] [scale:log]", 800, 20, 16000, 1);
f_direction = hslider("f_direction [OWL:AD] [style:menu{'desc':0;'asc':1;'random':2;'amplitude':3}]", 0, 0, 3, 1) : menu4;
feedback = hslider("feedback [OWL:B]", 0, 0, 100, 0.01);
f_mix = hslider("f_mix [OWL:C]", 0, 0, 100, 0.01);
res = hslider("res [OWL:AB]", 0, 0, 100, 0.01);

// buf_taps as the patch loads it (scripts/delays_delays_buffer.py --faust), float32 values
buf_t = (0.10000000149011612, 1.317352294921875, 6.953027248382568, 18.39894676208496, 36.698299407958984, 62.69457244873047, 97.11022186279297, 140.5844268798828, 193.6947784423828, 256.9709167480469, 330.9039306640625, 415.953125, 512.5508422851562, 621.1063842773438, 742.0090942382812, 875.6306762695312, 1022.3271484375, 1182.440673828125, 1356.300537109375, 1544.2249755859375, 1746.521484375, 1963.488037109375, 2195.413818359375, 2442.579833984375, 2705.259521484375, 2983.71923828125, 3278.218994140625, 3589.012451171875, 3916.347412109375, 4260.46630859375, 4621.6064453125, 5000.0);
buf_a = (0.6277148723602295, 0.6761665344238281, 0.7264364957809448, 0.7770863175392151, 0.8264593482017517, 0.8727630972862244, 0.9141733646392822, 0.9489516019821167, 0.9755649566650391, 0.992798388004303, 0.9998462200164795, 0.9963749647140503, 0.9825491309165955, 0.9590185880661011, 0.9268677830696106, 0.8875328898429871, 0.8426955938339233, 0.7941644191741943, 0.7437552809715271, 0.6931816339492798, 0.6439641118049622, 0.5973644852638245, 0.5543472170829773, 0.5155686736106873, 0.48138952255249023, 0.4519070088863373, 0.4269992411136627, 0.4063768684864044, 0.38963526487350464, 0.3763033151626587, 0.1829427033662796, 0.0);
NT = 32;
NC = 16;

// owl-gen-patches: 1500000 in the port (31 s, 18 MB of lines on the Faust route, 24 MB on the Gen route).
// The taps read at most 5000 + 250 ms back (252000 samples at the OWL's 48 kHz): a 262144-sample ring
// holds them (the Gen export is edited alike).
DMAXD = 262143;   // Delay dL(262143), dR(262143), dS(262143) in the edited export

I31 = 0.032258064516129031;   // i/31 as the export computes it
// History s(init) smoothed: s = mix(s, target, a)
smoothed(a, init, target) = (\(s).(s + a * (target - s))) ~ g.init(init);
// left fold f(0) ... f(n): (((f(0) [op] f(1)) ...)
lsum(f, 0) = f(0);
lsum(f, n) = lsum(f, n - 1) + f(n);

// owl-gen-patches (backlog a653ddb0): the lighter adaptation, so that the model plays on an OWL: eight of
// the 32 taps (tj: 0, 4, 9, 13, 18, 22, 27, 31, the curve re-sampled), each with the time, amplitude, cutoff
// position, spread offset and ring position of its tap in the 32; one ladder a tap, on the tap's mono; the
// cutoffs once a block; the ring folded to stereo per tap; tanh a rational approximation (otanh). The Gen
// export is edited alike (scripts/prepare-patch.py MODEL_FIXES, ../../DESIGN.md Adaptations).
NTL = 8;
TG = 2;
tj(i) = ba.take(i + 1, (0, 4, 9, 13, 18, 22, 27, 31));
// tanh: the [3/2] Pade approximant on [-3, 3] (exact at 0, 1 with a zero slope at 3, within 0.024), 1 beyond
otanh(x) = y * (27 + y * y) / (27 + 9 * (y * y)) with { y = min(max(x, -3), 3); };
even(x) = (int(x) % 2) == 0;
// wrap to [0, 15) (the ring positions), by floor
wrap15(x) = x - 15 * floor(x * (1.0 / 15));
// the ring position of tap tj(i) and its share of the even positions (the port's out1, out3 ..): on idx
// (1 - fr) and idx2 (fr) as the port puts it
wlw(off, spr, i) = select2(even(idx), 0, 1 - fr) + select2(even(idx2), 0, fr)
with {
    step = select2(spr < 0, 0.4838709677419355 + (spr * 0.01) * 2, 0.4838709677419355 * (1 + spr * 0.01));
    pos = wrap15((off * 15) + (tj(i) * step));
    idx = floor(pos);
    fr = pos - idx;
    idx2 = select2(idx >= 14, idx + 1, 0);
};
// the delay lines' reads, genlib's Delay read_linear and read_step in exact arithmetic: the index and the
// fraction from the delay itself, not from a float32 ring position (whose ulp quantized the fraction, D70).
// xd is the line's input of the frame before, so a delay of d >= 1 samples is xd @ (d - 1).
rdl(xd, d) = xd @ (n - 1) * (1 - f) + xd @ n * f
with { c = min(max(d, 1), DMAXD - 1); n = int(c); f = c - float(n); };
rds(xd, d) = xd @ (int(ceil(min(max(d - 0.5, 1), DMAXD - 1))) - 1);

// one frame: the L, R and onset delay inputs fed back (delayed by one sample), the audio inputs -> the
// delay inputs written, the 20 outputs (out3 .. out16 silent: the ring is folded on out1, out2)
core(wLd, wRd, wSd, in1, in2) = wL, wR, wse, outs, ui_master_trig, tap_hit_pulse, h_idx, h_amp
with {
    in1_c = g.dcblock(in1);
    in2_c = g.dcblock(in2);
    in_abs = (abs(in1_c) + abs(in2_c)) * 0.5;

    // master UI trigger, 100 ms lockout
    above = in_abs > 0.005;
    prev_in = above';
    arm(tp) = select2(above & (prev_in == 0) & (tp == 0), tp, 4800);
    trig_timer = (\(tp).(max(0, arm(tp) - 1))) ~ _;
    ui_master_trig = arm(trig_timer') > 0;

    env_fol = (\(e).(e + select2(in_abs > e, 0.0008, 0.2) * (in_abs - e))) ~ _;
    // pow(b, 1.5) as b * sqrt(b)
    duck = 1 + ducking * ((1 - (b * sqrt(b)) * 0.95) - 1) with { b = g.clamp(0, 1, env_fol * 5); };

    s_f_mx = smoothed(0.05, 0, g.clamp(0, 1, f_mix * 0.01));
    s_f_type = smoothed(0.05, 0, g.clamp(0, 2, f_type));
    s_spr = smoothed(0.1, 0, spread);
    s_gn = smoothed(0.1, 0, g.clamp(0, 5, gain));
    s_mode = smoothed(0.1, 0, mc_mode);
    s_res = smoothed(0.05, 0.5, 0.6 + g.clamp(0, 1, res * 0.01) * 0.38);

    // the constant-power mix: cos and sin of the parameter once a block, the gains smoothed (not the angle)
    angle = g.clamp(0, 1, mix) * 1.57079632679;
    dry_v = smoothed(0.1, 1, cos(angle));
    wet_v = smoothed(0.1, 0, sin(angle));
    fb_amt = g.safepow(g.clamp(0, 1, feedback * 0.01), 1.2) * 0.75;
    k_res = 4 * s_res;
    mute = select2(clear > 0, 1, 0);
    ws = ui_master_trig * mute;
    // the onset line carries ws's rising edges: a tap reads its hit (the port reads ws and finds the edge)
    wse = ws & (ws' == 0);

    // f_type's morph LP (l4) -> HP -> BP (2 (l2 - l4)) and f_mix, as weights of x, l1 .. l4 once a frame
    hpw = (1, -4, 6, -4, 1);
    aw(k) = select2(s_f_type < 1,
                (1 - u) * ba.take(k + 1, hpw) + u * ba.take(k + 1, (0, 0, 2, 0, -2)),
                s_f_type * ba.take(k + 1, hpw) + (1 - s_f_type) * (k == 4))
    with { u = g.clamp(0, 1, s_f_type - 1); };
    bw(k) = s_f_mx * aw(k);

    // ---- tap i (of NTL), tap tj(i) of the 32, at its time (constant: the port's glide is the identity)
    t_target(i) = ba.take(tj(i) + 1, buf_t);
    t_amp(i) = ba.take(tj(i) + 1, buf_a);
    t_samp(i) = t_target(i) * (ma.SR * 0.001);
    sigL(i) = rdl(wLd, t_samp(i));
    sigR(i) = rdl(wRd, t_samp(i) + ((((s_spr + 100) * 0.005) * 250) * (tj(i) * I31)) * (ma.SR * 0.001));

    // the cutoffs from the parameters only, so once a block; each coefficient smoothed (0.05 a sample, from
    // the defaults': 16000 .. 800 Hz descending)
    rnd(i) = g.fract(sin(tj(i) * 12.98) * 43758);
    mod(i) = select2(f_direction == 0,
                select2(f_direction == 1,
                    select2(f_direction == 2, t_amp(i), rnd(i)),
                    tj(i) * I31),
                1 - tj(i) * I31);
    fs_c = g.clamp(20, 16000, f_start);
    fe_c = g.clamp(20, 16000, f_end);
    fcut(fmin, fmax, m) = (fmin * exp(m * log(fmax / fmin)) * 2) / ma.SR;
    f_coeff(i) = smoothed(0.05, fcut(800, 16000, 1 - tj(i) * I31), fcut(min(fs_c, fe_c), max(fs_c, fe_c), mod(i)));

    // 4 one-poles with tanh feedback; outputs l1..l4 of the frame
    ladder(f, x) = (\(p1, p2, p3, p4).(st(f, x, p1, p2, p3, p4))) ~ (_, _, _, _)
    with {
        st(f, x, p1, p2, p3, p4) = l1, l2, l3, l4
        with {
            l_in = x - k_res * otanh(p4);
            l1 = p1 + f * (l_in - p1);
            l2 = p2 + f * (l1 - p2);
            l3 = p3 + f * (l2 - p3);
            l4 = p4 + f * (l3 - p4);
        };
    };
    // tap i's mono (its two reads' mean) through its ladder, f_mix's share of it on each side's read
    lad(i, x) = ladder(f_coeff(i), x) : \(l1, l2, l3, l4).(bw(0) * x + bw(1) * l1 + bw(2) * l2 + bw(3) * l3 + bw(4) * l4);
    flt(i) = lad(i, (sigL(i) + sigR(i)) * 0.5);
    fL(i) = (sigL(i) * (1 - s_f_mx) + flt(i)) * t_amp(i);
    fR(i) = (sigR(i) * (1 - s_f_mx) + flt(i)) * t_amp(i);

    // MC spatialisation folded: tap i's mono, its left share wl(i) (the positions from the parameters once a
    // block, each share smoothed 0.1 a sample, as the port smooths offset and spread)
    wl(i) = smoothed(0.1, wlw(0, 0, i), wlw(offset, spread, i));
    mfl(i) = (fL(i) + fR(i)) * 0.5;
    mcL = TG * lsum(\(i).(mfl(i) * wl(i)), NTL - 1);
    mcR = TG * lsum(\(i).(mfl(i) * (1 - wl(i))), NTL - 1);

    // elastic sync: the onset line read 5 ms ahead (step)
    hit(i) = rds(wSd, max(0, t_target(i) - 5) * (ma.SR * 0.001)) > 0.5;
    tap_hit_pulse = lsum(hit, NTL - 1) > 0;
    hsel(v, prev, 0) = select2(hit(0), prev, v(0));
    hsel(v, prev, n) = select2(hit(n), hsel(v, prev, n - 1), v(n));
    h_idx = (\(p).(hsel(tj, p, NTL - 1))) ~ g.init(-1);
    h_amp = (\(p).(hsel(t_amp, p, NTL - 1))) ~ _;

    // the sums at the 32 taps' power: TG = sqrt(32 / 8)
    sumL = TG * lsum(fL, NTL - 1);
    sumR = TG * lsum(fR, NTL - 1);

    // FB & writing
    wL = (in1_c + (g.dcblock(otanh(sumL * 0.05)) * fb_amt) * duck) * mute;
    wR = (in2_c + (g.dcblock(otanh(sumR * 0.05)) * fb_amt) * duck) * mute;

    gn = ((s_gn * duck) * wet_v) * mute;
    dry = dry_v * mute;
    s_L = (in1 * dry) + g.dcblock(otanh(sumL * 0.1)) * gn;
    s_R = (in2 * dry) + g.dcblock(otanh(sumR * 0.1)) * gn;

    // the folded ring: one saturation and one DC blocker a side, the dry input on the side of out1, out2
    m_L = g.dcblock(otanh(mcL * 0.25)) * gn + in1 * dry;
    m_R = g.dcblock(otanh(mcR * 0.25)) * gn + in2 * dry;
    // smooth_time attached: the parameter stays on the device (faust drops an unused widget), with no effect
    // (the port's glide is the identity with constant tap times)
    outs = attach(g.mix(s_L, m_L, s_mode), smooth_time), g.mix(s_R, m_R, s_mode), par(n, NC - 2, 0);
};

delays = core ~ (_, _, _) : !, !, !, par(n, 20, _);

process = delays : owl_outputs;
det = delays;

// owl-gen-patches (G1): the port's 20 outputs adapted to the OWL's 2 audio channels, its output
// parameters and gate outputs (scripts/prepare-patch.py, params.json "outputs", ../README.md). A gate
// output's pulse is held 256 samples, so that the bargraph's value at the end of a block sees it.
owl_hold(x) = (\(c).(select2(x > 0.5, max(c - 1, 0), 256))) ~ _ : >(0);
owl_outputs(o1, o2, o3, o4, o5, o6, o7, o8, o9, o10, o11, o12, o13, o14, o15, o16, o17, o18, o19, o20) = attach(attach(attach(attach(o1 + o3 + o5 + o7 + o9 + o11 + o13 + o15,
      (o18 : owl_hold : hbargraph("gate18>[OWL:PUSH]", 0, 1))),
      (o17 : owl_hold : hbargraph("gate17>[OWL:B2]", 0, 1))),
      (o17 : owl_hold : hbargraph("gate17f>[OWL:B6]", 0, 1))),
      (o20 : hbargraph("hit_amp>[OWL:F]", 0, 1))),
    o2 + o4 + o6 + o8 + o10 + o12 + o14 + o16;
