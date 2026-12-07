# Penguin Peaks — World Designs: Worlds 4–8

**Status:** WS-F campaign-expansion designs, 2026-12-04 (revised after the
WS-C merge `6d5e457`).
**Design authority:** `docs/release/GAME_DESIGN_DOCUMENT.md` (§4 campaign,
§5 mechanics, §7 visual identity).
**Execution authority:** `docs/release/M4_WORK_BREAKDOWN.md` — this doc
follows the M4 level tables exactly (names, fish/crab/secret counts,
mechanics, landmarks). Where the M4 breakdown sketches a world in a few
lines, this doc adds the per-world detail the mission §9 requires
(visual identity, palette, music direction, difficulty curve, set
pieces). Where an earlier WS-F draft contradicted M4/GDD, M4/GDD wins;
the contradictions are listed in the revision note at the end.
**Technical authority:** `docs/release/ARCHITECTURE.md` (level format
§5) + `docs/release/LEVEL_FORMAT.md` (WS-F adoption record).

**Campaign totals (per the M4 per-level tables):** 8 worlds, 24 levels;
new fish 25 + 26 + 24 + 27 + 27 = **129** (Worlds 4–8), campaign total
24 + 129 = **153**. Note: M4's summary line says "120 new fish /
144 total" as a rough budget; the per-level tables sum to 129/153 and
the tables are authoritative — the coordinator reconciles the summary
line. Fish required per level = fish minus secret fish (World 4:
7/7/7); the same rule applies to Worlds 5–8 unless their level files
say otherwise.

**Difficulty doctrine (all worlds, GDD §4):** gap maxima W4–W6 ≤ 5.5u,
W7–W8 ≤ 6u chained; most gaps 1–2u under the cap. The main route is
always completable with the moves taught so far, using single jumps
with a 0.92 safety margin on the reachability formulas in
`LEVEL_FORMAT.md` §3. Challenge lives in optional routes, secrets,
hazards and par times — never in a mandatory frame-perfect jump. Every
world introduces its mechanic on a wide, safe platform before
combining it with hazards. Every level: a spawn, 2 checkpoints,
a goal flag, 6–10 fish, ≥ 1 secret fish, a par time.

---

## World 4 — Crystal Caverns (levels 4-1 – 4-3) — IMPLEMENTED AS DATA

**Identity (M4):** teal/blue cave glow, warm lantern light, giant glowing
crystal landmark. Music: `crystal-caverns`. Ambience: `cave-drip`.
**Signature mechanic:** slippery crystal slopes + collapsing ice.
**New art:** crystal formations (3 sizes), lantern props, cave ceiling
silhouette, collapsing-ice crack texture/state.
**New code (sim):** surface friction flag per platform (`slippery` in
level JSON); collapsing platform state machine (idle → cracking 0.8 s →
fallen → respawn 3 s). No new enemy type — crystal spikes reuse the
spikes hazard with a new visual.
**Difficulty:** gaps ≤ 5.5u, but landings are slippery — the challenge is
stopping, not reaching. Enemy count: 1 crab (L1) → 2 (L3).

- **Visual identity:** enclosed cavern, no open sky. Platforms are ice
  shelves jutting from crystal walls; giant crystal columns and arches
  frame the route; light shafts fall from cracks above. The exit island
  of Level 3 holds the **Crystal Heart** — a huge warm-gold crystal
  cluster, the world's landmark.
- **Palette:** deep blue-violet darks (`#101a30`–`#1a2b4a`), cold cyan
  crystal glow (`#7df0e4`–`#8ff5ff`), pale ice tops (`#d2ecff`–`#dff4ff`),
  warm gold accent (`#ffd166`) reserved for the Heart, fish and
  checkpoints so the eye always knows what matters. (Theme integers in
  the level files are the WS-C fixture values, reused verbatim.)
- **Music direction:** sparse bell-like arpeggios over a low drone, A
  minor, 96–110 BPM; the drone resolves to a warm major chord on the
  Level 3 exit island. Quieter than Worlds 1–3 — the cavern should feel
  still.
