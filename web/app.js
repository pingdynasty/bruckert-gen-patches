// owl-gen-patches web page (DEL6): choose a device and a patch, and play the patch on a drawing of the device.
// GPLv3, owl-gen-patches (see ../LICENSE, ../ATTRIBUTIONS.md).
//
// Data: data/models.json (scripts/web-data.py). Audio: the OwlProgram web build of each patch (patches/*.js),
// run in an AudioWorklet (owl-worklet.js) at 48 kHz in blocks of 128.
import { DEVICES, renderDevice, format, positionOf } from "./devices.js";
import { byId, idName, paramName } from "./names.js";

const $ = (id) => document.getElementById(id);
const state = {
  // buttons: what the build reports (its button state, read with the meter); held: the presses on the page
  data: null, model: null, device: "Magus", route: null, values: {}, buttons: 0, held: 0, outValues: {},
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
  // the Magus first (the default device), then the others in the data's order
  const order = ["Magus", ...state.data.devices.filter((d) => d !== "Magus")].filter((d) => state.data.devices.includes(d));
  for (const d of order) dev.add(new Option(`${DEVICES[d].title} (${DEVICES[d].platform})`, d));
  for (const m of state.data.models) pat.add(new Option(m.model, m.model));
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get("device") && DEVICES[h.get("device")]) state.device = h.get("device");
  choose(h.get("patch") || state.data.models[0].model, h.get("route"));
  dev.value = state.device; pat.value = state.model.model;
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

function hash() {
  const h = new URLSearchParams({ device: state.device, patch: state.model.model });
  if (state.route !== state.model.route) h.set("route", state.route);
  history.replaceState(null, "", "#" + h.toString());
}

// ---------------------------------------------------------------- the view

function draw() {
  const m = state.model, d = DEVICES[state.device];
  hash();
  // the device or the model changed: the worklet resolves the cables on the new jacks
  sendCables();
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
      PageUp: get() + 0.1, PageDown: get() - 0.1, Home: 0, End: 1 }[e.key];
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
  if (state.panel) state.panel.leave();
  state.values[p.pid] = v;
  post({ type: "param", pid: p.pid, value: v });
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

// for tests and the console (no cable drawing yet): replace the cables, e.g.
// owlPage.setCables([{from: {build: 0, jack: "cv1o"}, to: {build: 0, jack: "cvAi"}}])
state.setCables = (cables, gains = state.gains) => { state.cables = cables; state.gains = gains; sendCables(); };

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
    const db = (x) => (x > 0 ? 20 * Math.log10(x) : -99);
    for (const c of [0, 1]) {
      const w = Math.max(0, Math.min(100, (db(m.peak[c]) + 60) / 60 * 100));
      $(`meter${c}`).style.width = `${w}%`;
    }
    if (m.buttons !== state.buttons) { state.buttons = m.buttons; update(); }
    if (m.values) state.outValues = m.values;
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
  draw();
  window.owlPage = state; // for tests and the console
}

main().catch((err) => status(`could not start the page: ${err.message || err}`, true));
