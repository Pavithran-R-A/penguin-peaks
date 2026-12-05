# M4 Work Breakdown — Worlds 4–8 (for WS-F execution)

**Owner:** WS-F (Phase F campaign expansion), working from this breakdown.
**Design authority:** `docs/release/GAME_DESIGN_DOCUMENT.md` (§4 campaign,
§5 mechanics, §7 visual identity). **Technical authority:**
`docs/release/ARCHITECTURE.md` (level format §5, migration §4).
**Prerequisite:** WS-C Steps 0–4 landed (level format + loader live, so new
worlds are JSON + art + tests, not copied gameplay code). Do **not** start
World 4 by copying the `addPlatform` block in `app/index.html` — if the
loader is not ready, that is the first task, not a reason to hard-code.
**Per-level acceptance (every level, no exceptions):** level JSON validates
with zero errors and zero unsigned warnings; Phase D reachability prover
passes every mandatory jump at multiple timings; a deterministic
gameplay proof (category (a)) — input-driven completion with no
teleports, no `winGame()` calls — is recorded; medal par times are set
from prover-run data (category (a)); the §7 visual checklist passes;
no placeholders, no inaccessible world-map buttons. (Categories per
`VERIFICATION_TERMINOLOGY.md`; a prover run is never a "playthrough"
of the packaged application.)

**Shared per-world checklist (applies to Worlds 4–8):**

- [ ] 3 level JSON files in `src/levels/` + manifest entry
- [ ] World theme (palette, fog, lighting, music id, ambience id)
- [ ] Signature mechanic implemented + teach toast + safe practice island
- [ ] Enemy/hazard variation (where applicable) with telegraphs
- [ ] Landmark + decor set (original art, provenance in `ASSET_LICENSES.md`)
- [ ] 6–10 fish per level, 1–2 secrets per level, 2 checkpoints (min 1)
- [ ] Per-level medals (bronze/silver/gold) + par times from real runs
- [ ] 2 new achievements (world completion + world secret set)
- [ ] Reachability proof + deterministic gameplay proof (category (a)) per level
- [ ] Visual checklist + screenshot set per level
- [ ] Save records verified (per-level best fish/time/medal persist)

**Fish budget (corrected 2026-12-04 by coordinator — WS-F caught the error):**
per-level tables govern, not the flat 8/level assumption: W4 8+8+9=25,
W5 8+9+9=26, W6 7+8+9=24, W7 8+9+10=27, W8 8+9+10=27 → **129 new fish**;
campaign total 24 (existing) + 129 = **153 fish**. Adventure-mode victory
target is redefined per GDD §6 (per-level `fishRequired`, adventure =
sum of level requirements), not "20 of 24" — WS-B's PP-11 fix must land
first or in parallel, since per-world objectives are its subject.

---

## World 4 — Crystal Caverns

**Identity:** teal/blue cave glow, warm lantern light, giant glowing
crystal landmark. Music: `crystal-caverns`. Ambience: `cave-drip`.
**Signature mechanic:** slippery crystal slopes + collapsing ice.
**New art:** crystal formations (3 sizes), lantern props, cave ceiling
silhouette, collapsing-ice crack texture/state.
**New code (sim):** surface friction flag per platform (`slippery` in
level JSON); collapsing platform state machine (idle → cracking 0.8s →
fallen → respawn 3s). No new enemy type — crystal spikes reuse the
spikes hazard with a new visual.
**Difficulty:** gaps ≤ 5.5u, but landings are slippery — the challenge is
stopping, not reaching. Enemy count: 1 crab (L1) → 2 (L3).

| Level | Name | Teaches / tests | Levels detail |
|---|---|---|---|
| 4-1 | Crystal Entry | Slippery slopes on safe ground; slide-to-stop; one collapsing platform as a bridge | 8 fish, 1 crab, 1 secret (hidden ledge past the flag island — the worked example `src/levels/world4-level1-crystal-entry.json` is the starting point; WS-F handcrafts the final geometry, it is not shipped as-is) |
| 4-2 | The Shard Descent | Vertical descent: drop chains between slippery ledges; collapsing ice as the only path down | 8 fish, 2 crabs, 1 secret (fish under the descent bridge); first vertical section in the game — camera must track the drop |
| 4-3 | Heart of the Crystal | Slippery + collapsing + moving platforms combined; the giant crystal as the final climb | 9 fish, 2 crabs, 2 secrets; gold par is the tightest so far — set from the best of 5 real runs |

