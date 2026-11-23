// owl-gen-patches web page (DEL6): choose a device and a patch, and play the patch on a drawing of the device.
// GPLv3, owl-gen-patches (see ../LICENSE, ../ATTRIBUTIONS.md).
//
// Data: data/models.json (scripts/web-data.py). Audio: the OwlProgram web build of each patch (patches/*.js),
// run in an AudioWorklet (owl-worklet.js) at 48 kHz in blocks of 128.
import { DEVICES, renderDevice, format, positionOf, focusOn, keyOf } from "./devices.js";
import { byId, idName, paramName } from "./names.js";
import { formatHash, formatValue, parseHash } from "./hash.js";

const $ = (id) => document.getElementById(id);
// the device menu's order (issue bde5fcd9); the first is the device a page without one in its link shows
const DEVICE_ORDER = ["Witch", "Modular", "Lich", "Genius", "Magus"];
const state = {
  // buttons: what the build reports (its button state, read with the meter); held: the presses on the page
  data: null, model: null, device: DEVICE_ORDER[0], route: null, values: {}, buttons: 0, held: 0, outValues: {},
  ctx: null, node: null, loaded: null, playing: false, loadId: 0, panel: null, source: "bass",
  inputNode: null, mic: null, fileEl: null, fileNode: null,
  // the rack (graphical patching, phase 1; owl-worklet.js): the cables, [{from: {build, jack}, to: {build, jack}}]
  // by the jacks' ids (web/devices.js), the attenuator pots' gains ({"<build>:<jack>": 0..1}), and the worklet's
  // answer to the last list ({cables, dropped})
  cables: [], gains: {}, cablesAnswer: null,
};

function modelOf(id) { return state.data.models.find((m) => m.model === id) || state.data.models[0]; }

// The model as one route plays it: each parameter with that route's own range and default (`routes` in the
// data). The Gen route maps its 0..1 parameter over the gen~ export's range and starts at the export's value,
// which can differ from the Faust port's.
function routeView(model, route) {
  return { ...model, parameters: model.parameters.map((p) => ({ ...p, ...((p.routes || {})[route] || {}) })) };
}

// Show `id` played by `route`, with that route's defaults.
function choose(id, route) {
  const m = modelOf(id);
  state.route = route === "faust" || route === "gen" ? route : m.route;
  state.model = routeView(m, state.route);
  state.values = defaults(state.model);
}

function defaults(model) {
  const v = {};
  for (const p of model.parameters) v[p.pid] = defaultOf(p);
  return v;
}

const clamp = (v) => Math.min(1, Math.max(0, v));
const defaultOf = (p) => clamp(positionOf(p, p.init));

// ---------------------------------------------------------------- the menus

function fillMenus() {
  const dev = $("device"), pat = $("patch");
  dev.textContent = ""; pat.textContent = "";
  // the names only, in DEVICE_ORDER (then any other the data has); the platform is in the note under the drawing
  const order = [...DEVICE_ORDER, ...state.data.devices.filter((d) => !DEVICE_ORDER.includes(d))].filter((d) => state.data.devices.includes(d));
  if (!order.includes(state.device)) state.device = order[0];
  for (const d of order) dev.add(new Option(DEVICES[d].title, d));
  for (const m of state.data.models) pat.add(new Option(m.model, m.model));
  readHash(location.hash, true);
  dev.onchange = () => { state.device = dev.value; draw(); };
  pat.onchange = () => { choose(pat.value); draw(); load(); };
  // a route switch loads the other build, with its own defaults (as loading it on the device would)
  for (const r of document.querySelectorAll("input[name=route]")) {
    r.onchange = () => { if (r.checked) { choose(state.model.model, r.value); draw(); load(); } };
  }
  $("source").onchange = () => setSource($("source").value);
  $("master").oninput = () => {
    $("masterVal").textContent = `${(+$("master").value).toFixed(1)} dB`;
    post({ type: "gain", db: +$("master").value });
  };
  $("master").ondblclick = () => { $("master").value = -6; $("master").oninput(); };
  $("play").onclick = () => (state.playing ? stop() : start());
  $("file").onchange = () => {
    const f = $("file").files[0];
    if (!f) return;
    state.fileEl.src = URL.createObjectURL(f);
    $("source").value = "file";
    setSource("file");
  };
}

// ---------------------------------------------------------------- the link (the URL hash, web/hash.js)
//
// v=2 (D107, D122-D125): the device, the patch, the route when it is not the chosen one, the cables and the
// controls' positions that differ from their defaults. Written back with replaceState (no history entry) on every
// change, at most every LINK_MS (browsers throttle replaceState: Safari refuses more than 100 in 30 s); read on load
// and on hashchange. A hash without v (the links before cables) reads its device, patch and route as before.

const LINK_MS = 350;
const link = { timer: 0, last: 0, text: null };

/** The controls' positions for the link: the parameters (by OwlProgram id) and then this device's attenuators (by
 * their jack's id), those whose position differs from the default (as the link rounds them). */
function linkVals() {
  const vals = [];
  for (const p of byId(state.model.parameters, (q) => q.id)) {
    const v = state.values[p.pid];
    if (v !== undefined && formatValue(v) !== formatValue(defaultOf(p))) vals.push([p.id, v]);
  }
  for (const c of DEVICES[state.device].controls) {
    if (c.kind !== "pot" || !c.jack) continue;
    const g = state.gains[`0:${c.jack}`];
    if (g !== undefined && formatValue(g) !== "1") vals.push([c.jack, g]);
  }
  return vals;
}

function linkText() {
  return formatHash({ device: state.device, patch: state.model.model, route: state.route !== state.model.route ? state.route : null,
    cables: state.cables.map((k) => ({ from: k.from.jack, to: k.to.jack, color: k.color })), vals: linkVals() });
}

/** Write the page's state into the hash: now, or within LINK_MS (a knob being turned writes a few times a second). */
function hash(now = true) {
  if (!state.model) return;
  if (link.timer) { if (!now) return; clearTimeout(link.timer); link.timer = 0; }
  const wait = now ? 0 : Math.max(0, link.last + LINK_MS - Date.now());
  if (!wait) { writeHash(); return; }
  link.timer = setTimeout(() => { link.timer = 0; writeHash(); }, wait);
}

function writeHash() {
  link.last = Date.now();
  link.text = linkText();
  if (location.hash.slice(1) !== link.text) history.replaceState(null, "", "#" + link.text);
}

/**
 * Read a link into the page's state (before a draw): the device, the model and route with their defaults, then
 * the link's values, attenuators and cables. What the page cannot use (an unknown device, model, route, jack or
 * control, a cable it cannot make, a value out of 0..1) is left out with a notice (#linkNote), never an error.
 * `first`: the page's first link (a missing patch is the first model, not the one shown).
 */
