# Penguin Peaks — Test Matrix

**Branch:** `release/penguin-peaks-commercial-v1` · **Base commit:** `24dd07a`
(M4 merged tip; §1 records the `07b7662` observation, §1A the merged tip)
· **Date:** 2026-12-05 · **Author:** WS-P39 (M4, PP-39), updated by the M4
coordinator after the WS-P37/WS-MIG merges
**Runners:** `tests/run-all.js` (regression suite), `tests/run-arch.js`
(Phase C prototype, standalone; its 3 test files are ALSO wired into
`run-all.js` since WS-MIG Step 0).

**Current suite total (WS-PP154, 2026-12-09, PP-154 follow-up):** `node
tests/run-all.js` — **145/145 test files on the frozen candidate
`3477abf5cf9ed1c0aca727d87e90b2336c712c3b`** (full-suite acceptance run on the fix content, log
`tests/logs/run-all-2026-12-09T12-07-54-442Z.log`; prior: 145/145 ALL GREEN in ONE clean run on the WS-PP138 fix tip, log
`tests/logs/run-all-2026-12-09T11-27-13-259Z.log`). The NEW6 wave (PP-146..PP-153, 140/140 on the frozen
candidate `9904a5b`) and the FIX9 additions (`pp154` + `pp157` +
`pp158` + `pp160` + `pp162`) are recorded in §2t. Previous headline
(WS-FIX8: 130/130 on `c2ac486`, 131/131 on the FIX8 tip) is superseded
history. The per-section totals below
are dated run records at their own tips — history, not the current
total.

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
  (Electron pinned 45.5.0, behind 45.6.1 — at that tip; the pin is
  now 45.6.1, PP-37 CLOSED 2026-12-07, and `test-pp37.js` is green
  in the current suite), `tests/test-pp38.js`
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

## 1J. Results observed by WS-ARCH2 (branch `ws-arch2`, base `0218809` + this workstream's changes)

Generic-architecture completion (brief §8) + PP-94 fix:

- `node tests/run-all.js` — **exit 0, 86/86 test files passed, ALL GREEN.**
  Combined log: `tests/logs/run-all-2026-12-06T18-18-12-267Z.log`
  (timestamp is UTC; 2026-12-06 23:48 IST). 86 files = the base 84 +
  the 2 new ones (`pp94`, `arch9`). Wall time ~10.6 min (VM loaded
  by parallel workstreams).
- `node tests/run-arch.js` — **9/9 files green** (arch1–arch9).
- `node tests/test-pp94-repro.js` (standalone) — **5/5 PASS** (was 1
  FAIL + 1 control PASS on the base: the `_LEVEL_VARS` literal is
  gone, the registry is the generated block, `--check` reproduces
  `app/index.html` byte-for-byte, the live-game registry IS the
  manifest in order, the boot-time guard throws on short/mis-ordered
  registries).
- `node tests/test-arch-generic.js` (standalone) — **8/8 PASS** (no
  `level.world === N` branch; crystal flag on/off/flip drives the
  spike/crab opts; no z-threshold fish zone; registry-driven helpers,
  achievements, controller nav).
- `node scripts/validate-levels.js` — **all 12 level files +
  manifest OK** (World 4 `theme.crystal` flag validates as a boolean).
- `node scripts/validate-release.js` — **FAIL by design** (PP-84
  gate: 12/24 levels, 6/8 worlds — campaign incomplete, not a
  regression).
- Drift proof (ad hoc, file restored): swapping two registry entries
  makes `inline-levels.cjs --check` exit 1 with the divergence
  offset; re-running the generator restores the exact bytes (sha256
  unchanged). `app/index.html` == `index.html` byte-identical
  (`cmp` clean after `sync-web-demo.js`).
- Real-Electron boot probe (`tests/proof-live-smoke.cjs` + CDP boot
  probe) did NOT complete in this session — `window.__game`
  undefined after 30 s, no captured page exception — but pristine
  base `0218809` fails identically (same probe, same smoke script),
  so this is an environment failure, not a regression from this
  wave; re-probe in a clean session.
- Register: PP-94 RESOLVED (see `DEFECT_REGISTER.md`). No new
  defects filed (no candidate PP-101+).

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

## 1L. Results observed by WS-CAMP78B on branch `ws-camp78b` (base `1c8ef72` + this workstream's changes)

WS-CAMP78B landed Worlds 7–8 (6 levels, 54 fish, shifted −307 into
the reserved re-zed bands) and re-based every hardcoded campaign
total in the suite to the 24-level / 207-fish campaign. Full
verification on the worktree tip:

- `node tests/run-all.js` — **exit 0, 98/98 test files passed, ALL
  GREEN.** Combined log:
  `tests/logs/run-all-2026-12-07T00-44-50-863Z.log` (timestamp is UTC;
  2026-12-07 06:14 IST). The 2 new files since the `1c8ef72` base
  (96/96) are the WS-CAMP78B additions: `world7`
  (`tests/test-world7-levels.js`, 27 checks) + `world8`
  (`tests/test-world8-levels.js`, 28 checks) — see §2n/§2o. The
  first full run on this tip was 104/104 — `world7`/`world8` had
  been listed 4× each in `run-all.js` by a rebase-script duplication
  (each file ran 4× and passed 4×); caught in independent review,
  deduped to one listing each, re-run 98/98.
