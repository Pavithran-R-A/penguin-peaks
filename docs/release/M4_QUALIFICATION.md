# Penguin Peaks — M4 Qualification (WS-M4QUAL)

**Branch:** `ws-m4qual` · **Base:** `01811af` (mission branch
`release/penguin-peaks-commercial-v1`, remote tip `913e98e` — reconciled
58/58 files, content-identical) · **Date:** 2026-12-05
**Scope:** mission brief §7 — confirm the M4 migration is complete in the
ACTUAL shipping application, not just in unit tests.

**Currency note (WS-PPFIX-DOCS, 2026-12-05, PP-59):** this doc records
the WS-M4QUAL workstream at base `01811af` (6 levels, 49 fish). The
campaign has since grown to 6 worlds / 12 levels / 99 fish at `96c4bb7`
(W5 + W6 landed). Counts that describe the *current* campaign are
updated below to `96c4bb7`; passages that record what WS-M4QUAL
observed on its own tip keep their original numbers and are labelled
with the tip. The inline game file is now 4,401 lines (was 3,526 at
`01811af`). **CI status (WS-FIX6 update, 2026-12-07, PP-137):**
GitHub Actions run 47818765855 HAS executed (regression +
architecture + Windows packaging passed); overall CI fails on the
security audit (extract-zip CVEs, PP-130), not on billing. At
`01811af` no run had executed (allowance exhausted, PP-38).

**Headline:** the four adopted modules (level format, level loader,
input, save) ARE integrated into the production app and proven in the
harness and in the real Linux-VM Electron app (category (c)) — but
integration is by **verbatim inlining** into `app/index.html`, not by
external file loading, and the migration plan's Steps 5–13 (lifecycle,
fixed-step, movement/physics, enemies/collectibles, audio, renderer,
instrumentation boundary, monolith deletion) are NOT done.

**Verification terminology:** categories per `VERIFICATION_TERMINOLOGY.md`.
In this doc *harness* is regression evidence (real game code in the
Node VM harness — the same mechanism as a deterministic gameplay proof
(category (a)), but these are unit/regression tests, not completion
proofs); *live Electron* means the real Electron app on this Linux VM,
driven over CDP — **real application input-driven completion/testing
(category (c))**, never packaged Windows execution (category (d));
*direct-state setup* is not completion evidence in any category.
The game still ships as one 4,401-line inline file (3,526 at `01811af`;
grown by the W5/W6 landings). That is the honest
shape of M4: Steps 0–4 complete and qualified here; Steps 5–13 remain.

**Suite on this workstream's tip:** `node tests/run-all.js` — 63/63 test
files passed, exit 0 (baseline 57/57 at `01811af`, also re-run here;
+ pp37/38/39 wired in, + m4q1/m4q2/m4q3 new). Combined log:
`tests/logs/run-all-2026-12-05T11-58-22-837Z.log` (286 `PASS` lines,
0 `FAIL` lines, ~387 s wall time). The baseline log is
`tests/logs/run-all-2026-12-05T11-43-26-740Z.log`.
`node tests/run-arch.js` — all 8 arch files green (was 3 files; fixed
here, RC-11).

**Evidence in this doc is labelled as it was obtained:**
- *harness* = the real inline game JS from `app/index.html` executed
  in Node `vm` with stubbed THREE/DOM/audio/storage (no real rendering).
- *live Electron* = the real Electron app under Xvfb on this Linux VM
  (`PP_SOFTWARE_RENDERING=1`, isolated profile), driven over CDP —
  category (c). Linux-VM evidence is NOT Windows/hardware proof
  (category (d)).
- *direct-state setup* = a test sets `G.pos` / `G.levelFish` and lets
  the real `step()` run; it is NOT input-driven play and NOT completion
  evidence in any category. Deterministic gameplay proofs (category (a))
  live in `tests/proof-w4.cjs` (not wired — see §9).

## 1. Per-area verdicts (brief §7, 12 areas)

