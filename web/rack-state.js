// owl-gen-patches web page (DEL6): the rack page's state as plain data, its checks and its link (the URL hash's
// `rack` form; graphical patching task R6, docs/patching-multi.md section 3; docs/decisions.md D159-D163). No DOM:
// node tests it (scripts/test-rack-state.mjs), and the JSON export and import (toFile, fromFile; D166) use the same state.
// GPLv3, owl-gen-patches (see ../LICENSE, ../ATTRIBUTIONS.md).
//
// The state, in the JSON file's shape (docs/patching-multi.md, JSON export and import):
//
//   {devices: [{device: "Lich", patch: "offset-spline-random", route: "gen", vals: {A: 0.42, cvAi: 0.5}}, ...],
//    players: [{source: "bass", db: 0}], speaker: true, lfos: [{shape: "sine", hz: 0.5}],
//    cables: [{from: {dev: 0, jack: "cv1o"}, to: {dev: 1, jack: "cvAi"}, color: 0},
//             {from: {dev: "player", jack: "outL"}, to: {dev: 0, jack: "in", ch: 0}, color: 1}, ...]}
//
// - devices: left to right, numbered from 0; `route` only when it is not the model's chosen one; `vals` the
//   controls that differ from their defaults, keyed as phase 1's link (a parameter by its OwlProgram id, an
//   attenuator by its jack's id);
// - players: the row's players, left to right at its start (D181: up to MAX_MODULES), each with its source and
//   level in dB (D178); lfos: its LFOs after them, each {shape, hz} (D178, D181); speaker: whether the row has the
//   speaker (one, at its end). The file's older keys read too: `player` (a boolean), `playerDb`, `lfo`;
// - cables: output to input; an end's `dev` is a device's number or "player" / "lfo" / "speaker", `n` the module's
//   index among its kind when it is not the first (D181); `ch` (0 left, 1 right)
//   only on a stereo jack's end (the Witch's In and Out, D133, D145); `color` an index into the palette.
//
// The link (D160-D162):
//
//   #v=2&rack=Lich:offset-spline-random:gen,Genius:zdf-diode-ladder&cables=p.outL-0.inL.0,0.cv1o-1.cvAi.4,...
//       &vals=0.A:0.42,1.A:0.3[&modules=speaker][&players=bass:0,drums:-6][&lfo=sine:0.5,saw:2]
//
// - rack: each device `device:patch[:route]`; cables: `n.jack[/L|R]` ends (n a device's number, `p` the player, `s`
//   the speaker; /L or /R a stereo end's channel) and the colour; vals: `n.key:value`; modules: written only when
//   one is missing (`player`, `speaker` or `none`); players: each player's `source:db`, when the row has more than
//   one or one off its default (bass, 0 dB); lfo: each LFO's `shape:hz`. A cable end of the second player is
//   `p1`, of the third LFO `l2` (D181). An older link's `pdb` (the one player's level) reads too.
// - A rack of one device, both modules and the default audio chain (player -> device -> speaker, D141) is written
//   in phase 1's form (web/hash.js: device, patch, route, cables and vals unprefixed), the chain left implied; and a
//   hash without `rack` (phase 1's, or a v1 link) is read as that rack. So every one-device link reads on both pages.

import { NAME, ID, VERSION, readFields, readVersion, listed, readColor, readVals, formatValue, parseHash, formatHash } from "./hash.js";
import { jackRoles } from "./patching.js";