- **Enemy / hazard variation:** `spikes` hazards rendered as glowing
  cyan crystal spikes (same trigger as ice spikes); `crab` enemies with
  a crystal-shell visual, speed 1.5–1.8 (matching the shipped
  progression 1.2 → 2.0). No new AI — new reads on known behaviours.
- **Landmark:** the Crystal Heart on the Level 3 goal island.
- **Optional secrets:** Level 1: hidden ledge past the goal island
  (dash/double-jump, fish). Level 2: fish on a ledge under the descent
  bridge. Level 3: two secret fish — a high ledge east of the moving
  platform, and a ledge behind the Heart.
- **Collectible structure:** 25 fish — 8 in Level 1 (7 required),
  8 in Level 2 (7 required), 9 in Level 3 (7 required). No fish on a
  collapsing or moving platform except Level 3's moving-platform fish,
  which sits at the platform's base centre so it stays over the
  platform at every patrol phase.
- **Difficulty curve:** Level 1 `introductory` (par 90/150) — slippery
  taught on wide safe platforms, one generous collapsing bridge with
  an alternative route; Level 2 `moderate` (par 100/160) — vertical
  descent, the collapsing bridge as the only way down; Level 3
  `challenging` (par 110/180) — every mechanic combined, two
  collapsing gates, moving platform, crab gauntlet. Tops fall 7.0 →
  0.5 in Level 2, then climb 0.5 → 9.8 in Level 3.
- **Memorable set pieces:** (1) the first slippery slide across the
  Level 1 entry shelf with the cavern opening below; (2) the Shard
  Descent — dropping between slippery ledges with the bridge cracking
  underfoot; (3) the timed leap from the moving platform onto the
  gauntlet island in Level 3, with the Crystal Heart glowing ahead.
- **Levels:** `src/levels/world4-level1-crystal-entry.json` (Crystal
  Entry), `world4-level2-shard-descent.json` (The Shard Descent),
  `world4-level3-heart-of-the-crystal.json` (Heart of the Crystal).
  All validated — see `tests/test-world4-levels.js` (schema v1 zero
  errors/warnings + reachability + gate proofs).
- **Tests (M4):** friction property test (slippery decelerates at ~¼
  rate); collapsing lifecycle test (crack → fall → respawn, player
  standing on it falls with it); reachability on slippery landings
  (overshoot is a real failure mode — the prover must test full-speed
  approaches, not just standing jumps).
- **Risks (M4):** slippery + moving platform combined can feel unfair;
  if the prover shows full-speed landings routinely overshoot, widen
  the Level 2/3 landing platforms before touching friction values.

---

## World 5 — Blizzard Ridge (levels 5-1 – 5-3)

**Status (WS-W5, 2026-12-05): IMPLEMENTED** — `src/levels/world5-level*.json`
(26 fish), wind mechanic + wiring in `app/index.html`, prover
`tests/proof-w5.cjs` all 7 sections pass, 12 screenshots
(`tests/shot-w5.cjs`), full suite green on branch `ws-w5`. Spec:
`docs/release/WORLD5_MECHANICS.md`. Par times from the 5-seed prover:
L1 gold 19 / silver 20; L2 gold 18 / silver 19; L3 gold 19 / silver 20.
**Identity (M4):** white-out grey-blue, warm-lit shelter windows,
windmill shelter hut landmark. Music: `blizzard-ridge`. Ambience:
`howling-wind`.
**Signature mechanic:** wind gusts (push + lift) on a visible timer —
flags and snow particles show direction and strength before the gust
hits; shelter alcoves are wind-free.
**New art:** windmill hut, shelter alcoves, windsock/flag props,
drifting snow intensification.
**New code (sim):** wind zones in level JSON (`hazards: [{type: 'wind',
direction, strength, period, duration}]` — already in schema v1);
wind force applied in `step()` as an acceleration, never as a
teleport; updraft zones give lift for high routes.
**Difficulty:** gaps ≤ 5.5u; the challenge is timing, not distance.
Gusts never push the player off a checkpoint island. Enemy count:
2 crabs (L1) → 3 (L3), placed only in sheltered spots so wind + enemy
is never a double hazard on the same jump. (M4 table: 1/2/3 crabs;
the table governs — 1 crab in Level 1.)

