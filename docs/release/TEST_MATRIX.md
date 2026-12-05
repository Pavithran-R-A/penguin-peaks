# Penguin Peaks — Test Matrix

**Branch:** `release/penguin-peaks-commercial-v1` · **Base commit:** `24dd07a`
(M4 merged tip; §1 records the `07b7662` observation, §1A the merged tip)
· **Date:** 2026-12-05 · **Author:** WS-P39 (M4, PP-39), updated by the M4
coordinator after the WS-P37/WS-MIG merges
**Runners:** `tests/run-all.js` (regression suite), `tests/run-arch.js`
(Phase C prototype, standalone; its 3 test files are ALSO wired into
`run-all.js` since WS-MIG Step 0).

## 1. Results observed by WS-P39 at tip `07b7662` (re-run, not copied)

WS-P39 ran both runners itself on the `ws-p39` worktree off `07b7662`:

- `node tests/run-all.js` — **exit 0, 47/47 test files passed, ALL GREEN.**
  Combined log: `tests/logs/run-all-2026-12-04T19-16-04-837Z.log`
  (timestamp is UTC; 2026-12-05 00:46 IST). **247 individual `PASS`
  lines, 0 `FAIL` lines** in the combined log. Wall time ~276 s
  (4.6 min) for the whole run — that is test-runner time on this VM,
  not game performance.
- `node tests/run-arch.js` — **exit 0, ALL ARCH PROTOTYPE TESTS GREEN
  (3 files):** 15 level-format + 12 input + 13 save = **40/40 checks**.
- Separately run (NOT in `run-all.js`): `tests/test-pp37.js` **FAIL**
  (Electron pinned 45.5.0, behind 45.6.1), `tests/test-pp38.js`
  **FAIL** (no `.github/workflows`), `tests/test-pp39.js` **FAIL**
  (ledger docs missing — the failure this workstream closes; see §4).

This confirms the M3 coordinator's 47/47 claim by an independent
re-run on the same tip. The 47/47 counts **test files**, not individual
assertions; the individual-assertion count is 247 PASS lines in the
run-all log plus 40 arch checks. Do not merge these with the live
driver results (System 1/System 2 in `COMPLETABILITY_PROOF.md`) into
one statistic — they are different test types.

## 1A. Results observed by the M4 coordinator at merged tip `24dd07a` (re-run, not copied)

After merging WS-P39 (`004bce2`), WS-P37 (`28ee961`) and WS-MIG
(`24dd07a`), the coordinator re-ran both runners on the merged tree:

- `node tests/run-all.js` — **exit 0, 55/55 test files passed, ALL GREEN.**
  Combined log: `tests/logs/run-all-2026-12-04T19-59-09-926Z.log`
  (timestamp is UTC; 2026-12-05 01:29 IST). The 8 new files since §1 are
  the WS-MIG Step 0–4 additions: `test-arch-input.js`,
  `test-arch-level-format.js`, `test-arch-save.js` (Step 0 wiring),
  `test-arch-levels-w123.js` (Step 1), `test-arch-input-live.js`,
  `test-arch-inline-sync.js` (Step 2), `test-arch-save-live.js`
  (Step 3), `test-arch-level-loader.js` (Step 4).
- `node tests/run-arch.js` — **exit 0, ALL ARCH PROTOTYPE TESTS GREEN
  (3 files).**
- Separately run (NOT in `run-all.js`): `tests/test-pp37.js` **PASS**,
  `tests/test-pp38.js` **PASS**, `tests/test-pp39.js` **PASS** — all
  three previously-open items now pass standalone at this tip. PP-37
  (Electron 45.6.1) and PP-38 (`.github/workflows/ci.yml` landed; see
  the PP-38 note in `RELEASE_CHECKLIST.md` — Actions allowance is still
  exhausted, so CI is a documented verified-local step) are closed by
  the merges recorded here.

## 1B. Results observed by WS-M4QUAL at tip (branch `ws-m4qual`, base `01811af` + this workstream's changes)

- `node tests/run-all.js` — **exit 0, 63/63 test files passed, ALL GREEN.**
  Combined log: `tests/logs/run-all-2026-12-05T11-58-22-837Z.log`
  (timestamp is UTC; 2026-12-05 17:28 IST). **286 individual `PASS`
  lines, 0 `FAIL` lines** in the combined log. Wall time ~387 s
  (6.4 min) on this VM. The 6 additions since the 57/57 baseline at
  `01811af` (re-run by WS-M4QUAL first: 57/57 green, log
  `tests/logs/run-all-2026-12-05T11-43-26-740Z.log`) are pp37/38/39
  (wired in — they pass now) and the new m4q1/m4q2/m4q3 tests.
- `node tests/run-arch.js` — **exit 0, ALL ARCH TESTS GREEN (8 files).**
  (Was 3 files; WS-M4QUAL extended the runner to all 8 arch files.)
- Full qualification write-up: `docs/release/M4_QUALIFICATION.md`
  (per-area verdicts, duplicate-legacy table, live Electron evidence,
  RC-02/03/06/11/13 dispositions). New defects PP-43/PP-44 found and
  fixed here; see `DEFECT_REGISTER.md`.

