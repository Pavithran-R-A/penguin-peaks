# Penguin Peaks — Per-Level Validation Plan (all 24 levels)

**Status:** WS-F, 2026-12-04. **Authority:** mission §9 (Phase F) +
`M4_WORK_BREAKDOWN.md` ("Per-level acceptance (every level, no
exceptions)") + GDD §4/§12.
**Rule:** a level counts as done only when every applicable check below
passes **and the evidence is recorded in the sign-off table (§3)**. A
level that passes its checks on paper but has never been completed by
real input is not done. A level with a placeholder, an unvalidated
warning, or an unrecorded playthrough is not done.

## 1. Scope

| Worlds | Levels | State at writing |
|---|---|---|
| 1–3 Sunset Shallows / Crab Crossing / Flag Peak | 1–9 | Shipped as hard-coded geometry in `app/index.html`; **must be transcribed to schema-v1 JSON first** (WS-C Step 1) before this plan can apply to them as data. Until then, checks A–B run against the live game instead of the JSON. |
| 4 Crystal Caverns | 10–12 | Done as data (`src/levels/world4-level*.json`); checks A–B green via `tests/test-world4-levels.js`. Checks C–J still open (need the loader + live game). |
| 5 Blizzard Ridge | 13–15 | Done as data (`src/levels/world5-level*.json`); checks A–C, E, H, J green via `tests/test-world5-levels.js` + `tests/proof-w5.cjs` (2026-12-05). D/F/G/I partially open — D1/D2 human playtest, F6 landmark-visibility shot, G audio-by-ear, I2/I3/I4 controller/remap/touch are owner-gated or unverified (see sign-off rows 13–15). |
| 6 Aurora Isles | 16–18 | Built as data (`src/levels/world6-level*.json`, format v1.1); checks A–C, E, H, J green via `tests/test-world6-levels.js` + `tests/proof-w6.cjs` (2026-12-05). D/F/G/I partially open — D1/D2 human playtest, F6 landmark-visibility judgment, G audio-by-ear, I2/I3/I4 controller/remap/touch are owner-gated or unverified (see sign-off rows 16–18). |
| 7 Frozen Kingdom | 19–21 | Built as data (`src/levels/world7-level*.json`, format v1.1); checks A–C, E, H, J green via `tests/test-world7-levels.js` + `tests/proof-w7.cjs` (2026-12-07). D/F/G/I partially open — D1/D2 human playtest, F6 landmark-visibility judgment, G audio-by-ear, I2/I3/I4 controller/remap/touch are owner-gated or unverified (see sign-off rows 19–21). |
| 8 The Last Summit | 22–24 | Built as data (`src/levels/world8-level*.json`, format v1.1); checks A–C, E, H, J green via `tests/test-world8-levels.js` + `tests/proof-w8.cjs` (2026-12-07). D/F/G/I partially open — D1/D2 human playtest, F6 landmark-visibility judgment, G audio-by-ear, I2/I3/I4 controller/remap/touch are owner-gated or unverified (see sign-off rows 22–24). |

Per-level fish counts (M4 tables): W1–3: 8/level (existing 24 total).
W4: 8/8/9. W5: 8/9/9. W6: 7/8/9. W7: 8/9/10. W8: 8/9/10.
Campaign total: 153 fish.

## 2. The checklist (every level, no exceptions)

### A. Data validation (automated, CI)
- [ ] A1. Level file parses under schema v1 (`src/levelFormat.js`
  `parseLevel`): **zero errors, zero warnings**. A warning is a fail
  until a designer signs it off in the level's `notes` with a reason.
- [ ] A2. WS-F reachability validation passes
  (`tests/test-world4-levels.js` or its successor): every platform,
  fish, checkpoint and goal reachable by the BFS model
  (`LEVEL_FORMAT.md` §3) with the 0.92 safety factor; no overlapping
  solid geometry; entry pad == previous level's goal platform;
  secrets optional (goal reachable without each secret platform);
  collapsing-gate expectation matches the level's design.
