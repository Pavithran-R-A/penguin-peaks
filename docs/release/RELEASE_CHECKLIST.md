# Penguin Peaks — Release Checklist

**Branch:** `release/penguin-peaks-commercial-v1` · **Base commit:** `07b7662`
· **Date:** 2026-12-05 · **Author:** WS-P39 (M4, PP-39)
**Mission doc:** `~/workspace/penguin-peaks-release-mission/MASTER_EXECUTION_MISSION.md`
(§24 gates; §26 final delivery; §27 verdicts).

**How to read this:** every item is DONE, OPEN, or OWNER-GATED with
its evidence. A tick means evidence exists in the repo at `07b7662`
(or is cited from a named commit). Nothing is ticked on the strength
of a plan. Overall verdict today: **PARTIALLY QUALIFIED — REQUIRED
WORK REMAINS** (mission §27) — see `REQUIREMENTS_TRACEABILITY.md`.

## 1. Code & tests (§24 gates)

- [x] **Critical defects: zero unresolved** — no critical defects filed
  in `DEFECT_REGISTER.md`. DONE.
- [x] **High-severity defects: zero unresolved** — PP-11, PP-12, PP-23,
  PP-25 resolved by WS-B; SEC-01/PP-25 closed. DONE.
- [ ] **Release-blocking medium defects: zero unresolved** — PP-38 (no
  CI) is open and blocks the §24 CI gate. OPEN (PP-38).
- [x] **Original regression tests all passing** — `node tests/run-all.js`
  47/47 green, re-run by WS-P39 2026-12-05 (log
  `tests/logs/run-all-2026-12-04T19-16-04-837Z.log`). DONE at this tip.
- [x] **New regression tests all passing** — arch prototype 40/40 green
  (`node tests/run-arch.js`); World 4 levels 17/17 green. DONE at this tip.
- [ ] **CI passing on exact release commit** — no CI pipeline exists
  (PP-38). A workflow exists only on unmerged branch `ws-mig`
  (`0736fcd`). OPEN.
- [ ] **Arch tests wired into `run-all.js`** — ARCHITECTURE.md Step 0;
  wiring exists only on `ws-mig` `0736fcd`, unmerged. OPEN.

## 2. Campaign (§9 Phase F; GDD §4/§12)

- [x] **Worlds 1–3 shipped** (Sunset Shallows, Crab Crossing, Flag
  Peak; 24 fish, 3 worlds). DONE.
- [x] **World 4 levels 1–3 as schema-v1 data** — `src/levels/world4-level*.json`,
  check A green (`tests/test-world4-levels.js` 17/17). DONE (data only).
- [ ] **World 4 checks B–J** — reachability prover, input-driven
  completion, par times, visual/audio/save/accessibility per level.
  Needs the WS-C loader (ARCHITECTURE.md Step 4) + live game. OPEN.
- [ ] **Worlds 5–8 levels** — designed (`WORLD_DESIGNS.md`) but no level
  files. World 6 blocked on the format v1.1 `puzzles` decision —
  **decided by WS-P39 2026-12-05** (see `LEVEL_FORMAT.md` §6), so
  World 6 is now unblocked for design/build. OPEN.
- [ ] **Worlds 1–3 transcribed to schema-v1 JSON** (WS-C Step 1) —
  required before `LEVEL_VALIDATION_PLAN.md` checks A–B can apply to
  them as data. OPEN.
- [ ] **Every level input-driven completion verified** — Worlds 1–3:
  deterministic sim only (System 1, 24/24 on 3 seeds); live 20-fish
  win only on the older M2 tree. World 4+: not run. OPEN.
- [ ] **Medal par times from real runs** (best of 5 per level) — none
  recorded for any level. OPEN.
- [ ] **Visual checklist passed per world** (GDD §7) — no per-world
  visual sign-off recorded. OPEN.
- [ ] **No placeholders** — World 4 levels: no TODOs in `notes`
  (check J partially satisfied for data); Worlds 5–8 have no levels
  to check. OPEN (campaign-wide).

## 3. Quality & feel