## 1C. Results observed by WS-M3REVAL at base `01811af` (re-run, not copied)


After the M4 push (`913e98e`, remote tip; local record `01811af`),
WS-M3REVAL re-ran the suite on the unmodified base tree, then again
after wiring pp37/38/39 into `run-all.js`:

- `node tests/run-all.js` on the unmodified tree — **exit 0, 57/57
  test files passed, ALL GREEN.** Combined log:
  `tests/logs/run-all-2026-12-05T11-43-18-262Z.log` (timestamp is
  UTC; 2026-12-05 17:13 IST). **268 individual `PASS` lines, 0
  `FAIL` lines.** Wall time ~347 s (5.8 min) on this VM. The 2 new
  files since §1A are the WS-W4FIX additions: `test-w4-mechanics.js`
  (`w4mech`) and `test-w4-wiring.js` (`w4wire`).
- `node tests/run-all.js pp37 pp38 pp39` (runner filter, after the
  wiring change) — **exit 0, 3/3 test files passed, ALL GREEN.**
- `node tests/run-all.js` after the wiring change (full run) —
  **exit 0, 60/60 test files passed, ALL GREEN.** Combined log:
  `tests/logs/run-all-2026-12-05T11-53-53-530Z.log`. **271
  individual `PASS` lines, 0 `FAIL` lines.** Wall time ~370 s
  (6.2 min). The wiring change adds only the 3 already-passing
  files (pp37/38/39); no game code changed between the 57/57 and
  60/60 runs.
- `node tests/run-arch.js` — **exit 0, ALL ARCH PROTOTYPE TESTS
  GREEN (3 files)** (re-run by WS-M3REVAL at `01811af`).
- Separately run (NOT in `run-all.js`): the live Electron probe
  (`tests/m3reval-live-probe.cjs` + `tests/m3reval-testbuild-check.cjs`)
  — PP-26 (both directions), PP-33, PP-35, PP-42 verified live on
  the Linux VM; see `docs/release/M3_REVALIDATION.md` §5 and
  `tests/evidence/m3reval-live-probe.json`.
## 1D. Results on the integrated tip (coordinator, branch `release/penguin-peaks-commercial-v1`)

After merging `ws-m4qual` (`42cc63b`) + `ws-m3reval` (`08d404f`) and the
ledger fixes (`38be9f4`), the coordinator re-ran the full suite on the
integrated tip:

- `node tests/run-all.js` — **exit 0, 63/63 test files passed, ALL GREEN.**
  Combined log: `tests/logs/run-all-2026-12-05T13-36-56-115Z.log`
  (timestamp is UTC; 2026-12-05 19:06 IST). The merged tree is the union
  of the two workstreams (pp37/38/39 wired + new m4q1/2/3); the PP-43
  collision was resolved by renumbering the CI defect to PP-45 (docs
  only — no test or game-code change between `08d404f` and `38be9f4`
  beyond `RELEASE_MISSION.md` + `CHANGELOG.md`).

## 1I. Results on the PP-65..69 fix-wave-2 integrated tip (coordinator, branch `release/penguin-peaks-commercial-v1`)

After merging `ws-ppfix2` (`30db5e9`, merged `41b6da8`) into the audit-integration tip (`f0e621b`), the coordinator re-ran the full suite on the merged tip:

- `node tests/run-all.js` — **exit 0, 71/71 test files passed, ALL GREEN.**
  Combined log: `tests/logs/run-all-2026-12-05T20-04-15-485Z.log`
  (timestamp is UTC; 2026-12-06 01:39 IST). Same 71 files as the 71/71
  tip (no new test files — the wave adds checks inside existing files:
  `pp63` +2, `w4wire` +3, `m4qual-records` +2, `pp55runtime` +4).
  Wall time ~5.6 min.
- `node tests/test-pp63.js` (standalone, on the worker tip) — **5/5
  PASS** (PP-65 cases: W5 start; W6 start + 5 units north — no foreign
  checkpoint active, `G.spawn` unchanged).
- `node scripts/validate-levels.js` — **all 12 level files + manifest
  OK** (PP-66 manifest change re-inlined; `app/index.html` ==
  `index.html` byte-identical).
- Worker probe (`/tmp/probe-ppfix2.cjs`, 8 checks, not committed):
  **8 FAIL on base `4b55530` → 8 PASS on the fixed tip.**
- Standalone repros still green on the worker tip: `test-pp49-repro.js`
  3/3, `test-pp51-repro.js` 2/2, `test-pp54-repro.js` PASS,
  `test-pp11.js` PASS.
- Register: PP-65/66/67/69 RESOLVED (69 scoped — `startGameAtWorld`
  spawns + goal-flag placement left for the Worlds 1–3 expansion);
  PP-63 now fully RESOLVED (all five live-entity loops gated). No new
  defects found by the worker (no candidate PP-71+).

## 1H. Results on the PP-47..61 fix-wave integrated tip (coordinator, branch `release/penguin-peaks-commercial-v1`)

