#!/usr/bin/env node
// rack-cost.mjs: every web build's CPU cost in node, for the rack page's estimate before loading (graphical
// patching, task R5, docs/patching-multi.md section 2 "The CPU budget"). GPLv3, owl-gen-patches.
//
//   node scripts/rack-cost.mjs [--write] [--only <model>[.<route>]] [--warmup <s>] [--seconds <s>]
//   node scripts/rack-cost.mjs --check [--file <path>]
//
// For every model of the page (web/data/models.json) and every route it has a build for (web/patches/), the
// build runs alone in web/owl-worklet.js (its text, read and never changed, evaluated with the names of an
// AudioWorkletGlobalScope), as the page runs it: 48 kHz, 128-frame quanta, the page's default source (the bass
// line) and the model's default control values on that route (web/app.js defaults()). Every quantum is timed: the
// build's WEB_processBlock (what the rack's sum is made of) and the worklet's whole process() call.
//
// - share: the median over the 3 s of audio after a warm-up of 10 s, as a share of the quantum's 2.67 ms (D150).
//   The warm-up is long because V8 optimises a build's code in steps: delays-delays (Faust) takes about 25% of
//   the quantum for its first 5 s and under 2% after; most builds settle within 2 s, a few take up to 11 s.
// - p90: the 90th percentile over the same quanta; start: the median over the first second after the load (D151).
// - overhead: the worklet's own work per quantum (the source, the mix, the DC blocker, the clip), the median of
//   process() minus the build's, the median over every build.
//
// Without --write it prints the table; --write also writes web/data/rack-cost.json (the machine, node version and
// date at the top). --check (no timing, for make check) checks that file: valid, and covering exactly the builds
// on the page, each with plausible figures. A full run takes about a minute on an M1 Pro.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const WEB = path.join(ROOT, "web");
const RATE = 48000, BLOCK = 128, QUANTUM_MS = BLOCK / RATE * 1000;
const SCHEMA = 1;
const ROUTES = ["faust", "gen"];

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 && i + 1 < args.length ? args[i + 1] : dflt; };
const FILE = path.resolve(opt("--file", path.join(WEB, "data", "rack-cost.json")));
const MODELS = path.resolve(opt("--models", path.join(WEB, "data", "models.json")));

/** The builds on the page: [model, route, file] for every model and every route with a file. */
function builds(models) {
  const out = [];
  for (const m of models.models) {
    for (const r of ROUTES) if (m.files && m.files[r]) out.push([m.model, r, m.files[r]]);
  }
  return out;
}

// ---------------------------------------------------------------- --check

/** The problems of a cost file against the page's builds (an empty list when it is good). */
function check(cost, models, webDir) {
  const bad = [];
  if (!cost || typeof cost !== "object") return ["not a JSON object"];
  if (cost.schema !== SCHEMA) bad.push(`schema ${cost.schema}, expected ${SCHEMA}`);
  for (const k of ["machine", "node", "date", "generated_by", "figure"]) {
    if (typeof cost[k] !== "string" || !cost[k]) bad.push(`no ${k}`);
  }
  if (typeof cost.date === "string" && !/^\d{4}-\d{2}-\d{2}$/.test(cost.date)) bad.push(`date ${cost.date}`);
  if (cost.rate !== RATE || cost.block !== BLOCK) bad.push(`rate ${cost.rate} and block ${cost.block}, expected ${RATE} and ${BLOCK}`);
  const share = (x) => typeof x === "number" && Number.isFinite(x) && x > 0 && x < 10;
  if (!(typeof cost.overhead === "number" && cost.overhead >= 0 && cost.overhead < 1)) bad.push(`overhead ${cost.overhead}`);
  const want = new Set(builds(models).map(([m, r]) => `${m}.${r}`));
  for (const [m, r, f] of builds(models)) {
    if (!fs.existsSync(path.join(webDir, f))) bad.push(`${m}.${r}: ${f} is not in web/`);
  }
  const have = new Set();
  const costs = cost.costs && typeof cost.costs === "object" ? cost.costs : {};
  if (!cost.costs) bad.push("no costs");
  for (const [m, routes] of Object.entries(costs)) {
    for (const [r, c] of Object.entries(routes || {})) {
      const key = `${m}.${r}`;
      have.add(key);
      if (!want.has(key)) { bad.push(`${key}: not a build on the page (extra)`); continue; }
      if (!c || !share(c.share)) bad.push(`${key}: share ${c && c.share}`);
      if (!c || !share(c.p90) || c.p90 < c.share) bad.push(`${key}: p90 ${c && c.p90} (share ${c && c.share})`);
      if (!c || !share(c.start)) bad.push(`${key}: start ${c && c.start}`);
    }
  }
  for (const k of want) if (!have.has(k)) bad.push(`${k}: missing (rerun scripts/rack-cost.mjs --write)`);
  return bad;
}

