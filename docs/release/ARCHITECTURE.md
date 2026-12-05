# Penguin Peaks — Architecture

**Status:** Phase C plan + prototype (M4). Design + prototype only — no
edits to `app/index.html` or `main.js` have been made by this workstream.
**Branch:** `ws-arch`. **Base:** `98ddc0e` (suite 17/17 green at base,
re-verified on this branch — see §7).
**Mission doc:** `~/workspace/penguin-peaks-release-mission/MASTER_EXECUTION_MISSION.md`
(§6 Phase C).
**Companion docs:** `GAME_DESIGN_DOCUMENT.md` (what we are building),
`M4_WORK_BREAKDOWN.md` (Worlds 4–8 execution plan).
**Prototype:** `src/levelFormat.js`, `src/input.js`, `src/saveStore.js`
+ `src/levels/world4-level1-crystal-entry.json`, tested by
`tests/test-arch-*.js` (`node tests/run-arch.js`, 40 checks green).

---

## 1. Where the code is today (evidence, not opinion)

The entire game is one file: `app/index.html`, **1,737 lines**, a single
IIFE (`(function(){ ... })();`, closing at line ~1736) containing inline
CSS, inline HTML overlays, and all JavaScript. `index.html` at the repo
root is a byte-identical copy kept in sync by `scripts/sync-web-demo.js`
(`package.json` script `sync:web`). `main.js` (108 lines) is the Electron
shell. Three.js r186 is loaded from CDN/vendor (the test harness stubs
it); Electron 45; package version 1.1.0.

What lives where in `app/index.html` (line numbers from base `98ddc0e`):

| Region | Lines | What it does |
|---|---|---|
| Audio (WebAudio synth) | ~205–262 | `audio()`, `startWind()`, `musicTick()`, `tone()`, SFX fns |
| Scene setup | ~265–340 | renderer, camera, lights, sun, sea, distant peaks, clouds, snow |
| World builders | ~354–594 | `addPlatform`, `addPine/Mound/Snowman`, `addSpikes`, `makeFish`, `makeFlagPole`, `makeCrab`, `buildPenguin` |
| Game state `G` | ~668–700 | state machine, physics vars, slide/dash vars, `gameClock`, `stallSeconds` |
| Input sources | ~704–1140 | `recomputeKeys`, key map, touch buttons, `pollGamepad`, `clearAllInput`, focus loss |
| Save (v2) | ~749–834 | `SAVE_KEY='penguinPeaksSaveV1'`, `loadSave`, `persist`, `bestZone[3]` |
| Panels / HUD / settings | ~855–1070 | achievements, collection, settings, rebinding |
| Flow | ~1202–1356 | `startGame`, `startGameAtWorld`, `pauseGame`, `winGame`, `gameOver`, `resetGame`, `hurtPlayer`, `respawn` |
| Physics `step(dt)` | ~1357–1688 | movement, coyote/buffer, dash, slide, platforms, fish, checkpoints, crabs, camera |
| Main loop | ~1705–1732 | fixed-timestep accumulator, `FIXED_DT=1/60`, `MAX_STEPS_PER_FRAME=30` |
| Debug hook | ~1733 | `window.__game = {...}` (PP-26: must be test-build-only in production) |

**Physics constants the whole design is calibrated against**
(`app/index.html:1357-1358`, `1704`): `SPEED=7.2`, `GRAV=26`,
`JUMP=10.5`, `COYOTE_TIME=0.16`, `JUMP_BUFFER=0.16`, `AIR_ACCEL=14`,
ground accel 22, ground friction 14/s, `FIXED_DT=1/60`,
`MAX_STEPS_PER_FRAME=30`. Any refactor must preserve these numbers
exactly unless a deliberate, tested re-tune is agreed (Phase H).

**Save schema today (v2):** `bestZone:[0,0,0]` (best fish per world 1–3,
each clamped 0..8), `lifetimeFish`, `wins`, `bestTime`, `ach:{}`,
`settings` (quality/renderScale/volumes/mute/reduceShake/reduceFlash/
bindings), `unlockedWorld`, `schemaVersion:2`. Fish zones are derived
from z-thresholds in `makeFish` (line ~528: `z<=-79.5 ? 3 : z<=-36.5 ? 2 : 1`).
Victory needs 20 of 24 fish; medals: gold 24 fish / 2:00, silver 22 / 3:00
(lines ~1262–1273).

---

## 2. Target architecture (what "modular" means here)

