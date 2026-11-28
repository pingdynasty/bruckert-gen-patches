#!/usr/bin/env node
// test-owl-midi.mjs: the patch page's Web MIDI loading (web/owl-midi.js, D183), in node with a fake MIDI device, for
// the gate (scripts/check.sh). GPLv3, owl-gen-patches.
//
// - Every device build (web/syx/index.json): split into sysex messages, an OpenWare upload, its data (the 8-to-7
//   packing undone) the index's length with the index's CRC-32, as the CRC message says.
// - The messages: RUN is F0 7D 52 12 F7; a request is REQUEST_SETTINGS (CC 67) with the command; a reply reads as
//   its command and text.
// - OwlMidi on a fake Web MIDI (the ports "OWL-Genius"): connect asks for sysex and the firmware version; load sends
//   the upload's messages as they are, in order, then RUN, then the program's message and stats requests; never a
//   store, flash, erase, settings or reset command (nothing written to the device); a file that is not an upload is
//   refused before anything is sent; no OWL port is an error.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const WEB = path.join(ROOT, "web");
const M = await import(path.join(WEB, "owl-midi.js"));
const fails = [];
const expect = (c, what) => { if (!c) fails.push(what); };

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const decode7 = (s) => { const out = []; for (let i = 0; i < s.length; i += 8) { const g = s.subarray(i, i + 8); for (let j = 1; j < g.length; j++) out.push(g[j] | (((g[0] >> (j - 1)) & 1) << 7)); } return Uint8Array.from(out); };

// ---------------------------------------------------------------- the builds
const index = JSON.parse(fs.readFileSync(path.join(WEB, "syx", "index.json"), "utf8"));
let builds = 0;
for (const [model, e] of Object.entries(index)) {
  const msgs = M.splitSysex(new Uint8Array(fs.readFileSync(path.join(WEB, e.file))));
  expect(M.isUpload(msgs), `${model}: not an OpenWare upload`);
  const data = Uint8Array.from(msgs.slice(1, -1).flatMap((m) => [...decode7(m.subarray(9, -1))])).subarray(0, e.bytes);
  const crc = decode7(msgs[msgs.length - 1].subarray(9, -1));
  const said = ((crc[0] << 24) | (crc[1] << 16) | (crc[2] << 8) | crc[3]) >>> 0;
  expect(data.length === e.bytes && crc32(data).toString(16).padStart(8, "0") === e.crc && said.toString(16).padStart(8, "0") === e.crc,
    `${model}: ${data.length} bytes, CRC ${crc32(data).toString(16)} (says ${said.toString(16)}), the index ${e.bytes} ${e.crc}`);
  expect(msgs.every((m) => m.length <= 256), `${model}: a message over 256 bytes`);
  builds++;
}

// ---------------------------------------------------------------- the messages
expect(JSON.stringify(M.runMessage()) === "[240,125,82,18,247]", "RUN is not F0 7D 52 12 F7");
expect(JSON.stringify(M.requestMessage(M.SYSEX.FIRMWARE_VERSION)) === "[176,67,32]", "the firmware request is not CC 67 32");
const r = M.readReply(Uint8Array.from([0xf0, 0x7d, 0x52, 0x20, ..."OWL-Genius v23.4".split("").map((c) => c.charCodeAt(0)), 0, 0xf7]));
expect(r && r.cmd === 0x20 && r.text === "OWL-Genius v23.4", `a reply reads as ${JSON.stringify(r)}`);
expect(M.readReply(Uint8Array.from([0xb0, 1, 2])) === null, "a control change reads as a reply");

// ---------------------------------------------------------------- OwlMidi on a fake device
const FORBIDDEN = [0x11, 0x13, 0x14, 0x15, 0x16, 0x17, 0x7d, 0x7e]; // store, flash, erase, settings reset/store, save, reset, bootloader
function fakeMidi(name = "OWL-Genius") {
  const sent = [], output = { name, state: "connected", send: (m) => sent.push(Array.from(m)) }, input = { name, onmidimessage: null };
  const access = { inputs: new Map([["i", input]]), outputs: new Map([["o", output]]), onstatechange: null };
  return { sent, input, access };
}
const setNavigator = (v) => Object.defineProperty(globalThis, "navigator", { value: v, configurable: true, writable: true });
const file = Object.values(index)[0].file, bytes = new Uint8Array(fs.readFileSync(path.join(WEB, file)));
globalThis.fetch = async (url) => ({ ok: url === file || url === "bad.syx", status: 200, arrayBuffer: async () => (url === file ? bytes : Uint8Array.from([1, 2, 3])).buffer });
{
  const f = fakeMidi();
  let asked = null;
  setNavigator({ requestMIDIAccess: async (o) => { asked = o; return f.access; } });
  const o = new M.OwlMidi(), replies = [];
  o.onreply = (x) => replies.push(x);
  const name = await o.connect();
  expect(asked && asked.sysex === true, "connect did not ask for sysex");
  expect(name === "OWL-Genius" && o.connected, `connect found ${name}`);
  expect(JSON.stringify(f.sent) === "[[176,67,32]]", `connect sent ${JSON.stringify(f.sent)}`);
  f.input.onmidimessage({ data: Uint8Array.from([0xf0, 0x7d, 0x52, 0x22, 0x68, 0x69, 0xf7]) });
  expect(replies.length === 1 && replies[0].cmd === 0x22 && replies[0].text === "hi", `the reply heard: ${JSON.stringify(replies)}`);
  f.sent.length = 0;
  let last = 0;
  const n = await o.load(file, (i, total) => { last = i; expect(total === M.splitSysex(bytes).length, "progress total"); });
  const want = M.splitSysex(bytes).map((m) => Array.from(m));
  expect(n === want.length && last === n, `load sent ${n} messages, progress to ${last}`);
  expect(JSON.stringify(f.sent.slice(0, n)) === JSON.stringify(want), "load did not send the upload's messages as they are, in order");
  expect(JSON.stringify(f.sent[n]) === JSON.stringify(M.runMessage()), `after the upload: ${JSON.stringify(f.sent[n])}, not RUN`);
  const after = f.sent.slice(n + 1);
  expect(after.length === 8 && after.every((m) => m[0] === 0xb0 && m[1] === 67 && (m[2] === 0x22 || m[2] === 0x24)), `after RUN: ${JSON.stringify(after)}`);
  const bad = f.sent.filter((m) => m[0] === 0xf0 && FORBIDDEN.includes(m[3]));
  expect(!bad.length, `a store, flash or reset command was sent: ${JSON.stringify(bad.map((m) => m.slice(0, 5)))}`);
  f.sent.length = 0;
  let refused = null;
  try { await o.load("bad.syx"); } catch (e) { refused = e.message; }
  expect(refused && /not an OWL patch upload/.test(refused) && !f.sent.length, `a bad file: ${refused}, sent ${f.sent.length}`);
}
{
  const f = fakeMidi("Some Synth");
  setNavigator({ requestMIDIAccess: async () => f.access });
  let err = null;
  try { await new M.OwlMidi().connect(); } catch (e) { err = e.message; }
  expect(err && /no OWL device/.test(err), `no OWL port: ${err}`);
}

if (fails.length) {
  console.error(`test-owl-midi: ${fails.length} failure(s):\n  ${fails.join("\n  ")}`);
  process.exit(1);
}
console.log(`test-owl-midi: ok (${builds} device builds checked; connect, load and RUN on a fake device, no store)`);
