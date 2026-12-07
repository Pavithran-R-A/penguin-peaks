# Penguin Peaks — Completability Proof (Phase D, mission doc §7)

**Repo:** Pavithran-R-A/penguin-peaks · **Branch:** `ws-proof` · **Base commit:** `98ddc0e`
(mission branch `release/penguin-peaks-commercial-v1`; regression suite 17/17 green at base,
re-run 2026-12-04, log `tests/logs/run-all-2026-12-04T16-15-54-617Z.log`.)

> **UPDATE — Full 24-level campaign proof (WS-PROVER, 2026-12-07).**
> The sections below (§1–§4) document the **old 3-world** System 1 /
> System 2 proof (2026-12-04) and are kept as history. The **current**
> proof is the **full 24-level campaign** in this section and in
> `docs/release/PROVER_REPORT.md` (the authoritative layer-status
> report). Prover base `88c57a3` (mission branch
> `release/penguin-peaks-commercial-v1`, 24 levels / 207 fish, suite
> 98/98 green, release gate PASS). Prover:
> `tests/proof-campaign.cjs`, evidence
> `tests/evidence/proof-campaign.json`, driver
> `tests/proof-driver.cjs`. Method: Node `vm` harness, real inline
> game JS, seeded RNG, fixed 60 Hz steps, genuine keyboard events
> only. No teleporting, no injected fish, no `winGame()` calls, no
> heart edits in the campaign runs.

## Full-campaign proof — 24 levels, 3 seeds (WS-PROVER, 2026-12-07)

Played as ONE adventure-mode game (`startGame()`, chaining via the
game's own `completeLevel()`), 3 seeds (12345 / 7 / 999), legs reused
from the per-world provers. Hearts persist across all 24 levels
(3 total, no restore on completion).

| Run | Seeds | Result | Fish | Hearts (end) |
|---|---|---|---|---|
| Completionist (all fish, incl. all secrets) | 12345 / 7 / 999 | **WON 3/3** | 207/207 each | 2 / 2 / 2 |
| Mandatory (fishRequired only) | 12345 / 7 / 999 | **WON 3/3** | 183/183, 183/183, 182/182 | 2 / 2 / 2 |

Mandatory expected totals are `fishRequired` summed (180) **plus route
secrets** (secret fish on a platform the main route must cross, collected
incidentally): W5-L2 fish 6 (all seeds); W5-L3 fish 7 (all seeds) and
fish 8 (seeds 12345/7 only — for seed 999 the hut secret is a proper
detour and is skipped). See `computeSkipSets` in
`tests/proof-campaign.cjs`.

### Per-level results (completionist, seed 12345)

`time` is the save record's `bestTime`; `measured` is `G.time` across
the level's legs. They differ in adventure mode because the PP-97
position-follow resets the medal timer when the penguin crosses into
the next level's band near the goal (e.g. W1-L2 record 2.38 s vs
measured 18.93 s); the medal is the game's own award on its own timer
and is reported as-is.

**WS-FIX4 (2026-12-07, F-01):** this table is regenerated from the
fixed tip (full suite, log
`tests/logs/run-all-2026-12-07T11-01-40-844Z.log`). The WS-PROD PP-97
follow-up had broken the adventure-mode timer (W1-L1 recorded 1.55 s
gold for a 30.33 s level; W2-L2 4.7 s gold, was bronze); the fix
snapshots the completing level's start time before the checkpoint
advance, so the recorded times now reproduce the pre-PROD table
(W1-L1 30.42 s gold, W2-L2 21.22 s bronze — exact). The one medal
change vs the pre-PROD table is W8-L3 (bronze → silver): its time
(30.95 s) crossed the 31 s silver par, 0.12 s faster than the
pre-PROD run (31.07 s) — ordinary run-to-run variation, not the fix
(W8-L3 is the last level; the checkpoint-advance reset never fires
for it). W1-L2's 2.38 s record is the unchanged band-adoption
artifact (see above), not the F-01 bug.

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
| W4-L3 | 9/9 | 29.48 / 29.48 | silver | 2→2 |
| W5-L1 | 8/8 | 19.97 / 19.97 | silver | 2→2 |
| W5-L2 | 9/9 | 18.02 / 17.98 | silver | 2→2 |
| W5-L3 | 9/9 | 14.70 / 16.30 | silver | 2→2 |
| W6-L1 | 7/7 | 26.88 / 25.32 | bronze | 2→2 |
| W6-L2 | 8/8 | 29.22 / 29.22 | silver | 2→2 |
| W6-L3 | 9/9 | 36.72 / 36.72 | silver | 2→2 |
| W7-L1 | 8/8 | 26.60 / 26.60 | silver | 2→2 |
| W7-L2 | 9/9 | 31.73 / 31.72 | silver | 2→2 |
| W7-L3 | 10/10 | 40.57 / 40.55 | silver | 2→2 |
| W8-L1 | 8/8 | 20.48 / 20.52 | gold | 2→2 |
| W8-L2 | 9/9 | 26.77 / 26.75 | gold | 2→2 |
| W8-L3 | 10/10 | 30.95 / 30.52 | silver | 2→2 |

Campaign ends at the win screen (`state:'won'`, `wins: 1`,
`lifetimeFish: 207`, `unlockedWorld: 8`, 17–18 achievements incl.
`ACH_FIRST_WIN`, `ACH_COMPLETIONIST`).

### Deaths, checkpoints, retries (seed 12345)

One fresh game per target level, chained from the world's L1 in world
mode; after each leg the hook force-falls at each newly-active
checkpoint (respawn point = the checkpoint's `pos`, the platform
centre), verifies exactly −1 heart, fish kept, respawn at the
checkpoint, then continues the level. **24/24 levels PASS**
(WS-FIX3 re-run 2026-12-07, seed 12345; re-proven by WS-FIX4 on the
fixed tip, full suite 2026-12-07). The respawn mechanic is proven at
every checkpoint of all 24 levels — **40/40 checkpoint falls with a
real observed fall** (`fallsProven: 40 / 40`, `fallsUntested: 0`) — and
every level completes with at least `fishRequired` after the falls.
**Caveat (WS-FIX4, PP-124):** at base, 8 of the 40 falls passed with
`fell: false` on a heart spent elsewhere; the oracle was strengthened
so a fall counts only when actually observed, and all 40 were
re-proven (see `DEFECT_REGISTER.md` PP-124 and `PROVER_REPORT.md`).
The 4 levels that failed on post-fall continuation in the first run
are fixed: W6-L2/L3 were a genuine game defect (PP-121 — respawn
rune reset + order gate soft-locked the level after a CP1 fall;
fixed in the game with `litOnce` order progress, plus a re-light
detour in the W6-L3 shared legs); W7-L3 was a late hook firing (the
CP1 fall was tested only after the first suffix leg — fixed by
threading `onLegEnd` through the prefix); W8-L2 was `forceFall`
mistaking a crab hit for a fall (fixed: a direction counts only when
the penguin ends up at the respawn point); goal-checkpoint falls are
now judged against the live spawn (the level can complete mid-test,
moving the spawn to the next level). See `PROVER_REPORT.md` for the
corrected root causes — the "harness gap" / "crab-phase" /
"chain-timing" labels in the earlier version were wrong in part.

