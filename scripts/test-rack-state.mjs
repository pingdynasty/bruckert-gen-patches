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
// - The JSON file (toFile, fromFile, D166): export/import round trips of one, two and four devices, the same row by
//   hash and by file; a file too long, not JSON, of another format or a later version refused; the drops as the
//   hash's, with the same notes; keys not of the form left out with a note; every web/examples/ file listed in its
//   index.json read with no note (when there is one).
// - The characters the form relies on: no `.`, `,`, `:`, `&`, `/` or `-` in any jack id (web/devices.js and the
//   modules), and no `.`, `,`, `:`, `&` in any device name, model name or route (web/data/models.json).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { parseRack, validate, formatRack, defaultChain, MAX_DEVICES, MODULE_JACKS, toFile, fileText, fromFile, FILE_FORMAT, FILE_VERSION, FILE_MAX } = await import(path.join(ROOT, "web", "rack-state.js"));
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
  // one device with an LFO into its CV D and the player at -6 dB (D178): not phase 1's form
  "v=2&rack=Lich:waveguide-string&players=bass:-6&lfo=triangle:2.5&cables=p.outL-0.inL.0,p.outR-0.inR.1,0.outL-s.inL.2,0.outR-s.inR.3,l.out-0.cvDi.4",
  // two players and two LFOs (D181): the second of each by its index
  "v=2&rack=Lich:waveguide-string&players=bass:0,drums:-3&lfo=sine:0.1,square:4&cables=p.outL-0.inL.0,p1.outR-0.inR.1,0.outL-s.inL.2,l.out-0.cvDi.3,l1.out-0.cvAi.4",
];
for (const text of racks) {
  const r = load(text);
  expect(r.form === "rack", `${text}: read as ${r.form}`);
  expect(r.notes.length === 0, `${text}: notes ${JSON.stringify(r.notes)}`);
  expect(r.text === text, `${text}: written back as ${r.text}`);
  expect(load("#" + text).text === text, `${text}: with "#" not the same`);
}
expect(load(racks[2]).state.devices.length === 4 && load(racks[2]).state.cables.length === 7, "the four-device rack lost a device or a cable");
{
  const s = load(racks[3]).state;
  expect(s.lfos.length === 1 && s.lfos[0].shape === "triangle" && s.lfos[0].hz === 2.5 && s.players[0].db === -6, `the LFO rack read as ${JSON.stringify(s)}`);
  const two = load(racks[4]).state;
  expect(two.players.length === 2 && two.players[1].source === "drums" && two.lfos.length === 2 && two.cables[1].from.n === 1 && two.cables[4].from.n === 1,
    `two players and two LFOs read as ${JSON.stringify(two)}`);
  const back2 = fromFile(fileText(two), DEVICES, models);
  expect(!back2.error && !back2.notes.length && JSON.stringify(back2.state) === JSON.stringify(two), `two players' file reads as ${JSON.stringify(back2)}`);
  // an older link's pdb, an older file's player/playerDb/lfo: read as the lists
  expect(load("v=2&rack=Lich:ufo&lfo=saw:1&pdb=-6").state.players[0].db === -6, "an older link's pdb");
  const older = fromFile(JSON.stringify({ format: FILE_FORMAT, version: 1, devices: [], player: true, playerDb: -3, speaker: true, lfo: { shape: "saw", hz: 1 }, cables: [] }), DEVICES, models);
  expect(!older.notes.length && older.state.players[0].db === -3 && older.state.lfos[0].shape === "saw", `an older file: ${JSON.stringify(older)}`);
  // a fifth player or LFO is left out with a note
  const many = validate({ ...two, players: Array(5).fill({}), lfos: Array(5).fill({}) }, DEVICES, models);
  expect(many.state.players.length === 4 && many.state.lfos.length === 4 && many.notes.length === 2, `five players and LFOs: ${JSON.stringify(many.notes)}`);
  const back = fromFile(fileText(s), DEVICES, models);
  expect(!back.error && !back.notes.length && JSON.stringify(back.state) === JSON.stringify(s), `the LFO rack's file reads as ${JSON.stringify(back)}`);
  // a bad shape, speed or level: the defaults, with a note each
  const bad = validate({ ...s, lfos: [{ shape: "wobble", hz: 99 }], players: [{ db: 40, source: "kazoo" }] }, DEVICES, models);
  expect(bad.state.lfos[0].shape === "sine" && bad.state.lfos[0].hz === 0.5 && bad.state.players[0].db === 0 && bad.state.players[0].source === "bass" && bad.notes.length === 4,
    `a bad LFO and level: ${JSON.stringify(bad)}`);
}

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
  expect(r.state.devices.length === 1 && r.state.players.length === 1 && r.state.speaker, `${text}: not a rack of one with both modules`);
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

