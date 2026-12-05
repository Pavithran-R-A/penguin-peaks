# World 6 (Aurora Isles) — Mechanics Spec

**Status:** WS-W6, 2026-12-05. Implemented on branch `ws-w6`
(commits `334ca5c` format v1.1 + rune/wisp prototype, `9c8e09c`
level JSONs + rune-aware validator, `1b473a9` wiring). Level data
is complete and validated (`src/levels/world6-level*.json`,
`tests/test-world6-levels.js` — schema v1.1 zero errors/warnings,
reachability + rune-rule proofs green). Prover:
`tests/proof-w6.cjs` (8 sections, all pass —
`tests/evidence/proof-w6.json`). Screenshots: `tests/shot-w6.cjs`
(12 shots, `tests/evidence/shot-w6-*.png` + `shot-w6.json`).
**This doc is the exact list of game-code support the data uses.**
Every item here is built and verified; each names the data flag,
what the engine does, the values the level data assumes, and how
it was verified. Schema references are to schema v1.1
(`LEVEL_FORMAT.md` §6 — the W6 delta: the `puzzles` array,
`platforms[].seg`/`litBy`, `wisp` enemies,
`lantern-arch`/`nightpine` decor).

## 0. What already exists (no work needed)

- Platforms, fish, checkpoints, goal flags, decor, music ticks,
  belly slide, double jump, dash — all present at base `d310b59`.
- The level data reuses the existing physics constants (`SPEED
  7.2`, `GRAV 26`, `JUMP 10.5`, double jump `JUMP×0.94`, dash
  25 u/s for 0.18 s, landing tolerance `0.55`); the validator's
  reachability model is derived from them, so no tuning change was
  required to make World 6 completable. No shipping physics was
  altered for World 6.

## 1. Light runes — `puzzles[]: {type: "rune", id, x, z, top, lights[], order}`

**Data used:** L1 rune-1 (order 1, lights `seg-a`); L2 rune-1
(order 1, lights `seg-a`), rune-2 (order 2, lights `seg-b`),
rune-3 (order 3, lights `seg-c` + `seg-d`); L3 rune-1 (order 1,
lights `seg-a`), rune-2 (order 2, lights `seg-b`), rune-3
(order 3, lights `seg-d`). 7 runes total. Each rune sits on its
host platform's centre (the same point as that platform's fish,
where the platform has one).

**What the engine does:** `runes[]` is built by the loader from
each level's `puzzles` array (`addRune`, right after platforms).
In `step()` (playing block, after ground collision): a grounded
penguin within 1.0 horizontal of a rune centre and `|y − top| <
1.5` steps on it. The **order gate**: a rune with `order` N
lights only when all runes with smaller defined order **in the
same level (`levelId`)** are already lit — re-stepping a lit rune
is a no-op, and stepping out of order is a silent no-op (no
sound, no penalty, no fail state). `lightRune(r)` sets `lit`,
swaps the rune tile material dim→lit, lights every platform
whose `litBy === r.id` (visible + solid + glowing lit top
material), and plays a chime + green burst + toast. `resetRunes()`
(unlit all runes, hide all `litBy` platforms, restore top
materials) is called from `respawn()` and `resetGame()` — so a
fall resets the puzzle, and relighting works by playing again.
`platformAt` skips platforms with `litBy` set and not lit, so an
unlit segment is not solid: the penguin falls straight through
it. A rune is NOT decor and NOT a hazard: it lives in `runes[]`,
built by the loader, never in `decor[]`.

