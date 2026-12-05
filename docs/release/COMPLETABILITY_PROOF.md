# Penguin Peaks — Completability Proof (Phase D, mission doc §7)

**Repo:** Pavithran-R-A/penguin-peaks · **Branch:** `ws-proof` · **Base commit:** `98ddc0e`
(mission branch `release/penguin-peaks-commercial-v1`; regression suite 17/17 green at base,
re-run 2026-12-04, log `tests/logs/run-all-2026-12-04T16-15-54-617Z.log`.)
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
