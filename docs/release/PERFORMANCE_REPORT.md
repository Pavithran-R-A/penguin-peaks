# Penguin Peaks — Performance Report

**Branch:** `release/penguin-peaks-commercial-v1` · **Base commit:** `07b7662`
· **Date:** 2026-12-05 · **Author:** WS-P39 (M4, PP-39)
**Mission doc:** `~/workspace/penguin-peaks-release-mission/MASTER_EXECUTION_MISSION.md`
(§14 Phase K; §24 gate "Performance requirements: Measured and satisfied").

## 0. Headline — read this first

**The 60 FPS target is UNMEASURED on real hardware. This report contains
no frame-rate evidence from any real machine, and none of the numbers
below may be presented as hardware performance.**

Every frame number ever recorded for this game on this VM comes from
SwiftShader (software rendering) at roughly 2–6 fps. That is a property
of the VM's lack of a GPU, not of the game. The game logic is
frame-rate independent (fixed timestep, `FIXED_DT=1/60`, dt clamp
0.05 s — `app/index.html` loop, `ARCHITECTURE.md` §1), and routes have
been won at every game-time rate observed, but **how the game feels at
60 fps on real hardware is unproven** and stays owner-gated
(`OWNER_ACTIONS.md` #7) until it is measured on a hardware-accelerated
Windows machine.

**§24 gate status: NOT MET.** "Performance requirements: Measured and
satisfied" cannot be claimed until a hardware measurement exists.

## 1. What IS measured (with sources)

### 1a. VM render rate (SwiftShader — NOT hardware evidence)

| Measurement | Value | Source |
|---|---|---|
| Real-application (category (c)) Electron rAF rate, default quality, 640×400 | **2.4 fps** (~0.4 s/frame) | `COMPLETABILITY_PROOF.md` §3 (smoke test, `tests/evidence/proof-live-smoke.json`) |
| Real-application (category (c)) Electron rAF rate, earlier M2 runs | **~2–6 fps** (game-time rate 0.02–0.32 depending on load) | `VERIFICATION.md:135` |
| Game-time rate, default quality | **0.669** (6.7 s game time in 10 s real) | `COMPLETABILITY_PROOF.md` §3 |
| Game-time rate, Low quality + 50% render scale | **0.94–1.28** (frame time unchanged at ~0.4 s real) | `COMPLETABILITY_PROOF.md` §3 |
| Jump takeoff latency caused by the VM frame time | Penguin runs **2.5–3.6 units** between a jump keydown dispatch and the game processing it | `COMPLETABILITY_PROOF.md` §3a; `LIVE_DRIVER_D2.md` §1 |

Interpretation: the VM's frame time is a render floor. Lowering the
in-game quality settings lifts the game-time rate (less work per frame
in the sim's view) but does not change the ~0.4 s real frame time,
because the bottleneck is SwiftShader rasterisation. None of this says
anything about the game on a GPU.

### 1b. Test-suite timings (VM, Node — harness only, no rendering)

| Measurement | Value | Source |
|---|---|---|
| Full regression suite, `node tests/run-all.js` (57 files) | **~347 s wall** (5.8 min) on this VM | WS-M3REVAL run 2026-12-05 at `01811af`, log `tests/logs/run-all-2026-12-05T11-43-18-262Z.log` (timestamp UTC); earlier WS-P39 run at `07b7662`: 47 files, ~276 s, log `tests/logs/run-all-2026-12-04T19-16-04-837Z.log` |
| Arch prototype suite, `node tests/run-arch.js` (3 files, 40 checks) | Seconds (not separately timed; part of the same session) | WS-P39 run 2026-12-05, `run-arch` log output |
| Deterministic sim, 24-fish route (System 1) | **51.98–55.52 s game time** (3119–3331 frames at fixed 60 Hz) on 3 seeds | `COMPLETABILITY_PROOF.md` §1a; `tests/evidence/proof-system1.json` |
| November real-application input-driven win (category (c); M2 tree, Linux Electron) | **20/20 fish, 0:52** game time (attempt 1; earlier 0:50 run also recorded) | `VERIFICATION.md` §2; `RELEASE_MISSION.md` M2 definition |

These are correctness timings, not performance benchmarks. The suite
wall time is dominated by spawning 47 separate Node processes, each
reloading the whole game file in the `vm` harness.

### 1c. App lifecycle (Linux Electron, M2 tree)

| Measurement | Value | Source |
|---|---|---|
| Quit: `window.close()` → process dead | **~1 s** (640×400 app); 720p app dead within 12 s; 0 stray processes | `VERIFICATION.md:170` |
| Cold load network activity | Exactly **2 `file://` requests, both 200** — zero external hosts | `VERIFICATION.md:30,149`; corroborated from source in `SECURITY_REPORT.md` (zero `http` strings, no fetch/XHR/WebSocket in `app/index.html` or `main.js`) |
| Console errors / exceptions across every real-application driver session (category (c)) | **0 / 0** | `VERIFICATION.md:178`; `COMPLETABILITY_PROOF.md` §3; `LIVE_DRIVER_D2.md` §0 |

### 1d. Engine constants the design is calibrated against

From `app/index.html` (`ARCHITECTURE.md` §1): `SPEED=7.2`,
`GRAV=26`, `JUMP=10.5`, `COYOTE_TIME=0.16`, `JUMP_BUFFER=0.16`,
`AIR_ACCEL=14`, ground accel 22, ground friction 14/s,
`FIXED_DT=1/60`, `MAX_STEPS_PER_FRAME=30`. Measured physics
micro-values from the deterministic sim: single-jump apex **2.03**
vs theory 2.12; double-jump apex **3.83** vs theory 3.99; dash gap
**7.5** crossed vs 10.3 theory range (`COMPLETABILITY_PROOF.md` §1e).
These are simulation correctness numbers, not frame-rate numbers.

### 1e. Startup level-construction profile (PP-56 — measured 2026-12-05)

**Base:** `96c4bb7` (12 levels, 6 worlds) · **Measured by:** WS-PPFIX-DOCS,
2026-12-05 · **Method:** `tests/harness.js` `loadGame()` in Node on this
Linux VM — **NOT device/browser timing and NOT a cold-start measurement.**
`loadGame()` includes the Node `vm` parse of the inline game script +
THREE stub; the `buildLevel` share is a subset of the total, so these
numbers are an **upper bound** on the construction cost, not the
construction cost itself. Same method as the WS-PPREPRO measurement at
9 levels (median 109 ms, 78 platforms / 75 fish — see
`docs/release/PP47_61_REPRODUCTION.md` PP-56).

| Measurement | Value |
|---|---|
| `loadGame()` wall time, 3 sets × 5 runs (ms) | Set 1: 204, 397, 398, 582, 829 (median **398**); set 2: 225, 236, 301, 446, 516 (median **301**); set 3: 572, 713, 765, 1338, 1507 (median **765**). Pooled 15 runs: median **516 ms**, range 204–1507 ms. Run-to-run variance is VM load, not the game — the entity counts below are identical in every run |
| Levels built at load | **12** (3 W1–3 + 3 W4 + 3 W5 + 3 W6 — all levels, before any world is entered; `app/index.html` builds `BUILT_LEVELS` / `BUILT_LEVELS_W4` / `BUILT_LEVELS_W5` / `BUILT_LEVELS_W6` at load, no lazy loading, no unload path) |
| Entities built at startup | **109 platforms, 99 fish, 21 enemies, 10 hazards, 20 checkpoints, 12 wind zones, 7 runes** (counts read from the harness-loaded game arrays; identical across all 15 runs) |
| Heap after load (`process.memoryUsage().heapUsed`) | **25–30 MB** (25, 26, 28 MB on first load across the three probes; 30 MB after a second `loadGame()` in the same process — heap varies by run) |

**Verdict (PP-56 PARTIAL, remedy not justified):** a sub-second-to-~1.5 s
harness load for the whole 12-level campaign, at 25–30 MB heap, is
trivial. Level streaming / unloading / resource disposal is **NOT**
justified at this scale and is **not implemented**. The risk identified
by the repro is at the 24-level target (~2× the entities), where the
same build-everything-at-load pattern would build ~200 fish up front.

**Scale trigger — revisit streaming when ANY of these is crossed**
(budgets stated here, not measured; re-profile at that point, do not
assume): the campaign reaches **24 levels**; OR median `loadGame()`
exceeds **2,000 ms** on this VM's harness; OR heap after load exceeds
**100 MB**. The trigger is a re-measurement point, not an automatic
streaming implementation — streaming is built only if the new profile
justifies it. Until then, the build-everything-at-load pattern stands.

**Not covered by this profile:** cold-start time (title → playing) on
any machine — §2's load-time row stays open; frame rate; per-world
render cost. This profile answers only "what does constructing all
levels at startup cost", in the harness.

**Re-measurement (WS-REVAL, 2026-12-06, base `2a1d1a2`, same harness/method — `tests/test-pp56-repro.js`, 3 sets × 5 runs):** Set 1: 323, 674, 680, 846, 1190 (median **680**); Set 2: 114, 208, 281, 366, 801 (median **281**); Set 3: 95, 96, 109, 120, 189 (median **109**). Pooled 15 runs: median **281 ms**, range 95–1190 ms. Entities identical to the 2026-12-05 profile (12 levels, 109 platforms, 99 fish, 21 enemies, 10 hazards, 20 checkpoints, 12 wind zones); heap 26–28 MB. **Do not pick one measurement as truth:** set medians spread 6× (109–680 ms) minutes apart on the same tree, so the wall time is VM-load-dominated; the two prior medians (109 ms at 9 levels, 516 ms at 12 levels) and this one (281 ms at 12 levels) are all consistent with noise around a sub-second load. The stable facts are the entity counts and the 25–30 MB heap. No scale trigger crossed — PP-56 stays PARTIAL, streaming still not justified.

**Re-measurement (WS-CAMP78B, 2026-12-07, 24 levels / 8 worlds, branch `ws-camp78b`, base `1c8ef72`, same harness/method — `tests/test-pp56-repro.js`):** `node tests/test-pp56-repro.js` on this VM — `loadGame()` wall time (5 runs, ms): 33, 40, 43, 51, 120 (median **43 ms**); entities built at startup: **24 levels, 234 platforms, 207 fish, 46 enemies, 15 hazards, 40 checkpoints, 14 wind zones, 11 runes**; heap after load **38 MB**. The median is far below the earlier pooled medians (109–680 ms) — that is VM-load variance between runs, not a game change (the entity counts are the real signal: +125 platforms, +108 fish, +25 enemies, +5 hazards, +20 checkpoints, +2 wind zones, +4 runes vs the 12-level profile). **The 24-level scale trigger IS now crossed** (the campaign reached 24 levels — the first trigger condition above). The other two triggers are NOT crossed (median 43 ms ≪ 2,000 ms; heap 38 MB ≪ 100 MB), and per the trigger rule above this is a re-measurement point, not an automatic streaming implementation: the new profile (sub-second load, 38 MB heap) does **not** justify streaming. **PP-56 stays PARTIAL:** all 24 levels are still built at startup (no lazy loading); no streaming work is undertaken on this measurement — the decision stays with the coordinator. Historical figures above (12 levels) are unchanged.

**Update (WS-PERF, 2026-12-07, base `40c8b05` — see §1g/§1h):** the
24-level trigger has now been re-measured at full scale and decided
on the data — `loadGame()` pooled median 309 ms (budget 2,000 ms),
heap 38 MB (budget 100 MB); streaming is NOT justified and is NOT
implemented. **PP-56 is RESOLVED** (the profile exists at 24 levels
and the streaming decision is made, not deferred); the PP-81
streaming follow-up is likewise **CLOSED, decided against** (see
§3).

### 1f. Resource bounds (static, from source review)

- Particle pool bounded: `PMAX=280` ring buffer; no unbounded
  arrays/timers found (`achToastQueue` capped by 10 achievements);
  snow/flag/cloud updates bounded per frame (`DEFECT_REGISTER.md`,
  "Investigated and cleared").
- HUD timer writes reduced from 60/s to 1 per displayed second
  (PP-30, `tests/test-pp30.js`).
- `three.min.js` bundle: **865,452 bytes**, r186 (md5
  `64991b18d67d8173ca63b69723a61016` — `SECURITY_REPORT.md` SEC-10).
  The bundle ships unused addons (OrbitControls, GLTFLoader,
  EffectComposer, …) — dead code in the shipped file, noted not fixed.
- No memory or CPU profiling has been run. No frame-time percentiles
  exist. `ARCHITECTURE.md` §2 plans a `platform/diagnostics.js`
  (FPS/frame-time percentiles, memory, error reporting) — not built.

### 1g. WS-PERF re-measurement (2026-12-07, 24 levels / 8 worlds, base `40c8b05`)

Method: Node harness `loadGame()` unless stated otherwise — the same
method as §1e. VM: this Linux VM (shared 1.5 CPU), Node 24. Wall
times are VM-load dominated (set medians spread several-fold minutes
apart), so medians are reported with ranges; the stable facts are
the entity counts, the heap, and the before/after ratios in §1h.

- `loadGame()` wall, 3 sets × 5 runs (ms): set 1: 308, 312, 322,
  371, 1215 (median 322); set 2: 89, 124, 223, 366, 407 (median
  223); set 3: 94, 218, 274, 309, 526 (median 274). Pooled 15 runs:
  median **309 ms**, p95 1215 ms, range 89–1215 ms. A second session
  the same day gave pooled median 377 ms (set medians 299/483/279)
  — same conclusion: sub-second, VM-noise-dominated. The §1e budget
  was 2,000 ms median: **NOT crossed**.
- Entities built at startup: **24 levels, 234 platforms, 207 fish,
  46 enemies, 40 checkpoints** (`campaignResources()`); scene: 1077
  direct children, 4041 graph nodes, 3283 meshes. Heap after load:
  **13.8 MB** with forced gc; 38 MB without (CAMP78B) — the
  difference is GC timing, not the game. The §1e budget was 100 MB:
  **NOT crossed**.
- Inline script: 413,633 bytes; `vm.Script` compile ~9 ms on first
  compile in a process, ~0 ms on repeats (V8 cache) — parse is
  negligible next to the ~300 ms `loadGame()` total.
- Sim step cost (Node, no rendering — **NOT hardware FPS**): title
  loop 1.34–3.87 ms/frame across runs; playing-still 2.12–7.39
  ms/frame; W1 60 s sim 3.72 ms/frame, W8 1.55 ms/frame (first run;
  the W1 penguin fell at 8.6 s game time, so that run's mean mixes
  playing and game-over frames). All VM-load dominated; the
  load-independent signal is the cpu-prof sample share (§1h).
- Input latency (harness): **1 frame**. Keydown W → vel.z −1.68
  after 1 frame; jump keydown → vy 10.07, grounded false after 1
  frame (16.7 ms game time).
- Level transitions (median of 5, ms): `startGameAtWorld`
  0.24–1.05 across worlds 1–8; `resetGame` 0.12; `returnToTitle`
  0.31; full 24-level `completeLevel` chain 77 ms total (final
  state won, 24 `levelsDone`). No transition is a bottleneck.
- Save/persist: `persist()` median 0.047 ms, p95 0.47 ms, max 3.3 ms
  (first call); fresh save 688 bytes, 878 bytes with one level
  record, 1285 bytes with three. PP-99 verified live: 10 slider
  `input` ticks → **0** localStorage writes (the value still
  applies live); the `change` event → 2 writes (primary + backup).
- Audio resources across restarts (fake AudioContext): exactly **1**
  AudioContext across 10 reset+restart cycles; wind buffer source
  stays 1; oscillators created == stopped (29/29 in 10 s play,
  69/69 after the restarts); live oscillators 0. No leak.
- Dispose API (PP-81): `disposeBuiltLevel(W1L1)` 0.65 ms, scene
  children 1077 → 1048, idempotent (second call returns false),
  game keeps stepping afterwards. **But** the platforms logic array
  is untouched (still 234) — a disposed level's platforms would
  still collide invisibly. Dispose without a rebuild path cannot
  stream adventure mode; see the PP-81 decision in §3.
- Soak (harness): 20 load + 10 s play + persist cycles with 3 s
  real-time drains between cycles: heap 23 → 26 MB, flat. (An
  earlier 54 → 190 MB trace across 30 undrained cycles was pending
  host toast timers pinning dead `vm` contexts in the single probe
  process — after a 15 s drain the heap returned to ~23 MB; a real
  browser page loads the script once per process lifetime, so this
  is a harness artifact, not a game leak.) 100
  resetGame/startGame cycles in one instance: heap +0.2 MB.
  Save-load retention: 3 levels completed with real game time
  elapsed, then 100 fresh loads — **100/100 retained all 3
  bestRuns**, both in the stored string and via `__game.save`.
  0 errors across all soak cycles.

#### Live Electron (SwiftShader software rendering — VM FLOOR ONLY)

Measured 2026-12-07 with a CDP probe (`/tmp/pp-perf-live.cjs`,
same pattern as `tests/live-electron-check.cjs`): 3 viewports,
`PP_SOFTWARE_RENDERING=1`, Xvfb. The VM was running sibling
workstreams' Electron/suite workloads in parallel (load avg ~9.8),
so these numbers are far below even the usual VM floor — they
measure the loaded VM, not the game. Console errors: **0** in all
viewports.

- Cold boot, process spawn → `window.__game` present: 9.8 s
  (640×400), 13.5 s (1280×720), 5.8 s (1920×1080).
- Title → playing (startBtn click → state playing): 318–418 ms.
- rAF frame rate, title 6 s sample: 0.57 / 0.35 / 0.76 fps;
  frame-time p50 3.4 / 2.7 / 1.7 s. Gameplay 8 s sample (W held):
  0.45 / 0.57 / 0.58 fps; p50 2.6 / 2.2 / 2.4 s. Game-time rate
  ~0.34–0.38 (2.7–3.0 s game time per 8 s sample) — the fixed
  timestep keeps game time advancing correctly, just slowly.
- Input latency live (keydown → vel.z nonzero): 7.1 s / 6.3 s /
  3.1 s — the VM frame time, not the game (harness: 1 frame).
- Renderer JS heap (`performance.memory`): 26.3 MB after load AND
  after gameplay — flat in-session.
- In-page transition timings (median of 5, ms): `startGameAtWorld`
  0.1–1.0, `resetGame` 0.1–0.2, `returnToTitle` 0.2–0.4, `persist`
  0.1–0.4 — consistent with the harness.

### 1h. CPU profile + PP-116 fix (`platformAt` / `goalIslandOf`)

`node --cpu-prof` over 1800 title + 1800 playing-still frames,
**before** the fix (base `40c8b05`): `platformAt()` **28.0%** of all
samples — called 3× per step (physics ground check, landing
shadow, camera occlusion), scanning all 234 platforms each call
(~700 checks/step); fish-bob loop 14.8%; `waveFlag()` 11.2%; fish
pickup 5.9%; `goalIslandOf()` 4.9% (the position-follow called it
uncached for every level on every playing step). Total samples
3108.

Fix (PP-116, `tests/test-pp116-perf.js`): `platformAt()` uses a
z-band index (band 16 units; each platform listed in every band
its match interval overlaps, z-movers bucketed by their full travel
interval; rebuilds when `platforms.length` changes) and
`goalIslandOf()` memoizes per level id (same pattern as the existing
`_levelZRanges` cache). Both are exact-semantics-preserving: the
test compares `platformAt()` against a brute-force reference on
28,420 queries (adventure, world modes 1+8, after movement, after
a runtime `addPlatform`) — all match.

**After** the fix (same profile): `platformAt()` and
`goalIslandOf()` are gone from the top 20; total samples 1920
(**−38%** for the same 3600 frames). Direct timing:
`platformAt()` median **326.1 → 3.2 µs/call** (before range 218–369
µs/call across runs; budget < 60 µs). Playing-still min-of-5:
2.72 → 1.98 ms/frame (informational — load-dominated). Title loop
in the profile runs: 1.68 → 1.34 ms/frame; playing-still 3.87 →
2.12 ms/frame. `loadGame` after the fix: 5 runs median 202 ms
(before pooled median 309 ms) — no load regression (the index
builds lazily on first `platformAt` call, not at load).

Remaining hot spots (**NOT fixed**): fish bob 23.1%, `waveFlag`
17.9%, fish pickup 13.1% of post-fix samples. All are
O(all-entities) per-frame loops; distance-culling them would change
visible behavior for distant entities and cannot be verified in the
harness (no rendering) — recorded here as a follow-up for the
hardware pass, not a defect.

### 1i. WS-CX2 re-measurement (2026-12-08, base `d022d41`, tip ws-cx2)

Live Electron (SwiftShader — **VM FLOOR ONLY**, never hardware):

| Measurement | Value |
|---|---|
| Session A, 640×400, Low + 50% scale (run 8, `tests/evidence/cx2-live-A.json`) | cold boot → `window.__game` **6.4 s**; title 3 s rAF **4.66 fps**; gameplay 3 s rAF **4.49 fps**; S1 W1-L1 live completion 31.6 s in-level, 8/8 fish, 3 hearts; 0 console errors |
| Session B, 1280×720, default quality, loaded VM (load avg ~5–8; `tests/evidence/cx2-live-B.json`) | cold boot **17.4 s**; title → playing **520 ms**; title **1.08 fps**; gameplay **0.97 fps**; renderer JS heap **26.3 MB**; 0 console errors |
| Live transitions (median of 5, ms) | startGameAtWorld(1) 3.6; resetGame 0.2; returnToTitle 3.3; persist 0.4 |

Harness (Node, no rendering — NOT FPS; `node --expose-gc
tests/test-cx2-perf.js`, ALL CHECKS PASSED, this tip):

| Measurement | Value |
|---|---|
| `loadGame()` wall, 5 runs (ms) | 280, 115, 271, 305, 618 — median **280** (budget 2,000) |
| Entities built at startup | 24 levels, 234 platforms, 207 fish, 46 enemies, 15 hazards, 40 checkpoints, 14 wind zones |
| Heap after load (forced gc) | **18.1 MB** (budget 100 MB) |
| Transitions, median of 5 (ms) | startGameAtWorld 0.665 (W1) / 0.001–0.003 (W2–W8); resetGame 0.201; returnToTitle 0.24; persist 0.4 |
| Input latency (harness) | **1 frame** (W → vel.z < 0 in 1 frame; Space → vy up, airborne in 1 frame) |
| Sim step cost, 60 s play | W1 2.08 ms/frame; W8 2.34 ms/frame (blind forward walk ends `over` — mixes playing + game-over frames) |
| Soak: 100 restart cycles | heap 36.6 → 36.6 MB (delta 0.0) |
| Save-load retention | **100/100** fresh loads kept all 3 bestRuns |

Stability (this tip): 100 restart cycles (heap flat), 100 save-load
cycles (100/100 retained), 20 load+play+persist cycles, 0 errors;
live 0 console errors across sessions A/B/C. Full suite
130/130 green (`tests/run-all.js`).

**Hardware-TBD (unchanged):** FPS / frame-time p50/p95 at 1080p
(default + Low), cold-start and title→playing on Windows, renderer
+ main-process memory working set, per-world render cost (Worlds
4–8), long-session hardware soak. The 60 FPS target remains
UNMEASURED on real hardware.

## 2. What is NOT measured (open)

| Item | Why it matters | Owner / next step |
|---|---|---|
| FPS / frame-time percentiles on hardware-accelerated Windows | The §24 gate; the 60 FPS target (GDD §12, mission §14) | Owner hardware run (`OWNER_ACTIONS.md` #7); record fps + p50/p95 frame times per world, at 1080p, default + Low quality |
| Load time (cold start → title, title → playing) on Windows | First-run experience; no number exists even on Linux | Measure on the Windows candidate; add to this report. PARTIALLY measured on this VM's live Electron (contended — see §1g): cold boot to `__game` 5.8–13.5 s, title → playing 318–418 ms. Still no Windows number. |
| Memory footprint (renderer + main process) | Electron dist is ~358 MB-class concern in sibling projects; never measured here | Measure on the Windows candidate. Harness numbers now exist (§1g: 13.8 MB heap forced-gc after load, 26.3 MB renderer JS heap live); main-process working set still unmeasured. |
| 320 px / small-window playability | A 320×200 window was tried and rejected live (start button rect y=468 falls outside a 200 px window — `COMPLETABILITY_PROOF.md` §3) | Owner decision / responsive-layout work; not a perf number, recorded here because it was measured |
| Soak / long-session stability | §24 "Soak testing: No unresolved failures" — no soak test recorded | MEASURED in the harness 2026-12-07 (§1g): flat heap across 20 load+play cycles, 100 restart cycles, 100 save-load cycles, 0 errors. A long-session soak on hardware remains owner-gated. |
| Per-world render cost (Worlds 4–8) | New mechanics (collapsing ice, wind, runes) add per-frame work; World 4 is wired into the shipped game (WS-W4/WS-W4FIX) but no per-world render cost has been measured anywhere | Measure per-world cost on the Windows candidate; World 4 is the first data-driven world. Harness sim cost measured 2026-12-07 (§1g): W1 3.72 vs W8 1.55 ms/frame (load-dominated, no rendering). |

## 3. Performance-related design decisions (recorded, not measured)

- **Quality + render-scale settings exist** (Low/Full, 50–100%
  render scale) and measurably change the game-time rate on the VM
  (0.669 → 0.94–1.28) — evidence they do something, not evidence of
  60 fps.
- **Fixed timestep with stall accounting** (PP-02/PP-13/PP-36):
  the sim is deterministic at 60 Hz regardless of render rate; excess
  time is recorded in `stallSeconds` rather than silently lost.
  This is a correctness property, not a performance claim.
- **No performance regression test exists.** A future test could assert
  the sim step budget (e.g. N steps within X ms in Node), but no such
  test is written and none is claimed here.
- **PP-56 RESOLVED (WS-PERF 2026-12-07, §1g):** the 24-level scale
  trigger was crossed and re-measured — `loadGame()` pooled median
  309 ms (budget 2,000 ms), heap 38 MB (budget 100 MB). Streaming is
  NOT justified at this scale; the build-everything-at-load pattern
  stands. Re-measure if the campaign grows or a budget is crossed.
- **PP-81 streaming follow-up CLOSED, decided against (WS-PERF
  2026-12-07, §1g):** `disposeBuiltLevel`/`disposeCampaign` exist
  and cost 0.65 ms, but adventure mode needs the continuous course
  and no rebuild path exists; disposing without rebuilding leaves
  invisible collision (the platforms logic array is untouched).
  Building streaming now would be speculative optimization against
  a 309 ms / 38 MB profile. Revisit only if a future profile
  crosses the §1e budgets.
- **PP-116 RESOLVED (WS-PERF 2026-12-07, §1h):** `platformAt`
  z-band index + `goalIslandOf` memoization; 326 → 3.2 µs/call;
  28,420 equivalence comparisons pass; suite green.

## 4. How to measure (for the owner / Phase K)

1. On a hardware-accelerated Windows machine, run the packaged
   candidate (not the Linux Electron build, not this VM).
2. Record: fps + frame-time p50/p95 per world at 1080p default
   quality and at Low/50%, cold-start time to title, memory (working
   set) after 10 minutes of play, and whether the 60 FPS target holds
   through the busiest scene (World 3 flag island, crabs + spikes +
   snow particles).
3. Append the numbers to §1 with the machine spec, build hash, and
   date. Only then can the §24 performance gate move.