**Values the data assumes:** the validator's rune-aware BFS over
(platform, litMask) states — an edge to a `litBy` platform is
traversable only if its rune is lit, and a rune becomes lit when
its host platform is reachable in the current mask, respecting
`order` (scoped per level). The completeness rule: a `litBy`
platform must be named in its rune's `lights` (a segment no rune
lights is dead geometry). Gaps ≤ 5.0u in World 6 (tighter than
W5's 5.5u); rises 0.4 except secret ledges at 2.5.

**The 6-1 prototype review (GDD §13 Q4) — KEEP runes:** the
prototype (`tests/test-w6-mechanics.js`, 11 checks) proved step
order, relighting, respawn reset, and wisp drift in a test arena
before any level was built. The puzzle is readable and
non-frustrating — a wrong step is a silent no-op, never a fail
state, and relighting works — so the GDD §13 Q4 fallback
("glowing path timing") was NOT needed and was NOT shipped.

**PP-62 (found by the wiring, fixed in `1b473a9`):** the order
gate first compared against ALL runes in the game, but all six
worlds' levels are built at load — so a World 6 Level 2 rune-2
waited on Level 1's and Level 3's rune-1s, which are never
stepped on during a Level 2 run, and the rune would never light.
The gate is now scoped to the rune's own `levelId` (runes with
no `levelId`, i.e. test-arena runes, group together). Regression
check in `tests/test-w6-mechanics.js`.

**Verify:** `tests/test-w6-mechanics.js` (11 checks — step
order, relighting, respawn reset, PP-62 scoping) and
`tests/proof-w6.cjs` rune section (R1 wrong-order no-op, R2
correct-order light + solid crossing, R3 unlit fall-through, R4
reset + relight by play, R5 wisp drift).

## 2. Lit-path segments — `platforms[].seg` + `platforms[].litBy`

**Data used:** L1 `seg-a` (#3, lit by rune-1); L2 `seg-a` (#3,
rune-1), `seg-b` (#4 moving platform, rune-2), `seg-c` (#7,
rune-3), `seg-d` (#9 secret ledge, rune-3); L3 `seg-a` (#3,
rune-1), `seg-b` (#7, rune-2), `seg-d` (#11 secret ledge,
rune-3). 8 lit segments total.

