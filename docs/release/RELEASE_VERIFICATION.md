# Penguin Peaks — Release Verification

**Branch:** `release/penguin-peaks-commercial-v1` · **Base commit:** `fadec89`
· **Date:** 2026-12-06 · **Author:** WS-P39 (M4, PP-39); re-based to
`96c4bb7` by WS-PPFIX-DOCS 2026-12-05 (PP-59) and to `fadec89` by the
coordinator 2026-12-06 (PP-70 — see currency note below)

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
**8 worlds / 24 levels / 207 fish**, `validate-release.js` RELEASE
GATE: PASS. The NEW6 wave (PP-146..PP-153) is recorded in TEST_MATRIX
§2t and CHANGELOG. GitHub Actions run **#97** HAS executed on the
current 5-job workflow (2026-12-09, tip `91d9d60`): security-audit +
smoke PASSED, package-win FAILED on the PP-138 EXE version read-back
— this wave fixes it, and test FAILED 144/145 on pp154 — this wave
fixes that too; no artifact exists for
`3477abf5cf9ed1c0aca727d87e90b2336c712c3b` (PP-142). The PP-84 gate PASSES. The §1 suite row is re-based to the
frozen candidate below. The headline suite count + freeze SHA are
pinned by `tests/test-pp154.js` (PP-154). The currency notes below are
superseded history: they record what was true at their tip, marked
SUPERSEDED. WS-FIX10 tip suite result: full-suite acceptance run on the snapshot tip is recorded in `PP_FIX10_PUSH_MANIFEST.md` (audit dir). Prior WS-FIX9B tip suite result: full-suite acceptance run on the snapshot tip is recorded in `PP_FIX9B_MANIFEST.md` (audit dir).

**Currency note (SUPERSEDED — WS-FIX8, 2026-12-08, PP-143/PP-145):** superseded by the WS-FIX9 note above; the suite counts below are history.
Suite **130/130** test files on the frozen candidate `c2ac486` — 130/130
holds across a suite run + standalone pp134 re-run in this environment
(AUDIT-A: 130/130 clean on 2026-12-08; AUDIT-B: 129/130 in a single run
with a pp134 transient, standalone pp134 re-run ALL CHECKS PASSED) until
PP-145 lands a clean single run; the WS-FIX8 tip adds `pp127pin` (131
files). Campaign **8 worlds / 24 levels / 207 fish**,
`validate-release.js` RELEASE GATE: PASS. GitHub Actions run
**47818765855** HAS executed — but on the OLD single-job workflow,
before the 5-job split; no CI run has executed on the current workflow
and no artifact exists for `c2ac486` (PP-142). The PP-84 gate PASSES.
The §1 suite row is re-based to the frozen candidate below. The currency
notes below are superseded history: they record what was true at their
tip, marked SUPERSEDED. WS-FIX8 tip suite result: 131/131 ALL GREEN in ONE clean run on the WS-FIX8 tip (log `tests/logs/run-all-2026-12-08T05-58-35-616Z.log`; 989 PASS lines; the 15 FAIL lines in the log are the pp133/pp134 negative-control outputs — sabotaged packs correctly rejected). The pp134-re-run qualifier is now LIFTED: PP-145 landed the clean single run.

**Currency note (SUPERSEDED — WS-FIX6, 2026-12-07, PP-137):** superseded by the WS-FIX8 note above; the suite counts below are history. Suite **123/123** test files ALL GREEN (log `tests/logs/run-all-2026-12-07T20-21-28-470Z.log`), campaign **8 worlds / 24 levels / 207 fish**,
`validate-release.js` RELEASE GATE: PASS. GitHub Actions run
**47818765855** HAS executed: the regression, architecture and
Windows packaging steps passed and the win32 artifact was
uploaded; overall CI fails on the **security audit** (extract-zip
CVEs, PP-130), not on billing. The PP-84 gate PASSES. The §1 suite
row is re-based to the WS-FIX6 tip below. The currency notes below
are superseded history: they record what was true at their tip,
marked SUPERSEDED.