/** The row's most devices (question 5, D142). */
export const MAX_DEVICES = 4;
/** The modules' jacks (D135; web/rack.js draws them), and their letters in the link. */
export const MODULE_JACKS = {
  player: { outL: { dir: "out", ch: 0, name: "Out L" }, outR: { dir: "out", ch: 1, name: "Out R" } },
  speaker: { inL: { dir: "in", ch: 0, name: "In L" }, inR: { dir: "in", ch: 1, name: "In R" } },
  lfo: { out: { dir: "out", name: "Out", signal: "cv" } },
};
/** The LFO module's shapes, its speed range (Hz) and default (D178); the player's level range (dB). */
export const LFO_SHAPES = ["sine", "triangle", "saw", "square", "random"];
export const LFO_HZ = { min: 0.01, max: 20, init: 0.5 };
export const PLAYER_DB = { min: -40, max: 6 };
/** The player's sources (the page's menu; "mic" and "file" are the page's input, D181) and the most of each module. */
export const PLAYER_SOURCES = ["bass", "drums", "ramp", "clock", "sine", "noise", "mic", "file"];
export const MAX_MODULES = 4;
const LETTER = { player: "p", speaker: "s", lfo: "l" }, KIND = { p: "player", s: "speaker", l: "lfo" };
const PATCHABLE = ["cv", "gate", "audio"];
const END = new RegExp(`^(\\d+|[pl]\\d*|s)\\.(${ID})(?:/([LR]))?$`);
const RACK_CABLE = new RegExp(`^(\\d+\\.${ID}(?:/[LR])?|(?:[pl]\\d*|s)\\.${ID}(?:/[LR])?)-(\\d+\\.${ID}(?:/[LR])?|(?:[pl]\\d*|s)\\.${ID}(?:/[LR])?)(?:\\.([0-9]+))?$`);
const RACK_KEYS = ["v", "rack", "modules", "cables", "vals", "players", "lfo", "pdb"];

const isDev = (d) => Number.isInteger(d) && d >= 0;
const isModule = (d) => d === "player" || d === "speaker" || d === "lfo";
/** A module end's index among its kind (0 the first; `n` given only from 1). */
const nOf = (e) => (Number.isInteger(e.n) && e.n > 0 ? e.n : 0);
/** Whether a clean state has module `dev` number `n`. */
const hasModule = (state, dev, n = 0) => (dev === "player" ? state.players.length > n : dev === "lfo" ? state.lfos.length > n : n === 0 && !!state.speaker);
const isDefaultPlayer = (p) => p.source === "bass" && p.db === 0;
/** An LFO's speed as written: three significant figures. */
const hzText = (hz) => String(Number(hz.toPrecision(3)));
const stereoCh = (r) => r && r.signal === "audio" && r.ch === "LR";

// ---------------------------------------------------------------- the jacks

/** The jacks of a device for a model (patching.js jackRoles, from `devices`), or a module's. */
function rolesOf(kind, model, devices) {
  if (isModule(kind)) {
    const out = {};
    for (const [id, j] of Object.entries(MODULE_JACKS[kind])) out[id] = { id, signal: j.signal || "audio", dir: j.dir, ch: j.ch, name: j.name };
    return out;
  }
  return jackRoles(kind, model || { outputs: [] }, devices);
}

/** A slot's audio ends on side `dir`, one per channel (0, 1): a mono jack, or a stereo jack with `ch` (as
 * web/rack.js audioEnds, D141). */
function audioEnds(roles, dev, dir) {
  const rs = Object.values(roles).filter((r) => r.signal === "audio" && r.dir === dir), out = [];
  for (const ch of [0, 1]) {
    const mono = rs.find((r) => r.ch === ch), st = rs.find((r) => r.ch === "LR");
    if (mono) out.push({ dev, jack: mono.id });
    else if (st) out.push({ dev, jack: st.id, ch });
  }
  return out;
}

/**
 * The default audio chain of a rack of one device (D141): the player's outs into the device's ins and its outs into
 * the speaker, a cable per channel, coloured from 0 in that order, as a new rack page patches it.
 */
export function defaultChain(device, devices) {
  const dev = rolesOf(device, null, devices), cables = [];
  const pairs = [[audioEnds(rolesOf("player"), "player", "out"), audioEnds(dev, 0, "in")],
    [audioEnds(dev, 0, "out"), audioEnds(rolesOf("speaker"), "speaker", "in")]];
  for (const [outs, ins] of pairs) outs.forEach((o, i) => { if (ins[i]) cables.push({ from: o, to: ins[i], color: cables.length }); });
  return cables;
}

