# Stage 0: distinctive desktop experiments and physical test hand-off
Date: 2026-12-20 | Status: S0-D01/D02/D09 merged (PR #10), S0-D03/D05 merged (PR #11), and S0-D06/D07 browser interface prototypes opened for review. Remaining queue items are not implemented. Prototype status is not a shipment claim.
Canonical backlog: [JoshOS distinctive OS and hardware backlog](https://github.com/joshuaparris-max/JoshOS/blob/main/docs/product/DISTINCTIVE_OS_BACKLOG.md) (initial commit d4e746c46c6f97a92c9780e51779b1ee89ebe16b).

Stage0 is the rapid UX/packaging experiment, not a competing full-stack roadmap. Existing SYNC_POLICY and STAGE0_HARDENING_ROADMAP apply. The canonical repository is now named JoshOS (older docs refer to AshFallen). Link existing work before adding implementation tasks.

## Physical test hand-off
Canonical Wayland live image on ThinkPad T61: USB mouse failed through hub but direct connection worked; keyboard VT switching worked; Firefox loaded YouTube via Wi-Fi; later severe graphics corruption while console remained readable; recovery login blocked by intentionally locked accounts; clock appeared UTC. Hardware cause not yet established. Stage0 should reproduce only on its own actual stack, not claim that a Chromium/X11 pass fixes a Wayland defect. Canonical HW-01–11 own product fixes.

## Prototype queue
- [x] S0-D01 Shared signature tokens: warm neutral palette, luminous accents, distinctive original icons, typography and wallpapers; light/dark, high contrast and reduced motion; screenshots at 1024x768 and HiDPI. Avoid heavy effects on legacy hardware. Align canonical UX-01.
- [x] S0-D02 Welcoming optional Home/tour, truthful app capabilities, global searchable commands with keyboard hints, easy access to Settings and recovery; avoid blank first-run screen. Align UX-02–04.
- [x] S0-D03 Explain mode: three working examples for display, audio, network; use labelled sample data in browser prototype, never present simulated state as actual hardware. Align SIG-01.
- [ ] S0-D04 Living system map: inspectable hardware/service/app/permission concepts; accessible linear alternative, unknown states, explicit prototype badge until backed by real data. Align SIG-02.
- [x] S0-D05 Spaces: create, rename, save and restore workspace layouts, user-chosen task spaces, persistence and keyboard navigation; never close unsaved work silently. Align SIG-03.
- [x] S0-D06 Settings history: preview supported changes, undo/redo, show previous state, test migration; distinguish settings undo from system rollback. Align SIG-04.
- [x] S0-D07 Workshop and delight: safe theme editor with preview/reset/export, optional original sound and wallpaper packs, guided exploration, calm mode, accessible playful details; no compulsory accounts or remote AI. Align SIG-05–06.
- [ ] S0-D08 Prototype local searchable collections and resource/permission explanation using explicit fixture data; no real private telemetry. Align SIG-07–09.
- [x] S0-D09 Recovery UX: safe graphics, diagnostic report review, previous known-good and manual recovery; prototype only where backend absent; do not enable unauthenticated privileged access. Align HW-02–03 and SIG-10.
- [ ] S0-D10 Interaction acceptance: keyboard-only launch/snap/close, screen reader labels, no dead controls, reduced motion, 1024x768 and low-spec performance, automated model/DOM invariants and manual tasks. Test 3–5 willing users and compare task success, latency, clarity and enjoyment.
- [ ] S0-D11 Promote proven concepts upstream with canonical App/Window/Command/Setting/Capability schemas and token provenance; avoid DOM-only dependencies and duplicate full-stack phase counts.

Implementation order: D01–02 and D09 first (in parallel with canonical hardware fixes), then D03, D05, D06, then remaining experiments. Canonical P0 reliability remains the release gate. Use existing CI, record actual evidence and do not declare features shipped from prototype screenshots.

## Prototype status

2026-12-20, worker `design-stage0`: S0-D01, S0-D02 and S0-D09 were merged as browser interface prototypes in PR #10 (canonical claim [#62](https://github.com/joshuaparris-max/JoshOS/issues/62)); see [docs/prototypes/stage0-design-batch.md](prototypes/stage0-design-batch.md). S0-D03 Explain mode and S0-D05 Spaces were merged as browser interface prototypes in PR #11 (canonical claim [#75](https://github.com/joshuaparris-max/JoshOS/issues/75)); see [docs/prototypes/stage0-explain-spaces.md](prototypes/stage0-explain-spaces.md). S0-D06 Settings history and S0-D07 Workshop and delight are browser interface prototypes opened for review (canonical claim [#79](https://github.com/joshuaparris-max/JoshOS/issues/79)); see [docs/prototypes/stage0-history-workshop.md](prototypes/stage0-history-workshop.md). All remain labelled Stage 0 prototypes only: Recovery has no backend and no privileged action, Explain reads only labelled sample data, Spaces stores layouts locally and closes nothing, Settings history affects supported appearance preferences only and is not a system rollback, and Workshop accepts only whitelisted local recipes with no arbitrary code, account, network or remote AI. No canonical JoshOS implementation or hardware evidence is claimed.

Research rationale and primary-source links are maintained in canonical backlog rather than duplicated here.

## Existing portfolio reuse (2026-12-20)
Follow canonical [portfolio integration](https://github.com/joshuaparris-max/JoshOS/blob/main/docs/product/PORTFOLIO_INTEGRATION.md) and PORT-01–07. D01/07: evaluate AntiSlop design review and existing creative tools; D02/05: consume canonical registry IDs and evaluate JoshPlatform; D03/04/09: prototype Crash Doctor evidence and explanations without exposing real private logs; D07: evaluate AppFactory typed generator; D08: preserve local-first patterns, use fixture data; D10/11: use AgentWitness evidence and shared contracts. Repository Town's original interactive world is a potential design inspiration, not an asset licence or claim of OS capability. Do not duplicate JoshHub Estate, import private overlays or imply simulated hardware is real. No new prototype completed by this update.
