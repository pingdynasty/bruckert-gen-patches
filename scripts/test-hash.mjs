#!/usr/bin/env node
// test-hash.mjs: the page's link (web/hash.js, the URL hash v=2; graphical patching, phase 1), in node, no browser,
// for the gate (scripts/check.sh). GPLv3, owl-gen-patches.
//
// - Round trip: a link formatted from a state parses back to it, and formatting what was parsed gives the same text,
//   for links with and without route, cables and values, and for a cable of every pair of CV and gate jacks of
//   every device (web/devices.js ids: none needs escaping).
// - Today's links (no v): device, patch and route are read, as URLSearchParams wrote them; cables and values in such
//   a link are left out with a note.
// - What cannot be read is left out with a note, never an exception: a malformed cable, a colour outside the
//   palette (kept, colour null), a value out of 0..1 or not a number, a key given twice, an unknown key, the phase 2
//   forms (rack, a cable between devices), an unknown version.
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { formatHash, formatValue, parseHash, VERSION } = await import(path.join(ROOT, "web", "hash.js"));
const { DEVICES } = await import(path.join(ROOT, "web", "devices.js"));

const fails = [];
const expect = (cond, what) => { if (!cond) fails.push(what); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------------------------------------------------------------- round trips

const states = [
  { device: "Magus", patch: "aether-drift" },
  { device: "Genius", patch: "ufo", route: "gen" },
  { device: "Lich", patch: "offset-spline-random", cables: [{ from: "cv1o", to: "cvAi", color: 2 }, { from: "go", to: "g1i", color: 0 }],
    vals: [["A", 0.25], ["BA", 1], ["C", 0], ["cvAi", 0.5]] },
  { device: "Magus", patch: "poisson-cloud", route: "faust", cables: [{ from: "p7", to: "p1", color: 6 }] },
];
for (const s of states) {
  const text = formatHash(s), h = parseHash(text);
  expect(h.notes.length === 0, `${text}: notes ${JSON.stringify(h.notes)}`);
  expect(h.version === VERSION && h.device === s.device && h.patch === s.patch && h.route === (s.route || null), `${text}: read as ${JSON.stringify(h)}`);
  expect(same(h.cables, s.cables || []) && same(h.vals, s.vals || []), `${text}: cables or vals read as ${JSON.stringify([h.cables, h.vals])}`);
  expect(formatHash(h) === text, `${text}: written back as ${formatHash(h)}`);
  expect(parseHash("#" + text).device === s.device, `${text}: with "#" not read`);
}
expect(formatHash(states[2]) === "v=2&device=Lich&patch=offset-spline-random&cables=cv1o-cvAi.2,go-g1i.0&vals=A:0.25,BA:1,C:0,cvAi:0.5",
  `the readable form: ${formatHash(states[2])}`);

// every pair of CV or gate jacks of every device, as the page would write them
let pairs = 0;
for (const [name, d] of Object.entries(DEVICES)) {
  const jacks = d.controls.filter((c) => c.id && (c.signal === "cv" || c.signal === "gate"));
  for (const a of jacks) for (const b of jacks) {
    if (a === b) continue;
    const s = { device: name, patch: "x", cables: [{ from: a.id, to: b.id, color: pairs % 7 }] }, text = formatHash(s);
    const h = parseHash(text);
    expect(!h.notes.length && same(h.cables, s.cables) && formatHash(h) === text, `${name} ${a.id}-${b.id}: ${text} read as ${JSON.stringify(h)}`);
    pairs++;
  }
}
expect(pairs > 100, `only ${pairs} jack pairs`);

// positions: three decimals at most, written as short as they read
for (const [v, t] of [[0, "0"], [1, "1"], [0.5, "0.5"], [0.4237, "0.424"], [0.0004, "0"], [1e-3, "0.001"], [0.9999, "1"], [2, "1"], [-1, "0"]]) {
  expect(formatValue(v) === t, `formatValue(${v}) = ${formatValue(v)}, not ${t}`);
}
for (let i = 0; i <= 1000; i++) {
  const v = i / 1000, h = parseHash(`v=2&vals=A:${formatValue(v)}`);
  if (!(h.vals.length === 1 && formatValue(h.vals[0][1]) === formatValue(v))) { fails.push(`value ${v} does not round-trip`); break; }
}

// ---------------------------------------------------------------- today's links (no v)

{
  const old = new URLSearchParams({ device: "Lich", patch: "offset-spline-random", route: "gen" }).toString();
  const h = parseHash("#" + old);
  expect(h.version === 1 && h.device === "Lich" && h.patch === "offset-spline-random" && h.route === "gen" && !h.notes.length,
    `today's link ${old} read as ${JSON.stringify(h)}`);
  const h2 = parseHash("device=Genius&patch=ufo&cables=cv1o-cvAi.0&vals=A:0.5");
  expect(h2.device === "Genius" && !h2.cables.length && !h2.vals.length && h2.notes.length === 2, `cables in a link without v: ${JSON.stringify(h2)}`);
  expect(same(parseHash(""), { version: 1, device: null, patch: null, route: null, cables: [], vals: [], notes: [] }), "an empty hash");
}

// ---------------------------------------------------------------- what cannot be read: left out, with a note

const bad = [
  // [hash, what is kept, how many notes]
  ["v=2&device=Lich&patch=x&cables=cv1o-cvAi.2,cv1ocvAi,cv1o-cvBi.9,-cvAi.1", { cables: [{ from: "cv1o", to: "cvAi", color: 2 }, { from: "cv1o", to: "cvBi", color: null }] }, 3],
  ["v=2&cables=cv1o-cvAi", { cables: [{ from: "cv1o", to: "cvAi", color: null }] }, 0],
  ["v=2&vals=A:0.5,B:7,C:-0.1,D:abc,E:,F,G:NaN,H:Infinity,A:0.2", { vals: [["A", 0.5]] }, 8],
  ["v=2&device=Lich&device=Genius", { device: "Lich" }, 1],
  ["v=2&device=Lich&colour=3&rack=Genius:ufo", { device: "Lich" }, 2],
  ["v=2&cables=1.cv1o-0.cvAi.3", { cables: [] }, 1],
  ["v=3&device=Lich&patch=ufo&cables=cv1o-cvAi.0", { version: null, device: "Lich", patch: "ufo", cables: [] }, 2],
  ["v=2&device=<script>&patch=%E0%A4%A", { device: null, patch: null }, 2],
];
for (const [text, want, notes] of bad) {
  let h;
  try { h = parseHash(text); } catch (e) { fails.push(`${text}: threw ${e.message}`); continue; }
  for (const [k, v] of Object.entries(want)) expect(same(h[k], v), `${text}: ${k} is ${JSON.stringify(h[k])}, not ${JSON.stringify(v)}`);
  expect(h.notes.length === notes, `${text}: ${h.notes.length} notes, not ${notes}: ${JSON.stringify(h.notes)}`);
}
for (const junk of [null, undefined, "#", "&&&", "=", "v", "cables=", "v=2&cables=,,", "v=2&vals=:"]) {
  try { parseHash(junk); } catch (e) { fails.push(`${JSON.stringify(junk)}: threw ${e.message}`); }
}

if (fails.length) {
  for (const f of fails) console.error(`test-hash: ${f}`);
  process.exit(1);
}
console.log(`test-hash: ok (${states.length} links round-trip, ${pairs} jack pairs, today's links, ${bad.length} bad links)`);
