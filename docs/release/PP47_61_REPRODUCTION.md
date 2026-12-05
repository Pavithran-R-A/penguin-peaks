# PP-47–PP-61 Reproduction — Penguin Peaks (brief PP-43–PP-57)

**Worker:** WS-PPREPRO · **Branch:** `ws-pprepro` · **Base:** `d310b59`
(mission branch `release/penguin-peaks-commercial-v1`; integrated World 5 tip,
suite 66/66 green) · **Date:** 2026-12-05

**Scope: REPRODUCTION ONLY — no fixes.** No game code, docs, or register
entries were changed. Deliverables: this report + 15 standalone repro tests
(`tests/test-ppNN-repro.js`, **not** wired into `tests/run-all.js`, so the
suite stays green). Every repro test FAILS on `d310b59` for the right reason
(except the controls inside them, which pass and bound the defect).

**Method:** code inspection at file:line + harness runs (`tests/harness.js`:
real inline game JS in a Node vm, seeded RNG, fixed 60 Hz steps) + direct
`src/saveStore.js` unit probes + file/JSON/CI/docs inspection. Teleport
pickups and direct-state setups are m2a/w4wire-style; input-driven
completions live in `tests/proof-w4.cjs` / `tests/proof-w5.cjs`.

## Verdict table

| Register | Brief | Finding (short) | Verdict | Repro test |
|---|---|---|---|---|
| PP-47 | PP-43 | W4/W5 fish assigned to legacy World 3 by z-coordinate | **CONFIRMED** | `test-pp47-repro.js` (3 fail) |
| PP-48 | PP-44 | W4 awards legacy 24-fish completionist achievements | **CONFIRMED** | `test-pp48-repro.js` (2 fail) |
| PP-49 | PP-45 | Invalid runs update `worldBest` (no guard in `winWorld`) | **CONFIRMED** | `test-pp49-repro.js` (2 fail, 1 control pass) |
| PP-50 | PP-46 | Invalid runs improve time-dependent medals | **CONFIRMED** | `test-pp50-repro.js` (3 fail, 1 control pass) |
| PP-51 | PP-47 | Restart / Play Again resets world challenge to W1 adventure | **CONFIRMED** | `test-pp51-repro.js` (2 fail) |
| PP-52 | PP-48 | SaveStore validates W1–3 records, not W4+ | **CONFIRMED** | `test-pp52-repro.js` (3 fail, 1 control pass) |
| PP-53 | PP-49 | Adventure victory terminates at World 3 | **CONFIRMED** | `test-pp53-repro.js` (1 fail, 1 control pass) |
| PP-54 | PP-50 | Collection totals hardcoded to 24 | **CONFIRMED** | `test-pp54-repro.js` (3 fail, 1 pass) |
| PP-55 | PP-51 | W4-specific progression functions must be generalized | **CONFIRMED** | `test-pp55-repro.js` (1 fail, 1 pass) |
| PP-56 | PP-52 | Profile startup cost of building all levels | **PARTIAL** | `test-pp56-repro.js` (2 fail) |
| PP-57 | PP-53 | Validate campaign manifest | **CONFIRMED** | `test-pp57-repro.js` (6 fail) |
| PP-58 | PP-54 | Regenerate build provenance from clean release commit | **CONFIRMED** | `test-pp58-repro.js` (4 fail) |
| PP-59 | PP-55 | Reconcile outdated release docs | **CONFIRMED** | `test-pp59-repro.js` (4 fail, 1 control pass) |
| PP-60 | PP-56 | Expand CI beyond harness tests | **CONFIRMED** | `test-pp60-repro.js` (4 fail, 2 pass) |
| PP-61 | PP-57 | Validate backup-save structure before overwriting `.bak` | **CONFIRMED** | `test-pp61-repro.js` (3 fail, 1 control pass) |

