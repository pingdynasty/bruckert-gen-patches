// faust_host.cpp: the Faust architecture file of the native harness (tools/native/render.py).
//
//   faust -lang cpp -single -a tools/native/faust_host.cpp [-pn det] -I <dir> <model>.dsp -o build/.../x.cpp
//   c++ -std=c++17 -O2 -I tools/native -I $(faust --includedir) build/.../x.cpp -o x
//
// The options are those of host_common.h. Parameters are found by their label (the gen~ parameter name), the
// path's last component; buttons and check boxes count as parameters 0..1.
#include <cmath>
#include <map>
#include "faust/dsp/dsp.h"
#include "faust/gui/UI.h"
#include "faust/gui/meta.h"
#include "host_common.h"

<<includeIntrinsic>>

<<includeclass>>

struct ParamUI : public UI {
    std::vector<HostParam> params;
    std::map<std::string, FAUSTFLOAT*> zones;
    void add(const char* label, FAUSTFLOAT* zone, double init, double lo, double hi) {
        params.push_back({label, init, lo, hi, true});
        zones[label] = zone;
    }
    void openTabBox(const char*) override {}
    void openHorizontalBox(const char*) override {}
    void openVerticalBox(const char*) override {}
    void closeBox() override {}
    void addButton(const char* l, FAUSTFLOAT* z) override { add(l, z, 0, 0, 1); }
    void addCheckButton(const char* l, FAUSTFLOAT* z) override { add(l, z, 0, 0, 1); }
    void addVerticalSlider(const char* l, FAUSTFLOAT* z, FAUSTFLOAT i, FAUSTFLOAT lo, FAUSTFLOAT hi, FAUSTFLOAT) override { add(l, z, i, lo, hi); }
    void addHorizontalSlider(const char* l, FAUSTFLOAT* z, FAUSTFLOAT i, FAUSTFLOAT lo, FAUSTFLOAT hi, FAUSTFLOAT) override { add(l, z, i, lo, hi); }
    void addNumEntry(const char* l, FAUSTFLOAT* z, FAUSTFLOAT i, FAUSTFLOAT lo, FAUSTFLOAT hi, FAUSTFLOAT) override { add(l, z, i, lo, hi); }
    void addHorizontalBargraph(const char*, FAUSTFLOAT*, FAUSTFLOAT, FAUSTFLOAT) override {}
    void addVerticalBargraph(const char*, FAUSTFLOAT*, FAUSTFLOAT, FAUSTFLOAT) override {}
    void addSoundfile(const char*, const char*, Soundfile**) override {}
    void declare(FAUSTFLOAT*, const char*, const char*) override {}
};

struct Instance {
    mydsp d;
    ParamUI ui;
    Instance(const HostArgs& a) {
        d.init((int)a.sr);
        d.buildUserInterface(&ui);
        for (auto& s : a.sets) {
            auto it = ui.zones.find(s.first);
            if (it == ui.zones.end()) host_die("no parameter ", s.first.c_str());
            *it->second = (FAUSTFLOAT)s.second;
        }
    }
};

int main(int argc, char** argv) {
    HostArgs a = host_parse(argc, argv);
    if (a.noise) host_die("--noise is for the gen host: give the Faust `det` program its noises as inputs");
    Instance& inst = *new Instance(a);  // on the heap: delay lines can be large
    int nin = inst.d.getNumInputs(), nout = inst.d.getNumOutputs();
    if (a.list) { host_print_list(nin, nout, inst.ui.params, 0); return 0; }
    std::vector<float> inbuf;
    if (a.in) inbuf = host_read_f32(a.in);
    if (nin && inbuf.size() % nin) host_die("--in does not hold a whole number of frames");
    if (a.bench > 0) {
        std::vector<Instance*> keep;
        host_bench(a, nin, nout, inbuf, [&]() {
            Instance* p = new Instance(a);
            keep.push_back(p);
            return [p](float** in, float** out, long len) { p->d.compute((int)len, in, out); };
        });
        for (auto* p : keep) delete p;
        return 0;
    }
    std::vector<float> o = host_render(a, nin, nout, inbuf, false,
        [&](float** in, float** out, long len) { inst.d.compute((int)len, in, out); });
    if (a.out) host_write_f32(a.out, o);
    return 0;
}
