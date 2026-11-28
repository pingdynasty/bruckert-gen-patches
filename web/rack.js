// owl-gen-patches web page (DEL6): the rack page (docs/patching-multi.md, task R3): a row of up to four devices
// between a player and a speaker, each device playing its own build in one rack worklet (owl-worklet.js: slots,
// audio, CV and gate cables, D126-D137), patched with cables.
// GPLv3, owl-gen-patches (see ../LICENSE, ../ATTRIBUTIONS.md).
import { DEVICES, renderDevice, format, focusOn, keyOf, POT_DEFAULT } from "./devices.js";
import { byId, idName, paramName } from "./names.js";
import { clamp, defaultOf, defaults, routeView, PALETTE, svgEl, jackRoles, jackName, buildSpec, cablePath, plug,
  arcPath, DOES, BITS, holdButton, valueControl } from "./patching.js";
import { cpu, fetchCosts, setBudget, refusal, cpuBadge, showCpu } from "./rack-cpu.js";
import { MAX_DEVICES, MAX_MODULES, parseRack, validate, formatRack, fileText, fromFile, FILE_MAX, LFO_SHAPES, LFO_HZ, PLAYER_DB } from "./rack-state.js";
import { formatValue } from "./hash.js";

const $ = (id) => document.getElementById(id);
// the device menu's order (issue bde5fcd9), as on the patch page; a new rack's device is the first
const DEVICE_ORDER = ["Witch", "Modular", "Lich", "Genius", "Magus"];
// at most four devices in the row (ESC10, question 5)
// the gap between two panels, mm; the largest scale (CSS px per mm, about the patch page's panel)
const GAP = 4, MAX_MM = 5.6, MIN_MM = 1.6;
// zoom (docs/patching-multi.md, Scrolling and zoom): 100% is CSS millimetres (96 px per 25.4 mm), 200% twice that
const MM100 = 96 / 25.4;
// a header strip's distance above its panel, CSS px; the Add column's width, CSS px
const HEAD_GAP = 6;
// narrow screens (style.css's breakpoint): the panels stacked, at most two devices; the side lane of the cables
// between two panels, mm right of the widest panel, and the spacing of its wires
const NARROW = "(max-width: 860px)", NARROW_MAX = 2, LANE = 3, LANE_STEP = 1.6, LANES = 4;
// the hit radius of a jack: at least 12 CSS px (D119, WCAG 2.2 2.5.8) at every zoom, at least the socket's nut (mm)
const HIT_PX = 12.5, HIT_MM = 3.4;
// autoscroll while dragging a cable: the edge band of the row's view, CSS px, and the largest step per frame
const EDGE = 40, EDGE_STEP = 18;
// the signals the rack patches (D106: like to like; MIDI is not patched)
const PATCHABLE = ["cv", "gate", "audio"];
const EURO_H = 128.5;

// The player and the speaker (D135): the worklet's modules, drawn as 6HP panels of the page's own (30 x 128.5 mm),
// with the worklet's jacks (outL, outR; inL, inR)
const MODULES = {
  player: { title: "Player", w: 30, h: EURO_H, dir: "out",
    jacks: [{ id: "outL", name: "Out L", ch: 0, x: 8.5, y: 111 }, { id: "outR", name: "Out R", ch: 1, x: 21.5, y: 111 }] },
  speaker: { title: "Speaker", w: 30, h: EURO_H, dir: "in",
    jacks: [{ id: "inL", name: "In L", ch: 0, x: 8.5, y: 111 }, { id: "inR", name: "In R", ch: 1, x: 21.5, y: 111 }] },
  // the LFO (D178): a CV out of 0 to 10 V, its speed and shape in its header
  lfo: { title: "LFO", w: 30, h: EURO_H, dir: "out", jacks: [{ id: "out", name: "Out", signal: "cv", x: 15, y: 111 }] },
};
const LFO_NAMES = { sine: "Sine", triangle: "Triangle", saw: "Saw", square: "Square", random: "Random" };
/** An LFO speed's slider position (0..1000, log) and back. */
const hzToPos = (hz) => Math.round(1000 * Math.log(hz / LFO_HZ.min) / Math.log(LFO_HZ.max / LFO_HZ.min));
const posToHz = (x) => Number((LFO_HZ.min * Math.pow(LFO_HZ.max / LFO_HZ.min, x / 1000)).toPrecision(3));
const hzLabel = (hz) => (hz < 1 ? `${hz.toFixed(2)} Hz` : `${Number(hz.toPrecision(3))} Hz`);

const rack = {
  data: null,
  // the row, left to right: {slot, kind: "player" | "speaker" | "device", ...}; a slot id is never reused
  row: [], nextSlot: 0, focus: null, lastModel: null,
  // the cables: {from: {build: slot, jack, ch?}, to: {build: slot, jack, ch?}, color, uid}; `ch` on a stereo end
  cables: [], uid: 0, nextColor: 0,
  // the worklet's answers (for the page and the tests): the last `order`, the last `cables`, the last meter
  order: null, cablesAnswer: null, meter: null, msgId: 0,
  ctx: null, node: null, playing: false, source: "bass", gain: -6, muted: false,
  inputNode: null, mic: null, fileEl: null, fileNode: null,
  // the row's drawing: its SVG (the panels as nested SVGs at their x, y in row mm, the cable layer last), the scale
  // (CSS px per mm), the zoom ("fit", "1", "2"), the narrow layout, the row's size and its lowest panel bottom (mm)
  svg: null, layer: null, mm: 3, zoom: "fit", narrow: false, size: { w: 0, h: 0 }, bottom: EURO_H, laneX: 0, hit: HIT_MM,
};
// the cable layer's state: a cable being dragged, a jack picked up (Enter or a tap), the pointed-at cable and jack
const cab = { drag: null, pick: null, hoverCable: -1, hoverJack: null, opacity: 0.85, scroll: 0 };

const modelOf = (id) => rack.data.models.find((m) => m.model === id) || rack.data.models[0];
const slotOf = (id) => rack.row.find((s) => s.slot === id) || null;
const devicesIn = () => rack.row.filter((s) => s.kind === "device");

/** The modules of `kind` in the row, left to right. */
const modulesOf = (kind) => rack.row.filter((s) => s.kind === kind);

/** A slot's name: the device's, with its number among the row's devices of its kind when there are several
 * ("Lich 2"); a module's title, numbered too when the row has several ("Player 2", D181). */
function slotName(s) {
  if (!s) return "a removed device";
  if (s.kind !== "device") { const same = modulesOf(s.kind); return same.length > 1 ? `${MODULES[s.kind].title} ${same.indexOf(s) + 1}` : MODULES[s.kind].title; }
  const same = devicesIn().filter((x) => x.device === s.device);
  return same.length > 1 ? `${DEVICES[s.device].title} ${same.indexOf(s) + 1}` : DEVICES[s.device].title;
}
const theName = (s) => (s && s.kind === "device" ? `the ${slotName(s)}` : s ? `the ${s.kind === "lfo" ? slotName(s) : slotName(s).toLowerCase()}` : "a removed device");

// ---------------------------------------------------------------- the slots

function newDevice(device, modelId, route = null) {
  const m = modelOf(modelId);
  const r = (route === "faust" || route === "gen") && m.files[route] ? route : m.route;
  const s = { slot: rack.nextSlot++, kind: "device", device, route: r, gains: {}, held: 0, buttons: 0, outValues: {},
    effective: {}, peak: [0, 0], loaded: null, loadId: 0, roles: {} };
  setModel(s, m.model, r);
  return s;
}

/** Show `id` played by `route` in slot `s`, with that route's defaults (as loading it on the device would). */
function setModel(s, id, route) {
  const m = modelOf(id);
  s.route = route === "faust" || route === "gen" ? route : m.route;
  s.model = routeView(m, s.route);
  s.values = defaults(s.model);
  s.roles = jackRoles(s.device, s.model);
}

function newModule(kind) {
  const M = MODULES[kind], roles = {};
  for (const j of M.jacks) roles[j.id] = { c: { ...j, kind: "jack", short: j.name }, id: j.id, signal: j.signal || "audio", dir: M.dir, ch: j.ch, name: j.name, g: null };
  const s = { slot: rack.nextSlot++, kind, peak: [0, 0], roles, loaded: null, loadId: 0 };
  if (kind === "lfo") { s.shape = "sine"; s.hz = LFO_HZ.init; }
  if (kind === "player") { s.db = 0; s.source = "bass"; }
  return s;
}

const roleOf = (end) => { const s = slotOf(end.build); return s ? s.roles[end.jack] : undefined; };
const sameEnd = (a, b) => a.build === b.build && a.jack === b.jack;
const patchable = (r) => !!r && PATCHABLE.includes(r.signal) && (r.dir === "in" || r.dir === "out");
const stereo = (r) => !!r && r.signal === "audio" && r.ch === "LR";
/** An end's channel: a mono audio jack's own, a stereo end's `ch` (null: not given). */
const endCh = (end) => { const r = roleOf(end); return !r ? null : stereo(r) ? (end.ch === 0 || end.ch === 1 ? end.ch : null) : r.ch; };

/** The audio ends of slot `s` on side `dir`, one per channel (0, 1): a mono jack, or the stereo jack with `ch`. */
function audioEnds(s, dir) {
  const rs = Object.values(s.roles).filter((r) => r.signal === "audio" && r.dir === dir), out = [];
  for (const ch of [0, 1]) {
    const mono = rs.find((r) => r.ch === ch), st = rs.find((r) => r.ch === "LR");
    if (mono) out.push({ build: s.slot, jack: mono.id });
    else if (st) out.push({ build: s.slot, jack: st.id, ch });
  }
  return out;
}

// ---------------------------------------------------------------- the cables' rules

/** The cables at a jack (either end), as indices. */
const cablesAt = (end) => rack.cables.map((k, i) => (sameEnd(k.from, end) || sameEnd(k.to, end) ? i : -1)).filter((i) => i >= 0);

/**
 * A cable between ends a and b (either order): {from, to} (output, input), or {why} it cannot be made. Like to like
 * (audio, CV, gate), an output to an input, in any slots (D106, D120 per slot). A stereo jack (the Witch's In and Out)
 * takes two cables, a channel each (D133). `skip`: a cable not counted as there (the one being moved).
 */
function cableBetween(a, b, skip = -1) {
  const x = roleOf(a), y = roleOf(b);
  if (!x || !y) return { why: "no such jack" };
  if (sameEnd(a, b)) return { why: "the same jack" };
  for (const r of [x, y]) if (!patchable(r)) return { why: `${r.name} is ${r.signal === "midi" ? "a MIDI jack" : "not patchable"}` };
  const sig = (r) => (r.signal === "cv" ? "CV" : r.signal === "gate" ? "a gate" : "audio");
  if (x.signal !== y.signal) return { why: `${sig(x)} to ${sig(y)}: like to like only` };
  if (x.dir === y.dir) return { why: `both are ${x.dir === "in" ? "inputs" : "outputs"}` };
  const [from, to] = x.dir === "out" ? [a, b] : [b, a];
  const others = rack.cables.filter((k, i) => i !== skip);
  const both = stereo(roleOf(from)) || stereo(roleOf(to));
  const same = others.filter((k) => sameEnd(k.from, from) && sameEnd(k.to, to)).length;
  if (same >= (both ? 2 : 1)) return { why: "they are already patched" };
  // a stereo end: a cable per channel, the one it names or a free one (as the worklet takes them, D133)
  const ends = { from: { build: from.build, jack: from.jack }, to: { build: to.build, jack: to.jack } };
  for (const [e, side] of [[from, "from"], [to, "to"]]) {
    if (!stereo(roleOf(e))) continue;
    const taken = others.filter((k) => sameEnd(k[side], e)).map((k) => k[side].ch);
    if (e.ch === 0 || e.ch === 1) {
      if (taken.includes(e.ch)) return { why: `${roleOf(e).name} has a cable on its ${e.ch ? "right" : "left"} channel` };
      ends[side].ch = e.ch;
    } else if (taken.length >= 2) return { why: `${roleOf(e).name} has a cable on each channel` };
  }
  return ends;
}

/** A stereo end's first free channel on its side (`side` "from" or "to"), else null. */
function freeCh(end, side, skip = -1) {
  const taken = rack.cables.filter((k, i) => i !== skip && sameEnd(k[side], end)).map((k) => k[side].ch);
  return [0, 1].find((c) => !taken.includes(c)) ?? null;
}

/** A new cable's ends with their channels: a stereo end takes the channel it names, else the first one free. */
function withCh(c, skip = -1) {
  const out = { from: { ...c.from }, to: { ...c.to } };
  for (const side of ["from", "to"]) {
    if (!stereo(roleOf(out[side]))) { delete out[side].ch; continue; }
    if (!(c[side].ch === 0 || c[side].ch === 1)) out[side].ch = freeCh(out[side], side, skip) ?? 0;
  }
  return out;
}

/** "In L/R (L)" for a stereo end with its channel, else the jack's name. */
function endName(end) {
  const r = roleOf(end);
  if (!r) return end.jack;
  return stereo(r) && (end.ch === 0 || end.ch === 1) ? `${r.name} (${end.ch ? "R" : "L"})` : r.name;
}
const endText = (end) => `${endName(end)} on ${theName(slotOf(end.build))}`;
const cableText = (k) => `${endText(k.from)} to ${endText(k.to)}`;

