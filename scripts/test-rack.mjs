#!/usr/bin/env node
// test-rack.mjs: the rack worklet's slots and cables (graphical patching, phase 1 and tasks R1 and R2; web/owl-worklet.js), in node, no
// browser, for the gate (scripts/check.sh; about 4 s). GPLv3, owl-gen-patches.
//
// - The jack data (web/devices.js): every jack and Magus port has a stable id, unique on its device, a signal and a
//   direction; every device has its volts (docs/devices.md, Voltages).
// - The scaling table (D104): an output at full scale reaches each kind of destination with the expected fraction,
//   for every output jack of every device into every input jack of every device (CV to CV, gate to gate, D106);
//   half scale gives half, a non-finite value counts as 0, the inputs clamp to their range; audio to audio is
//   accepted with each jack's channel (R2), unlike signals and MIDI are refused.
// - One build in the worklet (offset-spline-random and bernoulli-gate, Faust route, on the Lich): with an empty
//   `cables` list the output is bit for bit that of a worklet that never got one; a CV cable from CV out 1 into
//   CV A in moves Parameter A's effective value, and removing it restores the control's value in the build; a
//   gate cable from the gate out into gate in 1 presses the button once per gate. These are the one-device
//   page's slotless messages (slot 0).
// - Several builds in slots (task R1, D126-D128): every build's instantiate time, printed (for the fade, D128);
//   three builds with a loop of cables in two orders and two builds both ways, each destination seeing its
//   source's previous block, and the rack's output the same in either order; an unload leaves the other slots'
//   output unchanged block by block (or as removing its cables would), answered "no such build"; a replaced slot
//   keeps its place and loses its cables; the fade out and in around a load; slotless loads and params are slot
//   0's; the order message; the scaling table through cables between slots for every pair of devices with CV;
//   gates from every device's gate out into every device's gate in, the edges out counted as presses.
// - Audio cables, the player and the speaker (task R2, D133-D137): the processing order (topological, ties by the
//   row, loops cut at their first slot); player -> device -> speaker matches an offline render of the build fed
//   the source, bit for bit, and its master the patch page's; two devices in a chain give the same output in
//   both row orders, the second hearing the first's same block; cables into one mono input are summed and
//   clamped to -1..1, an input without a cable is silent once the rack has a player; the Witch's stereo In and Out
//   (one cable L, two L and R, a named channel, a third refused); a feedback loop of two builds stays finite and
//   within -1..1 at every input for 60 s of audio, the cables closing it one block late; unloading a middle device
//   silences its downstream input while the others run on unchanged; the meter's player and speaker peaks.
//
// The worklet is loaded as the browser does (its text, evaluated in a scope with AudioWorkletProcessor,
// registerProcessor, sampleRate and currentTime); its helpers are read from that scope.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const WEB = path.join(ROOT, "web");
const { DEVICES } = await import(path.join(WEB, "devices.js"));
const data = JSON.parse(fs.readFileSync(path.join(WEB, "data", "models.json"), "utf8"));

const fails = [];
const expect = (cond, what) => { if (!cond) fails.push(what); };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

// ---------------------------------------------------------------- the worklet, in a scope of its own

function worklet() {
  const scope = { sampleRate: 48000, currentTime: 0, console, performance, processors: {} };
  scope.AudioWorkletProcessor = class {
    constructor() { this.posts = []; this.port = { postMessage: (m) => this.posts.push(m), onmessage: null }; }
  };
  scope.registerProcessor = (name, cls) => { scope.processors[name] = cls; };
  vm.createContext(scope);
  vm.runInContext(fs.readFileSync(path.join(WEB, "owl-worklet.js"), "utf8"), scope, { filename: "owl-worklet.js" });
  return scope;
}
const W = worklet();

// a build's spec, as web/app.js sendCables() makes it
function spec(device, model) {
  const d = DEVICES[device];
  const keys = ["id", "signal", "dir", "via", "presses", "atten", "outs", "ch"];
  const jacks = d.controls.filter((c) => c.id && c.signal)
    .map((c) => Object.fromEntries(keys.filter((k) => c[k] !== undefined).map((k) => [k, c[k]])));
  return { device, volts: d.volts, jacks, map: model ? model.devices[device] : {},
    params: model ? model.parameters.map((p) => ({ name: p.name, pid: p.pid })) : [],
    outputs: model ? (model.outputs || []).map((o) => ({ pid: o.pid, button: o.button, at: o.devices[device] })) : [] };
}

// ---------------------------------------------------------------- the jack data

const SIGNALS = ["audio", "cv", "gate", "midi"], DIRS = ["in", "out", "io"];
for (const [name, d] of Object.entries(DEVICES)) {
  const js = d.controls.filter((c) => c.kind === "jack" || c.kind === "port");
  const ids = new Set();
  for (const c of js) {
    const what = `${name} ${c.name || c.label || `port ${c.port}`}`;
    expect(typeof c.id === "string" && /^[A-Za-z0-9]+$/.test(c.id), `${what}: no stable id`);
    expect(!ids.has(c.id), `${name}: jack id ${c.id} twice`);
    ids.add(c.id);
    expect(SIGNALS.includes(c.signal), `${what}: signal ${c.signal}`);
    expect(DIRS.includes(c.dir), `${what}: dir ${c.dir}`);
    expect(!!c.out === (c.dir === "out"), `${what}: dir ${c.dir} but out ${!!c.out}`);
    if (c.dir !== "out" && c.signal === "gate") expect(Array.isArray(c.presses || []), `${what}: presses`);
  }
  const v = d.volts;
  expect(v && typeof v.source === "string" && v.source.includes("docs/devices.md"), `${name}: volts without a source`);
  for (const k of ["cvIn", "cvOut", "gateIn", "gateOut", "audio"]) expect(v && (v[k] === null || v[k] > 0), `${name}: volts.${k} ${v && v[k]}`);
}

// ---------------------------------------------------------------- the scaling table

// the operator's ranges (docs/devices.md, Voltages): full-scale CV out in volts, the gate level, and what a full
// CV reaches at each kind of input: 10 V inputs take 10 V as 1 and the Witch's 5 V as 0.5; the Witch's 0-5 V
// input takes either as 1 (clamped), times its attenuation at power-on (2186 / 4096, D67)
const WITCH = 2186 / 4096;
const CV_OUT = { Genius: 10, Witch: 5, Magus: 10, Lich: 10 };
const CV_FRACTION = {
  Genius: { Genius: 1, Modular: 1, Magus: 1, Lich: 1, Witch: WITCH },
  Magus: { Genius: 1, Modular: 1, Magus: 1, Lich: 1, Witch: WITCH },
  Lich: { Genius: 1, Modular: 1, Magus: 1, Lich: 1, Witch: WITCH },
  Witch: { Genius: 0.5, Modular: 0.5, Magus: 0.5, Lich: 0.5, Witch: WITCH },
};
// a 5 V gate fires every 2 V Schmitt trigger input; the Witch has no gate input the firmware reads, the Magus none
const GATE_FIRES = { Genius: true, Modular: true, Lich: true, Witch: false };

