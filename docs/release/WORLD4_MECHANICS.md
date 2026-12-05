# World 4 (Crystal Caverns) — Mechanics Spec

**Status:** WS-F, 2026-12-04 (revised after the WS-C merge `6d5e457`).
Level data is complete and validated (`src/levels/world4-level*.json`,
`tests/test-world4-levels.js` — schema v1 zero errors/warnings,
reachability + gate proofs green).
**This doc is the exact list of game-code support the data needs.**
Nothing here is implemented by WS-F — WS-F was forbidden to edit
`app/index.html` / `main.js`. Each item names the data flag, what the
engine must do, the values the level data assumes, and how to verify it.
Schema references are to WS-C schema v1 (`ARCHITECTURE.md` §5,
`src/levelFormat.js`).

## 0. What already exists (no work needed)

- Platforms, moving platforms (`move: {axis, range, speed}`),
  fish, `spikes` hazards, `crab` enemies, checkpoints, goal flags,
  decor, music ticks, belly slide, double jump, dash — all present at
  base `98ddc0e` or in the WS-C prototype.
- The level data reuses the existing physics constants (`SPEED 7.2`,
  `GRAV 26`, `JUMP 10.5`, landing tolerance `0.55`); the validator's
  reachability model is derived from them, so no tuning change is
  required to make World 4 completable.

## 1. Slippery surfaces — `platforms[].slippery: true`

**Data used:** Level 1 platforms #1–#2; Level 2 platform #2; Level 3
platforms #1 and #7.

**What the engine must do:** when the player is grounded on a platform
whose `slippery` flag is true, ground friction must be near zero
(GDD §5: "friction ~¼ of normal"):
- Releasing movement input must **not** apply the normal grounded
  deceleration (`vel *= max(0, 1 - 14*dt)`). Recommended value: decel
  `~3.5/s` (≈¼ of 14/s) — the penguin glides to a stop over ~4–5
  units from full run speed.
- The belly-slide brake (pushing back against the slide direction,
  currently `6/s²`) must still apply — it is the player's only reliable
  brake, and the level design assumes it exists.
- Acceleration toward input (`22/s²` grounded) is unchanged; the feel
  difference is entirely in stopping, which is what makes the surface
  read as "slippery" without changing any jump.
- A visual read is required: slippery platforms must look different
  from ice at a glance (recommended: brighter, glossier top with a
  subtle sheen / faint blue tint, plus a few sparkle particles). A
  surface the player cannot see is a trap, not a mechanic.

**Values the data assumes:** the validator's "≥ 2.0 braking room"
rule for hazards on slippery platforms (`LEVEL_FORMAT.md` §2.6)
assumes a sliding penguin at 11 u/s can stop or turn within ~2 units
of *deliberate* braking (slide-brake `6/s²` + steering). If the
implemented friction is much lower than recommended, re-check Level 3
platform #1 (hazard 2.5 from the entry edge) in playtest — it is the
tightest case in the world.

**Verify:** a dedicated test arena (Phase H) — run at full speed onto
a slippery platform, release input, measure stopping distance;
compare against an ice platform. Then the deterministic gameplay
proof (category (a)) run of Level 1 (see `LEVEL_VALIDATION_PLAN.md`).

## 2. Collapsing ice — `hazards[]: {type: "collapsing-ice", x, z, top}`

