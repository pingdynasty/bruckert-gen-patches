#!/usr/bin/env node
// test-examples.mjs: the rack page's example patches (web/examples/; graphical patching task R6, docs/patching-multi.md
// section 3, Example patches; docs/decisions.md D169-D171), in node, no browser, for the gate (scripts/check.sh).
// GPLv3, owl-gen-patches.
//
// - The index (web/examples/index.json): a JSON array of {file, title, description}, each file there, each file of
//   web/examples/ listed (but index.json itself and test-io.json, the export and import task's), no file twice.
// - Each file: the export format (`format` owl-gen-patches-rack, `version` 1), passes web/rack-state.js validate with
//   no note (nothing dropped, the devices, cables and values as written), has a speaker with an audio cable into
//   it (D160: a rack without its chain opens silent), and fits the CPU budget: each device in turn through
//   web/rack-budget.js checkLoad with web/data/rack-cost.json, as the page adds them (D156), and the rack's
//   estimate under the limit.
// - The link: formatRack of the checked state read back by parseRack and validate gives the same state with no
//   note, and the same link again.
// - The render (D171): the rack through the worklet (web/owl-worklet.js) as the page drives it (scripts/test-rack.mjs's
//   harness; the player playing the page's default source, the bass), RENDER_S seconds: the speaker finite and
//   not silent after the first second; each CV cable's destination moves; each gate cable presses. The levels are
//   printed. `--no-render` skips it. `--wav DIR` also writes each render, at the speaker, as DIR/<example>.wav
//   (16-bit stereo, 48 kHz) to listen to, and `--seconds S` renders S seconds instead of 4 (neither in the gate).
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const WEB = path.join(ROOT, "web"), DIR = path.join(WEB, "examples");
const { validate, parseRack, formatRack, MAX_DEVICES } = await import(path.join(WEB, "rack-state.js"));
const { checkLoad, LIMIT, rackShare, formatShare } = await import(path.join(WEB, "rack-budget.js"));
const { DEVICES } = await import(path.join(WEB, "devices.js"));
const { routeView, defaults, jackRoles } = await import(path.join(WEB, "patching.js"));
const data = JSON.parse(fs.readFileSync(path.join(WEB, "data", "models.json"), "utf8"));
const costs = JSON.parse(fs.readFileSync(path.join(WEB, "data", "rack-cost.json"), "utf8"));
const models = data.models;
const FORMAT = "owl-gen-patches-rack", VERSION = 1, COLORS = 7;
const OTHERS = ["index.json", "test-io.json"];
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const RENDER_S = +(arg("--seconds") || 4), WAV_DIR = arg("--wav");
const render = !process.argv.includes("--no-render");

/** Write a 16-bit stereo WAV of the two channels (Float32Arrays, -1..1, clipped). */
function writeWav(file, l, r, sr) {
  const n = l.length, b = Buffer.alloc(44 + n * 4);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 4, 4); b.write("WAVE", 8); b.write("fmt ", 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 4, 40);
  const s = (x) => Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  for (let i = 0; i < n; i++) { b.writeInt16LE(s(l[i]), 44 + i * 4); b.writeInt16LE(s(r[i]), 46 + i * 4); }
  fs.writeFileSync(file, b);
}

const fails = [];
const expect = (cond, what) => { if (!cond) fails.push(what); };
const json = (x) => JSON.stringify(x);
const modelOf = (id) => models.find((m) => m.model === id);

// ---------------------------------------------------------------- the index

let index = [];
try { index = JSON.parse(fs.readFileSync(path.join(DIR, "index.json"), "utf8")); } catch (e) { fails.push(`index.json: ${e.message}`); }
expect(Array.isArray(index) && index.length > 0, "index.json is not a non-empty array");
if (!Array.isArray(index)) index = [];
const listed = new Set();
for (const e of index) {
  const ok = e && typeof e.file === "string" && /^[a-z0-9-]+\.json$/.test(e.file) && typeof e.title === "string" && e.title.trim()
    && typeof e.description === "string" && e.description.trim() && !e.description.includes("\n");
  expect(ok, `index.json: entry ${json(e)} is not {file: "<name>.json", title, description (one line)}`);
  expect(!(Object.keys(e || {}).some((k) => !["file", "title", "description"].includes(k))), `index.json: entry ${json(e)} has other fields`);
  if (!e || typeof e.file !== "string") continue;
  expect(!listed.has(e.file), `index.json: ${e.file} listed twice`);
  listed.add(e.file);
  expect(fs.existsSync(path.join(DIR, e.file)), `index.json: ${e.file} is not in web/examples/`);
}
for (const f of fs.readdirSync(DIR)) {
  if (OTHERS.includes(f)) continue;
  expect(listed.has(f), `web/examples/${f} is not in index.json`);
}