const sameEnd = (a, b) => a.dev === b.dev && nOf(a) === nOf(b) && a.jack === b.jack && (a.ch ?? null) === (b.ch ?? null);
const sameCable = (a, b) => sameEnd(a.from, b.from) && sameEnd(a.to, b.to) && a.color === b.color;

// ---------------------------------------------------------------- the checks

/**
 * The state cleaned for `devices` (web/devices.js DEVICES) and `models` (data/models.json's list): {state, notes}.
 * Never an error: an unknown device, model or route drops that device, and its cables with it (the others
 * renumbered); a device past `max` is dropped; an unknown jack or control, an incompatible cable (unlike signals,
 * two outputs or inputs, a stereo channel taken, a jack patched twice), a value outside 0..1 drop that item. Each
 * drop leaves a note (a short sentence). A cable given input first is turned round; a stereo end without its
 * channel takes the first one free; a colour missing or outside the palette (`colors`) is the one after the
 * cable before it. `fallback`: {device, patch} for an entry that names none (a phase-1 link without them); a
 * state from a phase-1 link (`chain`) gets the default audio chain first.
 */
export function validate(state, devices, models, { max = MAX_DEVICES, colors = 7, fallback = {}, offered = null } = {}) {
  const notes = [], note = (s) => notes.push(s);
  const src = state && typeof state === "object" ? state : {};
  const list = Array.isArray(src.devices) ? src.devices : [];
  const out = { devices: [], players: [], speaker: src.speaker !== false, lfos: [], cables: [] };
  // the players (D181), or an older state's one `player` and its `playerDb`
  const players = Array.isArray(src.players) ? src.players : src.player === false ? [] : [{ db: src.playerDb }];
  for (const [i, p0] of players.entries()) {
    if (out.players.length >= MAX_MODULES) { note(`the row holds at most ${MAX_MODULES} players: player ${i + 1} is left out with its cables`); break; }
    const p = p0 && typeof p0 === "object" ? p0 : {};
    const source = p.source === undefined ? "bass" : PLAYER_SOURCES.includes(p.source) ? p.source : null;
    if (source === null) note(`player ${i + 1} has no source ${JSON.stringify(p.source)}: it plays the bass loop`);
    let db = 0;
    if (p.db !== undefined && p.db !== 0) {
      if (typeof p.db === "number" && Number.isFinite(p.db) && p.db >= PLAYER_DB.min && p.db <= PLAYER_DB.max) db = Math.round(p.db * 2) / 2;
      else note(`player ${i + 1}'s level ${JSON.stringify(p.db)} is not ${PLAYER_DB.min} to ${PLAYER_DB.max} dB: it is 0 dB`);
    }
    out.players.push({ source: source || "bass", db });
  }
  // the LFOs (D178, D181), or an older state's one `lfo`: a bad shape or speed replaced by the default with a note
  const lfos = Array.isArray(src.lfos) ? src.lfos : src.lfo !== undefined && src.lfo !== null && src.lfo !== false ? [src.lfo] : [];
  for (const [i, l0] of lfos.entries()) {
    if (out.lfos.length >= MAX_MODULES) { note(`the row holds at most ${MAX_MODULES} LFOs: LFO ${i + 1} is left out with its cables`); break; }
    const l = l0 && typeof l0 === "object" ? l0 : {};
    const shape = LFO_SHAPES.includes(l.shape) ? l.shape : "sine";
    if (l.shape !== undefined && shape !== l.shape) note(`LFO ${i + 1} has no shape ${JSON.stringify(l.shape)}: it is a sine`);
    const ok = typeof l.hz === "number" && Number.isFinite(l.hz) && l.hz >= LFO_HZ.min && l.hz <= LFO_HZ.max;
    if (l.hz !== undefined && !ok) note(`LFO ${i + 1}'s speed ${JSON.stringify(l.hz)} is not ${LFO_HZ.min} to ${LFO_HZ.max} Hz: it is ${LFO_HZ.init} Hz`);
    out.lfos.push({ shape, hz: ok ? +hzText(l.hz) : LFO_HZ.init });
  }
  const map = new Map(), models_ = new Map();
  const known = (d) => typeof d === "string" && Object.prototype.hasOwnProperty.call(devices, d) && (!offered || offered.includes(d));
  list.forEach((e0, i) => {
    const e = e0 && typeof e0 === "object" ? e0 : {};
    const device = e.device ?? fallback.device ?? null, patch = e.patch ?? fallback.patch ?? null;
    const what = `device ${i}${typeof device === "string" ? ` (${device})` : ""}`;
    if (e.invalid !== undefined) { note(`${what}: "${e.invalid}" is not device:patch:route: left out with its cables`); return; }
    if (!known(device)) { note(`no device "${device}": ${what} is left out with its cables`); return; }
    const m = models.find((x) => x.model === patch);
    if (!m) { note(`no patch "${patch}": ${what} is left out with its cables`); return; }
    let route = e.route ?? null;
    if (route !== null && !((route === "faust" || route === "gen") && m.files && m.files[route])) {
      note(`no route "${route}" for ${patch}: ${what} is left out with its cables`); return;
    }
    if (out.devices.length >= max) { note(`the row holds at most ${max} devices: ${what} is left out with its cables`); return; }
    if (route === m.route) route = null;
    // the controls: a parameter by its OwlProgram id, an attenuator by its jack's id (D122)
    const params = new Set((m.parameters || []).map((p) => p.id));
    const pots = new Set((devices[device].controls || []).filter((c) => c.kind === "pot" && c.jack).map((c) => c.jack));
    const vals = {};
    const given = e.vals && typeof e.vals === "object" ? (Array.isArray(e.vals) ? e.vals : Object.entries(e.vals)) : [];
    for (const [k, v] of given) {
      if (!params.has(k) && !pots.has(k)) { note(`${patch} on the ${device} has no control "${k}": its value is left out`); continue; }
      if (!(typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1)) { note(`${k} on ${what}: ${v} is not between 0 and 1: left out`); continue; }
      if (k in vals) continue;
      vals[k] = v;
    }
    map.set(i, out.devices.length);
    models_.set(out.devices.length, m);
    out.devices.push(route ? { device, patch, route, vals } : { device, patch, vals });
  });
  const roles = (dev) => (out.devices[dev] ? rolesOf(out.devices[dev].device, models_.get(dev), devices) : null);
  const cables = [...(src.chain && out.devices.length === 1 && out.players.length && out.speaker ? defaultChain(out.devices[0].device, devices) : []),
    ...(Array.isArray(src.cables) ? src.cables : [])];
  const endText = (e) => (e && typeof e === "object" ? `${isModule(e.dev) ? `${e.dev}${nOf(e) ? ` ${nOf(e) + 1}` : ""}` : `device ${e.dev}`} ${e.jack}` : "?");
  const kept = [];
  for (const k of cables) {
    const text = k && k.from && k.to ? `${endText(k.from)} to ${endText(k.to)}` : JSON.stringify(k);
    if (!k || !k.from || !k.to) { note(`cable ${text} is not from-to: left out`); continue; }
    // the ends: renumbered past a dropped device; a dropped device's cables go with it (its note says so)
    const ends = [];
    let gone = null;
    for (const e of [k.from, k.to]) {
      let dev = e.dev;
      const n = isModule(dev) ? nOf(e) : 0;
      if (isDev(dev)) { if (!map.has(dev)) { gone = ""; break; } dev = map.get(dev); }
      else if (isModule(dev)) { if (!hasModule(out, dev, n)) { gone = `the row has no ${dev}${n ? ` ${n + 1}` : ""}`; break; } }
      else { gone = `no device ${JSON.stringify(dev)}`; break; }
      const r = (isModule(dev) ? rolesOf(dev) : roles(dev))[e.jack];
      if (!r) { gone = `no jack "${e.jack}" on ${isModule(dev) ? `the ${dev}` : `the ${out.devices[dev].device}`}`; break; }
      if (!PATCHABLE.includes(r.signal) || !(r.dir === "in" || r.dir === "out")) { gone = `${r.name} is not patchable`; break; }
      ends.push({ end: { dev, ...(n ? { n } : {}), jack: e.jack, ...(stereoCh(r) && (e.ch === 0 || e.ch === 1) ? { ch: e.ch } : {}) }, r });
    }
    if (gone !== null) { if (gone) note(`cable ${text}: ${gone}: left out`); continue; }
    let [a, b] = ends;
    if (a.r.signal !== b.r.signal) { note(`cable ${text}: ${a.r.signal} to ${b.r.signal}: like to like only: left out`); continue; }
    if (a.r.dir === b.r.dir) { note(`cable ${text}: both are ${a.r.dir === "in" ? "inputs" : "outputs"}: left out`); continue; }
    if (a.r.dir === "in") [a, b] = [b, a];
    const c = { from: a.end, to: b.end, color: Number.isInteger(k.color) && k.color >= 0 && k.color < colors ? k.color : null };
    if (k.color !== null && k.color !== undefined && c.color === null) note(`cable ${text}: colour ${k.color} is not one of the ${colors}: the next one is used`);
    // a stereo end: a cable per channel, the one it names or the first one free (D133, D145)
    let why = null;
    for (const [side, x] of [["from", a], ["to", b]]) {
      if (!stereoCh(x.r)) continue;
      const taken = kept.filter((q) => q[side].dev === c[side].dev && nOf(q[side]) === nOf(c[side]) && q[side].jack === c[side].jack).map((q) => q[side].ch);
      if (c[side].ch === undefined) {
        const free = [0, 1].find((n) => !taken.includes(n));
        if (free === undefined) { why = `${x.r.name} has a cable on each channel`; break; }
        c[side].ch = free;
      } else if (taken.includes(c[side].ch)) { why = `${x.r.name} has a cable on its ${c[side].ch ? "right" : "left"} channel`; break; }
    }
    if (!why && kept.some((q) => sameEnd(q.from, c.from) && sameEnd(q.to, c.to))) why = "they are already patched";
    if (why) { note(`cable ${text}: ${why}: left out`); continue; }
    kept.push(c);
  }
  // a cable without a colour gets the one after the cable before it (as phase 1's links, D123)
  let next = 0;
  for (const c of kept) { if (c.color === null) c.color = next % colors; next = c.color + 1; }
  out.cables = kept;
  return { state: out, notes };
}

