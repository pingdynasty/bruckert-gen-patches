// The stepped-parameter probe of tools/native/check-steps.py: OwlProgram's native `make native` target
// links this file in place of TestPatches/PatchRun.cpp (TESTPATCHES=<a build dir> holding it and a copy of
// OwlProgram's TestPatches/DummyPatch.hpp and fileio.h, the host's Patch), around a GEN= build of a patch, so that it runs
// the patch's real GenPatch (GenSource/GenPatch.hpp) and its GenParameterMap.h on the host. The host's
// Patch keeps a parameter as n/4096, as the firmware does; it stores a default as int(v * 4095), the
// firmware as int(v * 4096) (Source/Patch.cpp), and check-steps.py checks the second from the sweep.
//
//   patch [<gen name>:<parameter index>]...
//
// prints, for every gen~ parameter, the value the export starts with and the value it has after the first
// block (GenParameter::update with the OWL parameter GenPatch set as its default):
//   default <name> <export default> <after the first block> <OWL parameter, 0..4095>
// and, for each <name>:<index> argument, the gen~ value at every position n/4096 of the 12-bit OWL parameter:
//   sweep <name> <n> <value>
// After OwlProgram's TestPatches/PatchRun.cpp (Rebel Technology, GPLv3); GPLv3, owl-gen-patches.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <string>
#include <vector>

#include "heap.h"
void *pvPortMalloc( size_t xWantedSize ){
  return malloc(xWantedSize);
}
void vPortFree( void *pv ){
  free(pv);
}
#include "basicmaths.h"
#include "message.h"
#include "Patch.h"
#include "ProgramVector.h"
#include "PatchProcessor.h"
#include "MemoryBuffer.hpp"
// the probe reads GenPatch's gen~ state (its context is private)
#define private public
#include "registerpatch.h"
#undef private

#define SAMPLE_RATE 48000
#define CHANNELS    2
#define BLOCKSIZE   64

#include "DummyPatch.hpp"

static PatchProcessor processor;
ProgramVector programVector;

PatchProcessor* getInitialisingPatchProcessor(){
  return &processor;
}

void registerPatch(const char* name, uint8_t inputs, uint8_t outputs, Patch* patch){
  getInitialisingPatchProcessor()->setPatch(patch, name);
}

#define REGISTER_PATCH(T, STR, IN, OUT) registerPatch(STR, IN, OUT, new T)

int main(int argc, char** argv){
  errorcode = 0;
  programVector.serviceCall = serviceCall;
#include "registerpatch.cpp"
  ASSERT(processor.patch != NULL, "Missing test patch");
  GenPatch* patch = (GenPatch*)processor.patch;
  CommonState* context = patch->context;
  int np = gen::num_params();
  std::vector<float> before(np);
  for(int i = 0; i < np; ++i){
    t_param v;
    gen::getparameter(context, i, &v);
    before[i] = v;
  }
  AudioBuffer* samples = AudioBuffer::create(CHANNELS, BLOCKSIZE);
  samples->clear();
  patch->processAudio(*samples);
  for(int i = 0; i < np; ++i){
    t_param v;
    gen::getparameter(context, i, &v);
    const char* name = gen::getparametername(context, i);
    int pid = -1;
    for(size_t m = 0; m < sizeof(gen_parameter_map)/sizeof(gen_parameter_map[0]); ++m)
      if(strcmp(gen_parameter_map[m].name, name) == 0)
        pid = gen_parameter_map[m].pid;
    printf("default %s %.9g %.9g %d\n", name, before[i], (float)v, pid >= 0 ? (int)(parameter_values[pid] * 4096 + 0.5f) : -1);
  }
  for(int a = 1; a < argc; ++a){
    std::string arg(argv[a]);
    size_t colon = arg.find(':');
    ASSERT(colon != std::string::npos, "argument is not name:index");
    std::string name = arg.substr(0, colon);
    int pid = atoi(arg.c_str() + colon + 1);
    int index = -1;
    for(int i = 0; i < np; ++i)
      if(name == gen::getparametername(context, i))
        index = i;
    ASSERT(index >= 0 && pid >= 0 && pid < 40, "unknown parameter");
    float saved = parameter_values[pid];
    for(int n = 0; n < 4096; ++n){
      parameter_values[pid] = n / 4096.0f;
      patch->processAudio(*samples);
      t_param v;
      gen::getparameter(context, index, &v);
      printf("sweep %s %d %.9g\n", name.c_str(), n, (float)v);
    }
    parameter_values[pid] = saved;
  }
  AudioBuffer::destroy(samples);
  delete processor.patch;
  return errorcode;
}