// every jack's role on its device; a Magus port both ways (an output when a model routes one to it)
function roles(device) {
  const s = spec(device);
  const ins = W.resolveJacks(s);
  const outs = W.resolveJacks({ ...s, outputs: s.jacks.filter((j) => j.dir === "io" && j.outs).map((j, i) => ({ pid: i, at: j.outs[0] })) });
  return { ins: Object.entries(ins).filter(([, r]) => r.dir === "in"), outs: Object.entries({ ...ins, ...outs }).filter(([, r]) => r.dir === "out") };
}
// the table is D104's with the hardware pots fully open; their default, closed (D179), is checked apart
const attenuation = (r) => (!r.atten ? 1 : r.atten.pid !== undefined ? r.atten.init : 1);
for (const d of ["Lich", "Modular"]) for (const [id, r] of Object.entries(W.resolveJacks(spec(d)))) {
  if (r.atten && r.atten.pid === undefined) expect(r.atten.pot === 0, `${d} ${id}: its attenuator's default is ${r.atten.pot}, not closed (D179)`);
}
const table = [];
let pairs = 0, audioPairs = 0;
for (const src of Object.keys(DEVICES)) {
  for (const [sid, a] of roles(src).outs) {
    if (a.signal === "cv") expect(a.vmax === CV_OUT[src], `${src} ${sid}: CV out reaches ${a.vmax} V, docs/devices.md says ${CV_OUT[src]}`);
    if (a.signal === "gate") expect(a.vmax === 5, `${src} ${sid}: gate out ${a.vmax} V, docs/devices.md says 5`);
    for (const dst of Object.keys(DEVICES)) {
      for (const [did, z] of roles(dst).ins) {
        const problem = W.cableProblem(a, z);
        if (a.signal !== z.signal || a.signal === "midi") {
          expect(problem !== null, `${src} ${sid} -> ${dst} ${did}: ${a.signal} to ${z.signal} accepted`);
          continue;
        }
        if (a.signal === "audio") {
          // audio to audio, full scale to full scale (ESC10); each jack one channel, the Witch's stereo ones "LR"
          expect(problem === null, `${src} ${sid} -> ${dst} ${did}: audio refused (${problem})`);
          expect([a.ch, z.ch].every((c) => c === 0 || c === 1 || c === "LR"), `${src} ${sid} -> ${dst} ${did}: channels ${a.ch}, ${z.ch}`);
          audioPairs++;
          continue;
        }
        expect(problem === null, `${src} ${sid} -> ${dst} ${did}: refused (${problem})`);
        pairs++;
        if (a.signal === "cv") {
          const full = W.outVolts(1, a.vmax), f = W.cvFraction(full, z.vmax, attenuation(z));
          const want = CV_FRACTION[src][dst];
          expect(near(f, want), `${src} ${sid} (${full} V) -> ${dst} ${did}: ${f.toFixed(4)}, expected ${want.toFixed(4)}`);
          const half = W.cvFraction(W.outVolts(0.5, a.vmax), z.vmax, attenuation(z));
          expect(near(half, want === WITCH && src !== "Witch" ? WITCH : want / 2), `${src} ${sid} -> ${dst} ${did}: half scale gives ${half.toFixed(4)}`);
          table.push([src, sid, dst, did, f]);
        } else {
          const fires = W.gateHigh(W.outVolts(1, a.vmax), z.vmax);
          expect(fires === GATE_FIRES[dst], `${src} ${sid} -> ${dst} ${did}: a high gate ${fires ? "fires" : "does not fire"}`);
          expect(!W.gateHigh(0, z.vmax), `${src} ${sid} -> ${dst} ${did}: a low gate fires`);
        }
      }
    }
  }
}
expect(pairs > 300, `only ${pairs} like-to-like jack pairs`);
// sanitising and clamping
expect(W.outVolts(NaN, 10) === 0 && W.outVolts(Infinity, 10) === 0 && W.outVolts(-1, 10) === 0 && W.outVolts(2, 10) === 10, "outVolts does not sanitise and clamp");
expect(W.cvFraction(NaN, 10) === 0 && W.cvFraction(-5, 10) === 0 && W.cvFraction(25, 10) === 1 && W.cvFraction(5, null) === 0, "cvFraction does not sanitise and clamp");
expect(W.cvFraction(10, 10, 0.25) === 0.25, "cvFraction ignores the attenuation");

// ---------------------------------------------------------------- one build in the worklet

const model = (id) => data.models.find((m) => m.model === id);
const clamp = (v) => Math.min(1, Math.max(0, v));
const pos = (p, x) => (p.scale === "log" && p.min > 0 && p.max > p.min) ? Math.log(x / p.min) / Math.log(p.max / p.min)
  : (p.max === p.min ? 0 : (x - p.min) / (p.max - p.min));

async function processor(m, device, values) {
  const P = new W.processors["owl-processor"]();
  const code = fs.readFileSync(path.join(WEB, m.files.faust), "utf8");
  await P.message({ type: "load", id: 1, code, values });
  const ready = P.posts.find((x) => x.type === "ready");
  if (!ready) throw new Error(`${m.model}: no ready (${JSON.stringify(P.posts.slice(-1))})`);
  P.message({ type: "source", kind: "clock" });
  const out = [new Float32Array(128), new Float32Array(128)];
  P.run = (n, sink) => {
    for (let i = 0; i < n; i++) {
      P.process([[]], [out]);
      if (sink) sink.push(Float32Array.from(out[0]), Float32Array.from(out[1]));
    }
  };
  P.spec = spec(device, m);
  P.send = (cables) => { P.message({ type: "cables", id: 2, builds: [P.spec], cables, gains: openPots([P.spec]) }); return P.posts[P.posts.length - 1]; };
  return P;
}

/** The gains that open every hardware pot of `specs` (by slot) fully: the tests below were written for the pots
 * fully open, the page's default before D179 (closed now); a test's own gains override them. */
function openPots(specs) {
  const g = {};
  for (const [slot, s] of Object.entries(specs)) { if (s) for (const j of s.jacks || []) if (j.atten && j.atten.pot !== undefined) g[`${slot}:${j.id}`] = 1; }
  return g;
}

