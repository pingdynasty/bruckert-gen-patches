#!/usr/bin/env node
// test-rack-state.mjs: the rack page's state and link (web/rack-state.js, the URL hash's `rack` form; graphical
// patching task R6, docs/patching-multi.md sections 3 and 5), in node, no browser, for the gate (scripts/check.sh;
// well under a second). GPLv3, owl-gen-patches.
//
// - Round trip: a `rack` link of one, two and four devices with cables (CV, gate, audio, the modules, the Witch's
//   stereo channels) and values parses, passes the checks with no note and is written back the same.
// - Phase 1's links both ways: a link without `rack` (v=2 or v1) is a rack of one with the default audio chain and
//   is written back as phase 1 wrote it; a rack of one device with the chain is written in phase 1's form, which
//   web/hash.js reads with no note; a one-device rack without the chain (a module missing, a chain cable
//   recoloured or removed) is written as a `rack` link.
// - The drops, each with a note and never an exception: an unknown device, model or route (the device and its
//   cables, the rest renumbered), a fifth device, an unknown jack or control, a cable between unlike jacks or two
//   outputs, a third cable on a stereo jack, a value outside 0..1, a cable to a missing module; `rack` with `device`.
// - The characters the form relies on: no `.`, `,`, `:`, `&`, `/` or `-` in any jack id (web/devices.js and the
//   modules), and no `.`, `,`, `:`, `&` in any device name, model name or route (web/data/models.json).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { parseRack, validate, formatRack, defaultChain, MAX_DEVICES, MODULE_JACKS } = await import(path.join(ROOT, "web", "rack-state.js"));
const { parseHash, formatHash } = await import(path.join(ROOT, "web", "hash.js"));
const { DEVICES } = await import(path.join(ROOT, "web", "devices.js"));
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "web", "data", "models.json"), "utf8"));
const models = data.models;

const fails = [];
const expect = (cond, what) => { if (!cond) fails.push(what); };
const fallback = { device: "Witch", patch: models[0].model };
/** A link through the page's path: parsed, checked, written back. */
function load(text, opts = {}) {
  const p = parseRack(text);
  const v = validate(p.state, DEVICES, models, { fallback, ...opts });
  return { form: p.form, notes: [...p.notes, ...v.notes], state: v.state, text: formatRack(v.state, DEVICES) };
}
const has = (notes, re) => notes.some((n) => re.test(n));

// ---------------------------------------------------------------- round trips of the rack form

const racks = [
  // one device, the speaker missing (so not phase 1's form)
  "v=2&rack=Lich:offset-spline-random&modules=player&cables=p.outL-0.inL.0,p.outR-0.inR.1,0.cv1o-0.cvAi.2&vals=0.A:0.42,0.cvAi:0.5",
  // two devices: audio in a chain, a CV and a gate cable between them, values on both
  "v=2&rack=Lich:offset-spline-random:gen,Genius:zdf-diode-ladder&cables=p.outL-0.inL.0,p.outR-0.inR.1,0.outL-1.inL.2,0.outR-1.inR.3,"
    + "1.outL-s.inL.4,1.outR-s.inR.5,0.cv1o-1.cvAi.6,0.go-1.g1i.0&vals=0.A:0.42,1.A:0.3,1.E:1",
  // four devices: the Witch's stereo channels, a Magus port, a backward cable, no modules
  "v=2&rack=Witch:ufo,Magus:lorenz-rossler-chaos,Modular:aether-drift:faust,Lich:frost-machine&modules=none"
    + "&cables=0.out/L-1.inL.0,0.out/R-1.inR.1,1.outL-2.inL.2,2.outR-0.in/R.3,3.cv1o-0.cvAi.4,3.go-2.pushi.5,0.g5o-3.g1i.6&vals=2.cvBi:0.25,3.B:0",
];
for (const text of racks) {
  const r = load(text);
  expect(r.form === "rack", `${text}: read as ${r.form}`);
  expect(r.notes.length === 0, `${text}: notes ${JSON.stringify(r.notes)}`);
  expect(r.text === text, `${text}: written back as ${r.text}`);
  expect(load("#" + text).text === text, `${text}: with "#" not the same`);
}
expect(load(racks[2]).state.devices.length === 4 && load(racks[2]).state.cables.length === 7, "the four-device rack lost a device or a cable");