function addCable(c, text = true) {
  const k = { ...withCh(c), color: rack.nextColor++ % PALETTE.length, uid: ++rack.uid };
  rack.cables.push(k);
  if (text) cablesChanged(`Patched ${cableText(k)}.`);
  return k;
}

function removeCables(indices) {
  const gone = indices.map((i) => rack.cables[i]).filter(Boolean);
  rack.cables = rack.cables.filter((k) => !gone.includes(k));
  cab.hoverCable = -1;
  cablesChanged(gone.length ? `Removed ${gone.map((k) => cableText(k)).join("; ")}.` : null);
}

/** Slot `s` changed its model or route: drop the cables it can no longer make (a Magus port that changed direction),
 * with a notice; returns their texts. */
function validateSlot(s) {
  const gone = [], old = rack.cables;
  rack.cables = [];
  for (const k of old) {
    if (k.from.build !== s.slot && k.to.build !== s.slot) { rack.cables.push(k); continue; }
    const r = cableBetween(k.from, k.to);
    if (r.why || !sameEnd(r.from, k.from)) gone.push(`${cableText(k)} (${r.why || "its ends changed direction"})`);
    else rack.cables.push(k);
  }
  return gone;
}

/** The cables changed: draw them, list them, send them to the worklet. */
function cablesChanged(text) {
  renderCables();
  drawCableTable();
  sendCables();
  for (const s of devicesIn()) updateModArcs(s);
  hash();
  if (text) announce(text);
}

function announce(text) { const n = $("rackNote"); if (n) n.textContent = text; }

// ---------------------------------------------------------------- the row: add, remove, move

/** Add `device` after the last device (D141, D142): the speaker's cables from the previous device (or the player)
 * now feed the new device's ins, and its outs feed the speaker. Refused with a message when the row is full. */
function addDevice(device) {
  if (devicesIn().length >= MAX_DEVICES) {
    announce(`The row is full: at most ${MAX_DEVICES} devices. Remove one to add the ${DEVICES[device].title}.`);
    return null;
  }
  if (window.matchMedia(NARROW).matches && devicesIn().length >= NARROW_MAX) {
    announce(`A narrow screen holds ${NARROW_MAX} devices (the panels stack under 860 px): widen the window to add the ${DEVICES[device].title}.`);
    return null;
  }
  // the CPU estimate first (D156): a refused device leaves the row as it was
  const pick = modelOf(rack.lastModel || rack.data.models[0].model);
  const no = refusal(rack.row, rack.meter, { model: pick.model, route: pick.route });
  if (no) { announce(`${no}: the ${DEVICES[device].title} was not added.`); return null; }
  const s = newDevice(device, pick.model);
  const spk = rack.row.find((x) => x.kind === "speaker");
  const at = spk ? rack.row.indexOf(spk) : rack.row.length;
  const prev = [...rack.row.slice(0, at)].reverse().find((x) => x.kind === "device") || rack.row.find((x) => x.kind === "player") || null;
  rack.row.splice(at, 0, s);
  const notes = [];
  if (spk) {
    const ins = audioEnds(s, "in");
    for (const k of rack.cables) {
      if (k.to.build !== spk.slot || !prev || k.from.build !== prev.slot || roleOf(k.from).signal !== "audio") continue;
      const to = ins[endCh(k.to) ?? 0];
      if (to) { k.to = { ...to }; notes.push(cableText(k)); }
    }
    rack.cables = rack.cables.filter((k) => k.to.build !== spk.slot || !prev || k.from.build !== prev.slot);
    const outs = audioEnds(s, "out"), spIns = audioEnds(spk, "in");
    outs.forEach((o, i) => { if (spIns[i] && !cableBetween(o, spIns[i]).why) notes.push(cableText(addCable({ from: o, to: spIns[i] }, false))); });
  }
  rack.focus = s.slot;
  rowChanged();
  load(s);
  announce(`Added ${theName(s)} playing ${s.model.model}${notes.length ? `; cables: ${notes.join("; ")}` : ", with no cables"}.`);
  return s;
}

/** Add a player (after the players, at the left end) or the speaker (at the right end), the first of them patched to
 * the nearest device; or an LFO (after the players and LFOs), unpatched (D178). Up to MAX_MODULES players and LFOs,
 * one speaker (D181). */
function addModule(kind) {
  const same = modulesOf(kind);
  if (kind === "speaker" ? same.length : same.length >= MAX_MODULES) return null;
  const s = newModule(kind);
  if (kind === "speaker") rack.row.push(s);
  else {
    // after the last player (a player) or the last player or LFO (an LFO)
    let at = 0;
    rack.row.forEach((x, i) => { if (x.kind === "player" || (kind === "lfo" && x.kind === "lfo")) at = i + 1; });
    rack.row.splice(at, 0, s);
  }
  const devs = devicesIn(), near = kind === "lfo" || same.length ? null : kind === "player" ? devs[0] : devs[devs.length - 1];
  const notes = [];
  if (near) {
    const pairs = kind === "player" ? [audioEnds(s, "out"), audioEnds(near, "in")] : [audioEnds(near, "out"), audioEnds(s, "in")];
    pairs[0].forEach((o, i) => { if (pairs[1][i] && !cableBetween(o, pairs[1][i]).why) notes.push(cableText(addCable({ from: o, to: pairs[1][i] }, false))); });
  }
  rowChanged();
  load(s);
  announce(`Added ${theName(s)}${notes.length ? `; cables: ${notes.join("; ")}` : ""}.`);
  return s;
}

/**
 * Remove slot `s`: its cables go, with a notice naming them (as D120's), its build is unloaded and the others keep
 * playing. Its audio neighbours are joined again (D143): every audio cable into it is joined to every audio cable
 * out of it on the same channel, so that removing an effect from a chain keeps the chain playing.
 */
function removeSlot(s) {
  const mine = rack.cables.filter((k) => k.from.build === s.slot || k.to.build === s.slot);
  const isAudio = (k) => (roleOf(k.from) || {}).signal === "audio";
  const ins = mine.filter((k) => isAudio(k) && k.to.build === s.slot && k.from.build !== s.slot);
  const outs = mine.filter((k) => isAudio(k) && k.from.build === s.slot && k.to.build !== s.slot);
  const joins = [];
  for (const i of ins) for (const o of outs) if (endCh(i.to) === endCh(o.from)) joins.push({ from: { ...i.from }, to: { ...o.to } });
  const texts = mine.map((k) => cableText(k)), name = theName(s);
  rack.cables = rack.cables.filter((k) => !mine.includes(k));
  const idx = rack.row.indexOf(s);
  rack.row.splice(idx, 1);
  const joined = [];
  for (const j of joins) {
    if (cableBetween(j.from, j.to).why) continue;
    joined.push(cableText(addCable(j, false)));
  }
  // the focus goes to the device that took its place, else the one before it
  if (rack.focus === s.slot) { const d = rack.row.slice(idx).find((x) => x.kind === "device") || devicesIn().pop(); rack.focus = d ? d.slot : null; }
  if (s.legend) s.legend.remove();
  s.removed = true;
  post({ type: "unload", id: ++rack.msgId, slot: s.slot });
  rowChanged();
  announce(`Removed ${name}${texts.length ? ` and ${texts.length > 1 ? `its ${texts.length} cables` : "its cable"}: ${texts.join("; ")}` : ""}`
    + `${joined.length ? `. Joined in its place: ${joined.join("; ")}` : ""}.${devicesIn().length ? "" : " The row has no device: add one."}`);
}

/** The worklet's watchdog unloaded a build (`overload`, D149): its device leaves the row as a removal does (its
 * cables dropped, its neighbours joined, D143), with the worklet's reason first in the notice (D155). */
function overloaded(m) {
  rack.overloads = (rack.overloads || 0) + 1;
  const s = slotOf(m.slot);
  if (!s || s.kind !== "device") { announce(`${m.message}.`); return; }
  removeSlot(s);
  announce(`${m.message}. ${$("rackNote").textContent}`);
}

/** Move device `s` one place left (-1) or right (+1) among the devices; its build, values and cables stay. */
function moveSlot(s, dir) {
  const devs = devicesIn(), i = devs.indexOf(s), other = devs[i + dir];
  if (!other) return;
  const a = rack.row.indexOf(s), b = rack.row.indexOf(other);
  rack.row[a] = other; rack.row[b] = s;
  rowChanged();
  announce(`Moved ${theName(s)} ${dir < 0 ? "left" : "right"}: ${devicesIn().map((x) => slotName(x)).join(", ")}.`);
}

/** The row changed: draw it again, tell the worklet its order and the cables. */
function rowChanged() {
  drawRow();
  post({ type: "order", id: ++rack.msgId, slots: rack.row.map((s) => s.slot) });
  cablesChanged(null);
}

// ---------------------------------------------------------------- drawing the row

/** The scale, CSS px per mm (docs/patching-multi.md, Scrolling and zoom): the row fits the page's width (side by
 * side: and the panels to 80% of the window's height; stacked: the widest panel and the side lane), at most
 * MAX_MM. The page has no zoom of its own (D180): a pinch or the browser's zoom scales it. */
function scaleFor(narrow) {
  const view = $("rack").parentElement;
  const avail = Math.max(200, (view.clientWidth || 1000) - 8);
  if (narrow) {
    const w = Math.max(30, ...rack.row.map((s) => panelSize(s).w)) + LANE + LANE_STEP * LANES;
    return Math.max(MIN_MM, Math.min(MAX_MM, avail / w));
  }
  const mm = rack.row.reduce((t, s) => t + panelSize(s).w, 0) + GAP * rack.row.length;
  return Math.max(MIN_MM, Math.min(MAX_MM, avail / Math.max(mm, 1), (window.innerHeight * 0.8) / EURO_H));
}

const panelSize = (s) => (s.kind === "device" ? { w: DEVICES[s.device].w, h: DEVICES[s.device].h } : { w: MODULES[s.kind].w, h: MODULES[s.kind].h });

/**
 * Lay the row out at the scale: each panel's place in row mm (s.x, s.y), its header strip above it (HTML, as wide as
 * its panel), the row SVG's size, the Add column; then the hit radius and the cables. Side by side, the panels are
 * bottom-aligned 4 mm apart under the tallest header; on a narrow screen they are stacked at the page's width, each
 * under its header, with a lane on the right for the cables between two panels.
 */
function layoutRow() {
  const host = $("rack"), svg = rack.svg;
  if (!svg) return;
  rack.narrow = window.matchMedia(NARROW).matches;
  host.classList.toggle("narrow", rack.narrow);
  const k = scaleFor(rack.narrow);
  rack.mm = k;
  host.style.setProperty("--mm", k.toFixed(3));
  for (const s of rack.row) s.col.style.setProperty("--pw", `${(panelSize(s).w * k).toFixed(1)}px`);
  const hh = rack.row.map((s) => s.col.offsetHeight);
  let w = 0, h = 0;
  if (!rack.narrow) {
    const top = (Math.max(0, ...hh) + HEAD_GAP) / k, tall = Math.max(0, ...rack.row.map((s) => panelSize(s).h));
    let x = 0;
    rack.row.forEach((s, i) => {
      const p = panelSize(s);
      s.x = x; s.y = top + tall - p.h;
      s.col.style.left = `${(s.x * k).toFixed(1)}px`;
      s.col.style.top = `${(s.y * k - hh[i] - HEAD_GAP).toFixed(1)}px`;
      x += p.w + GAP;
    });
    w = Math.max(0, x - GAP); h = top + tall + 1;
    rack.bottom = top + tall; rack.laneX = w;
    host.style.width = `${Math.ceil(w * k + 4)}px`;
    host.style.height = `${Math.ceil(h * k)}px`;
  } else {
    let y = 0;
    rack.row.forEach((s, i) => {
      s.col.style.left = "0px"; s.col.style.top = `${(y * k).toFixed(1)}px`;
      y += (hh[i] + HEAD_GAP) / k;
      s.x = 0; s.y = y;
      y += panelSize(s).h + GAP;
    });
    w = Math.max(30, ...rack.row.map((s) => panelSize(s).w));
    rack.laneX = w + LANE;
    w = rack.laneX + LANE_STEP * LANES;
    h = Math.max(1, y);
    rack.bottom = h;
    host.style.width = `${Math.ceil(w * k)}px`;
    host.style.height = `${Math.ceil(y * k + 4)}px`;
  }
  rack.size = { w, h };
  svg.setAttribute("viewBox", `0 0 ${w.toFixed(2)} ${h.toFixed(2)}`);
  svg.setAttribute("width", (w * k).toFixed(1));
  svg.setAttribute("height", (h * k).toFixed(1));
  for (const s of rack.row) {
    const p = panelSize(s);
    for (const [a, v] of [["x", s.x], ["y", s.y], ["width", p.w], ["height", p.h]]) {
      s.svg.setAttribute(a, v.toFixed(2));
      // the page's `svg.panel` rule sizes a lone panel: here a nested SVG takes its size in row mm (user units)
      if (a === "width" || a === "height") s.svg.style[a] = `${v.toFixed(2)}px`;
    }
  }
  hitRadius();
  renderCables();
}