let gateCounts = "";
const osr = model("offset-spline-random");
const vals = Object.fromEntries(osr.parameters.map((p) => [p.pid, clamp(pos(p, p.init))]));
// an empty list changes nothing: the same output, bit for bit
{
  const a = await processor(osr, "Lich", vals), b = await processor(osr, "Lich", vals);
  b.send([]);
  const sa = [], sb = [];
  a.run(400, sa); b.run(400, sb);
  expect(sa.every((x, i) => x.every((v, k) => Object.is(v, sb[i][k]))), "offset-spline-random: an empty cables list changes the output");
}
// a CV cable from CV out 1 (spline>, Parameter F) into CV A in (Parameter A) moves A; removing it restores A
{
  const P = await processor(osr, "Lich", vals);
  const pA = osr.parameters.find((p) => osr.devices.Lich[p.name].knob === "A");
  const ans = P.send([{ from: { build: 0, jack: "cv1o" }, to: { build: 0, jack: "cvAi" } },
    { from: { build: 0, jack: "inL" }, to: { build: 0, jack: "cvBi" } }]);
  expect(ans.type === "cables" && ans.cables.length === 1 && ans.dropped.length === 1, `offset-spline-random: the worklet kept ${JSON.stringify(ans)}`);
  const control = vals[pA.pid], M = P.patch.Module;
  let moved = 0, worst = 0;
  for (let i = 0; i < 2000; i++) {
    P.run(1);
    const want = clamp(control + W.cvFraction(W.outVolts(M._WEB_getParameter(5), 10), 10));
    // the value set after this block, read back from the build (12 bits)
    worst = Math.max(worst, Math.abs(M._WEB_getParameter(pA.pid) - want));
    if (Math.abs(M._WEB_getParameter(pA.pid) - control) > 1 / 4096) moved++;
  }
  expect(moved > 100, `offset-spline-random: CV out 1 -> CV A moved ${pA.name} in ${moved} of 2000 blocks`);
  expect(worst <= 1 / 4096, `offset-spline-random: ${pA.name} off its control + CV by ${worst}`);
  P.send([]);
  P.run(2);
  expect(Math.abs(M._WEB_getParameter(pA.pid) - control) <= 1 / 4096, `offset-spline-random: ${pA.name} not restored (${M._WEB_getParameter(pA.pid)} vs ${control})`);
  // the meter reports the effective value
  P.posts.length = 0; P.run(400);
  const meter = P.posts.filter((x) => x.type === "meter").pop();
  expect(meter && near(meter.effective[pA.pid], control) && !meter.cables.length, "offset-spline-random: the meter's effective value is not the control's");
}
// a gate cable from the gate out (gate1>, the Pushbutton) into gate in 1 (Pushbutton and Button A) presses once per gate
{
  const bg = model("bernoulli-gate");
  const bv = Object.fromEntries(bg.parameters.map((p) => [p.pid, clamp(pos(p, p.init))]));
  const P = await processor(bg, "Lich", bv);
  // the clock on audio in 1 triggers it (external mode); each gate out A comes back into gate in 1 a block later
  P.send([{ from: { build: 0, jack: "go" }, to: { build: 0, jack: "g1i" } }]);
  P.posts.length = 0;
  // Button A's rising edges in the build's own button state, between blocks
  let seen = 0, was = false;
  for (let i = 0; i < 4000; i++) {
    P.run(1);
    const on = (P.patch.Module._WEB_getButtons() & (1 << 4)) !== 0;
    if (on && !was) seen++;
    was = on;
  }
  const meter = P.posts.filter((x) => x.type === "meter").pop();
  const edges = meter.cables[0].edges, presses = meter.presses["0:g1i"] || 0;
  expect(edges > 10 && edges === presses && presses === seen, `bernoulli-gate: ${edges} gates out, ${presses} presses of gate in 1, ${seen} seen by the build`);
  gateCounts = `bernoulli-gate on the Lich: ${edges} gates out, ${presses} presses of gate in 1`;
}

// ---------------------------------------------------------------- several builds: the rack's slots (task R1)

const codes = new Map();
const codeOf = (m, route) => {
  const f = path.join(WEB, m.files[route]);
  if (!codes.has(f)) codes.set(f, fs.readFileSync(f, "utf8"));
  return codes.get(f);
};
const defaults = (m) => Object.fromEntries(m.parameters.map((p) => [p.pid, clamp(pos(p, p.init))]));

/** An empty rack playing the clock: `put` loads a build into a slot (one quantum of fade-out first when another
 * slot plays), `send` patches cables, `run` processes quanta and records every slot's outputs. */
function rack(kind = "clock") {
  const P = new W.processors["owl-processor"]();
  P.message({ type: "source", kind });
  P.specs = {};
  P.devices = {};
  P.trace = [];
  const out = [new Float32Array(128), new Float32Array(128)];
  P.put = async (slot, m, device, route = "faust", values = defaults(m)) => {
    const pr = P.message({ type: "load", id: 100 + slot, slot, code: codeOf(m, route), values });
    if (P.queue.length) P.run(1);
    await pr;
    const ready = P.posts.filter((x) => x.type === "ready" && x.slot === slot).pop();
    if (!ready) throw new Error(`${m.model} into slot ${slot}: no ready (${JSON.stringify(P.posts.slice(-1))})`);
    P.specs[slot] = spec(device, m);
    P.devices[slot] = device;
    return ready;
  };
  P.send = (cables, gains = {}) => {
    P.message({ type: "cables", id: 7, builds: P.specs, cables, gains: { ...openPots(P.specs), ...gains } });
    return P.posts[P.posts.length - 1];
  };
  P.run = (n, record) => {
    for (let i = 0; i < n; i++) {
      P.process([[]], [out]);
      if (record) {
        const row = { master: [Float32Array.from(out[0]), Float32Array.from(out[1])] };
        for (const [s, b] of P.slots) {
          const o = b.kind === "build" ? [b.p.view(b.p.bufs[2]), b.p.view(b.p.bufs[3])] : b.out || b.buf;
          row[s] = o.map((x) => Float32Array.from(x));
        }
        P.trace.push(row);
      }
    }
  };
  return P;
}
const same = (a, b) => a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
const cable = (fs_, fj, ts, tj) => ({ from: { build: fs_, jack: fj }, to: { build: ts, jack: tj } });

// a CV input of `device` that drives a parameter of model `m` (its jack id and the pid), the first in panel order
function cvIn(device, m) {
  const r = W.resolveJacks(spec(device, m));
  const hit = Object.entries(r).find(([, x]) => x.dir === "in" && x.signal === "cv" && x.pid !== null);
  return hit ? { jack: hit[0], pid: hit[1].pid } : null;
}
// the CV output jack a model's output `pid` is routed to on `device`
function cvOut(device, m, pid = 5) {
  const r = W.resolveJacks(spec(device, m));
  const hit = Object.entries(r).find(([, x]) => x.dir === "out" && x.signal === "cv" && x.pid === pid);
  return hit ? hit[0] : null;
}