**Currency note (SUPERSEDED — WS-PPFIX-DOCS, 2026-12-05, PP-59):** this doc was
written at `07b7662` and went stale at the M4QUAL integration + W5/W6
landings. The suite rows in §1 were re-based to `96c4bb7` (69/69,
6 worlds / 12 levels / 99 fish) — superseded by the WS-FIX6 note
above. Rows in §2–§8 that record a dated
verification on an earlier tip keep their original commit/date — they
are historical evidence, not current-state claims. CI status at that
time: the gate was BLOCKED because the Actions allowance was
exhausted (PP-38); "CI green on the release commit"
appears only as a gate name/aspiration, never as a claim. Superseded
2026-12-07 by run 47818765855 — see the WS-FIX6 note above.

**Currency note (SUPERSEDED — coordinator, 2026-12-06, PP-70):** the fix wave moved
the suite 69/69 → 71/71 (new `pp63` + `pp55runtime` tests) and renamed
the level files, and this doc was never re-based. The suite rows in §1
were re-based to `fadec89` (71/71, 6 worlds / 12 levels / 99 fish) —
superseded by the WS-FIX6 note above.
The System 1 row in §2 is marked STALE BY DESIGN (PP-53): the prover
fails on the current tip and a full-campaign-route successor is owed;
do not run that row as a current claim.

**Currency note (WS-FIX4, 2026-12-07):** the frozen candidate is
`8f6f3a1` (mission branch `release/penguin-peaks-commercial-v1`):
suite **114/114** test files ALL GREEN, campaign **8 worlds / 24
levels / 207 fish**, `validate-levels.js` 24/24 valid,
`validate-release.js` RELEASE GATE: PASS, `run-arch.js` 9/9. The
§1 suite rows are re-based to `8f6f3a1` below. §2 gains the
full-campaign prover successor row the old currency note said was
owed. §4/§5/§7 live-confirmation and packaging rows are brought
current with the WS-M3REVAL live runs and the WS-PROD Linux probe
pack. Rows in §2–§8 that record a dated verification on an earlier
tip keep their original commit/date — they are historical evidence,
not current-state claims. WS-FIX4 re-ran the FULL suite on the
fixed tip 2026-12-07: **114/114 ALL GREEN** (log
`tests/logs/run-all-2026-12-07T11-01-40-844Z.log`), `run-arch.js` 9/9,
`validate-levels.js` 24/24 valid, `validate-release.js` RELEASE GATE:
PASS. The fixed-tip results are recorded in
`PP_FIX4_PUSH_MANIFEST.md` (audit dir).

**Purpose:** for each release claim, the exact command to run, the
expected output, and where the evidence lives. A claim is VERIFIED
only when the command was actually run and its output matches.
Anything else is marked **NOT VERIFIED** — never "passed" on the
strength of a design doc or an old run on a different tree.

**Environment note:** all commands below run in the repo worktree on
this Linux VM unless stated otherwise. `node_modules` is symlinked
into worktrees (never copied). Linux Electron runs are **not** Windows
evidence; where a check needs Windows, it says so.

**Verification terminology:** this doc uses the five categories defined
in `VERIFICATION_TERMINOLOGY.md` — (a) deterministic gameplay proof,
(b) rendered Electron screenshots, (c) real application input-driven
completion, (d) packaged Windows execution, (e) human acceptance.
"Live" on its own is never a category: every row names the category
its evidence actually supports.

## 1. Regression suite

