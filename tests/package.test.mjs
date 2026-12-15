// Copyright (c) 2026 aardcentaur
// SPDX-License-Identifier: GPL-3.0-only

// With the Aardwolf client package in external/ (`make external`) and the
// stock install in the stock tree's external/: the stock builder's check
// passes, the bundle lays, and its notices are complete. Skipped, saying
// why, when either input is absent.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { here, ROOT, stock, TREE } from "./stock.mjs";

const { inputProblems, loadRules, readSources } = await stock("tools/bundle/rules.mjs");
const { layBundle, noticesText, preloadedNotices } = await stock("tools/bundle/layers.mjs");
const { buildLicenseEntry } = await stock("tools/bundle/preloaded-client.mjs");

const PACKAGE = here("external", "aardwolfclientpackage");
const STOCK_INSTALL = path.join(TREE, "external", "mushclient");
const FOLDERS = new Map([
  ["mushclient", path.join(TREE, "external")],
  ["aardwolfclientpackage", here("external")],
]);

/** Why the inputs cannot be read, or null when both are here. */
function absent() {
  if (!existsSync(PACKAGE)) {
    return "external/aardwolfclientpackage is absent (make external fetches it)";
  }
  if (!existsSync(STOCK_INSTALL)) {
    return `${STOCK_INSTALL} is absent (the stock tree's make external fetches it)`;
  }
  return null;
}

test("the stock builder's check passes for aardwolf.json and both lists", (t) => {
  const why = absent();
  if (why !== null) return t.skip(why);
  const r = spawnSync(process.execPath, [
    "--disable-warning=ExperimentalWarning",
    path.join(TREE, "tools/bundle/preloaded-client.mjs"),
    "--check",
    "aardwolf.json",
    "--as",
    "local",
    "--external",
    path.join(TREE, "external.json"),
    "--external",
    "external.json",
  ], { cwd: ROOT, encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test("the bundle lays from the pinned inputs, with the pinned license text and every notice", (t) => {
  const why = absent();
  if (why !== null) return t.skip(why);
  const rules = loadRules(here("aardwolf.json"), { name: "aardwolf.json" });
  const external = (name) => FOLDERS.get(name);
  const sources = readSources([path.join(TREE, "external.json"), here("external.json")]);
  assert.deepEqual(inputProblems(rules, sources, external), []);
  const laid = layBundle(rules, external);
  assert.ok(laid.entries.length > 0);
  assert.deepEqual(laid.layers.map((l) => l.name), [
    "Stock MUSHclient install",
    "Aardwolf client package",
  ]);
  for (const l of laid.layers) assert.ok(l.inBundle > 0, l.name);
  const license = buildLicenseEntry(rules, laid);
  assert.ok("entry" in license, license.problem);
  // Every notice the rules name has its texts in the bundle.
  const text = noticesText(rules, laid, "aardwolf.json");
  assert.match(text, /^FILES PRELOADED IN THIS BUILD\n/);
  for (const n of rules.notices) assert.ok(text.includes(`\n${n.name}\n`), n.name);
  const thirdParty = readFileSync(path.join(TREE, "THIRD_PARTY_NOTICES.txt"), "utf8");
  const shown = preloadedNotices(rules, laid, thirdParty, "aardwolf.json");
  // Rows of one name in the base and the edition are one entry, the base's order first.
  assert.deepEqual(shown.entries.map((e) => e.name), [
    ...new Set(rules.notices.map((n) => n.name)),
  ]);
  for (const e of shown.entries) assert.ok(e.texts > 0, e.name);
});
