# Penguin Peaks — Commercial Release Mission Ledger

**Branch:** `release/penguin-peaks-commercial-v1` (from `bec80bb`, local audit-remediation tip)
**Base commits (verified 2026-12-04):**
- Remote `main` = `4e53bf25` (Windows Electron build v1.0.0).
- Remote `audit-remediation` = `bfe7a6e5` (single snapshot commit of the local 23-commit M0–M2 history).
- Local tip `bec80bb` — content IDENTICAL to remote `bfe7a6e5` except 6 binary evidence PNGs that were excluded from the GitHub snapshot by design (backed up to pCloud). Verified via `git diff bfe7a6e5 bec80bb` — 6 files changed, all binary screenshots, 0 text differences.
- Local audit-remediation history (23 commits) was never pushed as history; remote holds the squash snapshot only. Do NOT force-push or rewrite history.

**Mission doc:** `~/workspace/penguin-peaks-release-mission/MASTER_EXECUTION_MISSION.md` (owner-issued 2026-11-30 21:56 IST).

## Queue note (important)

The mission doc (§0, §28) says do NOT start Penguin Peaks until Tide Table Diner, Cat Cafe Diner and Golden Ladle have passed their completion gates. This mission was nevertheless started **2026-12-04 21:40 IST by direct parent dispatch, per the owner's overnight order** ("keep working the entire night... proceed with the next work... do not stop at all until I wake up"). The Tide Table Diner gameplay-perfection mission is still running in parallel (coordinator e333b77f). This early start is recorded here, not hidden. Cat Cafe and Golden Ladle missions were NOT started by this coordinator. If the owner countermands, this mission pauses and its state is resumable from this ledger.

## Milestone definitions (M0–M2 inherited; M3–M5 defined here — no M3–M5 definition existed in prior docs)

- **M0 — Baseline audit (COMPLETE 2026-11-27):** independent audit, 10 defects PP-01..PP-10, verdict not-ready. See `AUDIT_BASELINE.md`.
- **M1 — Defect repair (COMPLETE):** PP-01..PP-10 reproduced + fixed with regression tests. See `AUDIT_M1.md`.
- **M2 — Vertical slice (COMPLETE, tip `bec80bb`):** movement/camera, belly-slide, settings/accessibility, controller, audio, progression/UI, save v2, packaging. 17/17 tests green. Real-application input-driven win (category (c)) evidenced: 20/20 fish, 0:52, 0 console errors (see `VERIFICATION.md` §2, `STATUS.md`). See `AUDIT_M2.md`.
- **M3 — Defect closure + proven completability (THIS MISSION, in progress):** Phases A, B, D, O of the mission doc.
  - A: full forensic audit → defect register (PP-27+).
  - B: PP-11..PP-26 resolved with regression tests.
  - D: completability proven — deterministic reachability for every mandatory route + real-application input-driven (category (c)) 20-fish win re-proven on the current tree + all-24-fish run + death/checkpoint recovery + individual-world completion (PP-11).
  - O: automated QA expanded (physics property tests, input-state, save migration/corruption, adversarial input).
  - Gate: zero critical/high defects; full suite green; real-application input-driven win (category (c)) reproduced on the mission branch.
- **M4 — Commercial campaign + presentation:** Phases C, E, F, G, H, I, J, K, L, M.
  - C: modular architecture + data-driven levels (incremental, no flag-day rewrite).
  - E: game design document. F: 8 worlds / ~24 handcrafted levels. G: psychology/replayability. H: game feel. I: art. J: UI/UX/accessibility. K: performance (60 FPS target, measured — VM SwiftShader numbers are NOT hardware evidence). L: audio. M: progression/achievements.
  - Gate: every level completion verified (deterministic gameplay proof, category (a), as a minimum; real-application input-driven completion, category (c), where it exists); no placeholders; visual quality checklist passed per world.
- **M5 — Release engineering + final audit:** Phases N, P, Q, R, S, T.
  - N: security/dependency hardening. P: hardware acceptance (owner-only parts recorded, never faked). Q: Windows package + MSIX. R: Steam prep. S: Microsoft Store prep. T: two independent final audits.
  - Gate: §24 gate table all green (or explicitly owner-gated with evidence).

