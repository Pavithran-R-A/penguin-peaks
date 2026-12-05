# Penguin Peaks — Level Format: WS-F Adoption Record

**Status:** WS-F, 2026-12-04 (revised after the WS-C merge `6d5e457`).
**Canonical schema:** WS-C's level-format schema v1 —
`docs/release/ARCHITECTURE.md` §5, implemented in `src/levelFormat.js`.
**This doc does not define a second schema.** It records:
(a) that WS-F adopts schema v1 as-is for all World 4–8 level files,
(b) the **schema delta: NONE** — no extension was needed, and why,
(c) the WS-F level-authoring conventions layered on top of v1, and
(d) the reachability model WS-C explicitly left to the Phase D verifier,
as implemented by `tests/test-world4-levels.js`.

## 1. Schema delta: NONE for World 4; W5 delta (backward-compatible, formatVersion stays 1)

WS-C schema v1 already expresses everything World 4 needs. The three
things that looked like gaps on first reading are all answered by the
M4 breakdown / GDD, not by new fields:

| Apparent gap | Resolution (no schema change) |
|---|---|
| Collapsing-ice timing | Fixed state machine, not per-level data: GDD §5 "cracks on touch, falls after 0.8 s, respawns after 3 s"; M4 World 4 "idle → cracking 0.8 s → fallen → respawn 3 s". The `collapsing-ice` hazard type marks *which* platform collapses; the timings are engine constants. WS-F levels are designed so every collapsing crossing fits the 0.8 s window (crossing depth ≤ 4 units; the validator enforces depth/7.2 + 0.2 s ≤ 0.8 s). |
| Crystal spikes | M4: "crystal spikes reuse the spikes hazard with a new visual". Schema `hazards[].type: "spikes"` + the World 4 theme is the complete expression; the renderer picks the crystal visual by world/theme, not by a distinct hazard type. |
| Crystal-crabs | M4: "No new enemy type". Schema `enemies[].type: "crab"` with the World 4 speed (1.5–1.8, matching the shipped progression 1.2 → 2.0) and a crystal-shell visual by theme. |
| Crystal decor variants (cluster / column / arch / heart) | Schema `decor[].type` already has `crystal`, `arch`, `lantern`, `pillar`. Clusters/columns/heart are all `crystal` with different `scale` (heart = scale 2.0 on the goal island); arches are `arch`. The finer visual distinctions are art direction in `WORLD_DESIGNS.md`, not schema. |
| Teach toasts | No `teach` field in v1, and WS-F does not add one. The toast copy for each World 4 mechanic lives in `WORLD4_MECHANICS.md` §7 for the implementing agent; the toast *mechanism* already exists in the game. If a later world needs teach text in data, that is a v1.1 decision for the coordinator, not a silent WS-F field. |
| World 6 runes | M4 flags this explicitly: "format v1.1 decision needed before L1 is built; do not hack runes into `decor`". WS-F does not pre-decide it here. |

### 1a. World 5 delta (WS-W5, 2026-12-05 — adopted, backward-compatible)

World 5 genuinely needed fields v1 lacked, so WS-W5 extended the
format — as named, documented additions, **not** a version bump:
`formatVersion` stays 1 and every v1 file still validates unchanged.

| Addition | Exact shape | Why it could not be expressed in v1 |
|---|---|---|
| `wind` hazard | `hazards[]: {type: "wind", direction, strength, period, duration, phase?}` — `direction` in degrees on the horizontal plane (0=+x east, 90=−z north, 180=−x west, 270=+z south); `strength` = acceleration in u/s², range (0, 40]; `period` (0, 30], `duration` in (0, `period`), `phase` optional in [0, `period`). Requires `w`, `d`, `top` (the rect it covers); vertical band `[top−1.5, top+6]`. | No v1 hazard carries a timed, directional force. Hacking wind into `decor` would have hidden a gameplay mechanic from the validator (which enforces lull ≥ 2.5 s, the 1-second drift rule, and checkpoint/enemy shelter rules against these fields). |
| `updraft` hazard | `hazards[]: {type: "updraft", strength, period, duration, phase?}` — same timing fields as `wind`, no `direction` (strength is vertical lift). Requires `w`, `d`, `top`. | An updraft is vertical lift, not a horizontal push; overloading `wind` with a vertical direction would have made the validator's horizontal drift/lull model wrong for it. |
| `shelter` platform | `platforms[].shelter: true` (boolean, optional, default false). | Wind-free is a property of the platform the player stands on, not of a zone rect — a zone rect cannot express "this platform is safe" without the validator having to re-derive it from rect overlaps. |
| Decor types | `decor[].type` gains `windmill`, `shelter`, `windsock`, `flag`. | The wind telegraphs (windsock/flag tilt, windmill blades) and the shelter read are gameplay information, not scenery — they must be first-class decor the validator can clearance-check (no decor within 1.0 of a fish/checkpoint/goal, none on a landing zone). |