function readHash(text, first = false) {
  const h = parseHash(text, { colors: PALETTE.length }), notes = [...h.notes];
  if (h.device) {
    if (DEVICES[h.device] && state.data.devices.includes(h.device)) state.device = h.device;
    else notes.push(`no device "${h.device}": the ${state.device} is shown`);
  }
  let model = first ? state.data.models[0].model : state.model.model;
  if (h.patch) {
    if (state.data.models.some((m) => m.model === h.patch)) model = h.patch;
    else notes.push(`no patch "${h.patch}": ${model} is shown`);
  }
  const m = modelOf(model);
  let route = null;
  if (h.route) {
    if ((h.route === "faust" || h.route === "gen") && m.files[h.route]) route = h.route;
    else notes.push(`no route "${h.route}" for ${model}: its chosen route, ${m.route === "gen" ? "Gen" : "Faust"}, plays`);
  }
  choose(model, route);
  // the controls: a parameter by its OwlProgram id, an attenuator by its jack's id
  state.gains = {};
  const pots = new Set(DEVICES[state.device].controls.filter((c) => c.kind === "pot" && c.jack).map((c) => c.jack));
  for (const [key, v] of h.vals) {
    const p = state.model.parameters.find((q) => q.id === key);
    if (p) state.values[p.pid] = v;
    else if (pots.has(key)) state.gains[`0:${key}`] = v;
    else notes.push(`${model} on the ${state.device} has no control "${key}": its value is left out`);
  }
  // the cables: an end given input first is turned round; those this device and model cannot make are dropped
  const roles = jackRoles();
  state.cables = h.cables.map((k) => {
    const [from, to] = roles[k.from] && roles[k.to] && roles[k.from].dir === "in" && roles[k.to].dir === "out" ? [k.to, k.from] : [k.from, k.to];
    return { from: { build: 0, jack: from }, to: { build: 0, jack: to }, color: k.color };
  });
  // a cable without a colour (or with one outside the palette) gets the one after the cable before it
  let next = 0;
  for (const k of state.cables) { if (k.color === null) k.color = next % PALETTE.length; next = k.color + 1; }
  cab.nextColor = next;
  notes.push(...validateCables(false));
  $("device").value = state.device;
  $("patch").value = state.model.model;
  linkNote(notes.length ? `This link: ${notes.join("; ")}.` : "", notes.length > 0);
}

function linkNote(text, bad = false) {
  const n = $("linkNote");
  // a live region stays in the page (hidden only by being empty, style.css), so that a screen reader says it
  n.textContent = text;
  n.classList.toggle("warn", bad);
}

/** The link changed in the address bar (or by a script): show it, loading the build if the patch or route changed. */
function hashChanged() {
  if (location.hash.slice(1) === link.text) return;
  if (link.timer) { clearTimeout(link.timer); link.timer = 0; }
  const before = { model: state.model.model, route: state.route };
  readHash(location.hash);
  draw();
  if (before.model !== state.model.model || before.route !== state.route) load();
  else for (const p of state.model.parameters) post({ type: "param", pid: p.pid, value: state.values[p.pid] });
}

/** The copy link button: the page's link to the clipboard, said in #linkNote (aria-live). */
async function copyLink() {
  hash(true);
  const n = state.cables.length, v = linkVals().length;
  const what = `the ${state.device} playing ${state.model.model}, ${n} cable${n === 1 ? "" : "s"} and ${v} value${v === 1 ? "" : "s"} set`;
  try {
    if (!navigator.clipboard) throw new Error("no clipboard here");
    await navigator.clipboard.writeText(location.href);
    linkNote(`Link copied: ${what}.`);
  } catch (err) {
    linkNote(`Could not copy the link (${err.message || err}): copy it from the address bar (${what}).`, true);
  }
}

// ---------------------------------------------------------------- the view

function draw() {
  const m = state.model, d = DEVICES[state.device];
  // the device or the model changed: the cables this one cannot keep go (with a notice), and the worklet
  // resolves the others on the new jacks; the link follows
  validateCables();
  sendCables();
  hash();
  $("modelName").textContent = m.model;
  $("modelDesc").textContent = m.description || "";
  for (const r of document.querySelectorAll("input[name=route]")) {
    r.checked = r.value === state.route;
    r.parentElement.querySelector(".chosen").textContent = r.value === m.route && m.route_chosen ? " (chosen)" : "";
  }
  $("deviceNote").textContent = `${d.title}, ${d.platform}: ${d.note}`;
  state.panel = renderDevice($("panel"), state.device, m, {
    values: () => state.values,
    // the outputs' values, from the build with the meter ({pid: 0..1}; the gates are in the button state)
    outs: () => state.outValues,
    set: (p, v) => setParam(p, v),
    button: (ids, down) => press(ids, down),
    touched: () => update(),
    // pointing at a mapped control (or its legend row) highlights its parameter's row here, and back (issue 818e719a)
    // (the key: "p<pid>" a parameter, "o<index>" an output; it follows an encoder's selection as it changes)
    hover: (key) => { for (const tr of [...$("mapping").children, ...$("outputs").children]) tr.classList.toggle("hl", key !== null && tr.dataset.hkey === key); },
  });
  // the jacks become patch points, and the cables are drawn over the new panel
  attachJacks();
  // the mapping table: every parameter, its id and its control on this device (docs/mappings.md), in the order
  // of the OwlProgram ids (A..H, AA..AH, BA..BH, ...; web/names.js, issue 2470592c)
  const tb = $("mapping");
  tb.textContent = "";
  const map = m.devices[state.device];
  for (const p of byId(m.parameters, (q) => q.id)) {
    const c = map[p.name];
    const tr = document.createElement("tr");
    if (c.kind === "none") tr.className = "none";
    const cells = [p.name, paramName(p.id), c.text, ""];
    for (const s of cells) { const td = document.createElement("td"); td.textContent = s; tr.appendChild(td); }
    tr.lastChild.className = "val";
    valueControl(tr.lastChild, p);
    tr.title = p.does || "";
    tr.dataset.pid = p.pid;
    tr.dataset.hkey = `p${p.pid}`;
    tr.onpointerenter = () => { tr.classList.add("hl"); state.panel.highlight(tr.dataset.hkey); };
    tr.onpointerleave = () => { tr.classList.remove("hl"); state.panel.highlight(null); };
    tb.appendChild(tr);
  }
  const off = m.parameters.filter((p) => map[p.name].kind === "none");
  $("offNote").textContent = off.length
    ? `Not on the ${state.device}: ${off.map((p) => `${p.name} (stays at ${format(p, defaultOf(p))})`).join(", ")}. On the device they keep their default; here the table's Value sets them too.`
    : `Every parameter has a control on the ${state.device}.`;
  // menus this route does not quantize (data: `unquantized`, from scripts/web-data.py): as on the device
  const uq = m.parameters.filter((p) => (p.unquantized || []).includes(state.route));
  $("routeNote").hidden = !uq.length;
  $("routeNote").textContent = uq.length
    ? `On the ${state.route === "gen" ? "Gen" : "Faust"} route, the menu${uq.length > 1 ? "s" : ""} ${uq.map((p) => p.name).join(" and ")} ${uq.length > 1 ? "are" : "is"} not quantized, as on a device: OwlProgram maps the knob linearly and the patch compares the value with whole numbers, so most positions select the wrong entry (marked * in the table; docs/decisions.md D26, issue 0b92aa72). The other route quantizes ${uq.length > 1 ? "them" : "it"}.`
    : "";
  for (const tr of tb.children) {
    if (uq.some((p) => p.pid === +tr.dataset.pid)) { tr.classList.add("unquantized"); tr.title = `${tr.title} (not quantized on this route)`.trim(); }
  }
  drawButtons();
  drawOutputs();
  update();
}