After merging `ws-ppfix-engine` (`c4cf496`, merged `555d609`) + the
coordinator's follow-ups (`fadec89`: repro maintenance, proof-w4/w5
regeneration, register statuses), the coordinator re-ran the full suite
on the integrated tip:

- `node tests/run-all.js` — **exit 0, 71/71 test files passed, ALL GREEN.**
  Combined log: `tests/logs/run-all-2026-12-05T19-16-34-293Z.log`
  (timestamp is UTC; 2026-12-06 00:46 IST). The 2 additions since the
  69/69 tip are `pp63` (`tests/test-pp63.js`, 3 checks) and `pp55runtime`
  (`tests/test-pp55-runtime.js`, 6 checks) — see §2i. Wall time ~7 min.
- `node tests/live-electron-check.cjs` (coordinator, on the integrated
  tip) — **exit 0, `errorCount: 0`, `errors: []`** (PP-64 fixed; one
  earlier run showed a transient CDP eval stack trace, clean re-run
  confirms).
- `node tests/proof-w4.cjs` + `node tests/proof-w5.cjs` (coordinator
  independent re-runs on the fixed game) — **exit 0, 9/9 and 7/7
  sections PASS**; committed JSONs regenerated from those runs
  (`bestZone [8,8,8]` / `[8,8,8,8]`, leaked achievements absent).
- `node tests/proof-w6.cjs` (coordinator re-run 2026-12-06 on the merged
  tip) — **exit 0, 8/8 sections PASS**; committed `proof-w6.json`
  regenerated (PP-68: the pre-fix-wave file recorded the PP-47/PP-48
  leak, `bestZone [8,8,24,8,8]` + both leaked achievements — the only
  outcome-field differences vs the fresh run).
- `node tests/proof-system1.cjs` — **exit 1 by design** (`primary24=false`,
  0/3 seeds): the adventure is now the 12-level manifest campaign, so
  the old 24-fish primary route no longer wins (PP-53). NOT wired into
  `run-all.js`, so the suite stays green. A full-campaign-route successor
  prover is owed — see `INDEPENDENT_AUDIT_2026-12-06.md` §4.
- Independent audit (WS-AUDIT, base `fadec89`, report
  `docs/release/INDEPENDENT_AUDIT_2026-12-06.md`) re-ran the suite on
  its tip — **exit 0, 71/71 ALL GREEN** — and re-ran all 15 repro tests
  individually (pp47 4/4, pp48 2/2, pp49 3/3, pp50 4/4, pp51 2/2,
  pp52 4/4, pp53 2/2, pp54 4/4, pp55 2/2, pp57 5/6 — check 1 fails:
  12 ≠ 24 levels, content-blocked — pp61 4/4, pp63 3/3, pp55-runtime
  6/6, pp58 3 checks fail — 13-behind provenance, pp59 5/5, pp60 6/6,
  pp56 1 fail by design — no lazy loading). Six new defects filed
  PP-65..PP-70 (see `DEFECT_REGISTER.md`).

## 1G. Results observed by WS-W6 on branch `ws-w6` (base `d310b59` + this workstream's changes)

WS-W6 ran the full suite on the worktree tip after the World 6
wiring, the prover-derived par updates, the shot set, and the docs:

- `node tests/run-all.js` — **exit 0, 69/69 test files passed, ALL GREEN.**
  Combined log: `tests/logs/run-all-2026-12-05T16-16-14-071Z.log`
  (timestamp is UTC; 2026-12-05 21:46 IST). Wall time ~13 min.
  The 3 new files since §1F are the WS-W6 additions: `world6`
  (`tests/test-world6-levels.js`, 25 checks), `w6mech`
  (`tests/test-w6-mechanics.js`, 11 checks), `w6wire`
  (`tests/test-w6-wiring.js`, 12 checks) — see §2h.
- `node tests/run-arch.js` — **exit 0, ALL ARCH PROTOTYPE TESTS GREEN
  (8 files):** 13 level-loader checks passed (plus the other 7 arch
  files green).
- Separately run (NOT in `run-all.js`): `tests/proof-w6.cjs` — **all
  8 sections pass** (rune, mp, par 5/5 seeds, zero-damage, death 3/3,
  hazard wisp+unlit-path, save, visual F1–F5+F7) — see
  `tests/evidence/proof-w6.json`. This JSON is from the full
  no-filter run (all 8 sections populated in one run), not a
  partial-run artifact — the WS-W5 half-empty mistake is not
  repeated. `tests/shot-w6.cjs` — **12/12 shots** at 1920×1080 —
  see `tests/evidence/shot-w6.json`. One defect found in this
  workstream and left OPEN for a coordinator decision: PP-63 (W5 L3
  crab patrols across the W6 L1 entry pad; see `DEFECT_REGISTER.md`).
  One shot-script bug found and fixed during this workstream: the
  script wrote its JSON to `shot-w5.json` (clobbering the W5 evidence
  file); fixed to `shot-w6.json`, the W5 file restored from git, and
  the W6 JSON is the script's own output renamed to the correct
  filename (all 12 PNG byte sizes verified against the files).

