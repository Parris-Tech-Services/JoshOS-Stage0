# Stage 0 design batch — S0-D01, S0-D02, S0-D09

Date: 2026-12-20
Worker: `design-stage0` (canonical claim [#62](https://github.com/joshuaparris-max/JoshOS/issues/62))
Status: **browser interface prototypes only — not shipped features.** No canonical JoshOS repository or native implementation was modified, and the 465 native phase-subtask denominator is unchanged.

## What this batch covers

- **S0-D01 — Shared signature tokens.** Warm charcoal/ink neutrals, luminous amber and jade accents, a display serif, the original sunrise Josh mark, a small original icon set, four token-driven wallpapers, light/dark/system themes, token-driven high contrast and reduced motion, and no backdrop blur. Tokens are versioned in `design/tokens.json`; `design/tokens.css` is generated.
- **S0-D02 — Home and optional tour.** Home is the default surface, with a dismissible first-run welcome, truthful capability badges on every app, a five-step optional tour, a searchable command palette with visible keyboard hints, quick access to Settings and Recovery, and an explanatory empty-desktop surface.
- **S0-D09 — Recovery UX.** An interface-only Recovery app with four labelled sections: safe graphics, diagnostic-report review, previous-known-good, and manual recovery. It never applies a change, never authenticates, never requests a credential and exposes no privileged action.

## Prototyped vs backed

| Surface | Real in this PR | Prototype or labelled sample | Backend / upstream contract |
| --- | --- | --- | --- |
| Signature tokens, themes, accessibility modes | CSS tokens, generated `tokens.css`, icon set and wallpapers genuinely style the browser shell; theme, contrast, accent, motion and wallpaper choices persist locally. | No native compositor, firmware, boot or app toolkit consumes these tokens yet. | Canonical **UX-01** and ADR-0005 token source. Promote only after a native consumer is tested. |
| Home, welcome and optional tour | Home is the default window; the tour opens and closes; "Not now"/completion is stored in `localStorage`. | Every app the shell lists is itself a Stage 0 browser prototype. The tour is an interface tour, not a system tour. | Canonical **UX-02**; first-run and visual-continuity contract **SIG-10**. |
| Searchable commands | Search filters apps and supported appearance actions locally; keyboard hints, arrow selection, Enter and Esc work. Scope is explicitly "apps and actions". | No file, settings-tree or internet search, and no cross-process command bus. | Canonical **UX-03** command/search schema; one primary launcher. |
| App capability labels | Badges and text distinguish prototype behaviour from behaviour that calls a real service only in the booted image. | "Prototype" means sample/local-only; "Image-backed + prototype" describes the existing Settings Network path, which is unavailable in the browser page. | Canonical **UX-02/04** App/Capability contract. |
| Files and Text Editor | Sample interactions work in the browser. | Files shows a labelled sample tree; Text Editor holds labelled scratch text and does not save. No device files are read. | Canonical Files/Editor implementations own real storage and permissions. |
| Terminal | Simulated commands and app launch work. | No system shell, process or privilege boundary; commands are explicitly labelled simulated. | Canonical Terminal. |
| Settings appearance | Theme, contrast, accent, motion and wallpaper controls apply and persist locally. | Network is image-backed and unavailable here; other hardware settings remain absent rather than faked. The pre-existing Wi-Fi password field belongs to that image-backed flow, is unchanged, and is disabled when the service is unavailable; this batch adds no credential collection. | Canonical **UX-04** Settings/network owners. |
| Recovery — safe graphics | The plan is readable and the prototype explains what is not applied. | Explicit plan preview only. No boot entry, GPU read, renderer switch or cursor change. | **HW-02**, owned by worker `hardware-t61` ([claim #61](https://github.com/joshuaparris-max/JoshOS/issues/61)). |
| Recovery — diagnostic report review | Sections can be included/excluded and a labelled sample preview is generated locally. | Every value is sample data headed "SAMPLE REPORT — NOT LIVE HARDWARE DATA". No hardware is queried. | Diagnostic schema/review contract owned upstream by `portfolio-integration` ([claim #68](https://github.com/joshuaparris-max/JoshOS/issues/68), FedoraCrashDoctor-derived); the single support-export wrapper is owned by **HW-01** / `hardware-t61` ([claim #61](https://github.com/joshuaparris-max/JoshOS/issues/61)). This PR adds no second collector. |
| Recovery — previous known-good | Sample snapshot selection and a non-applied restore plan are shown. | Sample snapshots; no snapshot exists, no authentication, no rollback, and user files are explicitly out of scope. | **HW-03** bounded recovery and installed-mode security review. |
| Recovery — manual recovery | Keyboard-recovery notes and limits are visible, including the canonical T61 `Ctrl+Alt+F3` observation. | No console switch, no compositor restart, no credential form, no root service. | **HW-03**; physical T61 reproduction remains blocked while the device is offline. |
| Existing opt-in analytics | Unchanged in `shell/index.html`. | Tests and screenshots block the existing tracker; the new prototype views issue no network requests of their own. | Existing Stage 0 analytics decision. |

## Keyboard and accessibility notes

- **Search:** `Ctrl+K` (macOS `⌘K`) toggles the command palette from anywhere in the shell. The hint is visible in the menubar, Home and the palette footer. Arrow keys choose, Enter opens, Esc closes.
- **Tour:** optional; reachable from Home or search. It is a modal dialog with a focus trap, focus returns on close, and Esc skips it. Completion is local only.
- **Home:** app rows and quick actions are buttons with text and accessible names; capability badges carry text, not colour alone. The empty desktop says "Nothing open yet" and offers Home instead of being a blank canvas.
- **Recovery:** section navigation uses buttons with `aria-current`; report sections are labelled checkboxes and tables; radio snapshot choices are grouped; all "preview" actions produce visible local content and do not pretend to apply.
- **Focus and labels:** visible token-coloured focus rings; icon-only menubar/window controls have `aria-label`s; the launcher input is a combobox with `aria-activedescendant` and listbox options; overlays restore focus.
- **Preferences:** light/dark/system, high contrast, reduced motion (also follows `prefers-reduced-motion`), and a jade/amber accent. High contrast uses stronger token values and solid chrome; the shell uses no backdrop blur.
- **Not tested here:** a screen-reader session with real assistive technology, keyboard-only launch/snap/close acceptance (S0-D10), low-spec performance, and the planned 3–5 participant user study. No claim is made that S0-D10 is complete.

## Evidence

Commands run on 2026-12-20 in the Stage 0 worktree:

```sh
node scripts/build-tokens.mjs
git diff --exit-code -- design/tokens.css        # clean: generated CSS matches tokens.json
node --check shell/icons.js                       # syntax checks for shell.js/apps.js also passed
node scripts/build-shell.mjs                      # dist/josh-os-shell.html written, 106.6 KB
NODE_PATH=/tmp/pw-160/node_modules node tests/shell-prototype.cjs
# PASS shell prototype: tokens, Home/tour, search, Recovery, accessibility modes
SHELL_URL=http://127.0.0.1:8765/shell/index.html \
  NODE_PATH=/tmp/pw-160/node_modules node tests/pages-smoke.cjs
# PASS shell tokens, dock and terminal command
NODE_PATH=/tmp/pw-160/node_modules node scripts/capture-shell-screenshots.cjs
```

Browser tooling was available: Playwright 1.60.0 driving Chromium revision 1223, headless. Screenshots were captured at a 1024×768 CSS viewport; the HiDPI capture uses a device scale factor of 2 (2048×1536 PNG). The existing opt-in tracker was blocked during capture so the images show the shell only.

### Screenshots

| Evidence | File |
| --- | --- |
| Home, 1024×768, dark, first run with optional tour | [home-1024x768-dark.png](../evidence/2026-12-20-stage0-design/home-1024x768-dark.png) |
| Home, 1024×768, light | [home-1024x768-light.png](../evidence/2026-12-20-stage0-design/home-1024x768-light.png) |
| Home, 1024×768 at HiDPI (2048×1536) | [home-hidpi-2x-dark.png](../evidence/2026-12-20-stage0-design/home-hidpi-2x-dark.png) |
| High contrast + reduced motion | [home-high-contrast-light.png](../evidence/2026-12-20-stage0-design/home-high-contrast-light.png) |
| Optional tour | [tour-1024x768-dark.png](../evidence/2026-12-20-stage0-design/tour-1024x768-dark.png) |
| Searchable commands | [search-1024x768-dark.png](../evidence/2026-12-20-stage0-design/search-1024x768-dark.png) |
| Recovery overview / prototype boundary | [recovery-overview-1024x768-dark.png](../evidence/2026-12-20-stage0-design/recovery-overview-1024x768-dark.png) |
| Recovery safe graphics | [recovery-safe-graphics-1024x768-dark.png](../evidence/2026-12-20-stage0-design/recovery-safe-graphics-1024x768-dark.png) |
| Diagnostic report — sample labels and review controls | [recovery-report-1024x768-dark.png](../evidence/2026-12-20-stage0-design/recovery-report-1024x768-dark.png) |
| Diagnostic report — reviewed sample preview | [recovery-report-preview-1024x768-dark.png](../evidence/2026-12-20-stage0-design/recovery-report-preview-1024x768-dark.png) |
| Previous known-good — non-applied plan | [recovery-known-good-1024x768-dark.png](../evidence/2026-12-20-stage0-design/recovery-known-good-1024x768-dark.png) |
| Manual recovery | [recovery-manual-1024x768-dark.png](../evidence/2026-12-20-stage0-design/recovery-manual-1024x768-dark.png) |

## Next steps for upstream contracts

1. **Canonical UX-01 / ADR-0005:** decide whether the Stage 0 token 0.2.0 shape (high-contrast colour variants, display font, wallpaper tokens, motion-reduce token) is the canonical schema. Icons and wallpapers need provenance/licence notes and a native consumer before promotion. Keep low-end paths free of blur.
2. **Canonical UX-02–04:** define shared `App`/`Capability` metadata and a command registry so Home, search, notifications and Settings can be driven by one source rather than DOM-only lists. Add a canonical shortcut map so visible hints cannot drift.
3. **HW-02 safe graphics:** `hardware-t61` owns the boot entry and tested renderer/cursor fallback. Recovery should consume the chosen mode as evidence, not implement a second boot path. Preserve KMS where possible and keep Intel/NVIDIA cases separate.
4. **Diagnostic report schema and export:** `portfolio-integration` (#68) owns the FedoraCrashDoctor-derived read-only stability/evidence module and schema; `hardware-t61` owns the single `support_export.py` collector/archive/redaction/no-network wrapper (HW-01). Recovery needs a review-oriented contract that names included sections, redacts credentials/serials/personal paths, and records a local review action before sharing.
5. **HW-03 recovery actions:** before enabling any "apply" control, define authenticated local maintenance, bounded compositor restart, a previous-known-good snapshot API, installed-mode persistence and rollback limits. No universal root password, remote backdoor or insecure privileged autologin.
6. **SIG-10 visual continuity:** promote the sunrise mark, recovery states and first-run language together so boot, recovery, first-run, desktop and apps name the same real capabilities.
7. **S0-D10/D11:** run the keyboard-only and assistive-technology acceptance pass with 3–5 willing participants, then promote only proven parts upstream. No physical-hardware or shipment claim follows from these browser screenshots.
