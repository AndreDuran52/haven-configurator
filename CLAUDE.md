# CLAUDE.md: Haven Configurator

## What this is

A sectional-sofa configurator for the Haven sofa, used live with clients on an iPad (and on a laptop). The user picks a shape (U, L-left, L-right), types the room measurements, and edits pieces (seats, one-arm seats, wedges, tables) in a to-scale SVG plan view. A read-only **orthographic** 3D view shows the same sofa as flat, to-scale Top / Front / Side / 3/4 / Iso views. Outputs are vector PDF sheets (client + shop) at architectural scale, and share links.

It is a **standalone app**: its own repo, its own Vercel project, no login, no backend. The layout lives in the URL hash (`#c=…`), a localStorage draft and a localStorage "Saved layouts" list on each device. It is not part of any other app; the only hand-off to the production tracker is a PDF uploaded by hand.

## Docs (read before building)

- `docs/HAVEN-PLAN.md` is **the build plan and wins over everything else**, including the spec. §1 TL;DR, §3 where it lives, §5 engine, §10 milestones, §11 tests, §13 open questions, §14 kickoff prompts.
- `docs/spec-v3.md` is the owner's original spec. Where it differs from the plan, the plan wins (plan Appendix A).
- `docs/README.md` indexes the docs. `docs/prototypes/` is **reference code to port, never import**; `docs/evidence/` holds screenshots and sample PDFs.
- Do not assume anything the docs don't say. If the plan is silent, ask Andre (or use the §13 default and list it in the PR).

## Stack

Vite + React 19 (pinned 19.2.x: R3F peers React < 19.4) + TypeScript `strict`, Tailwind CSS, a few Radix primitives, zustand (vanilla store). three.js + @react-three/fiber + drei (camera-controls) for 3D, jsPDF + svg2pdf.js for sheets. vitest, oxlint, playwright-core. `vite-plugin-pwa` (precache-only service worker, from H2). Deployed on Vercel (production = `main`, a preview per branch). `@` → `src/`.

Layout: `src/{engine, ortho, state, plan, three, ui, export}` (plan §4). The share codec is `src/engine/codec.ts` (one sofa; link v4 = the straight sofa) wrapped by `src/engine/codecLayout.ts` (layouts, the room (link v5) and the snug seat count (link v6); the only one app code may use).

## Non-negotiable rules

1. **Engine purity.** `src/engine/**` is pure TypeScript: no React, react-dom, zustand, three, `@/…` or `../…` imports (oxlint-enforced). Every op is `(config, …) => EditResult`, never mutates its input, returns the same reference when refused.
2. **Config is the only domain state.** Everything else (`BuildResult`, dimensions, seats, warnings, fits) is derived and never stored. Drafts during a gesture; one commit per gesture = one undo step.
3. **The plan wins over the spec.** Rules, numbers and tests come from `docs/HAVEN-PLAN.md`; don't "fix" them from the spec.
4. **Lazy 3D and PDF.** three / `@react-three/*` only inside `src/three/**`, reached only through `lazy()` / `import()`; jsPDF and svg2pdf only through `await import()` in `src/export/`. `src/ortho/**` never imports three. No vendor `manualChunks`.
5. **Entry-chunk budget.** `npm run check:bundle` must pass: entry JS within budget (332 kB raw / 112 kB gzip since UX Phase 5, 2026-11-11; Andre allows up to 115 gzip; set in `scripts/check-bundle.mjs`), no `THREE.WebGLRenderer` or `jsPDF` markers in entry files. Dialogs and other rarely used UI load with `lazy()`.
6. **Share links are forever.** Codec changes bump the version, add a decoder/migration, and keep every golden link passing. Links carry geometry, fabric and finish only: never names, project numbers or prices.
7. **No hidden network.** No CDN HDRIs, no Draco decoder, nothing cross-origin; `.glb` exported without Draco. The app must work offline after one online load (from H2).
8. **No backend, no login** unless Andre explicitly starts H7 option (b). `priceFor` stays a stub, never rendered.
9. **Storage is fragile.** Every localStorage read/write goes through `src/state/storage.ts` (try/catch); the app must work with storage throwing.
10. **iPad first.** Touch targets ≥ 44 px, `touch-action` rules and safe-area insets per plan §8; never break `scope: "/"` or the iOS meta tags in `index.html`. Phones: view and share (editing best-effort).
11. Keep files under ~300 lines; extract when they grow.

