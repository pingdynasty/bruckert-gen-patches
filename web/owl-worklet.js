// owl-gen-patches web page (DEL6): the AudioWorklet that runs the OWL patches of a rack, one per slot, and the
// cables patched between them. GPLv3, owl-gen-patches (see ../LICENSE, ../ATTRIBUTIONS.md).
//
// A patch is the OwlProgram web build (`make web`, WebSource/web.cpp): the same C++ the device runs, compiled
// to JavaScript by emscripten (asm.js, no separate .wasm). Its code arrives as text from the page and is
// evaluated here with its own `Module`, so a new patch is a new instance. It runs in blocks of 128 frames, the
// AudioWorklet quantum and the Genius block size: WEB_setup(rate, 128), then WEB_processBlock per quantum.
//
// Signal path: source (a built-in test signal, or the node's input: microphone or file) -> every slot's patch (2
// in / 2 out), in the rack's order -> the sum of their outputs -> DC blocker (5 Hz) -> master gain (and the fade
// around a load) -> soft clip above -2 dBFS. With one slot this is the one-device page's path. The DC blocker
// and the clip are for listening only: they are not part of the patch. Until audio cables (task R2) every slot
// hears the source and the master hears every slot (D127).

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

// ---------------------------------------------------------------- the rack: cables between jacks
//
// Graphical patching (docs/patching.md, docs/patching-multi.md section 2; docs/decisions.md D103-D108,
// D114-D117, D126-D128). The worklet holds the rack: a map from a slot id (a small integer the page assigns) to a
// build, and the order of the slots. Per quantum it runs every slot's build in that order, then applies the CV and
// gate cables for the next block: every cable, forward, backward, a self-patch or any loop, takes the previous
// block's value whatever the order (approved by the operator, ESC10), as on the hardware, where two devices'
// blocks are not in step.
//
// Messages (the page to the worklet; `slot` absent means slot 0, the one-device page's messages):
//   load {id, slot, code, values}   instantiate a build into the slot (replacing its build); answers ready or error
//   unload {id, slot}               drop the slot and its cables; answers cables (them dropped, "no such build")
//   param {slot, pid, value}        a control's value; button {slot, ids, value}: a press on the page
//   order {id, slots}               the processing order; answers order (the order kept)
//   cables {id, builds, cables, gains}, source {kind}, gain {db}   the cables, the test signal, the master volume
// Answers: ready {id, slot, name, names, values, ms}, error {id, slot, message}, cables {id, cables, dropped},
// order {id, slots}, and about 20 times a second meter {peak (the master), slot, buttons, values, effective,
// presses (those of slot 0, else the first in the order), cables, slots: {<slot>: {peak, buttons, values,
// effective, presses}}}.
//
// The page sends a `cables` message: {builds: one spec per slot (an array indexed by slot id, an entry's `slot`
// overriding its index, or an object keyed by slot id), cables: [{from: {build: slot, jack}, to: {build: slot,
// jack}}], gains: {"<slot>:<jack>": 0..1}}. A build's spec is its device's jack data (web/devices.js: id, signal,
// dir, via, presses, atten, outs) and its volts, with the model's mapping on that device, its parameters and its
// outputs; `resolveJacks` turns it into the jacks' roles here. The list replaces the previous one; an empty list
// writes back every control value a cable had moved and lets go of every gate a cable held, and then nothing
// differs from a page without cables.
//
// Scaling (D104): a cable carries volts. An output at v (0..1) gives v x its device's CV out range, a gate out its
// gate level when high. An input sums the volts of its cables (D105), limits them to its range (0..Vin, the inputs
// are unipolar), and adds volts / Vin x its attenuation to its control's value, clamped 0..1. A gate in is high
// while any of its cables carries at least the input's threshold (2 V; gates are OR-ed, D105). Like to like only
// (D106): CV to CV, gate to gate; audio cables are phase 3. Every value read from a build is sanitised first: a
// non-finite one counts as 0.

const finite = (x) => (Number.isFinite(x) ? x : 0);
const clamp01 = (x) => Math.min(1, Math.max(0, finite(x)));

/** The volts of a CV output at `v` (0..1), on a device whose CV outs reach `vmax` volts (0 when it has none). */
function outVolts(v, vmax) {
  return clamp01(v) * (vmax || 0);
}

