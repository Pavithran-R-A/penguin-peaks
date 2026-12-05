# PP-47–PP-61 + PP-63 + PP-64 fixes — WS-PPFIX-ENGINE

Branch `ws-ppfix-eng` (base `96c4bb7`, World 6 integrated). Local commits
only — nothing pushed. Scope: game code + tests. The register
(`DEFECT_REGISTER.md`), docs, CI, `package.json` and
`PP47_61_REPRODUCTION.md` were not touched; the coordinator updates the
register at integration from this document.

Verification terminology follows `VERIFICATION_TERMINOLOGY.md`: harness
provers are category (a); Electron screenshots are (b); real-app
input-driven runs are (c); nothing here is packaged-Windows (d) or human
acceptance (e). The deterministic harness runs below are gameplay proofs,
not playthroughs.

## Commits

| Commit | Contents |
|---|---|
| `951bb35` | PP-57/PP-55 level data + manifest (12 levels, chaining fields, teach + theme moved into level JSONs, filenames == ids) |
| `51b03a9` | PP-57 validation in `levelFormat.js` + manifest validation in `scripts/validate-levels.js` |
| `abeca6c` | PP-50/PP-52/PP-61 in `src/saveStore.js` (valid-run gates, per-world caps from level data, orphan drop, backup candidate check) |
| `2b05132` | PP-55/PP-63 generic campaign runtime + world-mode entity gating in `app/index.html`; `levelLoader.js` world tags; `validate-levels.js` manifest exclusion as a named constant |
| `c8513a0` | Suite tests migrated to the generic runtime |
| `c756bba` | New regression tests `test-pp63.js` + `test-pp55-runtime.js`, `run-all.js` wiring, `TEST_MATRIX.md` §2i |
| `04ad3e7` | PP-64: `addPine`/`addMound` scale guard + W5 decor scale data + re-inline + regenerated live evidence + deliverable `PP47_61_FIXES.md` |
| `adbc105` | Fix the 7 full-suite failures found on the first full run (m2e musicStep reset, m2a marker rule, m2f goal naming in the game; pp12/pp13/pp14/m2f-ui win setups moved to the campaign; web demo re-synced) |

## Per-defect fix / evidence table

### PP-47 (brief PP-43) — W4/W5 fish assigned to legacy W3 by coordinate classification — FIXED (game), 1 repro check unpassable as written

- **Root cause:** `makeFish` tagged every fish `zone:(z<=-79.5?3:...)`, so all
  51 W4/W5 fish carried zone 3; the pickup path incremented
  `G.zoneFish[f.zone-1]` / `saveData.bestZone[f.zone-1]` and awarded
  achievements off the zone count, never consulting `levelId`.
- **Fix:** `makeFish(x,y,z,world)` uses the passed world; `buildLevel`
  tags every built entity with `levelId`, `fishIndex` and `world`
  (`src/levelLoader.js`); the pickup path updates `zoneFish`/`bestZone`
  only for fish whose world is ≤ 3 (bestZone stays the 3-slot W1–3
  array). Fish ownership everywhere else derives from `levelId`/world
  metadata (`worldBestFish`, panel rows, achievements).
- **Files:** `app/index.html`, `src/levelLoader.js`.
- **Evidence:** `tests/test-pp47-repro.js` — checks 1, 2, 4 PASS.
  Check 3 FAILS on a self-contradictory sanity line, not on the game:
  it asserts `G.zoneFish[2] === 51` (the leaked count) while check 2
  asserts `G.zoneFish[2] === 0` after W4-only collection — the two
  cannot both hold under any implementation. The game is correct after
  the fix: collecting all 51 W4+W5 fish leaves `zoneFish[2] === 0` and
  `bestZone[2] === 8`. The coordinator should change check 3's sanity
  line from 51 to 0 at integration (repro test frozen for this worker).

### PP-48 (brief PP-44) — 24-fish adventure completionist achievements mis-scoped — FIXED

- **Root cause:** shared with PP-47 — `ACH_WORLD_FEAST` /
  `ACH_COMPLETIONIST` were awarded off the misclassified zone counts,
  so 8 W4 fish satisfied FEAST and 24 W4/W5 fish satisfied
  COMPLETIONIST.
