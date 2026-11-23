#!/usr/bin/env node
// test-rack-budget.mjs: the rack's CPU budget (task R5; web/owl-worklet.js's timing and watchdog, web/rack-budget.js's
// estimate), in node, no browser, for the gate (scripts/check.sh; under a second). GPLv3, owl-gen-patches.
//
// - Timing: each build's share of the quantum in the meter (`slots[s].cpu`) is its WEB_processBlock time over
//   128 / sampleRate, averaged over the window (about a second), and the rack's `cpu` is their sum; before the
//   first whole window the share so far; a module has none; the slotless (one-device) meter has `cpu` too; without
//   `performance` in the scope the worklet times with Date.now.
// - The watchdog: a light rack is never unloaded; with a test limit set low the newest build is unloaded after two
//   whole seconds over it, with an `overload` message then the unload's `cables` answer, and the rack runs on; the
//   only build is never unloaded; a build heavy for its first 4 s (V8's transient, D139) is not unloaded with the
//   default grace, and is with no grace; one heavy for good is unloaded once its grace and hold have passed; a
//   `budget` message is answered and `limit: null` turns the watchdog off.
// - The estimate (web/rack-budget.js) on fixed tables: the ratio over the builds past their transient (1 when none,
//   or under MIN_BASIS), the young builds counted by their estimate, the refusal and its message, a model change
//   (`replaces`) not counting the slot it replaces, an unknown build at the table's median, the share's format.
//
// The worklet is evaluated as scripts/rack-cost.mjs does (its text, in this realm), with a clock of the test's own:
// each build's WEB_processBlock is wrapped to advance it by the cost the test gives, so the figures are exact.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const WEB = path.join(ROOT, "web");
const budget = await import(path.join(WEB, "rack-budget.js"));
const { positionOf } = await import(path.join(WEB, "devices.js"));
const data = JSON.parse(fs.readFileSync(path.join(WEB, "data", "models.json"), "utf8"));
const TEXT = fs.readFileSync(path.join(WEB, "owl-worklet.js"), "utf8");

const fails = [], notes = [];
const expect = (cond, what) => { if (!cond) fails.push(what); };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

const RATE = 48000, QMS = 128 / RATE * 1000, WIN = RATE / 128; // 2.667 ms, 375 quanta a second

/** The worklet's processor class, with `perf` as its scope's `performance` (undefined: none). */
function worklet(perf) {
  let cls = null;
  const Base = class { constructor() { this.posts = []; this.port = { postMessage: (m) => this.posts.push(m), onmessage: null }; } };
  new Function("AudioWorkletProcessor", "registerProcessor", "sampleRate", "currentTime", "performance", TEXT)(
    Base, (n, c) => { cls = c; }, RATE, 0, perf);
  return cls;
}
let T = 0; // the test's clock, in ms
const Owl = worklet({ now: () => T });

const model = (id) => data.models.find((m) => m.model === id);
const clamp = (v) => Math.min(1, Math.max(0, v));
const codes = new Map();
const codeOf = (m) => {
  if (!codes.has(m.model)) codes.set(m.model, fs.readFileSync(path.join(WEB, m.files.faust), "utf8"));
  return codes.get(m.model);
};
const defaults = (m) => Object.fromEntries(m.parameters.map((p) => [p.pid, clamp(positionOf(p, p.init))]));
const LIGHT = [model("bernoulli-gate"), model("lp_butterworth"), model("hp_butterworth")];

/** A rack playing the bass line: `put(slot, m, cost)` loads a build whose quantum takes `cost(age)` ms of the
 * test's clock (age: its quanta since the load), `run(n)` processes n quanta. */
function rack(P = new Owl()) {
  const out = [new Float32Array(128), new Float32Array(128)];
  P.run = (n) => { for (let i = 0; i < n; i++) P.process([[]], [out]); };
  P.put = async (slot, m, cost) => {
    const done = P.message({ type: "load", id: slot, slot, code: codeOf(m), values: defaults(m) });
    if (P.queue.length) P.run(1);
    await done;
    const b = P.slots.get(slot);
    if (!b || b.kind !== "build") throw new Error(`${m.model} into slot ${slot}: ${JSON.stringify(P.posts.slice(-1))}`);
    const M = b.p.Module, f = M._WEB_processBlock;
    let age = 0;
    M._WEB_processBlock = (a, z) => { T += cost(age++); return f(a, z); };
  };
  P.meters = () => P.posts.filter((x) => x.type === "meter");
  P.of = (type) => P.posts.filter((x) => x.type === type);
  return P;
}
const fixed = (ms) => () => ms;

