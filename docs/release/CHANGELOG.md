# Penguin Peaks — Changelog

**Repo:** Pavithran-R-A/penguin-peaks · **Branch:**
`release/penguin-peaks-commercial-v1` · **Base commit:** `24dd07a`
(M4 merged tip; see "Unreleased" for the M4 entries)
· **Date:** 2026-12-05 · **Author:** WS-P39 (M4, PP-39), updated by the M4
coordinator after the WS-P37/WS-MIG merges

**Source of truth:** `git log` on the mission branch. Every entry below
names real commits; nothing is reconstructed from memory. Commit
subjects are quoted verbatim. Dates are commit dates (`git log
--date=short`).

**Version note:** `package.json` version is **1.1.0** at tip `07b7662`
(the bump from 1.0.0 happened during the M0–M2 audit-remediation work
on 2026-11-27; the exact commit that set it is not pinned here — see
`git log -S '"version": "1.1.0"' -- package.json`). There is no
separate versioning scheme beyond `package.json` + `build-info.json`.

## Unreleased (M4 — in progress, base `07b7662`, merged tip `24dd07a`)

- **WS-W4 + WS-W4FIX (2026-12-05):** World 4 (Crystal Caverns) wired
  into the shipped game — slippery friction + collapsing-ice state
  machine, 3 levels with goal chaining, per-level evidence
  (WS-W4 commits `36d81c1`…`b87864c`, base `c13324a`; WS-W4FIX
  commits `3f69548`, `0d75a69`, `b4cf0e2`, `d15f6da`, `edb8e9a`).
  Suite 57/57 + arch green on the merged tip; deterministic gameplay
  prover (category (a)) 9/9 sections PASS, 5/5 chained completionist
  runs 25/25 fish; all three collapsing gates hold in the prover;
  12/12 rendered screenshots (category (b)) retaken on the redesigned
  geometry. Merged into the mission branch by fast-forward to `edb8e9a`.
