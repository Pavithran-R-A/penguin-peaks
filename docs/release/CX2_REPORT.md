# Penguin Peaks — WS-CX2 Report (§8 / §9 / §10)

**Workstream:** WS-CX2 · **Branch:** `ws-cx2` · **Base:** `d022d41`
(Wave 1 + Wave 2 fully integrated: PP-125..138 resolved except PP-135
designed limitation; suite 128/128 green at base)
**Date:** 2026-12-08 · **Method:** see §0.

## 0. Evidence categories (kept strictly separate)

1. **Data/schema validation** — `node scripts/validate-levels.js`,
   `node scripts/validate-release.js` (release gate).
2. **Deterministic simulation** — `node tests/proof-campaign.cjs`
   (category (b); 24 levels / 207 fish, seeded, fixed 60 Hz).
3. **Rendered application inspection** — live Electron screenshots +
   DOM measurements (session B); diagnostic attachments, not a visual
   pass.
4. **Input-driven application completion** — live CDP key/mouse events
   into the real Electron app (session A/C); the only category that
   proves a human could play it.
5. **Packaged Windows execution** — NOT in CX2 scope (other
   workstreams / Windows CI).
6. **Hardware/human acceptance** — NOT available in this VM; owner
   actions (§6).

A result in one category is never presented as a result in another.
An unavailable check is recorded UNAVAILABLE, never passed.

## 1. §8 — End-to-end gameplay qualification (live)

Live driver: `tests/cx2-live-scenarios.cjs` (sessions A/B/C), built on
`tests/proof-live-driver.cjs` (real Electron under Xvfb, real CDP
`Input.dispatchKeyEvent`, polled `__game` state). No gameplay state is
injected: the driver only READS `__game` and sends key/mouse events.
The one exception is session C (legacy migration), where a v1-shaped
save is seeded into localStorage BEFORE the page loads — labelled
SETUP-SEEDED, not a customer run. Controlled death/game-over segments
inside session A are labelled CONTROLLED (deliberate falls).

Live environment: Linux Electron 45.6.1 under Xvfb, SwiftShader
software rendering, 640×400 (session A) / 1280×720 (session B).
Session A plays at Low quality + 50% render scale, set through the
game's own settings API before Start (a player-equivalent choice).
Frame rates in this VM are a VM floor, not hardware performance.

### 1.1 Playthrough results

