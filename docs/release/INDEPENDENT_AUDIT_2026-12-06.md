# Penguin Peaks — Independent Source Audit (2026-12-06)

**Auditor:** WS-AUDIT (independent; no prior work on this codebase)
**Branch:** `ws-audit` · **Base tip audited:** `fadec89` (Coordinator: fix-wave
integration follow-ups — repro maintenance, proof regen, register statuses)
**Date:** 2026-12-06 · **Scope:** source audit only. Nothing was fixed; no game
code, test, doc or evidence file was changed except this report. All
`build-info.json` / evidence regenerations caused by running the suite and
provers were restored to HEAD before committing.

**Method:** fresh worktree `~/workspace/penguin-peaks-audit/worktrees/pp-audit`
on `ws-audit` from `fadec89`, `node_modules` symlinked per the existing
worktree pattern. Every claim below was verified against the code itself,
not against the fix report's word: all 15 repro tests re-run by hand, the
full suite re-run, one prover re-run and diffed field-by-field, and three
new harness probes written for gaps the existing tests do not cover
(checkpoint gating, W1–3 world-mode records, save migration).

**Verification terminology:** this report uses the five categories in
`docs/release/VERIFICATION_TERMINOLOGY.md` exactly. The suite
(`node tests/run-all.js`) is regression evidence — none of (a)–(e). Harness
provers are (a) deterministic gameplay proof. `live-electron-check.cjs` is
(c) real-application input-driven testing on the Linux VM. Nothing here is
(d) packaged Windows execution or (e) human acceptance; both stay
NOT VERIFIED — OWNER-GATED.

## Verdict summary

The fix wave is real and largely correct: **10 of the 12 claimed engine
fixes re-verify as CONFIRMED FIXED** against the code (PP-47–PP-55, PP-61,
PP-63 for enemies/hazards/fish/wind, PP-64), PP-57 is PARTIAL on the known
content gap only (12/24 levels), and the suite reproduces **71/71 ALL
GREEN** on this tip. The generic runtime is genuinely generic — the
manifest is the ordering authority and the per-world progression functions
are gone.

But the audit found **six new defects (PP-65–PP-70)**, one of them Medium
and directly inside the fix wave's headline fix: **PP-63 gated
enemies/hazards/fish/wind by world in world mode but left checkpoints
ungated**, so a foreign world's checkpoint activates the moment a World 5
or World 6 challenge starts and hijacks the respawn point. Two further
findings are evidence/doc integrity: the committed `proof-w6.json` still
records the pre-fix PP-47/PP-48 leak (PP-68), and the release docs were
never re-based from 69/69 to the 71/71 tip (PP-70). One register status
does not survive this tip (PP-58 — see §6).

## 1. Re-verification of the claimed fixes