**Data used:** Level 1 (1 hazard, marking platform #5); Level 2
(1 hazard, marking platform #4 — the descent bridge); Level 3
(2 hazards, marking platforms #2 and #8).

**What the engine must do (GDD §5 + M4 — fixed state machine, no
per-level timing data):**
- The hazard marks *which* platform collapses: the platform under the
  hazard's (x, z) at the hazard's `top`. The loader resolves this at
  load time; the hazard itself is not a separate solid.
- State machine: `idle → cracking 0.8 s → fallen → respawn 3 s`.
  Touch (player grounded on the platform) starts `cracking`; 0.8 s
  later the platform stops being solid (player falls through) with a
  visible collapse (recommended: mesh sinks/fades over 0.25 s with a
  crack sound + particle burst); 3 s after falling it returns to solid
  at full opacity. The timer runs regardless of player position.
- **Warning state is mandatory:** during `cracking` the platform must
  show cracks (texture change or crack decals) and play a creak sound,
  so the collapse is never a surprise. The level design's crossings
  (platform depth ≤ 4 units ≈ 0.56 s at full run speed, ≈ 0.6 s from
  standstill) assume the player gets a fair warning and can cross
  inside the window.
- A collapsing platform must never be a checkpoint platform, hold a
  fish, or hold an enemy — the data guarantees this, and the validator
  enforces it. The engine does not need to handle those cases, but it
  must not crash if data ever does.
- Moving + collapsing combined is not used and not supported by the
  data; if both ever appear on one platform, the engine should treat
  it as collapsing-only and the validator should be extended to reject
  the combination.

**Verify:** stand on each collapsing platform until it falls (all four
timings), confirm respawn after 3 s, confirm the crack warning appears
before the fall, confirm the player can cross each one in normal play
without waiting. Level 2's bridge is the only way down — also verify
the level is completable when the bridge is mid-collapse (wait for
respawn, retry from the mid checkpoint).

## 3. Crystal hazards — `hazards[]: {type: "spikes", ...}` + World 4 theme

**Data used:** Level 1 (1), Level 2 (1), Level 3 (3, two on the
gauntlet platform).

**What the engine must do:** identical trigger to existing ice spikes
(horizontal distance < 1.0, `|playerY - top| < 0.4`, same damage /
knockback / invulnerability behaviour), with a different visual when
the active world's theme is World 4: glowing cyan crystal cluster
instead of white spikes, plus a faint emissive pulse so it reads as
dangerous in the dark cavern. No new physics, no new timing, no new
hazard type (M4: "crystal spikes reuse the spikes hazard with a new
visual"). If the engine reuses the existing `addSpikes` code path with
a theme-driven material swap, that is the complete implementation.

**Verify:** walk into each crystal hazard in the deterministic
gameplay proof run (category (a)); confirm damage, knockback and
invulnerability match ice spikes exactly.

## 4. Crystal-crabs — `enemies[]: {type: "crab", ...}` + World 4 theme

**Data used:** Level 1 (1 crab, speed 1.5, on slippery platform #2);
Level 2 (2 crabs, speed 1.5); Level 3 (2 crabs, speed 1.5 and 1.8).

**What the engine must do:** identical patrol behaviour to existing
crabs (sinusoidal patrol, same 1.05 trigger radius, same damage),
with a crystal-shell visual (cyan-tinted body, small crystal spikes
on the shell) when the active world's theme is World 4, and the
`speed` values from the data (1.5–1.8, continuing the shipped
progression 1.2 → 1.5 → 1.8 → 2.0). No new AI, no new enemy type
(M4: "No new enemy type").

**Verify:** same as crabs — patrol stays on the platform, trigger
radius matches, damage matches.

## 5. Crystal decor — `decor[]: {type: "crystal"|"arch"|"lantern", ...}`

**Data used:** `crystal` clusters/columns/heart (scale 1.0–2.2),
`arch` over gaps, `lantern` props, plus `pine`/`mound` from the
existing set. One `crystal` at scale 2.0 on the Level 3 goal island is
the Crystal Heart landmark.

**What the engine must do:** render the decor types, all non-solid:
- `crystal`: a group of 3–5 octahedral crystals, cyan emissive. Scale
  distinguishes clusters (1.0–1.2) from columns (1.5–2.2) and from the
  Heart (2.0, warm gold emissive — not cyan, so it reads as the
  landmark, distinct from every other crystal in the world — with a
  slow pulsing glow).
- `arch`: two columns + a lintel crystal spanning a gap; non-solid
  (the player passes under it — it is visual only).
- `lantern`: a small warm-light prop (the world's warm accent).
- All are original procedural geometry (octahedra/cones), same
  technique as the existing pines and snowman — no external assets.

**Verify:** visual checklist per level (see
`LEVEL_VALIDATION_PLAN.md`): every decor item renders, none blocks
the route or reads as a pickup, the Heart is visible from the Level 2
goal island.

## 6. Cavern theme — `theme` (schema v1 integers)

**Data used:** all three levels reuse the WS-C fixture theme verbatim
(integer hex palette, `music: "crystal-caverns"`,
`ambience: "cave-drip"`).

**What the engine must do:**
- Apply the level's palette to sky/fog/ice materials when the level
  loads (the current game has one fixed sunset palette; World 4 needs
  per-level palette application, which is the same mechanism WS-C's
  level loader will need for every world after 3).
- Lighting: dim the sun, raise ambient slightly, add a cool fill so
  the cavern reads as enclosed rather than open sky. Crystal emissive
  materials provide the local light accents.
- Music: a new `crystal-caverns` track in the existing tone-based
  music system (same architecture as the current soundtrack — a note
  sequence, not sampled audio). Direction: sparse bell-like arpeggios
  over a low drone, A minor, brightening on the goal island. No new
  audio engine work.

**Verify:** screenshot comparison per level against the palette in
the data file; listen-test the track (automated tone counters are not
evidence of quality — Phase L).

## 7. Teach toasts (copy for the implementing agent)

There is no `teach` field in schema v1, so this copy lives here, not
in the JSON. The game already has the teach-toast mechanism (World 2
double-jump / World 3 dash toasts are the template). Show each once,
on a safe platform, at the moment the mechanic first appears:

- **Level 1, on the entry pad (slippery + collapsing):** title
  "❄️ NEW WORLD — Crystal Caverns!", body: "The ice here is slippery
  — you will slide further before you stop, so brake early. Watch for
  glowing crystal spikes, and do not linger on cracked, collapsing
  ice — it falls away under your feet! A high ledge nearby hides a
  bonus fish: only a double jump reaches it."
- **Level 2, on the entry pad (vertical descent):** title
  "⬇️ The Shard Descent", body: "This cavern drops straight down!
  Drop from ledge to ledge — you cannot climb back up the way you
  came. The collapsing bridge is the only way down: cross it without
  stopping, and mind the ledge underneath it."
- **Level 3:** no new mechanic, no toast. (The moving platform was
  taught in World 2; the combination is the test.)

## 8. Level loading from data files

**What the engine must do (WS-C's scope, listed here because World 4
depends on it):** load `src/levels/world4-level*.json` at runtime (or
at build time into the game bundle) and build platforms, fish,
hazards, enemies, checkpoints, goal, decor and theme from them via the
Step 4 loader, replacing the hard-coded `addPlatform` / `fishSpots` /
`addSpikes` / crab calls for levels 10–12. The campaign must chain:
finishing Level 1's goal starts Level 2 at its spawn, and so on.
Worlds 1–3 stay hard-coded until WS-C migrates them — World 4 must
not be blocked on that migration. `src/levels/manifest.json` (partial:
World 4 only) orders the three files.

## 9. What World 4 does NOT need

- No new player move (double jump and dash already exist).
- No new enemy AI (crystal-crab is a reskin with a speed value).
- No new hazard type (crystal spikes are `spikes` + theme).
- No schema extension (see `LEVEL_FORMAT.md` §1 — delta: none).
- No new physics constants (the validator proves completability
  with the current ones).
- No save-format change (checkpoints and per-level fish fit the v3
  per-level records in `src/saveStore.js`; if WS-C changes the save
  schema, that is their migration, not a World 4 requirement).
- No new achievement is required for World 4 to ship, though
  `ACH_CRYSTAL_HEART` (reach the Level 3 goal island) is a natural
  addition for Phase M.

## 10. Exact checklist for the implementing agent

| # | Item | Data flag | Est. scope |
|---|---|---|---|
| 1 | Slippery friction (~¼ rate) + visual read | `platforms[].slippery` | physics branch + material |
| 2 | Collapsing platforms: fixed 0.8 s crack / 3 s respawn + crack warning | `hazards[]: {type: "collapsing-ice"}` | state machine + visual + SFX |
| 3 | Crystal hazard visual (same trigger as spikes) | `hazards[]: {type: "spikes"}` + W4 theme | material swap |
| 4 | Crystal-crab visual + speed from data | `enemies[]: {type: "crab"}` + W4 theme | reskin |
| 5 | Crystal / arch / lantern decor meshes | `decor[]` | procedural geometry |
| 6 | Per-level palette / lighting / music track | `theme` | loader + track |
| 7 | Teach toasts (§7) on safe platforms | — (copy in this doc) | existing toast mechanism |
| 8 | Load levels 1–3 from JSON, chain goals | `src/levels/world4-level*.json` | WS-C loader (Step 4) |
| 9 | Deterministic gameplay proof (category (a)), all 25 World 4 fish | — | `tests/proof-w4.cjs` (Phase D) |