| # | Area | Verdict | Evidence (short form; details below) |
|---|------|---------|--------------------------------------|
| 1 | Level format + validation | **PASS** | `src/levelFormat.js` inlined verbatim `app/index.html:678-960`; arch1 15 checks; arch4 cross-check JSON == former hard-coded world; all 12 JSON files parse with 0 errors (m4q2 manifest check; was 6 files at `01811af`). |
| 2 | Level manifest + loading | **PASS with note** | `src/levels/manifest.json` orders 12 levels (6 at `01811af`); game loads them via inlined `buildLevel` (`:1006`, `:1242`, `:1248`) — NOT by reading the manifest or the JSON files at runtime (see §2). arch8 loader diff: stub-built summaries == harness-loaded game arrays per level, W1–W4. Built-entity counts at `96c4bb7` (harness, regression evidence): 109 platforms / 99 fish / 20 checkpoints / 21 enemies; the real-application (category (c)) counts recorded at `01811af` are superseded — see §5 currency note. Secret ledge + Heart markers present (§5). |
| 3 | Input abstraction | **PASS** | `src/input.js` inlined verbatim `:2140-2341`; `recomputeKeys()` (`:1372`) is a thin adapter copying `InputState` into the legacy `keys` shape — not a second implementation. arch2 (module) + arch6 (live adoption) green; PP-03/07/15/16/17/21 wired tests green. |
| 4 | Game state machine | **GAP** | No extracted lifecycle module (plan Step 5 not done). Transitions live inline in `G.state` + `startGame`/`startGameAtWorld`/`pauseGame`/`resumeGame`/`winGame`/`winWorld`/`gameOver`/`resetGame` (`:2691-2900`). Behaviour is tested (PP-14, PP-20, m4q1 pause/resume + restart), but there is no single `transitionTo()` with an allowed-transition table. |
| 5 | Player physics | **GAP** | `step(dt)` still inline (`:2945`); constants preserved (`SPEED=7.2`, `GRAV=26`, `JUMP=10.5`, `FIXED_DT=1/60`). Steps 6–8 (fixed-step, movement, physics modules) not done. Covered by M2a/M2b + PP-02/13/19/36 tests; no physics change was made by this workstream. |
| 6 | World lifecycle | **PASS** | `startGameAtWorld(1–6)` (was 1–4 at `01811af`; guard extended with the W5/W6 landings, `app/index.html:3398`) + `completeW4Level()` (`:1431`) + `winWorld()` chain 4-1→4-2→4-3; re-verified on this tree (m4q1: successive starts, chain + restart; w4wire; real-application (category (c)) chaining L1→L2 in §5). PP-43 guard added (invalid world rejected). |
| 7 | SaveStore | **PASS** | `src/saveStore.js` inlined verbatim `:1501-1875`; `loadSave()` (`:1893`) delegates fully. v1→v3 / v2→v3 / corrupt / backup-recovery / future-schema all proven in the harness-loaded real game code (arch7) AND in the real Electron app (category (c), §5). PP-44 fixed (migration seeded orphaned level ids). |
| 8 | Progression + achievements | **PASS with note** | Per-level records (`recordLevelRun`, `:1848` in store) + `worldBest` + `bestZone` coexist; W4 records persist across reload (m4q3; real Electron app, category (c), §5). Note: two truths remain — `bestZone`/`totalBest()` (adventure /24) is still the HUD/collection source for W1–3, while W4 is shown as a separate /25 row (deliberate, `renderPanels` `:1988-2006`). The positional fish-zone derivation (§3) is the remaining legacy piece. |
| 9 | Rendering | **GAP** | Scene setup, camera, overlays still inline; the harness stubs THREE, so rendering is untested by the suite (ARCHITECTURE.md risk 3). Rendered Electron screenshots (category (b)) confirm the game renders (start screen + W4, `/tmp/m4qual-live/m4qual-*.png` — probe output, not committed). No rendering change made here. |
| 10 | Audio | **GAP** | WebAudio synth (`tone()`/wind/music) still inline; no mixer module (plan Step 10 not done). Mute behaviour is tested (PP-18, m2e). Audio was NOT evaluated by ear (no human/owner check). |
| 11 | UI + accessibility | **PASS with open items** | Panels, level select, settings, controller nav (PP-22), rebinding (PP-16/17) all wired-tested. Open, already-registered: PP-40 screen-reader announcements (live check owed), PP-42 live slider drag (harness cannot model detachment). |
| 12 | Test instrumentation | **PASS** | `window.__game` is exposed ONLY when `window.__PP_TEST_BUILD__===true` (`app/index.html:3528`); verified in the real Electron app (category (c)): production Electron boot has `__game === undefined`, canvas present, zero page errors (§5). Harness sets the flag by default; `live-electron-check.cjs` injects it. |

## 2. How the production app actually consumes the modules (the key finding)

The brief asked to "confirm no embedded level copy is used at runtime".
The honest answer is the opposite of the literal wording — and it is
deliberate, documented, and test-enforced:

- The game is still a single file. `src/levelFormat.js`,
  `src/levelLoader.js`, `src/input.js`, `src/saveStore.js` and the twelve
  `src/levels/*.json` files (six at `01811af`) are **inlined verbatim** into
  `app/index.html` between `BEGIN`/`END` markers (levelFormat
  `:678-960`, levelLoader `:961-1113`, level JSON as `LEVEL_WORLD1`,
  `LEVEL_WORLD2`, `LEVEL_WORLD3`, `LEVEL_WORLD4_1..3` at `:1115-1131`,
  saveStore `:1501-1875`, input `:2140-2341`). No `<script src>`, no
  `fetch()` — a module import cannot work from both `app/index.html`
  (Electron) and the root web-demo copy.
- The inlining is **sync-enforced, not build-enforced**:
  `tests/test-arch-inline-sync.js` (arch5) fails if any inline block
  drifts from its `src/` file byte-for-byte. It is green on this tip.
- At load, `BUILT_LEVELS` (`:1242`) and `BUILT_LEVELS_W4` (`:1248`)
  are built by the inlined `buildLevel(normalizeLevel(lv),
  LEVEL_BUILDERS)` — the canonical loader over the canonical data.
  The old hard-coded `addPlatform`/`fishSpots`/`makeCrab`/`addSpikes`
  call blocks are GONE (only explanatory comments remain, e.g. `:528`,
  `:665`); the six decorative mini-islets stay hard-coded as pure
  scenery with no format-v1 decor type (documented in the W1 notes).
- `src/levels/manifest.json` is **not read by the game at runtime**.
  Level order in the app is the hardcoded `LEVELS` / `LEVELS_W4`
  arrays (`:1132`, `:1138`). The manifest is ordering metadata for
  authors/tools; m4q2 asserts every file it lists exists and parses.
  If a level is added to one and not the other, nothing fails loudly —
  a known weak seam, recorded here, not a defect (no divergence today).
- `main.js` loads `app/index.html` (`main.js:115`); the browser path
  loads root `index.html`, which is a byte-identical copy
  (sha256 `e01fada020742c61838dd19371fc092b0c98041a9243a978260c7ffd47b9f361`
  on this tip, verified after `npm run sync:web`). Both files reference
  their own copy of `assets/three.min.js` relatively, so the copy needs
  no path rewriting (PP-09).

**Implication for RC-02:** production integration of the *adopted*
modules is proven (loader diff + real-application (category (c))
Electron markers + inline sync). Full modularisation (Steps 5–13,
incl. deleting the monolith) is NOT done, so RC-02 is PARTIAL, not
VERIFIED FIXED.

## 3. Duplicate / conflicting legacy implementations

| Location | What it is | Live or dead | Disposition |
|---|---|---|---|
| `app/index.html:661` `zone:(z<=-79.5?3:(z<=-36.5?2:1))` in `makeFish` | Positional fish-zone derivation (pre-M4). Drives `G.zoneFish`, `bestZone`, `winWorld` for W1–3 and `ACH_WORLD_FEAST`. | **Live** | **GAP, recorded** — ARCHITECTURE.md Step 9 (move zone ownership into level data) not done. W4 already bypasses it via per-level `levelId`/`levelFish`. No fix attempted here: changing W1–3 win accounting is out of this workstream's scope; the dual truth (zone vs level records) is consistent today (see §1 area 8). |
| `app/index.html:1372` `recomputeKeys()` + `keys` object | Adapter copying `InputState` into the legacy `keys` shape; event handlers still call it (`:2452-2612`). | **Live adapter** | **Not a duplicate** — one source (`InputState`), one derived view. Kept deliberately for the `keys` shape the physics reads. |
| `app/index.html:1933` `totalBest()` / `collPct()` on `bestZone[3]` | Adventure-only /24 collection total; W4 fish excluded. | **Live** | **Not a defect** — deliberate (collection panel shows W4 as a separate /25 row with per-level medals/times, `:1993-2006`). Recorded so the two totals are not confused. |
| `app/index.html:1401` `levelById()` vs `:1407` `w4LevelById()` | Overlapping lookups (the latter is a subset of the former). | **Live** | **Trivial, left as-is** — `w4LevelById` is the W4-only fast path used by the chaining code; unifying them is churn with no behaviour change. |
| Old save v2 inline clamping / old `loadSave` | Replaced by `SaveStore` (`:1893` delegates; inline clamping removed). | **Dead (removed)** | Verified gone: no second clamping path found by grep. |
| Old hard-coded level construction | Replaced by `buildLevel` (`:1242`, `:1248`). | **Dead (removed)** | Verified gone: no `addPlatform` calls outside builder definitions + loader. |
| Old input handling bypassing `src/input.js` | All sources (keyboard/touch/gamepad) feed `InputState` (`:2481-2565`); no parallel key-state tracking remains. | **Dead (removed)** | Verified by grep: `activeCodes`/`touchHeld`/`gamepadHeld` survive only as `__game._input` debug aliases over the same `InputState` instance. |
| `window.__game` (`:3528`) | Test-build-only instrumentation (Step 12 not fully done — no separate instrumentation module). | **Live, gated** | **PASS** — production loads expose nothing (verified in the real Electron app, category (c), §5). The Step-12 replacement module is still future work. |
| `src/levels/*.json` vs inlined copies | Same data in two places. | **Live, sync-enforced** | See §2 — arch5 byte-identity check. Not a conflicting duplicate (one is the source of truth, the other a verified copy). |