function drawRow() {
  const host = $("rack");
  // the focus, to put back on the same control of the same slot after the redraw (a move by the keyboard)
  const act = document.activeElement, col = act && act.closest ? act.closest(".rack-col") : null;
  const keep = col && act.dataset.act ? { slot: +col.dataset.slot, act: act.dataset.act } : null;
  host.textContent = "";
  // the row: one SVG whose children are the panels (nested SVGs at their places, row mm) and, last, the cable layer
  // (D151); the header strips are HTML over it, the Add column at its end
  const svg = svgEl("svg", { class: "rack-svg", id: "rackSvg", role: "group", "aria-label": "The row's panels" }, host);
  rack.svg = svg;
  const heads = document.createElement("div");
  heads.className = "rack-heads";
  host.appendChild(heads);
  for (const s of rack.row) {
    const c = document.createElement("div");
    c.className = "rack-col" + (s.kind === "device" && s.slot === rack.focus ? " focused" : "");
    c.dataset.slot = s.slot;
    c.dataset.kind = s.kind;
    heads.appendChild(c);
    s.col = c;
    c.appendChild(header(s));
    // the panel is drawn in the page (its text measured there), then moved into the row's SVG
    const ph = document.createElement("div");
    ph.className = "panel-host";
    host.appendChild(ph);
    if (s.kind === "device") drawDevice(s, ph); else drawModule(s, ph);
    s.svg.classList.add("rack-panel");
    s.svg.dataset.slot = s.slot;
    s.svg.dataset.kind = s.kind;
    s.svg.style.maxWidth = "none";
    svg.appendChild(s.svg);
    ph.remove();
    attachJacks(s);
    // every device's controls drawn at their values now, not only the focused one's (the knobs of the others had
    // no value arc and no tooltip until they were touched)
    if (s.kind === "device" && s.panel) s.panel.update(s.values, s.buttons | s.held);
    // focusin on the header only: Chrome makes an SVG element with a focus listener focusable, so a click on a
    // panel focused it and drew its focus ring round the panel (issue 657db4c3); the panels' focus is the
    // document's focusin below
    c.addEventListener("focusin", () => { if (s.kind === "device" && rack.focus !== s.slot) setFocus(s); });
    for (const el of [c, s.svg]) el.addEventListener("pointerdown", () => { if (s.kind === "device" && rack.focus !== s.slot) setFocus(s); });
  }
  rack.layer = svgEl("g", { class: "cable-layer", "aria-hidden": "true" }, svg);
  fillAddMenu();
  layoutRow();
  if (rack.playing && rack.meter) showMeters(rack.meter.peak);
  drawInfo();
  drawCableTable();
  if (keep) {
    const c2 = host.querySelector(`.rack-col[data-slot="${keep.slot}"]`);
    let el = c2 && c2.querySelector(`[data-act="${keep.act}"]`);
    if (el && el.disabled) el = c2.querySelector(`[data-act="${keep.act === "left" ? "right" : "left"}"]`);
    if (el && !el.disabled) el.focus(); else if (c2) c2.querySelector(".head-name").focus();
  }
}

function button(text, label, act, onclick) {
  const b = document.createElement("button");
  b.type = "button"; b.textContent = text; b.dataset.act = act;
  b.setAttribute("aria-label", label); b.title = label;
  b.onclick = onclick;
  return b;
}

/** A slot's header strip: its name (focuses it), the patch menu and the route switch, move left and right, remove. */
function header(s) {
  const h = document.createElement("div");
  h.className = "rack-head";
  const name = slotName(s);
  h.setAttribute("role", "group");
  h.setAttribute("aria-label", name);
  const top = document.createElement("div");
  top.className = "head-top";
  const nb = button(name, s.kind === "device" ? `${name}: show its legend and tables` : name, "name", () => setFocus(s));
  nb.className = "head-name";
  if (s.kind === "device") nb.setAttribute("aria-pressed", String(s.slot === rack.focus));
  top.appendChild(nb);
  if (s.kind === "device") {
    const devs = devicesIn(), i = devs.indexOf(s);
    const l = button("◀", `Move ${name} left`, "left", () => moveSlot(s, -1)), r = button("▶", `Move ${name} right`, "right", () => moveSlot(s, 1));
    l.disabled = i <= 0; r.disabled = i >= devs.length - 1;
    top.append(l, r);
  }
  top.appendChild(button("×", `Remove ${name}`, "remove", () => removeSlot(s)));
  h.appendChild(top);
  if (s.kind === "device") {
    const sel = document.createElement("select");
    sel.dataset.act = "patch";
    sel.setAttribute("aria-label", `Patch on ${name}`);
    for (const m of rack.data.models) sel.add(new Option(m.model, m.model));
    sel.value = s.model.model;
    sel.onchange = () => { if (changeModel(s, sel.value, null)) rack.lastModel = sel.value; else sel.value = s.model.model; };
    h.appendChild(sel);
    const routes = document.createElement("span");
    routes.className = "routes";
    for (const [r, t] of [["faust", "Faust"], ["gen", "Gen"]]) {
      const lab = document.createElement("label"), inp = document.createElement("input");
      inp.type = "radio"; inp.name = `route-${s.slot}`; inp.value = r; inp.dataset.act = `route-${r}`;
      inp.checked = s.route === r;
      inp.disabled = !modelOf(s.model.model).files[r];
      inp.setAttribute("aria-label", `${t} route on ${name}`);
      inp.onchange = () => { if (inp.checked && !changeModel(s, s.model.model, r)) for (const x of routes.querySelectorAll("input")) x.checked = x.value === s.route; };
      lab.append(inp, ` ${t}${r === s.model.route && s.model.route_chosen ? " (chosen)" : ""}`);
      routes.appendChild(lab);
    }
    h.appendChild(routes);
  } else if (s.kind === "player") {
    // the page's input loops (the patch page's source menu, on the player)
    const sel = document.createElement("select");
    sel.dataset.act = "source";
    sel.setAttribute("aria-label", `The source of ${theName(s)}`);
    for (const [v, t] of [["bass", "Bass loop"], ["drums", "Drum loop"], ["ramp", "Phase ramp 0..1"], ["clock", "Clock 4 Hz on input 1"],
      ["sine", "Sine 220 Hz"], ["noise", "Noise"], ["mic", "Microphone"], ["file", "Audio file..."]]) sel.add(new Option(t, v));
    sel.value = s.source;
    sel.onchange = () => setSource(s, sel.value);
    h.appendChild(sel);
    // the player's own level (D178), as the speaker's volume
    const lab = document.createElement("label"), inp = document.createElement("input"), val = document.createElement("span");
    inp.type = "range"; inp.min = PLAYER_DB.min; inp.max = PLAYER_DB.max; inp.step = 0.5; inp.value = s.db; inp.dataset.act = "level";
    inp.setAttribute("aria-label", "The player's level");
    inp.title = "the player's level (double-click: 0 dB)";
    val.className = "head-val";
    const show = () => { val.textContent = `${(+inp.value).toFixed(1)} dB`; };
    inp.oninput = () => { s.db = +inp.value; show(); post({ type: "level", slot: s.slot, db: s.db }); hash(false); };
    inp.ondblclick = () => { inp.value = 0; inp.oninput(); };
    show();
    lab.append("Level ", inp, val);
    h.appendChild(lab);
  } else if (s.kind === "lfo") {
    // the LFO's shape and speed (D178)
    const sel = document.createElement("select");
    sel.dataset.act = "shape";
    sel.setAttribute("aria-label", "The LFO's shape");
    for (const k of LFO_SHAPES) sel.add(new Option(LFO_NAMES[k], k));
    sel.value = s.shape;
    sel.onchange = () => { s.shape = sel.value; sendLfo(s); drawLfoSym(s); hash(false); };
    h.appendChild(sel);
    const lab = document.createElement("label"), inp = document.createElement("input"), val = document.createElement("span");
    inp.type = "range"; inp.min = 0; inp.max = 1000; inp.step = 1; inp.value = hzToPos(s.hz); inp.dataset.act = "speed";
    inp.setAttribute("aria-label", "The LFO's speed");
    inp.title = `the LFO's speed, ${LFO_HZ.min} to ${LFO_HZ.max} Hz (double-click: ${LFO_HZ.init} Hz)`;
    val.className = "head-val";
    const show = () => { val.textContent = hzLabel(s.hz); inp.setAttribute("aria-valuetext", hzLabel(s.hz)); };
    inp.oninput = () => { s.hz = posToHz(+inp.value); show(); sendLfo(s); hash(false); };
    inp.ondblclick = () => { inp.value = hzToPos(LFO_HZ.init); inp.oninput(); };
    show();
    lab.append("Speed ", inp, val);
    h.appendChild(lab);
  } else {
    const lab = document.createElement("label"), inp = document.createElement("input"), val = document.createElement("span");
    inp.type = "range"; inp.id = "master"; inp.min = -40; inp.max = 6; inp.step = 0.5; inp.value = rack.gain; inp.dataset.act = "master";
    inp.setAttribute("aria-label", "Master volume");
    inp.title = "the master volume (double-click: -6 dB)";
    val.id = "masterVal";
    const show = () => { val.textContent = rack.muted ? "muted" : `${(+inp.value).toFixed(1)} dB`; };
    inp.oninput = () => { rack.gain = +inp.value; show(); postGain(); };
    inp.ondblclick = () => { inp.value = -6; inp.oninput(); };
    show();
    lab.append("Volume ", inp, val);
    h.appendChild(lab);
  }
  // the slot's peaks (a build's outs, the player's outs, the speaker's ins), from the meter
  const m = document.createElement("span");
  m.className = "head-meter";
  m.title = s.kind === "lfo" ? "the LFO's value, 0 to 10 V" : "peak, -60..0 dBFS";
  s.meters = [0, 1].map(() => { const o = document.createElement("span"), i = document.createElement("span"); o.className = "meter"; o.appendChild(i); m.appendChild(o); return i; });
  h.appendChild(m);
  // a device's CPU share (D157)
  if (s.kind === "device") h.appendChild(cpuBadge(s));
  return h;
}

/** "+ Add device" in the bar (D180) opens its menu: the devices, then the modules the row lacks. */
function openAddMenu(open) {
  const menu = $("addMenu");
  menu.hidden = !open;
  $("addDevice").setAttribute("aria-expanded", String(open));
  if (open) { const b = menu.querySelector("button:not(:disabled)"); if (b) b.focus(); }
}

/** The Add menu's entries, made again with the row: every device, then the modules the row has not (D179). */
function fillAddMenu() {
  const menu = $("addMenu"), open = $("addDevice");
  menu.textContent = "";
  const order = [...DEVICE_ORDER, ...rack.data.devices.filter((d) => !DEVICE_ORDER.includes(d))].filter((d) => rack.data.devices.includes(d));
  for (const d of order) {
    menu.appendChild(button(DEVICES[d].title, `Add the ${DEVICES[d].title}`, `add-${d}`, () => { openAddMenu(false); addDevice(d); }));
  }
  // the modules at the bottom (D179-D181): always listed; the speaker disabled while the row has it, a player or an
  // LFO once the row has MAX_MODULES of them
  const sep = document.createElement("span"); sep.className = "add-sep"; menu.appendChild(sep);
  for (const kind of ["player", "speaker", "lfo"]) {
    const n = modulesOf(kind).length, t = MODULES[kind].title, full = kind === "speaker" ? n > 0 : n >= MAX_MODULES;
    const b = button(t, full ? `${t}: the row has ${kind === "speaker" ? "one" : `${MAX_MODULES}`}` : `Add a ${t}`, `add-${kind}`, () => { openAddMenu(false); addModule(kind); });
    b.disabled = full;
    if (full) b.title = kind === "speaker" ? "the row has the speaker (one)" : `the row has ${MAX_MODULES} ${kind === "lfo" ? "LFOs" : "players"}, the most`;
    menu.appendChild(b);
  }
  // on a narrow screen the Add button says why it adds no more (D154)
  const why = $("addWhy"), full = window.matchMedia(NARROW).matches && devicesIn().length >= NARROW_MAX;
  why.hidden = !full;
  why.textContent = full ? `${NARROW_MAX} devices fit a narrow screen: widen the window to add more.` : "";
  if (full) open.setAttribute("aria-describedby", "addWhy"); else open.removeAttribute("aria-describedby");
}

function drawDevice(s, host) {
  s.panel = renderDevice(host, s.device, s.model, {
    values: () => s.values,
    outs: () => s.outValues,
    set: (p, v) => setParam(s, p, v),
    button: (ids, down) => press(s, ids, down),
    touched: () => updateSlot(s),
    hover: (key) => { if (rack.focus === s.slot) for (const tr of [...$("mapping").children, ...$("outputs").children]) tr.classList.toggle("hl", key !== null && tr.dataset.hkey === key); },
  });
  // the legend goes into the info section, shown for the focused device only
  s.legend = host.querySelector("ul.legend");
  if (s.legend) s.legend.remove();
  s.svg = host.querySelector("svg.panel");
}