### Interruptions (seed 12345)

| Check | Result |
|---|---|
| Pause/resume mid-level (W4-L1, `KeyP`) | **PASS** — `G.time` frozen while paused, advances after resume |
| Save + reload mid-campaign (after W4-L3) | **PASS** — 12 levels recorded, 103 fish, `unlockedWorld: 5`; reload returns to title, then W5-L1 continues (8/8) |
| Replay of a completed level (W1-L1) | **PASS** — replay 8/8 gold, record kept; `lifetimeFish` 207 → 215 (cumulative, not a fixed total), `wins: 1` kept |
| Save persistence after win | **PASS** — `lifetimeFish: 207`, `wins: 1`, `unlockedWorld: 8`, 18 achievements, all 24 records correct (`all24Records: true`). W5-L3 records `bestFish: 9` (PP-120 RESOLVED by WS-FIX3 2026-12-07). |

### What is proven vs blocked

- **Proven (deterministic, category (a)):** the full 24-level
  campaign is completable end-to-end (completionist + mandatory, 3
  seeds, 207/207 and 183/182 fish); deaths/respawn at every
  checkpoint (24/24 full continuation, respawn proven at all 24);
  pause/resume, save+reload, replay, save persistence after win
  (`all24Records` true).
- **Blocked / open:** Layer 3 live W1-L1 completion (driver READY,
  0.4–2 FPS on this VM); Layers 4–5 (packaged Windows, human
  acceptance) owner-gated. PP-120 and the deaths continuation gaps
  are RESOLVED (WS-FIX3 2026-12-07). See `PROVER_REPORT.md` for the
  layer table and owners.

---

**Proven:** 2026-12-04 — System 1 COMPLETE and all green (see §1). System 2
real-application runs (category (c)) PARTIAL (see §3): the real-app
driver demonstrates the individual mechanics (walks, fish pickups, the
(0,−9.5) jump, one (−3.5,−17) jump landing) but the full 20-fish
real-application chain is NOT yet proven on this VM — the jump takeoff
variance (documented in §3) blocks it. The November 20/20
real-application input-driven win (category (c); VERIFICATION.md §2 /
STATUS.md, 2026-11-27, 222 s, 0 console errors) stands as prior
real-application evidence on the older M2 tree, not on the current tree.

**Verification terminology:** System 1 is a **deterministic gameplay
proof (category (a))** — the Node VM harness prover. System 2 is
**real application input-driven completion (category (c))** — the real
Electron app on this Linux VM, driven over CDP. Neither is a
playthrough of the packaged Windows application (category (d)). See
`VERIFICATION_TERMINOLOGY.md` for the canonical definitions.
**Method:** two independent systems. System 1 drives the REAL game JS (inline
`index.html`, loaded in a Node `vm` harness with seeded RNG and a controlled
60 Hz fixed-step clock) using ONLY keyboard events (`keydown`/`keyup` →
`activeCodes` → `step()`). System 2 drives the REAL Electron app over CDP
with REAL `Input.dispatchKeyEvent` / `dispatchMouseEvent` events.
**Forbidden everywhere, and not done anywhere:** teleporting the player,
injecting collectible counts, calling `winGame()` directly, modifying hearts,
bypassing mechanics. State is READ ONLY (`window.__game`) for steering.
A synthetic state-based win is not a real-application input-driven
win (category (c)) — every win below is a `state:'won'` reached by
walking/jumping/dashing to the flag with the required fish, in the real
physics.

## Results table (§7 items)