No other duplicate module copies were found (`grep` for second
`SaveStore`/`InputState`/`parseLevel`/`buildLevel` definitions: one
each, plus the inlined copies).

## 4. Desktop + browser parity

| Aspect | Electron (`main.js` → `app/index.html`) | Browser (root `index.html`) | Divergence |
|---|---|---|---|
| Game file | `app/index.html` | byte-identical copy | None (sha256 verified, §2). |
| Three.js | `app/assets/three.min.js` (local) | `assets/three.min.js` (local) | None (same bytes, PP-09). |
| Save storage | `localStorage` in the Electron profile (`userData`) | `localStorage` in the browser profile | Same API, different profile location — saves do NOT roam between the two. No cloud sync (by design). |
| Input | Keyboard + gamepad + touch buttons (same code) | Same code; touch buttons shown only on coarse pointers | None in code; physical gamepad/touch need hardware checks (owner). |
| Audio | WebAudio in the renderer | Same | None in code; output by ear unverified (owner). |
| CSP | Meta tag only (see §7) | Same meta tag | None — and no per-runtime tightening either. |
| Navigation/windows | `setWindowOpenHandler` deny, `will-navigate` prevented, all permissions denied (`main.js:108-111`) | N/A (no shell) | Electron-only hardening; correct as-is. |
| Debug hook | Absent unless `__PP_TEST_BUILD__` is injected | Absent unless the flag is set | None. |

## 5. Real-application evidence, category (c) (Linux VM Electron, Xvfb, software rendering)

This section is category (c) — the real Electron app on this Linux VM,
driven over CDP. It is NOT packaged Windows execution (category (d)).

Probe: `/tmp/m4qual-live.cjs` (one-off, not committed) + `/tmp/m4qual-heart.cjs`.
Electron 45.6.1, `PP_SOFTWARE_RENDERING=1`, isolated profile
`/tmp/pp-electron-profile-m4qual`, 1280x720. Observed:

**Currency note (WS-PPFIX-DOCS, 2026-12-05, PP-59):** this probe ran at
`01811af`, when the campaign was 6 levels (W1–3 + W4). The entity
counts it recorded are superseded, not re-measured in the real app:
at `96c4bb7` the harness-built game holds **109 platforms, 99 fish,
20 checkpoints, 21 enemies, 10 hazards, 12 wind zones** (measured
2026-12-05 in the Node harness — regression evidence, not a new
real-application (category (c)) probe). No new category (c) entity
count has been measured at `96c4bb7`. The per-level observations
below that still hold at `96c4bb7` are W1 (5 platforms / 8 fish) and
W4L1 (`world4-level1`, 8 fish) — both unchanged level data.

- **Production boot (no test flag):** `window.__game === undefined`,
  `__PP_TEST_BUILD__` unset, `<canvas>` present, start screen visible,
  **zero page errors** (no exceptions, no console errors, no log errors).
- **Levels from JSON** (test flag injected, then inspected): 6 built
  levels at that tip (3 W1–3 + 3 W4); W1 5 platforms / 8 fish;
  W4L1 id `world4-level1`, 8 fish.
  JSON-only markers present in the real app (category (c)):
  - W4L1 secret-ledge platform at `(-12, 8.5, -163)` — exists only in
    `src/levels/world4-level1-crystal-entry.json`.
  - Crystal Heart: decor at `(-3, 10.2, -272)` with the gold emissive
    material (`0xff9a1f`) — the scale-2.0 crystal from
    `src/levels/world4-level3-heart-of-the-crystal.json`.
  - Flag still at the W3 goal `(0, 5.2, -117)` — W4 did not move it.