/** The player's or speaker's panel: its name, a symbol, its two meters (the speaker's: the master) and its jacks. */
function drawModule(s, host) {
  const M = MODULES[s.kind];
  const svg = svgEl("svg", { viewBox: `0 0 ${M.w} ${M.h}`, class: "panel module", role: "group", "aria-label": M.title, "data-module": s.kind }, host);
  svgEl("rect", { x: 0.25, y: 0.25, width: M.w - 0.5, height: M.h - 0.5, rx: 0.8, class: "mod-face" }, svg);
  for (const [hx, hy] of [[7.5, 3], [7.5, M.h - 3]]) svgEl("circle", { cx: hx, cy: hy, r: 1.6, class: "hole" }, svg);
  const t = svgEl("text", { x: M.w / 2, y: 14, "text-anchor": "middle", class: "mod-title" }, svg);
  t.textContent = M.title.toUpperCase();
  if (s.kind === "player") {
    // the symbol plays and stops the player's own output (D175): a square while it plays, a triangle when it is
    // stopped or the rack is; the rest of the rack plays on. Play on a stopped rack starts the rack too.
    const g = svgEl("g", { class: "mod-play", role: "button", tabindex: 0 }, svg);
    svgEl("rect", { x: 7, y: 26, width: 16, height: 16, class: "mod-hit" }, g);
    svgEl("path", { d: "", class: "mod-sym" }, g);
    g.addEventListener("click", () => playPlayer(s, !(rack.playing && !s.off)));
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); g.dispatchEvent(new Event("click")); } });
    s.playSym = g;
    showPlaySym(s);
  } else if (s.kind === "lfo") {
    // the LFO's symbol: its shape, drawn (D178)
    s.lfoSym = svgEl("path", { d: "", class: "mod-sym mod-wave" }, svg);
    drawLfoSym(s);
  } else {
    // the speaker's symbol mutes and unmutes the master (D173): crossed out while muted
    const g = svgEl("g", { class: "mod-mute", role: "button", tabindex: 0 }, svg);
    svgEl("rect", { x: 7, y: 26, width: 16, height: 16, class: "mod-hit" }, g);
    for (const r of [2, 4.5, 7]) svgEl("circle", { cx: 15, cy: 34, r, class: "mod-sym" }, g);
    svgEl("path", { d: "M9,40 L21,28", class: "mod-x" }, g);
    g.addEventListener("click", () => setMuted(!rack.muted));
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setMuted(!rack.muted); } });
    s.muteSym = g;
    showMuted(s);
  }
  // the meters, -60..0 dBFS, bottom up
  s.bars = [6, 17].map((x) => {
    svgEl("rect", { x: x + 1, y: 50, width: 5, height: 40, class: "mod-meter-bg" }, svg);
    return svgEl("rect", { x: x + 1, y: 90, width: 5, height: 0, class: "mod-meter" }, svg);
  });
  const ml = svgEl("text", { x: M.w / 2, y: 95, "text-anchor": "middle", class: "mod-label" }, svg);
  ml.textContent = s.kind === "speaker" ? "MASTER" : s.kind === "lfo" ? "CV" : "SOURCE";
  for (const j of M.jacks) {
    const g = svgEl("g", { class: "jack" + (M.dir === "out" ? " out" : "") }, svg);
    svgEl("circle", { cx: j.x, cy: j.y, r: 3.1, class: "jack-nut" }, g);
    svgEl("circle", { cx: j.x, cy: j.y, r: 1.7, class: "jack-hole" }, g);
    svgEl("title", {}, g).textContent = `${M.title} ${j.name}`;
    const l = svgEl("text", { x: j.x, y: j.y - 4.6, "text-anchor": "middle", class: "mod-label" }, svg);
    l.textContent = j.name.toUpperCase();
  }
  s.svg = svg;
}

/** The LFO's symbol: a cycle and a half of its shape, between x 7 and 23, y 28 (top) and 40. */
function drawLfoSym(s) {
  if (!s.lfoSym) return;
  const pts = [], steps = [0.15, 0.85, 0.4, 0.7, 0.25, 0.95];
  for (let i = 0; i <= 48; i++) {
    const ph = (i / 48) * 1.5 % 1, x = 7 + 16 * i / 48;
    const v = s.shape === "triangle" ? (ph < 0.5 ? 2 * ph : 2 - 2 * ph) : s.shape === "saw" ? ph : s.shape === "square" ? (ph < 0.5 ? 1 : 0)
      : s.shape === "random" ? steps[Math.floor(i / 48 * 6 - 1e-9)] : 0.5 - 0.5 * Math.cos(2 * Math.PI * ph);
    pts.push(`${i ? "L" : "M"}${x.toFixed(2)},${(40 - 12 * v).toFixed(2)}`);
  }
  s.lfoSym.setAttribute("d", pts.join(" "));
}

/** The LFO's speed and shape to the worklet. */
function sendLfo(s) { post({ type: "lfo", slot: s.slot, hz: s.hz, shape: s.shape }); }

/** Focus device `s`: its header is highlighted, its legend and tables are shown (the others folded). */
function setFocus(s) {
  if (!s || s.kind !== "device") return;
  rack.focus = s.slot;
  for (const x of rack.row) {
    if (!x.col) continue;
    x.col.classList.toggle("focused", x.slot === s.slot);
    const nb = x.col.querySelector(".head-name");
    if (x.kind === "device" && nb) nb.setAttribute("aria-pressed", String(x.slot === s.slot));
  }
  drawInfo();
}

// ---------------------------------------------------------------- the focused device's tables

function drawInfo() {
  const s = slotOf(rack.focus);
  $("info").hidden = !s;
  const lb = $("legendBox");
  lb.textContent = "";
  if (!s) return;
  const m = s.model, d = DEVICES[s.device];
  if (s.legend) lb.appendChild(s.legend);
  $("modelName").textContent = `${slotName(s)}: ${m.model}`;
  $("modelDesc").textContent = m.description || "";
  // with the note of a model offered on one firmware only of this device (data: `firmware`; delays-delays, D111)
  $("deviceNote").textContent = `${d.title}, ${d.platform}: ${d.note}${(m.firmware || {})[s.device] ? " " + m.firmware[s.device].note : ""}`;
  const tb = $("mapping");
  tb.textContent = "";
  const map = m.devices[s.device];
  for (const p of byId(m.parameters, (q) => q.id)) {
    const c = map[p.name], tr = document.createElement("tr");
    if (c.kind === "none") tr.className = "none";
    for (const t of [p.name, paramName(p.id), c.text, ""]) { const td = document.createElement("td"); td.textContent = t; tr.appendChild(td); }
    tr.lastChild.className = "val";
    valueControl(tr.lastChild, p, () => s.values[p.pid] ?? 0, (q, v) => setParam(s, q, v));
    tr.title = p.does || "";
    tr.dataset.pid = p.pid;
    tr.dataset.hkey = `p${p.pid}`;
    tr.onpointerenter = () => { tr.classList.add("hl"); s.panel.highlight(tr.dataset.hkey); };
    tr.onpointerleave = () => { tr.classList.remove("hl"); s.panel.highlight(null); };
    tb.appendChild(tr);
  }
  const off = m.parameters.filter((p) => map[p.name].kind === "none");
  $("offNote").textContent = off.length
    ? `Not on the ${s.device}: ${off.map((p) => `${p.name} (stays at ${format(p, defaultOf(p))})`).join(", ")}. On the device they keep their default; here the table's Value sets them too.`
    : `Every parameter has a control on the ${s.device}.`;
  const uq = m.parameters.filter((p) => (p.unquantized || []).includes(s.route));
  $("routeNote").hidden = !uq.length;
  $("routeNote").textContent = uq.length
    ? `On the ${s.route === "gen" ? "Gen" : "Faust"} route, the menu${uq.length > 1 ? "s" : ""} ${uq.map((p) => p.name).join(" and ")} ${uq.length > 1 ? "are" : "is"} not quantized, as on a device (marked * in the table; docs/decisions.md D26, issue 0b92aa72).`
    : "";
  for (const tr of tb.children) if (uq.some((p) => p.pid === +tr.dataset.pid)) tr.classList.add("unquantized");
  drawButtons(s);
  drawOutputs(s);
  updateInfo();
}

function drawButtons(s) {
  const bs = s.model.buttons || [];
  $("buttonsBox").hidden = !bs.length;
  const tb = $("buttons");
  tb.textContent = "";
  for (const b of byId(bs, (x) => x.id)) {
    const ctl = b.devices[s.device], tr = document.createElement("tr");
    if (ctl.startsWith("none")) tr.className = "none";
    for (const t of [b.name, idName(b.id), ctl, ""]) { const td = document.createElement("td"); td.textContent = t; tr.appendChild(td); }
    tr.lastChild.className = "val";
    tr.dataset.index = bs.indexOf(b);
    holdButton(tr.lastChild, b, (ids, down) => press(s, ids, down));
    tb.appendChild(tr);
  }
  const and = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0]);
  $("buttonsNote").textContent = bs.length ? `Hold a button's State to press it in the patch: ${and(bs.map((b) => `${b.name} ${DOES[b.kind] || "acts"}`))}.` : "";
}

function drawOutputs(s) {
  const outs = s.model.outputs || [];
  $("outputsBox").hidden = !outs.length;
  const tb = $("outputs");
  tb.textContent = "";
  for (const o of byId(outs, (x) => x.id)) {
    const jack = o.devices[s.device], tr = document.createElement("tr");
    if (jack.startsWith("none")) tr.className = "none";
    for (const t of [o.name, idName(o.id), jack, ""]) { const td = document.createElement("td"); td.textContent = t; tr.appendChild(td); }
    tr.lastChild.className = "val";
    tr.dataset.index = outs.indexOf(o);
    tr.dataset.hkey = `o${outs.indexOf(o)}`;
    tr.onpointerenter = () => { tr.classList.add("hl"); s.panel.highlight(tr.dataset.hkey); };
    tr.onpointerleave = () => { tr.classList.remove("hl"); s.panel.highlight(null); };
    tb.appendChild(tr);
  }
  const a = s.model.audio || {}, list = (k) => (a[k] || []).map((n) => `out ${n}`).join(" + ") || "nothing";
  $("audioNote").textContent = outs.length ? `Audio out L plays the port's ${list("left")}, out R its ${list("right")}; the outputs above drive the device's CV and gate jacks.` : "";
}

/** The focused device's tables follow its values, buttons and outputs. */
function updateInfo() {
  const s = slotOf(rack.focus);
  if (!s || s.kind !== "device") return;
  for (const tr of $("mapping").children) {
    const p = s.model.parameters.find((q) => q.pid === +tr.dataset.pid), v = s.values[p.pid] ?? 0, td = tr.lastChild;
    td.textContent = format(p, v);
    td.setAttribute("aria-valuenow", v.toFixed(4));
    td.setAttribute("aria-valuetext", td.textContent);
  }
  const bs = s.model.buttons || [];
  for (const tr of $("buttons").children) {
    const b = bs[+tr.dataset.index], td = tr.lastChild, btn = td.firstChild;
    if (!b || !btn) continue;
    const on = ((s.buttons | s.held) & (1 << b.button)) !== 0;
    btn.textContent = on ? "pressed" : "press";
    btn.setAttribute("aria-pressed", String(on));
    td.classList.toggle("lit", on);
  }
  const outs = s.model.outputs || [];
  for (const tr of $("outputs").children) {
    const o = outs[+tr.dataset.index], td = tr.lastChild;
    if (!o) continue;
    const on = o.button !== undefined ? (s.buttons & (1 << o.button)) !== 0 : null;
    td.textContent = on === null ? (s.outValues[o.pid] ?? 0).toFixed(2) : on ? "on" : "off";
    td.classList.toggle("lit", on === true || (on === null && (s.outValues[o.pid] ?? 0) > 0.5));
  }
}

function updateSlot(s) {
  if (!s.panel) return;
  s.panel.update(s.values, s.buttons | s.held);
  updateModArcs(s);
  if (rack.focus === s.slot) updateInfo();
}

function setParam(s, p, v) {
  if (s.panel) s.panel.leave(p);
  s.values[p.pid] = v;
  post({ type: "param", slot: s.slot, pid: p.pid, value: v });
  updateSlot(s);
  hash(false);
}

function press(s, ids, down) {
  if (s.panel && down) s.panel.leave();
  for (const id of ids) s.held = down ? s.held | (1 << id) : s.held & ~(1 << id);
  post({ type: "button", slot: s.slot, ids, value: down });
  updateSlot(s);
}

/** A device's patch menu or route switch: load the other build into the same slot (its cables kept where they still
 * can be made, D120). */
/** Load `id` on `route` (null: its chosen one) into device `s`; false, with the row as it was, when the CPU estimate
 * refuses it (D156). */
function changeModel(s, id, route) {
  const m = modelOf(id), r = route === "faust" || route === "gen" ? route : m.route;
  const no = refusal(rack.row, rack.meter, { model: m.model, route: r }, s.slot);
  if (no) { announce(`${no}: ${theName(s)} keeps ${s.model.model}.`); return false; }
  if (s.held) press(s, BITS.filter((n) => s.held & (1 << n)), false);
  setModel(s, id, route);
  const gone = validateSlot(s);
  drawRow();
  cablesChanged(gone.length ? `Removed ${gone.length > 1 ? `${gone.length} cables` : "a cable"} ${s.model.model} cannot keep: ${gone.join("; ")}.` : null);
  load(s);
  return true;
}

// ---------------------------------------------------------------- the jacks, the attenuators and the arcs