- [ ] A3. Counts match the design: fish, `fishRequired` (= fish minus
  secret fish), 2 checkpoints, 1 goal, secrets as designed
  (`WORLD_DESIGNS.md`).
- [ ] A4. No fish on a collapsing or moving platform, except a fish
  explicitly designed for a moving platform (World 4 Level 3 fish #6)
  — which must be documented in the level's `notes` with the timing
  argument.
- [ ] A5. Manifest entry exists and orders the level correctly
  (`src/levels/manifest.json`).

### B. Reachability proof (Phase D — automated simulation)
- [ ] B1. Deterministic simulation verifier passes **every mandatory
  jump** (spawn → each fish → checkpoints → goal) at **multiple
  timings** (platform phase 0, ¼, ½, ¾ period for moving platforms;
  gust onset / lull for wind levels; bridge intact / respawning for
  collapsing levels), using the real physics.
- [ ] B2. Overshoot check: full-speed approaches to slippery landings
  are tested, not just standing jumps (World 4 M4 test note).
- [ ] B3. Drop chains are tested as falls, not jumps (World 4 Level 2,
  World 7 chains).
- [ ] B4. The prover's verdict is recorded per level (pass/fail +
  worst-case margin), not just "green".

### C. Input-driven completion (real game, no cheats)
- [ ] C1. A complete playthrough from level start to goal, driven by
  real keyboard/controller/touch input in the running application
  (headless harness or live Electron — either counts if the input is
  real). **No teleports, no `winGame()` calls, no injected fish, no
  modified hearts, no bypassed mechanics.** Recording (input log +
  game-state trace, or video) is kept as evidence.
- [ ] C2. All fish in the level collected in a single run (the
  completionist path), including every secret fish.
- [ ] C3. Death + checkpoint recovery exercised: fall (or hazard) after
  the mid checkpoint, respawn there with fish kept, finish the level.
- [ ] C4. The level's signature mechanic is exercised in the run
  (slippery stops, collapsing crossings, gust timing, rune order,
  movement chains — as applicable).
- [ ] C5. At least one full run with **zero damage** (medal path) and
  one run that deliberately fails each hazard once (to prove the
  failure is survivable and understandable).

### D. Fairness and feel (human judgement + measurements)
- [ ] D1. No mandatory jump requires frame-perfect timing (the 0.92
  safety factor in check A2 is the automated proxy; a human playtester
  confirms it by completing the level 3 times in a row without a
  jump-related death).
- [ ] D2. Every death in playtesting is attributable to a readable
  cause (the tester can say why they died and what to do differently).
  Unreadable deaths are design bugs, not player skill issues.
- [ ] D3. The teach toast (if any) appears on a safe platform before
  the mechanic is first needed, and is dismissable without losing
  progress.
- [ ] D4. Checkpoint placement: no checkpoint on a hazard, slippery,
  collapsing or moving platform; the longest stretch without a
  checkpoint is ≤ 60 seconds of play.
- [ ] D5. Overshoot/undershoot: a full-speed run onto each landing
  does not routinely throw the player off the far edge (World 4–5
  specific; widen the landing before touching friction/wind values).

### E. Medals and par times (data from real runs, never guessed)
- [ ] E1. Gold/silver par times are set from **the best of 5 real
  runs** (input-driven, no cheats), not from estimates. The 5 run times
  are recorded in the level's evidence.
- [ ] E2. Bronze = finish; silver = finish with ≥ (fish − 1); gold =
  all fish + beat gold par (GDD §6). All three are achievable and have
  been achieved at least once in testing.
- [ ] E3. Best time persists per level across close/reopen (save v3
  per-level records) and practice runs never overwrite adventure
  records (PP-11).

### F. Visual checklist (GDD §7 — per level, with screenshots)
- [ ] F1. Every platform edge the player must land on is lit or rimmed.
- [ ] F2. Hazards are warm-coloured against cold ice (World 4 crystal
  spikes read as dangerous in the dark cavern — emissive pulse visible).
- [ ] F3. Fish glow gold; goal flag is white + gold; checkpoints grey
  until activated, green after.