**Tests:** friction property test (slippery platform decelerates at ~¼
rate); collapsing-platform lifecycle test (crack → fall → respawn, player
standing on it falls with it); reachability on slippery landings
(overshoot is a real failure mode — prover must test full-speed
approaches, not just standing jumps).
**Risks:** slippery + moving platform combined can feel unfair; if the
prover shows full-speed landings routinely overshoot, widen L2/L3
landing platforms before touching friction values.

## World 5 — Blizzard Ridge

**Identity:** white-out grey-blue, warm-lit shelter windows, windmill
shelter hut landmark. Music: `blizzard-ridge`. Ambience: `howling-wind`.
**Signature mechanic:** wind gusts (push + lift) on a visible timer —
flags and snow particles show direction and strength before the gust
hits; shelter alcoves are wind-free.
**New art:** windmill hut, shelter alcoves, windsock/flag props,
drifting snow intensification.
**New code (sim):** wind zones in level JSON (`hazards: [{type:'wind',
direction, strength, period, duration}]`); wind force applied in
`step()` as an acceleration, never as a teleport; updraft zones give
lift for high routes.
**Difficulty:** gaps ≤ 5.5u; the challenge is timing, not distance.
Gusts never push the player off a checkpoint island. Enemy count: 2
crabs (L1) → 3 (L3), placed only in sheltered spots so wind + enemy is
never a double hazard on the same jump.

| Level | Name | Teaches / tests | Levels detail |
|---|---|---|---|
| 5-1 | First Gust | Wind on a wide safe bridge; gust timer taught with flags; shelter alcove introduced | 8 fish, 1 crab, 1 secret (behind the windmill) |
| 5-2 | Shelter Run | Alternating gust/shelter rhythm; a jump that is only possible during a lull; first updraft (optional high fish) | 9 fish, 2 crabs, 1 secret (updraft route) |
| 5-3 | Whiteout Pass | Sustained wind with short lulls; momentum chain through gusts; the hut as the final checkpoint | 9 fish, 3 crabs, 2 secrets; the hardest timing level — lull windows ≥ 2.5s, never shorter |

**Tests:** wind force property test (push magnitude = strength, direction
correct, zero in shelter); gust-timing test (a jump started at gust
onset vs lull — prover covers both); focus-loss test (a gust must not
kill the player while paused — wind is sim time, frozen on pause).
**Risks:** wind that feels random is the #1 frustration risk in the
game — if playtesters cannot predict gusts, the telegraphs (flags,
particles, audio swell) are insufficient and must be strengthened
before any numbers change.

## World 6 — Aurora Isles

