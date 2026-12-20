# Stage 0 design batch 2 — S0-D03 Explain mode and S0-D05 Spaces

Date: 2026-12-20
Worker: `design-stage0` (canonical claim [#75](https://github.com/joshuaparris-max/JoshOS/issues/75))
Status: **browser interface prototypes only — not shipped features.** No canonical JoshOS repository, native implementation or 465 phase-subtask denominator was changed.

## What this batch covers

- **S0-D03 — Explain mode.** An optional Explain surface with three working examples: display, audio and network. Each example has two selectable sample questions and shows an explanation, labelled sample evidence, the owning service, reversible suggested steps, relevant sample logs and an explicit limit. It reads no hardware, logs or network, calls no AI service and applies no change.
- **S0-D05 — Spaces.** Create, rename, save and restore local desktop layouts. The current desktop is captured as visible windows, positions and maximised state; app contents, editor text and terminal history are explicitly not stored. Restore always shows a review first and never closes a window; windows not in the saved layout stay open.

## Prototyped vs backed

| Surface | Real in this PR | Prototype or labelled sample | Backend / upstream contract |
| --- | --- | --- | --- |
| Explain display/audio/network | The selector, evidence tables, owner/step/log sections and context actions work in the browser. | Every state and log line comes from `shell/sample-data.js` and is labelled `sample:` or illustrative. No device, journal, route, DNS answer or audio graph is read. | **SIG-01**. Canonical registry IDs and the Crash Doctor-derived schema/module are owned by `portfolio-integration` ([#68](https://github.com/joshuaparris-max/JoshOS/issues/68)); the single support-export wrapper is **HW-01** / `hardware-t61` ([#61](https://github.com/joshuaparris-max/JoshOS/issues/61)). This PR adds no collector. |
| Shared sample evidence | Recovery and Explain use the same sample evidence records and group definitions. | IDs use the `sample:` prefix and are not registry lookups. The sample schema note names #68 and #61. | Canonical registry/diagnostic schema; do not treat this UI shape as the canonical contract. |
| Settings context action | Settings has an "Explain" button for the sample network state. | It opens labelled sample explanation only; it does not read the disabled network controls. | **UX-04** shared Settings/Explain language. |
| Spaces save/create/rename | Layouts are actually created, renamed and persisted in `localStorage`; the JSON is inspectable under Local state. | Saved layout data is user-local browser state. The Spaces window itself is excluded; minimised windows are not saved. App contents are not stored. | **SIG-03**. Canonical app IDs and metadata should come from the registry/App schema (PORT-05); this prototype uses local app IDs. |
| Spaces restore | Restoring opens missing apps and applies saved positions (clamped to the current desktop) after an explicit review. | The review labels what will open, move, stay open and be unavailable. It never closes windows or overwrites app content. | **SIG-03** and the shared App/Window contract. No installed-mode persistence claim. |
| Window placement | New windows are clamped inside the available desktop after the cascade offset, so a restored or newly opened layout stays reachable. | No persistence of app contents or session recovery. | Window-manager behaviour should be ported with the App/Window contract. |
| Existing D01/D02/D09 evidence | Screenshots for the merged batch were regenerated against this branch so they include the added apps and shared sample evidence. | The first batch remains the same interface prototype; no new feature is claimed for those IDs here. | Existing PR #10/claim #62 evidence remains valid in kind. |

## Keyboard and accessibility notes

- **Explain:** examples are sidebar buttons with `aria-current`; the sample-question selector is a labelled native select; the answer is an `aria-live="polite"` region containing labelled tables and headings. Context actions are reachable from the command palette ("Explain the sample display/audio/network state") and the Settings Network "Explain" button.
- **Spaces:** the save form is a real form with a labelled text field and submit button; cards use buttons with text labels. Rename opens an inline labelled form with Save/Cancel. Restore review moves focus through explicit Cancel/Confirm buttons and states "Nothing is closed" before confirmation.
- **Search/keyboard route:** `Ctrl/⌘K` searches apps, Explain contexts, "Save current desktop as a space" and each saved "Restore space: <name>" action. Arrow keys, Enter and Esc work as before.
- **Focus and semantics:** window controls, icon-only controls, sidebar buttons and overlays retain labels and focus behaviour from batch 1. Overlays still restore focus. App cleanup functions remove their Explain/Spaces listeners on window close.
- **Explicit local state:** Spaces renders the JSON under "Local state (JSON)" and says it lives in this browser only and is not uploaded by this prototype.
- **Not tested here:** a screen-reader session with real assistive technology, S0-D10 keyboard-only launch/snap/close acceptance, low-spec performance and the planned 3–5 participant study. No native or physical-hardware claim is made.

## Evidence

Commands run on 2026-12-20 from the Stage 0 worktree:

```sh
node --check shell/icons.js shell/shell.js shell/sample-data.js shell/apps.js
node scripts/build-tokens.mjs
git diff --exit-code -- design/tokens.css        # clean
node scripts/build-shell.mjs                      # self-contained shell, 147.0 KB
NODE_PATH=/tmp/pw-160/node_modules node tests/shell-prototype.cjs
# PASS shell prototype: tokens, Home/tour, search, Recovery, accessibility modes
NODE_PATH=/tmp/pw-160/node_modules node tests/shell-explain-spaces.cjs
# PASS shell prototypes: Explain mode and Spaces layout review
SHELL_URL=http://127.0.0.1:8765/shell/index.html \
  NODE_PATH=/tmp/pw-160/node_modules node tests/pages-smoke.cjs
# PASS shell tokens, dock and terminal command
NODE_PATH=/tmp/pw-160/node_modules node scripts/capture-explain-spaces-screenshots.cjs
NODE_PATH=/tmp/pw-160/node_modules node scripts/capture-shell-screenshots.cjs
```

Browser tooling was available: Playwright 1.60.0 driving Chromium revision 1223, headless. Evidence at 1024×768 CSS pixels; HiDPI captures use device scale factor 2 (2048×1536 PNG). Tests and screenshots block the existing opt-in tracker, and the new prototype views issue no network requests of their own.

The test suite verifies: all three Explain examples and their question switching, sample labels/limits, the Settings Explain action, creation and rename of a space, explicit JSON state, keyboard-driven restore review, that an unrelated open Text Editor window survives restore, and that the saved Terminal position is applied.

### Screenshots

| Evidence | File |
| --- | --- |
| Explain display, 1024×768 dark | [explain-display-1024x768-dark.png](../evidence/2026-12-20-stage0-explain-spaces/explain-display-1024x768-dark.png) |
| Explain audio | [explain-audio-1024x768-dark.png](../evidence/2026-12-20-stage0-explain-spaces/explain-audio-1024x768-dark.png) |
| Explain network prototype boundary | [explain-network-1024x768-dark.png](../evidence/2026-12-20-stage0-explain-spaces/explain-network-1024x768-dark.png) |
| Explain display, light | [explain-display-1024x768-light.png](../evidence/2026-12-20-stage0-explain-spaces/explain-display-1024x768-light.png) |
| Explain display, HiDPI 2× | [explain-display-hidpi-2x-dark.png](../evidence/2026-12-20-stage0-explain-spaces/explain-display-hidpi-2x-dark.png) |
| Spaces saved layouts | [spaces-list-1024x768-dark.png](../evidence/2026-12-20-stage0-explain-spaces/spaces-list-1024x768-dark.png) |
| Spaces restore review (nothing is closed) | [spaces-restore-review-1024x768-dark.png](../evidence/2026-12-20-stage0-explain-spaces/spaces-restore-review-1024x768-dark.png) |
| Spaces saved layouts, HiDPI 2× | [spaces-list-hidpi-2x-dark.png](../evidence/2026-12-20-stage0-explain-spaces/spaces-list-hidpi-2x-dark.png) |

The merged batch-1 evidence in [docs/evidence/2026-12-20-stage0-design](../evidence/2026-12-20-stage0-design) was refreshed for the added apps and shared evidence; the earlier PR #10 screenshots remain the record of that merge.

## Next steps for upstream contracts

1. **Diagnostic/registry schema (#68, #61):** replace `sample:*` evidence keys with canonical registry/diagnostic identifiers when the Crash Doctor-derived schema is settled. Keep one support-export wrapper and no second collector. Explain should consume the same redacted evidence model that Recovery reviews.
2. **SIG-01 Explain contract:** promote a deterministic local `explain(evidence, context)` shape (answer, evidence IDs, owner, reversible steps, logs, limit) without an AI dependency. The real backend must redact private logs and must not claim certainty the evidence does not support.
3. **SIG-03 Spaces contract:** move layout identity and app metadata onto canonical App/Window/Command/Capability schemas and registry IDs (PORT-05), then test per-space isolation, unsaved-work prompts and installed-mode persistence. Keep the restore review and no-silent-close rule.
4. **UX-04 context actions:** decide the one canonical way to offer Explain from Settings/devices/apps instead of per-surface buttons drifting apart.
5. **Library-first surface (context from merged PR #69):** the first offline JoshSuite library bundle (four MIT games, Lite/Complete/Personal edition selection) is now on main. A future Spaces surface could reference that library/edition selector using sample entries and portfolio manifest IDs, but this batch does not implement or claim it and adds no canonical backend or private data.
6. **S0-D10/D11:** run keyboard-only and assistive-technology acceptance plus the 3–5 participant study, then promote only proven concepts. Physical T61 graphics/recovery evidence remains canonical HW-02/HW-03 work and is not claimed here.