/** After a draw: the slot's jacks become patch points (focusable, with a hit area of at least 24 CSS px). */
function attachJacks(s) {
  const svg = s.svg;
  for (const r of Object.values(s.roles)) r.g = null;
  const cs = s.kind === "device" ? DEVICES[s.device].controls.filter((c) => c.kind === "jack" || c.kind === "port") : MODULES[s.kind].jacks;
  const gs = svg.querySelectorAll(":scope > g.jack, :scope > g.port");
  cs.forEach((c, i) => {
    const g = gs[i], r = c.id && s.roles[c.id];
    if (!g || !r) return;
    r.g = g;
    g.dataset.jack = c.id;
    g.dataset.slot = s.slot;
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "button");
    g.insertBefore(svgEl("circle", { cx: c.x, cy: c.y, r: rack.hit, class: "jack-hit" }), g.firstChild);
    const end = { build: s.slot, jack: c.id };
    // a click must not focus the jack (issue 657db4c3); the keyboard reaches it with Tab
    g.addEventListener("mousedown", (e) => e.preventDefault());
    g.addEventListener("pointerdown", (e) => dragStart(e, s, c.id));
    g.addEventListener("pointermove", dragMove);
    g.addEventListener("pointerup", dragEnd);
    g.addEventListener("pointercancel", dragCancel);
    g.addEventListener("lostpointercapture", dragCancel);
    g.addEventListener("pointerenter", () => { cab.hoverJack = end; });
    g.addEventListener("pointerleave", () => { if (cab.hoverJack && sameEnd(cab.hoverJack, end)) cab.hoverJack = null; });
    g.addEventListener("keydown", (e) => jackKey(e, s, c.id));
    // the focused jack is scrolled into the row's view (Tab, the arrow keys)
    g.addEventListener("focus", () => intoView(g));
  });
  if (s.kind === "device") { attachPots(s); attachModArcs(s); }
}

/** Scroll the row's view (sideways) and the page (up and down) so that element `el` is in sight, with a margin. */
function intoView(el) {
  const view = $("rack").parentElement, r = el.getBoundingClientRect(), v = view.getBoundingClientRect(), m = 24;
  if (r.left < v.left + m) view.scrollLeft -= v.left + m - r.left;
  else if (r.right > v.right - m) view.scrollLeft += r.right - (v.right - m);
  const r2 = el.getBoundingClientRect();
  if (r2.top < m) window.scrollBy(0, r2.top - m);
  else if (r2.bottom > window.innerHeight - m) window.scrollBy(0, r2.bottom - (window.innerHeight - m));
}

/** The Lich's and Modular's CV attenuators set their jacks' gains (D115, D121), keyed "<slot>:<jack>". */
function attachPots(s) {
  const d = DEVICES[s.device], gs = s.svg.querySelectorAll(":scope > g.pot"), cs = d.controls.filter((c) => c.kind === "pot");
  cs.forEach((c, i) => {
    const g = gs[i];
    if (!g || !c.jack) return;
    const jack = d.controls.find((x) => x.id === c.jack), what = `${jack ? jackName(jack) : c.jack} attenuator`;
    g.classList.add("live");
    g.dataset.jack = c.jack;
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "slider");
    g.setAttribute("aria-label", `${what} on ${slotName(s)}`);
    g.setAttribute("aria-valuemin", "0");
    g.setAttribute("aria-valuemax", "1");
    const R = c.r * 0.86, cap = g.querySelector(".knob-cap"), ptr = g.querySelector(".knob-ptr");
    g.insertBefore(svgEl("path", { d: arcPath(c.x, c.y, R, 1), class: "knob-track", "stroke-width": c.r * 0.2 }), cap);
    const arc = g.insertBefore(svgEl("path", { d: arcPath(c.x, c.y, R, 0), class: "knob-arc", "stroke-width": c.r * 0.2 }), cap);
    const title = g.querySelector("title") || svgEl("title", {}, g);
    const get = () => s.gains[c.jack] ?? POT_DEFAULT;
    const show = () => {
      const v = get();
      arc.setAttribute("d", arcPath(c.x, c.y, R, Math.max(v, 0.0001)));
      ptr.setAttribute("transform", `rotate(${-135 + 270 * v} ${c.x} ${c.y})`);
      g.setAttribute("aria-valuenow", v.toFixed(3));
      g.setAttribute("aria-valuetext", `${Math.round(v * 100)} %`);
      g.dataset.gain = v.toFixed(4);
      title.textContent = `${what}: ${Math.round(v * 100)} % of its CV reaches its knob's parameter. Drag, scroll or arrow keys; double-click: closed (0).`;
    };
    const set = (v) => { const x = clamp(v); if (x === get()) return; s.gains = { ...s.gains, [c.jack]: x }; show(); sendCables(); hash(false); };
    let y0 = 0, v0 = 0, on = false;
    g.addEventListener("pointerdown", (e) => { on = true; y0 = e.clientY; v0 = get(); try { g.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ } e.preventDefault(); focusOn(g); });
    g.addEventListener("pointermove", (e) => { if (on) set(v0 + (y0 - e.clientY) / (e.shiftKey ? 600 : 150)); });
    for (const t of ["pointerup", "pointercancel"]) g.addEventListener(t, () => { on = false; });
    g.addEventListener("wheel", (e) => { e.preventDefault(); set(get() - Math.sign(e.deltaY) * (e.shiftKey ? 0.002 : 0.01)); }, { passive: false });
    g.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 0.002 : 0.01;
      const to = { ArrowUp: get() + step, ArrowRight: get() + step, ArrowDown: get() - step, ArrowLeft: get() - step,
        PageUp: get() + 0.1, PageDown: get() - 0.1, Home: 0, End: 1 }[keyOf(e)];
      if (to === undefined) return;
      e.preventDefault();
      set(to);
    });
    g.addEventListener("dblclick", (e) => { e.preventDefault(); set(POT_DEFAULT); });
    show();
  });
}

/** The second arc (D121): a modulated knob's or encoder's effective value, from the meter. */
function attachModArcs(s) {
  s.mods = [];
  const d = DEVICES[s.device];
  for (const kind of ["knob", "encoder"]) {
    const gs = s.svg.querySelectorAll(`:scope > g.${kind}`), cs = d.controls.filter((c) => c.kind === kind);
    cs.forEach((c, i) => {
      const g = gs[i];
      if (!g || !g.classList.contains("mapped") || c.slot === "R") return;
      const R = c.r + 0.55;
      const edge = svgEl("path", { d: "", class: "mod-edge" }, g), arc = svgEl("path", { d: "", class: "mod-arc" }, g);
      const map = s.model.devices[s.device];
      const param = kind === "knob" ? () => s.model.parameters.find((p) => map[p.name] && map[p.name].kind === "knob" && map[p.name].knob === c.slot) || null
        : () => (s.panel ? s.panel.selection[c.slot] : null);
      s.mods.push({ c, g, R, edge, arc, param });
    });
  }
  updateModArcs(s);
}

function updateModArcs(s) {
  if (!s.mods) return;
  const map = s.model.devices[s.device], pids = new Set(), eff = s.effective || {};
  for (const k of rack.cables) {
    if (k.to.build !== s.slot) continue;
    const r = s.roles[k.to.jack];
    if (!r || r.signal !== "cv") continue;
    const via = Object.entries(r.c.via || {});
    const p = via.length && s.model.parameters.find((q) => map[q.name] && map[q.name].kind !== "none" && via.every(([n, x]) => map[q.name][n] === x));
    if (p) pids.add(p.pid);
  }
  for (const m of s.mods) {
    const p = m.param(), v = p && pids.has(p.pid) ? eff[p.pid] : undefined;
    const on = v !== undefined && Number.isFinite(v);
    const dd = on ? arcPath(m.c.x, m.c.y, m.R, Math.max(0.0001, Math.min(1, v))) : "";
    m.arc.setAttribute("d", dd); m.edge.setAttribute("d", dd);
    m.g.classList.toggle("modulated", on);
    if (on) m.g.dataset.effective = v.toFixed(4); else delete m.g.dataset.effective;
  }
}

/** The jacks' hit radius (mm): at least 12 CSS px (24 across, WCAG 2.2 2.5.8) at every zoom (D153), at least the
 * socket's nut; where two hit areas overlap, the nearest jack takes the pointer. */
function hitRadius() {
  const r = Math.max(HIT_MM, HIT_PX / rack.mm);
  rack.hit = r;
  if (rack.svg) for (const h of rack.svg.querySelectorAll("circle.jack-hit")) h.setAttribute("r", r.toFixed(2));
  return r;
}

// ---------------------------------------------------------------- patching on the panels (D119)

/** A pointer's place in row mm. */
function svgPoint(e) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(rack.svg.getScreenCTM().inverse());
  return { x: p.x, y: p.y };
}

/** A jack's place in row mm (its panel's place plus its own), with its slot and role; null if not drawn. */
function jackPos(end) {
  const s = slotOf(end.build), r = s && s.roles[end.jack];
  return r && r.g && s.x !== undefined ? { x: s.x + r.c.x, y: s.y + r.c.y, s, r } : null;
}

/** The nearest jack of any panel within the hit radius of `pt` (row mm) that `ok` accepts, as an end, or null. */
function jackAt(pt, ok = () => true) {
  let best = null, bd = Infinity;
  for (const s of rack.row) {
    if (s.x === undefined) continue;
    for (const r of Object.values(s.roles)) {
      if (!r.g) continue;
      const end = { build: s.slot, jack: r.id }, dd = Math.hypot(s.x + r.c.x - pt.x, s.y + r.c.y - pt.y);
      if (dd <= rack.hit && dd < bd && ok(end)) { best = end; bd = dd; }
    }
  }
  return best;
}

/** While a cable is held from end `fixed`: the jacks of every panel it can go to light up, the others dim. */
function markTargets(fixed, skip = -1) {
  for (const s of rack.row) {
    if (!s.svg) continue;
    s.svg.classList.toggle("patching", fixed !== null);
    for (const r of Object.values(s.roles)) {
      if (!r.g) continue;
      const here = { build: s.slot, jack: r.id }, me = fixed !== null && sameEnd(here, fixed);
      const can = fixed !== null && !me && !cableBetween(fixed, here, skip).why;
      r.g.classList.toggle("can", can);
      r.g.classList.toggle("cannot", fixed !== null && !can && !me);
      r.g.classList.toggle("picked", me);
    }
  }
}

/**
 * A press on a jack (D119, D152): a drag from it to a jack of any panel. The jack is the nearest one to the pointer
 * (hit areas overlap at a small zoom), not the one whose area took the press.
 */
function dragStart(e, s, id) {
  if (e.button !== 0 || cab.drag) return;
  const near = jackAt(svgPoint(e)) || { build: s.slot, jack: id };
  if (!patchable(roleOf(near))) return;
  e.preventDefault();
  try { s.roles[id].g.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic event has no pointer to capture */ }
  const here = near, at = cablesAt(here);
  // a patched jack: its (last) cable's plug comes off, to move or remove it; with Ctrl or Cmd a new cable instead
  const index = at.length && !(e.ctrlKey || e.metaKey) ? at[at.length - 1] : -1;
  const k = rack.cables[index];
  const fixed = index < 0 ? here : sameEnd(k.from, here) ? k.to : k.from;
  cab.drag = { index, fixed, origin: here, pointer: e.pointerId, touch: e.pointerType === "touch", x0: e.clientX, y0: e.clientY,
    cx: e.clientX, cy: e.clientY, at: svgPoint(e), target: null, moved: false };
  markTargets(fixed, index);
}

/** The drag's pointer at (cx, cy): its place, the lit jack under it (of any panel), the wire. */
function dragAt(cx, cy) {
  const dr = cab.drag;
  dr.cx = cx; dr.cy = cy;
  dr.at = svgPoint({ clientX: cx, clientY: cy });
  dr.target = jackAt(dr.at, (j) => sameEnd(j, dr.origin) || !cableBetween(dr.fixed, j, dr.index).why);
  for (const s of rack.row) for (const r of Object.values(s.roles)) if (r.g) r.g.classList.toggle("target", !!dr.target && sameEnd(dr.target, { build: s.slot, jack: r.id }));
  renderCables();
}

/** Autoscroll (D153): the pointer within EDGE px of the row view's left or right edge scrolls it that way, faster
 * nearer the edge; 0 elsewhere or when the view cannot scroll further. */
function edgeStep(cx) {
  const view = $("rack").parentElement, v = view.getBoundingClientRect();
  const max = view.scrollWidth - view.clientWidth;
  if (cx < v.left + EDGE && view.scrollLeft > 0) return -Math.ceil(EDGE_STEP * Math.min(1, (v.left + EDGE - cx) / EDGE));
  if (cx > v.right - EDGE && view.scrollLeft < max) return Math.ceil(EDGE_STEP * Math.min(1, (cx - (v.right - EDGE)) / EDGE));
  return 0;
}

function autoScroll() {
  cab.scroll = 0;
  const dr = cab.drag;
  if (!dr || !dr.moved) return;
  const step = edgeStep(dr.cx);
  if (!step) return;
  const view = $("rack").parentElement, before = view.scrollLeft;
  view.scrollLeft += step;
  if (view.scrollLeft !== before) dragAt(dr.cx, dr.cy);
  cab.scroll = requestAnimationFrame(autoScroll);
}

function dragMove(e) {
  const dr = cab.drag;
  if (!dr || e.pointerId !== dr.pointer) return;
  if (Math.hypot(e.clientX - dr.x0, e.clientY - dr.y0) > 4) dr.moved = true;
  if (!dr.moved) return;
  dragAt(e.clientX, e.clientY);
  if (!cab.scroll && edgeStep(e.clientX)) cab.scroll = requestAnimationFrame(autoScroll);
}

function dragDone() {
  if (cab.scroll) cancelAnimationFrame(cab.scroll);
  cab.scroll = 0;
  cab.drag = null;
  for (const s of rack.row) for (const r of Object.values(s.roles)) if (r.g) r.g.classList.remove("target");
}

