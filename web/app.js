// owl-gen-patches web page (DEL6): choose a device and a patch, and play the patch on a drawing of the device.
// GPLv3, owl-gen-patches (see ../LICENSE, ../ATTRIBUTIONS.md).
//
// Data: data/models.json (scripts/web-data.py). Audio: the OwlProgram web build of each patch (patches/*.js),
// run in an AudioWorklet (owl-worklet.js) at 48 kHz in blocks of 128.
import { DEVICES, renderDevice, format, positionOf } from "./devices.js";
import { byId, idName, paramName } from "./names.js";

const $ = (id) => document.getElementById(id);
const state = {
  data: null, model: null, device: "Magus", route: null, values: {}, buttons: 0, outValues: {},
  ctx: null, node: null, loaded: null, playing: false, loadId: 0, panel: null, source: "bass",
  inputNode: null, mic: null, fileEl: null, fileNode: null,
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
  for (const p of model.parameters) v[p.pid] = Math.min(1, Math.max(0, positionOf(p, p.init)));
  return v;
}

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
  $("modelName").textContent = m.model;
  $("modelDesc").textContent = m.description || "";
  for (const r of document.querySelectorAll("input[name=route]")) {
    r.checked = r.value === state.route;
    r.parentElement.querySelector(".chosen").textContent = r.value === m.route && m.route_chosen ? " (chosen)" : "";
  }
  $("deviceNote").textContent = `${d.title}, ${d.platform}: ${d.note}`;
  state.panel = renderDevice($("panel"), state.device, m, {
    values: () => state.values,
    set: (p, v) => setParam(p, v),
    button: (ids, down) => post({ type: "button", ids, value: down }),
    touched: () => update(),
    // pointing at a mapped control (or its legend row) highlights its parameter's row here, and back (issue 818e719a)
    hover: (pid) => { for (const tr of $("mapping").children) tr.classList.toggle("hl", pid !== null && +tr.dataset.pid === pid); },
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
    tr.title = p.does || "";
    tr.dataset.pid = p.pid;
    tr.onpointerenter = () => { tr.classList.add("hl"); state.panel.highlight(p.pid); };
    tr.onpointerleave = () => { tr.classList.remove("hl"); state.panel.highlight(null); };
    tb.appendChild(tr);
  }
  const off = m.parameters.filter((p) => map[p.name].kind === "none");
  $("offNote").textContent = off.length
    ? `Not on the ${state.device}: ${off.map((p) => `${p.name} (stays at ${format(p, positionOf(p, p.init))})`).join(", ")}. The page keeps them at their default too.`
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
  tb.textContent = "";
  for (const b of byId(bs, (x) => x.id)) {
    const ctl = b.devices[state.device];
    const tr = document.createElement("tr");
    if (ctl.startsWith("none")) tr.className = "none";
    for (const s of [b.name, idName(b.id), ctl, ""]) { const td = document.createElement("td"); td.textContent = s; tr.appendChild(td); }
    tr.lastChild.className = "val";
    tr.dataset.index = bs.indexOf(b);
    tb.appendChild(tr);
  }
  // what a press does follows the button's kind (data: `buttons[].kind`, docs/decisions.md D88)
  const does = { trigger: "fires the patch", reset: "restarts the LFO's phase", stop: "ends the burst" };
  const here = bs.filter((b) => !b.devices[state.device].startsWith("none"));
  const what = here.map((b) => `${b.name} ${does[b.kind] || "acts"}`);
  const list = what.length > 1 ? `${what.slice(0, -1).join(", ")} and ${what[what.length - 1]}` : what[0];
  $("buttonsNote").textContent = !bs.length ? ""
    : here.length ? `On the drawing, pressing ${list}${here.length < bs.length ? " (the others are not on this device)" : ""}; on the device, so does its control in the table, read once per block.`
    : "This device has no buttons for them: the table says what the model reads instead.";
  updateButtons();
}

function updateButtons() {
  const bs = state.model.buttons || [];
  for (const tr of $("buttons").children) {
    const b = bs[+tr.dataset.index], td = tr.lastChild;
    if (!b) continue;
    const on = (state.buttons & (1 << b.button)) !== 0;
    td.textContent = on ? "pressed" : "";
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
    tr.title = `the port's out ${o.output}${o.button ? " as a gate" : ", 0..1"}`;
    tb.appendChild(tr);
  }
  const a = m.audio || {};
  const list = (k) => (a[k] || []).map((n) => `out ${n}`).join(" + ") || "nothing";
  $("audioNote").textContent = outs.length
    ? `Audio out L plays the port's ${list("left")}, out R its ${list("right")}. The outputs above are not in the audio: they drive the device's CV and gate jacks (none on the page), and their values show here.`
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
  state.panel.update(state.values, state.buttons);
  for (const tr of $("mapping").children) {
    const p = state.model.parameters.find((q) => q.pid === +tr.dataset.pid);
    tr.lastChild.textContent = format(p, state.values[p.pid] ?? 0);
  }
}

function setParam(p, v) {
  state.values[p.pid] = v;
  post({ type: "param", pid: p.pid, value: v });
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
    const db = (x) => (x > 0 ? 20 * Math.log10(x) : -99);
    for (const c of [0, 1]) {
      const w = Math.max(0, Math.min(100, (db(m.peak[c]) + 60) / 60 * 100));
      $(`meter${c}`).style.width = `${w}%`;
    }
    if (m.buttons !== state.buttons) { state.buttons = m.buttons; update(); }
    if (m.values) state.outValues = m.values;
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