## 1F. Results on the World 5 integrated tip (coordinator, branch `release/penguin-peaks-commercial-v1`)

After merging `ws-w5` (worker tip `f195256`) + the coordinator's
regenerated `proof-w5.json` (`8a1a9c8`), the coordinator re-ran the
full suite on the integrated tip:

- `node tests/run-all.js` — **exit 0, 66/66 test files passed, ALL GREEN.**
  Combined log: `tests/logs/run-all-2026-12-05T15-01-26-489Z.log`
  (timestamp is UTC; 2026-12-05 20:31 IST). The 3 additions since the
  63/63 tip are `world5` (25 checks), `w5mech` (13), `w5wire` (12).
- `node tests/proof-w5.cjs` (coordinator independent re-run) —
  **exit 0, all 7 sections PASS** (gust, par 5/5, zero, death, hazard,
  save, visual), log `/tmp/proof-w5-coord.log`. Note: the
  `proof-w5.json` committed by the worker was a save-only run
  artifact (6 of 7 sections empty); the coordinator regenerated it
  from the full run (`8a1a9c8`) before merging. One `pp09` flake in a
  partial run during WS-W5 did not reproduce; the full 66/66 run
  after it is green (see §1E).

**Per-file check counts below are the `  PASS` lines per file section
in the WS-P39 run-all log.** A file that prints a single summary line
(e.g. `PP-27: ALL PASS`) has 1 counted line but may run several
assertions inside; the count is what the log shows, nothing more.

## 1E. Results observed by WS-W5 on branch `ws-w5` (base `5d31d4a` + this workstream's changes)

WS-W5 ran the full suite on the worktree tip after the World 5
wiring, the prover-derived par updates, and the docs:

- `node tests/run-all.js` — **exit 0, 66/66 test files passed, ALL GREEN.**
  Combined log: `tests/logs/run-all-2026-12-05T14-53-49-526Z.log`
  (timestamp is UTC; 2026-12-05 20:23 IST). Wall time ~305 s (5.1 min).
  The 3 new files since §1D are the WS-W5 additions: `world5`
  (`tests/test-world5-levels.js`, 25 checks), `w5mech`
  (`tests/test-w5-mechanics.js`, 13 checks), `w5wire`
  (`tests/test-w5-wiring.js`, 12 checks) — see §2g.
- Separately run (NOT in `run-all.js`): `tests/proof-w5.cjs` — **all
  7 sections pass** (gust, par 5/5 seeds, zero-damage, death 3/3,
  hazard wind+crab+spikes, save, visual F1–F5+F7) — see
  `tests/evidence/proof-w5.json`; `tests/shot-w5.cjs` — **12/12 shots**
  at 1920×1080 — see `tests/evidence/shot-w5.json`. The `pp09`
  flake seen once in a partial `run-all.js world5 w5mech w5wire
  arch5 arch8 pp09` run (2026-12-05 ~20:22 IST) did not reproduce:
  `node tests/test-pp09.js` alone passed, and the full 66/66 run
  after it is green.

## 2. Files wired into `tests/run-all.js` (47 files at `07b7662`; 55 at `24dd07a` — the 8 additions are listed in §1A; 57 at `01811af` — the 2 additions are `w4mech` + `w4wire`; **63 at the integrated WS-M4QUAL + WS-M3REVAL tip** — pp37/38/39 wired plus new m4q1/2/3; see §1B/§1C; **66 on branch `ws-w5`** — the 3 additions are `world5` + `w5mech` + `w5wire`; see §1E)

### 2a. PP-01..PP-10 — M1 audit defects (base suite)

| File | Covers | Checks (PASS lines) | Status at `07b7662` |
|---|---|---|---|
| `tests/test-pp01.js` | Forced SwiftShader default removed; hardware GL by default (`main.js:13-22`) | 5 | PASS |
| `tests/test-pp02.js` | Accumulator fixed timestep + one gameplay clock | 13 | PASS |
| `tests/test-pp03.js` | Physical input sources tracked independently | 11 | PASS |
| `tests/test-pp04.js` | Rising-edge action events (ignore key auto-repeat) | 5 | PASS |
| `tests/test-pp05.js` | Centralized transient input/physics reset | 5 | PASS |
| `tests/test-pp06.js` | Pause freezes hazards + platform attachment survives | 5 | PASS |
| `tests/test-pp07.js` | Clear all input + auto-pause on focus loss | 6 | PASS |
| `tests/test-pp08.js` | Single-instance lock + validated saves with visible errors | 7 | PASS |
| `tests/test-pp09.js` | One canonical game source + deterministic web-demo sync (`app/index.html` ≡ `index.html`) | 9 | PASS |
| `tests/test-pp10.js` | Consistent tenths precision for medal times | 9 | PASS |

