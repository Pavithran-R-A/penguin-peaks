# Penguin Peaks — Verification Terminology (canonical)

**Date:** 2026-12-05 · **Author:** WS-TERM · **Branch:** `ws-term`
**Status:** canonical definitions for every release doc. When two docs
disagree about what a piece of evidence proves, this file governs.

## Why this file exists

The release docs used "live win", "live prover", "playthrough" and
"input-driven completion" loosely. A Node-VM harness prover run and a
CDP-driven run of the real Electron app are both "input-driven" and
both drive real game logic — but they are not the same evidence, and
neither of them is a run of the packaged Windows `.exe`. The owner
brief of 2026-12-05 requires the five categories below to be kept
distinct. **Never substitute one category for another.**

## The five categories

### (a) Deterministic gameplay proof

Real game logic driven through keyboard events in a Node VM harness
(`tests/harness.js`) with controlled fixed-step timing and seeded RNG.
Deterministic: the same seed + inputs give the same final state.
Genuine input-driven gameplay proof — **not** a playthrough of the
packaged application, and **not** evidence about the Electron shell,
rendering, packaging, or Windows.

**Requires:** the real inline game JS loaded in the harness; only
keyboard events (`keydown`/`keyup` → `activeCodes` → `step()`) drive
the run; no teleports, no injected fish, no direct `winGame()` calls,
no heart edits in the completion runs. (Micro/gate sections of a
prover may place the penguin by direct state write to ask a physics
question — those sections are physics checks, not completion evidence;
the completionist runs must separately prove every such edge is
reachable by legitimate play.)

**Does NOT prove:** anything about the real Electron application,
the packaged `.exe`, rendering, audio by ear, or human playability.

### (b) Rendered Electron screenshots

Still images captured from the real Electron app on the Linux VM,
where the screenshot driver **directly positions the penguin** (via
`window.__game`) for framing. Visual inspection evidence only.

**Requires:** the real Electron app rendering the level; viewpoint
and capture logged (`tests/evidence/shot-*.json`).

**Does NOT prove:** completion, fish collection, wins, mechanics, or
gameplay of any kind. A screenshot of the penguin on a goal island is
not a completion — the penguin was placed there for the photo.

### (c) Real application input-driven completion

Genuine keyboard / mouse / controller / touch events driving the
**actual Electron application** (Linux VM build, Xvfb, CDP
`Input.dispatchKeyEvent` / `dispatchMouseEvent`) to complete a level
or exercise a feature. This is application testing — the game runs in
its real shell, with real rendering and real input latency.

**Requires:** the real app launched from the repo build; only real
input events (no teleports, no injected state, no direct `winGame()`
calls); state read-only for steering. Partial results are recorded
exactly (best fish count, hearts, where the chain stopped) — a
partial chain is **not** a win.

**Does NOT prove:** packaged Windows execution (category (d)) — the
app under test is the Linux Electron build, not the Windows `.exe`.
A (c) win on the Linux VM is real application evidence; it is not
Windows evidence.

### (d) Packaged Windows execution

The actual packaged Windows `.exe` running on a real Windows machine:
install, launch, gameplay, save persistence, uninstall/reinstall.

**Requires:** a real Windows machine and the packaged build.
**Nothing in this repo qualifies yet.** Linux Electron evidence is
NOT Windows evidence. Never claim (d) until a Windows run is
recorded with date, machine, build hash, and result.

### (e) Human acceptance

A human playing and judging: fun/feel, sound by ear, real gamepad,
real phone touch tap, screen reader, 60 fps feel on hardware.

**Requires:** a recorded human session — date, person, what was
played, result. Owner-only until such a session exists.
**Nothing qualifies yet** unless a specific human session is recorded
with date + person + result.

## What the suite is (and is not)

`node tests/run-all.js` is regression evidence: harness tests,
arch checks, and static checks. A green suite proves the code under
test behaves as asserted; it is **not** a completion proof in any of
the five categories above. Never merge suite counts, arch checks,
prover results, live-driver results, and human playtests into one
statistic.

## Artifact map — what each existing evidence artifact actually is

