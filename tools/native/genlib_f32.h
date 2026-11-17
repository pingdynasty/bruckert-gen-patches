// genlib_f32.h: include before genlib.h when building genlib in single precision on a desktop host.
//
// With GENLIB_USE_FLOAT32 (t_sample = float, as genlib on ARM), genlib_ops.h's own exp2(t_sample) and
// trunc(t_sample) collide with the float overloads that the host's <math.h> already declares. Including the
// system headers first and renaming genlib's two functions keeps genlib's definitions (the ones the OWL
// build uses) and leaves the system ones alone.
#pragma once
#ifndef GENLIB_USE_FLOAT32
#error "genlib_f32.h is for single-precision builds: define GENLIB_USE_FLOAT32"
#endif
#include <cmath>
#include <math.h>
#define exp2 genlib_exp2
#define trunc genlib_trunc
