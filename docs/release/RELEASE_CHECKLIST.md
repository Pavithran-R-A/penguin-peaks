# Penguin Peaks — Release Checklist

**Branch:** `release/penguin-peaks-commercial-v1` · **Base commit:** `96c4bb7`
· **Date:** 2026-12-05 · **Author:** WS-P39 (M4, PP-39); re-based to
`96c4bb7` by WS-PPFIX-DOCS 2026-12-05 (PP-59)
**Mission doc:** `~/workspace/penguin-peaks-release-mission/MASTER_EXECUTION_MISSION.md`
(§24 gates; §26 final delivery; §27 verdicts).

**How to read this:** every item is DONE, OPEN, or OWNER-GATED with
its evidence. A tick means evidence exists in the repo at `fadec89`
(or is cited from a named commit). Nothing is ticked on the strength
of a plan. Overall verdict today: **PARTIALLY QUALIFIED — REQUIRED
WORK REMAINS** (mission §27) — see `REQUIREMENTS_TRACEABILITY.md`.

**Currency note (WS-PPFIX-DOCS, 2026-12-05, PP-59):** this checklist
was written at `07b7662` and went stale at the M4QUAL integration +
W5/W6 landings. Suite counts (§1), campaign state (§2) and the
defect-register row (§6) are now re-based to `96c4bb7` (69/69, 6 worlds
/ 12 levels / 99 fish). Items that record a dated verification on an
earlier tip keep their original commit/date. CI status is unchanged:
**no GitHub Actions run has ever executed** (billing block, PP-38);
the CI gate stays BLOCKED, never "green".

**Currency note (coordinator, 2026-12-06, PP-70):** the fix wave moved
the suite 69/69 → 71/71 (new `pp63` + `pp55runtime` tests) and renamed
the level files, and this checklist was never re-based. Suite counts
(§1) and campaign state (§2) are now re-based to `fadec89` (71/71, 6
worlds / 12 levels / 99 fish). The System 1 citation in §2 is marked
STALE BY DESIGN (PP-53) and the W6 placeholder-par wording is corrected
— see those rows. Nothing else in this doc changed its meaning.

**Currency note (WS-CAMP123, 2026-12-07):** the Worlds 1–3 expansion
landed (6 new levels, annex north of World 6). Campaign state (§2) is
now re-based to the `ws-camp123` tip (6 worlds / 18 levels / 153
fish); the §2 row below is updated. Suite counts (§1): final
full-suite run on that tip 2026-12-07 IST — **94/94 test files ALL
GREEN** (log `tests/logs/run-all-2026-12-06T21-34-51-489Z.log`),
arch prototype **9/9 green**, `validate-levels.js` 18/18 valid. The
PP-84 gate still FAILS by design (18/24 levels, 6/8 worlds — Worlds
7–8 pending with WS-CAMP78).

**Currency note (WS-FIX4, 2026-12-07):** the frozen candidate is
`8f6f3a1` (mission branch `release/penguin-peaks-commercial-v1`):
suite **114/114** test files ALL GREEN, campaign **8 worlds / 24
levels / 207 fish**, `validate-levels.js` 24/24 valid,
`validate-release.js` RELEASE GATE: PASS, `run-arch.js` 9/9. The
defect register now runs PP-01..PP-124 (PP-124 filed by WS-FIX4, a
test-oracle weakness, not a game defect). Worlds 7–8 are level files
with deterministic gameplay proofs (`tests/proof-w7.cjs`,
`tests/proof-w8.cjs`); the full-campaign prover
(`tests/proof-campaign.cjs`, 207/207 fish) is the successor prover
the §2 row below says was owed. Historical figures in this doc
recorded at earlier tips stay as-is; the current-tip line is this
note. WS-FIX4 re-ran the FULL suite on the fixed tip 2026-12-07:
**114/114 ALL GREEN** (log
`tests/logs/run-all-2026-12-07T11-01-40-844Z.log`), `run-arch.js` 9/9,
`validate-levels.js` 24/24 valid, `validate-release.js` RELEASE GATE:
PASS. Per-item evidence and the commit are recorded in
`PP_FIX4_PUSH_MANIFEST.md` (audit dir).

## 1. Code & tests (§24 gates)