// ---------------------------------------------------------------- phase 1's links, both ways

const phase1 = [
  "v=2&device=Magus&patch=aether-drift",
  "v=2&device=Genius&patch=ufo&route=gen",
  "v=2&device=Lich&patch=offset-spline-random&cables=cv1o-cvAi.2,go-g1i.0&vals=A:0.25,B:1,C:0,cvAi:0.5",
  "v=2&device=Witch&patch=ufo&cables=g5o-g1i.6",
];
for (const text of phase1) {
  const r = load(text);
  expect(r.form === "phase1" && r.notes.length === 0, `${text}: read as ${r.form}, notes ${JSON.stringify(r.notes)}`);
  expect(r.state.devices.length === 1 && r.state.player && r.state.speaker, `${text}: not a rack of one with both modules`);
  const chain = defaultChain(r.state.devices[0].device, DEVICES);
  expect(chain.length >= 2 && chain.every((c, i) => JSON.stringify(r.state.cables[i]) === JSON.stringify(c)), `${text}: the default chain is not first`);
  expect(r.text === text, `${text}: written back as ${r.text}`);
  const h = parseHash(r.text);
  expect(h.notes.length === 0 && formatHash(h) === text, `${text}: phase 1 reads it back with ${JSON.stringify(h.notes)}`);
}
// the default chain: player -> device -> speaker, a cable per channel (two on the Witch's stereo jacks)
const witch = defaultChain("Witch", DEVICES);
expect(JSON.stringify(witch.map((c) => [c.from.dev, c.from.jack, c.from.ch, c.to.dev, c.to.jack, c.to.ch]))
  === JSON.stringify([["player", "outL", undefined, 0, "in", 0], ["player", "outR", undefined, 0, "in", 1],
    [0, "out", 0, "speaker", "inL", undefined], [0, "out", 1, "speaker", "inR", undefined]]), `the Witch's chain: ${JSON.stringify(witch)}`);
// a v1 link (no v): its device, patch and route, a rack of one, written in v=2
{
  const r = load("device=Lich&patch=ufo&route=gen");
  expect(r.form === "v1" && r.notes.length === 0 && r.text === "v=2&device=Lich&patch=ufo&route=gen", `a v1 link: ${JSON.stringify(r)}`);
  const e = load("");
  expect(e.text === `v=2&device=Witch&patch=${models[0].model}`, `no hash: ${e.text} (the page's new rack)`);
}
// a one-device rack without the default chain is written as a rack
{
  const base = load("v=2&device=Lich&patch=ufo&cables=cv1o-cvAi.4");
  const recolor = structuredClone(base.state); recolor.cables[0].color = 6;
  const t1 = formatRack(recolor, DEVICES);
  expect(t1.startsWith("v=2&rack=Lich:ufo&cables=p.outL-0.inL.6,") && load(t1).text === t1, `a recoloured chain: ${t1}`);
  const cut = structuredClone(base.state); cut.cables.splice(3, 1);
  const t2 = formatRack(cut, DEVICES);
  expect(t2.startsWith("v=2&rack=Lich:ufo&cables=") && !t2.includes("s.inR") && load(t2).text === t2, `a chain cable removed: ${t2}`);
  const noSpk = structuredClone(base.state); noSpk.speaker = false; noSpk.cables = noSpk.cables.filter((k) => k.to.dev !== "speaker");
  const t3 = formatRack(noSpk, DEVICES);
  expect(t3.includes("&modules=player&") && load(t3).text === t3, `no speaker: ${t3}`);
  const audioSelf = structuredClone(base.state); audioSelf.cables.push({ from: { dev: 0, jack: "outL" }, to: { dev: 0, jack: "inR" }, color: 5 });
  expect(formatRack(audioSelf, DEVICES).includes("rack=Lich:ufo"), "an audio self-patch was written in phase 1's form");
}

// ---------------------------------------------------------------- the drops