// ---------------------------------------------------------------- the JSON file (export and import, D166)

/** A file's text through the import's path: read and checked, written back as a link and as a file. */
function loadFile(text, opts = {}) {
  const r = fromFile(text, DEVICES, models, opts);
  return { ...r, link: r.state ? formatRack(r.state, DEVICES) : null, file: r.state ? fileText(r.state) : null };
}
let fileTrips = 0;
// round trips: one (with a missing module, and phase 1's form with its chain), two and four devices
for (const text of [racks[0], phase1[2], racks[1], racks[2]]) {
  const h = load(text);
  const out = fileText(h.state), f = loadFile(out);
  expect(f.error === null && f.notes.length === 0, `${text}: its file reads with ${f.error} ${JSON.stringify(f.notes)}`);
  // the same state gives the same row by hash and by file
  expect(f.link === h.text, `${text}: by file the row's link is ${f.link}`);
  expect(JSON.stringify(f.state) === JSON.stringify(h.state), `${text}: by file the state differs`);
  expect(f.file === out, `${text}: the file is not written back the same`);
  const o = JSON.parse(out);
  expect(o.format === FILE_FORMAT && o.version === FILE_VERSION && o.cables.length === h.state.cables.length
    && o.devices.length === h.state.devices.length, `${text}: the file's form: ${out}`);
  fileTrips++;
}
{
  // the file lists every cable (no implied chain) and both flags; route only off the chosen one; vals per device
  const o = toFile(load(phase1[2]).state);
  expect(o.players.length === 1 && o.speaker === true && o.cables.length === 6 && o.cables[0].from.dev === "player", `phase 1's file: ${JSON.stringify(o)}`);
  expect(JSON.stringify(o.devices) === '[{"device":"Lich","patch":"offset-spline-random","vals":{"A":0.25,"B":1,"C":0,"cvAi":0.5}}]', `phase 1's devices: ${JSON.stringify(o.devices)}`);
  const w = toFile(load(racks[2]).state);
  expect(w.players.length === 0 && w.speaker === false && w.devices[2].route === "faust" && w.cables[0].from.ch === 0 && w.cables[0].to.ch === undefined,
    `the four-device file: ${JSON.stringify(w)}`);
  // the spec's example (docs/patching-multi.md, JSON export and import): read with no note, as its link
  const spec = { format: "owl-gen-patches-rack", version: 1,
    devices: [{ device: "Lich", patch: "offset-spline-random", route: "gen", vals: { A: 0.42 } }, { device: "Genius", patch: "zdf-diode-ladder", vals: { A: 0.3 } }],
    cables: [{ from: { dev: 0, jack: "cv1o" }, to: { dev: 1, jack: "cvAi" }, color: 0 }] };
  const s = loadFile(JSON.stringify(spec));
  expect(s.error === null && s.notes.length === 0, `the spec's example: ${s.error} ${JSON.stringify(s.notes)}`);
  expect(s.link === "v=2&rack=Lich:offset-spline-random:gen,Genius:zdf-diode-ladder&cables=0.cv1o-1.cvAi.0&vals=0.A:0.42,1.A:0.3"
    || s.link === "v=2&rack=Lich:offset-spline-random,Genius:zdf-diode-ladder&cables=0.cv1o-1.cvAi.0&vals=0.A:0.42,1.A:0.3", `the spec's example as a link: ${s.link}`);
}
// refused: the row is kept (no state), the error says why
const refused = [
  ["x".repeat(FILE_MAX + 1), /over the 64 KiB/],
  [JSON.stringify({ format: FILE_FORMAT, version: 1, devices: [], cables: [], pad: "é".repeat(FILE_MAX / 2) }), /over the 64 KiB/],
  ["{\"format\": \"owl-gen-patches-rack\", ", /not JSON/],
  ["", /not JSON/],
  ["alert(1)", /not JSON/],
  ["[1, 2]", /not a JSON object/],
  ["null", /not a JSON object/],
  ['"owl-gen-patches-rack"', /not a JSON object/],
  [JSON.stringify({ version: 1, devices: [] }), /has no "format"/],
  [JSON.stringify({ format: "owl-gen-patches-rack-2", version: 1 }), /format is "owl-gen-patches-rack-2"/],
  [JSON.stringify({ format: FILE_FORMAT, version: 2, devices: [] }), /version 2 .* a later page/],
  [JSON.stringify({ format: FILE_FORMAT, devices: [] }), /version undefined/],
  [JSON.stringify({ format: FILE_FORMAT, version: "1" }), /version "1"/],
  [JSON.stringify({ format: FILE_FORMAT, version: 0.5 }), /version 0.5/],
];
for (const [text, re] of refused) {
  let r;
  try { r = fromFile(text, DEVICES, models); } catch (e) { fails.push(`fromFile(${text.slice(0, 40)}) threw ${e.message}`); continue; }
  expect(r.state === null && typeof r.error === "string" && re.test(r.error), `${text.slice(0, 60)}: ${JSON.stringify(r).slice(0, 200)}, not ${re}`);
}
expect(fromFile(JSON.stringify({ format: FILE_FORMAT, version: 1, devices: [] }) + " ".repeat(FILE_MAX), DEVICES, models).error !== null, "a padded file is measured");
expect(fromFile(42, DEVICES, models).error === "the file is not text", "a file that is not text");
// the drops: as the hash's, each with a note; unknown keys left out with a note
const fileDrops = [
  // [file, its link, a note's pattern]
  [{ devices: [{ device: "Lich", patch: "offset-spline-random" }, { device: "Foo", patch: "ufo", vals: { A: 0.5 } }, { device: "Genius", patch: "ufo", vals: { A: 0.3 } }],
    cables: [{ from: { dev: 0, jack: "cv1o" }, to: { dev: 2, jack: "cvAi" }, color: 1 }, { from: { dev: 1, jack: "x" }, to: { dev: 2, jack: "cvAi" }, color: 2 }] },
    "v=2&rack=Lich:offset-spline-random,Genius:ufo&cables=0.cv1o-1.cvAi.1&vals=1.A:0.3", /no device "Foo"/],
  [{ devices: [{ patch: "ufo" }, { device: "Genius", patch: "ufo" }] }, "v=2&rack=Genius:ufo", /no device "null"/],
  [{ devices: [{ device: "Genius" }, { device: "Genius", patch: "ufo" }] }, "v=2&rack=Genius:ufo", /no patch "null"/],
  [{ devices: [{ device: "Genius", patch: "ufo", route: "tape" }, { device: "Lich", patch: "ufo" }] }, "v=2&rack=Lich:ufo", /no route "tape"/],
  [{ devices: [1, 2, 3, 4, 5].map(() => ({ device: "Lich", patch: "ufo" })) }, "v=2&rack=Lich:ufo,Lich:ufo,Lich:ufo,Lich:ufo", /at most 4 devices/],
  [{ devices: [{ device: "Lich", patch: "ufo", vals: { A: 2, Q: 0.5, B: 0.5 } }] }, "v=2&rack=Lich:ufo&vals=0.B:0.5", /not between 0 and 1/],
  [{ devices: [{ device: "Lich", patch: "ufo" }, { device: "Genius", patch: "ufo" }], cables: [{ from: { dev: 0, jack: "cv1o" }, to: { dev: 1, jack: "g1i" }, color: 0 }] },
    "v=2&rack=Lich:ufo,Genius:ufo", /like to like/],
  [{ devices: [{ device: "Lich", patch: "ufo" }], speaker: false, cables: [{ from: { dev: 0, jack: "outL" }, to: { dev: "speaker", jack: "inL" }, color: 0 }] },
    "v=2&rack=Lich:ufo&modules=player", /no speaker/],
  [{ devices: [{ device: "Lich", patch: "ufo" }, { device: "Genius", patch: "ufo" }], cables: [{ from: { dev: 0, jack: "cv1o" }, to: { dev: 1, jack: "cvAi" }, color: 12 }] },
    "v=2&rack=Lich:ufo,Genius:ufo&cables=0.cv1o-1.cvAi.0", /colour 12/],
  [{ devices: [{ device: "Lich", patch: "ufo", invalid: "x", knob: 1 }], chain: true, extra: 1 }, "v=2&rack=Lich:ufo", /device 0 has "invalid"/],
  [{ devices: [{ device: "Lich", patch: "ufo" }], chain: true }, "v=2&rack=Lich:ufo", /"chain" is not part of a rack file/],
  [{ devices: [{ device: "Lich", patch: "ufo" }, { device: "Genius", patch: "ufo" }], cables: [{ from: { dev: 0, jack: "cv1o", x: 1 }, to: { dev: 1, jack: "cvAi" }, color: 0, w: 2 }] },
    "v=2&rack=Lich:ufo,Genius:ufo&cables=0.cv1o-1.cvAi.0", /cable 0's from has "x"/],
  [{ devices: "Lich" }, "v=2&rack=", /devices is not a list/],
  [{ devices: [], cables: {} }, "v=2&rack=", /cables is not a list/],
  [{ devices: [], player: "no" }, "v=2&rack=", /player is not true or false/],
  [{ devices: [null, { device: "Lich", patch: "ufo" }], cables: [null, 3, { from: 1, to: 2 }] }, "v=2&rack=Lich:ufo", /not from-to/],
];
for (const [o, want, re] of fileDrops) {
  const f = loadFile(JSON.stringify({ format: FILE_FORMAT, version: 1, ...o }));
  expect(f.error === null && f.link === want, `${JSON.stringify(o)}: read as ${f.link} (${f.error}), not ${want}`);
  expect(has(f.notes, re), `${JSON.stringify(o)}: no note ${re} in ${JSON.stringify(f.notes)}`);
}
// the drops are the hash's: a link and its file lose the same items with the same notes
for (const [text] of drops.slice(0, 15)) {
  const h = load(text);
  const p = parseRack(text);
  const f = fromFile(JSON.stringify({ format: FILE_FORMAT, version: 1, ...p.state }), DEVICES, models, { fallback });
  const vn = validate(p.state, DEVICES, models, { fallback }).notes;
  if (p.state.devices.some((d) => d.invalid !== undefined)) continue;
  expect(f.error === null && formatRack(f.state, DEVICES) === h.text, `${text}: by file ${f.state && formatRack(f.state, DEVICES)}, by hash ${h.text}`);
  expect(JSON.stringify(f.notes) === JSON.stringify(vn), `${text}: by file the notes ${JSON.stringify(f.notes)}, by hash ${JSON.stringify(vn)}`);
}
// the examples (web/examples/, when there are any): each listed file reads with no note
let examples = 0;
{
  const dir = path.join(ROOT, "web", "examples"), index = path.join(dir, "index.json");
  if (fs.existsSync(index)) {
    let list = null;
    try { list = JSON.parse(fs.readFileSync(index, "utf8")); } catch (e) { fails.push(`web/examples/index.json: ${e.message}`); }
    if (list !== null && !Array.isArray(list)) fails.push("web/examples/index.json is not a list");
    for (const e of Array.isArray(list) ? list : []) {
      const ok = e && typeof e.file === "string" && /^[A-Za-z0-9_-]+\.json$/.test(e.file) && typeof e.title === "string" && e.title && typeof e.description === "string";
      if (!ok) { fails.push(`web/examples/index.json: ${JSON.stringify(e)} is not {file, title, description}`); continue; }
      const p = path.join(dir, e.file);
      if (!fs.existsSync(p)) { fails.push(`web/examples/${e.file}: listed, missing`); continue; }
      const f = fromFile(fs.readFileSync(p, "utf8"), DEVICES, models);
      expect(f.error === null && f.notes.length === 0, `web/examples/${e.file}: ${f.error || JSON.stringify(f.notes)}`);
      examples++;
    }
  }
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
  + `${fileTrips} files round-trip, ${refused.length} files refused, ${fileDrops.length} file drops, ${examples} examples, ${ids} ids and ${models.length} models checked)`);