// ---------------------------------------------------------------- the link

/**
 * The hash's state, before the checks (validate): {state, notes, form}. `form` is "rack" (the `rack` form),
 * "phase1" (v=2 without `rack`) or "v1" (no v); the last two are a rack of one device with the default audio chain
 * (`chain: true`) and the link's unprefixed cables and values as that device's. What cannot be read is left out
 * with a note, never an exception.
 */
export function parseRack(text, { colors = 7 } = {}) {
  const notes = [], read = [];
  const fields = readFields(text, read);
  if (!fields.has("rack") || readVersion(fields, []) !== VERSION) {
    const h = parseHash(text, { colors, rack: true });
    notes.push(...h.notes);
    if (fields.has("rack")) notes.push(`rack needs v=${VERSION}: only one device is read`);
    const state = { devices: [{ device: h.device, patch: h.patch, ...(h.route ? { route: h.route } : {}), vals: Object.fromEntries(h.vals) }],
      players: [{}], speaker: true, chain: true,
      cables: h.cables.map((k) => ({ from: { dev: 0, jack: k.from }, to: { dev: 0, jack: k.to }, color: k.color })) };
    return { state, notes, form: h.version === 1 ? "v1" : "phase1" };
  }
  notes.push(...read);
  for (const k of fields.keys()) {
    if (RACK_KEYS.includes(k)) continue;
    if (k === "device" || k === "patch" || k === "route") continue;
    notes.push(`"${k}" is not part of a link`);
  }
  const lost = ["device", "patch", "route"].filter((k) => fields.has(k));
  if (lost.length) notes.push(`${lost.join(", ")} ${lost.length > 1 ? "are" : "is"} left out: the link's rack is read`);
  const state = { devices: [], players: [{}], speaker: true, lfos: [], cables: [] };
  for (const item of listed(fields, "rack")) {
    const parts = item.split(":");
    if (parts.length < 1 || parts.length > 3 || !parts.every((p) => NAME.test(p))) { state.devices.push({ invalid: item }); continue; }
    const [device, patch = null, route = null] = parts;
    state.devices.push(route ? { device, patch, route, vals: {} } : { device, patch, vals: {} });
  }
  if (fields.has("modules")) {
    const ms = fields.get("modules") === "none" ? [] : listed(fields, "modules");
    for (const m of ms) if (m !== "player" && m !== "speaker") notes.push(`modules: "${m}" is not the player or the speaker`);
    if (!ms.includes("player")) state.players = [];
    state.speaker = ms.includes("speaker");
  }
  if (fields.has("players")) {
    state.players = listed(fields, "players").map((x) => {
      const [source, db] = x.split(":");
      return { source: source || undefined, db: db === undefined || db === "" ? undefined : Number(db) };
    });
  }
  if (fields.has("lfo")) {
    state.lfos = listed(fields, "lfo").map((x) => {
      const [shape, hz] = x.split(":");
      return { shape, hz: hz === undefined || hz === "" ? undefined : Number(hz) };
    });
  }
  if (fields.has("pdb") && state.players[0]) state.players[0].db = Number(fields.get("pdb"));
  const end = (s) => {
    const m = END.exec(s);
    const dev = /^\d+$/.test(m[1]) ? +m[1] : KIND[m[1][0]], n = /^\d+$/.test(m[1]) ? 0 : +(m[1].slice(1) || 0);
    return { dev, ...(n ? { n } : {}), jack: m[2], ...(m[3] ? { ch: m[3] === "R" ? 1 : 0 } : {}) };
  };
  for (const c of listed(fields, "cables")) {
    const m = RACK_CABLE.exec(c);
    if (!m) { notes.push(`cable "${c}" is not n.jack-n.jack.colour`); continue; }
    state.cables.push({ from: end(m[1]), to: end(m[2]), color: readColor(m[3], colors, c, notes) });
  }
  for (const [key, v] of readVals(listed(fields, "vals"), notes, new RegExp(`^\\d+\\.${ID}$`))) {
    const i = key.indexOf("."), n = +key.slice(0, i), k = key.slice(i + 1);
    if (!state.devices[n] || state.devices[n].invalid !== undefined) { notes.push(`value "${key}": the rack has no device ${n}: left out`); continue; }
    state.devices[n].vals[k] = v;
  }
  return { state, notes, form: "rack" };
}

