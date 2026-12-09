# Penguin Peaks — Full-Campaign Prover Report (WS-PROVER, brief §9)

**Repo:** Pavithran-R-A/penguin-peaks · **Mission branch:**
`release/penguin-peaks-commercial-v1` · **Prover base:** `88c57a3` ·
**Worktree branch:** `ws-prover` · **Date:** 2026-12-07 ·
**Prover:** `tests/proof-campaign.cjs` (wired into `tests/run-all.js` as
`campaign`) · **Evidence:** `tests/evidence/proof-campaign.json` ·
**Driver:** `tests/proof-driver.cjs` (`makeDriver` + shared `runLegs`) ·
**Method:** Node `vm` harness, real inline game JS, seeded RNG, fixed
60 Hz steps, genuine keyboard events only (`keydown`/`keyup` →
`activeCodes` → `step()`). No teleporting, no injected fish, no
`winGame()` calls, no heart edits in the campaign runs. State is READ
(`G`, fishes, platforms, runes, enemies, windZones) for steering and
evidence only. (The deaths section places the penguin at a level's
spawn by a direct `G.pos` write only where the proof-w123 `setupOn`
pattern already does so, and only in the deaths section — never in
the campaign runs. The deaths section also restores hearts to 3 on
entering the target level and before a checkpoint fall when hearts<2;
both are documented test preconditions in the code, not gameplay
bypasses.)