| Defect | Verdict | Evidence (file:line on this tip) |
|---|---|---|
| PP-47 fish zone leak | **CONFIRMED FIXED** | `makeFish(x,y,z,world)` uses the passed world, `app/index.html:929` (`zone:(world!==undefined?world:…)`); loader tags `fish.world`/`fish.levelId`/`fishIndex`, `src/levelLoader.js:189-194`; pickup gates legacy arrays on `f.zone<=3`, `app/index.html:4355,4364`. Repro `test-pp47-repro.js` 4/4 PASS. Coordinator had already fixed check 3's pinned value (51→0) and check 4's proof values at integration; committed `proof-w4.json` now shows `bestZone [8,8,8]`. |
| PP-48 completionist achievements | **CONFIRMED FIXED** | FEAST/COMPLETIONIST award only inside the `f.zone<=3` block, `app/index.html:4375-4377`; descriptions re-scoped to Worlds 1–3 (`app/index.html:2952-2953`). Repro 2/2 PASS. |
| PP-49 `worldBest` guard | **CONFIRMED FIXED** | `winWorld()` records only when `!G.runInvalid`, `app/index.html:3838`, mirroring `winGame()`. Repro 3/3 PASS (incl. control). |
| PP-50 medal/fish gating | **CONFIRMED FIXED** | `SaveStore.prototype.recordLevelRun` gates `bestFish`/`medal`/`secretsFound` on `run.valid`, `src/saveStore.js:450-468`; inlined copy byte-identical (arch5 passes in suite). Repro 4/4 PASS. |
| PP-51 restart resets world | **CONFIRMED FIXED** | `resetGame()` preserves `G.mode`/`G.world` and restarts at that world’s first level, `app/index.html:3912-3920`. Repro 2/2 PASS. |
| PP-52 SaveStore W4+ validation | **CONFIRMED FIXED** | `sanitize()`/`migrate()` validate `worldBest[1..8]` against campaign-index caps and delete orphan level records, `src/saveStore.js:172-278` (orphan drop at :250). Repro 4/4 PASS. Migration probes of my own (see §2) confirm v1→v3 and pre-fix v2→v3 behaviour. |
| PP-53 adventure ends at W3 | **CONFIRMED FIXED** | Single generic goal block, `app/index.html:4434-4464`, calls `completeLevel()` (`:2317`), which chains in manifest order and calls `winGame()` only on the campaign-final level (`:2333`). No residual flag-win: the only other `winGame()` mentions are the `__game` export and comments. Repro 2/2 PASS. |
| PP-54 totals hardcoded to 24 | **CONFIRMED FIXED** | `worldBestFish()`/`totalBest()`/`totalFish()` derive from level data, `app/index.html:2928-2946`; totals 99 fish (8/8/8/25/26/24, verified by summing the 12 level JSONs). Repro 4/4 PASS (coordinator updated 75→99 at integration). |
| PP-55 generic runtime | **CONFIRMED FIXED** (with residuals, see PP-69) | Single registry `ALL_LEVELS` built from `CAMPAIGN_MANIFEST`, `app/index.html:1888-1903`; generic `completeLevel`/`medalFor`/`themeFor`/`levelAtZ` (`:2271-2317`, `:1940`). No per-world progression function definitions remain. Repro 2/2 PASS; `test-pp55-runtime.js` 6/6 PASS (run individually). |
| PP-57 manifest validation | **PARTIAL** | Engine part fixed: `validateManifest()` in `src/levelFormat.js`, manifest read at runtime, filename==id, uniform chaining fields, validator includes the manifest; `node scripts/validate-levels.js` — all 12 files + manifest OK. Content gap remains: 12/24 levels. Repro 5/6 PASS; check 1 fails (12 ≠ 24) — blocked on campaign content (Worlds 7–8, Worlds 1–3 levels 2–3), not engine. Register already PARTIAL; no new number. |
| PP-61 backup validation | **CONFIRMED FIXED** | `save()` copies the previous primary to `.bak` only if `isBackupCandidate()` passes, `src/saveStore.js:431` + `:97-113`. Repro 4/4 PASS. |
| PP-63 cross-world bleed | **CONFIRMED FIXED for enemies/hazards/fish/wind; NOT FIXED for checkpoints — see PP-65** | `entityLive()`, `app/index.html:2301-2307`, gates the enemy patrol loop (`:4288`), hazard loop (`:4300`), enemy damage loop (`:4310`), fish pickup loop (`:4320`) and wind loop (`:4091`); `buildLevel` tags `world` on every entity, `src/levelLoader.js:228`. `test-pp63.js` 3/3 PASS (run individually). The checkpoint loop (`:4377-4440`) has **no** `entityLive` call. |
| PP-64 NaN geometries | **CONFIRMED FIXED** | `s=s||1` in `addPine` (`app/index.html:591`) and `addMound` (`:607`). I checked every other scale-taking builder — `addCrystal`/`addArch`/`addLantern`/`addWindmill`/`addShelter`/`addWindsock`/`addFlag`/`addLanternArch`/`addNightPine` all already carry the guard; `makeFlagPole`'s only two callers both pass a scale (`:1976`, `:1984`). Decor census over all 12 level JSONs: all 16 pines and all 8 mounds now carry `scale`; scaleless lanterns (19/22), windsocks (7), shelters (7), flags (5), nightpines (14) are safe via the guards. Independent re-run on this tip: `node tests/live-electron-check.cjs` — **exit 0, `errorCount: 0`** (category (c)). |

