# Penguin Peaks — Asset Licenses & Provenance

**Branch:** `release/penguin-peaks-commercial-v1` · **Base commit:** `07b7662`
· **Date:** 2026-12-05 · **Author:** WS-P39 (M4, PP-39)
**Mission doc:** `~/workspace/penguin-peaks-release-mission/MASTER_EXECUTION_MISSION.md`
(§24 gate "Asset licensing: Documented").

## 0. Summary

- **One third-party asset is bundled:** Three.js r186 (MIT), local file
  `app/assets/three.min.js` (+ byte-identical copy `assets/three.min.js`).
- **One third-party runtime:** Electron 45.5.0 (MIT), declared in
  `package.json`, installed via `package-lock.json` (164 packages, v3).
- **Everything else is original** — code, art, levels, music, sound —
  created for this project. **No third-party art or audio is bundled.**
- **Worlds 4–5 art is built** (World 4: crystal formations, lanterns,
  collapsing-ice cracks; World 5: windmill hut, shelter alcoves,
  windsock/flag props — all original procedural geometry, §2/§5).
  Worlds 6–8 art is designed but NOT yet built. There are no art
  assets for Worlds 6–8 to license yet; when they are built, their
  provenance must be recorded here (see §5).
- The `m2/` + `proof-*` screenshots under `tests/evidence/` are
  original captures of this game's own rendering (see §4).

## 1. Third-party software

### 1a. Three.js r186 — MIT

| Item | Detail |
|---|---|
| File(s) | `app/assets/three.min.js` and `assets/three.min.js` |
| Version | r186 (`Wd="186"` in the minified source) |
| Size / hash | 865,452 bytes; md5 `64991b18d67d8173ca63b69723a61016` (both copies byte-identical) |
| Source | https://github.com/mrdoob/three.js |
| License | MIT — SPDX identifier `License-Identifier: MIT` in the bundled license trailer **at the end of the file** (not a header comment; the file starts with the minified IIFE). `THIRD_PARTY_NOTICES.md` previously said "header"; the wording was corrected by WS-B (SEC-10). |
| Used for | 3D rendering only. No Three.js example code, models, or textures are used. |
| Advisory status | No advisories found for r186 (checked 2026-12-04, `SECURITY_REPORT.md` SEC-10). Known three.js CVEs predate r186 by years (CVE-2020-28496 fixed in 0.125.0; CVE-2022-0177 rejected, fixed in 0.137.0). One minor behind latest r187 (2026-10-30). |
| Notes | The bundle ships addons the game never uses (OrbitControls, GLTFLoader, EffectComposer, RoomEnvironment, CSS2DRenderer, …) — dead code in the shipped file. The file was version/hash/licence-verified, **not line-audited** (minified vendor bundle). Provenance: `scripts/sync-web-demo.js` (PP-09) keeps the two copies in sync. |

### 1b. Electron 45.5.0 — MIT

| Item | Detail |
|---|---|
| Declared | `package.json`: `"electron": "^45.5.0"` (only production dependency) |
| Installed | 45.5.0 (Chromium 156.0.8078.109, Node 24.22.3) |
| License | MIT |
| Advisory status | No known advisories for 45.5.0 found (Vulert: unaffected; checked 2026-12-04). One patch behind latest stable 45.6.1 (2026-12-03, Chromium 156.0.8078.129) — open defect PP-37. 45.x supported until 2027-04-27. |
| Notes | The `^` range means a fresh install already resolves to 45.6.x; the lockfile pins 45.5.0. Bump + re-pin + full suite + live Electron win required before release (PP-37). |

### 1c. electron-packager 17.1.2 — BSD-2-Clause (devDependency only)

| Item | Detail |
|---|---|
| Declared | `package.json` devDependencies: `"electron-packager": "^17.1.2"` |
| License | BSD-2-Clause |
| Notes | Dev-only tool, pruned from the shipped app (packager `prune` defaults to true). No known vulnerabilities in 17.1.2. **Deprecated on npm** — registry message says use `@electron/packager` (≥18, latest 20.3.1). Dev-only hygiene, not a shipped risk (`SECURITY_REPORT.md` dependency table). Only known historical advisory is CVE-2016-10534 (low, ≤7.0.0). |