| # | Playthrough | Verdict | Evidence |
|---|---|---|---|
| S1 | Fresh-profile W1-L1 completion, 8/8 fish, by live input | **PASS** (attempt 2 of 2; attempt 1 failed at jump 2's collect walk, "landed but fish not collected: lost a heart" — logged as failed, retried via real R key) | `tests/evidence/cx2-live-A.json` (run 8, 2026-12-08T02:28:25Z) |
| S8 | Skipped-goal rejection (PP-125/PP-126 predicates, live at W1 scale) | **PASS** | same |
| S7 | Achievement + medal integrity after live completion | **PASS** (bestRun fish 8, time 31.37 s, valid, medal **gold**; ACH_FIRST_CATCH; runInvalid false, stallSeconds 0) | same |
| S4 | Save + reload after live completion | **PASS** (save 989 B, parses, bestRunFish 8, unlockedWorld 1, ACH_FIRST_CATCH; reload lands on title, save intact) | same |
| S6 | Campaign replay (W1-L1 replayed, best run retained) | **PASS** (replay first fish collected; bestRun fish 8 retained) | same |
| S2 | Death + checkpoint recovery (CONTROLLED) | **PASS** (deliberate north-edge fall: hearts 3→2, fish 1 retained, respawn at (0,0,1.41) playing) | same |
| S3a | Restart via real R key | **PASS** (playing, W1-L1, fish 0, hearts 3, time 1.2 s) | same |
| S3b | Restart via pause-menu Restart button | **PASS** (paused → playing, W1-L1, fish 0, hearts 3) | same |
| GO | Game over (3 deliberate falls) + Play Again restarts W1-L1 | **PASS** (state `over`, "💔 Out of Hearts", Play Again label "↻ Play Again — Adventure from World 1"; click restarts W1-L1, fish 0, hearts 3) | same |
| S5 | Legacy v1 save migration (SETUP-SEEDED) | **PASS** | `tests/evidence/cx2-live-C.json` |
| R8 | Restart in every world (harness evidence, labelled) | PASS | `tests/test-cx2-restart-worlds.js` 10/10 |
| — | Fresh-profile full 24-level campaign victory by live input | UNAVAILABLE | see §1.2 |
| — | Final-level (W8-L3) skipped-goal rejection by live input | UNAVAILABLE | see §1.2 |
| — | Restart in worlds 2–8 by live input | UNAVAILABLE | worlds locked on a fresh profile; harness R8 above |

### 1.2 What is unavailable live, and why (honest record)

- **Full campaign by live input:** campaign victory requires all 24
  levels in ONE continuous adventure run (`G.levelsDone` is per-run
  state; returning to the title discards it — by design). At the
  VM's 1–3 FPS under SwiftShader, one level takes minutes of wall
  time of burst-aware steering; 24 levels in one run is not
  executable in this session. The deterministic prover (category
  (b)) remains the campaign-completion evidence: it plays the whole
  24-level / 207-fish campaign end-to-end (see `PROVER_REPORT.md`).
- **PP-125 final-level case live:** completing W8-L3 by live input
  with earlier goals skipped is the same infeasibility, compounded by
  W8-L3 needing double jump + dash. The final-level predicate is
  covered by the harness regression tests (`tests/test-pp125.js`),
  and the same predicates are covered LIVE at W1 scale by S8
  (completing 1 of 3 world-1 levels wins nothing, unlocks nothing).
- **Restart in worlds 2–8 live:** worlds are locked until unlocked
  by play; no live run in this session unlocks them. Covered by the
  harness test R8 (real R key binding, every world).

### 1.3 Live-driver note

The committed `tests/evidence/proof-live-driver.json` records a
**PASSED** W1-L1 attempt on the final tip (8/8 fish, 0 hearts lost, 0
console errors; 2.54 FPS at 640×400 default quality). The route is
flaky per attempt at VM frame rates — the driver needed 2 attempts in
session A run 8 (attempt 1 failed at jump 2's collect walk; attempt 2
passed all 16 legs) — so session A runs the route with whole-level
retries via the real R key (a failed attempt is logged as failed; a
retry is the same restart a player uses). A pass is recorded ONLY if
the live app actually completes W1-L1 with 8/8 fish
(`levelsDone['world1-level1']` true AND `levelFish` 8).

Driver techniques that made the route pass (all in
`tests/proof-live-driver.cjs`, documented inline): waypoint approaches
so edge-adjacent fish are run at parallel to the edge, not at it;
sprint stages with a run-up and a segment arrival (the jump fires
mid-run, moving toward the land); key normalisation in `jumpNow`
(an opposite key left held by a stage-walk correction cancels the
jump direction); an immediate-return jump (a fixed wall hold overshot
the landing platform at 2–3 FPS); a segment-based landing brake and a
landing-transition release (stop on the first grounded sample after
the flight); a coast-brake + settle so no leg hands the next leg a
penguin moving at 7.2 u/s toward an edge; heart-loss fail-fast (the
whole-level R retry is the recovery unit); a land-height check
(`landY`) so the CP-entry landing cannot be mistaken for standing on
platform 4; and a CP approach that runs the (-2,-31) fish south from
(-2,-34) — clear of the crab's patrol (x=-4.5, z -33.2..-30.8, hit
radius 1.05) and of W1-L2's (0,-30) fish on the shared entry pad
(collecting that fish instead of L1's cost attempt 5 of run 3 its
completion: L1 7/8, goal warned short-by-one).

## 2. §9 — Final customer-experience refinement (Loop B)

### 2.1 Passes performed

- Title screen (1280×720 + 640×400), settings panel, pause screen,
  collection + achievements panels — live DOM + screenshots, session B.
- First five minutes (welcome teach, first gap, first fish) — live
  session A + harness.
- Restart/replay flow, game-over flow — live session A.
- Settings/remapping/accessibility — source + live panel check.
- Music/sound balance, game feel at 60 FPS, real gamepad, real phone
  touch — NOT assessable in this VM; owner actions (§6). No automated
  test is claimed to establish artistic perfection or enjoyment.

### 2.2 Changes made

| ID | Finding | Before | After |
|---|---|---|---|
| PP-139 (Low) | Results screen "Play Again" never says where it restarts; after an adventure game-over deep in the campaign it restarts the WHOLE adventure at W1-L1, while the game-over text ("You reached World 5 of 8") reads as if the retry continues from World 5. Same gap on the pause screen's "Restart (R)" (live pause screenshot `cx2-b-pause.png`) — pausing in World 5 and hitting Restart also loses the whole run back to World 1 with no warning. | Static "Play Again" / "Restart (R)" on every end/pause screen (markup; failing-first test 0/4) | Adventure end/pause screens: "↻ Play Again — Adventure from World 1" / "↻ Restart (R) — Adventure from World 1"; world-mode: "↻ Play Again — World N, Level 1" / "↻ Restart (R) — World N, Level 1". No restart behaviour changed. `tests/test-cx2-playagain.js` 6/6 PASS; live game-over screenshot `tests/evidence/cx2-a-gameover.png` shows the new label. |

