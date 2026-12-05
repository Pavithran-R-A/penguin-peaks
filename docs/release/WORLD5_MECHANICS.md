# World 5 (Blizzard Ridge) — Mechanics Spec

**Status:** WS-W5, 2026-12-05. Implemented on branch `ws-w5`
(commits `a6ecdac` wind prototype, `385adce` level JSONs, `9ff3aac`
wiring). Level data is complete and validated
(`src/levels/world5-level*.json`, `tests/test-world5-levels.js` —
schema v1 zero errors/warnings, reachability + wind-rule proofs
green). Prover: `tests/proof-w5.cjs` (7 sections, all pass —
`tests/evidence/proof-w5.json`) — a **deterministic gameplay proof
(category (a))**: Node VM harness, keyboard events only. Screenshots:
`tests/shot-w5.cjs` (12 shots, `tests/evidence/shot-w5-*.png` +
`shot-w5.json`) produces **rendered Electron screenshots
(category (b))** — the penguin is positioned for framing; the shots
are visual evidence only, never completion evidence.
**This doc is the exact list of game-code support the data uses.**
Unlike the World 4 doc (written before implementation), every item
here is built and verified; each names the data flag, what the engine
does, the values the level data assumes, and how it was verified.
Schema references are to schema v1 (`LEVEL_FORMAT.md` §1 — the W5
delta: `wind`/`updraft` hazards, `shelter` platforms,
`windmill`/`shelter`/`windsock`/`flag` decor).

## 0. What already exists (no work needed)

- Platforms, fish, `spikes` hazards, `crab` enemies, checkpoints,
  goal flags, decor, music ticks, belly slide, double jump, dash —
  all present at base `5d31d4a`.
- The level data reuses the existing physics constants (`SPEED 7.2`,
  `GRAV 26`, `JUMP 10.5`, landing tolerance `0.55`); the validator's
  reachability model is derived from them, so no tuning change was
  required to make World 5 completable. No shipping physics was
  altered for World 5.

## 1. Wind gusts — `hazards[]: {type: "wind", direction, strength, period, duration, phase}`

**Data used:** L1 Z1/Z2 (strength 18, period 5.5, duration 2);
L2 Z1 (22, period 5, duration 2), Z2 (24, period 5, duration 2);
L3 Z1–Z7 (all 28, period 4.5, duration 2). Every zone carries
`w`, `d`, `top` (the rect it covers) — a wind zone is a horizontal
band `[top−1.5, top+6]` over its platform rect.

**What the engine does:** `windStateAt(zone, t)` on the sim clock
(`G.gameClock`, frozen on pause) returns `{active, telegraph,
timeToGust, cycle}`; `cycle = (t+phase) % period`, active while
`cycle < duration`, telegraph in the 0.5 s before onset. In `step()`,
after the input-accel block and before jump/dash, an active zone
applies its strength as a horizontal acceleration in `direction`
(degrees: 0=+x east, 90=−z north, 180=−x west, 270=+z south) —
never a teleport. A dash overrides wind for its 0.18 s. Steady
drift: `strength/14` u/s in the air, `strength/36` u/s grounded.
Zones end exactly at their platform's edge and `platformAt` has a
0.28u grounding margin, so a standing penguin drifts to the boundary
and stops — **wind alone cannot push a standing player off a
platform** (proven by the prover: the standing push-off test never
fell; the wind's real failure mode is the jump, and the hazard test
proves a gust-onset jump fails). Lulls: L1 3.5 s, L2 3 s, L3 2.5 s
(never shorter — the validator enforces lull ≥ 2.5 s).

**Values the data assumes:** the validator's 1-second drift rule
(`strength/36 + 0.4u` transient must fit the platform half-extent
in the wind direction) and the lull-only jump model (single-jump
lull range vs gust range = lull − `strength/18 × 1.02`, strength
read from the actual hazard). Two jumps are lull-only by design
(L2 #2→#3, 4.7u into a headwind; L3 #7→#8 corridor, 4.6u diagonal
against an east wind) — a double jump bypasses each, by design
(mastery, not a defect). Gusts never push the player off a
checkpoint island: both checkpoints per level sit on sheltered or
wind-free platforms (validator-enforced).