// the device buttons a model reads (data: `buttons`, issue a13e3dbd): the control that sets each on this device;
// the drawing's buttons press the same OwlProgram buttons, so they drive the model's triggers here too
function drawButtons() {
  const bs = state.model.buttons || [];
  $("buttonsBox").hidden = !bs.length;
  const tb = $("buttons");
  // a press held when the view is redrawn is let go (its button is gone)
  if (state.held) press(BITS.filter((n) => state.held & (1 << n)), false);
  tb.textContent = "";
  for (const b of byId(bs, (x) => x.id)) {
    const ctl = b.devices[state.device];
    const tr = document.createElement("tr");
    if (ctl.startsWith("none")) tr.className = "none";
    for (const s of [b.name, idName(b.id), ctl, ""]) { const td = document.createElement("td"); td.textContent = s; tr.appendChild(td); }
    tr.lastChild.className = "val";
    tr.dataset.index = bs.indexOf(b);
    holdButton(tr.lastChild, b);
    tb.appendChild(tr);
  }
  // what a press does follows the button's kind (data: `buttons[].kind`, docs/decisions.md D88)
  const here = bs.filter((b) => !b.devices[state.device].startsWith("none"));
  const and = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0]);
  const list = and(bs.map((b) => `${b.name} ${DOES[b.kind] || "acts"}`));
  const away = bs.filter((b) => !here.includes(b)).map((b) => b.name);
  $("buttonsNote").textContent = !bs.length ? ""
    : `Hold a button's State in the table${here.length ? ", or press it on the drawing," : ""} to press it in the patch: ${list}. `
      + (!here.length ? `The ${state.device} has no buttons for them: the table says what the model reads instead.`
        : `On the device, the control in the table presses it, read once per block${away.length ? `; ${and(away)} ${away.length > 1 ? "are" : "is"} not on the ${state.device}, the table presses ${away.length > 1 ? "them" : "it"} anyway` : ""}.`);
  updateButtons();
}

// what a press of each kind of button does (data: `buttons[].kind`, docs/decisions.md D88)
const DOES = { trigger: "fires the patch", reset: "restarts the LFO's phase", stop: "ends the burst" };
// the OwlProgram button numbers: PUSHBUTTON 1, GREEN_BUTTON 2, RED_BUTTON 3, BUTTON_A..H 4..11
const BITS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

// a press on the page, from the drawing or the buttons table: the build gets it, and the drawing and the table
// show it at once, also before the audio runs (the build's own button state follows with the meter)
function press(ids, down) {
  if (state.panel && down) state.panel.leave();
  for (const id of ids) state.held = down ? state.held | (1 << id) : state.held & ~(1 << id);
  post({ type: "button", ids, value: down });
  update();
  updateButtons();
}

// a button's State cell: a button held while pressed, by the pointer or Space / Enter, that presses the model's
// button in the patch whether or not this device has it (issue 2470592c). The first button presses PUSHBUTTON
// with BUTTON_A, as the first button of every device does (web/devices.js), the others their own.
function holdButton(td, b) {
  const ids = b.button === 4 ? [1, 4] : [b.button];
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "hold";
  btn.setAttribute("aria-pressed", "false");
  btn.setAttribute("aria-label", `${b.name}: hold to press`);
  btn.title = `Hold to press ${b.name} (${idName(b.id)}): it ${DOES[b.kind] || "acts"}. Pointer, Space or Enter.`;
  let held = false;
  const down = (e) => { e.preventDefault(); btn.focus(); if (held) return; held = true; press(ids, true); };
  const up = () => { if (!held) return; held = false; press(ids, false); };
  btn.addEventListener("pointerdown", (e) => { try { btn.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ } down(e); });
  btn.addEventListener("pointerup", up);
  btn.addEventListener("pointercancel", up);
  btn.addEventListener("lostpointercapture", up);
  btn.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") down(e); });
  btn.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); up(); } });
  btn.addEventListener("blur", up);
  btn.addEventListener("click", (e) => e.preventDefault());
  td.textContent = "";
  td.appendChild(btn);
}

// a Value cell: an up-down control as the panel's knobs are (issue 2470592c), for every parameter, mapped or
// not: drag up and down, the mouse wheel or the arrow keys (shift: fine) move its position 0..1, which the
// parameter's range and taper map (valueOf); double-click restores the default. The drawing follows (update).
function valueControl(td, p) {
  td.classList.add("ctl");
  td.tabIndex = 0;
  td.setAttribute("role", "slider");
  td.setAttribute("aria-label", `${p.name} (${paramName(p.id)})`);
  td.setAttribute("aria-valuemin", "0");
  td.setAttribute("aria-valuemax", "1");
  td.title = `${p.name}: drag up and down, scroll or the arrow keys (shift: fine); double-click: default ${format(p, defaultOf(p))}`;
  const get = () => state.values[p.pid] ?? 0;
  const set = (v) => { const c = clamp(v); if (c !== get()) setParam(p, c); };
  let startY = 0, startV = 0, dragging = false;
  td.addEventListener("pointerdown", (e) => {
    dragging = true; startY = e.clientY; startV = get();
    try { td.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic event has no pointer to capture */ }
    td.classList.add("drag"); td.focus(); e.preventDefault();
  });
  td.addEventListener("pointermove", (e) => { if (dragging) set(startV + (startY - e.clientY) / (e.shiftKey ? 600 : 150)); });
  const end = () => { dragging = false; td.classList.remove("drag"); };
  td.addEventListener("pointerup", end);
  td.addEventListener("pointercancel", end);
  td.addEventListener("wheel", (e) => { e.preventDefault(); set(get() - Math.sign(e.deltaY) * (e.shiftKey ? 0.002 : 0.01)); }, { passive: false });
  td.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? 0.002 : 0.01;
    const to = { ArrowUp: get() + step, ArrowRight: get() + step, ArrowDown: get() - step, ArrowLeft: get() - step,
      PageUp: get() + 0.1, PageDown: get() - 0.1, Home: 0, End: 1 }[keyOf(e)];
    if (to === undefined) return;
    e.preventDefault();
    set(to);
  });
  td.addEventListener("dblclick", (e) => { e.preventDefault(); set(defaultOf(p)); });
}

function updateButtons() {
  const bs = state.model.buttons || [];
  for (const tr of $("buttons").children) {
    const b = bs[+tr.dataset.index], td = tr.lastChild, btn = td.firstChild;
    if (!b || !btn) continue;
    const on = ((state.buttons | state.held) & (1 << b.button)) !== 0;
    btn.textContent = on ? "pressed" : "press";
    btn.setAttribute("aria-pressed", String(on));
    td.classList.toggle("lit", on);
  }
}

// an adapted model's routed outputs (data: `outputs`, `audio`; docs/decisions.md D49, D54, D56): the jack each
// drives on this device and its live value from the build; they are not mixed into the audio, as on a device
function drawOutputs() {
  const m = state.model, outs = m.outputs || [];
  $("outputsBox").hidden = !outs.length;
  const tb = $("outputs");
  tb.textContent = "";
  for (const o of byId(outs, (x) => x.id)) {
    const jack = o.devices[state.device];
    const tr = document.createElement("tr");
    if (jack.startsWith("none")) tr.className = "none";
    for (const s of [o.name, idName(o.id), jack, ""]) { const td = document.createElement("td"); td.textContent = s; tr.appendChild(td); }
    tr.lastChild.className = "val";
    tr.dataset.index = outs.indexOf(o);
    // pointing at it highlights the jack, port or LED it drives on the drawing, and back (backlog dea4433a)
    tr.dataset.hkey = `o${outs.indexOf(o)}`;
    tr.onpointerenter = () => { tr.classList.add("hl"); state.panel.highlight(tr.dataset.hkey); };
    tr.onpointerleave = () => { tr.classList.remove("hl"); state.panel.highlight(null); };
    tr.title = `the port's out ${o.output}${o.button ? " as a gate" : ", 0..1"}`;
    tb.appendChild(tr);
  }
  const a = m.audio || {};
  const list = (k) => (a[k] || []).map((n) => `out ${n}`).join(" + ") || "nothing";
  $("audioNote").textContent = outs.length
    ? `Audio out L plays the port's ${list("left")}, out R its ${list("right")}. The outputs above are not in the audio: they drive the device's CV and gate jacks (and LEDs), which the drawing marks with a dashed ring and its legend lists with their values; point at a row to find its jack.`
    : "";
  updateOutputs();
}