| §7 item | System 1 — deterministic gameplay proof (category (a)) | System 2 — real application (category (c)), CDP |
|---|---|---|
| (a) Normal 20-fish victory, clean launch | 24/24 route WON on 3/3 seeds (the 20-fish win is a prefix of it: the flag is reached at 20 fish in mode (a)'s route) | **NOT PROVEN — best 5/20 fish in the real app** (see §3) |
| (b) All-24-fish run | **PASS — 3/3 seeds WON 24/24** (12345: 53.5 s, 2♥; 7: 51.98 s, 2♥; 999: 55.52 s, 1♥) | **NOT PROVEN in the real app — blocked on the (a) jump chain** (see §3) |
| (c) Death + checkpoint recovery | **PASS** — 3 falls, hearts 3→2→1→0, respawn at CP1 (0,1.2,−32) twice, game over on the 3rd | **NOT PROVEN in the real app — blocked on the (a) jump chain** (needs the W1 legs to CP1) |
| (d) Double-jump routes | **PASS** — ledge (0,−55) reached, apex +3.83 (theory 3.99), fish collected, on all 3 seeds | **NOT PROVEN in the real app** (ledge leg not reached; driver exists in mode (b)) |
| (e) Dash routes | **PASS** — spur (−12,−85) crossed 7.5 gap both ways, dash-back landed, on all 3 seeds | **NOT PROVEN in the real app** (spur leg not reached; driver exists in mode (b)) |
| (f) Moving-platform transitions | **PASS** — MP1 entry/exit + MP2 entry/exit land, incl. riding fish (0,−51) / (0,−93), on all 3 seeds | **NOT PROVEN in the real app** (MP legs not reached; driver exists in mode (b)) |
| (g) Belly-slide control | **PASS** — slide 9.04–10.41 u/s (> 7.2 run), steered, braked 10.2→5.18, ends on release, 3/3♥ | **NOT PROVEN in the real app** (slide leg not reached; driver exists) |
| (h) Individual-world completion | **BLOCKED-ON-PP-11** — W2 max 16/16 fish, W3 max 8/8, flag warned, no win (see §4) | **NOT PROVEN in the real app — blocked**: mode (h) needs a mode-(b) win profile to unlock W2/W3 (no win exists yet); the PP-11 block itself is proven in System 1 |
| (i) Save persistence after close + reopen | save verified in the deterministic gameplay proof (bestZone [8,8,8], lifetimeFish 24, wins 1, bestTime, unlockedWorld 3, 7 achievements) | **NOT PROVEN in the real app — blocked**: mode (i) compares against a mode-(b) win save (no win exists yet) |
| Micro: single-jump apex | 2.03 measured, 2.12 theory (all 3 seeds, 15 jump legs each) | 1.89–2.03 measured in the real app (polling artifact — see §3); theory 2.12 |
| Micro: double-jump apex | 3.83 measured, 3.99 theory (all 3 seeds) | not measured in the real app (ledge not reached) |
| Micro: dash gap | 7.5 crossed vs 10.3 theory range (5.8 + 25×0.18) | not measured in the real app (spur not reached) |

## 1. System 1 — deterministic simulation

**Driver:** `tests/proof-system1.cjs` · **Evidence:** `tests/evidence/proof-system1.json`
(generated 2026-12-04T16:50:53Z; method: harness vm, real inline game JS,
seeded RNG, fixed 60 Hz steps, keyboard events only). **Exit code 0** on the
final run; the full suite was re-run twice consecutively with identical
pass/fail outcomes.

### 1a. 24-fish route (seeds 12345 / 7 / 999)

| Seed | Result | Fish | Hearts | Game time | Frames |
|---|---|---|---|---|---|
| 12345 | **WON** | 24/24 | 2/3 | 53.5 s | 3210 |
| 7 | **WON** | 24/24 | 2/3 | 51.98 s | 3119 |
| 999 | **WON** | 24/24 | 1/3 | 55.52 s | 3331 |

All three wins end at the flag (pos ≈ (−2.36, 5.2, −114.9)), `bestZone [8,8,8]`,
`lifetimeFish 24`, `wins 1`, `unlockedWorld 3`, achievements
`ACH_FIRST_CATCH`, `ACH_WORLD_FEAST`, `ACH_DOUBLE_JUMP`, `ACH_DASH`,
`ACH_COMPLETIONIST`, `ACH_FIRST_WIN`, `ACH_SPEEDY`. Every leg (50+ per run)
is logged with fish/hearts/position/crab positions; no leg failed on any
seed in the final runs. Console errors: 0. Exceptions: 0.

Route notes (all verified in the legs, not assumed):
- All 24 fish are reachable by walking/jumping/dashing/sliding only. The
  (0,−51) and (0,−93) fish ride ON the moving platforms — collected by
  standing still while the platform carries the penguin past x=0 (after
  first centring on the fish's z; boarding at z=−49.6 is 1.4 from the fish
  and never collects it — fixed in the driver, not the game).
- The (−4,−60) platform is guarded by crab 1 (x=−4, z −61.4..−58.6) AND a
  spike at (−1.8,−60). The only safe southward lane is x=−2.9 (spike dx 1.1,
  crab dx 1.1 — safe from both at any z), entered from x=−3.2 after waiting
  for the crab at its south extreme, with tight steering (0.05 deadband)
  and a 0.25 s settle — the default 0.25 deadband oscillates ±0.3, wider
  than the 0.15-wide lane, and killed two earlier seeds on the spike.
- The (−4,−60) fish sits on the crab's home square: it is collected by a
  staged dart (wait for the crab at its north extreme, in and out in
  ~0.5 s; the crab needs ~0.9 s to return).
- The ledge (0,−55) needs the double jump (+2.8 up, apex 3.83); the
  (4,−67) stage is reached along the south edge from the same golden lane.
- The flag approach is from the north to (−1.5,−115): inside the 3.2 win
  radius, 2.5 from the (−3,−117) spike (the old approach point IS the
  spike), 2+ north of crab 3's line. The (3.5,−119) fish is collected via
  a detour north of the win radius and around the east edge (x=5).

### 1b. Death + checkpoint recovery — PASS

| Fall | Fell | Hearts | Fish | State | Respawn pos |
|---|---|---|---|---|---|
| 1 | yes | 3→2 | 8→8 | playing | (0, 1.2, −32) = CP1 ✓ |
| 2 | yes | 2→1 | 8→8 | playing | (0, 1.2, −32) = CP1 ✓ |
| 3 | yes | 1→0 | 8→8 | **over** | — (game over mid-fall, no respawn) |

Falls are deliberate southward walks off the CP1 island (from (3.5,−34),
then straight south from the respawn point). Fish are preserved across
falls; hearts decrement exactly once per fall.

### 1c. Individual worlds — BLOCKED-ON-PP-11 (expected)

| Start | Fish collected | Max possible | Hearts | Flag warned | Win? |
|---|---|---|---|---|---|
| World 2 (CP1) | 16 | 16 | 2/3 | yes | **no** |
| World 3 (CP2) | 8 | 8 | 2/3 | yes | **no** |

World 2 collects all 16 fish available from CP1 (W2 8 + W3 8) and World 3
collects all 8 available from CP2 — and neither can win, because the
victory requirement stays at 20 fish (`flagWarned=true` at the flag in
both cases). This is PP-11 exactly as predicted: starting a single world
cannot reach 20 fish. **Not faked, not passed.**

### 1d. Belly slide — PASS

Run 7.2 u/s → slide 9.04–10.41 u/s (accelerating toward 11) → steered
north (`slideDir` [−1,0] → [−0.98,−0.2]) → braked 10.2→5.18 u/s (< 65%) →
`sliding=false` after release. 3/3 hearts.

### 1e. Micro-measurements (mathematical reachability)

- Single jump: apex **2.03** vs theory 2.12 (`10.5²/(2·26)`); plain-jump
  range ≈ 5.8 flat — every required single jump in the route is ≤ 5.5
  to a ≤ +0.4-higher platform.
- Double jump: apex **3.83** vs theory ≈ 3.99 — clears the +2.8 ledge
  with 1.0 to spare.
- Dash: 7.5 gap vs theory range 10.3 (5.8 + 25×0.18) — 2.8 margin.
- Moving platforms: MP1 (x-axis, range 3.4, speed 1.1) and MP2 (range 3.8,
  speed 1.35) entries/exits land on all seeds; exit windows are phase-gated
  on the platform's current x.

## 2. Game observations (not blockers, recorded for the parent)

1. **World-start spawn sits on a checkpoint crab's patrol line** with no
   spawn invulnerability: a World 2/3 start routinely arrives with 2/3
   hearts without the player moving.
2. **Fish can be collected mid-fall**: falling north off the spawn platform
   passes over the (0,−9.5) platform close enough (dy < 1.3) to collect its
   fish without landing (observed live in the smoke test: 2 fish from a
   blind northward walk that fell twice). Respawn does NOT reset taken
   fish, so this cannot farm the counter — it is a one-time pickup per run.
3. **Fall-1 spike trap**: the direct southward fall line from CP1 at x=2.5
   passes 0.99 from the (1.2,−24) spike (hurt radius 1.0) — a 1 cm margin
   failure that cost a heart in an earlier driver version; the route falls
   at x=3.5 instead.
4. **No safe passage east of the (−1.8,−60) spike**: the platform ends at
   x=−1.5, inside the spike radius — the x=−2.9 golden lane is the only
   southward route on that platform.

## 3. System 2 — real application input-driven completion (category (c), CDP)

System 2 drives the real Electron app on this Linux VM. It is
category (c): real application input-driven completion — not a
playthrough of the packaged Windows application (category (d)).

**Driver:** `tests/proof-live.cjs` (rebuilt 2026-12-04 from the in-repo
`tests/live-electron-check.cjs` pattern — the November CDP drivers
`route-v3.mjs` etc. are no longer on disk; only their logs survive in
`VERIFICATION.md`/`STATUS.md`) · **Evidence:**
`tests/evidence/proof-live-<mode>.json` + `proof-live-<mode>-*.png` ·
**Environment:** own Xvfb `:110`, CDP port `9250`, 640×400,
`PP_SOFTWARE_RENDERING=1`, fresh `PP_TEST_USER_DATA` profile per attempt
(modes h/i reuse a copy of the mode-b profile). **Graphics:** the live
runs set the game's OWN settings to Low quality + 50% render scale (the
in-game settings panel's `quality`/`renderScale`, applied via the exposed
`save`/`persist`/`applySettings`) — a graphics configuration only; it
does not touch physics, fish, hearts, or the win condition. It lifts the
game-time rate from 0.669 (default quality) to 0.94–1.28, but the frame
time stays ~0.4 s real (see the blocker below). A 320×200 window was
tried and rejected: the start button's rect (y=468) falls outside a
200 px window and the game never starts.

