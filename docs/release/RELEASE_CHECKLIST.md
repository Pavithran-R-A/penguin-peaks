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

**Currency note (WS-PP154, 2026-12-09, PP-154 follow-up):** current evidence.
Suite **145/145** test files on the frozen candidate `3477abf5cf9ed1c0aca727d87e90b2336c712c3b` — 145/145.
Full-suite acceptance run on the fix content is recorded in
`tests/logs/run-all-2026-12-09T12-07-54-442Z.log` (145/145 ALL GREEN;
targeted verification on the fix tip: pp154 ALL CHECKS PASSED, the
fallback NOTE printed in a stamp-less checkout (simulated
website-pushed tree), and the lag check still FAILED a tampered stale
stamp 3 commits behind HEAD). Prior:
145/145 ALL GREEN in ONE clean run on the WS-PP138 fix tip
(`6f1c48211f27d1633ed24e178e71148c2d8e469f`). Campaign
**8 worlds / 24 levels / 207 fish**, `validate-levels.js` 24/24 valid,
`validate-release.js` RELEASE GATE: PASS, `run-arch.js` 9/9. The NEW6
wave (PP-146..PP-153) is recorded in TEST_MATRIX §2t and CHANGELOG.
GitHub Actions run **#97** HAS executed on the current 5-job workflow
(2026-12-09, tip `91d9d60`): security-audit + smoke PASSED,
package-win FAILED on the PP-138 EXE version read-back (`FileVersion`
`1.1.0` vs expected `1.1.0.0`), and test FAILED 144/145 on pp154
(the freeze stamp is a local-only commit the CI checkout cannot
resolve) — this wave fixes both; no artifact
exists for `3477abf5cf9ed1c0aca727d87e90b2336c712c3b` yet (PP-142). The
headline suite count + freeze SHA are pinned by `tests/test-pp154.js`
(PP-154): the test fails if the docs name a stale freeze or a stale
count — re-base the docs in the same wave as any freeze; after a
coordinator snapshot regenerates `build-info.json`, this test fails
until the docs are re-based to the newly stamped tip. The currency
notes below are superseded history: they record what was true at their
tip, marked SUPERSEDED.
WS-FIX9B tip suite result: 145/145 ALL GREEN in ONE clean run on the WS-FIX9B snapshot tip (see `PP_FIX9B_MANIFEST.md` in the audit dir).

**Currency note (SUPERSEDED — WS-FIX8, 2026-12-08, PP-143/PP-145):** superseded by the WS-FIX10 note above; the suite counts below are history.
Suite **130/130** test files on the frozen candidate `c2ac486` — 130/130
holds across a suite run + standalone pp134 re-run in this environment
(AUDIT-A: 130/130 clean on 2026-12-08; AUDIT-B: 129/130 in a single run
with a pp134 transient, standalone pp134 re-run ALL CHECKS PASSED) until
PP-145 lands a clean single run; the WS-FIX8 tip adds `pp127pin` (131
files). Campaign **8 worlds / 24 levels / 207 fish**,
`validate-levels.js` 24/24 valid, `validate-release.js` RELEASE
GATE: PASS, `run-arch.js` 9/9. GitHub Actions run **47818765855**
HAS executed — but on the OLD single-job workflow, before the 5-job
split; no CI run has executed on the current workflow and no artifact
exists for `c2ac486` (PP-142). The currency notes below are superseded
history: they record what was true at their tip, marked SUPERSEDED.
WS-FIX8 tip suite result: 131/131 ALL GREEN in ONE clean run on the WS-FIX8 tip (log `tests/logs/run-all-2026-12-08T05-58-35-616Z.log`; 989 PASS lines; the 15 FAIL lines in the log are the pp133/pp134 negative-control outputs — sabotaged packs correctly rejected). The pp134-re-run qualifier is now LIFTED: PP-145 landed the clean single run.

**Currency note (SUPERSEDED — WS-FIX6, 2026-12-07, PP-137):** superseded by the WS-FIX8 note above; the suite counts below are history. Suite **123/123** test files ALL GREEN (log `tests/logs/run-all-2026-12-07T20-21-28-470Z.log`), campaign **8 worlds / 24 levels / 207 fish**,
`validate-levels.js` 24/24 valid, `validate-release.js` RELEASE
GATE: PASS, `run-arch.js` 9/9. GitHub Actions run **47818765855**
HAS executed: the regression, architecture and Windows packaging
steps passed and the win32 artifact was uploaded; overall CI fails
on the **security audit** (extract-zip CVEs, PP-130), not on
billing. The PP-84 gate PASSES. Windows CI (`windows-latest`)
runs `pack:win32` natively, so exe version stamping needs no Wine
install — the owner action is now verifying stamping on the CI
artifact. The currency notes below are superseded history: they
record what was true at their tip, marked SUPERSEDED.