const VIN = { Modular: 10, Genius: 10, Witch: 5, Magus: 10, Lich: 10 };
const slotNotes = [];

// the instantiate time of every build (docs/patching-multi.md section 2, the fade, D128), one at a time
// the time of each part (make check is kept fast)
const laps = [];
let lapT = performance.now();
const lap = (k) => { const t = performance.now(); laps.push(`${k} ${((t - lapT) / 1000).toFixed(1)} s`); lapT = t; };
const inst = [];
for (const m of data.models) {
  for (const route of Object.keys(m.files)) {
    const P = rack();
    const ready = await P.put(0, m, "Lich", route);
    expect(typeof ready.ms === "number" && ready.ms >= 0, `${m.model} ${route}: ready without its instantiate time`);
    inst.push([`${m.model}.${route}`, ready.ms]);
  }
}
lap("instantiate");
inst.sort((a, b) => b[1] - a[1]);
const med = inst[Math.floor(inst.length / 2)][1];
console.log(`test-rack: instantiate (${inst.length} builds, ms): median ${med.toFixed(1)}, max ${inst[0][1].toFixed(1)} (${inst[0][0]}); ` +
  inst.map(([k, t]) => `${k} ${t.toFixed(1)}`).join(", "));

// two and three builds, cables between them, both orders: every cable one block late, and the rack's output
// the same in either order (ESC10: one block late on every cable)
{
  const order3 = async (order) => {
    const P = rack();
    await P.put(0, osr, "Lich");
    await P.put(1, osr, "Genius");
    await P.put(2, osr, "Magus");
    P.message({ type: "order", id: 9, slots: order });
    const ans = P.posts.filter((x) => x.type === "order").pop();
    expect(ans && same(ans.slots, order), `order ${order}: answered ${JSON.stringify(ans)}`);
    const into = { 1: cvIn("Genius", osr), 2: cvIn("Magus", osr), 0: cvIn("Lich", osr) };
    const cs = [cable(0, cvOut("Lich", osr), 1, into[1].jack), cable(1, cvOut("Genius", osr), 2, into[2].jack),
      cable(2, cvOut("Magus", osr), 0, into[0].jack)];
    const ok = P.send(cs);
    expect(ok.cables.length === 3 && !ok.dropped.length, `three builds: ${JSON.stringify(ok.dropped)}`);
    // what each destination sees when its block runs, and each source's output after its block
    const seen = { 0: [], 1: [], 2: [] }, sent = { 0: [], 1: [], 2: [] };
    for (const s of [0, 1, 2]) {
      const M = P.slots.get(s).p.Module, f = M._WEB_processBlock;
      M._WEB_processBlock = (a, b) => { seen[s].push(M._WEB_getParameter(into[s].pid)); const r = f(a, b); sent[s].push(M._WEB_getParameter(5)); return r; };
    }
    P.run(800, true);
    let late = 0, moved = 0;
    for (const [src, dst] of [[0, 1], [1, 2], [2, 0]]) {
      const control = P.slots.get(dst).control[into[dst].pid];
      for (let n = 1; n < 800; n++) {
        const want = clamp(control + W.cvFraction(W.outVolts(sent[src][n - 1], 10), 10));
        if (Math.abs(seen[dst][n] - want) > 1 / 4096) late++;
        if (Math.abs(seen[dst][n] - control) > 1 / 4096) moved++;
      }
    }
    expect(late === 0, `order ${order}: ${late} blocks where a destination did not see its source's previous block`);
    expect(moved > 150, `order ${order}: the cables moved their destinations in only ${moved} blocks`);
    return P;
  };
  const a = await order3([0, 1, 2]), b = await order3([2, 1, 0]);
  let diff = 0;
  for (let n = 0; n < 800; n++) for (const s of [0, 1, 2]) if (!same(a.trace[n][s][0], b.trace[n][s][0])) diff++;
  expect(diff === 0, `three builds: ${diff} blocks differ between the orders 0,1,2 and 2,1,0`);
  // two builds, forward and backward
  for (const order of [[0, 1], [1, 0]]) {
    const P = rack();
    await P.put(0, osr, "Lich");
    await P.put(1, osr, "Lich");
    P.message({ type: "order", slots: order });
    P.send([cable(0, "cv1o", 1, "cvAi"), cable(1, "cv1o", 0, "cvBi")]);
    const pA = cvIn("Lich", osr).pid, pB = W.resolveJacks(spec("Lich", osr)).cvBi.pid;
    const seen = { 0: [], 1: [] }, sent = { 0: [], 1: [] }, pid = { 0: pB, 1: pA };
    for (const s of [0, 1]) {
      const M = P.slots.get(s).p.Module, f = M._WEB_processBlock;
      M._WEB_processBlock = (x, y) => { seen[s].push(M._WEB_getParameter(pid[s])); const r = f(x, y); sent[s].push(M._WEB_getParameter(5)); return r; };
    }
    P.run(800);
    let late = 0;
    for (const [src, dst] of [[0, 1], [1, 0]]) {
      const control = P.slots.get(dst).control[pid[dst]];
      for (let n = 1; n < 800; n++) if (Math.abs(seen[dst][n] - clamp(control + W.cvFraction(W.outVolts(sent[src][n - 1], 10), 10))) > 1 / 4096) late++;
    }
    expect(late === 0, `two builds, order ${order}: ${late} blocks not one block late`);
  }
  slotNotes.push("3 builds in 2 orders and 2 builds both ways one block late");
}
lap("orders");

