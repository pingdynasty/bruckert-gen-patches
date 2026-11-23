#!/usr/bin/env node
// test-rack-cost.mjs: scripts/rack-cost.mjs --check (the CPU cost table, web/data/rack-cost.json) passes on the
// committed table and fails when a build of the page is missing from it, when it has one the page does not, and
// when a figure is broken. No timing; for the gate (scripts/check.sh; under a second). GPLv3, owl-gen-patches.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SCRIPT = path.join(ROOT, "scripts", "rack-cost.mjs");
const COST = path.join(ROOT, "web", "data", "rack-cost.json");
const MODELS = path.join(ROOT, "web", "data", "models.json");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rack-cost-"));
const fails = [];

function run(extra) {
  const r = spawnSync(process.execPath, [SCRIPT, "--check", ...extra], { encoding: "utf8" });
  return { code: r.status, err: r.stderr || "" };
}
function variant(name, change, models) {
  const cost = JSON.parse(fs.readFileSync(COST, "utf8"));
  change(cost);
  const f = path.join(tmp, `${name}.json`);
  fs.writeFileSync(f, JSON.stringify(cost));
  return models ? ["--file", f, "--models", models] : ["--file", f];
}
function expectFail(what, extra, word) {
  const r = run(extra);
  if (r.code === 0) fails.push(`${what}: --check passed`);
  else if (!r.err.includes(word)) fails.push(`${what}: --check failed without saying "${word}" (${r.err.trim()})`);
}

try {
  const ok = run([]);
  if (ok.code !== 0) fails.push(`the committed table fails --check: ${ok.err.trim()}`);
  // a build of the page missing: one route of one model, then a whole model
  expectFail("a route missing", variant("route", (c) => { delete c.costs["delays-delays"].gen; }), "delays-delays.gen: missing");
  expectFail("a model missing", variant("model", (c) => { delete c.costs["ufo-core"]; }), "ufo-core.faust: missing");
  // a build the page does not have: a new route, a new model
  expectFail("an extra route", variant("xroute", (c) => { c.costs.ufo.max = { share: 0.01, p90: 0.01, start: 0.01 }; }), "ufo.max: not a build");
  expectFail("an extra model", variant("xmodel", (c) => { c.costs["no-such-model"] = { faust: { share: 0.01, p90: 0.01, start: 0.01 } }; }), "no-such-model.faust: not a build");
  // a model on the page with no cost: the page's data gains a model the table does not have
  const models = JSON.parse(fs.readFileSync(MODELS, "utf8"));
  const m = models.models.find((x) => x.model === "ufo");
  models.models.push({ ...m, model: "ufo-two" });
  const mf = path.join(tmp, "models.json");
  fs.writeFileSync(mf, JSON.stringify(models));
  expectFail("a new model on the page", ["--file", COST, "--models", mf], "ufo-two.faust: missing");
  // broken figures and fields
  expectFail("a non-finite share", variant("nan", (c) => { c.costs.ufo.faust.share = null; }), "ufo.faust: share");
  expectFail("a p90 under the median", variant("p90", (c) => { c.costs.ufo.faust.p90 = c.costs.ufo.faust.share / 2; }), "ufo.faust: p90");
  expectFail("no machine", variant("machine", (c) => { delete c.machine; }), "no machine");
  expectFail("another block size", variant("block", (c) => { c.block = 32; }), "block 32");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

for (const f of fails) console.error(`test-rack-cost: ${f}`);
if (fails.length) process.exit(1);
console.log("test-rack-cost: ok (--check passes on the table, fails on 9 broken ones)");