// ---------------------------------------------------------------- timing

{
  const P = rack();
  await P.put(1, LIGHT[0], fixed(0.5));
  await P.put(2, LIGHT[1], fixed(0.25));
  P.message({ type: "load", id: 9, slot: 3, module: "speaker" });
  P.run(30);
  // before the first whole window: the share so far
  let m = P.meters().pop();
  expect(m && near(m.slots[1].cpu, 0.5 / QMS) && near(m.slots[2].cpu, 0.25 / QMS), `partial window: ${m && JSON.stringify([m.slots[1].cpu, m.slots[2].cpu])}`);
  P.run(WIN + 30);
  m = P.meters().pop();
  expect(near(m.slots[1].cpu, 0.1875) && near(m.slots[2].cpu, 0.09375), `window: slot shares ${m.slots[1].cpu}, ${m.slots[2].cpu}, not 0.1875, 0.09375`);
  expect(near(m.cpu, m.slots[1].cpu + m.slots[2].cpu), `the rack's cpu ${m.cpu} is not the sum of its slots`);
  expect(m.slots[3].kind === "speaker" && m.slots[3].cpu === undefined, `a module has a cpu: ${JSON.stringify(m.slots[3])}`);
  expect(m.slots[1].age > 1 && m.slots[1].age < 1.2, `slot 1's age ${m.slots[1].age} s`);
  // a cost that changes: the next whole window has the new share
  P.slots.get(1).p.Module._WEB_processBlock = ((f) => (a, z) => { T += 1; return f(a, z); })(P.slots.get(1).p.Module._WEB_processBlock);
  P.run(2 * WIN);
  m = P.meters().pop();
  expect(near(m.slots[1].cpu, 1.5 / QMS), `a heavier slot 1: ${m.slots[1].cpu}, not ${1.5 / QMS}`);
  expect(P.of("overload").length === 0, "the timing rack was unloaded");
  // the slotless page: one build, the meter's cpu at the top
  const S = rack();
  await S.put(0, LIGHT[2], fixed(0.8));
  S.run(WIN + 20);
  m = S.meters().pop();
  expect(near(m.cpu, 0.3) && near(m.slots[0].cpu, 0.3), `slotless: cpu ${m.cpu}`);
  notes.push("per-slot shares and their sum");
}

// Date.now where the scope has no performance
{
  const P = rack(new (worklet(undefined))());
  await P.put(1, LIGHT[0], fixed(0));
  P.run(WIN + 20);
  const m = P.meters().pop();
  expect(Number.isFinite(m.cpu) && m.cpu >= 0 && m.slots[1].cpu === m.cpu, `Date.now: cpu ${m.cpu}`);
}

// ---------------------------------------------------------------- the watchdog

const seconds = (P) => P.quanta / WIN;

// a light rack: 7.5%, default limit, 12 s
{
  const P = rack();
  await P.put(1, LIGHT[0], fixed(0.1));
  await P.put(2, LIGHT[1], fixed(0.1));
  P.run(12 * WIN);
  expect(P.of("overload").length === 0 && P.slots.size === 2, `a light rack: ${JSON.stringify(P.of("overload"))}`);
}

