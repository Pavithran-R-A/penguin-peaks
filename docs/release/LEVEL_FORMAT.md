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

## 1. Schema delta: NONE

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