// ---------------------------------------------------------------- each file

/** A device's chosen route when the file names none. */
const routeOf = (d) => d.route || modelOf(d.patch).route;
const examples = [];
for (const e of index) {
  if (!e || !listed.has(e.file) || !fs.existsSync(path.join(DIR, e.file))) continue;
  const what = e.file;
  let file;
  try { file = JSON.parse(fs.readFileSync(path.join(DIR, e.file), "utf8")); } catch (err) { fails.push(`${what}: ${err.message}`); continue; }
  expect(file && file.format === FORMAT && file.version === VERSION, `${what}: format ${json(file && file.format)} version ${json(file && file.version)}`);
  expect(Object.keys(file).every((k) => ["format", "version", "devices", "players", "speaker", "lfos", "cables"].includes(k)), `${what}: fields ${Object.keys(file)} (the current form: players, lfos)`);
  const v = validate(file, DEVICES, models, { colors: COLORS });
  expect(v.notes.length === 0, `${what}: notes ${json(v.notes)}`);
  // nothing dropped or changed: the clean state is the file's (a value as written, a stereo end's channel named)
  const want = { devices: file.devices.map((d) => (d.route ? { device: d.device, patch: d.patch, route: d.route, vals: d.vals || {} } : { device: d.device, patch: d.patch, vals: d.vals || {} })),
    players: file.players, speaker: file.speaker !== false, lfos: file.lfos, cables: file.cables };
  expect(json(v.state) === json(want), `${what}: validate changed it to ${json(v.state)}`);
  // blank.json alone has no device (D173: the empty rack, the player straight into the speaker)
  const fewest = e.file === "blank.json" ? 0 : 1;
  expect(v.state.devices.length >= fewest && v.state.devices.length <= MAX_DEVICES, `${what}: ${v.state.devices.length} devices`);
  expect(v.state.speaker && v.state.cables.some((k) => k.to.dev === "speaker"), `${what}: no audio cable into the speaker (it would open silent, D160)`);
  // the CPU budget: each device as the page adds it (young, at its estimate), then the rack's estimate
  const running = [];
  for (const [n, d] of v.state.devices.entries()) {
    const build = { model: d.patch, route: routeOf(d), name: d.patch };
    const r = checkLoad(costs, build, running, { limit: LIMIT });
    expect(r.ok && r.known, `${what}: device ${n} (${d.patch}) refused or not in rack-cost.json: ${r.message || "unknown"}`);
    running.push({ slot: n, model: build.model, route: build.route, young: true });
  }
  const share = rackShare(costs, running);
  expect(share < LIMIT, `${what}: the rack's estimate ${formatShare(share)} is over ${formatShare(LIMIT)}`);
  // the link: the same state through formatRack and parseRack, and the same link again
  const text = formatRack(v.state, DEVICES);
  const p = parseRack(text, { colors: COLORS });
  const back = validate(p.state, DEVICES, models, { colors: COLORS });
  expect(p.notes.length === 0 && back.notes.length === 0, `${what}: its link ${text} reads with ${json([...p.notes, ...back.notes])}`);
  expect(json(back.state) === json(v.state), `${what}: its link ${text} reads as ${json(back.state)}`);
  expect(formatRack(back.state, DEVICES) === text, `${what}: its link is not written back the same`);
  examples.push({ file: e.file, state: v.state, share, text });
}

// ---------------------------------------------------------------- the render