## Milestones: one at a time, never skip ahead

Each milestone: `git fetch`, branch from `origin/main` (`h0b-scaffold`, `h1-engine`, `h2-plan-view`, `h3-ortho`, `h4-editing`, `h5-look`, `h6-exports`), build only that §10 block, meet its done-when list, open a PR, **stop**. Andre previews (localhost or the Vercel preview; from H2 on, installed on the iPad) and it merges on Andre's word. Tick the box below in the same PR.

**Current status: the side drawing and the person built** (plan §10 "The side drawing and the person", Andre 2026-11-11: the Side view is a cut-through drawing with the real measurements (1″ leg, 18″ seat, 23″ arm, 27″ back, 31″ back pillows; a tight seat with its stitch line at 9½″), in place of the 3D side picture, on screen and in the PDF; a person can be shown sitting, 5'9″ by default with a Height field and Extra back pillow: Without | With, from the View menu in 3D; the PDF never shows the person. Andre checks the Side drawings at 44″ and 36″ deep before it merges. Before it, UX Phase 5 (reduced): Hide panel). The app is shared over Zoom from a laptop: laptop first (1440 × 900, 1280 × 800), no interface text under 14 px, no pale grey, heavy plan lines; check screenshots at half scale. One light look (no dark mode). Colours: blue only for the selected piece on the plan, tan for buttons and selected panel states, amber only for warnings. **Next, in order (one PR each):** the look (link v7; waits on Andre's fabric list and logo), Phase 4 (hover, selection, "Both corners"), Phase 6 (picture tray, three one-taps). Seat depth = D − 18 (Q54, confirmed). No login (plan Q18). H7/H8 only when Andre asks.

