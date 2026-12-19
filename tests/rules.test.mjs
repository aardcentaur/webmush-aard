// Copyright (c) 2026 aardcentaur
// SPDX-License-Identifier: GPL-3.0-only

// The Aardwolf rules file and the files it names: what the stock tools
// accept, and the edition's, the client's and the relay's settings as they
// are.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { here, ROOT, stock, TREE } from "./stock.mjs";

const {
  loadRules,
  neverReplacedProblem,
  PLACEHOLDER_ADDRESS,
  readSources,
  rulesProblems,
  unfilledCredits,
} = await stock("tools/bundle/rules.mjs");
const { leadLines, licenseHeading } = await stock("tools/bundle/layers.mjs");
const { iconFor } = await stock("tools/bundle/preloaded-client.mjs");
const { defaultsToml, programName, readDefaults } = await stock("tools/release/defaults.mjs");

const RULES = here("aardwolf.json");
const own = () => JSON.parse(readFileSync(RULES, "utf8"));
const FACTS = {
  pageBuilt: "2026-01-02T03:04:05.000Z",
  bundleBytes: 12,
  bundleSha256: "ab",
  licenseTextBytes: 5,
  licenseTextSha256: "cd",
};

const sha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

test("aardwolf.json passes the stock check and names the base stock-install", () => {
  assert.deepEqual(rulesProblems(own(), "aardwolf.json"), []);
  const merged = loadRules(RULES, { name: "aardwolf.json" });
  assert.deepEqual(rulesProblems(merged, "aardwolf.json"), []);
  assert.equal(own().base, "stock-install");
  assert.ok(!("excludeExtensions" in own()) && !("neverReplaced" in own()));
  const base = JSON.parse(readFileSync(`${TREE}/tools/bundle/stock-install.json`, "utf8"));
  assert.deepEqual(merged.layers[0], base.layers[0]);
  assert.equal(merged.layers[0].name, "Stock MUSHclient install");
  assert.deepEqual(merged.excludeExtensions, base.excludeExtensions);
  assert.deepEqual(merged.notices.slice(0, base.notices.length), base.notices);
  assert.equal(merged.layers[1].name, "Aardwolf client package");
  assert.equal(merged.layers[1].input, "aardwolfclientpackage");
  // The base's files never replaced, accepted as the stock check reads them.
  assert.equal(neverReplacedProblem(merged, "aardwolf.json"), null);
  assert.deepEqual(merged.neverReplaced, { extensions: [".db"], folders: ["state"] });
});

test("the edition's settings and its credits: both layers, filled-in copyright lines", () => {
  const rules = loadRules(RULES, { name: "aardwolf.json" });
  const e = rules.edition;
  assert.equal(e.name, "WebMUSH Aardwolf Edition");
  assert.equal(e.license, "the GNU General Public License, version 3");
  assert.equal(e.licenseFile, "licenses\\gpl3.txt");
  assert.equal(e.licenseSha256, "3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986");
  assert.deepEqual(unfilledCredits(rules, "aardwolf.json"), []);
  assert.deepEqual(leadLines(rules), [
    "WebMUSH Aardwolf Edition is licensed under the GNU General Public License, version 3.",
    "Based on MUSHclient, Copyright 1995 onwards Nick Gammon, and the Aardwolf client " +
    "package, Copyright 2010-2020 Avi Kelman <fiendish @ Aardwolf MUD>.",
    "WebMUSH's own source code is under the MIT license.",
    "This program comes with no warranty. You may redistribute it under the terms of the GNU " +
    "General Public License, version 3, reproduced below.",
  ]);
  assert.equal(licenseHeading(rules), "GNU General Public License, version 3");
});