## Final verdicts (mission doc §27)

TECHNICALLY RELEASE-READY / ENGINEERING QUALIFIED — OWNER ACTIONS REMAIN / PARTIALLY QUALIFIED — REQUIRED WORK REMAINS / BLOCKED — EXTERNAL RESTRICTION. Never claim more than the evidence supports.

## Standing rules

- $0 spend. No merges into main. No publish/submit without explicit owner approval.
- GitHub writes via the github.com website in the browser with the saved login (never the connector for writes; connector read-only only). Verify every push on the website.
- Disk quota is tight (98G/150G used at mission start): sparse checkouts, prune stale worktrees, never duplicate large files or node_modules (symlink it into worktrees).
- Never claim a real-application input-driven win (category (c)), packaged Windows execution (category (d)), or human verification (category (e)) without genuine evidence — see `docs/release/VERIFICATION_TERMINOLOGY.md` for the five categories.
- Phone touch controls looked broken at phone width (forward tap did not move Pebbles) — human-tap confirmation is owner-only; record exactly what needs the human tap.
- Wine install (exe version stamping) still needs owner approval — do NOT install without it.

## Workstreams (spawned 2026-12-04 ~21:5x IST)

| ID | Scope | Worktree | Status |
|----|-------|----------|--------|
| WS-A | Phase A forensic audit → defect register | pp-audit | DONE 2026-12-04 — commit `7e5a600`, merged `4dc2caa`: 16 new findings PP-27..PP-42 (5 medium, 11 low) each with file:line evidence + failing repro script (tests/test-pp27..42.js, NOT wired into run-all.js — wire on fix). PP-11..PP-26 all confirmed present at listed severity, no reclassifications. Suite 17/17 re-verified green; PP-27/PP-28 repros spot-checked failing as designed. |
| WS-B | Phase B PP-11..PP-26 fixes (+ PP-27..42 mediums/lows) | pp-fixes | DONE 2026-12-04 — commit `f0d6d20`, merged by coordinator: **29/32 fixed** (PP-11..PP-26 all 16 + PP-27..PP-36, PP-40..PP-42). Suite 46/46 on branch (17 base + 29 PP tests); 47/47 expected on merged tree incl. world4 (coordinator verifying). OPEN items from this row are now closed in M4: PP-37 (Electron 45.6.1, WS-P37 `f9b4e31`), PP-38 (CI workflow landed, WS-MIG Step 0 `0736fcd`; Actions allowance still exhausted — verified-local step), PP-39 (§25 ledger complete, WS-P39 `267e59e`). SEC-01/PP-25 closed (allowlist + escHtml); PP-26 gated on __PP_TEST_BUILD__; main.js nav/permission guards added. Live confirmations still needed: PP-26 live-electron re-run, PP-42 real drag, PP-33 CSP live check, PP-35 live launch, PP-40 screen reader. |
| WS-D | Phase D completability proof | pp-proof | DONE (partial proof) 2026-12-04 — commit `c87a7bc`, merged `54a5e0a`: System 1 DETERMINISTIC SIM COMPLETE — 24/24 route WON 3/3 seeds (51.98–55.52 s), double-jump/dash/MP1/MP2/slide/death+checkpoint all pass (deterministic gameplay proof, category (a)). System 2 REAL-APPLICATION CHAIN (category (c)) NOT PROVEN — best 5/20 fish in the real app; measured blocker is VM frame latency (~0.4 s/frame, 2.4 fps SwiftShader): jump keydown lands 2.5–3.6 units past the takeoff point, past 0.16 s coyote — game NOT at fault. PP-11 blocked (needs game change). Real-application re-proof is now an owner-hardware item unless WS-D2's stopped-position driver unblocks it. November 20/20 real-application input-driven win (category (c)) stands as prior evidence on the M2 tree only. |
| WS-D2 | Stopped-position real-application driver (bounded ~2h) | pp-proof2 | DONE 2026-12-05 — commit `2562a18`, merged `a11b067`: (−3.5,−17) jump PROVEN from stopped positions 4/5 in the real app (category (c); target ≥3/5; jump itself 6/6 when a valid stop is reached; 2/2 re-check after steering fix). Chain reached CP1 (best 8/8 fish, 2 hearts — crab hit on the (2.5,−34) walk). Full 20-fish route NOT run. 0 console errors in every run. Real-application chain (category (c)) PARTIALLY unblocked; full re-proof still an owner-hardware item unless the §5 driver fixes land (faster fastState polling, tap-free collect walks, spike-distance constraint). Caveat: the 4/5 per-attempt record lives in LIVE_DRIVER_D2.md §3 (evidence JSON overwritten per run — holds the final 2/2 re-check). Coordinator did NOT independently re-run the real-application driver (artifact trail verified: JSON legs + PNGs + doc table). |
| WS-C | Phase C architecture + Phase E GDD | pp-arch | DONE 2026-12-04 — commit `dbb9c8f`: GDD + ARCHITECTURE.md (13-step migration, level-format schema v1) + M4_WORK_BREAKDOWN.md; prototype src/levelFormat.js, src/input.js, src/saveStore.js + world4 fixture; arch tests 40/40 green, suite 17/17 re-verified. Zero game edits. (see §WS-C completion record below) |
| WS-N | Phase N security + dependencies | pp-security | DONE 2026-12-04 — commit `909acb5`, report `docs/release/SECURITY_REPORT.md`: 0 critical, 1 high (SEC-01/PP-25 stored XSS via saved bindings, proven in Node, local-vector only), 5 medium, 4 low. §24 security gate NOT met until WS-B fixes PP-25/PP-26. `npm audit` blocked (registry 403 policy_denied) — transitive advisories unchecked, re-run outside sandbox before release. |
| WS-F | Phase F campaign expansion (worlds 4–8) | pp-campaign | DONE (data + design) 2026-12-04 — World 4 levels 1–3 as schema-v1 data + Worlds 4–8 designs against M4/GDD + per-level validation plan. No game edits. Checks B–J per level still open (need the WS-C loader + shipped game). (see §WS-F completion record below) |
| WS-P39 | M4 PP-39: §25 ledger docs + World 6 format v1.1 decision | pp-p39 | DONE 2026-12-05 — commit `267e59e`, merged `004bce2`: all 7 missing §25 docs created (REQUIREMENTS_TRACEABILITY, TEST_MATRIX, PERFORMANCE_REPORT, ASSET_LICENSES, RELEASE_CHECKLIST, RELEASE_VERIFICATION, CHANGELOG), grounded in repo evidence only; ledger count corrected (7 missing of 12, not 9); format v1.1 `puzzles` decision recorded in LEVEL_FORMAT.md §6. Suite 47/47 + arch 40/40 re-run by the agent at base; coordinator re-ran 55/55 green on the merged tip `24dd07a`. |
| WS-P37 | M4 PP-37: Electron 45.5.0 → 45.6.1 | pp-p37 | DONE 2026-12-05 — commit `f9b4e31`, merged `28ee961`: registry reachable again (no 403); `package.json` + `package-lock.json` only. Suite 47/47 green in the worktree; coordinator re-ran 55/55 green on the merged tip. App launches/renders under 45.6.1 on the Linux VM (no Windows proof). Follow-ups: `proof-live-smoke.cjs` needs the `__PP_TEST_BUILD__` flag injection (pre-existing harness gap, not a bump regression); `pack:win32` needs Wine for stamping (owner approval). |
| WS-MIG | M4 Steps 0–4: harness/CI, Worlds 1–3 JSON, input abstraction, save v3, level loader | pp-mig | DONE 2026-12-05 — commits `0736fcd`, `81bd7b3`, `0db3eaf`, `1e3cddf`, `7c76239`, merged `24dd07a`: suite green at every step (50→51→53→54→55/55); coordinator independently re-ran 55/55 + arch green in the worktree and on the merged tip. Worlds 1–3 now load from JSON; `app/index.html` and root `index.html` kept byte-identical; physics constants untouched. Known change: `fishes[]` now world-grouped (nothing indexes by position). Step 3 fixed five saveStore prototype defects via guard tests. |
| WS-W4 | M4 World 4 wire-in (Crystal Caverns): game support (slippery + collapsing ice), world select, goal chaining, records, visual checklist, per-level evidence | pp-w4 | DONE 2026-12-05 — commits `36d81c1`, `b50ac26`, `122a96c`, `488ec3c`, `51fd206`, `5582297`, `b87864c` (base `c13324a`): slippery friction + collapsing-ice state machine in the shipped game; 3 levels wired with goal chaining; per-level evidence (deterministic gameplay prover, category (a), par times, gate findings); 1080p rendered screenshot set (category (b)) + §F visual checks; Collection panel shows World 4 (J2 fix). |
| WS-W4FIX | M4 World 4 gate redesign: fix jump model (double+dash), redesign the 3 collapsing gates (rise 5.0), re-derive par times, update stale test expectations, retake screenshots on the redesigned geometry | pp-w4fix | DONE 2026-12-05 — commits `3f69548`, `0d75a69`, `b4cf0e2`, `d15f6da` (coordinator test-expectation update), `edb8e9a` (screenshot retake): suite 57/57 + arch green on the merged tip; deterministic gameplay prover (category (a)) 9/9 sections PASS, 5/5 chained completionist runs 25/25 fish; all three collapsing gates hold in the prover; 12/12 rendered screenshots (category (b)) retaken on post-redesign geometry and viewed. Merged into the mission branch by fast-forward to `edb8e9a` (recovery coordinator, 2026-12-05). |
| WS-M3REVAL | M3 revalidation on the M4 tree (brief §5): PP-01..PP-42 re-verified, PP-37/38/39 re-determined, live confirmations on the Linux VM Electron app, RC-07/09/12/14/15 dispositions | pp-m3reval | DONE 2026-12-05 — base `01811af`: full suite 57/57 green re-run (268 PASS, 0 FAIL); PP-01..PP-42 ALL STILL FIXED, 0 regressions; PP-37: 45.6.1 still latest stable, no bump; PP-38: workflow validated locally, CI gate stays BLOCKED (billing); PP-39: doc-currency fixes landed; live probe verified PP-26 (production, no hook), PP-33 (CSP, three.js loads), PP-35 (abc/−5 → 1280×320), PP-42 (real slider drag 80→91, element stable), PP-40 regions in live DOM, Tab focus order; new defect PP-45 (CI lacked `npm ci` — fixed; renumbered from PP-43 at integration, see `docs/release/M3_REVALIDATION.md` §7); pp37/38/39 wired into `run-all.js`. See `docs/release/M3_REVALIDATION.md`. |
| WS-M4QUAL | M4 qualification on the M4 tree (brief §7): 12 integration areas in the actual shipping app, duplicate/conflicting legacy implementations, save v2→v3 migration in-app, lifecycle + recovery tests, test-coverage audit, RC-02/03/06/11/13 dispositions | pp-m4qual | DONE 2026-12-05 — commits `6ba2c03` + `42cc63b` (base `01811af`): suite 63/63 (was 57/57; +pp37/38/39 wired + new m4q1/2/3); key finding — `src/` modules are inlined VERBATIM into `app/index.html` (sync-enforced by arch5), manifest NOT read at runtime (weak seam, no divergence); 12 areas: 7 PASS (3 with notes), 5 GAP (state machine, physics inline, rendering stubbed, audio no mixer); PP-43 (world-number guard) + PP-44 (migration seeded orphaned level ids) found + fixed; 16 WS-A evidence repros documented stale (pp11/12/16/22/26 fail-but-stale); RC-02/03/06/11/13 all PARTIAL. Coordinator independently re-ran 63/63 green on the tip. See `docs/release/M4_QUALIFICATION.md`. |
| WS-INTEGRATE | Coordinator integration of WS-M4QUAL + WS-M3REVAL onto the mission branch | repo (coordinator) | DONE 2026-12-05 — merged `ws-m4qual` (fast-forward to `42cc63b`) + `ws-m3reval` (`08d404f`): PP-43 collision resolved (M3REVAL's CI defect renumbered PP-45); TEST_MATRIX.md §1B/§1C harmonized; integrated suite re-run 63/63 green (see TEST_MATRIX.md §1D). Push manifest issued (`M4QUAL_M3REVAL_PUSH_MANIFEST.md`, 26 files). |
| WS-W5 | World 5 Blizzard Ridge (wind system + 3 levels, 26 fish) | pp-w5 | DONE 2026-12-05 — commits `a6ecdac`/`385adce`/`9ff3aac`/`dde50e8`/`f195256` (base `5d31d4a`): wind prototype → levels → wiring → deterministic gameplay prover (category (a)) / rendered screenshots (category (b)) → docs. Suite 66/66 green (worker log); coordinator independently re-ran the full prover 7/7 PASS + the suite 66/66 green on the integrated tip (see TEST_MATRIX.md §1F). PP-46 fixed (theme.music nesting). Enemy counts 1/2/3 per the governing M4 table. Par times prover-derived (L1 19/20, L2 18/19, L3 19/20); 12 rendered screenshots (category (b)) at 1920×1080. Validation rows D1/D2 (human playtest), F6 (landmark visibility), G (audio by ear), I2/I3/I4 (controller/remap/touch) IN PROGRESS/owner-gated. Evidence fix by coordinator: committed `proof-w5.json` was a save-only artifact; regenerated from a full run (`8a1a9c8`). Merged into the mission branch by fast-forward to `8a1a9c8`. See `docs/release/WORLD5_MECHANICS.md`. Push manifest to follow. |

Coordinator integrates workstreams in order A → B/D → C/F → N → M5. Each workstream commits locally on its own worktree branch; the coordinator merges and verifies.

## M4 recovery (2026-12-05, recovery coordinator)

- Previous coordinator 68fb6065 went inactive ~04:21 IST 2026-12-05 with the WS-W4FIX integration unmerged; confirmed inactive (zero occurrences in the subagent lists) before redispatch.
- Recovered: M4 migration merge `24dd07a` (Steps 0–4); remote `release/penguin-peaks-commercial-v1` `2b1cff6` is M3-only but tree-identical to local M3 tip `07b7662` (empty diff) — no data loss, content-sync push model.
- Coordinator reproduced 55/55 on `c13324a` (297 PASS / 0 FAIL, log `tests/logs/run-all-2026-12-05T10-40-22-850Z.log`).
- WS-W4MERGE verified `ws-w4fix` tip `d15f6da` (57/57 suite, arch green, deterministic gameplay prover (category (a)) 9/9, screenshots retaken as `edb8e9a`); mission branch fast-forwarded to `edb8e9a`. Coordinator re-running the suite on `edb8e9a` before the push manifest is issued.
- **M4 PUSHED + PARENT-VERIFIED 2026-12-05 ~17:07 IST:** 58 files onto remote `release/penguin-peaks-commercial-v1` in 10 website commits, remote tip `913e98e3b4ea347c6b249b1a8f00dc23f1ba2473` (blob SHAs verified). Recovery commit `01811af` ("M4: record WS-W4/WS-W4FIX completion + recovery") is the local mission-branch record of that state; the worktree base for WS-M3REVAL is `01811af` (tree reconciled 58/58 files, content-identical to the remote tip).
- **WS-M3REVAL (2026-12-05):** M3 revalidation on `01811af` — see the WS-M3REVAL row in the workstreams table and `docs/release/M3_REVALIDATION.md`. Headline: 57/57 suite green re-run; PP-01..PP-42 all still fixed; PP-37 45.6.1 still current; PP-38 workflow validated, CI gate BLOCKED (billing); PP-39 doc-currency fixes; live probe verified PP-26/33/35/42 + PP-40 regions + Tab order on the Linux VM Electron app; one new defect PP-45 (CI lacked `npm ci`, fixed; recorded as PP-43 by the worker, renumbered at integration — WS-M4QUAL had already taken PP-43).
- Pre-existing: `tests/logs/*.log` files are committed in the tree (inherited since M3) — separate cleanup commit to follow, not part of the M4 sync.
- Durable coordinator checkpoint: `~/workspace/penguin-peaks-audit/COORDINATOR_CHECKPOINT.md`.

## WS-C completion record (2026-12-04, branch `ws-arch`, base `98ddc0e`)

- **Docs written:** `docs/release/GAME_DESIGN_DOCUMENT.md` (8-world campaign,
  core loop, progression, visual identity, medals/secrets/cosmetics/speedrun,
  difficulty curve, 30-achievement target), `docs/release/ARCHITECTURE.md`
  (module map, 13-step incremental migration plan, level-format spec v1 with
  worked example, 8 architecture risks with file:line evidence),
  `docs/release/M4_WORK_BREAKDOWN.md` (per-world task list for Worlds 4–8).
- **Prototype (NEW files only):** `src/levelFormat.js` (schema v1, validator,
  normalizer), `src/input.js` (InputState: PP-03/15/16/21), `src/saveStore.js`
  (v3 save, migration, backup/corruption/future-schema handling, valid-run rule),
  `src/levels/world4-level1-crystal-entry.json` (worked example, zero warnings).
- **Tests:** `tests/test-arch-level-format.js` (15), `tests/test-arch-input.js`
  (12), `tests/test-arch-save.js` (13) + `tests/run-arch.js` runner — **40/40
  green**. Existing suite re-verified: `node tests/run-all.js` **17/17 green**
  (log `tests/logs/run-all-2026-12-04T16-17-15-533Z.log`).
- **No edits** to `app/index.html`, `index.html` or `main.js` (game byte-identical
  to base). `tests/run-all.js` NOT edited — wiring the 3 arch test files into
  it is a coordinator integration step (ARCHITECTURE.md Step 0).
- **Risks found:** see ARCHITECTURE.md §8 (notably: `window.__game` is
  load-bearing for all 17 tests; `app/index.html` vs root `index.html` can
  silently fork; harness stubs THREE so rendering is untested).

## WS-F completion record (2026-12-04, branch `ws-campaign`, base `98ddc0e` + merge `6d5e457`)

- **Merged mission branch first** (`a9fa101`): clean merge of `6d5e457` (WS-C GDD + architecture + M4 breakdown + prototype). No conflicts. WS-F then executed against M4/GDD, NOT against its own first-draft schema.
- **Docs written:** `docs/release/WORLD_DESIGNS.md` (Worlds 4–8, following the M4 level tables exactly — names, fish/crab/secret counts, landmarks, mechanics — plus the §9 detail per world), `docs/release/WORLD4_MECHANICS.md` (exact engine support World 4 needs, incl. teach-toast copy), `docs/release/LEVEL_FORMAT.md` (adoption record: schema v1 is canonical; **schema delta: NONE** — collapsing timing is the fixed 0.8 s/3 s state machine, crystal spikes = `spikes` + theme, crystal-crabs = `crab` + theme; plus WS-F authoring conventions and the reachability model), `docs/release/LEVEL_VALIDATION_PLAN.md` (per-level checklist A–J for all 24 levels + sign-off table; World 4 levels 10–12 have check A green, B–J open).
- **World 4 levels (NEW, schema v1):** `src/levels/world4-level1-crystal-entry.json` (Crystal Entry, 8 fish, 1 crab, 1 secret, REPLACES the WS-C format fixture geometry — same id/name), `src/levels/world4-level2-shard-descent.json` (The Shard Descent, 8 fish, 2 crabs, 1 secret, vertical descent, collapsing bridge as the only way down), `src/levels/world4-level3-heart-of-the-crystal.json` (Heart of the Crystal, 9 fish, 2 crabs, 2 secrets, all mechanics combined). World total 25 fish, 6 checkpoints, 3 goals, `fishRequired` 7/level. `src/levels/manifest.json` created (PARTIAL: World 4 only — Worlds 1–3 land with Step 1 transcription, 5–8 with their levels).
- **First-draft files removed:** `data/levels/world4-level{10,11,12}.json` (own invented schema, campaign-global numbering) deleted and rebuilt under schema v1 in `src/levels/`.
- **Tests:** `tests/test-world4-levels.js` rewritten for schema v1 (parseLevel zero errors/warnings + geometric/reachability validation + collapsing-gate proofs + 8 sabotage tests) — **17/17 checks green**; wired into `tests/run-all.js` as `world4`. `tests/test-arch-level-format.js` updated minimally for the replaced fixture (platforms 15→8, fishRequired 6→7, goal.z −117→−163, floating-fish probe z −9.5→−130); `node tests/run-arch.js` still **40/40 green**. Full suite `node tests/run-all.js` **18/18 green** (17 base + world4).
- **Caught by the validator (fixed, not waived):** the first-draft Level 2 secret ledge was directly droppable from the slippery ledge (gap 7.0 vs dropMax 7.11), bypassing the collapsing bridge; the first-draft Level 3 goal island was double-jumpable from the slippery ledge (gap 7.5 vs doubleMax 7.79), bypassing the second collapse. Both geometries were moved (secret ledge to (−6,−190, top 2.5); goal island to z −264) so the gates hold.
- **Game-code support still needed for World 4 (exact list in WORLD4_MECHANICS.md §10):** slippery friction (~¼ rate) + visual read; collapsing state machine (0.8 s crack / 3 s respawn + crack warning); crystal hazard visual (`spikes` + theme); crystal-crab visual (`crab` + theme); crystal/arch/lantern decor meshes; per-level palette/lighting/music track; teach toasts (§7 copy); WS-C loader (Step 4) to load the three JSON files and chain the goals.
- **Still open (not WS-F's to close):** checks B–J per World 4 level (Phase D deterministic gameplay proof (category (a)), real-application input-driven completion (category (c)), par times from prover runs, visual/audio/save/accessibility) need the loader + shipped game; Worlds 5–8 have designs only (execution order per M4: 5 while 4 is in playtest, 6 blocked on the v1.1 `puzzles` decision, 7, then 8); World 6 `puzzles` format decision is a coordinator/v1.1 item; the M4 summary line "120 new fish / 144 total" disagrees with the per-level tables (129/153) — tables govern, coordinator reconciles.
- **Zero game edits:** no changes to `app/index.html`, `index.html` or `main.js`.

## WS-P39 record (M4, 2026-12-05, branch `ws-p39`, base `07b7662`)

- **Ledger-count correction (verified by listing `docs/release/`):**
  the true count at tip `07b7662` was **7 missing of 12, not 9**.
  WS-A's "9 missing" (`DEFECT_REGISTER.md` PP-39 row, `tests/test-pp39.js`
  header comment) was true at its base `98ddc0e`, but
  `GAME_DESIGN_DOCUMENT.md` (WS-C, merged `6d5e457`) and
  `SECURITY_REPORT.md` (WS-N, `909acb5`) landed after that audit — so
  at `07b7662` the 5 existing §25 docs were `RELEASE_MISSION.md`,
  `DEFECT_REGISTER.md`, `GAME_DESIGN_DOCUMENT.md`, `SECURITY_REPORT.md`,
  `OWNER_ACTIONS.md`. WS-P39 created the 7 missing ones:
  `REQUIREMENTS_TRACEABILITY.md`, `TEST_MATRIX.md`,
  `PERFORMANCE_REPORT.md`, `ASSET_LICENSES.md`,
  `RELEASE_CHECKLIST.md`, `RELEASE_VERIFICATION.md`, `CHANGELOG.md`.
  All 12 §25 docs now exist (verified: `ls docs/release/` = 20 files
  total, the 12 §25 docs among them; `node tests/test-pp39.js` re-run —
  see `TEST_MATRIX.md` §5 for the observed result).
- **Suite re-run by WS-P39 at `07b7662`:** `node tests/run-all.js`
  **47/47 green** (log
  `tests/logs/run-all-2026-12-04T19-16-04-837Z.log`, 247 PASS lines,
  0 FAIL) — independent confirmation of the M3 coordinator's 47/47
  claim. `node tests/run-arch.js` 40/40 green. Standalone:
  `test-pp37.js` FAIL (Electron 45.5.0 vs 45.6.1), `test-pp38.js` FAIL
  (no `.github/workflows`) — both still open, both unwired in
  `run-all.js` by design.
- **World 6 format v1.1 decision (M4 coordinator, 2026-12-05):**
  ADD a `puzzles` array to the level format (formatVersion 1.1,
  backward-compatible); recorded in `docs/release/LEVEL_FORMAT.md` §6.
  Do NOT hack runes into `decor`. Implementation lands with World 6
  (schema test + rune logic test).
- **Docs only:** no changes to code, tests, `package.json`, or any file
  outside `docs/release/`. `build-info.json` was regenerated by the
  suite run (m2g test side effect) and restored to HEAD state before
  committing — the committed tree carries no test-run artefacts.
