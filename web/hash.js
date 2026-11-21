// owl-gen-patches web page (DEL6): the link in the URL hash, its syntax (graphical patching, phase 1;
// docs/patching.md section 3, Saving in the URL hash; docs/decisions.md D107, D122-D125).
// GPLv3, owl-gen-patches (see ../LICENSE, ../ATTRIBUTIONS.md).
//
//   #v=2&device=Lich&patch=offset-spline-random&route=gen&cables=cv1o-cvAi.2,go-g1i.0&vals=A:0.42,cvAi:0.5
//
// - v: the version; a hash without it is version 1 (device, patch and route only: the page's links before cables);
// - device, patch: the device and the model; route: only when it is not the model's chosen one;
// - cables: output jack - input jack . colour, comma-separated, by the jacks' stable ids (web/devices.js) and an
//   index into the page's palette;
// - vals: the controls' positions, 0..1, those that differ from the default: a parameter by its OwlProgram id
//   ("A", "AA"), an attenuator by its jack's id ("cvAi").
//
// Only the syntax is here, so that node can test it (scripts/test-hash.mjs): what the ids mean (a device, a model,
// a jack, a parameter) is checked by the page (app.js), which drops what it cannot use with a notice. Several
// devices (patching phase 2) will add `rack=Genius:ufo,Lich:offset-spline-random:gen` in place of device and patch,
// with each cable end and value prefixed by its device's slot (`1.cv1o-0.cvAi.3`, `vals=0.A:0.42`); this version
// refuses those forms with a notice rather than guessing.

export const VERSION = 2;
const ID = "[A-Za-z0-9_]+";
const CABLE = new RegExp(`^(${ID})-(${ID})(?:\\.([0-9]+))?$`);
const VAL = new RegExp(`^(${ID}):(.*)$`);
const NAME = /^[A-Za-z0-9_.-]+$/;

/** A control's position for the link: at most three decimals, no trailing zeros ("0.42", "1", "0"). */
export function formatValue(v) {
  const r = Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
  return r === 0 ? "0" : String(r);
}

/**
 * The hash (without "#") of {device, patch, route?, cables: [{from, to, color}], vals: [[key, value]]}, in this
 * order of keys; empty cables and vals are left out.
 */
export function formatHash({ device, patch, route = null, cables = [], vals = [] }) {
  const parts = [`v=${VERSION}`, `device=${encodeURIComponent(device)}`, `patch=${encodeURIComponent(patch)}`];
  if (route) parts.push(`route=${encodeURIComponent(route)}`);
  if (cables.length) parts.push(`cables=${cables.map((k) => `${k.from}-${k.to}.${k.color}`).join(",")}`);
  if (vals.length) parts.push(`vals=${vals.map(([k, v]) => `${k}:${formatValue(v)}`).join(",")}`);
  return parts.join("&");
}

/**
 * The hash's parts: {version, device, patch, route, cables: [{from, to, color}], vals: [[key, value]], notes}.
 * Absent parts are null (cables and vals: empty); what cannot be read is left out, with a note (a short
 * sentence) in `notes`, never an exception. `colors`: the palette's length (a colour outside it is null, noted).
 */
export function parseHash(text, { colors = 7 } = {}) {
  const out = { version: 1, device: null, patch: null, route: null, cables: [], vals: [], notes: [] };
  const note = (s) => out.notes.push(s);
  const fields = new Map();
  const body = String(text || "").replace(/^#/, "");
  for (const part of body ? body.split("&") : []) {
    if (!part) continue;
    const i = part.indexOf("=");
    const dec = (s) => { try { return decodeURIComponent(s.replace(/\+/g, " ")); } catch (e) { return null; } };
    const k = dec(i < 0 ? part : part.slice(0, i)), v = i < 0 ? "" : dec(part.slice(i + 1));
    if (k === null || v === null) { note(`"${part}" is not readable`); continue; }
    if (fields.has(k)) { note(`${k} is given twice: the first is used`); continue; }
    fields.set(k, v);
  }
  if (fields.has("v")) {
    const v = fields.get("v");
    if (v === String(VERSION)) out.version = VERSION;
    else { out.version = null; note(`link version "${v}" is not known here (this page writes version ${VERSION}): only its device, patch and route are read`); }
  }
  for (const k of ["device", "patch", "route"]) {
    if (!fields.has(k)) continue;
    const v = fields.get(k);
    if (NAME.test(v)) out[k] = v; else note(`${k} "${v}" is not a name`);
  }
  for (const k of fields.keys()) {
    if (["v", "device", "patch", "route", "cables", "vals"].includes(k)) continue;
    note(k === "rack" ? "several devices (rack) are not on this page yet: only one device is read" : `"${k}" is not part of a link`);
  }
  const listed = (k) => (fields.get(k) || "").split(",").filter(Boolean);
  if (out.version !== VERSION) {
    for (const k of ["cables", "vals"]) if (fields.has(k)) note(`${k} need v=${VERSION}: left out`);
    return out;
  }
  for (const c of listed("cables")) {
    const m = CABLE.exec(c);
    if (!m) { note(`cable "${c}" is not jack-jack.colour${c.includes(".") && /^\d+\./.test(c) ? " (cables between devices are not on this page yet)" : ""}`); continue; }
    let color = m[3] === undefined ? null : +m[3];
    if (color !== null && !(color < colors)) { note(`cable "${c}": colour ${color} is not one of the ${colors}: the next one is used`); color = null; }
    out.cables.push({ from: m[1], to: m[2], color });
  }
  const seen = new Set();
  for (const s of listed("vals")) {
    const m = VAL.exec(s);
    if (!m) { note(`value "${s}" is not control:0..1`); continue; }
    const v = m[2].trim() === "" ? NaN : Number(m[2]);
    if (!(Number.isFinite(v) && v >= 0 && v <= 1)) { note(`value "${s}" is not between 0 and 1`); continue; }
    if (seen.has(m[1])) { note(`${m[1]} is given twice: the first is used`); continue; }
    seen.add(m[1]);
    out.vals.push([m[1], v]);
  }
  return out;
}