### 2b. PP-11..PP-26 — M3 Phase B fixes

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-pp11.js` | Per-world challenge mode (8-fish objective, own win condition/records, no adventure contamination) | 5 | PASS |
| `tests/test-pp12.js` | Atomic terminal transitions (fatal damage stops later event groups in the same step) | 5 | PASS |
| `tests/test-pp13.js` | Stall accounting: over-cap + over-step excess recorded; invalid runs earn no records | 7 | PASS |
| `tests/test-pp14.js` | Centralized `closeAllOverlays()` used by `resetGame()` | 5 | PASS |
| `tests/test-pp15.js` | `clearAllInput()` clears `slideHeld` + `G.sliding` on keyboard/touch/gamepad/blur/visibility loss | 5 | PASS |
| `tests/test-pp16.js` | Binding conflicts rejected/resolved; reserved keys rejected; restore defaults | 7 | PASS |
| `tests/test-pp17.js` | Rebinding capture state cleared before re-render; settings re-rendered on open | 5 | PASS |
| `tests/test-pp18.js` | Unified wind gain — mute-all silences the ambient loop | 5 | PASS |
| `tests/test-pp19.js` | Dash and slide mutually exclusive | 4 | PASS |
| `tests/test-pp20.js` | Jump release never mutates frozen (paused) sim state | 4 | PASS |
| `tests/test-pp21.js` | Touch + gamepad jump releases cut the jump like keyboard | 6 | PASS |
| `tests/test-pp22.js` | Controller navigation for all menus with focus states | 9 | PASS |
| `tests/test-pp23.js` | Save backup/recovery/quarantine; future-schema saves refused, never overwritten | 5 | PASS |
| `tests/test-pp24.js` | HUD fish bar clamped to 100%; per-level targets named correctly everywhere; collection is the campaign total (/99), never capped at 24 | 4 | PASS |
| `tests/test-pp25.js` | Binding allowlist + escaped labels close stored XSS (SEC-01) | 5 | PASS |
| `tests/test-pp26.js` | `window.__game` gated on `__PP_TEST_BUILD__`; production loads have no hook; `main.js` nav/permission guards | 5 | PASS |

### 2c. PP-27..PP-42 — WS-A findings fixed by WS-B (PP-37/38/39 excluded — see §4)

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-pp27.js` | Dash suspends gravity (jump fired mid-dash is a real dash-jump) | 1 | PASS |
| `tests/test-pp28.js` | Checkpoint trigger covers the whole island; level-from-z fallback | 3 | PASS |
| `tests/test-pp29.js` | Checkpoint crabs patrol the island west edge, not through the spawn | 2 | PASS |
| `tests/test-pp30.js` | HUD timer writes only when the displayed second changes | 1 | PASS |
| `tests/test-pp31.js` | Step-failure circuit breaker; failed backlog drained; R restarts | 2 | PASS |
| `tests/test-pp32.js` | WebGL failure guidance + retry; `onerror` explains renderer errors | 1 | PASS |
| `tests/test-pp33.js` | CSP meta tag present in both HTML files; game still loads | 2 | PASS |
| `tests/test-pp34.js` | `pack:win32` runs `build:info`; `build-info.json` tracked | 2 | PASS |
| `tests/test-pp35.js` | `PP_WIDTH`/`PP_HEIGHT` validated with fallback + clamp (320–7680) | 2 | PASS |
| `tests/test-pp36.js` | `stallSeconds` kept to microsecond precision (5 s stall records ≥4.5 s) | 2 | PASS |
| `tests/test-pp40.js` | `aria-live` regions on toast / achievement toast / teach | 1 | PASS |
| `tests/test-pp41.js` | Invulnerability blink cleared on win/game-over screens | 1 | PASS |
| `tests/test-pp42.js` | Slider drags apply settings live without rebuilding the panel | 2 | PASS |

### 2d. M2 vertical-slice tests

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-m2a-movement.js` | Movement + camera tuning (variable jump, coyote/buffer 0.16, air control, landing shadow, objective marker, camera look-ahead/occlusion) | 7 | PASS |
| `tests/test-m2b-slide.js` | Belly-slide prototype (hold X while moving) | 7 | PASS |
| `tests/test-m2c-settings.js` | Settings + accessibility (quality, render scale, volumes, mute, reduced shake/flash, remappable controls) | 9 | PASS |
| `tests/test-m2d-gamepad.js` | Controller support (Gamepad API, edge-triggered actions) | 7 | PASS |
| `tests/test-m2e-audio.js` | Audio + feedback (synthesized soundtrack, wind, independent volumes) | 6 | PASS |
| `tests/test-m2f-ui.js` | Progression + UI (toast queue, level select, objective line, small screens) | 5 | PASS |
| `tests/test-m2g-save.js` | Save + packaging (schema v2 migration, build identity, notices) | 6 | PASS |

### 2e. World 4 level data

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-world4-levels.js` | World 4 levels 1–3 validate under schema v1 (zero errors/warnings); geometric/reachability BFS with 0.92 safety factor; collapsing-gate proofs; 8 sabotage tests; 25 fish / 6 checkpoints / 3 goals | 17 | PASS |

