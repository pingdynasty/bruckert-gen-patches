#!/usr/bin/env python3
"""Prepare the OWL sources of both routes for a model, from the vendored faust-gen-patches.

    scripts/prepare-patch.py <model> [<model>...] [--force] [--libs] [--out <dir>]

For each model, writes <dir>/<model>/ (default patches/<model>/):
  faust/<model>.dsp     the Faust port, with [OWL:<id>] (and [scale:log]) metadata added to each parameter's label
  faust/*.lib           the faust-gen-patches libraries it imports (genops.lib, ufo.lib, ...), with the
                        single-precision adaptations of LIB_FIXES (a float-safe keep() in genops.lib)
  faust/faustflags      the model's own faust options for the OWL builds, when MODEL_FIXES gives some
  gen/<model_>.cpp, .h  the Max gen~ export, unchanged (dual-licensed by Cycling '74; used under GPLv3)
  gen/GenParameterMap.h the gen~ parameter name -> OWL parameter id map (read by OwlProgram's GenPatch), with
                        GEN_SCALE_LOG on the log-taper parameters and GEN_SCALE_INT, <steps> on the stepped ones
  params.json           the assignment: parameters in the order of the Faust port's declarations, their OWL id
                        and, for an exponential knob, "scale": "log"; for a stepped parameter (a menu or a
                        switch the program compares with integers, issue 0b92aa72), "scale": "int" and "steps": N

The hand choices are kept: when patches/<model>/params.json exists, each parameter keeps its OWL id, scale
and steps from it (a parameter it does not list gets the first free id). Otherwise the ids are assigned in declaration
order A..E, then AA, AB, ... (never F, G or H: docs/decisions.md D3), and a Hz parameter whose range spans two
decades or more gets a log taper (D4). A stepped parameter is always a hand choice: "scale": "int" quantizes
the Gen route only (OwlProgram GenPatch, GEN_SCALE_INT); the Faust route needs its own quantizer in MODEL_FIXES
(menu<N>, docs/decisions.md D26), which scripts/check-patches.py checks. The per-model edits of a source (MODEL_FIXES: a narrowed range, the
header notes of a hand choice) are applied on every run. Re-running on a prepared model writes the committed
files again (scripts/test-prepare.py checks this for every model under patches/).

Both routes get the same assignment. Existing files are kept unless --force; --libs rewrites only the
faust/*.lib files (for a new LIB_FIXES entry). --out writes the tree somewhere else (e.g. build/) and reads the
hand choices from patches/<model>/params.json all the same. The sources are $LOOP_ROOT/vendor/faust-gen-patches
(commit 5600be9).
"""
import json
import math
import os
import re
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VENDOR = os.path.join(os.environ.get("LOOP_ROOT", os.path.expanduser("~/devel/10km-bruckert")),
                      "vendor", "faust-gen-patches")
# OWL parameter ids GenPatch (GenParameterMap.h) and owl.cpp both accept: A..H, then AA..AH, BA..BH, CA..CH,
# DA..DH (40, the firmware's NOF_PARAMETERS; the Magus3 firmware has 20)
ALL_IDS = [c for c in "ABCDEFGH"] + [a + b for a in "ABCD" for b in "ABCDEFGH"]
# the order new input parameters take them: A..E, then AA, AB, ...; F, G, H are the output block (D3)
OWL_IDS = [i for i in ALL_IDS if i not in ("F", "G", "H")]
PID = {i: ("PARAMETER_" + i) for i in ALL_IDS}
SCALES = ("linear", "log", "int")
# Adaptations of the faust-gen-patches libraries for single precision (OwlProgram FAUST= builds use
# faust -single): (library, the vendored text, the replacement). Each must match, or prepare-patch stops.
KEEP_NOTE = ("// owl-gen-patches (scripts/prepare-patch.py): keep() bounds with -3.0e38 instead of\n"
             "// -1e308. faust -single (2.88) prints -1e308 as INFINITY, sign lost, so max(x, -1e308)\n"
             "// became max(x, +inf) = +inf and every keep() user was NaN on the OWL Faust route.\n"
             "// -3.0e38 is finite in float (FLT_MAX is 3.4e38) and still below any value a port\n"
             "// passes through keep(), which stays an identity for x > -3.0e38 in both precisions.\n")