const drops = [
  // [link, what must be left, a note's pattern]
  ["v=2&rack=Lich:offset-spline-random,Foo:ufo,Genius:ufo&cables=0.cv1o-2.cvAi.1,1.x-2.cvAi.2&vals=1.A:0.5,2.A:0.3",
    "v=2&rack=Lich:offset-spline-random,Genius:ufo&cables=0.cv1o-1.cvAi.1&vals=1.A:0.3", /no device "Foo"/],
  ["v=2&rack=Lich:no-such-model,Genius:ufo&cables=0.cv1o-1.cvAi.1,1.cvAo-1.cvBi.2",
    "v=2&rack=Genius:ufo&cables=0.cvAo-0.cvBi.2", /no patch "no-such-model"/],
  ["v=2&rack=Genius:ufo:tape,Lich:ufo", "v=2&rack=Lich:ufo", /no route "tape"/],
  ["v=2&rack=Lich:ufo,Lich:ufo,Lich:ufo,Lich:ufo,Genius:ufo&cables=4.cvAo-0.cvAi.0", "v=2&rack=Lich:ufo,Lich:ufo,Lich:ufo,Lich:ufo",
    new RegExp(`at most ${MAX_DEVICES} devices`)],
  ["v=2&rack=Lich:ufo,Genius:ufo&cables=0.nojack-1.cvAi.0,0.cv1o-1.cvAi.1", "v=2&rack=Lich:ufo,Genius:ufo&cables=0.cv1o-1.cvAi.1", /no jack "nojack"/],
  ["v=2&rack=Lich:ufo,Genius:ufo&cables=0.cv1o-1.g1i.0", "v=2&rack=Lich:ufo,Genius:ufo", /like to like/],
  ["v=2&rack=Lich:ufo,Genius:ufo&cables=0.cv1o-1.cvAo.0", "v=2&rack=Lich:ufo,Genius:ufo", /both are outputs/],
  ["v=2&rack=Genius:ufo,Genius:ufo&cables=0.midi1-1.midi2.0", "v=2&rack=Genius:ufo,Genius:ufo", /not patchable/],
  ["v=2&rack=Lich:ufo,Witch:ufo&cables=0.outL-1.in.0,0.outR-1.in.1,p.outL-1.in.2", "v=2&rack=Lich:ufo,Witch:ufo&cables=0.outL-1.in/L.0,0.outR-1.in/R.1",
    /each channel/],
  ["v=2&rack=Lich:ufo,Witch:ufo&cables=0.outL-1.in/R.0,0.outR-1.in/R.1", "v=2&rack=Lich:ufo,Witch:ufo&cables=0.outL-1.in/R.0", /right channel/],
  ["v=2&rack=Lich:ufo,Genius:ufo&cables=0.cv1o-1.cvAi.0,0.cv1o-1.cvAi.3", "v=2&rack=Lich:ufo,Genius:ufo&cables=0.cv1o-1.cvAi.0", /already patched/],
  ["v=2&rack=Lich:ufo,Genius:ufo&modules=player&cables=1.outL-s.inL.0,p.outL-0.inL.1", "v=2&rack=Lich:ufo,Genius:ufo&modules=player&cables=p.outL-0.inL.1",
    /no speaker/],
  ["v=2&rack=Lich:ufo&vals=0.A:2,0.Q:0.5,3.A:0.5,0.B:0.5", "v=2&rack=Lich:ufo&vals=0.B:0.5", /not between 0 and 1/],
  ["v=2&rack=Lich:ufo&vals=0.Q:0.5", "v=2&rack=Lich:ufo", /no control "Q"/],
  ["v=2&rack=Lich:ufo&vals=3.A:0.5", "v=2&rack=Lich:ufo", /no device 3/],
  ["v=2&rack=Lich:ufo,Genius:ufo&cables=cv1o-cvAi.0", "v=2&rack=Lich:ufo,Genius:ufo", /is not n\.jack-n\.jack/],
  ["v=2&rack=Lich:ufo,Genius:ufo&cables=0.cv1o-1.cvAi.9", "v=2&rack=Lich:ufo,Genius:ufo&cables=0.cv1o-1.cvAi.0", /colour 9/],
  ["v=2&rack=Lich:ufo&device=Genius&patch=ufo", "v=2&rack=Lich:ufo", /device, patch are left out: the link's rack is read/],
  ["v=2&rack=Lich:a:b:c:d,Genius:ufo&cables=1.cvAo-1.cvBi.0", "v=2&rack=Genius:ufo&cables=0.cvAo-0.cvBi.0", /is not device:patch:route/],
  ["v=2&rack=Lich:ufo&modules=organ", "v=2&rack=Lich:ufo&modules=none", /"organ" is not the player/],
  ["rack=Lich:ufo,Genius:ufo&device=Genius&patch=ufo", "v=2&device=Genius&patch=ufo", /rack needs v=2/],
];
for (const [text, want, re] of drops) {
  const r = load(text);
  expect(r.text === want, `${text}: written as ${r.text}, not ${want}`);
  expect(has(r.notes, re), `${text}: no note ${re} in ${JSON.stringify(r.notes)}`);
}
// a modules-less rack with modules=none keeps them out; a rack with neither stays empty
expect(load("v=2&rack=&modules=none").text === "v=2&rack=&modules=none", "an empty row with no modules");
expect(load("v=2&rack=").text === "v=2&rack=", "an empty row with both modules");
// a cable given input first is turned round, a missing colour is the next one
expect(load("v=2&rack=Lich:ufo,Genius:ufo&cables=1.cvAi-0.cv1o,0.go-1.g1i").text === "v=2&rack=Lich:ufo,Genius:ufo&cables=0.cv1o-1.cvAi.0,0.go-1.g1i.1",
  "an input-first cable or a missing colour");
// a narrow screen's two devices
{
  const r = load(racks[2], { max: 2 });
  expect(r.state.devices.length === 2 && has(r.notes, /at most 2 devices/), `max 2: ${JSON.stringify(r.notes)}`);
}
// the JSON file's shape (R6's second half): values out of range, bad entries, never an exception
{
  const v = validate({ devices: [{ device: "Lich", patch: "ufo", vals: { A: 1.5, B: "x", C: 0.5 } }, null, { device: 3 }],
    cables: [null, { from: { dev: 0, jack: "cv1o" } }, { from: { dev: "amp", jack: "x" }, to: { dev: 0, jack: "cvAi" } }] }, DEVICES, models);
  expect(v.state.devices.length === 1 && JSON.stringify(v.state.devices[0].vals) === '{"C":0.5}' && v.state.cables.length === 0 && v.notes.length >= 6,
    `a bad state: ${JSON.stringify(v)}`);
  for (const bad of [null, undefined, 3, "x", [], { devices: "x", cables: 7 }]) {
    try { validate(bad, DEVICES, models); } catch (e) { fails.push(`validate(${JSON.stringify(bad)}) threw ${e.message}`); }
  }
}
for (const t of ["v=2&rack=,,,", "v=2&rack=%E0%A4%A", "v=2&rack=Lich:ufo&cables=0.-1.&vals=0.:,:", "&&==&", "v=2&rack=Lich:ufo&cables=p.outL-p.outR.0,s.inL-s.inR.1"]) {
  try { load(t); } catch (e) { fails.push(`${t}: threw ${e.message}`); }
}

// ---------------------------------------------------------------- the characters

const jackBad = /[.,:&/-]/, nameBad = /[.,:&/]/;
let ids = 0;
for (const [name, d] of Object.entries(DEVICES)) {
  expect(!nameBad.test(name), `device name "${name}" has one of . , : & /`);
  for (const c of d.controls) {
    for (const id of [c.id, c.jack].filter(Boolean)) { ids++; expect(!jackBad.test(id), `${name}: jack or control id "${id}" has one of . , : & / -`); }
  }
}
for (const [kind, js] of Object.entries(MODULE_JACKS)) for (const id of Object.keys(js)) expect(!jackBad.test(id), `${kind}: jack "${id}"`);
for (const d of data.devices) expect(!nameBad.test(d), `models.json device "${d}"`);
for (const m of models) {
  expect(!nameBad.test(m.model), `model name "${m.model}" has one of . , : & /`);
  for (const r of [m.route, ...Object.keys(m.files)]) expect(!nameBad.test(r), `${m.model}: route "${r}"`);
  for (const p of m.parameters) expect(!jackBad.test(p.id), `${m.model}: parameter id "${p.id}"`);
}

if (fails.length) {
  console.error(`test-rack-state: ${fails.length} failure(s):\n  ${fails.join("\n  ")}`);
  process.exit(1);
}
console.log(`test-rack-state: ok (${racks.length} rack links and ${phase1.length} phase-1 links round-trip, ${drops.length} drops, `
  + `${ids} ids and ${models.length} models checked)`);