### 2f. M4 qualification (WS-M4QUAL, 2026-12-05)

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-pp37.js` | Lockfile Electron ≥ 45.6.1 (was FAIL at `07b7662`, PASS standalone at `24dd07a`) — **wired into `run-all.js` by WS-M4QUAL** | 1 | PASS |
| `tests/test-pp38.js` | A CI workflow exists that runs the regression suite (was FAIL at `07b7662`, PASS standalone at `24dd07a`) — **wired into `run-all.js` by WS-M4QUAL** | 1 | PASS |
| `tests/test-pp39.js` | All 12 §25 ledger documents exist (was FAIL before WS-P39) — **wired into `run-all.js` by WS-M4QUAL** | 1 | PASS |
| `tests/test-m4qual-lifecycle.js` | Lifecycle: build-once entity counts, repeated restarts/world starts (no rebuild/leak), restart resets (fish/bridges/checkpoints), successive world spawns, pause freezes sim + resume, W4 chain restart (new, m4q1) | 6 | PASS |
| `tests/test-m4qual-recovery.js` | Error recovery: PP-43 invalid-world rejection, unknown level ids, corrupt level JSON refused, manifest completeness, unknown saved level records dropped (PP-52), corrupt-save quarantine (new, m4q2) | 6 | PASS |
| `tests/test-m4qual-records.js` | Campaign records: PP-44 migration onto real level ids, W4 record survives reload, full W4 win records + worldBest[4] survive reload, slower replay never overwrites bests (new, m4q3) | 3 | PASS |

### 2g. World 5 level data + wind mechanic + wiring (WS-W5, 2026-12-05)

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-world5-levels.js` | World 5 levels 1–3 validate under schema v1 + W5 delta (zero errors/warnings); geometric/reachability BFS with 0.92 safety factor; wind rules (lull ≥ 2.5 s, 1-second drift, checkpoint/enemy shelter, fish ≥ 1.5u from edge in wind direction, updraft target band); cross-file chain incl. L1 entry == W4L3 goal; 14 sabotage tests; 26 fish / 6 checkpoints / 3 goals | 25 | PASS |
| `tests/test-w5-mechanics.js` | Wind prototype arena: push magnitude = strength for all four directions, zero in shelter (control drifts 0.97u), updraft lift + vy cap, tailwind +1.02u / headwind −1.02u on the same jump, telegraph window + signal + tilt + blade spin, pause (KeyP) and focus-loss (blur) freeze with resume | 13 | PASS |
| `tests/test-w5-wiring.js` | World 5 wiring: geometry (26 fish, 6 checkpoints, 31 platforms, 6 crabs, 1 spike, 8 shelter platforms, 12 wind zones), lock, start state, pickup/objective, L1→L2 chain (6/7 no advance, 7/7 advances, L2 teach toast), L2→L3→win + `worldBest[5]` + `ACH_BLIZZARD_RIDGE` + save round-trip, `ACH_RIDGE_SECRETS`, theme bands, restart returns to the World 5 start (PP-51), Collection panel (50/99 campaign total), W4-win unlocks W5, gameOver "World 5 of 6" | 12 | PASS |

Separately run (NOT in `run-all.js`): `tests/proof-w5.cjs` — the
input-driven World 5 prover (7 sections: gust, par, zero, death,
hazard, save, visual; all pass — see `tests/evidence/proof-w5.json`)
and `tests/shot-w5.cjs` — the 12-shot 1080p screenshot set
(`tests/evidence/shot-w5-*.png`, `tests/evidence/shot-w5.json`).
Par times from the prover's 5-seed run (2026-12-05): L1 18.10–19.03 s
(gold 19, silver 20); L2 17.15–18.08 s (gold 18, silver 19); L3
18.28–18.32 s (gold 19, silver 20).