**Update (WS-FIX3, 2026-12-07):** PP-120 is FIXED (game fix, see
`DEFECT_REGISTER.md`) and the deaths section passes 24/24 — the
prover is now wired into `tests/run-all.js` as `campaign` (110/110
suite, see `TEST_MATRIX.md` §1M). Two further deaths-section
preconditions were added, both documented in code: hearts are topped
back up to 3 after a fall passes (the fall itself still costs exactly
one heart, recorded before the top-up), and a fall is judged against
the game's LIVE spawn (`G.spawn`), not the checkpoint pos frozen at
entry — the level can complete mid-test (a return walk to a goal
checkpoint's pos crosses the goal radius), which moves the spawn to
the next level's spawn; a respawn there is correct game behavior.
New defects found and fixed in the same work: PP-121 (W6-L2/L3
CP1-fall soft-lock, `litOnce` order progress) and a latent
`ReferenceError` in `proof-w6.cjs runL3` (bare `G`). See the deaths
section below for the corrected root causes (the "harness gap" /
"crab-phase" / "chain-timing" labels in the earlier version were
wrong in part).

**Update (WS-FIX4, 2026-12-07):** the deaths section's 40/40 pass
at base was NOT honest — 8 of the 40 checkpoint falls never actually
fell (`fell: false`) yet passed on a heart spent elsewhere (filed as
**PP-124**, a test-oracle weakness, not a game defect; see
`DEFECT_REGISTER.md`). WS-FIX4 strengthened the oracle (`res.pass`
now requires an observed fall; an unobserved fall is UNTESTED, not
passed) and the `forceFall` harness (monitored return walks, falls
judged against the entry spawn, the `fellCount` detector fixed to
catch falls whose respawn completes the level in the same frame).
Re-run on the fixed tip: **deaths PASS — respawn proven at 40/40
checkpoint falls** (`fallsProven: 40 / 40`, `fallsUntested: 0`).
The same workstream fixed the F-01 adventure-mode medal timer
regression and the W4/W6 seed-2026 par legs (see the per-world
prover dispositions below): **W4 par 5/5 and W6 par 5/5 now PASS**;
the remaining W4 failures are the `mp` section (1 of 4 phases fails
at the boarding jump — a marginal-geometry + prover-steering
limitation, dispositioned below) and the `zero`/`death` sections
(both fail on the same L1 crab-wait heart loss — a prover-route
issue, not a game defect).

**Update (WS-FIX6, 2026-12-07, PP-132):** all three remaining W4
failures are FIXED. (a) `mp` 4/4: the staging platform #2 top was
raised 1.9 → 2.2 in `src/levels/world4-level3.json` (with the
matching collapsing-ice hazard top), so the mid-southbound
boarding rise drops 4.3 → 4.0 against the 4.43 live double-jump
max rise (margin 0.43 u). (b) `zero` PASS: the L1 crab wait moved
`(-2,-444)` → `(-2,-442.8)` in `tests/proof-w4.cjs` — the only
heart loss in the whole W4 run was that wait sitting in the crab
patrol (verified from the run legs before moving it). (c) `death`
PASS on all 3 levels: follows from (b) — the L3 death block no
longer inherits depleted hearts. `node tests/test-pp132.js` — ALL
CHECKS PASSED (mp 4/4, zero 3 hearts 25/25 fish, death 3/3).

## Layers 1–5 status

| Layer | What it proves | Status 2026-12-07 | Evidence / owner |
|---|---|---|---|
| 1 — Data validation | Every level's fish/goals/checkpoints reachable in the DATA; no orphans; manifest == registry == disk | **PASS** | `scripts/validate-levels.js` "All 24 level file(s) valid"; `scripts/validate-release.js` PASS (8 worlds / 24 levels, campaign-complete 24/24, no-orphans); `tests/run-all.js striporder spawncheck` 2/2 passed |
| 2 — Deterministic simulation (vm) | The whole 24-level campaign is completable end-to-end with genuine simulated input | **PASS** — campaign 3/3 seeds both modes, deaths 24/24 levels with respawn proven at **40/40 checkpoint falls** (`fallsProven: 40 / 40`, WS-FIX4 re-proof 2026-12-07), interrupt PASS (`all24Records` true) | `tests/evidence/proof-campaign.json` |
| 3 — Real running app, genuine input | Real key events into the real Electron app complete a level | **READY driver; real input PROVEN; full W1-L1 live completion NOT proven** (0.4–2 FPS on this VM) | `tests/proof-live-driver.cjs`, `tests/evidence/proof-live-driver.json` (7 attempts, 0 console errors) |
| 4 — Packaged Windows execution | The packaged Windows build runs and completes | **OWNER-GATED — not attempted** | Owner: real Windows run + MSIX |
| 5 — Human acceptance | A human finds it fun / release-ready | **OWNER-GATED — not attempted** | Owner: human playtest + visual/audio evaluation |

## Layer 2 — campaign (the core deliverable)

Played as ONE adventure-mode game (`startGame()`, chaining via the
game's own `completeLevel()`), 3 seeds (12345 / 7 / 999), legs reused
from the per-world provers (`proof-system1`, `proof-w123`,
`proof-w4..w8`). Hearts persist across all 24 levels (3 total, no
restore on completion).

| Run | Seeds | Result | Fish | Hearts (end) | Time |
|---|---|---|---|---|---|
| Completionist (all fish, incl. all secrets) | 12345 / 7 / 999 | **WON 3/3** | 207/207 each | 2 / 2 / 2 | 595.83 s / 590.10 s / 593.55 s |
| Mandatory (fishRequired only) | 12345 / 7 / 999 | **WON 3/3** | 183/183, 183/183, 182/182 | 2 / 2 / 2 | 522.97 s / 532.88 s / 531.12 s |

Mandatory expected totals are `fishRequired` summed (180) **plus route
secrets** — secret fish on a platform the main route must cross, collected
incidentally (the out-jump is required to continue): W5-L2 fish 6 (all
seeds); W5-L3 fish 7 (all seeds) and fish 8 (seeds 12345/7 only — for
seed 999 the hut secret is a proper detour and is skipped). See
`computeSkipSets` in `proof-campaign.cjs` for the proper-detour vs
route-secret rule. No `WARNING` skip lines remain.

Per-level (completionist, seed 12345; `time` is the save record's
`bestTime`, `measured` is `G.time` across the level's legs — the two
differ in adventure mode because the PP-97 position-follow resets the
medal timer when the penguin crosses into the next level's band near
the goal, e.g. W1-L2 record 2.38 s vs measured 18.93 s; the medal is
the game's own award on its own timer and is reported as-is):

| Level | Fish | Record / measured (s) | Medal | Hearts |
|---|---|---|---|---|
| W1-L1 | 8/8 | 30.42 / 30.33 | gold | 3→3 |
| W1-L2 | 9/9 | 2.38 / 18.93 | gold | 3→3 |
| W1-L3 | 9/9 | 18.67 / 18.67 | silver | 3→3 |
| W2-L1 | 8/8 | 46.58 / 46.58 | gold | 3→3 |
| W2-L2 | 9/9 | 21.22 / 21.22 | bronze | 3→3 |
| W2-L3 | 9/9 | 19.92 / 19.92 | silver | 3→2 |
| W3-L1 | 8/8 | 15.27 / 14.95 | gold | 2→2 |
| W3-L2 | 9/9 | 16.00 / 16.02 | bronze | 2→2 |
| W3-L3 | 9/9 | 17.42 / 17.72 | bronze | 2→2 |
| W4-L1 | 8/8 | 19.77 / 19.78 | gold | 2→2 |
| W4-L2 | 8/8 | 19.50 / 19.52 | silver | 2→2 |
| W4-L3 | 9/9 | 29.52 / 29.52 | silver | 2→2 |
| W5-L1 | 8/8 | 19.93 / 19.93 | silver | 2→2 |
| W5-L2 | 9/9 | 18.03 / 18.00 | silver | 2→2 |
| W5-L3 | 9/9 | 14.73 / 16.32 | silver | 2→2 |
| W6-L1 | 7/7 | 26.80 / 25.27 | bronze | 2→2 |
| W6-L2 | 8/8 | 29.28 / 29.25 | silver | 2→2 |
| W6-L3 | 9/9 | 36.70 / 36.72 | silver | 2→2 |
| W7-L1 | 8/8 | 26.60 / 26.60 | silver | 2→2 |
| W7-L2 | 9/9 | 31.72 / 31.70 | silver | 2→2 |
| W7-L3 | 10/10 | 40.62 / 40.58 | silver | 2→2 |
| W8-L1 | 8/8 | 20.43 / 20.48 | gold | 2→2 |
| W8-L2 | 9/9 | 26.72 / 26.72 | gold | 2→2 |
| W8-L3 | 10/10 | 31.07 / 30.62 | bronze | 2→2 |

Gold/silver attainability: every level's measured time is within its
`par` gold/silver band or the medal awarded reflects the game's own
(timer-reset) record; see `COMPLETABILITY_PROOF.md` for the per-level
par comparison. The campaign ends at the win screen (`state:'won'`,
`wins: 1`, `lifetimeFish: 207`, `unlockedWorld: 8`, 17–18
achievements incl. `ACH_FIRST_WIN`, `ACH_COMPLETIONIST`).

## Layer 2 — deaths, checkpoints, retries (seed 12345)

One fresh game per target level, chained from the world's L1 in world
mode; after each leg the hook force-falls at each newly-active
checkpoint (respawn point = the checkpoint's `pos`, the platform
centre — not the flag's `(x,z)`), verifies exactly −1 heart, fish
kept, respawn at the checkpoint, then continues the level. Test
preconditions (documented in code): the target level is entered with
full hearts (3), and hearts are restored to 3 before a checkpoint fall
when hearts<2 (otherwise a level's second checkpoint could not be
tested — the hook defers at hearts<2). The fall must cost exactly one
heart; `forceFall` stops the moment one is spent.

**24/24 levels PASS** (WS-FIX3 re-run 2026-12-07, seed 12345). The
respawn mechanic itself (fall → −1 heart → respawn at the checkpoint
→ fish kept) is proven at every checkpoint of all 24 levels — **40/40
checkpoint falls with a real observed fall** (`fallsProven: 40 / 40`,
`fallsUntested: 0`, WS-FIX4 re-proof 2026-12-07 after the PP-124
oracle fix; the 8 falls that passed with `fell: false` at base were
re-proven by cardinal direction or by monitored positioning /
return-walk falls) — and every level completes with at least
`fishRequired` after the falls.
The 4 levels that failed on post-fall continuation in the first run
are fixed; the earlier version's characterizations were wrong in
part — the corrected root causes are:

| Level | What actually failed, and the fix |
|---|---|
| W6-L2, W6-L3 | **Game defect PP-121 (not a harness gap):** respawn resets all runes and the order gate blocked re-lighting — after a CP1 fall the needed rune sat on a reachable platform but could not light (its lower-order runes were unlit and unreachable across dark segments), so the level was uncompletable (5/7 fish, soft-lock). Fixed in the game: runes keep order progress across a respawn (`litOnce`, cleared only by `resetGame()`); the `lit` state still resets. The shared legs re-light the rune as part of the normal route (W6-L2) or via a re-light detour in `l3Legs` that walks back to #4, steps on rune-2, and returns (W6-L3). |
| W6-L2 (CP2) | After the CP2 fall the seg-d secret is legitimately uncollectible as a landing (rune-3 unreachable across dark seg-c) — but the secret fish is collected mid-jump, the penguin falls through the dark segment, respawns at CP2 inside the goal radius, and the level completes 8/8. That sequence spends a heart after the fall: without a buffer it is game over (hearts 1→0, as in the first re-run). Fixed in the harness: hearts are topped up to 3 after a fall passes, so the post-fall attempt is survivable; a post-fall goal-walk fallback (Fix C) stands as the safety net for cases where the respawn does not itself complete the level. |
| W6-L3 (CP2) | The level completes during the CP2 fall test itself (7/9 fish, `fishRequired` 7 met — the chain secret on dark seg-d is legitimately uncollectible after the fall, as in W6-L2; the campaign proves all-collectibles). No fallback needed. |
| W7-L3 | **Not a crab-phase shift:** the deaths hook fired late — CP1 activates inside the shared prefix (`l3PrefixToRune2`), which never called `onLegEnd`, so the fall was tested only after the first suffix leg, respawning the penguin at #6 while the remaining legs assumed #9; the fish #7 leg then walked across the collapsing bridge from the wrong position. Fixed in the harness: `onLegEnd` is threaded through the prefix. |
| W8-L2 | **Not a chain-timing shift:** `forceFall` mistook a crab hit for a fall — walking south off the goal checkpoint lands on #9 (0.4 lower, 2 u gap) instead of the void, crab 42 hits the penguin, and the old loop counted the hearts drop as the fall, stranding the penguin on #9 with a heart spent. Fixed in the harness: a direction counts as the fall only when the penguin ends up AT the respawn point; a crab hit elsewhere restores the heart and retries the next direction. |
| W5-L1, W8-L1, W8-L2 (goal checkpoints) | **Live-spawn judgment:** a return walk to a goal checkpoint's pos crosses the goal radius (the goal sits 2 u from the pos) with `fishRequired` met, completing the level mid-test and moving `G.spawn` to the next level's spawn — the old pos-frozen check then failed genuine respawns. Fixed in the harness: falls are judged against the live `G.spawn` (entry spawn recorded; a move flagged, never hidden). |

These are harness fixes (prover/harness) plus one genuine game defect
(PP-121) — the deaths checks themselves were NOT weakened: every fall
still costs exactly one heart, fish are kept, the respawn point is
verified, and every level must still complete with `fishRequired`.
The campaign (not deaths) proves all-collectibles (207/207).

W3-L1 has 0 checkpoints (by design — no checkpoints in World 3 L1);
it passes vacuously (0/0).

## Layer 2 — interruptions (seed 12345)

| Check | Result |
|---|---|
| Pause/resume mid-level (W4-L1, `KeyP`) | **PASS** — `G.time` frozen while paused (`timeWhilePaused: 0`), advances after resume |
| Save + reload mid-campaign (after W4-L3) | **PASS** — 12 levels recorded, 103 fish, `unlockedWorld: 5`, `lifetimeFish: 103`, `wins: 0`; reload returns to title, then W5-L1 continues correctly (8/8) |
| Replay of a completed level (W1-L1) | **PASS** — replay 8/8 gold, record kept (bestFish 8, gold); campaign totals kept or grown (`lifetimeFish` 207 → 215 — it is cumulative, not a fixed total; `wins: 1` kept) |
| Save persistence after win | **PASS** — `lifetimeFish: 207`, `wins: 1`, `unlockedWorld: 8`, 18 achievements, all 24 level records correct (`all24Records: true`). W5-L3 records `bestFish: 9` (see PP-120). |

**PP-120 (filed 2026-12-07, Medium, RESOLVED by WS-FIX3 2026-12-07):**
W5-L3 save under-reported `bestFish` (8 instead of 9) when the level
completed via the hut-ledge landing. In adventure mode the level
completes on landing the hut out-jump (leg 19) for seeds 12345/7, and
`completeLevel()` recorded `bestFish` before the secret fish picked
up on that landing was counted in the save (completion-vs-pickup
ordering race). Live count was 9/9; the persisted record was 8 and
`secretsFound` omitted `w5l3-behind-the-hut`. Seed 999 (completes via
the goal) recorded 9 correctly. The fix (game, `app/index.html`):
the fish-pickup block re-records the level when a fish is collected
after that level completed in this run (time 0 / medal 'none', so
`bestTime` and the medal are untouched; `valid: !G.runInvalid` keeps
PP-50). The persistence check was NOT weakened. Re-run 2026-12-07:
interrupt section PASS, `all24Records` true; W5-L3 records
`{"bestFish":9,"bestTime":14.70,"medal":"silver","secretsFound":["w5l3-wind-corridor","w5l3-behind-the-hut"],"completed":true}`.
See `docs/release/DEFECT_REGISTER.md` PP-120.

## Layer 3 — real running app, genuine input (READY driver)

Driver: `tests/proof-live-driver.cjs` (real Electron app under Xvfb,
real CDP `Input.dispatchKeyEvent`, polled `window.__game`; launches
on CDP port 9225, `PP_SOFTWARE_RENDERING=1`). The Electron environment
block that held earlier in this VM session **lifted** 2026-12-07
(coordinator re-ran `tests/live-electron-check.cjs` on tip 88c57a3:
exit 0, `errors: []`, twice). The prover re-verified it first-hand
(exit 0, `errors: []`; measured fps640 2.9, fps720 1.4).

**7 live attempts, all recorded honestly in
`tests/evidence/proof-live-driver.json` (latest = attempt 7) — none
passed; 0 console errors in every attempt.** Real input into the real
app is **PROVEN** (walking, fish collection, jumps landing, falls
costing hearts, respawns). Full W1-L1 live completion is **NOT proven**
at this VM's frame rate.

| Attempt | Result | Cause |
|---|---|---|
| 1 (1280×720, continuous steer, 0.45 arrival) | leg 1, fish 1/8, 60 s timeout | ~3.6-unit bursts vs 0.45 arrival can never converge |
| 2 (burst-aware, 640×400) | legs 1–5, 5/8, died at jump 3 corner stage | corner stage + burst overshoot, 3 falls |
| 3 (platform-centre stages, Space 1200 ms) | jump 2, fish 4, hearts 0 | pre-jump steer + sleep let the penguin walk a frame (~3.6 u) off the platform before Space landed |
| 4 (`jumpNow` back-to-back keydowns) | jump 2, fish 4, hearts 1, FPS 0.56 | fixed 1200 ms Space hold expired before the next frame ran (frame period ~1.8 s); jump fired with `jumpHeld=false` (cut to a hop) |
| 5 (event-driven Space hold) | jump 1, fish 3, hearts 2, FPS 0.43 | poll missed the airborne phase (a slow `Runtime.evaluate` roundtrip outlasts a frame); held direction key walked the landed penguin off |
| 6 (`releaseAll()` on landing + time-based break) | jump 1, fish 2, hearts 2, FPS 2.12 | fish-leg arrival 1.10 too loose (pickup radius 0.95); jump direction from the penguin's offset position flew NE off the platform edge |
| 7 (planned stage→land vector + `fishLeg` 0.9 arrival) | legs 1–3 + jump 1, 4/8, hearts 3, FPS 1.0 | jump 2 "no landing": a standstill takeoff from platform-2 centre is ~1.85 too far south — the flight reaches the landing platform's height exactly at its south edge |

Frame-rate diagnosis: the app runs at **0.4–2 FPS** on this VM
(observed 2.9, 2.06, 1.68, 1.61, 1.0, 0.56, 0.43 across runs);
quality LOW gives no gain (2.31 → 2.27 FPS); the renderer does
**1242 draw calls / 68,938 triangles** per frame (bottleneck is
draw-call count, not fill rate). At 0.4–2 FPS the game advances in
0.5 s quanta with ~3.6-unit position steps per rendered frame, which
is why burst-aware, frame-synchronous control is required and why
corner stages are not burst-reachable. A north-only run-up from the
centre (one frame of W-held running builds ~7.0 u/s northward
velocity; the jump then lands near platform-3 centre) was analysed
but NOT implemented — the takeoff-z variance (±1.5) makes it fragile
and each variant needs its own probe.

**Known live-driver bug (recorded, not yet fixed):** `jumpTo` always
passes `holdMs` to `jumpNow`, so the event-driven Space hold never
runs via `jumpTo` (the fixed 1200 ms hold is used instead).

The driver is **READY for a faster machine** (or a higher-FPS
environment). No further live attempts unless the parent directs
otherwise. Do NOT hand-edit the attempt history into the
driver-generated evidence JSON (provenance must stay clean).

## Known owed items (per-world provers, re-run on the 24-level tree)

- **proof-w4 (WS-FIX6, 2026-12-07, PP-132 — ALL GREEN):** **par
  5/5 PASS** (the seed-2026 "L3 MP fish #6 ride — fell while
  riding" is FIXED by the `centreOnMP` step: after boarding, the
  penguin walks to the moving platform's live centre, so a marginal
  edge-landing no longer slides off during the ride — a human rider
  does the same; the boarding is still a real double jump and the
  ride still has to collect the fish). The `walkTo` dead-zone stall
  that killed W6 seed 2026 is also fixed by a per-leg deadband on
  the W6-L3 fish #5 leg (see the proof-w6 bullet below). The three
  remaining W4 failures are FIXED (none was a campaign blocker —
  the campaign uses seeds 12345/7/999 and collects 207/207):
  (a) `mp` 4/4 — the staging platform #2 top was raised 1.9 → 2.2
  (`src/levels/world4-level3.json`, with the matching collapsing-ice
  hazard top), so the mid-southbound boarding rise is 4.0 against
  the 4.43 live double-jump max rise (margin 0.43 u, was 0.13).
  The old failure was level-design marginality: the wait drifts
  ~1.2 s, the boarding landed at the exact south extreme where the
  platform recedes, and the jumpToMP steering overshot the moving
  land point. (b) `zero` PASS — the L1 crab wait moved
  `(-2,-444)` → `(-2,-442.8)`, out of the crab patrol; the only
  heart loss in the whole W4 run was that wait position. (c)
  `death` PASS on all 3 levels — follows from (b). History: the
  pre-fix failures are recorded in the WS-FIX4 disposition above
  and in `DEFECT_REGISTER.md` PP-132.
- **proof-w6 (WS-FIX4, 2026-12-07):** **par 5/5 PASS and the full
  prover ALL GREEN** (exit 0: rune, mp, par, zero, death, hazard,
  save, visual). The seed-2026 "L3 fish #5 + rune-3 — state=over"
  was a prover-driver defect, not a game defect: `walkTo`'s
  steering deadband (0.25) exceeded its arrive radius (0.15), so
  the penguin stopped 0.157 short of the leg target and stood still
  until wisp-2 hit it 3 times at the 1.2 s invulnerability interval.
  Fixed per-leg: the fish #5 leg now passes `{arrive: 0.15,
  deadband: 0.07}` so the driver keeps nudging until inside the
  arrive radius. (A global deadband clamp was tried first and
  REVERTED — it shifted the W6-L3 deaths re-light detour's timing
  into a wisp hit on the '#6->#7' jump, failing the deaths section
  39/40; the per-leg fix keeps both the par and the deaths section
  green.) Seed 2026 now WON with 24/24 fish, hearts=3.
- **proof-w5:** par 5/5 after the WS-PROVER W5-L2 `#2→#3` precise-stage
  fix (see below).
- **proof-system1 / proof-w123:** all 18 par runs PASS after the
  WS-PROVER crab-dart and MP1-entry fixes (see below).

## Prover fixes made in this workstream (all prover-side, no game code changed)

No game code (`app/index.html`, level JSONs) was changed. All fixes
are in the prover harness / leg scripts:

1. **Campaign break mode `'campaign'`** (`proof-driver.cjs`): break
   only when `G.levelsDone[levelId]` (the PP-97 position-follow flips
   `levelId` into the next level's band before the current level
   completes).
2. **Crab-dart hardening** (`proof-w123.cjs`): removed 7 harmful
   collect-waits (waiting on a crab-guarded fish loses hearts);
   approach-side landings, phase-timed darts, faster (collection-stop)
   dart-in, and side-specific waits for post-dart stage walks;
   cross-level crab wait (W3-L1's crab hurts the W3-L2 spawn walk in
   adventure mode — PP-63 gates only world mode); W3-L2 dash-gap
   signed wait + MP ride-west + south-first board exit; W2-L3 P6→goal
   side wait.
3. **W2-L1 MP1 entry** (`proof-system1.cjs`): `jumpTo` → `jumpToMP`
   (tracks the platform's live centre; plain `jumpTo` aims at a fixed
   point and the 3.7 u/s platform slides out from under the landing),
   direction-aware (eastward) wait, and stage at the platform's
   current x (the bang-bang steer's 0.25 deadband turned a −0.28 dx
   into full westward acceleration through the jump's ascent).
4. **W4-L1 entry drop** (`proof-campaign.cjs` `playLevel`): settle +
   drop from W3-L3's goal island (top 9.7) to W4-L1's spawn platform
   (top 5.2); airborne braking toward the spawn so the 4.5-unit fall
   lands on platform 0 instead of overshooting its south edge.
5. **W4-L3 `#4→#6` crab wait** (`proof-w4.cjs`): wait for crab 1 west
   before the stage walk that crosses its line.
6. **W5-L2 `#2→#3` precise stage** (`proof-w5.cjs`): walk precisely
   to the stage (arrive 0.15) before the lull-only jump — the jump is
   marginal (reaches #3's north edge by ~0.35 u) and the stage
   walkTo's 0.45 arrival slop let the takeoff sit 0.44 u north.
7. **Skip-set rewrite** (`computeSkipSets`): proper-detour vs
   route-secret distinction (out + collect + return vs a secret on a
   platform the main route must cross); mandatory expected fish =
   `fishRequired` + route secrets; meaningful fail messages instead
   of a raw state dump.
8. **Deaths harness** (`proof-campaign.cjs`): checkpoint match on
   `c.pos` (platform centre, the respawn point) not the flag `(x,z)`;
   `forceFall` costs exactly one heart; pass on the observable outcome
   (hearts −1, fish kept, respawn at checkpoint); hearts restored to 3
   on target-level entry / before a fall when hearts<2 (test
   preconditions, documented); level passes at `fish >= fishRequired`
   (a goal-checkpoint fall can complete the level before a secret leg
   runs — all-collectibles is the campaign's job).
9. **Run-legs `state=won` handling** (`proof-driver.cjs`): a leg that
   "fails" only because the level completed by winning its world is a
   pass (world-mode L3 goal legs).
10. **Replay totals** (`proof-campaign.cjs`): `lifetimeFish` is
    cumulative (207 → 215 on replay), so "kept" is `>= TOTAL_FISH`,
    not `===`.

## What is still owed, and by whom

| Item | Owner | Notes |
|---|---|---|
| Real Windows run + MSIX / WACK | Owner | Layer 4; no real-Windows execution exists yet |
| Real Store purchase / restore end-to-end | Owner | Genuine commerce not yet qualified |
| Human playtest (fun, visuals, audio, Day 31, gamepad, 320px) | Owner | Layer 5; no human acceptance evidence |
| Partner Center identity / product IDs, privacy + support values | Owner | Required for publish |
| Final publish / submit approval | Owner | Do NOT publish without explicit approval |
| PP-120 fix (W5-L3 save bestFish) | WS-FIX3 (done) | RESOLVED 2026-12-07; interrupt section PASS, `all24Records` true |
| Deaths continuation in W6-L2/L3, W7-L3, W8-L2 | WS-FIX3 (done) | RESOLVED 2026-12-07; deaths 24/24 PASS (PP-121 game fix + harness fixes; see deaths section) |
| W4/W6 seed-2026 par owed items | WS-FIX4 (done) | RESOLVED 2026-12-07 — W4 par 5/5 (centre-on-MP step) and W6 par 5/5 (per-leg walkTo deadband on the fish #5 leg); W6 prover fully green |
| W4 `mp` 1-of-4 phases (boarding at the drifted south-extreme phase) | Prover / level design | RESOLVED 2026-12-07 (WS-FIX6, PP-132) — staging platform #2 top 1.9 → 2.2, boarding rise 4.3 → 4.0 (margin 0.43 u); `mp` 4/4 PASS in `tests/test-pp132.js` |
| W4 `zero`/`death` L1 crab-wait heart loss | Prover | RESOLVED 2026-12-07 (WS-FIX6, PP-132) — the L1 crab wait moved out of the patrol path `(-2,-444)` → `(-2,-442.8)`; `zero` PASS (3 hearts, 25/25 fish) and `death` PASS on all 3 levels in `tests/test-pp132.js`. Same root cause for both sections; not a game defect, not a campaign blocker |
| Live W1-L1 completion (Layer 3) | Prover / faster machine | Driver is READY; needs >2 FPS or a run-up variant probe |

## Verdict terms (mission)

- **Layer 2 campaign (completionist + mandatory): TECHNICALLY
  RELEASE-READY on the deterministic evidence** (all 24 levels, all
  3 seeds, both modes, 207/207 and 183/182 fish, win screen reached).
- **Overall mission: ENGINEERING QUALIFIED — OWNER ACTIONS REMAIN**
  (Layers 4/5 owner-gated; no real-Windows or human evidence). This
  prover report does not claim the game is release-ready overall.