- **v2→v3 migration in the real app:** seeded a v2 save
  (`bestZone [8,6,0]`, `lifetimeFish 42`, `wins 1`, `unlockedWorld 3`)
  in `localStorage`, reloaded: `schemaVersion 3`, bestZone preserved,
  `saveError false`. (The probe checked `levels['world1-level1']`
  before the PP-44 fix and saw `null` — that observation IS what
  exposed PP-44; after the fix the harness tests assert the seeded
  records on the real ids.)
- **W4 record + chaining in the real app:** seeded an unlocked v3 save,
  started World 4, completed L1 by direct-state setup (7 fish, stood
  on the goal — setup, not input-driven play): chained to
  `world4-level2`, record `{bestFish 7, medal silver, completed true}`
  persisted; after a page reload the record was still present.
  `worldBest[4]` stayed null (correct — only L1 was completed, not the
  world).
- **Screenshots:** `/tmp/m4qual-live/m4qual-start.png`,
  `/tmp/m4qual-live/m4qual-w4.png` (probe output, not committed).

This is Linux-VM evidence only (category (c)). No Windows run
(category (d)), no hardware FPS, no real gamepad/touch, no
audio-by-ear, no human playtest (category (e)) — all owner-gated,
unchanged.

## 6. Save migration + lifecycle test results (harness, real game code)

- **Migration:** arch3 (module) + arch7 (harness-loaded real game code): v1→v3, v2→v3
  (settings/bindings/worldBest preserved, hostile bindings dropped),
  corrupt primary → backup recovery, corrupt+corrupt → quarantine +
  fresh start, future schema (v99) never loaded/overwritten, denied
  storage fails visibly without losing in-memory progress. All green.
- **Records across reload:** m4q3 — L1 record survives reload; all
  three W4 records + `worldBest[4]` survive reload after a full W4
  win; a slower replay never overwrites a better best time/fish/medal.
- **Lifecycle:** m4q1 — 5× restart/world-start cycles leave entity
  counts unchanged (no rebuild, no leak); the counts at `01811af`
  were 47 platforms, 49 fish, 8 checkpoints, 9 enemies — at
  `96c4bb7` the harness-built counts are 109, 99, 20, 21
  (currency note, WS-PPFIX-DOCS 2026-12-05; the no-rebuild behaviour
  is what m4q1 asserts, not the absolute numbers). Restart resets fish,
  collapsing bridges, checkpoints, run state; successive world starts
  land on the right spawns in any order; pause freezes `vy`/`time`/
  `gameClock` for 60 frames and resume continues; L1→L2 chain restarts
  cleanly to L1.
- **Error recovery:** m4q2 — `startGameAtWorld(0/5/-1/2.5/'x'/null/
  undefined/NaN)` all rejected with no run started (PP-43); unknown
  level ids return null and a bogus in-run level id is a no-op;
  corrupt level JSON throws loudly at parse/normalize (never
  half-builds); manifest lists 12 existing, valid levels (6 at
  `01811af`); a save with
  unknown level records loads, plays, and sanitizes the junk fields;
  corrupt save quarantines and plays fresh.

## 7. CSP / RC-13 (checked in the actual app, not the doc)

`app/index.html:7-14` carries the PP-33 meta CSP:
`default-src 'none'; script-src 'self' 'unsafe-inline'; style-src
'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri
'none'; form-action 'none'; connect-src 'none'; media-src 'none'`.
`main.js` sets **no** session-level CSP (no `webRequest.onHeadersReceived`
handler); the hardening there is navigation/window/permission guards
(`main.js:108-111`).

**`'unsafe-inline'` is still required** because the entire game JS is
one inline `<script>` — the M4 inlining approach did not move the game
to an external file, so the SEC-02 recommended tightening
(`script-src 'self'` after moving JS out) is still blocked on
ARCHITECTURE.md Step 13. The CSP is defence-in-depth as documented in
the PP-33 comment; the real injection fix remains PP-25's allowlist +
escaping (verified). RC-13 is therefore PARTIAL (see §10).

## 8. Defects found and fixed by this workstream

- **PP-43 (Low)** — `startGameAtWorld()` accepted any value:
  `startGameAtWorld(0)` / `('x')` started a broken world-0 run
  (`mode 'world'`, no spawn/moves, win unreachable). Fixed with a
  guard (`app/index.html:2717`, +6 lines): only integers 1–4 and
  `<= unlockedWorld` start. Regression: `tests/test-m4qual-recovery.js`
  (m4q2). Unreachable from the UI (buttons only 1–4, locked-gated);
  console/future-caller entry only.
