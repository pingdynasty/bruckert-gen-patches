#!/usr/bin/env node
// test-rack-cpu.mjs: the rack page's CPU budget glue (web/rack-cpu.js, task R5's page half, D160-D163), in node, no
// browser, for the gate (scripts/check.sh; well under a second). GPLv3, owl-gen-patches.
//
// - runningOf: a loaded device in the meter has its measured share and age; one loading (its build not the row's
//   model or route), not in the meter, or with no meter counts as young; the player and the speaker are left out.
// - refusal: a load past the limit is refused with checkLoad's message, a model change does not count the slot it
//   replaces; no table, a build the table lacks and the watchdog off (limit null) never refuse; the limit follows
//   the worklet's `budget` answer.
// - showCpu: the devices' shares as "CPU 12%" / "CPU 1.8%" / "CPU -", the rack's line their sum and the limit, at
//   most once a second unless forced, "-" when stopped.
// The page's own behaviour (the row unchanged after a refusal, the overload's removal) is tools/webtest's rack CPU
// check.
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { cpu, setBudget, runningOf, refusal, showCpu, cpuText, rackText, fetchCosts } = await import(path.join(ROOT, "web", "rack-cpu.js"));

const fails = [], notes = [];
const expect = (ok, what) => { if (!ok) fails.push(what); };

const table = { costs: { a: { faust: { share: 0.2 }, gen: { share: 0.3 } }, b: { faust: { share: 0.4 } } } };
const dev = (slot, model, route, loaded = true) => ({ slot, kind: "device", model: { model }, route,
  loaded: loaded ? { model, route } : null });
const row = [{ slot: 0, kind: "player" }, dev(1, "a", "faust"), dev(2, "b", "faust"), dev(3, "a", "gen", false), { slot: 4, kind: "speaker" }];
const meter = { slots: { 0: { kind: "player", peak: [0, 0] }, 1: { kind: "build", cpu: 0.25, age: 9 }, 2: { kind: "build", cpu: 0.1, age: 2 },
  3: { kind: "build", cpu: 0.5, age: 30 } } };

{
  const r = runningOf(row, meter);
  expect(r.length === 3, `runningOf: ${r.length} builds`);
  expect(r[0].cpu === 0.25 && r[0].age === 9 && !r[0].young, `runningOf: the loaded one ${JSON.stringify(r[0])}`);
  expect(r[1].cpu === 0.1 && r[1].age === 2, `runningOf: the young one keeps its figures ${JSON.stringify(r[1])}`);
  expect(r[2].young && r[2].cpu === undefined, `runningOf: the loading one ${JSON.stringify(r[2])}`);
  expect(runningOf(row, null).every((x) => x.young), "runningOf: no meter, every build young");
  notes.push("runningOf");
}

{
  cpu.table = table;
  setBudget({ limit: 0.7 });
  // the rack: 0.25 (measured, past its transient; ratio 0.25 / 0.2 = 1.25) + b young at 0.4 x 1.25 + a/gen loading at 0.3 x 1.25 = 1.125
  const no = refusal(row, meter, { model: "a", route: "faust" });
  expect(typeof no === "string" && /^a would take about 25% of the audio thread; the rack is at 113% of 70%$/.test(no), `refusal: ${no}`);
  expect(cpu.refused && cpu.refused.build.model === "a", "refusal: kept in cpu.refused");
  const light = [{ slot: 0, kind: "player" }, dev(1, "a", "faust")];
  expect(refusal(light, meter, { model: "a", route: "gen" }) === null && cpu.refused === null, "refusal: a load that fits");
  // a model change of slot 1 (a -> b): the rack without slot 1 is 0, b alone 0.4 x 1.25 = 50%
  expect(refusal(light, meter, { model: "b", route: "faust" }, 1) === null, "refusal: a model change counts its own slot");
  expect(refusal(light, meter, { model: "b", route: "faust" }) !== null, "refusal: the same as a load is refused (25% + 50% > 70%)");
  expect(refusal(row, meter, { model: "zz", route: "faust" }) === null, "refusal: a build the table lacks is let in");
  setBudget({ limit: 2 });
  expect(refusal(row, meter, { model: "a", route: "faust" }) === null, "refusal: the budget answer's limit");
  setBudget({ limit: "x" });
  expect(cpu.limit === 2, "setBudget: a bad limit is ignored");
  setBudget({ limit: null });
  expect(refusal(row, meter, { model: "b", route: "faust" }) === null, "refusal: the watchdog off");
  setBudget({ limit: 0.7 });
  cpu.table = null;
  expect(refusal(row, meter, { model: "b", route: "faust" }) === null, "refusal: no table");
  notes.push("refusal");
}

{
  // a missing file: the table null, a problem to show, never fetched twice
  cpu.table = undefined;
  const saved = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; return { ok: false, status: 404 }; };
  await fetchCosts();
  await fetchCosts();
  globalThis.fetch = saved;
  expect(cpu.table === null && /HTTP 404/.test(cpu.problem || "") && calls === 1, `fetchCosts: ${cpu.table} ${cpu.problem} ${calls}`);
  notes.push("a missing cost file");
}

{
  const el = () => ({ textContent: "", classList: { on: false, toggle(_, v) { this.on = v; } } });
  const r = [dev(1, "a", "faust"), dev(2, "b", "faust")];
  for (const s of r) s.cpuEl = el();
  const rackEl = el();
  cpu.last = -Infinity;
  showCpu(r, { slots: { 1: { kind: "build", cpu: 0.123 }, 2: { kind: "build", cpu: 0.018 } } }, { now: 1000, rackEl });
  expect(r[0].cpuEl.textContent === "CPU 12%" && r[1].cpuEl.textContent === "CPU 1.8%", `showCpu: ${r[0].cpuEl.textContent}, ${r[1].cpuEl.textContent}`);
  expect(rackEl.textContent === "CPU 14% of 70%" && !rackEl.classList.on, `showCpu: the rack ${rackEl.textContent}`);
  showCpu(r, { slots: { 1: { kind: "build", cpu: 0.9 } } }, { now: 1500, rackEl });
  expect(r[0].cpuEl.textContent === "CPU 12%", "showCpu: changed within a second");
  showCpu(r, { slots: { 1: { kind: "build", cpu: 0.9 } } }, { now: 2000, rackEl });
  expect(r[0].cpuEl.textContent === "CPU 90%" && r[1].cpuEl.textContent === "CPU -" && rackEl.classList.on, "showCpu: a second later, over the limit");
  showCpu(r, null, { force: true, now: 2001, rackEl });
  expect(r[0].cpuEl.textContent === "CPU -" && rackEl.textContent === "CPU - of 70%", `showCpu: stopped ${rackEl.textContent}`);
  expect(cpuText(0) === "CPU 0.0%" && rackText(null) === "CPU - of 70%", "cpuText, rackText");
  notes.push("showCpu");
}

console.log(`test-rack-cpu: ${notes.join(", ")}; ${fails.length ? "FAIL" : "ok"}`);
for (const f of fails) console.log(`  ${f}`);
process.exit(fails.length ? 1 : 0);