const levels = [];
/** The signal of a cable end on a device (null on a module). */
const signalAt = (st, e) => (typeof e.dev === "number" ? jackRoles(st.devices[e.dev].device, modelOf(st.devices[e.dev].patch), DEVICES)[e.jack].signal : null);
if (render) {
  const scope = { sampleRate: 48000, currentTime: 0, console, performance, processors: {} };
  scope.AudioWorkletProcessor = class {
    constructor() { this.posts = []; this.port = { postMessage: (m) => this.posts.push(m), onmessage: null }; }
  };
  scope.registerProcessor = (name, cls) => { scope.processors[name] = cls; };
  vm.createContext(scope);
  vm.runInContext(fs.readFileSync(path.join(WEB, "owl-worklet.js"), "utf8"), scope, { filename: "owl-worklet.js" });
  // a build's spec, as web/rack.js sendCables (patching.js buildSpec) makes it, with the stereo jacks' channels
  const spec = (device, m) => {
    const keys = ["id", "signal", "dir", "via", "presses", "atten", "outs", "ch"];
    const jacks = DEVICES[device].controls.filter((c) => c.id && c.signal)
      .map((c) => Object.fromEntries(keys.filter((k) => c[k] !== undefined).map((k) => [k, c[k]])));
    return { device, volts: DEVICES[device].volts, jacks, map: m.devices[device], params: m.parameters.map((q) => ({ name: q.name, pid: q.pid })),
      outputs: (m.outputs || []).map((o) => ({ pid: o.pid, button: o.button, at: o.devices[device] })) };
  };
  const QUANTA = Math.round(RENDER_S * 48000 / 128), SKIP = Math.round(48000 / 128);
  for (const ex of examples) {
    const t0 = performance.now(), st = ex.state;
    const P = new scope.processors["owl-processor"]();
    P.message({ type: "source", kind: "bass" });
    // the row as the page builds it (web/rack.js readLink): the player, the devices, the speaker, a slot each
    const row = [];
    st.players.forEach((p, n) => row.push({ kind: "player", n, p }));
    st.lfos.forEach((l, n) => row.push({ kind: "lfo", n, l }));
    st.devices.forEach((d, n) => row.push({ kind: "device", n, d }));
    if (st.speaker) row.push({ kind: "speaker" });
    row.forEach((s, i) => { s.slot = i; });
    const slotOf = (e) => row.find((s) => (typeof e.dev === "number" ? s.kind === "device" && s.n === e.dev : s.kind === e.dev && (s.n || 0) === (e.n || 0))).slot;
    const builds = {}, gains = {};
    let ok = true;
    for (const s of row) {
      if (s.kind !== "device") {
        P.message({ type: "load", id: s.slot + 1, slot: s.slot, module: s.kind });
        if (s.kind === "lfo") P.message({ type: "lfo", slot: s.slot, hz: s.l.hz, shape: s.l.shape });
        if (s.kind === "player") { P.message({ type: "level", slot: s.slot, db: s.p.db }); P.message({ type: "source", slot: s.slot, kind: s.p.source }); }
        continue;
      }
      const m = routeView(modelOf(s.d.patch), routeOf(s.d));
      s.model = m;
      const values = defaults(m);
      for (const [k, x] of Object.entries(s.d.vals)) {
        const q = m.parameters.find((y) => y.id === k);
        if (q) values[q.pid] = x; else gains[`${s.slot}:${k}`] = x;
      }
      const code = fs.readFileSync(path.join(WEB, m.files[routeOf(s.d)]), "utf8");
      // a load while another slot plays waits for a quantum of fade-out (D128)
      const pr = P.message({ type: "load", id: s.slot + 1, slot: s.slot, code, values });
      if (P.queue.length) P.process([[]], [[new Float32Array(128), new Float32Array(128)]]);
      await pr;
      if (!P.posts.some((x) => x.type === "ready" && x.slot === s.slot)) { fails.push(`${ex.file}: ${s.d.patch} did not load: ${json(P.posts.slice(-1))}`); ok = false; }
      builds[s.slot] = spec(s.d.device, m);
    }
    if (!ok) continue;
    P.message({ type: "order", slots: row.map((s) => s.slot) });
    const end = (e) => ({ build: slotOf(e), jack: e.jack, ...(e.ch !== undefined ? { ch: e.ch } : {}) });
    P.message({ type: "cables", id: 99, builds, gains, cables: st.cables.map((k, i) => ({ from: end(k.from), to: end(k.to), uid: i })) });
    const ans = P.posts.filter((x) => x.type === "cables").pop();
    expect(ans && ans.cables.length === st.cables.length && !ans.dropped.length, `${ex.file}: the worklet kept ${json(ans && ans.cables)} and dropped ${json(ans && ans.dropped)}`);
    // the CV cables' destinations: their parameters' effective values, block by block
    // (a slot's every CV-driven parameter: each example has one CV cable into a device at most)
    const cvs = st.cables.filter((k) => signalAt(st, k.to) === "cv");
    const seen = cvs.map(() => []);
    const out = [new Float32Array(128), new Float32Array(128)];
    const spk = row.find((s) => s.kind === "speaker");
    let sum = 0, peak = 0, peak0 = 0, bad = 0, n = 0;
    const wav = WAV_DIR ? [new Float32Array(QUANTA * 128), new Float32Array(QUANTA * 128)] : null;
    for (let q = 0; q < QUANTA; q++) {
      P.process([[]], [out]);
      const b = spk ? P.slots.get(spk.slot).buf : out;
      if (wav) { wav[0].set(out[0], q * 128); wav[1].set(out[1], q * 128); }
      if (q >= SKIP) {
        for (const ch of b) for (const x of ch) { if (!Number.isFinite(x)) bad++; else { sum += x * x; peak = Math.max(peak, Math.abs(x)); n++; } }
      } else for (const ch of b) for (const x of ch) { if (!Number.isFinite(x)) bad++; else peak0 = Math.max(peak0, Math.abs(x)); }
      cvs.forEach((k, i) => {
        const r = P.slots.get(slotOf(k.to));
        for (const pid of Object.keys(r.cv)) seen[i].push(Math.min(1, Math.max(0, r.control[pid] + r.cv[pid])));
      });
    }
    if (wav) { fs.mkdirSync(WAV_DIR, { recursive: true }); writeWav(path.join(WAV_DIR, ex.file.replace(/\.json$/, ".wav")), wav[0], wav[1], 48000); }
    const meter = P.posts.filter((x) => x.type === "meter").pop();
    const rms = Math.sqrt(sum / Math.max(1, n)), db = (x) => (x > 0 ? (20 * Math.log10(x)).toFixed(1) : "-inf");
    expect(bad === 0, `${ex.file}: ${bad} samples at the speaker not finite`);
    expect(rms > 0.003 && peak > 0.01, `${ex.file}: silent at the speaker (RMS ${db(rms)} dBFS, peak ${db(peak)} dBFS)`);
    // a CV destination's effective value: its 5th, 50th and 95th percentiles over the render
    const cvText = cvs.map((k, i) => {
      const xs = seen[i].sort((a, b) => a - b), at = (f) => (xs.length ? xs[Math.min(xs.length - 1, Math.floor(f * xs.length))] : 0);
      const moved = at(0.95) - at(0.05);
      expect(moved > 0.05, `${ex.file}: the CV cable into device ${k.to.dev} ${k.to.jack} moved its parameter by ${moved.toFixed(3)} only`);
      return `${k.to.jack} ${at(0.05).toFixed(2)}/${at(0.5).toFixed(2)}/${at(0.95).toFixed(2)}`;
    });
    const gateText = st.cables.filter((k) => signalAt(st, k.to) === "gate").map((k) => {
      const slot = slotOf(k.to), pr = ((meter && meter.slots[slot].presses) || {})[`${slot}:${k.to.jack}`] || 0;
      expect(pr >= 2, `${ex.file}: the gate cable into ${k.to.jack} pressed ${pr} times`);
      return `${k.to.jack} ${pr} presses`;
    });
    levels.push(`${ex.file}: RMS ${db(rms)} dBFS, peak ${db(peak)} dBFS (${db(peak0)} in the first second)${cvText.length ? `, ${cvText.join(", ")}` : ""}${gateText.length ? `, ${gateText.join(", ")}` : ""}`
      + ` (estimate ${formatShare(ex.share)}, ${Math.round(performance.now() - t0)} ms)`);
  }
}

if (fails.length) {
  console.error(`test-examples: ${fails.length} failure(s):\n  ${fails.join("\n  ")}`);
  process.exit(1);
}
console.log(`test-examples: ok (${examples.length} examples: index, format, checks, CPU budget and link${render ? `, rendered ${RENDER_S} s each` : ""})`);
for (const l of levels) console.log(`  ${l}`);