LIB_FIXES = [("genops.lib", "keep(x) = max(x, -1e308);\n", KEEP_NOTE + "keep(x) = max(x, -3.0e38);\n")]
# Per-model hand edits, applied on every run:
#   faust_note  the rest of the Faust header note after "(see ../README.md)" (replaces its final ".")
#   gen_note    comment lines added to the GenParameterMap.h header
#   faust       (the vendored text, the replacement) edits of the Faust port; each must match once
#   faustflags  extra faust options for the OWL builds, written to faust/faustflags (read by tools/owl-build)
MODEL_FIXES = {
    "curvature-shaper": {
        "faust_note": "; shape and steepness moved to A\n"
                      "// and B, a and b to C and D, by hand (owl-gen-patches docs/decisions.md D6).",
        "gen_note": "// shape, steepness on A, B and a, b on C, D by hand (docs/decisions.md D6).",
        "faust": [
            ("// to [0, 1] (setparameter), gen~ in Max does not; the range here is wider.\n",
             "// to [0, 1] (setparameter), gen~ in Max does not. The port's -10..10 is\n"
             "// narrowed to the export's 0..1 here (owl-gen-patches docs/decisions.md D5),\n"
             "// so that the same knob gives the same value on both OWL routes.\n"),
            ('a = hslider("a", 0, -10, 10, 0.001);', 'a = hslider("a", 0, 0, 1, 0.001);'),
            ('b = hslider("b", 1, -10, 10, 0.001);', 'b = hslider("b", 1, 0, 1, 0.001);'),
        ],
    },
    "erbeverb-clone": {
        "faust_note": "; mix_rev moved to D, speed,\n"
                      "// depth and tilt to AA, AB, AC, and [scale:log] on speed, by hand (owl-gen-patches\n"
                      "// docs/decisions.md D9).",
        "gen_note": "// mix_rev on D, speed, depth, tilt on AA, AB, AC, GEN_SCALE_LOG on speed, by hand\n"
                    "// (docs/decisions.md D9).",
    },
    "zdf-diode-ladder": {
        "faust_note": "; [scale:log] on cutoff\n"
                      "// added by hand (owl-gen-patches docs/decisions.md D8).",
        "gen_note": "// GEN_SCALE_LOG on cutoff added by hand, as [scale:log] on the Faust route (docs/decisions.md D8).",
    },
    "precision-svf-48db": {
        "faust_note": ". By hand: width, agc, smooth\n"
                      "// on AA, AB, AC (D3) and a log taper on frequency (D14), docs/decisions.md D15.",
        "gen_note": "// width, agc, smooth on AA, AB, AC (D3) and GEN_SCALE_LOG on frequency (D14), by hand\n"
                    "// (docs/decisions.md D15).",
    },
    "tape-hysteresis": {
        "faust_note": ". By hand: gainout on D,\n"
                      "// mix_pct on E, remanence and speed_khz on AA, AB (docs/decisions.md D16).",
        "gen_note": "// gainout on D, mix_pct on E, remanence and speed_khz on AA, AB, by hand (docs/decisions.md D16).",
    },
    "householder-fdn-16": {
        "faust_note": ". By hand: mix on D, mod_amt\n"
                      "// on E, mod_rate on AA (docs/decisions.md D24).",
        "gen_note": "// mix on D, mod_amt on E, mod_rate on AA, by hand (docs/decisions.md D24).",
    },
    "pulsar-synth": {
        "faust_note": ". By hand: masking on D,\n"
                      "// wave_shape on E, win_type on AA (docs/decisions.md D25), and the two menus in equal\n"
                      "// segments of the knob (menu4, D26).",
        "gen_note": "// masking on D, wave_shape on E, win_type on AA, by hand (docs/decisions.md D25). The export\n"
                    "// compares wave_shape and win_type to integers, which a knob rarely gives (D26): GEN_SCALE_INT\n"
                    "// with 4 steps gives each of 0, 1, 2, 3 a quarter of the knob, as menu4 on the Faust route\n"
                    "// (issue 0b92aa72).",
        "faust": [
            ("wave_shape = hslider(\"wave_shape [style:menu{'sine':0;'triangle':1;'chirp':2;'harmonics':3}]\", 0, 0, 3, 1);\n"
             "win_type = hslider(\"win_type [style:menu{'rectangle':0;'hann':1;'gauss':2;'expdecay':3}]\", 1, 0, 3, 1);\n",
             "// owl-gen-patches (docs/decisions.md D26): the menus on a continuous OWL parameter, in four equal\n"
             "// segments of its travel (0..3 to 0, 1, 2, 3; an integer stays itself). An OWL parameter is 12-bit\n"
             "// (n/4096), so it never gives an exact 1 or 2, and the default 1 of win_type came back as 0.99976.\n"
             "menu4(x) = min(3, floor(x * 4 / 3));\n"
             "wave_shape = hslider(\"wave_shape [style:menu{'sine':0;'triangle':1;'chirp':2;'harmonics':3}]\", 0, 0, 3, 1) : menu4;\n"
             "win_type = hslider(\"win_type [style:menu{'rectangle':0;'hann':1;'gauss':2;'expdecay':3}]\", 1, 0, 3, 1) : menu4;\n"),
        ],
    },
    "sature-delay": {
        "faust_note": ". By hand: crush on C, mix_bal\n"
                      "// on D, tilt on E, mode, freq, diff, pingpong on AA..AD (docs/decisions.md D27).",
        "gen_note": "// crush on C, mix_bal on D, tilt on E, mode, freq, diff, pingpong on AA..AD, by hand\n"
                    "// (docs/decisions.md D27).",
    },
}
# the butterworths (D13, D14): a log taper on freq, and a dual-mono `process` on the Faust route
for _m, _f in (("lp_butterworth", "lp"), ("hp_butterworth", "hp")):
    MODEL_FIXES[_m] = {
        "faust_note": ". By hand (docs/decisions.md D13,\n"
                      "// D14): a log taper on freq, and `process` dual-mono (the same filter on both channels; `det`\n"
                      "// stays the port's mono program, the one the export is compared with).",
        "gen_note": "// GEN_SCALE_LOG on freq added by hand, as [scale:log] on the Faust route (docs/decisions.md D14).",
        "faust": [("process = bw.%s(freq, smooth);\ndet = process;\n" % _f,
                   "mono = bw.%s(freq, smooth);\nprocess = mono, mono;\ndet = mono;\n" % _f)],
    }
