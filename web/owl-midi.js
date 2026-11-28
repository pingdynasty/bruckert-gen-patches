// owl-gen-patches web page (DEL6): a connected OWL over Web MIDI (D183). GPLv3, owl-gen-patches (see ../LICENSE,
// ../ATTRIBUTIONS.md). As patch.rebeltech.org does it: the OWL's
// MIDI ports (named "OWL-..."), the OpenWare sysex protocol (manufacturer 0x7D, omni device 0x52), a patch loaded
// into the device's RAM and run (never stored: no SYSEX_FIRMWARE_STORE, nothing written to its flash). The patch is
// a prebuilt upload (web/syx/<model>.syx: OwlProgram's sysex target, scripts/web-syx.py): its messages are sent as
// they are, then RUN. No DOM: node tests the messages (scripts/test-owl-midi.mjs).

/** OpenWare's sysex commands (OpenWare Source/OpenWareMidiControl.h) and its REQUEST_SETTINGS control change. */
export const SYSEX = {
  MANUFACTURER: 0x7d, OMNI: 0x52,
  UPLOAD: 0x10, RUN: 0x12,
  FIRMWARE_VERSION: 0x20, DEVICE_ID: 0x21, PROGRAM_MESSAGE: 0x22, DEVICE_STATS: 0x23, PROGRAM_STATS: 0x24, PROGRAM_ERROR: 0x30,
};
export const REQUEST_SETTINGS = 67;
/** The pause between two sysex messages of an upload, ms (patch.rebeltech.org sends one each millisecond; a bit
 * slower here, for a busy USB link). */
export const SEND_GAP_MS = 3;

/** The sysex messages (F0 ... F7) of a .syx file's bytes. */
export function splitSysex(bytes) {
  const out = [];
  let start = -1;
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] === 0xf0) start = i;
    else if (bytes[i] === 0xf7 && start >= 0) { out.push(bytes.subarray(start, i + 1)); start = -1; }
  }
  return out;
}

/** Whether `msgs` is an OpenWare firmware upload: at least the length, one data and the CRC message, each an UPLOAD
 * to the omni device with only 7-bit bytes between F0 and F7. */
export function isUpload(msgs) {
  return msgs.length >= 3 && msgs.every((m) => m.length > 5 && m[0] === 0xf0 && m[1] === SYSEX.MANUFACTURER && m[2] === SYSEX.OMNI
    && m[3] === SYSEX.UPLOAD && m[m.length - 1] === 0xf7 && m.subarray(1, -1).every((b) => b < 0x80));
}

/** The RUN message: the device runs the patch it was sent (from RAM). */
export const runMessage = () => [0xf0, SYSEX.MANUFACTURER, SYSEX.OMNI, SYSEX.RUN, 0xf7];

/** A request for one of the device's reports (REQUEST_SETTINGS with the sysex command it answers with). */
export const requestMessage = (cmd) => [0xb0, REQUEST_SETTINGS, cmd];

/** A device's sysex reply: {cmd, text} (the text after the command, NULs as " | "), or null for anything else. */
export function readReply(m) {
  if (!m || m.length < 5 || m[0] !== 0xf0 || m[1] !== SYSEX.MANUFACTURER || m[m.length - 1] !== 0xf7) return null;
  const body = Array.from(m.subarray ? m.subarray(4, -1) : m.slice(4, -1));
  return { cmd: m[3], text: String.fromCharCode(...body).replace(/\0+$/, "").replace(/\0/g, " | ").trim() };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * The connection: `connect()` asks for MIDI with sysex, takes the first input and output named "OWL-..." and asks
 * for the firmware version; `load(url, progress)` fetches a .syx and sends it, then RUN, then asks for the program's
 * message and stats a few times; `onreply({cmd, text, port})` hears the device. Throws an Error that says why.
 */
export class OwlMidi {
  constructor() { this.access = null; this.input = null; this.output = null; this.onreply = null; this.busy = false; }

  get connected() { return !!(this.output && this.output.state !== "disconnected"); }
  get name() { return this.output ? this.output.name : null; }

  async connect() {
    if (!navigator.requestMIDIAccess) throw new Error("this browser has no Web MIDI (use Chrome, Edge or Firefox)");
    this.access = await navigator.requestMIDIAccess({ sysex: true });
    const find = (ports) => [...ports.values()].find((p) => /^OWL-/.test(p.name || "")) || null;
    this.input = find(this.access.inputs);
    this.output = find(this.access.outputs);
    if (!this.output) throw new Error("no OWL device found: connect one by USB (its MIDI ports are named OWL-...)");
    if (this.input) this.input.onmidimessage = (e) => { const r = readReply(e.data); if (r && this.onreply) this.onreply({ ...r, port: this.input.name }); };
    this.access.onstatechange = () => { if (this.onreply) this.onreply({ cmd: null, text: this.connected ? "" : "disconnected", port: this.name }); };
    this.output.send(requestMessage(SYSEX.FIRMWARE_VERSION));
    return this.name;
  }

  /** Send the upload at `url` and run it (RAM only). `progress(sent, total)` follows the messages. */
  async load(url, progress = () => {}) {
    if (!this.connected) throw new Error("no OWL device connected");
    if (this.busy) throw new Error("a patch is being sent already");
    this.busy = true;
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`could not fetch ${url} (HTTP ${r.status})`);
      const msgs = splitSysex(new Uint8Array(await r.arrayBuffer()));
      if (!isUpload(msgs)) throw new Error(`${url} is not an OWL patch upload`);
      for (let i = 0; i < msgs.length; i++) {
        this.output.send(msgs[i]);
        progress(i + 1, msgs.length);
        await sleep(SEND_GAP_MS);
      }
      this.output.send(runMessage());
      // the program's message and stats, a few times while it starts (as patch.rebeltech.org polls them)
      for (let i = 0; i < 4; i++) {
        await sleep(500);
        this.output.send(requestMessage(SYSEX.PROGRAM_MESSAGE));
        this.output.send(requestMessage(SYSEX.PROGRAM_STATS));
      }
      return msgs.length;
    } finally {
      this.busy = false;
    }
  }
}