| Claim | Command | Expected output | Evidence location | Status at `fadec89` |
|---|---|---|---|---|
| Full regression suite green | `node tests/run-all.js` | Exit 0; `145/145 test files passed`, `ALL GREEN` | `tests/logs/run-all-<timestamp>.log` | **VERIFIED** — frozen candidate `cd85fdb50586fa7e0f8b25717b4c739bd7e7d9f2` (WS-FIX10 fix tip): full-suite acceptance run on this snapshot tip is recorded in `PP_FIX10_PUSH_MANIFEST.md` in the audit dir. Prior: frozen candidate `784f5df531d179830c187b46f637068ab08b9dce` (WS-FIX9B fix tip): 145/145 ALL GREEN in ONE clean run on the WS-FIX9B snapshot tip (see `PP_FIX9B_MANIFEST.md` in the audit dir). Prior: frozen candidate `58af755d8fb6bc84d99abac708b12e0c96a66fec`: 145/145 ALL GREEN in ONE clean run on the WS-FIX9 tip (log `tests/logs/run-all-2026-12-08T11-56-16-526Z.log`). Prior: frozen candidate `c2ac486`: 130/130 holds across a suite run + standalone pp134 re-run (AUDIT-A: exit 0, 130/130 clean, 826 PASS lines, 0 FAIL, 2026-12-08; AUDIT-B: 129/130 in a single run, pp134 transient, standalone pp134 re-run ALL CHECKS PASSED) — the pp134-re-run qualifier applies until PP-145 lands a clean single run. WS-FIX8 tip suite result: 131/131 ALL GREEN in ONE clean run on the WS-FIX8 tip (log `tests/logs/run-all-2026-12-08T05-58-35-616Z.log`; 989 PASS lines; the 15 FAIL lines in the log are the pp133/pp134 negative-control outputs — sabotaged packs correctly rejected). The pp134-re-run qualifier is now LIFTED: PP-145 landed the clean single run. Prior: WS-FIX6 tip, 123/123 green (log `tests/logs/run-all-2026-12-07T20-21-28-470Z.log`; 941 PASS lines, 0 FAIL); frozen candidate `8f6f3a1`: exit 0, 114/114, 671 PASS lines, 0 FAIL (WS-FIX4 base verification 2026-12-07) **and fixed tip: exit 0, 114/114 ALL GREEN** (log `tests/logs/run-all-2026-12-07T11-01-40-844Z.log`, 2026-12-07). Prior: coordinator run 2026-12-06 at `fadec89`: exit 0, 71/71, 460 PASS lines, 0 FAIL; log `tests/logs/run-all-2026-12-05T19-16-34-293Z.log` (independently re-run by WS-AUDIT on `4b55530`: 71/71 ALL GREEN; prior: WS-PPFIX-DOCS run at `96c4bb7`, 69/69, 449 PASS lines, 0 FAIL) |
| Arch prototype tests green | `node tests/run-arch.js` | Exit 0; `ALL ARCH PROTOTYPE TESTS GREEN (9 files)` | stdout (no log file is written) | **VERIFIED** — frozen candidate `8f6f3a1`: exit 0, 9 files green (WS-FIX4 base verification 2026-12-07). Prior: WS-PPFIX-DOCS run 2026-12-05 at `96c4bb7`: exit 0, 8 files green (was 3 files / 40 checks at `07b7662`; extended to 8 files by WS-M4QUAL, to 9 by WS-ARCH2, see `M4_QUALIFICATION.md` §9) |
| `npm test` runs the suite | `npm test` | Same as `node tests/run-all.js` (`package.json` script `test`) | `tests/logs/` | **VERIFIED** — `npm test` is defined as `node tests/run-all.js`; WS-P39 ran the underlying command directly |
| PP-37 Electron currency | `node tests/test-pp37.js` | Exit 0; `ALL CHECKS PASSED` | stdout | **VERIFIED** — WS-M3REVAL 2026-12-05 at `01811af`: lockfile Electron 45.6.1, still the latest stable (`npm view electron version` → 45.6.1; 46.0.0 alpha, stable 2027-01-05) |
| PP-38 CI exists | `node tests/test-pp38.js` | Exit 0; `ALL CHECKS PASSED` | stdout | **VERIFIED** — WS-M3REVAL 2026-12-05 at `01811af`: `.github/workflows/ci.yml` exists and runs `node tests/run-all.js`; workflow validated locally (see `M3_REVALIDATION.md` PP-38). **Update (WS-FIX6, 2026-12-07, PP-137):** Actions run 47818765855 HAS executed (regression + architecture + Windows packaging passed); overall CI fails on the security audit (PP-130), not on billing. At `01811af` no run had executed (allowance exhausted — BLOCKED, not a test failure) |
| PP-39 ledger complete | `node tests/test-pp39.js` | Exit 0; `ALL CHECKS PASSED` | stdout | **VERIFIED after this workstream** — see `TEST_MATRIX.md` §5 for the observed output |