# PH2 batch 4 (prepare-batch4, cycle 5). aether-drift (D31): the delay's DMAX = 2 * 192000 (2 s at up to
# 192 kHz) gives each channel's Faust line 524288 floats (Faust bounds the read by the ring at 192 kHz), 4.4 MB
# in all. At the OWL's 48 kHz the ring is npow2(2 * SR) = 131072 and the reads are clamped to dmaxd = 96000: a
# static bound of 65534 (2 * 65534 + 2 = 131070) gives 131072-float lines, 1.2 MB in all, the same output.
MODEL_FIXES["aether-drift"] = {
    "faust_note": ". By hand: the delay's static\n"
                  "// bound DMAX sized for the OWL's 48 kHz (65534, not 2 * 192000), 1.2 MB instead of 4.4 MB (D31, README).",
    "faust": [("DMAX = 2 * 192000;\n",
               "DMAX = 65534;   // owl-gen-patches (D31): 2 * 192000 in the port; at the OWL's 48 kHz the ring is\n"
               "                // npow2(dmaxd) = 131072 and 2 * DMAX + 2 = 131070 bounds it\n")],
}
# PH2 batch 5 (gen-menus-batch5, cycle 6). aether-particle (D31): the grain buffers' static bound BUFMAX =
# 20 * 192000 (20 s at up to 192 kHz) makes each channel's Faust delay npow2(3840001) = 4194304 floats, 32 MB in
# all. At the OWL's 48 kHz the buffer is dim = 960000 samples and a read k is at most dim - 1 back: BUFMAX =
# 959999 bounds it. The Faust delays are still rounded up to a power of two (1048576 floats, 8 MB for the two,
# all of OWL2/OWL3's RAM) unless faust sizes them exactly, -dlt (faust/faustflags, tools/owl-build).
MODEL_FIXES["aether-particle"] = {
    "faust_note": ". By hand: the grain buffers'\n"
                  "// static bound BUFMAX sized for the OWL's 48 kHz (959999, not 20 * 192000), D31, README.",
    "faust": [("BUFMAX = 20 * 192000;           // compile-time bound of dim\n",
               "BUFMAX = 959999;                // compile-time bound of dim; owl-gen-patches (D31): 20 * 192000 in\n"
               "                                // the port; at the OWL's 48 kHz dim = 960000 and k < dim\n")],
    "faustflags": "-dlt 4096",
}
# PH2 batch 3 (prepare-batch3, cycle 4). waveguide-string: the port's MAXD = 192000 (for up to 96 kHz) makes
# each string's Faust delay 2*MAXD+2 -> 524288 floats, 8.03 MB in all, over the 8M of OWL2/OWL3 external RAM.
# At the OWL's 48 kHz the ring is npow2(2*SR) = 131072 samples and the reads (d_samps <= SR - 10) are at most
# 2*SR = 96000 back: MAXD = 65534 bounds them at 131070, and Faust allocates 131072 floats per string (2 MB in
# all) for the same output.
# design-batch3 (cycle 5): a log taper on decay_time (docs/decisions.md D33); the ids stay those of prepare-batch3.
MODEL_FIXES["waveguide-string"] = {
    "faust_note": ". By hand: MAXD sized for the\n"
                  "// OWL's 48 kHz (65534 instead of 192000), 2 MB of string delays instead of 8 MB (see README),\n"
                  "// and [scale:log] on decay_time (owl-gen-patches docs/decisions.md D33).",
    "gen_note": "// GEN_SCALE_LOG on decay_time added by hand, as [scale:log] on the Faust route (docs/decisions.md D33).",
    "faust": [("MAXD = 192000;   // the string delays are read at most sr - 10 samples back\n",
               "MAXD = 65534;    // the string delays are read at most sr - 10 samples back; at the OWL's\n"
               "                 // 48 kHz the ring is 131072 samples and 2 * MAXD + 2 = 131070 bounds it\n")],
}
# PH4 batch 1 (adapted-batch1, cycle 7): the models with more than 2 outputs, adapted to 2 in / 2 out (G1).
# "outputs" routes each of the port's outputs (1 for out1): to the audio channels "left" and "right" (summed if
# several), to an output parameter ("F", "G": the CV outputs of Witch, Lich, Genius and Magus; "name" ends with
# '>', "per" divides it by a parameter) or to a gate output ("PUSH": the push / trigger / gate out of every
# device; "B2": BUTTON_B, Genius's trigger out B). An output may go to several places. The Faust route gets an
# `owl_outputs` stage after `process`, the Gen route a gen_output_map in GenParameterMap.h (OwlProgram GenPatch,
# GEN_OUTPUT_MAP): a parameter output is the block's mean on the Gen route and the block's last sample on the
# Faust route (a bargraph); a gate output is high for the block on the Gen route when a pulse is in it, and on
# the Faust route the pulse is held OWL_HOLD samples (owl_hold) so that a block's last sample sees it.
# The stepped switches (trigmode, loop, reset: "scale": "int", "steps": 2 in params.json) go through menu2.
MENU2 = ("// owl-gen-patches (D39, stepped parameters): the switch in two equal halves of the knob's travel, as\n"
         "// GEN_SCALE_INT, 2 on the Gen route.\n"
         "menu2(x) = min(1, floor(x * 2));\n")