**Totals: 14 CONFIRMED, 1 PARTIAL (PP-56), 0 DISPROVEN as findings.**
Two brief sub-premises are disproven and recorded, not the findings:
(a) PP-59's premise "Latest GitHub CI is green" is false — no Actions run
has ever executed (billing block; see PP-59). (b) PP-56's implied remedy
(streaming/unloading) is NOT justified by measurement at 9 levels
(see PP-56). (c) PP-47's sub-question "does the W4 25-fish row exist in
the Collection panel?" — YES, it does (`app/index.html:2280-2293`, from
per-level records); the row exists but the `bestZone`-derived total above
it is still wrong.

## Per-finding detail

### PP-47 (brief PP-43) — W4/W5 fish assigned to legacy World 3 — CONFIRMED

- **Evidence:** `app/index.html:803` — `makeFish` tags every fish
  `zone:(z<=-79.5?3:(z<=-36.5?2:1))`. All 51 W4/W5 fish (z −120…−462)
  get zone 3. The pickup path `:3558-3564` increments
  `G.zoneFish[f.zone-1]` / `saveData.bestZone[f.zone-1]` off `f.zone`
  and never consults the authoritative `f.levelId`/`f.fishIndex` that
  `buildLevel` tags (`:1294-1295`). Live counts: fish by world
  8/8/8/25/26, but zone-3 fish = 59 (8 W3 + 25 W4 + 26 W5).
- **Committed proof evidence:** `tests/evidence/proof-w4.json`
  `bestZone: [8, 8, 25]`; `tests/evidence/proof-w5.json`
  `bestZone: [8, 8, 26, 8]` (the 4th slot is the prover's seeded
  `[8,8,8,8]`, never written by the game — an artifact, not a leak).
- **Repro:** `node tests/test-pp47-repro.js` →
  `world 4 fish zones are [3] (expected [4])`;
  `zoneFish[2] is 25 after W4-only collection (expected 0)`;
  `in-memory bestZone[2] is 51 (expected 8)` after W4+W5 collection.
  Note: `persist()` sanitizes the *written* copy (clamp 0..8), so the
  stored bytes show 8 while in-memory `bestZone[2]` reads 51 — the two
  disagree until reload.
- **Acceptance:** fish ownership derives from level/world metadata
  (`levelId`); collecting W4/W5 fish never moves `bestZone[2]`;
  `bestZone` in-memory and on-disk agree; proof evidence regenerated
  shows `[8,8,8]`.

### PP-48 (brief PP-44) — W4 awards legacy completionist achievements — CONFIRMED