// unload: the others' output unchanged block by block, the unloaded slot's cables dropped as "no such build"
{
  const three = async () => {
    const P = rack();
    await P.put(0, osr, "Lich");
    await P.put(1, osr, "Genius");
    await P.put(2, model("bernoulli-gate"), "Lich");
    return P;
  };
  // (a) slot 2 only listens: unloading it changes nothing in 0 and 1
  const ref = await three(), P = await three();
  const cs = [cable(0, "cv1o", 1, "cvAi"), cable(0, "cv1o", 2, "cvAi")];
  ref.send(cs); P.send(cs);
  ref.run(200); P.run(200);
  P.posts.length = 0;
  P.message({ type: "unload", id: 11, slot: 2 });
  const ans = P.posts.find((x) => x.type === "cables");
  expect(ans && ans.id === 11 && ans.slot === 2 && ans.cables.length === 1 && ans.dropped.length === 1 && ans.dropped[0].reason === "no such build",
    `unload: answered ${JSON.stringify(ans)}`);
  expect(!P.slots.has(2) && same(P.order, [0, 1]), `unload: slot 2 still in the rack (${P.order})`);
  ref.trace = []; P.trace = [];
  ref.run(600, true); P.run(600, true);
  let diff = 0;
  for (let n = 0; n < 600; n++) for (const s of [0, 1]) for (const c of [0, 1]) if (!same(ref.trace[n][s][c], P.trace[n][s][c])) diff++;
  expect(diff === 0, `unload: ${diff} blocks of slots 0 and 1 changed`);
  // (b) slot 2 drives slot 1: unloading it is removing its cable (slot 1's parameter back to its control)
  const ref2 = await three(), Q = await three();
  const cs2 = [cable(0, "cv1o", 1, "cvAi"), cable(2, "cv1o", 1, "cvBi")];
  ref2.send(cs2); Q.send(cs2);
  ref2.run(200); Q.run(200);
  Q.message({ type: "unload", slot: 2 });
  ref2.send([cs2[0]]);
  ref2.trace = []; Q.trace = [];
  ref2.run(600, true); Q.run(600, true);
  diff = 0;
  for (let n = 0; n < 600; n++) for (const s of [0, 1]) for (const c of [0, 1]) if (!same(ref2.trace[n][s][c], Q.trace[n][s][c])) diff++;
  expect(diff === 0, `unload of a source: ${diff} blocks differ from removing its cable`);
  const pB = cvIn("Genius", osr) && W.resolveJacks(spec("Genius", osr)).cvBi.pid;
  expect(pB === null || !(pB in Q.slots.get(1).cv), "unload of a source: its destination keeps the CV");
  // a load into slot 2 again: the rack keeps playing; replacing slot 1 drops its cables, keeps the others
  await Q.put(2, osr, "Witch");
  Q.send([cable(0, "cv1o", 1, "cvAi"), cable(0, "cv1o", 2, "cvAi")]);
  await Q.put(1, model("bernoulli-gate"), "Genius");
  expect(Q.cables.length === 1 && Q.cables[0].to.b === 2, `replacing slot 1 left ${Q.cables.length} cables`);
  expect(same(Q.order, [0, 1, 2]), `replacing slot 1 moved it (${Q.order})`);
  slotNotes.push("unload unchanged");
}
lap("unload");

// the fade: out over the quantum before a load, in over FADE_IN quanta after it
{
  const P = rack("sine");
  await P.put(0, osr, "Lich");
  P.run(50);
  const pr = P.message({ type: "load", id: 3, slot: 1, code: codeOf(osr, "faust"), values: defaults(osr) });
  expect(P.queue.length === 1, "a load while another slot plays did not wait for the fade");
  P.trace = [];
  P.run(1, true);
  await pr;
  const last = P.trace[0].master[0][127], first = P.trace[0].master[0][0];
  expect(last === 0 && P.fade === 0, `fade-out: the quantum ends at ${last} (fade ${P.fade})`);
  const steps = [];
  for (let i = 0; i < 5; i++) { P.run(1); steps.push(P.fade); }
  expect(same(steps, [0.25, 0.5, 0.75, 1, 1]), `fade-in: ${steps}`);
  expect(first !== 0, "fade-out: the rack was silent before the load");
  // a load into an empty rack, or replacing the only build, does not wait (the patch page)
  const Q = rack();
  const q = Q.message({ type: "load", id: 4, code: codeOf(osr, "faust") });
  expect(Q.queue.length === 0, "a load into an empty rack waited");
  await q;
  const r = Q.message({ type: "load", id: 5, code: codeOf(osr, "gen") });
  expect(Q.queue.length === 0, "replacing the only build waited");
  await r;
  expect(Q.fade === 1 && Q.posts.filter((x) => x.type === "ready").map((x) => x.slot).join() === "0,0", "slotless loads are not slot 0");
  // a bad slot, an order with unknown and repeated slots
  Q.message({ type: "param", slot: -1, pid: 0, value: 0.5 });
  expect(Q.posts[Q.posts.length - 1].type === "error", "a bad slot is not refused");
  await Q.put(3, osr, "Lich");
  Q.message({ type: "order", slots: [3, 9, 3] });
  expect(same(Q.posts[Q.posts.length - 1].slots, [3, 0]), `order [3, 9, 3] gave ${JSON.stringify(Q.posts[Q.posts.length - 1])}`);
  // a slotless param moves slot 0 only; the meter names the slots
  const M0 = Q.slots.get(0).p.Module, M3 = Q.slots.get(3).p.Module, v3 = M3._WEB_getParameter(0);
  Q.message({ type: "param", pid: 0, value: 0.125 });
  expect(Math.abs(M0._WEB_getParameter(0) - 0.125) <= 1 / 4096 && M3._WEB_getParameter(0) === v3, "a slotless param is not slot 0's");
  Q.posts.length = 0; Q.run(400);
  const meter = Q.posts.filter((x) => x.type === "meter").pop();
  expect(meter && meter.slot === 0 && meter.slots[0] && meter.slots[3] && Math.abs(meter.effective[0] - 0.125) < 1e-9,
    `meter: ${meter && JSON.stringify(Object.keys(meter.slots || {}))}`);
  slotNotes.push("fade");
}
lap("fade");

// the scaling table across devices, through cables between slots: a full-scale output's share of each input
{
  const P = rack();
  const srcs = ["Genius", "Witch", "Magus", "Lich"], dsts = ["Modular", "Genius", "Witch", "Magus", "Lich"];
  let s = 0;
  const at = {};
  for (const d of srcs) { at[`s${d}`] = s; await P.put(s++, osr, d); }
  for (const d of dsts) { at[`d${d}`] = s; await P.put(s++, osr, d); }
  let n = 0;
  for (const src of srcs) {
    for (const dst of dsts) {
      const a = at[`s${src}`], z = at[`d${dst}`], j = cvIn(dst, osr), o = cvOut(src, osr);
      expect(o && j, `${src} -> ${dst}: no CV out or in for offset-spline-random`);
      if (!o || !j) continue;
      const ans = P.send([cable(a, o, z, j.jack)], { [`${z}:${j.jack}`]: 1 });
      expect(ans.cables.length === 1, `${src} ${o} -> ${dst} ${j.jack}: ${JSON.stringify(ans.dropped)}`);
      const b = P.slots.get(z), M = P.slots.get(a).p.Module;
      const att = dst === "Witch" ? (b.control[W.resolveJacks(spec(dst, osr))[j.jack].atten.pid] ?? WITCH) : 1;
      let bad = 0, top = 0;
      for (let i = 0; i < 40; i++) {
        P.run(1);
        const v = clamp(M._WEB_getParameter(5)), want = Math.min(1, v * CV_OUT[src] / VIN[dst]) * att;
        top = Math.max(top, v);
        if (!near(b.cv[j.pid] ?? 0, want, 1e-6)) bad++;
      }
      expect(bad === 0 && top > 0, `${src} -> ${dst}: ${bad} of 100 of 40 blocks off the table (top ${top})`);
      // a full-scale output reaches the table's fraction
      expect(near(Math.min(1, CV_OUT[src] / VIN[dst]) * (dst === "Witch" ? WITCH : 1), CV_FRACTION[src][dst]), `${src} -> ${dst}: table`);
      n++;
    }
  }
  slotNotes.push(`${n} device pairs scaled across slots`);
}
lap("scaling");

