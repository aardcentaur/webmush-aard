// Copyright (c) 2026 aardcentaur
// SPDX-License-Identifier: GPL-3.0-only

// What git ignores here: build outputs, the outside sources (the stock
// repository's clone among them), the stock tree's export, the players' own
// configurations and built binaries anywhere; and none of the repository's
// own files.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { here } from "./stock.mjs";

/** The paths of `paths` that git ignores by this repository's .gitignore. */
function ignored(paths) {
  // Asked of a copy of .gitignore in an empty repository: git refuses to
  // judge a path beyond a symbolic link, and external/ may hold links.
  const dir = mkdtempSync(path.join(tmpdir(), "webmush-aard-ignore-"));
  try {
    copyFileSync(here(".gitignore"), path.join(dir, ".gitignore"));
    const made = spawnSync("git", ["-C", dir, "init", "-q"], { encoding: "utf8" });
    assert.equal(made.status, 0, made.stderr);
    const r = spawnSync("git", ["-C", dir, "check-ignore", "--no-index", ...paths], {
      encoding: "utf8",
    });
    assert.ok(r.status === 0 || r.status === 1, r.stderr);
    return r.stdout.split("\n").filter((l) => l !== "");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("git ignores dist/, external/, work/, the local configurations and built binaries", () => {
  const paths = [
    "dist/local/web/bundle/webmush.bundle",
    "dist/stage/defaults.toml",
    "dist/service/INSTALL.txt",
    "dist/release/webmush-aardwolf-aarch64-apple-darwin",
    "dist/release/x86_64-unknown-linux-musl/webmush-aardwolf-x86_64-unknown-linux-musl",
    "external/aardwolfclientpackage/MUSHclient/x",
    "work/tree/Makefile",
    "external/webmush/Makefile",
    "work/commit",
    "work/repo",
    "webmush-aard.local.toml",
    "webmush-aard-lan.local.toml",
    "webmush-aardwolf-aarch64-apple-darwin",
    "elsewhere/webmush-aardwolf-x86_64-unknown-linux-musl",
    ".DS_Store",
  ];
  assert.deepEqual(ignored(paths), paths);
});

test("git ignores none of the repository's own files", () => {
  const own = [
    "Makefile",
    "README.md",
    "aardwolf.json",
    "external.json",
    "favicon.ico",
    "COPYING.txt",
    "webmush.commit",
    ".gitignore",
    "tests/rules.test.mjs",
    "docs/screenshot.png",
  ];
  assert.deepEqual(ignored(own), []);
});