MODEL_FIXES["bernoulli-gate"] = {
    "faust_note": ". By hand (adapted to 2 / 2, G1):\n"
                  "// pulse A on the left, pulse B on the right, the latched state on F, pulse A and B on the gate\n"
                  "// outputs PUSH and B2 (see owl_outputs and ../README.md); trigmode in two halves (menu2).",
    "gen_note": "// Adapted to 2 / 2 (G1): out1 left, out2 right, out3 on F, out1 on PUSHBUTTON and out2 on BUTTON_B;\n"
                "// trigmode in two halves, GEN_SCALE_INT, 2 (as menu2 on the Faust route), by hand.",
    "faust": [("trigmode = hslider(\"trigmode [style:menu{'external':0;'internal':1}]\", 0, 0, 1, 1);\n",
               MENU2 + "trigmode = hslider(\"trigmode [style:menu{'external':0;'internal':1}]\", 0, 0, 1, 1) : menu2;\n")],
    "outputs": [dict(output=1, to="left"), dict(output=2, to="right"), dict(output=3, to="F", name="state>"),
                dict(output=1, to="PUSH"), dict(output=2, to="B2")],
}
MODEL_FIXES["poisson-cloud"] = {
    "faust_note": ". By hand (adapted to 2 / 2, G1):\n"
                  "// the pulses on the left, the activity on the right, the counter / occurrences on F, the\n"
                  "// activity on G, the pulses on the gate output PUSH (owl_outputs, ../README.md); loop in two\n"
                  "// halves (menu2); a log taper on interval.",
    "gen_note": "// Adapted to 2 / 2 (G1): out1 left, out3 right, out2 / occurrences on F, out3 on G, out1 on PUSHBUTTON;\n"
                "// loop in two halves, GEN_SCALE_INT, 2 (as menu2 on the Faust route); GEN_SCALE_LOG on interval, by hand.",
    "faust": [("loop = hslider(\"loop\", 0, 0, 1, 1);\n",
               MENU2 + "loop = hslider(\"loop\", 0, 0, 1, 1) : menu2;\n")],
    "outputs": [dict(output=1, to="left"), dict(output=3, to="right"),
                dict(output=2, to="F", name="count>", per="occurrences"), dict(output=3, to="G", name="active>"),
                dict(output=1, to="PUSH")],
}
MODEL_FIXES["cswitch-tremolo"] = {
    "faust_note": ". By hand (adapted to 2 / 2, G1):\n"
                  "// the audio on left and right, the envelope on F, the grain start on the gate output PUSH\n"
                  "// (owl_outputs, ../README.md); reset in two halves (menu2).",
    "gen_note": "// Adapted to 2 / 2 (G1): out1 left, out2 right, out4 on F, out3 on PUSHBUTTON; reset in two halves,\n"
                "// GEN_SCALE_INT, 2 (as menu2 on the Faust route), by hand.",
    "faust": [("reset = hslider(\"reset\", 0, 0, 1, 1);\n",
               MENU2 + "reset = hslider(\"reset\", 0, 0, 1, 1) : menu2;\n")],
    "outputs": [dict(output=1, to="left"), dict(output=2, to="right"), dict(output=4, to="F", name="env>"),
                dict(output=3, to="PUSH")],
}
# volt-drama: the main delays' ring is npow2(DMAX) = 65536 samples, read at most DMAX = 48000 back, but
# genops.lib bounds the Faust delay at 2*DMAX+2 -> 131072 floats each, 1040 KB in all, over OWL1's 1M of
# external RAM. DBUF = 32766 bounds it at 65534: 65536 floats each (528 KB in all), the same output.
# design-batch3 (cycle 5): the ids by importance (docs/decisions.md D32).
MODEL_FIXES["volt-drama"] = {
    "faust_note": ". By hand: the main delays'\n"
                  "// static bound DBUF (32766, not DMAX), 512 KB of delays instead of 1 MB (see README); cutoff\n"
                  "// on B, time on D, mix_global on E, shape, gainout, spread on AA, AB, AC (docs/decisions.md D32).",
    "gen_note": "// cutoff on B, time on D, mix_global on E, shape, gainout, spread on AA, AB, AC, by hand\n"
                "// (docs/decisions.md D32).",
    "faust": [("DMAX = 48000;   // Delay delayL(48000), delayR(48000)\n",
               "DMAX = 48000;   // Delay delayL(48000), delayR(48000)\n"
               "DBUF = 32766;   // their Faust bound: the ring is npow2(DMAX) = 65536, 2 * DBUF + 2 = 65534 bounds it\n")]
             + [("g.rd_linear_fb(DMAX, DMAX, %s" % rest, "g.rd_linear_fb(DBUF, DMAX, %s" % rest)
                for rest in ("wLd, d_samps);", "wRd, d_samps + spr_samps);", "wLd, d_samps * 0.618);",
                             "wRd, (d_samps + spr_samps) * 0.618);")],
}
# frost-machine (design-batch3, cycle 5): the ids by importance (docs/decisions.md D32).
MODEL_FIXES["frost-machine"] = {
    "faust_note": ". By hand: p_fuzz_db on C,\n"
                  "// p_mix_pct on D, p_gain_wet_db on E, p_mod_ms, p_mod_hz, p_damp_hz, p_fuzz_hz, p_pump_db,\n"
                  "// p_release_ms on AA..AF (owl-gen-patches docs/decisions.md D32).",
    "gen_note": "// p_fuzz_db on C, p_mix_pct on D, p_gain_wet_db on E, p_mod_ms, p_mod_hz, p_damp_hz, p_fuzz_hz,\n"
                "// p_pump_db, p_release_ms on AA..AF, by hand (docs/decisions.md D32).",
}
OUT_AUDIO = {"left": 0, "right": 1}
OUT_PARAMS = ("F", "G", "H")
OUT_BUTTONS = {"PUSH": "PUSHBUTTON", "B2": "BUTTON_B"}
OWL_HOLD = 256  # samples a gate output's pulse is held on the Faust route: blocks up to 256 see it


