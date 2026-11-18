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
hand choices from patches/<model>/params.json all the same. The sources are a faust-gen-patches checkout
(commit 5600be9): $FAUST_GEN_PATCHES, else the loop's vendored copy when LOOP_ROOT is set.
"""
import json
import math
import os
import re
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# The faust-gen-patches checkout (the sources): $FAUST_GEN_PATCHES, else the loop's vendored copy
# ($LOOP_ROOT/vendor/faust-gen-patches) when LOOP_ROOT is set, else none ("": prepare() says what to set).
VENDOR = os.environ.get("FAUST_GEN_PATCHES") or (
    os.path.join(os.environ["LOOP_ROOT"], "vendor", "faust-gen-patches") if os.environ.get("LOOP_ROOT") else "")
NO_VENDOR = ("prepare-patch: the faust-gen-patches sources are not found (%s): set FAUST_GEN_PATCHES to a "
             "checkout of faust-gen-patches (commit 5600be9)" % (VENDOR or "FAUST_GEN_PATCHES and LOOP_ROOT unset"))


def have_vendor():
    return bool(VENDOR) and os.path.isdir(os.path.join(VENDOR, "dsp"))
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
#   gen         the same for the export's .cpp (a model whose export is edited by hand: ufo)
#   buttons     the device buttons a model reads (issue a13e3dbd): [{"name": the GenPatch name (ButtonA ...),
#               "owl": B1 ...}], written to params.json "buttons". The Faust edits add button("<name> [OWL:<owl>]")
#               and the "gen" edits a float parameter <name> to the export (GEN_BUTTONS, gen_button_edits), which
#               GenPatch maps to the button by its name; neither is an OWL parameter (no id in params.json).
# the GenPatch name of each button id (OwlProgram GenSource/GenPatch.hpp, GEN_OWL_PARAM_BUTTON_A ...; FaustSource
# owl.cpp [OWL:B1] is BUTTON_A, ...)
GEN_BUTTONS = {"B1": "ButtonA", "B2": "ButtonB", "B3": "ButtonC", "B4": "ButtonD"}


def gen_button_edits(nparams, first_setter, member_after, last_set, last_get, buttons):
    """The "gen" edits that add the float parameters [(name, State member)] after an export's nparams: the
    member, its reset to 0, a setter clamped to 0..1, the setparameter / getparameter cases, the count and the
    ParamInfo (0..1, as GenPatch's GenButton scales the button). Anchors are texts of the vendored export."""
    k = len(buttons)
    members = "".join("\tt_sample %s;\n" % m for _, m in buttons)
    resets = "".join("\t\t%s = ((int)0);\n" % m for _, m in buttons)
    setters = "".join("\tinline void set_%s(t_param _value) {\n\t\t%s = (_value < 0 ? 0 : (_value > 1 ? 1 : _value));\n"
                      "\t};\n" % (n, m) for n, m in buttons)
    sets = "".join("\t\tcase %d: self->set_%s(value); break;\n" % (nparams + i, n) for i, (n, _) in enumerate(buttons))
    gets = "".join("\t\tcase %d: *value = self->%s; break;\n" % (nparams + i, m) for i, (_, m) in enumerate(buttons))
    infos = "".join("\t// initialize parameter %d (\"%s\")\n\tpi = self->__commonstate.params + %d;\n"
                    "\tpi->name = \"%s\";\n\tpi->paramtype = GENLIB_PARAMTYPE_FLOAT;\n"
                    "\tpi->defaultvalue = self->%s;\n\tpi->defaultref = 0;\n\tpi->hasinputminmax = false;\n"
                    "\tpi->inputmin = 0;\n\tpi->inputmax = 1;\n\tpi->hasminmax = true;\n"
                    "\tpi->outputmin = 0;\n\tpi->outputmax = 1;\n\tpi->exp = 0;\n"
                    "\tpi->units = \"\";\t\t// no units defined\n" % (nparams + i, m, nparams + i, n, m)
                    for i, (n, m) in enumerate(buttons))
    count = "genlib_sysmem_newptr(%d * sizeof(ParamInfo));\n\tself->__commonstate.numparams = %d;\n"
    reset = "\t\tgenlib_reset_complete(this);\n"
    return [(member_after, member_after + members), (reset, resets + reset),
            (first_setter, setters + first_setter),
            ("int num_params() { return %d; }\n" % nparams, "int num_params() { return %d; }\n" % (nparams + k)),
            (last_set, last_set + sets), (last_get, last_get + gets),
            (count % (nparams, nparams), count % (nparams + k, nparams + k)),
            ("\t\n\treturn self;\n", infos + "\t\n\treturn self;\n")]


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
# design-batch4 (cycle 6): the ids by importance (docs/decisions.md D42).
MODEL_FIXES["aether-drift"] = {
    "faust_note": ". By hand: the delay's static\n"
                  "// bound DMAX sized for the OWL's 48 kHz (65534, not 2 * 192000), 1.2 MB instead of 4.4 MB (D31, README);\n"
                  "// del_time on B, del_fb on C, rev_size on D, rev_mod on E, del_damp, del_to_rev, del_vol, rev_vol,\n"
                  "// rev_diff, rev_damp, gainout on AA..AG (owl-gen-patches docs/decisions.md D42).",
    "gen_note": "// del_time on B, del_fb on C, rev_size on D, rev_mod on E, del_damp, del_to_rev, del_vol, rev_vol,\n"
                "// rev_diff, rev_damp, gainout on AA..AG, by hand (docs/decisions.md D42).",
    "faust": [("DMAX = 2 * 192000;\n",
               "DMAX = 65534;   // owl-gen-patches (D31): 2 * 192000 in the port; at the OWL's 48 kHz the ring is\n"
               "                // npow2(dmaxd) = 131072 and 2 * DMAX + 2 = 131070 bounds it\n")],
}
# PH2 batch 5 (gen-menus-batch5, cycle 6). aether-particle (D31): the grain buffers' static bound BUFMAX =
# 20 * 192000 (20 s at up to 192 kHz) makes each channel's Faust delay npow2(3840001) = 4194304 floats, 32 MB in
# all. At the OWL's 48 kHz the buffer is dim = 960000 samples and a read k is at most dim - 1 back: BUFMAX =
# 959999 bounds it. The Faust delays are still rounded up to a power of two (1048576 floats, 8 MB for the two,
# all of OWL2/OWL3's RAM) unless faust sizes them exactly, -dlt (faust/faustflags, tools/owl-build).
# aether-particle-design (cycle 8): the ids by importance (DESIGN.md, Adaptations).
_AP_IDS = ("g_density, g_size, g_pos, g_pitch, g_mix on A..E, g_std_density, g_std_size, g_std_pos,\n"
           "// g_window, g_regen, g_prob, r_mix, freeze on AA..AH, r_size, r_decay, r_tilt, r_speed on BA..BD,\n"
           "// g_crush, r_absorb, r_depth, g_skew on BE..BH, clear on CA, gainout on CB")
MODEL_FIXES["aether-particle"] = {
    "faust_note": ". By hand: the grain buffers'\n"
                  "// static bound BUFMAX sized for the OWL's 48 kHz (959999, not 20 * 192000), D31, README;\n"
                  "// " + _AP_IDS + " (owl-gen-patches\n// patches/aether-particle/DESIGN.md).",
    "gen_note": "// " + _AP_IDS + ", by hand\n// (patches/aether-particle/DESIGN.md).",
    "faust": [("BUFMAX = 20 * 192000;           // compile-time bound of dim\n",
               "BUFMAX = 959999;                // compile-time bound of dim; owl-gen-patches (D31): 20 * 192000 in\n"
               "                                // the port; at the OWL's 48 kHz dim = 960000 and k < dim\n")],
    "faustflags": "-dlt 4096",
}
# volt-syphon (design-batch4, cycle 6): the ids by importance and a log taper on rise and fall (D42).
MODEL_FIXES["volt-syphon"] = {
    "faust_note": ". By hand: autofollow on C, sag\n"
                  "// on D, mix on E, freq_min, freq_max, gate, instability, tone, compression, selfmod, gainout on\n"
                  "// AA..AH, rise, fall, gate_gainin on BE..BG (not BA..BD, the Witch's CV attenuations, issue\n"
                  "// 7adb8c30), and [scale:log] on rise and fall (owl-gen-patches docs/decisions.md D42).",
    "gen_note": "// autofollow on C, sag on D, mix on E, freq_min, freq_max, gate, instability, tone, compression,\n"
                "// selfmod, gainout on AA..AH, rise, fall, gate_gainin on BE..BG (not BA..BD, the Witch's CV\n"
                "// attenuations, issue 7adb8c30), GEN_SCALE_LOG on rise and fall, by hand (docs/decisions.md D42).",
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
# '>', "per" divides it by a parameter, "bipolar": true sends a -1..1 output as (x + 1) / 2, D65) or to a gate
# output ("PUSH": the push / trigger / gate out of every device; "B2": BUTTON_B, Genius's trigger out B; "B6":
# BUTTON_F, the Witch's gate out 2; a gate output may have a "name" ending with '>' for its Faust bargraph,
# default gate<n>>, D54). An output may go to several places. The Faust route gets an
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
                  "// outputs PUSH, and B2 and B6 (see owl_outputs and ../README.md); trigmode in two halves (menu2);\n"
                  "// the external trigger a rising edge of in1 through 0.1 or of button B1 (issue a13e3dbd).",
    "gen_note": "// Adapted to 2 / 2 (G1): out1 left, out2 right, out3 on F, out1 on PUSHBUTTON and out2 on BUTTON_B and\n"
                "// BUTTON_F (the Witch's gate out 2, D54);\n"
                "// trigmode in two halves, GEN_SCALE_INT, 2 (as menu2 on the Faust route), by hand. bernoulli_gate.cpp\n"
                "// is edited by hand: the external trigger is a rising edge of in1 through 0.1 or of the parameter\n"
                "// ButtonA, which GenPatch maps to BUTTON_A by its name (issue a13e3dbd).",
    "faust": [("trigmode = hslider(\"trigmode [style:menu{'external':0;'internal':1}]\", 0, 0, 1, 1);\n",
               MENU2 + "trigmode = hslider(\"trigmode [style:menu{'external':0;'internal':1}]\", 0, 0, 1, 1) : menu2;\n"
               "// owl-gen-patches (issue a13e3dbd): the devices' first button and gate in (B1: the Modular's push gate\n"
               "// in, the Genius's trigger in A, the Lich's gate in 1), the Gen route's ButtonA\n"
               "trig_button = button(\"ButtonA [OWL:B1]\");\n"),
              ("    trig_ext = (in1 < in1') | ((in1 > 0) & (in1' <= 0));\n",
               "    // owl-gen-patches (issue a13e3dbd): a rising edge of in1 through 0.1 or of the button, instead of\n"
               "    // every falling sample or upward zero crossing of in1, which fire on an audio input's noise floor\n"
               "    trig_ext = ((in1 > 0.1) & (in1' <= 0.1)) | (trig_button > trig_button');\n")],
    "gen": [("#include \"bernoulli_gate.h\"\n",
             "#include \"bernoulli_gate.h\"\n\n"
             "// owl-gen-patches: edited by hand (scripts/prepare-patch.py MODEL_FIXES; G1, docs/decisions.md D47, issue\n"
             "// a13e3dbd): the external trigger is a rising edge of in1 through 0.1 or of the parameter ButtonA, which\n"
             "// GenPatch maps to the device's first button and gate in (BUTTON_A) by its name, instead of every\n"
             "// falling sample or upward zero crossing of in1 (they fire on an audio input's noise floor).\n"),
            ("\t\t\tint trig_phasor_ext = (in1 < m_h_in_4);\n"
             "\t\t\tint trig_zero_cross = ((in1 > ((int)0)) && (m_h_in_4 <= ((int)0)));\n"
             "\t\t\tint trig_ext = (trig_phasor_ext || trig_zero_cross);\n"
             "\t\t\tm_h_in_4 = in1;\n",
             "\t\t\tint trig_edge = ((in1 > ((t_sample)0.1)) && (m_h_in_4 <= ((t_sample)0.1)));\n"
             "\t\t\tint trig_button = (m_ButtonA_8 > m_h_button_9);\n"
             "\t\t\tint trig_ext = (trig_edge || trig_button);\n"
             "\t\t\tm_h_in_4 = in1;\n"
             "\t\t\tm_h_button_9 = m_ButtonA_8;\n")]
           + gen_button_edits(3, "\tinline void set_probability(t_param _value) {\n", "\tt_sample m_frequency_3;\n",
                              "\t\tcase 2: self->set_trigmode(value); break;\n",
                              "\t\tcase 2: *value = self->m_trigmode_2; break;\n",
                              [("ButtonA", "m_ButtonA_8")])
           + [("\tt_sample m_ButtonA_8;\n", "\tt_sample m_ButtonA_8;\n\tt_sample m_h_button_9;\n"),
              ("\t\tm_ButtonA_8 = ((int)0);\n", "\t\tm_ButtonA_8 = ((int)0);\n\t\tm_h_button_9 = ((int)0);\n")],
    "buttons": [dict(name="ButtonA", owl="B1")],
    "outputs": [dict(output=1, to="left"), dict(output=2, to="right"), dict(output=3, to="F", name="state>"),
                dict(output=1, to="PUSH"), dict(output=2, to="B2"), dict(output=2, to="B6", name="gate2f>")],
}
MODEL_FIXES["poisson-cloud"] = {
    "faust_note": ". By hand (adapted to 2 / 2, G1):\n"
                  "// the pulses on the left, the activity on the right, the counter / occurrences on F, the\n"
                  "// activity on G, the pulses on the gate output PUSH (owl_outputs, ../README.md); loop in two\n"
                  "// halves (menu2); log tapers on interval and occurrences (D51, D53); the ids by importance (D55);\n"
                  "// start also on a press of button B1, stop also while B2 is held (issue a13e3dbd).",
    "gen_note": "// Adapted to 2 / 2 (G1): out1 left, out3 right, out2 / occurrences on F, out3 on G, out1 on PUSHBUTTON;\n"
                "// loop in two halves, GEN_SCALE_INT, 2 (as menu2 on the Faust route); GEN_SCALE_LOG on interval and\n"
                "// occurrences, by hand. poisson_cloud.cpp is edited by hand: occurrences 1..1000 as on the Faust\n"
                "// route, where the export clamped it to [1, 1] (docs/decisions.md D53, issue 98e8d8b8); start also on\n"
                "// a rising edge of the parameter ButtonA, stop also while ButtonB is high, which GenPatch maps to\n"
                "// BUTTON_A and BUTTON_B by their names (issue a13e3dbd). interval, jitter, occurrences, loop, width\n"
                "// on A..E (D55).",
    "faust": [("loop = hslider(\"loop\", 0, 0, 1, 1);\n",
               MENU2 + "loop = hslider(\"loop\", 0, 0, 1, 1) : menu2;\n"
               "// owl-gen-patches (issue a13e3dbd): the devices' first and second buttons and gate ins (B1, B2: the\n"
               "// Genius's trigger in A and B, the Lich's gate in 1 and 2, the Modular's push gate in for B1), the Gen\n"
               "// route's ButtonA and ButtonB. B1 starts a burst at its rising edge, so that a held button or a long\n"
               "// gate starts it once (in1 restarts it at every sample it is high); B2 stops it while high, as in2.\n"
               "start_button = button(\"ButtonA [OWL:B1]\");\n"
               "stop_button = button(\"ButtonB [OWL:B2]\");\n"),
              ("        start = in1 > 0.1;\n",
               "        start = (in1 > 0.1) | (start_button > start_button');\n"),
              ("        stop = in2 > 0.1;\n",
               "        stop = (in2 > 0.1) | (stop_button > 0.5);\n")],
    # the export declares occurrences min=1 without a max and clamps it to [1, 1]; GenPatch sets it every block,
    # so the Gen route's bursts were always one pulse. The Faust port's range, 1..1000 (D47, D53).
    "gen": [
        ("#include \"poisson_cloud.h\"\n",
         "#include \"poisson_cloud.h\"\n\n"
         "// owl-gen-patches: edited by hand (scripts/prepare-patch.py MODEL_FIXES; G1, docs/decisions.md D47, D53):\n"
         "// occurrences is clamped to 1 .. 1000, the range of the Faust port, instead of [1, 1] (the gen~ patch\n"
         "// declares min=1 without a max). Issue a13e3dbd: a rising edge of the parameter ButtonA also starts a\n"
         "// burst and ButtonB high also stops it; GenPatch maps them to BUTTON_A and BUTTON_B by their names.\n"),
        ("\t\tm_occurrences_5 = (_value < 1 ? 1 : (_value > 1 ? 1 : _value));\n",
         "\t\tm_occurrences_5 = (_value < 1 ? 1 : (_value > 1000 ? 1000 : _value));\n"),
        ("\tpi->name = \"occurrences\";\n\tpi->paramtype = GENLIB_PARAMTYPE_FLOAT;\n"
         "\tpi->defaultvalue = self->m_occurrences_5;\n\tpi->defaultref = 0;\n\tpi->hasinputminmax = false;\n"
         "\tpi->inputmin = 0;\n\tpi->inputmax = 1;\n\tpi->hasminmax = true;\n\tpi->outputmin = 1;\n\tpi->outputmax = 1;\n",
         "\tpi->name = \"occurrences\";\n\tpi->paramtype = GENLIB_PARAMTYPE_FLOAT;\n"
         "\tpi->defaultvalue = self->m_occurrences_5;\n\tpi->defaultref = 0;\n\tpi->hasinputminmax = false;\n"
         "\tpi->inputmin = 0;\n\tpi->inputmax = 1;\n\tpi->hasminmax = true;\n\tpi->outputmin = 1;\n\tpi->outputmax = 1000;\n"),
        ("\t\t\tif ((in1 > ((t_sample)0.10000000000000001))) {\n",
         "\t\t\tint start_button = (m_ButtonA_11 > m_h_button_13);\n"
         "\t\t\tm_h_button_13 = m_ButtonA_11;\n"
         "\t\t\tif (((in1 > ((t_sample)0.10000000000000001)) || start_button)) {\n"),
        ("\t\t\tif ((in2 > ((t_sample)0.10000000000000001))) {\n",
         "\t\t\tif (((in2 > ((t_sample)0.10000000000000001)) || (m_ButtonB_12 > ((t_sample)0.5)))) {\n"),
    ] + gen_button_edits(5, "\tinline void set_jitter(t_param _value) {\n", "\tt_sample m_running_10;\n",
                         "\t\tcase 4: self->set_width(value); break;\n",
                         "\t\tcase 4: *value = self->m_width_3; break;\n",
                         [("ButtonA", "m_ButtonA_11"), ("ButtonB", "m_ButtonB_12")])
      + [("\tt_sample m_ButtonB_12;\n", "\tt_sample m_ButtonB_12;\n\tt_sample m_h_button_13;\n"),
         ("\t\tm_ButtonB_12 = ((int)0);\n", "\t\tm_ButtonB_12 = ((int)0);\n\t\tm_h_button_13 = ((int)0);\n")],
    "buttons": [dict(name="ButtonA", owl="B1"), dict(name="ButtonB", owl="B2")],
    "outputs": [dict(output=1, to="left"), dict(output=3, to="right"),
                dict(output=2, to="F", name="count>", per="occurrences"), dict(output=3, to="G", name="active>"),
                dict(output=1, to="PUSH")],
}
MODEL_FIXES["cswitch-tremolo"] = {
    "faust_note": ". By hand (adapted to 2 / 2, G1):\n"
                  "// the audio on left and right, the envelope on F, the grain start on the gate output PUSH\n"
                  "// (owl_outputs, ../README.md); reset in two halves (menu2); the ids by importance (D55).",
    "gen_note": "// Adapted to 2 / 2 (G1): out1 left, out2 right, out4 on F, out3 on PUSHBUTTON; reset in two halves,\n"
                "// GEN_SCALE_INT, 2 (as menu2 on the Faust route); rate, depth, pwm, filter_depth, slope on A..E and\n"
                "// the rest on AA..AF, by hand (docs/decisions.md D55).",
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
# PH4 batch 2 (adapted-batch2, cycle 8), adapted to 2 / 2 (G1, D49).
# lorenz-rossler-chaos (2 in / 4 out): the inputs stay audio in (in1 the injection on x, in2 the speed CV, both
# signals a module or a line feeds); x on the left, y on the right, the zero-crossing trigger on PUSH, z (-1..1) on
# the output parameter F as (z + 1) / 2 ("bipolar", D65; a CV out on the Witch, Lich, Magus and Genius). The ids by
# importance and a log taper on speed (0.01..1000, five decades; linear, its default 150 sat at 15% of the knob).
MODEL_FIXES["lorenz-rossler-chaos"] = {
    "faust_note": ". By hand (adapted to 2 / 2, G1):\n"
                  "// x on the left, y on the right, the trigger on the gate output PUSH, z on F as (z + 1) / 2\n"
                  "// (owl_outputs, ../README.md, D65); speed on A with [scale:log], param_rho on B, drive on C, system on D, inject on E.",
    "gen_note": "// Adapted to 2 / 2 (G1): out1 left, out2 right, out4 on PUSHBUTTON, out3 on F, bipolar (D65); speed on\n"
                "// A with GEN_SCALE_LOG, param_rho on B, drive on C, system on D, inject on E, by hand.",
    # det stays the port's four outputs (the comparison with the export), process gets owl_outputs
    "faust": [("process = chaos;\ndet = process;\n", "process = chaos;\ndet = chaos;\n")],
    "outputs": [dict(output=1, to="left"), dict(output=2, to="right"), dict(output=3, to="F", name="z>", bipolar=True),
                dict(output=4, to="PUSH")],
}
# offset-spline-random (2 in / 4 out): the inputs stay audio in (in1 the signal through the comb, in2 the external
# phase / clock of trigmode, as poisson-cloud's triggers, D51); out1 (the mix) on the left, the stepped walk (out4)
# on the right, the trigger (out2) on PUSH; the spline walk (out3, -1..1) on the output parameter F as (x + 1) / 2
# ("bipolar", D65; out1 carries it too with mode on, the default). trigmode and mode are switches tested for nonzero: stepped (D39).
# The export declares frequency without a range, so it clamps it to 0..1 Hz (its default 20 Hz out of reach):
# the "gen" edits give it the Faust port's 0.01..500 Hz (D47), and both routes a log taper (D4).
_OSR_FREQ = ("\tpi->name = \"frequency\";\n\tpi->paramtype = GENLIB_PARAMTYPE_FLOAT;\n"
             "\tpi->defaultvalue = self->m_frequency_12;\n\tpi->defaultref = 0;\n\tpi->hasinputminmax = false;\n"
             "\tpi->inputmin = 0;\n\tpi->inputmax = 1;\n\tpi->hasminmax = true;\n")
MODEL_FIXES["offset-spline-random"] = {
    "faust_note": ". By hand (adapted to 2 / 2, G1):\n"
                  "// the mix on the left, the stepped walk on the right, the trigger on the gate output PUSH, the\n"
                  "// spline walk on F as (x + 1) / 2 (owl_outputs, ../README.md, D65); trigmode and mode in two\n"
                  "// halves (menu2); frequency on A with [scale:log], range on B, amp on C, mode on D, trigmode on E.",
    "gen_note": "// Adapted to 2 / 2 (G1): out1 left, out4 right, out2 on PUSHBUTTON, out3 on F, bipolar (D65); trigmode\n"
                "// and mode in two halves, GEN_SCALE_INT, 2 (as menu2 on the Faust route); frequency on A with\n"
                "// GEN_SCALE_LOG, range on B, amp on C, mode on D, trigmode on E, by hand. offset_spline_random.cpp\n"
                "// is edited by hand: frequency has the Faust range 0.01..500 Hz instead of 0..1 (docs/decisions.md D47).",
    "faust": [("trigmode = hslider(\"trigmode\", 0, 0, 1, 1);\n",
               MENU2 + "trigmode = hslider(\"trigmode\", 0, 0, 1, 1) : menu2;\n"),
              ("mode = hslider(\"mode\", 1, 0, 1, 1);\n", "mode = hslider(\"mode\", 1, 0, 1, 1) : menu2;\n")],
    "gen": [("#include \"offset_spline_random.h\"\n",
             "#include \"offset_spline_random.h\"\n\n"
             "// owl-gen-patches: edited by hand (scripts/prepare-patch.py MODEL_FIXES; docs/decisions.md D47):\n"
             "// frequency is clamped to the Faust port's 0.01..500 Hz instead of 0..1.\n"),
            ("\t\tm_frequency_12 = (_value < 0 ? 0 : (_value > 1 ? 1 : _value));\n",
             "\t\tm_frequency_12 = (_value < ((t_sample)0.01) ? ((t_sample)0.01) : (_value > 500 ? 500 : _value));\n"),
            (_OSR_FREQ + "\tpi->outputmin = 0;\n\tpi->outputmax = 1;\n",
             _OSR_FREQ + "\tpi->outputmin = ((t_sample)0.01);\n\tpi->outputmax = 500;\n")],
    "outputs": [dict(output=1, to="left"), dict(output=4, to="right"), dict(output=3, to="F", name="spline>", bipolar=True),
                dict(output=2, to="PUSH")],
}
OUT_AUDIO = {"left": 0, "right": 1}
OUT_PARAMS = ("F", "G", "H")
OUT_BUTTONS = {"PUSH": "PUSHBUTTON", "B2": "BUTTON_B", "B6": "BUTTON_F"}
OWL_HOLD = 256  # samples a gate output's pulse is held on the Faust route: blocks up to 256 see it


def check_outputs(model, outs, n):
    for o in outs:
        if not (isinstance(o.get("output"), int) and 1 <= o["output"] <= n):
            sys.exit("prepare-patch: %s: output %r not one of the port's %d" % (model, o.get("output"), n))
        to = o.get("to")
        if to not in OUT_AUDIO and to not in OUT_PARAMS and to not in OUT_BUTTONS:
            sys.exit("prepare-patch: %s: output %d to %r" % (model, o["output"], to))
        if to in OUT_PARAMS and not o.get("name", "").endswith(">"):
            sys.exit("prepare-patch: %s: a parameter output needs a name ending with '>'" % model)
        if "bipolar" in o and (to not in OUT_PARAMS or not isinstance(o["bipolar"], bool)):
            sys.exit("prepare-patch: %s: \"bipolar\" is true or false, on a parameter output only" % model)
        if to in OUT_AUDIO and "name" in o or to in OUT_BUTTONS and not o.get("name", ">").endswith(">"):
            sys.exit("prepare-patch: %s: an audio output has no name, a gate output's ends with '>'" % model)
    names = [gate_name(o) for o in outs if o["to"] not in OUT_AUDIO]
    if len(set(names)) != len(names):
        sys.exit("prepare-patch: %s: two outputs named alike %s (give a gate output a \"name\")" % (model, names))


def gate_name(o):
    """The Faust bargraph name of a routed output: its "name", or gate<n>> for a gate output."""
    return o.get("name") or "gate%d>" % o["output"]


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
            if o.get("bipolar"):
                v = "(%s + 1) / 2" % v
            side.append('(%s : hbargraph("%s[OWL:%s]", 0, 1))' % (v, o["name"], o["to"]))
        else:
            side.append('(%s : owl_hold : hbargraph("%s[OWL:%s]", 0, 1))' % (x, gate_name(o), o["to"]))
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
            if o.get("bipolar"):
                per = (per or ", NULL") + ", true"
            lines.append('  {"%s", %d, GEN_OUTPUT_PARAMETER, PARAMETER_%s%s},' % (o["name"], i, o["to"], per))
        else:
            lines.append("  {NULL, %d, GEN_OUTPUT_BUTTON, %s}," % (i, OUT_BUTTONS[o["to"]]))
    return lines + ["};"]


WIDGET =re.compile(r'\b(hslider|vslider|nentry)\(\s*"([^"\[]*?)\s*((?:\[[^\]]*\]\s*)*)"')
# ufo (design-batch4, cycle 6; ufo-design, cycle 7). The port is an LFO whose frequency is audio in 1 and whose
# trigger is audio in 2, which an OWL cannot give it (G1: extra inputs become parameters). On both routes: a `freq`
# parameter (0.01 .. 1000 Hz, log taper, D4) and a `trig` parameter (0/1, compared > 0.5) replace the two inputs,
# which are read and ignored; out 1 and out 2 both carry the LFO. The trigger is also the first button on both
# routes (D68, issue ff2d6b1a): button("ButtonA [OWL:B1]") on the Faust route, the export parameter ButtonA, which
# GenPatch maps to BUTTON_A by its name, on the Gen route; the trigger is the larger of trig and the button. The four menus are stepped parameters on both routes (docs/decisions.md D39): menu6/menu2 on
# the Faust route (as D26), GEN_SCALE_INT 6 and 2 on the Gen route. The Gen export is edited by hand (the "gen"
# edits): the two new parameters, the second output, and every parameter clamped to the Faust range (the export
# declares none, so GenPatch mapped every knob to 0 .. 1 and could not step the menus).
_UFO_MENUS = (
    "// owl-gen-patches (G1): the frequency and the trigger are parameters (the OWL cannot feed them as\n"
    "// audio), and the trigger is also the first button (B1: the pushbutton, gate or trigger in A where a\n"
    "// device has one). The menus are chosen by int(x + 1), which a 12-bit OWL parameter (n/4096 of the\n"
    "// range) never takes to the last entry: they are stepped parameters (docs/decisions.md D39), in equal\n"
    "// segments of the knob's travel, and an integer stays itself (as pulsar-synth's menu4, D26).\n"
    "menu6(x) = min(5, floor(x * 6 / 5));\n"
    "menu2(x) = min(1, floor(x * 2));\n"
    "freq = hslider(\"freq [unit:Hz]\", 1, 0.01, 1000, 0.001);\n")
_UFO_PARAMS = [  # name, State member, Faust min, Faust max
    ("exp1", "m_exp1_2", "((t_sample)0.1)", "20"), ("exp2", "m_exp2_9", "((t_sample)0.1)", "20"),
    ("expc", "m_expc_3", "0", "4"), ("gain", "m_gain_6", "0", "10"), ("invert", "m_invert_8", "0", "1"),
    ("lfosel", "m_lfosel_1", "0", "5"), ("offset", "m_offset_7", "-100", "100"),
    ("oneshot", "m_oneshot_5", "0", "1"), ("shotnumbers", "m_shotnumbers_4", "0", "128"),
    ("unipolar", "m_unipolar_10", "0", "1")]
_UFO_NEW = [("freq", "m_freq_22", "((t_sample)0.01)", "1000"), ("trig", "m_trig_23", "0", "1")]


def _ufo_info(i, name, member, lo, hi):
    return ("\t// initialize parameter %d (\"%s\")\n\tpi = self->__commonstate.params + %d;\n" % (i, member, i)
            + "\tpi->name = \"%s\";\n\tpi->paramtype = GENLIB_PARAMTYPE_FLOAT;\n" % name
            + "\tpi->defaultvalue = self->%s;\n\tpi->defaultref = 0;\n\tpi->hasinputminmax = false;\n" % member
            + "\tpi->inputmin = 0;\n\tpi->inputmax = 1;\n\tpi->hasminmax = true;\n"
            + "\tpi->outputmin = %s;\n\tpi->outputmax = %s;\n\tpi->exp = 0;\n" % (lo, hi)
            + "\tpi->units = \"\";\t\t// no units defined\n")


def _ufo_set(name, member, lo, hi):
    return "\tinline void set_%s(t_param _value) {\n\t\t%s = (_value < %s ? %s : (_value > %s ? %s : _value));\n\t};\n" % (
        name, member, lo, lo, hi, hi)


MODEL_FIXES["ufo"] = {
    "faust_note": ". By hand: freq and trig as\n"
                  "// parameters instead of the audio inputs, trig also on button B1, out 1 and out 2 both the LFO\n"
                  "// (G1), the menus in equal segments of the knob (owl-gen-patches docs/decisions.md D39), and\n"
                  "// the ids by importance (D3).",
    "gen_note": "// freq on A (GEN_SCALE_LOG), lfosel on B, exp1 on C, exp2 on D, gain on E, expc, offset, oneshot,\n"
                "// shotnumbers, invert, unipolar, trig on AA..AG, by hand (docs/decisions.md D3). ufo.cpp is edited\n"
                "// by hand: freq and trig replace the audio inputs, out 2 repeats out 1, and every parameter has the\n"
                "// Faust range (G1); with it GEN_SCALE_INT steps lfosel in 6 and oneshot, invert, unipolar in 2,\n"
                "// as menu6 and menu2 on the Faust route (D39); the trigger is also the parameter ButtonA, which\n"
                "// GenPatch maps to BUTTON_A by its name (D68).",
    "faust": [
        ("lfosel = hslider(\"lfosel [style:menu{'cos':0;'triangle':1;'saw':2;'square':3;'random':4;'random smooth':5}]\", 0, 0, 5, 1);\n",
         _UFO_MENUS +
         "lfosel = hslider(\"lfosel [style:menu{'cos':0;'triangle':1;'saw':2;'square':3;'random':4;'random smooth':5}]\", 0, 0, 5, 1) : menu6;\n"),
        ("oneshot = hslider(\"oneshot [style:menu{'free':0;'one-shot':1}]\", 0, 0, 1, 1);\n",
         "oneshot = hslider(\"oneshot [style:menu{'free':0;'one-shot':1}]\", 0, 0, 1, 1) : menu2;\n"),
        ("invert = hslider(\"invert [style:menu{'off':0;'on':1}]\", 0, 0, 1, 1);\n",
         "invert = hslider(\"invert [style:menu{'off':0;'on':1}]\", 0, 0, 1, 1) : menu2;\n"),
        ("unipolar = hslider(\"unipolar [style:menu{'off':0;'on':1}]\", 0, 0, 1, 1);\n",
         "unipolar = hslider(\"unipolar [style:menu{'off':0;'on':1}]\", 0, 0, 1, 1) : menu2;\n"
         "trig = hslider(\"trig\", 0, 0, 1, 1);\n"
         "// owl-gen-patches (D68, issue a13e3dbd): the button has the Gen route's name, ButtonA\n"
         "trigger = max(trig, button(\"ButtonA [OWL:B1]\"));\n"),
        ("lfo(nz, f, trig) = u.ufo(f, trig, lfosel, exp1, expc, exp2, oneshot, shotnumbers, gain, offset, invert, unipolar, nz);\n"
         "\n"
         "process(f, trig) = lfo(g.noises(1, 0), f, trig);\n"
         "// the port with its noise as an input, for scripts/test_gen.py: in1, in2, noise\n"
         "det(f, trig, nz) = lfo(nz, f, trig);\n",
         "lfo(nz) = u.ufo(freq, trigger, lfosel, exp1, expc, exp2, oneshot, shotnumbers, gain, offset, invert, unipolar, nz);\n"
         "\n"
         "// owl-gen-patches (G1): audio in 1 and 2 are not used; out 1 and out 2 both carry the LFO\n"
         "process = !, ! : (lfo(g.noises(1, 0)) <: _, _);\n"
         "// the program with its noise as an input, for tools/native-render: in1, in2 (not used), noise\n"
         "det = !, !, _ : (lfo <: _, _);\n"),
    ],
    "gen": [
        ("#include \"ufo.h\"\n",
         "#include \"ufo.h\"\n\n"
         "// owl-gen-patches: edited by hand (scripts/prepare-patch.py MODEL_FIXES; G1, docs/decisions.md D39):\n"
         "// the parameters freq and trig replace the audio inputs (no longer read), out 2 repeats out 1, and\n"
         "// every parameter is clamped to the range of the Faust port instead of 0 .. 1. D68: the trigger (in2)\n"
         "// is the larger of trig and the parameter ButtonA, which GenPatch maps to BUTTON_A by its name.\n"),
        ("\tt_sample m_exp2_9;\n", "\tt_sample m_exp2_9;\n\tt_sample m_freq_22;\n\tt_sample m_trig_23;\n"),
        ("\t\tm_unipolar_10 = ((int)0);\n", "\t\tm_unipolar_10 = ((int)0);\n\t\tm_freq_22 = ((int)1);\n\t\tm_trig_23 = ((int)0);\n"),
        ("\t\tt_sample * __out1 = __outs[0];\n", "\t\tt_sample * __out1 = __outs[0];\n\t\tt_sample * __out2 = __outs[1];\n"),
        ("(__out1 == 0) )) {", "(__out1 == 0) || (__out2 == 0) )) {"),
        ("\t\t\tconst t_sample in1 = (*(__in1++));\n\t\t\tconst t_sample in2 = (*(__in2++));\n",
         "\t\t\tconst t_sample in1 = m_freq_22;\n"
         "\t\t\tconst t_sample in2 = ((m_trig_23 > m_ButtonA_24) ? m_trig_23 : m_ButtonA_24);\n"),
        ("\t\t\t(*(__out1++)) = out1;\n", "\t\t\t(*(__out1++)) = out1;\n\t\t\t(*(__out2++)) = out1;\n"),
        ("int gen_kernel_numouts = 1;\n", "int gen_kernel_numouts = 2;\n"),
        ("int num_params() { return 10; }\n", "int num_params() { return 12; }\n"),
        ("const char *gen_kernel_outnames[] = { \"bipolar\" };\n",
         "const char *gen_kernel_outnames[] = { \"bipolar\", \"bipolar\" };\n"),
        ("\t\tcase 9: self->set_unipolar(value); break;\n",
         "\t\tcase 9: self->set_unipolar(value); break;\n\t\tcase 10: self->set_freq(value); break;\n"
         "\t\tcase 11: self->set_trig(value); break;\n"),
        ("\t\tcase 9: *value = self->m_unipolar_10; break;\n",
         "\t\tcase 9: *value = self->m_unipolar_10; break;\n\t\tcase 10: *value = self->m_freq_22; break;\n"
         "\t\tcase 11: *value = self->m_trig_23; break;\n"),
        ("genlib_sysmem_newptr(10 * sizeof(ParamInfo));\n\tself->__commonstate.numparams = 10;\n",
         "genlib_sysmem_newptr(12 * sizeof(ParamInfo));\n\tself->__commonstate.numparams = 12;\n"),
        (_ufo_info(9, "unipolar", "m_unipolar_10", "0", "1") + "\t\n\treturn self;\n",
         _ufo_info(9, "unipolar", "m_unipolar_10", "0", "1")
         + "".join(_ufo_info(10 + i, *p) for i, p in enumerate(_UFO_NEW)) + "\t\n\treturn self;\n"),
        (_ufo_set("unipolar", "m_unipolar_10", "0", "1"),
         _ufo_set("unipolar", "m_unipolar_10", "0", "1") + "".join(_ufo_set(*p) for p in _UFO_NEW)),
    ] + [(_ufo_set(n, m, "0", "1"), _ufo_set(n, m, lo, hi)) for n, m, lo, hi in _UFO_PARAMS]
      + [(_ufo_info(i, n, m, "0", "1"), _ufo_info(i, n, m, lo, hi)) for i, (n, m, lo, hi) in enumerate(_UFO_PARAMS)]
      + gen_button_edits(12, "\tinline void set_lfosel(t_param _value) {\n", "\tt_sample m_trig_23;\n",
                         "\t\tcase 11: self->set_trig(value); break;\n",
                         "\t\tcase 11: *value = self->m_trig_23; break;\n", [("ButtonA", "m_ButtonA_24")]),
    "buttons": [dict(name="ButtonA", owl="B1")],
}
# ufo-core (adapted-batch3, cycle 9): ufo flattened for RNBO, 12 in / 1 out, the same program and State as ufo.
# Adapted as ufo (D46, D47) and ufo-core-simple (D63): its frequency (in1) and trigger (in12) become the parameters
# freq (0.01..1000 Hz, log) and trig (0/1, also button B1, D73); in2..in11, added to the ten
# parameters, are 0 (the knobs give the whole ranges); out 2 repeats out 1; the four menus stepped (D39). The export
# is edited as ufo's and ufo-core-simple's: the two parameters, no input read (GenPatch gives 2 input buffers, the
# export dereferenced 12), the second output, the Faust ranges; gen_kernel_numins stays 12 (tools/native-render).
# D68 (issue a13e3dbd): the trigger is also button B1 on both routes, as bernoulli-gate's and poisson-cloud's:
# button("ButtonA [OWL:B1]") on the Faust route, the export parameter ButtonA (GenPatch maps it to BUTTON_A by
# its name) on the Gen route; in12 is the larger of trig and the button. ufo's edits do the same (issue ff2d6b1a).
_UC_INS = "".join("\t\tconst t_sample * __in%d = __ins[%d];\n" % (i + 1, i) for i in range(12))
MODEL_FIXES["ufo-core"] = {
    "faust_note": ". By hand: freq and trig as\n"
                  "// parameters instead of audio in 1 and 12, trig also on button B1, in 2..11 (added to the ten\n"
                  "// parameters) not used, out 1 and out 2 both the LFO (G1, owl-gen-patches docs/decisions.md D46),\n"
                  "// the menus in equal segments of the knob (D39), the ids of ufo (D3).",
    "gen_note": "// freq on A (GEN_SCALE_LOG), lfosel on B, exp1 on C, exp2 on D, gain on E, expc, offset, oneshot,\n"
                "// shotnumbers, invert, unipolar, trig on AA..AG, by hand, as ufo (docs/decisions.md D3). ufo_core.cpp\n"
                "// is edited by hand: freq and trig replace audio in 1 and 12, in 2..11 are 0, out 2 repeats out 1,\n"
                "// and every parameter has the Faust range (G1, D46, D47); with it GEN_SCALE_INT steps lfosel in 6\n"
                "// and oneshot, invert, unipolar in 2, as menu6 and menu2 on the Faust route (D39); in12 is also the\n"
                "// parameter ButtonA, which GenPatch maps to BUTTON_A by its name (D68).",
    "faust": MODEL_FIXES["ufo"]["faust"][:4] + [
        ("lfo(nz, f, i2, i3, i4, i5, i6, i7, i8, i9, i10, i11, trig) =\n"
         "    u.ufo(f, trig, i2 + lfosel, exp1 + i3, i4 + expc, i5 + exp2, i6 + oneshot, i7 + shotnumbers,\n"
         "          i8 + gain, i9 + offset, i10 + invert, i11 + unipolar, nz);\n"
         "\n"
         "process = lfo(g.noises(1, 0));\n"
         "// the port with its noise as an input, for scripts/test_gen.py: in1..in12, noise\n"
         "det(f, i2, i3, i4, i5, i6, i7, i8, i9, i10, i11, trig, nz) = lfo(nz, f, i2, i3, i4, i5, i6, i7, i8, i9, i10, i11, trig);\n",
         "lfo(nz) = u.ufo(freq, trigger, lfosel, exp1, expc, exp2, oneshot, shotnumbers, gain, offset, invert, unipolar, nz);\n"
         "\n"
         "// owl-gen-patches (G1): audio in 1 and 2 are not used; out 1 and out 2 both carry the LFO\n"
         "process = !, ! : (lfo(g.noises(1, 0)) <: _, _);\n"
         "// the program with the port's 12 inputs (not used) and its noise as an input, for tools/native-render\n"
         "det = par(i, 12, !), _ : (lfo <: _, _);\n"),
    ],
    "gen": [
        ("#include \"ufo_core.h\"\n",
         "#include \"ufo_core.h\"\n\n"
         "// owl-gen-patches: edited by hand (scripts/prepare-patch.py MODEL_FIXES; G1, docs/decisions.md D46, D47):\n"
         "// the parameters freq and trig replace audio in 1 and 12, in 2..11 are 0 (no input is read), out 2\n"
         "// repeats out 1, and every parameter is clamped to the range of the Faust port instead of 0 .. 1. D68:\n"
         "// in12 is the larger of trig and the parameter ButtonA, which GenPatch maps to BUTTON_A by its name.\n"),
        ("\tt_sample m_exp2_9;\n", "\tt_sample m_exp2_9;\n\tt_sample m_freq_22;\n\tt_sample m_trig_23;\n"),
        ("\t\tm_unipolar_10 = ((int)0);\n", "\t\tm_unipolar_10 = ((int)0);\n\t\tm_freq_22 = ((int)1);\n\t\tm_trig_23 = ((int)0);\n"),
        (_UC_INS + "\t\tt_sample * __out1 = __outs[0];\n",
         "\t\tt_sample * __out1 = __outs[0];\n\t\tt_sample * __out2 = __outs[1];\n"),
        ("( (__in1 == 0) || (__in2 == 0) || (__in3 == 0) || (__in4 == 0) || (__in5 == 0) || (__in6 == 0) || "
         "(__in7 == 0) || (__in8 == 0) || (__in9 == 0) || (__in10 == 0) || (__in11 == 0) || (__in12 == 0) || (__out1 == 0) )",
         "( (__out1 == 0) || (__out2 == 0) )"),
        ("".join("\t\t\tconst t_sample in%d = (*(__in%d++));\n" % (i, i) for i in range(1, 13)),
         "\t\t\tconst t_sample in1 = m_freq_22;\n"
         + "".join("\t\t\tconst t_sample in%d = 0;\n" % i for i in range(2, 12))
         + "\t\t\tconst t_sample in12 = ((m_trig_23 > m_ButtonA_24) ? m_trig_23 : m_ButtonA_24);\n"),
    ] + MODEL_FIXES["ufo"]["gen"][6:],  # with ufo's ButtonA (D68)
    "buttons": [dict(name="ButtonA", owl="B1")],
}
# ufo-core-simple (adapted-batch2, cycle 8): ufo's phase core, 6 in / 1 out. As ufo (D46): its frequency (in1) and
# trigger (in6) become the parameters freq (0.01..1000 Hz, log) and trig (0/1, also button B1, D68),
# and in2..in5, which add to exp1, expc, oneshot and shotnumbers, are 0 (the knobs give the whole ranges); out 2
# repeats out 1. oneshot is stepped (D39: int(oneshot + 1) >= 2 needs exactly 1). The export is edited as ufo's: the
# two parameters, no input read (GenPatch gives a patch 2 input buffers, the export dereferenced 6), the second
# output, and every parameter clamped to the Faust range instead of 0..1 (D47). gen_kernel_numins stays 6, the
# export's interface for tools/native-render (faust-gen-patches' model metadata).
_UCS_PARAMS = [("exp1", "m_exp1_1", "((t_sample)0.1)", "20"), ("expc", "m_expc_2", "0", "4"),
               ("oneshot", "m_oneshot_4", "0", "1"), ("shotnumbers", "m_shotnumbers_3", "0", "128")]
_UCS_NEW = [("freq", "m_freq_7", "((t_sample)0.01)", "1000"), ("trig", "m_trig_8", "0", "1")]
_UCS_INS = "".join("\t\tconst t_sample * __in%d = __ins[%d];\n" % (i + 1, i) for i in range(6))
MODEL_FIXES["ufo-core-simple"] = {
    "faust_note": ". By hand: freq and trig as\n"
                  "// parameters instead of audio in 1 and 6, trig also on button B1, in 2..5 (added to exp1, expc,\n"
                  "// oneshot, shotnumbers) not used, out 1 and out 2 both the phase (G1, owl-gen-patches\n"
                  "// docs/decisions.md D46), oneshot in two halves (menu2, D39), the ids by importance (D3).",
    "gen_note": "// freq on A (GEN_SCALE_LOG), exp1 on B, expc on C, shotnumbers on D, oneshot on E (GEN_SCALE_INT, 2,\n"
                "// as menu2 on the Faust route), trig on AA, by hand (docs/decisions.md D3, D39). ufo_core_simple.cpp\n"
                "// is edited by hand: freq and trig replace audio in 1 and 6, in 2..5 are 0, out 2 repeats out 1,\n"
                "// and every parameter has the Faust range (G1, D46, D47); in6 is also the parameter ButtonA, which\n"
                "// GenPatch maps to BUTTON_A by its name (D68).",
    "faust": [
        ("shotnumbers = hslider(\"shotnumbers\", 1, 0, 128, 0.01);\n",
         "shotnumbers = hslider(\"shotnumbers\", 1, 0, 128, 0.01);\n"
         "// owl-gen-patches (G1, D46): the frequency and the trigger are parameters (the OWL cannot feed them as\n"
         "// audio), the trigger also the first button (B1: the pushbutton, gate or trigger in A where a device\n"
         "// has one); inlets 2..5, added to exp1, expc, oneshot and shotnumbers, are not used.\n"
         "freq = hslider(\"freq [unit:Hz]\", 1, 0.01, 1000, 0.001);\n"
         "trig = hslider(\"trig\", 0, 0, 1, 1);\n"
         "// owl-gen-patches (D68, issue a13e3dbd): the button has the Gen route's name, ButtonA\n"
         "trigger = max(trig, button(\"ButtonA [OWL:B1]\"));\n"),
        ("oneshot = hslider(\"oneshot [style:menu{'free':0;'one-shot':1}]\", 0, 0, 1, 1);\n",
         MENU2 + "oneshot = hslider(\"oneshot [style:menu{'free':0;'one-shot':1}]\", 0, 0, 1, 1) : menu2;\n"),
        ("process(f, i2, i3, i4, i5, trig) = u.core(f, trig, exp1 + i2, i3 + expc, i4 + oneshot, i5 + shotnumbers);\n"
         "// no noise: det is the process\n"
         "det = process;\n",
         "core = u.core(freq, trigger, exp1, expc, oneshot, shotnumbers);\n"
         "// owl-gen-patches (G1): audio in 1 and 2 are not used; out 1 and out 2 both carry the phase\n"
         "process = !, ! : (core <: _, _);\n"
         "// the program with the port's 6 inputs (not used), for tools/native-render\n"
         "det = !, !, !, !, !, ! : (core <: _, _);\n"),
    ],
    "gen": [
        ("#include \"ufo_core_simple.h\"\n",
         "#include \"ufo_core_simple.h\"\n\n"
         "// owl-gen-patches: edited by hand (scripts/prepare-patch.py MODEL_FIXES; G1, docs/decisions.md D46, D47):\n"
         "// the parameters freq and trig replace audio in 1 and 6, in 2..5 are 0 (no input is read), out 2\n"
         "// repeats out 1, and every parameter is clamped to the range of the Faust port instead of 0 .. 1. D68:\n"
         "// in6 is the larger of trig and the parameter ButtonA, which GenPatch maps to BUTTON_A by its name.\n"),
        ("\tt_sample m_expc_2;\n", "\tt_sample m_expc_2;\n\tt_sample m_freq_7;\n\tt_sample m_trig_8;\n"),
        ("\t\tm_oneshot_4 = ((int)0);\n", "\t\tm_oneshot_4 = ((int)0);\n\t\tm_freq_7 = ((int)1);\n\t\tm_trig_8 = ((int)0);\n"),
        (_UCS_INS + "\t\tt_sample * __out1 = __outs[0];\n",
         "\t\tt_sample * __out1 = __outs[0];\n\t\tt_sample * __out2 = __outs[1];\n"),
        ("( (__in1 == 0) || (__in2 == 0) || (__in3 == 0) || (__in4 == 0) || (__in5 == 0) || (__in6 == 0) || (__out1 == 0) )",
         "( (__out1 == 0) || (__out2 == 0) )"),
        ("".join("\t\t\tconst t_sample in%d = (*(__in%d++));\n" % (i, i) for i in range(1, 7)),
         "\t\t\tconst t_sample in1 = m_freq_7;\n"
         + "".join("\t\t\tconst t_sample in%d = 0;\n" % i for i in range(2, 6))
         + "\t\t\tconst t_sample in6 = ((m_trig_8 > m_ButtonA_9) ? m_trig_8 : m_ButtonA_9);\n"),
        ("\t\t\t(*(__out1++)) = out1;\n", "\t\t\t(*(__out1++)) = out1;\n\t\t\t(*(__out2++)) = out1;\n"),
        ("int gen_kernel_numouts = 1;\n", "int gen_kernel_numouts = 2;\n"),
        ("int num_params() { return 4; }\n", "int num_params() { return 6; }\n"),
        ("const char *gen_kernel_outnames[] = { \"out1\" };\n", "const char *gen_kernel_outnames[] = { \"out1\", \"out1\" };\n"),
        ("\t\tcase 3: self->set_shotnumbers(value); break;\n",
         "\t\tcase 3: self->set_shotnumbers(value); break;\n\t\tcase 4: self->set_freq(value); break;\n"
         "\t\tcase 5: self->set_trig(value); break;\n"),
        ("\t\tcase 3: *value = self->m_shotnumbers_3; break;\n",
         "\t\tcase 3: *value = self->m_shotnumbers_3; break;\n\t\tcase 4: *value = self->m_freq_7; break;\n"
         "\t\tcase 5: *value = self->m_trig_8; break;\n"),
        ("genlib_sysmem_newptr(4 * sizeof(ParamInfo));\n\tself->__commonstate.numparams = 4;\n",
         "genlib_sysmem_newptr(6 * sizeof(ParamInfo));\n\tself->__commonstate.numparams = 6;\n"),
        (_ufo_info(3, "shotnumbers", "m_shotnumbers_3", "0", "1") + "\t\n\treturn self;\n",
         _ufo_info(3, "shotnumbers", "m_shotnumbers_3", "0", "1")
         + "".join(_ufo_info(4 + i, *p) for i, p in enumerate(_UCS_NEW)) + "\t\n\treturn self;\n"),
        (_ufo_set("oneshot", "m_oneshot_4", "0", "1"),
         _ufo_set("oneshot", "m_oneshot_4", "0", "1") + "".join(_ufo_set(*p) for p in _UCS_NEW)),
    ] + [(_ufo_set(n, m, "0", "1"), _ufo_set(n, m, lo, hi)) for n, m, lo, hi in _UCS_PARAMS]
      + [(_ufo_info(i, n, m, "0", "1"), _ufo_info(i, n, m, lo, hi)) for i, (n, m, lo, hi) in enumerate(_UCS_PARAMS)]
      + gen_button_edits(6, "\tinline void set_exp1(t_param _value) {\n", "\tt_sample m_trig_8;\n",
                         "\t\tcase 5: self->set_trig(value); break;\n",
                         "\t\tcase 5: *value = self->m_trig_8; break;\n", [("ButtonA", "m_ButtonA_9")]),
    "buttons": [dict(name="ButtonA", owl="B1")],
}
# PH4 batch 3 (adapted-batch3, cycle 9). delays-delays (2 in / 20 out): a 32-tap delay whose stereo mode puts its
# sums on out1, out2 and whose 16-channel mode (mc_mode) pans each tap on a ring of out1..out16. Mixed down to 2:
# the odd ring outputs on the left, the even ones on the right (in stereo mode out3..out16 are 0, so left and right
# are the port's out1 and out2; in 16-channel mode neighbouring ring positions alternate sides). The tap hit pulse
# (out18) on PUSH, the input onset trigger (out17) on B2 and B6, the last hit tap's amplitude (out20) on F; the
# index of that tap (out19, 0..31) is not routed (an output parameter is 0..1). clear (tested > 0) and f_direction
# (compared with 0, 1, 2) are stepped (D39); mc_mode is a crossfade of the two modes, left continuous. Log tapers
# on f_start and f_end (20..16000 Hz, D4). Both routes: the three delay lines are 1500000 samples (31 s) in the
# port, 24 MB on the Gen route and as much on the Faust route, over every OWL's heap; the taps read at most
# 5000 ms + 250 ms (the spread) back, 252000 samples at 48 kHz, so 262143 (a 262144-sample ring) is the same
# output in 1 MB a line. The Gen export is edited (D47): buf_taps, which Max 9.2.1 reads without declaring it
# (the export does not compile), is the content the patch loads (the Faust port's constants, read from
# faust-gen-patches' ref/buffers), the shorter lines, and the Faust ranges (the export clamps every Param to 0..1).
_DD_RANGES = [  # name, State member, parameter index, Faust min, Faust max (the others are 0..1 on both routes)
    ("f_direction", "m_f_direction_4", 2, "0", "3"), ("f_end", "m_f_end_5", 3, "20", "16000"),
    ("f_mix", "m_f_mix_2", 4, "0", "100"), ("f_start", "m_f_start_6", 5, "20", "16000"),
    ("f_type", "m_f_type_7", 6, "0", "2"), ("feedback", "m_feedback_3", 7, "0", "100"),
    ("gain", "m_gain_13", 9, "0", "5"), ("res", "m_res_1", 16, "0", "100"), ("spread", "m_spread_12", 19, "-100", "100")]


def _dd_taps():
    """buf_taps as the delays-delays patch loads it, from faust-gen-patches' ref/buffers (32 frames: ms, amp)."""
    if not have_vendor():  # MODEL_FIXES is built on import; prepare() stops before it is used
        return ""
    rows = [l.split() for l in open(os.path.join(VENDOR, "ref", "buffers", "delays_delays.buf_taps.txt"))
            if l.strip() and not l.startswith("#")]
    return "".join("\t{%sf, %sf},\n" % (t, a) for t, a in rows)


_DD_MENUS = (MENU2 + "// f_direction in four equal segments of the knob's travel (D39), as pulsar-synth's menu4 (D26).\n"
             "menu4(x) = min(3, floor(x * 4 / 3));\n")


def _dd_region(path, start, end, digest):
    """The vendored text from `start` through `end` (a file of faust-gen-patches 5600be9), checked against its
    sha256 (the first 16 hex digits), so that the lite rewrite below replaces exactly the code it was written for."""
    import hashlib
    if not have_vendor():  # MODEL_FIXES is built on import; prepare() stops before it is used
        return start
    text = open(os.path.join(VENDOR, path)).read()
    a = text.index(start)
    b = text.index(end, a) + len(end)
    got = hashlib.sha256(text[a:b].encode()).hexdigest()[:16]
    if got != digest:
        sys.exit("prepare-patch: delays-delays: %s changed between %r and %r (sha256 %s, not %s)"
                 % (path, start, end, got, digest))
    return text[a:b]


# The lighter adaptation (backlog a653ddb0, task delays-lite, cycle 13): the port as ported (D70) costs about
# 1100 ns a sample on the host, 1.5 to 6 times a Genius. Profiled on the host (Faust route, -O3 -ffast-math):
# the 16 x 32 ring scatter (mcbank) was 38% of it, the 64 ladders 31% (their tanh 8%), the 32 hit reads 6%,
# the 32 exp under 2%; the cost goes with the taps. The rewrite keeps every parameter, id, input and output
# (params.json, docs/mappings.md unchanged) and the character: a multi-tap echo on buf_taps's curve and window,
# each tap filtered with its own cutoff on the sweep, the saturated feedback, the ducking, the onset and the
# tap hits; 16-channel mode folded to stereo as before. What changes (DESIGN.md, Adaptations):
#   - 8 taps of the 32 (0, 4, 9, 13, 18, 22, 27, 31: the curve re-sampled), each with its tap's time,
#     amplitude, cutoff position, spread offset and ring position in the 32, the tap sums times 2 (sqrt(32 / 8):
#     the wet level and the feedback at the 32 taps' power);
#   - one ladder a tap, on the tap's mono (the mean of its L and R reads), f_mix's share of it on both sides;
#     the shape (f_type) and f_mix as five weights a frame;
#   - the cutoffs once a block from the parameters (each tap's coefficient smoothed, not f_start and f_end),
#     the dry/wet gains (cos, sin) once a block and smoothed, pow(b, 1.5) as b * sqrt(b);
#   - the ring folded to stereo per tap (its share of the even ring outputs on the left, the odd ones on the
#     right; the positions once a block, each tap's share smoothed), one saturation and DC blocker a side;
#   - tanh as the [3/2] Pade approximant clamped at +-3 (otanh, within 0.024);
#   - the tap times constant (the glide is the identity with a constant buf_taps: c_ms = t_target from the
#     first frame), and the reads in exact arithmetic (no float32 ring position: the routes agree closely);
#   - the onset line carries ws's rising edges, so a tap's hit is what it reads (the same hits).
_DD_LITE_FAUST = r"""// owl-gen-patches (backlog a653ddb0): the lighter adaptation, so that the model plays on an OWL: eight of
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
"""

# The Gen route alike: the export's perform() body from its parameters' clamps to its return, written by hand
# as the Faust core above (the same arithmetic in the same order, in the export's State).
_DD_LITE_GEN_HELPERS = r"""
// owl-gen-patches (backlog a653ddb0): the lighter adaptation, as the Faust route (../faust/delays-delays.dsp,
// core): the 8 taps of the 32 it keeps, tanh as the [3/2] Pade approximant, the delay reads in exact
// arithmetic, the ring position's share of the even outputs.
static const int owl_taps[8] = {0, 4, 9, 13, 18, 22, 27, 31};
static inline t_sample owl_tanh(t_sample x) {
	t_sample y = (x > t_sample(-3)) ? x : t_sample(-3);
	y = (y < t_sample(3)) ? y : t_sample(3);
	return y * (t_sample(27) + y * y) / (t_sample(27) + t_sample(9) * (y * y));
}
static inline bool owl_even(t_sample x) { return (int(x) % 2) == 0; }
static inline t_sample owl_wrap15(t_sample x) { return x - t_sample(15) * floor(x * t_sample(1.0 / 15)); }
static inline t_sample owl_wl(t_sample off, t_sample spr, int j) {
	t_sample step = (spr < 0) ? (t_sample(0.4838709677419355) + (spr * t_sample(0.01)) * 2)
	                          : (t_sample(0.4838709677419355) * (1 + spr * t_sample(0.01)));
	t_sample pos = owl_wrap15((off * 15) + (j * step));
	t_sample idx = floor(pos);
	t_sample fr = pos - idx;
	t_sample idx2 = (idx >= 14) ? t_sample(0) : (idx + 1);
	return (owl_even(idx) ? (1 - fr) : t_sample(0)) + (owl_even(idx2) ? fr : t_sample(0));
}
// genlib's Delay read_linear, read_step: the index and the fraction from the delay d (1 .. 262142)
static inline t_sample owl_read_linear(const Delay &dl, t_sample d) {
	t_sample c = (d > t_sample(1)) ? d : t_sample(1);
	c = (c < t_sample(262142)) ? c : t_sample(262142);
	long n = long(c);
	t_sample f = c - t_sample(n);
	long r = dl.reader + dl.size;
	return dl.memory[(r - n) & dl.wrap] * (1 - f) + dl.memory[(r - n - 1) & dl.wrap] * f;
}
static inline t_sample owl_read_step(const Delay &dl, t_sample d) {
	t_sample c = (d - t_sample(0.5) > t_sample(1)) ? (d - t_sample(0.5)) : t_sample(1);
	c = (c < t_sample(262142)) ? c : t_sample(262142);
	return dl.memory[(dl.reader + dl.size - long(ceil(c))) & dl.wrap];
}
static inline t_sample owl_fcut(t_sample fmin, t_sample fmax, t_sample m, t_sample sr) {
	return (fmin * exp(m * log(fmax / fmin)) * 2) / sr;
}
"""

_DD_LITE_GEN_MEMBERS = r"""	// owl-gen-patches (the lighter adaptation): each kept tap's smoothed cutoff coefficient, ladder state and
	// left share of the ring, the smoothed dry and wet gains, the onset line's last value, the right ring's
	// DC blocker
	t_sample m_owl_fc[8];
	t_sample m_owl_lad[8][4];
	t_sample m_owl_wl[8];
	t_sample m_owl_dry, m_owl_wet;
	int m_owl_ws;
	DCBlock m_owl_dcblock_R;
"""

_DD_LITE_GEN_RESET = r"""		for (int i = 0; i < 8; i++) {
			int j = owl_taps[i];
			m_owl_fc[i] = owl_fcut(800, 16000, 1 - j * ((t_sample)0.032258064516129031), samplerate);
			m_owl_wl[i] = owl_wl(0, 0, j);
			for (int k = 0; k < 4; k++) m_owl_lad[i][k] = 0;
		}
		m_owl_dry = 1;
		m_owl_wet = 0;
		m_owl_ws = 0;
		m_owl_dcblock_R.reset();
"""

_DD_LITE_GEN_PERFORM = r"""		// owl-gen-patches: the lighter adaptation (backlog a653ddb0), as the Faust route's core
		const t_sample msr = (samplerate * 0.001);
		t_sample v_45 = (m_f_mix_2 * ((t_sample)0.01));
		t_sample fmx_t = ((v_45 <= ((int)0)) ? ((int)0) : ((v_45 >= ((int)1)) ? ((int)1) : v_45));
		t_sample ftype_t = ((m_f_type_7 <= ((int)0)) ? ((int)0) : ((m_f_type_7 >= ((int)2)) ? ((int)2) : m_f_type_7));
		t_sample gn_t = ((m_gain_13 <= ((int)0)) ? ((int)0) : ((m_gain_13 >= ((int)5)) ? ((int)5) : m_gain_13));
		t_sample mix_c = ((m_mix_15 <= ((int)0)) ? ((int)0) : ((m_mix_15 >= ((int)1)) ? ((int)1) : m_mix_15));
		t_sample fs_c = ((m_f_start_6 <= ((int)20)) ? ((int)20) : ((m_f_start_6 >= ((int)16000)) ? ((int)16000) : m_f_start_6));
		t_sample fe_c = ((m_f_end_5 <= ((int)20)) ? ((int)20) : ((m_f_end_5 >= ((int)16000)) ? ((int)16000) : m_f_end_5));
		t_sample v_46 = (m_res_1 * ((t_sample)0.01));
		t_sample res_t = (((t_sample)0.59999999999999998) + (((v_46 <= ((int)0)) ? ((int)0) : ((v_46 >= ((int)1)) ? ((int)1) : v_46)) * ((t_sample)0.38)));
		t_sample v_47 = (m_feedback_3 * ((t_sample)0.01));
		t_sample fb_amt = (safepow(((v_47 <= ((int)0)) ? ((int)0) : ((v_47 >= ((int)1)) ? ((int)1) : v_47)), ((t_sample)1.2)) * ((t_sample)0.75));
		int mute = ((m_clear_8 > ((int)0)) ? ((int)0) : ((int)1));
		t_sample angle = (mix_c * ((t_sample)1.57079632679));
		t_sample dry_t = cos(angle);
		t_sample wet_t = sin(angle);
		// the cutoffs and the ring's left shares, once a block
		t_sample f_min = ((fe_c < fs_c) ? fe_c : fs_c);
		t_sample f_max = ((fs_c < fe_c) ? fe_c : fs_c);
		t_sample fc_t[8], wl_t[8];
		for (int i = 0; i < 8; i++) {
			int j = owl_taps[i];
			t_sample t_amp = owl_buf_taps_frames[j][1];
			t_sample mod = (m_f_direction_4 == ((int)0)) ? (((int)1) - (j * ((t_sample)0.032258064516129031)))
				: ((m_f_direction_4 == ((int)1)) ? (j * ((t_sample)0.032258064516129031))
				: ((m_f_direction_4 == ((int)2)) ? fract((sin((j * ((t_sample)12.98))) * ((int)43758))) : t_amp));
			fc_t[i] = owl_fcut(f_min, f_max, mod, samplerate);
			wl_t[i] = owl_wl(m_offset_11, m_spread_12, j);
		}
		// the main sample loop;
		while ((__n--)) {
			const t_sample in1 = (*(__in1++));
			const t_sample in2 = (*(__in2++));
			t_sample in1_c = __m_dcblock_39(in1);
			t_sample in2_c = __m_dcblock_40(in2);
			t_sample in_abs = ((fabs(in1_c) + fabs(in2_c)) * ((t_sample)0.5));
			if ((((in_abs > ((t_sample)0.0050000000000000001)) && (m_prev_in_30 == ((int)0))) && (m_trig_timer_16 == ((int)0)))) {
				m_trig_timer_16 = ((int)4800);

			};
			int ui_master_trig = (m_trig_timer_16 > ((int)0));
			t_sample maxb_41 = (m_trig_timer_16 - ((int)1));
			m_trig_timer_16 = ((((int)0) < maxb_41) ? maxb_41 : ((int)0));
			m_prev_in_30 = (in_abs > ((t_sample)0.0050000000000000001));
			int cond_42 = (in_abs > m_env_fol_29);
			t_sample tmp_switch_1013 = (cond_42 ? ((t_sample)0.20000000000000001) : ((t_sample)0.00080000000000000004));
			m_env_fol_29 = (m_env_fol_29 + (tmp_switch_1013 * (in_abs - m_env_fol_29)));
			t_sample v_43 = (m_env_fol_29 * ((int)5));
			t_sample b_env = ((v_43 <= ((int)0)) ? ((int)0) : ((v_43 >= ((int)1)) ? ((int)1) : v_43));
			t_sample duck = (((int)1) + (m_ducking_10 * ((((int)1) - ((b_env * sqrt(b_env)) * ((t_sample)0.94999999999999996))) - ((int)1))));
			m_s_f_mx_27 = (m_s_f_mx_27 + (((t_sample)0.050000000000000003) * (fmx_t - m_s_f_mx_27)));
			m_s_f_type_26 = (m_s_f_type_26 + (((t_sample)0.050000000000000003) * (ftype_t - m_s_f_type_26)));
			m_s_spr_24 = (m_s_spr_24 + (((t_sample)0.10000000000000001) * (m_spread_12 - m_s_spr_24)));
			m_s_gn_23 = (m_s_gn_23 + (((t_sample)0.10000000000000001) * (gn_t - m_s_gn_23)));
			m_s_mode_28 = (m_s_mode_28 + (((t_sample)0.10000000000000001) * (m_mc_mode_14 - m_s_mode_28)));
			m_s_res_19 = (m_s_res_19 + (((t_sample)0.050000000000000003) * (res_t - m_s_res_19)));
			m_owl_dry = (m_owl_dry + (((t_sample)0.10000000000000001) * (dry_t - m_owl_dry)));
			m_owl_wet = (m_owl_wet + (((t_sample)0.10000000000000001) * (wet_t - m_owl_wet)));
			t_sample k_res = (((int)4) * m_s_res_19);
			int ws = (ui_master_trig * mute);
			int wse = (ws && (m_owl_ws == 0));
			m_owl_ws = ws;
			// f_type's morph and f_mix as the weights of x, l1 .. l4
			t_sample ft = m_s_f_type_26;
			t_sample u = (((ft - 1) <= ((int)0)) ? ((int)0) : (((ft - 1) >= ((int)1)) ? ((int)1) : (ft - 1)));
			t_sample a0, a1, a2, a3, a4;
			if (ft < ((int)1)) {
				a0 = ft; a1 = ft * -4; a2 = ft * 6; a3 = ft * -4; a4 = ft + (1 - ft);
			} else {
				a0 = (1 - u); a1 = (1 - u) * -4; a2 = (1 - u) * 6 + u * 2; a3 = (1 - u) * -4; a4 = (1 - u) + u * -2;
			}
			t_sample fmx = m_s_f_mx_27;
			t_sample b0 = fmx * a0, b1 = fmx * a1, b2 = fmx * a2, b3 = fmx * a3, b4 = fmx * a4;
			t_sample spr_ms = ((((m_s_spr_24 + ((int)100)) * ((t_sample)0.0050000000000000001)) * ((int)250)));
			t_sample sumL = ((int)0);
			t_sample sumR = ((int)0);
			t_sample mcL = ((int)0);
			t_sample mcR = ((int)0);
			int tap_hit_pulse = ((int)0);
			for (int i = 0; i < 8; i++) {
				int j = owl_taps[i];
				t_sample t_target = owl_buf_taps_frames[j][0];
				t_sample t_amp = owl_buf_taps_frames[j][1];
				t_sample t_samp = (t_target * msr);
				t_sample sigL = owl_read_linear(m_dL_38, t_samp);
				t_sample sigR = owl_read_linear(m_dR_37, (t_samp + ((spr_ms * (j * ((t_sample)0.032258064516129031))) * msr)));
				m_owl_fc[i] = (m_owl_fc[i] + (((t_sample)0.050000000000000003) * (fc_t[i] - m_owl_fc[i])));
				t_sample f = m_owl_fc[i];
				t_sample x = ((sigL + sigR) * ((t_sample)0.5));
				t_sample *l = m_owl_lad[i];
				t_sample l_in = (x - (k_res * owl_tanh(l[3])));
				t_sample l1 = (l[0] + (f * (l_in - l[0])));
				t_sample l2 = (l[1] + (f * (l1 - l[1])));
				t_sample l3 = (l[2] + (f * (l2 - l[2])));
				t_sample l4 = (l[3] + (f * (l3 - l[3])));
				l[0] = l1; l[1] = l2; l[2] = l3; l[3] = l4;
				t_sample flt = ((((b0 * x) + (b1 * l1)) + (b2 * l2)) + (b3 * l3)) + (b4 * l4);
				t_sample fL = (((sigL * (1 - fmx)) + flt) * t_amp);
				t_sample fR = (((sigR * (1 - fmx)) + flt) * t_amp);
				sumL = (sumL + fL);
				sumR = (sumR + fR);
				m_owl_wl[i] = (m_owl_wl[i] + (((t_sample)0.10000000000000001) * (wl_t[i] - m_owl_wl[i])));
				t_sample mfl = ((fL + fR) * ((t_sample)0.5));
				mcL = (mcL + (mfl * m_owl_wl[i]));
				mcR = (mcR + (mfl * (1 - m_owl_wl[i])));
				t_sample maxb_92 = (t_target - ((int)5));
				if (owl_read_step(m_dS_36, (((((int)0) < maxb_92) ? maxb_92 : ((int)0)) * msr)) > ((t_sample)0.5)) {
					tap_hit_pulse = ((int)1);
					m_h_idx_18 = j;
					m_h_amp_17 = t_amp;

				};

			};
			// the sums at the 32 taps' power: 2 = sqrt(32 / 8)
			sumL = (sumL * ((int)2));
			sumR = (sumR * ((int)2));
			mcL = (mcL * ((int)2));
			mcR = (mcR * ((int)2));
			m_dL_38.write(((in1_c + ((__m_dcblock_96(owl_tanh((sumL * ((t_sample)0.050000000000000003)))) * fb_amt) * duck)) * mute));
			m_dR_37.write(((in2_c + ((__m_dcblock_97(owl_tanh((sumR * ((t_sample)0.050000000000000003)))) * fb_amt) * duck)) * mute));
			m_dS_36.write(wse);
			t_sample gn = (((m_s_gn_23 * duck) * m_owl_wet) * mute);
			t_sample dry = (m_owl_dry * mute);
			t_sample s_L = ((in1 * dry) + (__m_dcblock_98(owl_tanh((sumL * ((t_sample)0.10000000000000001)))) * gn));
			t_sample s_R = ((in2 * dry) + (__m_dcblock_99(owl_tanh((sumR * ((t_sample)0.10000000000000001)))) * gn));
			// the folded ring: one saturation and one DC blocker a side
			t_sample m_L = ((__m_dcblock_101(owl_tanh((mcL * ((t_sample)0.25)))) * gn) + (in1 * dry));
			t_sample m_R = ((m_owl_dcblock_R(owl_tanh((mcR * ((t_sample)0.25)))) * gn) + (in2 * dry));
			t_sample out1 = (s_L + (m_s_mode_28 * (m_L - s_L)));
			t_sample out2 = (s_R + (m_s_mode_28 * (m_R - s_R)));
			t_sample out17 = ui_master_trig;
			t_sample out18 = tap_hit_pulse;
			t_sample out19 = m_h_idx_18;
			t_sample out20 = m_h_amp_17;
			m_dS_36.step();
			m_dR_37.step();
			m_dL_38.step();
			// assign results to output buffer;
			(*(__out1++)) = out1;
			(*(__out2++)) = out2;
			(*(__out3++)) = 0;
			(*(__out4++)) = 0;
			(*(__out5++)) = 0;
			(*(__out6++)) = 0;
			(*(__out7++)) = 0;
			(*(__out8++)) = 0;
			(*(__out9++)) = 0;
			(*(__out10++)) = 0;
			(*(__out11++)) = 0;
			(*(__out12++)) = 0;
			(*(__out13++)) = 0;
			(*(__out14++)) = 0;
			(*(__out15++)) = 0;
			(*(__out16++)) = 0;
			(*(__out17++)) = out17;
			(*(__out18++)) = out18;
			(*(__out19++)) = out19;
			(*(__out20++)) = out20;

		};
		return __exception;
"""

MODEL_FIXES["delays-delays"] = {
    "faust_note": ". By hand (adapted to 2 / 2, G1):\n"
                  "// the odd outputs on the left, the even ones on the right, the tap hit on the gate output PUSH,\n"
                  "// the input onset on B2 and B6, the hit tap's amplitude on F (owl_outputs, ../README.md); the\n"
                  "// delay lines sized for the OWL's 48 kHz (262143, not 1500000: 3 MB instead of 18 MB); clear in\n"
                  "// two halves (menu2), f_direction in four (menu4); [scale:log] on f_start and f_end; the ids by\n"
                  "// importance (mix, feedback, f_mix, f_end, spread on A..E), offset and smooth_time on BE, BF\n"
                  "// (not BA..BD, the Witch's CV attenuations, issue 7adb8c30, D67); the core lighter, so that it\n"
                  "// runs on an OWL (8 of the 32 taps, one ladder a tap, the ring folded: core, backlog a653ddb0).",
    "gen_note": "// Adapted to 2 / 2 (G1): out1, out3 .. out15 left, out2, out4 .. out16 right, out18 on PUSHBUTTON, out17\n"
                "// on BUTTON_B and BUTTON_F, out20 on F, out19 not routed; clear in two halves and f_direction in four,\n"
                "// GEN_SCALE_INT (as menu2, menu4 on the Faust route); GEN_SCALE_LOG on f_start and f_end; mix,\n"
                "// feedback, f_mix, f_end, spread on A..E, offset and smooth_time on BE, BF (not BA..BD, the Witch's\n"
                "// CV attenuations, D67), by hand. delays_delays.cpp is edited by hand (D47): buf_taps\n"
                "// declared with the content the patch loads, the delay lines 262143 samples (not 1500000), every\n"
                "// parameter clamped to the Faust range instead of 0 .. 1, and perform() the Faust route's lighter\n"
                "// core (8 of the 32 taps, one ladder a tap, the ring folded on out1, out2; backlog a653ddb0).",
    "faust": [
        ("DMAXD = 1500000;   // Delay dL(1500000), dR(1500000), dS(1500000)\n"
         "MAXD = 1500000;    // compile-time bound of the Faust lines\n",
         "// owl-gen-patches: 1500000 in the port (31 s, 18 MB of lines on the Faust route, 24 MB on the Gen route).\n"
         "// The taps read at most 5000 + 250 ms back (252000 samples at the OWL's 48 kHz): a 262144-sample ring\n"
         "// holds them (the Gen export is edited alike).\n"
         "DMAXD = 262143;   // Delay dL(262143), dR(262143), dS(262143) in the edited export\n"),
        ("clear = hslider(\"clear\", 0, 0, 1, 1);\n", _DD_MENUS + "clear = hslider(\"clear\", 0, 0, 1, 1) : menu2;\n"),
        ("f_direction = hslider(\"f_direction [style:menu{'desc':0;'asc':1;'random':2;'amplitude':3}]\", 0, 0, 3, 1);\n",
         "f_direction = hslider(\"f_direction [style:menu{'desc':0;'asc':1;'random':2;'amplitude':3}]\", 0, 0, 3, 1)"
         " : menu4;\n"),
        # the port's core and its 32 taps (with its MC bus, which faust 2.88 did not compile, D70), replaced
        (_dd_region("dsp/delays-delays.dsp", "// one frame: the L and R delay inputs fed back",
                    "delays = core ~ (_, _) : !, !, par(n, 20, _);\n", "f6519b9310843d91"), _DD_LITE_FAUST),
    ],
    "gen": [
        ("#include \"delays_delays.h\"\n",
         "#include \"delays_delays.h\"\n\n"
         "// owl-gen-patches: edited by hand (scripts/prepare-patch.py MODEL_FIXES; G1, docs/decisions.md D47):\n"
         "// buf_taps, read but not declared by the export, is the content the patch loads; the three delay lines\n"
         "// are 262143 samples (the taps read at most 252000 back at 48 kHz) instead of 1500000; every parameter\n"
         "// is clamped to the range of the Faust port instead of 0 .. 1; perform() is the lighter adaptation of\n"
         "// the Faust route (backlog a653ddb0).\n"),
        ("Noise noise;\n",
         "Noise noise;\n\n"
         "// owl-gen-patches: buf_taps (`buffer~ ---buf_taps @samps 32 @chans 2` in the maxpat) as the patch loads it\n"
         "// (faust-gen-patches scripts/delays_delays_buffer.py): channel 0 the tap times (ms), 1 the amplitudes\n"
         "static const float owl_buf_taps_frames[32][2] = {\n" + _dd_taps() + "};\n" + _DD_LITE_GEN_HELPERS),
        ("\tt_sample m_s_mx_22;\n", "\tt_sample m_s_mx_22;\n" + _DD_LITE_GEN_MEMBERS),
        ("\t\t__m_dcblock_101.reset();\n\t\tgenlib_reset_complete(this);\n",
         "\t\t__m_dcblock_101.reset();\n" + _DD_LITE_GEN_RESET + "\t\tgenlib_reset_complete(this);\n"),
        (_dd_region("ref/export/delays_delays.cpp", "\t\t__loopcount = (__n * GENLIB_LOOPCOUNT_BAIL);\n",
                    "\t\treturn __exception;\n", "1ab2d8a043993048"), _DD_LITE_GEN_PERFORM),
    ] + [("\t\t%s.reset(\"%s\", ((int)1500000));\n" % (d, d), "\t\t%s.reset(\"%s\", ((int)262143));\n" % (d, d))
         for d in ("m_dS_36", "m_dR_37", "m_dL_38")]
      + [(_ufo_set(n, m, "0", "1"), _ufo_set(n, m, lo, hi)) for n, m, i, lo, hi in _DD_RANGES]
      + [(_ufo_info(i, n, m, "0", "1"), _ufo_info(i, n, m, lo, hi)) for n, m, i, lo, hi in _DD_RANGES],
    "outputs": [dict(output=k, to="left") for k in range(1, 16, 2)]
               + [dict(output=k, to="right") for k in range(2, 17, 2)]
               + [dict(output=18, to="PUSH"), dict(output=17, to="B2"), dict(output=17, to="B6", name="gate17f>"),
                  dict(output=20, to="F", name="hit_amp>")],
}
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
    if not have_vendor():
        sys.exit(NO_VENDOR)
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
    for old, new in fixes.get("gen", []):  # hand edits of the export (ufo)
        export_cpp = replace_once(export_cpp, old, new, gen + ".cpp")
    # the export's knobs: its float parameters (a buffer reference, GENLIB_PARAMTYPE_SYM, is not one)
    gen_names = re.findall(r'pi->name = "([^"]*)";\s*pi->paramtype = GENLIB_PARAMTYPE_FLOAT;', export_cpp)
    buttons = fixes.get("buttons", [])  # the buttons, not OWL parameters (issue a13e3dbd)
    for b in buttons:
        if GEN_BUTTONS.get(b["owl"]) != b["name"] or b["name"] not in gen_names:
            sys.exit("prepare-patch: %s: button %s is not GenPatch's %s in the export" % (model, b, GEN_BUTTONS.get(b["owl"])))
        gen_names.remove(b["name"])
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
            if ext == ".cpp" and fixes.get("gen"):
                with open(dst, "w") as f:
                    f.write(export_cpp)
            else:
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
    if buttons:
        pj["buttons"] = buttons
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
