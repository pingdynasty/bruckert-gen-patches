// gen_host.cpp: the host of a Max gen~ export in the native harness (tools/native/render.py).
//
//   c++ -std=c++17 -O2 -DGENLIB_USE_FLOAT32 -DGEN_MODEL=<export> -DGEN_SRC='"<patched export .cpp>"' \
//       -I tools/native -I <vendor>/ref -I <vendor>/ref/export -I <vendor>/ref/export/gen_dsp \
//       tools/native/gen_host.cpp genlib.o -o x
//
// GEN_SRC is the export passed through faust-gen-patches' scripts/patch_export.py (read only, in the vendored
// checkout): with noise() served from --noise (the deterministic mode), or with --buffers-only (the export as
// Max runs it, genlib's clock-seeded noise; used for timing). GENLIB_USE_FLOAT32 makes t_sample a float, as
// genlib does on ARM (genlib_platform.h): single precision, as the OWL build.
//
// The options are those of host_common.h. --noise: raw float32, interleaved; noise site k reads, on its c-th
// call within a frame, channel base_k + c (base_k = the sum of the --sites counts before k). Without --noise,
// every site returns 0. This follows faust-gen-patches' ref/gen_ref.cpp (MIT, Stéphane Letz).
//
// License: GPLv3, owl-gen-patches (../../LICENSE). The noise sites (__gen_tick, __gen_noise and their state) are
// adapted from faust-gen-patches' ref/gen_ref.cpp: Copyright (c) 2026 GRAME, MIT License (../../LICENSE-MIT).
#include "genlib_f32.h"
#include "genlib.h"
#include "genlib_exportfunctions.h"
#include "genlib_ops.h"
#include "host_common.h"

static long __gen_frame = -1;
static std::vector<float> g_noise;
static int g_noise_ch = 0;
static std::vector<int> g_site_base, g_site_count, g_site_calls;

static inline void __gen_tick() {
    __gen_frame++;
    std::fill(g_site_calls.begin(), g_site_calls.end(), 0);
}
static inline t_sample __gen_noise(int k) {
    if (k >= (int)g_site_base.size()) { fprintf(stderr, "gen_host: noise site %d not configured\n", k); exit(2); }
    int c = g_site_calls[k]++;
    if (c >= g_site_count[k]) {
        fprintf(stderr, "gen_host: noise site %d called %d times in frame %ld (--sites gives %d)\n", k, c + 1,
                __gen_frame, g_site_count[k]);
        exit(2);
    }
    if (g_noise.empty()) return 0;
    long nfr = (long)g_noise.size() / g_noise_ch;
    if (__gen_frame >= nfr) { fprintf(stderr, "gen_host: noise file too short (%ld frames)\n", nfr); exit(2); }
    return g_noise[__gen_frame * g_noise_ch + g_site_base[k] + c];
}

#include "gen_ref_buffer.h"

#include GEN_SRC

#ifndef GEN_NOISE_SITES
#define GEN_NOISE_SITES 0
#endif

namespace M = GEN_MODEL;

static CommonState* make_state(const HostArgs& a) {
    CommonState* st = (CommonState*)M::create(a.sr, a.vs);
    int np = M::num_params();
    for (auto& s : a.sets) {
        int p = 0;
        while (p < np && s.first != M::getparametername(st, p)) p++;
        if (p == np) host_die("no parameter ", s.first.c_str());
        M::setparameter(st, p, s.second, 0);
    }
    return st;
}

int main(int argc, char** argv) {
    HostArgs a = host_parse(argc, argv);
    CommonState* st = make_state(a);
    int nin = M::num_inputs(), nout = M::num_outputs(), np = M::num_params();
    if (a.list) {
        std::vector<HostParam> ps;
        for (int p = 0; p < np; p++) {
            t_param v;
            M::getparameter(st, p, &v);
            bool r = M::getparameterhasminmax(st, p);
            ps.push_back({M::getparametername(st, p), (double)v, r ? (double)M::getparametermin(st, p) : 0,
                          r ? (double)M::getparametermax(st, p) : 0, r});
        }
        host_print_list(nin, nout, ps, GEN_NOISE_SITES);
        return 0;
    }
    int nsites = GEN_NOISE_SITES;
    g_site_count.assign(nsites, 1);
    if (!a.sites.empty()) {
        std::vector<int> c;
        size_t pos = 0;
        while (pos <= a.sites.size()) {
            size_t e = a.sites.find(',', pos);
            if (e == std::string::npos) e = a.sites.size();
            c.push_back(atoi(a.sites.substr(pos, e - pos).c_str()));
            pos = e + 1;
        }
        if ((int)c.size() != nsites) host_die("--sites does not give one count per noise site");
        g_site_count = c;
    }
    g_site_base.assign(nsites, 0);
    g_site_calls.assign(nsites, 0);
    int tot = 0;
    for (int k = 0; k < nsites; k++) { g_site_base[k] = tot; tot += g_site_count[k]; }
    g_noise_ch = std::max(tot, 1);
    if (a.noise) {
        g_noise = host_read_f32(a.noise);
        if (tot == 0 || g_noise.size() % tot) host_die("--noise does not hold one channel per noise call");
    }
    std::vector<float> inbuf;
    if (a.in) inbuf = host_read_f32(a.in);
    if (nin && inbuf.size() % nin) host_die("--in does not hold a whole number of frames");
    long frame = 0;
    auto perform = [&](CommonState* s) {
        return [s, &frame](float** in, float** out, long len) {
            __gen_frame = frame - 1;
            if (M::perform(s, in, M::num_inputs(), out, M::num_outputs(), len)) host_die("perform failed");
            frame += len;
        };
    };
    if (a.bench > 0) {
        std::vector<CommonState*> keep;
        host_bench(a, nin, nout, inbuf, [&]() {
            frame = 0;
            CommonState* s = make_state(a);
            keep.push_back(s);
            return perform(s);
        });
        for (auto* s : keep) M::destroy(s);
        return 0;
    }
    std::vector<float> o = host_render(a, nin, nout, inbuf, false, perform(st));
    if (a.out) host_write_f32(a.out, o);
    M::destroy(st);
    return 0;
}