def check_outputs(model, outs, n):
    for o in outs:
        if not (isinstance(o.get("output"), int) and 1 <= o["output"] <= n):
            sys.exit("prepare-patch: %s: output %r not one of the port's %d" % (model, o.get("output"), n))
        to = o.get("to")
        if to not in OUT_AUDIO and to not in OUT_PARAMS and to not in OUT_BUTTONS:
            sys.exit("prepare-patch: %s: output %d to %r" % (model, o["output"], to))
        if (to in OUT_PARAMS) != bool(o.get("name", "").endswith(">")):
            sys.exit("prepare-patch: %s: a parameter output, and only it, has a name ending with '>'" % model)


def faust_outputs(outs, n):
    """The Faust stage that adapts the port's n outputs to 2 audio channels and OWL output widgets."""
    args = ", ".join("o%d" % (i + 1) for i in range(n))
    audio = {0: [], 1: []}
    side = []
    for o in outs:
        x = "o%d" % o["output"]
        if o["to"] in OUT_AUDIO:
            audio[OUT_AUDIO[o["to"]]].append(x)
        elif o["to"] in OUT_PARAMS:
            v = "%s / %s" % (x, o["per"]) if o.get("per") else x
            side.append('(%s : hbargraph("%s[OWL:%s]", 0, 1))' % (v, o["name"], o["to"]))
        else:
            side.append('(%s : owl_hold : hbargraph("%s>[OWL:%s]", 0, 1))' % (x, "gate%d" % o["output"], o["to"]))
    left = " + ".join(audio[0]) or "0"
    for e in side:
        left = "attach(%s,\n      %s)" % (left, e)
    return ("\n// owl-gen-patches (G1): the port's %d outputs adapted to the OWL's 2 audio channels, its output\n"
            "// parameters and gate outputs (scripts/prepare-patch.py, params.json \"outputs\", ../README.md). A gate\n"
            "// output's pulse is held %d samples, so that the bargraph's value at the end of a block sees it.\n"
            "owl_hold(x) = (\\(c).(select2(x > 0.5, max(c - 1, 0), %d))) ~ _ : >(0);\n"
            "owl_outputs(%s) = %s,\n    %s;\n" % (n, OWL_HOLD, OWL_HOLD, args, left, " + ".join(audio[1]) or "0"))