function dragEnd(e) {
  const dr = cab.drag;
  if (!dr || e.pointerId !== dr.pointer) return;
  dragMove(e);
  dragDone();
  markTargets(null);
  if (!dr.moved) {
    // a click or a tap: with a jack picked up, it patches to this one; a tap picks up (tap-tap, touch)
    renderCables();
    if (cab.pick || dr.touch) pickJack(slotOf(dr.origin.build), dr.origin.jack);
    return;
  }
  const t = dr.target;
  if (dr.index < 0) {
    if (t && !sameEnd(t, dr.origin)) addCable(cableBetween(dr.fixed, t));
    else { renderCables(); announce("No cable: dropped on no jack it can go to."); }
  } else if (t && sameEnd(t, dr.origin)) {
    renderCables();
  } else if (t) {
    const k = rack.cables[dr.index], r = cableBetween(dr.fixed, t, dr.index);
    const keep = { from: sameEnd(r.from, k.from) ? k.from : r.from, to: sameEnd(r.to, k.to) ? k.to : r.to };
    const n = withCh(keep, dr.index);
    k.from = n.from; k.to = n.to;
    cablesChanged(`Moved the cable: ${cableText(k)}.`);
  } else {
    removeCables([dr.index]);
  }
}

function dragCancel(e) {
  const dr = cab.drag;
  if (!dr || (e && e.pointerId !== dr.pointer)) return;
  dragDone();
  markTargets(cab.pick);
  renderCables();
}

/** Enter on a jack, or a tap: pick it up; on a second jack (of any panel), patch the two; on the same, put it back. */
function pickJack(s, id) {
  const r = s.roles[id], here = { build: s.slot, jack: id };
  if (!cab.pick) {
    if (!patchable(r)) { announce(`${r ? r.name : id}: not patchable.`); return; }
    cab.pick = here;
    markTargets(here);
    const kind = r.signal === "cv" ? "CV" : r.signal === "gate" ? "gate" : "audio";
    announce(`Picked up ${endText(here)} (${kind} ${r.dir}): Enter on a lit jack patches a cable to it, Escape puts it back.`);
    return;
  }
  const from = cab.pick;
  if (sameEnd(from, here)) { cancelPick(); return; }
  const c = cableBetween(from, here);
  if (c.why) { announce(`${endText(from)} cannot go to ${endText(here)}: ${c.why}.`); return; }
  cab.pick = null;
  markTargets(null);
  addCable(c);
}

function cancelPick() {
  if (!cab.pick) return;
  const p = cab.pick;
  cab.pick = null;
  markTargets(null);
  announce(`Put ${endText(p)} back: no cable.`);
}

/**
 * The nearest jack from `from` in direction (dx, dy), on any panel (row mm): the arrow keys cross panel edges
 * (D152). The score favours the direction: the distance along it plus twice the distance across.
 */
function jackToward(from, dx, dy) {
  const at = jackPos(from);
  if (!at) return null;
  let best = null, bd = Infinity;
  for (const s of rack.row) {
    if (s.x === undefined) continue;
    for (const r of Object.values(s.roles)) {
      if (!r.g || (s.slot === from.build && r.id === from.jack)) continue;
      const vx = s.x + r.c.x - at.x, vy = s.y + r.c.y - at.y, along = vx * dx + vy * dy, across = Math.abs(vx * dy - vy * dx);
      if (along <= 0.5) continue;
      const score = along + 2 * across;
      if (score < bd) { bd = score; best = r; }
    }
  }
  return best;
}

function jackKey(e, s, id) {
  const here = { build: s.slot, jack: id };
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); pickJack(s, id); }
  else if (e.key === "Delete" || e.key === "Backspace") {
    e.preventDefault(); e.stopPropagation();
    const at = cablesAt(here);
    if (at.length) removeCables(at); else announce(`${endText(here)} has no cable.`);
  } else if (e.key === "Escape") { e.stopPropagation(); cancelPick(); }
  else if (keyOf(e).startsWith("Arrow")) {
    // the arrow keys move to the nearest jack that way, on this panel or across its edge on the next
    e.preventDefault();
    const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[keyOf(e)];
    const best = jackToward(here, dx, dy);
    if (best) best.g.focus();
  }
}

/**
 * A wire from a to b (jack places in row mm, jackPos), D118's Bezier: within a panel its sag cut above that panel's
 * bottom, between two panels side by side above the lowest panel bottom of the row (D151); stacked (a narrow
 * screen), a wire between two panels runs down the lane at the side of the upper one (D154), `lane` its place in it.
 */
function wirePath(a, b, lane = 0) {
  if (a.s === b.s) return cablePath(a.x, a.y, b.x, b.y, a.s.y + panelSize(a.s).h);
  if (!rack.narrow) return cablePath(a.x, a.y, b.x, b.y, rack.bottom);
  const [u, l] = a.y <= b.y ? [a, b] : [b, a], X = rack.laneX + LANE_STEP * (lane % LANES), f = (v) => v.toFixed(2);
  const y0 = u.y + 6, y1 = Math.max(y0, l.y - 6);
  return `M${f(u.x)},${f(u.y)} C${f(u.x)},${f(u.y + 5)} ${f(X)},${f(u.y + 1)} ${f(X)},${f(y0)} L${f(X)},${f(y1)}`
    + ` C${f(X)},${f(l.y - 1)} ${f(l.x)},${f(l.y + 5)} ${f(l.x)},${f(l.y)}`;
}

/**
 * The row's cable layer (the row SVG's last group, row mm, D151): every cable as a wire with a plug on each end, a
 * cable between two panels as one too; and the cable being dragged, from its fixed end to the pointer.
 */
function renderCables() {
  const layer = rack.layer;
  if (!layer) return;
  layer.textContent = "";
  layer.style.setProperty("--cable-opacity", cab.opacity);
  const dr = cab.drag && cab.drag.moved ? cab.drag : null;
  let lane = 0;
  rack.cables.forEach((k, i) => {
    const a = jackPos(k.from), z = jackPos(k.to);
    if (!a || !z || (dr && dr.index === i)) return;
    const sig = a.r.signal, across = a.s !== z.s;
    const g = svgEl("g", { class: `cable ${sig}${i === cab.hoverCable ? " hover" : ""}${across ? " across" : ""}`, "data-index": i }, layer);
    const col = PALETTE[k.color % PALETTE.length][0];
    const p = wirePath(a, z, across ? lane++ : 0);
    svgEl("path", { d: p, class: "cable-edge" }, g);
    svgEl("path", { d: p, class: "cable-wire", stroke: col }, g);
    svgEl("path", { d: p, class: "cable-hit" }, g);
    for (const r of [a, z]) plug(g, r.x, r.y, sig, col);
    g.addEventListener("pointerenter", () => hoverCable(i, true));
    g.addEventListener("pointerleave", () => hoverCable(i, false));
    g.addEventListener("pointerdown", (e) => {
      const j = jackAt(svgPoint(e));
      if (j) { e.stopPropagation(); dragStart(e, slotOf(j.build), j.jack); }
    });
  });
  // the cable being dragged: from its fixed end to the lit jack under the pointer, else to the pointer
  if (dr) {
    const f = jackPos(dr.fixed), t = dr.target ? jackPos(dr.target) : null, to = t || { x: dr.at.x, y: dr.at.y, s: null };
    if (f) {
      const color = dr.index >= 0 ? rack.cables[dr.index].color : rack.nextColor % PALETTE.length;
      const g = svgEl("g", { class: `cable ${f.r.signal} dragging` }, layer);
      const col = PALETTE[color % PALETTE.length][0];
      const p = t ? wirePath(f, t) : cablePath(f.x, f.y, to.x, to.y, Math.max(rack.bottom, f.y, to.y));
      svgEl("path", { d: p, class: "cable-edge" }, g);
      svgEl("path", { d: p, class: "cable-wire", stroke: col }, g);
      plug(g, f.x, f.y, f.r.signal, col);
      plug(g, to.x, to.y, f.r.signal, col);
    }
  }
  const top = layer.querySelector(".cable.hover");
  if (top) layer.appendChild(top);
  for (const s of rack.row) {
    for (const r of Object.values(s.roles)) {
      if (!r.g) continue;
      const at = cablesAt({ build: s.slot, jack: r.id });
      r.g.classList.toggle("patched", at.length > 0);
      const kind = r.signal === "cv" ? "CV" : r.signal === "gate" ? "gate" : r.signal === "midi" ? "MIDI" : "audio";
      r.g.setAttribute("aria-label", `${r.name} on ${slotName(s)}, ${kind} ${r.dir === "io" ? "in/out" : r.dir}` + (at.length
        ? `, patched: ${at.map((i) => cableText(rack.cables[i])).join(", ")}` : patchable(r) ? "" : ", not patchable"));
    }
  }
}

function hoverCable(i, on) {
  if (on) cab.hoverCable = i; else if (cab.hoverCable === i) cab.hoverCable = -1;
  const layer = rack.layer;
  if (layer) {
    for (const g of layer.querySelectorAll(".cable[data-index]")) g.classList.toggle("hover", +g.dataset.index === cab.hoverCable);
    const top = layer.querySelector(".cable.hover");
    if (top) layer.appendChild(top);
  }
  for (const tr of $("cables").children) tr.classList.toggle("hl", +tr.dataset.index === cab.hoverCable);
}


/** The cable table: every cable of the row, from and to ("jack on device"), its level, colour and a remove button. */
function drawCableTable() {
  const tb = $("cables");
  tb.textContent = "";
  rack.cables.forEach((k, i) => {
    const tr = document.createElement("tr");
    tr.dataset.index = i;
    const text = cableText(k);
    tr.title = text;
    for (const t of [endText(k.from), endText(k.to), ""]) { const td = document.createElement("td"); td.textContent = t; tr.appendChild(td); }
    tr.lastChild.className = "val level";
    const [col, cname] = PALETTE[k.color % PALETTE.length];
    const ctd = document.createElement("td"), cb = document.createElement("button");
    cb.type = "button"; cb.className = "swatch"; cb.style.setProperty("--swatch", col);
    cb.textContent = cname;
    cb.setAttribute("aria-label", `Colour of ${text}: ${cname}; change it`);
    cb.title = "the cable's colour: click for the next (or point at the cable and press C)";
    cb.onclick = () => recolor(i);
    ctd.appendChild(cb);
    const rtd = document.createElement("td"), rb = document.createElement("button");
    rb.type = "button"; rb.className = "remove"; rb.textContent = "remove";
    rb.setAttribute("aria-label", `Remove ${text}`);
    rb.onclick = () => removeCables([i]);
    rtd.appendChild(rb);
    tr.append(ctd, rtd);
    tr.onpointerenter = () => hoverCable(i, true);
    tr.onpointerleave = () => hoverCable(i, false);
    tb.appendChild(tr);
  });
  $("cablesEmpty").hidden = rack.cables.length > 0;
  updateCableLevels();
}

function recolor(i) {
  const k = rack.cables[i];
  if (!k) return;
  k.color = (k.color + 1) % PALETTE.length;
  cablesChanged(`${cableText(k)}: ${PALETTE[k.color][1]}.`);
}

const dbfs = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);

/** The table's Level: a CV or gate cable's volts from the meter; an audio cable's source peak (dBFS); "-" stopped. */
function updateCableLevels() {
  const volts = {};
  for (const k of (rack.meter && rack.meter.cables) || []) volts[`${k.from}>${k.to}`] = k.volts;
  for (const tr of $("cables").children) {
    const k = rack.cables[+tr.dataset.index], td = tr.querySelector("td.level");
    if (!k || !td) continue;
    if (!rack.playing || !rack.meter) { td.textContent = "-"; continue; }
    const r = roleOf(k.from), src = slotOf(k.from.build);
    if (r && r.signal === "audio") {
      const db = src ? dbfs(src.peak[endCh(k.from) ?? 0] || 0) : -Infinity;
      td.textContent = db > -99 ? `${db.toFixed(1)} dB` : "silent";
    } else {
      const v = volts[`${k.from.build}:${k.from.jack}>${k.to.build}:${k.to.jack}`];
      td.textContent = v === undefined ? "-" : `${v.toFixed(2)} V`;
    }
  }
}

// a control of a panel focused (the keyboard): its device is focused, as a click on it does
document.addEventListener("focusin", (e) => {
  const p = e.target && e.target.closest && e.target.closest("svg.rack-panel");
  const s = p && slotOf(+p.dataset.slot);
  if (s && s.kind === "device" && rack.focus !== s.slot) setFocus(s);
});

// the keys over the whole page: Escape puts a picked-up jack back; Delete or Backspace removes the pointed-at cable
// (or the pointed-at jack's cables); C changes the pointed-at cable's colour; H hides or shows the cables
document.addEventListener("keydown", (e) => {
  const t = e.target, typing = t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA");
  if (e.key === "Escape") {
    if (!$("addMenu").hidden) { openAddMenu(false); $("addDevice").focus(); return; }
    if (cab.drag) dragCancel(null); cancelPick(); return;
  }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Delete" || e.key === "Backspace") {
    if (cab.hoverCable >= 0) { e.preventDefault(); removeCables([cab.hoverCable]); }
    else if (cab.hoverJack && cablesAt(cab.hoverJack).length) { e.preventDefault(); removeCables(cablesAt(cab.hoverJack)); }
  } else if ((e.key === "c" || e.key === "C") && cab.hoverCable >= 0) recolor(cab.hoverCable);
});

// ---------------------------------------------------------------- audio

function post(m) { if (rack.node) rack.node.port.postMessage(m); }

/** The `cables` message: the whole list, with each device's jacks (patching.js buildSpec) by slot; the stereo ends
 * with their channels (D133). */