## 2. Completability (Phase D)

| Claim | Command / procedure | Expected output | Evidence location | Status |
|---|---|---|---|---|
| Full-campaign prover (category (a)) — the successor prover the old STALE BY DESIGN note said was owed | `node tests/proof-campaign.cjs` (wired as `campaign` in `run-all.js`) | Exit 0; 207/207 fish, 24/24 levels, seed 12345, deaths respawn-proven at every checkpoint | `tests/evidence/proof-campaign.json`; `COMPLETABILITY_PROOF.md` | **VERIFIED on the frozen candidate `8f6f3a1`** — 207/207 fish, 595.83 s, deaths 40/40 (WS-PROVER/WS-FIX3). **Caveat (WS-FIX4, 2026-12-07):** the deaths evidence at base had 8 falls with `fell: false` that passed on a heart spent elsewhere (PP-124, test-oracle weakness); WS-FIX4 strengthened the oracle and re-proved 40/40 with real observed falls — the evidence is regenerated from the fixed tip in the final validation. The per-level `bestTime`/medal table is re-verified after the F-01 fix (adventure-mode timer regression) in the same run. |
| Deterministic 24-fish win, 3 seeds (category (a)) | `node tests/proof-system1.cjs` | Exit 0; 24/24 WON on seeds 12345, 7, 999 (51.98–55.52 s) | `tests/evidence/proof-system1.json` | **STALE BY DESIGN (PP-53)** — the adventure is now the 12-level manifest campaign, so the old 24-fish primary route no longer wins: the prover exits 1 (`primary24=false`, 0/3 seeds) on the current tip, verified by WS-AUDIT 2026-12-06 and the coordinator. Do NOT run this row as a current claim. **The full-campaign-route successor prover is no longer owed — it exists (see the row above).** Historical record only: VERIFIED (2026-12-04, WS-D) on the old 3-level tree; `COMPLETABILITY_PROOF.md` §1 records the WS-D run |
| Real-application input-driven 20-fish win (category (c)) on the mission branch | `node tests/proof-live.cjs` (mode a) / `tests/proof-live-stopped.cjs` (chain) | `state:'won'`, 20 fish, via real input events only, in the real Linux-VM Electron app | `tests/evidence/proof-live-*.json` + PNGs | **NOT VERIFIED** — best 5/20 in the real app (WS-D); chain reached CP1, 8/8 fish, 2 hearts (WS-D2). Full real-application win still outstanding — and a (c) win is not packaged Windows execution (category (d)) |
| Stopped-position (−3.5,−17) jump, real app (category (c)) | `node tests/proof-live-stopped.cjs` (jump17 mode) | ≥3/5 attempts land the jump | `tests/evidence/proof-live-stopped-jump17.json` + PNGs | **VERIFIED (2026-12-05, WS-D2)** — 4/5 (jump itself 6/6 from a valid stop); 2/2 re-check after the steering fix |
| Real-application smoke (category (c)) (title, Start click, walk, 0 errors) | `node tests/proof-live-smoke.cjs` | `state:'playing'`, walk north at 7.2 u/s, 0 console errors | `tests/evidence/proof-live-smoke.json` | **VERIFIED (2026-12-04, WS-D)** |

## 3. World 4 level data

| Claim | Command | Expected output | Evidence location | Status |
|---|---|---|---|---|
| World 4 levels validate under schema v1 | `node tests/test-world4-levels.js` (or via `run-all.js` as `world4`) | `ALL CHECKS PASSED (3 levels, 25 fish, 6 checkpoints, 3 goals)` | stdout / run-all log | **VERIFIED** — WS-P39 run-all run: 17/17 checks green |
| Arch level-format checks | `node tests/test-arch-level-format.js` | `PASS: 15 level-format checks` | stdout | **VERIFIED** — WS-P39 run-arch run |

## 4. Security