Smoke test (`tests/proof-live-smoke.cjs`,
`tests/evidence/proof-live-smoke.json`): title "Penguin Peaks — 3D
Platformer", game present, real mouse click on Start → `state:'playing'`,
real KeyW walk north (pos (0,0,−5.07), speed 7.2), **game-time rate 0.669**
(6.7 s game time in 10 s real), rAF 2.4 fps (SwiftShader on the VM —
a render floor, not a game-logic rate), **0 console errors**.

### 3a. Mode (a) — 20-fish victory: NOT PROVEN in the real app (best 5/20 fish)

~20 mode-(a) attempts were run 2026-12-04 across a full day of driver
iteration (evidence `tests/evidence/proof-live-a.json`, latest run:
2 attempts, both fish 4, both failing at a W1 jump; best run overall:
fish 5, failing at the (3.5,−24) jump). **0 console errors in every run.**

Legs that pass in the real app, consistently (dozens of runs):
- W1 spawn fish W (−5,4), E (5,0) — walked to and collected (coast-in +
  game-time tap; see the driver notes below).
- Recenter (0,2) + (0,−4) fly-by — the (0,−4) fish is collected on the
  pass-through (it is 1.5 from the spawn platform's north edge, so it is
  never a stop — a stop there coasts off the edge).
- W1 jump to (0,−9.5) — lands on the (0,−9.5) platform and collects the
  fish in the majority of runs (landings recorded at (0.13,−11.21),
  (0.02,−11.49), (−0.12,−9.88), (0.09,−9.91), (0.01,−10.61)); single-jump
  apex measured 1.89–2.03 live (theory 2.12).

Legs that pass in the real app, once each (demonstrated, not repeatable on demand):
- W1 jump to (−3.5,−17) — landed once (debug run, apex 2.03, landing
  (−5.73,0.6,−14.71)); the (−3.5,−17) fish was then collected by the
  following stage walk (fish 4→5). That run then failed at the
  (3.5,−24) jump.

The blocker — W1 jump takeoff variance (measured, not assumed):
- The VM's frame time is ~0.4 s real (≈0.5 game-s at rate >1), so one
  frame elapses between the jump keydown being dispatched and the game
  processing it. The penguin runs 2.5–3.6 units in that time at 7.2 u/s.
  The jump stages sit 1.0–2.0 from their platform edges and the coyote
  window is 0.16 s (1.15 units), so the takeoff lands anywhere from on
  the stage to 2+ past the edge — past coyote, the jump never fires and
  the penguin falls. The (−3.5,−17) jump failed this way in 8/8 attempts
  in one 4-attempt run and 2/2 in the latest run; the (0,−9.5) jump fails
  the same way whenever the takeoff-velocity gate has to turn the
  penguin (its turn + the keydown latency carry it past the edge).
- Contributing facts, all measured in the driver (see the comments in
  `tests/proof-live.cjs`): the game's velocity lerps toward input × 7.2
  at 22/s, so speed is effectively binary (0 or 7.2); a keydown and the
  next iteration's keyup dispatched within one rAF interval are both
  processed between frames, so the game never sees the key held (a
  0-frame tap); the coast from 7.2 covers only ~0.5 units (14/s
  friction), so a coast-in from 2.4 stops the penguin ~1.9 short and a
  fixed 2.4-unit tap cannot land in a 0.9 window 1.3 from an edge.
- Fixes tried and their outcomes (all in the driver, all logged):
  fly-by jumps (best), stopped jumps (worse — the tap oscillates off
  edges), landing-based approach conditions (worse — stage walks fell
  or timed out), stage positions moved to ~2.0 from edges (no change),
  Space hold 0.4→0.6→1.0 s (the measured apex 1.89–2.03 is a polling
  artifact — the polls straddle the sharp apex — not a reliable cut
  diagnostic), poll interval 80→30 ms (no change), Low graphics +
  50% render scale (rate 0.669→0.94–1.28, frame time unchanged).
- The November driver passed the same jumps on a fast machine (60 fps,
  ~0.02 game-s latency). The game is not at fault — System 1 proves the
  route with the real physics — the VM's frame time is. A
  real-application chain (category (c)) needs either a faster machine
  (real hardware) or a driver that fires jumps from a stopped,
  calibrated position (not yet built).