function updateOutputs() {
  const outs = state.model.outputs || [];
  for (const tr of $("outputs").children) {
    const o = outs[+tr.dataset.index], td = tr.lastChild;
    if (!o) continue;
    const on = o.button !== undefined ? (state.buttons & (1 << o.button)) !== 0 : null;
    td.textContent = on === null ? (state.outValues[o.pid] ?? 0).toFixed(2) : on ? "on" : "off";
    td.classList.toggle("lit", on === true || (on === null && (state.outValues[o.pid] ?? 0) > 0.5));
  }
}

function update() {
  if (!state.panel) return;
  state.panel.update(state.values, state.buttons | state.held);
  updateModArcs();
  for (const tr of $("mapping").children) {
    const p = state.model.parameters.find((q) => q.pid === +tr.dataset.pid), v = state.values[p.pid] ?? 0;
    const td = tr.lastChild;
    td.textContent = format(p, v);
    td.setAttribute("aria-valuenow", v.toFixed(4));
    td.setAttribute("aria-valuetext", td.textContent);
  }
}

// a parameter set from the page (a control of the drawing, or a table's Value): another control than the Magus
// encoder R moved, so its OLED leaves the selection list for its standard page
function setParam(p, v) {
  if (state.panel) state.panel.leave(p);
  state.values[p.pid] = v;
  post({ type: "param", pid: p.pid, value: v });
  hash(false);
  update();
}

// ---------------------------------------------------------------- audio

function post(m) { if (state.node) state.node.port.postMessage(m); }

// the `cables` message: the whole list, with what the worklet needs to resolve each build's jacks (phase 1: one
// build, this device playing this model): the device's jacks and volts (web/devices.js), the model's mapping on
// it, its parameters and its outputs' jacks
function sendCables() {
  const d = DEVICES[state.device], m = state.model;
  if (!d || !m) return;
  const keys = ["id", "signal", "dir", "via", "presses", "atten", "outs"];
  const jacks = d.controls.filter((c) => c.id && c.signal)
    .map((c) => Object.fromEntries(keys.filter((k) => c[k] !== undefined).map((k) => [k, c[k]])));
  const build = { device: state.device, volts: d.volts, jacks, map: m.devices[state.device],
    params: m.parameters.map((p) => ({ name: p.name, pid: p.pid })),
    outputs: (m.outputs || []).map((o) => ({ pid: o.pid, button: o.button, at: o.devices[state.device] })) };
  post({ type: "cables", builds: [build], cables: state.cables, gains: state.gains });
}

// for tests and the console: replace the cables (a cable without a colour gets the next one), e.g.
// owlPage.setCables([{from: {build: 0, jack: "cv1o"}, to: {build: 0, jack: "cvAi"}}])
state.setCables = (cables, gains = state.gains) => {
  state.cables = cables.map((k) => ({ ...k, color: Number.isInteger(k.color) ? k.color : cab.nextColor++ % PALETTE.length }));
  state.gains = gains;
  cablesChanged(null);
};

// ---------------------------------------------------------------- the cables on the drawing
//
// Graphical patching, phase 1 (docs/patching.md section 3, The cable model, Touch and keyboard; D103-D106,
// D114-D121): one SVG layer over the panel, in its millimetres, so it scales with it. A cable joins an output and
// an input of the same signal (CV or gate, D106), whichever end it starts at; an output feeds any number of inputs
// and an input sums its cables (D105). Every change sends the whole list to the worklet (the `cables` message).

// the cables' colours, chosen in turn (D118): the Okabe-Ito palette without its black, readable for colour-blind
// users, each wire with a dark edge so that the light ones read on the light panels too
const PALETTE = [["#E69F00", "orange"], ["#56B4E9", "sky blue"], ["#009E73", "green"], ["#F0E442", "yellow"],
  ["#0072B2", "blue"], ["#D55E00", "vermilion"], ["#CC79A7", "pink"]];
// the signals phase 1 patches (D106: like to like; audio is phase 3, MIDI not planned)
const PATCHABLE = ["cv", "gate"];
const cab = {
  svg: null, roles: {}, // the drawn panel; its jacks by id: {c, id, signal, dir, name, g}
  drag: null, pick: null, // a cable being dragged ({index, fixed, origin, at, target, moved}); a jack picked up (Enter)
  hoverCable: -1, hoverJack: null, opacity: 0.85, hidden: false, nextColor: 0,
};
const SVGNS = "http://www.w3.org/2000/svg";
function svgEl(name, attrs, parent) {
  const e = document.createElementNS(SVGNS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}

/** A jack's name in the table and the announcements: "CV out 1", "CV A in", "Port 6" (devices.js `short`). */
function jackName(c) {
  if (c.short) return c.short;
  if (c.kind === "port") return `Port ${c.port}`;
  return (c.name || c.label || c.id).replace(/ \(.*\)$/, "");
}

/**
 * The jacks of this device for this model, by id: their signal, and their direction (a Magus port's from the
 * model's outputs, as the worklet resolves it, D114).
 */
function jackRoles() {
  const d = DEVICES[state.device], m = state.model, roles = {};
  const routed = new Set((m.outputs || []).map((o) => o.devices[state.device]));
  for (const c of d.controls) {
    if (!c.id || !c.signal) continue;
    const dir = c.dir === "io" && c.signal === "cv" ? ((c.outs || []).some((n) => routed.has(n)) ? "out" : "in") : c.dir;
    roles[c.id] = { c, id: c.id, signal: c.signal, dir, name: jackName(c), g: null };
  }
  return roles;
}

const patchable = (r) => !!r && PATCHABLE.includes(r.signal) && (r.dir === "in" || r.dir === "out");

/** A cable between jacks a and b (either order): {from, to} (output, input), or {why} it cannot be made. `skip`:
 * a cable not counted as already there (the one being moved). */
function cableBetween(a, b, skip = -1, roles = cab.roles) {
  const x = roles[a], y = roles[b];
  if (!x || !y) return { why: "no such jack" };
  if (a === b) return { why: "the same jack" };
  for (const r of [x, y]) if (!patchable(r)) return { why: `${r.name} is ${r.signal === "audio" ? "an audio jack (audio cables are not patched yet)" : r.signal === "midi" ? "a MIDI jack" : "not patchable"}` };
  if (x.signal !== y.signal) return { why: `${x.signal === "cv" ? "CV" : "a gate"} to ${y.signal === "cv" ? "CV" : "a gate"}: like to like only` };
  if (x.dir === y.dir) return { why: `both are ${x.dir === "in" ? "inputs" : "outputs"}${state.device === "Magus" ? " in this patch" : ""}` };
  const [from, to] = x.dir === "out" ? [a, b] : [b, a];
  if (state.cables.some((k, i) => i !== skip && k.from.jack === from && k.to.jack === to)) return { why: "they are already patched" };
  return { from, to };
}

const cableText = (k, roles = cab.roles) => `${(roles[k.from.jack] || {}).name || k.from.jack} to ${(roles[k.to.jack] || {}).name || k.to.jack} on the ${state.device}`;
const cablesAt = (id) => state.cables.map((k, i) => (k.from.jack === id || k.to.jack === id ? i : -1)).filter((i) => i >= 0);

/** Before a draw (a device or model change): keep the cables this device and model can still make, and drop the
 * others with a notice (a Magus port whose direction changes with the patch, a jack the device does not have).
 * Returns what it dropped; `say`: announce it under the cable table (a link's reading says it in its own note). */
function validateCables(say = true) {
  const roles = jackRoles(), gone = [], old = state.cables;
  // rebuilt one by one, so that a duplicate counts as already patched
  state.cables = [];
  for (const k of old) {
    const r = cableBetween(k.from.jack, k.to.jack, -1, roles);
    if (r.why || r.from !== k.from.jack) gone.push(`${cableText(k, { ...roles, ...cab.roles })} (${r.why || "its ends changed direction"})`);
    else state.cables.push(k);
  }
  cab.roles = roles;
  if (gone.length && say) announce(`Removed ${gone.length > 1 ? `${gone.length} cables` : "a cable"} this patch cannot keep: ${gone.join("; ")}.`);
  return gone.map((g) => `cable ${g} left out`);
}

function announce(text) { const n = $("cableNote"); if (n) n.textContent = text; }

/** After a draw: the jacks of the new panel become patch points (focusable, with a hit area of at least 24 CSS px),
 * and the cables are drawn on it. */
function attachJacks() {
  const svg = $("panel").querySelector("svg.panel");
  cab.svg = svg; cab.drag = null; cab.pick = null; cab.hoverCable = -1; cab.hoverJack = null;
  const d = DEVICES[state.device];
  const gs = svg.querySelectorAll(":scope > g.jack, :scope > g.port");
  const cs = d.controls.filter((c) => c.kind === "jack" || c.kind === "port");
  cs.forEach((c, i) => {
    const g = gs[i], r = c.id && cab.roles[c.id];
    if (!g || !r) return;
    r.g = g;
    g.dataset.jack = c.id;
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "button");
    // a hit area round the socket, under it (hitRadius: at least 24 CSS px across)
    g.insertBefore(svgEl("circle", { cx: c.x, cy: c.y, r: 3.4, class: "jack-hit" }), g.firstChild);
    // a click must not focus the jack (issue 657db4c3); the keyboard reaches it with Tab
    g.addEventListener("mousedown", (e) => e.preventDefault());
    g.addEventListener("pointerdown", (e) => dragStart(e, c.id));
    g.addEventListener("pointermove", dragMove);
    g.addEventListener("pointerup", dragEnd);
    g.addEventListener("pointercancel", dragCancel);
    g.addEventListener("lostpointercapture", dragCancel);
    g.addEventListener("pointerenter", () => { cab.hoverJack = c.id; });
    g.addEventListener("pointerleave", () => { if (cab.hoverJack === c.id) cab.hoverJack = null; });
    g.addEventListener("keydown", (e) => jackKey(e, c.id));
  });
  hitRadius();
  attachPots(svg, d);
  attachModArcs(svg, d);
  renderCables();
  drawCableTable();
}