- [ ] F4. No decorative object sits on a landing zone or within 1.0 of
  a fish/checkpoint/goal.
- [ ] F5. The landing shadow (blob under Pebbles) is visible while
  airborne.
- [ ] F6. The world's landmark is visible from at least one earlier
  point in the level (World 4: the Crystal Heart from the Level 2 goal
  island).
- [ ] F7. Screenshot set kept: entry view, mid-level view, goal view,
  secret view (4 minimum per level), at 1080p, from the shipping build.

### G. Audio (per level, by listening)
- [ ] G1. World music track plays (correct `music` id), transitions
  cleanly from the previous level, and ducks (not stops) where the
  design requires it (World 5 shelters).
- [ ] G2. Mechanic audio cues are audible and timely (crack creak
  before a collapse, gust swell 0.5 s before the push, rune chime).
- [ ] G3. Mute-all silences **everything** including ambience (PP-18);
  pause silences gameplay audio immediately.

### H. Save and persistence (per level)
- [ ] H1. Completing the level persists: level complete, fish count,
  best time (valid runs only), medal, secrets found.
- [ ] H2. Progress survives close/reopen, and survives a corrupted
  primary save (backup recovery, `src/saveStore.js`).
- [ ] H3. Replaying the level does not corrupt the adventure record.

### I. Accessibility and input (per level)
- [ ] I1. Fully completable by keyboard alone and by controller alone
  (no mouse/touch-only action required).
- [ ] I2. Reduced camera shake / reduced flash settings do not hide
  any gameplay information (hazard telegraphs remain visible).
