# Penguin Peaks — Game Design Document

**Status:** Design target for the commercial release (M4, Phases C/E/F/G).
**Branch:** `ws-arch` (Phase C architecture + Phase E design workstream).
**Base:** mission branch `release/penguin-peaks-commercial-v1` @ `98ddc0e` — 3 worlds,
24 fish, 10 achievements, suite 17/17 green.
**Mission doc:** `~/workspace/penguin-peaks-release-mission/MASTER_EXECUTION_MISSION.md`
(§8 Phase E, §9 Phase F, §10 Phase G).
**Companion docs:** `ARCHITECTURE.md` (modular refactor + level format),
`M4_WORK_BREAKDOWN.md` (per-world execution plan for Worlds 4–8).

> This document is the design authority for the campaign. It describes what
> the game **will be**; the shipped 3-world build is the starting point, not
> the target. Nothing here claims to be already built or verified — every
> level is individually designed, playtested and validated before it counts
> (mission §9). All characters, levels, art and music are original; no
> proprietary characters, levels, art assets, music or distinctive IP are
> copied (mission §8).

---

## 1. Identity — what Penguin Peaks is

**One sentence:** A cozy 3D adventure platformer about Pebbles, a small
penguin in a red scarf, hopping across floating icy islands at sunset to
gather fish, outwit grumpy crabs, and climb to the top of the world.

**Pillars (every design decision is checked against these):**

1. **Cozy, never cruel.** Warm sunset light, soft snow, a brave little
   penguin. Failure costs a heart and a short walk back, never progress,
   never a grind wall. The game is approachable first; mastery is optional.
2. **Movement is the fun.** Running, jumping, double-jumping, dashing and
   belly-sliding must feel good before anything else is added. If a
   mechanic does not make moving feel better, it does not ship.
3. **Readable at a glance.** Platforms, hazards, fish and the next goal are
   always visually distinct. Beauty never hides information.
4. **Earned, not bought.** Premium purchase, no ads, no energy, no
   pay-to-win. Everything unlockable is earned by playing.
5. **Original.** Pebbles, the worlds, the music and the art are ours. The
   game wears its influences (classic 3D platformers, cozy adventure
   games) openly and copies none of them.

**Tone:** gentle humour, quiet wonder. No dialogue trees, no cutscene
bloat — the story is told by the climb itself, by what Pebbles finds, and
by the world getting higher, colder and more beautiful.

---

## 2. The character — Pebbles

- **Who:** a small emperor-penguin chick, round, curious, determined.
  The red scarf is the signature: it streams behind Pebbles in the wind,
  flutters on a jump, and is the primary readable cue for speed and
  direction (scarf angle = velocity direction).
- **Personality (shown, not told):** eager hop on landing, proud chest-out
  idle, worried waddle near an edge, joyful spin on collecting the last
  fish of a level, exhausted flop on the flag island after a hard climb.
- **Animation language:** squash-and-stretch on jump/land, flipper
  windmilling in the air, belly-down slide pose with feet trailing,
  scarf as a secondary-motion element. Every state transition has an
  anticipation frame (crouch before jump, lean before dash) so the
  player can read intent — theirs and the character's.
- **Customisation (cosmetics, earned only):** scarf colours/patterns,
  hats (knitted beanie, explorer cap, aurora crown), slide trails
  (snow sparkle, petals, starlight). Cosmetics never affect physics or
  scores, and never gate content.

---

## 3. Core loop

```
Explore → Learn → Master → Discover → Complete → Unlock → Replay
```

**Moment-to-moment (30 seconds):** run across an island, judge a gap,
jump (or double-jump, or dash), land, grab a fish, hear the chime, see
the counter tick. A crab patrols ahead — time the pass or slide under
its path. A checkpoint flag waves — tap it, safe.

**Level-to-level (5–10 minutes):** enter a level, learn its one new idea
(a moving platform, a wind gust, a slippery slope), use it to reach the
flag, collect as many fish as you can, earn a medal, unlock the next
level and maybe a cosmetic.

**Campaign-to-campaign (hours):** finish all 8 worlds, find the secret
fish, beat your own times, chase gold medals, unlock everything, then
speedrun the full adventure.

**The three currencies of progress (all earned in play, never bought):**

| Currency | Earned by | Spent on |
|---|---|---|
| Fish (per level) | Collecting in a level | Medals, level completion, campaign progress |
| Secrets | Finding hidden fish / ledges | Collection page, cosmetics, achievements |
| Medals / best times | Finishing fast and completely | Bragging rights, speedrun leaderboards (local), completion % |

---

## 4. Campaign — 8 worlds, ~24 levels