- **Evidence:** `app/index.html:3563-3564` (fish pickup, mode-independent):
  `if(G.zoneFish[f.zone-1]>=8)unlockAch('ACH_WORLD_FEAST')`;
  `if(G.fish>=24)unlockAch('ACH_COMPLETIONIST')`. Achievements defined
  `:2209-2210` ("all 8 fish in a single world", "all 24 fish in a single
  run") describe the W1–3 adventure. Via PP-47, 8 W4 fish satisfy FEAST
  and 24 W4/W5 fish satisfy COMPLETIONIST. `proof-w4.json`'s save block
  shows both achievements true after a W4-only run.
- **Repro:** `node tests/test-pp48-repro.js` → fresh save, adventure mode,
  collect 8 W4 fish → `ACH_WORLD_FEAST unlocked`; collect all 25 →
  `ACH_COMPLETIONIST unlocked (G.fish=25, zero W1-3 fish)`.
- **Acceptance:** FEAST/COMPLETIONIST award only on genuine adventure
  (W1–3) fish; W4/W5 runs award only their scoped achievements
  (`ACH_BLIZZARD_RIDGE`, `ACH_RIDGE_SECRETS` pattern); existing
  wrongly-awarded achievements are handled (decision at fix time).

### PP-49 (brief PP-45) — Invalid runs update `worldBest` — CONFIRMED

- **Evidence:** `app/index.html:3115-3116` (`winWorld`):
  `if(!prev||G.time<prev.time)saveData.worldBest[w]={time:G.time,fish:wFish};`
  — no `runInvalid` check. Compare `winGame()` `:3141-3146` (PP-13):
  bestTime + `ACH_SPEEDY` sit inside `if(!G.runInvalid){...}`.
- **Repro:** `node tests/test-pp49-repro.js` → CONTROL passes (invalid
  adventure run leaves `bestTime` 100); invalid W4 run (5 s,
  `runInvalid=true`, prior `{time:100,fish:25}`) → `worldBest[4].time
  is 5`; same for World 1 (`worldBest[1].time is 5`).
- **Acceptance:** `winWorld()` records `worldBest` only when
  `!G.runInvalid` (win display unchanged); regression tests for W1/W4/W5.

### PP-50 (brief PP-46) — Invalid runs improve time-dependent medals — CONFIRMED

- **Evidence:** `src/saveStore.js` `recordLevelRun()` (`:2120-2136`,
  inlined `app/index.html:2120-2136`): `bestTime` IS gated
  (`if (run.valid && run.time > 0 && ...)`), but `bestFish` and `medal`
  are NOT (`if (run.fish > rec.bestFish)...`, rank comparison). Medals
  are time-dependent (`w4Medal`/`w5Medal`, `:1651-1671`: gold needs all
  fish AND the gold par), so a stalled clock earns a gold medal whose
  time is (correctly) never recorded. `completeW4Level`/`completeW5Level`
  (`:1685`/`:1707`) pass `valid:!G.runInvalid` — the flag arrives, it is
  just ignored for fish/medal.
- **Repro:** `node tests/test-pp50-repro.js` → CONTROL passes (invalid run
  leaves `bestTime` 100); invalid run (fish 8, time 1 s, gold) →
  `bestFish became 8`, `medal became gold`; game path (W4 L1,
  `runInvalid=true`, 5 s < gold par 20 s) → `stored medal=gold
  (bestTime 0)` — medal improved, time correctly unrecorded.
- **Acceptance:** when `run.valid` is false, `bestFish`/`medal`/`secrets`
  do not improve either; `bestTime` protection stays; game-path test
  for W4 + W5.

### PP-51 (brief PP-47) — Restart / Play Again resets to W1 adventure — CONFIRMED

- **Evidence:** `app/index.html:3187` (`resetGame`):
  `G.mode='adventure'; G.world=1;` (also `G.levelId='world1-level1'`,
  `:3196`) — unconditional. Both pause-screen Restart (`:2950`) and
  win-screen Play Again (`:2951`) call `resetGame(true)`; R routes there.
- **Repro:** `node tests/test-pp51-repro.js` → `startGameAtWorld(4)` then
  `resetGame(true)` → `mode after resetGame is adventure (expected
  world)`, `world ... is 1 (expected 4)`; same after winning W5 then
  Play Again (`mode ... adventure`, `world ... 1 (expected 5)`).
- **Acceptance:** Restart / Play Again re-starts the CURRENT mode+world
  (same world challenge); only an explicit menu action switches mode.

### PP-52 (brief PP-48) — SaveStore validates W1–3 records, not W4+ — CONFIRMED

- **Evidence:** `src/saveStore.js` `sanitize()` and `migrate()` loop
  `for (var w = 1; w <= 3; w++)` over `worldBest` — entries for worlds
  4..8 pass through untouched (no type/time/fish check). `worldBest[4]`
  legitimately holds fish ≤ 25, `[5]` ≤ 26 (`winWorld` `:3111-3114`),
  so a "clamp to 8" fix would corrupt them — validation must be
  per-world. Related gap, same function: `levels` records ARE validated
  generically (bestFish 0..99, medal allowlist) but with NO existence
  check — orphan ids are kept (same class PP-44 fixed for migration).
- **Repro:** `node tests/test-pp52-repro.js` → CONTROL passes (W1 corrupt
  entry clamped/reset); `worldBest[4] survived sanitize unvalidated:
  {"time":-3,"fish":999}`; `load()` returns `worldBest[4].fish=999`,
  `worldBest[5].time=-5`; orphan `world9-level9` / `world1-level3`
  records kept verbatim.
- **Acceptance:** `sanitize()`+`migrate()` validate `worldBest[1..8]`
  with per-world fish caps (8/8/8/25/26, future worlds from level
  data); malformed entries reset to null; unknown level ids dropped/flagged.

### PP-53 (brief PP-49) — Adventure victory terminates at World 3 — CONFIRMED

- **Evidence:** `app/index.html:3626-3631` (step, goal — adventure only):
  `if(G.mode==='adventure' && near flagPos (0,5.2,-117) && G.fish>=20)
  winGame();`. The flag IS the W3 goal (`LEVELS[2].goal`). W4/W5 lie
  north of the flag (z −120…−462) and are world-select challenges only;
  nothing in the adventure path requires, chains to, or mentions them.
  `winGame()` (`:3132`) ends the campaign. Worlds 6–8 have no levels.
- **Repro:** `node tests/test-pp53-repro.js` → adventure, `G.fish=20`,
  zero W4/W5 fish, place at flag → `adventure run WON at the World 3
  flag (state=won, wins=1)`; control passes (flagPos is (0,5.2,−117),
  all 51 W4/W5 fish north of it).
- **Acceptance:** adventure victory requires the complete intended
  campaign, OR the campaign scope is formally revised and the win
  screen/copy says the adventure ends at World 3 (decision at fix time).

### PP-54 (brief PP-50) — Collection totals hardcoded to 24 — CONFIRMED

- **Evidence:** `app/index.html:2202` `totalBest()` =
  `Math.min(24, bestZone[0]+bestZone[1]+bestZone[2])`; `:2203`
  `collPct()` divides by 24; HUD `:101` `Collection 0/24`, `:143`
  "24 fish hidden across the three worlds", `:1752`/`:2294`/`:3075`/
  `:3100` all render `totalBest()+'/24'`; `GOLD_FISH=24` / `ACH_COMPLETIONIST`
  "all 24 fish" (`:3082`/`:2210`). Game ships 75 fish (8/8/8/25/26).
  W4/W5 already have their own panel rows (x/25, x/26, `:2280-2293`),
  so the `/24` total contradicts its own panel.
- **Repro:** `node tests/test-pp54-repro.js` → 75-fish count passes;
  collect exactly the 24 legacy fish → `collPct() is 100% after 24/75
  fish (expected 32%)`; collect all 75 → `totalBest() is 24 (capped
  at 24)`; HUD reads `Collection 1/24 · 4%`.
- **Acceptance:** totals derive from authoritative level data (sum of
  fish across levels/manifest); HUD, pause, win screen, collection
  panel and achievements all agree on the same total.

### PP-55 (brief PP-51) — W4-specific progression functions — CONFIRMED (inventory)

- **Evidence (inventory, all `app/index.html`):** WS-W5 copied the W4
  pattern verbatim instead of generalizing it. Occurrence counts
  (measured by `test-pp55-repro.js`):
  `LEVELS_W4/W5` 34 · `BUILT_LEVELS_W4/W5` 9 · `w4LevelById/w5LevelById`
  18 · `completeW4Level/completeW5Level` 7 · `w4Medal/w5Medal` 8 ·
  `w4Theme/w5Theme` 6 · `G.world===4/5` / `w===4/5` branches 26 ·
  hardcoded W4/W5 level-id lists 44 · `TEACH_W4_*/W5_*` 20 ·
  `_w4ToastShown/_w5ToastShown` 11.
  Key sites: `levelById` `:1630` (generic — the model),
  `w4LevelById` `:1634`, `w5LevelById` `:1639`, `w5Theme` `:1643`,
  `w5Medal` `:1651`, `w4Theme` `:1657`, `w4Medal` `:1665`,
  `completeW4Level` `:1678`, `completeW5Level` `:1700`,
  `objectiveTarget` `:1626`, `updateHUD` `:1738`, `winWorld`
  `:3111-3114` (hardcoded wFish sums + `wTotal` 25/26),
  `renderPanels` `:2268-2293` (per-world rows + `[8,8,9]`/`[8,9,9]`),
  `startGameAtWorld` `:3042-3060` (`n===4`/`n===5` blocks),
  step goal-chaining `:3663-3674`, adventure theme bands `:3686-3687`.
  No W6 copies exist yet (control passes) — but W6 is being built now
  on this pattern, per the task brief.
- **Repro:** `node tests/test-pp55-repro.js` → `per-world progression
  copies still present (10/10)`.
- **Acceptance (fix time, NOT this worker):** one `LEVELS` registry +
  generic `completeLevel(id)` / `medalFor(level)` / `themeFor(level)`;
  `winWorld()`/`renderPanels()`/`startGameAtWorld()` compute from
  level data; no new per-world function for W6–W8. This worker did
  NOT attempt the generalization, per scope.

### PP-56 (brief PP-52) — Profile startup level-construction cost — PARTIAL

- **Evidence:** `app/index.html:1460-1474` builds ALL 9 levels at load
  (`BUILT_LEVELS`/`BUILT_LEVELS_W4`/`BUILT_LEVELS_W5` =
  `LEVELS*.map(lv => buildLevel(normalizeLevel(lv), LEVEL_BUILDERS))`)
  before any world is entered; no lazy/streamed loading, no unload path,
  and no prior profiling exists (`PERFORMANCE_REPORT.md` contains no
  startup-construction measurement).
- **Measurement (this Linux VM, Node harness — NOT device/browser timing):**
  `loadGame()` wall time over 5 runs: 84, 108, 109, 202, 397 ms —
  **median 109 ms** (includes vm parse of the 3921-line inline script +
  THREE stub; the `buildLevel` share is a subset). Entities built at
  startup: 9 levels, 78 platforms, 75 fishes, 15 enemies, 10 hazards,
  14 checkpoints, 12 wind zones. Heap after load: 22 MB (first-load
  run measured 11 MB in a separate probe — heap varies by run).
- **Verdict rationale:** the *fact* (all levels built at startup, no
  profile on record) is confirmed, but the *remedy* (streaming/unloading)
  is NOT justified by the measurement at 9 levels — 109 ms / 22 MB is
  trivial. The risk is at the 24-level target (~3× entities), where the
  same pattern builds ~200 fish up front. Hence PARTIAL, not CONFIRMED.
- **Repro:** `node tests/test-pp56-repro.js` → `9 levels are built at
  startup ... before any world is entered`; `PERFORMANCE_REPORT.md has
  no measured startup-construction profile`.
- **Acceptance:** a recorded startup profile (time + memory + counts) in
  `PERFORMANCE_REPORT.md`; streaming/unloading ONLY if the 24-level
  projection exceeds budget.

### PP-57 (brief PP-53) — Validate campaign manifest — CONFIRMED

- **Evidence:** `src/levels/manifest.json` lists 5 worlds / 9 levels and
  nothing else; the game NEVER reads it at runtime (M4_QUALIFICATION §2:
  "manifest NOT read at runtime"; no `manifest.json` reference in
  `app/index.html`). `scripts/validate-levels.js:25` explicitly excludes
  `manifest.json` from validation. Findings:
  (a) schema drift — W5 files carry `level`/`prev`/`next`/`unlocks`;
  W1–4 files carry NONE of them (no level number, no chaining, no
  unlocks); the manifest is the only ordering and it is unread by the
  game, which hardcodes `LEVELS`/`LEVELS_W4`/`LEVELS_W5` order
  (`:1338-1354`) and chains by array index (`completeW4Level` `:1688-1690`);
  (b) identifier mismatch — manifest lists FILENAMES
  (`world1-level1-sunset-shallows.json`) while level ids are
  `world1-level1` (two naming schemes, no stated mapping);
  (c) completeness — 9 levels vs the 24-level target; worlds 6–8 absent;
  W1–3 have 1 level each vs 3 each in W4/W5;
  (d) unlock relationships — only W5 declares `unlocks` (L1 unlocks 2,
  L2 unlocks 3 — meaning unstated); W4 has none; the game unlocks W4/W5
  via hardcoded `winWorld()` branches (`:3117-3118`), not manifest data.
- **Repro:** `node tests/test-pp57-repro.js` → all 6 checks fail
  (9 ≠ 24 levels; 6 files missing chaining fields; no prev/next chain
  on W1–4; game never references manifest.json; all 9 filenames differ
  from contained ids; validator excludes manifest.json).
- **Acceptance:** one manifest the game actually reads (or a documented
  decision it stays metadata); uniform `prev`/`next`/`level`/`unlocks`
  on every level; filename↔id mapping stated and checked; unlock chain
  validated end-to-end; 24-level target tracked (9/24 now).

### PP-58 (brief PP-54) — Build provenance from clean release commit — CONFIRMED

- **Evidence:** committed `build-info.json` (`git show HEAD:build-info.json`)
  reads `gitSha c13324a5806e3108921c80db43119b9e1303d8e0`,
  `gitBranch ws-w4`, `gitClean false`, `builtAt 2026-12-04T20:14:16.812Z`.
  `c13324a` is an ancestor of `d310b59`, **28 commits behind HEAD**;
  `ws-w4` is not the current branch. The generator is correct —
  `scripts/build-info.js` records `rev-parse HEAD` + branch + clean +
  timestamp — but it only runs via `npm run build:info` / `pack:win32`
  or as a SIDE EFFECT of `tests/test-m2g-save.js:53-61` (regenerates on
  every suite run, dirtying the tree — DEFECT_REGISTER PP-34 caveat
  calls this "by design"). Nothing regenerates it at commit time, so
  the tracked file lags HEAD after every commit by construction. A
  packaged build from this tree without a fresh `build:info` run would
  ship `c13324a` provenance.
- **Repro:** `node tests/test-pp58-repro.js` → all 4 checks fail
  (SHA mismatch, branch mismatch, `gitClean false`, 28 commits behind).
- **Acceptance:** provenance regenerated from the exact clean release
  commit at packaging time; the committed snapshot is either regenerated
  on release commits or documented as intentionally stale / removed
  from the tracked tree.

### PP-59 (brief PP-55) — Outdated release documentation — CONFIRMED

- **Evidence (base `d310b59`, suite 66/66, 5 worlds / 9 levels / 75 fish):**
  `docs/release/RELEASE_VERIFICATION.md` header still says "Base commit:
  `07b7662`" and its suite row expects "57/57 test files passed"
  (verified at `01811af`); `docs/release/RELEASE_CHECKLIST.md:27` still
  cites "57/57 green at `01811af`", `:44` still says "24 fish, 3 worlds";
  `package.json` description still says "reaches the flag across three
  levels of floating islands" / "collects 20 fish";
  `docs/release/M4_QUALIFICATION.md` §2 still says the manifest "orders
  6 levels" and §5 counts "47 platforms / 49 fish / 8 checkpoints"
  (now 78/75/14). WS-M3REVAL's currency pass fixed PP-37/38/39 staleness
  at `01811af`; these items went stale AFTER it, at the M4QUAL
  integration + W5 landing.
- **Brief-premise correction (DISPROVEN sub-premise):** the brief says
  "Latest GitHub CI is green". That is FALSE and no doc may repeat it:
  no Actions run has ever executed (billing block — DEFECT_REGISTER
  PP-38, M3_REVALIDATION §PP-38, `.github/workflows/ci.yml` header).
  The docs are honest about this (RELEASE_VERIFICATION PP-38 row notes
  BLOCKED; "CI green on the release commit" appears only as a gate
  name/aspiration, e.g. M3_REVALIDATION.md:195 "the gate (CI green on
  the release commit) cannot pass until the allowance returns"). The
  control in the repro test asserts the honest statement survives and
  no present-tense "CI is green" claim exists.
- **Repro:** `node tests/test-pp59-repro.js` → 4 fail, control passes.
- **Acceptance:** verification + checklist + package description +
  M4_QUALIFICATION counts re-based to `d310b59` / 66-66 / 9 levels /
  75 fish, with CI BLOCKED status stated, never "green".

### PP-60 (brief PP-56) — Expand CI beyond harness tests — CONFIRMED

- **Evidence:** `.github/workflows/ci.yml` (single job `test`,
  ubuntu-latest) covers exactly: checkout, setup-node 20, `npm ci`,
  `validate-levels.js`, `run-all.js`, `run-arch.js`. Missing against
  the brief's list: security checks (no `npm audit` — RELEASE_VERIFICATION
  §4 records "`npm audit` clean — NOT VERIFIED — never ran (PP-37)");
  production build (no `build:info` / `pack:win32` / electron-packager —
  test-pp34 only asserts `pack:win32` *would* run `build:info`); packaging
  verification (no asar/dist/fuses step); application smoke test (no
  Electron launch — provers are on-demand only, TEST_MATRIX.md:297).
  Dependency installation IS covered (`npm ci` — PP-45, fixed).
  Billing block (context, not a code defect): the workflow header +
  DEFECT_REGISTER PP-38 record the Actions allowance is exhausted, so
  NO run has ever executed — even the covered steps have only ever run
  locally (verified-local step).