- [x] **Critical defects: zero unresolved** — no critical defects filed
  in `DEFECT_REGISTER.md`. DONE.
- [x] **High-severity defects: zero unresolved** — PP-11, PP-12, PP-23,
  PP-25 resolved by WS-B; SEC-01/PP-25 closed. DONE.
- [x] **Release-blocking medium defects: zero unresolved** — PP-38 (no
  CI) closed in M4: `.github/workflows/ci.yml` landed (`0736fcd`,
  merged `24dd07a`); revalidated by WS-M3REVAL 2026-12-05
  (`tests/test-pp38.js` green, workflow validated locally). The CI
  *gate* stays BLOCKED on the exhausted Actions allowance — see the CI
  row below. DONE as a defect.
- [x] **Original regression tests all passing** — `node tests/run-all.js`
  71/71 green at `fadec89`, run by the coordinator 2026-12-06 (log
  `tests/logs/run-all-2026-12-05T19-16-34-293Z.log`; 460 PASS lines,
  0 FAIL; independently re-run by WS-AUDIT on `4b55530`: 71/71 ALL
  GREEN). **Update (WS-FIX4, 2026-12-07): 114/114 green at the frozen
  candidate `8f6f3a1`** (671 PASS / 0 FAIL) **and 114/114 ALL GREEN on
  the fixed tip** (log `tests/logs/run-all-2026-12-07T11-01-40-844Z.log`).
  DONE at this tip.
- [x] **New regression tests all passing** — arch prototype 8 files green
  (`node tests/run-arch.js`, `ALL ARCH PROTOTYPE TESTS GREEN (8 files)`,
  re-run by WS-PPFIX-DOCS 2026-12-05 at `96c4bb7`); World 4 levels
  green within the 71/71 run; pp37/38/39 wired into `run-all.js`.
  **Update (WS-FIX4, 2026-12-07): arch prototype is 9 files green**
  (WS-ARCH2 extended `run-arch.js` to all 9); Worlds 1–8 green
  within the 114/114 run. DONE at this tip.
- [ ] **CI passing on exact release commit** — workflow
  `.github/workflows/ci.yml` exists on the mission branch and is
  validated locally (YAML parses; `npm ci` + validate-levels +
  `run-all.js` + `run-arch.js`; a failing test fails the step), but no
  Actions run has ever executed: the account's Actions allowance is
  exhausted (billing block — do NOT touch billing). BLOCKED.

## 2. Campaign (§9 Phase F; GDD §4/§12)

- [x] **Worlds 1–8 shipped as level data** — Sunset Shallows, Crab
  Crossing, Flag Peak (W1–3, 3 levels each, 78 fish — L2/L3 added by
  WS-CAMP123 2026-12-07, annex north of World 6, deterministic proof
  `tests/proof-w123.cjs` 18/18 gold); Blizzard Ridge
  (W4, 3 levels, 25 fish); Whiteout Pass (W5, 3 levels, 26 fish);
  Aurora Isles (W6, 3 levels, 24 fish); The Old Gate / Bridge of
  Echoes / Throne of Ice (W7, 3 levels, 27 fish); The Long Climb /
  Aurora's Farewell / The Summit (W8, 3 levels, 27 fish).
  **24 levels, 207 fish, 8 worlds** at the frozen candidate
  `8f6f3a1` (manifest + `src/levels/*.json`;
  `node scripts/validate-levels.js` — "All 24 level file(s) valid").
  DONE as data; per-world runtime acceptance is the rows below.
- [x] **World 4 levels 1–3 as schema-v1 data, wired into the shipped
  game** — `src/levels/world4-level*.json`, check A green
  (`tests/test-world4-levels.js` within the 71/71 run); loader +
  inlining proven by WS-M4QUAL (`M4_QUALIFICATION.md`); deterministic
  gameplay proof (category (a)) `tests/proof-w4.cjs` — 9/9 sections,
  5/5 chained completionist runs 25/25 fish. DONE (no longer
  data-only).
- [ ] **World 4 checks B–J** — par times, visual/audio/save/
  accessibility per level. The WS-C loader (ARCHITECTURE.md Step 4)
  exists and W4 is shipped + proven (category (a), see row above);
  remaining per-level sign-off is par times + visual/audio/save/
  accessibility. OPEN.