// gates across devices: every gate out into every gate in, the edges out counted as presses in
{
  const bg = model("bernoulli-gate");
  const P = rack();
  const srcs = { Modular: "pusho", Genius: "g1o", Witch: "g5o", Lich: "go" }, dsts = { Modular: "pushi", Genius: "g1i", Witch: "g1i", Lich: "g1i" };
  const sn = Object.keys(srcs), dn = Object.keys(dsts);
  for (let i = 0; i < 4; i++) await P.put(i, bg, sn[i]);
  for (let i = 0; i < 4; i++) await P.put(4 + i, bg, dn[i]);
  let n = 0;
  // four rounds of four cables, each source into a different destination (every pair once)
  for (let round = 0; round < 4; round++) {
    const cs = sn.map((d, i) => cable(i, srcs[d], 4 + (i + round) % 4, dsts[dn[(i + round) % 4]]));
    const ans = P.send(cs);
    expect(ans.cables.length === 4, `gates round ${round}: ${JSON.stringify(ans.dropped)}`);
    const seen = [0, 0, 0, 0], was = [false, false, false, false];
    P.posts.length = 0;
    for (let q = 0; q < 900; q++) {
      P.run(1);
      for (let k = 0; k < 4; k++) {
        const on = (P.slots.get(4 + k).p.Module._WEB_getButtons() & (1 << 4)) !== 0;
        if (on && !was[k]) seen[k]++;
        was[k] = on;
      }
    }
    const meter = P.posts.filter((x) => x.type === "meter").pop();
    sn.forEach((src, i) => {
      const k = (i + round) % 4, dst = dn[k], key = `${4 + k}:${dsts[dst]}`;
      const c = meter.cables.find((x) => x.to === key), presses = meter.slots[4 + k].presses[key] || 0;
      if (GATE_FIRES[dst]) expect(c.edges >= 1 && c.edges === presses && presses === seen[k], `${src} -> ${dst}: ${c.edges} gates out, ${presses} presses, ${seen[k]} seen`);
      else expect(c.edges >= 1 && presses === 0, `${src} -> ${dst}: ${c.edges} gates out, ${presses} presses (the Witch's gate ins do nothing)`);
      n++;
    });
  }
  slotNotes.push(`${n} gate pairs across slots`);
}
lap("gates");

// ---------------------------------------------------------------- audio cables, the player and the speaker (task R2)

const audioNotes = [];
const Source = vm.runInContext("Source", W);
const lp = model("lp_butterworth"), hp = model("hp_butterworth"), sat = model("tape-hysteresis");
// a module into a slot, at once (D135)
const mod = (P, slot, module) => {
  P.message({ type: "load", id: 300 + slot, slot, module });
  const r = P.posts.filter((x) => x.slot === slot).pop();
  expect(r && r.type === "ready" && r.module === module && P.queue.length === 0, `module ${module} into slot ${slot}: ${JSON.stringify(r)}`);
  P.specs[slot] = {};
};
// every block's inputs of slot `s`'s build, as it runs them
const tap = (P, s) => {
  const rec = [], p = P.slots.get(s).p, f = p.Module._WEB_processBlock;
  p.Module._WEB_processBlock = (a, b) => { rec.push([Float32Array.from(p.view(p.bufs[0])), Float32Array.from(p.view(p.bufs[1]))]); return f(a, b); };
  return rec;
};
const speakerBuf = (P, s) => P.slots.get(s).buf.map((x) => Float32Array.from(x));

// the processing order (D134): a topological order of the audio cables, ties by the row's order, a loop cut at
// the first of its slots in the row
{
  const ro = (order, edges) => Array.from(W.runOrder(order, edges)).join();
  expect(ro([0, 1, 2], []) === "0,1,2" && ro([2, 0, 1], []) === "2,0,1", "runOrder: no cables is not the row's order");
  expect(ro([0, 1, 2], [[2, 1]]) === "0,2,1" && ro([2, 1, 0], [[0, 1], [1, 2]]) === "0,1,2", "runOrder: a chain is not in order");
  expect(ro([0, 1], [[0, 1], [1, 0]]) === "0,1" && ro([1, 0], [[0, 1], [1, 0]]) === "1,0", "runOrder: a loop is not cut at its first slot in the row");
  expect(ro([0, 1, 2, 3], [[3, 1], [1, 2], [2, 1], [0, 3]]) === "0,3,1,2" && ro([0], [[0, 0]]) === "0", "runOrder: a loop after a chain, a self-patch");
}

