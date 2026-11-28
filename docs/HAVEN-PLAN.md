# Haven Configurator: Build Plan (v2, 2026-09-25: standalone app)

This plan covers the Haven Configurator described in the build spec v3 (`docs/spec-v3.md`, cited here as §1–§14) and Andre's request: **"help me plan this, i want the sofa view to be orthographic."**

**v2 change (2026-09-25):** Andre decided the configurator is **its own project**: its own GitHub repo (`haven-configurator`), its own Vercel project and its own Claude Code cloud environment. v1 planned it as a lazy feature inside another app; every host-app dependency has been removed from this version (§3). The engine, rules, orthographic 3D design, plan view, exports and tests are unchanged.

It is the single document future Claude Code sessions build from. It condenses six research reports and two working engine prototypes. Numbers marked *measured* were produced by code that ran in the prototypes archived under `docs/prototypes/` (see Appendix B). Items marked **UNVERIFIED** have not been checked yet. Where this plan and spec v3 differ, **this plan wins** (Appendix A lists the differences; there is deliberately no separate spec v4 to drift out of sync).

---

## 1. TL;DR

- **"Orthographic" = the 3D view uses an orthographic camera.** Nothing shrinks with distance. The presets become a true Top plan, true Front and Side elevations, and a 3/4 axonometric view. Orbit and pinch-zoom still work, but pinch now changes the camera zoom instead of moving the camera. Because zoom is exactly *pixels per inch*, the 3D Top view lines up with the SVG plan to within 1e-4 px (*measured*), the Front/Side views carry an on-screen scale bar and height ticks, and a Front render drops onto a sheet at a stated scale. If Andre meant a drafting sheet (plan + front + side laid out together), H3 switches to the H3-alt block in §10.
- **Engine: model A ("explicit lengths + rebalancing ops"), plus five changes borrowed from model B:**
  1. When a table leaves the middle of a seat, the two halves merge back.
  2. The shape picker keeps the back run's pieces.
  3. The wedge slider stops at the last value that fits instead of being refused.
  4. The engine outputs `bounds` and `heights` alongside the pieces.
  5. With the lock off, adding or removing an arm keeps the cushion size.

  New rules: every edit returns a reason when it is refused, coffee-table clearance is measured diagonally to the wedge faces, and arms can never end up mid-run. Both prototypes pass all nine §12 tests. A wins on the §1 "neighbouring seats absorb" rule, seam drags, lock-off, share-link stability and UI simplicity (§4 below).
- **Where it lives:** a standalone Vite + React 19 + TypeScript (strict) app at the root of its own repo (`haven-configurator`), deployed as its own Vercel project and installable on the iPad/iPhone home screen through its own manifest. **No login and no backend** for H1–H6: the layout lives in the URL hash (`#c=…`), plus a localStorage draft and a localStorage "Saved layouts" list on each device. A share link is simply the app URL with `#c=` (with `?view` for a read-only client view), so there is no separate share page. A precache-only service worker (from H2) makes the installed app open with no network in a client's home. three.js and jsPDF stay out of the entry chunk; a lint rule and a post-build entry-chunk budget enforce this.
- **Milestones H0–H8, one at a time, one branch each (`h1-engine`, `h2-plan-view`, …):**
  - **H0** docs only (**done**): this plan, the spec, the prototype sources and a few evidence images are in `docs/`, so later sessions never depend on the planning session's scratch space.
  - **H0b** repo scaffold: Vite react-ts, strict tsconfig, oxlint guards, vitest, entry-chunk budget, manifest + iOS meta, Vercel project. A placeholder page only.
  - **H1** engine + tests, no UI.
  - **H2** plan view with measurement inputs, URL/draft state, service worker.
  - **H3** read-only orthographic 3D viewer. Moved up from spec phase 4, because it is what Andre asked about and it only depends on the engine.
  - **H4** editing.
  - **H5** Blender pillows, textures and the Sketch style.
  - **H6** PDF sheets, share links (incl. `?view`) and the local "Saved layouts" list.
  - **H7** cloud saves + hand-off to the production tracker: **optional, later, owner decides** (default: stay local, hand off PDFs by hand).
  - **H8** Blender round-trip, later.
- **3D stack:** R3F `<Canvas orthographic frameloop="demand">` with drei `<CameraControls>` (camera-controls 3.1.2) and a small fix for the first frame after idle. Framing uses a custom `fitOrtho`. Depth reads through a camera-relative key light, 1 px outlines and a contact shadow. The lazy 3D chunk is 1,012 kB raw / 273 kB gzip (*measured*).
- **Plan view, state and sharing:**
  - The plan is one pure SVG `<PlanDrawing>` that both the screen and the PDF use.
  - Undo history is hand-rolled around a draft slot, so one drag is one undo step.
  - A config fits in a text link: the Standard U encodes in 38 characters (*measured*).
  - Sheets are vector PDFs built with jsPDF + svg2pdf.js, at a true architectural scale. The Standard U prints at 3/8″ = 1′-0″.
- **One question has no default** (§13): Q1, the reading of "orthographic", must be answered before H3. (Q2 "where it lives" is answered: standalone. Q3 no longer applies.) H3 also needs the craft questions (Q9, Q10, Q12–Q14) answered, or their defaults accepted after Andre sees the Front/Side screenshots. Every other question has a default that applies if there is no answer.
- **Unverified:** nothing has run on a real iPad yet. All touch behaviour was checked with Chromium touch emulation. Every milestone from H2 on ends with Andre testing on an iPad using the Vercel preview.

---

## 2. "Orthographic"

**What it means for this build.** The 3D view (§7 "Views", §9) uses an `OrthographicCamera`. Consequences:

- **One scale everywhere.** R3F sizes the orthographic frustum in CSS pixels, so `camera.zoom` equals CSS px per inch. At zoom S, the Top preset is the SVG plan drawn at S px/in.
  - *Measured* at 3 viewports: 26 plan vertices at floor height and at 27″, max error 7.4e-5 px, silhouette IoU 0.99957–1.0.
- **Presets become exact drawings:** Top = plan; Front and Side = elevations that show the 1 / 10 / 18 / 23 / 27″ heights at true scale; 3/4 = an axonometric view.
- **Pinch and wheel change `camera.zoom`.** The camera never moves closer.
- **Depth cues have to replace perspective:** lighting, outlines, contact shadow.
- **Renders are to scale.** A render at a chosen px/in drops onto a sheet at an architectural scale.

**What it changes in the spec:**

| Spec | v3 says | This plan |
|---|---|---|
| §7 Views | "3D (orbit, plus presets: top, front, 3/4)" | Presets **Top, Front, Side, 3/4, Iso**, with exact camera directions (§7 of this plan). Orbit is limited to above the floor. Pinch changes zoom (px/in), with limits. The 3D view is view-only; all editing happens in the plan. |
| §9 3D approach | Soft studio light, light wood floor, ContactShadows | Adds orthographic depth cues: camera-relative key light, 1 px drei `<Outlines>`, ContactShadows placed at the world origin, a 1.5″ floor slab (a flat plane disappears in elevation), NeutralToneMapping. No HDRI background. |
| §10 Outputs | Plan only | Sheets add a **to-scale front elevation**: vector on the shop sheet, a shaded orthographic render on the client sheet (client-sheet pictures are Q30). The 3/4 render is labelled "not to scale". |
| §11 Stack | R3F + drei | Adds `camera-controls` (a drei dependency). The 3D code is a lazy chunk and never enters the entry chunk. |
| §13 Phases | 3D in phase 4 | A read-only orthographic viewer becomes **H3**, ahead of editing. |

**The alternative reading: classic multi-view drafting.** Plan, front and side elevations laid out together (third-angle: plan above the front, right side to the right of the front).

If Andre means this (Q1 = drafting or both), H3 is replaced by **H3-alt** (§10): a vector "Drawings" view built from the engine (`plan/elevation.ts`, already prototyped in `planview/src/plan/elevation.ts`, moves there from H6). For "drafting", the WebGL viewer becomes a later H3b. It is not dropped, because spec §7 ("3D, orbit") and §9 require it, unless Andre explicitly waives those. For "both", H3b follows immediately. Everything else stays as planned.

The orthographic-camera plan already produces a third-angle composite (*measured*: `ortho-demo/shots/export-sheet-third-angle-4ppi.png`), so the two readings share most of the work. Question Q1 in §13 asks which one.

The SVG plan view is orthographic already, so nothing changes there.

---

## 3. Where it lives

**Decision (Andre, 2026-09-25): a standalone app in its own repo.** `haven-configurator` has its own GitHub repo, its own Vercel project, its own Claude Code cloud environment and its own `CLAUDE.md`. It shares no code, database or deployment with any other app. (The Venegas production tracker is a separate app; the only hand-off between them is files, i.e. a shop-sheet PDF uploaded by hand, see H7.)

**What that means:**
- **Stack.** Vite + React 19 + TypeScript `strict` at the repo root, `src/` layout (tree in §4). Tailwind CSS for the chrome, plus the few Radix primitives the plan names (Slider, Popover, Dialog) as small local components. zustand (vanilla store) for state. vitest, oxlint, Playwright (`playwright-core`) for browser checks.
- **No login, no backend (H1–H6).** The engine, plan view, 3D view, exports and share links never need a server. The layout lives in three places, all on the device:
  - the URL hash `#c=<code>` (the live layout; reloads and share links restore it);
  - a localStorage **draft** (last committed layout, offered as "Resume last layout");
  - a localStorage **"Saved layouts"** list (named layouts on this device, H6).
  Every storage read and write is wrapped in try/catch; the app works with storage blocked (private mode), it just can't resume or save.
- **One entry, no share page.** Because the app needs no login, a share link is the app URL itself: `https://<app>/#c=<code>`. `?view` opens a read-only client view (plan + 3D + seat count, no editing chrome) with an "Edit a copy" button that drops `?view`. v1's separate `share.html` entry is gone.
- **Installed web app.** Its own `public/manifest.webmanifest`: `start_url "/"`, **`scope "/"`** (keeps in-app navigation out of a Safari sheet), `display "standalone"`, **no `orientation` field** (landscape and portrait both allowed), icons 192/512/maskable-512, plus `apple-touch-icon` 180. `index.html` carries `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, `apple-mobile-web-app-title`, and `viewport-fit=cover`; the top bar and the bottom slider/tray pad with `env(safe-area-inset-*)`. iOS caches a home-screen icon's settings when it is added, so manifest changes need the icon removed and re-added; get the manifest right in H0b.
- **Service worker: yes, precache-only, from H2.** An installed configurator is opened in a client's home, where Wi-Fi is often poor or absent, and there is no live data a cache could serve stale: everything the app needs is its own build output. So a service worker earns its place here:
  - `vite-plugin-pwa` with `strategies: 'generateSW'`, `manifest: false` (the hand-written manifest stays the source of truth), `injectRegister: null` and a manual `registerSW` call in `main.tsx`.
  - Precache every build asset, **including the lazy three.js and jsPDF chunks** and (from H5) the pillow `.glb` files and textures; precaching runs after first load, so it never slows first paint. `navigateFallback: 'index.html'`.
  - `registerType: 'prompt'`: a new deploy shows a small "Update available · Reload" chip. Never auto-reload: that would wipe an in-progress edit in front of a client (the hash and draft survive, but the jump is jarring).
  - The service worker never caches anything cross-origin (there is nothing cross-origin: no CDN HDRIs, no Draco decoder, §7).
  - **Verified at H2:** `vite-plugin-pwa` 1.3.0 supports Vite 8 (peer `^8.0.0`); the offline reload of `/` and `/#c=…` passes in Playwright. **UNVERIFIED:** how long iOS keeps the precache for an icon that is not opened for weeks.
- **Lazy heavy code.** three.js / R3F (≈ 273 kB gzip, *measured*) and jsPDF + svg2pdf (≈ 160 kB gzip) load only on demand (3D view, export), so first paint on the iPad is the engine + plan view only. The 3D chunk is warmed after first paint (§7.5).
- **Entry-chunk budget** instead of a baseline. `scripts/check-bundle.mjs` (from `docs/prototypes/placement/check-bundle.mjs`, extended) runs after `vite build`. "Entry JS" = the sum of JS files referenced by `dist/index.html` (entry + modulepreloads). It fails if entry JS exceeds **350 kB raw or 110 kB gzip**, or if a `THREE.WebGLRenderer` or `jsPDF` marker appears in any entry file. Basis: the real engine + `PlanDrawing` + dims + codec + react-dom measured 230 kB raw / 74 kB gzip (*measured*), plus headroom for the store and UI. At the end of H2 the budget is tightened to the measured entry size + 15 %, rounded up, and recorded in the script. **Tightened at H2 (2026-09-25):** measured 272.2 kB raw / 88.3 kB gzip, so the budget is now **314 kB raw / 102 kB gzip**.

