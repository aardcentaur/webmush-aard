# Copyright (c) 2026 aardcentaur
# SPDX-License-Identifier: GPL-3.0-only

# WebMUSH Aardwolf Edition: the stock WebMUSH client with a stock MUSHclient
# install and the Aardwolf client package preloaded, built with the stock
# repository's tools.
#
# The stock tree every step uses:
#
#   (default)             an export of the commit webmush.commit names, made
#                         from the stock repository's clone in external/webmush
#                         (see `make external`) into work/tree (git archive,
#                         with links to the clone's node_modules, .toolchain
#                         and external); made again only when the commit or
#                         the repository changes. Every step after the export
#                         reads only that tree's files, never the clone's
#                         working files
#   WEBMUSH=<folder>      another checkout of the stock repository to export
#                         from, in place of the clone, used as it is
#   WEBMUSH_URL=<url>     where `make external` clones the stock repository
#                         from (default https://github.com/aardcentaur/webmush)
#   STOCK_TREE=<folder>   that stock tree as it is, in place of the export:
#                         for trying stock work that is not committed yet
#
# The targets:
#
#   make check            this repository's own tests (tests/*.test.mjs, Node's
#                         test runner) against the stock tree; a test whose
#                         input is absent (external/aardwolfclientpackage)
#                         skips, saying why. Needs no network
#   make external         fetch everything the build reads into external/,
#                         which git ignores. The stock repository: cloned from
#                         WEBMUSH_URL into external/webmush at the commit
#                         webmush.commit names, then set up there (its own
#                         `make deps`, `make external` and `make toolchain`,
#                         and `cargo fetch` for its proxy; the toolchain takes
#                         a while the first time). Then the Aardwolf client
#                         package (listed in external.json) at its pinned
#                         commit, with the stock tree's fetch tool. What is
#                         already there and correct is left alone; a client
#                         package that differs stops it with nothing changed.
#                         The only target that downloads. CHECK=1 only reports
#                         on the client package
#   make local            a client for Aardwolf with a stock MUSHclient install
#                         and the Aardwolf client package preloaded, and
#                         Aardwolf's icon on its tab: `make build` in the
#                         stock tree, then the bundle and a copy of the client
#                         in dist/local/web, the bundle's notices beside it,
#                         webmush-aard.local.toml made the first time (git
#                         ignores it); prints the one address to open and runs
#                         the stock tree's proxy; Ctrl-C stops it. A build
#                         holding the package is under GPL version 3.
#   make local LAN=1      the same, listening on every network interface for
#                         browsers on other machines: runs with
#                         webmush-aard-lan.local.toml, made from yours each time
#                         (git ignores it); prints why a page at a network
#                         address over plain http is crippled, and what works
#   make release          the same client as one program file: a fresh build
#                         and bundle (in dist/stage, never in dist/local), then
#                         the stock tree's single-MUD program with all of it
#                         built in, for the machine this runs on, checked
#                         against the proxy serving the same folder; writes
#                         dist/release/webmush-aardwolf-<platform>, COPYING.txt
#                         (the GPL's text), README.txt and SHA256SUMS. Run with
#                         no arguments, the program serves this computer only
#                         and needs no configuration. Under GPL version 3, as
#                         above.
#   make release TARGET=x86_64-unknown-linux-musl
#                         the same, built for a static x86-64 Linux server,
#                         offline, with the toolchain's own linker, into
#                         dist/release/<target>/; it cannot be run on a Mac
#   make service HOST=<host> [TARGET=<triple>] [DISTRO=debian|rhel]
#                [SERVICE_USER=webmush] [INSTALL_DIR=/opt/webmush-aardwolf]
#                         a folder that installs the release on a Linux server
#                         behind nginx as a systemd service, in dist/service:
#                         the program, its configuration for https://<host>/,
#                         an nginx site, a systemd unit, INSTALL.txt and
#                         SHA256SUMS. On a Mac it needs TARGET; on Linux it
#                         builds for that machine. DISTRO is the server's
#                         family (Debian and Ubuntu, or RHEL 9 and its
#                         rebuilds)
#   make clean            remove dist/ and work/; external/ stays

SHELL := /bin/sh
.DEFAULT_GOAL := check
.PHONY: check external local release service clean stock-tree

NODE := node --disable-warning=ExperimentalWarning