/** A cable end in the link: `n.jack`, `p.outL`, `0.in/R`. */
function endText(e) {
  return `${isModule(e.dev) ? `${LETTER[e.dev]}${nOf(e) || ""}` : e.dev}.${e.jack}${e.ch === 0 ? "/L" : e.ch === 1 ? "/R" : ""}`;
}

/**
 * The hash (without "#") of a clean state (validate's): phase 1's form for a rack of one device with both modules,
 * the default audio chain and its other cables on that device and not audio; else the `rack` form.
 */
export function formatRack(state, devices) {
  const ds = state.devices, cables = state.cables;
  if (ds.length === 1 && state.players.length === 1 && isDefaultPlayer(state.players[0]) && state.speaker && !state.lfos.length) {
    const chain = defaultChain(ds[0].device, devices);
    const rest = cables.filter((k) => !chain.some((c) => sameCable(c, k)));
    const roles = rolesOf(ds[0].device, null, devices);
    const ok = chain.every((c) => cables.some((k) => sameCable(c, k)))
      && rest.every((k) => k.from.dev === 0 && k.to.dev === 0 && (roles[k.from.jack] || {}).signal !== "audio");
    if (ok) {
      return formatHash({ device: ds[0].device, patch: ds[0].patch, route: ds[0].route || null,
        cables: rest.map((k) => ({ from: k.from.jack, to: k.to.jack, color: k.color })), vals: Object.entries(ds[0].vals || {}) });
    }
  }
  const parts = [`v=${VERSION}`, `rack=${ds.map((d) => [d.device, d.patch, ...(d.route ? [d.route] : [])].map(encodeURIComponent).join(":")).join(",")}`];
  const player = state.players.length > 0;
  if (!player || !state.speaker) parts.push(`modules=${player ? "player" : state.speaker ? "speaker" : "none"}`);
  if (state.players.length > 1 || (player && !isDefaultPlayer(state.players[0]))) parts.push(`players=${state.players.map((p) => `${p.source}:${p.db}`).join(",")}`);
  if (state.lfos.length) parts.push(`lfo=${state.lfos.map((l) => `${l.shape}:${hzText(l.hz)}`).join(",")}`);
  if (cables.length) parts.push(`cables=${cables.map((k) => `${endText(k.from)}-${endText(k.to)}.${k.color}`).join(",")}`);
  const vals = ds.flatMap((d, n) => Object.entries(d.vals || {}).map(([k, v]) => `${n}.${k}:${formatValue(v)}`));
  if (vals.length) parts.push(`vals=${vals.join(",")}`);
  return parts.join("&");
}