- [x] H0 Docs hand-off (plan, spec, prototypes, evidence in `docs/`)
- [x] H0b Scaffold (Vite, strict TS, oxlint guards, vitest, bundle budget, manifest, Vercel)
- [x] H1 Engine + tests (nine §12 tests first, then G1–G11, E-tests, property test)
- [x] H2 Plan view + inputs, URL/draft state, service worker
- [x] H3 Read-only orthographic 3D viewer (Q1 = camera with spring-back orbit, plan §7.1, retired in 3b; Q9, Q10, Q12–Q14 defaults accepted)
- [x] H4 Editing (seams, tables, tray, tap menu, loose pieces; table style added 2026-09-26)
- [x] H5 Look (procedural pillows per Andre's photo, swatches, Sketch; Q16 fabric list still to come)
- [x] H6 Sheets (PDF/PNG), share links + `?view`, local Saved layouts (one simple sheet per Andre, 2026-09-26)
- [x] H5b Look pass: the real Haven (tight seat, 10″ frame (8″ since 2026-11-18), loose back cushions, table at 18″, inset legs, karate-chop pillows; Andre, 2026-09-27)
- [x] H5c Andre's Blender pillow (`src/three/models/pillow-square.glb`) + puffier back cushions (2026-09-27)
- [x] H5d Arm width editable (6–14″), arm shown in the plan (seat | arm), seat warning under 23″ (2026-09-28)
- [x] H6b Projects home (cards, save in place, unsaved-changes guard, backup/restore), Download / Print first (2026-10-02)
- [x] UX Phase 0 audit + Phase 1 (no partial commits, saved-list recovery, open project kept on reload, codec checks; 2026-10-02)
- [x] Shapes Stage A: layouts under the hood (sections, joins, link v3, store over Layout; 2026-10-26)
- [x] Shapes B1: the T in the plan (T shape form, both halves editable, T dimensions, PDF plan; 3D hidden for T's; 2026-10-27)
- [x] Shapes B1 QA fixes (loose pieces from either half, no stacking, stem message, `?view` copy, Reset of an opened T; 2026-11-06)
- [x] Editor redesign (UX Phase 2 reshaped: shape picker + tabs Size · Pieces · Look, wedge in the corner's menu and the Size tab, no bottom bar, trash bar over the plan, seam grips, move badge; 2026-11-06)
- [x] Freeform pieces: dropped 2026-11-06 (PR #15 closed unmerged; custom shapes go to CAD and Blender)
- [x] Back to the Haven: balance seats around a table, hide the T, straight sofa + link v4 (2026-11-06)
- [x] H6c Room floor (rectangle, Center / Back wall / typed gaps, Fill the width, fit and walkway warnings; plan, PDF, 3D floor; link v5; 2026-11-07)
- [x] UX Phase 3: understandable edits (Keep sofa size | Let sofa grow, result line, shape guard, top bar, labels and Room tab, Settings, grips on the selection, Overall | Detailed, View menu, Overview / Front / Side, one background; 2026-11-08)
- [x] UX Phase 3b: the quick notes (no dark mode, Design tab, hold ± to repeat, Size · Room · Pieces · Design panels, Room tab without an Add step plus four distances and a move pad, Overview / Top / Front / Side, no snap-back, no scale bar, Pillows in the plan, seat depth shown again, top-bar menus no longer clipped; 2026-11-08)
- [x] Fixes before the seat markers (arm width in Size, Tables in Design, View menu per view, plan pillows from the 3D model, Room rows Side to side / Front to back, tables between cushions: 32″ stepping down, both seats shrink equally, Table tapped goes to the middle; 2026-11-09)
- [x] Seat markers (one seat number everywhere; numbered circles in the plan, 3D Top and PDF; Snug saved with the layout, link v6; seat width in the View menu; 2026-11-09)
- [x] UX Phase 3c: keep my work (shape conversion in place, the seats stay; Mirror sides switch; even seats stay even; end table in the arm's place; a table in a seat's middle when both halves are 23″+; table ± from the middle in Pieces and the table menu; 2026-11-09)
- [x] UX Phase 5 (reduced): Hide panel (options A | B | C dropped, Andre 2026-11-11)
- [x] The side drawing and the person (Side = a cut-through drawing with measurements, stitch line at 9½″; person 5'9″ with a Height field, Without | With the extra back pillow, View menu in 3D; PDF side view without the person; 2026-11-11. Rounds 3–4, 2026-11-18: 8″ back frame, cushions taking 10″, Andre's Blender pillows standing 10° with a ball at every corner and arm end, Upright on the pillow, the 24″ standard table)
- [x] Model fix (one upholstered seat block stitched at 9½″; a plain table base with the seat's soft corners under a matte walnut top ⅛″ inside it; back cushions and pillows resting on the seat; 2026-11-20/25)
- [ ] The look (link v7: pillow colours and counts, Seats: Stitch line | No line, fabric list, logo; waits on Andre)
- [ ] UX Phase 4: hover, selection outline + size pill, "Both corners"
- [ ] UX Phase 6: picture tray, one-taps (Table at the end, Add a seat; "Table in the middle" came early, 2026-11-09)
- [ ] H7 Cloud saves + tracker hand-off (optional; do not start unless Andre asks)
- [ ] H8 Blender round-trip (later; do not start unless Andre asks)

Open questions: plan §13. Q1 is answered (camera; its spring-back was retired in 3b, Q58); every other question has a default.

## Gate (before every PR)

```
npm test && npm run lint && npm run build && npm run check:bundle
```

`npm run e2e` (needs a build; in cloud sandboxes `HAVEN_CHROMIUM=/opt/pw-browsers/chromium`) runs from H0b too. From H2 on it is part of the gate, and screenshots at 1180×820, 820×1180 and 390×844.

## Verification practices

- **vitest** for everything pure (engine, ortho, history, codec, dims). Paste the summary into the PR.
- **Playwright (Chromium)** via `playwright-core` in `e2e/*.mjs`, launched with `executablePath: process.env.HAVEN_CHROMIUM`. In cloud sandboxes the browser is preinstalled: `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`, executable `/opt/pw-browsers/chromium`. **Never run `playwright install`** there. On Andre's Windows machine, `npx playwright install chromium` once.
- Judge by outcome (DOM, measured pixels, PDF coordinates, decoded links), not by eye. Anything rAF-dependent (tweens, drag feel, idle frame counts) runs in Playwright or a foreground browser, never a backgrounded preview pane.
- Touch is checked with CDP touch emulation; real touch, frame rate and share sheet only on Andre's iPad. Mark anything not checked on a real device as UNVERIFIED.
- Offline checks: load once online, then reload with the network off in Playwright.

## Conventions

- Commits: `H<N>: <summary>` (e.g. `H1: port engine-a with §12 tests`), multi-line messages via `git commit -F <file>`. Stage explicit paths only; never `git add -A`.
- PR body: what was built, the done-when checklist with evidence, defaults used for unanswered questions, anything UNVERIFIED.
- Refer to Andre by name, or they/them.
- If the Vercel GitHub integration skips a branch, run `npx vercel deploy --yes`.
