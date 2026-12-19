# WebMUSH Aardwolf Edition

WebMUSH Aardwolf Edition is the [WebMUSH MUD client](https://github.com/aardcentaur/webmush) with Fiendish's
[Aardwolf client package](https://github.com/fiendish/aardwolfclientpackage)
preloaded. It opens the Aardwolf world and connects to `aardmud.org:4000`.
WebMUSH itself is a port of Nick Gammon's MUSHclient to the web browser, and
most MUSHclient aliases, triggers, timers, Lua scripts, and plugins run in it
out of the box. WebMUSH runs on any modern version of Chrome, Edge, Firefox,
Ladybird, or Safari, on any operating system, without installing anything.

![WebMUSH Aardwolf Edition in Firefox, showing the Aardwolf client package's communication log, main output, ASCII map, character stats, continent map, and health bars](docs/screenshot.png)

What works:

- Most of the Aardwolf client package, including the Aardwolf mapper
- Popular community plugins, including Search and Destroy (SnD), Dinv,
  and Fractal Callouts
- GMCP and end-to-end MCCP
- 439 of MUSHclient's 482 script functions, plus all 9 functions from the
  Aardwolf fork of MUSHclient

What does not work:

- VBScript, JScript, Perl, or any other scripting language implemented via
  Windows Script Host in MUSHclient
- Windows-only features like DLLs and COM objects
- Downloading files from scripts (e.g., autoupdating plugins or downloading soundpacks)
- MUSHclient's chat and UDP functions, and spell checking

## Requirements

- macOS or Linux
- Git and make
- [Node.js](https://nodejs.org/) 24.12 or later
- [Rust via rustup](https://rustup.rs/)
- About 2 GB of disk space, most of it for the Emscripten toolchain

## Getting started

1. Fetch WebMUSH and the Aardwolf client package. This clones the
   [WebMUSH repository](https://github.com/aardcentaur/webmush) into
   `external/webmush` and downloads its pinned dependencies and its
   WebAssembly toolchain, which takes a while the first time.

```bash
make external
```

2. Build the client and start it.

```bash
make local
```

When the build finishes, it prints an address to open in your browser. Press
Ctrl-C to stop it. The client keeps your settings, plugin data, and logs in
the browser, so they are still there the next time you run `make local`.

## Hosting it on a server

A hosted client must be served over HTTPS. Browsers give WebMUSH the storage
and shared memory it needs only on `https://` pages and on `http://localhost`
or `http://127.0.0.1`. Opened over plain `http://` at any other address, the
client cannot save anything, and scripts can neither open dialogs nor be
stopped when they run away.

To serve the client to other players at `https://<host>/`, build a server
package:

```bash
make service HOST=<host>
```

This writes `dist/service`: the program with the client built in, an nginx
site that serves it over HTTPS with a certbot certificate, a systemd unit, and
`INSTALL.txt` with the steps to install it on a Debian or Ubuntu server
(`DISTRO=rhel` for RHEL 9 and its rebuilds). On a Mac, add
`TARGET=x86_64-unknown-linux-musl` to build for a Linux target server.

## License

WebMUSH Aardwolf Edition is licensed under the GNU General Public License,
version 3. See `COPYING.txt`.