- [x] **Worlds 5–8 levels** — World 5 (3 levels, 26 fish) and World 6
  (3 levels, 24 fish) exist as level files with deterministic
  gameplay proofs (category (a)): `tests/proof-w5.cjs` (7/7 sections,
  5/5 chained 26/26) and `tests/proof-w6.cjs` (par section 5/5 won
  with 24/24 fish; zero section 24/24 with 3 hearts). **Worlds 7–8
  now exist as level files too** (W7: 3 levels, 27 fish; W8: 3
  levels, 27 fish) with deterministic gameplay proofs
  (`tests/proof-w7.cjs`, `tests/proof-w8.cjs`) and the full-campaign
  prover (`tests/proof-campaign.cjs`, 207/207 fish). DONE as data +
  proofs. **Caveat (WS-FIX4, 2026-12-07):** the per-world provers
  are not all fully green on the frozen candidate — W4's `mp`
  section has 1 of 4 phases failing at the boarding jump and its
  `zero`/`death` sections fail on the L1 crab-wait heart loss
  (see `PROVER_REPORT.md` §W4 disposition); W6 is fully green.
  The campaign prover (207/207) is the authoritative completion
  proof.
- [x] **Worlds 1–3 transcribed to schema-v1 JSON** (WS-C Step 1) —
  `src/levels/world1-level1.json`,
  `world2-level1.json`,
  `world3-level1.json` (renamed to filename==id by the fix wave;
  the old descriptive names `world1-level1-sunset-shallows.json`
  etc. no longer exist); all 12 level files valid
  (`node scripts/validate-levels.js`, re-run 2026-12-05 by
  WS-PPFIX-DOCS); arch4 JSON-vs-former-world cross-check green in
  the 71/71 run. DONE.
- [x] **Every level completion verified** — Worlds 1–3:
  deterministic gameplay proof (category (a): System 1, 24/24
  on 3 seeds, plus `tests/proof-w123.cjs` 18/18 gold); World 4:
  proof-w4 (category (a)); World 5: proof-w5 (category (a));
  World 6: proof-w6 (category (a)); Worlds 7–8: proof-w7 /
  proof-w8 (category (a)). **The full-campaign-route successor
  prover the old note said was owed now exists and is wired in:**
  `tests/proof-campaign.cjs` (wired as `campaign` in
  `run-all.js` by WS-FIX3) — 207/207 fish, 24/24 levels, seed
  12345, deaths 40/40 respawn-proven on the frozen candidate
  (see `PROVER_REPORT.md`); WS-FIX4 regenerates its evidence
  from the fixed tip in the final validation. The old "STALE BY
  DESIGN, PP-53" System 1 note is superseded by the campaign
  prover. Real-application input-driven 20-fish win (category
  (c)) still only on the older M2 tree; no full real-application
  win on this tip. DONE for the deterministic proofs; the
  real-application win stays OPEN.
- [ ] **Medal par times from prover runs (category (a))** (best of 5
  per level) — World 5 has prover-derived pars in its level JSONs
  (5-seed prover 2026-12-05, recorded in each level's `notes`:
  L1 gold 19 / silver 20, L2 gold 18 / silver 19, L3 gold 19 /
  silver 20). World 6 has prover-derived pars in its level JSONs
  (5-seed prover 2026-12-05: L1 gold 17 / silver 22, L2 gold 23 /
  silver 32, L3 gold 30 / silver 44 — the `notes` text wrongly called
  them placeholders; corrected 2026-12-06, PP-70). Worlds 1–4 have
  none. OPEN.
- [ ] **Visual checklist passed per world** (GDD §7) — no per-world
  visual sign-off recorded. OPEN.
- [ ] **No placeholders** — World 4 levels: no TODOs in `notes`;
  World 5/6 levels: pars are prover-derived in their JSONs (the W6
  `notes` text that called them placeholders was corrected
  2026-12-06, PP-70). OPEN (campaign-wide).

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
  loads have no hook; `tests/test-pp26.js` green. DONE (harness proof
  + real-application (category (c)) confirmation by WS-M3REVAL
  2026-12-05, both directions — see §7 item 1).