- [ ] **Human playtest for fun/feel** — owner-only. OWNER-GATED
  (`OWNER_ACTIONS.md` #3).
- [ ] **Sound by ear** — owner-only. OWNER-GATED (`OWNER_ACTIONS.md` #6).
- [ ] **60 FPS feel on hardware** — unmeasured; see
  `PERFORMANCE_REPORT.md`. OWNER-GATED (`OWNER_ACTIONS.md` #7).
- [ ] **Real gamepad** — owner-only. OWNER-GATED (`OWNER_ACTIONS.md` #5).
- [ ] **Phone touch tap** — owner-only; earlier observation says touch
  looked broken at phone width. OWNER-GATED (`OWNER_ACTIONS.md` #4).
- [ ] **Soak testing** — no soak test recorded. OPEN.

## 4. Security & dependencies (§17 Phase N)

- [x] **SEC-01/PP-25 stored XSS fixed** — binding allowlist + escaping;
  `tests/test-pp25.js` green. DONE.
- [x] **SEC-06/PP-26 `window.__game` test-build gated** — production
  loads have no hook; `tests/test-pp26.js` green. DONE (harness proof;
  live Electron re-run of the updated check still needed — coordinator).
- [x] **CSP meta tag added** (SEC-02/PP-33) — defence in depth;
  `tests/test-pp33.js` green. DONE with the honest limit recorded:
  `'unsafe-inline'` is required while the game JS is inline, so the
  CSP alone would NOT neutralise an injected inline handler; PP-25's
  allowlist + escaping is the real fix. Live Electron confirmation
  still needed.
- [x] **Navigation / window guards + permission handler** (SEC-03/SEC-07,
  PP-26) — `main.js` `setWindowOpenHandler` deny + `will-navigate`
  preventDefault + permission-request handler denying all. DONE.
- [x] **THIRD_PARTY_NOTICES.md licence pointer corrected** (SEC-10) —
  licence is in the bundle trailer, not a header. DONE.
- [ ] **Electron bump to ≥45.6.1** — pinned 45.5.0 (PP-37). OPEN.
- [ ] **`npm audit` re-run outside the sandbox** — registry 403 here.
  OPEN (PP-37).
- [ ] **SEC-04 custom protocol / fuse flips** (SEC-05) — deferred to
  Phase Q packaging. OPEN.
- [ ] **SEC-08 packaging hygiene** — asar on, tests/docs/scripts
  excluded from the shipped app; verify on the first `dist/` listing.
  OPEN (Phase Q).

## 5. Packaging & stores (§26 items 6–9; Phases Q/R/S)

- [ ] **Windows packaging verified** — `pack:win32` exists and now runs
  `build:info` first (PP-34), but no packaged `dist/` listing or
  Windows execution is evidenced. OPEN.
- [ ] **Real Windows launch** — owner-only. OWNER-GATED
  (`OWNER_ACTIONS.md` #2).
- [ ] **Clean-machine installation** — no evidence. OPEN.
- [ ] **MSIX / Microsoft Store package** — not started; needs owner
  Partner Center account. OWNER-GATED (`OWNER_ACTIONS.md` #9).
- [ ] **Steam preparation** — not started; needs owner Steam partner
  account. OWNER-GATED (`OWNER_ACTIONS.md` #8).
- [ ] **Build hashes** — `build-info.json` is tracked and regenerated
  by `pack:win32` (PP-34); no release-candidate hash recorded yet.
  OPEN.
- [ ] **Wine install approval (exe version stamping)** — owner-only.
  OWNER-GATED (`OWNER_ACTIONS.md` #1).

## 6. Documentation & delivery (§25 ledger; §26 items 10–20)

- [x] **§25 ledger complete (12/12)** — this workstream (WS-P39):
  the 7 missing docs created; `tests/test-pp39.js` re-run — see
  `TEST_MATRIX.md` §5 for the observed result. DONE (this commit).
- [x] **Defect register current** — `DEFECT_REGISTER.md` (PP-01..PP-42,
  statuses + evidence). DONE.
- [x] **Security report** — `SECURITY_REPORT.md` (WS-N). DONE.
- [x] **Asset licenses documented** — `ASSET_LICENSES.md` (this
  workstream). DONE.
- [x] **Test evidence** — `TEST_MATRIX.md` + run logs. DONE at this tip.
- [x] **Requirements traceability** — `REQUIREMENTS_TRACEABILITY.md`
  (this workstream). DONE.
- [x] **Performance report** — `PERFORMANCE_REPORT.md` (this
  workstream; honestly records the 60 FPS gap). DONE.
- [x] **Release verification procedures** — `RELEASE_VERIFICATION.md`
  (this workstream). DONE.
- [x] **Changelog** — `CHANGELOG.md` (this workstream). DONE.
- [x] **Owner-only action checklist** — `OWNER_ACTIONS.md`. DONE.
- [ ] **Store listing materials** — not started (Phase R/S). OPEN.
- [ ] **Original artwork / promotional assets** — in-game art is
  code-modelled; no capsule/trailer/promo assets exist. OPEN.
- [ ] **Release notes** — not written (no release candidate yet). OPEN.
- [ ] **Known limitations** — scattered across docs (this checklist,
  `REQUIREMENTS_TRACEABILITY.md` §4, `PERFORMANCE_REPORT.md` §2);
  no single consolidated release-notes limitations section yet. OPEN.
- [ ] **Final independent release verdict** — Phase T not run; verdict
  today is PARTIALLY QUALIFIED — REQUIRED WORK REMAINS. OPEN.
- [ ] **Final publish/submit approval** — owner-only; no submission
  without explicit approval. OWNER-GATED (`OWNER_ACTIONS.md` #10).

## 7. Live-confirmation items still needed (from WS-B/WS-D/WS-D2)

These are small, named, live checks — not new features. Each needs one
real run, not a code change:

1. PP-26 live Electron re-run of the updated check (test-build flag).
2. PP-42 live drag of a Settings slider in a real browser.
3. PP-33 live Electron run confirming the CSP does not block
   `three.min.js`.
4. PP-35 live Electron launch with a garbage `PP_WIDTH`.
5. PP-40 real screen-reader pass.
6. Full 20-fish live win on the mission branch (WS-D best 5/20;
   WS-D2 chain at CP1, 8/8 fish, 2 hearts).
7. Live save close/reopen comparison (COMPLETABILITY_PROOF.md mode (i)).