### The three `adbc105` bug fixes — verified in code, not just by the suite

1. **Theme/musicStep reset (m2e):** `applyTheme()` sets `G.musicTrack` and
   resets `G.musicStep=0` (`app/index.html:389-412`); the adventure theme
   comparison now tests the effective track, `G.musicTrack!==(th.music||
   'sunset')` (`:4496`). Correct — `SUNSET_THEME` carries no `music` key,
   so the old comparison against `undefined` called `applyTheme` every
   frame.
2. **Objective marker stranded on the completed level (m2a):** the marker
   loop skips active checkpoints, checkpoints from earlier levels
   (`ALL_LEVELS.indexOf(cpLv)<curIdx`, `:4613-4626`) and, in world mode,
   other worlds' checkpoints. Correct.
3. **Objective line naming its goal (m2f):** `goalName(level)`
   (`:2241-2253`) names Checkpoint 1/2 for single-checkpoint levels,
   `the flag` for `world3-level1`, `the goal` elsewhere. Correct in
   behaviour; the `world3-level1` literal is a hardcoded id (folded into
   PP-69).

## 2. Generic runtime audit

- **Genuinely generic.** The manifest is the ordering authority:
  `ALL_LEVELS` is built by iterating `CAMPAIGN_MANIFEST.worlds` and
  failing loudly at boot if inlined data is missing for a listed level
  (`app/index.html:1894-1902`). Verified programmatically on this tip:
  manifest ids == `_LEVEL_VARS` keys (12/12, no extras either way);
  the inlined `CAMPAIGN_MANIFEST` is byte-identical to
  `src/levels/manifest.json`; fish totals per world 8/8/8/25/26/24 sum
  to 99; `worldName`/`worldWinAch`/`worldSecretAch`/`worldWinText` all
  read the manifest (`:1908-1914`).
- **Backward compatible with existing v3 saves, and with v1/v2 saves.**
  My own migration probes (harness + `src/saveStore.js` directly):
  a v1 save (no `schemaVersion`, `bestZone [8,8,8]`) migrates to v3 with
  per-level records seeded under the real ids `world1/2/3-level1`
  (not the old orphan `worldN-level3` ids); a pre-fix v2 save carrying
  the leaked `bestZone [8,8,25]` plus `worldBest[4]={time:50,fish:25}`
  and a corrupt `worldBest[5]={time:-5,fish:999}` migrates to
  `bestZone [8,8,8]`, keeps the legitimate W4 record, drops the corrupt
  W5 record; a v3 save round-trips W4/W6 `worldBest` and per-level
  records (incl. medal + secrets) intact.
- **Dead per-world functions/aliases.** The only survivors are the
  `__game` compat aliases `w4LevelById: levelById, w5LevelById: levelById`
  (`app/index.html:4754`) — documented in the fix report, and required
  because the frozen `tests/test-pp50-repro.js:83` calls
  `g.w4LevelById(G.levelId)` at runtime. They are the same function, not
  per-world code. Accepted as-is; removing them needs the repro test
  unfrozen first. The legacy no-arg `medalLines()` form
  (`:3790-3818`, 24-fish / 2:00 / 3:00) is now dead in production — the
  only caller is `winGame()` with scope `'campaign'` — and is kept only
  for `test-pp10.js`. Harmless, but it is stale copy one edit away from
  being shown.
- **Manifest/code disagreements.** None found in worlds/levels/order/
  unlocks/totals. One structural caveat (observation, not a defect):
  `_LEVEL_VARS` (`app/index.html:1888-1893`) is hand-maintained —
  `scripts/inline-levels.cjs` regenerates the level blocks and the
  manifest but not this map. A manifest addition without a map entry
  fails loudly at boot (the throw at `:1899-1900`), so this cannot
  silently disagree — but the map is a second registry that must be
  edited by hand for every new level.
- **PP-62 (rune order gate) still in place.** The order gate is scoped
  to the rune's own `levelId` (`app/index.html:4250-4257`); register
  status RESOLVED stands.