| Claim | Command / procedure | Expected output | Evidence location | Status |
|---|---|---|---|---|
| Stored-XSS vector closed (SEC-01/PP-25) | `node tests/test-pp25.js` | `PP-25: ALL PASS` | stdout / run-all log | **VERIFIED** — WS-P39 run-all run |
| `window.__game` test-build gated (SEC-06/PP-26) | `node tests/test-pp26.js` | `PP-26: ALL PASS` | stdout / run-all log | **VERIFIED in harness** — real-application (category (c)) re-run **VERIFIED by WS-M3REVAL 2026-12-05** (Linux VM Electron 45.6.1): production load has no `window.__game`; test-build load (flag injected) has it with `winGame` + `G`; 0 console errors in both (`tests/evidence/m3reval-live-probe.json`, `tests/evidence/m3reval-testbuild-check.json`) |
| CSP present, game loads (SEC-02/PP-33) | `node tests/test-pp33.js` | `PP-33: ALL PASS` | stdout / run-all log | **VERIFIED in harness** — real-application (category (c)) confirmation **VERIFIED by WS-M3REVAL 2026-12-05** (same production launch as PP-26): CSP meta present, `THREE` loaded, canvas present, title visible, 0 console errors |
| No network at runtime | `grep -c http app/index.html main.js` (expect 0 in game source) + CDP network capture on a live run | 0 `http` strings; exactly 2 `file://` requests, 0 external hosts | `SECURITY_REPORT.md` "Runtime network behaviour" | **VERIFIED from source** (WS-N, 2026-12-04); CDP observation corroborated by the WS-PROD 2026-12-07 Linux probe pack live probe (`tests/prod-pack-probe.cjs`): reload = exactly 2 `file://` requests, 0 external hosts |
| `npm audit` clean | `npm audit` (outside this sandbox — registry 403 here) | 0 vulnerabilities (or a triaged list) | — | **NOT VERIFIED** — never ran (PP-37) |
| No secrets in repo | `grep -riE 'api[_-]?key|secret|password|token|ghp_|AKIA' --exclude-dir=node_modules --exclude=package-lock.json .` | 0 hits | `SECURITY_REPORT.md` | **VERIFIED (2026-12-04, WS-N)** — WS-P39 did not re-run the grep |

## 5. Packaging (Phase Q — not yet run)

| Claim | Command / procedure | Expected output | Evidence location | Status |
|---|---|---|---|---|
| `pack:win32` runs `build:info` first | `node tests/test-pp34.js` | `PP-34: ALL PASS` | stdout / run-all log | **VERIFIED in harness** — WS-P39 run-all run |
| Packaged `dist/` contents correct (asar on; tests/docs/scripts excluded; fuses flipped) | `npm run pack:win32`, then list `dist/` and run `npx @electron/fuses read` | asar present; no `tests/`/`docs/`/`scripts/` in `resources/app`; fuses `RunAsNode`/`nodeOptions`/`nodeCliInspect` off; `GrantFileProtocolExtraPrivileges` NOT flipped (PP-123) | `dist/` listing (to be recorded) | **VERIFIED for the mechanism** — WS-PROD 2026-12-07 Linux probe pack with the identical `pack:win32` flags: asar 1,307,917 bytes / 7 entries (exactly the 5 shipping files), `verify-package.cjs` PASSED, `flip-fuses.mjs --check` PASSED (4 fuses), packed binary boots, live probe green (see `PACKAGING_POLICY.md`; artifact tarball + SHA-256 under `~/workspace/penguin-peaks-audit/pp-pack-probe/ws-prod/`). WS-FIX4 builds a fresh probe pack from the fixed tip (see `PP_FIX4_PUSH_MANIFEST.md`). The Windows `dist/` listing is still owed as evidence from the CI artifact (run 47818765855, Windows packaging passed, artifact uploaded) — no Windows claim is made from the Linux probe. CI now has a build + pack + packaging-verification step (PP-60, `.github/workflows/ci.yml`), which HAS run; the packaging-verification step now includes launch acceptance (PP-134, WS-FIX6), so the Windows artifact's launch acceptance is the authoritative Windows check — it does not verify this row from the Linux probe |
| Windows `.exe` runs on real Windows (category (d)) | Owner hardware run | Install, launch, gameplay, save, uninstall | Owner evidence (to be recorded) | **NOT VERIFIED — OWNER-GATED** |