- **PP-44 (Low)** — v1/v2→v3 migration seeded per-level records under
  `world1-level3` / `world2-level3` / `world3-level3` — level ids that
  do not exist (W1–3 ship one level each: `worldN-level1`). The
  records were orphaned: nothing reads them, and a per-level display
  for W1–3 would show nothing despite the migration. `bestZone` was
  preserved, so no player-visible progress was lost. Fixed the map in
  `src/saveStore.js:231` + the inlined copy in `app/index.html:1735`;
  updated `tests/test-arch-save.js` and
  `tests/test-arch-save-live.js` to assert the real ids. Regression:
  m4q3 PP-44 check + updated arch3/arch7. Already-migrated saves keep
  their orphaned keys (inert; `sanitize()` preserves unknown level
  ids) — not cleaned up, by choice: deleting user save data to tidy a
  harmless key is worse than leaving it.

## 9. Test-coverage audit (what the 63 files actually cover)

**Wired into `run-all.js` (63 files):** pp01–pp42 (42 files; pp37/38/39
wired in by this workstream — they pass now: Electron 45.6.1 in the
lockfile, `.github/workflows/ci.yml` exists, all 12 ledger docs exist),
m2a–m2g (7), world4/w4mech/w4wire (3), arch1–arch8 (8), m4q1–m4q3 (3,
new). `run-arch.js` now runs all 8 arch files (was 3 — the stale
3-file list predated the Step 0 wiring; fixed here).

**What runs against the real app code vs isolated modules:**
- Real game code (harness loads the actual inline script from
  `app/index.html`): pp01–pp36, pp40–pp42 (39 files), m2a–m2g (7),
  world4, w4mech, w4wire (3), arch6 (input live), arch7 (save live),
  arch8 (loader live diff), m4q1–m4q3 (3). That is 55 of 63 files.
- Isolated `src/` modules only: arch1 (levelFormat), arch2 (input),
  arch3 (saveStore), arch4 (levels-w123 cross-check, JSON vs the
  former hard-coded world — the "former world" half is historical, the
  JSON half is current).
- Static file checks (no game execution): arch5 (inline byte-sync),
  pp37 (lockfile Electron), pp38 (CI workflow exists), pp39 (ledger
  docs exist).
- The 57-test baseline at `01811af` was re-run here first: 57/57 green,
  exit 0, log `tests/logs/run-all-2026-12-05T11-43-26-740Z.log`
  (~340 s wall time on this VM).

**Files that exist but are NOT wired into `run-all.js`, and why:**
- `tests/test-pp11-evidence.js` … `test-pp26-evidence.js` (16 files):
  WS-A pre-fix repro scripts. **Do not wire in.** Verified on this
  tree: pp11/pp12/pp16/pp22/pp26 still "fail" and pp14/15/17–21/23–25
  pass — but the failing five are **stale repros, not live defects**:
  - pp11 asserts the old 20-fish world requirement (fix changed the
    requirement to per-world 8; the script's geometry assertion can
    never pass post-fix).
  - pp12 sets up the crab as if `enemies[0]` still patrolled `(0,-32)
    ±3.2` on x; it is the W1 crab at `(-4.5,-32)` patrolling z ±1.2,
    and the manual `mesh.position` set is overwritten by the patrol
    each step — the fatal hit never lands in the setup.
  - pp16 assumes `setBinding('jump','KeyW')` is rejected; the actual
    fix moves the code off forward (forward keeps ArrowUp) — W then
    correctly jumps.
  - pp22 holds D-pad down without release and expects one press to
    reach World 2; the fixed nav list is
    `[startBtn, lvlBtn1, lvlBtn2, …]` with edge-triggered taps (the
    wired test-pp22.js taps 3 times).
  - pp26 runs in the harness's default test-build mode, where
    `__game` is *intentionally* exposed; production has no hook
    (verified in the real Electron app, category (c), §5).
  The passing evidence scripts duplicate the wired `test-ppNN.js`
  regression tests. All 16 are superseded, not missing coverage.
- `tests/proof-*.cjs` (proof-live, proof-live-smoke,
  proof-live-stopped, proof-system1, proof-w4) + `shot-w4.cjs` +
  `live-electron-check.cjs`: manual/slow evidence scripts — the
  `proof-*.cjs` provers are deterministic gameplay proofs (category
  (a)), `proof-live*.cjs` / `live-electron-check.cjs` are
  real-application drivers (category (c)), and `shot-w4.cjs` produces
  rendered screenshots (category (b)). **Not wired by design:** the
  provers take minutes and the Electron checks need Xvfb + a display;
  `run-all.js` stays headless and fast-ish. Their results are cited in
  `COMPLETABILITY_PROOF.md` / `RELEASE_VERIFICATION.md`, not in the
  suite count. (proof-w4 is the only deterministic gameplay proof
  (category (a)) of W4 completion; its chaining result is re-verified
  here by direct-state setup in m4q1/m4q3, which is weaker — direct-state
  setup is not completion evidence in any category — see §10 RC-06.)