// ---------------------------------------------------------------- the attenuators and the modulation arcs

/**
 * The Lich's and Modular's CV attenuators (devices.js: a pot with `jack`) become controls of their jack's gain, the
 * `gains` of the `cables` message (D115, D121): drag up and down, scroll or the arrow keys (shift: fine), Home and
 * End; double-click opens it fully (x1, the gain before they were live). The pointer and an arc show the gain.
 */
function attachPots(svg, d) {
  const gs = svg.querySelectorAll(":scope > g.pot"), cs = d.controls.filter((c) => c.kind === "pot");
  cs.forEach((c, i) => {
    const g = gs[i];
    if (!g || !c.jack) return;
    const key = `0:${c.jack}`, jack = d.controls.find((x) => x.id === c.jack);
    const what = `${jack ? jackName(jack) : c.jack} attenuator`;
    g.classList.add("live");
    g.dataset.jack = c.jack;
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "slider");
    g.setAttribute("aria-label", what);
    g.setAttribute("aria-valuemin", "0");
    g.setAttribute("aria-valuemax", "1");
    const R = c.r * 0.86, cap = g.querySelector(".knob-cap"), ptr = g.querySelector(".knob-ptr");
    g.insertBefore(svgEl("path", { d: arcPath(c.x, c.y, R, 1), class: "knob-track", "stroke-width": c.r * 0.2 }), cap);
    const arc = g.insertBefore(svgEl("path", { d: arcPath(c.x, c.y, R, 0), class: "knob-arc", "stroke-width": c.r * 0.2 }), cap);
    const title = g.querySelector("title") || svgEl("title", {}, g);
    const get = () => state.gains[key] ?? 1;
    const show = () => {
      const v = get();
      arc.setAttribute("d", arcPath(c.x, c.y, R, Math.max(v, 0.0001)));
      ptr.setAttribute("transform", `rotate(${-135 + 270 * v} ${c.x} ${c.y})`);
      g.setAttribute("aria-valuenow", v.toFixed(3));
      g.setAttribute("aria-valuetext", `${Math.round(v * 100)} %`);
      g.dataset.gain = v.toFixed(4);
      title.textContent = `${what}: ${Math.round(v * 100)} % of ${jack ? jackName(jack) : "its CV"} reaches its knob's parameter (on the device a hardware pot). Drag, scroll or arrow keys; double-click: fully open.`;
    };
    const set = (v) => { const x = clamp(v); if (x === get()) return; state.gains = { ...state.gains, [key]: x }; show(); sendCables(); hash(false); };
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
    g.addEventListener("dblclick", (e) => { e.preventDefault(); set(1); });
    show();
  });
}

/** An arc over a control's 270 degrees, from its minimum to the position v (0..1). */
function arcPath(x, y, R, v) {
  const a0 = -135 * Math.PI / 180, a1 = a0 + v * 270 * Math.PI / 180;
  const pt = (an) => [x + R * Math.sin(an), y - R * Math.cos(an)];
  const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
  return `M${x0.toFixed(3)},${y0.toFixed(3)} A${R},${R} 0 ${v > 2 / 3 ? 1 : 0} 1 ${x1.toFixed(3)},${y1.toFixed(3)}`;
}

/**
 * The second arc (D121): on a knob or encoder whose parameter a cable modulates, a thin arc just outside it shows
 * the parameter's effective value (its control plus the cables' CV, D104) as the worklet reports it with the meter.
 */
function attachModArcs(svg, d) {
  cab.mods = [];
  for (const kind of ["knob", "encoder"]) {
    const gs = svg.querySelectorAll(`:scope > g.${kind}`), cs = d.controls.filter((c) => c.kind === kind);
    cs.forEach((c, i) => {
      const g = gs[i];
      if (!g || !g.classList.contains("mapped") || c.slot === "R") return;
      const R = c.r + 0.55;
      const edge = svgEl("path", { d: "", class: "mod-edge" }, g), arc = svgEl("path", { d: "", class: "mod-arc" }, g);
      const param = kind === "knob" ? () => knobParam(c.slot) : () => (state.panel ? state.panel.selection[c.slot] : null);
      cab.mods.push({ c, g, R, edge, arc, param });
    });
  }
  updateModArcs();
}

/** The parameter knob `slot` drives on this device (the mapping's kind "knob"). */
function knobParam(slot) {
  const map = state.model.devices[state.device];
  return state.model.parameters.find((p) => map[p.name] && map[p.name].kind === "knob" && map[p.name].knob === slot) || null;
}

/** The parameters the cables modulate: an input jack's parameter, by its `via` in the model's mapping (as the
 * worklet finds it, D114). */