// a test limit set low: 5%, no grace; the newest (slot 2) goes after two whole windows over it
{
  const P = rack();
  P.message({ type: "budget", id: 5, limit: 0.05, grace: 0 });
  const ans = P.of("budget").pop();
  expect(ans && ans.id === 5 && ans.limit === 0.05 && ans.grace === 0 && ans.hold === 2, `budget answer ${JSON.stringify(ans)}`);
  await P.put(1, LIGHT[0], fixed(0.1));
  P.run(10);
  await P.put(2, LIGHT[1], fixed(0.1));
  const born = P.quanta;
  let at = null;
  for (let i = 0; i < 6 * WIN && at === null; i++) { P.run(1); if (P.of("overload").length) at = P.quanta; }
  const ov = P.of("overload")[0];
  expect(ov && ov.slot === 2 && near(ov.limit, 0.05) && near(ov.cpu, 0.075) && near(ov.slots[1], 0.0375),
    `low limit: overload ${JSON.stringify(ov)}`);
  expect(at !== null && at - born >= 2 * WIN && at - born <= 3 * WIN, `low limit: unloaded ${at === null ? "never" : `${((at - born) / WIN).toFixed(2)} s after the load`}`);
  expect(ov && /^\S+ was unloaded: the rack took 7\.5% of the audio thread for 2 s, over its limit of 5\.0%$/.test(ov.message), `message: ${ov && ov.message}`);
  const after = P.posts[P.posts.indexOf(ov) + 1];
  expect(after && after.type === "cables" && after.slot === 2 && Array.isArray(after.run) && after.run.join() === "1",
    `the overload's unload answer: ${JSON.stringify(after)}`);
  expect(!P.slots.has(2) && P.slots.has(1) && !P.order.includes(2), "slot 2 not unloaded");
  // the rack runs on, a single build: no second unload
  P.run(6 * WIN);
  const m = P.meters().pop();
  expect(P.of("overload").length === 1 && m.slots[1] && !m.slots[2], `after the unload: ${P.of("overload").length} overloads`);
  notes.push(`a low limit unloads the newest after ${((at - born) / WIN).toFixed(1)} s`);
}

// the only build is never unloaded
{
  const P = rack();
  await P.put(1, LIGHT[0], fixed(2.4));
  P.run(10 * WIN);
  expect(P.of("overload").length === 0 && P.slots.has(1), "the only build was unloaded");
}

// the transient: 90% for its first 4 s, then light; spared with the default grace, unloaded with none
for (const grace of [undefined, 0]) {
  const P = rack();
  if (grace !== undefined) P.message({ type: "budget", grace });
  await P.put(1, LIGHT[0], fixed(0.1));
  P.run(2 * WIN);
  await P.put(2, LIGHT[1], (age) => (age < 4 * WIN ? 2.4 : 0.1));
  P.run(12 * WIN);
  const ov = P.of("overload");
  if (grace === undefined) expect(ov.length === 0 && P.slots.size === 2, `the transient with the default grace: ${JSON.stringify(ov)}`);
  else expect(ov.length === 1 && ov[0].slot === 2, `the transient with no grace: ${JSON.stringify(ov)}`);
}
notes.push("a 4 s transient spared");

// heavy for good: unloaded once the grace (5 s) and the hold (2 s) have passed
{
  const P = rack();
  await P.put(1, LIGHT[0], fixed(0.1));
  P.run(WIN / 2);
  await P.put(2, LIGHT[1], fixed(2.4));
  const born = P.quanta;
  let at = null;
  for (let i = 0; i < 12 * WIN && at === null; i++) { P.run(1); if (P.of("overload").length) at = P.quanta; }
  const s = at === null ? null : (at - born) / WIN;
  expect(s !== null && s >= 7 && s <= 8.5 && P.of("overload")[0].slot === 2, `heavy for good: unloaded ${s === null ? "never" : `after ${s.toFixed(2)} s`}`);
  notes.push(`a heavy build unloaded after ${s && s.toFixed(1)} s`);
}

// the watchdog off
{
  const P = rack();
  P.message({ type: "budget", limit: null });
  expect(P.of("budget").pop().limit === null, "limit null not answered");
  await P.put(1, LIGHT[0], fixed(2.4));
  await P.put(2, LIGHT[1], fixed(2.4));
  P.run(10 * WIN);
  expect(P.of("overload").length === 0 && P.slots.size === 2, "the watchdog off still unloaded");
}

// ---------------------------------------------------------------- the estimate (web/rack-budget.js)