- **Visual identity:** open ridge, near-whiteout conditions. Platforms
  are wind-scoured rock-and-ice spines; snow blows horizontally,
  visibility pulses with the gusts; shelter alcoves are carved hollows
  with warm lantern light — the only warm colour in the world. The
  landmark is the **windmill shelter hut** on the Level 3 goal island.
- **Palette:** whiteout whites and pale blues (`#e8f2fa`, `#bcd6ea`),
  slate rock (`#5a6a7a`), lantern amber (`#ffb03a`) as the sole warm
  accent. Fog is heavy and close; the hut's windows are the navigation
  aid.
- **Music direction:** driving but sparse — low strings pulse with the
  wind cycle, a single flute line on top; 112 BPM; the music ducks
  (not stops) inside shelter alcoves. Wind ambience is a gameplay cue:
  gust onset has a distinct audio swell 0.5 s before the push.
- **Enemy / hazard variation:** crabs return as ridge crabs (slower,
  wider patrol) on shelter islands only; `wind` hazards are the
  primary threat; ice `spikes` return in sheltered spots. No new
  enemy type.
- **Landmark:** the windmill shelter hut (Level 3 goal island).
- **Optional secrets:** Level 1: behind the windmill (shelter alcove
  secret). Level 2: updraft route (optional high fish). Level 3: two
  secrets — one in a sustained-wind corridor, one behind the hut.
- **Collectible structure:** 26 fish — 8 / 9 / 9. No fish inside a
  gust zone's strongest push band; every fish must be collectible
  during a calm window (lull windows ≥ 2.5 s, never shorter — M4).
- **Difficulty curve:** Level 1 `moderate` — wind on a wide safe
  bridge, gust timer taught with flags, shelter alcove introduced;
  Level 2 `challenging` — alternating gust/shelter rhythm, a jump
  only possible during a lull, first updraft (optional high fish);
  Level 3 `challenging` — sustained wind with short lulls, momentum
  chain through gusts, the hut as the final checkpoint. The hardest
  timing level in the game so far.
- **Memorable set pieces:** (1) the first tailwind jump — the gust
  catches Pebbles mid-air and carries them across a gap that looks
  impossible; (2) a shelter alcove with a lantern, a fish and a
  snowman while the blizzard howls outside — the cozy beat of the
  world; (3) the final approach to the windmill hut with its windows
  glowing through the snow.
- **Levels:** 5-1 First Gust (8 fish, 1 crab, 1 secret); 5-2 Shelter
  Run (9 fish, 2 crabs, 1 secret); 5-3 Whiteout Pass (9 fish, 3 crabs,
  2 secrets). Built as `src/levels/world5-level*.json` (WS-W5,
  2026-12-05). Enemy counts follow the M4 table (1/2/3 crabs).
- **Tests (M4):** wind force property test (push magnitude = strength,
  direction correct, zero in shelter); gust-timing test (a jump started
  at gust onset vs lull — prover covers both); focus-loss test (a gust
  must not kill the player while paused — wind is sim time, frozen on
  pause). All three green: `tests/test-w5-mechanics.js` (13 checks)
  + `tests/proof-w5.cjs` gust section.
- **Risks (M4):** wind that feels random is the #1 frustration risk —
  if playtesters cannot predict gusts, strengthen the telegraphs
  (flags, particles, audio swell) before any numbers change.

---

## World 6 — Aurora Isles (levels 6-1 – 6-3)