| Artifact | Category | Why |
|---|---|---|
| `tests/proof-system1.cjs` (+ `tests/evidence/proof-system1.json`) | **(a)** deterministic gameplay proof | Real game JS in the Node VM harness, seeded RNG, fixed 60 Hz steps, keyboard events only. 24/24 route WON on 3 seeds (51.98–55.52 s). |
| `tests/proof-w4.cjs` (+ `tests/evidence/proof-w4.json`) | **(a)** deterministic gameplay proof | Same harness. 9/9 sections PASS; 5/5 chained completionist runs 25/25 fish. Gate/micro sections use direct-state setup for physics questions only — not completion evidence. |
| `tests/proof-w5.cjs` (+ `tests/evidence/proof-w5.json`) | **(a)** deterministic gameplay proof | Same harness. 7/7 sections PASS; 5/5 chained completionist runs 26/26 fish. Gust/updraft micro-runs use direct-state setup for physics questions only — not completion evidence. |
| `tests/shot-w4.cjs` / `tests/shot-w5.cjs` (+ `tests/evidence/shot-w*.png` + `shot-w*.json`) | **(b)** rendered Electron screenshots | Real Electron app, penguin positioned via `window.__game` for framing. Visual evidence only. |
| `tests/proof-live.cjs`, `tests/proof-live-stopped.cjs`, `tests/proof-live-smoke.cjs` (+ `tests/evidence/proof-live-*.json` + PNGs) | **(c)** real application input-driven completion | Real Electron app on the Linux VM, driven over CDP with real key/mouse events. Best result on the mission branch: 5/20 fish (WS-D); chain reached CP1, 8/8 fish, 2 hearts (WS-D2); (−3.5,−17) jump 4/5 from stopped positions. Full 20-fish win NOT proven on the mission branch. |
| `tests/m3reval-live-probe.cjs`, `tests/m3reval-testbuild-check.cjs` (+ `tests/evidence/m3reval-*.json`) | **(c)** real application input-driven (application testing, not completion) | Real Electron app on the Linux VM via CDP: PP-26 hook isolation (both directions), PP-33 CSP check, PP-35 window-size fallback, PP-42 real slider drag, PP-40 regions in the live DOM, Tab focus order. Verifies features, not level completion. |
| `tests/live-electron-check.cjs` (+ `tests/evidence/m2-*.png`, `m2-live-electron.json`) | **(c)** real application input-driven (application testing, not completion) | Real Electron app on the Linux VM via CDP: real clicks/keys, screenshots, DOM measurements, console errors, FPS sample. |
| November 20/20 win on the M2 tree (`driver/route-v3.mjs`, `VERIFICATION.md` §2, 2026-11-27, 222 s, 0 console errors) | **(c)** real application input-driven completion | Real Electron app on the Linux VM, driven over CDP with real input events; `state:'won'`, 20/20 fish, 0:52 game time. Genuine — but on the older M2 tree only, and on Linux Electron, **not** packaged Windows. |
| `node tests/run-all.js` / `node tests/run-arch.js` | Regression evidence (none of (a)–(e)) | Harness/arch/static checks. Green suite ≠ completion proof. |
| Direct-state setup (`G.pos` / `G.levelFish` writes, e.g. in `tests/test-m4qual-*.js`) | None of (a)–(e) | A setup technique for testing mechanics/records/chaining logic. It is **not** input-driven play and **not** completion evidence. Always labelled as such where used. |

## Rules for every doc

1. Name the category letter whenever evidence is cited: "(category (a))",
   "(category (c))", etc.
2. "Live" on its own is banned as a category word: say **which**
   category — "real-application (category (c))" or "deterministic
   gameplay proof (category (a))" — and on which machine/tree.
3. "Playthrough" means a continuous run of the packaged application
   (category (c) at best, (d) on Windows). Never use it for a harness
   prover run.
4. "Prover" always means category (a) — the Node VM harness. A prover
   result is never "live" and never a "live win".
5. Screenshots (category (b)) are never completion evidence.
6. Categories (d) and (e) stay **NOT VERIFIED — OWNER-GATED** until
   the owner records the run/session. Nothing in this repo upgrades
   them.