def gen_outputs(outs):
    lines = ["#define GEN_OUTPUT_MAP", "static const GenOutputMapping gen_output_map[] = {"]
    for o in outs:
        i = o["output"] - 1
        if o["to"] in OUT_AUDIO:
            lines.append("  {NULL, %d, GEN_OUTPUT_AUDIO, %d}," % (i, OUT_AUDIO[o["to"]]))
        elif o["to"] in OUT_PARAMS:
            per = ', "%s"' % o["per"] if o.get("per") else ""
            lines.append('  {"%s", %d, GEN_OUTPUT_PARAMETER, PARAMETER_%s%s},' % (o["name"], i, o["to"], per))
        else:
            lines.append("  {NULL, %d, GEN_OUTPUT_BUTTON, %s}," % (i, OUT_BUTTONS[o["to"]]))
    return lines + ["};"]


WIDGET =re.compile(r'\b(hslider|vslider|nentry)\(\s*"([^"\[]*?)\s*((?:\[[^\]]*\]\s*)*)"')
RANGE = re.compile(r'\b(?:hslider|vslider|nentry)\(\s*"([^"\[]*?)\s*((?:\[[^\]]*\]\s*)*)"\s*,'
                   r'\s*([^,]+),\s*([^,]+),\s*([^,]+),')


def parameters(dsp):
    """The parameter widgets of a Faust program, in declaration order: [(kind, name)]."""
    return [(m.group(1), m.group(2).strip()) for m in WIDGET.finditer(dsp)]


