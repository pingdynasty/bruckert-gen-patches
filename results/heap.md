# Heap estimates

Generated from `results/heap.json` by `tools/results.py md`; do not edit. Written by `scripts/check-heap.py` (see its header for the method). Formats: [README.md](README.md).

The memory each model's route allocates when it loads (delay lines, tables, the DSP object), at 48000 Hz, against the external RAM of each platform: OWL1 1048576 bytes (the Modular), OWL2 8388608, OWL3 8388608. *not offered*: the model's README or DESIGN.md records that it is not built for that platform. *Genius* is the measured memory of the OWL3 build (`results/device-genius.json`) and *Estimate / (Genius - idle)* the estimate over that memory less the idle patch's.

| Model | Route | Heap (bytes) | Largest allocation (bytes) | Allocations | Static tables (bytes) | OWL1 | OWL2 | OWL3 | Genius (bytes) | Estimate / (Genius - idle) |
|---|---|---:|---|---:|---:|---|---|---|---:|---:|
| aether-drift | faust | 1227252 | fRec2 524288 | 33 | 0 | not offered | fits | fits | 1229200 | 0.9994 |
| aether-drift | gen | 1277436 | m_delay_R_25 524304 | 21 | – | not offered | fits | fits | 1279392 | 0.9994 |
| aether-particle | faust | 8041780 | fVec2 3840000 | 74 | 0 | not offered | fits | fits | – | – |
| aether-particle | gen | 8025940 | m_g_bufferR_56 3840016 | 11 | – | not offered | fits | fits | – | – |
| bernoulli-gate | faust | 168 | mydsp 112 | 8 | 0 | fits | fits | fits | 1792 | 0.3088 |
| bernoulli-gate | gen | 268 | params 176 | 2 | – | fits | fits | fits | 3768 | 0.1063 |
| cswitch-tremolo | faust | 236 | mydsp 156 | 10 | 0 | fits | fits | fits | 2128 | 0.2682 |
| cswitch-tremolo | gen | 620 | params 484 | 2 | – | fits | fits | fits | 5416 | 0.1488 |
| curvature-shaper | faust | 40 | mydsp 40 | 1 | 0 | fits | fits | fits | 1584 | 0.1190 |
| curvature-shaper | gen | 292 | params 220 | 2 | – | fits | fits | fits | 1656 | 0.7157 |
| delays-delays | faust | 3147376 | iVec5 1048576 | 83 | 0 | not offered | not offered | fits | 3149760 | 0.9996 |
| delays-delays | gen | 3148624 | m_dS_36 1048592 | 10 | – | not offered | not offered | fits | 3170720 | 0.9934 |
| erbeverb-clone | faust | 688528 | fVec0 131072 | 25 | 0 | fits | fits | fits | 690288 | 0.9993 |
| erbeverb-clone | gen | 344872 | m_pre_dly_8 65552 | 9 | – | fits | fits | fits | 346424 | 0.9991 |
| frost-machine | faust | 835912 | fRec3 262144 | 21 | 0 | fits | fits | fits | 837776 | 0.9993 |
| frost-machine | gen | 441460 | m_loopL2_10 131088 | 14 | – | fits | fits | fits | 443272 | 0.9987 |
| householder-fdn-16 | faust | 2097628 | fRec16 131072 | 35 | 0 | not offered | fits | fits | 2099344 | 0.9998 |
| householder-fdn-16 | gen | 1049688 | m_d0_7 65552 | 18 | – | not offered | fits | fits | 1051376 | 0.9996 |
| hp_butterworth | faust | 196 | mydsp 108 | 9 | 0 | fits | fits | fits | 1672 | 0.4623 |
| hp_butterworth | gen | 184 | State 96 | 2 | – | fits | fits | fits | 1472 | 0.8214 |
| lorenz-rossler-chaos | faust | 148 | mydsp 100 | 7 | 0 | fits | fits | fits | – | – |
| lorenz-rossler-chaos | gen | 308 | params 220 | 2 | – | fits | fits | fits | – | – |
| lp_butterworth | faust | 196 | mydsp 108 | 9 | 0 | fits | fits | fits | 1672 | 0.4623 |
| lp_butterworth | gen | 184 | State 96 | 2 | – | fits | fits | fits | 1472 | 0.8214 |
| offset-spline-random | faust | 1280 | fRec10 1024 | 14 | 0 | fits | fits | fits | – | – |
| offset-spline-random | gen | 892 | m_delay_fb_9 528 | 3 | – | fits | fits | fits | – | – |
| poisson-cloud | faust | 176 | mydsp 120 | 8 | 0 | fits | fits | fits | 1896 | 0.2716 |
| poisson-cloud | gen | 412 | params 308 | 2 | – | fits | fits | fits | 4008 | 0.1493 |
| precision-svf-48db | faust | 696 | mydsp 384 | 40 | 0 | fits | fits | fits | 2512 | 0.5506 |
| precision-svf-48db | gen | 608 | params 352 | 2 | – | fits | fits | fits | 2112 | 0.7037 |
| pulsar-synth | faust | 140 | mydsp 100 | 6 | 0 | fits | fits | fits | 1784 | 0.2612 |
| pulsar-synth | gen | 400 | params 308 | 2 | – | fits | fits | fits | 1880 | 0.6329 |
| sature-delay | faust | 4325928 | fRec22 2097152 | 27 | 0 | not offered | fits | fits | 4327744 | 0.9999 |
| sature-delay | gen | 1114940 | m_delayR_24 524304 | 8 | – | not offered | fits | fits | 1116584 | 0.9996 |
| tape-hysteresis | faust | 188 | mydsp 124 | 9 | 0 | fits | fits | fits | 1840 | 0.3176 |
| tape-hysteresis | gen | 428 | params 308 | 2 | – | fits | fits | fits | 1904 | 0.6524 |
| ufo | faust | 268 | mydsp 172 | 13 | 0 | fits | fits | fits | 2160 | 0.2939 |
| ufo | gen | 720 | params 572 | 2 | – | fits | fits | fits | 2408 | 0.6207 |
| ufo-core | faust | 268 | mydsp 172 | 13 | 0 | fits | fits | fits | 2160 | 0.2939 |
| ufo-core | gen | 720 | params 572 | 2 | – | fits | fits | fits | 2408 | 0.6207 |
| ufo-core-simple | faust | 100 | mydsp 76 | 4 | 0 | fits | fits | fits | 1720 | 0.2119 |
| ufo-core-simple | gen | 396 | params 308 | 2 | – | fits | fits | fits | 1864 | 0.6429 |
| volt-drama | faust | 541228 | fRec6 262144 | 30 | 0 | fits | fits | fits | 543128 | 0.9988 |
| volt-drama | gen | 590768 | m_delayR_6 262160 | 8 | – | fits | fits | fits | 592488 | 0.9992 |
| volt-syphon | faust | 336 | mydsp 216 | 16 | 0 | fits | fits | fits | 2376 | 0.2979 |
| volt-syphon | gen | 876 | params 704 | 2 | – | fits | fits | fits | 2672 | 0.6152 |
| waveguide-string | faust | 2130368 | fRec2 524288 | 24 | 0 | not offered | fits | fits | 2132200 | 0.9997 |
| waveguide-string | gen | 2114352 | m_str4_18 524304 | 7 | – | not offered | fits | fits | 2116008 | 0.9998 |
| zdf-diode-ladder | faust | 276 | mydsp 172 | 14 | 0 | fits | fits | fits | 1872 | 0.4423 |
| zdf-diode-ladder | gen | 344 | params 220 | 2 | – | fits | fits | fits | 1752 | 0.6825 |