### 1d. Transitive dependencies

- `package-lock.json` v3, **164 packages**, build/dev only. Not
  individually reviewed: `npm audit` could not run in this sandbox
  (registry returns 403 `policy_denied` on the audit endpoint,
  attempted 2026-12-04). Integrity hashes are present in the lockfile
  (spot-checked: the `electron` entry has an `integrity` hash).
  **Re-run `npm audit` outside this sandbox before release** (PP-37).
  No transitive package ships in the game itself beyond Electron's
  runtime.

## 2. Original assets (created for this project)

Per `THIRD_PARTY_NOTICES.md` and `SECURITY_REPORT.md` (source review,
2026-12-04):

| Asset | Provenance |
|---|---|
| Pebbles the penguin, red scarf, sunset/snow/floating-ice look, all platforms, fish, crabs, flags, pines, snowman | Modelled and textured **in code** in `app/index.html` (Three.js primitives + procedural materials). No copied assets, no imported models or textures. |
| Levels (Worlds 1–3 geometry; World 4 levels 1–3 data; World 5 levels 1–3 data) | Hand-authored: Worlds 1–3 hard-coded in `app/index.html`; World 4 as schema-v1 JSON in `src/levels/world4-level*.json`; World 5 as schema-v1 JSON in `src/levels/world5-level*.json` (WS-W5, 2026-12-05, + `src/levels/manifest.json`, now 5 worlds, 9 levels). Original designs per `GAME_DESIGN_DOCUMENT.md` / `WORLD_DESIGNS.md`. |
| Soundtrack + ambient wind | Synthesized live with the Web Audio API in `app/index.html` (original 16-step pentatonic loop). **No audio files, no licensed music.** |
| Fonts | System fonts only (Verdana/Geneva/sans-serif). No webfonts. |
| Game code (`app/index.html`, `main.js`, `scripts/`, `src/`, `tests/`) | Original; `package.json` license field: MIT. Author: Pavithran-R-A (`package.json` author field). |

## 3. What is NOT bundled (explicitly)

- No third-party art, textures, models, sprites, or tilesets.
- No third-party audio files (no mp3/wav/ogg anywhere in the repo —
  verified by WS-P39 file search at `07b7662`: zero audio files
  outside `node_modules/`).
- No stock photography, no icon packs, no fonts.
- No CDN, analytics, or telemetry code (zero `http` strings in
  `app/index.html`; no fetch/XHR/WebSocket — `SECURITY_REPORT.md`).
- No user-generated content, no network-loaded content at runtime.

## 4. Evidence screenshots (original captures)

The PNGs under `tests/evidence/` are original captures of this game's
own rendering, taken by the project's own drivers — they are not
third-party images and need no licence:

- `m2-*.png` (6 files: start/gameplay/settings/slide at 640×400,
  720p, 1080p) — M2 live Electron captures (2026-11-27).
- `proof-live-*.png` (smoke + mode-(a) attempts) and
  `proof-live-stopped-*.png` (jump17 + chain attempts) — WS-D / WS-D2
  live driver captures (2026-12-04/05).
- Accompanying JSON evidence files (`m2-live-electron.json`,
  `proof-system1.json`, `proof-live-*.json`,
  `proof-live-stopped-*.json`) are machine-generated run records from
  the project's own drivers.
- `shot-w4-*.png` (12 files, 1920×1080) — WS-W4 World 4 screenshot
  set (2026-12-05); `shot-w5-*.png` (12 files, 1920×1080) — WS-W5
  World 5 screenshot set (2026-12-05, `tests/shot-w5.cjs`,
  `tests/evidence/shot-w5.json`). Both are original captures of this
  game's own rendering from the shipping Electron build.