function modulated() {
  const map = state.model.devices[state.device], pids = new Set();
  for (const k of state.cables) {
    const r = cab.roles[k.to.jack];
    if (!r || r.signal !== "cv") continue;
    const via = Object.entries(r.c.via || {});
    const p = via.length && state.model.parameters.find((q) => map[q.name] && map[q.name].kind !== "none" && via.every(([n, x]) => map[q.name][n] === x));
    if (p) pids.add(p.pid);
  }
  return pids;
}

function updateModArcs() {
  const pids = modulated(), eff = state.effective || {};
  for (const m of cab.mods || []) {
    const p = m.param(), v = p && pids.has(p.pid) ? eff[p.pid] : undefined;
    const on = v !== undefined && Number.isFinite(v);
    const dd = on ? arcPath(m.c.x, m.c.y, m.R, Math.max(0.0001, Math.min(1, v))) : "";
    m.arc.setAttribute("d", dd); m.edge.setAttribute("d", dd);
    m.g.classList.toggle("modulated", on);
    if (on) m.g.dataset.effective = v.toFixed(4); else delete m.g.dataset.effective;
  }
}

/** The jacks' hit radius (mm): at least 12 CSS px (24 across, WCAG 2.2 2.5.8), at least the socket's nut. */
function hitRadius() {
  if (!cab.svg) return 3.4;
  const d = DEVICES[state.device], w = cab.svg.getBoundingClientRect().width;
  const r = w > 0 ? Math.min(6, Math.max(3.4, 12.5 / (w / d.w))) : 3.4;
  for (const h of cab.svg.querySelectorAll("circle.jack-hit")) h.setAttribute("r", r.toFixed(2));
  cab.hit = r;
  return r;
}

/** The pointer in the panel's millimetres. */
function svgPoint(e) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(cab.svg.getScreenCTM().inverse());
  return { x: p.x, y: p.y };
}

/** The nearest jack within the hit radius of `pt` that `ok` accepts, or null. */
function jackAt(pt, ok = () => true) {
  let best = null, bd = Infinity;
  for (const r of Object.values(cab.roles)) {
    if (!r.g) continue;
    const dd = Math.hypot(r.c.x - pt.x, r.c.y - pt.y);
    if (dd <= (cab.hit || 3.4) && dd < bd && ok(r.id)) { best = r.id; bd = dd; }
  }
  return best;
}

/** While a cable is held (dragged or picked up from `fixed`): the jacks it can go to light up, the others dim. */
function markTargets(fixed, skip = -1) {
  const svg = cab.svg;
  if (!svg) return;
  svg.classList.toggle("patching", fixed !== null);
  for (const r of Object.values(cab.roles)) {
    if (!r.g) continue;
    const can = fixed !== null && r.id !== fixed && !cableBetween(fixed, r.id, skip).why;
    r.g.classList.toggle("can", can);
    r.g.classList.toggle("cannot", fixed !== null && !can && r.id !== fixed);
    r.g.classList.toggle("picked", fixed !== null && r.id === fixed);
  }
}

function dragStart(e, id) {
  if (e.button !== 0 || cab.drag || !patchable(cab.roles[id])) return;
  e.preventDefault();
  // the jack holds the pointer (also when the press began on a cable's end over it: the layer is redrawn)
  try { cab.roles[id].g.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic event has no pointer to capture */ }
  const at = cablesAt(id);
  // a patched jack: its (last) cable's plug comes off, to move or remove it; with Ctrl or Cmd a new cable instead
  const index = at.length && !(e.ctrlKey || e.metaKey) ? at[at.length - 1] : -1;
  const k = state.cables[index];
  const fixed = index < 0 ? id : k.from.jack === id ? k.to.jack : k.from.jack;
  cab.drag = { index, fixed, origin: id, pointer: e.pointerId, touch: e.pointerType === "touch", x0: e.clientX, y0: e.clientY,
    at: svgPoint(e), target: null, moved: false };
  markTargets(fixed, index);
}

function dragMove(e) {
  const dr = cab.drag;
  if (!dr || e.pointerId !== dr.pointer) return;
  if (Math.hypot(e.clientX - dr.x0, e.clientY - dr.y0) > 4) dr.moved = true;
  if (!dr.moved) return;
  dr.at = svgPoint(e);
  dr.target = jackAt(dr.at, (j) => j === dr.origin || !cableBetween(dr.fixed, j, dr.index).why);
  for (const r of Object.values(cab.roles)) if (r.g) r.g.classList.toggle("target", r.id === dr.target);
  renderCables();
}

function dragEnd(e) {
  const dr = cab.drag;
  if (!dr || e.pointerId !== dr.pointer) return;
  dragMove(e);
  cab.drag = null;
  markTargets(null);
  for (const r of Object.values(cab.roles)) if (r.g) r.g.classList.remove("target");
  if (!dr.moved) {
    // a click or a tap: with a jack picked up, it patches to this one; a tap picks up (tap-tap, touch)
    renderCables();
    if (cab.pick || dr.touch) pickJack(dr.origin);
    return;
  }
  const t = dr.target;
  if (dr.index < 0) {
    if (t && t !== dr.origin) { const r = cableBetween(dr.fixed, t); addCable(r.from, r.to); } else { renderCables(); announce("No cable: dropped on no jack it can go to."); }
  } else if (t === dr.origin) {
    renderCables();
  } else if (t) {
    const k = state.cables[dr.index], r = cableBetween(dr.fixed, t, dr.index);
    k.from = { build: 0, jack: r.from }; k.to = { build: 0, jack: r.to };
    cablesChanged(`Moved the cable: ${cableText(k)}.`);
  } else {
    removeCables([dr.index]);
  }
}

function dragCancel(e) {
  const dr = cab.drag;
  if (!dr || (e && e.pointerId !== dr.pointer)) return;
  cab.drag = null;
  markTargets(cab.pick);
  renderCables();
}

/** Enter on a jack, or a tap: pick it up; on a second jack, patch the two; on the same jack, put it back. */
function pickJack(id) {
  const r = cab.roles[id];
  if (!cab.pick) {
    if (!patchable(r)) { announce(`${r ? r.name : id}: ${cableBetween(id, id).why || "not patchable"}.`.replace(": the same jack", ": not patchable")); return; }
    cab.pick = id;
    markTargets(id);
    announce(`Picked up ${r.name} (${r.signal === "cv" ? "CV" : "gate"} ${r.dir === "out" ? "out" : "in"}): Enter on a lit jack patches a cable to it, Escape puts it back.`);
    return;
  }
  const from = cab.pick;
  if (from === id) { cancelPick(); return; }
  const c = cableBetween(from, id);
  if (c.why) { announce(`${cab.roles[from].name} cannot go to ${r ? r.name : id}: ${c.why}.`); return; }
  cab.pick = null;
  markTargets(null);
  addCable(c.from, c.to);
}

function cancelPick() {
  if (!cab.pick) return;
  const r = cab.roles[cab.pick];
  cab.pick = null;
  markTargets(null);
  announce(`Put ${r ? r.name : "the jack"} back: no cable.`);
}

function jackKey(e, id) {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); pickJack(id); }
  else if (e.key === "Delete" || e.key === "Backspace") {
    e.preventDefault(); e.stopPropagation();
    const at = cablesAt(id);
    if (at.length) removeCables(at); else announce(`${cab.roles[id].name} has no cable.`);
  } else if (e.key === "Escape") { e.stopPropagation(); cancelPick(); }
  else if (keyOf(e).startsWith("Arrow")) {
    // the arrow keys move to the nearest jack that way, on the panel
    e.preventDefault();
    const here = cab.roles[id].c, [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[keyOf(e)];
    let best = null, bd = Infinity;
    for (const r of Object.values(cab.roles)) {
      if (!r.g || r.id === id) continue;
      const vx = r.c.x - here.x, vy = r.c.y - here.y, along = vx * dx + vy * dy, across = Math.abs(vx * dy - vy * dx);
      if (along <= 0.5) continue;
      const score = along + 2 * across;
      if (score < bd) { bd = score; best = r; }
    }
    if (best) best.g.focus();
  }
}