## 3. New defects

### PP-65 — Medium — NEW DEFECT — PP-63 checkpoint gap: foreign-world checkpoints activate during world-mode play

**Status: NEW DEFECT.** The fix wave gated enemies, hazards, fish and
wind by world in world mode but missed the fifth live-entity loop: the
checkpoint loop in `step()` (`app/index.html:4377-4440`) never calls
`entityLive()`. Every world's Level 1 spawn sits on the previous world's
final goal island, and the previous world's final checkpoint stands on
that same island — so the bleed triggers on the normal path, not an
edge case.

**Reproduction (my probe, `/tmp/probe-cp.js`, harness, not committed):**
start World 5 world mode and step 10 frames with no input — W4 L3
checkpoint 2 (id 8, `levelId world4-level3`, at (3.8, 10.2, −269))
activates immediately at the W5 spawn (0, 10.2, −270); `G.spawn` is
hijacked from (0, 10.2, −270) to the checkpoint's platform centre
(0, 10.2, −272). Start World 6: W5 L3 checkpoint 2 (id 14,
`world5-level3-whiteout-pass`, (3.8, 16, −459)) activates at the W6
spawn (0, 16, −457) — the circle trigger uses `c.pos`, the platform
centre (0, 16, −459), only 2 units away — and `G.spawn` moves to
(0, 16, −459). World 4 start is clean (no foreign checkpoint in
range). The W6 case also triggers when walking 5 units north from
spawn, i.e. on the ordinary route to the first platform.

**Effects:** (1) the respawn point after a death is the foreign
checkpoint's platform centre, not the world start (same island, 2
units north — small gameplay effect, real state leak); (2) the player
sees the wrong toast, e.g. `Checkpoint saved! Heart of the Crystal`
during a World 5 run (the toast names `cpLv.name` for worlds > 3);
(3) the foreign checkpoint is left `active`, so a later death in the
world respawns there. The `c.id===1/2` teach/unlock branches are
unaffected (foreign checkpoints have id ≥ 3), and adventure mode is
unaffected (shared course by design).

**Fix direction:** gate the checkpoint activation loop with
`entityLive(c)` in world mode, exactly as the enemy/hazard/fish/wind
loops are gated; add a regression check to `test-pp63.js` (start W5/W6,
assert no foreign checkpoint is active and `G.spawn` is unchanged).

### PP-66 — Low — NEW DEFECT — World 4 has no win or secret achievement while Worlds 5–6 have both

**Status: NEW DEFECT (pre-existing gap, surfaced by the fix wave's
manifest rewrite).** The manifest (`src/levels/manifest.json`) gives
World 5 `winAch: ACH_BLIZZARD_RIDGE` + `secretAch: ACH_RIDGE_SECRETS`
and World 6 `winAch: ACH_AURORA_ISLES` + `secretAch: ACH_AURORA_SECRETS`,
but World 4 carries only `winText` — no `winAch`, no `secretAch`. The
`ACHIEVEMENTS` list (`app/index.html:2950-2963`) likewise defines no
World 4 achievement. `worldWinAch(4)` / `worldSecretAch(4)` therefore
return `null`, so completing World 4 unlocks nothing and finding all
4 of its secret fish (1+1+2 across its levels, verified from the level
JSONs) unlocks nothing — while the identical feats in Worlds 5–6 are
rewarded. `WORLD4_MECHANICS.md:229` mentions `ACH_CRYSTAL_HEART` as "a
natural" achievement; it was never implemented. The manifest's own
`_note` says "world-level win/secret achievements … live here" — for
World 4 they do not. Needs a coordinator decision (add the
achievements, or formally record World 4 as intentionally unrewarded);
do not invent achievement ids in a fix without that decision.

### PP-67 — Low — NEW DEFECT — Worlds 1–3 world-mode wins store no per-level record (no medal/time/completed)

**Status: NEW DEFECT.** The generic goal block is skipped for
single-level worlds (`app/index.html:4448`: `worldLevels(G.world).length>1`),
and the single-level-world end block (`:4466-4481`) calls `winWorld()`
directly — it never calls `completeLevel()`, so `recordLevelRun()` never
runs for a Worlds 1–3 world-mode win.

