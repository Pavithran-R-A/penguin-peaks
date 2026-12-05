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

## 2. What is NOT measured (open)

| Item | Why it matters | Owner / next step |
|---|---|---|
| FPS / frame-time percentiles on hardware-accelerated Windows | The §24 gate; the 60 FPS target (GDD §12, mission §14) | Owner hardware run (`OWNER_ACTIONS.md` #7); record fps + p50/p95 frame times per world, at 1080p, default + Low quality |
| Load time (cold start → title, title → playing) on Windows | First-run experience; no number exists even on Linux | Measure on the Windows candidate; add to this report |
| Memory footprint (renderer + main process) | Electron dist is ~358 MB-class concern in sibling projects; never measured here | Measure on the Windows candidate |
| 320 px / small-window playability | A 320×200 window was tried and rejected live (start button rect y=468 falls outside a 200 px window — `COMPLETABILITY_PROOF.md` §3) | Owner decision / responsive-layout work; not a perf number, recorded here because it was measured |
| Soak / long-session stability | §24 "Soak testing: No unresolved failures" — no soak test recorded | Schedule a soak run once the Windows candidate exists |
| Per-world render cost (Worlds 4–8) | New mechanics (collapsing ice, wind, runes) add per-frame work; World 4 is wired into the shipped game (WS-W4/WS-W4FIX) but no per-world render cost has been measured anywhere | Measure per-world cost on the Windows candidate; World 4 is the first data-driven world |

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