- **M4 push (2026-12-05 ~17:07 IST):** 58 files pushed to remote
  `release/penguin-peaks-commercial-v1` in 10 website commits, remote
  tip `913e98e3b4ea347c6b249b1a8f00dc23f1ba2473` (parent-verified by
  blob SHA). Local record commit `01811af` ("M4: record WS-W4/WS-W4FIX
  completion + recovery").
- **WS-M3REVAL (2026-12-05):** M3 revalidation on `01811af` — full
  suite re-run 57/57 green (268 PASS, 0 FAIL; log
  `tests/logs/run-all-2026-12-05T11-43-18-262Z.log`); PP-01..PP-42
  all still fixed, 0 regressions; PP-37 re-determined (45.6.1 still
  latest stable, no bump); PP-38 workflow validated locally
  (`npm ci` step added — new defect PP-45, fixed; recorded as PP-43
  by the worker, renumbered at integration); PP-39 doc-currency
  fixes (TEST_MATRIX/CHANGELOG/RELEASE_MISSION to the M4 push;
  REQUIREMENTS_TRACEABILITY/RELEASE_CHECKLIST/RELEASE_VERIFICATION
  corrected); pp37/38/39 wired into `run-all.js`; real-application
  (category (c)) Electron probe verified PP-26/33/35/42 + PP-40
  regions + Tab focus order on the Linux VM (see
  `docs/release/M3_REVALIDATION.md`).
- **WS-M4QUAL (2026-12-05):** M4 qualification on `01811af`
  (commits `6ba2c03`, `42cc63b`) — 12 integration areas in the
  shipping app; suite 63/63 (was 57/57; +pp37/38/39 wired + new
  m4q1/2/3 lifecycle/recovery/records tests); key finding — `src/`
  modules inlined verbatim into `app/index.html` (sync-enforced by
  arch5), manifest not read at runtime; new defects PP-43
  (world-number guard) + PP-44 (migration seeded orphaned level
  ids), both fixed; 16 WS-A evidence repros documented stale; RC-02/
  03/06/11/13 all PARTIAL (see `docs/release/M4_QUALIFICATION.md`).
- **Integration (2026-12-05, coordinator, `08d404f`):** merged
  `ws-m4qual` + `ws-m3reval` onto the mission branch; PP-43
  collision resolved (CI defect renumbered PP-45); TEST_MATRIX.md
  §1B/§1C harmonized; integrated suite 63/63 re-run by the
  coordinator (see TEST_MATRIX.md §1D).
- **WS-W5 (2026-12-05):** World 5 Blizzard Ridge — wind-gust +
  updraft + shelter mechanic (prototype first), 3 levels
  (First Gust / Shelter Run / Whiteout Pass, 26 fish), wired into
  the shipped game (select, chaining 5-1→5-2→5-3, records, 2 new
  achievements); deterministic gameplay prover (category (a)) 7/7
  sections PASS (gust, par 5/5, zero, death, hazard, save, visual);
  par times prover-derived (L1 19/20, L2 18/19, L3 19/20); 12 rendered
  screenshots (category (b)) at 1920×1080; suite 66/66.
  PP-46 fixed (theme.music nesting — blizzard track never switched).
  Coordinator regenerated `proof-w5.json` from a full prover run
  (`8a1a9c8`; the worker's committed copy was a save-only artifact).
  Merged by fast-forward to `8a1a9c8`. See
  `docs/release/WORLD5_MECHANICS.md`.

- **WS-MIG Steps 0–4 (2026-12-05):** ARCHITECTURE.md migration Steps
  0–4 executed in order, suite green at every step. Step 0
  (`0736fcd`): arch tests wired into `run-all.js`,
  `.github/workflows/ci.yml` added (PP-38 — Actions allowance still
  exhausted, CI is a documented verified-local step). Step 1
  (`81bd7b3`): Worlds 1–3 transcribed 1:1 to `src/levels/*.json`,
  `scripts/validate-levels.js` CLI, cross-check test. Step 2
  (`0db3eaf`): `InputState` adopted in `app/index.html`. Step 3
  (`1e3cddf`): `SaveStore` adopted, save schema v2→v3 (same key, v2
  fields preserved; five prototype defects found and fixed by guard
  tests). Step 4 (`7c76239`): `src/levelLoader.js` loads Worlds 1–3
  from JSON at startup. Full suite at Step 4: 55/55 green
  (`tests/logs/run-all-2026-12-04T19-54-22-561Z.log` in the worktree);
  coordinator re-ran 55/55 green on the merged tip `24dd07a`. Known
  behaviour change (Step 4, recorded in the commit): global `fishes[]`
  order is now world-grouped instead of course-first; nothing indexes
  it by position. Merged as `24dd07a`.
- **WS-P37 (2026-12-05):** PP-37 closed — Electron 45.5.0 → 45.6.1
  (`f9b4e31`, `package.json` + `package-lock.json` only; registry was
  reachable again, no 403). Suite 47/47 green in the worktree;
  coordinator re-ran 55/55 green on the merged tip `24dd07a`. The app
  launches and renders under 45.6.1 on the Linux VM; no Windows proof
  claimed. Open follow-up (not PP-37): `proof-live-smoke.cjs` fails
  because the PP-26 `__PP_TEST_BUILD__` gate is not injected by that
  script — a harness fix for a later workstream. `pack:win32` needs
  Wine for version-string stamping (owner approval); the unstamped
  pack pipeline was proven on 45.6.1. Merged as `28ee961`.
- **WS-P39 (2026-12-05):** §25 ledger completed — the 7 missing
  documents created (`REQUIREMENTS_TRACEABILITY.md`,
  `TEST_MATRIX.md`, `PERFORMANCE_REPORT.md`, `ASSET_LICENSES.md`,
  `RELEASE_CHECKLIST.md`, `RELEASE_VERIFICATION.md`, `CHANGELOG.md`
  — this file). Full suite re-run by WS-P39 at `07b7662`: 47/47 green
  (`tests/logs/run-all-2026-12-04T19-16-04-837Z.log`); arch prototype
  40/40 green. World 6 format v1.1 decision recorded in
  `LEVEL_FORMAT.md` (§6): `puzzles` array added, backward-compatible.
  (Commit `267e59e` on branch `ws-p39`, merged as `004bce2`.)

## M3 — Defect closure + proven completability (2026-12-04)

50 commits from `98ddc0e` to `07b7662`. Headline: PP-11..PP-26 +
PP-27..PP-36 + PP-40..PP-42 fixed (29/32); suite 47/47 green at tip;
deterministic completability proven (System 1); real-application
chain (category (c)) partially proven (WS-D2). Open at tip: PP-37
(Electron patch), PP-38 (no CI),
PP-39 (§25 ledger — closed by WS-P39 above).

### Milestone / workstream records

- `07b7662` (2026-12-04) — "M3: record WS-D2 completion (jump17 4/5
  proven; chain at CP1; live re-proof still owner-hardware)"
- `a11b067` (2026-12-04) — "Merge branch 'ws-proof2' into
  release/penguin-peaks-commercial-v1"
- `2562a18` (2026-12-04) — "WS-D2: stopped-calibrated live driver
  (proof-live-stopped.cjs) + LIVE_DRIVER_D2.md"
- `deb9d81` (2026-12-04) — "M3: record WS-B completion (29/32 fixed;
  PP-37/38/39 open)"
- `84ee7a1` (2026-12-04) — "M3: merge WS-B (PP-11..PP-42 fixes,
  29/32; suite 46/46 on branch + world4)"