// player -> device -> speaker: the speaker's ins are the build's outs, bit for bit, as an offline render of the
// build fed the source; the master is the patch page's (no modules, D127), bit for bit
{
  const values = defaults(lp);
  const P = rack("sine");
  await P.put(1, lp, "Genius");
  mod(P, 0, "player");
  mod(P, 2, "speaker");
  P.message({ type: "order", slots: [0, 1, 2] });
  const ans = P.send([cable(0, "outL", 1, "inL"), cable(0, "outR", 1, "inR"), cable(1, "outL", 2, "inL"), cable(1, "outR", 2, "inR")]);
  expect(ans.cables.length === 4 && !ans.dropped.length && ans.run.join() === "0,1,2", `player -> Genius -> speaker: ${JSON.stringify(ans.dropped)} run ${ans.run}`);
  // the offline render: the build alone, fed the source block by block
  const q = await W.instantiate(codeOf(lp, "faust"), 48000);
  for (const [pid, v] of Object.entries(values)) q.Module._WEB_setParameter(+pid, v);
  const src = new Source(48000);
  src.kind = "sine";
  const l = new Float32Array(128), r = new Float32Array(128);
  // the slotless rack: the patch page
  const S = rack("sine");
  await S.put(0, lp, "Genius");
  let diff = 0, mdiff = 0, top = 0;
  const N = 1500;
  for (let n = 0; n < N; n++) {
    src.fill(l, r, 128);
    q.view(q.bufs[0]).set(l); q.view(q.bufs[1]).set(r);
    q.Module._WEB_processBlock(q.ins, q.outs);
    P.trace = []; S.trace = [];
    P.run(1, true); S.run(1, true);
    const sp = speakerBuf(P, 2);
    for (let c = 0; c < 2; c++) {
      const want = q.view(q.bufs[2 + c]);
      if (!same(sp[c], want)) diff++;
      if (!same(P.trace[0].master[c], S.trace[0].master[c])) mdiff++;
      for (const x of sp[c]) top = Math.max(top, Math.abs(x));
    }
  }
  expect(diff === 0 && top > 0.01, `player -> Genius -> speaker: ${diff} blocks differ from the offline render (peak ${top})`);
  expect(mdiff === 0, `player -> Genius -> speaker: ${mdiff} master blocks differ from the patch page's`);
  // the meter reports the player's and the speaker's peaks per slot
  P.posts.length = 0; P.run(400);
  const meter = P.posts.filter((x) => x.type === "meter").pop();
  expect(meter && meter.slots[0].kind === "player" && meter.slots[0].peak[0] > 0.4 && meter.slots[2].kind === "speaker" &&
    meter.slots[2].peak[0] > 0.001 && meter.slot === 1 && meter.slots[1].kind === "build", `the meter's modules: ${meter && JSON.stringify(meter.slots[0])} ${meter && JSON.stringify(meter.slots[2])}`);
  audioNotes.push(`player -> device -> speaker = offline render (${N} blocks)`);
  lap("a-chain1");
}

// two devices in a chain, in both row orders: run in the cables' order, the same output; the second hears the
// first in the same quantum
{
  const chain = async (order) => {
    const P = rack("drums");
    await P.put(1, lp, "Genius");
    await P.put(2, sat, "Lich");
    mod(P, 0, "player");
    mod(P, 3, "speaker");
    P.message({ type: "order", slots: order });
    const ans = P.send([cable(0, "outL", 1, "inL"), cable(0, "outR", 1, "inR"), cable(1, "outL", 2, "inL"), cable(1, "outR", 2, "inR"),
      cable(2, "outL", 3, "inL"), cable(2, "outR", 3, "inR")]);
    expect(ans.run.join() === "0,1,2,3", `chain, row ${order}: run ${ans.run}`);
    const ins = tap(P, 2), outs = [], b1 = P.slots.get(1).p, M = b1.Module, f = M._WEB_processBlock;
    M._WEB_processBlock = (a, b) => { const x = f(a, b); outs.push([0, 1].map((c) => Float32Array.from(b1.view(b1.bufs[2 + c])))); return x; };
    P.run(1000, true);
    let late = 0;
    for (let n = 0; n < 1000; n++) for (const c of [0, 1]) if (!same(ins[n][c], outs[n][c].map((x) => Math.max(-1, Math.min(1, x))))) late++;
    expect(late === 0, `chain, row ${order}: ${late} blocks where the second device did not hear the first's same block`);
    return P;
  };
  const a = await chain([0, 1, 2, 3]), b = await chain([3, 2, 1, 0]);
  let diff = 0, top = 0;
  for (let n = 0; n < 1000; n++) for (const c of [0, 1]) {
    if (!same(a.trace[n].master[c], b.trace[n].master[c])) diff++;
    for (const x of a.trace[n].master[c]) top = Math.max(top, Math.abs(x));
  }
  expect(diff === 0 && top > 0.01, `chain: ${diff} master blocks differ between the row orders (peak ${top})`);
  audioNotes.push("a chain of two the same in both orders");
  lap("a-chain2");
}

// two cables into one mono input are summed; three of the 0.5 sine clamp at 1; an input without a cable is silent
{
  const P = rack("noise");
  await P.put(1, lp, "Lich");
  mod(P, 0, "player");
  P.send([cable(0, "outL", 1, "inL"), cable(0, "outR", 1, "inL")]);
  const ins = tap(P, 1);
  P.run(200);
  let bad = 0, silent = true, top = 0;
  const pl = P.slots.get(0).out;
  P.run(1);
  const want = pl[0].map((x, i) => Math.fround(x + pl[1][i]));
  const got = ins[ins.length - 1];
  if (!same(got[0], want)) bad++;
  for (const [, rr] of ins) if (rr.some((x) => x !== 0)) silent = false;
  for (const x of got[0]) top = Math.max(top, Math.abs(x));
  expect(bad === 0 && top > 0.3, `two cables into In L: not their sum (peak ${top})`);
  expect(silent, "with a player, In R without a cable is not silent");
  const Q = rack("sine");
  await Q.put(1, lp, "Lich");
  mod(Q, 0, "player");
  Q.send([0, 1, 2].map(() => cable(0, "outL", 1, "inL")));
  const qi = tap(Q, 1);
  Q.run(200);
  const s = Q.slots.get(0).out[0], g = qi[qi.length - 1][0];
  let off = 0, ones = 0;
  for (let i = 0; i < 128; i++) { if (g[i] !== Math.max(-1, Math.min(1, Math.fround(Math.fround(s[i] + s[i]) + s[i])))) off++; if (Math.abs(g[i]) === 1) ones++; }
  expect(off === 0 && ones > 0, `three cables of the sine: ${off} samples not clamped to -1..1 (${ones} at full scale)`);
  audioNotes.push("summed and clamped");
}