- `tests/logs/*.log`: committed run logs (pre-existing, noted in
  RELEASE_MISSION.md as a separate cleanup; not touched here).

**Coverage gaps this workstream did NOT close (no test added):**
- Rendering (THREE scene construction, materials, shadows) — harness
  stubs THREE; only rendered screenshots (category (b)) cover it, and
  only by eye.
- Audio by ear; real gamepad; real phone touch; real Windows
  (category (d)); 60 FPS on hardware; human playtest (category (e)) —
  all owner/hardware-gated.
- Full completion evidence on this tip: deterministic gameplay proof
  (category (a)) of every level (proof-w4 covers W4; System 1 covers
  W1–3 routes on earlier tips) and real-application input-driven
  completion (category (c)) of every level — see
  `COMPLETABILITY_PROOF.md` for the exact commits. Neither exists as a
  re-run on this exact tip.

## 10. RC dispositions (brief §6)

| RC | Disposition | Evidence |
|----|-------------|----------|
| RC-02 — prove production integration of the modular architecture | **PARTIAL** | The 4 adopted modules ARE in the shipping app and proven in the harness and the real Electron app (category (c)): inlined verbatim + arch5 byte-sync + arch8 loader diff + real-application JSON markers (§2, §5). But Steps 5–13 are not done — lifecycle, physics, audio, renderer remain monolithic inline code; no module loading at runtime (inlining, not imports); the manifest is not read by the game. Production integration of *what M4 adopted* is proven; of *the target architecture* is not. |
| RC-03 — demonstrate complete campaign execution | **PARTIAL** | Campaign is Worlds 1–6 (12 levels, 99 fish at `96c4bb7`; was Worlds 1–4 only, 6 levels, at `01811af`). W1–3 adventure completion + W4 4-1→4-2→4-3 chaining are proven (deterministic gameplay proofs, category (a), on earlier tips; direct-state chaining re-verified here — setup, not completion evidence; real-application (category (c)) chaining L1→L2). Worlds 5–6 now have deterministic gameplay proofs (category (a)): proof-w5 (5/5 chained 26/26) and proof-w6 (5/5 won 24/24). Worlds 7–8 do not exist (designs only). No complete 8-world campaign can be demonstrated yet — record honestly as PARTIAL. |
| RC-06 — complete World 4 runtime acceptance | **PARTIAL** | W4 geometry, slippery/collapsing mechanics, goal chaining, per-level records and theme switching are verified in the harness (w4mech, w4wire, world4, m4q1–m4q3) and the real Electron app (category (c), §5). NOT complete: no deterministic gameplay proof (category (a)) of full W4 completion re-run on *this* tip (proof-w4 ran on `edb8e9a`, the same tree content as base `01811af` for game code — but it is a manual script, not a suite result), and no real-application input-driven completion (category (c)) of W4 at all; no human playtest (category (e)); no real-Windows run (category (d)); no audio-by-ear check. |
| RC-11 — unify all required test runners | **PARTIAL** | Fixed in this workstream: pp37/38/39 wired into `run-all.js` (were passing standalone only); `run-arch.js` extended from 3 to all 8 arch files; m4q1–m4q3 added. `run-all.js` is now the single canonical runner (63 files). Remaining: the harness provers (category (a)) (`proof-*.cjs`) and real-application Electron drivers (category (c)) (`live-electron-check.cjs`) are still separate manual scripts by design (they need Xvfb/minutes) — unification of *those* into the suite is not feasible headlessly and is not claimed. |
| RC-13 — harden production CSP following modularization | **PARTIAL** | Meta CSP present and as tight as the single-file build allows (`:7-14`); Electron navigation/window/permission guards in `main.js:108-111`; no session-level CSP; `'unsafe-inline'` still required because all game JS is inline — modularization-by-inlining did not enable `script-src 'self'`. The injection fix remains PP-25 (allowlist + escaping), verified. Full hardening needs Step 13 (external JS file), not done. |

## 11. What is still NOT qualified (for the parent/coordinator)