**What the engine does:** a platform with `litBy` starts
hidden (`mesh.visible = false`, `p.lit = false`) and is skipped
by `platformAt` — it is not solid and cannot be landed on.
`lightRune` sets `p.lit = true`, `mesh.visible = true`, and
swaps the top material to the glowing lit top (`litTopMat`);
`addPlatform` stores the original top material (`p.topMat`) so
`resetRunes` can restore it. The moving platform (L2 #4) is a
lit segment with `move: {axis: "z", range: 2, speed: 1}` — it
patrols z −551..−547 and carries the penguin; its fish (#3) sits
at the patrol centre (4, 21.4, −549) and stays over the platform
at every patrol phase (validator A4 exception, documented in the
level's `notes`).

**Values the data assumes:** the validator's double-dash bypass
note — a lit segment can sometimes be routed around by a
double-dash (e.g. L2 #3→#5 is 10.5u, within double-dash range),
so a sabotage that only swaps two rune orders does NOT deadlock
the level; genuine deadlock sabotages are a full order reversal
and a rune hosted on the segment it lights (both proven by the
validator's 14 sabotage tests in `test-world6-levels.js`).

**Verify:** `tests/test-world6-levels.js` (25 checks incl. the
sabotage set) and the prover rune section R2/R3 + mp section
(L2 moving-platform fish at 4 patrol phases).

## 3. Wisps — `enemies[]: {type: "wisp", x, z, top, range, axis, speed}`

**Data used:** 6 wisps — L1 (x-axis, (−4,−477), range 2, speed
0.6); L2 wisp-1 (x, (−4,−533), 1.5, 0.6), wisp-2 (x, (−4,−565),
1.5, 0.6); L3 wisp-1 (x, (−4,−598), 1.5, 0.6), wisp-2 (z,
(−4,−629), 1.2, 0.7), wisp-3 (x, (4,−644), 1.5, 0.8). Every
wisp patrols THROUGH its platform's fish/rune point, by design —
the challenge is timing, not precision. There are 0 crabs in
World 6 ("0 enemies" in the design means 0 crabs; wisps are
counted separately by type filter).

**What the engine does:** a wisp reuses the existing patrol loop
(sin patrol on `e.t`, `e.cx`/`e.cz`) and the existing enemy
damage check (horizontal < 1.05 AND `|y − top| < 1.4`;
`hurtPlayer` knockback 8, invuln 1.2, hearts 3→2). `makeWisp`
(glowing orb + sprite glow, floats top+0.9 with a bob in the
ambient enemies loop, branch on `e.wisp`) pushes to `enemies[]`
with `wisp: true`, record shape matching `makeCrab`. No new AI,
no new hazard type. The breather-world pacing: wisps drift
slowly (0.6–0.8 u/s vs the penguin's 7.2) and are avoidable by
waiting — the prover waits for each wisp at its far extreme,
moving away, before walking in.

**Values the data assumes:** the validator rule that a wisp
patrol rect never overlaps any checkpoint platform rect (with
margin) — proven live by the prover rune section R5 (30 s of sim
time, 1,800 samples, 0 violations; patrol bounds recorded in
`proof-w6.json`). The L3 wisp-2 (z-axis, range 1.2) can never be
2 u from its fish/rune point, so its crossing is timed to the
NORTH extreme (a ~3.1 s window) and the fish/rune are stepped
on from the east (x=−3.5, 0.5 u from the fish) — see the prover
route comment.

**Verify:** `tests/test-w6-mechanics.js` (wisp drift — never
enters a checkpoint island) and the prover rune section R5 +
hazard section (wisp hit: hearts 2→1, invuln 1.2, knockback 8,
no second hit in 0.5 s).

## 4. Aurora decor — `decor[]: {type: "lantern-arch"|"nightpine", ...}`

**Data used:** `lantern-arch` ×2 (L1 goal island scale 1.5;
L3 goal island scale 2.0 — the world landmark arch),
`nightpine` ×several across the three levels, plus
`lantern`/`pine`/`mound` from the existing set. All original
procedural geometry (boxes, cones, cylinders, torus rings) — no
external assets. Provenance: `docs/release/ASSET_LICENSES.md`.

**What the engine does:** builders `addLanternArch` (arch +
hanging lanterns) and `addNightPine` (dark indigo-green pine +
tiny glow dot). Aurora bands: 3 large additive translucent
planes (green/teal/violet) high above the W6 course, created once
at load, `visible` only when `G.musicTrack === 'aurora-isles'`,
swaying in the ambient section. All decor is non-solid.

**Verify:** visual checklist per level (§F in
`LEVEL_VALIDATION_PLAN.md`): every decor item renders, none
blocks the route or sits within 1.0 of a fish/checkpoint/goal
(validator decor-clearance rule), the aurora arch reads as the
landmark in the L1 goal shot
(`tests/evidence/shot-w6-world6-level1-first-light-goal.png`).

## 5. Aurora theme — `theme` (schema v1.1, inside `theme`)

**Data used:** all three levels share the W6 theme verbatim
(fog `0x0c1226`, skyTop `0x0c1226`, skyBottom `0x1a2b4a`,
sunColor `0xb78cff`, hemiSky `0x2a3a5e`, hemiGround `0x0c1226`,
`music: "aurora-isles"`, `ambience: "night-crickets"`).
`w6Theme()` adds sunIntensity 0.9, hemiIntensity 1.0,
fillIntensity 0.7, sea `0x0c1226`, seaGlow 0.10. (PP-46's
lesson from World 5 is applied: `music`/`ambience` live INSIDE
`theme`, not as top-level level fields — a top-level `music`
field would never switch the track.)

**What the engine does:** `applyTheme(w6Theme(...))` on World 6
entry; adventure mode switches theme by band with hysteresis —
aurora below z=−465, blizzard −460..−278, cavern −274..−120,
sunset above −116 (the W6 teach toast fires at z<−465).
Music: a new `aurora-isles` track in the existing tone-based
music system (`MUSIC_NOTES_AURORA` / `MUSIC_BASS_AURORA`, slow
music-box arpeggio, selected in `musicTick()`). The track is
confirmed live by the screenshot run (`started: playing
level=world6-level1-first-light music=aurora-isles`).
`ambience: "night-crickets"` is a data label only (no audio
engine reads `theme.ambience` — same as W5's `howling-wind`).

**Verify:** screenshot set (night-indigo palette, green aurora
bands, lantern light) and the prover visual section F2 (3 aurora
bands, group visible in W6 / hidden in W5, track
`aurora-isles`).

## 6. Secret ledges — rise 2.5, and the single-jump finding

**Data used:** 4 secrets — L1 `w6l1-behind-the-arch` (fish #6,
(−9,−518), top 21.3); L2 `w6l2-third-rune-ledge` (fish #7,
(9,−581), top 24.5, `litBy` rune-3); L3 `w6l3-high-route`
(fish #7, (−9,−654), top 28.5) and `w6l3-behind-the-chain`
(fish #8, (9,−658), top 28.5, `litBy` rune-3). All four rise
2.5 from their goal island.

**What the engine does:** nothing secret-specific — a secret is
a fish with `secret: true` on a high ledge, reached by a
double jump from the goal island's edge (the reliable route the
prover uses). The goal-radius routing keeps secrets collectible:
the L1 secret needs a detour around the island's north edge
(every point ≥ 3.6 u from the goal); the L2 secret stage
(5,−581) is 5.83 u from the goal; the L3 land point is 5.0 u
out and both secret stages stay ≥ 5.8 u out (the eastward
crossing routes around the island's north edge, ≥ 5.8 u from
the goal — the straight line passes 3.52 u out, inside steering
oscillation of the 3.4 radius).

**The single-jump finding (not a defect):** the secret ledges
were designed as "double-jump only" (rise 2.5), but the
prover's hazard draft proved a single jump CAN reach the L1
ledge: it landed at (−7.9, 21.3, −519.16). The single jump's
apex (18.8 + 10.5²/(2×26) ≈ 20.92) comes within the 0.55
landing tolerance of the ledge top (21.3), so the engine snaps
the penguin up — 0.07 u of margin, knife-edge. The double jump
stays the intended and reliable route, and a skilled single
jump to an OPTIONAL secret is a skill reward, not an exploit.
The "double-jump only" claim is corrected here (and in the
level `notes` where it appears); the hazard section covers
World 6's two real hazard types (wisp + unlit path) instead of
asserting a gate that does not exist.

**Verify:** prover completionist runs (all 4 secrets collected
in every 5-seed run) + save section (all 4 secret ids persist).

**PP-63 — the W5 crab on the W6 entry pad (open, see
`DEFECT_REGISTER.md`):** the entry-pad rule makes W6 L1 #0 the
W5 L3 goal island verbatim, and W5 L3 is the first level to put
an enemy on its goal island — crab 3 patrols x 3.4..5.4 at
z=−457, across the W6 spawn pad. Verified in the harness: it
hits a W6 player standing at (4.4,16,−457) twice in 10 s
(hearts 3→1), and the W5 L3 secret fish on ledge #11
(9,−461) is collectible from W6 play. The intended north path
from the spawn stays ≥ 3.4 u from the patrol, so no prover run
was ever hit — this is off-path. WS-W6 does not fix it (the fix
is a W5 data change or an engine gate, both coordinator
decisions); World 6 is shippable as built.

## 7. Teach toasts (copy lives here, not in the JSON)

There is no `teach` field in schema v1.1, so this copy lives
here, not in the JSON. Show each once, on a safe platform, at
the moment the mechanic first appears:

- **Level 1, on the entry pad (runes):** title
  "🌌 NEW WORLD — Aurora Isles!", body: "Step on a glowing
  rune to light the path ahead — in order, when there is more
  than one. A wrong step lights nothing, so there is nothing to
  lose: try them all. Wisps drift slowly and are easy to wait
  out. A secret fish hides behind the arch on the goal island."
- **Level 2, on chaining into Rune Garden (three-rune sequence
  + moving platform):** title "🌌 Rune Garden", body: "Three
  runes now, in order: 1, then 2, then 3. The second rune lights
  a moving platform's path — wait for it to drift close, then
  jump! The third rune lights the way ahead and a hidden ledge
  east of the goal island."
- **Level 3:** no new mechanic, no toast. (The full rune chain
  across the isles is the test of the timing already taught.)

## 8. Level loading, chaining, records, achievements

**What the engine does (all built in `1b473a9`):**
`LEVELS_W6` / `BUILT_LEVELS_W6` via the same loader as W5;
`levelById` = `LEVELS.concat(LEVELS_W4, LEVELS_W5, LEVELS_W6)`;
`startGameAtWorld(6)` (guard `n>6`, locked-6 rejected while
`unlockedWorld` is 5); `completeW6Level` (record → chain
6-1→6-2→6-3 → `winWorld()` on L3, L2 teach toast on chaining);
`w6Medal` (GDD §6: gold = all fish + beat gold par, silver =
≥ fish−1 + silver par, else bronze); `worldBest[6]` (24 fish);
Collection panel World 6 row (24 fish + per-level medals/times);
achievements `ACH_AURORA_ISLES` (🌌 Aurora Walker — win
World 6) and `ACH_AURORA_SECRETS` (🔎 Aurora Secret Hunter —
all 4 secret fish); W5-win unlocks W6; W6-win does NOT unlock 7
(World 7 is not built). Campaign total 153 = 24 existing +
129 new; W6 = 24; running total after W6 = 99 of 153.

**Par times (from the 5-seed prover, 2026-12-05 — never
invented):** L1 gold 17 / silver 22 (best 16.63, slowest
21.68); L2 gold 23 / silver 32 (best 22.98, slowest 31.97);
L3 gold 30 / silver 44 (best 29.30, slowest 43.02 — the wide
spread is wisp-wait variance: the waits depend on wisp phase
at arrival, which varies by seed). Seed 12345's run records
L1 silver (18.48), L2 gold (22.98), L3 silver (43.02).
L3 gold is the hardest in the world (only the best prover
seed, 29.30 s, beats 30 s); L2 gold is beaten by only the best
prover seed too (22.98 s beats 23 s); and so is L1 gold
(16.63 s beats 17 s). That is by construction: gold is the
ceiling of the best of 5, so exactly one seed beats each gold,
and silver is the ceiling of the slowest of 5, so all 5 seeds
beat silver. The medals are hard — a player must match the
prover's best run for gold — and L3's wide spread (29.30–43.02)
is wisp-wait variance, not route variance.

## 9. What World 6 does NOT need

- No new player move (double jump and dash already exist).
- No new enemy AI (wisps reuse the crab patrol loop + damage
  check, with a glow orb instead of a crab body).
- No new hazard type (the rune puzzle is state + platform
  visibility, not a hazard; there are no spikes in World 6).
- No new physics constants (the validator proves completability
  with the current ones; no shipping physics was altered).
- No save-format change (per-level records fit the v3 records in
  `src/saveStore.js`; `worldBest[6]` works by pass-through).

## 10. Exact checklist (as built)

| # | Item | Data flag | Verified by |
|---|---|---|---|
| 1 | Rune order gate (per-level), silent no-op out of order; relighting; reset on respawn | `puzzles[]: {type: "rune"}` | `tests/test-w6-mechanics.js` (11 checks) + prover rune section (PP-62 regression incl.) |
| 2 | Lit-path segments hidden + not solid until lit; moving platform lit by rune-2 | `platforms[].seg` / `litBy` | validator (25 checks, 14 sabotage) + prover rune R2/R3 + mp section |
| 3 | Wisp drift; never enters a checkpoint island | `enemies[]: {type: "wisp"}` | mechanics test + prover R5 (1,800 samples, 0 violations) + hazard section |
| 4 | Lantern arch / night pine decor + aurora bands | `decor[]` | visual F1–F7 + 12 screenshots |
| 5 | Night-indigo palette / lighting / aurora-isles music | `theme` | screenshots + shot run (`music=aurora-isles`) + prover F2 |
| 6 | Secret ledges reachable (double jump reliable; single jump knife-edge — §6) | `secrets[]` | prover par runs (4/4 secrets, 5/5 seeds) + save section |
| 7 | Teach toasts (§7) on safe platforms | — (copy in this doc) | screenshots (toast visible) |
| 8 | Load levels 1–3 from JSON, chain goals, records, achievements | `src/levels/world6-level*.json` | `tests/test-w6-wiring.js` (12 checks) + prover save section |
| 9 | Deterministic gameplay proof (category (a)), all 24 World 6 fish | — | `tests/proof-w6.cjs` (5 seeds, 24/24, hearts 3) |