// ---------------------------------------------------------------- the file

/** The JSON file's `format` and `version` (docs/patching-multi.md, JSON export and import; D166), and its size limit. */
export const FILE_FORMAT = "owl-gen-patches-rack", FILE_VERSION = 1, FILE_MAX = 64 * 1024;
const FILE_KEYS = ["format", "version", "devices", "players", "speaker", "lfos", "cables", "player", "playerDb", "lfo"];
const DEVICE_KEYS = ["device", "patch", "route", "vals"];
const CABLE_KEYS = ["from", "to", "color"], END_KEYS = ["dev", "n", "jack", "ch"];

/**
 * The file's object (JSON.stringify it) of a clean state (validate's): the format and version, the devices (each
 * `device`, `patch`, `route` only when it is not the model's chosen one, `vals` the controls off their defaults),
 * both modules' flags and every cable, the audio chain included (as a `rack` link, D160). Nothing is implied.
 */
export function toFile(state) {
  const end = (e) => ({ dev: e.dev, ...(nOf(e) ? { n: nOf(e) } : {}), jack: e.jack, ...(e.ch === 0 || e.ch === 1 ? { ch: e.ch } : {}) });
  return {
    format: FILE_FORMAT, version: FILE_VERSION,
    devices: state.devices.map((d) => ({ device: d.device, patch: d.patch, ...(d.route ? { route: d.route } : {}), vals: { ...(d.vals || {}) } })),
    players: state.players.map((p) => ({ source: p.source, db: p.db })), speaker: !!state.speaker,
    lfos: state.lfos.map((l) => ({ shape: l.shape, hz: l.hz })),
    cables: state.cables.map((k) => ({ from: end(k.from), to: end(k.to), color: k.color })),
  };
}