- Steps 5–13 of the migration plan (ARCHITECTURE.md §4).
- Worlds 7–8 (designs only). Worlds 5–6 are built since this doc was
  written (levels + deterministic gameplay proofs (category (a)),
  see `RELEASE_CHECKLIST.md` §2); the World 6 puzzle-schema decision
  in `LEVEL_FORMAT.md` §6 is implemented.
- Completion evidence on this exact tip, in either category:
  deterministic gameplay proof (category (a)) and real-application
  input-driven completion (category (c)). (Proof scripts are manual;
  the suite's W4 completion evidence is direct-state setup, labelled
  as such — setup is not completion evidence.)
- Real Windows execution (category (d)), hardware performance,
  physical gamepad, physical phone touch, audio by ear, human playtest
  (category (e)), PP-40 screen reader, PP-42 real-application drag
  (category (c)) — all owner/hardware-gated, unchanged.
- CI: `.github/workflows/ci.yml` exists and pp38 passes, but the
  Actions allowance is exhausted (per RELEASE_MISSION.md) — CI is a
  documented verified-local step, not a green run on the release
  commit.
- `tests/logs/*.log` files are committed in the tree (pre-existing).

## 12. Files changed by this workstream (branch `ws-m4qual`)

- `app/index.html` — PP-43 guard (`startGameAtWorld`, `:2717`);
  PP-44 map fix (inlined saveStore, `:1735`).
- `index.html` — regenerated by `npm run sync:web` (byte-identical).
- `src/saveStore.js` — PP-44 map fix (`:231`).
- `tests/test-arch-save.js`, `tests/test-arch-save-live.js` — PP-44
  assertions now use the real level ids.
- `tests/run-all.js` — wired pp37/38/39 + m4q1/m4q2/m4q3 (63 files).
- `tests/run-arch.js` — runs all 8 arch files.
- `tests/test-m4qual-lifecycle.js` (new, m4q1), `tests/test-m4qual-recovery.js` (new, m4q2), `tests/test-m4qual-records.js` (new, m4q3).
- `docs/release/M4_QUALIFICATION.md` (new, this file).
- `docs/release/DEFECT_REGISTER.md` — PP-43 + PP-44 entries.
- `docs/release/TEST_MATRIX.md` — §1B results + file list updates.
- Live probe scripts (`/tmp/m4qual-live.cjs`, `/tmp/m4qual-heart.cjs`)
  and screenshots (`/tmp/m4qual-live/`) are NOT committed (one-off
  qualification probes; results recorded in §5).

## Addendum — Worlds 7–8 landed (WS-CAMP78B, 2026-12-07)

Worlds 7 "Frozen Kingdom" + 8 "The Last Summit" (6 levels, 54 fish)
landed from WS-CAMP78's build shifted −307 into the reserved
re-zed bands, on branch `ws-camp78b` (base `1c8ef72`). Campaign
state is now **24 levels, 8 worlds, 207 fish** (234 platforms,
40 checkpoints, 46 enemies, 14 wind zones, 11 runes). The figures
recorded above at `96c4bb7` (12 levels / 99 fish) are historical
and unchanged; the new state is:

- `node scripts/validate-levels.js` — "All 24 level file(s) valid."
- `node scripts/validate-release.js` — PASS manifest (8 worlds,
  24 levels), PASS levels-valid, **PASS campaign-complete: 24/24
  levels, 8/8 worlds** (PP-84 gate now passes), PASS no-orphans.
  RELEASE GATE: PASS.
- Provers `tests/proof-w7.cjs` (8/8 sections) and
  `tests/proof-w8.cjs` (9/9 sections, incl. the campaign ending)
  all PASS; par times are prover-measured (5 seeds), not guessed.
  First proof-w7 run failed 3 sections (phase-fragile crab waits
  + an un-remapped `cpIndex`); hardened and re-run — see
  `COMPLETABILITY_PROOF.md` §8e.
- New defect filed: **PP-106** (`pillar` decor is schema-valid but
  unbuildable — see `DEFECT_REGISTER.md`; renumbered from CAMP78's
  PP-101, which collided with WS-CAMP123's PP-101; the coordinator
  decision on the pillar question is still open). Workaround applied
  (crystal in place of pillar in all 12 spots).
- PP-56 stays PARTIAL (all 24 levels built at startup; re-measured
  2026-12-07 — see `PERFORMANCE_REPORT.md` §1e addendum). The
  24-level scale trigger is now crossed, but the new profile
  (median 43 ms, 38 MB heap) does not justify streaming.
- The full suite result for this workstream is recorded in
  `TEST_MATRIX.md` §1L.
