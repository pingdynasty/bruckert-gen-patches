// owl-gen-patches web page (DEL6): choose a device and a patch, and play the patch on a drawing of the device. The
// patch page (patch.html, D182): no cables; patching is the rack page's (rack.html).
// GPLv3, owl-gen-patches (see ../LICENSE, ../ATTRIBUTIONS.md).
//
// Data: data/models.json (scripts/web-data.py). Audio: the OwlProgram web build of each patch (patches/*.js),
// run in an AudioWorklet (owl-worklet.js) at 48 kHz in blocks of 128.
import { DEVICES, renderDevice, format } from "./devices.js";
import { byId, idName, paramName } from "./names.js";
import { defaultOf, defaults, routeView, PALETTE, DOES, BITS, holdButton as holdCell, valueControl as valueCell } from "./patching.js";
import { formatHash, formatValue, parseHash } from "./hash.js";
import { OwlMidi, SYSEX } from "./owl-midi.js";

const $ = (id) => document.getElementById(id);
// the device menu's order (issue bde5fcd9); the first is the device a page without one in its link shows
const DEVICE_ORDER = ["Witch", "Modular", "Lich", "Genius", "Magus"];
const state = {
  // buttons: what the build reports (its button state, read with the meter); held: the presses on the page
  data: null, model: null, device: DEVICE_ORDER[0], route: null, values: {}, buttons: 0, held: 0, outValues: {},
  ctx: null, node: null, loaded: null, playing: false, loadId: 0, panel: null, source: "bass",
  inputNode: null, mic: null, fileEl: null, fileNode: null,
};

function modelOf(id) { return state.data.models.find((m) => m.model === id) || state.data.models[0]; }

// Show `id` played by `route`, with that route's defaults.
function choose(id, route) {
  const m = modelOf(id);
  state.route = route === "faust" || route === "gen" ? route : m.route;
  state.model = routeView(m, state.route);
  state.values = defaults(state.model);
}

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
// v=2 (D107, D122-D125): the device, the patch, the route when it is not the chosen one and the controls'
// positions that differ from their defaults; no cables (D182: a link's cables open on the rack page). Written back with replaceState (no history entry) on every
// change, at most every LINK_MS (browsers throttle replaceState: Safari refuses more than 100 in 30 s); read on load
// and on hashchange. A hash without v (the links before cables) reads its device, patch and route as before.

const LINK_MS = 350;
const link = { timer: 0, last: 0, text: null };

/** The controls' positions for the link: the parameters (by OwlProgram id) whose position differs from the default
 * (as the link rounds them). */
function linkVals() {
  const vals = [];
  for (const p of byId(state.model.parameters, (q) => q.id)) {
    const v = state.values[p.pid];
    if (v !== undefined && formatValue(v) !== formatValue(defaultOf(p))) vals.push([p.id, v]);
  }
  return vals;
}

function linkText() {
  return formatHash({ device: state.device, patch: state.model.model, route: state.route !== state.model.route ? state.route : null,
    cables: [], vals: linkVals() });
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
 * the link's values. What the page cannot use (an unknown device, model, route or control, a value out of 0..1;
 * cables and attenuators, which are the rack page's, D182) is left out with a notice (#linkNote), never an error.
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
  // the controls: a parameter by its OwlProgram id; an attenuator's value (a jack's id) and the cables are the rack
  // page's, where the same link opens with them (D182)
  const pots = new Set(DEVICES[state.device].controls.filter((c) => c.kind === "pot" && c.jack).map((c) => c.jack));
  let rackOnly = h.cables.length;
  for (const [key, v] of h.vals) {
    const p = state.model.parameters.find((q) => q.id === key);
    if (p) state.values[p.pid] = v;
    else if (pots.has(key)) rackOnly++;
    else notes.push(`${model} on the ${state.device} has no control "${key}": its value is left out`);
  }
  if (rackOnly) notes.push("its cables and attenuators are the rack page's: the same link opens with them on rack.html");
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
  const v = linkVals().length;
  const what = `the ${state.device} playing ${state.model.model}, ${v} value${v === 1 ? "" : "s"} set`;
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
  hash();
  owlUpdate();
  $("modelName").textContent = m.model;
  $("modelDesc").textContent = m.description || "";
  for (const r of document.querySelectorAll("input[name=route]")) {
    r.checked = r.value === state.route;
    r.parentElement.querySelector(".chosen").textContent = r.value === m.route && m.route_chosen ? " (chosen)" : "";
  }
  $("deviceNote").textContent = `${d.title}, ${d.platform}: ${d.note}`;
  // a model offered on one firmware only of this device (data: `firmware`, from DESIGN.md; delays-delays, D111)
  const fw = (m.firmware || {})[state.device];
  $("firmwareNote").hidden = !fw;
  $("firmwareNote").textContent = fw ? fw.note : "";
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

// a press on the page, from the drawing or the buttons table: the build gets it, and the drawing and the table
// show it at once, also before the audio runs (the build's own button state follows with the meter)
function press(ids, down) {
  if (state.panel && down) state.panel.leave();
  for (const id of ids) state.held = down ? state.held | (1 << id) : state.held & ~(1 << id);
  post({ type: "button", ids, value: down });
  update();
  updateButtons();
}

// a button's State cell (patching.js): a held button pressing the model's button in the patch
function holdButton(td, b) { holdCell(td, b, press); }

// a Value cell (patching.js): an up-down control as the panel's knobs are, for every parameter, mapped or not
function valueControl(td, p) { valueCell(td, p, () => state.values[p.pid] ?? 0, setParam); }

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
  if (state.panel) state.panel.leave(p);
  state.values[p.pid] = v;
  post({ type: "param", pid: p.pid, value: v });
  hash(false);
  update();
}