function sendCables() {
  if (!rack.node) return;
  const builds = {}, gains = {};
  for (const s of devicesIn()) {
    builds[s.slot] = buildSpec(s.device, s.model);
    for (const [j, g] of Object.entries(s.gains)) gains[`${s.slot}:${j}`] = g;
  }
  post({ type: "cables", id: ++rack.msgId, builds, gains,
    cables: rack.cables.map((k) => ({ from: { ...k.from }, to: { ...k.to }, uid: k.uid })) });
}

/** Load slot `s` into the worklet: a module at once, a device's build fetched first. */
async function load(s) {
  if (!rack.node || s.removed) return;
  const id = ++rack.msgId;
  s.loadId = id;
  s.loaded = null;
  if (s.kind !== "device") {
    post({ type: "load", id, slot: s.slot, module: s.kind });
    if (s.kind === "player") { post({ type: "play", slot: s.slot, on: !s.off }); post({ type: "level", slot: s.slot, db: s.db || 0 }); setSource(s, s.source); }
    if (s.kind === "lfo") sendLfo(s);
    post({ type: "order", id: ++rack.msgId, slots: rack.row.map((x) => x.slot) });
    return;
  }
  const m = s.model, route = s.route;
  status(`loading ${m.model} (${route}) on ${theName(s)}...`);
  try {
    const code = await (await fetch(m.files[route])).text();
    if (id !== s.loadId || s.removed) return;
    post({ type: "load", id, slot: s.slot, code, values: s.values });
    // a new slot joins the end of the worklet's order: tell it the row's
    post({ type: "order", id: ++rack.msgId, slots: rack.row.map((x) => x.slot) });
  } catch (err) {
    status(`could not fetch ${m.model}: ${err.message || err}`, true);
  }
}

function message(m) {
  if (m.type === "ready") {
    const s = slotOf(m.slot);
    if (!s || m.id !== s.loadId) return;
    s.loaded = s.kind === "device" ? { model: s.model.model, route: s.route, name: m.name, names: m.names, values: m.values, ms: m.ms } : { module: m.module };
    if (s.kind === "device") status(`${theName(s)}: ${s.model.model}, the ${s.route === "gen" ? "Gen" : "Faust"} route, loaded in ${Math.round(m.ms)} ms`);
    // a new build starts without cables: patch the list in again
    sendCables();
  } else if (m.type === "cables") {
    rack.cablesAnswer = { id: m.id, cables: m.cables, dropped: m.dropped, run: m.run };
    // the stereo ends' channels as the worklet gave them (D133): sent back with every list
    for (const c of m.cables || []) {
      const k = rack.cables.find((x) => x.uid === c.uid);
      if (!k) continue;
      for (const side of ["from", "to"]) if (c[side] && (c[side].ch === 0 || c[side].ch === 1) && stereo(roleOf(k[side]))) k[side].ch = c[side].ch;
    }
  } else if (m.type === "order") {
    rack.order = { id: m.id, slots: m.slots, run: m.run };
  } else if (m.type === "overload") {
    overloaded(m);
  } else if (m.type === "budget") {
    setBudget(m);
    showCpu(rack.row, rack.playing ? rack.meter : null, { force: true });
  } else if (m.type === "error") {
    const s = slotOf(m.slot);
    status(`could not load ${s && s.kind === "device" ? `${s.model.model} on ${theName(s)}` : "a slot"}: ${m.message}`, true);
  } else if (m.type === "meter") {
    if (!rack.playing) return;
    rack.meter = m;
    for (const [id, x] of Object.entries(m.slots || {})) {
      const s = slotOf(+id);
      if (!s) continue;
      s.peak = x.peak || [0, 0];
      if (x.kind !== "build" || s.kind !== "device") continue;
      const changed = x.buttons !== s.buttons;
      s.buttons = x.buttons; s.outValues = x.values || {}; s.effective = x.effective || {};
      if (changed) updateSlot(s);
      updateModArcs(s);
      if (s.panel) s.panel.live(s.buttons | s.held);
    }
    showMeters(m.peak);
    updateCableLevels();
    updateInfo();
    showCpu(rack.row, m);
  }
}

/** The meters: every slot's peaks on its header; the master's on the speaker's panel. */
function showMeters(master) {
  const w = (x) => Math.max(0, Math.min(100, (dbfs(x) + 60) / 60 * 100)) || 0;
  for (const s of rack.row) {
    // the LFO's meters show its value, 0..1 (D178); the others peaks in dBFS
    const lw = (x) => (s.kind === "lfo" ? Math.max(0, Math.min(100, 100 * x)) : w(x));
    (s.meters || []).forEach((el, c) => { el.style.width = `${lw(s.peak[c] || 0).toFixed(1)}%`; });
    if (s.bars) {
      const pk = s.kind === "speaker" ? master : s.peak;
      s.bars.forEach((b, c) => { const hh = 40 * lw(pk[c] || 0) / 100; b.setAttribute("y", (90 - hh).toFixed(2)); b.setAttribute("height", hh.toFixed(2)); });
    }
  }
}

async function start() {
  try {
    if (!rack.ctx) {
      rack.ctx = new AudioContext({ sampleRate: 48000, latencyHint: "interactive" });
      await rack.ctx.audioWorklet.addModule("owl-worklet.js");
      rack.node = new AudioWorkletNode(rack.ctx, "owl-processor", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
      rack.node.connect(rack.ctx.destination);
      rack.node.port.onmessage = (e) => message(e.data);
      rack.fileEl = rack.fileEl || new Audio();
      rack.fileEl.loop = true;
      postGain();
      // the modules first (at once), then the builds, in the row's order
      for (const s of rack.row) if (s.kind !== "device") load(s);
      post({ type: "order", id: ++rack.msgId, slots: rack.row.map((s) => s.slot) });
      sendCables();
      await Promise.all(devicesIn().map((s) => load(s)));
      post({ type: "order", id: ++rack.msgId, slots: rack.row.map((s) => s.slot) });
    }
    await rack.ctx.resume();
    rack.playing = true;
    if (modulesOf("player").some((s) => s.source === "file") && rack.fileEl.src) rack.fileEl.play();
    showPlaying();
  } catch (err) {
    status(`audio could not start: ${err.message || err}`, true);
  }
}

/** The Play button shows whether the rack runs (Play or Stop); the player's symbol whether the player is heard. */
function showPlaying() {
  const on = !!rack.playing;
  $("play").textContent = on ? "Stop" : "Play";
  $("play").classList.toggle("on", on);
  for (const s of rack.row) if (s.playSym) showPlaySym(s);
}

/** The master volume to the worklet: none while muted. */
function postGain() { post({ type: "gain", db: rack.muted ? -Infinity : rack.gain }); }

/** Mute or unmute the master (the speaker's symbol, D173); the volume is kept. */
function setMuted(on) {
  rack.muted = !!on;
  postGain();
  for (const s of rack.row) if (s.muteSym) showMuted(s);
  const val = $("masterVal"), inp = $("master");
  if (val && inp) val.textContent = rack.muted ? "muted" : `${(+inp.value).toFixed(1)} dB`;
}

/** The speaker's symbol: its circles, crossed out while muted. */
function showMuted(s) {
  s.muteSym.setAttribute("aria-label", rack.muted ? "Unmute" : "Mute");
  s.muteSym.setAttribute("aria-pressed", String(rack.muted));
  s.muteSym.classList.toggle("on", rack.muted);
}

/** The player's own output on or off (D175); turned on while the rack is stopped, the rack starts. */
function playPlayer(s, on) {
  s.off = !on;
  post({ type: "play", slot: s.slot, on });
  if (on && !rack.playing) start(); else showPlaySym(s);
}

/** The player's symbol: a square (Stop) while the player is heard, else a triangle (Play). */
function showPlaySym(s) {
  const on = !!rack.playing && !s.off;
  s.playSym.setAttribute("aria-label", on ? "Stop the player" : "Play the player");
  s.playSym.classList.toggle("on", on);
  s.playSym.querySelector(".mod-sym").setAttribute("d", on ? "M10,29 L20,29 L20,39 L10,39 Z" : "M11,28 L21,34 L11,40 Z");
}

async function stop() {
  if (rack.ctx) await rack.ctx.suspend();
  if (rack.fileEl) rack.fileEl.pause();
  rack.playing = false;
  showPlaying();
  // stopped (issue 5e61da43): the meters at zero, the outputs at 0 or off, the cables' Level "-"
  for (const s of rack.row) {
    s.peak = [0, 0];
    if (s.kind !== "device") continue;
    s.buttons = 0; s.outValues = {}; s.effective = {};
    if (s.panel) s.panel.live(s.held);
    updateSlot(s);
  }
  showMeters([0, 0]);
  updateCableLevels();
  showCpu(rack.row, null, { force: true });
}

/** Player `s`'s source (D181): a test signal, or the page's one input, the microphone or a file (the latest choice
 * of mic or file is the input of every player on either). */
async function setSource(s, kind) {
  s.source = kind;
  hash(false);
  if (!rack.ctx) return;
  const input = kind === "mic" || kind === "file";
  const others = modulesOf("player").some((x) => x !== s && (x.source === "mic" || x.source === "file"));
  if (!input && others) { post({ type: "source", slot: s.slot, kind }); return; }
  if (rack.inputNode) { try { rack.inputNode.disconnect(rack.node); } catch (e) { /* not connected */ } rack.inputNode = null; }
  if (rack.fileEl) rack.fileEl.pause();
  if (kind === "mic") {
    try {
      if (!rack.mic) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        rack.mic = rack.ctx.createMediaStreamSource(stream);
      }
      rack.inputNode = rack.mic;
    } catch (err) {
      status(`no microphone: ${err.message || err}`, true);
      return;
    }
  } else if (kind === "file") {
    if (!rack.fileEl.src) { rack.filePlayer = s; $("file").click(); return; }
    rack.fileNode = rack.fileNode || rack.ctx.createMediaElementSource(rack.fileEl);
    rack.inputNode = rack.fileNode;
    if (rack.playing) rack.fileEl.play();
  }
  if (rack.inputNode) rack.inputNode.connect(rack.node);
  post({ type: "source", slot: s.slot, kind: input && rack.inputNode ? "input" : input ? "none" : kind });
}

function status(text, bad = false) {
  $("status").textContent = text;
  $("status").classList.toggle("bad", bad);
}

// ---------------------------------------------------------------- the link (the URL hash's rack form, web/rack-state.js)
//
// D159-D163: the row (its devices, their patches and routes, the modules), the cables and the controls' positions
// that differ from their defaults; a rack of one device with the default chain in phase 1's form, so that a
// one-device link reads on both pages. Written back with replaceState (no history entry) on every change of the
// row, a cable or a value, at most every LINK_MS (Safari refuses more than 100 replaceState calls in 30 s, as
// app.js); read on load and on hashchange.

const LINK_MS = 350;
const link = { timer: 0, last: 0, text: null };

/** The row as rack-state.js's state: the devices (number = place among the devices), the modules, the cables. */
function rowState() {
  const devs = devicesIn(), num = new Map(devs.map((s, n) => [s.slot, n]));
  const devices = devs.map((s) => {
    const vals = {};
    for (const p of byId(s.model.parameters, (q) => q.id)) {
      const v = s.values[p.pid];
      if (v !== undefined && formatValue(v) !== formatValue(defaultOf(p))) vals[p.id] = v;
    }
    for (const c of DEVICES[s.device].controls) {
      if (c.kind !== "pot" || !c.jack) continue;
      const g = s.gains[c.jack];
      if (g !== undefined && formatValue(g) !== formatValue(POT_DEFAULT)) vals[c.jack] = g;
    }
    return s.route !== modelOf(s.model.model).route ? { device: s.device, patch: s.model.model, route: s.route, vals } : { device: s.device, patch: s.model.model, vals };
  });
  const end = (e) => {
    const s = slotOf(e.build), dev = s.kind === "device" ? num.get(s.slot) : s.kind, n = s.kind === "device" ? 0 : modulesOf(s.kind).indexOf(s);
    return { dev, ...(n > 0 ? { n } : {}), jack: e.jack, ...(stereo(roleOf(e)) ? { ch: e.ch } : {}) };
  };
  return { devices, players: modulesOf("player").map((s) => ({ source: s.source, db: s.db || 0 })), speaker: modulesOf("speaker").length > 0,
    lfos: modulesOf("lfo").map((s) => ({ shape: s.shape, hz: s.hz })),
    cables: rack.cables.filter((k) => slotOf(k.from.build) && slotOf(k.to.build)).map((k) => ({ from: end(k.from), to: end(k.to), color: k.color })) };
}

/** Write the row into the hash: now, or within LINK_MS (a knob being turned writes a few times a second). */
function hash(now = true) {
  if (!rack.linked) return;
  if (link.timer) { if (!now) return; clearTimeout(link.timer); link.timer = 0; }
  const wait = now ? 0 : Math.max(0, link.last + LINK_MS - Date.now());
  if (!wait) { writeHash(); return; }
  link.timer = setTimeout(() => { link.timer = 0; writeHash(); }, wait);
}

function writeHash() {
  link.last = Date.now();
  link.text = formatRack(rowState(), DEVICES);
  if (location.hash.slice(1) !== link.text) history.replaceState(null, "", "#" + link.text);
}

/** The checks' options for this page (rack-state.js validate): the row's limit (two on a narrow screen, D154), the
 * palette, the devices the page offers. */