- `72e7f2c` (2026-12-04) — "M3: record WS-D completion (System 1
  pass, live chain env-blocked) + spawn WS-D2"
- `54a5e0a` (2026-12-04) — "Merge branch 'ws-proof' into
  release/penguin-peaks-commercial-v1"
- `c87a7bc` (2026-12-04) — "Phase D completability proof (WS-D):
  System 1 complete (24/24 on 3 seeds, death+checkpoint, PP-11 block,
  slide); System 2 real-application driver (category (c)) + partial
  real-application evidence (best 5/20 fish, (0,-9.5) jump passes,
  (-3.5,-17) blocked by VM frame-time latency — documented in
  docs/release/COMPLETABILITY_PROOF.md)"
- `ec14e64` (2026-12-04) — "M3: record WS-N completion (SEC-01..10;
  security gate not met)"
- `909acb5` (2026-12-04) — "Phase N: security + dependency report
  (SEC-01..SEC-10; 0 critical, 1 high, 5 medium, 4 low)"
- `9887826` (2026-12-04) — "M3: record WS-F completion + fix M4 fish
  budget 120/144 -> 129/153 (tables govern)"
- `08a6eb0` (2026-12-04) — "Merge branch 'ws-campaign' into
  release/penguin-peaks-commercial-v1"
- `5db5251` (2026-12-04) — "WS-F: align to WS-C schema v1 + M4
  breakdown; real World 4 levels, Worlds 4-8 designs, validation plan"
- `b9d24cd` (2026-12-04) — "M3: record WS-A completion (PP-27..PP-42
  found, 16 new)"
- `4dc2caa` (2026-12-04) — "Merge branch 'ws-audit' into
  release/penguin-peaks-commercial-v1"
- `7e5a600` (2026-12-04) — "WS-A Phase A forensic audit: PP-11..26
  confirmed, PP-27..PP-42 found with failing repro tests"
- `6d5e457` (2026-12-04) — "M3: merge WS-C (GDD + architecture + M4
  breakdown + prototype; arch 40/40, suite 17/17)"
- `dbb9c8f` (2026-12-04) — "WS-C: Phase C architecture + Phase E game
  design document + prototype modules"
- `98ddc0e` (2026-12-04) — "M3: mission ledger skeleton
  (RELEASE_MISSION, DEFECT_REGISTER PP-11..26, OWNER_ACTIONS)"

### Phase B fixes (WS-B, branch `ws-fixes`, commit `f0d6d20` + per-defect commits)

Each fix has its own commit and regression test (all wired into
`tests/run-all.js`):

- `de7bba2` — "PP-11: per-world challenge mode with own win condition
  and records"
- `c76616d` — "PP-12: atomic terminal transitions — per-group state
  re-check in step()"
- `00a85ef` — "PP-13: account for all lost stall time; invalid runs
  earn no records"
- `e2e94c2` — "PP-14: centralized closeAllOverlays() used by
  resetGame()"
- `aca3fcd` — "PP-15: clearAllInput() clears slideHeld and sliding
  state"
- `e4821ec` — "PP-16: reject/resolve conflicting bindings; restore
  defaults"
- `73fb76c` — "PP-17: clear capture state before re-render; re-render
  settings on open"
- `f908d95` — "PP-18: unified wind gain — mute silences the ambient
  loop"
- `85a470e` — "PP-19: dash and slide are mutually exclusive"
- `0be7a23` — "PP-20: jump release never mutates frozen sim state"
- `d9b8f8e` — "PP-21: touch and gamepad jump releases cut the jump
  like keyboard"
- `5777343` — "PP-22: gamepad navigation for all menus with focus
  states"
- `c4d5d8d` — "PP-23: save backup, recovery, quarantine; refuse
  future-schema saves"
- `1f8f09f` — "PP-24: clamp HUD fish bar to 100%; verify per-mode
  targets everywhere"
- `9b54c47` — "PP-25: binding allowlist + escaped labels close stored
  XSS"
- `63ba38a` — "PP-26: test-build gate for window.__game; main.js
  navigation/permission guards"
- `5bd6b92` — "PP-27: dash suspends gravity instead of zeroing
  vertical velocity"
- `55adc35` — "PP-28: checkpoint trigger covers the whole island;
  level-from-z fallback"
- `1ad9704` — "PP-29: checkpoint crabs patrol the island west edge;
  patrol runs before damage check"
- `7fd431d` — "PP-30: HUD timer writes only when the displayed second
  changes"
- `ddbc8d7` — "PP-31: step-failure circuit breaker; failed backlog
  drained; R restarts"
- `3dcb00f` — "PP-32: WebGL failure guidance + retry; onerror explains
  renderer errors"
- `f86bc3c` — "PP-33: Content-Security-Policy meta tag (defence in
  depth)"
