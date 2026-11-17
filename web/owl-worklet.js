// owl-gen-patches web page (DEL6): the AudioWorklet that runs one OWL patch.
// GPLv3, owl-gen-patches (see ../LICENSE, ../ATTRIBUTIONS.md).
//
// The patch is the OwlProgram web build (`make web`, WebSource/web.cpp): the same C++ the device runs, compiled
// to JavaScript by emscripten (asm.js, no separate .wasm). Its code arrives as text from the page and is
// evaluated here with its own `Module`, so a new patch is a new instance. It runs in blocks of 128 frames, the
// AudioWorklet quantum and the Genius block size: WEB_setup(rate, 128), then WEB_processBlock per quantum.
//
// Signal path: source (a built-in test signal, or the node's input: microphone or file) -> patch (in place, 2 in
// / 2 out) -> DC blocker (5 Hz) -> master gain -> soft clip above -2 dBFS. The DC blocker and the clip are for
// listening only: they are not part of the patch.

const BLOCK = 128;

/** A built-in test signal, generated in the worklet so it needs no file. */
class Source {
  constructor(sr) {
    this.sr = sr;
    this.kind = "bass";
    this.t = 0;
    this.seed = 1;
    this.env = 0;
    this.phase = 0;
  }
  noise() {
    // xorshift32, uniform in [-1, 1)
    let x = this.seed;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.seed = x >>> 0;
    return this.seed / 2147483648 - 1;
  }
  /** Fills l and r with `n` frames of the current test signal. */
  fill(l, r, n) {
    const sr = this.sr;
    for (let i = 0; i < n; i++, this.t++) {
      const t = this.t / sr;
      let v = 0, w;
      switch (this.kind) {
        case "bass": {
          // a 16-step saw bass line at 124 BPM, decaying notes
          const step = Math.floor(t * 124 / 60 * 4);
          const notes = [33, 33, 45, 33, 36, 33, 43, 45, 33, 33, 45, 48, 31, 31, 43, 46];
          const pos = t * 124 / 60 * 4 - step;
          const f = 440 * Math.pow(2, (notes[step % 16] - 69) / 12);
          this.phase = (this.phase + f / sr) % 1;
          v = (2 * this.phase - 1) * 0.5 * Math.exp(-pos * 3);
          w = v;
          break;
        }
        case "drums": {
          // kick on the beats, snare on 2 and 4, hats on the eighths, 110 BPM
          const beat = t * 110 / 60;
          const b = beat % 1, e = (beat * 2) % 1, bar = Math.floor(beat) % 4;
          const kick = Math.sin(2 * Math.PI * (50 * b + 120 * (1 - Math.exp(-b * 30)) / 30)) * Math.exp(-b * 8);
          const sn = bar % 2 === 1 ? this.noise() * Math.exp(-b * 18) * 0.5 : 0;
          const hat = this.noise() * Math.exp(-e * 60) * 0.15;
          v = 0.6 * kick + sn + hat;
          w = 0.6 * kick + sn - hat;
          break;
        }
        case "ramp": {
          // a unipolar phase ramp, 0 to 1 at 110 Hz (curvature-shaper's input 1); silence on input 2
          this.phase = (this.phase + 110 / sr) % 1;
          v = this.phase;
          w = 0;
          break;
        }
        case "clock": {
          // a 1 ms pulse at 1 on input 1, 4 times a second; silence on input 2 (the trigger input of
          // bernoulli-gate and the start trigger of poisson-cloud, whose input 2 would stop it)
          v = (this.t % (sr / 4)) < sr / 1000 ? 1 : 0;
          w = 0;
          break;
        }
        case "sine": {
          this.phase = (this.phase + 220 / sr) % 1;
          v = w = 0.5 * Math.sin(2 * Math.PI * this.phase);
          break;
        }
        case "noise":
          v = 0.3 * this.noise(); w = 0.3 * this.noise();
          break;
        default:
          v = w = 0;
      }
      l[i] = v;
      r[i] = w;
    }
  }
}