**Considered and rejected:**
- *A feature inside another app (v1's recommendation):* superseded by Andre's decision. It tied the configurator to that app's login gate, database uptime and bundle, for a tool that needs none of them.
- *A backend from day one:* nothing in H1–H6 needs one. Cross-device saves are an optional later milestone (H7).

**Placement:**

| What | Where |
|---|---|
| App code | `src/**` at the repo root (tree in §4) |
| URL | `/` only. `#c=<code>` = layout; `?view` = read-only client view. No router. |
| Tests | `vitest.config.ts` at the root (node environment, `@` → `src/` alias), `src/**/*.test.ts`; DOM tests opt in per file with `// @vitest-environment jsdom`. Browser checks in `e2e/*.mjs` (`npm run e2e`) using `playwright-core` with `executablePath: process.env.HAVEN_CHROMIUM \|\| undefined`. In cloud sandboxes set `HAVEN_CHROMIUM=/opt/pw-browsers/chromium` (`PLAYWRIGHT_BROWSERS_PATH` already points at `/opt/pw-browsers`) and never run `playwright install`; on Andre's Windows machine run `npx playwright install chromium` once. Anything that depends on rAF (tweens, idle frame counts, drag feel) runs in Playwright or a foreground browser, never an embedded, backgrounded preview pane (it throttles rAF). |
| Assets | `public/models/` (pillow `.glb` files exported **without Draco**, textures). No CDN-hosted HDRIs: drei's `Environment` presets load from raw.githack.com, so use `<Lightformer>` or a self-hosted file. |
| Guards | `.oxlintrc.json` `no-restricted-imports`. Globally, patterns `three`, `three/**`, `@react-three/**` are allowed only in `src/three/**`. That the `three/` folder is only imported dynamically is enforced by `check:bundle`, not lint: *measured* with oxlint 1.85, `no-restricted-imports` also flags dynamic `import()` and has no option to skip it, so a lint pattern on `./three/**` would block the `lazy()` import itself (a static import of `src/three/**` pulls three into the entry and trips the `THREE.WebGLRenderer` marker). For `src/engine/**`: `paths: ['react','react-dom','zustand']` plus patterns `['react/**','zustand/**','three','three/**','@react-three/**','@/**','../**']` (the engine only imports `./` siblings). Use `/**`, not `/*`: *measured* with oxlint 1.72, `@/*` misses `@/state/store` and `three/*` misses `three/examples/jsm/…`. `ignorePatterns: ["docs/**"]` so the archived prototypes never add lint noise. Plus `scripts/check-bundle.mjs` (above). |
| Deploy | Vercel project `haven-configurator`, framework preset Vite, production = `main`, a preview per branch. No environment variables. A `vercel.json` only if a header rule is needed (`/assets/*` immutable caching is **UNVERIFIED**; the service worker makes it matter less). |
| Database | None. See H7 (optional). |

**Working rules** (also in `CLAUDE.md`):
- One milestone at a time; `git fetch` first; one branch per milestone (`h1-engine`, `h2-plan-view`, …) from `origin/main`.
- Commits are `H<N>: <summary>`.
- Andre previews every milestone (localhost or the Vercel preview, and from H2 on the iPad) and it merges on Andre's word.
- Price stays a pure stub (`engine/priceFor.ts`), never rendered, until Andre asks for pricing.
- Update the milestone checklist in `CLAUDE.md` in every H PR.

---

## 4. Architecture

```
index.html                 the only entry: manifest link, apple-mobile-web-app-* meta, viewport-fit=cover
public/
  manifest.webmanifest     scope "/", start_url "/", display standalone, no orientation lock
  icons/                   192, 512, maskable-512, apple-touch-icon-180
  models/                  pillow .glb (no Draco) + textures (H5)
src/
  main.tsx                 createRoot; registerSW (H2, prompt-to-update)
  App.tsx                  HavenStoreProvider + HavenLayout; reads ?view; lazy(() => import('./three/ThreeView'))
  engine/                  PURE TypeScript: no React / three / zustand / @/ imports (lint-enforced)
    types.ts defaults.ts pieces.ts layout.ts ops.ts buildHaven.ts
    seating.ts clearance.ts profiles.ts limits.ts codec.ts world.ts priceFor.ts
    *.test.ts              §12 tests + edge tests + property test + codec golden links
  ortho/                   pure camera math, no three import (lets HTML preset buttons avoid loading three)
    presets.ts orthoFit.ts screenBasis.ts  (+ orthoFit.test.ts)
  state/
    store.ts               zustand/vanilla createStore inside HavenStoreProvider; useHaven(selector)
    history.ts             past/present/future + draft slot + keyed coalescing (+ test)
    useUrlSync.ts          commit → debounced history.replaceState (#c=, keeps ?view); hashchange → load
    storage.ts             try/catch localStorage wrapper (+ test with storage throwing)
    useDraft.ts            localStorage draft, offered as "Resume last layout"
    savedLayouts.ts        localStorage "Saved layouts" list {id, name, code, savedAt} (H6)
  plan/                    SVG only, never imports three
    PlanView.tsx PlanDrawing.tsx DimsLayer.tsx GripsLayer.tsx PlacementPins.tsx
    usePlanGestures.ts dims.ts hitTest.ts tableSnap.ts elevation.ts geometry.ts
    format.ts textMetrics.ts theme.ts   (+ DrawingsView.tsx only under H3-alt)
  three/                   the ONLY folder that may import three / @react-three/*; loaded via lazy()
    ThreeView.tsx Rig.tsx controls.ts parts.ts prism.ts keyLight.ts SofaModel.tsx
    Pillows.tsx export.ts parity.test.ts
  ui/  HavenLayout.tsx TopBar.tsx Sidebar.tsx MeasureField.tsx WedgeSlider.tsx
       PieceTray.tsx TapMenu.tsx StartMenu.tsx WarningsList.tsx ExportMenu.tsx
       SavedLayouts.tsx UpdateChip.tsx ViewModeBar.tsx
  export/  sheet.tsx pdf.ts png.ts share.ts               (jspdf + svg2pdf loaded dynamically)
scripts/check-bundle.mjs   vite.config.ts   vitest.config.ts   .oxlintrc.json   e2e/*.mjs
docs/{README.md, spec-v3.md, HAVEN-PLAN.md, prototypes/, evidence/}   (H0, done)
CLAUDE.md   README.md
```

**Data flow.** One source; every view derives from it:

```
Config (plain JSON, the only domain state)
   │  draft ?? config  ("live")
   ▼
buildHaven(live) ── memoised per object (WeakMap) ──► BuildResult
   pieces[] (polygons, arms, backs, cushion rects, heights) · runs · seams · gaps
   seats · opening · clearances · warnings · exportBlocked · bounds · heights
   ├─► plan/PlanDrawing  (SVG <g>, plan inches, y-down)  ─► screen editor, PDF sheet, PNG
   ├─► plan/elevation    (vector front/side from pieces + profiles)  ─► shop sheet
   ├─► three/parts       (pieces → rounded prisms, §3 heights)  ─► ortho 3D, exportView renders
   └─► engine/codec      (Config ⇄ text)  ─► #c= hash, share links, draft, saved layouts, QR
```

**Store vs derived.**

| State | Holds |
|---|---|
| **Store** | `config`, `draft \| null`, `past[]`, `future[]` (limit 100), `lastKey`/`lastAt`, and `ui: {view, look, preset, selectedId, menu, placing, planFit, lastStart, readOnly}` (`lastStart` = the last Start-menu choice, used by Reset; `readOnly` from `?view`). |
| **Derived, never stored** | `built`, the dimension layout, grips, seats, warnings, `exportBlocked`, the fit. |
| **Refs inside `usePlanGestures`** | Gesture bookkeeping: pointerId, `startConfig`, frozen screen-to-plan transform (CTM) and k, latest point, animation-frame id. |
| **localStorage** (through `state/storage.ts`) | The draft code and the Saved-layouts list, both as codec strings (never raw JSON, so they share the link's versioning and migrations). Read once on demand, never mirrored into the store. |

**Module boundaries.**
- `engine/` has zero React, three or zustand imports.
- `ortho/` has zero three imports.
- `three/` is reachable only through `lazy(() => import('./three/ThreeView'))` from `App.tsx`, and from `export/` for renders.
- `export/` loads jspdf and svg2pdf with `await import()`.
- `engine/priceFor.ts` is a pure stub (§9); nothing in `ui/` or `plan/` imports it.
- The ortho demo hit a trap here: one value import (`PRESETS`) from a module that imports three pulled all of three into the entry chunk. That is why `ortho/presets.ts` must not import three.

---

## 5. Geometry engine

### 5.1 Verdict: model A, with grafts from B

Both prototypes were re-run for this plan (2026-09-24):

| | engine-A (explicit lengths) | engine-B (pinned + flex, solved at build) |
|---|---|---|
| Tests | **42/42 pass**, tsc clean; includes a 4,000-op property test | **45/45 pass**, tsc clean; includes a 5,000-op fuzz (120,000 once) |
| §12 tests 1–9 | all pass | all pass |
| Engine lines (excl. tests) | 1,660 in 7 files (layout 451, ops 406) | 1,483 in 6 files (layout.ts 819, over the repo's ~300-line guideline) |
| §1/§6 "the **neighbouring** seat pieces absorb" | Yes: the nearest seat unit absorbs | No: every flex seat in the run absorbs equally (pinned in B's own test) |
| Measurement / wedge / D changes | An op rebalances at the run ends. W=140 on the Standard U is refused (*measured*: same reference returned) | No op needed; never refused; degrades to "relaxed" or "overflow" and recovers when the size comes back |
| Seam drags | Native: stored lengths, the pair total is invariant | Pins both pieces. Flex seats get used up, so later W changes land on whichever seat is still flex. Needs "pinned" indicators and a "reset sizes" action |
| Table drag round-trip | Path-dependent: 3b, then back to the back run, leaves the leg at [armless 45][one-arm 27] (*measured*) | Clean: flex halves merge back |
| Lock off | Native: W/L/R re-derived from run sums (`deriveOutside`, ~13 lines) | Bolted on: about 60 lines of per-op hints and a verify-and-pin fallback; the fuzz test found a real bug in it |
| Undo / determinism | Plain JSON, pure, id counter, same reference on no-op | Same |
| Share-link stability | The stored lengths *are* the geometry: old links never reshape. Codec built and round-trip tested on A (400 random sequences) | Geometry comes out of the solver, so any rule change reshapes old links. Links would need a rules version |
| UI burden | Piece ids stable (split pieces reuse ids). One concept: pieces | Split sub-ids (`s2.0`) appear and disappear, so selection must key on segment id. Pinned/flex indicator, unpin, and four solver states to show |

**Decision: A.** The shop cares about pieces. A stores exactly what goes on the shop sheet. It matches §1's "neighbouring seats absorb". Seam drags, lock-off, undo and share links all fall out directly. B's real advantages are narrow: measurement changes that never fail, and clean table round-trips. Both can be grafted onto A. A's weaknesses cannot be removed from B without re-introducing stored lengths.

**Grafts and changes to the A prototype (all must be covered by tests in H1):**

| # | Change | From | Why |
|---|---|---|---|
| G1 | A table split tags both halves `joinedBy: tableId`. Whenever that table stops sitting directly between its two tagged halves (`moveTable` to any placement, including a same-run seam; `deletePiece`; `setEndCap` removing it), the halves merge into one seat **first**: the merged seat takes the split target's id, keeps the arm, and its footprint is the sum of the halves. Only then is the freed width absorbed or the table re-placed. Every `Placement` passed to `moveTable` (seam indices, split `pieceId`s) is resolved against the run after the table is removed and the merge applied; `anchoredTargets(c, id)` is computed on that same post-removal config. Any manual edit of a half (resize, seam drag, convert, delete, reorder) clears both tags. | B (merge rule) | Makes 3b → back to the back run return exactly the Standard U, so "try it there… no, put it back" works by dragging. |
| G2 | **Superseded by UX Phase 3c (2026-11-09, Q69): the seats stay** (see §10 "Phase 3c"); the text below is the H1 rule. `setShape` keeps the back run's pieces. For U → L, the end that becomes open absorbs +C at that end. The edge seat then becomes one-arm (footprint kept), or an edge table becomes the table end cap. L → U: the back end that becomes a wedge end absorbs −C there by the needed-space rule (refused with `infeasible` + `min.W` if it can't); an arm at that end is removed (footprint kept); a table there stays, now beside the wedge; the new leg gets the default fill. L-left ↔ L-right mirrors: the back's order is reversed and arm ends flipped on back pieces only; leg pieces are copied unchanged (legs run from the wedge in y); L and R are swapped, so mirroring twice is the identity. `setShape` holds W and the kept leg under both lock states. | B | A's version default-filled the back and lost the user's edits. |
| G3 | `setWedge` under the lock clamps to the last C every run can absorb (scanning 1″ steps from the current C toward the target), instead of refusing. `wedgeRange(config)` gives the slider its live feasible range. | B | A slider that silently won't move is worse than one that stops. |
| G4 | `BuildResult.bounds` (plan extents) and `BuildResult.heights` (the `profiles.ts` z-values). | B | Feeds the SVG viewBox, `fitOrtho` and elevations with no per-view recomputation. |
| G5 | Adding or removing an arm (convert, end cap, `replaceArm`): **lock on** keeps the piece footprint, so the cushion changes by ±14. **Lock off** keeps the cushion, so the run changes by ±14. | B | "Lock off: a run grows instead" (§1). *Test E1: lock off, `moveTable(back table → left, replaceArm)` gives W 188→156, L 132→150. (Lock-off `setEndCap(left, 'table')` adds a new table: W 188, L 150.)* |
| G6 | Every op returns `EditResult = {config, rejected}`. When refused, `config === input` and `rejected = {code, message, min?}`. `limits(config)` computes minimum W/L/R: corners + tables + arms + 6″ × each seat unit. | new (both lacked it) | Lets the UI say "Can't fit: min W 158″" (W=140 Standard U: 2×60 + 32 + 6 = 158). |
| G7 | Clearance = Euclidean distance from the coffee-table rectangle to built sofa polygons (wedges, seats, tables; never gaps), reported per region: `back` = back-run pieces, `left`/`right` = leg pieces, `backLeft`/`backRight` = the wedge's angled face from (C, D) to (D, C) (mirrored x′ = W − x). A region the shape lacks is `null`. `min` = the smallest non-null value; warn if `min` < 14; `coffeeOverlap` if any region intersects. | spec audit | A measured only straight out from each edge, which misses a table corner facing the wedge (11.3″ diagonal vs 16/16 straight). |
| G8 | `snugWidth` setting (default 24). Snug seats = floor(len / min(snugWidth, seatWidth)). | B | §8 treats seat width as a setting; snug is the same kind of setting. |
| G9 | Auto-split divides into **equal overall piece lengths** (arm included), as §7 literally says. The prototype made cushions equal instead. Owner question Q6. | B / spec | Literal spec, fewest distinct frames. Switching to equal cushions is a one-function change. |
| G10 | Integer half-inch arithmetic inside `distribute`/`absorb` (`toH`/`toIn`). | B | Exact sums with no float reasoning. |
| G11 | **Arm invariant**, asserted in `finalize`: in every run, each one-arm piece's arm faces the run's open end, and nothing but at most one table lies between it and that end. Runs with no open end (U back) hold no one-arm pieces. Any op whose result would break this (`addPiece`, `reorderPiece`, `moveTable`, `fillGap`, `convertPiece`) is refused with `notAllowed`: "Remove the arm first (end cap Open)". `convertPiece(→ oneArm)` is allowed only on the last seat before the open end. | spec audit | No mid-run arms (§4: "goes at the open end"). A's version only guarded the one-arm piece itself; reordering *another* piece past it still stranded the arm. |

### 5.2 Types (target; engine-A verbatim, trimmed, with grafts marked)

```ts
export type Shape = 'U' | 'L-left' | 'L-right';
export type RunId = 'back' | 'left' | 'right';
export type CornerId = 'backLeft' | 'backRight';
/** Run-local end. Runs are ordered by increasing x (back) or y (legs); legs start at their wedge. */
export type RunEnd = 'start' | 'end';
export type EndKind = 'wedge' | 'open';
export type SeatKind = 'armless' | 'oneArm';
export type RunPieceKind = SeatKind | 'table' | 'gap';

export interface RunPiece {
  id: string;            // from Config.nextId: stable, used for keys / tap menu / selection
  kind: RunPieceKind;
  length: number;        // along-run footprint, multiple of 0.5; oneArm INCLUDES its 14" arm
  arm?: RunEnd;          // oneArm only
  splitGroup?: string;   // auto-split siblings = one logical seat; re-merge when ≤ 108
  joinedBy?: string;     // G1: halves of a seat split around table <id>
}
export interface LoosePiece { id: string; kind: 'ottoman' | 'coffeeTable'; x: number; y: number; w: number; d: number }  // coffeeTable: w === d (§4 "free square")

export interface HavenDims {           // §3, kept as data so §14 answers are data changes
  A: number; B: number; backFrame: number;        // 14 (arm width, editable 6–14 since H5d), 8, 8 (the real back frame: 10″ in H5b, 8″ measured on the showroom Haven, Andre 2026-11-18; links never carry it)
  legHeight: number; deckHeight: number; seatHeight: number;   // 1, 9.5 (the stitch line; 10 before 2026-11-11), 18
  cushionCrown: number; cushionEdge: number;      // 8, 8 (H5b: the tight seat is flat; kept so old links decode)
  armHeight: number; backHeight: number; tableHeight: number;  // 23, 27, 18 (H5b: table top flush with the seat)
  ottomanHeight: number; coffeeTableHeight: number;            // 18, 16 (Q29)
}
export interface Config {
  schema: 1;
  shape: Shape;
  W: number; L: number; R: number; D: number;   // L and R both kept even if the shape lacks one
  wedgeC: number | null;                        // null = auto (D + 16); number = slider value, sticks
  lockOutside: boolean;
  runs: Partial<Record<RunId, RunPiece[]>>;
  loose: LoosePiece[];
  seatWidth: number; snugWidth: number;         // 28, 24 (G8)
  fabric: string;                               // key into the FABRICS data table; 'boucle-white' to start
  tableFinish: 'walnut' | 'darkWood';
  dims: HavenDims;
  nextId: number;
}

export type Placement =
  | { run: RunId; at: 'seam'; seam: number }        // between pieces seam-1 and seam
  | { run: RunId; at: 'split'; pieceId: string }    // middle of a seat (test 3b)
  | { run: RunId; at: 'replaceArm' };               // at the open end, in place of the arm (test 3a)
export type EndCap = 'arm' | 'table' | 'open';
export type EndCapState = EndCap | 'armTable' | 'unfilled';   // derived, never stored

export interface Rejection { code: 'noRoom' | 'infeasible' | 'notAllowed'; message: string;
  min?: Partial<Record<'W' | 'L' | 'R' | 'C', number>> }
export interface EditResult { config: Config; rejected: Rejection | null }   // G6

export interface BuiltPiece {
  id: string; kind: 'wedge' | SeatKind | 'table' | 'ottoman' | 'coffeeTable';
  run: RunId | null; corner: CornerId | null; index: number | null; offset: number | null;
  length: number; depth: number; cushion: number | null;   // cushion = length − A on oneArm
  bbox: Rect; polygon: Pt[];                               // one winding for every piece
  arm: { at: RunEnd; facing: 'LAF' | 'RAF'; rect: Rect } | null;
  backs: Rect[]; cushionRect: Rect | null; height: number | null; splitGroup: string | null;
}
export interface BuildResult {
  shape: Shape; W: number; L: number; R: number; D: number; seatDepth: number;
  wedge: { C: number; auto: boolean; face: number; readout: string };
  runs: BuiltRun[];              // available, sum, filled, unfilled, ends, endCap, origin, seams
  pieces: BuiltPiece[]; gaps: BuiltGap[];
  seats: { comfortable: number; snug: number; label: string };
  opening: { width: number; depth: number } | null;
  clearances: Clearance[]; warnings: Warning[]; errors: string[];   // Clearance = {pieceId, back, left, right, backLeft, backRight, min} (G7)
  exportBlocked: boolean;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };   // G4
  heights: HavenDims;                                                   // G4
}
```

### 5.3 Operations

Every op is pure: `(config, …) => EditResult`, built on one choke point, `edit()`. `edit()` JSON-clones the config, mutates the draft, then runs `finalize()`. `finalize()` normalises each run, re-derives W/L/R when the lock is off, and asserts the invariants (it **throws** on a violation, so engine bugs cannot pass silently).

| Group | Signatures |
|---|---|
| Presets | `standardU(o?)`, `standardL(side, o?)`, `blankConfig(shape, o?)` → `Config` |
| Build | `buildHaven(c): BuildResult` (layout and validation only, never rebalances); `limits(c)`; `wedgeRange(c): {min, max}` |
| Measurements | `setMeasurements(c, {W?, L?, R?, D?})`, `setWedge(c, C)`, `resetWedge(c)`, `setLock(c, on)`, `setSeatWidth(c, w)`, `setShape(c, shape)` |
| Pieces | `addPiece(c, kind, placement, opts?)`, `deletePiece(c, id)`, `resizePiece(c, id, length)`, `convertPiece(c, id, arm?)`, `setEndCap(c, run, cap)`, `reorderPiece(c, id, toIndex)`, `fillGap(c, gapId, kind)` |
| Seams | `dragSeam(c, run, seam, dx)`: always called with the **gesture-start** config and the **cumulative** dx |
| Tables | `moveTable(c, id, placement)`; `anchoredTargets(c, id): {placement, anchor: Pt}[]` for drag snapping; `snapTable(startConfig, id, pointer)` |
| Loose | `addLoose(c, kind, at?)`, `moveLoose`, `resizeLoose`, `deleteLoose` |
| Codec | `encode(c): string`, `decode(s): {config} \| {error: 'damaged' \| 'newer'}` |

A no-op (e.g. `setLock` to its current value) returns `{config: input, rejected: null}`. `deletePiece`/`reorderPiece` on a wedge id: `notAllowed`. `fillGap` kind ∈ armless \| oneArm \| table; the arm on a seat fill is automatic (see Cushion floor); a table fill is refused over 108 and warns outside 16–40.

### 5.4 Rules

**Units.**
- Stored lengths and W/L/R are multiples of 0.5″. D and C are whole inches, so auto C = D + 16 and the slider range [D, D+30] are too (the prototype allowed D 40.5 and stored C 56.5).
- Inputs snap at the op boundary: W/L/R, piece lengths and seam dx to 0.5; D and C to 1 (`setWedge` rounds C to 1″ before clamping).
- Internal arithmetic is in half-inch integers (G10).
- Displayed-only values (angled face, clearance) are shown to 1 decimal.

**Runs and wedges (§8).**
- Available space:

  | Run | Available |
  |---|---|
  | U back | W − 2C |
  | L back | W − C |
  | Left leg | L − C |
  | Right leg | R − C |

- Run ends:

  | Shape | Back run | Each leg |
  |---|---|---|
  | U | wedge / wedge | wedge / open (end) |
  | L-left | wedge / open (end) | wedge / open (end) |
  | L-right | open (start) / wedge | wedge / open (end) |

- Wedges are structural, not run pieces.
  - Back-left wedge: (0,0)(C,0)(C,D)(D,C)(0,C).
  - Back-right wedge: x′ = W − x, with the point order reversed.
  - Duplicate vertices are dropped when C = D.
- **Invariant, checked after every op:** every run (gaps included) sums **exactly** to its available space; no stored seat or table is over 108 (gaps may be any positive length); every stored length is > 0 and on the 0.5 grid; every seat cushion is ≥ 6; the G11 arm invariant holds.

**Absorption (lock on, piece edits).**
- The anchor is the edited piece (which is excluded from absorbing) or a seam.
- Distance is counted in pieces; pieces touching the anchor are at distance 0.
- A split group counts as one unit. **Tables, wedges and arms never absorb.**
- **Freed space (+Δ):**
  - If the run has any gap: for a piece edit, the freed space becomes a gap immediately after the edited piece (or at the seam), merged with adjacent gaps; for a measurement/D/wedge change, the nearest existing gap grows. Placed pieces never change length (Blank mode).
  - Otherwise the nearest seat unit grows (ties: larger cushion, then lower index, as for needed space), auto-splitting if needed.
  - If the run has no seat at all, a gap is created.
- **Needed space (−Δ):**
  - Gaps first, nearest first.
  - Then seat units in order of distance, then **larger cushion**, then lower index. Each can shrink down to a **6″ cushion floor**, cascading to the next unit.
  - If space is still needed after that, the op is refused (`noRoom`).
  - The 20″ minimum stays a warning, never a clamp.

**Cushion floor.** Every seat cushion is ≥ 6″ after every op. An op that would make one smaller is refused with `noRoom` (resize, convert, `setEndCap` arm, `addPiece`, typed lengths). Default fill and `fillGap` add the arm only if the remaining cushion is ≥ 6, otherwise place an armless seat; a run or gap shorter than 6″ stays a gap. Seam drags use their own clamp (below).

**Measurements, D and wedge (§5, §7).** These always hold the outside size, lock on or off.
- A wedge end absorbs −ΔC. An open end absorbs its run's outside change. A U back takes ΔW in halves at its two wedge ends; the start end gets the extra 0.5. Growth is applied before shrinkage.
- **D:** presets 44 / 40 / 36, free entry in [30, 48], snapped to 1″, and D must exceed B. Auto C follows D + 16.
- **Manual C** sticks through D changes, clamped into [D, D+30], until "Reset wedge". The clamped value is stored: C 74 at D 44 → D 36 gives 66, and going back to D 44 keeps 66.
- **`resetWedge(c)`** sets `wedgeC = null` (C = D + 16). If that C doesn't fit, it is refused with `infeasible` + `min.W` (unlike the slider, which clamps).
- **Infeasible measurements** are refused (`infeasible`, with `min`) and the field shows the minimum.
- **Test 2:** D 44 → 36 gives C 52 and ΔC = −8. Each wedge end gives +8 to its nearest seat, skipping the table. Back armless becomes 52, legs 80.

**Auto-split and rounding (G9).**
- A logical seat is a lone seat or a split group.
- If its footprint is over 108, it becomes n = ceil(len / 108) pieces of **equal footprint, arm included**. The arm stays on the piece at the arm end.
- Remainder half-inches go to the pieces **farthest from the arm**; with no arm, to the pieces nearest the run start.

  | Length | Result |
  |---|---|
  | 148 (test 5) | 74 + 74 |
  | 148.5 | 74.5 + 74 |
  | 248 | 83 + 82.5 + 82.5 |
  | One-arm 200 | armless 100 + one-arm 100 (86 + 14) |

- A group is re-divided on every normalise, and re-merges into one piece (keeping the original id) once it fits in 108. So W 300 → 188 restores the armless 36.
- A manual edit of a member dissolves the group permanently: resize, convert, delete, table split, or dragging the seam *inside* the group. Dragging a group's *outer* seam keeps it equal.

**Tables (§6).**
- Width 16–40 is a warning only. More than 108 is a hard limit (tables cannot split). Several tables are allowed.
- **`seam` placement:** insert, then absorb.
- **`split` placement:**
  - The shared cushion is the target's cushion minus the table width with the lock on, or the target's **full** cushion with the lock off (the run then grows by the table width). It is shared equally on both sides.
  - The extra 0.5 goes to the side away from the arm (with no arm, to the start side).
  - The arm stays on the outer half.
  - At least 12″ of cushion must remain; otherwise the op is refused.
  - Both halves are tagged `joinedBy`.
  - **Test 3b:** leg cushion 58 − 32 = 26, giving [armless 13][table 32][one-arm 27 = 13 + 14].
- **`replaceArm` placement:** the end seat loses its arm (G5 decides whether the footprint or the cushion is kept), then the table is appended at the open end. Refused (`notAllowed`) when the end is already `table` or `armTable`; with end cap `open` it is simply a seam placement at the open end.
  - **Test 3a:** [armless 40][table 32]. The back absorbs +32, giving armless 68.
- **"Outside the arm"** is simply a `seam` at the run end next to a one-arm piece (end cap `armTable`). Lock on: [one-arm 40 (26 + 14)][table 32].
- **Moving a table:**
  - To a seam in the same run: a pure reorder (lengths unchanged, seam counted without the table).
  - Anywhere else: remove (G1 merge, then the source absorbs +w at the old seam, or the run shrinks with the lock off), then place.
- **Drag snapping** uses anchors: every seam, every seat midpoint (split), and two special anchors for the run end.
  - `replaceArm` is anchored on the arm's centre.
  - "Outside the arm" is anchored half a table beyond the open end.
  - Both land in the same place, so each needs its own anchor. The ordinary seam at the open end is **not** an anchor when the end piece is one-arm; that placement exists only as the outside-the-arm anchor.
  - The nearest anchor wins, with 6″ hysteresis.

**End caps (§4)** are derived from the end pieces:

| End pieces | End cap |
|---|---|
| End seat has an arm at that end | `arm` |
| End is a table whose inner neighbour has no arm | `table` |
| Table outside an arm piece | `armTable` |
| End is a gap | `unfilled` |
| Anything else | `open` |

`setEndCap` transitions:

| Target | From | Result |
|---|---|---|
| **arm** | open | Adds an arm to the end seat |
| | armTable | Removes the table (absorbed) |
| | table | Removes the table, then adds the arm |
| **table** | arm or open | a new table (24″, stepping down to 20″; 32″ before 2026-11-18) in place of the arm |
| | armTable | Drops the arm, keeps the table |
| **open** | any | Removes the arm and/or the table |

Refused on wedge-only runs and on unfilled ends.

**Lock.**
- **On (default):** piece ops never change W/L/R.
- **Off:** piece ops change their run's sum, and W/L/R are re-derived after every op:
  - U: W = sum(back) + 2C
  - L shapes: W = sum(back) + C
  - L = sum(left) + C; R = sum(right) + C
- A table moved from the back to a leg with the lock off changes both W and L.
- In a run containing a gap, space for a new or grown piece comes from gaps first (nearest first); only what the gaps can't cover grows the run. Freed space becomes a gap as with the lock on. So Blank mode behaves the same under both lock states, except that W/L/R can grow.
- Deleting the last non-gap piece of a leg with the lock off is refused (`notAllowed`, "Switch to an L instead").
- Typed measurements, D and the wedge slider still hold the outside size with the lock off.
- Turning the lock back on freezes the current values.
- While unlocked, the sidebar shows the values from the moment of unlocking as a reference ("W 206 · was 188"). This is UI state, not config.

**Blank mode (§2).**
- Wedges come with the shape. Each run starts as one stored gap. No arms are added automatically (test 8).
- New pieces use up gaps first, then cascade into seats (lock on or off, see Lock).
- Adjacent gaps merge; zero-length gaps are removed.
- "Fill" turns a gap into a seat, with an arm if the gap touches an open end and the cushion floor allows it.
- `exportBlocked` = any gap or any build error. This blocks **both** sheets. Share and save stay allowed.

**Seam drag (§7).**
- Allowed on seat|seat, seat|table and seat|gap seams. Not allowed on wedge seams (use the slider) or at the open end.
- dx snaps to 0.5 and the pair total never changes, so the lock does not matter.
- Each side is clamped to [min(rule, now), max(rule, now)], so a drag never creates a new violation and never jumps. The rules:
  - seat cushion ≥ 20
  - piece ≤ 108
  - table 16–40
  - gap ≥ 0
  - a split group has no upper bound (it re-splits)

**Presets.**
- **Default fill** of a run = one seat for the whole length, with an arm at the open end if its cushion is ≥ 6 (spec §8); auto-split if over 108.
- **`standardU()`:** W 188, L 132, R 132, D 44; back = [table 24][armless rest] if rest ≥ 6, else default fill; legs default fill. **Andre, 2026-11-18:** the standard table is 24″ (60 | 24 | 44 | 60, still 188″; 32 | 36 before). The L's, the Straight and Blank open without a table. `standardU({ table: 32 })` builds the older U, which the §12 tests and golden links below are written against (links keep every table's width forever).
- **`standardL(side)`:** W 132, kept leg 132 (the other leg's value stays 132), default fill, no table (Q5). The literal spec wording ("the same pieces minus one leg") would leave a 188″ back with the table at the open end and no arm; spec test 4 instead shows the L's back as a plain one-arm fill, so the plan follows test 4. The shape picker on an edited U (G2) deliberately keeps the user's pieces instead.
- **`blankConfig(shape)`:** one gap per run of length > 0.
- **`addPiece` defaults:** armless 36, one-arm 50 (36 + 14), table 24 (`TABLE_DEFAULT`; 32 before 2026-11-18).

**Reorder.**
- Seats and gaps move within their run.
- One-arm pieces stay at their arm end (G11).
- Tables move with `moveTable`. Wedges are fixed.

**Derived numbers (§8).**
- **Seat depth** = D − B − 8, measured to the loose back cushions (8″ deep; Andre, 2026-09-27): 26 at D 44. Warn below 16, which warns for the same sofas as the old rule (D − B under 24): D under 34.
- **Seat count:**
  - Each wedge counts 1.
  - A stretch is a run of seat cushion broken by wedges, tables, arms, gaps and run ends. Piece seams and split seams do *not* break a stretch.
  - Comfortable = floor(len / seatWidth); snug = floor(len / min(snugWidth, seatWidth)).
  - Label: "Seats N", or "Seats N–M" with an en dash.
- **Opening (U only):** W − 2D wide × min(L, R) − D deep. Warn if either is under 60. L shapes get `null`.
- **Wedge:**
  - Angled face = (C − D)·√2. Warn only when 0 < face < 8; a square corner is legal.
  - Readout: `Wedge 60 × 60 · angled face 22.6"`.
- **Clearance (G7):** coffee table only, per region, using exact distances (wedge faces included). Warn under 14. Standard U with a centred 48″ table: back 20, left 26, right 26, backLeft = backRight 21.2.
- **Default coffee-table position:** centred in the inside region, then pushed away from the sofa until every clearance is ≥ 14 when possible. Region: U = the opening; L-right x ∈ [0, W − D], y ∈ [D, R]; L-left x ∈ [D, W], y ∈ [D, L]. (The prototype's L fallback placed it on top of the leg.)

**Warnings** (amber chips, never blocking):

| Code | Fires when |
|---|---|
| `pieceOver108` | A piece is over 108 (safety net) |
| `seatNarrow` | A cushion (not the piece) is under 23: "Seat 17″ (under 23)" (H5d, Andre 2026-09-28; was `seatUnder20`). 20 stays the smallest a resize makes |
| `tableOutOfRange` | A table is outside 16–40 |
| `wedgeFaceUnder8` | The angled face is over 0 and under 8 |
| `openingUnder60` | Either opening dimension is under 60 |
| `seatDepthShort` | Seat depth (to the back cushions) is under 16: "Seat depth 12″ (under 16)" at D 30 (H5b; was `seatDepthUnder24`) |
| `coffeeClearanceUnder14` / `coffeeOverlap` | Coffee table too close / overlapping |

**Loose pieces** never touch runs, the lock, W/L/R or the seat count. `resizeLoose` keeps w = d for the coffee table (§4 "free square", one "size" field in its menu); the ottoman is a free rectangle.

**Arm side** uses the industry convention of how the arm looks when you **face** the piece:

| Piece | Arm side |
|---|---|
| U left-leg end piece | LAF |
| U right-leg end piece | RAF |
| L-right back piece (arm at x = 0) | LAF |
| L-left back piece | RAF |
| L-left leg end piece | LAF |
| L-right leg end piece | RAF |

Owner question Q7.

---

## 6. Spec gaps and proposed resolutions

These are deduplicated from the spec audit (ENG-, 3D-, EXP-, PLAT-, ORTHO- ids) and from what the prototypes decided. Every resolution has been checked against all nine §12 tests. Rules for tests 1–9 run on the A prototype were re-verified on 2026-09-24.

| id | § | Issue | Resolution | Owner? |
|---|---|---|---|---|
| ENG-01 | §1/§11 | Config stores intent or lengths? | Explicit lengths; pure ops (§5) | no |
| ENG-02 | §1/§6 | Which seat absorbs; the table sits next to the left wedge in tests 2 and 6 | Nearest seat unit, tables skipped; then larger cushion, then lower index; 6″ floor with cascade | no |
| ENG-03 | §4/§8 | Arm as element vs part of the piece | Part of the one-arm piece's length (`length` includes 14); outputs expose `cushion` | no |
| ENG-04 | §4/§6 | "Outside the arm" vs the three end caps | Derived state `armTable`; with the lock on the table sits inside L/R | no |
| ENG-05 | §4/§7 | End-cap transitions undefined | `setEndCap` table in §5.4 | no |
| ENG-06 | §6/T3b | No seam in the middle of a one-piece leg | `split` placement, centred in the cushion span (arm excluded) | no |
| ENG-07 | §7/§8 | Stored splits don't come back (300 → 188 gives 18 + 18) | Split groups re-merge (tested: armless 36 with the same id) | no |
| ENG-08 | §3/§7 | Splitting a one-arm piece: equal frames or equal cushions | Equal footprint (literal §7), arm on the end piece | **Q6** |
| ENG-09 | §8 | 0.5 rounding vs free input | Snap at the op boundary; half-inch integers inside | no |
| ENG-10 | §2/T4 | Standard L contents | Default fill, **no table**, 132 × 132; follows test 4 rather than the literal "minus one leg" (§5.4 Presets) | **Q5** |
| ENG-11 | §7 | Shape switch on an edited layout | G2 | no |
| ENG-12 | §4/§8/§10 | Mirroring and arm-side naming | Mirror formula in §5.4; LAF/RAF as you face the piece | **Q7** |
| ENG-13 | §1/§5 | Lock-off semantics | §5.4 "Lock" + G5 | no |
| ENG-14 | §1/§4 | Absorber can go ≤ 0 | 6″ cushion floor; refuse with `noRoom` | no |
| ENG-15 | §7/§8 | Infeasible inputs (W < 2C + contents) | `infeasible` + `limits()` minimums; slider clamps (G3) | no |
| ENG-16 | §7 | Which seams have handles | seat\|seat, seat\|table, seat\|gap; not wedge seams or the arm line | no |
| ENG-17 | §5/T6 | Per-corner vs global C | One global C (test 6 needs it) | no |
| ENG-18 | §3/§5 | Manual C after a D change; D range | Clamp to [D, D+30], keep manual; D in [30, 48] | no |
| ENG-19 | §5/§8 | Square corner fires the face warning | Warn only when 0 < face < 8 | no |
| ENG-20 | §8 | Stretch boundaries; snug setting | §5.4 seat count; `snugWidth` = 24 | no |
| ENG-21 | §3/§8 | Minimum seat measured on piece or cushion | Cushion; §4 ranges are warnings | no |
| ENG-22 | §8 | Opening for an L; which side the 60 applies to | U only, either dimension; L gets `null` | **Q8** |
| ENG-23 | §4/§8 | Clearance geometry | G7 | no |
| ENG-24 | §4/§14 | Loose pieces: sizing, heights, which sheets show them | Ottoman free rectangle (starts 36 × 36), coffee table free square (starts 48 × 48), 0.5 snap. Heights 18 / 16 in `HavenDims`. Ottoman on the shop piece list; coffee table is a prop, client sheet only. Both in 3D and the plan; hidden in elevations by default | **Q11, Q29** |
| ENG-25 | §2/§8 | Blank gap model | Stored gap pieces (§5.4) | no |
| ENG-26 | §7 | Reorder limits; editing in 3D? | G11; 3D is view-only | no |
| ENG-27 | §1/§9 | Views re-deriving sub-parts could disagree | `pieces[]` carries arm/back/cushion rects; `profiles.ts` holds heights | no |
| ENG-28 | §8/§9 | Plan frame is left-handed; top view could flip | Pure `engine/world.ts` `planToWorld(x, y, h) = (x − cx, h, y − cy)` (E20a, H1); Top at azimuth 0 puts the back at the top of the screen (E20b, H3) | no |
| ENG-29 | §12 | Incomplete fixtures | Explicit fixtures and extra assertions (§11) | no |
| ENG-30 | §7 | Reset / undo granularity | Reset (TopBar, H2) = the preset for `ui.lastStart` at default size, one undoable commit, confirm first if the config differs from it; one undo step per pointer-up (keyed coalescing for keys and steppers) | no |
| NEW-1 | §6 | Path dependence (prototype A) | G1 merge-back | no |
| NEW-2 | §7 | Refusals are silent | G6 `EditResult` | no |
| NEW-3 | §7 | The two prototypes chose different split rules | G9 (one rule, one test) | Q6 |
| NEW-4 | §10 | Codec stability across engine versions | Stored lengths make links stable; golden links per codec version kept forever | no |
| NEW-5 | §2/§9 | Blank gaps in 3D | Hatched floor decal + "unfilled 68″" label (§7.4) | no |
| 3D-01 | §3/§9 | A table breaks the 27 back | Back and back cushions stop at each table (full-depth table); its top is flush with the 18″ seat (Q9, 2026-09-27) | **Q9, Q12** |
| 3D-02 | §9/§14 | Back geometry | Frame 10 deep, 1–27; loose back cushions 8 deep standing on the seat (17–31, leaning back about 4°), one per ~36″ of seat split evenly; wedge gets 2, one on each outside edge (Andre, 2026-09-27) | **Q10, Q13** |
| 3D-03 | §9 | Seat division | A **tight seat**: one upholstered block per piece cushion span (base 1–10, flat band 10–18, the seam where they meet); wedge seat (B,B)(C,B)(C,D)(D,C)(B,C) | **Q13** |
| 3D-04 | §9 | Back vs arm meeting | Back stops at the arm; arm is a rounded prism 14 × D, 1–23, so the 27″ frame steps 4″ above it | Q12 |
| 3D-05 | §3 | Leg diameter and placement | 1.5″ dia × 1″, 5″ in from every outside edge (barely visible, Andre 2026-09-27); centre pair on pieces > 72″ | **Q14** |
| 3D-06 | §3 | Seat height reference | `profiles.ts`: legs 0–1, seat base 1–10, tight seat 10–18 (flat), arm 23, back frame 27, loose back cushions to 31, table 18 | no |
| 3D-07 | §9 | Pillow placement; assets | a touching pair of squares at each wedge and arm end, 1 light ball on each wedge (Andre, 2026-09-27), none at Table/Open ends; the square is Andre's Blender `.glb` (no Draco) | **Q15, Q16** |
| 3D-08 | §9 | Sketch reference image missing | Andre supplies it before H5 | **Q16** |
| EXP-01 | §10 | Contents of the client vs shop sheet | §9 of this plan | **Q20, Q30** |
| EXP-02 | §10 | jsPDF can't draw SVG | svg2pdf.js, vector | no |
| EXP-03 | §10 | Downloads in the installed iOS app | Two taps: Generate, then `navigator.share({files})`; laptop uses `save()` | no |
| EXP-04 | §10 | Share-link design and audience | Text codec v1 in the URL fragment; no names or prices | **Q17** |
| EXP-05 | §2 | Where saved configs live | On the device: URL hash + localStorage draft + localStorage "Saved layouts" list (H6), shown as the Projects home with a backup file (H6b); cross-device saves are optional H7 | **Q18** |
| EXP-06 | §9/§10 | "Don't stretch models" vs "rebuild with real models" | Export `parts[]` dimensions and both cameras; Andre defines "real models" before H8 | **Q24, Q31** |
| EXP-07 | §10 | Hard-coded "44″D" callout | Print the live D | no |
| PLAT-01 | §11 | Where it lives; bundle; offline use | Standalone repo + Vercel project, no backend, entry-chunk budget, precache service worker (§3) | Q2 (answered) |
| ORTHO-01 | §7 | Two readings of "orthographic" | Camera reading; drafting 3-up as the alternative | **Q1** |
| ORTHO-02 | §7 | Preset definitions | §7 of this plan | no |

---

## 7. Orthographic 3D view

**Screenshots**, all under `ortho-demo/shots/` (Appendix B):
- 3/4 view: `ipadLandscape-trimetric.png`
- Elevations and plan: `ipadLandscape-front.png`, `-side.png`, `-top.png`
- Parity overlays: `parity-overlay-{1180x820,820x1180,390x844}.png`
- Third-angle sheet: `export-sheet-third-angle-4ppi.png`
- Outline styles compared: `style-{outline,soft,edges}-trimetric.png`

### 7.1 Camera and controls

**Canvas.**
```tsx
<Canvas orthographic frameloop="demand" dpr={[1, 2]}
        camera={{ near: 1, far: 6000, position: [0, 0, 2000] }}
        onCreated={({ gl }) => { gl.toneMapping = NeutralToneMapping }}>
```
- Pass **only** near/far/position. Passing left/right/top/bottom sets `camera.manual`, and R3F then stops resizing the frustum.
- Don't use drei `<OrthographicCamera>`: it always allocates a 256² render target and a per-frame hook.
- Orthographic depth is linear: near 1 / far 6000 gives 0.00036″ per depth step (*measured*, 24-bit depth buffer).

**Controls.** drei `<CameraControls makeDefault impl={DemandSafeCameraControls}>`:
- Pinch and wheel change `camera.zoom`, and zoom toward the pinch point (`dollyToCursor`).
- Two-finger pan.
- The subclass fixes the first frame after idle. It clamps that frame's delta to 1/60 s and later deltas to 0.1 s. Without it, the first frame covered 98.6% of a preset tween; with it, 0.6% followed by a 26-frame tween (*measured*).

**Don't use:**
- camera-controls `fitToBox`: it rounds angles to 90°, which breaks the 3/4 preset.
- drei `<Bounds>`: it throws when used with CameraControls.
- `setLookAt` for presets: it ignores the angle limits and can spin the long way. Use it only once on mount, to place the camera 2,000″ from the target.

**Applying a preset.** `normalizeRotations()`, then `rotateTo(nearestAngle(current, θ), φ, true)`, `moveTo(target, true)` and `zoomTo(fit, true)`. `smoothTime` 0.3.

**Limits.**
- Polar angle [0°, 90°]: never below the floor. Elevations sit exactly on the 90° limit.
- Azimuth is free.
- `setBoundary` = `BuildResult.bounds` (sofa **and** loose pieces) + 24″.
- `minZoom` = 0.5 × the smallest preset fit for the current viewport; `maxZoom` = 40 px/in.

**Auto-fit.** Presets, rotation and resize re-fit until the user touches the camera (`controlstart`). After that, a resize keeps the user's zoom. *Measured* both ways: rotation refit 4.764 → 3.155 px/in; a user zoom of 4.58 was kept across rotation.

**Retired in Phase 3b (Andre, 2026-11-08):** the camera now stays where it is released; the camera buttons (even the one already on) and a double-click / double-tap return to the exact preset (Q58). The original rule, kept for the record: **Spring-back orbit (Q1, Andre 2026-09-25).** "You can move around, but when you let go of the left mouse button it snaps back to the normal spot / angle (like looking at it from a top right view)." On release (`controlend`: mouse up, last finger lifted), the camera tweens back to the active preset (angle, target and fit zoom) with the same `rotateTo` / `moveTo` / `zoomTo` sequence as applying a preset; the default preset is the 3/4 (top-right). Orbiting is a way to look around, not a way to leave the camera somewhere. **To confirm on the iPad in H3:** whether a pinch-zoom also springs back (default: yes, everything returns to the preset), and whether the spring-back applies in every preset or only in 3/4 (default: every preset). With spring-back on, the auto-fit rule above always applies, because the camera always comes back to a preset. **As built (H3):** spring-back fires on camera-controls' `controlend` (a released drag, pan or pinch); a mouse-wheel zoom has no release, so it stays until the next drag or preset. On phones (≤ 480 px) in Front and Side only the angle springs back, so a horizontal pan along the elevation is kept.

### 7.2 Presets

**World mapping.** Plan (x, y, height) maps to three (X, Y, Z) = (x − cx, height, y − cy), where (cx, cy) is the centre of the plan's bounding box. The world must be centred because ContactShadows renders its blur pass at the world origin. `camera.up` is always (0, 1, 0).

Direction is the vector from the target to the camera. Fit values are *measured* in px/in on iPad landscape 1180×820 / iPad portrait 820×1180 / phone 390×844.

| Preset (label) | Direction | Screen axes | Fit (iPad L / P / phone) | Notes |
|---|---|---|---|---|
| **Top** | (0, 1, 0), polar ≈ 0, azimuth 0 | right = +X; up = −Z (back at the top, same as the SVG plan) | 5.038 / 3.84 / 1.83 | **Parity mode** `setTopAt(S, cx, cy)`: zoom = the plan's px/in, target = the plan point at the view centre. Parity *measured* to 1e-4 px |
| **Front** | (0, 0, 1): from the open end | right = +X | 5.798 / 3.84 / 1.83 | Width-bound (188 × 27 is 7:1). **Phone (≤ 480 px wide):** opens at zoom = max(fit, 3 px/in), anchored to the left end, pan horizontally (so it does not frame the whole sofa) |
| **Side** | U and L-right: (1, 0, 0) (right elevation). L-left: (−1, 0, 0) (left elevation) | right elevation: right = −Z (open end on the left) | 8.258 / 5.47 / 2.606 | Same phone rule as Front |
| **3/4** (default 3D view) | trimetric, azimuth ±30°, elevation 30°: (±0.4330, 0.5, 0.75). +30 for U and L-left; −30 for L-right, so the leg's inside face shows | foreshortening x 0.901, y 0.866, z 0.661 | 4.764 / 3.155 / 1.503 | Opens the U toward the viewer; both wedges, the table and both legs' insides are visible. For looking, not measuring |
| **Iso** (to scale) | azimuth ±45°, elevation 35.264°: (±0.5774, 0.5774, 0.5774), same side rule | all axes × 0.8165 | 4.355 / 3.191 / 1.52 | One scale bar (× 0.8165) measures lengths, depths and heights along the three axes **only**: the 45° wedge faces read +22% / −29%. The U reads as a diamond. Not on any sheet unless Q30 says so |

Dimetric 45/30 was evaluated and **not shipped**: it looks almost identical to Iso. The ortho demo still defaults to it (`ortho-demo/src/App.tsx:9–12`), so H3 does not port it straight: `presets.ts` moves to `ortho/`, "3/4" = trimetric with the L-right sign flip, Iso keeps its own button, and the dimetric preset is deleted.

**Fit rule (`ortho/orthoFit.ts`, pure):**
- Project the silhouette points onto the preset's screen basis. The points are every part-polygon corner at its bottom and top heights (run pieces, loose pieces, gap decals, and from H5 the pillow anchor boxes from the `.glb` bounds), plus the floor slab, all taken from engine data (never `Box3.setFromObject`).
- Padding p = 6% of the short side, clamped to 20–64 CSS px. **As built (H3):** plus room for the HTML overlay, so it never covers the sofa: 44 px at the bottom wherever the scale bar shows, and 64 px on the left of Front / Side for the height ticks.
- zoom = min((W − 2p) / spanU, (H − 2p) / spanV).

**Scale overlay** (HTML, driven by `camera.zoom`, so it is exact): a scale bar in Top, Front, Side and Iso (× 0.8165 in Iso, labelled "along length / depth / height only"), hidden in 3/4. In Front and Side, stacked height ticks at 1 / 18 / 23 / 27″ from `BuildResult.heights`. This is what makes the orthographic view readable in a client meeting.

**Plan ↔ 3D hand-off.** The first switch to 3D opens Top in parity mode (the same scale and centre as the plan), then animates to 3/4, so the two views visibly show one drawing. Later switches restore the last preset.

### 7.3 Depth cues (all verified in the screenshots)

1. **Camera-relative key light.** A directional light from camera-space (−0.55, 0.75, 1), re-aimed on every rendered frame and for every export camera. Plus a hemisphere light (sky #fff, ground #b9ab97, intensity 1.2) and a weak fixed fill. A fixed world light made the side elevation look grey.
2. **Outlines.** drei `<Outlines thickness={1.25}>` with the **default** `screenspace={false}`, which is the pixel-constant mode (the prop name is misleading). Stays 1 px at 5.8 and at 20 px/in. The alternatives were worse: no lines lost the cushion boundaries, and `<Edges>` looked like a CAD wireframe.
3. **Contact shadow.**
   ```tsx
   <ContactShadows position={[0, -0.1, 0]} scale={[boundsW + 60, boundsD + 60]} far={9} blur={2.5}
                   opacity={0.85} resolution={1024} frames={1} key={configHash} />
   ```
   - `far` must be under the 10″ deck so only the base parts cast. Otherwise draw order lets the cushions lighten the shadow.
   - Placed off the world origin, its render target came out empty.
   - Strong in Top, subtle in 3/4.
4. **Floor.** A 1.5″ light-oak slab with 6″ planks and `repeat = size / tile` (box UVs run 0..1), top surface at y = −0.2 (under the shadow plane at −0.1; legs start at 0). A slab with its top at 0 would hide the shadow. Sized to `bounds` + 60″. It gives the elevations a ground band.
5. **Tone mapping.** NeutralToneMapping; ACES turns white bouclé grey and yellow.
6. **Left out:** shadow maps (the default shadow frustum is 10″ wide in inch units, and PCFSoft was removed in three r186), SSAO, post-processing, HDRI background.

### 7.4 Procedural geometry (`three/parts.ts`, `three/block.ts`)

**Part heights.** Every part is `upholsteredBlock(poly, z0, z1, edges)` (`three/block.ts`; it replaced `roundedPrism` on 2026-11-20). Run-local coordinates (s along the run, t depth from the back edge) map to plan coordinates as:
- back run: (s, t)
- left leg: (t, s)
- right leg: (W − t, s)

| Piece | Parts (footprint · height range in inches) |
|---|---|
| Armless / one-arm | back frame t 0..8 · 1–27 · tight seat t 8..D: **one upholstered block 1–18, stitched at 9½** (edges: top 1″, vertical corners ¾″, bottom ½″; each half puffs 0.2″, the stitching pinches 0.25″ more; Andre 2026-11-20); above the stitching it is set in ⅛″ at each end, the seam between neighbours · loose back cushions on the seat (engine `backCushions`, soft geometry, below) · arm (one-arm, last 14″) t 0..D · 1–23 |
| Table | full footprint; top flush with the seat at 18 (Q9, 2026-09-27): **standard** = one plain fabric base 1–16 (no seam; the seat's ¾″ corners and ½″ bottom, a ⅛″ top edge under the wood, one 0.1″ swell; 2026-11-25) + a 2″ wood top 16–18 set ⅛″ inside it on every side (corners ⅝″, concentric; edges eased ⅛″), or **all wood** 1–18 (edges eased ⅛″); walnut `#7b5b45` or dark wood `#3b2a20`, both matte (roughness 0.9, faint grain); back and cushions stop at the table (3D-01) |
| Wedge | §8 polygon (mirrored for back-right). Two 8″ frames along the outside edges · 1–27. Tight seat (B,B)(C,B)(C,D)(D,C)(B,C): one block 1–18 stitched at 9½, as the seat. One loose back cushion along each outside edge |
| Legs | 1.5″ dia × 1″, 5″ in from every outside edge of the piece (barely visible, Andre 2026-09-27), instanced |
| Ottoman | one plain block w × d on 1″ legs (the seat's edges, no seam), top at `ottomanHeight` 18, fabric |
| Coffee table | slab w × d, edges eased ⅛″ (as the insert table's top), top at `coffeeTableHeight` 16, `tableFinish` |
| Gap (Blank) | flat hatched floor decal, 0.1″ thick, same hatch as the plan, with its "unfilled 68″" label drawn into the decal texture (H3; an HTML label was the alternative); included in bounds and fit |
| Pillows (H5, H5b, H5c; 2026-11-18) | down-feather "karate chop" squares (20 × 20 × 6″ standing 10° off upright, Andre's Blender model `src/three/models/pillow-square.glb`, refitted into the anchor's box by `three/models.ts`; matte grey-taupe `#8c8279` and off-white `#ebe6de`, a thin light outline) and procedural ball pillows: two squares and one ball at every corner and arm end (engine `pillowAnchors`) |

Loose pieces are hidden in the Front/Side presets and in the vector elevation by default (a centred coffee table would hide the back run), with a "show loose pieces" toggle.

**`upholsteredBlock` construction (2026-11-20, replacing `roundedPrism`).**
- The footprint, its vertical corners rounded to `corner`, lofted through rings from z0 to z1; the top and bottom edges rounded to `top` and `bottom`, all **inside** the footprint, so the Top silhouette equals the SVG plan (IoU 0.9996–0.9997: only the ¾″ corners trim it).
- `puff`: with `seamAt`, each half swells out to the footprint at its middle and sits `puff` in at its ends, and the stitching pulls in `pinch` more over ½″ (the seat); without `seamAt`, one swell over the whole height (the table base). Arms, frames, the ottoman and wood are flat.
- UVs in inches (bouclé and grain to scale), then `toCreasedNormals(π/5)`. The numbers live in `UPHOLSTERY`, `TABLE_PUFF` and `WOOD_EASE` in `three/parts.ts`.
- **No two parts may share a face.** Coplanar body and frame faces z-fought as a visible band in the elevations.
- **Tight seat (H5b, Andre 2026-09-27; replaces the H3 crowned cushion):** the real Haven's seat is one upholstered block with a seam, not a separate cushion. Until 2026-11-20 it was two stacked prisms whose bevels met in a groove; that read as two cushions, so it is now one `upholsteredBlock` with a stitched pinch. `cushionCrown` / `cushionEdge` stay in `HavenDims` only so old links decode. *(2026-11-11: the seam is at 9½″, the exact middle of the 1″–18″ seat; Q78.)*

**Soft parts (H5b, `engine/softBox.ts`, `engine/cushions.ts`, `engine/pillows.ts`, `three/softGeometry.ts`).**
- The engine places loose back cushions and pillows as **oriented boxes** (centre, facing, lean, w × h × t): pure data, also used by the ortho fit.
- Loose back cushions: 8″ deep, resting on the seat (2026-11-20: the front bottom edge ¼″ in, `BACK_CUSHION_SINK`, the underside flat on the seat, the rolled edge showing; 1″ in before), leaning back about 15° ± 1° onto the frame's top edge (`cushionLean`; a deterministic jitter keyed by run and position, so a shared link looks the same). The box height is solved so the soft top peaks at `backHeight + 4` = 31″; the belly front stays 18″ from the back. Throw pillows rest ½″ into the seat, balls ¼″.
- `looseCushion` fills its box: bulged front and back panels, a half-round boxing, a piping line, a taper toward the top, and a top that sags between its ends. `chopPillow` is a down pillow with the karate chop (a V in the top centre, ears up). `ballPillow` has six gores. Every soft geometry stays inside its box (vitest).
- **No clipping:** each pillow starts inside what it leans on and slides forward until it just clears (separating-axis test with a 0.25″ gap, bisection). Squares clear the back cushions and each other; balls clear both. A pillow that would leave the seat is dropped, so shallow seats get fewer.

**Performance.**
- Memoise geometry per piece, keyed by its dimensions, so a seam drag rebuilds two pieces. Dispose geometry on change.
- About 80 draw calls for the Standard U. Instancing the legs and merging static parts per material brings it under 10.

### 7.5 Touch, performance, battery

**Gestures.** One finger orbits. Two-finger pinch zooms toward the pinch point, and two fingers also pan. Mouse: left orbits, right pans, wheel zooms.
- *Measured* with CDP touch: a pinch took zoom from 3.155 to 5.404 px/in while page scale stayed 1.000. Zoom clamps at 40 and 1.578. Orbit stops at 90° polar.
- Control check: the same pinch on the toolbar zoomed the *page* 5×, which shows the canvas-level setting below is what prevents page zoom.

**Stopping page zoom and scroll** (iOS ignores `user-scalable=no`). On the 3D container:
- `touch-action: none`, `-webkit-touch-callout: none`, `user-select: none`.
- A non-passive `gesturestart`/`gesturechange` `preventDefault`.
- `overscroll-behavior: none` on the route.

**Other rules.**
- Preset buttons are at least 44 px.
- Tap-to-inspect uses R3F `onClick` on part meshes. Ignore it when `event.delta > 6` px, so orbits don't select.

**Battery and performance.**
- `frameloop="demand"`: 0 frames rendered in 2.5 s of idle (*measured*).
- `dpr [1, 2]`. Optionally `<CameraControls regress>` with `performance={{min: 0.5}}` to drop resolution while orbiting.
- ContactShadows renders once (`frames={1}`), re-keyed only on config change. That is two 1024² targets, about 8 MB of GPU memory.
- **UNVERIFIED:** frame rate on a real iPad. SwiftShader's ~300 ms/frame is a CPU renderer and not representative.
- Warm the 3D chunk after first paint, so it is already in the HTTP cache when the iPad leaves the shop's Wi-Fi even before the service worker (§3) has finished precaching on a first visit. iOS Safari has **no** `requestIdleCallback` (it would throw and blank the route), so feature-detect: `const idle = window.requestIdleCallback ?? ((cb) => window.setTimeout(cb, 1500)); idle(() => void import('./three/ThreeView'))`, cancelled with the matching cancel on unmount. A unit test (jsdom) deletes `window.requestIdleCallback` and mounts `App`.

### 7.6 PNG capture and export renders

**`exportView(preset, pxPerInch, {floor, shadows, padIn})` → `{url, pxW, pxH, pxPerInch, u0, z0}`**, in the lazy `three/export.ts` (H6). If 3D has never been opened (export from Plan view), it creates its own `WebGLRenderer` on a detached canvas (antialias, NeutralToneMapping), builds `SofaModel` from `BuildResult`, renders, then disposes the renderer and forces context loss. When 3D is mounted it reuses the live renderer:
1. Build a dedicated `OrthographicCamera` whose frustum is in inches, from the tight fit plus padding.
2. Resize only the drawing buffer: `setPixelRatio(1)` and `setSize(w, h, false)`.
3. For technical sheets, hide the floor and the contact shadow (a shadow wider than the frame gets hard-clipped).
4. Re-aim the key light at the export camera, render, and read with `toDataURL`.
5. Restore the renderer and re-render the live view **in the same task**.

**Measured:**
- The live view had 0 changed pixels afterwards.
- At 6 px/in the front elevation measured 1130 × 163 px against an exact 1128 × 162 (188 × 27″). The extra 2 px are the outline and antialiasing.

**Also:**
- `preserveDrawingBuffer` is not needed, because render and read happen in the same task.
- Never export through a `WebGLRenderTarget`: in r186 render targets are linear and not tone-mapped, so the image would not match the screen.
- Keep each export ≤ ~4,000 px per side (iOS canvas memory).
- Convert renders to JPEG q0.85 before putting them in a PDF: 104 kB and ~0.1 s, against 697 kB and 1.5 s for PNG (*measured*).

**Bundle.** The lazy 3D chunk is 1,012.28 kB raw / 273.25 kB gzip / 219.5 KiB brotli (*measured*, vite 7.3.6).

| Library | gzip |
|---|---|
| three | 192.8 kB |
| R3F | 52.3 kB |
| camera-controls | 10.4 kB |
| three-stdlib | 6.4 kB |
| drei (used parts) | 4.3 kB |

**Don't:**
- ship a vendor `manualChunks` config: it made the 3D chunks load eagerly;
- import drei `StatsGl`: it pulls in a second copy of three (0.170).

**Version pins.**
- Keep `@vitejs/plugin-react` ^5 while the repo is on vite 7 (version 6 needs vite 8). H0b picks the Vite major; if it is 8, use plugin-react 6 and re-check the R3F/drei builds (**UNVERIFIED**).
- R3F 9.8 peers React >= 19 and < 19.4, so React upgrades wait for R3F (pin React 19.2.x in H0b).
- Expect two harmless console warnings: `THREE.Clock` deprecated, and the PCFSoft warning if `shadows` is ever set.

---

## 8. Plan view and interaction

**SVG architecture.**
- `<PlanDrawing built k look theme …/>` returns a `<g>` in plan inches (y down, origin at the outside back-left corner, §8). The same markup is wrapped by the screen editor and by the PDF sheet.
- Group order:
  1. wedges
  2. runs: fill → backs → arm → cushions → grain → outline → warning overlay → selection
  3. gaps: explicit 45° hatch, dashed outline, "unfilled 68″" chip
  4. loose pieces
  5. `DimsLayer`
  6. seats
- Anything that must not scale with zoom (strokes, fonts, arrows) is given in display units × `k`, where k = inches per CSS px on screen, or per pt on paper.
- Colours are literal values in a `PlanTheme` (`LIGHT`, `SKETCH`). No CSS variables inside the SVG, because svg2pdf can't resolve `var()`.
- Font family is lowercase `helvetica`, weights 400 or 700 only. Capitalised `Helvetica` silently falls back to Times, and 600 doesn't map to bold.

**Dimension layout** (`plan/dims.ts`, pure, deterministic):

1. **Requests:**
   - Top: a chain [C | back pieces and gaps | C] plus the overall W with a feet-inches label (`188" (15'-8")`).
   - Left and right: a chain [C | leg pieces] plus the overall L or R.
   - `D"` callouts: live D (EXP-07), across the leg end, and at an L's open back end.
   - Table widths in bold. Gaps on dashed dimension lines.
2. **Fit:** arrows are used when the segment is at least 2·arrow + 4. Tight chains switch to dot terminators. A lone short dimension gets outside arrows.
3. **Labels:** least-squares placement (PAVA isotonic regression). Labels that can't fit alternate onto a second row with leaders.
4. **Tiers:** chain < callout < overall. The overall dimension is always outermost.
5. **Text:** vertical labels rotated −90°. Widths come from the Helvetica AFM table, so layout is identical in tests, on screen and in the PDF.

Two profiles:

| | SCREEN (px) | PRINT (pt) |
|---|---|---|
| Chain / overall font | 12 / 13 | 7 / 8 |
| Arrowhead | 8 × 2.6 | 5.5 × 1.4 |
| Extension gap / overshoot | 4 / 5 | 2.5 / 3 |

*Measured:* 0 overlapping labels and 0 clipped labels across 36 renders (9 fixtures × 3 viewports + Sketch). PDF scale is exact: at 3/8″ = 1′-0″ (2.25 pt/in) the shop sheet's two wedge "60″" label centres are 288.00 pt apart, i.e. (188 − 60) × 2.25.

**Screen fit.** `fitScreen(built, w, h)` iterates 2–3 times, because the dimension margins are in px and depend on k. It is computed from the **committed** config. The viewBox, k and CTM stay frozen during a gesture, so a lock-off drag never rescales under the finger.

**Gesture engine** (`usePlanGestures`):
- **pointerdown:**
  - Ignored if a gesture is already running (a second finger).
  - Freeze the CTM inverse, k and the viewBox.
  - `hitTest` in plan inches.
  - `setPointerCapture` on the **root `<svg>`**. Grips can be re-keyed when a split changes, which would drop capture.
  - Record `{kind, pointerId, start, startConfig}`.
- **pointermove:** store the point and schedule one animation frame. The frame runs `op(startConfig, …)` and then `setDraft`. It never applies moves incrementally, so nothing drifts.
- **pointerup:** flush the last frame, then `commit`.
- **pointercancel / lostpointercapture:** `cancelDraft`.

**Interactions and their engine ops:**

| Interaction | UI | Engine op |
|---|---|---|
| Measurements | `MeasureField`: text, `inputMode=decimal`, `enterKeyHint=done`, ≥ 16 px font. Accepts `188`, `188.5`, `188 1/2`, `15'8"`. Draft 150 ms after a valid parse; commit on blur/Enter; Escape cancels. On refusal, revert and show "min 158″". ±1″ steppers (coalesced). D preset chips 44/40/36 | `setMeasurements` |
| Shape picker | Segmented U / L-left / L-right | `setShape` |
| Start menu | Dialog: Standard U · Standard L (left/right) · Blank (shape + W/L/R/D) · "Resume last layout (date)" from the localStorage draft · Saved layouts (H6, localStorage). A normal undoable commit plus a toast; sets `ui.lastStart` | `standardU` / `standardL` / `blankConfig` |
| Reset | TopBar button. Confirms first when the config differs from the preset; one undoable commit with key `reset` | preset for `ui.lastStart` (`standardU` / `standardL` / `blankConfig`) |
| Lock | Switch. When off, W/L/R show "from pieces" plus the value at unlock | `setLock` |
| Wedge slider | Radix Slider, range = `wedgeRange` within [D, D+30], step 1, 44 px thumb, ± steppers. `onValueChange` → draft, `onValueCommit` → commit. Readout `Wedge 60 × 60 · angled face 22.6"`, amber chip under 8. "Reset wedge" enabled while `wedgeC !== null` | `setWedge`, `resetWedge` |
| Seam handles | 44 pt grips 14 px outside the seat front, in the open area; the nearest grip wins; crowded grips stagger. Mouse and pen also get ±7 px on the seam line; touch never grabs the line. HTML pill 72 px above the finger showing `40" \| 28"`. Keyboard: `role=slider`, arrows ±0.5″, Shift ±6″, coalesced by key within 800 ms | `dragSeam(startConfig, run, seam, cumulativeDx)` |
| Table drag | Press a table and move 6 px. Anchored targets, nearest wins with 6″ hysteresis, live preview (the 3b warning shows during the drag). Trash zone in the tray; dropping on nothing snaps back | `snapTable` / `moveTable` |
| Reorder | Long-press 350 ms (touch) or a 6 px drag (mouse); target = number of piece centres before the pointer | `reorderPiece` |
| Tap menu | Tap: under 6 px and under 500 ms. Radix Popover anchored to the piece's bbox; bottom sheet on phones. Seat: title (`One-arm seat · 72" (58 + 14 arm) · LAF`), length, convert, end cap (at open ends), delete. Table: width chips 24–40, delete. Gap: Fill with… | `resizePiece`, `convertPiece`, `setEndCap`, `deletePiece`, `fillGap` |
| Add-piece tray | Armless 36, One-arm L/R, Table 32, Ottoman, Coffee table. **Tap to place (primary on iPad):** "+" pins at every valid target. Or drag from the tray through the plan's CTM | `addPiece`, `addLoose` |
| Loose pieces | Free drag with 0.5″ snap; live clearance dimensions, amber under 14 | `moveLoose` |
| View / look | Plan \| 3D (lazy); CAD \| Sketch (H5) | UI only |
| Keys | Cmd/Ctrl+Z, Shift+Cmd+Z / Ctrl+Y, Delete, Escape | undo / redo / delete / cancel |

*Measured* with CDP touch at iPad 1180 × 820, DPR 2:
- A seam drag held capture while crossing the toolbar and produced `[40, 28]` as exactly one undo step.
- A table drag produced 3b in one step, at 0.55–0.69 ms per move (9 candidate builds per move).
- touchCancel left no trace.

**Undo / redo** (`state/history.ts`, hand-rolled, about 60 lines):
- `commit(next, {key})` skips when `next === config` (includes refused edits) and pushes the previous config (limit 100).
- The same key within 800 ms replaces the top step.
- `undo`/`redo` are ignored while a draft is live.
- UI changes never enter history.
- *Measured* (vitest): 20 draft moves + 1 commit = 1 step; cancel leaves no trace; 6 fast nudges = 1 step.
- zundo 2.3.0 was rejected. It needs a custom `equality` plus a restore-while-paused workaround to get the same behaviour, and its last release was 2024-11.

**URL sync** (`state/useUrlSync.ts`; there is no router).
- 300 ms after a commit, `history.replaceState(null, '', location.pathname + location.search + '#c=' + encode(config))`. Never on drafts. Keeping `location.search` preserves `?view`; a test checks `?view` survives a commit.
- `replaceState`, not `location.hash = …`: assigning the hash pushes a browser history entry per edit and fires `hashchange`.
- The hash, not search params: changing it never reloads the page, and it is never sent to the server (no layout in Vercel logs).
- A `hashchange` from outside the app (a pasted link, the browser Back button in a tab) decodes and loads that layout as one undoable commit; a damaged or newer link shows the codec's message and keeps the current layout.
- Load order: hash, then Standard U (spec §2: it "loads first"); since H6b a plain open (no hash, no `?view`) shows the **Projects home** instead, and the home has no layout in the URL. The localStorage draft is never loaded automatically; it is offered as "Continue last layout" on the Projects home (and "Resume last layout" in the Start menu). The draft is written 1 s after each commit (as a codec string, through `state/storage.ts`).

**Saved layouts (H6, per device).**
- "Save" asks for a name and stores `{id, name, code, savedAt}` in a localStorage list (codec string, newest first, cap 200). Since H6b they are **projects** on the Projects home (cards with a small plan; open, rename, duplicate, share link, delete with a confirm); Save on an open project updates it in place ("Save as new" beside it), and Projects with unsaved changes asks first.
- **Backup (H6b):** "Back up all projects" downloads `haven-projects-YYYY-MM-DD.json` (names included: the file stays with Andre; links never carry names); "Restore from file" merges by id (a newer copy wins, damaged codes are skipped). This is the cross-device and anti-eviction path until H7.
- They are **per device and per browser context**: on iOS the home-screen app has its own storage, separate from Safari's, so a layout saved in Safari does not appear in the installed app. The Saved list therefore offers "Share link" on every row, which is the cross-device path until H7.
- On first save, call `navigator.storage.persist()` (feature-detected, result ignored) to ask the browser not to evict the list.
- **UNVERIFIED:** whether iOS evicts script-written storage of a home-screen app that goes unopened for weeks (WebKit's 7-day rule counts days of use per app). Mitigation: the share links above, and H7 if it matters.

**iPad Safari specifics.**
- `touch-action: none` on the plan `<svg>`, slider thumbs, and a tray chip while it is dragged. `manipulation` elsewhere, which kills double-tap zoom.
- `-webkit-user-select: none` and `-webkit-touch-callout: none` on the plan. SVG text gets `pointer-events: none` (otherwise long-press shows the loupe).
- Hover styles only under `@media (hover: hover)`. Grips are always visible.
- Hit tolerance by `pointerType` (the Pencil reports as `pen`).
- Safe areas: `env(safe-area-inset-top)` on the top bar and `env(safe-area-inset-bottom)` on the slider/tray (`viewport-fit=cover`, §3). They compute to 0 in a normal browser, so they look like no-ops but are not.
- Don't refit on keyboard-driven `visualViewport` changes; a ResizeObserver on the container handles rotation.
- Orientation: the app's own manifest sets **no** `orientation`, so both work (Safari does not implement manifest orientation anyway, per MDN compat data). One-minute rotation check on the iPad in H0b.
- **Phones** are for viewing, sharing and opening shared layouts. Seam editing works but is not guaranteed at 1.47 px/in (Q27). Noted in CLAUDE.md.

---

## 9. Outputs

**Pipeline** (lazy `export/pdf.ts`):
1. Build the sheet SVG in pt (Letter landscape, 792 × 612) by rendering `<Sheet>` with `createRoot` + `flushSync` into a detached div.
2. `new jsPDF({orientation: 'landscape', unit: 'pt', format: 'letter'})`.
3. `await doc.svg(el, {x: 0, y: 0, width: 792, height: 612})`.
4. `viewerPreferences({PrintScaling: 'None'})`.
5. `output('blob')`.

*Measured:* vector shop sheets are 6–8 kB and take 31–48 ms; text is selectable; scale is exact. jspdf 386.24 kB + svg2pdf 87.53 kB raw (~160 kB gzip together), loaded only when exporting.

**Delivery.** Two taps, because user activation expires during generation: "Make PDF", then (H6b, Andre 2026-10-02: "download or print are the main ones we use") **Download PDF** or **Print**, with **Share…** (`navigator.share({files})`) only where the browser can share files. Print: a hidden same-origin iframe and its print dialog on a laptop; on iPad/iPhone the share sheet (its Print row), else the PDF in a new tab. PNG: the same SVG drawn to a canvas at 200 dpi (2200 × 1700, 581 kB) for "send as image".

**Scale.**
- `fitSheet` picks the largest of 1″, 3/4″, 1/2″, 3/8″, 1/4″, 3/16″, 1/8″ = 1′-0″ that fits. The Standard U prints at 3/8″; W 300 at 1/4″.
- Prints "SCALE 3/8" = 1'-0" (Letter, print at 100%)" and a graphic scale bar, which stays correct even if a printer rescales.
- Helvetica with straight quotes: WinAnsi lacks ″ and ′.

**Client sheet** (blocked while `exportBlocked`):
- CAD plan: overall W/L/R with feet-inches, table widths, the live `D"` callout, "Seats X–Y".
- Piece seams drawn but **not** dimensioned (Q20).
- A **shaded orthographic front elevation** (`exportView('front', ppi)`, JPEG) placed under the plan, x-aligned, at the **same scale**. Placement: x = originX + u0·S, width = pxW / ppi · S, where S = 72 × paper scale (*measured*: aligns exactly).
- A 3/4 render labelled "Illustration, not to scale" (default of Q30; the alternative is the Iso render with a × 0.8165 axis scale bar).
- A block with Seats, seat depth, opening, fabric and table finish.
- Title block: client/project (typed at export time; never in the link), date, and a short link or QR.

**Shop sheet:**
- Page 1:
  - The same plan with **chain dimensions on every piece**. One-arm pieces show `72 (58+14)`.
  - Amber warning overlays.
  - Wedge C and angled face.
  - A **vector front elevation**, drawn with painter's-algorithm hidden lines from `pieces[]` + `profiles.ts`, with stacked 1 / 18 / 23 / 27″ height dimensions using ordinate-style marks (a plain leader dipped below the floor in the prototype).
  - The right elevation is added when it fits the page.
- Page 2: a piece list grouped by (type, length, arm side).

  | Qty | Piece | Length × depth | Seat + arm | Arm side | Heights (leg / seat / arm / back) | Notes |
  |---|---|---|---|---|---|---|
  | 2 | One-arm seat | 72 × 44 | 58 + 14 | 1 LAF, 1 RAF | 1 / 18 / 23 / 27 | |
  | 1 | Armless seat | 36 × 44 | 36 | – | 1 / 18 / – / 27 | |
  | 2 | Wedge | 60 × 60 | face 22.6 | – | 1 / 18 / – / 27 | C 60 |
  | 1 | Table insert | 32 × 44 | – | – | top 23 | walnut |

  Plus the ottoman if present, the warnings list, and the config link.
- Blocked while `exportBlocked` (test 8; owner can relax it with Q21).

**How the orthographic views feed the sheets.**
- The vector plan is the source of truth for dimensions.
- The orthographic front and side renders are shaded companions at an exact scale.
- The Iso render is measurable along the three axes only (scale bar × 0.8165) and is on a sheet only if Q30 picks it.
- The 3/4 trimetric is illustrative only.
- Under the drafting reading (Q1 = drafting or both), both sheets use the third-angle layout (plan, front below, right side to the right), and the same 3-up view is the on-screen Drawings view from H3-alt.

**Share link** (`engine/codec.ts`, text codec v1):
- Example: `1UW188L132R132D44_bt32s36_la72_ra72.wh` (Standard U, 38 characters; *measured* on the prototype config; recaptured when the H1 config shape is final).
- Grammar:
  - Version, then shape (`U` / `l` / `r`).
  - W, L, R, D, plus optional fields: `C` manual wedge, `K` lock off, `S` seat width, `N` snug width (when not 24), `X` dims overrides (the prototype's keys plus `f` backFrame, `k` deckHeight, `o` ottomanHeight, `q` coffeeTableHeight), `F` fabric and `T` finish read from `Config.fabric` / `Config.tableFinish` (the prototype passed them as a separate `look` argument).
  - Runs: `_b`, `_l`, `_r`, with `s` armless, `a` one-arm, `t` table, `g` gap, `~` for split siblings, and a `j` marker on seat halves tagged `joinedBy`, paired positionally with the adjacent table (ids are regenerated on decode). Without it, G1 merge-back silently stops working after a reload or a share link.
  - Loose pieces `_o` / `_c`.
  - A 2-character FNV checksum.
- Only RFC 3986 unreserved characters. Always ends in an alphanumeric, so link detectors keep the whole thing.
- *Measured:* typical 30–61 characters, maximum 126 over 409 configs. The alternatives were JSON + lz-string 381–542 and deflate + base64url 314–402.
- Decode is strict: a damaged link reads "This link looks damaged"; a higher version reads "made with a newer version, reload". Old versions are migrated. **Golden links are kept per version forever.**
- It carries geometry, fabric and finish only. Never names, project numbers or price.
- Working link: `/#c=…`. Client link: `/?view#c=…` (read-only plan + 3D + seat count; "Edit a copy" drops `?view`). The Share button (H6) offers both, plus the QR on the client sheet (which encodes the `?view` link).

**Later phases.**
- **H8 Blender:** `config.json` = the Config plus `parts[]` with their procedural dimensions, plus two cameras: the orthographic preset (azimuth, elevation, ortho scale) and a perspective camera (about 50 mm equivalent from the 3/4 direction), because photoreal client renders are normally perspective (Q31). Andre defines what "real models" means first (EXP-06).
- **Price:** `engine/priceFor.ts` (H1) is a pure stub returning `null`, never rendered, until Andre asks for pricing. A test asserts nothing in `ui/` or `plan/` imports it. Prices never enter the link.

---

## 10. Build phases

**Rules for every milestone:**
- `git fetch`, branch from `origin/main`, one branch per milestone (`h0b-scaffold`, `h1-engine`, `h2-plan-view`, …).
- The PR updates the milestone checklist in `CLAUDE.md`.
- Andre previews on localhost or the Vercel preview (`npx vercel deploy --yes` if the GitHub integration skips the branch) and, from H2 on, on the iPad; it merges on Andre's word.
- Stage explicit paths only.
- Pre-PR gate: `npm test && npm run lint && npm run build && npm run check:bundle` (all four exist from H0b). From H2, verify in a foreground browser or Playwright at 1180×820, 820×1180 and 390×844, judging by outcome.

**Changes to the spec's §13 phases:**
- The spec's kickoff asked for phases 1 and 2 in one go. The plan splits them (H1, H2) because milestones are built one at a time; the Standard-U-in-the-plan-view checkpoint Andre asked for is the end of H2 (§14b).
- A scaffold milestone (H0b) comes first, because the repo starts empty; it keeps H1's diff pure engine.
- The read-only orthographic viewer moves from phase 4 to **H3**.
- The wedge slider moves to H2: it is a measurement, not a piece edit.
- The Sketch style moves to H5, with the reference image and assets.
- Saved layouts are local (localStorage) and ship with sharing in H6; cloud saves are an optional H7.

### H0: Docs hand-off (done)
- **Why:** the plan, the spec and the prototypes were produced in a cloud session's scratch space, which is lost with the session and does not exist on Andre's Windows machine.
- **Landed** in this repo: `docs/README.md` (index), `docs/spec-v3.md` (the uploaded spec, unchanged), `docs/HAVEN-PLAN.md`, `docs/prototypes/{engine-a, planview, ortho-demo, placement}` (sources + `package.json`/`tsconfig.json`, no `node_modules` or lockfiles; `planview/src/engine/` omitted because it is byte-identical to `engine-a/src/engine/`), and `docs/evidence/` (8 compressed screenshots + 2 sample PDFs, ~0.5 MB). Plus the root `CLAUDE.md`, `README.md` and `.gitignore`.
- **Verified (planning session):** the archived engine-a passes 43/43 (`npx vitest run` in `docs/prototypes/engine-a` after `npm install`: the 42 prototype tests + the seat spot-check).
- **Done when:** this is on `main` of the `haven-configurator` repo, and every later kickoff references repo paths only.

### H0b: Scaffold (`h0b-scaffold`)
- **Scope:**
  - `npm create vite@latest . -- --template react-ts` (React 19.2.x pinned, see §7.6); TypeScript `strict` plus `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`; `@` → `src/` alias in `vite.config.ts` and `tsconfig.app.json`.
  - Tailwind CSS (Vite plugin) with a minimal token set (`--canvas`, `--ink`, `--accent`, dark-mode variants).
  - oxlint with the §3 guards (the `engine/` and `three/` rules already configured, even though the folders are empty) and `ignorePatterns: ["docs/**"]`.
  - vitest (`vitest.config.ts`, node environment, `@` alias) with one smoke test; `test` / `test:watch` scripts. vitest ^5 needs Node ≥ 22.12: check `node -v`, else vitest ^4.
  - `scripts/check-bundle.mjs` (entry budget + markers, §3) and a `check:bundle` script; `e2e/` helper (`e2e/browser.mjs`: launches `playwright-core` Chromium via `HAVEN_CHROMIUM`) and an `e2e` script with one smoke check (page renders, manifest link present, no console errors).
  - `public/manifest.webmanifest` + icons + `index.html` iOS meta + safe-area CSS (§3). A placeholder page: "Haven Configurator" wordmark, "Planned — nothing built yet", the build's short commit hash.
  - Vercel project `haven-configurator` linked to the GitHub repo (Andre creates it in the Vercel dashboard or approves `npx vercel link`); production = `main`.
  - `.nvmrc` (22), `engines.node` ≥ 22.12.
- **Done when:**
  - The gate passes on an empty `src/engine/`; deliberately adding `import 'react'` to a file in `src/engine/` fails `npm run lint`, and `import * as THREE from 'three'` in `src/App.tsx` fails it too (remove both).
  - `check:bundle` reports the placeholder's entry size (expected ≈ 60 kB gzip, React + react-dom) under budget.
  - The Vercel preview serves the placeholder; Andre adds it to the iPad home screen: it opens full-screen (no Safari chrome), the status bar and home indicator don't cover content, and it rotates to landscape.
- **Not in H0b:** engine code, service worker, UI beyond the placeholder.

### H1: Engine + tests (`h1-engine`)
- **Scope:**
  - Commit 1: port `docs/prototypes/engine-a/src/engine/` into `src/engine/` as is, with §12 T1–T9 green, splitting `layout.ts` (451 lines) and `ops.ts` (406) below ~300 lines.
  - Commit 2: apply G1–G11 and the §5.4 rules; add `profiles.ts`, `clearance.ts`, `limits.ts`, `codec.ts` (from `docs/prototypes/planview/src/share/`, extended per §9), `world.ts`, `priceFor.ts`.
- **Files:** `src/engine/**` only (plus `CLAUDE.md` status).
- **Done when:**
  - `npm test` passes: the nine §12 tests, E1–E19, E20a and E21–E30 (§11), and the property test (≥ 4,000 random ops, invariants on every accepted op, refused ops leave the input untouched).
  - `npm run lint` passes, and deliberate imports of `react`, `@/state/store` and `../state/store` in `engine/` each fail it.
  - `npm run build` and `check:bundle` pass; entry JS is unchanged (nothing imports the engine yet).
- **Verify:** run the gate; paste the vitest summary into the PR; confirm with `git diff --stat` that nothing outside `src/engine/` and `CLAUDE.md` changed.
- **Not in H1:** any UI, zustand, three, storage.

### H2: Plan view + inputs (`h2-plan-view`)
- **Scope:**
  - `App.tsx` replaces the placeholder: `HavenLayout` (safe areas, full-screen, no page scroll).
  - Store + history + draft/commit, URL hash sync (keeps `?view`), `hashchange` load, localStorage draft + "Resume last layout" (§8).
  - `PlanDrawing` + `DimsLayer` (CAD look).
  - Start menu (Standard U / L / Blank / Resume), **Reset** (§8), shape picker, `MeasureField` W/L/R/D, D chips, lock switch, wedge slider + Reset wedge, seat-width setting.
  - Seats chip, warnings list, Blank-mode gaps rendered, undo/redo buttons.
  - Service worker (§3): precache, prompt-to-update chip (`UpdateChip`).
  - Tighten the `check:bundle` budget to measured + 15 % (§3).
- **Files:** `src/{App.tsx, main.tsx}`, `src/state/**`, `src/plan/{PlanView,PlanDrawing,DimsLayer,dims,format,textMetrics,geometry,theme}.*`, `src/ui/{HavenLayout,TopBar,Sidebar,MeasureField,WedgeSlider,StartMenu,WarningsList,UpdateChip}.tsx`, `vite.config.ts`, `scripts/check-bundle.mjs`, `e2e/**`; dependencies `zustand`, the Radix primitives, `vite-plugin-pwa` (dev).
- **Done when:**
  - `/` opens on the Standard U (even with a saved draft) showing back chain `60 | 24 | 44 | 60` (`60 | 32 | 36 | 60` before 2026-11-18), overall `188"`, legs `72` (drawn as seat `58` | arm `14` since H5d), `44"D`, "Seats 7".
  - Typing D = 36 shows back 52, legs 80, "Seats 7–8" (test 2).
  - The slider at 55 shows legs 77 and back 46 (test 6).
  - W = 300 shows `74 | 74` (test 5).
  - W = 140 shows "min 158″" and reverts.
  - Warnings: D = 30 shows "Seat depth 12″ (under 16)" (H5b; it read "Seat depth 20″ (under 24)" before the seat depth moved to the back cushions); slider at 49 shows the amber "angled face 7.1″"; L = 100 shows "Opening 56″ deep (under 60)". None blocks editing.
  - After D = 36 and W = 300, Reset restores the Standard U; one Undo brings the edited layout back.
  - Blank U shows hatched "unfilled 68/72/72".
  - Reload restores the layout from the hash; `?view` survives a commit; with localStorage throwing, the app still loads and edits.
  - Offline: after one online load, Playwright with the network offline reloads `/` and `/#c=…` and both render (service worker).
  - Undo walks back each commit.
- **Verify:**
  - Playwright screenshots at 3 viewports; label overlap/clip check (0/0).
  - `check:bundle`: entry within budget, no three/jsPDF markers.
  - Andre on the iPad (installed from the preview): the layout opens, landscape works, pinch does not zoom the page, airplane mode + reopen still works.
- **Not in H2:** seam handles, tray, table drag, tap menu, 3D, Sketch, exports, saved layouts, `?view` presentation (the flag is only preserved).

### H3: Orthographic 3D viewer, read-only (`h3-ortho`)
- **Prerequisite:** Q1 = camera (otherwise build H3-alt). Q9, Q10, Q12, Q13, Q14 answered, or their defaults explicitly accepted by Andre after seeing the demo's Front/Side screenshots, because the elevations show them at true scale.
- **Scope:**
  - `ortho/{presets,orthoFit,screenBasis}.ts` (pure, tested; ported per §7.2, trimetric 3/4, no dimetric).
  - `three/{ThreeView,Rig,controls,parts,prism,keyLight,SofaModel}.ts(x)` behind `lazy()`, including the crowned seat cushion (§7.4) and Blank gap decals.
  - Plan | 3D switch with the parity hand-off.
  - Presets Top / Front / Side / 3/4 / Iso; scale overlay (scale bar + height ticks, §7.2).
  - Depth cues (§7.3); procedural materials (white bouclé canvas texture, walnut).
  - Idle chunk warm-up (feature-detected, §7.5).
  - `e2e/ortho.mjs` (parity, presets, touch, elevation scale).
- **Files:** as listed; dependencies `three`, `@react-three/fiber`, `@react-three/drei`, `camera-controls` (transitive), `@types/three`.
- **Done when:**
  - Every preset frames the whole sofa at all 3 viewports, except Front/Side at ≤ 480 px wide (they open at 3 px/in anchored left).
  - Top in parity mode overlays the SVG plan with IoU ≥ 0.999.
  - Elevations are to scale (V9): Front back top 27 × zoom ± 1 px, arm 23, seat cushion 16 at its ends and 18 mid-span; height ticks within ±1 px of the rendered edges.
  - A pinch zooms the canvas, not the page.
  - The 3D chunk is not modulepreloaded from `dist/index.html` and is fetched only after first paint.
  - Offline (service worker), switching to 3D still works after one online load.
  - Idle renders 0 frames over 2 s.
  - `check:bundle` passes.
  - A config edit in the plan (typing W) updates 3D.
- **Verify:**
  - vitest `three/parity.test.ts` (|Δ| < 0.01 px for the T1, T2, T4 and T5 configs); E20b; the `requestIdleCallback`-absent mount test.
  - Playwright IoU, V9 and touch scripts.
  - Andre on the iPad: orbit, pinch, presets, rotation refit, smoothness (**first real-device frame-rate check**).
- **Not in H3:** pillows/`.glb`, fabric swatches, editing in 3D, tap-to-inspect (optional stretch), exports.

### H3-alt: Drawings view (only if Q1 = drafting or both) (`h3-drawings`)
- **Scope:** `plan/elevation.ts` (moved here from H6; port from `docs/prototypes/planview/src/plan/elevation.ts` and add the crown) and `plan/DrawingsView.tsx`: a third-angle 3-up (plan above the front, right side to the right of the front) at one shared scale, with the view switch Plan | Drawings | 3D (3D disabled until H3b).
- **Done when:** plan and front x-extents align within 0.5 px; front and side height extents align; the 1 / 18 / 23 / 27 heights are dimensioned; label overlap/clip 0/0 at 3 viewports.
- **Then:** H3b = H3 as above, immediately for "both", later for "drafting" (not dropped unless Andre waives spec §7/§9 3D orbit).

### H4: Editing (`h4-editing`)
- **Scope:**
  - `usePlanGestures`, `GripsLayer`, `hitTest`, `tableSnap`, `PlacementPins`.
  - Seam handles with readout and keyboard.
  - Table drag with anchored targets and trash.
  - Reorder; `TapMenu` (resize/convert/end cap/delete/fill).
  - `PieceTray` (tap-to-place and drag), loose pieces with live clearance, rendered in 3D (§7.4) and included in the ortho fit.
  - Blank-mode fill; global keys.
- **Done when:**
  - Tests 3a and 3b are reproducible by touch.
  - Dragging the 3b table back to the back run restores the Standard U (G1), also after a reload.
  - Each gesture is exactly one undo step; touchCancel leaves no trace.
  - Blank U can be filled piece by piece until export unblocks.
  - Seam drag readout `40" | 28"`.
  - A coffee table added in the plan appears in 3D Top at parity and inside the frame in every preset.
- **Verify:** vitest for `tableSnap`/`hitTest`/history; the CDP touch script (seam, table, cancel, tap, keyboard); Andre on the iPad: every gesture with a finger and, if available, the Pencil.
- **Not in H4:** 3D editing, Sketch, exports, saved layouts.
- **As built (2026-09-26):**
  - **Table style** (Andre, 2026-09-26): `Config.tableStyle` = `standard` (the Haven table: a 2″ wood top on a fabric base, `TABLE_TOP_THICKNESS` in `profiles.ts`, base 1–21, top 21–23) or `allWood` (1–23 solid). One style for every table, like `tableFinish`. Chosen in the sidebar ("Tables") and in a table's tap menu. The plan view is unchanged (a wood top from above).
  - **Share links v2:** header field `Y` (table style, append-only `TABLE_STYLE_CODES`). A link is written at the lowest version that can express it, so every layout v1 could share keeps its exact v1 link (all v1 goldens still encode byte for byte); v1 links decode to `standard`; a v1 link carrying `Y` is damaged. Golden v2 links added.
  - Tray drags use `placementTargets` (every seam / split where `addPiece` succeeds, anchor = the new piece's centre), the nearest within 60″ with the 6″ hysteresis; a table dropped more than 60″ from every anchor, or outside the plan, snaps back. The tray becomes the trash during a table drag.
  - Touch reorder needs a still 350 ms long-press; a quicker touch move on a seat does nothing (no accidental reorders). Mouse and pen reorder after 6 px.
  - Coffee-table clearance dimensions show while it is selected or any loose piece is dragged (editor only, never on the sheets), amber under 14″.
  - The tray is hidden on phones (< 600 px wide): it cost the plan a third of its height there. Phones still edit through the tap menu, seams and drags (Q27).
  - `window.__plan` (test API) exposes plan <-> client coordinates, table anchors and the share code for `e2e/h4.mjs`.
  - Entry chunk 100.7 kB gzip of 102: the editing ops of the engine are now reachable from the entry. H5/H6 must lazy-load what they add.

### H5: Look (`h5-look`)
- **Prerequisite:** Andre delivers the pillow `.glb` files, textures, the fabric list and the Sketch reference image (Q16).
- **Scope:**
  - `Pillows.tsx` (anchors from the engine; pillow boxes join the ortho fit), real bouclé and wood maps at real-world inch scale. Load `.glb` with `useLoader(GLTFLoader, url)` from `three/examples/jsm/loaders/GLTFLoader.js`, **not** drei `useGLTF` (it hard-codes the gstatic Draco URL).
  - Fabric and table-finish swatches from a `FABRICS` data table (config fields `fabric` / `tableFinish`).
  - Plan `look: 'sketch'` theme: white fill, black lines, cushion seams, deterministic wood grain.
  - Add `public/models/**` to the service worker's precache globs.
- **Done when:** pillows sit on the wedges and arm ends at the Q15 counts and stay inside the frame in every preset; every fabric in `FABRICS` renders in 3D and round-trips through the link; Sketch toggles the plan; the 3D chunk stays ≤ 300 kB gzip plus the assets (≤ 1.5 MB total assets, no Draco); pillows render offline after one online load.
- **Verify:** a runtime check that no request goes to `gstatic.com` or `githack.com`; screenshots; iPad check.
- **Not in H5:** exports, saved layouts.
- **As built (2026-09-26, Andre: "start H5" without the Q16 assets):**
  - **Pillows are procedural**, no `.glb` and no network: `engine/pillows.ts` places them (pure data), `three/pillowGeometry.ts` builds a knife-edge square (two puffed grids, pinched rim, bowed edges, pointed corners; UVs in inches) and a ball. Per Andre's showroom photo: at each corner wedge and each arm end, a taupe square behind, a cream square in front, both leaning 16° on the back cushion, and a ball in front (cream at arms, taupe at wedges). None at table or open ends; short seats get fewer. Squares 20 × 20 × 6″, balls 10″. Their boxes join the ortho fit (`fitPoints(…, { pillows })`). "Pillows in 3D" switch (UI only).
  - Phone elevations (3 px/in) now re-centre vertically in the padded box, so the taller pillow line stays inside.
  - **Fabrics / finishes:** `engine/fabrics.ts` (`FABRICS`, `FINISHES`, append-only like their link codes), `setFabric` / `setTableFinish`, swatches in the sidebar's "Look" section (lazy-loaded). Only White bouclé until Andre sends the list; Walnut and Dark wood.
  - **Sketch:** `SKETCH` theme (white fill, black lines, black grain, a seam round each seat cushion), CAD | Sketch in "Look" (UI only).
  - No `public/models/` (nothing to precache); the 3D chunk stays under 300 kB gzip with no assets.
  - Entry chunk 101.3 kB gzip of 102: H6 must lazy-load its UI (save, share, sheets).

### H6: Sheets, share links, saved layouts (`h6-exports`)
- **Scope:**
  - `export/{sheet.tsx,pdf.ts,png.ts,share.ts}`, `plan/elevation.ts` (vector front/side; already built if H3-alt ran), `three/export.ts` (offscreen-capable `exportView`, §7.6).
  - Export menu with the two-tap share on iPad.
  - Share button: copy link / share sheet for the working link and the `?view` client link; QR on the client sheet.
  - `?view` read-only presentation (`ViewModeBar`: plan | 3D, seat count, "Edit a copy").
  - Saved layouts (§8): `state/savedLayouts.ts` + `ui/SavedLayouts.tsx`, Save / rename / duplicate / delete / share link, listed in the Start menu.
- **Dependencies:** `jspdf`, `svg2pdf.js`.
- **Done when (pdf.js checks at 3/8″ = 1′-0″, 2.25 pt/in):**
  - Shop sheet: the two wedge 60″ label centres are 288.00 pt apart ((188 − 60) × 2.25); the overall 188″ dimension line is 423.00 pt.
  - Client sheet: the overall 188″ extension lines are 423.00 pt apart; the 4′ scale-bar segment is 108.00 pt; the front elevation's left/right edges align with the plan's W extension lines within 0.5 pt, and its 27″ back measures 60.75 pt.
  - The client sheet exports from Plan view on a fresh load (3D never opened), and offline after one online load.
  - The shop sheet page 2 lists 2 one-arm 72 (LAF, RAF), 1 armless 36, 2 wedges 60, 1 table 32.
  - Both sheets are disabled on the Blank U.
  - `/?view#c=…` in Playwright with empty storage renders the read-only view with no editing controls; "Edit a copy" opens the same layout editable; entry JS stays within budget and jsPDF stays out of it.
  - Saved layouts: save, reload, reopen, rename, delete all work; with localStorage throwing, Save shows "Can't save on this device" and nothing else breaks.
  - Every §12 fixture survives a link round trip, and a saved-layout round trip.
- **Verify:** vitest codec golden links + `savedLayouts` tests; the Playwright `?view` check; jspdf absent from entry JS (`check:bundle` marker); Andre shares a PDF from the installed app on the iPad (navigator.share) and prints one at 100% to check the scale bar with a ruler.
- **Not in H6:** cloud saves, anything involving another app.
- **As built (2026-09-26, Andre: "simple, only the sofa with the measurements as seen; the top CAD view and a 3/4 / Iso view; choose the views with a checkbox"):**
  - **One sheet**, not the client + shop pair: Letter landscape, a header (shape, sizes, optional client/project typed at export, date), the **plan with its dimensions at the largest architectural scale that fits** (Standard U alone 3/8″, beside views 1/4″; `export/fit.ts`), and the ticked 3D views (3/4, Iso, Front, Side) as JPEG renders labelled "illustration, not to scale". Footer: the scale label + graphic scale bar, Seats / seat depth / fabric / tables, and the view-only link (clickable in the PDF). Choices remembered per device.
  - Renders come from `three/export.ts`: its own R3F root on a detached canvas (frameloop 'never'), the live parts/pillows/materials, so the sheet works from the Plan view on a fresh load and offline.
  - Share & PDF dialog (lazy): Make PDF, then **Share / download PDF** (iPad share sheet via `navigator.share({files})`, else a download) or **Image (PNG)** at 200 dpi; plus the view-only and editable links (share sheet or clipboard). Disabled while `exportBlocked`.
  - Not built (Andre asked for simple): the shop sheet and its piece list, the vector elevations (`plan/elevation.ts`), the QR code. Easy to add if wanted.
  - `?view`: no tray, wedge slider, fields, grips or gestures; a "This sofa" summary; "View only" + "Edit a copy" in the top bar.
  - Saved layouts: `state/savedLayouts.ts` (+ tests) and Save in the top bar, listed in Start with Open / Rename / Duplicate / Share link / Delete (asks first). Storage throwing: "Can't save on this device".
  - Phones: Reset and Save are hidden in the top bar (Start and Share remain), so it fits 390 px.
  - The wedge slider (Radix Slider) now loads right after the first paint into a 112 px placeholder: entry 93.4 kB gzip (was 101.3).
  - Measured (pdf.js on the downloaded PDF): the 188″ width spans 423.00 pt at 3/8″; the two wedge 60″ labels are 288.00 pt apart; the 4′ scale bar is 108.00 pt.

### H5b: Look pass, the real Haven (after H6; Andre, 2026-09-27)
- **Asked:** "needs to look more like a Haven": the seat top too round (it is a **tight seat** with a seam in the middle); the back cushions must look **loose**, sit **on the seat in front of the back**; the back is **10″** thick; the table top **flush with the seat**; the 1″ legs **inset**, barely visible; throw pillows like the real ones, **down-feather "karate chop"**. Visual only.
- **Answers:** frame 27″, back cushions to 31″, arms 23″, seat 18″; back cushions 8″ deep; seat depth shown to the back cushions (26″ at 44″ D), warning only where it fired before (under 16).
- **As built:**
  - Engine data only, **no codec change**: `DEFAULT_DIMS` backFrame 10, tableHeight 18, cushionEdge 8; `BACK_CUSHION` {depth 8, rise 4} and the cushion shape are constants, not `HavenDims`, so `DIM_KEYS` and every golden link are untouched. `seatDepth` = D − B − 8; `seatDepthShort` under 16 (§5.4).
  - Parts (§7.4): 8″ frame 1–27 (10″ until 2026-11-18), tight seat (base 1–10 + flat band 10–18, seam at the deck), arms 1–23, standard table 1–10 / 10–16 / 2″ wood 16–18 or all wood 1–18, legs 5″ in. *(Model fix, 2026-11-20/25: the seat and the table base are each one upholstered block; see §7.4.)*
  - Soft parts (§7.4): loose back cushions from `engine/cushions.ts` (one per ~36″ of seat, two per wedge), karate-chop squares and balls from `engine/pillows.ts`, placed without clipping.
  - 3D ticks: 1 / 18 / 23 / 27 / 31, a tick dropped when it would sit under 12 px from the previous one (phones).
  - The 3D budget check now follows ThreeView's static imports (three.js sits in a chunk shared with the export scene since H6): 261 kB gzip of 300.
- **Measured (Playwright, iPad landscape Front, ±1 px):** frame 27.08″, arm 23.06″, seat 17.97″ at its end and mid-span, back cushion top 30.83″; ticks within 0.7 px of the edges; Top parity IoU unchanged.
- **Noticed, not built:** the U photo's back-right corner is square while the back-left is a wedge (the engine has one wedge size for both corners); the L photo's chaise end pad. Ask Andre.

### H5c: Blender pillow + puffier back cushions (Andre, 2026-09-27)
- **Asked:** the pillow shape and the back cushions "could be a little bit more puffy". Andre chose to supply the square pillow from Blender.
- **As built:**
  - `three/models.ts`: `.glb` files in `src/three/models/` (listed by `import.meta.glob`, so nothing is fetched when absent; hashed and precached) load with `GLTFLoader`, no Draco. Meshes are merged, fitted exactly into the engine's box (20 × 20 × 7″ square, 11″ ball) with UVs in inches, and painted in the app's pillow tones. Missing or broken files fall back to the procedural shapes. The live view swaps them in when loaded; the sheet render awaits them.
  - Back cushions: a broader, deeper dome on the panels (bulge 1.5″), a crowned top with rolled ends, bowed end walls, pinched corners; still inside the 8″ box, peak 31″.
  - `src/three/models/README.md` holds Andre's export checklist.
- **Measured:** with a test model the h5 e2e sees it in use, online and offline, and the sheet exports; 3D chunks 275 kB gzip (GLTFLoader ~14 kB).
- **Andre's pillow (received 2026-09-27):** `src/three/models/pillow-square.glb`, 259 kB, 6k vertices, no textures. It was left turned and scaled in the Blender scene; the loader bakes that and turns it square (`squareUp`: the thinner horizontal side becomes the depth). As modelled it is about 20 × 20 × 12½″ (plump), so the pillow box is **20 × 20 × 12″**, the model as built (Andre: "thicker, like the og Haven") and a square may press 1.5″ into the soft back cushion it leans on (`PILLOW_PRESS`), never into another pillow. The Standard U has 10 pillows and each L 7; shallow seats get fewer.
- **Placement like Andre's own top view (2026-09-28):** every square rests on the back cushions (pressing in up to 2.5″, `PILLOW_PRESS`) and the two of a pair touch (up to 2.5″, `PAIR_PRESS`); nothing floats in front. **Arm ends:** the taupe at the arm, the light one beyond it, both on the leg's cushions, turned 15° into the arm corner. **Wedges:** the light square on the back run's cushion, tucked into the corner against the leg's; the taupe on the leg's cushion below it, turned 35° to face the room diagonal, its corner end resting on the light one; one light ball beside the light square. Standard U 10 (8 squares + 2 balls) from 36″ to 48″ deep, each L 7.
- A Blender back cushion would need width stretching (a 3D 9-slice), later if wanted.

### H5d: Arm width, the arm shown, seat warning at 23 (Andre, 2026-09-28)
- **Asked:** edit the arm thickness; show the arm as its own measurement ("31" on a one-arm piece hides 17 seat + 14 arm); size the seat part directly; warn under 23″ instead of 20″. Andre first proposed making arms separate pieces; he confirmed the arm is built into the one-arm frame, so the piece stays (a separate arm piece would put unbuilt pieces on the shop sheet and force a share-link version for no gain).
- **As built:**
  - `setArmWidth(config, A)`: 6–14″ on the half inch (refused outside). Each seat cushion keeps its size: the one-arm piece grows or shrinks with its arm and the run settles by the lock. Lock on with no other seat in the run (a Standard U leg is one piece), the piece keeps its footprint and its own cushion takes the change rather than leaving a gap. Links already carry `A` (`XA…`): no codec change; a link with `A` outside 6–14 is damaged.
  - Plan (and the PDF sheet): a one-arm piece's chain reads seat | arm (`58 | 14`). The tap menu's field edits the seat; the title keeps the piece total ("One-arm seat · 72″ (58 + 14 arm)").
  - Sidebar "Arm width" stepper (½″ steps, one undo step per burst like Seat width).
  - Seat warning `seatNarrow` under 23 (`SEAT_WARN`); `MIN_SEAT` 20 stays the resize/tray minimum.
  - 3D and pillows already follow `dims.A`.
- **Measured:** vitest (arm width lock on/off, refusals, links, warning 22/23, dims split, a 10″ arm in 3D parts); e2e legs `58 | 14`, D 36 `66 | 14`, slider 55 `63 | 14`, arm width 10 → legs `62 | 10` with L held and one Undo back to 14, the 3b warning "(under 23)".

### H6b: Projects home, Download / Print first (Andre, 2026-10-02)
- **Asked:** "where is that being saved? should we have a home screen where we can see projects"; the PDF only offered the share sheet (Windows Chrome: no print, no download), "download or print … should be the main thing"; "should we make people login?" (No: see Q18.)
- **As built:**
  - The app opens to the **Projects home** unless a link or `?view` opens a layout: New Haven (Standard U, L left, L right, Blank…), "Continue last layout" (the draft), the saved projects as cards with a small plan (drawn from the code, nothing extra stored), and Back up / Restore from file.
  - Opening anything from the home starts a fresh undo history (`store.open`), never writes the draft by itself, and a reload on the home stays home (no hash).
  - Top bar: **Projects** (asks "Save before leaving?" when there are unsaved changes), the open project's name ("· edited" when changed); Start stays (hidden on phones; the home has the same choices).
  - Save: an open project is saved in place, or "Save as new".
  - Share & PDF: **Download PDF** · **Print** first; **Share…** only where files can be shared; Image (PNG) downloads.
- **Measured:** vitest (update in place, backup → restore on another device, restoring twice, newer copy wins, damaged entries, storage throwing; store open/goHome/dirty); e2e `h6b.mjs` (unsaved-changes guard and Continue, backup/restore in a fresh browser, Download PDF / Print frame / PNG), `h6.mjs` saved projects through the home, screenshots of the home at 3 viewports.
- **UNVERIFIED:** Print and Download on Andre's laptop (Windows Chrome) and on the iPad (installed app); a backup restored from the iPad to the laptop.

### UX pass, Phase 1: wrong dimensions and lost work (Andre's UX brief, 2026-10-02)
The UX brief runs in phases (0 audit, 1 safety, 2 editor clean-up, 3 understandable edits, 4 selection and corners, 5 options and Present, 6 visual tray), one PR each, stopping for Andre. Decisions from the Phase 0 review:
- the depth rule stays (outside size fixed, corners D + 16, seats absorb);
- iPad and laptop equally;
- light and dark themes;
- no arm flip (G11);
- one wedge size for both corners;
- rounding and clamping stay but get reported by the Phase 3 result line.

Also queued for later phases:
- Phase 2: restyle the seam handle as a grip;
- Phase 3: the camera refits only when the sofa would leave the view;
- Phase 5: confirm with Andre how seat depth is computed (D − 8 frame − 10 the cushion takes, since 2026-11-18) before Present shows it.

As built in Phase 1:
- **Typing:** measurement fields no longer preview while typing; Enter or blur commits once.
- **Unreadable saved list:** its exact text is copied once to `haven:saved:recovered-<time>` (and checked) before a fresh list may replace it. Saving is never blocked. The Projects home warns, with Restore and Dismiss. If the copy can't be made, nothing overwrites the old text.
- **Full list:** at 200 projects, a new project or duplicate is refused with a message; nothing is dropped.
- **Open project:** `haven:open` keeps it across a reload, restored only when the URL still carries the layout last seen with it. It is cleared only by the tab's own transitions. The draft remembers its project, so Continue keeps saving into it.
- **Update chip:** with unsaved changes, the first tap asks.
- **Draft failures:** a failed draft write is reported once.
- **Codec:** a seat or snug width ≤ 0, or a manual wedge outside D…D+30, reads as damaged. The goldens are unchanged.

### Shapes: combine standard sofas, the T first (Andre, 2026-10-26)
A client asked for a T: 229″ across the top, a 110″ stem, seating on each side of the stem. The back runs along the top and down the middle of the stem.

Andre's decisions:
- **Combine standard shapes.** Free placement of single pieces is out. *(Superseded 2026-11-06: see "Freeform pieces" below.)*
- **Stem back:** offer both, per T:
  - **Shared back:** one frame with cushions on both sides; stem 2D − 10, so 78″ at 44 deep. The overlap stays 10″ (`TEE_SHARED_BACK`) after the frame became 8″ (2026-11-18), so every T link opens at the size it was saved with.
  - **Two backs:** two standard L's pushed together; stem 2D = 88″.
- **Order:** shapes first, then UX Phases 2–6.

**The model.** A T is an L-right (left half) plus an L-left (right half) with their legs back to back. It needs only a translation.
- `Layout = { schema: 1, sections: Section[] }`, with `Section = { id, config, join }`.
  - Each section is an unchanged engine Config in its own coordinates.
  - `sections[0]` is the root at (0,0), and its coordinates are the world's.
- **Placement is derived from the join, never stored.** For a `legs` join, child x = parent x + parent W − (shared back ? B : 0). Editing one half keeps the other attached.
- **Shared fields** (D, corner, lock, seat widths, fabric, finish, table style, dims) are equal in every section.
  - `replaceSection` keeps them equal by running the sibling's own engine op.
  - A refusal anywhere is the same reference, with the half named.
- **Loose pieces** live in the root.
- **A one-section layout is the single sofa,** byte for byte.

**Link v3** (`codecLayout.ts`):
- One section writes the v1/v2 link exactly.
- Two or more: `3` + the root as before + per section `_P<g = legs><U|l|r>W…L…R…[H = shared back]` and its run tokens.
- Shared fields are never repeated: a future per-section D is v4, read as "newer" by this app.
- The one-sofa `decode()` reads a T as "newer". App code may only use `encodeLayout` / `decodeLayout` (a guard test checks this).

**Client numbers** (229, stem 110 measured from the back like the app's legs, D 44, corners 60):

| | Shared back | Two backs |
|---|---|---|
| Halves | 119.5 / 119.5 | 114.5 / 114.5 |
| Wings | one-arm 59.5 (45.5 + 14) | one-arm 54.5 (40.5 + 14) |
| Stem legs | one-arm 50 (36 + 14) | same |
| Stem width | 78 | 88 |
| Seats | 6 | 6 |

The left half gets the extra 0.5″ when the width does not split evenly.

**Stages** (one PR each):
- **A, layouts under the hood: done.**
  - Store and undo history over Layout.
  - Every save, link and draft path on the layout codec.
  - A project or link from a newer version is listed and kept, never opened or overwritten.
  - The editor opened one-section layouts only until B1 (`state/layoutGate.ts`).
- **B1, the T in the plan: built 2026-10-27 (waiting for Andre's review).**
  - "T shape…" on the Projects home and in Start: Total width, Stem, Depth (field + 44/40/36), Shared back / Two backs, and a live engine line ("Each half 119½″. Stem 78″ wide. Seats 6.").
  - The editor draws both halves in place with one set of dimensions; a tap on a half edits it. The sidebar's "T shape" panel: Editing Left half / Right half, Total width, Stem, the back down the stem, and the edited half's own width and stem. Every other control works on the edited half; shared fields (depth, corner, lock, seat widths, fabric, tables) reach both.
  - Seat pill, warnings (named by half), `?view` summary, Projects cards, save, share and reload all carry the whole T.
  - The PDF sheet is the plan alone for a T, to scale (229 × 110 prints at 3/8″ = 1′-0″); header "T shape, shared back · 229″ W x 110″ stem · 44″ deep"; file `Haven-T-229x110-<date>.pdf`; the footer link wraps.
  - The 3D view (and the sheet's 3D views) are hidden for T's until B2.
- **B1 QA fixes (2026-11-06), on the same PR:**
  - coffee table and ottoman work from either half (loose pieces live in the root; they start in the edited half's bay, or the other bay when it is full);
  - a new loose piece never lands on another, and the seat label moves off loose pieces;
  - the T's plan frame takes in loose pieces outside the sofa (in view, dims go round them);
  - the stem refusal reads "min 80″";
  - `?view` on a T does not mention 3D;
  - an opened T (link, project, resumed draft) resets to the clean T at its own sizes.
- **B2 and C1 are folded into Freeform** (Andre, 2026-11-06): the T in 3D is built with the free layouts' 3D (Freeform stage 5), and attaching shapes is done by moving pieces.

### Freeform pieces and the editor redesign (Andre, 2026-11-06)
Andre will sell with live configurations ("as easy and seamless as possible"). He asked to drag and drop pieces on, next to and around each other, for the side panel in tabs, and for the wedge slider to leave the bottom bar.

Andre's answers (Q37–Q44):
- **Free placement of single pieces**: for shapes the app can't make (S/Z, cross, straight, facing sofas, a chaise), rearranging live, building from a blank floor, and fine-tuning a standard shape.
- **Snapping:** edge to edge, 90° turns only, backs lined up: every result is a buildable Haven with exact sizes.
- **Corners:** only through a wedge (no square butt joints).
- **Groups:** separate groups allowed; a piece dropped on empty floor starts a new sofa, and inside a sofa pieces always snap.
- **Turning:** a Turn button in the piece's menu (R on the keyboard), and an automatic turn when dropped onto a face that needs it.
- **Two modes:** standard shapes keep typed sizes as today; "Move pieces freely" unlocks the pieces, and from then on sizes are read off the pieces (each piece's width in its tap menu).
- **Side panel:** tabs **Size · Pieces · Look** under the shape picker.
- **Wedge:** tap the corner; its slider is in the corner's menu and in the Size tab; the bottom bar goes.
- **Order:** the B1 fixes and merge, then the redesign, then freeform.
- **Entry budget:** may rise from 102 to 115 kB gzip when a stage needs it.

**Stages** (one PR each, stop for Andre after each):
1. **B1 QA fixes** (above), then Andre merges B1.
2. **Editor redesign** (UX Phase 2, reshaped). **Built 2026-11-06 (waiting for Andre's review):** as below; the warnings badge sits on Size (every warning today is about sizes or pieces); the tray loads with the Pieces tab, so the entry chunk went down (101.7 kB gzip) and the budget stays 102; a press on the wedge thumb that ends where it began commits nothing (on the shorter track a press read as the next value).
   Planned:
   - shape picker on top (U · L left · L right · T);
   - tabs: **Size** (W/L/R/D + presets, lock, seat and arm width, corner wedge, the T panel), **Pieces** (the tray chips, table style), **Look** (fabric, wood, pillows, CAD/Sketch);
   - warnings as a badge on their tab and listed under Size;
   - the wedge slider in the corner's tap menu and the Size tab; the bottom bar removed, so the plan is taller;
   - obvious drags: seam handles as grips, a move handle on the selected seat (the long-press stays), a grip on tray chips;
   - iPad landscape: the panel on the right; portrait and phone: tabs under the plan.
3. ~~**Freeform engine**~~ **Dropped 2026-11-06** (built in PR #15, closed unmerged; the code stays in history, commit 4ca4cd9). Andre: the Haven is a straight, L or U sofa with tables or not; anything custom (the T, odd shapes) goes to his CAD drawing and Blender renders. Stages 3–5 below are kept for the record only; see "Back to the Haven" below.
   Was planned (pure, no UI):
   - `FreeLayout`: the shared fields plus `FreePiece = { id, kind (armless, oneArm, wedge, table), length, arm?, x, y, rot 0/90/180/270 }`, and loose pieces;
   - each piece is built in its own frame with today's piece geometry, then turned and moved (90° keeps every rect axis-aligned);
   - snap targets: the open end faces of seats and tables and both faces of a wedge, backs lined up, never an arm face; empty floor starts a group;
   - ops: add, move, turn, delete, set length; `toFree(layout)` converts a standard shape or a T (one-way, Undo goes back);
   - derived: groups, chains (straight rows between wedges and ends), seats per chain, warnings, overlap refusal, bounds;
   - **codec v4** (freeform links); every v1–v3 golden unchanged.
4. ~~**Freeform in the plan:**~~ (dropped) the "Move pieces freely" switch; "Blank floor" on the Projects home; drag with live snap, Turn, delete by dragging to the trash, width in the tap menu; dimensions per group and the gaps between groups; save, share, `?view`, the PDF plan.
5. ~~**3D for free layouts and the T:**~~ (dropped; the T stays plan-only) world-placed parts, back cushions and pillows per chain, the T's shared frame shown once, camera fit, the PDF 3D views.

**Measured (Stage A):**
- vitest:
  - solo identity on every fixture, and all 12 v1/v2 goldens written byte for byte as one-section layouts;
  - v3 goldens for both back options;
  - damaged cases;
  - the client numbers;
  - 2,000 random ops on T halves (shared fields equal, joins valid, no overlap outside the strip, round trip);
  - store tests: a depth change on the right half is one undo step for both.
- e2e: unchanged and green.

**Measured (Stage B1):**
- vitest: T dimension labels for both back options and an uneven stem, no overlaps at three viewports and in print, the sheet's header, file name, scale and wrapped link.
- e2e `e2e/shapes.mjs`: both back options built from the Projects home, the expected labels with 0 overlapping or clipped labels at 1180×820, 820×1180 and 390×844; edit the right half and Undo; a depth change reaches both halves; tap a half to edit it; a CDP touch seam drag in the right half is one undo step; save, reload, the `#c=3…` link in a fresh browser, `?view`; the PDF's file name, header, scale, labels and whole link. Screenshots light and dark at four sizes.

### Back to the Haven: balance seats, hide the T, the straight sofa (Andre, 2026-11-06)
Andre, with his NICK_V2 drawing (a U 170 × 140, 55″ wedges, each leg 27 | table 20 | 26 + 12 arm) and four layouts from his site: "shapes to start, pieces to finish". Pick Straight, L left, L right or U, type the wall sizes (or build piece by piece with the lock off), then edit the pieces along each side. Freeform is dropped (above); the T is custom work.

Andre's answers (Q45–Q49): close freeform; hide the T from the menus (saved T's and T links still open, edit, print and reset); balance the seats either side of a table; add a straight sofa; then the room floor (H6c), then the friendlier editor (UX Phases 3–6). On the table size Andre said "do what you think is best": always 20″ in the middle of a seat (his drawing and site photos), rather than the largest of 32/28/24/20 that keeps both seats ≥ 23″ (that would give Nick's leg 24 | 24½ + 24½).

**Built (one PR, two commits):**
- **Balance seats around a table** (`src/engine/balance.ts`):
  - ~~a new table dropped into a seat starts at 20″ (`TABLE_MID`)~~ **Replaced 2026-11-09** (see "Fixes before the seat markers"): a table goes between cushions, starts at 32″ and steps down to 28 / 24 / 20″ so no seat goes under 23″; between two seats both shrink equally. Old layouts load as they were;
  - resizing a table with a seat on each side (lock on) takes the change from both seats equally; refused if one would go under 6″. Lock off: the run grows as before;
  - `evenTableSeats` ("Even seats"): the two seats share their cushions again, the run unchanged;
  - an arm-width change keeps a pair that was even (within ½″) even;
  - the table's tap menu: widths 20–40, a "Seats 19″ | 19″" line, **Even seats** (seats more than ½″ apart), **Try 10″ arms** (a seat under 23″, the table at 20″, arms over 10″; one undo step);
  - the tray chip reads "Table"; the Size tab reads "14″ arms".
  - e.g. a Standard U leg (72 = 58 + 14) + a table: 19 | 20 | 19; with 10″ arms 21 | 20 | 21. Nick's leg (140, 55″ wedge, 12″ arm): 26½ | 20 | 26½.
- **The T hidden:** no "T shape…" on the Projects home or in Start, no T in the shape picker (an opened T shows "T" there; U or an L starts that shape fresh); `TeeForm` deleted. An opened T keeps its panel, plan, PDF and Reset (`startForOpened`).
- **Straight sofa** (`Shape` `'straight'`): one run, the back, open at **both** ends, no wedges, no legs (L and R are kept but never drawn).
  - Engine: `openEnds(shape, run)` (a list) replaces the single open end where it matters: the G11 arm rule (an arm at either end), the gap rule, end caps (`setEndCap(…, end)`, `replaceArm` with `end`), table drag targets at both ends, the tray's one-arm targets; a width change is shared by both ends (the start takes the extra ½″); the wedge slider and an in-place shape change are refused (the app starts the other shape fresh).
  - `standardStraight()`: W 120, two one-arm 60s, arms out (Seats 3). Past 216″ the run splits into ≤ 108″ pieces, arms at both ends. Blank straight: W and D.
  - App: "Straight sofa" on the Projects home and in Start, Straight in the shape picker and the Blank form; the Size tab hides L, R and the corner wedge; the plan shows the width chain and one 44″D callout, Seats under the sofa (clear of the grips); 3D, pillows at both arms, `?view`, the PDF ("Straight sofa · 212″ W · 44″ deep", file `Haven-Straight-212x44-….pdf`).
  - **Link v4:** shape `i`, its arms always marked S|E; written only for a straight sofa, so every v1–v3 link is byte-identical. An older app reads a v4 link as "newer"; shape `i` in a v1–v3 link is damaged.
- **Entry budget:** 318 kB raw / 104 kB gzip (was 314 / 102; measured 309.2 / 102.6; Andre allowed up to 115).

**Measured:** vitest `tableBalance.test.ts` (11) and `straight.test.ts` (12, the v4 goldens, Andre's site photo 63 | 33 | 20 | 33 | 63), the property test with straight sofas and either end; e2e `h4.mjs` (tray table 19 | 20 | 19, Try 10″ arms, the 24″ chip, Even seats), `shapes.mjs` (T's opened by link, no T entry point), `straight.mjs` (start, plan, tray table, end-cap table, the v4 link in a fresh browser, 3D Top parity, PDF header and file name, labels at three sizes, light and dark).

**Next:** H6c Room floor (link v5, built 2026-11-07, below), then UX Phases 3–6 refocused on "friendly, like a game" (Phase 3: "Fit my room" / "Build piece by piece" in place of the lock switch, a result line after each edit).

### H6c: Room floor space (Andre, 2026-10-02; built 2026-11-07)
The client's room, drawn to scale around the sofa, so the salesperson can ask "what space do you have?" and show the sofa in it.

Andre's answers (Q50–Q53): a rectangle only (width × depth, no doors or windows); the sofa centred by default, with a choice of **Center** or **Back wall**; **Fill the width** grows or shrinks the sofa (like typing a new W); warn when the sofa doesn't fit and when a walkway is under 30″.

**As built:**
- **Model:** `Layout.room = { w, d, at }`, an optional key (absent when none). Only the size and how it sits are stored: `at` is Center (the sofa in the middle), Back wall (the sofa's back on the back wall, centred across) or Free (`x`, `y`: the room's back-left corner, set by a typed gap). Center and Back wall follow the sofa as it changes; the room's rectangle, the gaps and the warnings are derived (`roomFit.ts`) in `buildLayout` (`LayoutBuild.room`).
- **Ops** (`room.ts`, layout-level, one undo step each, the same reference when refused): `setRoom` (24–1200″ on the half inch; the first room is centred), `placeRoom` (Center / Back wall), `setRoomGap` (left or back, ≥ 0; the room becomes Free), `clearRoom`, `fillRoomWidth` (one sofa: W = room width − 2 × the left gap, 0 when past the wall; refused on a T).
- **Warnings:** `roomTooSmall` ("The sofa is 4″ past the left wall", the worst overshoot of the sofa or a loose piece) and `walkwayUnder30` ("Walkway 26″ between the sofa and the left wall (under 30)"), for the side and front walls only, the sofa and coffee tables, never at 0″ (touching is meant) and never behind the sofa.
- **Plan:** the room floor and walls under the sofa; a dashed gap to each wall (amber under 30″ at the sides and front, red past a wall, not drawn at 0); the frame is the room, so the sofa's dimensions sit outside it and the room's width and depth ("Room 240″ (20'-0″)") are the outermost dimensions (bottom, right). The Seats label, grips and drags are unchanged.
- **Size tab:** "Room" became **Sofa size**; a lazy **Room** section: "Add the room" (the sofa plus 3 ft each side and 8 ft in front, to the next foot), W and D, Center | Back wall (| Placed after a typed gap), Left gap and Back gap, Fill the width (one sofa), Remove.
- **PDF:** the room and the gaps on the plan at scale; the header ends "· Room 240″ x 200″". **3D:** the floor is the room. **`?view`:** a Room row. **Projects cards:** the room outline. The shape picker keeps the room when it starts another shape.
- **Link v5:** a last token `_Mw240d200` (+ `B` for Back wall, or `x…y…` when placed), written only when a room is set, so every v1–v4 link is byte-identical. An older app reads it as "newer"; a room token in an older version, or a size out of range, is damaged.
- **Entry budget:** 322 kB raw / 106 kB gzip (measured 315.6 / 104.8; Andre allows up to 115).
- **Also fixed:** a straight sofa's overall depth after a depth change (the layout's outer box read its unused L/R).

**Measured:** vitest `room.test.ts` (15: placing for a U, a straight sofa and a T, modes following the sofa, refusals with the same reference, walkway edges at 30″ and 0″, past-a-wall messages for the sofa and a coffee table, Fill the width, the v5 goldens, damaged and newer links); e2e `room.mjs` (add, size, Back wall, a typed gap, Fill the width as one undo step, the v5 link in a fresh browser, the warnings, 3D Top parity with the room floor, the PDF header and room dims, Remove back to the v1 link, labels at three sizes light and dark).

### UX Phase 3: understandable edits (Andre, 2026-11-08; built)
**How the app is used now (drives Phases 3–6):** Andre shares his laptop screen over Zoom, so the client sees everything. Laptop first (1440 × 900, 1280 × 800); the iPad keeps working. No interface text under 14 px, no pale grey for anything a client reads, plan lines and dimensions heavy enough to survive compression (checked as screenshots at half scale). Order: Phase 3, then 5 (options A | B | C, hide-panel; no Present mode), then 4 (hover, selection, "Both corners"), then 6 (picture tray, one-taps "Table in the middle", "Table at the end", "Add a seat"). Colours: blue only for the selected piece on the plan; tan for buttons and selected states in the panel; amber only for warnings.

**As built:**
1. **When pieces change: Keep sofa size | Let sofa grow** (was the "Lock outside size" switch; the "from pieces" hints are gone).
2. **Result line** under the plan after every edit, e.g. "Table 20″ → 24″ · Seats 26½″ | 26½″ → 24½″ | 24½″" (`src/state/changes.ts`, loaded after the first edit). It stays until the next edit, Undo or ×, with **Undo** inside. A bottom strip is kept for it, so the plan never re-fits when it shows. New sofas (Start, Reset, a shape switch) show a toast instead.
3. **Shape guard:** on an edited layout, switching shape asks "Switch to L left? This replaces your current layout." [Save first] [Switch] [Cancel]; Undo brings the old layout back. Every switch starts the new shape at its standard size (the room stays). Phase 5 upgrades the prompt to "kept as an option" (dropped with the options, 2026-11-11; a shape switch converts in place since Phase 3c).
4. **Top bar:** ‹ Projects; the project name (menu: Rename, Reset to the …, Start new…); Undo and Redo arrows; on the right the seat count as text, Share, **Save** (the one tan button, with a dot when there are unsaved changes) and Settings. "Start" left the bar. Phones: Redo and Settings hidden so the bar fits 390 px.
5. **Labels:** Width, Left side, Right side, Depth; the room's Room width and Room length; tabs **Size | Room | Pieces | Look** (the room's warnings and badge on Room).
6. **Seat count:** 28″ (snug 24″) by default; its control is in **Settings** with the build number.
7. **Leftovers:** no empty "No warnings" (the sofa's warnings show under "Check these" only when there are some); no "from pieces", "44″ square", "2″ wood top" (now "Wood top on a fabric base") or "along length / depth / height only".
8. **Grips only on the selected piece** (its two seams). **Dimensions: Overall | Detailed** over the plan (Overall = the outside sizes and depth callouts; Detailed = every piece), kept per device (`haven:dims`, Detailed by default). The sheets always print Detailed.
9. **Keyboard:** Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z, Esc deselects, Delete removes the selected piece (one undo step).
10. **Look:** **Fabric** and **Wood** sections with big named swatches; "Pillows in 3D" and "Plan style" in a **View** menu over the plan; the 3D cameras are **Overview** (the 3/4), **Front**, **Side** (Top and Iso stay internal); one background (#faf8f4) for the plan, the room floor and 3D.
- **Zoom:** interface text ≥ 14 px (section titles, warning chips, hints), a darker muted ink (#4f4a43), screen dimensions 14/15 px with heavier lines, piece outlines 1.4× on screen (print unchanged).
- **Entry budget:** 330 kB raw / 110 kB gzip (measured 323.2 / 107.9; Andre allows up to 115).

**Measured:** vitest `changes.test.ts` (the result line's words); e2e `phase3.mjs` (42 checks: top bar, name menu, labels, tabs, Settings, leftovers, no text under 14 px at 1440 × 900 and 1280 × 800, the result line staying and its Undo, Let sofa grow, the keyboard, the shape guard's three buttons, Undo and Save first, grips on the selected piece only, Overall kept after a reload, the View menu, Overview | Front | Side, one background in plan, room and 3D; screenshots at 1440, 1280, iPad and phone, each also at half scale). Existing e2e updated for the new menus (Start and Reset in the name menu, presets through the store, grips after a selection).

**Seat depth (Q54):** D − 8 (back frame depth) − 10 (the seat the leaning back cushion takes; 10 + 8 until 2026-11-18): 26″ / 22″ / 18″ at 44″ / 40″ / 36″. Hidden in Phase 3; **confirmed by Andre and shown again in Phase 3b.**

### UX Phase 3b: the quick notes (Andre's notes, 2026-11-08; built)
Andre's 16 notes after testing Phase 3, reviewed with him over six rounds of questions, then approved with five changes. **The order from here (one PR each, stop after each):** 1. Phase 3b (this). 2. Seat markers. 3. Phase 3c, keep my work. 4. Phase 5, options A | B | C and the hide-panel button. 5. The 3D person. 6. The look (link v7 since the seat markers took v6; waits on Andre's fabric list and logo). 7. Phase 4. 8. Phase 6. Later, only when Andre says: realistic rendering, lumbar pillows, drag-and-drop pillows, a spec sheet.

**How a call goes (drives the order):** Andre alone, sharing his laptop over Zoom; he picks a shape, then the sizes, talking the client through it; the room is a supporting view, not the start; the client gets the PDF, then the quote. What matters most on a call: 1. how many people fit (seat markers), 2. how it sits (the 3D person), 3. the look.

**As built (screen only, no link change):**
1. **No dark mode:** one light look, matching the PDF (a dark-mode computer gets it too).
2. **Look → Design** (the tab; its content is Fabric and Wood).
3. **Hold ± to keep going** on every ± (Width, sides, Depth, the room fields and distances, the wedge, arm width, seat width, the move pad): a 400 ms pause, then a repeat from 150 ms speeding up to 60 ms. **One undo step per hold** (the repeats commit inside the history's 800 ms coalescing window), and the result line describes the whole hold. A refused step ends the hold. `src/ui/Stepper.tsx`.
4. **The panel, one question per tab:**
   - **Size** (how much floor?): Width, Left side, Right side, Depth; the depth chips **36″ · 40″ · 44″ · Other** ("Other" is chosen for any other depth and puts the cursor in Depth); the **seat depth** under them; the corner wedge; the sofa's warnings.
   - **Room** (where does it go?): no "Add the room" step: blank **Room width** and **Room length** fields, and typing either creates the room (the other starts at the sofa plus 3 ft each side and 8 ft in front, rounded up to the foot). Then **Center · Back wall · Custom**, the four **distances to the walls** (Left, Right, Back, Front; each typed, the opposite one follows), the **move pad** ← → ↑ ↓ (1″ a tap, hold to keep going; the sofa stops at a wall), Fill the width, Remove and the room's warnings. Engine: `setRoomGap` takes any wall, new `nudgeRoom`.
   - **Pieces** (what is it made of?): Add a piece; **When pieces change: Other seats adjust | Sofa size changes** (Andre's wording; it covers adding, deleting and resizing a piece, and arm width); Tables; Arm width.
   - **Design:** Fabric, Wood.
   - Seat width stays in Settings until the seat markers phase.
5. **3D:** the cameras are **Overview, Top, Front, Side** (Top is back). **No snap-back:** the camera stays where it is released; a camera button (even the one already on) or a **double-click / double-tap** returns to the exact preset (the Q1 spring-back is retired). The **scale bar is gone** from the live 3D (Andre read it as a "4 ft" tag); Front and Side keep the height ticks; the PDF keeps its own graphic scale.
6. **One Pillows switch** (View menu) draws the throw pillows in the **plan** (top-down: a turned rounded square per pillow, a circle per ball, from the same anchors as the 3D) and in 3D; the **PDF follows it**. The plan's pillow geometry loads lazily (out of the entry chunk).
7. **Seat depth shown again:** sofa depth − 18 (the 8″ back frame and the 10″ the back cushion takes never change; only the seat in front of them does): 26″ / 22″ / 18″ at 44″ / 40″ / 36″. On the Size tab under the depth chips, in the view-only summary and in the PDF footer.
8. **Fix (a Phase 3 regression):** the top bar clipped its own menus (the project-name menu and Settings opened invisibly under the panel). The bar now clips sideways only (`overflow-x: clip`), so its menus drop down over the page; phones still never scroll sideways.
- **Entry budget:** unchanged, 330 kB raw / 110 kB gzip (measured 325.0 / 108.9).

**Measured:** vitest `Stepper.test.tsx` (tap, pause, repeat speed, one undo step, release and cancel stop, keyboard), `pillowShapes.test.ts` (one plan shape per 3D pillow, sizes, inside the sofa), `room.test.ts` (right and front distances, the move pad, stopping at a wall), `changes.test.ts` ("Sofa size changes", "Sofa moved 2″ right"); e2e `phase3b.mjs` (the top bar's menus on top at 1440 and 390, no dark mode, the tabs, depth chips and seat depth, Other, hold to repeat with one undo step and the result line, seat width hold, the Pieces tab, Design, pillows in the plan and the switch, Overview | Top | Front | Side, Top looks straight down, no scale bar, the camera stays, a double-click returns, no text under 14 px on every tab at 1440 and 1280, screenshots at half scale), `room.mjs` (no Add step, typed distances, Custom, the move pad and its hold), `ortho.mjs` (touch: the pinch and the orbit stay, a double-tap and the camera button return), `straight.mjs` (the PDF's seat depth).

**Decided for the next phases (Andre, 2026-11-08):**
- **Seat markers:** numbered circles (1, 2, 3…) on each seat in the plan and the 3D Top view, switched in the View menu; a wedge is always 1 seat. **One seat number everywhere:** the top bar always equals the markers (a test checks it) and the PDF prints the same. "Seats 7" (comfortable, 28″) by default; "Seats 8 · snug" with Snug on; a non-standard seat width says so, e.g. "Seats 9 · 21″ seats". Seat width moves next to the markers (a Seating section in the View menu).
- **Phase 3c, keep my work:** switching shape **converts in place, no prompt** (U → L drops a leg and that end gets an arm; L → U adds a mirror of the existing leg; Straight → L or U puts corners at the ends with standard legs; the result line says what changed, Undo brings it back); **Copy left to right** and **Copy right to left** on a U (a mirror copy, then each side edits on its own); seats even around a table stay even when a leg grows; a table **±** that grows from the middle.
- **Phase 5:** options **A | B | C** in a project; the PDF prints the **current option** with its letter; a hide-panel button.
- **The 3D person:** type the client's height (e.g. 5'7″); a plain, faceless, neutral-grey figure with proportions from standard body measurements scaled by height (knee height, thigh length, lower leg); **Lounge | Upright** (Upright adds a square back pillow). **Before that PR is done:** the Side view of a 5'7″ person at 44″ and at 36″ deep, with the numbers used, goes to Andre to check against a real person on a real Haven.
- **The look (link v7):** pillow colours **Colour 1, Colour 2** (with a "Same colour" switch) and **Ball**; per corner or arm end: None / 2 squares / 2 squares + ball; **Seats: Stitch line | No line** as a client choice that tables follow (saved in the project, the link and the sheet); Andre's fabric list (names, colours, a swatch photo each) and logo (SVG or a large PNG) in the top bar and on the PDF.
- **Not now:** realistic rendering, lumbar pillows, drag-and-drop pillows, a spec sheet, room walls in 3D, pinning the sofa to corners or dragging it in the room. Undo and Redo stay top left (next to the name, as in Canva, Google Docs and Office).

### Fixes before the seat markers (Andre, 2026-11-09; built)
Andre tested Phase 3b and asked for five fixes as one PR before the seat markers.
1. **Panel:** **Arm width** moved to Size, under Depth (it changes the footprint and the seats; a typed field with ½″ steps). **Tables: Wood top on fabric base | All wood** moved to Design (between Fabric and Wood; the line under it is gone). Pieces keeps Add a piece, When pieces change and anything about a table's size. **"Seats: Stitch line | No line"**, when built, goes in Design too.
2. **View menu rule:** every menu shows only options that do something in the current view. Plan style shows in the plan only; in 3D the View menu has Pillows only.
3. **Pillows in the plan** are the 3D pillow's own top-down outline: baked from Andre's Blender model by `scripts/pillow-outline.mjs` into `src/plan/pillowOutline.ts` (the node transform, `squareUp`, `fitToBox` 20 × 20 × 12, the 10° lean, then a convex hull), turned to each anchor's facing exactly as the 3D turns the model. From above a pillow is 20 × about 13″ (the model is 12″ thick; Andre chose "match the 3D", Q65). Drawn light: a 40 % tint of the pillow colour and a thin outline; they take no clicks. Each plan pillow's box matches its 3D mesh's box within 0.01″ (balls within 0.1″).
4. **Room tab:** "Sofa position: Center | Back wall | Custom", then two rows, **Side to side ← Left · Right →** and **Front to back ↑ Back · Front ↓**. The arrows move the sofa 1″ a click (hold to keep going, one Undo per hold); a number can be typed and the other one follows. Any arrow or typed gap makes it Custom. A sofa bigger than the room in a direction shows one line on that row ("Sofa is 12″ wider than the room"); the engine warning reads the same (`roomTooBig`) and the plan draws no negative gaps on that axis. "N″ past the left wall" stays for a sofa that fits but sits past a wall.
5. **Table placement** (`src/engine/tablePlace.ts`):
   - a table goes **between cushions** (at a seam), at an open end in the arm's place, or in the middle of a seat when both halves stay 23″ or more (Phase 3c fixes, Q72, Q73; this item first said "never cut into a seat");
   - **"Other seats adjust":** dropped between two seats, both shrink equally (`sharePair`), so the table sits centred: straight 120″ with 10″ arms + a table = 10 | 34 | 32 | 34 | 10 (14 | 30 | 32 | 30 | 14 with the default 14″ arms). Next to a corner, an open end or another table, the seat on the other side takes it, as before (the Standard U back stays 60 | 32 | 36 | 60);
   - **"Sofa size changes":** the seats keep their size and the sofa grows by the table;
   - a new table starts at **24″** (Andre, 2026-11-18; 32″ stepping down to 28 / 24 / 20 before); if that leaves a seat under 23″ it steps down to 20″, and the result line says why ("Added table 20″ (24″ would leave a seat under 23″)"); if neither fits: **"Not enough seat for a table here."** The tap menu's end "Table" steps down the same way. Saved layouts and links keep the widths they were saved with;
   - the tray's **Table tapped** (not dragged) goes straight to the most central seam where it fits (nearest the middle of the back run): "Table in the middle", pulled forward from Phase 6;
   - **moving** a table follows the same rules and keeps its width (Q66): spots that would leave a seat it shrinks under 23″ are not offered; a move within the same run is still a pure reorder;
   - unchanged: the table's 18″ height, the backrest stopping at the table, decoding (old links and saved layouts load exactly as they were; only new edits use the rule).
- **Entry budget:** 330 kB raw / 110 kB gzip (measured 327.6 / 109.7).

**Measured:** vitest `tablePlace.test.ts` (Andre's straight 10 | 34 | 32 | 34 | 10, 14″ arms, lock off grows by 32, corner and open-end seams, step-down to 28 and 24, the refusal, tray targets, "Table in the middle", moves keep their width, the Standard U and its link unchanged), updated `tables.test.ts`, `tableBalance.test.ts`, `hitTest.test.ts`, `changes.test.ts`, `room.test.ts` (bigger than the room), `pillowShapes.test.ts` (the baked outline, one shape per pillow, turned not stretched); e2e `fixes2.mjs` (the View menu in Plan and 3D, every plan pillow against its 3D mesh, the Room rows, arrows, typed gaps, one Undo per hold, Center; Table tapped on Andre's straight, the result line, Undo, a sofa with no room refused cleanly), updated `h4.mjs`, `straight.mjs`, `room.mjs`, `h2.mjs`, `phase3b.mjs`.

### Seat markers: one seat number everywhere (Andre, 2026-11-09; built)
Andre's answers: Snug travels **with the layout** (the project, the share link and the PDF say "Seats 8 · snug"); markers are **off when a layout opens** and the PDF plan shows them when they're on (like Pillows).
- **One number everywhere:** "Seats 7" (comfortable, 28″ seats), "Seats 8 · snug" (24″), or "Seats 9 · 21″ seats" when the width in use isn't the standard one (`seatsLabel`, `src/engine/seating.ts`). The range ("Seats 7–8") is gone. `buildLayout` gives `seats.count` and `seats.label` from the layout's mode; the top bar, the plan, the markers, the view-only summary, the result line ("Seats 7 → 8 · snug") and the PDF footer all read it.
- **Markers** (`src/engine/seatMarkers.ts`): one numbered circle per seat the count gives. Each straight stretch of cushion (broken by a table, a gap, an arm or a corner, exactly as the count) gets floor(length / width) markers, spread evenly, across the middle of the seat; each corner wedge is one seat at the middle of its seat area. Numbered round the sofa from its left end (the left leg from its open end, the left corner, the back left to right, the right corner, the right leg); a T numbers on from its first half. A property test checks that the markers always equal the count (comfortable and snug, every shape, depth, width and table layout).
- **Where:** the plan (ink circles, 26 px with a 14 px bold number, no clicks; loaded on first use), the 3D Top view (the same circles over the seats; not in the other views), and the PDF plan when on (7 pt circles, 8 pt numbers).
- **The View menu's Seating section:** Seat markers (in the plan and 3D Top, where they draw), **Snug (24″ seats)** (a layout edit, one undo step), and the seat width (moved from Settings; hold ± to repeat). Settings keeps the build only.
- **Link v6:** Snug is a last token `N`, written only when on, so every older link stays byte for byte; an `N` in an older version is damaged; the one-sofa decoder calls a snug link newer. Golden v6 links: `6UW188L132R132D44_bt32s36_la72_ra72_N.m1`, `6iW120L44R44D44_ba60Sa60E_Mw200d150_N.pt`. **"The look" becomes link v7.**
- **Entry budget:** 330 kB raw / 110 kB gzip (measured 328.3 / 109.9: the marker placement and the Seating section load on demand).

**Measured:** vitest `seats.test.ts` (labels, setSnug, the v6 round trip for a U, a straight, a room and a T, the v6 goldens, version checks, markers = count for every generated layout and a T, the Standard U's order, a straight's spacing and a table breaking a stretch) and the updated label / version tests; e2e `seats.mjs` (off by default, 7 markers numbered 1–7 = "Seats 7", Snug "Seats 8 · snug" with 8 markers and a v6 link, Undo, 21″ seats "Seats 10 · 21″ seats", 3D Top = the top bar, none in Overview, a fresh browser opening the snug link, the PDF footer and its 8 markers, no text under 14 px), updated `h2.mjs`, `phase3.mjs`, `phase3b.mjs`.

### UX Phase 3c: keep my work (Andre, 2026-11-09; built)
Andre's answers: **"the seats stay"** when the shape changes (Q69), and the table ± goes in the **Pieces tab and the table's menu** (Q70).
- **Switching shape converts the sofa in place, no prompt** (`setShape`, `src/engine/shape.ts`; `setLayoutShape`, `src/engine/shapeLayout.ts`). Every seat and table keeps its size; the width changes by the corner. Standard U 188″ → L left 142″ (the 36″ back seat takes the arm); Straight 120″ → U 212″ (its two seats become the back, corners and standard 132″ legs added). Switching back gives the same sofa (the same link).
  - A back end that **loses** its corner gets an arm: an armless seat there becomes one-arm, cushion kept. A table there stays as the table end cap; a seat that already has its one arm (an L's one-seat back, a long seat split in two) keeps it, so that end stays open (an L → Straight gives a one-arm straight sofa).
  - A back end that **gains** a corner loses the arms facing it (cushion kept); a table there stays beside the corner.
  - **Legs:** U → L keeps one leg; L → U adds a copy of the existing leg (a mirror, same side length); Straight → L or U adds standard 132″ legs; to Straight drops them. L left ↔ L right mirrors the whole sofa.
  - Loose pieces move with the back seats; the room and Snug stay; a placed (Custom) room moves with the seats so they stay where they were in it. One undo step; the result line reads "U → L left · Width 188″ → 142″ · Seats 7 → 4"; Reset then returns to that shape's standard sofa. An opened T still starts fresh (asking first when edited).
- **Mirror sides** (Andre's fixes after testing, Q71; it replaced the first build's "Copy left to right | Copy right to left" buttons): one switch on the Size tab, right under Left side / Right side, on a U. While it is on, every change to one side (its length, a seat, a table, a drag) is made to the other side too, in the same undo step (`mirrorSides`, `src/engine/sides.ts`, applied by the store's commit and gesture drafts). Switched on with different sides, the left is copied to the right ("Left side copied to the right · Right side 120″ → 132″"). Off until switched on; off again when another layout opens; not in the link. The result line says a change once: "Sides 132″ → 140″ · Seat 58″ → 66″ (both sides)".
- **Tables at an end and in the middle** (Andre's fixes, Q72, Q73): a table at the open end of a side or a straight sofa **takes the arm's place** (seat | table; the first build could also give seat | arm | table, which looked like a bug). A table may go **in the middle of a seat** when both halves stay 23″ or more (a 164″ side's 90″ seat: 29 | 32 | 29; a Standard 132″ side is too short). Both the tray (tap, pins, drag) and a dragged table follow these spots; old layouts with arm + table still open as they were.
- **Seats even around a table stay even** when a side, the width, the depth or the corner changes (as the arm width already did): the side change used to go to the open-end seat (19 | 19 + 10 gave 19 | 29; now 24 | 24). An uneven pair stays as it was.
- **The table ±** (`resizeTable`, `src/engine/tableSize.ts`): 1″ a tap, hold to keep going (one undo step per hold), or typed. It grows from the middle: each seat beside it gives half. A table at an end takes from its one seat; with "Sofa size changes" the sofa grows and the seats stay. 16–40″, and the + stops when a seat beside it would go under 23″ ("The seats beside it can't go under 23″"); narrowing always works. In the **Pieces tab's Tables section** (one row per table: "Back table", "Left side table", numbered when a run has two; its width ± and "Seats 30″ | 30″") and in the **table's tap menu** (the 20–40 chips are gone).
- **No link change** (link v6 stays): a converted sofa is an ordinary layout.
- **Entry budget:** 330 kB raw / **111 kB gzip** (main was already at 109.9; measured 329.0 / 110.2). The 3c ops are kept out of the engine index and load with the UI that uses them (`src/ui/keepActions.ts`, `CopySides`, `TableWidth`).

**Measured:** vitest `shapeConvert.test.ts` (Andre's examples; all 12 switches between the standard sofas keep the back's seats and tables and switch back to the same sofa; many sofas × every shape valid; L → U copies the leg; loose pieces, room, Snug; a T refused), `keepWork.test.ts` (copy both ways with fresh ids and table joins, independent after; Mirror sides: either side's change copied, ids kept, a table on both sides, other shapes untouched; even pairs through the side, width and corner; the ± from the middle, 16–40, the 23″ stop, lock off, an end table), updated `shapesLock.test.ts` (E19, G2, E26), `straight.test.ts`, `changes.test.ts`; e2e `keep.mjs` (no prompt, the result line, one Undo, U → L left → U and U → L right → U give the same link, L right → L left mirrors, Straight → U → Straight, Mirror sides off by default, on copies the left, Left side 140 makes both 140 with "Sides 132″ → 140″", a table on both sides, off again on reload; a table dropped at either end takes the arm's place with the size kept; a table dropped on a 90″ seat's middle gives 29 | 32 | 29; the Tables ± with a hold as one undo step, even seats after Right side +10, no text under 14 px, screenshots), updated `phase3.mjs` (the guard only on a T), `phase3b.mjs` (the Tables heading), `h4.mjs` (the menu ±: + refused under 23″, − from the middle, Even seats).

**Round 2 (Andre, 2026-11-09, after testing the fixes; built):**
- **The room plan has no lines across the floor** (Q74): with a room, the sofa's own dimensions (chains, overalls, the D callout) sit outside the walls and their extension lines start at the wall, not at the sofa (`Group.extFromFrame`, set by `withRoom`, `src/plan/roomDims.ts`; `src/plan/dimLayout.ts`). Inside the room only the four sofa-to-wall gaps are drawn. The PDF follows.
- **Inside the U** (Q75): what clients ask, the clear width between the two sides (W − 2D) and the depth from the back seat's front to the end of the shorter side (min(L, R) − D). Two plain dimension lines in the opening on the plan (always, Overall and Detailed; `src/plan/insideDims.ts`), a line on the Size tab ("Inside the U 100″ wide × 129″ deep") and the PDF footer ("Inside 100″ × 129″").
- **A seat of 23″ or more seats one** (Q76): a stretch narrower than the seat width (28″, or 24″ snug) but at least 23″ counts as one person and gets a marker (`seatsIn`, `src/engine/seating.ts`; the markers repeat it). The seats either side of a table no longer vanish from the count: 152″ sides with a table in the middle (23 | 32 | 23) read Seats 7, not 3. Two engine tests changed with it (T4 and E21: a 26″ leg seat now counts 1).
- **No tables touching**: a new or moved table is never offered a spot right next to another table (`noNewTouch`, `src/engine/tablePlace.ts`); old layouts that have touching tables still open as they were.
- **Mirror sides result line**: with both sides alike before and after, the left side's changes are said once with "(both sides)" (the right side's copy can carry new ids and read as removed and added pieces).
- **Wording**: the tap menu's end section reads "End of this side", "End of the back", or "This end" on a straight sofa (it said "End of this run").
- **Against a wall is not a walkway**: under 6″ from a side or front wall (`AGAINST_WALL`, `src/engine/roomFit.ts`) gives no walkway warning and is not drawn amber; 6–29″ warns as before.
- **Entry budget:** 332 kB raw / 111 kB gzip (measured 330.8 / 110.8; the seat-marker rule is repeated in `seatMarkers.ts` so that file stays out of the entry chunk).


### UX Phase 5 (reduced): Hide panel (Andre, 2026-11-11; built)
Andre dropped the options A | B | C: "the goal is to close the client on the call and pick the main config, not make other options" (Q62). What is left of Phase 5 is the hide-panel button.
- **Hide panel | Show panel** at the right end of the bar over the plan / 3D (`src/ui/ViewBar.tsx`). Hidden, the side panel is gone and the plan or 3D takes the whole screen under the top bar (`haven-main--full`, `src/index.css`). The top bar (Save, Share, Undo, the seat count) and the view bar stay. A tap on a piece still opens its menu. On a narrow screen (iPad portrait, phone) the plan takes the full height.
- **Remembered on this device** (`ui.panelHidden`, `readPanelHidden` / `writePanelHidden` in `src/state/prefs.ts`, key `haven:panel`), never in links or projects. `?view` has no toggle (it keeps its summary).
- The plan re-fits to the bigger box (its ResizeObserver); the 3D canvas follows after a short settle and keeps the sofa framed.
- **Entry budget:** 332 kB raw / 112 kB gzip (measured 331.4 / 111.1).

**Measured:** vitest `storage.test.ts` (the pref, shown by default, storage throwing reads as shown); e2e `panel.mjs` (at 1440 and 1280: shown by default, hidden gives the full width, labels in view and not overlapping, no text under 14 px, a tap opens the menu, a reload keeps it hidden, Show panel restores the same width; a 300″ U draws bigger; 3D widens to 1440; portrait gets the full height; `?view` has no toggle).

### The side drawing and the person (Andre, 2026-11-11; built)
Next after Phase 5: show a client "how it sits". Andre's decisions (Q63, Q78–Q80):
- **Side is a drawing, not a 3D picture.** The Side button in 3D shows a clean cut through a seat with its measurements, in the style of the sketch Andre sent (rounded shapes, the back darker, the back pillow lighter, heavy dimension lines). The 3D side render is gone from the screen and the PDF: on a U it hid the seat behind the near side.
- **The Haven's real numbers** (Andre's list; the sketch's 16.5″ / 9″ / 6.5″ were only an example): **1″ leg**, **18″ seat height**, **23″ arm**, **27″ back**, 14″ arm width; back pillows to **31″** (4″ above the back), "5″ at the stitching, fills to 8″".
- **A tight seat:** one upholstered piece 17″ tall (1″–18″) with its **stitch line at the exact middle, 9½″** from the floor. `DEFAULT_DIMS.deckHeight` 10 → **9.5** and `cushionCrown` / `cushionEdge` 8 → 8.5 (`src/engine/defaults.ts`), so the 3D seam, the Front elevation and the drawing agree. Links: `deckHeight` is key `k`, written only when it differs from the default, so every existing link re-encodes byte for byte and simply draws the seam ½″ lower.
- **What the drawing says:** `USABLE SEAT` = depth − 18″ (the 8″ back and the 10″ the back pillow takes, Andre 2026-11-18: 26″ at 44″ deep, 22″ at 40″, 18″ at 36″); along the bottom 8″ | (D − 8)″ seat and D″ TOTAL DEPTH; on the left 23″ arm, 27″ back, 31″ back pillows; on the right 17″ seat, 1″ leg, **18″ seat height**; the arm beyond the seat as a dashed outline; the back pillow's note.
- **Code:** `src/ortho/sideSection.ts` (pure geometry: t = inches from the sofa's back, z = height), `src/ortho/SideSection.tsx` (the SVG, in display units with `fs` as the text size: 14 px on screen, 7 pt on paper; no three import). On screen `src/three/ThreeView.tsx` lays it over the 3D box when the preset is `side` (the canvas stays mounted underneath, so the other views are instant). Narrow boxes (an upright iPad, a phone, a sheet cell) turn the right-hand heights along their lines; the smallest (under 40 × the text size) keep only the main measurements. `src/three/Overlay.tsx`: the height ticks stay for Front only.
- **The person** (off by default): **View menu → Person, in 3D** (`src/ui/PersonSection.tsx`, lazy): Show person, **Lounge | Upright**, **Height** − 5'9″ + (hold to repeat; typed feet and inches like `6'2` or inches; 4'6″–6'8″). The height and pose are remembered on this device (`haven:person`, `src/state/prefs.ts`); the person is never in links or projects and is not an undo step.
  - **Numbers** (`src/ortho/person.ts`, pure): the average US man, **5'9″ (69″)**, with body sizes as ratios of height from the standard anthropometric tables: sitting height 0.52 (36″ at 5'9″), shoulder height sitting 0.34 (23½″), seat back to behind the knee 0.285 (19¾″), seat back to the front of the knee 0.345 (24″), floor to behind the knee 0.248 (17″), foot 0.152 (10½″), head 0.13 (9″).
  - **How people sit (round 2, Andre's showroom photos at 5'10″, 2026-11-11):** the hips slide forward until the back of the knee is 1″ inside the front edge, and the **feet are always flat on the floor** (both poses, every depth and height). The depth shows as how far the back reclines: the recline is solved so the back rests on what is behind it (sinking 1″ into it), 6°–50°.
  - **Lounge:** the back rests on the back pillow. At 5'10″: about 8° at 36″ deep, 22° at 40″, **37° at 44″** (the photo shows about 40°). The back curves as it reclines (`spine`, bowed toward the sofa's back, the same length however it bows); the hand rests on the seat beside the hip.
  - **Upright (With the extra back pillow; Andre, 2026-11-18):** the sofa's own 6″ karate-chop pillow stands on the seat behind his spine as the sofa's do (10°), its back resting on the cushion; his back, 3–8° from vertical (about 5°), presses about 1″ into it, leaving about 19–20″ of seat in front of the pillow. The shins stand straight down, the feet 1″ ahead of the knees; at 5'10″ on 44″ the knees end just past the front edge (never inside it). The upper arms hang by the ribs, the elbows bent, the forearms along the thighs, the hands near the knees. Where the pillow would push the knees more than 6″ past the edge (36″ deep), there's no room for it. The 3D body has a square shoulder line, shoulder caps, tapered upper arms and a neck slimmer than the head (3.8″).
  - On a seat shorter than the thigh the buttock presses 2″ into the back pillow's soft bottom and the knees go past the edge; a short person whose lower leg does not reach the floor perches forward until the thigh, sloping down over the rounded front edge, puts the feet flat (and sits up on their own when the back pillow is out of reach).
  - **The figure** is a stick person like Andre's reference: round head, neck, a slim body (7% of the height across), thin arms and legs, one charcoal colour with a dark outline.
  - **In the drawing:** the figure in profile in front of the sofa shapes, the body drawn along the curved spine; the usable-seat measurement moves inside the seat. **In 3D** (Overview, Top, Front): `src/three/Person.tsx`, the body a tube along the same spine, capsules for the limbs, a sphere head, from the same joints, at the middle of the back run's widest seat (`src/ortho/personSeat.ts`), facing out; the figure joins the camera fit so the head is never cut off.
- **PDF:** the sheet's Side cell is the same drawing as vector text and lines, labelled "SIDE VIEW · cut through a seat", **without the person**; `src/export/pdf.ts` renders no 3D image for it.
- **Entry budget:** unchanged, 332 kB raw / 112 kB gzip (measured 331.9 / 111.3): the drawing loads with the 3D view and the export, the Person section is lazy, and the entry chunk carries only the height limits (`src/ortho/personLimits.ts`).

**Measured:** vitest `sideSection.test.ts` (the heights, the stitch line at the middle, usable seat at 44 / 40 / 36), `person.test.ts` (the numbers at 69″, scaling, feet on the floor at every height 4'6″–6'8″, depth and pose, knees at the edge, Lounge reclining more on a deeper sofa and 35°–40° at 5'10″ on 44″, the Upright pillow and its straight back, the curved spine's length, heights typed and shown), `personSeat.test.ts`; e2e `side.mjs` (at 1440, 1280, iPad landscape and portrait: Side is the drawing with every measurement, no labels overlapping or clipped, nothing under 14 px, the drawing covers the 3D box; 36″ deep says 18″; a phone shows the main measurements; the person is off by default, sits in the drawing and as 13 parts in 3D at the middle of the back seat, inside the frame in Overview, Front and Top; Height + and typed heights; Lounge | Upright; a reload keeps the height and pose; the PDF has the drawing's text, no rendered image and no person). **UNVERIFIED on a real iPad.**

### H7: Cloud saves + tracker hand-off (optional, later; Andre decides, do not start until told)
The configurator is complete without H7. Options, in order of cost:
- **(a) Stay local (default).** Layouts live on each device; share links and PDFs move them between devices and people. Nothing to build.
- **(b) Own small backend for cross-device saves.** A Supabase project (or similar) belonging to this app only, with a `layouts` table (codec string, name, timestamps, soft delete) and a login. Brings back the costs H1–H6 avoided: auth, uptime, a free-tier pause risk, an offline-save queue. Plan it as its own milestone with its own migration and review when chosen.
- **(c) Hand off to the production tracker by file.** Export the shop-sheet PDF (H6) and upload it to the tracker item by hand as its shop drawing. No code in either repo.

No cross-repo code coupling in any option: no shared packages, no shared database, no deep links that assume the other app's routes.

### H8: Blender round-trip (later; do not start until Andre says so)
`config.json` export (orthographic and perspective cameras, §9) + a Blender Python script (§10). Andre defines "real models" first.

---

## 11. Test plan

**Fixture.** Every test starts from an explicit fixture: Standard U = W188 L132 R132 D44, C auto (60), A14, B10, lock on, seatWidth 28, snug 24.

**Invariant.** `valid(config)` runs on every config any test produces (§12 test 9):
- each run (gaps included) sums to its available space;
- no seat or table is over 108 (gaps may be longer);
- every length is > 0 and on the 0.5 grid; D and C are whole inches;
- every seat cushion is ≥ 6; the G11 arm invariant holds;
- no build errors;
- a JSON round trip is lossless;
- the input is deep-frozen (purity).

**§12 tests** (assertions extended with the unasserted numbers, verified on engine-A 2026-09-24). They are written against the Standard U as it was through 2026-11-18, with its 32″ table (`testing.ts` `U()` = `standardU({ table: 32 })`); the 24″ standard has its own tests:

| Test | Assertions |
|---|---|
| T1 | Back [wedge 60][table 32][armless 36][wedge 60] = 188; legs one-arm 72 (58 + 14), LAF/RAF; seat depth 26 (to the back cushions, H5b; 34 before); opening 100 × 88; "Seats 7"; no warnings; exact wedge polygons (0,0)(60,0)(60,44)(44,60)(0,60) and mirror |
| T2 | D = 36: C 52 (auto); back [32][52]; legs 80 (66 + 14); seat depth 18 (26 before H5b); W/L/R 188/132/132; opening 116 × 96; "Seats 7–8" |
| T3a | `moveTable(→ left, replaceArm)`: left [armless 40][table 32], end cap `table`; back [armless 68]; "Seats 7" |
| T3b | `moveTable(→ left, split)`: left [armless 13][table 32][one-arm 27 = 13 + 14]; back [68]; `seatNarrow` on both 13″ cushions; "Seats 6"; export not blocked |
| T4 | `standardL('right', {W120, R100})` with D 44: back one-arm 60 (46 + 14) arm at start, LAF; leg one-arm 40 (26 + 14); opening null; "Seats 2–3" |
| T5 | W = 300: back [table 32][74][74] (one split group); legs 72; "Seats 11–12" |
| T6 | `setWedge(55)`: legs 77 (63 + 14); back [32][46]; W/L/R unchanged; face 15.6; "Seats 7" |
| T7 | `setEndCap(right, open)`: right [armless 72]; "Seats 7–8" |
| T8 | `blankConfig('U')` (D 44, C 60): gaps 68 / 72 / 72, no arms, `exportBlocked` true, "Seats 2" |
| T9 | The invariant above, on every config in T1–T8 and every edge test, plus `blankConfig('U', {W: 300})` (one 180″ back gap) |

**Edge tests (H1):**

| # | Name | Asserts |
|---|---|---|
| E1 | `lockOff_tableReplacesArm_growsLegBy18` | lock off, `moveTable(back table → left, replaceArm)`: W 156, L 150 (G5); lock-off `setEndCap(left, 'table')` instead: W 188, L 150 |
| E2 | `lLeft_mirrorsTest4` | x → W − x, LAF ↔ RAF |
| E3 | `W140_refusedWithMin158` | `rejected.code = 'infeasible'`, `min.W = 158`, config unchanged |
| E4 | `splitRemainder_W300_5` | back [32][74.5][74] |
| E5 | `tableSplitOddRemainder` | L = 132.5, split the left leg: [13.5][32][27 = 13 + 14] |
| E6 | `tableRoundTrip_restoresStandardU` | 3b, then back to back seam 0, equals the Standard U lengths (G1) |
| E6b | `tableRoundTrip_afterCodec` | 3b, encode/decode, then back to back seam 0, equals the Standard U lengths (`j` marker) |
| E6c | `sameRunMove_mergesHalves` | 3b, then `moveTable` to the left leg's end seam: left [one-arm 40 (26 + 14)][table 32] (G1 merge before placing) |
| E7 | `splitGroup_remerges` | W 300 → 188 gives armless 36 with the original id |
| E8 | `oneArmAutoSplit_equalFootprint` | L = 260: left [armless 100][one-arm 100 (86 + 14)] (G9) |
| E9 | `manualC_sticksAndClamps` | C 74 at D 44, then D 36 gives C 66 (stored); back to D 44 keeps 66; reset at D 36 gives 52 |
| E9c | `D_wholeInch` | typed D 40.5 is stored as 41, auto C 57 |
| E10 | `squareCorner_noFaceWarning` | C = D gives no warning; C = D + 5 warns (face 7.1) |
| E11 | `wedgeSlider_clampsToFeasible` | W 160 Standard U, `setWedge(74)` gives C 61 (back armless 6), not refused (G3) |
| E12 | `blank_fillUnblocksExport` | filling every gap reproduces the Standard U lengths, `exportBlocked` false |
| E13 | `lockOff_seamDrag_keepsTotals_relockFreezes` | lock off, `dragSeam(back, table\|armless, +6)` gives [table 38][armless 30], W 188; `addPiece(armless 20, back end seam)` gives W 208; `setLock(on)` keeps 208; the next piece op leaves W 208 |
| E14 | `coffeeClearance_standardU` | centred 48: back 20, left 26, right 26, backLeft = backRight 21.2, min 20, no warning; moved 8″ back → warns (G7) |
| E15 | `reorderOneArm_refused` | `notAllowed` (G11) |
| E16 | `codec_roundTrip_goldenLinks` | 9 fixtures + 400 random sequences give a config equal after id normalisation (incl. `joinedBy`, `snugWidth`, all `dims`, fabric, finish) and every piece bbox; golden strings frozen at the end of H1 |
| E17 | `property_4000RandomOps` | invariants; with the lock on, piece ops (not `setMeasurements`/`setWedge`/`setShape`) never move W/L/R; refused ⇒ same reference |
| E18 | `standardL_default` | 132 × 132: back one-arm 72, leg one-arm 72, no table |
| E19 | `setShape_UtoLRight_keepsBack` | back [table 32][armless 36], end cap `table`, W 128 (Phase 3c: the seats stay; was [table 32][armless 96]) |
| E20a | `worldHandedness` (H1) | pure `planToWorld(x, y, h) = (x − cx, h, y − cy)`; the back-left wedge diagonal maps to the inner corner (+X, +Z quadrant from the corner) |
| E20b | `topPresetOrientation` (H3, with V1) | via `ortho/screenBasis.ts`, Top at azimuth 0 puts the back at the top of the screen |
| E21 | `tableOutsideArm_lockOn` | back table → left end seam: left [one-arm 40 (26 + 14)][table 32], end cap `armTable`; back [armless 68] |
| E22 | `twoTables` | add a 24″ table at right seam 0: right [table 24][one-arm 48 (34 + 14)]; sums exact; "Seats 6" |
| E23 | `lockOff_splitGrowsRun` | lock off, 3b: left [armless 29][table 32][one-arm 43 (29 + 14)], W 156, L 164; moving it back to back seam 0 restores W 188 / L 132 (G1) |
| E24 | `blank_lockOff_takesGapsFirst` | lock off, Blank U, table at back seam 0: back [table 32][gap 36], W 188 |
| E25 | `armInvariant_refusals` | from 3b: reorder armless 13 to index 2 → `notAllowed`; from E21, add armless after the `armTable` end → `notAllowed`; add one-arm at back seam 1 → `notAllowed` (G11) |
| E26 | `setShape_roundTrips` | L-right → U → L-right equals the original; L-right → L-left → L-right is the identity (G2) |
| E27 | `cushionFloor` | resize the back armless to 3 → `noRoom`; `standardU({L: 79})` gives left [armless 19] (no arm) |
| E28 | `coffeeDefault_noOverlap` | default coffee-table position has no `coffeeOverlap` for U, L-left, L-right |
| E29 | `resetWedge_infeasible` | W 160, `setWedge(44)`, W 128, then `resetWedge` → `infeasible`, `min.W` 158 |
| E30 | `lockOff_deleteLastLegPiece_refused` + `replaceArm_onTableEnd_refused` | both `notAllowed` |

**View-level checks:**

| Id | When | Check |
|---|---|---|
| V1 | H3, vitest | Ortho ↔ SVG parity: build `OrthographicCamera` exactly as R3F does (±w/2, ±h/2), run the production `fitOrtho`/`setTopAt`, project every footprint vertex at 0″ and 27″ for T1/T2/T4/T5 at 3 viewports; \|Δ\| < 0.01 px |
| V2 | H3, Playwright | Silhouette render pinned to S vs the rasterised PlanView SVG: IoU ≥ 0.999, mean edge offset ≤ 0.25 px |
| V3 | H3 | Every preset's projected silhouette (T1, T2, T4, T5, T8) lies inside the canvas minus padding at 1180×820, 820×1180, 390×844; Front/Side exempt at 390 |
| V4 | Every PR from H0b | Bundle split: `check:bundle` exit 0; `dist/index.html` has no modulepreload of the three or jspdf chunks; lazy 3D chunk ≤ 300 kB gzip; entry JS (sum of files referenced by `dist/index.html`) within the §3 budget |
| V5 | H2–H4, CDP touch at DPR 2 | Pinch on the canvas leaves `visualViewport.scale` = 1; seam drag = 1 undo step; touchCancel = no trace; table drag gives 3b; tap selects |
| V6 | H3 | 0 frames rendered in 2 s idle |
| V7 | H6 | PDF scale at 3/8″ = 1′-0″: shop-sheet wedge labels 288.00 pt apart, overall 188″ = 423.00 pt, 4′ bar = 108.00 pt, client front elevation aligned within 0.5 pt with a 60.75 pt back; fonts are Helvetica (no Times fallback) |
| V8 | H0b (install only), then every milestone from H2 | Real iPad pass by Andre on the Vercel preview, installed to the home screen |
| V9 | H3, Playwright + vitest on `ortho/` | After each preset settles: Front polar 90° / azimuth 0°, Side azimuth ±90°, Iso 45° / 35.264° (to 1e-6 rad). Front at the fit zoom: floor-to-back-top 27 × zoom ± 1 px, arm 23 × zoom, seat cushion 16 × zoom at its ends and 18 × zoom mid-span. Iso: an axis-aligned 188″ edge measures 0.8165 × 188 × zoom ± 1 px |

---

## 12. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Nothing has run on a real iPad (touch, frame rate, share sheet, orientation) | Install check in H0b; V8 at the end of every milestone from H2; H3 includes the first frame-rate check; `regress` + dpr [1, 2] fallback |
| three.js or jsPDF leaks into the entry chunk and slows first paint on the iPad | Lint rule + `check:bundle` markers and entry budget (the prototype check caught a deliberate 1,851 kB leak) + three-free `ortho/presets.ts`; no vendor `manualChunks` |
| Path-dependent layouts confuse clients | G1 merge-back; undo; Reset; Start menu |
| Refusals feel broken | G6 reasons with a minimum; the slider clamps (G3) |
| No network in a client's home | Precache service worker from H2 (all chunks, from H5 the models); idle 3D warm-up for first visits; hash + localStorage draft survive reloads; `.glb` without Draco; no CDN HDRIs; H2/H3/H5/H6 each have an offline done-when item |
| A stale service worker serves an old build | `registerType: 'prompt'` update chip; the build hash on the About line; never auto-reload mid-meeting |
| Layouts are stuck on one device, or evicted | Every saved layout has a share link (cross-device path); `navigator.storage.persist()`; H7 option (b) if Andre needs real sync. **UNVERIFIED:** iOS eviction of an unopened home-screen app's storage |
| Safari and the installed app have separate storage | Stated in the Saved-layouts UI ("Saved on this device"); share links bridge them |
| Craft defaults are wrong (back vs table, cushions, legs, pillows) | All of them are data in `profiles.ts`/`HavenDims`; Q9, Q10, Q12–Q14 answered or accepted before H3 (H3 prerequisite), Q15 before H5; Front/Side screenshots shown for sign-off |
| Engine rule changes break old share links and saved layouts | Stored lengths plus codec versioning with golden links; decoders and migrations per version; saved layouts are codec strings, so they migrate the same way |
| R3F peer range (React < 19.4) blocks React upgrades | Pin React 19.2.x; watch R3F releases; note in CLAUDE.md |
| drei/three quirks (ContactShadows origin, Outlines prop naming, Bounds + CameraControls, fitToBox, `useGLTF` Draco URL, no `requestIdleCallback` on iOS) | Documented in §7; the H3 kickoff (§14c) links it |
| PDF on iOS: downloads unreliable in standalone mode | Two-tap `navigator.share({files})`; laptop `save()` |
| Scope creep toward an ERP or a second tracker (accounts, orders, pricing, a database) | No backend in H1–H6; H7 is optional and owner-decided; piece list lives only inside the PDF; `priceFor` stub not rendered |
| Scratch prototypes are lost with the planning session | Done: H0 archived the plan, spec and prototype sources in `docs/`; §5 alone is enough to rebuild the engine |

---

## 13. Open questions for Andre

Answer in a word. **Q1 is answered (camera, spring-back orbit), and Q9, Q10, Q12–Q14 defaults are accepted (2026-09-25), so H3 is unblocked.** Every other default applies if there is no answer, except that Q9, Q10, Q12–Q14 must be answered or explicitly accepted before H3 (they show at true scale in the elevations). Numbering is stable: questions that no longer apply are kept and marked.

| # | Question | Default |
|---|---|---|
| **Q1** | "Orthographic" means the 3D camera (flat, to-scale views you can still orbit), or a drafting sheet (plan + front + side laid out together)? *camera / drafting / both* | **Answered 2026-09-25: camera**, with a **spring-back orbit**: you can orbit and move around, and on release the view springs back to its preset (the default is the top-right 3/4 view). See §7.1. H3 (not H3-alt). **The spring-back was retired in Phase 3b (Q58).** |
| Q2 | Where does it live? | **Answered 2026-09-25:** standalone app, own GitHub repo, own Vercel project, own Claude Code environment (§3) |
| Q3 | Haven before or after the other app's order-intake work? | **Not applicable** (separate repo; no shared milestone sequence) |
| Q4 | Keep a perspective "photo" toggle in 3D as well? *yes / no* | no |
| Q5 | Standard L: *(a)* 132 × 132, no table, arm on the back (matches spec test 4) or *(b)* the Standard U minus one leg (188 × 132, table at the open end)? | a |
| Q6 | When a long run splits, equal frames or equal seat cushions? *frames / cushions* | frames (§7 literal) |
| Q7 | Arm side named as you face the piece (LAF/RAF)? *yes / no* | yes |
| Q8 | "Opening under 60″" warns if either width or depth is under 60? *yes / no* | yes |
| Q9 | Table top flush with the arm at 23″ (§14)? *yes / or give height* | **Default accepted 2026-09-25:** yes. **Changed 2026-09-27 (Andre, H5b):** flush with the **seat** at 18″ |
| Q10 | Back = 4″ frame + 6″ cushion (§14)? *yes / or give split* | **Default accepted 2026-09-25:** yes. **Changed 2026-09-27 (Andre, H5b):** a **10″ frame** 27″ tall, and **loose 8″ back cushions** standing on the seat in front of it, tops at 31″; seat depth measured to the cushions (D − 18), warning under 16. **Measured 2026-11-18 (Andre, showroom Haven):** an **8″ frame**; the cushion, 5″ at the seam and 8″ at the belly, leans back onto the frame's top edge (about 15°) and **takes 10″** of seat; D − 18 unchanged. A throw pillow then takes 8–9″, leaving about 18″ in front of it (not shown in the app) |
| Q11 | Ottoman: free size (starts 36 × 36) and listed on the shop sheet? *yes / no* | yes |
| Q12 | Back and back cushion stop at each table and at the arm? *yes / no* | **Default accepted 2026-09-25:** yes |
| Q13 | One seat cushion and one back cushion per piece? *yes / or give max cushion width* | **Default accepted 2026-09-25:** yes. **Changed 2026-09-27 (Andre, H5b):** the seat is **tight** (one upholstered block per piece, a seam in the middle, no separate cushion); loose back cushions one per ~36″ of seat, split evenly, two per wedge |
| Q14 | Legs 1.5″ round, 3″ in from each corner? *yes / or give spec* | **Default accepted 2026-09-25:** yes. **Changed 2026-09-27 (Andre, H5b):** inset more, barely visible: 5″ in from every outside edge |
| Q15 | Pillows: 2 square + 1 ball per wedge, 1 square per arm? *yes / or give counts* | yes. **2026-09-26:** Andre wants pillows like the showroom photo, which shows 2 square (one taupe, one light) + 1 ball at each corner **and** each arm end (built that way in H5). **2026-09-27 (H5b):** down-feather "karate chop" squares (taupe + oatmeal linen). **2026-09-27 (H5c, photos):** a touching pair of squares at each wedge and arm end, 1 light (cream) ball on each wedge, none at the arms. **2026-11-18 (Andre's styled picture):** two squares (one grey-taupe, one light) and **one ball at every corner and every arm end**, the ball on the seat in front of the pair (cream at an arm end, taupe at a corner). The squares are 6″ thick, stand 10° off upright (never more than 15°; one that can't stand at a spot is left out), face straight out (0–8°), and a pair overlaps by about a third with the front one 2½″ forward: at an arm end the taupe at the arm in front, at a corner the taupe tucked in and the light one in front. Standard U 8 squares + 4 balls, each L 6 + 3, the Straight 4 + 2, at 44″, 40″ and 36″ deep |
| Q16 | Before H5: the pillow `.glb`s, fabric/wood textures, the sketch reference image, and which fabrics besides white bouclé (names + texture maps)? *yes / date* | **2026-09-26:** Andre said start H5 without them. Built with defaults: procedural pillows from the showroom photo, procedural bouclé/wood at true scale, Sketch per the §10 description. Still wanted: the fabric list (names + colours), and the sketch reference if the style should change. **2026-09-27 (H5c):** the square pillow comes from Andre's Blender model (`src/three/models/pillow-square.glb`) |
| Q17 | Share links go to clients (no names, no prices)? *yes / no* | yes |
| Q18 | *(Rewritten.)* Before H7: which option for saves across devices and hand-off to the production tracker? *(a) stay local + share links/PDFs / (b) own small backend / (c) PDF uploaded by hand* | (a), with (c) whenever a sheet should live on a tracker item; H7 not started unless Andre asks. 2026-10-02: Andre asked about a login; no login while he is the only user (the H6b backup file moves projects between devices); revisit H7 (b) when a second person needs the same projects |
| Q19 | Attach the shop sheet to a tracker item automatically? | **Not applicable** (folded into Q18 option c: by hand) |
| Q20 | Client sheet shows each piece's length? *yes / no* | no (overall + tables only; pieces on the shop sheet) |
| Q21 | Block both sheets while gaps are unfilled? *yes / or "draft watermark"* | yes |
| Q22 | PDF font: Helvetica, or the app's UI font (needs static TTFs embedded)? *helvetica / ui font* | helvetica |
| Q23 | Show feet-inches next to overall sizes (`188" (15'-8")`)? *yes / no* | yes |
| Q24 | Blender phase: what are "our real models"? *(one line)* | asked before H8 |
| Q25 | Upgrade a database plan so it never pauses? | **Not applicable** (no backend; revisit only if H7 option b is chosen) |
| Q26 | Allow any orientation? | **Answered by design:** the app's own manifest has no orientation lock (§3, §8) |
| Q27 | Phone = view and share only (editing not guaranteed)? *yes / no* | yes |
| Q28 | OK to add a sofa-specific table to another app's database? | **Not applicable** (no shared database) |
| Q29 | Ottoman and coffee-table heights? *give inches* | 18 / 16 |
| Q30 | 3D pictures on the client sheet: *front elevation + 3/4 / front elevation + iso / front elevation only / none*? | front elevation + 3/4 ("not to scale") |
| Q31 | Blender photo renders: *orthographic / perspective / both*? | both |
| Q32 | Shapes: how is a shared stem back built (does one half own the frame; one arm or two at the stem end; the junction read as 110 or 60 \| 50)? | the left half owns the frame; two arms; "110" (ask at the B1 review) |
| Q33 | Default back option for a new T | Shared back (as in Andre's sketch) |
| Q34 | Default T sizes in the form | the client's 229 × 110 × 44 |
| Q35 | May a T half be a U (an E-like shape)? | hidden until C1 |
| Q36 | Names of the halves | "Left half / Right half" |
| Q37 | Drag and drop: shapes together, single pieces, or the whole sofa? | **Answered 2026-11-06:** single pieces anywhere (freeform) |
| Q38 | Freeform snapping | **Answered:** edge to edge, 90° turns, backs lined up |
| Q39 | Freeform corners | **Answered:** only through a wedge |
| Q40 | Pieces that don't touch (facing sofas, a separate chaise) | **Answered:** yes, separate groups; inside a group pieces always snap |
| Q41 | Turning a piece | **Answered:** a Turn button in its menu (R on the keyboard), auto-turn on a drop |
| Q42 | Typed sizes with free pieces | **Answered:** two modes; "Move pieces freely" reads the sizes off the pieces |
| Q43 | Side panel and wedge | **Answered:** tabs Size · Pieces · Look; the wedge slider in the corner's menu and the Size tab |
| Q44 | Order, and the entry budget | **Answered:** B1 fixes, redesign, freeform; budget may rise to 115 kB gzip |
| Q45 | Freeform (PR #15) | **Answered (2026-11-06):** dropped, closed unmerged; custom layouts go to CAD and Blender |
| Q46 | The T | **Answered:** hidden from the menus; saved T's and T links still open, edit and print |
| Q47 | A table dropped mid-seat | **Answered, then replaced (2026-11-09):** a table goes between cushions, 32″ stepping down to 28 / 24 / 20 so no seat goes under 23″; both seats shrink equally (was: 20″ in the middle of a seat) |
| Q48 | Shapes vs pieces | **Answered:** shapes to start (Straight, L, U), pieces to finish; a straight sofa added (link v4) |
| Q49 | Order | **Answered:** balance + straight, then the room floor (H6c, link v5), then UX Phases 3–6 |
| Q50 | Room shape | **Answered (2026-11-07):** a rectangle, width × depth; no doors or windows |
| Q51 | Where the sofa sits | **Answered:** centred by default; Center or Back wall (a typed gap places it) |
| Q52 | Fill the width | **Answered:** the sofa grows or shrinks to the room less the side gaps |
| Q53 | Room warnings | **Answered:** doesn't fit the room; walkway under 30″ |
| Q54 | Seat depth formula | **Answered (2026-11-08):** the back frame (8″ since 2026-11-18, 10″ before) and what the back cushion takes (10″, 8″ before) never change, only the seat: D − 18 = 26 / 22 / 18″ at 44 / 40 / 36″ deep. Shown again since Phase 3b |
| Q55 | Lock wording | **Answered, then changed (Phase 3b):** "When pieces change: Other seats adjust \| Sofa size changes", on the Pieces tab (was "Keep sofa size \| Let sofa grow") |
| Q56 | Seat sizes on the plan | **Answered:** only on the selected piece; on every piece in Detailed |
| Q57 | Dark mode | **Answered (Phase 3b):** none; one light look matching the PDF |
| Q58 | 3D snap-back | **Answered (Phase 3b):** off; the camera stays; the camera buttons and a double-click return to a preset (supersedes Q1's spring-back) |
| Q59 | Shape switching | **Answered and built (Phase 3c, 2026-11-09):** converts in place, no prompt (U → L drops a leg and gives that end an arm; L → U mirrors the leg; Straight → L/U adds corners and standard legs) |
| Q60 | Same both sides of the U | **Answered and built (Phase 3c, 2026-11-09):** first two Copy buttons; replaced by the Mirror sides switch (Q71) |
| Q61 | Seat count | **Answered and built (2026-11-09):** one number everywhere; comfortable by default, "· snug" with Snug, "· 21″ seats" for a non-standard width; a wedge is 1 |
| Q62 | Options | **Dropped (Andre, 2026-11-11):** no options A \| B \| C; the call ends with one configuration |
| Q63 | The 3D person | **Answered and built (2026-11-11):** the average US man, 5'9″, with a Height field; a stick figure, feet always on the floor (round 2, from Andre's showroom photos); Lounge \| Upright; Andre checks the Side drawings at 44″ and 36″ deep (Lounge and Upright) with the body numbers before the PR merges. **Rounds 3–4 (2026-11-11 to 11-18):** a real build (every size a ratio of height), the hips sink 3″ into the seat, the back a three-part curve; the choice is **Extra back pillow: Without \| With** (Without = Lounge, sliding forward into the back cushions; With = the sofa's own 6″ pillow behind him, back 3–8° from vertical, feet 1″ ahead, forearms along the thighs). Merged on Andre's word (2026-11-19) |
| Q64 | Pillows, seat line, fabrics, logo | **Answered (for the look, link v7):** Colour 1, Colour 2, Same colour, Ball; None / 2 squares / 2 squares + ball per spot; Seats: Stitch line \| No line; waits on Andre's fabric list and logo |
| Q65 | Pillow depth in the plan | **Answered (2026-11-09):** match the 3D exactly (20 × about 13″ from above, the 12″ model leaning); the 3D is unchanged |
| Q66 | Moving a table where its width would leave a seat under 23″ | **Answered (2026-11-09):** it keeps its width; such spots are not offered |
| Q67 | Where Snug is remembered | **Answered (2026-11-09):** with the layout (project, link v6, PDF) |
| Q68 | Seat markers default and the PDF | **Answered (2026-11-09):** off when a layout opens; the PDF plan shows them when on |
| Q69 | A shape switch: what stays | **Answered (2026-11-09):** the seats stay (every seat and table keeps its size; the width changes by the corner), not the width |
| Q70 | Where the table ± goes | **Answered (2026-11-09):** the Pieces tab (a Tables section) and the table's tap menu, replacing the 20–40 chips |
| Q71 | Mirror sides | **Answered and built (2026-11-09):** one switch, off until switched on (off again when another layout opens; not in the link); switched on with different sides, the left copies to the right |
| Q72 | A table at the end of a side | **Answered and built (2026-11-09):** it takes the arm's place (seat \| table), never seat \| arm \| table |
| Q73 | A table in the middle of a seat | **Answered and built (2026-11-09):** allowed when both halves stay 23″ or more |
| Q74 | Dimensions with a room | **Answered and built (2026-11-09):** the sofa's dimensions outside the room, no lines across the floor; inside only the four wall gaps |
| Q75 | Inside the U | **Answered and built (2026-11-09):** width between the sides and depth to the end of the shorter side, on the plan, the Size tab and the PDF |
| Q76 | Narrow seats | **Answered and built (2026-11-09):** a seat of 23″ or more counts as one person (and gets a marker) |
| Q77 | Hide panel | **Answered and built (2026-11-11):** a Hide panel / Show panel button at the right of the view bar, remembered on this device |
| Q78 | The Side view | **Answered and built (2026-11-11):** a cut-through drawing with measurements in place of the 3D side picture; 1″ leg, 18″ seat, 23″ arm, 27″ back, 31″ back pillows; a tight one-piece seat with its stitch line at the exact middle (9½″) |
| Q79 | The person's controls | **Answered and built (2026-11-11):** View menu → Person, in 3D; off by default; height and pose remembered on this device, never in links |
| Q80 | The PDF's Side view | **Answered and built (2026-11-11):** the drawing, without the person |
| Q81 | The back cushion's shape | **Answered and built (2026-11-11, measured 2026-11-18):** 5″ at the seam, 8″ at a low belly, a half-round top at 31″; it leans about 15° back onto the 8″ frame's top edge and takes 10″ of seat (seat depth D − 18). One shape for the 3D, the Side drawing and the person (`engine/cushionProfile.ts`) |
| Q82 | The square throw pillows | **Answered and built (2026-11-18):** Andre's Blender karate-chop model (`src/three/models/pillow-square.glb`), 20 × 20 × 6″, standing 10° off upright (never more than 15°), matte grey-taupe and off-white; the plan and the Side drawing read its baked outline (`scripts/pillow-outline.mjs`). A knife-edge pillow made in code was tried (2026-11-11) and dropped. Still wanted from the model: a 4–5″ V chop, flatter faces, straight sides |

---

## 14. Kickoff prompts (replace the spec's)

For a fresh Claude Code session in the `haven-configurator` repo. Every prompt references repo paths only; `CLAUDE.md` loads automatically. Paste one prompt per milestone, and only after the previous milestone's PR is merged.

### 14a. H0b

> Read `CLAUDE.md`, then `docs/HAVEN-PLAN.md` §3 and §10 (H0b). Build **milestone H0b only**: the repo scaffold. Vite react-ts at the repo root (React 19.2.x pinned), strict tsconfig with the extra flags in §10, `@` → `src/` alias, Tailwind, oxlint with the §3 guards and `docs/**` ignored, vitest with one smoke test, `scripts/check-bundle.mjs` (start from `docs/prototypes/placement/check-bundle.mjs`; entry budget 350 kB raw / 110 kB gzip, three and jsPDF markers), the `e2e/` Chromium helper (`HAVEN_CHROMIUM`, in this sandbox `/opt/pw-browsers/chromium`; never `playwright install`), `public/manifest.webmanifest` + icons + iOS meta + safe-area CSS, and a placeholder page. Check `node -v` ≥ 22.12 first.
>
> `git fetch`, branch `h0b-scaffold` from `origin/main`, stage explicit paths only. Run `npm test && npm run lint && npm run build && npm run check:bundle && npm run e2e`, show me the lint-guard proof (the two deliberate violations failing) and the entry size, commit as `H0b: …`, open the PR, and tell me how to link the Vercel project and add the preview to the iPad home screen. Stop there.

### 14b. H1

> Read `CLAUDE.md`, then `docs/HAVEN-PLAN.md`. H0b is merged. Build **milestone H1 only** (plan §10): the pure geometry engine in `src/engine/` with vitest. Commit 1 ports `docs/prototypes/engine-a/src/engine/` as is, with the nine §12 tests green first and files split below ~300 lines. Commit 2 applies plan §5 exactly: grafts G1–G11, the types in §5.2, the ops in §5.3, the rules in §5.4, plus `codec.ts` (from `docs/prototypes/planview/src/share/`, extended per plan §9), `world.ts` and `priceFor.ts`. `BuildResult.bounds`/`heights` (G4) exist to feed the H3 orthographic fit.
>
> Tests: every §12 test, E1–E19, E20a and E21–E30 from plan §11, the T9 invariant on every config, and a ≥ 4,000-op property test. Prove the engine lint guard: deliberate imports of `react`, `@/state/store` and `../state/store` in `src/engine/` each fail `npm run lint`.
>
> No UI, no state, no storage. `git fetch`, branch `h1-engine` from `origin/main`, stage explicit paths only. Run the gate, show me the test summary and the Standard U build output (pieces, seats, warnings), commit as `H1: …` (two commits, port then grafts), open the PR, and stop. If an open question from Q4 onward blocks you, use its default and list it in the PR.

### 14c. H2

> Read `CLAUDE.md` and `docs/HAVEN-PLAN.md`. H1 is merged. Build **milestone H2 only** (plan §10): the app shell (`HavenLayout`), store/history, URL hash sync and the localStorage draft (plan §8), the SVG plan view with CAD dimensions, Start menu, Reset, shape picker, measurement inputs, lock, wedge slider, seat count and warnings, and the precache service worker with the update chip (plan §3). Port from `docs/prototypes/planview/src/`. Meet every H2 done-when item (including the offline reload), tighten the entry budget per §3, then show me the Standard U in the plan view (screenshots at 1180×820, 820×1180 and 390×844) and stop. Branch `h2-plan-view`, commits `H2: …`.

### 14d. H3

> Read `CLAUDE.md` and `docs/HAVEN-PLAN.md`. Q1 = camera; the craft questions Q9, Q10, Q12–Q14 are answered or accepted (write the answers here). Build **milestone H3 only**: the read-only **orthographic** 3D viewer per plan §7: `<Canvas orthographic>` given only near/far/position; presets Top / Front / Side / 3/4 (trimetric) / Iso; depth cues §7.3; `fitOrtho` §7.2; crowned cushions and loose/gap parts §7.4; the scale overlay; and every "Don't" in §7.1 and §7.6. Port from `docs/prototypes/ortho-demo/src/` (not its dimetric default). Done when the H3 items, V1–V6, V9 and E20b pass. Branch `h3-ortho`, commits `H3: …`. Stop for Andre's iPad check.

Later milestones (H4–H6, and H7/H8 only when Andre asks) follow the same shape: read `CLAUDE.md` and the plan, build that milestone's §10 block only, meet its done-when list, open the PR, stop.

---

## Appendix A: Differences from spec v3 (this plan wins)

1. **§1:** "The neighbouring seat pieces absorb" becomes "the nearest seat piece absorbs (tables, wedges and arms never do); if it reaches a 6″ cushion it cascades to the next; if nothing can absorb, the edit is refused with a reason." Typed measurements, D and the wedge slider always hold W/L/R.
2. **§2:** Standard U is a stored preset (table next to the left wedge) and always loads first; the last draft is offered as "Resume last layout". Standard L = default fill, no table, 132 × 132, following test 4 rather than the literal "minus one leg" (Q5). Blank mode places wedges automatically and no arms. Both sheets are blocked while anything is unfilled; share and save are allowed.
3. **§3:** Add `backFrame 4`, deck 10, snug seat width 24, D range 30–48 in whole inches, ottoman 18″ and coffee table 16″ high (Q29). Heights move into a shared profile used by 3D, elevations and Blender. Stitch-line edge at 16″, crown 18″, in both the 3D cushion and the vector elevation. *(H5b, Andre 2026-09-27: superseded by the real Haven: `backFrame` 10, a tight flat seat at 18″ with its seam at the 10″ deck, loose 8″ back cushions to 31″, the table at 18″.)*
4. **§4:** The one-arm piece's length includes its arm. Ranges are warnings; a 6″ cushion is the hard floor. Arms only face an open end (or a table at the open end). Table outside the arm = end cap state "arm + table". The coffee table stays square.
5. **§5:** One global C for every wedge. A manual C clamps into [D, D+30] when D changes. The face warning fires only when 0 < face < 8. The slider stops at the last value that fits.
6. **§6:** Snap targets = seams + seat midpoints (split, centred on the cushion span, arm excluded) + in place of the arm + outside the arm. The split halves re-merge whenever the table leaves them, including a move within the same run and after a share-link round trip.
7. **§7 Views:** 3D uses an **orthographic camera**. Presets: Top (matches the plan), Front, Side, 3/4 (trimetric 30/30, mirrored for L-right), Iso (to scale). Orbit stays above the floor; pinch changes zoom (px/in). 3D is view-only.
8. **§7:** The lock governs piece edits only. Lock off: arms keep the cushion and runs grow. Auto-split = the fewest equal pieces (arm included) with half-inch remainders away from the arm (pending Q6). Undo = one step per gesture.
9. **§8:** Seat stretches are not broken by piece seams. Opening is U only; warn if either side is under 60. Clearance is measured to the seat fronts including the wedge faces. Add a coffee-table overlap warning.
10. **§9:** Depth cues for orthographic (key light, outlines, contact shadow at the world origin, floor slab). No HDRI. The back stops at tables and arms. The seat is tight and flat at 18″ with a seam (H5b; the H3 crown is gone). Loose back cushions sit on the seat in front of an 8″ frame (10″ until 2026-11-18), leaning back onto it. Loose pieces and Blank gaps appear in 3D. Cushion, leg and pillow rules per Q12–Q15. Assets without Draco.
11. **§10:** Sheets are vector PDFs at an architectural scale with a scale bar. The client sheet adds a to-scale orthographic front elevation and, per Q30, a "not to scale" 3/4. The shop sheet adds a vector elevation with heights and the piece-list columns in §9. Live D callout. Share link = versioned text codec in the URL fragment encoding the whole config (incl. split tags, snug width, all dims), no personal data. Blender gets orthographic and perspective cameras (Q31).
12. **§11:** A standalone Vite + React 19 + TypeScript app in its own repo and Vercel project, `src/` split into engine / ortho / state / plan / three / ui / export. No login and no backend; layouts live in the URL hash and localStorage. three.js and jsPDF are lazy chunks under an entry-chunk budget. Add camera-controls, svg2pdf.js, vitest, a precache service worker. One entry: a share link is the app URL with `#c=` (`?view` for read-only).
13. **§12:** Explicit fixtures and the added assertions and edge tests in plan §11.
14. **§13:** Milestones H0b–H8 as in plan §10 (scaffold first, orthographic viewer moved to H3, local saved layouts in H6, cloud saves an optional H7).
15. **§14:** Superseded by plan §13.
16. **Kickoff prompt:** replace with plan §14. The spec's single phase 1 + 2 prompt becomes one prompt per milestone (one milestone at a time); the "show me the Standard U in the plan view" checkpoint closes H2.

## Appendix B: Evidence

The research ran in the planning session's scratch space, which is gone. Prototype sources are archived under `docs/prototypes/` with the same relative paths (run `npm install` in a prototype folder to re-run it; `planview/src/engine/` is omitted as byte-identical to `engine-a/src/engine/`, so copy it back before running planview). Selected screenshots and PDFs are in `docs/evidence/` (listed in `docs/README.md`). Paths below that are not in the archive (the other screenshots, `engine-b`, the review probes) are kept for the record only.

| Item | Path | Result |
|---|---|---|
| Spec v3 | `docs/spec-v3.md` (uploaded as `haven-configurator-spec.md`) | 265 lines, §1–§14 + kickoff |
| Engine A | `engine-a/src/engine/` | Re-run 2026-09-24: `npx vitest run` gives **42/42 pass** (vitest 3.2.7, 1.49 s, property test 4,000 ops); `tsc --noEmit` clean. 1,660 engine lines + 742 test lines |
| Engine B | `engine-b/src/engine/` | Re-run 2026-09-24: **45/45 pass** (vitest 5.0.1, 3.39 s); `tsc -p` clean. 1,483 engine lines + 708 test lines |
| Engine A spot checks | `lead/seats.test.ts` (run inside engine-a) | Seats: T1 7, T2 7–8, T3a 7, T3b 6, T4 2–3, T5 11–12, T6 7, T7 7–8, T8 2. Opening T2 116 × 96. Face T6 15.6. W=140 returns the same reference. 3b → back leaves left [armless 45][one-arm 27] (the G1 motivation). Centred coffee table clearance back 20 / left 26 / right 26 |
| Ortho demo | `ortho-demo/` (`src/three/{Rig,controls,orthoFit,presets,prism,keyLight,SofaModel,ThreeView}.tsx?`) | `dist/assets/ThreeView-*.js` 1,012,276 B (gzip -9: 270,849 B; vite-reported 273.25 kB); entry 200,563 B |
| Ortho screenshots | `ortho-demo/shots/` (35 files) | `ipad{Landscape,Portrait}-{trimetric,iso,dimetric,front,side,top}.png`, `phone-*.png`, `parity-overlay-*.png`, `export-*.png`, `style-*-trimetric.png`, `outline-zoom20-front.png`, `shadow-{on,off}-trimetric.png`, `resize-portrait-after-rotate.png` |
| Plan view prototype | `planview/` | Re-run: **56/56 pass** (engine-a 42, codec 4, store 8, table snap 2). Shots `planview/shots/*.png`; PDFs `planview/pdf/*.pdf` (+ pdf.js renders) |
| Placement prototype | `placement/check-bundle.mjs` (+ `placement/prototype.diff`, v1's host-app placement, historical only) | The bundle check caught a deliberate three.js leak (entry 1,851.27 kB) and is the starting point for this repo's `scripts/check-bundle.mjs`. Real engine + `PlanDrawing` + dims + codec + react-dom: 230,217 B raw / 74,469 B gzip (critic esbuild measurement), the basis of the §3 entry budget |
| Review probes | `engine-critic/probe.test.ts`, `editor/probe.test.ts` (run inside engine-a) | Prototype behaviour behind E-F1–E-F19; E13, E21, E22, E27 numbers confirmed |
| Unverified | – | Real-iPad behaviour (all touch via Chromium CDP emulation); iPad frame rate; `vite-plugin-pwa` support for the Vite major in use; iOS retention of the precache and localStorage for a rarely opened home-screen app; Vercel `/assets/*` cache headers |