- **Repro:** `node tests/test-pp60-repro.js` → 4 fail (audit, build,
  packaging, smoke), 2 pass (`npm ci` present; billing-block note present).
- **Acceptance:** `ci.yml` gains audit + build/pack + smoke steps (or a
  documented reason each is out of scope), each verified locally first;
  billing-block status stays stated, never presented as green.

### PP-61 (brief PP-57) — Validate backup-save structure — CONFIRMED

- **Evidence:** `src/saveStore.js` `SaveStore.save()`: the previous
  primary is copied to `BACKUP_KEY` when it merely PARSES:
  `var prevParsed = JSON.parse(previous); if (prevParsed && typeof
  prevParsed === 'object') { storage.setItem(BACKUP_KEY, previous); }`.
  `typeof [] === 'object'`, so a parseable ARRAY qualifies as a "good"
  backup; a malformed OBJECT (`{"nonsense":true}`, no schemaVersion, no
  fields) qualifies too — no schemaVersion check, no field check, no
  `sanitize()` on the previous value. The recovery side is stricter:
  `_recover()` rejects Array backups (`!Array.isArray(parsed)`) — so
  the save path can install a backup the load path will itself refuse,
  destroying the last known good copy. A corrupt primary is the exact
  moment the backup matters most, and that is when `save()` is most
  likely to overwrite it (every `persist()` after a corruption event).