**Identity:** night indigo, green aurora bands, glowing paths, lantern
light. Music: `aurora-isles`. Ambience: `night-crickets` (soft).
**Signature mechanic:** glowing paths / light runes — stepping on a
rune lights the next path segment (environmental puzzle, no fail state:
a wrong step just doesn't light anything).
**New art:** aurora sky shader/bands, glowing rune tiles, lantern
arches, night pines.
**New code (sim):** rune state per level (`hazards`/`decor` extension or
a new `puzzles` array in the format — **format v1.1 decision needed
before L1 is built**; do not hack runes into `decor`); lit-path
segments as platform visibility state.
**Difficulty:** gaps ≤ 5u; the challenge is route-finding, not
precision. No new enemy — wisp hazards drift slowly and are avoidable
by waiting. This is the breather world after Blizzard Ridge.

| Level | Name | Teaches / tests | Levels detail |
|---|---|---|---|
| 6-1 | First Light | One rune, one path; the aurora arch as the goal | 7 fish, 0 enemies, 1 wisp, 1 secret (behind the arch) |
| 6-2 | Rune Garden | Three-rune sequence; a rune that lights a moving platform's path | 8 fish, 2 wisps, 1 secret (lit only by the third rune) |
| 6-3 | The Long Night | Full rune chain across the isles; optional wisp-dodging high route for the last fish | 9 fish, 3 wisps, 2 secrets; gold par set from 5 real runs |

**Tests:** rune logic test (step order, relighting, reset on respawn);
wisp drift test (never enters a checkpoint island); format v1.1 schema
test for the new `puzzles` field.
**Risks:** scope risk — if rune puzzles prove fiddly in prototype,
replace with "glowing path timing" (GDD §13 Q4) rather than shipping a
frustrating puzzle. Decide at the 6-1 prototype review, not at 6-3.

## World 7 — Frozen Kingdom

**Identity:** pale blue-white, gold accents, ancient ice gate landmark,
largest interconnected environments. Music: `frozen-kingdom`.
Ambience: `distant-bells` (soft).
**Signature mechanic:** none new — combined movement chains
(dash → double-jump → slide) and crumbling bridges. This world proves
the player has mastered everything.
**New art:** ice gate, pillars, banners, crumbling-bridge segments.
**New code (sim):** armoured crab (slide to pass — it blocks the path
and cannot be jumped over on narrow bridges; telegraphed by its raised
claws); crumbling bridge (like collapsing ice but linear, falls in
sequence behind the player).
**Difficulty:** gaps ≤ 6u chained; the challenge is chaining without
stopping. Enemy count: 2 armoured crabs (L1) → 4 (L3, mixed with normal
crabs).

| Level | Name | Teaches / tests | Levels detail |
|---|---|---|---|
| 7-1 | The Old Gate | First armoured crab (wide island, slide taught by example); first dash-jump chain | 8 fish, 2 crabs (1 armoured), 1 secret |
| 7-2 | Bridge of Echoes | Crumbling bridge run; chain of 3 movement links without a safe stop | 9 fish, 3 crabs (2 armoured), 1 secret (under the bridge, slide-only) |
| 7-3 | Throne of Ice | Everything combined; the longest level in the game; the ice gate as the final climb | 10 fish, 4 crabs (2 armoured), 2 secrets; the hardest gold par in the game |

**Tests:** armoured-crab test (blocks path, slide passes, jump does not
on a narrow bridge); crumbling-bridge sequence test; chain reachability
(dash → double-jump → slide landing, prover covers all three orderings).
**Risks:** the most likely world to be tuned too hard — if the prover
passes but human playtesters fail a chain 3+ times in a row, add a
mid-chain safe island before widening any gap.

## World 8 — The Last Summit

**Identity:** dawn — rose-gold first light, the Summit flag, the whole
world visible below. Music: `the-last-summit`. Ambience: `dawn-wind`.
**Signature mechanic:** none new — a mastery test combining every prior
mechanic, one section per world (a callback to each world's signature:
slippery, wind, runes, chains), culminating in a sunrise ending.
**New art:** summit flag (larger, gold), sunrise sky, memorial cairn
with Pebbles' footprints.
**New code:** none expected — if new code is needed, the design is wrong.
**Difficulty:** gaps ≤ 6u chained; every section is individually
forgiving (wide landings, generous checkpoints) so the challenge is
endurance and memory, not any single jump.

| Level | Name | Teaches / tests | Levels detail |
|---|---|---|---|
| 8-1 | The Long Climb | Callbacks: slippery (W4) then wind (W5) in sequence | 8 fish, 2 crabs, 1 secret |
| 8-2 | Aurora's Farewell | Callbacks: runes (W6) then chains (W7) | 9 fish, 3 crabs, 2 secrets |
| 8-3 | The Summit | The final ascent: all mechanics, the sunrise, the ending — the last fish is the hardest secret in the game | 10 fish, 3 crabs, 2 secrets; ending sequence (flag + sunrise + Collection summary) |

**Tests:** full-campaign completion (Adventure mode, Worlds 1–8, one
run — deterministic gameplay proof, category (a), as a minimum;
real-application input-driven completion, category (c), preferred);
ending-sequence test (flag triggers the ending, not just the win
screen); save-verification after campaign completion.
**Risks:** anticlimax — the ending must feel earned. If the summit
sequence reads as "just another flag", it is not done; add the sunrise
transition and the Collection summary before calling W8 complete.

---

## Execution order & dependencies

1. **World 4 first** (smallest new-code surface: friction + collapsing
   ice). Prototype the two mechanics in a test arena before building
   4-1.
2. **World 5** (wind is the biggest new sim system; needs the most
   tuning time — start it while 4 is in playtest, not after).
3. **World 6** (format v1.1 decision for runes must be made before 6-1;
   the breather pacing only works if 5 is genuinely hard).
4. **World 7** (no new mechanics except armoured crabs; mostly level
   design — the longest design time, the least code time).
5. **World 8 last** (it callbacks everything; it cannot be built until
   4–7 are final).

**Cross-cutting (do once, use everywhere):** per-level medal/record
plumbing (WS-B PP-11 + save v3), world-map UI for 8 worlds (Phase J),
per-world music/ambience (Phase L), visual checklist per world
(Phase I). **Do not** build 5 worlds of art before the first world is
playtested — World 4 is the art-pipeline pilot; its review gates the
art approach for 5–8.