if (args.includes("--check")) {
  let cost, models;
  try {
    cost = JSON.parse(fs.readFileSync(FILE, "utf8"));
    models = JSON.parse(fs.readFileSync(MODELS, "utf8"));
  } catch (e) {
    console.error(`rack-cost: ${path.relative(ROOT, FILE)}: ${e.message}`);
    process.exit(1);
  }
  const bad = check(cost, models, path.dirname(path.dirname(MODELS)));
  for (const b of bad) console.error(`rack-cost: ${path.relative(ROOT, FILE)}: ${b}`);
  if (bad.length) process.exit(1);
  process.exit(0);
}

// ---------------------------------------------------------------- the timing

const { positionOf } = await import(path.join(WEB, "devices.js"));
const models = JSON.parse(fs.readFileSync(MODELS, "utf8"));
const WARMUP = Math.round(+opt("--warmup", "10") * RATE / BLOCK);
const MEASURE = Math.round(+opt("--seconds", "3") * RATE / BLOCK);
const START = Math.min(WARMUP, Math.round(RATE / BLOCK)); // the first second after the load
const only = opt("--only", null);

/** The worklet's processor class, from web/owl-worklet.js's text (read, never changed), given the names an
 * AudioWorkletGlobalScope has. It is evaluated in this realm, not in a vm context: a vm context's global object
 * makes every global lookup in the worklet (Math, Number) slow, about 25 times its own cost in a browser. */
function worklet() {
  const scope = { processors: {} };
  scope.AudioWorkletProcessor = class {
    constructor() { this.posts = []; this.port = { postMessage: (m) => this.posts.push(m), onmessage: null }; }
  };
  scope.registerProcessor = (name, cls) => { scope.processors[name] = cls; };
  const text = fs.readFileSync(path.join(WEB, "owl-worklet.js"), "utf8");
  new Function("AudioWorkletProcessor", "registerProcessor", "sampleRate", "currentTime", text)(
    scope.AudioWorkletProcessor, scope.registerProcessor, RATE, 0);
  return scope;
}
const W = worklet();

// the page's defaults for a model on a route (web/app.js routeView() and defaults())
const clamp = (v) => Math.min(1, Math.max(0, v));
function defaults(m, route) {
  const v = {};
  for (const p0 of m.parameters) {
    const p = { ...p0, ...((p0.routes || {})[route] || {}) };
    v[p.pid] = clamp(positionOf(p, p.init));
  }
  return v;
}