**Identity (M4):** night indigo, green aurora bands, glowing paths,
lantern light. Music: `aurora-isles`. Ambience: `night-crickets` (soft).
**Signature mechanic:** glowing paths / light runes — stepping on a
rune lights the next path segment (environmental puzzle, no fail state:
a wrong step just doesn't light anything).
**New art:** aurora sky shader/bands, glowing rune tiles, lantern
arches, night pines.
**New code (sim):** rune state per level in the new `puzzles`
array (format v1.1, implemented WS-W6 2026-12-05 —
`src/levelFormat.js` + `src/levelLoader.js`, `334ca5c`); lit-path
segments as platform visibility state. **Status: BUILT** —
levels 6-1 – 6-3 live in `src/levels/world6-level*.json`,
wired into the game (`1b473a9`), prover green
(`tests/evidence/proof-w6.json`), 12 screenshots
(`tests/evidence/shot-w6-*.png`). See
`docs/release/WORLD6_MECHANICS.md` (as-built spec).
**Difficulty:** gaps ≤ 5u; the challenge is route-finding, not
precision. No new enemy — wisp hazards drift slowly and are avoidable
by waiting. This is the breather world after Blizzard Ridge.

- **Visual identity:** nighttime. Deep indigo sky with a slowly
  shifting aurora band (green → teal → violet); platforms are dark
  basalt edged with glowing moss; paths are marked by light, not by
  geometry — the correct route glows, the wrong one doesn't.
  Fireflies drift. The landmark is the **Aurora Arch**, a natural stone
  arch on the Level 3 goal island that frames the aurora.
- **Palette:** near-black indigo (`#0c1226`), aurora green/teal/violet
  (`#7dffb0`, `#6de8ff`, `#b78cff`), warm mushroom lanterns
  (`#ffcf7d`), pale ice only as a highlight. The brightest thing in
  frame is always the path forward.
- **Music direction:** the quietest world — slow music-box arpeggios
  over a soft pad, 72 BPM, no percussion; a single chime when the
  player steps onto a lit path tile. The aurora gets a slow filter
  sweep.
- **Enemy / hazard variation:** **wisps** — slow floating lights that
  drift along a fixed loop; touching one costs a heart, but it also
  lights the path (hazard and lantern at once). No crabs, no spikes:
  the dark already punishes carelessness; the world uses falls and
  wisps instead.
- **Landmark:** the Aurora Arch (Level 3 goal island).
- **Optional secrets:** Level 1: behind the arch (1 secret). Level 2:
  lit only by the third rune (1 secret). Level 3: two secrets — one on
  the wisp-dodging high route, one behind the full rune chain.
- **Collectible structure:** 24 fish — 7 / 8 / 9. Two fish per level on
  the route, the rest behind optional puzzle steps.
- **Difficulty curve:** Level 1 `moderate` — one rune, one path, the
  aurora arch as the goal; Level 2 `challenging` — three-rune sequence,
  a rune that lights a moving platform's path; Level 3 `challenging` —
  full rune chain across the isles, optional wisp-dodging high route
  for the last fish.
- **Memorable set pieces:** (1) the first glow-path lighting up under
  Pebbles' feet in the dark; (2) a light bridge fading behind the
  player as they slide across; (3) stepping through the Aurora Arch as
  the aurora flares.
- **Levels:** 6-1 First Light (7 fish, 0 enemies, 1 wisp, 1 secret);
  6-2 Rune Garden (8 fish, 2 wisps, 1 secret); 6-3 The Long Night
  (9 fish, 3 wisps, 2 secrets). **Built WS-W6 2026-12-05**
  (the format v1.1 `puzzles` decision that blocked 6-1 is made and
  implemented — see `LEVEL_FORMAT.md` §6).
- **Tests (M4):** rune logic test (step order, relighting, reset on
  respawn); wisp drift test (never enters a checkpoint island); format
  v1.1 schema test for the new `puzzles` field.
- **Risks (M4):** scope risk — if rune puzzles prove fiddly in
  prototype, replace with "glowing path timing" (GDD §13 Q4) rather
  than shipping a frustrating puzzle. Decide at the 6-1 prototype
  review, not at 6-3.

---

## World 7 — Frozen Kingdom (levels 7-1 – 7-3)

**BUILT — WS-CAMP78B, 2026-12-07** (`src/levels/world7-level*.json`; 27 fish, 37 platforms, 9 enemies; landed from WS-CAMP78's build shifted −307 into the reserved re-zed bands, W7-L1 entry pad == W6-L3 goal platform verbatim; prover `tests/proof-w7.cjs` all 8 sections PASS). Deviations from this design are recorded in the level `notes` and in `COMPLETABILITY_PROOF.md` §8: armoured crabs do not exist in the runtime (normal crabs used); `pillar` decor is schema-valid but unbuildable (PP-106 — replaced with `crystal`).

**Identity (M4):** pale blue-white, gold accents, ancient ice gate
landmark, largest interconnected environments. Music:
`frozen-kingdom`. Ambience: `distant-bells` (soft).
**Signature mechanic:** none new — combined movement chains
(dash → double-jump → slide) and crumbling bridges. This world proves
the player has mastered everything.
**New art:** ice gate, pillars, banners, crumbling-bridge segments.
**New code (sim):** armoured crab (slide to pass — it blocks the path
and cannot be jumped over on narrow bridges; telegraphed by its raised
claws); crumbling bridge (like collapsing ice but linear, falls in
sequence behind the player).
**Difficulty:** gaps ≤ 6u chained; the challenge is chaining without
stopping. Enemy count: 2 armoured crabs (L1) → 4 (L3, mixed with
normal crabs).

- **Visual identity:** monumental. Wide plazas, colonnades, staircases
  that switch back, statues (penguin kings with scarves), frozen
  fountains, banners. The scale jumps: platforms are 1.5× wider than
  anywhere else, but the gaps are wider too. The landmark is the
  **ancient ice gate** on the Level 3 goal climb.
- **Palette:** royal — deep blue stone (`#2c4a6e`), gold trim
  (`#d4a017`), crimson banners (`#a03040`), white snow, pale ice. The
  warmest palette since World 1, deliberately: the kingdom was a warm
  place once.
- **Music direction:** the most orchestral world — a proper theme with
  a melody (the game's main theme returns in full for the first time),
  120 BPM, with a choir-like pad on the plazas. The Level 3 approach
  restates the World 1 sunset theme as a counter-melody: the journey
  coming home.
- **Enemy / hazard variation:** **armoured crabs** (slide to pass,
  telegraphed raised claws) plus normal crabs; **crumbling bridges**
  (linear collapse behind the player). Crystal-crabs and snow imps do
  not return here — the M4 enemy set is armoured + normal crabs only.
- **Landmark:** the ancient ice gate (Level 3 final climb).
- **Optional secrets:** Level 1: a fish on a high ledge reachable only
  by slide → jump. Level 2: a fish under the bridge, slide-only.
  Level 3: two secrets — one on a chained route, one in a hidden room
  behind a banner (lore + a cosmetic scarf-colour unlock hook).
- **Collectible structure:** 27 fish — 8 / 9 / 10. Combos are mastery,
  not gates: the *fast* route needs a combo but the *safe* route
  doesn't. Level 2's bridge run has a mid-chain safe island if
  playtesters fail a chain 3+ times in a row (M4 risk rule).
- **Difficulty curve:** Level 1 `challenging` — first armoured crab
  (wide island, slide taught by example), first dash-jump chain;
  Level 2 `expert` — crumbling bridge run, chain of 3 movement links
  without a safe stop; Level 3 `expert` — everything combined, the
  longest level in the game, the ice gate as the final climb, the
  hardest gold par in the game.
- **Memorable set pieces:** (1) the first plaza — the camera pulls back
  (widest shot in the game) to show the colonnade; (2) the crumbling
  bridge run with the bridge falling away behind Pebbles; (3) passing
  through the ice gate as the kingdom's bells sound.
- **Levels:** 7-1 The Old Gate (8 fish, 2 crabs — 1 armoured,
  1 secret); 7-2 Bridge of Echoes (9 fish, 3 crabs — 2 armoured,
  1 secret); 7-3 Throne of Ice (10 fish, 4 crabs — 2 armoured,
  2 secrets). Longest design time, least code time (M4).
- **Tests (M4):** armoured-crab test (blocks path, slide passes, jump
  does not on a narrow bridge); crumbling-bridge sequence test; chain
  reachability (dash → double-jump → slide landing, prover covers all
  three orderings).
- **Risks (M4):** the most likely world to be tuned too hard — if the
  prover passes but human playtesters fail a chain 3+ times in a row,
  add a mid-chain safe island before widening any gap.

---

## World 8 — The Last Summit (levels 8-1 – 8-3)

**BUILT — WS-CAMP78B, 2026-12-07** (`src/levels/world8-level*.json`; 27 fish, 34 platforms, 8 enemies; landed from WS-CAMP78's build shifted −307 into the reserved re-zed bands; prover `tests/proof-w8.cjs` all 9 sections PASS, incl. the campaign ending). Deviations from this design are recorded in the level `notes` and in `COMPLETABILITY_PROOF.md` §8: the enemy parade uses crabs only (runtime has crab/wisp only); the final flag does not gate on the campaign fish target (goal requires the per-level fishRequired); no camera pan (no new code); W8 L1 wind is gust-tolerant, not lull-only.

**Identity (M4):** dawn — rose-gold first light, the Summit flag, the
whole world visible below. Music: `the-last-summit`. Ambience:
`dawn-wind`.
**Signature mechanic:** none new — a mastery test combining every prior
mechanic, one section per world (a callback to each world's signature:
slippery, wind, runes, chains), culminating in a sunrise ending.
**New art:** summit flag (larger, gold), sunrise sky, memorial cairn
with Pebbles' footprints.
**New code:** none expected — if new code is needed, the design is wrong.
**Difficulty:** gaps ≤ 6u chained; every section is individually
forgiving (wide landings, generous checkpoints) so the challenge is
endurance and memory, not any single jump.

- **Visual identity:** the mountain. The lower levels revisit each
  world's palette in sequence (sunset → crystal → storm → aurora →
  kingdom) as the climb passes through them; the summit itself is above
  the clouds at dawn — gold and white, the warmest light in the game,
  with the whole journey visible below. The landmark is the **Summit
  Flag** itself, on a small island above the clouds.
- **Palette:** a deliberate tour — each level's first half uses the
  palette of the world it recalls, then the summit: dawn gold
  (`#ffd98a`), cloud white (`#ffffff`), sky blue (`#7fb8e8`). The final
  island is the brightest frame in the game.
- **Music direction:** the main theme in full, 128 BPM, building across
  all three levels; Level 3 drops to a single music-box line for the
  final walk to the flag, then the full theme returns for the victory
  fanfare. The soundtrack of the whole game is the reward.
- **Enemy / hazard variation:** a final parade — one crab, one
  crystal-crab, one snow imp, one wisp, one armoured crab, each on its
  own island, each guarding one fish. (Note: "snow imp" is M4's World 5
  enemy name; if World 5 ships a different enemy, this parade uses
  whatever World 5 shipped.) No new enemy. The last island before the
  summit has no enemy at all: the game lets the player breathe before
  the ending.
- **Landmark:** the Summit Flag.
- **Optional secrets:** Level 1: a sunset-shelf fish (callback to World
  1's first fish spot). Level 2: a lore secret — a message in a bottle
  from the First King. Level 3: the final secret is the view itself — a
  photo-spot platform above the clouds; standing on it triggers a slow
  camera pan over the whole campaign.
- **Collectible structure:** 27 fish — 8 / 9 / 10. The campaign total
  reaches 153. The Level 3 flag requires the campaign fish target
  (coordinator's call at integration — GDD §6 redefines victory per
  level, adventure = sum of level requirements); the flag island itself
  is reachable with 0 fish so a player who has come this far is never
  hard-blocked at the door.
- **Difficulty curve:** Level 1 `expert` — callbacks: slippery (W4)
  then wind (W5) in sequence; Level 2 `expert` — callbacks: runes
  (W6) then chains (W7); Level 3 `challenging` — deliberately easier:
  a victory lap, the final walk, the view. The last level is a reward,
  not a test.
- **Memorable set pieces:** (1) the first callback shelf — the player
  recognises World 1's sunset palette and realises how far they've
  climbed; (2) the gust-ridge dash — the single hardest jump in the
  game, with a checkpoint immediately before it so failure costs
  seconds, not progress; (3) the summit — clouds below, flag ahead,
  the camera pan, the fanfare. The ending: Pebbles plants the flag,
  the scarf waves, and the results screen shows the whole campaign —
  every world, every fish, every best time — as one journey.
- **Levels:** 8-1 The Long Climb (8 fish, 2 crabs, 1 secret); 8-2
  Aurora's Farewell (9 fish, 3 crabs, 2 secrets); 8-3 The Summit
  (10 fish, 3 crabs, 2 secrets; ending sequence — flag + sunrise +
  Collection summary).
- **Tests (M4):** full-campaign input-driven completion (Adventure
  mode, Worlds 1–8, one run); ending-sequence test (flag triggers the
  ending, not just the win screen); save-verification after campaign
  completion.
- **Risks (M4):** anticlimax — the ending must feel earned. If the
  summit sequence reads as "just another flag", it is not done; add
  the sunrise transition and the Collection summary before calling
  World 8 complete.

---

## Cross-world notes

- **Fish economy:** per the M4 tables — W4 8/8/9, W5 8/9/9, W6 7/8/9,
  W7 8/9/10, W8 8/9/10. `fishRequired` = fish minus secret fish.
- **Checkpoints:** 2 per level (GDD §4), one mid-level and one on the
  goal platform. The goal is a separate flag on the goal platform.
- **Teach cards:** exactly one per new mechanic, shown once on the
  level where it first appears, on a safe platform. World 5 teaches
  wind (Level 1), World 6 teaches runes (Level 1), World 7 teaches
  combos (Level 1), World 8 teaches nothing. (Teach copy lives in
  `WORLD4_MECHANICS.md` for World 4; the same pattern applies to
  Worlds 5–8 when they are built — there is no `teach` field in
  schema v1.)
- **Execution order (M4):** World 4 first → World 5 (start while 4 is
  in playtest) → World 6 (after the v1.1 runes decision) → World 7 →
  World 8 last. Do not build 5 worlds of art before the first world is
  playtested — World 4 is the art-pipeline pilot; its review gates the
  art approach for 5–8.
- **No filler rule (§9):** a level earns its place by a new
  arrangement, a new view, or a new test of a known skill. If a level
  cannot name its set piece, it is cut and its fish redistributed —
  never shipped as a repeated corridor.

## Revision note (what changed from the first WS-F draft)

The first draft (commit `01d4646`) was written before the WS-C merge
and contradicted M4/GDD in several places; it is superseded by this
revision:
- Fish budget was 8 per *world* (3/3/2); M4 is 8–10 per *level*
  (World 4: 8/8/9). Fixed.
- Level names were "The Crystal Shaft" / "The Crystal Heart"; M4 names
  are "The Shard Descent" / "Heart of the Crystal". Fixed. Level 2 is
  now a *descent* (tops fall), not an ascent.
- World 5's landmark was "Storm Beacon"; M4's is the windmill shelter
  hut. World 6 used mirror crystals; M4 uses runes (v1.1 decision
  pending). World 7 used royal guards / frozen fountains; M4 uses
  armoured crabs / crumbling bridges. World 8's enemy parade now
  follows M4's list. All fixed.
- Collapsing-ice timings were per-platform data (1.8–2.5 s); the fixed
  state machine (crack 0.8 s, respawn 3 s) governs. Fixed.
- The draft's lore/cosmetic secret types are dropped for World 4 (all
  secrets are fish, per GDD §4 "at least 1 secret fish"); the Crystal
  Heart shard survives only as the landmark's story, not as a secrets
  entry.