| Mode | Result |
|---|---|
| (a) 20-fish victory, clean launch | **NOT PROVEN** — best 5/20 fish; (0,−9.5) jump passes most runs, (−3.5,−17) passed once, (3.5,−24) never passed in the real app |
| (b) All-24-fish run | **NOT RUN** — needs the (a) chain; driver exists and is ready |
| (c) Death + checkpoint recovery | **NOT RUN** — needs the W1 legs to CP1; driver exists and is ready |
| (d–g) Double-jump / dash / moving-platform / slide | **NOT PROVEN in the real app** — legs exist in the mode-(b) driver, not reached |
| (h) Individual-world completion | **NOT RUN** — needs a mode-(b) win profile to unlock W2/W3; the PP-11 block itself is proven in System 1 (§1c, §4) |
| (i) Save persistence after close + reopen | **NOT RUN** — needs a mode-(b) win save to compare against |

Console errors across all live runs: **0**. Exceptions: **0**.

## 4. PP-11 block evidence (summary)

- Game rule (source, `index.html`): `startGameAtWorld(2)` starts at CP1
  with double jump and fish 0; `startGameAtWorld(3)` starts at CP2 with
  dash and fish 0. The win still requires 20 fish.
- System 1: World 2 max 16 fish, World 3 max 8 fish, both reach the flag
  and get the under-20 warning instead of a win.
- System 2 (mode h): TBD — expected to confirm the same via real clicks
  on `lvlBtn2`/`lvlBtn3`.

## 5. What remains unproven and why

- System 2 modes (a/b/c/h/i): mode (a) ran ~20 attempts with best 5/20
  fish — the full real-application chain (category (c)) is NOT proven
  on this VM (see §3 for the exact blocker: ~0.4 s frame time → ~0.5
  game-s input latency → jump takeoff variance past the 0.16 s coyote
  window). Modes (b/c/h/i) were not run: (b) and (c) need the (a)
  chain, and (h)/(i) need a mode-(b) win profile/save, which does not
  exist yet. Their drivers are written and ready
  (`tests/proof-live.cjs` modes b/c/h/i).
- **Real Windows `.exe` execution (category (d))**: the System 2 proof
  runs the Linux Electron build — category (c), not (d). The Windows
  `.exe` was not executed (no Windows machine in this environment);
  packaging/MSIX/Store certification remain owner-gated, per the
  mission doc.
- **Sound by ear, real gamepad, 60 fps feel, human playtest**: not
  verifiable from this environment; the VM's 2.4 fps render rate is a
  SwiftShader floor, not a hardware claim.
- **PP-11 fix**: individual-world completion stays blocked until the game
  is changed (per-world objectives or a per-world fish target); that is a
  game change, not a proof change.

## 6. Worlds 1–3 expansion — six new levels (WS-CAMP123, 2026-12-07)

No originally-planned W1–3 levels 2–3 exist in `WORLD_DESIGNS.md` or
the mission doc (they cover Worlds 4–8 only), so the six levels were
designed fresh: W1-L2 "Sunset Stroll", W1-L3 "Shallows Crossing",
W2-L2 "Moving Tides", W2-L3 "Crab Gauntlet", W3-L2 "Dash Ridge",
W3-L3 "Summit Ascent". 9 fish each (fishRequired 8, 1 secret each),
54 fish total; campaign is now 18 levels / 153 fish.

Placement (WS-REZ 2026-12-07, PP-105/PP-102): the six levels were
moved OUT of the annex north of World 6 into the strip in manifest
order — W1-L1, W1-L2, W1-L3, W2-L1, … W6-L3 — by uniform per-level
z-translations (see §7 for the strip table). The annex no longer
exists. Adventure mode now walks the whole strip in manifest order
(PP-102 resolved; the 9-level W1–3 adventure walk is proven in
§7). Each level's platform #0 is the previous level's goal island
verbatim (PP-88), with the one documented exception of W4-L1 (see
§7). Final levels (L3) carry NO goal checkpoint, so
`startGameAtWorld()` for the next world falls back to `first.spawn`
(PP-78) — and W2-L1/W3-L1 now carry their predecessor's goal island
as a live entry pad, so those spawns stand on their own level's
platform in world mode (PP-101 resolved).

### 6a. Deterministic proof — `tests/proof-w123.cjs` (3 seeds: 12345 / 7 / 999)

World-mode completionist runs (live crabs, spikes, moving platforms,
60 Hz fixed clock, seeded RNG). All 18 runs PASS with gold medals
(all 9 fish). Save section: records accumulate across sessions and
survive a reload. Evidence: `tests/evidence/proof-w123.json`.

| Level | Seed 12345 | Seed 7 | Seed 999 | Hearts (worst) | Pars (gold/silver) |
|---|---|---|---|---|---|
| W1-L2 Sunset Stroll | 13.87 s gold | 13.32 s gold | 13.43 s gold | 2 | 14 / 15* |
| W1-L3 Shallows Crossing | 16.92 s gold | 18.10 s gold | 16.97 s gold | 1 | 17 / 19 |
| W2-L2 Moving Tides | 17.95 s gold | 16.93 s gold | 18.28 s gold | 2 | 17 / 19 |
| W2-L3 Crab Gauntlet | 16.57 s gold | 19.40 s gold | 15.80 s gold | 1 | 16 / 20 |
| W3-L2 Dash Ridge | 14.62 s gold | 14.60 s gold | 13.95 s gold | 2 | 14 / 15 |
| W3-L3 Summit Ascent | 15.40 s gold | 15.63 s gold | 15.73 s gold | 3 | 16 / 17* |

\* Silver rounded up 1 s: the 3-seed best and slowest tied after
ceiling (W1-L2 13.32/13.87 s, W3-L3 15.40/15.73 s) and the schema
requires silverTime > goldTime; the rounded-up silver is still
attainable (slowest 9-fish run was under it).

Gold-route finding (PP-103, found live by this prover): the goal
completes whenever the penguin is within 3.4 (horizontal) and 1.5
(vertical) of the goal with 8 fish, so a second goal-island fish or
secret on the opposite side of the goal forces the completionist
route to cross the goal circle with 8 fish and gold (all 9) becomes
unattainable. Fixed in the level data (F7 and the secret moved to the
same side, F7 outside the 3.4 circle with its 0.95 pickup circle
clear — d7 > 4.35) and locked by a validator rule in
`tests/test-world123-levels.js` (2 sabotage tests).