**Telegraphs (the #1 frustration risk — strengthened before any
numbers were touched):** windsock/flag props tilt and fly in a
gust, droop in a lull (`windSignal()` is non-null in a gust, null
in a lull); windmill blades spin faster with strength
(`factor = min(1, strength/28)`); an audio swell
(`tone(140, 0.6, 'sine', 0.10, 0, 420)`) plays on gust onset when
the player is in/near the zone; a first-gust reminder toast fires
once per level. Snow particles show direction and strength before
the gust hits.

**Verify:** `tests/test-w5-mechanics.js` (13 checks — push
magnitude = strength for all four directions, zero in shelter,
telegraph window + signal + tilt + blade spin, pause/focus-loss
freeze) and `tests/proof-w5.cjs` gust section (lull jump lands,
gust-onset jump falls, both levels; updraft route in §2).

## 2. Updrafts — `hazards[]: {type: "updraft", strength, period, duration, phase}`

**Data used:** L2 U1 only (strength 34, period 5, duration 2.5,
phase 1.0) — the single updraft in the world, lifting the player
from platform #6 to the high secret ledge #7 (rise 3.0).

**What the engine does:** an updraft is a separate hazard type
(no direction — strength is vertical lift). While active and the
player is inside the zone rect, `G.vy += strength*dt` every step —
including while grounded, so an updraft lifts a grounded player
(waits must happen outside the updraft rect). Net lift is
`strength − gravity` (34 − 26 = +8 u/s²); `vy` is capped at 12
inside an updraft. The prover's updraft route lands on the secret
ledge with apex +6.73 (attempt 1).

**Values the data assumes:** the validator's updraft check (the
target platform top within `[zone.top+1, zone.top+6]` overlapping
the zone rect). The secret fish on ledge #7 is the only fish that
needs an updraft (or a double jump from the platform edge).

**Verify:** `tests/test-w5-mechanics.js` (updraft lift =
`(strength−gravity)*dt`, vy cap) and the prover gust section G5
(updraft route, 1 attempt, landed on the secret ledge).

## 3. Shelter platforms — `platforms[].shelter: true`