- [x] **CSP meta tag added** (SEC-02/PP-33) — defence in depth;
  `tests/test-pp33.js` green. DONE with the honest limit recorded:
  `'unsafe-inline'` is required while the game JS is inline, so the
  CSP alone would NOT neutralise an injected inline handler; PP-25's
  allowlist + escaping is the real fix. Real-application (category (c))
  confirmation DONE by WS-M3REVAL 2026-12-05 (see §7 item 3).
- [x] **Navigation / window guards + permission handler** (SEC-03/SEC-07,
  PP-26) — `main.js` `setWindowOpenHandler` deny + `will-navigate`
  preventDefault + permission-request handler denying all. DONE.
- [x] **THIRD_PARTY_NOTICES.md licence pointer corrected** (SEC-10) —
  licence is in the bundle trailer, not a header. DONE.
- [x] **Electron bump to ≥45.6.1** — pinned 45.6.1 (PP-37, `f9b4e31`);
  revalidated by WS-M3REVAL 2026-12-05: 45.6.1 is still the latest
  stable (46.0.0 is alpha, stable 2027-01-05; `npm view electron
  version` → 45.6.1); no bump needed. DONE. Re-confirmed by WS-PROD
  2026-12-07 (endoflife.date + npm): 45.6.1 is the latest stable
  45.x; supported to 2027-04-27; re-check at release time.
- [ ] **`npm audit` re-run outside the sandbox** — registry 403 here,
  re-confirmed by WS-M3REVAL 2026-12-05 (`403 policy_denied` on the
  audit endpoint; see `M3_REVALIDATION.md` RC-09) and again by
  WS-PROD 2026-12-07. OPEN (PP-37/RC-09).