Rules carried over from the W4 delta: the extension is proposed
here with the exact levels that need it (World 5 only), levels stay
valid under v1 (a v1-only reader ignores the new fields), and no
level ships that only validates under a private schema. The W5
validator rules (lull ≥ 2.5 s, 1-second drift, checkpoint/enemy
shelter, fish ≥ 1.5u from the platform edge in the wind direction,
updraft target band) live in `tests/test-world5-levels.js`, enforced
the same way the W4 conventions are enforced by
`tests/test-world4-levels.js`.

If a future world genuinely needs a field v1 lacks, the process is:
propose it here as a named extension with the exact levels that need
it, keep the levels valid under v1 until the coordinator adopts the
extension, and never ship a level that only validates under a private
schema.

## 2. WS-F authoring conventions (layered on v1, not part of it)

These are conventions WS-F followed for World 4. They are enforced by
`tests/test-world4-levels.js`, not by `src/levelFormat.js`, so a level
can be schema-valid without following them — but a World 4–8 level
does not count as done unless it follows them (see
`LEVEL_VALIDATION_PLAN.md`).

1. **Entry pad.** Every level file starts with the previous level's
   goal platform duplicated verbatim as its first platform, and the
   spawn stands on it (`spawn.y == entry pad top`). This makes each
   file self-validating and the campaign physically continuous. The
   cross-file chain check verifies the duplication exactly. (World 4
   Level 1's entry pad is the southern tip of the World 3 flag island,
   9×7 at (0,−122), not the whole 13×11 island — the departure shelf.)
2. **Fish budget.** Per the M4 breakdown: 8 fish/level for Worlds 4–5
   Level 1–2, 9 for Level 3 (World 4: 8/8/9; World 5: 8/9/9;
   World 6: 7/8/9; World 7: 8/9/10; World 8: 8/9/10). `fishRequired`
   = fish count minus secret fish (World 4: 7/7/7). Every fish sits
   `top + 1.0` above a platform (same as Worlds 1–3); no mid-air arc
   fish, so levels validate with **zero schema warnings**.
3. **Checkpoints + goal.** Exactly 2 checkpoints per level (GDD §4):
   one mid-level, one on the goal platform (the exit checkpoint). The
   goal sits on the same platform as the exit checkpoint but ≥ 3.5
   away from it, so the two flags never overlap. No checkpoint sits on
   a slippery, collapsing, moving or hazard-covered platform.
4. **Secrets are optional by construction.** A secret fish's platform
   must not lie on any route to the goal: the goal stays reachable
   when the secret platform is removed from the graph. The validator
   proves this per secret.
5. **Collapsing rules.** A `collapsing-ice` hazard marks exactly one
   platform. That platform holds no fish, checkpoint or enemy; its
   depth is ≤ 4 units (crossable inside the fixed 0.8 s crack time);
   it is never the goal platform. Per-level gate expectations are
   recorded in the test (`GATE`): World 4 Level 1's bridge has an
   alternative route (a teach, not a gate); Levels 2–3's bridges gate
   the route (proven by BFS without them).
6. **Hazards are fair.** Every platform holding a `spikes` hazard
   keeps a safe standing point (a 0.5-grid sample ≥ 1.2 from every
   hazard on that platform). On a `slippery` platform, every hazard
   is ≥ 2.0 from the entry edge (braking room).
