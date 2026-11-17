// host_common.h: the command line, I/O and timing shared by faust_host.cpp and gen_host.cpp.
//
// Both hosts take the same options:
//   --sr HZ        sample rate (48000)
//   --vs N         block size (64)
//   -n FRAMES      frames to render (48000)
//   --in FILE      raw float32, interleaved, one channel per host input (missing frames: zeros)
//   --noise FILE   (gen only) raw float32, interleaved: the streams of the export's noise() sites
//   --sites C,...  (gen only) calls per frame of each noise site (default 1 each)
//   --set NAME=V   a parameter value, by its gen~ name (the Faust slider label)
//   --out FILE     raw float32, interleaved, one channel per output
//   --list         print the interface as JSON: inputs, outputs, params (name, default, min, max)
//   --bench REPS   time REPS renders of -n frames (input from --in, looped) and print JSON
//                  {"frames": N, "vs": VS, "reps": REPS, "ns_per_frame_min": ..., "ns_per_frame_median": ...}
// All processing is single precision (float), as on the OWL.
#pragma once
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <utility>
#include <vector>

struct HostArgs {
    double sr = 48000;
    long vs = 64, n = 48000;
    int bench = 0;
    bool list = false;
    const char *in = nullptr, *out = nullptr, *noise = nullptr;
    std::string sites;
    std::vector<std::pair<std::string, double>> sets;
};

static void host_die(const char* msg, const char* arg = "") {
    fprintf(stderr, "host: %s%s\n", msg, arg);
    exit(1);
}

static HostArgs host_parse(int argc, char** argv) {
    HostArgs a;
    for (int i = 1; i < argc; i++) {
        std::string s = argv[i];
        auto next = [&]() -> const char* {
            if (i + 1 >= argc) host_die("missing value after ", s.c_str());
            return argv[++i];
        };
        if (s == "--sr") a.sr = atof(next());
        else if (s == "--vs") a.vs = atol(next());
        else if (s == "-n") a.n = atol(next());
        else if (s == "--in") a.in = next();
        else if (s == "--out") a.out = next();
        else if (s == "--noise") a.noise = next();
        else if (s == "--sites") a.sites = next();
        else if (s == "--list") a.list = true;
        else if (s == "--bench") a.bench = atoi(next());
        else if (s == "--set") {
            const char* v = next();
            const char* eq = strchr(v, '=');
            if (!eq) host_die("NAME=VALUE expected: ", v);
            a.sets.push_back({std::string(v, eq - v), atof(eq + 1)});
        } else host_die("unknown option ", s.c_str());
    }
    if (a.vs < 1 || a.n < 0) host_die("bad --vs or -n");
    return a;
}

static std::vector<float> host_read_f32(const char* path) {
    FILE* f = fopen(path, "rb");
    if (!f) { perror(path); exit(1); }
    fseek(f, 0, SEEK_END);
    long sz = ftell(f);
    fseek(f, 0, SEEK_SET);
    std::vector<float> v(sz / 4);
    if (fread(v.data(), 4, v.size(), f) != v.size()) { perror(path); exit(1); }
    fclose(f);
    return v;
}

static void host_write_f32(const char* path, const std::vector<float>& v) {
    FILE* f = fopen(path, "wb");
    if (!f) { perror(path); exit(1); }
    fwrite(v.data(), 4, v.size(), f);
    fclose(f);
}

static std::string host_json_str(const std::string& s) {
    std::string o = "\"";
    for (char c : s) {
        if (c == '"' || c == '\\') { o += '\\'; o += c; }
        else if ((unsigned char)c < 32) { char b[8]; snprintf(b, sizeof b, "\\u%04x", c); o += b; }
        else o += c;
    }
    return o + "\"";
}

struct HostParam { std::string name; double def, min, max; bool has_range; };

static void host_print_list(int nin, int nout, const std::vector<HostParam>& ps, int noise_sites) {
    printf("{\"inputs\": %d, \"outputs\": %d, \"noise_sites\": %d, \"params\": [", nin, nout, noise_sites);
    for (size_t i = 0; i < ps.size(); i++) {
        printf("%s{\"name\": %s, \"default\": %.9g", i ? ", " : "", host_json_str(ps[i].name).c_str(), ps[i].def);
        if (ps[i].has_range) printf(", \"min\": %.9g, \"max\": %.9g", ps[i].min, ps[i].max);
        printf("}");
    }
    printf("]}\n");
}

// Renders a.n frames through process(ins, outs, len), block by block.
// process: void(float** ins, float** outs, long len). Input is looped when bench > 0.
template <class F>
static std::vector<float> host_render(const HostArgs& a, int nin, int nout, const std::vector<float>& inbuf,
                                      bool loop_input, F&& process) {
    std::vector<std::vector<float>> ib(nin, std::vector<float>(a.vs)), ob(nout, std::vector<float>(a.vs));
    std::vector<float*> ip(nin), op(nout);
    for (int c = 0; c < nin; c++) ip[c] = ib[c].data();
    for (int c = 0; c < nout; c++) op[c] = ob[c].data();
    long in_frames = nin ? (long)inbuf.size() / nin : 0;
    std::vector<float> outbuf((size_t)a.n * nout);
    for (long f0 = 0; f0 < a.n; f0 += a.vs) {
        long len = std::min(a.vs, a.n - f0);
        for (int c = 0; c < nin; c++)
            for (long i = 0; i < len; i++) {
                long fr = f0 + i;
                if (loop_input && in_frames) fr %= in_frames;
                ib[c][i] = fr < in_frames ? inbuf[fr * nin + c] : 0.f;
            }
        process(ip.data(), op.data(), len);
        for (int c = 0; c < nout; c++)
            for (long i = 0; i < len; i++) outbuf[(f0 + i) * nout + c] = ob[c][i];
    }
    return outbuf;
}

// Times `reps` renders; make() returns a fresh render closure (a new DSP instance each time).
template <class Make>
static void host_bench(const HostArgs& a, int nin, int nout, const std::vector<float>& inbuf, Make&& make) {
    std::vector<double> t;
    volatile float sink = 0;
    for (int r = 0; r < a.bench; r++) {
        auto proc = make();
        auto t0 = std::chrono::steady_clock::now();
        std::vector<float> o = host_render(a, nin, nout, inbuf, true, proc);
        auto t1 = std::chrono::steady_clock::now();
        if (!o.empty()) sink = sink + o[o.size() / 2];
        t.push_back(std::chrono::duration<double, std::nano>(t1 - t0).count() / std::max(a.n, 1L));
    }
    std::sort(t.begin(), t.end());
    printf("{\"frames\": %ld, \"vs\": %ld, \"reps\": %d, \"ns_per_frame_min\": %.4f, \"ns_per_frame_median\": %.4f}\n",
           a.n, a.vs, a.bench, t.front(), t[t.size() / 2]);
}