**Reproduction (my probe, `/tmp/probe-w1win2.js`, harness):** start
World 1 world mode, collect all 8 W1 fish by teleport, reach the end
(platform centre (0, 1.2, −32)) — `state=won`,
`worldBest[1]={time:0.68,fish:8}`, but
`saveData.levels['world1-level1']` is `undefined`. Control: the same
completion in adventure mode records
`{bestFish:8, bestTime:0.68, medal:'gold', completed:true}`. Same path
applies to Worlds 2–3 (same `wEnd` block).

**Impact:** the collection panel (`renderPanels`, `:3002-3026`) shows no
medal or best time for a W1–3 level won in world mode; the fish count
still displays correctly via the `bestZone` fallback in
`worldBestFish()` (`:2928-2939`). Records-only; no progression or
totals impact.

### PP-68 — Medium — NEW DEFECT — committed `proof-w6.json` is stale: it still records the pre-fix PP-47/PP-48 leak

**Status: NEW DEFECT (evidence integrity).** The fix report's open item
5 said `proof-w4.json`/`proof-w5.json` were stale — in fact those two
WERE regenerated at integration (19:08–19:09Z, `bestZone [8,8,8]` /
`[8,8,8,8]`, achievements false) and match the fixed game. The one
that was missed is **`tests/evidence/proof-w6.json`**: `generatedAt
2026-12-05T16:12:05.468Z` (pre-fix-wave), and every par/zero run in it
records `bestZone [8,8,24,8,8]` with `ACH_WORLD_FEAST: true` and
`ACH_COMPLETIONIST: true` — the exact leaked values PP-47/PP-48 fixed.
The current game cannot produce those values.

**Verification:** I re-ran `node tests/proof-w6.cjs` on this tip —
**exit 0, all 8 sections PASS** (`rune/mp/par/zero/death/hazard/save/
visual`), and a field-by-field diff against the committed file shows
the ONLY outcome differences are the stale `ach`/`bestZone` fields
(the fresh run produces `[8,8,8,…]` with both achievements absent) plus
`generatedAt`. The prover itself is fine; the committed artifact must
be regenerated (and the coordinator should re-run `proof-w4.cjs` /
`proof-w5.cjs` the same way to confirm they still match — I verified
their committed `bestZone`/achievement fields, not a full re-run).

**Related observation (no number):** proof JSONs are not
byte-reproducible — the `crabs` trace arrays differ between runs
(patrol positions sampled at leg end; pickup timing varies through
unseeded `Math.random()` fish phases). Outcome fields (pass flags,
times, fish, medals, `bestZone`, achievements) reproduce exactly;
trace arrays do not. A future evidence comparison should diff outcome
fields, not bytes.

### PP-69 — Low — NEW DEFECT (latent) — the generic runtime still special-cases Worlds 1–3 as single-level via `zoneFish`

**Status: NEW DEFECT (latent; correct today, breaks on the planned
Worlds 1–3 expansion, brief step 9).** `worldBestFish()` reads only
`levels[0]` for `w<=3` (`app/index.html:2928-2939`);
`objectiveFish()` (`:2231`) and `winWorld()`'s fish count
(`:3835-3837`) use `zoneFish` for `w<=3`; the goal flag still sits at
`LEVELS[2].goal` (`:1983`); `startGameAtWorld()` uses
`checkpoints[0]`/`checkpoints[1]` and `LEVELS[1]`/`LEVELS[2]` spawns
(`:3749-3758`); `goalName()` hardcodes `'world3-level1'` (`:2251`);
the world-end block uses `checkpoints[G.world-1]` (`:4466`). All of
these assume Worlds 1–3 have exactly one level each and that manifest
order puts them first. Adding Worlds 1–3 levels 2–3 would silently
undercount their fish in `worldBestFish`/world wins and misplace the
flag/spawns. The `winGame()` text is likewise hardcoded to the World 6
ending (`:3874`, "lit the last rune and reached the Aurora Arch") —
wrong the moment a World 7 exists. Fix when Worlds 1–3 expand (or
Worlds 7–8 land): derive all of these from `worldLevels()`/level data
like the rest of the runtime.