One canonical gameplay source for desktop (Electron) and web. Modules
are plain ES modules (bundled for Electron) or CommonJS-compatible
pure-logic modules where no DOM/THREE is needed — the prototype modules
already follow this split: `src/levelFormat.js`, `src/input.js` and
`src/saveStore.js` run in Node **and** in the browser with no changes.

```
src/
  core/
    lifecycle.js      # game state machine: start|playing|paused|won|over (+ overlays)
    fixedStep.js      # accumulator, stall accounting, sim clock (PP-13)
    rng.js            # seeded RNG (mulberry32) — deterministic sims
    events.js         # tiny pub/sub: fish/ checkpoint/ hurt/ win (replaces ad-hoc calls)
  sim/
    movement.js       # accel/friction, coyote, jump buffer, variable jump, double jump
    physics.js        # gravity, platform grounding, moving-platform carry, AABB
    movementState.js  # explicit state model: run|air|dash|slide (PP-19)
    enemies.js        # crab patrol AI, telegraphs
    collectibles.js   # fish pickup, combo, secrets
    checkpoints.js    # checkpoint activation, respawn points
  data/
    levelFormat.js    # THIS PROTOTYPE: schema, validation, normalization (§5)
    levelLoader.js    # JSON -> builder calls (replaces hard-coded addPlatform block)
    levels/*.json     # one file per level (24 for release)
    progression.js    # medals, par times, unlocks, records (valid-run rule)
    achievements.js   # definitions + unlock evaluation
    cosmetics.js      # owned/equipped, unlock conditions
  platform/
    input.js          # THIS PROTOTYPE: keyboard/touch/gamepad -> logical actions
    saveStore.js      # THIS PROTOTYPE: versioned save, backup, recovery
    audio.js          # mixer: master/music/SFX/ambience gains, mute-all (PP-18)
    renderer.js       # THREE scene setup, quality scaling, render loop glue
    camera.js         # follow, anticipation, shake (reduced-shake aware)
    menus.js          # overlays, focus management, controller nav (PP-22)
    accessibility.js  # settings application, high-contrast, reduced motion
    diagnostics.js    # FPS/frame-time percentiles, memory, error reporting
    instrumentation.js# TEST-BUILD-ONLY debug interface (replaces window.__game, PP-26)
  app/
    main.js           # thin bootstrap: load save -> build menu -> start loop
```

**Dependency rules (enforced by review, not by hope):**

1. `sim/*` depends on **nothing** in `platform/*` — the simulation is
   pure logic over plain data, so the deterministic verifier (Phase D)
   can run it headless with a seeded RNG. No `THREE`, no `document`,
   no `localStorage` inside `sim/`.
2. `data/*` is pure data + validation. Level JSON never contains code.
3. `platform/*` adapts the outside world (DOM, WebAudio, storage) to
   interfaces the core consumes. Swapping Electron for web changes
   `platform/`, never `sim/`.
4. `core/` depends on `sim/` + `data/` only. Nothing in `core/` imports
   `platform/` directly; the bootstrap wires them together.
5. No module reaches into another module's internals. Shared state
   lives in one explicit `GameState` object passed by reference, never
   in module-level globals that tests cannot reset (the current `G`
   global is the cautionary tale — the harness has to reload the whole
   file to get a fresh game).

---

## 3. The single-file problem, stated precisely

The risk is not "1,737 lines is a lot". The risk is **coupling**:

- **World data is code.** The 15 platforms, 24 fish, 4 crabs, 4 spike
  strips, 2 checkpoints and the flag are imperative `addPlatform(...)`
  calls (lines ~415–431, ~522–528, ~591–594). Adding World 4 today
  means copying that block and hand-editing coordinates — the exact
  failure mode mission §6 forbids ("new worlds without copying entire
  gameplay implementations").
- **State is global and implicit.** `G`, `keys`, `activeCodes`,
  `touchHeld`, `gamepadHeld`, `saveData`, `platforms`, `fishes`,
  `enemies` are module-level `var`s shared by every function. A test
  cannot run two games in one process; a pause bug (PP-20) or a stuck
  input (PP-15) is a bug in *shared mutable state with no owner*.
- **Terminal transitions are not atomic.** PP-12 (fatal damage followed
  by fish/checkpoint/win processing in the same step) exists because
  `step()` processes damage, collection, checkpoints and the goal
  sequentially with no "game already over" guard.
- **The debug hook is the test interface.** `window.__game` (line 1733)
  exposes 40+ internals including `winGame`, `hurtPlayer` and the whole
  save object. Tests depend on it, so it cannot simply be deleted
  (PP-26) — it must be replaced by a test-build-only instrumentation
  module with an explicit, minimal surface.
- **Two copies of the game.** `app/index.html` and root `index.html`
  must stay identical via `sync-web-demo.js`. Any refactor that edits
  one and not the other silently forks the game. The migration must
  either keep the sync script working or replace the duplication with
  a single build output (preferred: build once, copy the artifact).

---

## 4. Migration plan — incremental, suite green at every step

**Rule 0 (applies to every step):** no flag-day rewrite. Each step is a
small, reviewable commit: extract one module, keep the game behaviour
identical, run the full suite (`node tests/run-all.js`) **and** the
prototype suite (`node tests/run-arch.js`), and prove the game
still wins (Phase D deterministic gameplay proof, category (a), and
real-application input-driven win, category (c), where it exists)
before moving on. If a step turns a test red, the step is reverted,
not the test weakened. Steps are ordered so that each one unblocks
the next and no step needs a later step to be safe.

| Step | What moves | How it stays safe | Tests that guard it |
|---|---|---|---|
| **0. Harness** | Wire the 3 prototype test files into `tests/run-all.js` (add `arch1..3` to `ALL` + `FILES`); add a CI job running `run-all.js` on every push | Additive only; existing 17 files untouched | run-all 17/17 + run-arch 40 checks |
| **1. Level format (data first)** | Land `src/levelFormat.js` + `src/levels/*.json` for Worlds 1–3, transcribed 1:1 from the current `addPlatform`/`fishSpots`/`makeCrab` calls; add a validator CLI (`node scripts/validate-levels.js`) | Game still uses the hard-coded calls; JSON is validated against them by a cross-check test (every platform/fish/crab in the file matches the harness-loaded game arrays) | New cross-check test; existing PP tests unaffected |
| **2. Input abstraction** | Replace `recomputeKeys`/`activeCodes`/`touchHeld`/`gamepadHeld` with `InputState` (`src/input.js`); `keys` becomes a derived view | Behaviour-preserving: same `keys` shape, same `window.__game._input` surface in test builds | PP-03, PP-07, PP-15, PP-16, PP-17, PP-21 + new arch-input tests |
| **3. Save storage** | Replace `loadSave`/`persist`/inline clamping with `SaveStore` (`src/saveStore.js`), schema v2 → v3 migration | Same key, same v2 fields preserved; migration tested v1→v3, v2→v3, corrupt, future | PP-23 (WS-B), M2g + new arch-save tests |
| **4. Level loader** | `levelLoader.js`: build a level from JSON via the existing builder functions (`addPlatform`, `makeFish`, …); Worlds 1–3 load from JSON at startup | Loader output is diffed against the hard-coded world (same platforms/fish/crabs, same order) in a test; gameplay unchanged | Cross-check test from Step 1 becomes the loader's contract test |
| **5. Lifecycle / state machine** | Extract `G.state` transitions into `lifecycle.js` with explicit allowed transitions + a single `transitionTo()` that closes overlays, clears input, freezes the sim (PP-14, PP-20) | Every transition logged in test builds; restart-from-every-overlay test | PP-14, PP-20 + new lifecycle tests |
| **6. Fixed-step sim** | Extract the accumulator + stall accounting into `fixedStep.js`; sim clock owns `gameClock`/`stallSeconds` (PP-13) | Identical constants; stall test asserts lost time is accounted, not silently dropped | PP-13 + determinism test (same seed + inputs = same final state) |
| **7. Movement state model** | Extract movement into `movement.js` + `movementState.js` (explicit run|air|dash|slide, PP-19); `step()` becomes orchestration | Physics constants copied verbatim; trajectory tests compare old vs new step output on scripted inputs | M2a, M2b, PP-19 + trajectory golden tests |
| **8. Physics / collision** | Extract grounding, moving-platform carry, AABB into `physics.js` | Same grounding margins (incl. the D2 moving-platform margin, line ~1363) | PP-02, M2a + property tests (no tunnelling at 30 FPS) |
| **9. Enemies / collectibles / checkpoints** | Extract crab AI, fish pickup, checkpoint logic into their modules; fish zone derivation moves into the level data (no more z-thresholds) | Same patrol ranges/speeds; same pickup radius | PP-01, PP-12, PP-24 |
| **10. Audio mixer** | Extract `tone()`/wind/music into `audio.js` with master/music/SFX/ambience gains; mute-all gates every channel at the mixer (PP-18) | Same sounds, same volumes by default; mute test asserts zero tone calls while muted | M2e, PP-18 |
| **11. Renderer / camera / menus** | Extract scene setup, camera follow, overlay/focus management; controller navigation for all screens (PP-22) | Visual regression: screenshot diff per world (tolerance-bounded, not pixel-perfect) | M2f, PP-22 + screenshot tests |
| **12. Instrumentation boundary** | Replace `window.__game` with `instrumentation.js`, included **only** in test builds (build flag); production build exposes nothing mutable | Existing harness tests are ported to the new interface one file at a time; production bundle is grep-checked for `__game` | All tests; new build check |
| **13. Delete the monolith** | `app/index.html` becomes a thin shell (HTML + CSS + `<script type="module" src="...">` bootstrap); `sync-web-demo.js` copies the built artifact instead of a hand-synced file | Only when Steps 1–12 are green and the real-application input-driven win (category (c)) is re-proven on the built artifact | Full suite + Phase D real-application win (category (c)) + visual regression |

**What is deliberately NOT in this plan:** no framework migration
(Three.js + Electron stay unless profiling proves otherwise, mission
§6); no rewrite of the physics constants; no change to the save key;
no new build tooling beyond what Step 0/13 need (a trivial bundler or
plain ES modules — decision at Step 12, not now).

---

## 5. Data-driven level format (spec v1)

**File layout:** `src/levels/<world>-level<n>-<slug>.json`, one file per
level. A world is a directory listing, not a code change. Campaign
order is the file list in `src/levels/manifest.json`
(`{ "worlds": [ { "id": 1, "name": "Sunset Shallows", "levels": [...] } ] }`).

**JSON schema (normative — implemented in `src/levelFormat.js`):**

| Field | Type | Required | Rules |
|---|---|---|---|
| `formatVersion` | integer | yes | Must be `1` |
| `id` | string | yes | kebab-case, unique per level |
| `world` | integer | yes | 1..8 |
| `name` | string | yes | Non-empty display name |
| `theme` | object | no | `fog`, `skyTop`, `skyBottom`, `sunColor`, `hemiSky`, `hemiGround` (hex), `music`, `ambience` (ids); defaults = Sunset Shallows theme |
| `spawn` | `{x,y,z}` | yes | Finite numbers |
| `fishRequired` | integer | no | 1..`fish.length`; default = `fish.length` |
| `par` | `{goldTime, silverTime}` | no | Seconds, `silverTime > goldTime`; default 120/180 |
| `mechanics` | string[] | no | From the closed list in `MECHANICS` (`walk`, `jump`, `doubleJump`, `dash`, `slide`, `movingPlatform`, `wind`, `collapsingIce`, `slippery`, `vertical`, `puzzle`) |
| `platforms` | object[] | yes | Non-empty. `{x, z, w, d, top}` with `w,d > 0`; optional `move: {axis: 'x'\|'z', range: (0,12], speed: (0,4]}`; optional `slippery: bool` |
| `fish` | `{x,y,z}[]` | yes | `y >= -5`; warned if >6 above the nearest platform top or with no platform within 1u |
| `enemies` | object[] | no | `{type: 'crab', x, z, top, range > 0, axis: 'x'\|'z', speed: (0,4]}` |
| `hazards` | object[] | no | `{type: 'spikes'\|'wind'\|'collapsing-ice', x, z, ...}`; `wind` needs `direction` + `strength` |
| `checkpoints` | `{x,z,top}[]` | yes | May be empty for a tutorial level; otherwise must sit on a platform |
| `goal` | `{x,z,top}` | yes | **Must sit exactly on a platform top** (error otherwise) |
| `decor` | object[] | no | `{type: 'pine'\|'mound'\|'snowman'\|'crystal'\|'lantern'\|'arch'\|'pillar', x, z, top, scale?}` |
| `secrets` | object[] | no | `{id, fishIndex?, hint}`; `fishIndex` must be in range |

**Validation policy:** structural problems are **errors** (the level
refuses to load — fail loudly in CI and in-game with a named error,
never a silent fallback to a wrong level). Suspicious content (a fish
floating far above any platform, a platform with no fish nearby) is a
**warning** — the level loads, but CI fails until a designer signs the
warning off in the level file's review note. **Reachability is not
decided by the loader** — it is proven by the Phase D deterministic
simulation verifier running the real physics.

**Coordinates:** +x east, +z south (the course runs toward −z), y up,
`top` = platform surface height. Units are world units (SPEED 7.2 u/s).

### Worked example

`src/levels/world4-level1-crystal-entry.json` — World 4, Level 1,
"Crystal Entry". It re-expresses the current course geometry (the
15-platform / 8-fish layout the game already ships) as data, with the
World 4 additions layered on: `slippery: true` on the two crystal
approach platforms, `crystal` decor replacing pines, a `crystal-caverns`
theme and music id, `mechanics` listing `slippery`, and one secret
(`w4l1-hidden-ledge`, the 8th fish, hidden past the flag island).
It is a **format worked example**, not a finished World 4 level —
WS-F handcrafts the real World 4 levels against the M4 breakdown; this
file exists to prove the format can express a real level and to give
the loader a conformance fixture. It parses with zero warnings
(verified by `tests/test-arch-level-format.js`).

```json
{
  "formatVersion": 1,
  "id": "world4-level1",
  "world": 4,
  "name": "Crystal Entry",
  "theme": { "fog": 1657138, "music": "crystal-caverns", "ambience": "cave-drip" },
  "spawn": { "x": 0, "y": 0, "z": 2 },
  "fishRequired": 6,
  "par": { "goldTime": 90, "silverTime": 150 },
  "mechanics": ["walk", "jump", "doubleJump", "movingPlatform", "slippery"],
  "platforms": [
    { "x": 0, "z": 2, "w": 16, "d": 15, "top": 0 },
    { "x": -3.5, "z": -17, "w": 5, "d": 5, "top": 0.6, "slippery": true },
    { "x": 0, "z": -51, "w": 5, "d": 5, "top": 2.2,
      "move": { "axis": "x", "range": 3.4, "speed": 1.1 } }
  ],
  "fish": [ { "x": 0, "y": 1.0, "z": -9.5 } ],
  "enemies": [ { "type": "crab", "x": 0, "z": -32, "top": 1.2,
                 "range": 3.2, "axis": "x", "speed": 1.5 } ],
  "hazards": [ { "type": "spikes", "x": 1.2, "z": -24, "top": 1.1 } ],
  "checkpoints": [ { "x": 3.8, "z": -29, "top": 1.2 } ],
  "goal": { "x": 0, "z": -117, "top": 5.2 },
  "decor": [ { "type": "crystal", "x": -6.2, "z": 6.2, "top": 0, "scale": 1.4 } ],
  "secrets": [ { "id": "w4l1-hidden-ledge", "fishIndex": 7,
    "hint": "The last fish hangs past the flag island's edge — dash off the west side onto the hidden crystal ledge." } ]
}
```

(Full file: `src/levels/world4-level1-crystal-entry.json` — 15 platforms,
8 fish, 1 crab, 1 spike strip, 2 checkpoints.)

---

## 6. Module contracts (the three prototype modules)

### `src/levelFormat.js` — pure, no dependencies
`parseLevel(text|object) → {ok, level, errors, warnings}`;
`validateLevel(data) → {ok, errors, warnings}`;
`normalizeLevel(data) → level` (throws on invalid; fills theme/par/
defaults; never mutates its input). Deterministic, no I/O, no RNG —
safe to run in CI, in the game, and in level-authoring tools.

### `src/input.js` — pure, no dependencies
`new InputState(bindings?)`. Physical sources (`keyDown/keyUp`,
`setTouch`, `setGamepad`) are tracked independently and merged into
logical `actions()` (PP-03). Jump/dash are edge actions
(`consumeJump/consumeDash`); slide is a level action; `jumpHeld` is
true while **any** jump source is held (PP-21). `clearAll()` drops
everything (PP-15). `rebind(action, code)` rejects duplicates and
reserved keys and leaves the old binding untouched on failure (PP-16);
`restoreDefaults()` always works. The game adopts it in Step 2.

### `src/saveStore.js` — storage injected, no DOM
`new SaveStore(storage)` where storage is localStorage-compatible.
`load() → {status, data, fixes}` with statuses `ok|fresh|migrated|
recovered|future|corrupt`. Rules: future schemas are never overwritten;
corrupt primaries recover from the backup slot; if both are corrupt the
bad bytes are preserved under `penguinPeaksSaveV1.corrupt` and play
starts fresh; every value is clamped on load; write failures return
`false` and set `saveError` instead of throwing. Schema v3 adds
per-level records, cosmetics and valid-run best times while preserving
every v2 field (migration seeds v3 level records from `bestZone`).
`recordLevelRun()` enforces the valid-run rule (PP-11/PP-13). Adopted
in Step 3.

---

## 7. Verification status (this workstream)

- **Prototype tests:** `node tests/run-arch.js` — **40/40 checks green**
  (level-format 15, input 12, save 13), exit 0.
- **Existing suite untouched:** `node tests/run-all.js` — **17/17 green**
  on this branch after the prototype landed (log:
  `tests/logs/run-all-2026-12-04T16-17-15-533Z.log`). No edits were
  made to `app/index.html`, `index.html` or `main.js`, so the shipped
  game is byte-identical to base `98ddc0e`.
- **Not yet done (explicit):** the 13 migration steps are a plan, not
  executed work; the loader is not wired into the game; Worlds 1–3
  have not yet been transcribed to JSON (Step 1); no real-application
  re-verification of the migrated modules exists yet — each step's
  acceptance includes the Phase D deterministic gameplay proof
  (category (a)) and real-application input-driven win (category (c))
  on the migrated build.

---

## 8. Architecture risks (with file:line evidence)

1. **The `window.__game` test interface is load-bearing (HIGH).**
   `app/index.html:1733` exposes ~40 internals; all 17 test files drive
   the game through it (e.g. `tests/harness.js` `loadGame()` returns
   `window.__game`). Deleting it for PP-26 without the Step 12
   replacement breaks the entire suite. *Mitigation:* Step 12 ports
   tests one file at a time to `instrumentation.js`; production builds
   are grep-checked for `__game`.
2. **Two copies of the game can silently fork (HIGH).**
   `app/index.html` and root `index.html` are byte-identical today and
   only stay that way via `scripts/sync-web-demo.js`. A refactor that
   touches one copy breaks the web demo or the Electron build without
   any test failing. *Mitigation:* Step 13 replaces the sync with a
   single build artifact; until then, every step must run the sync
   script and diff both files.
3. **The test harness stubs Three.js, so rendering is untested (MEDIUM).**
   `tests/harness.js` implements a minimal THREE stub (Vector3,
   BufferAttribute, …). Simulation logic is well covered; scene
   construction, materials, shadows and the render loop are not — a
   refactor of `renderer.js` (Step 11) can break visuals with all
   tests green. *Mitigation:* visual regression screenshots per world
   from Step 11 onward; never claim a rendering change is verified by
   unit tests alone.
4. **Fish zone derivation is positional, not data-driven (MEDIUM).**
   `app/index.html:528` assigns a fish's zone from z-thresholds
   (`z<=-79.5 ? 3 : z<=-36.5 ? 2 : 1`). Any new world geometry that
   reuses those z-ranges silently misattributes fish, and PP-11/PP-24
   (per-world objectives, misleading collectible presentation) both
   trace partly to this. *Mitigation:* Step 9 moves zone/level
   ownership into the level JSON; the thresholds are deleted, not
   extended.
5. **Fixed-step stall accounting is a known weak point (MEDIUM).**
   `app/index.html:1704-1715`: the accumulator caps at 1.0s of backlog
   and records the rest in `G.stallSeconds`, but PP-13 (speedrun timing
   under stalls) is still open — a run's validity depends on this
   accounting being complete. *Mitigation:* Step 6 extracts it with a
   dedicated stall test; speedrun records stay `valid: false` whenever
   `stallSeconds > 0` until WS-B/WS-D prove otherwise.
6. **Save v2's 3-slot `bestZone` cannot represent 8 worlds (MEDIUM).**
   `app/index.html:778-834` clamps `bestZone` to 3 entries of 0..8.
   Extending the array in place would break v2 readers. *Mitigation:*
   v3 (prototype) keeps `bestZone` for compat and makes per-level
   records the source of truth; migration seeds them from `bestZone`.
7. **Audio is fully synthetic and unmixed (LOW–MEDIUM).**
   `app/index.html:205-262`: all sound is `tone()` oscillator calls
   with no mixer; PP-18 (wind audible when muted) is the symptom.
   Extracting the mixer (Step 10) changes every call site's volume
   path, so a regression would be audible, not test-visible, unless
   tone-call counting (already in the harness via `toneCalls`) is kept.
   *Mitigation:* keep `toneCalls` instrumentation through the migration.
8. **No CI exists yet (LOW, process risk).** There is no GitHub Actions
   pipeline (mission §2). The "suite green at every step" rule is only
   as strong as the discipline to run it. *Mitigation:* Step 0 adds CI
   before any migration step lands.