### 2.3 Observations (no code change)

- W4-L1's first fish sits exactly on the spawn point, so a respawned
  penguin re-collects it within ~0.2 s — a free welcome fish, not a
  defect; it surfaced only because the restart test asserts fish==0
  immediately after R (see `test-cx2-restart-worlds.js` comment).
- The 10 s teach auto-hide is real time, not game time (WS-CX note);
  pausing inside the 10 s hides the banner behind the pause screen.
  Acceptable; not changed.
- Achievement toasts queue (3.4 s each, several unlocks queue 10 s+).
  Observed; queue behaviour is PP-19-era design, not changed.
- Checkpoint placement (W4–W6 first checkpoint at 53–69% of the
  level) — WS-CX observation, unchanged: levels are short, pars fair.

### 2.4 Human feedback

None obtained in this workstream — human playtest (feel/fun, sound by
ear, 60 FPS feel on hardware, real gamepad, real phone touch) remains
owner-gated (§6). No human-feedback item is recorded as a pass.

## 3. §10 — Performance and stability (VM floors ONLY)

All frame-rate numbers below are SwiftShader software rendering on
this VM — a VM floor, never hardware performance. The 60 FPS target
remains UNMEASURED on real hardware (owner action, §6).

### 3.1 Live Electron (VM floor)

Measured 2026-12-08, session B (`tests/evidence/cx2-live-B.json`),
1280×720 default quality, SwiftShader, Xvfb, while the full regression
suite ran in parallel (load avg ~5–8) — these numbers measure the
loaded VM, not the game, and are a floor only:

| Measurement | Value |
|---|---|
| Cold boot, process spawn → `window.__game` present | **17.4 s** (loaded VM; WS-PERF's quieter-VM range was 5.8–13.5 s) |
| Title → playing (startBtn click → state playing) | **520 ms** (WS-PERF: 318–418 ms) |
| rAF frame rate, title 3 s sample | **1.08 fps** |
| rAF frame rate, gameplay 3 s sample | **0.97 fps** |
| In-page transitions (median of 5, ms) | startGameAtWorld(1) 3.6; resetGame 0.2; returnToTitle 3.3; persist 0.4 |
| Renderer JS heap (`performance.memory`) | **26.3 MB** after load + gameplay (flat; WS-PERF: 26.3 MB) |
| Console errors / exceptions | **0** |

Session A (640×400, Low + 50% scale, run 8,
`tests/evidence/cx2-live-A.json`, 2026-12-08T02:28:25Z) numbers:

| Measurement | Value |
|---|---|
| Cold boot, process spawn → `window.__game` present | **6.4 s** (quieter VM than session B's loaded run) |
| Title → playing (startBtn click → state playing) | ~500 ms (click + 500 ms sleep, then state playing) |
| rAF frame rate, title 3 s sample | **4.66 fps** |
| rAF frame rate, gameplay 3 s sample | **4.49 fps** |
| S1 W1-L1 completion (live input, 16 legs) | **PASS** on attempt 2 (attempt 1: jump-2 collect-walk heart loss); 8/8 fish, 3 hearts, 31.6 s in-level |
| S7 best run after live completion | fish 8, time **31.37 s**, valid, medal **gold**; runInvalid false, stallSeconds 0 |
| Console errors / exceptions (sessions A+B+C) | **0** |

### 3.2 Harness (Node, no rendering — NOT FPS)

Re-measured on this tip (`node --expose-gc tests/test-cx2-perf.js`,
ALL CHECKS PASSED):

| Measurement | Value |
|---|---|
| `loadGame()` wall, 5 runs (ms) | 280, 115, 271, 305, 618 — median **280** (budget 2,000) |
| Entities built at startup | 24 levels, 234 platforms, 207 fish, 46 enemies, 15 hazards, 40 checkpoints, 14 wind zones |
| Heap after load (forced gc) | **18.1 MB** (budget 100 MB) |
| Transitions, median of 5 (ms) | startGameAtWorld 0.665 (W1) / 0.001–0.003 (W2–W8); resetGame 0.201; returnToTitle 0.24; persist 0.4 |
| Input latency (harness) | **1 frame** (W → vel.z < 0 in 1 frame; Space → vy up, airborne in 1 frame) |
| Sim step cost, 60 s play | W1 2.08 ms/frame; W8 2.34 ms/frame (Node, no rendering; blind forward walk ends `over` — mixes playing + game-over frames) |
| Soak: 100 restart cycles | heap 36.6 → 36.6 MB (delta 0.0) |
| Save-load retention | **100/100** fresh loads kept all 3 bestRuns |

### 3.3 Stability

- Extended stability: 100 restart cycles (heap flat), 100 save-load
  cycles (100/100 retained), 20 load+play+persist cycles — harness,
  this tip. No crashes, no save corruption, 0 errors across the soak.
- Live: 0 console errors across sessions A/B/C (evidence JSONs
  `cx2-live-A/B/C.json`, `errors: []`).
- Long-session soak on hardware: NOT done — owner-gated (§6).

### 3.4 What still requires real hardware

- FPS / frame-time percentiles at 1080p, default + Low quality.
- Cold-start time to title on Windows; title → playing on Windows.
- Renderer + main-process memory working set on Windows.
- Per-world render cost (Worlds 4–8 mechanics).
- Long-session stability soak on hardware.
- See `docs/release/PERFORMANCE_REPORT.md` §1i + §2 (updated by WS-CX2).

## 4. Verification on this tip

- `node tests/run-all.js` — **130/130 test files passed, ALL GREEN**
  (exit 0; combined log
  `tests/logs/run-all-2026-12-08T01-56-05-136Z.log`). Baseline was
  127/128 (pp134 EIO harness error only); pp134 re-run cleanly passes
  (exit 0, ALL CHECKS PASSED). pp133's FAIL lines in the log are its
  own negative fixtures (the gate correctly rejecting a trimmed
  3-level manifest); the test file passes.
- `node tests/live-electron-check.cjs` — **exit 0, errorCount 0**.
- `node scripts/validate-levels.js` — **exit 0** (24 level files valid).
- `node scripts/validate-release.js` — **exit 0, RELEASE GATE: PASS**
  (24 spec levels, 207 fish).
- `node scripts/inline-levels.cjs --check` — **in sync**.
- `cmp app/index.html index.html` — **byte-identical**.
- Campaign prover (`tests/proof-campaign.cjs`, via run-all) — **ALL
  CHECKS PASSED**: interrupt campaign seed 12345 WON 207/207 fish,
  hearts 2; pause/resume, save+reload mid-campaign, save persistence
  after win (lifetimeFish 207, wins 1, unlockedWorld 8), replay of
  completed W1-L1 (bestFish 8, bestTime 30.25 s, medal gold) all PASS.

## 5. Files changed (this workstream)

See push manifest `PP_CX2_PUSH_MANIFEST.md` (in
`~/workspace/penguin-peaks-audit/`). Headline: game code — PP-139
restart-destination labels in `app/index.html` + byte-identical
`index.html`, PP-139 entry in `docs/release/DEFECT_REGISTER.md`;
driver — `tests/proof-live-driver.cjs` (sprint/brake/coast/settle/
key-normalisation/landY/collectVia), `tests/cx2-live-scenarios.cjs`
(sessions A/B/C); harness — `tests/test-cx2-restart-worlds.js`,
`tests/test-cx2-playagain.js`, `tests/test-cx2-perf.js` (wired into
`tests/run-all.js` as `cx2restart` + `cx2playagain`); evidence —
`tests/evidence/cx2-live-A/B/C.json`, `proof-live-driver.json`,
session screenshots; docs — this report +
`docs/release/PERFORMANCE_REPORT.md` §1i. Regenerated by the
verification runs on this tip: `build-info.json`,
`tests/evidence/proof-campaign.json`, `m2-live-electron.json` and
the `m2-*` / `live-w1l1-*` screenshots. NOT committed:
`tests/logs/*.log` (run logs).

## 6. Owner actions needed (consolidated — NOT in OWNER_ACTIONS.md; the coordinator merges)

1. **Human playtest** — feel/fun/addictiveness, sound by ear, whether
   the Summit victory lap feels earned, whether the 10 s teach
   duration reads comfortably (OWNER_ACTIONS.md #3–#5).
2. **Hardware performance run** — FPS + frame-time p50/p95 per world
   at 1080p (default + Low), cold-start time, memory working set
   after 10 minutes of play (OWNER_ACTIONS.md #7; PERFORMANCE_REPORT
   §4 method).
3. **Real gamepad test** — physical gamepad navigation + play
   (OWNER_ACTIONS.md #6).
4. **Real phone touch test** — tap the touch controls on a phone;
   the earlier "touch controls look broken at phone width" observation
   is still unverified by a human tap (OWNER_ACTIONS.md #4).
5. **Long-session hardware soak** — extended play session on the
   Windows candidate (mission §10).
6. **Full campaign playthrough by a human** — the live-input
   campaign victory (category (c)) is unavailable in this VM; only a
   human (or hardware-accelerated CI) can close it.