Note: the M0–M2 snapshot commit `bfe7a6e5` deliberately excluded 6
binary evidence PNGs from the GitHub snapshot (backed up to pCloud);
the local tip `bec80bb` holds them. See `RELEASE_MISSION.md` base
commits. No screenshot in this repo depicts any third-party game or
copyrighted material.

## 5. Worlds 4–5 art — BUILT (original procedural geometry)

World 4 art is built (crystal formations, lantern props, collapsing-ice
crack state — see `WORLD4_MECHANICS.md` §3–§5). **World 5 art is built
(WS-W5, 2026-12-05, `app/index.html` builders `addWindmill`,
`addShelter`, `addWindsock`, `addFlag`):**

- Windmill hut (the world landmark, scale 2.0 on the Level 3 goal
  island; scale 1.2 on the Level 1 goal island) — brown hut with warm
  lantern windows, grey roof, four spinning blades. Original
  procedural geometry (boxes + cylinders), no external asset.
- Shelter alcoves (6 decor + 8 `shelter: true` platforms) — dark hut
  with a warm lantern window; the wind-free read is visual, not just
  mechanical.
- Windsock / flag props (6 windsocks, 5 flags) — tilt and fly with
  the live wind state (droop in lull, fly in gust); the wind
  telegraphs are gameplay information, not scenery.
- Drifting snow intensification is the existing particle system
  driven by the wind state; no new asset.

## 6. Worlds 6–8 art — World 6 BUILT (WS-W6, 2026-12-05); Worlds 7–8 NOT yet built

World 6 art is built and shipped in this workstream. All of it is
original procedural geometry (Three.js primitives — boxes, cones,
cylinders, torus rings, planes, octahedrons) authored by the WS-W6
worker in `app/index.html` / `index.html` on branch `ws-w6`, 2026-12-05.
No third-party assets, no textures, no external files:

- Aurora sky bands: 3 large additive translucent planes (green /
  teal / violet) high above the World 6 course (`auroraBands` /
  `auroraGroup`, `app/index.html`).
- Glowing rune tiles: octahedron stone + torus ring per rune,
  dim material pulsing, lit material steady bright
  (`addRune`, `runeDimMat` / `runeLitMat`).
- Lit-path tops: the glowing top material swapped onto a platform
  when its rune lights (`litTopMat`).
- Lantern arches: arch + hanging lanterns (`addLanternArch`) —
  L1 goal island (scale 1.5), L3 goal island (scale 2.0).
- Night pines: dark indigo-green pine + tiny glow dot
  (`addNightPine`).
- Wisps: glowing orb + sprite glow (`makeWisp`).

Worlds 7–8 are **designed only** (`WORLD_DESIGNS.md`,
`M4_WORK_BREAKDOWN.md`, `GAME_DESIGN_DOCUMENT.md` §4/§7). No art
assets exist yet for:
- World 8: summit flag (larger, gold), sunrise sky, memorial cairn.

**Rule for whoever builds them (from `M4_WORK_BREAKDOWN.md`):** all
art is original; provenance goes in this document when each asset
lands (file, author, date, licence if any third-party input is used —
none is expected). If any third-party asset is ever introduced, it
must be recorded here **before** it ships, with its licence terms and
any attribution requirement. Do not ship an asset whose provenance is
unknown.

## 7. License compliance checklist (release)

- [x] Three.js MIT notice present in the bundle trailer + recorded in
  `THIRD_PARTY_NOTICES.md` + this document.
- [x] Electron MIT licence (via npm package metadata; no separate
  notice file required for the runtime).
- [x] electron-packager BSD-2-Clause (dev-only; not shipped).
- [ ] `npm audit` re-run outside the sandbox (PP-37) — transitive
  advisory status still unchecked.
- [ ] Electron bump to ≥45.6.1 with suite green (PP-37).
- [ ] Three.js r187 (or latest) rebuild at release time + suite
  re-run (SEC-10 recommendation; optional, record the decision).
- [ ] Worlds 6–8 art provenance recorded here as each world lands (§6).
- [ ] Store listing artwork / capsule / trailer provenance recorded
  when those assets are made (Phase R/S) — original art only unless
  a licence is recorded here first.