### PP-70 — Low — NEW DEFECT — release docs never re-based from 69/69 to the 71/71 tip

**Status: NEW DEFECT (docs currency, introduced by the fix wave).**
`PP-59` was marked RESOLVED for the `d310b59` staleness, but the fix
wave itself moved the suite 69/69 → 71/71 (new `pp63` + `pp55runtime`)
and renamed the level files, and the integration commit did not re-base
the docs:

- `docs/release/RELEASE_VERIFICATION.md` header/base still `96c4bb7`,
  suite row still expects **69/69**; `docs/release/RELEASE_CHECKLIST.md`
  cites 69/69 throughout and still lists the old filenames
  `world1-level1-sunset-shallows.json`, `world2-level1-crab-crossing.json`,
  `world3-level1-flag-peak.json` (`:80-82`) as current; it also still
  cites `proof-system1` 24/24 as the current Worlds 1–3 verification
  (`:87`) — that prover now fails by design (see §4).
- `docs/release/TEST_MATRIX.md` has the new `pp63`/`pp55runtime` rows
  but its latest suite total is still 69/69 (no 71/71 row).
- Minor: the World 6 level JSON `notes` still say "Pars are
  placeholders (gold 20 / silver 21)" while the `par` values are the
  prover-derived 17/22, 23/32, 30/44.

Note: the `test-pp59-repro.js` checks still PASS on this tip — they are
negative assertions written at `d310b59` (absence of `57/57`, of
"three levels", of "orders 6 levels"), not a currency oracle for
`fadec89`. No false "CI is green" claim exists anywhere: I grepped the
release docs and `ci.yml` — the only CI-green wording is gate names /
aspirations plus the repro doc's explicit refutation, and the honest
"no Actions run has ever executed" statement survives.

## 4. The known stale artifact: `tests/proof-system1.cjs`

- **Not wired into the suite.** `grep` finds no reference to
  `proof-system1` in `tests/run-all.js`, `tests/run-arch.js`,
  `package.json` or `scripts/`. It is not in the 71-file suite list.
- **Confirmed stale by design under PP-53.** I ran it on this tip:
  **exit 1**, `SYSTEM1: primary24=false seedsWon=0/3` — it expects a
  win at the W3 flag, which no longer exists as a campaign win.
- **The only win paths are legitimate.** `winGame()` is called from
  exactly one place in game code: `completeLevel()` on the campaign's
  final level (`app/index.html:2333`); `winWorld()` from `completeLevel()`
  on a world's final level in world mode (`:2334`) and from the
  single-level-world end block (`:4471`). No residual flag-win exists.
  (`winGame`/`winWorld` also appear in the `__game` debug export —
  that is the harness/test surface, not a game path.)
- **Does its staleness block anything?** No — it blocks nothing in the
  suite or the game. It does leave Worlds 1–3 without a current
  category (a) completion proof: the only W1–3 completion evidence on
  this tip is the (still valid) `test-w4-wiring.js` 12-level adventure
  chain check, which drives completion via direct-state setup through
  the real `completeLevel()` path — setup, not input-driven completion
  evidence per `VERIFICATION_TERMINOLOGY.md`. A full-campaign-route
  successor prover is still owed (already known; not re-filed here).

## 5. Evidence audit

- **Full suite on this tip: 71/71 ALL GREEN, exit 0**
  (`node tests/run-all.js`, ~6 min; log
  `tests/logs/run-all-2026-12-05T19-25-21-976Z.log` — removed afterwards
  to keep the tree clean; the run output is in this audit's session
  record). This reproduces the claimed 71/71.