Three levels per world (24 total). Each world has one signature mechanic,
one enemy/hazard variation, one landmark, its own palette and music.
Worlds 1–3 exist today (Sunset Shallows, Crab Crossing, Flag Peak) and
are **rebuilt as data-driven levels** in the new format (same geometry
and feel, validated by the Phase D reachability prover) — they are not
left as hard-coded special cases.

| # | World | Signature mechanic | Enemy / hazard | Landmark | Palette / light |
|---|---|---|---|---|---|
| 1 | **Sunset Shallows** | Walk, jump, fish | — (no enemies) | Snowman on the home island | Warm orange sunset, pink sea |
| 2 | **Crab Crossing** | Moving platforms, double jump | Patrolling crabs | Twin pines at checkpoint 1 | Deeper dusk, violet sea |
| 3 | **Flag Peak** | Dash, precision jumps | Faster crabs, spike strips | The tall flag island | Golden hour, long shadows |
| 4 | **Crystal Caverns** | Slippery crystal slopes, collapsing ice | Crystal spikes, cave drips | Giant glowing crystal | Teal/blue cave glow, warm lanterns |
| 5 | **Blizzard Ridge** | Wind gusts (push + lift), shelter alcoves | Wind-blown snow, ice spikes | Windmill shelter hut | White-out grey-blue, warm windows |
| 6 | **Aurora Isles** | Glowing paths, light puzzles (step on runes to open the way) | Wisp hazards (drift, don't patrol) | Aurora arch | Night indigo + green aurora |
| 7 | **Frozen Kingdom** | Combined movement: dash + slide + double-jump chains | Armoured crabs (slide to pass), crumbling bridges | Ancient ice gate | Pale blue-white, gold accents |
| 8 | **The Last Summit** | Everything combined, no new mechanic — mastery test | All prior hazards, fair spacing | The Summit flag + sunrise | Dawn: rose-gold, first light |

**World structure (each world):** Level 1 teaches the signature mechanic
on safe ground; Level 2 combines it with a prior mechanic; Level 3 is
the mastery test with the world's hardest (still fair) route plus its
best-kept secret. Every level has: a spawn, 2 checkpoints (except short
intro levels, min 1), a goal flag, 6–10 fish, at least 1 secret fish,
and a par time for medals.

**Difficulty curve (designed, not accidental):**

- **Gap width** (the core difficulty number): W1 ≤ 3.5u, W2 ≤ 4.5u,
  W3 ≤ 5.5u (dash-assisted), W4–W6 ≤ 5.5u with a hazard on the landing,
  W7 ≤ 6u chained, W8 ≤ 6u chained with wind. These are maxima, not
  averages — most gaps stay 1–2u under the cap so the flow never stalls.
- **Enemy speed:** 1.2–1.5 (W2) → 1.8–2.0 (W3) → 2.2 (W7 armoured,
  but slower turning). Enemy count per level: 1 (W2) → 4 (W7), never
  more than one enemy per island.
- **Hearts:** 3 everywhere. Damage knocks Pebbles back and grants
  1.5s invulnerability; falling costs one heart and respawns at the
  last checkpoint. Zero hearts = level restart from the last checkpoint
  with fish kept (never a full-level wipe — cozy first).
- **Teaching:** every new mechanic is introduced on a safe island with
  a teach toast and a practice gap before any hazard appears (the
  existing dash-teach pattern in World 3 is the template).

**What the curve is calibrated against:** the fixed physics constants
(SPEED 7.2, JUMP 10.5, GRAV 26 — see ARCHITECTURE.md §2). A level is
only "designed" when the Phase D reachability prover has shown every
mandatory jump is possible with the real physics at multiple timings,
and a human (category (e)) or an input-driven run — deterministic
gameplay proof (category (a)) or real-application input-driven
completion (category (c)) — has actually completed it.

---

## 5. Mechanics (the complete set — no more, no less)

| Mechanic | Unlocked | Feel target |
|---|---|---|
| Run / turn | W1 | Accelerate 22 u/s², stop in ~0.3s, no ice-skating |
| Jump (variable height) | W1 | Hold = higher; release early = short hop; coyote 0.16s, buffer 0.16s |
| Double jump | W2 | Second jump resets vertical velocity once per airtime; flipper flap + sound cue |
| Belly slide | W1 (taught W2) | Hold X while moving: momentum preserved, gentle steering, brake on release |
| Dash | W3 | 0.25s burst, cooldown 1s, only in air or on ground, direction = movement |
| Moving platforms | W2 | Sinusoidal, carry the player (position delta applied every step) |
| Slippery surfaces | W4 | Friction ~¼ of normal; slide chains into jumps |
| Collapsing ice | W4 | Cracks on touch, falls after 0.8s, respawns after 3s |
| Wind | W5 | Gusts on a visible timer (flags/particles show direction); push ±, lift in updrafts |
| Light runes / glowing paths | W6 | Step on a rune to light the next path segment; purely environmental puzzle |
| Combined chains | W7–W8 | Dash → double-jump → slide sequences; each link individually forgiving |

**Explicitly NOT in the game:** wall-jumping (breaks the floating-island
readability), swimming (the sea is scenery, not a mechanic), combat
(Pebbles dodges, never attacks), timers that kill (par times gate medals
only, never completion), lives (hearts reset per attempt, not per
session).

---

## 6. Progression, medals, records

**Per level (the unit of completion):**

- **Fish:** collect `fishRequired` (usually all but 1–2 of the level's
  fish) to open the goal flag. Extra fish count toward the medal.
- **Medals:** Bronze = finish the level. Silver = finish with
  ≥ (fish − 1) fish. Gold = all fish **and** beat the gold par time.
  (The shipped build's gold = 24 fish / 2:00 across the whole
  adventure is replaced by per-level medals; the adventure-wide medal
  becomes the sum of level medals.)
- **Best time:** stored per level, only for **valid** runs — a run is
  invalid (practice mode, stalled/suspended, or interrupted by a
  focus-loss pause) if the speedrun clock cannot be trusted, and it
  never overwrites a valid best (PP-11, PP-13).
- **Secrets:** each level hides 1–2 secret fish / ledges. Finding one
  unlocks a Collection entry with a hint for the next.

**Campaign:**

- Worlds unlock in order; a world's Level 1 unlocks when the previous
  world's Level 3 is completed (any medal). Individual levels are
  replayable freely and never contaminate adventure records.
- **Adventure mode** (the full climb, Worlds 1–8 in order, one timer,
  one fish total) is the speedrun mode. **Practice mode** (single
  level) is for learning and never writes adventure records.
- **Collection page:** every fish, secret and cosmetic, with counts and
  hints. **Achievements:** 10 shipped; target 30 for release (see §8).

**Save model:** versioned save (v3 in the prototype `src/saveStore.js`),
per-level records, backup slot, corrupt-save recovery, future-schema
protection. Progress is local-first; Steam Cloud sync is a Phase M
stretch goal, never claimed before it is tested.

---

## 7. Visual identity

**Art direction (one line):** *a warm paper-lantern sunset over a cold
blue world* — the contrast between warm light and cold ice is the whole
look.

- **Character:** soft rounded forms, big eyes, red scarf as the accent
  colour. Silhouette readable at 30 pixels.
- **Environment:** low-poly stylised ice with snow caps, rounded edges,
  no photorealism. Platforms read as islands: snow top, ice sides, warm
  rim light from the sunset. Decor (pines, snowmen, crystals, lanterns,
  arches) is placed to frame the path, never to clutter it.
- **Lighting:** warm directional sun (low angle, long shadows), cool
  hemisphere fill, per-world fog colour. Night worlds (W6) keep a warm
  lantern glow so the cozy feeling survives the dark.
- **Effects:** snow particles, landing puffs, fish sparkles, dash streaks,
  checkpoint beams (the existing light-beam language is kept — it is
  how the player reads "go here next").
- **Readability rules (hard rules, checked per world):**
  1. Every platform edge the player must land on is lit or rimmed.
  2. Hazards are warm-coloured (spikes amber/red) against cold ice.
  3. Fish glow gold; the goal flag is white + gold; checkpoints are
     grey until activated, green after.
  4. No decorative object may sit on a landing zone.
  5. The landing shadow (blob under Pebbles) is always visible while
     airborne.

**UI:** rounded panels, warm cream text on deep plum, one display font
for titles and one readable font for body. All screens navigable by
keyboard and controller with visible focus. No text smaller than 12px
at 1080p for essential information.

---

## 8. Achievements (target 30 for release; 10 shipped)

Shipped (10): First Win, Full Hearts, No Damage, Fishmonger (50 fish),
Speedy Penguin (win ≤ 2:00), Dash of Speed, + 4 more in
`ACHIEVEMENTS` (see `app/index.html` ~line 836). New achievements are
added in themed sets, each with a real unlock condition and a progress
string — never "collect 10,000 fish" grind, never a hidden condition
the player cannot discover:

- **Explorer set:** first secret found; all secrets in a world; all 24
  levels completed; every level gold-medalled.
- **Movement set:** first double-jump chain; first slide over 3 seconds;
  dash across the Flag Peak gap; complete a level without taking damage.
- **Speed set:** gold time on any level; gold on all levels in a world;
  finish Adventure mode under the gold par.
- **Collection set:** 100 / 500 / 1,000 lifetime fish; all cosmetics owned.
- **Cozy set:** sit idle for 30s and watch Pebbles nap; visit every world.

Each achievement fires a toast + sound + Collection entry the moment it
unlocks, never in a batch at the end of a level.

---

## 9. Player motivation & psychology (§10 Phase G)

The retention loop is **Explore → Learn → Master → Discover →
Complete → Unlock → Replay**, driven by genuine enjoyment, not by
manipulation. Concretely:

- **Immediate feedback:** every fish chimes (pitch rising with combo),
  every landing puffs, every checkpoint sings. The game answers every
  action within 100ms.
- **Short-term goals:** the HUD always shows the next objective
  ("World 4 — Crystal Entry: reach Checkpoint 1 · 🐟 3/6"), the
  objective marker always points at it.
- **Long-term goals:** the Collection page and the world map show
  exactly what is left and where it is (after its hint is earned).
- **Mastery:** medals and best times give experts a reason to replay
  without punishing casual players — bronze is "you finished", gold is
  "you flew".
- **Discovery:** secrets are hidden in plain sight (a ledge behind a
  crystal, a fish under a bridge), hinted after the first find, never
  randomised.
- **No dark patterns:** no daily streaks, no energy, no artificial
  scarcity, no pay-to-win, no loot boxes, no "buy more hearts". The
  premium price buys the whole game.

**Failure handling:** when Pebbles falls or is hurt, the game says why
("The wind pushed you — wait for the flags to still") via a teach toast
the first time a hazard causes a death, and the respawn is instant at
the last checkpoint with fish kept. A new player must always understand
why they failed and how to improve.

---

## 10. Replayability

1. **Medals** — bronze/silver/gold per level, with par times tuned so
   gold is a real achievement, not a participation prize.
2. **Secrets** — 1–2 hidden fish/ledges per level; the Collection page
   tracks them.
3. **Cosmetics** — earned by medals, secrets and achievements; visible
   on Pebbles and in the world map.
4. **Speedrun** — Adventure mode with a valid-run clock, per-level best
   times, and a results screen that shows exactly how far from the next
   medal the run was ("Gold time 2:00.0 was 1.2 seconds away!").
5. **Practice** — any level, any time, no record risk.
6. **Difficulty/assist (accessibility, not a mode):** reduced camera
   shake, reduced flash, high-contrast indicators, remappable controls,
   and an assist toggle (extra heart, slower crabs) that marks runs as
   practice so competitive records stay honest.

---

## 11. Audio direction (for Phase L)

Original synthesized/chiptune-inspired score today (WebAudio tone
synthesis); the release target is a small set of original melodic loops
(one per world family: sunset / cave / storm / night / kingdom /
summit), plus distinct SFX for jump, double-jump, dash, slide, fish
(combo pitch ladder), checkpoint, hurt, fall, win and achievement.
Audio rules: one master mixer with music / SFX / ambience channels
and a mute-all that mutes **everything** including wind (PP-18); no
audio node accumulation; pause and focus loss silence gameplay audio
immediately; volume balance set by listening, not by counters.

---

## 12. What "done" means for this document

This GDD is done when: every world has its three levels built as
data-driven levels, every level has passed the Phase D reachability
prover **and** a deterministic gameplay proof (category (a)) or
real-application input-driven completion (category (c)), every medal
par time has been set from prover-run data (category (a)) or
real-application runs (category (c)) (not guessed), the visual
checklist (§7) has passed per world, and the owner has playtested
Worlds 1–8 (category (e)).
Until then it is a target, and any deviation (a mechanic that does not
feel good, a level that cannot be tuned fair) is resolved by changing
the design — not by relaxing the acceptance bar (mission §9).

---

## 13. Open design questions (owner decisions, not assumptions)

1. **Price / positioning:** premium price point for Steam + Microsoft
   Store — recommendation deferred to Phase F commercial work, needs
   comparable-game research and owner approval. No price is claimed here.
2. **Steam achievements / Cloud:** integrate only if the Steamworks
   work is genuinely done and tested; otherwise the local achievement
   system ships alone and the store page says so.
3. **Assist-mode defaults:** extra heart on by default for first-time
   players, or off? (Recommendation: off, offered after 3 deaths on one
   level — needs owner sign-off.)
4. **World 6 light puzzles:** scope risk — if rune puzzles prove fiddly
   in prototype, replace with "glowing path timing" (step on lit tiles)
   rather than shipping a frustrating puzzle.