### 6b. Level-data validation — `tests/test-world123-levels.js`

Schema v1 + mode-restricted reachability (physics core copied from
`test-world4-levels.js`: SPEED 7.2, GRAV 26, JUMP 10.5, SAFETY 0.92):
all fish reachable, goal reachable, entry-pad chain, gold-route
rule, 1 secret per level, no fish on shared entry islands, L3s have
no goal checkpoint. ALL CHECKS PASSED (6 levels, 54 fish,
9 checkpoints, 6 goals). Wired into `tests/run-all.js` as `world123`.

## 7. Re-z — the campaign strip in manifest order (WS-REZ, 2026-12-07)

PP-105 / PP-102 / PP-101 resolved. The six annex levels were moved
into the strip by uniform per-level z-translations; every level's
internal geometry (platforms, fish, pars, mechanics, decor, hazards,
checkpoints, enemies — relative positions) is preserved exactly.
Only z values, entry pads, and the PP-101 / PP-102 / PP-107 fixes
changed. Base `902e851` (mission branch
`release/penguin-peaks-commercial-v1`, 18 levels / 153 fish, suite
94/94 green).

### 7a. New strip layout (goal centre and platform z-range per level)

| Level | Shift | Goal centre (z) | Platform z-range |
|---|---|---|---|
| W1-L1 | 0 | −29 | [−36.5, 9.5] |
| W1-L2 | +635 | −76 | [−80.5, −27.5] |
| W1-L3 | +635 | −127 | [−131.5, −71.5] |
| W2-L1 | −95 | −167 | [−174.5, −122.5] |
| W2-L2 | +592 | −218 | [−222.5, −165.5] |
| W2-L3 | +592 | −272 | [−276.5, −213.5] |
| W3-L1 | −197 | −314 | [−319.5, −267.5] |
| W3-L2 | +550 | −364 | [−370, −308.5] |
| W3-L3 | +550 | −424 | [−428.5, −359.5] |
| W4-L1 | −307 | −470 | [−472.5, −425.5] |
| W4-L2 | −307 | −520 | [−522.5, −463.5] |
| W4-L3 | −307 | −582 | [−584, −513.5] |
| W5-L1 | −307 | −630 | [−631.5, −574] |
| W5-L2 | −307 | −698 | [−699.5, −622.5] |
| W5-L3 | −307 | −769 | [−771, −690.5] |
| W6-L1 | −307 | −826 | [−827.5, −761] |
| W6-L2 | −307 | −891 | [−892.5, −818.5] |
| W6-L3 | −307 | −966 | [−968, −883.5] |

(W2-L1 and W3-L1 ranges include their new entry pads, which extend
the band 12 u south of the level's own geometry; the entry pad IS
the predecessor's goal platform, so the overlap is the boundary
pair, not a collision.) Platform counts 161 → 163 (two inserted
entry pads). `tests/test-strip-order.js` proves: goal centres
strictly north in manifest order; platform footprints disjoint in
2-D except the consecutive boundary pair (prev goal platform ×
next p0); the PP-88 entry-pad rule; the reserved W7/W8 corridor
empty; every level spawn on its own entry pad. 5 checks passed
2026-12-07.