const quantile = (xs, q) => {
  const s = Float64Array.from(xs).sort();
  const i = (s.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
};

/** One build alone in a fresh worklet: the per-quantum times (ms) of its WEB_processBlock and of process(). */
async function measure(m, route, file) {
  const P = new W.processors["owl-processor"]();
  P.message({ type: "source", kind: "bass" });
  const code = fs.readFileSync(path.join(WEB, file), "utf8");
  await P.message({ type: "load", id: 1, code, values: defaults(m, route) });
  if (!P.posts.find((x) => x.type === "ready")) throw new Error(`${m.model}.${route}: no ready (${JSON.stringify(P.posts.slice(-1))})`);
  const M = P.patch.Module, inner = M._WEB_processBlock;
  let t = 0;
  M._WEB_processBlock = (a, b) => { const t0 = performance.now(); inner(a, b); t = performance.now() - t0; };
  const out = [new Float32Array(BLOCK), new Float32Array(BLOCK)];
  const build = new Float64Array(MEASURE), whole = new Float64Array(MEASURE), start = new Float64Array(START);
  let finite = true;
  for (let i = 0; i < WARMUP + MEASURE; i++) {
    const t0 = performance.now();
    P.process([[]], [out]);
    const dt = performance.now() - t0;
    if (i < START) start[i] = t;
    if (i >= WARMUP) { build[i - WARMUP] = t; whole[i - WARMUP] = dt; }
    P.posts.length = 0;
  }
  for (const ch of out) for (const x of ch) if (!Number.isFinite(x)) finite = false;
  return { build, whole, start, finite };
}

const list = builds(models).filter(([m, r]) => !only || only === m || only === `${m}.${r}`);
if (!list.length) { console.error(`rack-cost: no build matches ${only}`); process.exit(1); }
const costs = {}, overheads = [];
const rows = [];
const t0 = performance.now();
for (const [model, route, file] of list) {
  const m = models.models.find((x) => x.model === model);
  const { build, whole, start, finite } = await measure(m, route, file);
  const share = quantile(build, 0.5) / QUANTUM_MS, p90 = quantile(build, 0.9) / QUANTUM_MS;
  const first = quantile(start, 0.5) / QUANTUM_MS;
  overheads.push((quantile(whole, 0.5) - quantile(build, 0.5)) / QUANTUM_MS);
  (costs[model] = costs[model] || {})[route] = { share: +share.toFixed(4), p90: +p90.toFixed(4), start: +first.toFixed(4) };
  rows.push([`${model}.${route}`, share, p90, first, finite]);
}
const overhead = quantile(overheads, 0.5);
const secs = (performance.now() - t0) / 1000;

const pct = (x) => `${(100 * x).toFixed(1)}%`.padStart(7);
console.log(`${"build".padEnd(34)}  median     p90   start`);
for (const [k, s, p, a, f] of rows) console.log(`${k.padEnd(34)} ${pct(s)} ${pct(p)} ${pct(a)}${f ? "" : "  (non-finite output)"}`);
const shares = rows.map((r) => r[1]);
console.log(`rack-cost: ${rows.length} builds, median ${pct(quantile(shares, 0.5)).trim()}, sum ${pct(shares.reduce((a, b) => a + b, 0)).trim()}, ` +
  `worklet overhead ${pct(overhead).trim()} per quantum; ${secs.toFixed(0)} s`);

if (args.includes("--write")) {
  if (only) { console.error("rack-cost: --write needs every build (no --only)"); process.exit(1); }
  const cpu = os.cpus()[0];
  const doc = {
    schema: SCHEMA,
    generated_by: "scripts/rack-cost.mjs --write",
    notice: "Each web build's CPU cost in node, for the rack page's estimate before loading (web/README.md, The CPU cost table). Regenerate after a model or a build changes.",
    machine: `${cpu ? cpu.model : "unknown"}, ${os.platform()} ${os.arch()}`,
    node: process.version,
    date: new Date().toISOString().slice(0, 10),
    rate: RATE,
    block: BLOCK,
    source: "bass",
    warmup_s: +(WARMUP * BLOCK / RATE).toFixed(2),
    measured_s: +(MEASURE * BLOCK / RATE).toFixed(2),
    figure: "share: the median over the measured quanta (after the warm-up) of the build's WEB_processBlock time, over the quantum's 2.667 ms (D150); p90: their 90th percentile; start: the median over the first second after the load (D151); overhead: the worklet's own work per quantum",
    overhead: +overhead.toFixed(4),
    costs,
  };
  const bad = check(doc, models, WEB);
  if (bad.length) { for (const b of bad) console.error(`rack-cost: ${b}`); process.exit(1); }
  fs.writeFileSync(FILE, JSON.stringify(doc, null, 1) + "\n");
  console.log(`rack-cost: wrote ${path.relative(ROOT, FILE)}`);
}
