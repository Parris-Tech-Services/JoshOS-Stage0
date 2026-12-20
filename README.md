> **Shared integration status:** [Josh OS Project Status](https://github.com/joshuaparris-max/JoshOS/blob/main/docs/PROJECT_STATUS.md) is the cross-repo ground truth for CI, branches, ownership and merge order.

# Josh OS

A desktop operating system with unusually strong conceptual integrity.

> **Josh OS should feel simpler after you understand it, not more complicated.**
> That applies equally to the interface and to the source code. It is the rule
> every decision in this repo gets measured against.

## What this is

Josh OS borrows deliberately: macOS for visual restraint and consistency,
Windows for familiar window management, Linux for openness and hackability.
It is not aiming to be another theme on top of GNOME.

## Place in the Josh OS ecosystem

This repository is the **Stage 0 product-track shell/ISO extraction**. The canonical Josh OS integration repository is **[joshuaparris-max/JoshOS](https://github.com/joshuaparris-max/JoshOS)**, which carries both the Linux-backed product track and the independent native Josh kernel.

The low-level firmware and bootloader research lives in **[Parris-Tech-Services/JoshBIOS](https://github.com/Parris-Tech-Services/JoshBIOS)**:

- **JoshBIOS / boot stack:** repository root and architecture docs
- **JoshBootloader:** [boot/](https://github.com/Parris-Tech-Services/JoshBIOS/tree/main/boot)
- **JoshFirmware:** [firmware/](https://github.com/Parris-Tech-Services/JoshBIOS/tree/main/firmware)
- **boot-stack test kernel/payload:** [kernel/](https://github.com/Parris-Tech-Services/JoshBIOS/tree/main/kernel)

Important boundary: the JoshBIOS test kernel is **not** the canonical Josh OS native kernel. The canonical x86-64 kernel is in [JoshOS/kernel](https://github.com/joshuaparris-max/JoshOS/tree/main/kernel). Limine remains the independent reference path; the legacy-BIOS JoshBootloader path now also loads that canonical kernel from FAT32 and reaches its QEMU boot-success marker.

## Roadmaps and sync discipline

- [Full-stack programming plan](docs/FULL_STACK_PROGRAMMING_PLAN.md) — the shared 37-phase ownership plan and where Stage 0 contributes.
- [Difficulty, scope and feasibility](docs/DIFFICULTY_SCOPE_AND_FEASIBILITY.md) — realistic complexity bands and the role of Stage 0 as the cheap/observable prototype layer.
- [Stage 0 product roadmap](docs/roadmap.md)
- [Stage 0 hardening roadmap](docs/STAGE0_HARDENING_ROADMAP.md)
- [AshFallen ↔ JoshOS-Stage0 sync policy](docs/UPSTREAM_SYNC.md)

Changes intended to become canonical Josh OS behaviour should be promoted to AshFallen rather than allowed to drift indefinitely in this extraction.

## What this is *not* (yet)

There is no kernel here, and for stage 1 there deliberately won't be. See
[ADR-0001](docs/decisions/0001-linux-kernel-for-stage-1.md) for why, and
[docs/roadmap.md](docs/roadmap.md) for how the stack gets owned over time.

## Repo layout

| Path | What lives here |
|---|---|
| `design/` | `tokens.json` — the single source of truth for the visual language |
| `shell/` | The Josh Window System prototype, running in a browser |
| `compositor/` | Plan for the real Wayland compositor (stage 2) |
| `iso/` | Bootable Stage 0 live-image integration and VirtualBox path |
| `docs/` | Vision, architecture, roadmap, and architecture decision records |
| `scripts/` | Build tooling |

## Run the shell prototype

No install, no dev server:

```sh
# just open it
xdg-open shell/index.html      # Linux
start shell\index.html         # Windows
```

Or build the single-file version:

```sh
node scripts/build-shell.mjs   # -> dist/josh-os-shell.html
```

Prototype checks (requires Playwright with Chromium):

```sh
node tests/shell-prototype.cjs
node tests/shell-explain-spaces.cjs
node tests/shell-history-workshop.cjs
```

## Build a bootable ISO

Josh OS can now be wrapped in an ArchISO live image for VirtualBox testing:

```sh
sudo pacman -S archiso
sudo ./scripts/build-iso.sh
```

That ISO is a **Stage 0 compatibility vehicle**: Linux + LightDM + Openbox host
the browser prototype full-screen. It does not replace the planned native
Wayland compositor. See [iso/README.md](iso/README.md) and
[docs/virtualbox.md](docs/virtualbox.md).

### What works

Movable and resizable windows, focus stack, minimise/maximise, edge snapping
(drag to left/right edge or top), dock with running indicators, menubar clock,
light/dark/system themes, high contrast, reduced motion, two restrained accents,
token-driven wallpapers, notifications, and eleven apps: Home, About, Files,
Terminal, Text Editor, Settings, Explain, Spaces, Recovery, Settings History and
Workshop. Home is the starting surface and includes an optional tour, truthful
app capability badges, searchable actions with visible keyboard hints and an
explanatory empty-desktop hint. Explain offers three labelled sample explanations
for display, audio and network, with evidence, ownership, limits and reversible
steps. Spaces saves desktop layouts locally and reviews restores without closing
other windows. Settings History previews, undoes and redoes supported appearance
changes and says explicitly that this is not a system rollback. Workshop provides
a whitelisted local recipe editor with preview/apply/reset/export, labelled sample
recipes, original wallpapers, an optional synthesized chime and calm mode. Recovery
is a clearly labelled interface prototype only: it has no backend, collects no
credentials and exposes no privileged action. See
[docs/prototypes/stage0-design-batch.md](docs/prototypes/stage0-design-batch.md),
[docs/prototypes/stage0-explain-spaces.md](docs/prototypes/stage0-explain-spaces.md)
and
[docs/prototypes/stage0-history-workshop.md](docs/prototypes/stage0-history-workshop.md).

The live ISO also configures NetworkManager-backed DHCP and Wi-Fi, IPv4/IPv6,
systemd-resolved DNS, NTP clock synchronisation and the system CA trust store.
Use `josh-wifi` to manage wireless connections and `josh-network-check` to
verify routing, DNS, time, CA certificates and an HTTPS/TLS connection to
YouTube. These are Linux-backed Stage 0 services, not native Josh-kernel
networking.

Try the Terminal — `help` lists what it knows.

## Rebuild design tokens

`design/tokens.css` is generated. Never hand-edit it.

```sh
node scripts/build-tokens.mjs
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The short version: if a change makes
the system harder to hold in your head, it needs a very good argument.

## Licence

MIT — see [LICENSE](LICENSE). Chosen as a sane default; change it before the
project gets any outside contributors if you want something else.