**Data used:** 8 shelter platforms — L1 #2, #5; L2 #2, #4, #9;
L3 #2, #5, #10. All three levels' checkpoints sit on sheltered
platforms (L1 #5/#7 — #7 is wind-free by geometry; L2 #5/#9;
L3 #5/#10).

**What the engine does:** a platform with `shelter: true` is
wind-free — the wind IIFE in `step()` skips the acceleration
entirely while the player is grounded on it (and the zone rects
are drawn so shelter platforms sit outside every wind zone).
Shelter platforms render with the shelter alcove decor (a dark
hut with a warm lantern window) so the wind-free read is visual,
not just mechanical.

**Values the data assumes:** the validator enforces that every
enemy sits on a shelter platform (wind + enemy is never a double
hazard on the same jump) and that every checkpoint platform is
shelter or outside all wind zones.

**Verify:** `tests/test-w5-mechanics.js` (zero drift in shelter
vs 0.97u drift on the control) and `tests/test-world5-levels.js`
(enemy/checkpoint shelter rules, 25 checks).

## 4. Wind decor — `decor[]: {type: "windmill"|"shelter"|"windsock"|"flag", ...}`

**Data used:** `windmill` ×2 (L1 goal island scale 1.2; L3 goal
island scale 2.0 — the world landmark hut), `shelter` ×6,
`windsock` ×6, `flag` ×5, plus `lantern`/`pine`/`mound` from the
existing set. All original procedural geometry (boxes, cones,
cylinders) — no external assets.

**What the engine does:** builders `addWindmill` (scale ≥ 2.0 =
the hut landmark, warm windows + lantern; blades registered in
`windmillBlades`), `addShelter`, `addWindsock`, `addFlag`
(`windVisuals` registry). Windsock/flag tilt responds to the live
wind state (droop in lull, fly in gust, rotated to the wind
direction); windmill blades spin with strength. All decor is
non-solid.

**Verify:** visual checklist per level (§F in
`LEVEL_VALIDATION_PLAN.md`): every decor item renders, none blocks
the route or sits within 1.0 of a fish/checkpoint/goal (validator
decor-clearance rule), the windmill hut reads as the landmark in
the L3 goal shot (`tests/evidence/shot-w5-world5-level3-whiteout-pass-goal.png`).

## 5. Ridge crabs + spikes — existing types, sheltered placement

**Data used:** crabs 1/2/3 (L1 speed 1.2, L2 1.3, L3 1.4–1.5) —
all on shelter platforms only. One `spikes` strip (L2 #4, at
(6.5, 13.2, −350)) — the only double hazard in the world (spikes
+ crab share sheltered platform #4, spikes in the corner, off the
path).

**What the engine does:** identical patrol/damage behaviour to
existing crabs and spikes (no new AI, no new hazard type). The
crab damage check (horizontal < 1.05 AND `|y − top| < 1.4`) means
a jumping penguin is vulnerable for the first ~0.16 s of a jump —
the prover's L1 crab jumps wait for the crab at the far extreme
before jumping, for that reason.

**Verify:** prover hazard section (crab hit: hearts 2→1, invuln
1.2, knockback 8, no second hit in 0.5 s; spikes hit: hearts
3→2, same invuln/knockback) and the validator's enemy-shelter
rule.

## 6. Blizzard theme — `theme` (schema v1 integers)

**Data used:** all three levels share the W5 theme verbatim
(fog `0xdfe9f2`, skyTop `0xe8f2fa`, skyBottom `0x8fa8c0`,
sunColor `0xffe0a0`, hemiSky `0xdceaf5`, hemiGround `0x5a6a7a`,
`music: "blizzard-ridge"`, `ambience: "howling-wind"`).
`w5Theme()` adds sunIntensity 1.6, hemiIntensity 1.0,
fillIntensity 0.6, sea `0x5a7086`, seaGlow 0.08.

**What the engine does:** `applyTheme(w5Theme(...))` on World 5
entry; adventure mode switches theme by band with hysteresis —
blizzard below z=−278, cavern −274..−120, sunset above −116
(the W5 teach toast fires at z<−279). Music: a new
`blizzard-ridge` track in the existing tone-based music system
(`MUSIC_NOTES_BLIZZARD` / `MUSIC_BASS_BLIZZARD`, selected in
`musicTick()`). The track selection is confirmed by the screenshot
run's real-app state (`started: playing
level=world5-level1-first-gust music=blizzard-ridge`) — observed
app state, not audio-by-ear evidence (category (e) still open).

**Verify:** screenshot set (white-out grey-blue palette, warm
shelter windows) and the prover visual section F1 (31 W5
platforms, top material same as W1 — informational).

## 7. Teach toasts (copy lives here, not in the JSON)

There is no `teach` field in schema v1, so this copy lives here,
not in the JSON. Show each once, on a safe platform, at the moment
the mechanic first appears:

- **Level 1, on the entry pad (wind):** title
  "🌬️ NEW WORLD — Blizzard Ridge!", body: "The wind gusts here
  — watch the windsocks and flags: they fly just before a gust
  hits, and droop in the lull. A gust pushes you along, so time
  your jumps for the lull. Shelter alcoves are wind-free — wait
  out a gust inside one! A secret fish hides behind the windmill
  on the goal island."
- **Level 2, on the entry pad (lull-only jump + updraft):**
  title "🏠 Shelter Run", body: "The jump ahead only clears in a
  lull — wait for the flags to droop, then go. The updraft ahead
  lifts you to a high ledge: ride it, or double-jump from the
  edge."
- **Level 3:** no new mechanic, no toast. (Sustained wind with
  short lulls is the test of the timing already taught.)

## 8. Level loading, chaining, records, achievements

**What the engine does (all built in `9ff3aac`):**
`LEVELS_W5` / `BUILT_LEVELS_W5` via the same loader as W4;
`levelById` = `LEVELS.concat(LEVELS_W4, LEVELS_W5)`;
`startGameAtWorld(5)` (guard `n>5`, locked-5 rejected while
`unlockedWorld` is 4); `completeW5Level` (record → chain
5-1→5-2→5-3 → `winWorld()` on L3, L2 teach toast on chaining);
`w5Medal` (GDD §6: gold = all fish + beat gold par, silver =
≥ fish−1 + silver par, else bronze); `worldBest[5]` (26 fish);
Collection panel World 5 row (26 fish + per-level medals/times);
achievements `ACH_BLIZZARD_RIDGE` (🌬️ Blizzard Rider — win
World 5) and `ACH_RIDGE_SECRETS` (🔎 Ridge Secret Hunter — all 4
secret fish); W4-win unlocks W5; adventure win still unlocks only
W4 (unchanged). Campaign total 153 = 24 existing + 129 new; W5 = 26.

**Par times (from the 5-seed prover — deterministic gameplay proof,
category (a) — 2026-12-05, never invented):** L1 gold 19 / silver 20 (best 18.10, slowest 19.03);
L2 gold 18 / silver 19 (best 17.15, slowest 18.08); L3 gold 19 /
silver 20 (best 18.28, slowest 18.32; silver is 20, not 19,
because the validator requires `silverTime > goldTime`). L2 gold
is the hardest in the world (only the best prover seed, 17.15 s,
beats 18 s); L3 gold is the most lenient (all 5 seeds beat 19 s).

## 9. What World 5 does NOT need

- No new player move (double jump and dash already exist).
- No new enemy AI (ridge crabs are a reskin with a speed value,
  on shelter platforms only).
- No new hazard type beyond `wind`/`updraft` (both added in
  `a6ecdac`; `updraft` is a separate type, not wind with a
  direction).
- No schema version bump (`formatVersion` stays 1 — the W5 delta
  is backward-compatible; see `LEVEL_FORMAT.md` §1).
- No new physics constants (the validator proves completability
  with the current ones; no shipping physics was altered).
- No save-format change (per-level records fit the v3 records in
  `src/saveStore.js`; `worldBest[4]`/`[5]` work by pass-through).

## 10. Exact checklist (as built)

| # | Item | Data flag | Verified by |
|---|---|---|---|
| 1 | Wind gusts: acceleration, never teleport; telegraphs; pause freeze | `hazards[]: {type: "wind"}` | `tests/test-w5-mechanics.js` (13 checks) + prover gust section |
| 2 | Updraft lift + vy cap; lifts a grounded player | `hazards[]: {type: "updraft"}` | mechanics test + prover G5 |
| 3 | Shelter platforms wind-free; enemies + checkpoints sheltered | `platforms[].shelter` | mechanics test + validator (25 checks) |
| 4 | Windmill / shelter / windsock / flag decor + blade spin | `decor[]` | visual F1–F7 + 12 rendered screenshots (category (b)) |
| 5 | Ridge crabs + spikes (existing types, sheltered) | `enemies[]` / `hazards[]: {type: "spikes"}` | prover hazard section |
| 6 | Blizzard palette / lighting / music + ambience | `theme` | rendered screenshots (category (b)) + shot-run app state (`music=blizzard-ridge`) |
| 7 | Teach toasts (§7) on safe platforms | — (copy in this doc) | rendered screenshots (category (b)) (toast visible) |
| 8 | Load levels 1–3 from JSON, chain goals, records, achievements | `src/levels/world5-level*.json` | `tests/test-w5-wiring.js` (12 checks) + prover save section |
| 9 | Deterministic gameplay proof (category (a)), all 26 World 5 fish | — | `tests/proof-w5.cjs` (5 seeds, 26/26, hearts 3) |