/** One OwlProgram web build, instantiated from its code text. */
async function instantiate(code, sr) {
  const Module = { print: () => {}, printErr: () => {} };
  const ready = new Promise((resolve) => { Module.onRuntimeInitialized = resolve; });
  // `performance` is not in every AudioWorkletGlobalScope: emscripten's clock() needs it.
  const perf = { now: () => currentTime * 1000 };
  // Nor is TextDecoder, which emscripten's string helpers construct at load: a byte-per-character one is
  // enough for the patch and parameter names.
  class Decoder {
    decode(a) { let s = ""; for (let i = 0; i < (a ? a.length : 0); i++) s += String.fromCharCode(a[i]); return s; }
  }
  // The undefined names keep emscripten from taking this scope for a browser window, a worker or node.
  const f = new Function("Module", "window", "document", "process", "require", "importScripts", "performance",
    "TextDecoder", code);
  f(Module, undefined, undefined, undefined, undefined, undefined, perf,
    typeof TextDecoder === "undefined" ? Decoder : TextDecoder);
  await ready;
  Module._WEB_setup(sr, BLOCK);
  const ins = Module._malloc(8), outs = Module._malloc(8);
  const bufs = [0, 1, 2, 3].map(() => Module._malloc(BLOCK * 4));
  Module.HEAP32[ins >> 2] = bufs[0]; Module.HEAP32[(ins >> 2) + 1] = bufs[1];
  Module.HEAP32[outs >> 2] = bufs[2]; Module.HEAP32[(outs >> 2) + 1] = bufs[3];
  const view = (p) => Module.HEAPF32.subarray(p >> 2, (p >> 2) + BLOCK);
  const str = (p) => { if (!p) return null; let s = ""; const u = Module.HEAPU8; for (let k = p; u[k]; k++) s += String.fromCharCode(u[k]); return s; };
  return { Module, ins, outs, bufs, view, str };
}

class OwlProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.patch = null;
    this.source = new Source(sampleRate);
    this.useInput = false;
    this.gain = Math.pow(10, -6 / 20);
    this.dc = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
    this.dcR = 1 - 2 * Math.PI * 5 / sampleRate;
    this.peak = [0, 0];
    this.frames = 0;
    this.lastButtons = -1;
    this.port.onmessage = (e) => this.message(e.data);
  }

  async message(m) {
    if (m.type === "load") {
      this.patch = null;
      try {
        const p = await instantiate(m.code, sampleRate);
        const names = {}, values = {};
        for (let pid = 0; pid < 40; pid++) {
          const n = p.str(p.Module._WEB_getParameterName(pid));
          if (n) { names[pid] = n; values[pid] = p.Module._WEB_getParameter(pid); }
        }
        if (m.values) for (const [pid, v] of Object.entries(m.values)) p.Module._WEB_setParameter(+pid, v);
        this.dc.forEach((s) => { s.x = 0; s.y = 0; });
        this.patch = p;
        this.port.postMessage({ type: "ready", id: m.id, name: p.str(p.Module._WEB_getPatchName()), names, values });
      } catch (err) {
        this.port.postMessage({ type: "error", id: m.id, message: String(err && err.message || err) });
      }
    } else if (m.type === "param" && this.patch) {
      this.patch.Module._WEB_setParameter(m.pid, m.value);
    } else if (m.type === "button" && this.patch) {
      for (const id of m.ids) this.patch.Module._WEB_setButton(id, m.value ? 1 : 0);
    } else if (m.type === "source") {
      this.useInput = m.kind === "input";
      this.source.kind = m.kind;
    } else if (m.type === "gain") {
      this.gain = Math.pow(10, m.db / 20);
    }
  }

  process(inputs, outputs) {
    const out = outputs[0];
    const n = out[0].length;
    const p = this.patch;
    if (!p || n !== BLOCK) {
      for (const ch of out) ch.fill(0);
      return true;
    }
    const inL = p.view(p.bufs[0]), inR = p.view(p.bufs[1]);
    const input = inputs[0];
    if (this.useInput) {
      if (input && input.length) {
        inL.set(input[0]);
        inR.set(input[1] || input[0]);
      } else { inL.fill(0); inR.fill(0); }
    } else {
      this.source.fill(inL, inR, n);
    }
    p.Module._WEB_processBlock(p.ins, p.outs);
    // the buttons a patch set in any block since the last meter message, so a gate output of a few ms shows
    this.gates = (this.gates || 0) | p.Module._WEB_getButtons();
    const o = [p.view(p.bufs[2]), p.view(p.bufs[3])];
    const lim = Math.pow(10, -2 / 20);
    for (let c = 0; c < 2; c++) {
      const dst = out[c] || out[0], src = o[c], s = this.dc[c];
      let pk = this.peak[c];
      for (let i = 0; i < n; i++) {
        let x = src[i];
        if (!Number.isFinite(x)) x = 0;
        const y = x - s.x + this.dcR * s.y;
        s.x = x; s.y = y;
        let v = y * this.gain;
        const a = Math.abs(v);
        if (a > lim) v = Math.sign(v) * (lim + (1 - lim) * Math.tanh((a - lim) / (1 - lim)));
        dst[i] = v;
        if (a > pk) pk = a;
      }
      this.peak[c] = pk;
    }
    this.frames += n;
    if (this.frames >= sampleRate / 20) {
      const buttons = this.gates | p.Module._WEB_getButtons();
      this.gates = 0;
      const outsv = {};
      for (let pid = 0; pid < 40; pid++) outsv[pid] = p.Module._WEB_getParameter(pid);
      this.port.postMessage({ type: "meter", peak: this.peak.slice(), buttons, values: outsv });
      this.peak = [0, 0];
      this.frames = 0;
    }
    return true;
  }
}

registerProcessor("owl-processor", OwlProcessor);