- [x] **SEC-04 custom protocol / fuse flips** (SEC-05) — DISPOSITIONED
  by WS-PROD 2026-12-07 (PP-123): a custom protocol was NOT
  implemented, and the fuse mitigation is unusable — flipping
  `GrantFileProtocolExtraPrivileges` breaks the shipped game
  (file:// asar fails to load, reproduced 4/4). Four fuses flip and
  read back correctly; residual risk accepted with compensating
  controls (sandboxed renderer, no Node, no remote content, CSP
  `connect-src 'none'`, SEC-01 fixed). See `SECURITY_REPORT.md`
  SEC-04 disposition and `PACKAGING_POLICY.md`. Do NOT re-add the
  fifth fuse without a Windows boot test.
- [x] **SEC-08 packaging hygiene** — asar on, tests/docs/scripts/src/
  assets/node_modules excluded from the shipped app; `verify-package.cjs`
  enforces an ALLOWLIST (exactly the 5 shipping files). Verified on
  the WS-PROD 2026-12-07 Linux probe pack: asar 1,307,917 bytes, 7
  entries, verification PASSED (PP-122 fixed the 548-entry asar that
  shipped `node_modules/`). DONE for the mechanism; the Windows
  `dist/` listing is still owed (CI `package-win`).

## 5. Packaging & stores (§26 items 6–9; Phases Q/R/S)

- [x] **Windows packaging verified (mechanism)** — `pack:win32` runs
  `build:info` first (PP-34); the WS-PROD 2026-12-07 Linux probe pack
  with the identical flags proves the mechanism: asar 1,307,917
  bytes / 7 entries (exactly the 5 shipping files), `verify-package`
  PASSED, 4 fuses read back, packed binary boots and the live probe
  is green (see `PACKAGING_POLICY.md`). DONE for the mechanism.
  **Windows execution (category (d)) is still owed** — no Windows
  machine available locally; first real CI `package-win` run
  (billing block pending) must confirm the win32 `dist/` listing,
  the allowlist pass and the game booting with the four-fuse policy
  (PP-123 re-check). PARTIALLY OPEN.
- [ ] **Real Windows launch** — owner-only. OWNER-GATED
  (`OWNER_ACTIONS.md` #2).
- [ ] **Clean-machine installation** — no evidence. OPEN.
- [ ] **MSIX / Microsoft Store package** — not started; needs owner
  Partner Center account. The pack itself is ready to be the MSIX
  input (minimal asar, version-stamped metadata, unsigned `dist/`
  tree) — but MSIX conversion, signing and Store submission are
  owner-gated, and there is NO app icon in the repo (the pack ships
  Electron's default icon; real icon art is an owner/design
  decision). OWNER-GATED (`OWNER_ACTIONS.md` #9).
- [ ] **Steam preparation** — not started; needs owner Steam partner
  account. What exists today: a minimal, offline, launchable
  Electron build (Linux probe) with version metadata; what does NOT
  exist: any Steamworks integration, Steam Cloud, achievements,
  Input or Deck claims (none are made), capsule art, or a Steam
  package. OWNER-GATED (`OWNER_ACTIONS.md` #8).
- [ ] **Build hashes** — `build-info.json` is tracked and regenerated
  from the exact clean release tip on release commits (PP-58
  procedure in `scripts/build-info.js`) and fresh at packaging time
  by `pack:win32` (PP-34). The committed snapshot names its release
  commit; the unavoidable 1-commit lag (a file cannot contain its
  own commit's SHA) is documented in the procedure. No
  release-candidate hash recorded yet. OPEN.
- [ ] **Wine install approval (exe version stamping)** — owner-only.
  OWNER-GATED (`OWNER_ACTIONS.md` #1).

## 6. Documentation & delivery (§25 ledger; §26 items 10–20)

- [x] **§25 ledger complete (12/12)** — this workstream (WS-P39):
  the 7 missing docs created; `tests/test-pp39.js` re-run — see
  `TEST_MATRIX.md` §5 for the observed result. DONE (this commit).
- [x] **Defect register current** — `DEFECT_REGISTER.md` (PP-01..PP-124,
  statuses + evidence; PP-47..PP-61 added 2026-12-05 by WS-PPFIX-DOCS,
  PP-62/PP-63 by WS-W6, PP-93..PP-100 by WS-REVAL, PP-101..PP-123 by
  the campaign/fix waves, PP-124 filed by WS-FIX4 2026-12-07 — a
  test-oracle weakness, not a game defect). DONE.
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

## 7. Real-application confirmation items still needed (from WS-B/WS-D/WS-D2)

These are small, named, real-application checks (category (c),
Linux VM Electron) — not new features. Each needs one real run, not
a code change:

1. PP-26 real-application (category (c)) re-run of the updated check
   (test-build flag) — DONE by WS-M3REVAL 2026-12-05 (Linux VM
   Electron 45.6.1): production load has no `window.__game`;
   test-build load (flag injected) has it with `winGame` + `G`;
   0 console errors in both
   (`tests/evidence/m3reval-live-probe.json`,
   `tests/evidence/m3reval-testbuild-check.json`).
2. PP-42 real drag of a Settings slider in the real app — DONE by
   WS-M3REVAL 2026-12-05 (Linux VM Electron 45.6.1, real CDP mouse
   drag): Music slider 80→91, same DOM element throughout, label
   91%, panel stayed open, 0 console errors
   (`tests/evidence/m3reval-live-probe.json`,
   `tests/evidence/m3reval-settings-drag.png`).
3. PP-33 real-application run confirming the CSP does not block
   `three.min.js` — DONE by WS-M3REVAL 2026-12-05 (same production
   launch as item 1): CSP meta present, `THREE` loaded, canvas
   present, title visible, 0 console errors.
4. PP-35 real-application launch with a garbage `PP_WIDTH` — DONE by
   WS-M3REVAL 2026-12-05 (same production launch):
   `PP_WIDTH=abc PP_HEIGHT=-5` → inner size 1280×320 (width fell back
   to 1280, height clamped to the 320 floor).
5. PP-40 real screen-reader pass — STILL OPEN (owner territory: needs
   a real screen reader + human listening; the test asserts the
   regions exist, and WS-M3REVAL confirmed them in the live DOM:
   `#toast`/`#achToast` `role="status" aria-live="polite"`,
   `#teach` `aria-live="polite"`).
6. Full 20-fish real-application input-driven win (category (c)) on
   the mission branch (WS-D best 5/20; WS-D2 chain at CP1, 8/8 fish,
   2 hearts).
7. Real-application save close/reopen comparison (COMPLETABILITY_PROOF.md mode (i)).