### 2h. World 6 level data + rune mechanic + wiring (WS-W6, 2026-12-05)

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-world6-levels.js` | World 6 levels 1–3 validate under schema v1.1 + W6 delta (zero errors/warnings); geometric/reachability BFS over (platform, litMask) states with 0.92 safety factor; rune rules (order gate scoped per level, `lights`/`litBy` completeness, wisp patrol never overlaps a checkpoint rect, fish ≥ 1.5u from edge, moving-platform fish stays over platform at every phase); cross-file chain incl. L1 entry == W5L3 goal; 14 sabotage tests (incl. full order reversal + self-hosted rune deadlock); 24 fish / 6 checkpoints / 3 goals / 7 runes / 8 lit segments | 25 | PASS |
| `tests/test-w6-mechanics.js` | Rune prototype arena: step order, relighting, respawn reset, PP-62 order-gate scoping (per-level, not global), wisp drift (never enters a checkpoint island); 6-1 prototype review verdict KEEP runes (GDD §13 Q4 fallback not needed) | 11 | PASS |
| `tests/test-w6-wiring.js` | World 6 wiring: geometry (24 fish, 6 checkpoints, 31 platforms, 6 wisps, 0 crabs, 7 runes), lock, start state, pickup/objective, L1→L2 chain (5/6 no advance, 6/6 advances, L2 teach toast), L2→L3→win + `worldBest[6]` + `ACH_AURORA_ISLES` + save round-trip, `ACH_AURORA_SECRETS`, theme bands, restart returns to the World 6 start (PP-51), Collection panel (48/99 campaign total), W5-win unlocks W6, W6-win does NOT unlock 7, gameOver "World 6 of 6" | 12 | PASS |

Separately run (NOT in `run-all.js`): `tests/proof-w6.cjs` — the
input-driven World 6 prover (8 sections: rune, mp, par, zero, death,
hazard, save, visual; all pass — see `tests/evidence/proof-w6.json`)
and `tests/shot-w6.cjs` — the 12-shot 1080p screenshot set
(`tests/evidence/shot-w6-*.png`, `tests/evidence/shot-w6.json`).
Par times from the prover's 5-seed run (2026-12-05): L1 16.63–21.68 s
(gold 17, silver 22); L2 22.98–31.97 s (gold 23, silver 32); L3
29.30–43.02 s (gold 30, silver 44 — wide spread is wisp-wait
variance). One defect found + fixed in this workstream: PP-62 (rune
order gate was global across all built levels; scoped per level —
see `DEFECT_REGISTER.md`). One finding, not a defect: the secret
ledges are single-jumpable (knife-edge, via the 0.55 landing
tolerance) — see `WORLD6_MECHANICS.md` §6.

### 2i. PP-47–PP-64 fix wave — generic runtime + PP-63 (WS-PPFIX-ENGINE, 2026-12-05)

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-pp63.js` | PP-63: World 6 entry pad safe for 10 s where the W5 crab patrols (hearts stay 3); no W5 fish taken during a W6 L1 completion (incl. the secret fish above the pad); generality — no enemy from any other world moves during World 6 play while the sim runs (new, pp63) | 3 | PASS |
| `tests/test-pp55-runtime.js` | PP-55 generic runtime: registry IS the manifest (12 levels / 6 worlds, manifest order), per-world functions gone from the runtime surface (compat aliases only), totals/names from level data (99 fish, 8/8/8/25/26/24), next/prev/isFinalLevel/worldOfLevel, medalFor gold/silver/bronze (incl. default par), themeFor + levelAtZ (incl. gap null and overlap current-level-wins) (new, pp55runtime) | 6 | PASS |