def default_scale(dsp, name):
    """D4 for a new model: log for a Hz parameter whose range spans two decades or more, else linear."""
    for m in RANGE.finditer(dsp):
        if m.group(1).strip() == name:
            try:
                lo, hi = float(m.group(4)), float(m.group(5))
            except ValueError:
                return "linear"
            if "[unit:Hz]" in m.group(2) and lo > 0 and hi / lo >= 100:
                return "log"
    return "linear"


def assignment(model, dsp, names):
    """[{name, owl[, scale]}] in declaration order: the hand choices of patches/<model>/params.json, if any."""
    path = os.path.join(ROOT, "patches", model, "params.json")
    old = {}
    if os.path.exists(path):
        old = {p["name"]: p for p in json.load(open(path))["parameters"]}
        gone = sorted(set(old) - set(names))
        if gone:
            sys.exit("prepare-patch: %s: params.json lists %s, not parameters of the port" % (model, gone))
    used = {p["owl"] for p in old.values()}
    bad = sorted(i for i in used if i not in PID)
    if bad or len(used) != len(old):
        sys.exit("prepare-patch: %s: params.json has unknown or repeated OWL ids %s" % (model, bad or used))
    free = [i for i in OWL_IDS if i not in used]
    if len(names) - len(old) > len(free):
        sys.exit("prepare-patch: %s has %d parameters, more than the ids left" % (model, len(names)))
    out = []
    for n in names:
        if n in old:
            p = dict(old[n])
            if p.get("scale", "linear") not in SCALES:
                sys.exit("prepare-patch: %s: %s: scale must be one of %s" % (model, n, SCALES))
            steps = p.get("steps")
            if (p.get("scale") == "int") != (steps is not None) or \
                    (steps is not None and not (isinstance(steps, int) and 2 <= steps <= 255)):
                sys.exit("prepare-patch: %s: %s: \"scale\": \"int\" needs \"steps\" 2..255, and only it" % (model, n))
        else:
            p = {"name": n, "owl": free.pop(0)}
            if not old and default_scale(dsp, n) == "log":
                p["scale"] = "log"
        out.append(p)
    return out


def add_owl_metadata(dsp, params):
    by = {p["name"]: p for p in params}

    def sub(m):
        kind, name, meta = m.group(1), m.group(2).strip(), m.group(3).strip()
        if "[OWL:" in meta:
            return m.group(0)
        p = by[name]
        if p.get("scale", "linear") == "log" and "[scale:" not in meta:
            meta = (meta + " " if meta else "") + "[scale:%s]" % p["scale"]
        label = name + " [OWL:" + p["owl"] + "]" + ((" " + meta) if meta else "")
        return '%s("%s"' % (kind, label)
    return WIDGET.sub(sub, dsp)


def replace_once(text, old, new, where):
    if text.count(old) != 1:
        sys.exit("prepare-patch: %s: expected one %r to adapt" % (where, old.strip()))
    return text.replace(old, new)


def libraries(text):
    """The faust-gen-patches libraries a Faust text imports, and those they import, in order."""
    out = []
    todo = [lib[0] or lib[1] for lib in re.findall(r'library\("([^"]+)"\)|import\("([^"]+)"\)', text)]
    while todo:
        lib = todo.pop(0)
        local = os.path.join(VENDOR, "dsp", lib)
        if lib not in out and os.path.exists(local):  # the standard libraries come with faust
            out.append(lib)
            todo += [m[0] or m[1] for m in re.findall(r'library\("([^"]+)"\)|import\("([^"]+)"\)',
                                                       open(local).read())]
    return out


def library_text(lib):
    text = open(os.path.join(VENDOR, "dsp", lib)).read()
    for name, old, new in LIB_FIXES:
        if name == lib:
            text = replace_once(text, old, new, lib)
    return text


def write(path, text, force, root):
    if os.path.exists(path) and not force:
        print("keep", os.path.relpath(path, root))
        return
    with open(path, "w") as f:
        f.write(text)
    print("write", os.path.relpath(path, root))


