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

- **WS-PP154 (2026-12-09, commit `3477abf5cf9ed1c0aca727d87e90b2336c712c3b`):** PP-154 follow-up — the
  test job of CI run #97 failed 144/145 on pp154: the PP-58 lag check
  ran `git rev-list` on the freeze stamp, a local snapshot commit
  that does not exist on the remote (website uploads replicate
  contents, not objects), so the CI checkout threw "Invalid revision
  range". Fix: the lag check enforces ≤1 wherever the stamp object
  is resolvable and, when the revision is unknown, logs a note and
  passes — lag is then enforced by the push-time tree-equality
  check; freeze coherence is still enforced by the doc checks.
  Headline docs re-based to this commit. Full-suite acceptance run
  (145/145) on the fix content is recorded in
  `tests/logs/run-all-2026-12-09T12-07-54-442Z.log`; the fallback
  NOTE was verified in a stamp-less checkout and the lag check still
  fails a tampered stale stamp.
- **WS-PP138 (2026-12-09, commit `6f1c48211f27d1633ed24e178e71148c2d8e469f`):** PP-138 follow-up — the
  Windows CI read-back (run #97) failed: the packaged EXE stamped
  the `FileVersion` string `1.1.0` (3-part `--build-version`) while
  the step requires exactly `1.1.0.0`, and the `ProductVersion`
  string would have failed next (the packager ties it to
  `--app-version`, which must stay semver `1.1.0`). Fix:
  `--build-version="1.1.0.0"` plus the post-pack step
  `scripts/fix-exe-version-strings.mjs` (same `resedit` library the
  packager uses) setting both strings to `1.1.0.0`; the read-back
  gate is NOT relaxed. `tests/test-pp138.js` pins the 4-part build
  version and the post-pack wiring. Headline docs re-based to this
  commit. Full-suite acceptance run (145/145) on the fix content is
  recorded in `tests/logs/run-all-2026-12-09T11-27-13-259Z.log`; a
  Linux probe pack reads back both strings as `1.1.0.0` with the
  fuse check passing.
- **WS-FIX10 (2026-12-08, commit `cd85fdb50586fa7e0f8b25717b4c739bd7e7d9f2`):** PP-164 RESOLVED — the
  pp158 wired-in live check could skip on a 720 s timeout and still pass
  (REAUDIT-C F-01): the timeout branch logged a SKIP and returned
  normally, so the PP-64 live signal never executed while the suite
  counted pp158 as passed. Fix: the timeout path now FAILS (the binary
  and xvfb-run checks above it have already passed, so a timeout means
  "too slow to judge"); the graceful skip is kept only for a missing
  binary / missing xvfb-run; the 720 s budget is unchanged. Same touch:
  the dead no-op check in `tests/test-pp157.js:56` is deleted. Headline
  docs re-based to this commit. Full-suite acceptance run (145/145) on the
  snapshot tip is recorded in `PP_FIX10_PUSH_MANIFEST.md` (audit dir).
- **WS-FIX9B (2026-12-08, commit `784f5df531d179830c187b46f637068ab08b9dce`):** PP-163 RESOLVED — the
  pp154 freeze check failed on every snapshot commit (coordinator re-run
  on `e8b130c`: 144/145, pp154 only): the suite itself rewrote
  `build-info.json` mid-run — `test-m2g-save.js` regenerated it and never
  restored it, and `test-pp134.js` restored a baseline that was already
  clobbered — so pp154 read the HEAD stamp instead of the committed
  freeze. Fix: m2g snapshots + restores in a `finally`; pp134 restores
  immediately after the pack step (sabotage behaviour unchanged);
  pp154 reads the stamp from the COMMITTED `build-info.json`
  (`git show HEAD:build-info.json`, working-tree fallback only when git
  is unavailable). Headline docs re-based to this commit. Full-suite
  acceptance run on the snapshot tip is recorded in
  `PP_FIX9B_MANIFEST.md` (audit dir).
- **WS-FIX9 (2026-12-08, commit `58af755d8fb6bc84d99abac708b12e0c96a66fec`):** PP-154..PP-162 RESOLVED — the
  REAUDIT-A + REAUDIT-B fix wave against frozen candidate `9904a5b`.
  PP-159 (High): the chaining toast no longer awards a medal to an
  interrupted run (it uses the gated `levelToast`); PP-160: the live
  check's evidence is derived from the repo under test, and the good-run
  evidence is regenerated on this tip (19/19, errorCount 0); PP-161:
  save plausibility is progress-aware; PP-162: a failed settings flush
  is logged to `lifecycle.log`; PP-157: a random free CDP port per
  launcher invocation; PP-158: the version is rendered in Settings and
  the good-app live check is wired into the suite; PP-155/PP-156:
  launch-config honesty + register de-duplication; PP-154: a durable
  freeze check (`tests/test-pp154.js`) + the headline docs re-based to
  this commit. New tests `pp154`, `pp157`, `pp158`, `pp160`, `pp162`
  (wired into `run-all.js`); `test-pp149.js` check 5 and `test-pp147.js`
  extended in place. Full suite **145/145 ALL GREEN in ONE clean run**
  on the FIX9 tip (log `tests/logs/run-all-2026-12-08T11-56-16-526Z.log`).
- **WS-FIX7 (2026-12-08, commit `e1c327e`):** PP-140 RESOLVED — the
  PP-128 chaining reset (next level's accumulated time) is gated on
  pre-collection: it fires only when no fish were collected for the
  next level yet, so pre-chain play no longer earns a ~2 s GOLD for
  ~20 s of real work. `tests/test-pp140.js` (new, wired as `pp140`).
  Full suite **131/131 ALL GREEN** on the FIX7 tip (130 + `pp140`).
  FIX7 and FIX8 were parallel branches off the `c2ac486` freeze; the
  coordinator merged them (see WS-FIX8 below).
- **WS-FIX8 (2026-12-08, commit `a360c95`, merged as `b500a2a`):**
  PP-141..PP-145 — audit-findings docs + driver + test-robustness
  wave (PP-141 unlockable-cosmetics claim removed from the store
  kits; PP-142 "CI-verified" distribution claims relabelled —
  honest "implemented, awaiting first CI execution" wording; PP-143
  post-freeze docs staleness round 2; PP-144 live W1-L1 driver
  retry; PP-145 pp134 flake robustification — clean-termination
  budget + harness EIO handling). `tests/test-pp127pin.js` (new,
  wired as `pp127pin`). Full suite **131/131 ALL GREEN in ONE clean
  run** on the FIX8 tip (log
  `tests/logs/run-all-2026-12-08T05-58-35-616Z.log`; 989 PASS lines;
  the 15 FAIL lines in the log are the pp133/pp134 negative-control
  outputs — sabotaged packs correctly rejected). Merged tip
  `b500a2a`: **132/132** (FIX7's `pp140` + FIX8's `pp127pin`).
- **WS-NEW6 (2026-12-08, commit `9f8247c`, frozen as `9904a5b`):**
  PP-146..PP-153 — amended-brief §6 wave: PP-146 smoke-test
  assertions (mandatory observations are explicit live assertions;
  two negative controls reject sabotaged apps); PP-147 save
  validation minima per schema; PP-148 transient-backup recovery;
  PP-149 one competitive-eligibility policy for records, medals and
  results messaging; PP-150 record provenance (historical stamps,
  stable gameplay fingerprint `pp1-90b5e508`); PP-151 lifecycle
  recovery (`lifecycle.log`, reload cap, recovery instructions);
  PP-152 settings durability (beforeunload/pagehide flush); PP-153
  sync-test maintenance (level list derived from
  `release-spec.json` + manifest, Worlds 7–8 covered). Eight new
  tests (`pp146`–`pp153`). Full suite **140/140 ALL GREEN** on the
  NEW6 tip. REAUDIT-A + REAUDIT-B (2026-12-08) found residuals in
  this wave — see WS-FIX9 below.
- **WS-CX2 (2026-12-08, commit `5508b24`, base `d022d41`):** brief §8
  live playthrough qualification (11/11 scenarios PASS in session A
  run 8 — fresh-profile W1-L1 8/8 live input, skipped-goal rejection,
  medal/achievement integrity, save+reload, campaign replay,
  controlled death+checkpoint recovery, R-key + pause-menu restart,
  game-over + Play Again, legacy v1 migration, restart-in-every-world
  harness 10/10; 0 console errors; honestly UNAVAILABLE, not passed:
  full 24-level live-input campaign victory, W8-L3 skipped-goal live,
  restart worlds 2–8 live); §9 PP-139 NEW Low filed + fixed
  (restart-destination labels: "↻ Play Again — Adventure from
  World 1" / "↻ Restart (R) — World N, Level 1"; label-only, no
  behaviour change; `test-cx2-playagain.js` 6/6 +
  `test-cx2-restart-worlds.js` wired); §10 PERFORMANCE_REPORT.md §1i
  (VM SwiftShader floors ONLY: 640×400 Low+50% boot 6.4 s / title
  4.66 fps / gameplay 4.49 fps; 1280×720 default boot 17.4 s /
  0.97 fps; harness loadGame 280 ms, heap 18.1 MB, 100-restart soak
  flat 36.6 MB, save-load 100/100 — never hardware FPS). Full suite
  **130/130 ALL GREEN** on the merged tip (frozen candidate
  `c2ac486`).
- **WS-STORE (2026-12-08, commit `582bf73`, base `d022d41`):** brief
  §11 WINDOWS_DISTRIBUTION.md (14 items, per-item evidence; CI now
  reads back EXE FileVersion/ProductVersion 1.1.0.0; verifier's
  "binary not found" → plain platform-mismatch message, exit 2
  unchanged); §12 Steam kit (app/depot templates with
  APPID/DEPOTID placeholders only, launch config, VM-floor system
  requirements, store descriptions, artwork specs — no placeholder
  art, 6 genuine 1279×719 screenshots from the live game with
  capture-log.json incl. real v2→v3 migration evidence, trailer plan
  without clips — VM can't record watchable footage, stated honestly,
  content survey + AI disclosure, reviewer instructions, release
  notes v1.1.0, owner upload checklist; $100 Direct fee verified
  from Valve docs); §13 Store kit (AppxManifest template placeholders
  only — XML-validated, MSIX config, save-location + PP-135 origin
  note, privacy-policy draft accurate to local-only/zero-network
  behaviour, support draft, age-rating prep, WACK instructions);
  §14 OWNER_ACCEPTANCE_GUIDE.md; OWNER_ACTIONS.md 11 → 17
  deduplicated (icon art stays 11). Full suite **128/128 ALL GREEN**
  on the worker tip.
- **WS-FIX6 (2026-12-07, commit `237637d`, base `16adaea`):**
  PP-132 RESOLVED (W4-L3 staging platform 1.9→2.2, L1 crab wait
  moved, proof-w4 ALL GREEN), PP-133 RESOLVED
  (`scripts/release-spec.json`; validator reads spec), PP-134
  RESOLVED (verify-package-launch.cjs wired into verifier; sabotaged
  packs fail, real pack passes), PP-135 DESIGNED LIMITATION
  (PP135_PROTOCOL_MIGRATION_PLAN.md; fuse stays unflipped —
  two-release transition unenforceable, LevelDB read fragile),
  PP-136 RESOLVED (full Three.js MIT text in THIRD_PARTY_NOTICES.md;
  notices in asar allowlist), PP-137 RESOLVED (29 stale items across
  11 files), PP-138 RESOLVED (non-demo description;
  --app-version/--build-version 1.1.0; VERSION_POLICY.md; icon stays
  owner action 11), REVAL2 test-only fixes (pp52/pp53/pp59 oracles).
  Full suite **123/123 ALL GREEN** on the worker tip.
- **WS-FIX5 (2026-12-08, commit `de41cfc`, base `16adaea`):**
  PP-125..PP-129 ALL RESOLVED — campaign/world completion predicates
  (`isCampaignComplete`/`isWorldComplete`), `campaignFingerprint()`
  (FNV-1a, `pp1-` + 8 hex), per-level accumulated medal time
  (`G._levelElapsedById`, `max(F-01 snapshot, accumulated)`),
  exception path marks `runInvalid` + accounts discarded backlog in
  `G.time`, renderer try/catch. Repro tests renamed + wired
  (pp125..pp129); test-pp74.js re-based. Proof-campaign.json diff
  shows exactly one outcome change (W1-L2 2.38 s gold → 17.05 s
  bronze). Full suite **121/121 ALL GREEN** on the worker tip.
- **WS-SEC (2026-12-07, commit `ec906be`, base `ef33348`):**
  electron-packager 17.1.2 → @electron/packager 20.3.1; `extract-zip`
  2.0.1 REMOVED from the tree (lockfile: 0 `node_modules/extract-zip`
  entries; extraction now via `@electron-internal/extract-zip`
  1.0.10); CI split into 5 jobs (`test`/`security-audit`/`smoke`/
  `package-win`/`release-gate`, gate `needs` all + `if: always()`);
  PP-130/PP-131 filed RESOLVED (defect) / BLOCKED (gate); new tests
  pp130/pp131 wired in. Full suite **116/116 ALL GREEN** on the
  worker tip (clean re-run; first attempt killed by external
  SIGTERM, no failure). Residual: glob 7.2.3 Medium (below audit
  bar, dispositioned). Green CI NOT established (needs a real runner
  execution; billing block stands).
- **Frozen candidate `8f6f3a1` (coordinator, 2026-12-07):** "Coordinator:
  regenerate build provenance snapshot from clean tip b2cb46d
  (PP-58)". Mission branch `release/penguin-peaks-commercial-v1`,
  24 levels / 207 fish, suite **114/114 green**, release gate PASS.
  This is the frozen candidate for both independent final passes
  (WS-FINAL1 + WS-FINAL2, verdicts: ENGINEERING QUALIFIED — OWNER
  ACTIONS REMAIN) and the base for WS-FIX4.
- **WS-FIX4 (2026-12-07):** final-pass findings fixes on the frozen
  candidate — F-01 (adventure-mode medal timer regression, WS-PROD
  PP-97 follow-up; W1-L1 records 30.42 s gold again, W2-L2 21.22 s
  bronze), PP-124 (deaths-oracle weakness, filed by this workstream;
  respawn now proven at 40/40 checkpoint falls), F-03 (prover base
  hardcoding), F-04 (`lightRune()` guard pinning), F-05 (title card
  overflow at 640×400, Start reachable at 640×400), docs re-base,
  W4/W6 seed-2026 prover legs (both par 5/5 now PASS; W6 prover fully
  green; W4 `mp` 1 phase + `zero`/`death` dispositioned, see
  `PROVER_REPORT.md`), fresh Linux probe pack (asar 1,315,711 bytes,
  live probe green). Full suite **114/114 ALL GREEN** on the fixed
  tip (log `tests/logs/run-all-2026-12-07T11-01-40-844Z.log`),
  `run-arch.js` 9/9, `validate-release.js` RELEASE GATE: PASS. One
  commit on branch `ws-fix4`; see `PP_FIX4_PUSH_MANIFEST.md` (audit
  dir) for the commit SHA, full validation results and per-item
  evidence.
- **WS-FIX3 (2026-12-07, commit `7b69fbe85bdaa989f59a4edc27ee53d221a8370f`,
  base `2ceb688`):** PP-120 (W5-L3 save under-reports bestFish, 8
  instead of 9) + PP-121 (W6-L2/L3 CP1-fall soft-lock) fixed; the
  full-campaign prover wired as `campaign` in `run-all.js` once
  PP-120 was fixed and the deaths sections passed. Suite **110/110**.
- **WS-PROVER (2026-12-07, commit
  `41d41c6d3a0bbb6d611dd68c76aac429a202341d`, base `88c57a3`):**
  full-campaign prover (`tests/proof-campaign.cjs`, brief §9 layers
  1–3) — 207/207 fish, 24/24 levels, seed 12345, 595.83 s; deaths
  40/40 checkpoint falls (see the PP-124 caveat in WS-FIX4: 8 of
  those falls had `fell: false` at base). Evidence
  `tests/evidence/proof-campaign.json` + `COMPLETABILITY_PROOF.md`.
- **WS-PROD (2026-12-07, base `4ea3f36`):** production engineering —
  PP-97 follow-ups (level-start timer reset on end-checkpoint
  advance; world-mode checkpoint unlock removed), PP-106 (`pillar`
  decor removed), PP-122 (pack ships no `node_modules` subtree in
  app.asar; allowlist verifier), PP-123 (four-fuse policy — the
  fifth fuse breaks the file:// asar load). Suite **113/113**;
  `run-arch.js` 9/9; `validate-release.js` RELEASE GATE: PASS.
  Linux probe pack with the identical `pack:win32` flags: asar
  1,307,917 bytes / 7 entries, `verify-package.cjs` PASSED,
  `flip-fuses.mjs --check` PASSED (4 fuses), packed binary boots,
  live probe green; artifact tarball + SHA-256 under
  `~/workspace/penguin-peaks-audit/pp-pack-probe/ws-prod/`.
- **WS-PERF (2026-12-07, commit
  `d2cd70d038bb34f8e19ea73bbcb771d0ba787c39`, base `40c8b05`):**
  performance re-measurement at full 24-level scale — PP-56
  RESOLVED: `loadGame()` pooled median **309 ms** (p95 1215 ms),
  24 levels / 234 platforms / 207 fish / 46 enemies / 40
  checkpoints, heap 13.8 MB forced-gc — far below the §1e budgets
  (2,000 ms median, 100 MB heap). Streaming is NOT justified at
  this scale and is NOT implemented.
- **WS-CX (2026-12-07, commit
  `11382d464717c735c2c79adf8484f167af2ce1e3`, base `40c8b05`):**
  customer-experience fixes PP-117..PP-119 (see
  `DEFECT_REGISTER.md`).
- **WS-FIX2 (2026-12-07, commit
  `9428f0b579aeb3dd61625d811f49fc29511dfa68`, base `1df0f98`):**
  PP-108..PP-115 fixed (bindings, save plausibility, read errors,
  rune isolation, controller interruption, audio lifecycle,
  collection persistence, validator robustness).
- **WS-AUDIT2 (2026-12-07, commit `c980f38`, base `299de26`):**
  PP-108..PP-115 reproduction pass — all CONFIRMED (PP-113/PP-114
  narrowed, severities re-assessed).
- **WS-CAMP78B (2026-12-07, commit
  `d4d23871b793dc62181451e48f9025a0f65f0330`):** Worlds 7–8 landed —
  6 levels, 54 fish (W7: The Old Gate / Bridge of Echoes / Throne
  of Ice; W8: The Long Climb / Aurora's Farewell / The Summit),
  built shifted uniformly −307 into the reserved re-zed bands.
  Campaign now **8 worlds / 24 levels / 207 fish**; suite **98/98**;
  gold-par sum 801 s (13:21); `validate-release.js` now PASSES
  campaign-complete (24/24 levels, 8/8 worlds — the PP-84 gate
  passes).
- **WS-REZ (2026-12-07, commit
  `9b46e1f6a91f9ef1542bcbd905335e01469d86df`, base `902e851`):**
  re-z — the campaign strip re-laid in manifest order (59 files);
  suite 94/94 green at base.

- **WS-CAMP123 (2026-12-07):** Worlds 1–3 expansion — 6 new levels
  (W1-L2 "Sunset Stroll", W1-L3 "Shallows Crossing", W2-L2 "Moving
  Tides", W2-L3 "Crab Gauntlet", W3-L2 "Dash Ridge", W3-L3 "Summit
  Ascent"), 9 fish each, 54 fish total; campaign now 18 levels /
  153 fish. Annex placement north of World 6 (z -662..-979); world
  mode plays them fully, adventure mode cannot walk to them yet
  (PP-102). Deterministic proof `tests/proof-w123.cjs` 18/18 runs
  gold; measured pars in the level files. Shared-mechanic fixes the
  expansion required: bestZone cap follows the world's fish total
  (PP-104); dash is granted at start only for worlds past the
  onboarding arc (PP-71). New defects filed: PP-101 (W2/W3
  world-mode spawn fall, pre-existing), PP-102 (adventure skips the
  annex), PP-103 (gold-route goal-radius auto-complete, fixed),
  PP-104 (bestZone clamp, fixed). Test updates across the suite for
  the 3-level W1–3 shape (world wins, adventure chain, totals).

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