- `730df54` — "PP-34: pack:win32 runs build:info; build-info.json
  tracked in git"
- `be53f65` — "PP-35: validate PP_WIDTH/PP_HEIGHT with fallback +
  clamp"
- `52dd307` — "PP-36: stallSeconds kept to microsecond precision
  (float-remainder fix)"
- `86a676c` — "PP-40: aria-live announcements for toast, teach and
  achievement toasts"
- `f0d6d20` — "PP-41: invulnerability blink ends on win/game-over
  screens"
- `5dfe3c8` — "PP-42: slider drags apply settings live without
  rebuilding the panel"

(Full M3 commit list: `git log --oneline 98ddc0e..07b7662` — 50 commits.)

## M0–M2 — Audit, repair, vertical slice (2026-11-27)

23 commits on local branch `audit-remediation` (tip `bec80bb`),
delivered to GitHub as the single snapshot commit `bfe7a6e5`
("Penguin Peaks audit M0-M2 snapshot (local audit-remediation tip
bec80bb, 23 commits). … Single snapshot commit because the connector
cannot push git history; the 23-commit history is in the local repo
and AUDIT_M1.md/AUDIT_M2.md. Binary evidence screenshots excluded,
backed up to pCloud."). `bec80bb` and `bfe7a6e5` are content-identical
except for 6 binary evidence PNGs (verified via `git diff` — 0 text
differences; see `RELEASE_MISSION.md`). Do NOT force-push or rewrite
this history.

### M0 — Baseline audit

- `b9fd04d` — "M0: preserve baseline 4e53bf25 on audit-remediation"
- `f5b974f` — "M0: add PP-01..PP-10 regression tests (all fail on
  baseline)"

### M1 — PP-01..PP-10 fixes (one commit per defect)

- `435c72b` — "PP-01: remove forced SwiftShader default; hardware GL
  by default"
- `9ff6bb5` — "PP-02: accumulator fixed timestep + one gameplay clock"
- `5264481` — "PP-03: track physical input sources independently"
- `7a6ea95` — "PP-04: rising-edge action events (ignore key
  auto-repeat)"
- `98ba3d5` — "PP-05: centralize transient input/physics reset"
- `f3ac118` — "PP-06: verify pause freezes hazards + platform
  attachment survives"
- `52eeb28` — "PP-07: clear all input + auto-pause on focus loss"
- `0184639` — "PP-08: single-instance lock + validated saves with
  visible errors"
- `1629a59` — "PP-09: one canonical game source + deterministic
  web-demo sync"
- `1223534` — "PP-09: re-sync web demo after PP-10 (keeps index.html
  identical)"
- `a7b53f4` — "PP-10: consistent tenths precision for medal times"
- `1d8c808` — "M1: completion record + final all-green run log"

### M2 — Vertical slice (one commit per system)

- `5952df3` — "M2a: movement + camera tuning (variable jump,
  coyote/buffer 0.16, air control 14, landing shadow, objective
  marker, camera look-ahead + occlusion)"
- `f99d308` — "M2b: belly-slide prototype (hold X while moving)"
- `256d55e` — "M2c: settings + accessibility (quality, render scale,
  volumes, mute, reduced shake/flash, remappable controls)"
- `936abb2` — "M2d: controller support (Gamepad API, edge-triggered
  actions)"
- `2ae4405` — "M2e: audio + feedback (original soundtrack, wind,
  independent volumes)"
- `5ed5d30` — "M2f: progression + UI (toast queue, level select,
  objective line, small screens)"
- `0c99e12` — "M2g: save + packaging (schema v2 migration, build
  identity, notices)"
- `417d22c` — "M2: wire M2a..M2g into run-all.js (descriptive
  filenames)"
- `bec80bb` — "M2: completion record, live Electron evidence, README +
  gitignore"

M2 evidence: real-application input-driven win (category (c))
20/20 fish, 0:52, 0 console errors (`VERIFICATION.md` §2); suite
17/17 green at `bec80bb`.

## v1.0.0 — Windows Electron build (2026-11-27)

- `4e53bf2` (remote `main`) — "Penguin Peaks: Windows Electron build
  v1.0.0 (Steam target) - source, playbook systems, verification
  reports". `package.json` version 1.0.0. The shipped baseline: 3
  worlds, 24 fish, 10 achievements, Electron 45.5.0, Three.js r186.
  The 10 defects PP-01..PP-10 were present in this build (found by
  the M0 audit, fixed in M1).

## How to update this changelog

Add entries under "Unreleased" as work lands, naming the real commit
(subject + hash) and the evidence (test log, doc, or run). Move
"Unreleased" to a dated section when a milestone closes. Never
back-fill a version number that `package.json` does not carry.