- `node tests/run-arch.js` — **exit 0, ALL ARCH PROTOTYPE TESTS
  GREEN (9 files).**
- `node scripts/validate-levels.js` — **"All 24 level file(s)
  valid."**
- `node scripts/validate-release.js` — PASS manifest (8 worlds,
  24 levels), PASS levels-valid, **PASS campaign-complete: 24/24
  levels, 8/8 worlds**, PASS no-orphans. RELEASE GATE: PASS —
  the PP-84 gate now passes (it FAILED 18/24 at the base).
- Separately run (NOT in `run-all.js`): `tests/proof-w7.cjs` — **all
  8 sections pass** (rune, mp, par 5/5 seeds, zero-damage, death 3/3,
  hazard, save, visual F1–F5) — see `tests/evidence/proof-w7.json`;
  `tests/proof-w8.cjs` — **all 9 sections pass** (wind, rune, par
  5/5 seeds, zero-damage, death 3/3, hazard, save, ending, visual
  F1–F5) — see `tests/evidence/proof-w8.json`. Both JSONs are from
  full no-filter runs after the prover-derived par updates.
  First proof-w7 run failed rune/zero/death (phase-fragile crab
  waits + an un-remapped `cpIndex`); hardened and re-run — see
  `COMPLETABILITY_PROOF.md` §8e. `tests/proof-system1.cjs` — **3/3
  seeds CHAINED** (the 9-level W1–3 adventure walk, no regression
  from the landing). One defect filed in this workstream: **PP-106**
  (`pillar` decor is schema-valid but unbuildable; renumbered from
  CAMP78's PP-101 — see `DEFECT_REGISTER.md`).

## 2. Files wired into `tests/run-all.js` (47 files at `07b7662`; 55 at `24dd07a` — the 8 additions are listed in §1A; 57 at `01811af` — the 2 additions are `w4mech` + `w4wire`; **63 at the integrated WS-M4QUAL + WS-M3REVAL tip** — pp37/38/39 wired plus new m4q1/2/3; see §1B/§1C; **66 on branch `ws-w5`** — the 3 additions are `world5` + `w5mech` + `w5wire`; see §1E; **86 on branch `ws-arch2`** — the 2 additions are `pp94` + `arch9`; see §1J; **94 on branch `ws-camp123`** — the 1 addition is `world123`; see §2l; **96 on branch `ws-rez`** — the 2 additions are `striporder` + `spawncheck`; see §2m; **98 on branch `ws-camp78b`** — the 2 additions are `world7` + `world8`; see §1L; **106 on branch `ws-fix2`** — the 8 additions are `pp108` … `pp115`; see §2q; **109 on branch `ws-cx`** — the 3 additions are `pp117` … `pp119`; see §2r; **113 on branch `ws-prod`** — the 4 additions are `pp106`, `pp122`, `pp123`, `prodsaveupg`; see §2s; **114 on the integrated tip** — the 1 addition is `campaign` (wired green by WS-FIX3); see §1M)
## 1M. Full-campaign prover (WS-PROVER, 2026-12-07, base `88c57a3`; wired green by WS-FIX3, 2026-12-07)

The full 24-level / 207-fish campaign prover (`tests/proof-campaign.cjs`,
wired into `run-all.js` as `campaign` by WS-FIX3 2026-12-07 after
PP-120 was fixed and the deaths section passed 24/24 — the
coordinator's 2026-12-07 condition for wiring). It plays the entire
campaign end-to-end in the `vm` harness with genuine keyboard input
(no teleporting, no injected state in the campaign runs). Evidence:
`tests/evidence/proof-campaign.json`. Full report:
`docs/release/PROVER_REPORT.md`.

- **Boot (Layer 1):** manifest == registry == disk (24 levels, 234
  platforms, 207 fish, 40 checkpoints, 46 enemies) — **PASS**.
  `scripts/validate-levels.js` "All 24 level file(s) valid";
  `scripts/validate-release.js` PASS; `striporder`/`spawncheck` PASS.
- **Campaign (Layer 2, core):** completionist **WON 3/3 seeds,
  207/207 fish, 2 hearts** (12345: 595.83 s; 7: 590.10 s; 999:
  593.55 s); mandatory **WON 3/3 seeds, 183/183, 183/183, 182/182
  fish, 2 hearts** (expected = fishRequired 180 + route secrets).
  **PASS.**
- **Deaths (Layer 2):** forced fall at every checkpoint region, seed
  12345 — **24/24 levels PASS** (WS-FIX3 re-run 2026-12-07; respawn
  proven at every checkpoint of all 24 levels, every level completes
  with at least `fishRequired` after the falls). The 4 first-run
  continuation failures are fixed: W6-L2/L3 were game defect PP-121
  (respawn rune reset + order gate soft-lock; `litOnce` fix + W6-L3
  re-light detour), W7-L3 was a late hook firing (prefix never called
  `onLegEnd`), W8-L2 was `forceFall` mistaking a crab hit for a fall;
  goal-checkpoint falls are judged against the live spawn. See
  `PROVER_REPORT.md` for the corrected root causes.
- **Interrupt (Layer 2):** pause/resume **PASS**; save+reload
  mid-campaign **PASS**; replay of a completed level **PASS**
  (`lifetimeFish` is cumulative, 207 → 215 on replay). Save
  persistence **PASS** (`all24Records` true; W5-L3 `bestFish` 9 —
  PP-120 RESOLVED by WS-FIX3 2026-12-07).
- **Layer 3 (live driver):** `tests/proof-live-driver.cjs` — real
  input into the real Electron app PROVEN (7 attempts, 0 console
  errors); full W1-L1 live completion NOT proven at 0.4–2 FPS on this
  VM. Driver is READY for a faster machine.
- **Per-world provers re-run on the 24-level tree (2026-12-07):**
  `proof-w5.cjs` **ALL PASS** (gust/par/zero/death/hazard/save/
  visual); `proof-w4.cjs` mp/par/zero/death **FAIL** (known owed
  items reproduce bit-for-bit: seed-2026 L3 MP fish #6 ride, death L3);
  `proof-w6.cjs` par **FAIL** 4/5 (seed 2026 L3 fish #5 + rune-3),
  all else PASS; `proof-w123.cjs` **18/18 PASS**;
  `proof-system1.cjs` standalone route **PASS** after the L2/L3 LEGS
  delegation to `proof-w123.cjs` (its inline copies had gone stale).
- **Defects filed/fixed:** **PP-120** (W5-L3 save under-reports
  `bestFish`) — FIXED by WS-FIX3 2026-12-07 (fish-pickup re-record);
  **PP-121** (W6-L2/L3 CP1-fall soft-lock) — filed + FIXED by WS-FIX3
  2026-12-07 (`litOnce` order progress). One latent harness bug fixed
  in the same work: bare `G` in `proof-w6.cjs runL3`
  (`ReferenceError` when a deaths run won with fewer than all fish).

## 2. Files wired into `tests/run-all.js` (47 files at `07b7662`; 55 at `24dd07a` — the 8 additions are listed in §1A; 57 at `01811af` — the 2 additions are `w4mech` + `w4wire`; **63 at the integrated WS-M4QUAL + WS-M3REVAL tip** — pp37/38/39 wired plus new m4q1/2/3; see §1B/§1C; **66 on branch `ws-w5`** — the 3 additions are `world5` + `w5mech` + `w5wire`; see §1E; **86 on branch `ws-arch2`** — the 2 additions are `pp94` + `arch9`; see §1J; **94 on branch `ws-camp123`** — the 1 addition is `world123`; see §2l; **96 on branch `ws-rez`** — the 2 additions are `striporder` + `spawncheck`; see §2m; **98 on branch `ws-camp78b`** — the 2 additions are `world7` + `world8`; see §1L; **99 on branch `ws-prover`** — the 1 addition is `campaign` (`tests/proof-campaign.cjs`); see §1M; **109 on branch `ws-cx`** — the 3 additions are `pp117` … `pp119`; see §2r; **110 on branch `ws-fix3`** — the 1 addition is `campaign` (`tests/proof-campaign.cjs`, wired green 2026-12-07 after PP-120 + deaths fixes); see §1M; **114 at the frozen candidate `8f6f3a1`** — the 4 additions are `pp97` + `pp122` + `pp123` + `prodsaveupg` (WS-PROD, 113/113 on the PROD tip; see §2s). WS-FIX4 re-ran the full suite on the fixed tip 2026-12-07: **114/114 ALL GREEN** (log `tests/logs/run-all-2026-12-07T11-01-40-844Z.log`); the fixed-tip results are recorded in `PP_FIX4_PUSH_MANIFEST.md` (audit dir). **130 at the frozen candidate `c2ac486`** — the 2 additions are `cx2restart` + `cx2playagain` (WS-CX2, 130/130 on the merged tip; 130/130 holds across a suite run + standalone pp134 re-run — see the WS-FIX8 currency note in `RELEASE_CHECKLIST.md`). WS-FIX8 adds `pp127pin` (131 files at the WS-FIX8 tip; 131/131 ALL GREEN in ONE clean run on the WS-FIX8 tip (log `tests/logs/run-all-2026-12-08T05-58-35-616Z.log`; 989 PASS lines; the 15 FAIL lines in the log are the pp133/pp134 negative-control outputs — sabotaged packs correctly rejected). The pp134-re-run qualifier is now LIFTED: PP-145 landed the clean single run.). **140 at the frozen candidate `9904a5b`** — the 8 additions are `pp146` … `pp153` (WS-NEW6, 140/140 on the NEW6 tip; see §2t). **145 on the WS-FIX9 tip** — the 5 additions are `pp154` + `pp157` + `pp158` + `pp160` + `pp162` (REAUDIT-A + REAUDIT-B fix wave; see §2t).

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
| `tests/test-pp55-runtime.js` | PP-55 generic runtime: registry IS the manifest (18 levels / 6 worlds, manifest order), per-world functions gone from the runtime surface (compat aliases only), totals/names from level data (153 fish, 26/26/26/25/26/24), next/prev/isFinalLevel/worldOfLevel, medalFor gold/silver/bronze (incl. default par), themeFor + levelAtZ (incl. gap null and overlap current-level-wins) (new, pp55runtime) | 6 | PASS |
| `tests/test-pp85-92.js` | PP-85..PP-92 (WS-D85): D-pad nav reaches lvlBtn5/6 + manifest-derived nav list; pad disconnect (poll path) clears jump/dash held + queues while a held keyboard key survives; jump-cut only on last-source release (pad + touch, PP-21 guard); PP-88 world isolation — shared pad grounds on the current world's copy, foreign platforms unboardable, only the current world's moving platforms move, foreign runes cannot light (current world's still lights); PP-89 migration preserves fish counts, never invents completion; PP-90 restart resets wind `_wasActive` (onset re-fires); PP-91 return-to-title from pause + results (incl. controller nav); PP-92 intro/toast derived from campaign data (new, pp8592) | 16 | PASS |

### 2j. WS-ARCH2 — generic architecture completion + PP-94 (2026-12-06)

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-pp94-repro.js` | PP-94: registry GENERATED from the manifest (no `_LEVEL_VARS` literal; generated markers present; `inline-levels.cjs --check` reproduces `app/index.html` byte-for-byte; live-game registry IS the manifest in order; boot-time guard throws on short/mis-ordered registries) (new, pp94) | 5 | PASS |
| `tests/test-arch-generic.js` | Brief §8 generic architecture: no `level.world === N` branch in `src/*.js` or `app/index.html`; crystal spikes/crabs driven by the `theme.crystal` flag (on/off/flip); no z-threshold fish zone (`zone:world`); registry-driven helpers (`worldLevels`/`totalFish`/`themeFor`), achievements from the manifest, start-screen `navList` lists every manifest world (new, arch9) | 8 | PASS |

## 3. Arch prototype tests (`tests/run-arch.js` — wired into `run-all.js` since WS-MIG Step 0; WS-M4QUAL extended `run-arch.js` from 3 files to all 8; WS-ARCH2 to all 9)

### 2k. PP-93/95–100 fix wave (WS-F93, 2026-12-06)

PP-94 was wired separately by WS-ARCH2. The seven repro
tests were renamed `test-ppNN-repro.js` → `test-ppNN.js` and wired
into `run-all.js` on fix. Two TEST CORRECTIONS (PP-35 class) are
documented in the test files and `DEFECT_REGISTER.md`: pp95's
`focusedIds()` press budget 14→20, and pp100's SEC-08 check
(regex → findings-table Status cell).

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-pp93.js` | PP-93: backup recovery refuses malformed objects (nonsense / bare-v3 / junk-fields backups → `'corrupt'`); genuine v3 recovers with progress intact; array / future-schema backups stay refused; game path `G.saveRecovered` stays false for a nonsense backup (new, pp93) | 7 | PASS |
| `tests/test-pp95.js` | PP-95: controller settings nav reaches all 20 focusable stops (quality buttons, 3 sliders, 3 checkboxes, 9 rebind buttons, restore/fullscreen/close); D-pad left/right adjusts a focused slider (new, pp95) | 4 | PASS |
| `tests/test-pp96.js` | PP-96: rejected key bindings (reserved key, sole-binding conflict, invalid key) clear the capture prompt and show the kept binding; valid rebind still works (PP-17 control) (new, pp96) | 3 | PASS |
| `tests/test-pp97.js` | PP-97: position and authoritative progression agree — crossing the W1 goal with 0 fish advances `G.level`/`G.levelId` together without unlocking World 2; standing on the W2 goal with its 8 fish completes W2; backtracking south re-adopts the earlier level (new, pp97) | 3 | PASS |
| `tests/test-pp98.js` | PP-98: a same-music level with its own palette applies the palette (theme identity, not soundtrack identity); the melody does not restart when only the palette changes (new, pp98) | 2 | PASS |
| `tests/test-pp99.js` | PP-99: a 10-tick slider drag performs 0 primary persistence writes (250 ms trailing debounce; flush on `change` / panel close); the value still applies live on every tick (new, pp99) | 3 | PASS |
| `tests/test-pp100.js` | PP-100: `pack:win32` enables `--asar` + `--ignore` (tests/docs/scripts/src/assets/.github/dist, root demo files); `@electron/fuses` step exists; the minimal-file policy doc exists and SEC-08 is CLOSED in `SECURITY_REPORT.md`; control: packager + ProductName stamping (new, pp100) | 5 | PASS |

### 2l. Worlds 1–3 expansion (WS-CAMP123, 2026-12-07)

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-world123-levels.js` | Worlds 1–3 levels 2–3 validate under schema v1 (zero errors/warnings); mode-restricted reachability BFS with 0.92 safety factor; entry-pad chain (annex); gold-route rule (F7 + secret same side, pickup circle clear of the 3.4 goal radius); L3s have no goal checkpoint; 2 sabotage tests for the gold-route rule; 54 fish / 9 checkpoints / 6 goals | 1 | PASS |
| `tests/proof-w123.cjs` | Deterministic completionist proof, 3 seeds × 6 levels (live crabs/spikes/moving platforms): all 18 runs PASS with gold medals (all 9 fish); measured pars; save section (records accumulate + survive reload) | 3 | PASS |

### 2m. Re-z — campaign strip in manifest order (WS-REZ, 2026-12-07)

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-strip-order.js` | Strip order proof: goal centres strictly north in manifest order; platform footprints disjoint in 2-D except the consecutive boundary pair (prev goal platform × next p0); PP-88 entry-pad rule (with the documented W4-L1 exception); reserved W7/W8 corridor empty (z < −968 holds no geometry); every level spawn sits on its own entry pad | 5 | PASS |
| `tests/test-spawncheck.js` | World-mode spawncheck for all 6 worlds: `startGameAtWorld(n)`, 5 s with no input — still playing, 3♥, grounded on a live platform at spawn | 6 | PASS |
| `tests/proof-system1.cjs` | Deterministic adventure walk over all 9 Worlds 1–3 levels (73–74 fish, `levelsDone` all 9, chained to `world4-level1`): 3/3 seeds CHAINED 2026-12-07; death, world-2 challenge (24 fish, won), world-3 challenge (25 fish, won), slide all pass. Supersedes the stale 24-fish route (PP-53) — the successor prover is now this file's route. | 3 seeds | PASS |
| `tests/proof-w4.cjs` | W4 on the new layout: micro, gates, hazard, save, visual PASS; mp 3/4 phases, par 4/5, zero FAIL (won 1♥), death L3 FAIL — prover-timing fragilities (L3 MP ride / crab near the checkpoint jump), not game defects; see COMPLETABILITY_PROOF.md §7e | 5 seeds | PARTIAL |
| `tests/proof-w5.cjs` | W5 on the new layout: gust, par, zero, death, hazard, save, visual — all PASS | 1 | PASS |
| `tests/proof-w6.cjs` | W6 on the new layout: rune, mp, zero, death, hazard, save, visual PASS; par 4/5 (seed 2026 wisp leg) — prover-timing fragility; see COMPLETABILITY_PROOF.md §7e | 5 seeds | PARTIAL |

### 2n. World 7 level data (WS-CAMP78B, 2026-12-07)

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-world7-levels.js` | World 7 levels 1–3 validate under schema v1.1; geometric/reachability BFS over (platform, litMask) states with 0.92 safety factor; rune rules (order gate scoped per level, `lights`/`litBy` completeness, wisp patrol never overlaps a checkpoint rect, fish ≥ 1.5u from edge, moving-platform fish stays over platform at every phase); cross-file chain incl. L1 entry == W6 L3 goal; collapsing-ice timing (crossing < CRACK_TIME); secret ledges double-jump-only (rise 3.0); 27 fish / 6 checkpoints / 3 goals / 8 crabs / 1 wisp / 2 runes | 27 | PASS |

Separately run (NOT in `run-all.js`): `tests/proof-w7.cjs` — the
input-driven World 7 prover (8 sections: rune, mp, par, zero, death,
hazard, save, visual F1–F5) — see `tests/evidence/proof-w7.json`.
First run on the shifted levels failed rune/zero/death (phase-fragile
crab waits + an un-remapped `cpIndex`); hardened by WS-CAMP78B
(see `COMPLETABILITY_PROOF.md` §8e) — re-run 8/8 PASS.

### 2o. World 8 level data + campaign ending (WS-CAMP78B, 2026-12-07)

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-world8-levels.js` | World 8 levels 1–3 validate under schema v1.1; same BFS + rune rules as §2n; wind-zone rules (zones exist, shelter platforms wind-free, crab platforms sheltered); cross-file chain incl. L1 entry == W7 L3 goal; secret ledges double-jump-only (rise 3.0); campaign ending (W8 L3 is the final level; `winGame` names The Summit / The Last Summit / 8 worlds); 27 fish / 6 checkpoints / 3 goals / 8 crabs / 0 wisps / 2 wind zones / 2 runes | 28 | PASS |

Separately run (NOT in `run-all.js`): `tests/proof-w8.cjs` — the
input-driven World 8 prover (9 sections: wind, rune, par, zero, death,
hazard, save, ending, visual F1–F5) — see `tests/evidence/proof-w8.json`.
9/9 PASS (the death `cpIndex` remap from §2n applied here too).

### 2p. PP-108..PP-115 reproduction pass (WS-AUDIT2, 2026-12-07)

Reproduction ONLY — no game code or level data changed. All eight
repro files FAIL on base `299de26` (24 levels / 207 fish, suite 98/98
green) and are NOT wired into `run-all.js` — the fix wave wires each
one in when fixing. Counts below are failing checks of the total
checks in the file; the passing checks are controls proving what is
NOT broken (see `DEFECT_REGISTER.md` per-defect evidence).

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-pp108-repro.js` | PP-108 (High): unknown binding action survives load and throws in `_buildCodeMap` (game fails to boot); unknown-action / duplicate codes shadow a real action (Space stops jumping, live); reserved KeyR accepted on load, leaving no working jump key; non-string keys already dropped, >4 codes already capped (controls) | 6 fail / 7 | FAIL (repro) |
| `tests/test-pp109-repro.js` | PP-109 (High): parseable-but-malformed primaries (`{"nonsense":true}` → `'migrated'`; `{"schemaVersion":3,"nonsense":true}` → `'ok'`; v2 garbage core → `'migrated'`) become empty profiles with a valid backup (120 fish) unused; genuine v1 still migrates, unparseable primary still recovers (controls) | 3 fail / 5 | FAIL (repro) |
| `tests/test-pp110-repro.js` | PP-110 (High): transient read failure at load reports `'fresh'`; the next persist overwrites the real save (120 → 0) and the one after overwrites the good backup; denied write still fails safe (control) | 3 fail / 4 | FAIL (repro) |
| `tests/test-pp111-repro.js` | PP-111 (Medium): shipped `rune-1` reused across 5 levels; stepping on W6-L1 rune-1 lights `seg-a` in W6-L2/L3 + W7-L3 (live); `validateManifest()` has no cross-level rune-id check | 2 fail / 3 | FAIL (repro) |
| `tests/test-pp112-repro.js` | PP-112 (Medium): (a) `gamepaddisconnected` clears held keyboard W; (b) still-held pad A re-queues and fires a jump across disconnect/reconnect (vy=10.07); (c) combined blur + disconnect + reconnect-while-paused: pad level holds survive resume and drive movement with no fresh input | 3 fail / 3 | FAIL (repro) |
| `tests/test-pp113-repro.js` | PP-113 (Low, narrowed): wind loop ignores pause (gain 0.04, music frozen) and focus loss (no `suspend()`); mute/live volume, single AC + single wind source across 5 restarts, all tone oscillators stopped (controls) | 2 fail / 5 | FAIL (repro) |
| `tests/test-pp114-repro.js` | PP-114 (Low, narrowed): W4 run fish shown as "Total: Fish 3/207" during the run, "Fish 0/207" after abandoning; lifetimeFish persists (3), W1–3 held by bestZone cover (controls) | 2 fail / 4 | FAIL (repro) |
| `tests/test-pp115-repro.js` | PP-115 (Medium): `validateLevel()` throws raw TypeError on null `par` / null `move` / null entry in every entity array (10 spots); `parseLevel()` propagates the throw; `validateManifest()` throws on a null world entry; null/non-object level already returns structured errors, valid level still validates (controls) | 12 fail / 14 | FAIL (repro) |

### 2q. PP-108..PP-115 fix wave (WS-FIX2, 2026-12-07)

Fix wave on branch `ws-fix2` (base `1df0f98`, 24 levels / 207 fish).
Repro files renamed `tests/test-pp108.js` … `tests/test-pp115.js`
and wired into `run-all.js` (suite 98 → 106). All eight defects
RESOLVED — see `DEFECT_REGISTER.md` per-defect resolution evidence
(incl. the test corrections: PP-108 check 1, PP-111 checks 1+3,
PP-112 check (c), and the `test-pp07.js` disconnect check). Full
verification on the fix tip: `node tests/run-all.js` — exit 0,
106/106; `node tests/run-arch.js` — exit 0, all 9 arch files green;
`node scripts/validate-levels.js` — all 24 levels valid;
`node scripts/validate-release.js` — RELEASE GATE: PASS.

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-pp108.js` | PP-108 (High): malformed binding tables rebuilt from supported actions only (`sanitizeBindingTable`); `_buildCodeMap()` never throws; reserved keys rejected, duplicates first-writer-wins | 7 | PASS |
| `tests/test-pp109.js` | PP-109 (High): implausible primaries route to `_recover()` (`isPlausibleSave` gate); valid backup restored; genuine v1/v2 still migrate; future schemas still report `'future'` | 5 | PASS |
| `tests/test-pp110.js` | PP-110 (High): failed read reports `'read-error'`, never `'fresh'`; `save()` refused while `readError` is set; backup survives; denied write still fails safe (control) | 4 | PASS |
| `tests/test-pp111.js` | PP-111 (Medium): shipped rune/segment ids namespaced per level (`w6l1-` etc.); `lightRune()` scoped by `levelId`; `validateManifest()` rejects cross-level reuse | 3 | PASS |
| `tests/test-pp112.js` | PP-112 (Medium): (a) pad disconnect clears only pad input (keyboard W survives); (b) still-held pad A re-queues no jump across disconnect/reconnect; (c) pad holds asserted behind a pause do not survive resume | 3 | PASS |
| `tests/test-pp113.js` | PP-113 (Low, narrowed): wind loop obeys pause (gain 0) and focus loss (context suspended, resumed on resume); mute/live volume, single AC + single wind source, all tone oscillators stopped (controls) | 5 | PASS |
| `tests/test-pp114.js` | PP-114 (Low, narrowed): caught fish are permanent discoveries (`foundFish`); panel total no longer drops after an abandoned run; lifetimeFish persists (3), W1–3 held by bestZone cover (controls) | 4 | PASS |
| `tests/test-pp115.js` | PP-115 (Medium): `validateLevel()` / `parseLevel()` / `validateManifest()` never throw on malformed input — every defect is a structured error naming the field; `buildLevel()` keeps its explicit-throw contract | 14 | PASS |

### 2r. PP-117..PP-119 CX fixes (WS-CX, 2026-12-07)

CX workstream on branch `ws-cx` (base `40c8b05`, 24 levels / 207 fish).
Three customer-experience defects found by play-through review and
fixed in the same workstream — see `docs/release/CX_REVIEW.md` and
`DEFECT_REGISTER.md` PP-117..PP-119. Full verification on the CX tip:
`node tests/run-all.js` — exit 0, 109/109; `node tests/run-arch.js` —
exit 0, all 9 arch files green; `node scripts/validate-levels.js` —
all 24 levels valid; `node scripts/validate-release.js` — RELEASE
GATE: PASS; `node tests/proof-w8.cjs ending` — PASS (campaign won in
adventure mode); live Electron probe (tag `fixed2`, final tip) — 0
console errors.

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-pp117.js` | PP-117 (Medium): level teach shows on entry and auto-hides within ~13 s wall time (10 s timer); ms=0 new-move grant teach still persists until the move is used (control) | 3 | PASS |
| `tests/test-pp118.js` | PP-118 (Medium): W1-L1 welcome teach in the level data and shown on adventure start, world-mode start and R restart; never on the title screen; W2-L1/W3-L1 still have no level teach (grant banner wins) | 6 | PASS |
| `tests/test-pp119.js` | PP-119 (Low): `:focus-visible` rule draws the 3 px solid gold outline on buttons and inputs; gamepad `.pad-focus` ring untouched | 3 | PASS |

### 2s. PP-97 follow-ups, PP-106, PP-122, PP-123 production engineering (WS-PROD, 2026-12-07)

Production-engineering workstream on branch `ws-prod` (base `4ea3f36`, 24 levels / 207 fish). PP-97 follow-ups + PP-106 + two pack defects (filed as PP-120/PP-121 by WS-PROD; renumbered to PP-122/PP-123 by the coordinator on merge — WS-PROVER already holds PP-120, PP-121 is reserved for WS-FIX3). See `docs/release/PACKAGING_POLICY.md`, `SECURITY_REPORT.md` and `DEFECT_REGISTER.md` PP-97/PP-106/PP-122/PP-123. Full verification on the PROD tip: `node tests/run-all.js` — exit 0, 113/113; `node tests/run-arch.js` — exit 0, all 9 arch files green; `node scripts/validate-levels.js` — all 24 levels valid; `node scripts/validate-release.js` — RELEASE GATE: PASS. Linux probe pack: asar 1,307,917 bytes, 7 entries (5 files + 2 dirs), `verify-package.cjs` PASSED, `flip-fuses.mjs --check` PASSED (4 fuses); artifact tarball + SHA-256 under `~/workspace/penguin-peaks-audit/pp-pack-probe/ws-prod/` (local evidence, not committed).

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-pp97.js` | PP-97 follow-ups: `G.levelStartTime` reset on end-checkpoint advance; world-mode checkpoint unlock removed (unlock only via `completeLevel()`/`winWorld()`) | 5 | PASS |
| `tests/test-pp106.js` | PP-106 (Medium): `pillar` removed from the decor schema (zero shipped levels use it; 12 W7/W8 `pillar` decors already `crystal`) | 6 | PASS |
| `tests/test-pp122.js` | PP-122 (Medium): pack ships no `node_modules` subtree in app.asar; verifier is an allowlist of the 5 shipping files | 4 | PASS |
| `tests/test-pp123.js` | PP-123 (High): four-fuse policy — `GrantFileProtocolExtraPrivileges` NOT flipped (flipping it breaks the file:// asar page load); other four fuses flip | 3 | PASS |
| `tests/test-prod-save-upgrade.js` | Save upgrade/persistence: v2 save survives boot untouched; UI persist stores v3 with progress intact; offline operation (zero network requests) | 5 | PASS |

Separately run (NOT in `run-all.js`): `tests/prod-pack-probe.cjs` — the live pack probe (boots the packed binary, CSP present, reload = exactly 2 `file://` requests, v2 save survives, UI persist stores v3) — ALL CHECKS PASSED; evidence `tests/evidence/prod-pack-probe.json`.

### 2t. WS-NEW6 + WS-FIX9 — amended-brief wave and re-audit fix wave (PP-146..PP-162)

WS-NEW6 (commit `9f8247c`, frozen as `9904a5b`, 2026-12-08) wired `pp146`–`pp153` (140/140 on the NEW6 tip). WS-FIX9 (2026-12-08) fixes both independent re-audits of that candidate (REAUDIT-A + REAUDIT-B, PP-154..PP-162) and wires `pp154`, `pp157`, `pp158`, `pp160`, `pp162` (145/145 on the FIX9 tip); `test-pp149.js` check 5 and `test-pp147.js` were extended in place (PP-159/PP-161) rather than given new files. WS-FIX10 (2026-12-08) fixes REAUDIT-C F-01 (PP-164): the pp158 timeout path now fails instead of skipping, and the dead no-op check in `test-pp157.js` is deleted; no new tests (145/145).

| File | Covers | Checks | Status |
|---|---|---|---|
| `tests/test-pp146.js` | PP-146: smoke test asserts runtime behaviour; two negative controls reject sabotaged apps (step() throws; `__game` never initialises) | 3 | PASS |
| `tests/test-pp147.js` | PP-147 + PP-161: save plausibility minima per schema; zero-progress record fragments implausible, backup recovered | 11 | PASS |
| `tests/test-pp148.js` | PP-148: transient backup inaccessibility distinguished; writes refused while recovery is possible | — | PASS |
| `tests/test-pp149.js` | PP-149 + PP-159: one eligibility policy for records/medals/results; chaining toast withholds the medal on an interrupted run (and toasts it on a valid run) | 6 | PASS |
| `tests/test-pp150.js` | PP-150: record provenance; fingerprint identical at load and after boot (`pp1-90b5e508`); stale-provenance records superseded | — | PASS |
| `tests/test-pp151.js` | PP-151: lifecycle recovery — handlers, reload cap, capped `lifecycle.log`, no save deletion | 8 | PASS |
| `tests/test-pp152.js` | PP-152: pending settings flushed on beforeunload/pagehide; storage failure visible via saveError | 5 | PASS |
| `tests/test-pp153.js` | PP-153: sync list derived from release-spec + manifest; Worlds 7–8 byte-compared | 4 | PASS |
| `tests/test-pp154.js` | PP-154 + PP-155/PP-156/PP-158a/PP-158c: freeze check — headline docs name the build-info stamp at the run-all.js count; register one header per ID; launch-config honesty; no "hand-built"; SHA tip labels | 11 | PASS |
| `tests/test-pp157.js` | PP-157: one random free CDP port per launcher invocation; concurrent picks never collide; no fixed-port default remains | 5 | PASS |
| `tests/test-pp158.js` | PP-158b/d: version rendered in Settings (== package.json); good-app live check wired in (19/19, errorCount 0) | 2 | PASS |
| `tests/test-pp160.js` | PP-160: live-check evidence written under the repo under test; committed evidence shows the 19/19 good run | 3 | PASS |
| `tests/test-pp162.js` | PP-162: failed settings flush emits the `settings-flush-failed` marker; main.js forwards it to `lifecycle.log` | 4 | PASS |

## 3. Arch prototype tests (`tests/run-arch.js` — wired into `run-all.js` since WS-MIG Step 0; WS-M4QUAL extended `run-arch.js` from 3 files to all 8; WS-ARCH2 to all 9)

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
| `tests/test-arch-generic.js` | Brief §8 generic architecture (WS-ARCH2): no per-world branch; crystal flag; no coordinate zone; registry-driven helpers/achievements/nav (arch9) | 8 | PASS |

**Wiring (corrected 2026-12-05, WS-M4QUAL; extended 2026-12-06,
WS-ARCH2):** all 9 arch files ARE
wired into `run-all.js` (arch1–arch9) since WS-MIG Step 0–4, and
`tests/run-arch.js` now runs all 9 as the focused subset (it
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
| `tests/proof-system1.cjs` | Deterministic sim: 9-level W1–3 adventure walk (73–74 fish, `levelsDone` all 9, chained to `world4-level1`), 3/3 seeds CHAINED 2026-12-07; death, world-2/3 challenges, slide pass — the full-campaign-route successor prover owed by PP-53 (the old 24-fish route is historical, COMPLETABILITY_PROOF.md §1) | `tests/evidence/proof-system1.json`; `COMPLETABILITY_PROOF.md` §7c |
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
  model `innerHTML` detachment; needs one real-browser drag) —
  DONE by WS-M3REVAL 2026-12-05 (real CDP mouse drag, Music slider
  80→91, 0 console errors; see RELEASE_CHECKLIST §7 item 2).
- **Live CSP check** (PP-33: needs one live Electron run to confirm
  the CSP does not block the bundled `three.min.js`) — DONE by
  WS-M3REVAL 2026-12-05 (CSP meta present, `THREE` loaded, 0 console
  errors; see RELEASE_CHECKLIST §7 item 3).
- **Live `PP_WIDTH` garbage-value launch** (PP-35: code-path proof only) —
  DONE by WS-M3REVAL 2026-12-05 (`PP_WIDTH=abc PP_HEIGHT=-5` →
  1280×320; see RELEASE_CHECKLIST §7 item 4).
- **Real screen-reader pass** (PP-40: test asserts the regions exist,
  not that a reader announces them well).
- **Worlds 5–8 levels** — now exist as level files (W5/W6 by
  WS-W5/WS-W6, W7/W8 by WS-CAMP78B) with deterministic gameplay
  proofs (`tests/proof-w5.cjs` … `tests/proof-w8.cjs`) and the
  full-campaign prover (`tests/proof-campaign.cjs`, 207/207 fish).
  **Caveat (WS-FIX4, 2026-12-07):** W4's `mp` section has 1 of 4
  phases failing at the boarding jump and its `zero`/`death`
  sections fail on the L1 crab-wait heart loss — see
  `PROVER_REPORT.md` §W4 disposition.
- **`npm audit`** (registry 403 in this sandbox; PP-37).
- **Soak testing** (no soak test recorded).
- Rendering itself: the harness stubs THREE, so no test exercises real
  WebGL rendering (`ARCHITECTURE.md` §8 risk).

## 8. How to run

```sh
node tests/run-all.js     # 145 files at the frozen candidate 3477abf5cf9ed1c0aca727d87e90b2336c712c3b (140 at the NEW6 tip with pp146–pp153); exit 0 only when all pass; log in tests/logs/
node tests/run-arch.js    # 9 arch files, 9/9 green; exit 0 only when all pass
node tests/test-pp37.js   # PASS at 01811af (Electron 45.6.1); now wired into run-all.js
node tests/test-pp38.js   # PASS at 01811af (workflow landed); now wired into run-all.js — see PP-38 note: Actions allowance exhausted
node tests/test-pp39.js   # PASS once all 12 §25 docs exist; now wired into run-all.js
npm test                  # == node tests/run-all.js (package.json)
```

Note: running the suite regenerates `build-info.json` (via the m2g
test) with a fresh timestamp, so the tree shows it dirty after suite
runs. That is by design (`DEFECT_REGISTER.md` PP-34 row); the pack
script regenerates it fresh at packaging time.