**Currency note (SUPERSEDED — WS-PPFIX-DOCS, 2026-12-05, PP-59):** this checklist
was written at `07b7662` and went stale at the M4QUAL integration +
W5/W6 landings. Suite counts (§1), campaign state (§2) and the
defect-register row (§6) were re-based to `96c4bb7` (69/69, 6 worlds
/ 12 levels / 99 fish) — superseded by the WS-FIX6 note above.
Items that record a dated verification on an
earlier tip keep their original commit/date. CI status at that time:
the gate was BLOCKED because the Actions allowance was exhausted
(PP-38); superseded 2026-12-07 by run 47818765855 — see the
WS-FIX6 note above.

**Currency note (SUPERSEDED — coordinator, 2026-12-06, PP-70):** the fix wave moved
the suite 69/69 → 71/71 (new `pp63` + `pp55runtime` tests) and renamed
the level files, and this checklist was never re-based. Suite counts
(§1) and campaign state (§2) were re-based to `fadec89` (71/71, 6
worlds / 12 levels / 99 fish) — superseded by the WS-FIX6 note
above. The System 1 citation in §2 is marked
STALE BY DESIGN (PP-53) and the W6 placeholder-par wording is corrected
— see those rows. Nothing else in this doc changed its meaning.

**Currency note (SUPERSEDED — WS-CAMP123, 2026-12-07):** the Worlds 1–3 expansion
landed (6 new levels, annex north of World 6). Campaign state (§2) was
re-based to the `ws-camp123` tip (6 worlds / 18 levels / 153
fish) — superseded by the WS-FIX6 note above; the §2 row below is updated. Suite counts (§1): final
full-suite run on that tip 2026-12-07 IST — **94/94 test files ALL
GREEN** (log `tests/logs/run-all-2026-12-06T21-34-51-489Z.log`),
arch prototype **9/9 green**, `validate-levels.js` 18/18 valid. The
PP-84 gate at that tip FAILED by design (18/24 levels, 6/8 worlds —
Worlds 7–8 had not yet landed; WS-CAMP78/78B has since completed
them and the gate PASSES — see the WS-FIX6 note above).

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
  *gate* now fails on the security audit (PP-130), not on the
  allowance — see the CI row below and the WS-FIX6 note above.
  DONE as a defect.
- [x] **Original regression tests all passing** — `node tests/run-all.js`
  **123/123 green at the WS-FIX6 tip**, run by WS-FIX6 2026-12-07 (log
  `tests/logs/run-all-2026-12-07T20-21-28-470Z.log`; 941 PASS lines, 0 FAIL). Earlier runs are history:
  71/71 green at `fadec89` (log
  `tests/logs/run-all-2026-12-05T19-16-34-293Z.log`; 460 PASS lines,
  0 FAIL; independently re-run by WS-AUDIT on `4b55530`: 71/71 ALL
  GREEN) and 114/114 green at the frozen candidate `8f6f3a1`
  (WS-FIX4, 2026-12-07, 671 PASS / 0 FAIL, log
  `tests/logs/run-all-2026-12-07T11-01-40-844Z.log`).
  **Update (WS-FIX8, 2026-12-08, PP-143/PP-145): 130/130 on the
  frozen candidate `c2ac486`** — 130/130 holds across a suite run +
  standalone pp134 re-run in this environment (AUDIT-A: 130/130
  clean; AUDIT-B: 129/130 single run, pp134 transient, standalone
  re-run ALL CHECKS PASSED) until PP-145 lands a clean single run.
  WS-FIX8 tip suite result: 131/131 ALL GREEN in ONE clean run on the WS-FIX8 tip (log `tests/logs/run-all-2026-12-08T05-58-35-616Z.log`; 989 PASS lines; the 15 FAIL lines in the log are the pp133/pp134 negative-control outputs — sabotaged packs correctly rejected). The pp134-re-run qualifier is now LIFTED: PP-145 landed the clean single run.
  DONE at this tip.
- [x] **New regression tests all passing** — arch prototype 8 files green
  (`node tests/run-arch.js`, `ALL ARCH PROTOTYPE TESTS GREEN (8 files)`,
  re-run by WS-PPFIX-DOCS 2026-12-05 at `96c4bb7`); World 4 levels
  green within the 123/123 run; pp37/38/39 wired into `run-all.js`.
  **Update (WS-FIX4, 2026-12-07): arch prototype is 9 files green**
  (WS-ARCH2 extended `run-arch.js` to all 9); Worlds 1–8 green
  within the 114/114 run. DONE at this tip.