function addCable(from, to) {
  const k = { from: { build: 0, jack: from }, to: { build: 0, jack: to }, color: cab.nextColor++ % PALETTE.length };
  state.cables.push(k);
  cablesChanged(`Patched ${cableText(k)}.`);
}

function removeCables(indices) {
  const gone = indices.map((i) => state.cables[i]).filter(Boolean);
  state.cables = state.cables.filter((k) => !gone.includes(k));
  cab.hoverCable = -1;
  cablesChanged(gone.length ? `Removed ${gone.map((k) => cableText(k)).join("; ")}.` : null);
}

/** The cables changed: draw them, list them, send them to the worklet and write the link. */
function cablesChanged(text) {
  renderCables();
  drawCableTable();
  sendCables();
  updateModArcs();
  hash();
  if (text) announce(text);
}

/** A cable's curve from (x0, y0) to (x1, y1): a cubic Bezier sagging with its length, kept above the panel's
 * bottom edge `h` (D118). */
function cablePath(x0, y0, x1, y1, h) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const sag = Math.max(0, Math.min(3 + 0.35 * len, (h - 1.5 - Math.max(y0, y1)) / 0.75));
  const f = (v) => v.toFixed(2);
  return `M${f(x0)},${f(y0)} C${f(x0)},${f(y0 + sag)} ${f(x1)},${f(y1 + sag)} ${f(x1)},${f(y1)}`;
}

/** The cable layer: every cable (the one being dragged follows the pointer), a plug on each patched jack (a ring
 * for CV, a dot for a gate), on top of the panel. */
function renderCables() {
  const svg = cab.svg;
  if (!svg) return;
  const d = DEVICES[state.device];
  const old = svg.querySelector(":scope > g.cable-layer");
  if (old) old.remove();
  const layer = svgEl("g", { class: `cable-layer${cab.hidden ? " hidden" : ""}`, "aria-hidden": "true" }, svg);
  layer.style.setProperty("--cable-opacity", cab.opacity);
  state.cables.forEach((k, i) => {
    const a = cab.roles[k.from.jack], z = cab.roles[k.to.jack];
    // the cable whose plug is being dragged is drawn below, to the pointer
    if (!a || !z || (cab.drag && cab.drag.moved && cab.drag.index === i)) return;
    const g = svgEl("g", { class: `cable ${a.signal}${i === cab.hoverCable ? " hover" : ""}`, "data-index": i }, layer);
    const col = PALETTE[k.color % PALETTE.length][0], p = cablePath(a.c.x, a.c.y, z.c.x, z.c.y, d.h);
    svgEl("path", { d: p, class: "cable-edge" }, g);
    svgEl("path", { d: p, class: "cable-wire", stroke: col }, g);
    svgEl("path", { d: p, class: "cable-hit" }, g);
    plug(g, a.c.x, a.c.y, a.signal, col);
    plug(g, z.c.x, z.c.y, a.signal, col);
    g.addEventListener("pointerenter", () => hoverCable(i, true));
    g.addEventListener("pointerleave", () => hoverCable(i, false));
    // a press on a cable's end, over its jack, is a press on the jack (its plug comes off)
    g.addEventListener("pointerdown", (e) => { const j = jackAt(svgPoint(e)); if (j) { e.stopPropagation(); dragStart(e, j); } });
  });
  // the cable being dragged: from its fixed end to the pointer (or the jack under it), on top, fully opaque
  const dr = cab.drag;
  if (dr && dr.moved) {
    const f = cab.roles[dr.fixed], to = dr.target ? cab.roles[dr.target].c : dr.at;
    const color = dr.index >= 0 ? state.cables[dr.index].color : cab.nextColor % PALETTE.length;
    const g = svgEl("g", { class: `cable ${f.signal} dragging` }, layer);
    const col = PALETTE[color][0], p = cablePath(f.c.x, f.c.y, to.x, to.y, d.h);
    svgEl("path", { d: p, class: "cable-edge" }, g);
    svgEl("path", { d: p, class: "cable-wire", stroke: col }, g);
    plug(g, f.c.x, f.c.y, f.signal, col);
    plug(g, to.x, to.y, f.signal, col);
  }
  // the pointed-at cable on top
  const top = layer.querySelector(".cable.hover");
  if (top) layer.appendChild(top);
  // the patched jacks, and what the keyboard and a screen reader say of them
  for (const r of Object.values(cab.roles)) {
    if (!r.g) continue;
    const at = cablesAt(r.id);
    r.g.classList.toggle("patched", at.length > 0);
    const kind = r.signal === "cv" ? "CV" : r.signal === "gate" ? "gate" : r.signal === "midi" ? "MIDI" : "audio";
    r.g.setAttribute("aria-label", `${r.name}, ${kind} ${r.dir === "io" ? "in/out" : r.dir}` + (at.length
      ? `, patched: ${at.map((i) => cableText(state.cables[i]).replace(/ on the .*$/, "")).join(", ")}` : patchable(r) ? "" : ", not patchable"));
  }
}

/** A plug on a jack: a ring for CV, a dot for a gate (the kind not by colour alone). */
function plug(g, x, y, signal, col) {
  if (signal === "gate") {
    svgEl("circle", { cx: x, cy: y, r: 1.9, class: "plug-edge" }, g);
    svgEl("circle", { cx: x, cy: y, r: 1.5, class: "plug-dot", fill: col }, g);
  } else {
    svgEl("circle", { cx: x, cy: y, r: 2.35, class: "plug-edge ring" }, g);
    svgEl("circle", { cx: x, cy: y, r: 2.35, class: "plug-ring", stroke: col }, g);
  }
}

function hoverCable(i, on) {
  if (on) cab.hoverCable = i; else if (cab.hoverCable === i) cab.hoverCable = -1;
  const layer = cab.svg && cab.svg.querySelector(":scope > g.cable-layer");
  if (layer) {
    for (const g of layer.querySelectorAll(".cable[data-index]")) g.classList.toggle("hover", +g.dataset.index === cab.hoverCable);
    const top = layer.querySelector(".cable.hover");
    if (top) layer.appendChild(top);
  }
  for (const tr of $("cables").children) tr.classList.toggle("hl", +tr.dataset.index === cab.hoverCable);
}

function setCableView(opacity, hidden) {
  cab.opacity = opacity; cab.hidden = hidden;
  $("cableHide").setAttribute("aria-pressed", String(hidden));
  $("cableHide").textContent = hidden ? "Show cables (H)" : "Hide cables (H)";
  const layer = cab.svg && cab.svg.querySelector(":scope > g.cable-layer");
  if (layer) { layer.classList.toggle("hidden", hidden); layer.style.setProperty("--cable-opacity", opacity); }
}