def prepare(model, force, libs_only=False, out_root=None):
    src = os.path.join(VENDOR, "dsp", model + ".dsp")
    gen = model.replace("-", "_")
    exp = os.path.join(VENDOR, "ref", "export", gen)
    if not os.path.exists(src) or not os.path.exists(exp + ".cpp"):
        sys.exit("prepare-patch: no source for %s (%s, %s.cpp)" % (model, src, exp))
    root = out_root or os.path.join(ROOT, "patches")
    out = os.path.join(root, model)
    os.makedirs(os.path.join(out, "faust"), exist_ok=True)
    os.makedirs(os.path.join(out, "gen"), exist_ok=True)
    dsp = open(src).read()
    if libs_only:
        for lib in libraries(dsp):
            write(os.path.join(out, "faust", lib), library_text(lib), True, root)
        return
    fixes = MODEL_FIXES.get(model, {})
    for old, new in fixes.get("faust", []):
        dsp = replace_once(dsp, old, new, model + ".dsp")
    names = [n for _, n in parameters(dsp)]
    params = assignment(model, dsp, names)
    export_cpp = open(exp + ".cpp").read()
    # the export's knobs: its float parameters (a buffer reference, GENLIB_PARAMTYPE_SYM, is not one)
    gen_names = re.findall(r'pi->name = "([^"]*)";\s*pi->paramtype = GENLIB_PARAMTYPE_FLOAT;', export_cpp)
    if sorted(gen_names) != sorted(names):
        sys.exit("prepare-patch: %s: Faust parameters %s differ from the export's %s" % (model, names, gen_names))
    # Faust route
    note = ("// OWL: faust-gen-patches 5600be9 dsp/%s.dsp, with [OWL:] parameter ids added by\n"
            "// owl-gen-patches scripts/prepare-patch.py (see ../README.md)%s\n"
            % (model, fixes.get("faust_note", ".")))
    outs = fixes.get("outputs")
    if outs:
        nout = int(re.search(r"gen_kernel_numouts = (\d+);", export_cpp).group(1))
        check_outputs(model, outs, nout)
        m = re.search(r"^process\b[^\n]*?(;)\n", dsp, re.M)
        if not m:
            sys.exit("prepare-patch: %s: no one-line process to adapt" % model)
        dsp = dsp[:m.start(1)] + " : owl_outputs" + dsp[m.start(1):] + faust_outputs(outs, nout)
    write(os.path.join(out, "faust", model + ".dsp"), note + add_owl_metadata(dsp, params), force, root)
    for lib in libraries(dsp):
        write(os.path.join(out, "faust", lib), library_text(lib), force, root)
    if "faustflags" in fixes:
        write(os.path.join(out, "faust", "faustflags"), fixes["faustflags"] + "\n", force, root)
    # Gen route
    for ext in (".cpp", ".h"):
        dst = os.path.join(out, "gen", gen + ext)
        if force or not os.path.exists(dst):
            shutil.copyfile(exp + ext, dst)
            print("write", os.path.relpath(dst, root))
    lines = ["// gen~ parameter name -> OWL parameter id, for OwlProgram's GenPatch (GenSource/GenPatch.hpp).",
             "// Generated by scripts/prepare-patch.py; the same assignment as the Faust route's [OWL:] metadata."]
    if "gen_note" in fixes:
        lines.append(fixes["gen_note"])
    lines += ["// MIT, owl-gen-patches.",
              "static const GenParameterMapping gen_parameter_map[] = {"]
    for p in params:
        scale = ", GEN_SCALE_%s" % p["scale"].upper() if p.get("scale", "linear") != "linear" else ""
        if p.get("scale") == "int":
            scale += ", %d" % p["steps"]
        lines.append('  {"%s", %s%s},' % (p["name"], PID[p["owl"]], scale))
    lines += ["};"]
    if outs:
        lines += gen_outputs(outs)
    lines += [""]
    write(os.path.join(out, "gen", "GenParameterMap.h"), "\n".join(lines), force, root)
    pj = {"model": model, "gen": gen, "parameters": params}
    if outs:
        pj["outputs"] = outs
    write(os.path.join(out, "params.json"), json.dumps(pj, indent=2) + "\n", force, root)


def main(argv):
    force = "--force" in argv
    out_root = None
    if "--out" in argv:
        i = argv.index("--out")
        if i + 1 >= len(argv):
            sys.exit(__doc__)
        out_root = os.path.abspath(argv[i + 1])
        argv = argv[:i] + argv[i + 2:]
    models = [a for a in argv if not a.startswith("--")]
    if not models:
        sys.exit(__doc__)
    for m in models:
        prepare(m, force, "--libs" in argv, out_root)


if __name__ == "__main__":
    main(sys.argv[1:])