7. **Theme.** World 4 levels reuse the WS-C fixture theme verbatim
   (integer hex palette, `music: "crystal-caverns"`,
   `ambience: "cave-drip"`). Per-level palette variation is allowed
   but was not needed for World 4.
8. **No placeholders.** `notes` (a free-form designer annotation,
   ignored by the schema validator) records intent, timings and
   known trade-offs per level. A level whose `notes` says "TODO" is
   not a level.

## 3. Reachability model (the validator's physics)

WS-C's loader deliberately does **not** decide reachability ("it is
proven by the Phase D deterministic simulation verifier"). Until that
verifier exists, `tests/test-world4-levels.js` proves reachability
with the engine's own constants (`SPEED = 7.2`, `GRAV = 26`,
`JUMP = 10.5`, double jump `= JUMP * 0.94`, dash `25 u/s` for
`0.18 s`, landing tolerance `0.55`) and a **0.92 safety factor** — a
route that only works frame-perfectly does not count. Gap = shortest
horizontal distance between platform rects (0 if they touch/overlap);
moving platforms use closest approach over their patrol envelope.

| Edge | Condition (rise = targetTop − sourceTop, gap as above) |
|---|---|
| Walk | `gap ≤ 0.05` and `\|rise\| ≤ 0.55` |
| Single jump | `rise ≤ 2.0` and `gap ≤ 0.92 · 7.2 · (10.5 + √(110.25 − 52·rise)) / 26` |
| Double jump | `rise ≤ 3.8` and `gap ≤ 0.92 · 7.2 · (0.784 + √(2·(3.99 − rise)/26))` |
| Dash jump | `rise ≤ 2.0` and `gap ≤ min(9.5, jumpMax(rise) + 4.0)` |
| Drop (target lower) | `gap ≤ 0.92 · 7.2 · (0.404 + √(2·(2.12 + drop)/26))` |

Derivations: single-jump apex `10.5²/52 = 2.12`; air time to land at
height `rise` is `(10.5 + √(110.25 − 52·rise))/26`. Double jump adds a
second apex `9.87²/52 = 1.87` for a total height of `3.99`. Known
limitation (documented, not hidden): the BFS does not model a third
platform blocking the jump arc mid-flight, or moving-platform phase
timing — those are covered by the input-driven playtest in
`LEVEL_VALIDATION_PLAN.md`.

## 4. File layout (schema v1)

```
src/levels/world4-level1-crystal-entry.json   # per-world numbering: world4-level{1,2,3}
src/levels/world4-level2-shard-descent.json
src/levels/world4-level3-heart-of-the-crystal.json
src/levels/manifest.json                      # PARTIAL: World 4 only (see note inside)
```

Level files are pretty-printed JSON (2-space) for hand authoring; the
WS-C fixture was minified, the real levels are not. Campaign-global
level numbers (World 4 = levels 10–12) are **not** stored in the files
— schema v1 has no `level` field; order comes from the manifest.

## 5. Versioning

- Schema v1 (`formatVersion: 1`) is owned by WS-C / the coordinator.
  A breaking change (renamed field, new required field, changed
  physics constant in §3) is a v1.1/v2 decision, not a WS-F edit.
- This doc records WS-F conventions; it does not version the schema.

## 6. Format v1.1 decision (M4 coordinator, 2026-12-05)