/** A CV input's contribution to its parameter, 0..1: `volts` (the sum of its cables) limited to 0..`vin`, over
 * `vin`, times the input's attenuation. */
function cvFraction(volts, vin, attenuation = 1) {
  if (!vin) return 0;
  return Math.min(vin, Math.max(0, finite(volts))) / vin * clamp01(attenuation);
}

/** Whether a gate input with threshold `threshold` (volts) reads `volts` as high. */
function gateHigh(volts, threshold) {
  return threshold !== null && threshold !== undefined && finite(volts) >= threshold;
}

/**
 * One build's jacks, from its spec: {id: role}. An output jack's role is {signal, dir: "out", pid} (a CV output:
 * the parameter routed to it, null when the model routes none: 0 V) or {signal: "gate", dir: "out", bit} (the
 * button bit routed to it), with `vmax` (its device's CV out range or gate level); an input jack's is {signal,
 * dir: "in", pid (CV: the parameter it adds to, found by its `via` in the model's mapping; null when none),
 * presses (gate: the OwlProgram buttons it presses), vmax (CV: its range; gate: its threshold), atten}. A Magus
 * port (dir "io") is an output when the model routes an output to it, else an input.
 */
function resolveJacks(spec) {
  const jacks = {}, v = spec.volts || {}, map = spec.map || {}, params = spec.params || [];
  for (const j of spec.jacks || []) {
    const routed = (spec.outputs || []).find((o) => (j.outs || []).includes(o.at));
    if (j.dir === "out" || (j.dir === "io" && routed)) {
      const gate = j.signal === "gate";
      jacks[j.id] = { signal: j.signal, dir: "out", vmax: gate ? v.gateOut : j.signal === "cv" ? v.cvOut : null,
        pid: routed && routed.button === undefined ? routed.pid : null, bit: routed && routed.button !== undefined ? routed.button : null };
    } else if (j.dir === "in" || j.dir === "io") {
      const via = Object.entries(j.via || {});
      const p = via.length ? params.find((q) => map[q.name] && map[q.name].kind !== "none" && via.every(([k, x]) => map[q.name][k] === x)) : null;
      jacks[j.id] = { signal: j.signal, dir: "in", pid: p ? p.pid : null, presses: j.presses || [],
        vmax: j.signal === "gate" ? v.gateIn : j.signal === "cv" ? v.cvIn : null, atten: j.atten || null };
    }
  }
  return jacks;
}

/** Why a cable between roles `a` and `b` cannot be made, or null when it can. */
function cableProblem(a, b) {
  if (!a) return "no such output jack";
  if (!b) return "no such input jack";
  if (a.dir !== "out") return "its source is not an output";
  if (b.dir !== "in") return "its destination is not an input";
  if (a.signal !== b.signal) return `${a.signal} to ${b.signal}: like to like only (D106)`;
  if (a.signal !== "cv" && a.signal !== "gate") return `${a.signal} cables are not in phase 1`;
  return null;
}

/** A slot id: a message's `slot` or a cable end's `build`, absent meaning 0 (the one-device page); else -1. */
function slotId(x) {
  if (x === undefined || x === null) return 0;
  const n = typeof x === "string" && /^\d+$/.test(x) ? +x : x;
  return Number.isInteger(n) && n >= 0 && n <= 0xffff ? n : -1;
}

// the fade of the master around a load (D128): out over the quantum before the instantiation, in over FADE_IN
// quanta after the last pending build is ready
const FADE_IN = 4;

const clock = () => (typeof performance !== "undefined" && performance.now ? performance.now() : Date.now());

class OwlProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    // the rack: slot id -> its build ({kind: "build", p, control, inputs, held, cv, gates, pressed, presses, seen,
    // peak}); `order` lists the slots of the row, loaded or loading, in processing order
    this.slots = new Map();
    this.order = [];
    this.tokens = new Map(); // slot -> the number of its latest load or unload (a newer one cancels an older load)
    this.queue = []; // loads waiting for the master's fade-out
    this.inFlight = 0; // loads instantiating
    this.fade = 1; // the master's fade, 0..1 (D128)
    this.cables = [];
    this.gains = {};
    this.source = new Source(sampleRate);
    this.useInput = false;
    this.src = [new Float32Array(BLOCK), new Float32Array(BLOCK)];
    this.mix = [new Float32Array(BLOCK), new Float32Array(BLOCK)];
    this.gain = Math.pow(10, -6 / 20);
    this.dc = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
    this.dcR = 1 - 2 * Math.PI * 5 / sampleRate;
    this.peak = [0, 0];
    this.frames = 0;
    this.port.onmessage = (e) => this.message(e.data);
  }

  /** Slot 0's build (the one-device page's), or null. */
  get patch() {
    const b = this.slots.get(0);
    return b ? b.p : null;
  }

  /** The slots with a build, in processing order. */
  running() {
    const r = [];
    for (const s of this.order) { const b = this.slots.get(s); if (b) r.push([s, b]); }
    return r;
  }

  message(m) {
    if (!m || typeof m !== "object") return undefined;
    const slot = slotId(m.slot);
    if (["load", "unload", "param", "button"].includes(m.type) && slot < 0) {
      this.port.postMessage({ type: "error", id: m.id, slot: m.slot, message: `bad slot ${JSON.stringify(m.slot)}` });
      return undefined;
    }
    if (m.type === "load") return this.load(slot, m);
    if (m.type === "unload") this.unload(slot, m);
    else if (m.type === "param") {
      // the control's value; a parameter a cable moves gets it plus the cable's CV (the effective value)
      const b = this.slots.get(slot);
      if (!b) return undefined;
      b.control[m.pid] = m.value;
      b.p.Module._WEB_setParameter(m.pid, m.pid in b.cv ? clamp01(m.value + b.cv[m.pid]) : m.value);
    } else if (m.type === "button") {
      // a press on the page; a button a gate cable holds stays pressed when the page lets go (ORed, as a gate in
      // with its button on the device)
      const b = this.slots.get(slot);
      if (!b) return undefined;
      for (const id of m.ids) {
        b.held = m.value ? b.held | (1 << id) : b.held & ~(1 << id);
        if (b.pressed[id]) continue;
        b.p.Module._WEB_setButton(id, m.value ? 1 : 0);
      }
    } else if (m.type === "order") {
      this.setOrder(m);
    } else if (m.type === "cables") {
      this.setCables(m);
    } else if (m.type === "source") {
      this.useInput = m.kind === "input";
      this.source.kind = m.kind;
    } else if (m.type === "gain") {
      this.gain = Math.pow(10, m.db / 20);
    }
    return undefined;
  }

  /**
   * A `load`: while another slot plays, the master fades out over the next quantum and the build is
   * instantiated after it (D128); else at once, as the one-device page did. Loading into a slot that has a build
   * replaces it: the old build plays until its replacement starts instantiating, and its cables go with it
   * (silently: the page sends the list again after `ready`, D114). The slot keeps its place in the order; a new
   * slot joins at the end. Resolves once the build is ready or has failed (for the tests).
   */
  load(slot, m) {
    const token = (this.tokens.get(slot) || 0) + 1;
    this.tokens.set(slot, token);
    if (!this.order.includes(slot)) this.order.push(slot);
    const others = this.running().some(([s]) => s !== slot);
    if (others && this.fade > 0) return new Promise((resolve) => this.queue.push({ slot, m, token, resolve }));
    return this.start(slot, m, token);
  }

  /** Instantiate a load whose turn has come: drop the slot's old build, then build the new one. */
  async start(slot, m, token) {
    if (this.tokens.get(slot) !== token) return;
    this.drop(slot);
    this.inFlight++;
    try {
      const t0 = clock();
      const p = await instantiate(m.code, sampleRate);
      const ms = clock() - t0;
      if (this.tokens.get(slot) !== token) return; // unloaded, or loaded again, meanwhile
      const names = {}, values = {};
      for (let pid = 0; pid < 40; pid++) {
        const n = p.str(p.Module._WEB_getParameterName(pid));
        if (n) { names[pid] = n; values[pid] = p.Module._WEB_getParameter(pid); }
      }
      if (m.values) for (const [pid, v] of Object.entries(m.values)) p.Module._WEB_setParameter(+pid, v);
      // the slot's control values (the page's, else the build's defaults), its input parameters (registered, the
      // name not ending in ">"); a new build starts without cables (the page sends them again)
      const control = { ...values, ...(m.values || {}) };
      const inputs = Object.keys(names).map(Number).filter((pid) => !names[pid].endsWith(">"));
      this.slots.set(slot, { kind: "build", p, control, inputs, held: 0, cv: {}, gates: {}, pressed: {}, presses: {},
        seen: 0, peak: [0, 0] });
      if (this.slots.size === 1) this.dc.forEach((s) => { s.x = 0; s.y = 0; });
      this.port.postMessage({ type: "ready", id: m.id, slot, name: p.str(p.Module._WEB_getPatchName()), names, values, ms });
    } catch (err) {
      if (this.tokens.get(slot) === token) {
        this.port.postMessage({ type: "error", id: m.id, slot, message: String(err && err.message || err) });
      }
    } finally {
      this.inFlight--;
    }
  }

  /** Start every queued load (after the fade-out quantum, or when nothing plays any more). */
  flush() {
    const q = this.queue;
    this.queue = [];
    for (const l of q) this.start(l.slot, l.m, l.token).then(l.resolve, l.resolve);
  }

  /** Remove a slot's build and its cables, restoring what they drove in the other slots; returns the cables. */
  drop(slot) {
    const gone = this.cables.filter((k) => k.from.b === slot || k.to.b === slot);
    if (gone.length) this.cables = this.cables.filter((k) => !gone.includes(k));
    this.slots.delete(slot);
    this.release();
    return gone;
  }

  /** An `unload`: the slot leaves the map and the order (a pending load of it is cancelled); its cables are
   * answered as dropped, the others kept. */
  unload(slot, m) {
    this.tokens.set(slot, (this.tokens.get(slot) || 0) + 1);
    const queued = this.queue.filter((l) => l.slot === slot);
    this.queue = this.queue.filter((l) => l.slot !== slot);
    for (const l of queued) l.resolve();
    this.order = this.order.filter((s) => s !== slot);
    const gone = this.drop(slot);
    this.port.postMessage({ type: "cables", id: m.id, slot, cables: this.cables.map((k) => k.cable),
      dropped: gone.map((k) => ({ cable: k.cable, reason: "no such build" })) });
  }

  /** An `order`: the slots named, in that order (unknown or repeated ones left out), then any the list leaves
   * out, in their previous order, so no build stops by omission. */
  setOrder(m) {
    const seen = new Set(), next = [];
    for (const x of Array.isArray(m.slots) ? m.slots : []) {
      const s = slotId(x);
      if (s >= 0 && this.order.includes(s) && !seen.has(s)) { seen.add(s); next.push(s); }
    }
    for (const s of this.order) if (!seen.has(s)) next.push(s);
    this.order = next;
    this.port.postMessage({ type: "order", id: m.id, slots: next.slice() });
  }

  process(inputs, outputs) {
    const out = outputs[0];
    const n = out[0].length;
    const run = this.running();
    if (!run.length || n !== BLOCK) {
      for (const ch of out) ch.fill(0);
      if (this.queue.length) this.flush();
      return true;
    }
    // the source, once per quantum, for every slot (D127)
    const [sl, sr] = this.src;
    const input = inputs[0];
    if (this.useInput) {
      if (input && input.length) {
        sl.set(input[0]);
        sr.set(input[1] || input[0]);
      } else { sl.fill(0); sr.fill(0); }
    } else {
      this.source.fill(sl, sr, n);
    }
    const mix = this.mix;
    mix[0].fill(0); mix[1].fill(0);
    for (const [, b] of run) {
      const p = b.p;
      p.view(p.bufs[0]).set(sl);
      p.view(p.bufs[1]).set(sr);
      p.Module._WEB_processBlock(p.ins, p.outs);
      // the buttons a patch set in any block since the last meter message, so a gate output of a few ms shows
      b.seen |= p.Module._WEB_getButtons();
      for (let c = 0; c < 2; c++) {
        const o = p.view(p.bufs[2 + c]), d = mix[c];
        let pk = b.peak[c];
        for (let i = 0; i < n; i++) {
          const x = Number.isFinite(o[i]) ? o[i] : 0;
          d[i] += x;
          const a = Math.abs(x);
          if (a > pk) pk = a;
        }
        b.peak[c] = pk;
      }
    }
    // every build has run: the cables set the inputs for the next block
    if (this.cables.length) this.applyCables();
    // the master's fade: out over this quantum when loads wait, held at 0 while any instantiates, then in
    const g0 = this.fade;
    let g1 = g0;
    if (this.queue.length) g1 = 0;
    else if (this.inFlight === 0 && g0 < 1) g1 = Math.min(1, g0 + 1 / FADE_IN);
    const lim = Math.pow(10, -2 / 20);
    for (let c = 0; c < 2; c++) {
      const dst = out[c] || out[0], src = mix[c], s = this.dc[c];
      let pk = this.peak[c];
      for (let i = 0; i < n; i++) {
        const x = src[i];
        const y = x - s.x + this.dcR * s.y;
        s.x = x; s.y = y;
        let v = y * this.gain;
        if (g0 !== 1 || g1 !== 1) v *= g0 + (g1 - g0) * (i + 1) / n;
        const a = Math.abs(v);
        if (a > lim) v = Math.sign(v) * (lim + (1 - lim) * Math.tanh((a - lim) / (1 - lim)));
        dst[i] = v;
        if (a > pk) pk = a;
      }
      this.peak[c] = pk;
    }
    this.fade = g1;
    this.frames += n;
    if (this.frames >= sampleRate / 20) this.meter(run);
    // faded out: the waiting loads instantiate now (the stall falls between this quantum and the next)
    if (this.queue.length) this.flush();
    return true;
  }

  /** The meter message: the master's peaks, every slot's state, and slot 0's (else the first's) at the top
   * level, as the one-device page reads it. */
  meter(run) {
    const slots = {};
    for (const [s, b] of run) {
      const M = b.p.Module;
      const buttons = b.seen | M._WEB_getButtons();
      b.seen = 0;
      const values = {};
      for (let pid = 0; pid < 40; pid++) values[pid] = M._WEB_getParameter(pid);
      // each input parameter's effective value (its control plus its cables' CV, D104)
      const effective = {};
      for (const pid of b.inputs) effective[pid] = pid in b.cv ? clamp01(b.control[pid] + b.cv[pid]) : b.control[pid];
      slots[s] = { peak: b.peak.slice(), buttons, values, effective, presses: { ...b.presses } };
      b.peak = [0, 0];
    }
    const first = 0 in slots ? 0 : run[0][0], top = slots[first];
    const cables = this.cables.map((k) => ({ from: k.from.key, to: k.to.key, volts: k.volts, edges: k.edges }));
    this.port.postMessage({ type: "meter", peak: this.peak.slice(), slot: first, buttons: top.buttons,
      values: top.values, effective: top.effective, presses: top.presses, cables, slots });
    this.peak = [0, 0];
    this.frames = 0;
  }

  /** The specs of a `cables` message by slot: an array indexed by slot (an entry's `slot` overriding its index),
   * or an object keyed by slot. */
  static specs(builds) {
    const by = new Map();
    if (Array.isArray(builds)) builds.forEach((s, i) => { if (s) by.set(s.slot !== undefined ? slotId(s.slot) : i, s); });
    else if (builds && typeof builds === "object") for (const [k, s] of Object.entries(builds)) if (s) by.set(slotId(k), s);
    return by;
  }

  /** The `cables` message: resolve every slot's jacks, keep the cables that can be made, restore the rest. */
  setCables(m) {
    const specs = OwlProcessor.specs(m.builds);
    const roles = new Map();
    for (const s of this.slots.keys()) roles.set(s, specs.has(s) ? resolveJacks(specs.get(s)) : {});
    const kept = [], dropped = [];
    for (const c of Array.isArray(m.cables) ? m.cables : []) {
      const fb = c && c.from ? slotId(c.from.build) : -1, tb = c && c.to ? slotId(c.to.build) : -1;
      const a = roles.has(fb) ? roles.get(fb)[c.from.jack] : undefined, z = roles.has(tb) ? roles.get(tb)[c.to.jack] : undefined;
      const missing = [fb, tb].find((s) => !this.slots.has(s));
      const why = missing !== undefined ? (this.order.includes(missing) ? "its build is loading" : "no such build") : cableProblem(a, z);
      if (why) { dropped.push({ cable: c, reason: why }); continue; }
      kept.push({ cable: c, from: { b: fb, key: `${fb}:${c.from.jack}`, role: a }, to: { b: tb, key: `${tb}:${c.to.jack}`, role: z },
        volts: 0, high: false, edges: 0 });
    }
    this.cables = kept;
    this.gains = m.gains || {};
    // the presses of each gate input, counted from this list on (the meter reports them)
    for (const b of this.slots.values()) b.presses = {};
    this.release();
    this.port.postMessage({ type: "cables", id: m.id, cables: kept.map((k) => k.cable), dropped });
  }

  /** What no cable drives now goes back to its control: the parameters' values, the gates' buttons. */
  release() {
    for (const [i, b] of this.slots) {
      for (const pid of Object.keys(b.cv).map(Number)) {
        if (this.cables.some((k) => k.to.b === i && k.to.role.signal === "cv" && k.to.role.pid === pid)) continue;
        delete b.cv[pid];
        b.p.Module._WEB_setParameter(pid, b.control[pid] ?? 0);
      }
      for (const key of Object.keys(b.gates)) {
        if (!this.cables.some((k) => k.to.key === key)) this.gate(b, key, null, false);
      }
    }
  }

  /** After every build has run: read each cable's source, sum per input, and set the inputs for the next block. */
  applyCables() {
    const ins = new Map();
    for (const k of this.cables) {
      const src = this.slots.get(k.from.b).p.Module, r = k.from.role;
      let volts = 0;
      if (r.signal === "gate") volts = r.bit !== null && (src._WEB_getButtons() & (1 << r.bit)) ? r.vmax || 0 : 0;
      else if (r.pid !== null) volts = outVolts(src._WEB_getParameter(r.pid), r.vmax);
      const high = volts > 0;
      if (high && !k.high) k.edges++;
      k.high = high;
      k.volts = volts;
      const e = ins.get(k.to.key) || { b: k.to.b, key: k.to.key, role: k.to.role, volts: 0, high: false };
      if (r.signal === "gate") e.high = e.high || gateHigh(volts, e.role.vmax);
      else e.volts += volts;
      ins.set(k.to.key, e);
    }
    const sums = new Map(); // "<build>:<pid>" -> the CV fraction of every input jack on that parameter
    for (const e of ins.values()) {
      const b = this.slots.get(e.b), r = e.role;
      if (r.signal === "gate") { this.gate(b, e.key, r.presses, e.high); continue; }
      if (r.pid === null) continue;
      const f = cvFraction(e.volts, r.vmax, this.attenuation(b, e.key, r));
      const s = `${e.b}:${r.pid}`;
      sums.set(s, (sums.get(s) || 0) + f);
    }
    for (const [s, f] of sums) {
      const [i, pid] = s.split(":").map(Number), b = this.slots.get(i);
      b.cv[pid] = f;
      b.p.Module._WEB_setParameter(pid, clamp01((b.control[pid] ?? 0) + f));
    }
  }

  /** An input's attenuation: the Witch's from its BA..BD parameter (else the firmware's default), the Lich's and
   * Modular's pots from the page's gains (D115: fully open until the page makes them live). */
  attenuation(b, key, r) {
    const a = r.atten;
    if (!a) return 1;
    if (a.pid !== undefined) return b.control[a.pid] ?? a.init;
    return this.gains[key] ?? a.pot ?? 1;
  }

  /** A gate input `key` of build `b` goes high or low: it presses its buttons, or lets go of those the page does
   * not hold. `b.gates[key]` holds the buttons of a high one; `b.pressed` counts the gate inputs on each button. */
  gate(b, key, presses, high) {
    const was = b.gates[key];
    if (!!was === high) return;
    const ids = high ? presses : was;
    if (high) {
      b.gates[key] = ids;
      b.presses[key] = (b.presses[key] || 0) + 1;
    } else delete b.gates[key];
    for (const id of ids) {
      const n = (b.pressed[id] || 0) + (high ? 1 : -1);
      if (n > 0) b.pressed[id] = n; else delete b.pressed[id];
      // a button already pressed (by another gate, or held on the page) is not pressed again; one still held stays
      if (high ? n === 1 && !(b.held & (1 << id)) : n <= 0 && !(b.held & (1 << id))) b.p.Module._WEB_setButton(id, high ? 1 : 0);
    }
  }
}

registerProcessor("owl-processor", OwlProcessor);