- **Repro:** `node tests/test-pp61-repro.js` → array primary `'[]'` →
  backup overwritten with `'[]'`; malformed object →
  backup overwritten with `'{"nonsense":true}'`; future-schema primary
  (v99) → backup overwritten; CONTROL passes (`_recover()` refuses an
  array backup → status `corrupt`).
- **Acceptance:** `save()` copies the previous primary to `.bak` ONLY
  after it validates as a v3-shaped save (object, non-array, numeric
  schemaVersion ≤ 3, required fields sane — reuse `sanitize()` /
  load-shape validation); otherwise the good backup is left untouched.

## Files delivered (this commit, `ws-pprepro`)

- `docs/release/PP47_61_REPRODUCTION.md` (this file)
- `tests/test-pp47-repro.js` … `tests/test-pp61-repro.js` (15 files,
  standalone, NOT wired into `tests/run-all.js`)

## Suite status

`node tests/run-all.js` re-run at the end: **66/66 green** (repro tests
unwired, so the suite is unaffected). `build-info.json` restored to HEAD
after the run (the m2g test regenerates it as a side effect).

## Notes for the fix workstream

- PP-47/PP-48/PP-54 share one root cause (zone classification + the
  `/24` constants); fix them together or the achievements/total will
  disagree again.
- PP-49/PP-50 share one root cause (`valid` ignored outside `bestTime`);
  fix them together.
- PP-52's per-world fish caps (8/8/8/25/26) must come from level data,
  not a new hardcoded table, or PP-55's generalization is undone.
- PP-55: do NOT generalize in the fix pass for PP-47–PP-54 without a
  separate plan — the surface is 10 duplicated functions + 26 world
  branches + 44 hardcoded id references; W6 is being built on the
  same pattern in parallel, so coordinate with that workstream.
- PP-58/PP-59/PP-60: the brief's "CI is green" premise is wrong; do
  not "fix" docs or CI toward that claim. CI stays BLOCKED (billing)
  until the allowance returns.