/** The file's text: toFile's object, indented by two spaces, with a final newline. */
export function fileText(state) {
  return JSON.stringify(toFile(state), null, 2) + "\n";
}

/**
 * A file's text read as the hash is: {state, notes, error}. The text is measured (at most FILE_MAX bytes, before
 * parsing) and parsed with JSON.parse only, never evaluated; a text too long, not JSON, not an object, of another
 * `format` or of a `version` this page does not know (a later one, or none) is refused: `error` says why, and
 * `state` is null (the page keeps its row). Anything else goes through `validate` with `opts` (as the hash, but
 * with no fallback device or patch: a file names its own), so the drops and their notes are the hash's; a key the
 * file's form does not have is left out with a note.
 */
export function fromFile(text, devices, models, opts = {}) {
  const refuse = (error) => ({ state: null, notes: [], error });
  if (typeof text !== "string") return refuse("the file is not text");
  const bytes = typeof TextEncoder === "function" ? new TextEncoder().encode(text).length : text.length;
  if (bytes > FILE_MAX) return refuse(`the file is ${Math.ceil(bytes / 1024)} KiB, over the ${FILE_MAX / 1024} KiB a rack file may have`);
  let obj;
  try { obj = JSON.parse(text); } catch (err) { return refuse(`the file is not JSON (${err.message})`); }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return refuse("the file is not a rack file (not a JSON object)");
  if (obj.format !== FILE_FORMAT) {
    return refuse(obj.format === undefined ? `the file has no "format": not a rack file ("${FILE_FORMAT}")`
      : `the file's format is ${JSON.stringify(obj.format)}, not "${FILE_FORMAT}"`);
  }
  if (!Number.isInteger(obj.version) || obj.version < 1) return refuse(`the file's version ${JSON.stringify(obj.version)} is not a version of "${FILE_FORMAT}"`);
  if (obj.version > FILE_VERSION) return refuse(`the file is version ${obj.version} of "${FILE_FORMAT}", and this page reads version ${FILE_VERSION}: a later page wrote it`);
  const notes = [];
  for (const k of Object.keys(obj)) if (!FILE_KEYS.includes(k)) notes.push(`"${k}" is not part of a rack file: left out`);
  if (obj.devices !== undefined && !Array.isArray(obj.devices)) notes.push("devices is not a list: no device is read");
  if (obj.cables !== undefined && !Array.isArray(obj.cables)) notes.push("cables is not a list: no cable is read");
  for (const k of ["player", "speaker"]) if (obj[k] !== undefined && typeof obj[k] !== "boolean") notes.push(`${k} is not true or false: the row has one`);
  for (const k of ["players", "lfos"]) if (obj[k] !== undefined && !Array.isArray(obj[k])) notes.push(`${k} is not a list: it is left out`);
  // only the form's keys reach validate (a device entry's `invalid`, the state's `chain` are the link's own)
  const pick = (o, keys, what) => {
    if (!o || typeof o !== "object" || Array.isArray(o)) return o;
    const out = {};
    for (const [k, v] of Object.entries(o)) {
      if (keys.includes(k)) out[k] = v; else notes.push(`${what} has "${k}", which is not part of a rack file: left out`);
    }
    return out;
  };
  const devs = Array.isArray(obj.devices) ? obj.devices.map((d, i) => pick(d, DEVICE_KEYS, `device ${i}`)) : [];
  const cables = Array.isArray(obj.cables) ? obj.cables.map((c, i) => {
    const k = pick(c, CABLE_KEYS, `cable ${i}`);
    return k && typeof k === "object" ? { ...k, ...(k.from ? { from: pick(k.from, END_KEYS, `cable ${i}'s from`) } : {}), ...(k.to ? { to: pick(k.to, END_KEYS, `cable ${i}'s to`) } : {}) } : k;
  }) : [];
  const state = { devices: devs, speaker: obj.speaker !== false, cables,
    ...(Array.isArray(obj.players) ? { players: obj.players } : { player: obj.player !== false, playerDb: obj.playerDb }),
    ...(Array.isArray(obj.lfos) ? { lfos: obj.lfos } : obj.lfo !== undefined ? { lfo: obj.lfo } : {}) };
  const v = validate(state, devices, models, { ...opts, fallback: {} });
  return { state: v.state, notes: [...notes, ...v.notes], error: null };
}