Entry-pad notes: W2-L1 p0 = W1-L3's goal platform verbatim
`{d:9, top:3, w:11, x:0, z:−127}`, spawn (0,3,−127); W3-L1 p0 =
W2-L3's goal platform verbatim `{d:9, top:5.2, w:11, x:0,
z:−272}`, spawn (0,5.2,−272). Two minimal corrections under the
PP-88 verbatim rule: W2-L2 p0 top 3.0→3.1 (its predecessor W2-L1's
goal is top 3.1); W3-L2 p0 9×11→11×13 (its predecessor W3-L1's
goal is 11×13). **W4-L1 is the one documented non-verbatim entry
pad:** replacing it with W3-L3's goal platform would bury W4-L1
fish 0 (y 6.2) under a 9.7-top platform and rework W4-L1's
opening; its p0 is preserved 5 north of the predecessor goal
centre (−429 vs −424). **W1-L2 fish 0 exception:** W1-L1 has
`fishRequired == fish.length` (8==8), so W1-L2's fish 0 sits on
the shared entry pad — allowed by the validator's no-fish-on-pad
rule (a pad fish is allowed iff the previous level requires all
its fish).

### 7b. Reserved Worlds 7–8 bands (for WS-CAMP78 — no geometry placed)

CAMP78's levels shift uniformly −307 (same as W4–W6) into these
bands. Reserved corridor threshold: z < −968 (W6-L3's band ends
at −968).

| Level | Reserved platform z-range | Goal centre (z) |
|---|---|---|
| W7-L1 | [−1038.5, −958] | −1036 |
| W7-L2 | [−1117.5, −1029.5] | −1115 |
| W7-L3 | [−1198, −1108.5] | −1196 |
| W8-L1 | [−1263.5, −1188] | −1261 |
| W8-L2 | [−1343.5, −1254.5] | −1341 |
| W8-L3 | [−1411, −1334.5] | −1408 |

CAMP78 source (read-only reference): branch `ws-camp78`, tip
`845f698`, 54 fish (8/9/10/8/9/10). Campaign total becomes 207
fish when W7/W8 land; ACH_COMPLETIONIST already derives its
trigger and text from `totalFish()`, so it follows automatically.

**Occupied (WS-CAMP78B, 2026-12-07):** the six levels landed
shifted −307 into exactly these bands — W7-L1 platform range
[−1038.5,−958] goal −1036, W7-L2 [−1117.5,−1029.5] goal −1115,
W7-L3 [−1198,−1108.5] goal −1196, W8-L1 [−1263.5,−1188] goal
−1261, W8-L2 [−1343.5,−1254.5] goal −1341, W8-L3 [−1411,−1334.5]
goal −1408 — verified by the strip-order proof extended to 24
levels (`tests/test-strip-order.js`, 5 checks passed). See §8.

### 7c. Deterministic proof — the adventure walk (PP-102, PP-107)

`tests/proof-system1.cjs` route: a 9-level W1–3 adventure walk
(73–74 fish, `levelsDone` all 9, chained to `world4-level1`),
seeds 12345 / 7 / 999. **3/3 CHAINED 2026-12-07** — fish 74,
hearts 2/1/3, ~193–197 s, state playing. (74 not 73: the W1-L3
P5→P6 jump flies over fish 5 and collects it incidentally; the
route accepts ≥ 73.) Death, world-2 challenge (24 fish, won, 3♥),
world-3 challenge (25 fish, won, 1♥), and slide all pass.
Evidence: `tests/evidence/proof-system1.json`.

Two things the walk proved about the game (not the harness):
- **PP-107:** chaining granted no moves — the W2-L1 double-jump
  leg's apex was +2.03 (single jump) instead of +3.83, so the
  penguin missed the high ledge. Fixed in `completeLevel()`
  (`app/index.html` ~2599): it now grants the next level's
  `mechanics` doubleJump/dash, guarded so the checkpoint grant
  stays a no-op once set.
- **Hearts are not restored between levels** (only `resetGame`
  sets 3♥); the 3 hearts must survive 9 levels. The route's crab
  handling (far-corner landings, `waitCrabWest` for the P5→P6
  crossings, dart collections for crab-home fish) is the reason
  the continuous run survives where the standalone 9/9 runs
  (proof-w123) do not need it. Five crab-home fish are skipped
  in the continuous run (W1-L2 f3, W1-L3 f5, W2-L2 f5, W2-L3 f5,
  W3-L3 f1); three more are collected by dart from the safe corner
  (W1-L3 f2, W2-L2 f4, W2-L3 f2). All 9/9 are proven standalone
  by proof-w123 (§6a).

`tests/proof-w123.cjs` save section re-run on the new layout:
PASS (records accumulate across sessions and survive a reload).
`tests/test-pp48-repro.js`: PASS (ACH_COMPLETIONIST not awarded
early; the trigger is now `G.fish >= totalFish()`,
`app/index.html` ~5103, and the text is derived from the same
`totalFish()`, ~3454).

### 7d. World-mode spawncheck (PP-101)

`tests/test-spawncheck.js` (new, `spawncheck` in run-all):
`startGameAtWorld(n)`, 5 s with no input — still playing, 3♥,
grounded on a live platform at spawn. 6 checks passed 2026-12-07.
Spawns: W3 (0,5.2,−272), W4 (0,5.2,−427), W5 (0,10.2,−577),
W6 (0,16,−764).

### 7e. Per-level reachability — W4/W5/W6 provers on the new layout

- `tests/proof-w5.cjs`: **ALL PASS** (gust, par, zero, death,
  hazard, save, visual).
- `tests/proof-w6.cjs`: rune, mp, zero, death, hazard, save,
  visual PASS; **par 4/5** — seed 2026 fails at the L3 fish #5 +
  rune-3 leg (wisp patrol timing; the penguin takes 3 hits
  walking to a fish on the wisp's patrol line). Prover-timing
  fragility, not a game defect: the level is won on 4/5 seeds.
- `tests/proof-w4.cjs`: micro, gates, hazard, save, visual PASS;
  **mp 3/4 phases** (mid-southbound boarding fails), **par 4/5**
  (seed 2026 falls off the L3 moving-platform ride), **zero
  FAIL** (won with 1♥ — 2 crab hits on the L3 #4→#6 checkpoint
  jump), **death L3 FAIL** (the L3 death setup dies to a crab hit
  before the deliberate fall). All four are the same marginal
  L3 timing (MP ride / crab near the checkpoint jump) exposed by
  the re-z shifting the route a few frames; at base
  (`902e851` evidence) all four passed. The W4 levels are
  reachable and winnable (4/5 par seeds, 25/25 fish); the
  prover legs need a timing-hardening pass, not a game fix.
  Recorded here honestly rather than tuned to pass.
  (One such hardening pass was done for W7 by WS-CAMP78B — see
  §8e: two crab-timed wait spots moved south of the patrol line.)

### 7f. What §1's old results mean now

§1's 24-fish route and BLOCKED-ON-PP-11 (§1c) describe the old
12-level tree (W1–3 were 8 fish each, 24 total; PP-11 blocked
single-world wins). They are superseded by §6a/§7c on the
18-level tree: W1–3 are 26 fish per world, the world challenges
are per-world wins (8 fish + world end), and the adventure walk
is the 9-level route above. §1 is kept as the historical record
of the 12-level proof.

## 8. Worlds 7–8 landed (WS-CAMP78B, 2026-12-07)

Worlds 7 "Frozen Kingdom" + 8 "The Last Summit" (6 levels, 54 fish)
were landed from WS-CAMP78's build (branch `ws-camp78`, tip
`845f698`) shifted uniformly −307 into the reserved bands (§7b),
with the W7-L1 entry pad == W6-L3's goal platform verbatim
(PP-88 rule — the shift already achieves it; no entry-pad fix
was needed). Proven by deterministic simulation
(`tests/proof-w7.cjs`, `tests/proof-w8.cjs`; shared driver
`tests/proof-driver.cjs`, factored verbatim from `tests/proof-w6.cjs`).
Campaign totals after this workstream: **24 levels, 8 worlds,
207 fish** (W7 27: 8/9/10; W8 27: 8/9/10), 234 platforms,
40 checkpoints, 46 enemies, 14 wind zones. Evidence JSONs:
`tests/evidence/proof-w7.json`, `tests/evidence/proof-w8.json`
(full no-filter runs; par times are the 5-seed measured values below).
The gold/silver pars written into the level JSONs are CAMP78's
prover-derived values (from their run); the zero-run medals below
are from this workstream's runs and still attain them, except
W8 L1 (bronze on the seed-12345 zero run — gold was attained on
seeds 7/42/2026 in the same par run, so the par is attainable).

### 8a. World 7 — all 8 sections PASS

- **rune:** gate holds (seg-a unlit until R1, seg-b until R2),
  segments solid when lit, reset + relight, wisp clear of checkpoints.
- **mp:** moving-platform fish #4 collected at all 4 phases.
- **par:** 5/5 seeds won with 27/27 fish. Times (best / slowest):
  L1 23.22 / 26.42, L2 29.97 / 33.93, L3 31.03 / 40.10 → JSON
  pars (gold/silver): **L1 22/27, L2 30/33, L3 27/42**.
- **zero:** 3 hearts, 27/27 fish (seed 12345).
- **death:** all 3 levels — respawn at checkpoint, fish kept,
  runes reset on L3.
- **hazard:** crab + collapsing + unlit path all fail as designed.
- **save:** per-level records + achievements persist across a reload;
  adventure untouched. Medals under the new pars: L1 silver (26.42 s),
  L2 silver (31.72 s), L3 silver (31.37 s).
- **visual:** F1–F5 code checks PASS (F6 human judgment + F7
  screenshots not performed).

### 8b. World 8 — all 9 sections PASS

- **wind:** W8 L1's wind is a tailwind (zone 12) + crosswind
  (zone 13), NOT a headwind. Gust-onset jumps still land, displaced
  ~0.6u (lull vs gust landings measurably differ); shelter platforms
  are wind-free. The jumps are gust-TOLERANT, not lull-only.
- **rune:** gate holds, segments solid when lit, reset + relight.
- **par:** 5/5 seeds won with 27/27 fish, all 3 hearts every seed.
  Times (best / slowest): L1 20.28 / 27.05, L2 26.02 / 28.99,
  L3 28.37 / 35.53 → JSON pars: **L1 21/24, L2 27/31, L3 27/31**.
- **zero:** 3 hearts, 27/27 fish.
- **death:** all 3 levels — respawn at checkpoint, fish kept,
  runes reset on L2. (Found and fixed during CAMP78's proof: W8 L2 CP1
  sat on the rune-gated seg-b; `respawn()` calls `resetRunes()`,
  so a death after CP1 would respawn the player on a non-solid
  platform — a death loop. CP1 moved to #6, the first normal
  platform past seg-b; see the level `notes`.)
- **hazard:** crab + wind push + unlit path all fail as designed.
  (Ground-level wind displaces a standing penguin ~0.9u but does not
  shove it off these wide platforms — the wind's real bite is on
  airborne jumps; the hazard asserts displacement, not a fall.)
- **save:** per-level records + achievements persist; adventure
  untouched. Medals under the new pars: L1 bronze (27.05 s),
  L2 silver (27.20 s), L3 silver (28.37 s). Gold for L1 (21 s)
  was attained on seeds 7/42/2026 (20.35 / 20.35 / 20.28 s).
- **ending:** adventure-mode run through W8 wins the campaign —
  state 'won', winText names 'The Summit' / 'The Last Summit' /
  '8 worlds', ACH_FIRST_WIN + ACH_LAST_SUMMIT unlock, wins 1→2.
- **visual:** F1–F5 code checks PASS (F6 human judgment + F7
  screenshots not performed).

### 8c. Design deviations from WORLD_DESIGNS.md (recorded, not hidden)

- Armoured crabs do not exist in the shipped runtime (enemy types
  are crab/wisp only) — W7/W8 use normal crabs. W7 L3 ships 3 crabs
  + 1 wisp (design said 4 crabs); W8 uses crabs only (0 wisps).
- W8 L3 "flag requires the campaign fish target": not in the runtime
  (goal requires the per-level fishRequired); the flag island is
  reachable with 0 fish. W8 L3 fishRequired = 8 non-secret fish.
- W8 L3 camera pan from the photo spot: not implemented (no new code);
  the platform + flag + win-screen Collection summary carry the moment.
- `pillar` decor was documented and schema-valid but unbuildable —
  filed as **PP-106**; the 12 pillar decors in W7/W8 were replaced
  with `crystal`. RESOLVED by WS-PROD 2026-12-07: `pillar` removed
  from the schema (`DECOR_TYPES`, validator, architecture doc) so the
  schema equals the builder set; no shipped level used it.
- W8 L2 CP1 sits on #6, not on seg-b (respawn/`resetRunes`
  invariant — see §8b death).
- W8 L1 wind is gust-tolerant, not lull-only (see §8b wind).

### 8d. What remains unproven for Worlds 7–8

- Human playtest (feel, difficulty, fun), visual judgment by eye
  (F6), screenshots (F7), sound by ear, real gamepad, real phone
  touch, 60 fps feel, real Windows execution — all owner-gated or
  unverified, as for Worlds 1–6. The simulation proves reachability,
  fairness of the designed routes, and medal attainability; it does
  not prove the levels are fun.

### 8e. Prover hardening done by WS-CAMP78B (timing, not a game fix)

The first proof-w7 run on the shifted levels failed 3 sections
(rune R4, zero, death) — all from the same cause, plus one
rebase miss of this workstream's own:

- **Missed remap (this workstream's bug):** the death sections'
  `cpIndex` literals (20/22/24 in proof-w7, 26/28/30 in proof-w8)
  were never shifted +8 by the rebase script, so the checks read
  W6/W7 checkpoints whose `.active` is false even though the
  penguin respawned at the right checkpoint. Fixed to 28/30/32
  (W7) and 34/36/38 (W8); a full index audit followed (every
  `waitEnemyCond` / `enemies[]` / `checkpoints[]` / `bounds[]`
  literal verified against the live 46-enemy / 40-checkpoint
  campaign).
- **Phase-fragile waits (pre-existing prover pattern):** enemy
  patrol phase `t` is initialised with unseeded `Math.random()*6`
  at build time (`app/index.html:2202`), so the crab phases on
  this 24-level base differ from CAMP78's 18-level base (the six
  extra W1–3 levels consume stream draws first). Two W7 waits
  steered the penguin across a crab's patrol line to a wait spot
  1.5 u past it — 0.8 u from the crab's patrol extreme, inside
  the 1.05 hit radius — so the penguin took hits while crossing
  whenever the arrival phase was unfavourable (zero run: 2 hits;
  the 1-heart setups then made the deliberate-fall sections
  game-over instead of respawning). Fixed by moving the two wait
  spots to the landing spots south of the patrol line
  (L1 fish #1: (−2,−982.5)→(−2,−979.5); L2 fish #1:
  (−2,−1052.5)→(−2,−1049.5); same in the death prefixes) — the
  timed walk to the fish is unchanged in length, and the
  sinusoidal patrol gives a 1.44 s window after the wait
  condition is met. The same pattern was already fixed by CAMP78
  for the L2 fish-#4 wait (see its comment); W8's waits already
  used the safe pattern (wait spot == landing spot, 2.0 u south
  of the line). Re-run: proof-w7 8/8 PASS, proof-w8 9/9 PASS.
  No level data and no game code was changed for this.

### 8f. Strip-order proof extended to 24 levels

`tests/test-strip-order.js` now covers all 24 levels: goals
strictly north (−29 … −1408); footprints disjoint except
boundary pairs; the PP-88 rule holds (W4-L1 exception only);
spawns sit on entry pads; W7/W8 bands occupied exactly as
reserved; no W1–6 geometry south of W6-L3 (z < −968). 5 checks
passed 2026-12-07.