// ---------------------------------------------------------------- audio

function post(m) { if (state.node) state.node.port.postMessage(m); }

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
 * their LEDs dark) until Play brings the meter back. */
function silence() {
  for (const c of [0, 1]) $(`meter${c}`).style.width = "0%";
  state.buttons = 0; state.outValues = {};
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

// ---------------------------------------------------------------- a connected OWL (Web MIDI, D183)
//
// Connect OWL asks for MIDI with sysex and finds the device's ports; Load on device sends the model's prebuilt
// upload (web/syx/<model>.syx: its chosen route, built for OWL2, scripts/web-syx.py) and runs it from RAM. Nothing
// is stored on the device. Its replies (firmware, the program's message, stats and errors) show in #owlStatus.

const owl = { midi: new OwlMidi(), builds: null, firmware: "", program: "", stats: "", error: "" };

function owlShow(text, bad = false) {
  $("owlStatus").textContent = text;
  $("owlStatus").classList.toggle("bad", bad);
}

function owlLine() {
  const parts = [owl.midi.name ? `${owl.midi.name}${owl.firmware ? ` (${owl.firmware})` : ""}` : "", owl.program, owl.stats, owl.error];
  owlShow(parts.filter(Boolean).join(": "), !!owl.error);
}

async function owlConnect() {
  try {
    owlShow("connecting...");
    await owl.midi.connect();
    $("owlConnect").hidden = true;
    $("owlLoad").hidden = false;
    owlUpdate();
    owlLine();
  } catch (err) {
    owlShow(`Could not connect: ${err.message || err}`, true);
  }
}

/** The Load button for this model: its device build, the route it plays (the chosen one). */
function owlUpdate() {
  const b = owl.builds && state.model && owl.builds[state.model.model];
  $("owlLoad").disabled = !b || owl.midi.busy;
  $("owlLoad").title = b ? `send ${state.model.model} (the ${b.route === "gen" ? "Gen" : "Faust"} route, built for ${b.platform}) to the connected OWL and run it from RAM; nothing is stored on the device`
    : "no device build of this patch";
}

async function owlLoad() {
  const b = owl.builds && owl.builds[state.model.model];
  if (!b) return;
  const model = state.model.model;
  owl.program = ""; owl.stats = ""; owl.error = "";
  $("owlLoad").disabled = true;
  try {
    await owl.midi.load(b.file, (i, n) => owlShow(`sending ${model} to ${owl.midi.name}: ${Math.round(100 * i / n)}%`));
    owl.program = `${model} sent (${b.route === "gen" ? "Gen" : "Faust"} route), running from RAM`;
    owlLine();
  } catch (err) {
    owl.error = err.message || String(err);
    owlLine();
  } finally {
    owlUpdate();
  }
}

/** A reply from the device: its firmware version, the program's message, stats or error. */
function owlReply(r) {
  if (r.cmd === null) { if (r.text === "disconnected") { owl.error = "disconnected"; $("owlConnect").hidden = false; $("owlLoad").hidden = true; } owlLine(); return; }
  if (r.cmd === SYSEX.FIRMWARE_VERSION) owl.firmware = r.text;
  else if (r.cmd === SYSEX.PROGRAM_MESSAGE && r.text) owl.program = r.text;
  else if (r.cmd === SYSEX.PROGRAM_STATS && r.text) owl.stats = r.text;
  else if (r.cmd === SYSEX.PROGRAM_ERROR && r.text) owl.error = r.text;
  else return;
  owlLine();
}

// ---------------------------------------------------------------- start

async function main() {
  if (location.protocol === "file:") {
    status("This page must be served over http (the AudioWorklet and the patches are fetched): run `python3 -m http.server --bind 127.0.0.1 8770` in web/ and open http://127.0.0.1:8770/.", true);
  }
  state.data = await (await fetch("data/models.json")).json();
  fillMenus();
  $("master").oninput();
  // the link: the copy button, and a link changed in the address bar
  $("copyLink").onclick = () => copyLink();
  window.addEventListener("hashchange", hashChanged);
  // a connected OWL (D183): the device builds' index, the buttons, the device's replies
  if (navigator.requestMIDIAccess) {
    $("owlConnect").onclick = () => owlConnect();
    $("owlLoad").onclick = () => owlLoad();
    owl.midi.onreply = owlReply;
    fetch("syx/index.json").then((r) => (r.ok ? r.json() : null)).then((x) => { owl.builds = x; owlUpdate(); }).catch(() => {});
  } else {
    $("owlConnect").disabled = true;
    $("owlConnect").title = "this browser has no Web MIDI: use Chrome, Edge or Firefox to load a patch on a connected OWL";
  }
  draw();
  window.owlPage = state; // for tests and the console
  window.owlDevice = owl;
}

main().catch((err) => status(`could not start the page: ${err.message || err}`, true));