{
  const t = { costs: { a: { faust: { share: 0.1, start: 0.5 } }, b: { faust: { share: 0.2 } },
    c: { gen: { share: 0.02 } }, d: { gen: { share: 0.004 } } } };
  const { machineRatio, estimate, rackShare, checkLoad, formatShare, LIMIT, YOUNG_S } = budget;
  expect(LIMIT === 0.7 && YOUNG_S === 5, `LIMIT ${LIMIT}, YOUNG_S ${YOUNG_S}`);
  expect(machineRatio(t, []) === 1 && near(estimate(t, { model: "a", route: "faust" }).share, 0.1), "no running: ratio 1");
  const a2 = [{ slot: 1, model: "a", route: "faust", cpu: 0.2, age: 10 }];
  expect(near(machineRatio(t, a2), 2) && near(estimate(t, { model: "b", route: "faust" }, a2).share, 0.4), `ratio 2: ${machineRatio(t, a2)}`);
  // a sum of ratios: (0.2 + 0.1) / (0.1 + 0.02)
  const mix = [...a2, { slot: 2, model: "c", route: "gen", cpu: 0.1, age: 6 }];
  expect(near(machineRatio(t, mix), 0.3 / 0.12), `two running: ratio ${machineRatio(t, mix)}`);
  // a young build: not in the ratio, counted at its estimate
  const young = [{ slot: 1, model: "a", route: "faust", cpu: 0.5, age: 1 }];
  expect(machineRatio(t, young) === 1 && near(rackShare(t, young), 0.1), `young: ratio ${machineRatio(t, young)}, rack ${rackShare(t, young)}`);
  expect(machineRatio(t, [{ ...young[0], age: undefined, young: false }]) === 5, "young: false not taken");
  // under MIN_BASIS: 1
  expect(machineRatio(t, [{ slot: 1, model: "d", route: "gen", cpu: 0.04, age: 9 }]) === 1, "under MIN_BASIS");
  expect(near(machineRatio(t, [{ slot: 1, model: "c", route: "gen", cpu: 0.05, age: 9 }]), 2.5), "over MIN_BASIS");
  // the refusal: a at 40% measured (ratio 4), b estimated at 80%
  const a4 = [{ slot: 1, model: "a", route: "faust", cpu: 0.4, age: 20 }];
  const r = checkLoad(t, { model: "b", route: "faust" }, a4);
  expect(!r.ok && near(r.share, 0.8) && near(r.rack, 0.4) && r.message === "b would take about 80% of the audio thread; the rack is at 40% of 70%",
    `refusal: ${JSON.stringify(r)}`);
  const ok = checkLoad(t, { model: "c", route: "gen", name: "c (Gen)" }, a4);
  expect(ok.ok && near(ok.share, 0.08) && ok.message === null, `c fits: ${JSON.stringify(ok)}`);
  expect(!checkLoad(t, { model: "c", route: "gen", name: "c (Gen)" }, a4, { limit: 0.45 }).ok, "a low limit not applied");
  expect(checkLoad(t, { model: "c", route: "gen", name: "c (Gen)" }, a4, { limit: 0.45 }).message ===
    "c (Gen) would take about 8.0% of the audio thread; the rack is at 40% of 45%", "the message with a name and a limit");
  // a model change: slot 1 from a to b, its own share not counted
  // (the ratio over both, the replaced one included: 0.48 / 0.12)
  const two = [...a4, { slot: 2, model: "c", route: "gen", cpu: 0.08, age: 30 }];
  const ch = checkLoad(t, { model: "b", route: "faust" }, two, { replaces: 1, limit: 0.9 });
  expect(ch.ok && near(ch.rack, 0.08) && near(ch.share, 0.8), `model change: ${JSON.stringify(ch)}`);
  expect(!checkLoad(t, { model: "b", route: "faust" }, two, { limit: 0.9 }).ok, "a load counted as a model change");
  // an unknown build: the table's median share (0.02 of 0.004, 0.02, 0.1, 0.2)
  const u = estimate(t, { model: "zz", route: "faust" });
  expect(!u.known && near(u.share, 0.1), `unknown: ${JSON.stringify(u)}`);
  expect(formatShare(0.018) === "1.8%" && formatShare(0.48) === "48%" && formatShare(0.7) === "70%" && formatShare(0) === "0.0%", "formatShare");
  // the real table: delays-delays Faust alone is its share
  const real = JSON.parse(fs.readFileSync(path.join(WEB, "data", "rack-cost.json"), "utf8"));
  const dd = checkLoad(real, { model: "delays-delays", route: "faust" }, []);
  expect(dd.ok && dd.known && near(dd.share, real.costs["delays-delays"].faust.share), `delays-delays: ${JSON.stringify(dd)}`);
  notes.push("the estimate's ratio, refusal and model change");
}

console.log(`test-rack-budget: ${notes.join(", ")}; ${fails.length ? "FAIL" : "ok"}`);
for (const f of fails.slice(0, 40)) console.log(`  ${f}`);
process.exit(fails.length ? 1 : 0);