test("the client's and the relay's settings", () => {
  const rules = loadRules(RULES, { name: "aardwolf.json" });
  const c = rules.client;
  assert.equal(c.target, "aardwolf");
  assert.equal(c.title, "Aardwolf");
  assert.equal(c.world, "worlds\\Aardwolf.mcl");
  assert.deepEqual(c.skipPlugins, [
    "universal_text_to_speech.xml",
    "SAPI.xml",
    "Automatic_Backup.xml",
    "aard_package_update_checker.xml",
    "plugin_list.xml",
    "plugin_summary.xml",
  ]);
  // Typing is masked while the MUD has echo off, unless the player says otherwise.
  assert.equal(c.maskTypingDefault, true);
  // The relay's configuration is made with one of Aardwolf's own addresses, so
  // a first run needs nothing filled in.
  const { listen, address, webAccess = [], ...others } = rules.proxy;
  assert.deepEqual(others, {});
  assert.equal(listen, "127.0.0.1:8741");
  const aardwolf = [
    "aardwolf.org:23",
    "aardwolf.org:4000",
    "aardmud.org:23",
    "aardmud.org:4000",
    "aardmud.org:4010",
    "aardmud.org:4444",
    "aardmud.org:7777",
  ];
  assert.ok(
    aardwolf.includes(address),
    `"proxy.address" is ${address}, which is not one of ${aardwolf.join(", ")}`,
  );
  // The sites plugins may ask, if any: a list of HTTPS addresses.
  assert.ok(Array.isArray(webAccess));
  for (const site of webAccess) {
    assert.match(site, /^https:\/\/[^\s/]+\//, `"proxy.webAccess": ${site}`);
  }
});

test("the binary's defaults carry the rules file's client settings, unchanged", () => {
  const file = loadRules(RULES, { name: "aardwolf.json" });
  // A binary is given to others: without a source address its defaults are refused.
  if (file.edition.source === "") {
    assert.throws(
      () => defaultsToml(file, FACTS, "aardwolf.json"),
      /has no source address set in aardwolf\.json \("edition\.source"\)/,
    );
  }
  const rules = {
    ...file,
    edition: { ...file.edition, source: "https://example.org/webmush-source" },
  };
  const d = readDefaults(defaultsToml(rules, FACTS, "aardwolf.json"));
  assert.deepEqual(d.client, {
    target: rules.client.target,
    title: rules.client.title,
    world: rules.client.world,
    skip_plugins: rules.client.skipPlugins,
    mask_typing_default: true,
  });
  assert.deepEqual(d.binary, {
    name: "webmush-aardwolf",
    product: "WebMUSH Aardwolf Edition",
    license: "the GNU General Public License, version 3",
    source: rules.edition.source,
    lead: [...leadLines(rules), "Source code: https://example.org/webmush-source"],
    placeholder_address: PLACEHOLDER_ADDRESS,
    page_built: FACTS.pageBuilt,
    bundle_bytes: FACTS.bundleBytes,
    bundle_sha256: FACTS.bundleSha256,
    license_text_bytes: FACTS.licenseTextBytes,
    license_text_sha256: FACTS.licenseTextSha256,
  });
  assert.equal(programName(rules.client), "webmush-aardwolf");
  // The relay's address and the MUD's are built in, so the binary runs on the
  // computer it is on with no configuration file.
  assert.deepEqual(
    { listen: d.relay.listen, address: d.relay.address },
    { listen: rules.proxy.listen, address: rules.proxy.address },
    "the binary's defaults do not carry the rules file's relay address and MUD address",
  );
  assert.match(rules.proxy.listen, /^127\.0\.0\.1:[0-9]+$/);
});

test("the icon the rules name is favicon.ico beside them, an .ico file", () => {
  const rules = own();
  assert.equal(rules.client.icon, "favicon.ico");
  const icon = iconFor(rules, ROOT);
  assert.deepEqual(icon, {
    file: here("favicon.ico"),
    present: true,
    served: "favicon.ico",
    type: "image/x-icon",
  });
  // An .ico file starts with a reserved zero word, the type 1 (icon) and a
  // count of at least one image.
  const head = readFileSync(icon.file);
  assert.ok(head.length > 6);
  assert.equal(head.readUInt16LE(0), 0);
  assert.equal(head.readUInt16LE(2), 1);
  assert.ok(head.readUInt16LE(4) >= 1);
});

test("external.json validates and pins the Aardwolf client package's commit", () => {
  const sources = readSources([here("external.json")]);
  assert.deepEqual([...sources.keys()], ["aardwolfclientpackage"]);
  assert.deepEqual(sources.get("aardwolfclientpackage"), {
    name: "aardwolfclientpackage",
    git: "https://github.com/fiendish/aardwolfclientpackage.git",
    commit: "cb32d243688846690e7f353cf05e9aecd3247e41",
  });
  // The stock tree's list holds the stock install, not the package; read
  // together, the two lists agree.
  const stockList = readSources([`${TREE}/external.json`]);
  assert.ok(stockList.has("mushclient"));
  assert.equal(stockList.has("aardwolfclientpackage"), false);
  const both = readSources([`${TREE}/external.json`, here("external.json")]);
  assert.ok(both.has("mushclient") && both.has("aardwolfclientpackage"));
});

test("COPYING.txt is the license text the rules pin by SHA-256", () => {
  assert.equal(sha256(here("COPYING.txt")), own().edition.licenseSha256);
});

test("webmush.commit is one line of 64 hex digits", (t) => {
  const text = readFileSync(here("webmush.commit"), "utf8");
  assert.match(text, /^[0-9a-f]{64}\n$/, "webmush.commit must be one line of 64 hex digits");
  if (/^0+\n$/.test(text)) {
    t.diagnostic(
      "note: webmush.commit is all zeros, so no stock commit is set yet; put the stock " +
        "repository's commit hash in it to build from that commit",
    );
  }
});