// the Witch's stereo In and Out (D133): one cable L, two L and R, a named channel, a third refused
{
  const P = rack("noise");
  await P.put(1, lp, "Witch");
  mod(P, 0, "player");
  mod(P, 2, "speaker");
  const ins = tap(P, 1), pl = P.slots.get(0).out;
  const last = () => ins[ins.length - 1];
  let ans = P.send([cable(0, "outL", 1, "in")]);
  P.run(3);
  expect(ans.cables.length === 1 && ans.cables[0].to.ch === 0, `Witch In, one cable: ${JSON.stringify(ans.cables)}`);
  expect(same(last()[0], pl[0]) && last()[1].every((x) => x === 0), "Witch In, one cable: not L only");
  ans = P.send([cable(0, "outL", 1, "in"), cable(0, "outR", 1, "in"), cable(0, "outL", 1, "in")]);
  P.run(3);
  expect(ans.cables.length === 2 && ans.cables[1].to.ch === 1 && ans.dropped.length === 1 && /each channel/.test(ans.dropped[0].reason),
    `Witch In, three cables: ${JSON.stringify(ans)}`);
  expect(same(last()[0], pl[0]) && same(last()[1], pl[1]) && !same(pl[0], pl[1]), "Witch In, two cables: not L and R");
  // a named channel: R only; another cable then takes L
  ans = P.send([{ from: { build: 0, jack: "outR" }, to: { build: 1, jack: "in", ch: 1 } }, cable(0, "outL", 1, "in")]);
  P.run(3);
  expect(ans.cables.length === 2 && ans.cables[0].to.ch === 1 && ans.cables[1].to.ch === 0 && same(last()[1], pl[1]) && same(last()[0], pl[0]),
    `Witch In, a named channel: ${JSON.stringify(ans.cables)}`);
  // the Out: the first cable carries L, the second R
  ans = P.send([cable(0, "outL", 1, "in"), cable(0, "outR", 1, "in"), cable(1, "out", 2, "inL"), cable(1, "out", 2, "inR")]);
  P.run(3);
  const b = P.slots.get(1).p, sp = speakerBuf(P, 2);
  expect(ans.cables[2].from.ch === 0 && ans.cables[3].from.ch === 1 && same(sp[0], b.view(b.bufs[2])) && same(sp[1], b.view(b.bufs[3])),
    `Witch Out: ${JSON.stringify(ans.cables.slice(2))}`);
  audioNotes.push("the Witch's stereo jacks");
  lap("a-witch");
}

// a feedback loop of two builds stays finite and within -1..1 at every input for 60 s; the cable closing it is
// one block late
{
  const P = rack("drums");
  await P.put(1, sat, "Genius");
  await P.put(2, lp, "Lich");
  mod(P, 0, "player");
  mod(P, 3, "speaker");
  const ans = P.send([cable(0, "outL", 1, "inL"), cable(1, "outL", 2, "inL"), cable(1, "outR", 2, "inR"), cable(2, "outL", 1, "inR"),
    cable(2, "outR", 1, "inL"), cable(2, "outL", 3, "inL"), cable(2, "outR", 3, "inR"), cable(1, "outL", 1, "inR")]);
  expect(ans.cables.length === 8 && ans.run.join() === "0,1,2,3", `loop: ${JSON.stringify(ans.dropped)} run ${ans.run}`);
  const sl = P.slots.get(1).p, ll = P.slots.get(2).p, f1 = sl.Module._WEB_processBlock, f2 = ll.Module._WEB_processBlock;
  let bad = 0, top = 0, late = 0, prev2 = null, prev1 = null;
  const check = (p, f) => (a, b) => {
    for (const c of [0, 1]) for (const x of p.view(p.bufs[c])) { if (!Number.isFinite(x) || Math.abs(x) > 1) bad++; else if (Math.abs(x) > top) top = Math.abs(x); }
    return f(a, b);
  };
  sl.Module._WEB_processBlock = (a, b) => {
    // slot 1's In R is its own and slot 2's previous block, summed (both run after it reads them)
    if (prev2) {
      const got = sl.view(sl.bufs[1]);
      for (let i = 0; i < 128; i += 17) if (got[i] !== Math.max(-1, Math.min(1, Math.fround(prev2[0][i] + prev1[0][i])))) late++;
    }
    return check(sl, f1)(a, b);
  };
  ll.Module._WEB_processBlock = check(ll, f2);
  const blocks = 60 * 48000 / 128;
  let master = 0;
  const out = [new Float32Array(128), new Float32Array(128)];
  for (let n = 0; n < blocks; n++) {
    if (n % 50 === 0) { prev2 = [0, 1].map((c) => Float32Array.from(ll.view(ll.bufs[2 + c]))); prev1 = [0, 1].map((c) => Float32Array.from(sl.view(sl.bufs[2 + c]))); }
    else prev2 = null;
    P.process([[]], [out]);
    for (const c of [0, 1]) for (const x of out[c]) { if (!Number.isFinite(x) || Math.abs(x) > 1) bad++; else master = Math.max(master, Math.abs(x)); }
  }
  expect(bad === 0, `loop: ${bad} input or master samples not finite or outside -1..1 in 60 s`);
  expect(late === 0, `loop: ${late} samples of the cables closing it not their source's previous block`);
  lap("a-loop");
  audioNotes.push(`a loop for 60 s (input peak ${top.toFixed(2)}, master ${master.toFixed(2)})`);
}

// unload a middle device: its downstream input goes silent, the others run on unchanged
{
  const three = async () => {
    const P = rack("drums");
    await P.put(1, lp, "Genius");
    await P.put(2, hp, "Lich");
    await P.put(3, lp, "Lich");
    mod(P, 0, "player");
    mod(P, 4, "speaker");
    P.message({ type: "order", slots: [0, 1, 2, 3, 4] });
    P.send([cable(0, "outL", 1, "inL"), cable(1, "outL", 2, "inL"), cable(2, "outL", 3, "inL"), cable(3, "outL", 4, "inL"),
      cable(1, "outR", 4, "inR")]);
    P.run(200);
    return P;
  };
  const ref = await three(), P = await three();
  P.message({ type: "unload", id: 21, slot: 2 });
  const ans = P.posts.filter((x) => x.type === "cables").pop();
  expect(ans.dropped.length === 2 && ans.run.join() === "0,1,3,4", `unload the middle: ${JSON.stringify(ans)}`);
  const ins = tap(P, 3);
  ref.trace = []; P.trace = [];
  ref.run(400, true); P.run(400, true);
  let diff = 0, loud = 0, rdiff = 0;
  for (let n = 0; n < 400; n++) {
    for (const c of [0, 1]) if (!same(ref.trace[n][1][c], P.trace[n][1][c])) diff++;
    if (ins[n][0].some((x) => x !== 0)) loud++;
    // the speaker's R: slot 1's out R, as before
    if (!same(P.trace[n].master[1], ref.trace[n].master[1])) rdiff++;
  }
  expect(ins.length === 400 && loud === 0, `unload the middle: slot 3 ran ${ins.length} blocks, ${loud} with input`);
  expect(diff === 0 && rdiff === 0, `unload the middle: slot 1 changed in ${diff} blocks, the speaker's R in ${rdiff}`);
  audioNotes.push("unload of a middle device");
}
lap("audio");

console.log(`test-rack: ${pairs} like-to-like jack pairs scaled (${table.length} CV, ${audioPairs} audio); ${gateCounts}; slots: ${slotNotes.join(", ")}; audio: ${audioNotes.join(", ")} (${laps.join(", ")}); ${fails.length ? "FAIL" : "ok"}`);
for (const f of fails.slice(0, 40)) console.log(`  ${f}`);
process.exit(fails.length ? 1 : 0);