## 3. Arch prototype tests (`tests/run-arch.js` — wired into `run-all.js` since WS-MIG Step 0; WS-M4QUAL extended `run-arch.js` from 3 files to all 8)

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-arch-level-format.js` | Schema v1: `parseLevel` validation, normalization, worked-example fixture | 15 | PASS |
| `tests/test-arch-input.js` | `src/input.js` InputState (PP-03/15/16/21 abstractions) | 12 | PASS |
| `tests/test-arch-save.js` | `src/saveStore.js` save v3: migration, backup/corruption/future-schema, valid-run rule | 13 | PASS |
| `tests/test-arch-levels-w123.js` | Worlds 1–3 JSON == the former hard-coded world (Step 1 cross-check) | — | PASS |
| `tests/test-arch-inline-sync.js` | Inline copies in `app/index.html` byte-identical to `src/*.js` + `src/levels/*.json` (Step 2) | — | PASS |
| `tests/test-arch-input-live.js` | InputState adopted in the live game (Step 2) | — | PASS |
| `tests/test-arch-save-live.js` | SaveStore adopted in the live game: v1/v2→v3, corrupt, future-schema (Step 3) | 7 | PASS |
| `tests/test-arch-level-loader.js` | `buildLevel` contract + live-game diff per world, W1–W4 (Step 4) | 11 | PASS |

**Wiring (corrected 2026-12-05, WS-M4QUAL):** all 8 arch files ARE
wired into `run-all.js` (arch1–arch8) since WS-MIG Step 0–4, and
`tests/run-arch.js` now runs all 8 as the focused subset (it
previously ran only the 3 prototype files — a stale list fixed by
WS-M4QUAL). The "wiring gap" paragraph that used to sit here referred
to tip `07b7662` and is obsolete.

## 4. Test files that were NOT wired into `run-all.js` (historical — closed by WS-M3REVAL)

(Corrected 2026-12-05, WS-M4QUAL: pp37/38/39 are now wired — see §2f.
The remaining unwired files are the WS-A evidence repros and the
manual live drivers; see `docs/release/M4_QUALIFICATION.md` §9 for the
per-file stale-vs-live analysis.)

| File | Covers | Status when run standalone at `07b7662` | Why unwired |
|---|---|---|---|
| `tests/test-pp11-evidence.js` … `test-pp26-evidence.js` (16 files) | WS-A pre-fix repro scripts | 5 still "fail" on the current tree (pp11/12/16/22/26 — stale repros encoding pre-fix behaviour, NOT live defects), 11 pass (duplicating the wired `test-ppNN.js` tests) | Superseded by the wired regression tests; see M4_QUALIFICATION.md §9 |
| `tests/proof-*.cjs`, `tests/live-electron-check.cjs`, `tests/shot-w4.cjs` | Manual live provers / Electron drivers | Run on demand, not in CI | Slow (minutes) / need Xvfb + display; `run-all.js` stays headless |

**Update (WS-M3REVAL, 2026-12-05):** all three now PASS standalone
at `01811af` and are WIRED into `run-all.js` (60/60 full run, §1B).
The table above is retained as the historical record of why they
were unwired. Note: `test-pp37.js` is a dated assertion (floor
45.6.1) — update its floor when a newer stable ships.

## 5. PP-39 re-check (after this workstream)

WS-P39 re-ran `node tests/test-pp39.js` after writing the seven
missing ledger documents (2026-12-05, worktree `pp-p39`, base
`07b7662`). Actual output:

```text
PP-39 — missing §25 ledger documents
  PASS all 12 §25 ledger documents exist under docs/release/

ALL CHECKS PASSED
```

Exit code 0. **PP-39's test now PASSES.** (Corrected 2026-12-05,
WS-M4QUAL: the test IS now wired into `run-all.js` — see §2f. The
"not wired" note above is obsolete.) The test file's own header comment
still says "9 missing" — that comment describes the state at WS-A's
base `98ddc0e` and is now stale; the count correction is recorded in
`RELEASE_MISSION.md` (WS-P39 record).

## 6. Evidence-only / driver files (not regression tests)

These files are not counted in any suite total. They are proof drivers
and repro scripts; do not merge their results into the suite counts.

| File | Purpose | Evidence |
|---|---|---|
| `tests/test-pp11-evidence.js` … `test-pp26-evidence.js` (16 files) | WS-A failing repro scripts proving PP-11..PP-26 were present on base `98ddc0e` (each failed as designed pre-fix) | `DEFECT_REGISTER.md` per-defect rows |
| `tests/test-pp27.js` … (repro role) | WS-A repro scripts for PP-27..PP-42; wired into `run-all.js` on fix (see §2c) | `DEFECT_REGISTER.md` |
| `tests/proof-system1.cjs` | Deterministic sim: 24/24 route on 3 seeds, death/checkpoint, slide, micro-measurements — **STALE BY DESIGN (PP-53)**: exits 1 on the current tip (`primary24=false`, 0/3 seeds); a full-campaign-route successor prover is owed | `tests/evidence/proof-system1.json`; `COMPLETABILITY_PROOF.md` §1 (historical WS-D run only) |
| `tests/proof-live.cjs` | Live CDP driver, modes (a/b/c/h/i) — best 5/20 fish live | `tests/evidence/proof-live-*.json` + PNGs; `COMPLETABILITY_PROOF.md` §3 |
| `tests/proof-live-smoke.cjs` | Live smoke: title, Start click, walk, 0 console errors, 2.4 fps SwiftShader | `tests/evidence/proof-live-smoke.json` |
| `tests/proof-live-stopped.cjs` | Stopped-calibrated live driver: jump17 4/5, chain to CP1 | `tests/evidence/proof-live-stopped-*.json` + PNGs; `LIVE_DRIVER_D2.md` |
| `tests/live-electron-check.cjs` | Live Electron check (PP-26 test-build flag injection) | `DEFECT_REGISTER.md` PP-26 row |
| `tests/harness.js` | Node `vm` harness loading the real inline game JS (stubs THREE) | Used by every `test-*.js` file |

## 7. What is NOT covered by any automated test

- **Real Windows execution** of the packaged `.exe` (owner-gated).
- **60 FPS on hardware** (unmeasured; see `PERFORMANCE_REPORT.md`).
- **Sound by ear, real gamepad, human playtest, phone touch tap**
  (owner-gated; `OWNER_ACTIONS.md`).
- **Live drag of the Settings sliders** (PP-42: harness DOM cannot
  model `innerHTML` detachment; needs one real-browser drag).
- **Live CSP check** (PP-33: needs one live Electron run to confirm
  the CSP does not block the bundled `three.min.js`).
- **Live `PP_WIDTH` garbage-value launch** (PP-35: code-path proof only).
- **Real screen-reader pass** (PP-40: test asserts the regions exist,
  not that a reader announces them well).
- **Worlds 5–8 levels** (no level files exist; designs only).
- **`npm audit`** (registry 403 in this sandbox; PP-37).
- **Soak testing** (no soak test recorded).
- Rendering itself: the harness stubs THREE, so no test exercises real
  WebGL rendering (`ARCHITECTURE.md` §8 risk).

## 8. How to run

```sh
node tests/run-all.js     # 60 files (57 + pp37/38/39, wired by WS-M3REVAL); exit 0 only when all pass; log in tests/logs/
node tests/run-arch.js    # 3 prototype files, 40 checks; exit 0 only when all pass
node tests/test-pp37.js   # PASS at 01811af (Electron 45.6.1); now wired into run-all.js
node tests/test-pp38.js   # PASS at 01811af (workflow landed); now wired into run-all.js — see PP-38 note: Actions allowance exhausted
node tests/test-pp39.js   # PASS once all 12 §25 docs exist; now wired into run-all.js
npm test                  # == node tests/run-all.js (package.json)
```

Note: running the suite regenerates `build-info.json` (via the m2g
test) with a fresh timestamp, so the tree shows it dirty after suite
runs. That is by design (`DEFECT_REGISTER.md` PP-34 row); the pack
script regenerates it fresh at packaging time.