- **Fix:** FEAST awards only when a W1–3 world's `zoneFish` reaches 8;
  COMPLETIONIST only when `zoneFish[0]+zoneFish[1]+zoneFish[2] >= 24`.
  Descriptions updated ("Collect all 8 fish in one of Worlds 1–3 in a
  single run." / "Collect all 24 fish of Worlds 1–3 in a single run.").
  `ACH_FIRST_WIN` now reads "Complete the whole campaign and win for
  the first time."
- **Files:** `app/index.html`.
- **Evidence:** `tests/test-pp48-repro.js` — ALL PASS.

### PP-49 (brief PP-45) — invalid runs update `worldBest` — FIXED

- **Root cause:** `winWorld()` recorded `worldBest[w]` with no
  `runInvalid` guard, while `winGame()` had one.
- **Fix:** `winWorld()` records `worldBest[w]` only when `!G.runInvalid`
  (mirroring `winGame()`). World unlocks and world-win achievements stay
  ungated (progression, not competitive records). Win display unchanged.
- **Files:** `app/index.html`.
- **Evidence:** `tests/test-pp49-repro.js` — ALL PASS.

### PP-50 (brief PP-46) — invalid runs improve time-dependent medals — FIXED (in `abeca6c`)

- **Root cause:** `SaveStore.recordLevelRun()` gated only `bestTime` on
  `run.valid`; `bestFish`, `medal` and `secretsFound` improved on
  invalid runs (a stalled clock earned a gold medal whose time was
  never recorded).
- **Fix:** `recordLevelRun()` gates `bestFish`, `medal` and
  `secretsFound` on `run.valid` as well. `completed` stays ungated.
- **Files:** `src/saveStore.js` + inlined copy in `app/index.html`
  (byte-identical; `test-arch-inline-sync` passes).
- **Evidence:** `tests/test-pp50-repro.js` — ALL PASS.

### PP-51 (brief PP-47) — restart resets the world challenge to W1 adventure — FIXED

- **Root cause:** `resetGame()` set `G.mode='adventure'; G.world=1;`
  unconditionally, so pause Restart and win-screen Play Again always
  dropped the player back to the W1 adventure.
- **Fix:** `resetGame(startPlaying)` preserves `G.mode`/`G.world` and
  restarts at the current mode/world's start: levelId = first level of
  that world (adventure → `world1-level1`), spawn = that level's spawn,
  theme = `themeFor(first level)`, `levelFish`/`levelsDone`/
  `levelSecrets` cleared, `teachShown` reset, runes reset.
  `startGameAtWorld(n)` sets `G.mode='world'; G.world=n;` BEFORE
  calling `resetGame(false)`. Menu actions (`startGame()`, level-select
  buttons) remain the only mode switches.
- **Files:** `app/index.html`.
- **Evidence:** `tests/test-pp51-repro.js` — ALL PASS. Suite tests
  updated to the new semantics (`test-m4qual-lifecycle`,
  `test-w4/w5/w6-wiring` restart checks now assert the restart returns
  to the current world start with that world's theme).

### PP-52 (brief PP-48) — SaveStore validates W1–3 records, not W4+ — FIXED (in `abeca6c`)

- **Root cause:** `sanitize()`/`migrate()` looped `w=1..3` over
  `worldBest` with a hardcoded fish cap of 8; W4+ entries passed
  through unvalidated, and `levels` records had no existence check
  (orphan ids kept).
- **Fix:** `sanitize(data, campaignIndex?)` / `migrate(parsed,
  campaignIndex?)` validate `worldBest[1..8]` with per-world fish caps
  from level data — the game passes its live campaign index
  (`campaignIndex()` built from `ALL_LEVELS`); the module's default
  index is built lazily in Node via a guarded `fs` read of the manifest
  + level files (skipped in the inlined browser copy). Fallback when no
  index and no fs: validate shape only, never reset on ignorance (a
  known-absent world, index present and world not in it, resets to
  null). Malformed entries reset to null. Orphan `levels` records (ids
  not in the index) are DELETED.
- **Files:** `src/saveStore.js` + inlined copy in `app/index.html`.
- **Evidence:** `tests/test-pp52-repro.js` — ALL PASS.
  `test-m4qual-recovery`'s "unknown level record" check was updated to
  the PP-52 rule (orphan dropped, valid record kept, game plays).

### PP-53 (brief PP-49) — adventure victory terminates at the W3 flag — FIXED

- **Root cause:** the adventure win triggered at the flag
  `(0,5.2,-117)` when `G.fish>=20` — the flag IS the W3 goal. W4–W6
  lay north of the flag as world-select challenges only.
- **Fix:** the campaign is the manifest (6 worlds, 12 levels, in
  order). One generic goal block in `step()` replaces the three
  per-world chaining blocks and the adventure flag block: reaching the
  current level's goal with its `fishRequired` calls `completeLevel()`,
  which records the per-level run, chains to the next level in manifest
  order (adventure) or wins the world (world mode, final level), unlocks
  the next world on a world's final level, shows the next level's teach,
  and calls `winGame()` on the campaign's final level (W6 L3, "The Long
  Night"). W1/W2 goals are their checkpoints; reaching them with 8 fish
  completes the level. `winGame()` win text is campaign language;
  `medalLines()` gains an optional `'campaign'` scope (gold = 99 fish,
  silver = Σ `fishRequired` = 87; the time line is a plain campaign-time
  fact with no legacy 2:00/3:00 claim). `objectiveFish()` /
  `objectiveTarget()` in adventure mode are the current level's fish /
  `fishRequired`. No save-schema change — existing saves stay valid.
- **Files:** `app/index.html`.
- **Evidence:** `tests/test-pp53-repro.js` — ALL PASS. The full
  12-level adventure is exercised end-to-end by the rewritten
  `test-w4-wiring.js` "adventure campaign" check (completes all 12
  levels in manifest order, asserts World 4 unlocks at World 3 and the
  campaign wins at W6 L3). `tests/proof-system1.cjs` (the old W1–3
  route prover, 24/24) is now STALE by design — it expects a win at the
  W3 flag — and needs a full-campaign-route successor; it was left
  unmodified.

### PP-54 (brief PP-50) — collection totals hardcoded to 24 — FIXED (game), 3 repro checks pin the stale 75

- **Root cause:** `totalBest()` was `Math.min(24, bestZone sum)`,
  `collPct()` divided by 24, HUD/pause/win/panel all showed `/24`,
  while the game ships 99 fish (8/8/8/25/26/24).
- **Fix:** `worldBestFish(w)` = max(persisted, live) per world —
  W1–3: max(`bestZone[w-1]`, per-level record `bestFish`, live
  `levelFish`); W4+: sum over levels of max(record `bestFish`, live
  `levelFish`). `totalBest()` = Σ `worldBestFish(w)` over manifest
  worlds. `totalFish()` = Σ fish across `ALL_LEVELS` (99). `collPct()`
  = `round(totalBest/totalFish*100)`. HUD/pause/win/panel all use
  `totalBest()+'/'+totalFish()`. (One stale `/24` remained in the pause
  collection line and was fixed in this wave.)
- **Files:** `app/index.html`.
- **Evidence:** `tests/test-pp54-repro.js` — check 2 PASSES
  (`collPct()<100` after 24 fish). Checks 1, 3, 4 FAIL because they
  hardcode 75 fish (written pre-W6 at base `d310b59`: `fishes.length
  === 75`, `totalBest() === 75`, HUD `'/75'`). The game correctly ships
  99. The repro test needs a coordinator update at integration (75 →
  99). `test-pp24.js` was rewritten to the new semantics (per-level
  objective 8, collection /99) and passes 4/4.

### PP-55 (brief PP-51) — GENERALIZE the progression system into a generic runtime — FIXED

- **Root cause:** every world carried its own progression functions
  (`completeW4/W5/W6Level`, `w4/w5/w6LevelById/Medal/Theme`,
  `LEVELS_W4/W5/W6`, `BUILT_LEVELS_W4/W5/W6`), hardcoded theme bands,
  hardcoded teach z-triggers and hardcoded chaining blocks.
- **Fix:** single registry `ALL_LEVELS` (12 raw level objects, manifest
  order) + `BUILT_LEVELS` (all 12 built); single `levelById(id)`;
  generic `completeLevel()`, `medalFor(level,fish,time)` (gold = all
  fish + gold par; silver = all-but-1 + silver par; default par
  {120,180}), `themeFor(level)` (`Object.assign({}, SUNSET_THEME,
  level.theme||{})`), `worldLevels(w)`, `worldFishTotal(w)`,
  `totalFish()`, `worldName(w)`, `nextLevel(id)`/`prevLevel(id)` (from
  the level `prev`/`next` fields), `worldOfLevel(id)`,
  `isFinalLevel(id)`, `levelAtZ(z)` (current level wins inside an
  overlap; otherwise northernmost level whose platform z-range contains
  z; null in gaps). The manifest is inlined verbatim as
  `var CAMPAIGN_MANIFEST` and the game genuinely uses it for
  ordering/names/unlocks. The objective marker points at the current
  level's next checkpoint or goal. The adventure theme follows
  `levelAtZ`; teaches fire from level data (`teach.atZ`, adventure
  mode only — world-mode teaches come from `startGameAtWorld` /
  chaining). All occurrences of `LEVELS_W4/W5/W6`,
  `BUILT_LEVELS_W4/W5/W6`, `completeW4/W5/W6Level`,
  `w4/w5/w6LevelById/Medal/Theme`, `TEACH_W4/W5/W6` and the
  `_w4/_w5/_w6ToastShown` flags are gone from `app/index.html`
  (including comments and the `__game` export line).
  **Exception:** `__game` keeps compat aliases
  `w4LevelById: levelById, w5LevelById: levelById` because the frozen
  `tests/test-pp50-repro.js:83` calls `g.w4LevelById(G.levelId)` at
  runtime — they are the same function, not per-world code. There is no
  W6 alias (the string is forbidden by the PP-55 repro check).
- **Files:** `app/index.html`, `src/levelLoader.js`,
  `src/levels/*.json` (chaining/teach/theme fields), `scripts/*.cjs`
  (manifest-driven inliners).
- **Evidence:** `tests/test-pp55-repro.js` — ALL PASS (source scan for
  the forbidden identifiers + runtime surface check). New
  `tests/test-pp55-runtime.js` (6 checks) — ALL PASS: registry IS the
  manifest, per-world functions gone from the runtime surface, totals
  from level data, navigation, medals, themes, `levelAtZ` (incl. gap
  null and overlap current-level-wins).

### PP-57 (brief PP-53) — the game must actually read/validate the campaign manifest — FIXED (data + validator), 1 repro check blocked on content

- **Root cause:** the manifest listed 5 worlds / 9 levels and nothing
  else; the game never read it; W1–4 files carried no
  level/prev/next/unlocks; filenames differed from contained ids;
  `validate-levels.js` explicitly excluded the manifest.
- **Fix (commits `951bb35` + `51b03a9`):** manifest rewritten as the
  campaign source of truth (6 worlds, 12 levels, filenames == contained
  ids, `winAch`/`secretAch`/`winText` per world, `targetLevels: 24`,
  `targetWorlds: 8`); all 12 levels carry uniform `level`/`prev`/
  `next`/`unlocks`; teach copy moved into level JSONs (`teach:
  {title, body}`, `atZ` on L1 levels); the five theme render keys moved
  into each W4/W5/W6 level's `theme` object; `levelFormat.js` validates
  teach/chaining/theme/id-world-level agreement and adds
  `validateManifest()` (world order/uniqueness, filename==id, prev/next
  reciprocity, unlocks targets, totals vs targets);
  `validate-levels.js` validates the manifest after the per-file checks
  (the exclusion is now a named `MANIFEST_FILE` constant, not an inline
  literal — the repro check string-matches for its absence).
- **Files:** `src/levels/manifest.json`, `src/levels/*.json`,
  `src/levelFormat.js`, `scripts/validate-levels.js`.
- **Evidence:** `tests/test-pp57-repro.js` — checks 2–6 PASS. Check 1
  FAILS: it requires 24 levels in the manifest; only 12 exist (6
  worlds). It cannot be satisfied without fabricating levels — blocked
  on campaign content (Worlds 7–8 + Worlds 1–3 levels 2–3 do not
  exist). `node scripts/validate-levels.js` — all 12 files + manifest
  OK (6 worlds, 12 levels, target 24).

### PP-61 (brief PP-57) — validate backup-save structure before replacing the last known good backup — FIXED (in `abeca6c`)

- **Root cause:** `save()` copied the previous primary to `.bak`
  unconditionally, so a parseable array or malformed object could
  overwrite the last known good backup.
- **Fix:** `save()` copies the previous primary to `.bak` ONLY if it
  passes `isBackupCandidate(parsed)`: non-array object AND numeric
  `schemaVersion` in [1, SCHEMA_VERSION] AND core fields sane
  (`bestZone` array of 3 finite numbers, `lifetimeFish`/`wins` finite
  ≥ 0). Array, `{"nonsense":true}` and future-schema (v99) primaries
  leave the good backup untouched. Note: a schemaVersion-less genuine
  v1 save is therefore not backed up — acceptable, the migrated v3 save
  becomes the new primary.
- **Files:** `src/saveStore.js` + inlined copy in `app/index.html`.
- **Evidence:** `tests/test-pp61-repro.js` — ALL PASS.

### PP-63 (was filed as PP-48 by WS-W6) — W5 L3's crab patrols across the W6 L1 entry pad; its secret fish is collectible from W6 play — FIXED at the engine layer

- **Determination:** general engine defect, not W5-data-only. The
  enemy/hazard/fish loops in `step()` iterated ALL built entities with
  no level gating at all, so every level's enemies were live during
  every other level's world-mode play (verified by the generality probe:
  on the base, a W1 crab moved during W6 play too). The W6 entry pad
  (== W5 L3 goal island, verbatim) only made the bleed visible first.
- **Fix:** `entityLive(e)` — in world mode only, an enemy/hazard/fish/
  wind zone is live if its `levelId`/`world` belongs to the current
  world (`G.world`); adventure mode stays ungated (continuous campaign
  traversal by design); un-attributable entities stay live. Gated: the
  enemy patrol loop, the hazards loop, the enemy damage loop, the fish
  pickup loop, and the wind application loop (wind zones carry
  `levelId`/`world`). Collapsing-ice platforms stay ungated (shared
  geometry; unreachable cross-world by position in practice). The W6
  entry pad and all W5/W6 data are untouched. `buildLevel` tags `world`
  on every built entity (`src/levelLoader.js`) so the sim reads it
  without a lookup.
- **Files:** `app/index.html`, `src/levelLoader.js`.
- **Evidence:** new `tests/test-pp63.js` (3 checks) — ALL PASS on this
  branch, 3/3 FAIL on base `96c4bb7` (negative control in a scratch
  worktree, removed afterwards): 10 s entry-pad stand, hearts stay 3;
  no W5 fish taken during a W6 L1 completion (incl. the secret fish
  above the pad); no enemy from any other world moves during World 6
  play while the sim runs.

### PP-64 — 105 identical `THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN` console errors on the real Electron app — FIXED

- **Root cause (diagnosed, not guessed):** a CDP bisect
  (`/tmp/bisect-pp64.cjs`, kept out of the repo) intercepted
  `window.THREE` before the game script ran, wrapped every geometry
  constructor + `BufferGeometry.computeBoundingSphere`, and reported
  exactly 35 NaN geometries at the start screen — all from `addPine`
  (1 trunk `CylinderGeometry(NaN,NaN,NaN,6)` + 3 green
  `ConeGeometry(NaN,NaN,8)` + 3 snow-cap `ConeGeometry(NaN,NaN,8)` per
  pine). `addPine(x,top,z,s)` multiplies every dimension by `s`, and
  was the ONLY scale-taking decor builder missing the `s=s||1;` guard
  every sibling has (`addCrystal`, `addArch`, `addLantern`,
  `addWindmill`, `addShelter`, `addWindsock`, `addFlag`,
  `addLanternArch`, `addNightPine`). The five W5 pine decor entries
  (`world5-level1-first-gust` #4, `world5-level2-shelter-run` #5/#8,
  `world5-level3-whiteout-pass` #4/#10) carry no `scale`, so `s` was
  `undefined` and every dimension became NaN. 5 pines × 7 geometries =
  35 per viewport = the 105 total (35 × 3 viewports). This also
  explains why the M3REVAL probe on the M4 tree saw 0 errors (no W5
  pines yet) and why it is NOT a W5/W6 mesh-shape problem: the data is
  a missing optional field, the engine is a missing default. (The one
  scaleless W5 mound renders at radius 1 via THREE's undefined-default
  and produced no NaN.)
- **Fix:** (1) engine: `s=s||1;` in `addPine` (and the same guard in
  `addMound`, whose `SphereGeometry(s,...)` would NaN on a 0/NaN
  scale); (2) data: `"scale": 1` added to the five W5 pines and the one
  scaleless W5 mound (the engine default; zero visual change vs. the
  guarded engine; every other pine in the campaign carries its scale);
  (3) no validator change needed — `levelFormat.js` already requires a
  present `scale` to be a positive finite number, and absence is the
  established optional-with-default-1 convention (19 lanterns, 7
  shelters, 7 windsocks, 5 flags, 14 nightpines legitimately omit it).
  Level JSONs re-inlined (`scripts/inline-levels.cjs`).
- **Files:** `app/index.html`, `src/levels/world5-level1-first-gust.json`,
  `src/levels/world5-level2-shelter-run.json`,
  `src/levels/world5-level3-whiteout-pass.json`.
- **Evidence:** bisect re-run after the fix — 0 NaN geometries at the
  start screen, 0 after gameplay, 0 console errors observed.
  `node tests/live-electron-check.cjs` on this branch — **exit 0,
  `errorCount: 0`** (all three viewports 640×400 / 1280×720 / 1920×1080
  complete; gameplay live: state playing, 1 fish, 3 hearts). The check
  itself exits 1 when any console error exists, so it IS the
  console-clean assertion the register asked for — no duplicate test was
  added. (Two earlier runs of the check died in ~18 s at the first
  viewport eval with `#startScreen .card` null — a timing flake in the
  check's fixed 2 s post-reload sleep under CPU contention, not a game
  failure: the CDP bisect, which waits 3 s, booted the game fine on the
  same tree both times, and the check passes cleanly with the machine
  idle. The 2 s sleep is worth hardening to a poll at some point, but
  that is a check-script robustness item, not a game defect.)
  `node scripts/validate-levels.js` — all 12 files + manifest OK.
  `tests/test-arch-level-loader.js` (13 checks) and
  `tests/test-world5-levels.js` (25 checks) pass on the fixed data.
  Regenerated live evidence committed with the fix
  (`tests/evidence/m2-live-electron.json` + the six `m2-*.png`
  screenshots, which now show the pines rendering).

## Repro-test results before / after (base `96c4bb7` → this branch tip)

| Test | Before (base) | After |
|---|---|---|
| test-pp47-repro | 3 fail | 1 fail — check 3, self-contradictory sanity line (`zoneFish[2]===51` vs check 2's `===0`); game correct |
| test-pp48-repro | 2 fail | PASS |
| test-pp49-repro | 2 fail | PASS |
| test-pp50-repro | 3 fail | PASS |
| test-pp51-repro | 2 fail | PASS |
| test-pp52-repro | 3 fail | PASS |
| test-pp53-repro | 1 fail | PASS |
| test-pp54-repro | 3 fail | 1 pass (check 2); checks 1/3/4 hardcode 75, game ships 99 |
| test-pp55-repro | 2 fail | PASS |
| test-pp57-repro | 6 fail | 1 fail — check 1, 24-level target needs campaign content (12 exist) |
| test-pp61-repro | 3 fail | PASS |
| test-pp56-repro | 2 fail (out of scope) | CRASHES — reads `g.builtLevelsW4/W5`, removed by the PP-55 fix; its owner must migrate it to `builtLevels`/`worldLevels` at integration |
| test-pp58-repro | 4 fail (out of scope) | 4 fail — docs/CI/provenance worker's scope (stale `build-info.json` provenance) |
| test-pp59-repro | 5 fail (out of scope) | 5 fail — docs worker's scope (stale doc headers/counts) |
| test-pp60-repro | 4 fail (out of scope) | 4 fail — CI worker's scope (no audit/build/packaging/smoke steps in `ci.yml`) |

## Suite tests updated (not repro tests — these pin current behavior and had to move with the fix)

- `test-pp24.js` — per-level objective (8) + campaign collection (/99).
- `test-arch-level-loader.js` — new level filenames; `worldLevels()` +
  `builtLevels` filtered by world; stub-built entities carry `world`.
- `test-m4qual-lifecycle.js` — `builtLevels` is all 12; restart returns
  to the current world start (PP-51).
- `test-m4qual-records.js` — `levelById` replaces `w4LevelById`.
- `test-m4qual-recovery.js` — `levelById` for unknown ids; orphan level
  records are dropped (PP-52), not kept clamped.
- `test-w4-wiring.js` — `teachShown` replaces `_w4ToastShown`; restart
  preserves mode/world/theme; collection total 49/99; the adventure win
  is the full 12-level campaign (World 4 unlocks at World 3).
- `test-w5-wiring.js` — `teachShown`; restart to the World 5 start;
  gameOver "World 5 of 6"; collection total 50/99.
- `test-w6-wiring.js` — `teachShown`; restart to the World 6 start;
  collection total 48/99.
- `test-pp10.js`, `test-pp11.js`, `test-pp08.js` — pass UNCHANGED
  (`medalLines()` no-arg legacy form kept exact; world-mode W2/W3 wins;
  `totalBest()` 11/20 for bestZone [8,0,3]/[8,6,6]).
- `test-pp12.js`, `test-pp13.js`, `test-pp14.js` — the win setups moved
  from the old flag-win (20 fish at the flag) to the full 12-level
  campaign, driven by direct-state setup through the real
  `completeLevel()` path (pp13 sets `G.time` just before the final
  level so bestTime 50.4 still holds; pp12's final fish is collected at
  the W6 L3 goal in the same run as the win).
- `test-m2f-ui.js` — the adventure fish count is the level target (0/8,
  not 0/20); the objective line names its goal via the new `goalName()`
  helper (Checkpoint 1/2, the flag, or the goal).
- `tests/shot-w5.cjs`, `tests/shot-w6.cjs` — `levelById` replaces
  `w5/w6LevelById` (screenshot scripts, not in `run-all.js`).
- Root `index.html` re-synced from `app/index.html`
  (`npm run sync:web`; pp09 asserts byte identity).

## New regression tests (wired into `run-all.js`; rows in `TEST_MATRIX.md` §2i)

- `tests/test-pp63.js` (`pp63`, 3 checks) — PP-63 spec + generality probe.
- `tests/test-pp55-runtime.js` (`pp55runtime`, 6 checks) — generic runtime surface.
- PP-64 needs no new test file: `tests/live-electron-check.cjs` already
  exits 1 when any console error exists, so it is the console-clean
  assertion (0 errors on boot) once the geometry is fixed.

## Full suite result on the tip

`node tests/run-all.js` — **71/71 test files passed, ALL GREEN, exit 0**
(2026-12-05 ~18:55 IST, ~5.6 min; combined log
`tests/logs/run-all-2026-12-05T18-55-35-890Z.log`).
The first full run on this branch found 7 failures (pp09, pp12, pp13,
pp14, m2a, m2e, m2f); all 7 were fixed in `adbc105` (three were real
game bugs the migration exposed — the theme comparison resetting
`G.musicStep` every frame, the objective marker stranded on the
completed level's goal, the objective line not naming its goal — and
four were tests pinning the old flag-win); the second run is 71/71.
`node scripts/validate-levels.js` — all 12 level files + manifest OK.
`node tests/live-electron-check.cjs` — exit 0, `errorCount: 0` (PP-64).

## Not fixed / open items (for the coordinator)

1. **PP-47 repro check 3** — unpassable as written (see PP-47 above);
   needs its sanity line changed 51 → 0 at integration.
2. **PP-54 repro checks 1/3/4** — hardcode 75 fish; the game ships 99.
   Needs the repro test updated 75 → 99 at integration.
3. **PP-57 repro check 1** — 24-level campaign target; 12 levels exist.
   Blocked on campaign content (Worlds 7–8, Worlds 1–3 levels 2–3).
4. **PP-56/PP-58/PP-59/PP-60 repro tests** — out of scope for this
   worker (docs/CI/provenance). PP-56 additionally crashes now because
   it reads the removed `builtLevelsW4/W5` exports; its owner must
   migrate it to the generic API.
5. **PP-47 check 4 (proof evidence)** — left untouched per the decision
   in the brief: `tests/evidence/proof-w4.json` / `proof-w5.json` still
   contain the leaked `bestZone` values, so check 4 passes, but the
   evidence is now STALE (the game no longer produces those values) and
   must be regenerated at integration, with the check updated then.
6. **`proof-system1.cjs`** — the old W1–3 route prover expects a win at
   the W3 flag; stale by design under PP-53. Confirmed on the tip
   (2026-12-05, exit 1, `primary24=false seedsWon=0/3`); the only win
   paths left are the legitimate ones (final campaign level →
   `winGame()`; world completion → `winWorld()` — no residual flag-win
   exists). Needs a full-campaign-route successor; left unmodified.
7. **Owner-only items unchanged:** no real-Windows/MSIX/WACK run, no
   real Store purchase, no human playtest evidence, privacy policy not
   published — none of these are this worker's scope.