## 6. Performance (Phase K)

| Claim | Command / procedure | Expected output | Evidence location | Status |
|---|---|---|---|---|
| 60 FPS on hardware-accelerated Windows | Owner hardware run: fps + frame-time p50/p95 per world at 1080p, default + Low quality | ≥60 fps sustained (target) | `PERFORMANCE_REPORT.md` §1 (to be appended) | **NOT VERIFIED** — VM SwiftShader ~2.4 fps is not hardware evidence |
| Cold-start time | Measure on the Windows candidate | Time to title / to playing, recorded | `PERFORMANCE_REPORT.md` | **NOT VERIFIED** |
| Memory footprint | Measure working set after 10 min play on Windows | Recorded number | `PERFORMANCE_REPORT.md` | **NOT VERIFIED** |

## 7. Human / owner-only verification

| Claim | Procedure | Evidence location | Status |
|---|---|---|---|
| Human playtest (fun/feel) (category (e)) | Owner plays Worlds 1–8 | Owner's notes (to be recorded) | **NOT VERIFIED — OWNER-GATED** |
| Sound by ear | Owner listens on real hardware | Owner's notes | **NOT VERIFIED — OWNER-GATED** |
| Real gamepad | Owner: physical Xbox-compatible controller, gameplay + full menu nav | Owner's notes | **NOT VERIFIED — OWNER-GATED** |
| Phone touch tap | Owner: tap forward control on a real phone; multitouch + jump + dash/slide | Owner's notes | **NOT VERIFIED — OWNER-GATED** |
| Settings slider live drag | One drag of a volume slider in a real browser | Note in `DEFECT_REGISTER.md` PP-42 row | **VERIFIED by WS-M3REVAL 2026-12-05** (Linux VM Electron 45.6.1, real CDP mouse drag): Music slider 80→91, same DOM element throughout, label 91%, panel stayed open, 0 console errors (`tests/evidence/m3reval-live-probe.json`, `tests/evidence/m3reval-settings-drag.png`) |
| Real screen-reader pass | Screen reader announces fish pickups / achievements / toasts | Note in `DEFECT_REGISTER.md` PP-40 row | **NOT VERIFIED** (test asserts regions exist only) |
| `PP_WIDTH` garbage-value launch | One real-application (category (c)) Electron launch with `PP_WIDTH=abc` | Note in `DEFECT_REGISTER.md` PP-35 row | **VERIFIED by WS-M3REVAL 2026-12-05** (same production launch as PP-26): `PP_WIDTH=abc PP_HEIGHT=-5` → inner size 1280×320 (width fell back to 1280, height clamped to the 320 floor) |

## 8. Ledger & docs (§25)

| Claim | Command / procedure | Expected output | Evidence location | Status |
|---|---|---|---|---|
| All 12 §25 docs exist | `ls docs/release/` + `node tests/test-pp39.js` | 12 files; `ALL CHECKS PASSED` | `TEST_MATRIX.md` §5 | **VERIFIED after this workstream** |
| Ledger count correct (7 missing of 12, not 9) | `ls docs/release/` before writing: 5 of the 12 exist (RELEASE_MISSION, DEFECT_REGISTER, GAME_DESIGN_DOCUMENT, SECURITY_REPORT, OWNER_ACTIONS) | 5 present, 7 missing | `RELEASE_MISSION.md` (M4 coordinator record) | **VERIFIED** — WS-P39 listed the directory before writing |

## 9. Rules for future verifiers

1. Re-run the commands in §1 on every commit that touches game code,
   tests, or packaging. A stale green is not evidence.
2. Never merge different test types into one statistic (suite files ≠
   arch checks ≠ deterministic gameplay proofs (a) ≠ real-application
   driver results (c) ≠ human playtests (e)).
3. Never describe a Linux Electron run as Windows proof — category (c)
   is not category (d).
4. A check that needs hardware, a human, or an account is OWNER-GATED,
   not "passed by analogy".
5. When a row flips to VERIFIED, record the date, the command, and the
   log/evidence path in the Status column.