**Decision (WS-P39, M4 coordinator): ADD a `puzzles` array to the
level format.** This unblocks World 6 (Aurora Isles), whose signature
mechanic is light runes — stepping on a rune lights the next path
segment (`M4_WORK_BREAKDOWN.md` World 6; GDD §5 "Light runes /
glowing paths"). The decision was flagged as required before World 6
Level 1 is built, in three places: `LEVEL_FORMAT.md` §1 ("World 6
runes … format v1.1 decision needed"), `M4_WORK_BREAKDOWN.md` ("format
v1.1 decision needed before L1 is built; do not hack runes into
`decor`"), and `LEVEL_VALIDATION_PLAN.md` §1 ("blocked on the format
v1.1 `puzzles` decision — do not validate (or build) 6-1 until it is
made").

**Schema (formatVersion 1.1, backward-compatible):**

```json
{
  "formatVersion": 1.1,
  "puzzles": [
    { "type": "rune", "id": "rune-1", "x": 0, "z": -40, "top": 1.0,
      "lights": ["seg-a"], "order": 1 }
  ]
}
```

- `puzzles` is **optional**: v1 files (no `puzzles` field) still parse
  unchanged — a v1.1 parser must accept `formatVersion: 1` files with
  no `puzzles` key. No existing World 4 level needs to change.
- Each puzzle entry: `type: "rune"` (the only type for World 6;
  other types need a new coordinator decision, not a silent
  extension), `id` (unique within the level), `x`/`z`/`top`
  (position, same conventions as fish/checkpoints), `lights`
  (optional list of lit-path segment ids this rune lights),
  `order` (optional int: the sequence position for ordered chains;
  absent = any order).
- Lit-path segments are **platform visibility state**: a segment is
  hidden / non-solid until its rune is stepped on, then visible and
  solid. The rune itself never blocks movement and has no fail state
  (a wrong step just doesn't light anything — GDD §5).
- **Do NOT hack runes into `decor`.** `decor` is visual-only by
  definition (LEVEL_FORMAT.md §1, WS-F conventions); a rune changes
  gameplay state and must be a first-class field so the validator,
  the reachability prover, and the loader can all reason about it.

**Rationale:** M4_WORK_BREAKDOWN.md World 6 requires a first-class
puzzle field; the alternatives were (a) hacking runes into `decor`
(rejected — `decor` is visual-only, and the validator/prover could not
see the puzzle), and (b) encoding runes as hazards (rejected — runes
are not hazards; they have no fail state and no damage). A new
optional array is the smallest change that expresses the mechanic.

**Implementation (lands with World 6, not here):** schema test for
the new `puzzles` field (v1 files still parse; v1.1 files validate;
bad puzzle entries fail validation) + rune logic test (step order,
relighting, reset on respawn) + wisp drift test (never enters a
checkpoint island) — the test list already specified in
`M4_WORK_BREAKDOWN.md` World 6. Until then, no level file may use
`puzzles`, and `LEVEL_VALIDATION_PLAN.md` checks for World 6 levels
16–18 stay NOT STARTED.

**Implementation note (WS-W6, 2026-12-05 — landed in `334ca5c` /
`9c8e09c`):** implemented exactly as decided above.
`src/levelFormat.js`: `FORMAT_VERSION = 1.1`,
`SUPPORTED_VERSIONS = [1, 1.1]`; `validateLevel` accepts both `1`
and `1.1` (v1 files with no `puzzles` still parse unchanged);
`PUZZLE_TYPES = ['rune']`; puzzle entry `{type:'rune', id`
(unique kebab), `x/z/top` numbers, `lights` optional string[],
`order` optional positive int, unique across puzzles`}`; platform
fields `seg` (optional string, unique within level) and `litBy`
(optional string, must match a rune puzzle id in the same level —
error otherwise); each `lights` entry must match a platform `seg`
whose `litBy` === that rune id; completeness rule — a `litBy`
platform must be named in its rune's `lights`; `normalizeLevel`
fills `puzzles: []` by default. `ENEMY_TYPES` gains `'wisp'`;
`DECOR_TYPES` gains `'lantern-arch'`, `'nightpine'`; `MECHANICS`
gains `'rune'`. `src/levelLoader.js` builds puzzles immediately
after platforms (before decor), passes `litBy`/`seg` through to
platform opts, routes `wisp` enemies via `makeWisp`, and dispatches
the new decor types. Verified by `tests/test-arch-level-format.js`
(21 checks), `tests/test-arch-level-loader.js`,
`tests/test-world6-levels.js` (25 checks, 14 sabotage tests), and
`scripts/validate-levels.js` (all 12 level files valid, zero
errors/warnings). The three World 6 JSONs are the only v1.1 files;
all other levels stay v1 and are unaffected. `LEVEL_VALIDATION_PLAN.md`
rows 16–18 are signed off A/B/C/E/H/J green 2026-12-05 (see that
doc); the v1.1 decision is no longer blocking.