/** The cable table under the panel: from, to, the level, the colour and a remove button per cable. */
function drawCableTable() {
  const tb = $("cables");
  tb.textContent = "";
  state.cables.forEach((k, i) => {
    const tr = document.createElement("tr");
    tr.dataset.index = i;
    const text = cableText(k);
    tr.title = text;
    for (const s of [cab.roles[k.from.jack].name, cab.roles[k.to.jack].name, ""]) {
      const td = document.createElement("td"); td.textContent = s; tr.appendChild(td);
    }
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
  $("cablesEmpty").hidden = state.cables.length > 0;
  updateCableLevels();
}

function recolor(i) {
  const k = state.cables[i];
  if (!k) return;
  k.color = (k.color + 1) % PALETTE.length;
  cablesChanged(`${cableText(k)}: ${PALETTE[k.color][1]}.`);
}

/** The table's Level: each cable's volts from the meter (the worklet's kept cables), "-" before the audio runs. */
function updateCableLevels() {
  const volts = {};
  for (const k of state.meterCables || []) volts[`${k.from}>${k.to}`] = k.volts;
  for (const tr of $("cables").children) {
    const k = state.cables[+tr.dataset.index], td = tr.querySelector("td.level");
    if (!k || !td) continue;
    const v = volts[`${k.from.build}:${k.from.jack}>${k.to.build}:${k.to.jack}`];
    td.textContent = v === undefined ? "-" : `${v.toFixed(2)} V`;
  }
}

// the keys over the whole page: Escape puts a picked-up jack back; Delete or Backspace removes the pointed-at cable
// (or the pointed-at jack's cables); C changes the pointed-at cable's colour; H hides or shows the cables
document.addEventListener("keydown", (e) => {
  const t = e.target, typing = t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA");
  if (e.key === "Escape") { if (cab.drag) dragCancel(null); cancelPick(); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Delete" || e.key === "Backspace") {
    if (cab.hoverCable >= 0) { e.preventDefault(); removeCables([cab.hoverCable]); }
    else if (cab.hoverJack && cablesAt(cab.hoverJack).length) { e.preventDefault(); removeCables(cablesAt(cab.hoverJack)); }
  } else if ((e.key === "c" || e.key === "C") && cab.hoverCable >= 0) recolor(cab.hoverCable);
  else if (e.key === "h" || e.key === "H") setCableView(cab.opacity, !cab.hidden);
});

async function start() {
  try {
    if (!state.ctx) {
      state.ctx = new AudioContext({ sampleRate: 48000, latencyHint: "interactive" });
      await state.ctx.audioWorklet.addModule("owl-worklet.js");
      state.node = new AudioWorkletNode(state.ctx, "owl-processor", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
      state.node.connect(state.ctx.destination);
      state.node.port.onmessage = (e) => message(e.data);
      state.fileEl = state.fileEl || new Audio();
      state.fileEl.loop = true;
      post({ type: "gain", db: +$("master").value });
      await load();
      setSource($("source").value);
    }
    await state.ctx.resume();
    state.playing = true;
    if (state.source === "file" && state.fileEl.src) state.fileEl.play();
    $("play").textContent = "Stop";
    $("play").classList.add("on");
  } catch (err) {
    status(`audio could not start: ${err.message || err}`, true);
  }
}

async function stop() {
  if (state.ctx) await state.ctx.suspend();
  if (state.fileEl) state.fileEl.pause();
  state.playing = false;
  $("play").textContent = "Play";
  $("play").classList.remove("on");
  silence();
}

/** Stopped (issue 5e61da43): what follows the meter shows silence (the level meter at zero, the outputs at 0 or off,
 * their LEDs dark, the cables' Level "-", no second arc) until Play brings the meter back. */
function silence() {
  for (const c of [0, 1]) $(`meter${c}`).style.width = "0%";
  state.buttons = 0; state.outValues = {}; state.meterCables = []; state.effective = {};
  updateCableLevels();
  updateModArcs();
  if (state.panel) state.panel.live(state.held);
  update();
  updateButtons();
  updateOutputs();
}

async function load() {
  if (!state.node) return;
  const id = ++state.loadId;
  const m = state.model, route = state.route;
  status(`loading ${m.model} (${route})...`);
  const code = await (await fetch(m.files[route])).text();
  if (id !== state.loadId) return;
  post({ type: "load", id, code, values: state.values });
}

function message(m) {
  if (m.type === "ready") {
    if (m.id !== state.loadId) return;
    // what the build registered, and its parameters before the page set them (the route's own defaults)
    state.loaded = { model: state.model.model, route: state.route, name: m.name, names: m.names, values: m.values };
    status(`${state.model.model}: the ${state.route === "gen" ? "Gen (Max export)" : "Faust"} route, OwlProgram web build, 48 kHz, block 128`);
    // a new build starts without cables: patch the list in again
    sendCables();
  } else if (m.type === "cables") {
    state.cablesAnswer = { cables: m.cables, dropped: m.dropped };
  } else if (m.type === "error") {
    status(`could not load the patch: ${m.message}`, true);
  } else if (m.type === "meter") {
    // a meter still on its way when Stop suspended the audio does not light the stopped page again
    if (!state.playing) return;
    const db = (x) => (x > 0 ? 20 * Math.log10(x) : -99);
    for (const c of [0, 1]) {
      const w = Math.max(0, Math.min(100, (db(m.peak[c]) + 60) / 60 * 100));
      $(`meter${c}`).style.width = `${w}%`;
    }
    if (m.buttons !== state.buttons) { state.buttons = m.buttons; update(); }
    if (m.values) state.outValues = m.values;
    // the cables' volts (the table's Level)
    state.meterCables = m.cables || [];
    updateCableLevels();
    // the parameters' effective values (the second arc)
    state.effective = m.effective || {};
    updateModArcs();
    // the drawing follows the outputs (their legend rows, the Magus port LEDs), not only the parameters
    if (state.panel) state.panel.live(state.buttons | state.held);
    updateButtons();
    updateOutputs();
  }
}

async function setSource(kind) {
  state.source = kind;
  if (!state.ctx) return;
  if (state.inputNode) { try { state.inputNode.disconnect(state.node); } catch (e) { /* not connected */ } state.inputNode = null; }
  if (state.fileEl) state.fileEl.pause();
  if (kind === "mic") {
    try {
      if (!state.mic) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        state.mic = state.ctx.createMediaStreamSource(stream);
      }
      state.inputNode = state.mic;
    } catch (err) {
      status(`no microphone: ${err.message || err}`, true);
      return;
    }
  } else if (kind === "file") {
    if (!state.fileEl.src) { $("file").click(); return; }
    state.fileNode = state.fileNode || state.ctx.createMediaElementSource(state.fileEl);
    state.inputNode = state.fileNode;
    if (state.playing) state.fileEl.play();
  }
  if (state.inputNode) state.inputNode.connect(state.node);
  post({ type: "source", kind: state.inputNode ? "input" : kind });
}

function status(text, bad = false) {
  $("status").textContent = text;
  $("status").classList.toggle("bad", bad);
}

// ---------------------------------------------------------------- start

async function main() {
  if (location.protocol === "file:") {
    status("This page must be served over http (the AudioWorklet and the patches are fetched): run `python3 -m http.server --bind 127.0.0.1 8770` in web/ and open http://127.0.0.1:8770/.", true);
  }
  state.data = await (await fetch("data/models.json")).json();
  fillMenus();
  $("master").oninput();
  // the cables' opacity and the hide button (also the H key); the jacks' hit areas follow the panel's size
  $("cableOpacity").oninput = () => setCableView(+$("cableOpacity").value, cab.hidden);
  $("cableHide").onclick = () => setCableView(cab.opacity, !cab.hidden);
  // the link: the copy button, and a link changed in the address bar
  $("copyLink").onclick = () => copyLink();
  window.addEventListener("hashchange", hashChanged);
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => hitRadius()).observe($("panel"));
  draw();
  window.owlPage = state; // for tests and the console
}

main().catch((err) => status(`could not start the page: ${err.message || err}`, true));