- **Repro tests re-run individually on this tip:**

  | Test | Result |
  |---|---|
  | test-pp47-repro | 4/4 PASS (NOT REPRODUCED) |
  | test-pp48-repro | 2/2 PASS |
  | test-pp49-repro | 3/3 PASS |
  | test-pp50-repro | 4/4 PASS |
  | test-pp51-repro | 2/2 PASS |
  | test-pp52-repro | 4/4 PASS |
  | test-pp53-repro | 2/2 PASS |
  | test-pp54-repro | 4/4 PASS |
  | test-pp55-repro | 2/2 PASS (note: the inventory still counts 40 `world4-level`/`world5-level` string occurrences — those are level ids in data/manifest, not per-world code; the check itself only fails on the 10 function definitions, all gone) |
  | test-pp57-repro | 5/6 PASS; check 1 FAILS (12 ≠ 24 levels — content-blocked) |
  | test-pp61-repro | 4/4 PASS |
  | test-pp63.js | 3/3 PASS |
  | test-pp55-runtime.js | 6/6 PASS |
  | test-pp56-repro | 1/2 FAIL — no longer crashes (coordinator fixed it at integration); measures 12 levels built at startup, median load 94 ms, 26 MB heap, 109 platforms / 99 fish / 21 enemies / 20 checkpoints / 12 wind zones. Streaming still not justified at 12 levels. |
  | test-pp58-repro | 3 checks FAIL — committed `build-info.json` is 13 commits behind HEAD (see §6) |
  | test-pp59-repro | 5/5 PASS — but see PP-70: its checks are `d310b59`-era negative assertions, not a `fadec89` currency oracle |
  | test-pp60-repro | 6/6 PASS |
  | test-pp62 (in test-w6-mechanics.js) | covered by suite green; gate scoping verified in code (§2) |
  | proof-w4.cjs / proof-w5.cjs | not re-run; committed JSONs verified to carry post-fix `bestZone`/achievement values (§3, PP-68) |
  | proof-w6.cjs | re-run: exit 0, 8/8 sections PASS; committed JSON stale (PP-68) |
  | proof-system1.cjs | exit 1, stale by design (§4) |
  | live-electron-check.cjs | re-run: exit 0, `errorCount: 0` (PP-64 confirmed, category (c)) |
  | validate-levels.js | all 12 files + manifest OK |

- **Inline sync:** `app/index.html` and root `index.html` are
  byte-identical; the inlined level JSONs match `src/levels/*.json`
  (arch5 passes in the suite); the inlined manifest matches
  `src/levels/manifest.json` (verified programmatically). The
  `src/saveStore.js` / `src/levelFormat.js` / `src/levelLoader.js`
  inlined copies match their sources (arch5). My re-runs regenerated
  `build-info.json`, `proof-w6.json`, `proof-system1.json` and the
  `m2-live-electron.*` evidence; all were restored to HEAD before
  committing — the tree contains only this report as a change.

## 6. Register-status notes (no new numbers)

- **PP-58 — status RESOLVED does not survive this tip.** The register
  says the snapshot was regenerated with "the 1-commit lag is by
  design", but the committed `build-info.json` at `fadec89` reads
  `gitSha 978bd64`, `gitBranch release/penguin-peaks-commercial-v1`,
  `builtAt 2026-12-05T17:58:29Z` — `978bd64` is **13 commits behind**
  `fadec89`, and `test-pp58-repro.js` fails 3 checks on this tip. The
  documented procedure (regenerate on release commits) was not applied
  at the `fadec89` integration. This is the same defect PP-58, not a
  new one — the coordinator should either regenerate the snapshot at
  the next release commit or move PP-58 back to PARTIAL with the
  13-commit lag recorded. (The suite run itself regenerates the file
  as a side effect via `test-m2g-save.js` — that is why it must be
  restored to HEAD before committing, per the task brief.)
- **PP-56 — still PARTIAL, correctly.** The repro test runs (no longer
  crashes) and its measurement stands: all 12 levels built at startup,
  94 ms median load, 26 MB heap. No streaming work is justified at 12
  levels; the scale trigger for 24 levels remains the open question.
- **PP-57 — still PARTIAL, correctly** (12/24 levels; content work).

## 7. What this audit did not verify (limits)

- No packaged-Windows execution (category (d)) and no human acceptance
  (category (e)) exist or were attempted — both remain OWNER-GATED.