- [ ] **CI passing on exact release commit** — workflow
  `.github/workflows/ci.yml` exists on the mission branch and is
  validated locally (YAML parses; `npm ci` + validate-levels +
  `run-all.js` + `run-arch.js`; a failing test fails the step).
  GitHub Actions run **47818765855** HAS executed: the regression,
  architecture and Windows packaging steps passed and the win32
  artifact was uploaded. Overall CI still fails — on the **security
  audit** (extract-zip CVEs, PP-130), not on billing. OPEN until the
  audit gate is green on the release commit.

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
  (`tests/test-world4-levels.js` within the 123/123 run); loader +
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
  the 123/123 run. DONE.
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
  machine available locally; the CI `package-win` step HAS run
  (run 47818765855, Windows packaging passed, artifact uploaded)
  and the win32 `dist/` listing is still owed as evidence from
  that artifact: confirm the listing, the allowlist pass and the
  game booting with the four-fuse policy
  (PP-123 re-check). PARTIALLY OPEN.
- [ ] **Real Windows launch** — owner-only. OWNER-GATED
  (`OWNER_ACTIONS.md` #2).
- [ ] **Clean-machine installation** — no evidence. OPEN.
- [ ] **MSIX / Microsoft Store package** — preparation DONE
  (WS-STORE 2026-12-08): manifest template, MSIX config, privacy
  policy + support drafts, descriptions, screenshots, age-rating
  prep, WACK instructions, save-compatibility note — all in
  `docs/release/store/`. What remains needs the owner Partner
  Center account: identity values, the `.msix` build itself,
  signing, WACK run, submission. No icon art exists (pack ships
  Electron's default icon; real icon art is an owner/design
  decision). OWNER-GATED (`OWNER_ACTIONS.md` #9, #13).
- [ ] **Steam preparation** — preparation DONE (WS-STORE 2026-12-08):
  SteamPipe app/depot templates, launch config, system
  requirements, descriptions, 6 genuine screenshots, trailer
  plan, language/controller/accessibility declarations, content
  survey + AI disclosure, reviewer instructions, release notes,
  owner upload checklist — all in `docs/release/steam/`. What
  remains needs the owner Steam partner account: app creation,
  $100 Direct fee, build upload, submission. No Steamworks
  integration, Steam Cloud, achievements, Input or Deck claims
  (none are made); no capsule art (owner action 16). OWNER-GATED
  (`OWNER_ACTIONS.md` #8, #12).
- [ ] **Build hashes** — `build-info.json` is tracked and regenerated
  from the exact clean release tip on release commits (PP-58
  procedure in `scripts/build-info.js`) and fresh at packaging time
  by `pack:win32` (PP-34). The committed snapshot names its release
  commit; the unavoidable 1-commit lag (a file cannot contain its
  own commit's SHA) is documented in the procedure. No
  release-candidate hash recorded yet. OPEN.
- [ ] **Verify exe version stamping on the CI artifact** — the
  `package-win` job now reads the version resource back from the
  Windows artifact and fails unless FileVersion/ProductVersion are
  exactly `1.1.0.0` (WS-STORE 2026-12-08, `.github/workflows/
  ci.yml`). What remains is the owner confirming the step passed on
  the frozen candidate run + spot-checking Properties → Details
  (OWNER_ACTIONS.md #1). OWNER-GATED (confirmation only).
- [x] **Windows customer-ready distribution record** — `docs/release/
  WINDOWS_DISTRIBUTION.md` (WS-STORE 2026-12-08): all §11 items
  evidenced per item (launch acceptance, clean-machine notes,
  metadata, portable, offline, save, upgrade, uninstall, allowlist,
  notices, checksums, provenance, retention). DONE.
- [x] **Consolidated owner acceptance guide** — `docs/release/
  OWNER_ACCEPTANCE_GUIDE.md` (WS-STORE 2026-12-08, brief §14): one
  document covering build download + SHA verification, portable
  launch, first-launch checklist, save/reopen, upgrade, full
  campaign playtest, graphics/performance, gamepad, phone touch,
  audio, accessibility, Steam + Partner Center requirements,
  submission approvals, and the reporting template. DONE.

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
- [x] **Store listing materials** — Steam + Microsoft Store kits
  prepared (WS-STORE 2026-12-08): `docs/release/steam/` +
  `docs/release/store/` (descriptions, templates, checklists,
  screenshots). Owner account actions remain. DONE (engineering).
- [ ] **Original artwork / promotional assets** — in-game art is
  code-modelled; 6 genuine gameplay screenshots captured
  (WS-STORE 2026-12-08, `docs/release/steam/screenshots/`). No
  capsule/library/hero/icon/trailer art exists — owner/design
  action 16. OPEN.
- [x] **Release notes** — `docs/release/steam/release-notes-1.1.0.md`
  (WS-STORE 2026-12-08), with a Known limitations section. DONE.
- [x] **Known limitations** — consolidated in the release notes
  (`docs/release/steam/release-notes-1.1.0.md`) and the owner
  acceptance guide §1/§16. DONE.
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
