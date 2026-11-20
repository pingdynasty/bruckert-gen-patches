#!/usr/bin/env node
// test-rack.mjs: the rack worklet's cables (graphical patching, phase 1; web/owl-worklet.js), in node, no browser,
// for the gate (scripts/check.sh). GPLv3, owl-gen-patches.
//
// - The jack data (web/devices.js): every jack and Magus port has a stable id, unique on its device, a signal and a
//   direction; every device has its volts (docs/devices.md, Voltages).
// - The scaling table (D104): an output at full scale reaches each kind of destination with the expected fraction,
//   for every output jack of every device into every input jack of every device (CV to CV, gate to gate, D106);
//   half scale gives half, a non-finite value counts as 0, the inputs clamp to their range; audio and unlike cables
//   are refused.
// - One build in the worklet (offset-spline-random and bernoulli-gate, Faust route, on the Lich): with an empty
//   `cables` list the output is bit for bit that of a worklet that never got one; a CV cable from CV out 1 into
//   CV A in moves Parameter A's effective value, and removing it restores the control's value in the build; a
//   gate cable from the gate out into gate in 1 presses the button once per gate.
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
  const scope = { sampleRate: 48000, currentTime: 0, console, processors: {} };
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
  const keys = ["id", "signal", "dir", "via", "presses", "atten", "outs"];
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
const attenuation = (r) => (!r.atten ? 1 : r.atten.pid !== undefined ? r.atten.init : r.atten.pot ?? 1);
const table = [];
let pairs = 0;
for (const src of Object.keys(DEVICES)) {
  for (const [sid, a] of roles(src).outs) {
    if (a.signal === "cv") expect(a.vmax === CV_OUT[src], `${src} ${sid}: CV out reaches ${a.vmax} V, docs/devices.md says ${CV_OUT[src]}`);
    if (a.signal === "gate") expect(a.vmax === 5, `${src} ${sid}: gate out ${a.vmax} V, docs/devices.md says 5`);
    for (const dst of Object.keys(DEVICES)) {
      for (const [did, z] of roles(dst).ins) {
        const problem = W.cableProblem(a, z);
        if (a.signal !== z.signal || a.signal === "audio" || a.signal === "midi") {
          expect(problem !== null, `${src} ${sid} -> ${dst} ${did}: ${a.signal} to ${z.signal} accepted`);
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
  P.send = (cables) => { P.message({ type: "cables", id: 2, builds: [P.spec], cables, gains: {} }); return P.posts[P.posts.length - 1]; };
  return P;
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

console.log(`test-rack: ${pairs} like-to-like jack pairs scaled (${table.length} CV); ${gateCounts}; ${fails.length ? "FAIL" : "ok"}`);
for (const f of fails.slice(0, 40)) console.log(`  ${f}`);
process.exit(fails.length ? 1 : 0);