- No real-Windows/MSIX/WACK run, no real Store purchase, no human
  playtest, no audio-by-ear check, no gamepad/touch check on hardware.
- The live Electron check was re-run once (category (c), console-clean);
  no new screenshots were taken and no category (c) full-campaign win
  was attempted — the November M2-tree 20/20 win remains the only
  category (c) completion on record, on an older tree.
- The `crabs` trace arrays in proof JSONs are non-deterministic (see
  PP-68); only outcome fields were compared.

## Findings table (for the coordinator)

| # | Severity | Status | One-line evidence |
|---|---|---|---|
| PP-47 | — | CONFIRMED FIXED | `makeFish` world param + loader tagging + `f.zone<=3` gate; repro 4/4 |
| PP-48 | — | CONFIRMED FIXED | Achievements gated on `f.zone<=3`; repro 2/2 |
| PP-49 | — | CONFIRMED FIXED | `winWorld()` `!G.runInvalid` guard at `app/index.html:3838`; repro 3/3 |
| PP-50 | — | CONFIRMED FIXED | `recordLevelRun` gates fish/medal/secrets on `run.valid`; repro 4/4 |
| PP-51 | — | CONFIRMED FIXED | `resetGame()` preserves mode/world; repro 2/2 |
| PP-52 | — | CONFIRMED FIXED | `worldBest[1..8]` validated vs campaign index; orphans dropped; repro 4/4 + migration probes |
| PP-53 | — | CONFIRMED FIXED | Generic goal + `completeLevel()`; no flag-win remains; repro 2/2 |
| PP-54 | — | CONFIRMED FIXED | Totals from level data, 99 fish; repro 4/4 |
| PP-55 | — | CONFIRMED FIXED | `ALL_LEVELS` from manifest; per-world functions gone (compat aliases only); repro 2/2 + runtime 6/6 |
| PP-57 | — | PARTIAL | Engine fixed; 12/24 levels — content-blocked, repro 5/6 |
| PP-61 | — | CONFIRMED FIXED | `isBackupCandidate` gate in `save()`; repro 4/4 |
| PP-63 | — | CONFIRMED FIXED (enemies/hazards/fish/wind) / NOT FIXED (checkpoints) | `entityLive` gates 5 loops; checkpoint loop ungated → PP-65 |
| PP-64 | — | CONFIRMED FIXED | `s=s||1` in `addPine`/`addMound`; all builders guarded; live-electron-check exit 0, `errorCount: 0` |
| PP-65 | Medium | NEW DEFECT | Foreign checkpoint activates at W5/W6 world-mode start, hijacks `G.spawn` (probe-verified) |
| PP-66 | Low | NEW DEFECT | World 4 has no win/secret achievement; W5/W6 have both |
| PP-67 | Low | NEW DEFECT | W1–3 world-mode wins store no per-level record (probe-verified) |
| PP-68 | Medium | NEW DEFECT | Committed `proof-w6.json` still records pre-fix `bestZone [8,8,24,8,8]` + both leaked achievements |
| PP-69 | Low | NEW DEFECT (latent) | W1–3 single-level assumptions (`zoneFish`, `LEVELS[2]`, `checkpoints[0/1]`) break on W1–3 expansion |
| PP-70 | Low | NEW DEFECT | Release docs still 69/69 + old filenames + stale System 1 citation at the 71/71 tip |
| PP-58 | Low | STATUS NOTE (no new number) | Register says RESOLVED / 1-commit lag; committed snapshot is 13 behind `fadec89`, repro 3 checks fail |

## Files

- This report: `docs/release/INDEPENDENT_AUDIT_2026-12-06.md` (the only
  change on branch `ws-audit`).
- Probes used for PP-65/PP-67 and the migration checks live only in
  `/tmp` (`probe-cp.js`, `probe-w1win.js`, `probe-w1win2.js`) and are
  NOT committed — the coordinator can re-create them from the
  reproduction steps in §3 if a regression test is wanted (the
  PP-65 case belongs in `test-pp63.js`; the PP-67 case in a records
  test).