function checkOpts() {
  return { max: window.matchMedia(NARROW).matches ? NARROW_MAX : MAX_DEVICES, colors: PALETTE.length, offered: rack.data.devices };
}

/**
 * Build the row from a link (D161): parsed and checked by rack-state.js (what the page cannot use is left out with
 * a note), then built as a file is (buildRow). Returns the notes.
 */
function readLink(text) {
  const p = parseRack(text, { colors: PALETTE.length });
  const first = DEVICE_ORDER.find((d) => rack.data.devices.includes(d)) || rack.data.devices[0];
  const v = validate(p.state, DEVICES, rack.data.models, { ...checkOpts(), fallback: { device: first, patch: rack.data.models[0].model } });
  return buildRow(v.state, [...p.notes, ...v.notes]);
}

/**
 * Build the row from a checked state (validate's: a link's, an imported file's or an example's; D161, D167): each
 * device through the CPU estimate as an Add is (D156: a device it refuses is left out with its cables and the
 * message), then the cables through the page's own rules (D145). Replaces the row: the old slots are unloaded;
 * while playing, the new ones are loaded. Returns `notes` with what this left out.
 */
function buildRow(st, notes) {
  const narrow = window.matchMedia(NARROW).matches;
  if (narrow && notes.some((n) => /at most \d+ devices/.test(n))) notes.push(`a narrow screen holds ${NARROW_MAX} devices (the panels stack under 860 px)`);
  for (const s of rack.row) {
    s.removed = true;
    if (s.legend) s.legend.remove();
    post({ type: "unload", id: ++rack.msgId, slot: s.slot });
  }
  rack.row = [];
  rack.cables = [];
  const slots = [];
  for (const x of st.players || []) { const p = newModule("player"); p.db = x.db || 0; p.source = x.source || "bass"; rack.row.push(p); }
  for (const x of st.lfos || []) { const l = newModule("lfo"); l.shape = x.shape; l.hz = x.hz; rack.row.push(l); }
  for (const d of st.devices) {
    const m = modelOf(d.patch), route = d.route || m.route;
    const no = refusal(rack.row, null, { model: m.model, route });
    if (no) { notes.push(`${no}: the ${DEVICES[d.device].title} playing ${m.model} is left out with its cables`); slots.push(null); continue; }
    const s = newDevice(d.device, m.model, route);
    for (const [k, x] of Object.entries(d.vals || {})) {
      const q = s.model.parameters.find((y) => y.id === k);
      if (q) s.values[q.pid] = x; else s.gains[k] = x;
    }
    rack.row.push(s);
    slots.push(s);
  }
  if (st.speaker) rack.row.push(newModule("speaker"));
  const slotFor = (e) => (typeof e.dev === "number" ? slots[e.dev] : modulesOf(e.dev)[e.n || 0]) || null;
  let next = 0;
  for (const k of st.cables) {
    const a = slotFor(k.from), b = slotFor(k.to);
    if (!a || !b) continue;
    const from = { build: a.slot, jack: k.from.jack, ...(k.from.ch !== undefined ? { ch: k.from.ch } : {}) };
    const to = { build: b.slot, jack: k.to.jack, ...(k.to.ch !== undefined ? { ch: k.to.ch } : {}) };
    const c = cableBetween(from, to);
    if (c.why) { notes.push(`cable ${cableText({ from, to })}: ${c.why}: left out`); continue; }
    rack.cables.push({ from: c.from, to: c.to, color: k.color, uid: ++rack.uid });
    next = k.color + 1;
  }
  rack.nextColor = next;
  const d0 = devicesIn()[0];
  rack.focus = d0 ? d0.slot : null;
  rack.linked = true;
  // the Examples menu shows the example this row was opened from, else "Choose..." (D173)
  if ($("examples")) $("examples").value = rack.opening ?? "";
  rowChanged();
  if (rack.node) for (const s of rack.row) load(s);
  return notes;
}

/** Read a link and say what was left out (the notice, #rackNote). */
function openLink(text) {
  const notes = readLink(text);
  announce(notes.length ? `This link: ${notes.join("; ")}.` : "");
}

/** The link changed in the address bar (or by a script): build its row. */
function hashChanged() {
  if (location.hash.slice(1) === link.text) return;
  if (link.timer) { clearTimeout(link.timer); link.timer = 0; }
  openLink(location.hash);
}

/** The copy link button: the row's link to the clipboard, said in the notice. */
async function copyLink() {
  hash(true);
  const n = devicesIn().length, c = rack.cables.length;
  const what = `${n} device${n === 1 ? "" : "s"}, ${c} cable${c === 1 ? "" : "s"}`;
  try {
    if (!navigator.clipboard) throw new Error("no clipboard here");
    await navigator.clipboard.writeText(location.href);
    announce(`Link copied: ${what}.`);
  } catch (err) {
    announce(`Could not copy the link (${err.message || err}): copy it from the address bar (${what}).`);
  }
}

// ---------------------------------------------------------------- the file: export, import, examples (D166-D168)
//
// The row as a JSON file (rack-state.js toFile, fromFile; docs/patching-multi.md, JSON export and import): Export
// writes it as a download (no server), Import and a file dropped on the row read one, the Examples menu fetches
// one from examples/ (relative, so it works on GitHub Pages). A file is read as a link is (the same validate, the
// same buildRow), replaces the row and writes the hash as any change does; a file that is refused (too long, not
// JSON, another format, a later version) leaves the row as it is, and the notice says why.

/** The row's file: {name, text}; the name `<first model>-rack.json`. */
function exportFile() {
  const d0 = devicesIn()[0];
  return { name: `${d0 ? d0.model.model : "empty"}-rack.json`, text: fileText(rowState()) };
}

/** The Export button: the row's file as a Blob download (a test may set rack.exportSink to take it instead). */
function exportRow() {
  const f = exportFile(), n = devicesIn().length, c = rack.cables.length;
  rack.lastExport = f;
  if (rack.exportSink) rack.exportSink(f.name, f.text);
  else {
    const url = URL.createObjectURL(new Blob([f.text], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = f.name; a.hidden = true;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  announce(`Exported ${f.name}: ${n} device${n === 1 ? "" : "s"}, ${c} cable${c === 1 ? "" : "s"}.`);
}

/**
 * A file's text read into the row: `what` names it in the notice ("the file x.json", "the example ..."). Returns
 * {error, notes}: an error leaves the row as it was.
 */
function importText(text, what, said = "") {
  const r = fromFile(text, DEVICES, rack.data.models, checkOpts());
  if (r.error) { announce(`Could not open ${what}: ${r.error}. The row is kept.`); return { error: r.error, notes: [] }; }
  if (link.timer) { clearTimeout(link.timer); link.timer = 0; }
  const notes = buildRow(r.state, r.notes);
  announce(`${said}${notes.length ? `${said ? " " : ""}Opened ${what}: ${notes.join("; ")}.` : said ? "" : `Opened ${what}.`}`);
  return { error: null, notes };
}

/** A File (the picker's or a drop's): refused unread when it is over the limit, else read as text and imported. */
async function importFile(f) {
  if (!f) return null;
  const what = `the file ${f.name}`;
  if (f.size > FILE_MAX) {
    const error = `the file is ${Math.ceil(f.size / 1024)} KiB, over the ${FILE_MAX / 1024} KiB a rack file may have`;
    announce(`Could not open ${what}: ${error}. The row is kept.`);
    return { error, notes: [] };
  }
  let text;
  try { text = await f.text(); } catch (err) { announce(`Could not read ${what} (${err.message || err}). The row is kept.`); return { error: String(err), notes: [] }; }
  return importText(text, what);
}

/** The examples' list (examples/index.json, [{file, title, description}]); the menu stays hidden without one. */
const EXAMPLE_FILE = /^[A-Za-z0-9_-]+\.json$/;
// the example a rack page opens with no link (D173)
const DEFAULT_EXAMPLE = "spline-lfo-ladder.json";
async function fetchExamples() {
  let list = [];
  try {
    const r = await fetch("examples/index.json", { cache: "no-cache" });
    if (r.ok) list = await r.json();
  } catch (err) { list = []; }
  rack.examples = (Array.isArray(list) ? list : []).filter((e) => e && typeof e.file === "string" && EXAMPLE_FILE.test(e.file) && typeof e.title === "string" && e.title);
  const sel = $("examples");
  for (const [i, e] of rack.examples.entries()) {
    const o = document.createElement("option");
    o.value = String(i);
    o.textContent = e.title;
    if (e.description) o.title = e.description;
    sel.append(o);
  }
  $("examplesBox").hidden = !rack.examples.length;
}

/** Open example `i` of the list, through the import's path; the notice gives its description. */
async function openExample(i) {
  const e = rack.examples && rack.examples[i];
  if (!e) return null;
  const what = `the example "${e.title}"`;
  let text;
  try {
    const r = await fetch(`examples/${e.file}`, { cache: "no-cache" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    text = await r.text();
  } catch (err) { announce(`Could not fetch ${what} (${err.message || err}). The row is kept.`); return { error: String(err), notes: [] }; }
  rack.opening = String(i);
  try {
    return importText(text, what, `${e.title}${e.description ? `: ${e.description}` : ""}${/[.!?]$/.test(e.description || e.title) ? "" : "."}`);
  } finally { rack.opening = null; }
}

// ---------------------------------------------------------------- start

async function main() {
  if (location.protocol === "file:") {
    status("This page must be served over http (the AudioWorklet and the patches are fetched): run `python3 -m http.server --bind 127.0.0.1 8770` in web/ and open http://127.0.0.1:8770/rack.html.", true);
  }
  rack.data = await (await fetch("data/models.json")).json();
  // the CPU cost table, once, for the estimate before a load (D156); a link's devices go through it (D161), so the
  // page waits for it (a small local file; nothing known never blocks)
  rack.cpu = cpu;
  await fetchCosts();
  if (cpu.problem) status(cpu.problem, true);
  // the row: the link's (D161); with no link, the default example (D173); else (no examples, or it fails) a new
  // rack (D141), which is the link of no hash: the player, one device (the patch page's first, the Witch, on the
  // first model) and the speaker, patched player -> device -> speaker
  rack.examplesReady = fetchExamples();
  let opened = null;
  if (!location.hash.slice(1)) {
    await rack.examplesReady;
    const i = rack.examples.findIndex((e) => e.file === DEFAULT_EXAMPLE);
    if (i >= 0) opened = await openExample(i);
  }
  if (!opened || opened.error) openLink(location.hash);
  $("play").onclick = () => (rack.playing ? stop() : start());
  $("addDevice").onclick = () => openAddMenu($("addMenu").hidden);
  // the Add menu closes on a press outside it
  document.addEventListener("pointerdown", (e) => { if (!$("addMenu").hidden && !e.target.closest(".add-box")) openAddMenu(false); });
  $("file").onchange = () => {
    const f = $("file").files[0];
    if (!f) return;
    rack.fileEl = rack.fileEl || new Audio();
    rack.fileEl.src = URL.createObjectURL(f);
    const s = rack.filePlayer && !rack.filePlayer.removed ? rack.filePlayer : modulesOf("player")[0];
    if (!s) return;
    const sel = s.col && s.col.querySelector('[data-act="source"]');
    if (sel) sel.value = "file";
    setSource(s, "file");
  };
  let pending = 0;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(pending);
    // a change between side by side and stacked redraws the row (the Add column says why it adds no more); else
    // the row is laid out again at the new width
    pending = requestAnimationFrame(() => { if (window.matchMedia(NARROW).matches !== rack.narrow) drawRow(); else layoutRow(); });
  });
  $("copyLink").onclick = () => copyLink();
  window.addEventListener("hashchange", hashChanged);
  // the file: Export, Import (a picker), a file dropped on the row, the Examples menu (D166-D168)
  $("exportRack").onclick = () => exportRow();
  $("importRack").onclick = () => { $("rackFile").value = ""; $("rackFile").click(); };
  $("rackFile").onchange = () => { const f = $("rackFile").files[0]; if (f) rack.importing = importFile(f); };
  const view = $("rack").parentElement;
  const files = (e) => e.dataTransfer && [...e.dataTransfer.types].includes("Files");
  view.addEventListener("dragover", (e) => { if (!files(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; view.classList.add("drop"); });
  view.addEventListener("dragleave", (e) => { if (!view.contains(e.relatedTarget)) view.classList.remove("drop"); });
  view.addEventListener("drop", (e) => {
    if (!files(e)) return;
    e.preventDefault();
    view.classList.remove("drop");
    rack.importing = importFile(e.dataTransfer.files[0]);
  });
  $("examples").onchange = () => {
    const i = $("examples").value;
    if (i !== "") rack.importing = openExample(+i);
  };

  // for tests and the console
  rack.api = { addDevice, addModule, layoutRow, jackAt, jackPos, removeSlot: (slot) => removeSlot(slotOf(slot)), moveSlot: (slot, dir) => moveSlot(slotOf(slot), dir),
    setFocus: (slot) => setFocus(slotOf(slot)), slotName: (slot) => slotName(slotOf(slot)), cableText,
    setCables: (list) => { rack.cables = []; for (const c of list) addCable(c, false); cablesChanged(null); },
    openLink, rowState, exportFile, importText, openExample, setParam: (slot, pid, v) => { const s = slotOf(slot); setParam(s, s.model.parameters.find((p) => p.pid === pid), v); } };
  window.owlRack = rack;
}

main().catch((err) => status(`could not start the page: ${err.message || err}`, true));