# The stock repository: the clone `make external` makes, unless WEBMUSH names
# another checkout.
WEBMUSH_URL ?= https://github.com/aardcentaur/webmush
CLONE := external/webmush
WEBMUSH ?= $(CLONE)
# The stock commit, when webmush.commit holds a full SHA-256 commit hash that
# is not all zeros; empty otherwise.
PIN := $(shell sed -n '1p' webmush.commit 2>/dev/null | tr -d ' \t\r' | \
         grep -Ex '[0-9a-f]{64}' | grep -vEx '0+')
WORK := work

ifeq ($(STOCK_TREE),)
TREE := $(CURDIR)/$(WORK)/tree
else
TREE := $(abspath $(STOCK_TREE))
endif

# Stops when webmush.commit names no commit.
NEED_PIN = if [ -z "$(PIN)" ]; then \
	  echo "webmush.commit does not name a stock commit: put the stock repository's full" >&2; \
	  echo "commit hash (64 hex digits, as \`git rev-parse HEAD\` prints it there) in" >&2; \
	  echo "webmush.commit, or give STOCK_TREE=<folder> to use a stock tree as it is." >&2; \
	  echo "Nothing was built." >&2; \
	  exit 2; \
	fi
# Whether the repository in folder $(1) holds the stock commit.
HAS_PIN = git -C $(1) cat-file -e '$(PIN)^{commit}' 2>/dev/null
# What to do when the stock repository, or the commit in it, is missing.
ifeq ($(WEBMUSH),$(CLONE))
GET_STOCK := Run \`make external\` to get it from $(WEBMUSH_URL).
else
GET_STOCK := Fetch it there, or leave WEBMUSH out and run \`make external\`.
endif

# Lays the stock tree, or checks the one STOCK_TREE names. The export is
# kept with the commit it holds (work/commit) and the repository it came from
# (work/repo), and made again when either changes, or when the repository has
# since gained a folder the tree links to; tree.mjs replaces only a work
# folder it made.
stock-tree:
ifeq ($(STOCK_TREE),)
	@$(NEED_PIN)
	@fresh=1; \
	[ -f $(TREE)/Makefile ] && [ "$$(cat $(WORK)/commit 2>/dev/null)" = "$(PIN)" ] && \
	  [ "$$(cat $(WORK)/repo 2>/dev/null)" = "$(abspath $(WEBMUSH))" ] || fresh=; \
	for l in node_modules .toolchain external; do \
	  [ ! -e $(WEBMUSH)/$$l ] || [ -e $(TREE)/$$l ] || fresh=; \
	done; \
	if [ -n "$$fresh" ]; then \
	  echo "stock tree: $(TREE) (commit $(PIN))"; \
	else \
	  if [ ! -f $(WEBMUSH)/tools/release/tree.mjs ]; then \
	    echo "The stock repository is not in $(WEBMUSH). $(GET_STOCK)" >&2; \
	    exit 2; \
	  fi; \
	  if ! $(call HAS_PIN,$(WEBMUSH)); then \
	    echo "The commit $(PIN) (webmush.commit) is not in $(WEBMUSH)." >&2; \
	    echo "$(GET_STOCK)" >&2; \
	    exit 2; \
	  fi; \
	  rm -f $(WORK)/commit $(WORK)/repo && \
	  $(NODE) $(WEBMUSH)/tools/release/tree.mjs --repo $(WEBMUSH) --commit $(PIN) --work $(WORK) && \
	  printf '%s\n' "$(PIN)" > $(WORK)/commit && \
	  printf '%s\n' "$(abspath $(WEBMUSH))" > $(WORK)/repo; \
	fi
else
	@if [ ! -f $(TREE)/Makefile ] || [ ! -f $(TREE)/tools/bundle/preloaded-client.mjs ]; then \
	  echo "STOCK_TREE=$(STOCK_TREE) is not a stock WebMUSH tree (no Makefile or bundle builder)." >&2; \
	  exit 2; \
	fi
	@echo "stock tree: $(TREE) (as it is, STOCK_TREE)"
endif

check: stock-tree
	@WEBMUSH_TREE='$(TREE)' $(NODE) --test 'tests/*.test.mjs'
	@echo "make check: passed"

# Everything that downloads. First the stock repository, with plain git (its
# fetch tool is in it): cloned, or fetched into when the commit is not in the
# clone yet, and checked out at the commit; then the stock repository's own
# setup in the clone, each step leaving alone what is already there (the npm
# packages are installed again only when package-lock.json is newer than
# they are). None of that with CHECK=1, or when WEBMUSH or STOCK_TREE names
# a stock checkout: that is someone's working copy, used as it is. Then the
# Aardwolf client package, with the stock tree's fetch tool.
external:
ifeq ($(CHECK)$(STOCK_TREE)$(filter-out $(CLONE),$(WEBMUSH)),)
	@$(NEED_PIN)
	@if [ ! -e $(CLONE) ]; then \
	  echo "webmush: cloning $(WEBMUSH_URL) into $(CLONE)"; \
	  mkdir -p $(dir $(CLONE)) && git clone -q '$(WEBMUSH_URL)' $(CLONE) || exit 2; \
	elif [ ! -e $(CLONE)/.git ]; then \
	  echo "$(CLONE) is not a git clone; move it away, then run \`make external\` again." >&2; \
	  exit 2; \
	fi
	@if ! $(call HAS_PIN,$(CLONE)); then \
	  echo "webmush: fetching into $(CLONE) from its origin"; \
	  git -C $(CLONE) fetch -q origin || exit 2; \
	  if ! $(call HAS_PIN,$(CLONE)); then \
	    echo "The commit $(PIN) (webmush.commit) is not in the" >&2; \
	    echo "repository that $(CLONE) was cloned from." >&2; \
	    exit 2; \
	  fi; \
	fi
	@git -C $(CLONE) checkout -q --detach $(PIN)
	@echo "webmush: $(CLONE) is at commit $(PIN)"
	@if [ ! -e $(CLONE)/node_modules/.package-lock.json ] || \
	    [ $(CLONE)/package-lock.json -nt $(CLONE)/node_modules/.package-lock.json ]; then \
	  $(MAKE) --no-print-directory -C $(CLONE) deps; \
	else \
	  echo "webmush: npm packages present"; \
	fi
	@$(MAKE) --no-print-directory -C $(CLONE) external
	@$(MAKE) --no-print-directory -C $(CLONE) toolchain
	@cd $(CLONE)/proxy && cargo fetch --locked
endif
	@$(MAKE) --no-print-directory stock-tree
	@$(NODE) $(TREE)/tools/external/fetch.mjs $(if $(CHECK),--check,) --no-sources-check external.json external

RULES := aardwolf.json
# The outside sources the layers read: the stock install from the stock
# tree's list (its sources in the tree's external/), the Aardwolf client
# package from this repository's list (its sources in external/ here).
EXTERNAL := --external $(TREE)/external.json --external external.json
BUILDER := $(NODE) $(TREE)/tools/bundle/preloaded-client.mjs
CONFIG := webmush-aard.local.toml
# LAN=1: made from CONFIG on every run, listening on every interface.
LAN_CONFIG := webmush-aard-lan.local.toml

# The layers are checked before the build so a missing one stops it at once.
local: stock-tree
	@$(BUILDER) --check $(RULES) --as local $(EXTERNAL)
	@$(MAKE) --no-print-directory -C $(TREE) build
	@$(BUILDER) $(RULES) $(CONFIG) --as local --web $(TREE)/dist/web --out dist/local $(EXTERNAL) $(if $(LAN),--lan $(LAN_CONFIG) --binary-as release,)
	@exec $(TREE)/proxy/target/release/webmush-proxy --config $(if $(LAN),$(LAN_CONFIG),$(CONFIG)) --static dist/local/web

# The program has its own copy of the client and bundle built in, laid in
# dist/stage so that dist/local (which `make local` serves) is left alone.
# The stock tree's release tool does every step: the layers' check, the
# build, the client folder, the built-in settings, the program, its texts,
# and the check of the finished program against the proxy serving the same
# folder from disk.
STAGE := dist/stage
RELEASE_DIR := dist/release
SERVICE_DIR := dist/service
SERVICE_USER := webmush
INSTALL_DIR := /opt/webmush-aardwolf
FROM_RULES := --rules $(RULES) --local-as local --stage $(STAGE) $(EXTERNAL) \
  $(if $(TARGET),--target '$(TARGET)',)

release: stock-tree
	@$(NODE) $(TREE)/tools/release/release.mjs $(FROM_RULES) --as release --out $(RELEASE_DIR)

# The host name is given on the command line only and is written nowhere
# but the service folder.
service: stock-tree
	@$(NODE) $(TREE)/tools/release/service.mjs $(FROM_RULES) --as service --out $(SERVICE_DIR) \
	  $(if $(HOST),--host '$(HOST)',) $(if $(DISTRO),--distro '$(DISTRO)',) \
	  --user '$(SERVICE_USER)' --dir '$(INSTALL_DIR)'

clean:
	rm -rf dist work