- [ ] I3. Remapped controls work (rebind jump/dash/slide, replay the
  level's hardest jump).
- [ ] I4. Touch layout: at phone width the level is completable with
  the on-screen controls (owner human-tap confirmation for the final
  sign-off; automated tap tests do not substitute).

### J. No placeholders
- [ ] J1. No placeholder geometry, text, art or audio in the level.
  Every decor item, fish, hazard and toast is final or explicitly cut.
- [ ] J2. The level appears correctly on the world map (unlocked state,
  fish count, best medal) with no inaccessible button.
- [ ] J3. The level's `notes` field contains no "TODO" / "FIXME" /
  "placeholder".

## 3. Sign-off table

One row per level. Status: `NOT STARTED` | `IN PROGRESS (checks: …)` |
`PASSED (date, evidence link)` | `FAILED (reason)`. A level is done
only when the row says `PASSED` with every check A–J ticked.

| Level | World / Name | Fish | A | B | C | D | E | F | G | H | I | J | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 Sunset Shallows L1 | 8 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | NOT STARTED (needs Step 1 transcription) |
| 2 | 1 Sunset Shallows L2 | 8 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | NOT STARTED |
| 3 | 1 Sunset Shallows L3 | 8 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | NOT STARTED |
| 4 | 2 Crab Crossing L1 | 8 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | NOT STARTED |
| 5 | 2 Crab Crossing L2 | 8 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | NOT STARTED |
| 6 | 2 Crab Crossing L3 | 8 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | NOT STARTED |
| 7 | 3 Flag Peak L1 | 8 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | NOT STARTED |
| 8 | 3 Flag Peak L2 | 8 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | NOT STARTED |
| 9 | 3 Flag Peak L3 | 8 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | NOT STARTED |
| 10 | 4 Crystal Entry | 8 | ☑ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | IN PROGRESS (A green via test-world4-levels.js; B–J need the loader + live game) |
| 11 | 4 The Shard Descent | 8 | ☑ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | IN PROGRESS (A green; B–J open) |
| 12 | 4 Heart of the Crystal | 9 | ☑ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | IN PROGRESS (A green; B–J open) |
| 13 | 5 First Gust | 8 | ☑ | ☑ | ☑ | ☐ | ☑ | ☐ | ☐ | ☑ | ☐ | ☑ | IN PROGRESS (A/B/C/E/H/J green 2026-12-05, evidence `tests/evidence/proof-w5.json` + 4 shots; D: D3/D4/D5 done, D1/D2 human playtest open; F: F1–F5/F7 done, F6 hut not visible from L1 — open; G: track `blizzard-ridge` confirmed on start, ducking/transition/listening open; I: keyboard done, controller/I2/I3/I4 open) |
| 14 | 5 Shelter Run | 9 | ☑ | ☑ | ☑ | ☐ | ☑ | ☐ | ☐ | ☑ | ☐ | ☑ | IN PROGRESS (A/B/C/E/H/J green 2026-12-05; D: D3/D4/D5 done, D1/D2 open; F: F1–F5/F7 done, F6 hut not visible from L2 — open; G: track confirmed, listening open; I: keyboard done, controller/I2/I3/I4 open) |
| 15 | 5 Whiteout Pass | 9 | ☑ | ☑ | ☑ | ☐ | ☑ | ☐ | ☐ | ☑ | ☐ | ☑ | IN PROGRESS (A/B/C/E/H/J green 2026-12-05; D: D3/D4/D5 done, D1/D2 open; F: F1–F5/F7 done, F6 hut visible from goal island, visibility from earlier approach points (#9/#7) not yet screenshot-verified — open; G: track confirmed, listening open; I: keyboard done, controller/I2/I3/I4 open) |
| 16 | 6 First Light | 7 | ☑ | ☑ | ☑ | ☐ | ☑ | ☐ | ☐ | ☑ | ☐ | ☑ | IN PROGRESS (A/B/C/E/H/J green 2026-12-05, evidence `tests/evidence/proof-w6.json` + 4 shots; D: D3/D4/D5 done, D1/D2 human playtest open; F: F1–F5/F7 done, F6 arch visible from goal island (goal shot), judgment from earlier approach points open; G: track `aurora-isles` confirmed on start, listening open; I: keyboard done, controller/I2/I3/I4 open) |
| 17 | 6 Rune Garden | 8 | ☑ | ☑ | ☑ | ☐ | ☑ | ☐ | ☐ | ☑ | ☐ | ☑ | IN PROGRESS (A/B/C/E/H/J green 2026-12-05; D: D3/D4/D5 done, D1/D2 open; F: F1–F5/F7 done, F6 arch visible from goal island (goal shot), judgment from earlier approach points open; G: track confirmed, listening open; I: keyboard done, controller/I2/I3/I4 open) |
| 18 | 6 The Long Night | 9 | ☑ | ☑ | ☑ | ☐ | ☑ | ☐ | ☐ | ☑ | ☐ | ☑ | IN PROGRESS (A/B/C/E/H/J green 2026-12-05; D: D3/D4/D5 done, D1/D2 open; F: F1–F5/F7 done, F6 arch (scale 2.0) visible from goal island (goal shot), judgment from earlier approach points open; G: track confirmed, listening open; I: keyboard done, controller/I2/I3/I4 open) |
| 19 | 7 The Old Gate | 8 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | NOT STARTED |
| 20 | 7 Bridge of Echoes | 9 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | NOT STARTED |
| 21 | 7 Throne of Ice | 10 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | NOT STARTED |
| 22 | 8 The Long Climb | 8 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | NOT STARTED |
| 23 | 8 Aurora's Farewell | 9 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | NOT STARTED |
| 24 | 8 The Summit | 10 | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | NOT STARTED |

## 4. Evidence rules

- **A** evidence: CI run of `tests/test-world4-levels.js` (or its
  successor) + `node tests/run-arch.js`, exit 0, log kept.
- **B** evidence: Phase D verifier output per level (worst-case margin
  per mandatory jump).
- **C** evidence: input log + game-state trace (or video) per level,
  kept under `tests/evidence/` with the level id in the filename.
- **E** evidence: the 5 run times per level, recorded in the level's
  evidence file.
- **F** evidence: 4+ screenshots per level (entry / mid / goal /
  secret) from the shipping build.
- **I4** evidence: owner human-tap confirmation (never claimed from
  automation alone).
- A check is ticked only when its evidence exists and is linked from
  the sign-off row. "Trust me" is not evidence.
