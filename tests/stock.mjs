// Copyright (c) 2026 aardcentaur
// SPDX-License-Identifier: GPL-3.0-only

// The stock WebMUSH tree the tests run against, and this repository's own
// files. The Makefile passes the tree's path in WEBMUSH_TREE; the tools are
// imported from that tree, never copied here.

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** This repository's root folder. */
export const ROOT = fileURLToPath(new URL("..", import.meta.url));

const given = process.env.WEBMUSH_TREE ?? "";
if (given === "" || !existsSync(path.join(given, "tools/bundle/rules.mjs"))) {
  throw new Error(
    "WEBMUSH_TREE must name a stock WebMUSH tree (run the tests with `make check`, which " +
      `sets it); it is ${JSON.stringify(given)}`,
  );
}

/** The stock tree's root folder. */
export const TREE = path.resolve(given);

/** Imports a module of the stock tree by its path in the tree. */
export const stock = (rel) => import(pathToFileURL(path.join(TREE, rel)).href);

/** A path in this repository. */
export const here = (...parts) => path.join(ROOT, ...parts);
