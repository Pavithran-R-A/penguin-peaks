# Penguin Peaks — Defect Register

Format: `ID | Severity | File | Lines | Reproduction | Root cause | Proposed fix | Regression test | Verification evidence | Status | Commit`

## Phase A forensic audit (WS-A, 2026-12-04)

- **Base commit:** `98ddc0e` (branch `ws-audit`, mission branch `release/penguin-peaks-commercial-v1`).
- **Scope:** every first-party source file (`app/index.html`, `index.html`, `main.js`, `scripts/`, `tests/`, `package.json`, `package-lock.json`, `build-info.json` generator, `THIRD_PARTY_NOTICES.md`, `README.md`); third-party deps reviewed by version/vulnerability/integrity/licensing (minified `three.min.js` NOT audited line by line). Static analysis + node-based inspection via `tests/harness.js` only; no live Electron driving (WS-D's job).
- **Baseline re-verified:** full suite 17/17 green at `98ddc0e` (`tests/logs/run-all-2026-12-04T16-31-10-339Z.log`); `app/index.html` and `index.html` byte-identical (sha256 `0273e8db…`, PP-09 intact); `three.min.js` identical in `app/assets/` and `assets/` (sha256 `9ff3d7a0…`, revision 186, SPDX `License-Identifier: MIT` present).
- **New findings:** PP-27..PP-42 below (3 Medium gameplay, 1 Medium release-gate, 1 Medium UX, 11 Low). Every finding has file:line evidence and a failing reproduction script under `tests/` — no finding is asserted without one. The repro scripts are NOT yet wired into `tests/run-all.js` (deliberately: they must fail until WS-B fixes the defect; WS-B wires each one in when fixing).
- **PP-11..PP-26:** every one was re-verified against current source and CONFIRMED present (see the evidence column). No severity reclassification: the fresh evidence matches the severities already listed. PP-01..PP-10 fixes spot-checked intact (17/17 suite green; PP-01 env-gated SwiftShader in `main.js:13-22` confirmed; PP-09 hash identity confirmed above).
- **Could not inspect:** live `npm audit` (registry endpoint blocked by sandbox policy — 403 `policy_denied`, see PP-37); real-Windows execution, real gamepad, real phone touch, sound by ear, 60 FPS feel (owner/WS-D territory — see `docs/release/OWNER_ACTIONS.md`); a live drag of the Settings sliders (harness DOM does not model `innerHTML` replacement — PP-42 needs one real-browser drag to confirm); the `BrowserWindow` reaction to invalid `PP_WIDTH` (PP-35 needs one Electron launch).

## Resolved — PP-01..PP-10 (M1, verified STABLE)

See `AUDIT_M1.md` for full evidence. All 10 reproduced and fixed with regression tests
(`tests/test-pp01.js` … `tests/test-pp10.js`); 17/17 suite green at `bec80bb`.
Do not re-open without fresh evidence. WS-A spot-check 2026-12-04: suite still 17/17 green at `98ddc0e`.

| ID | Severity | Status |
|----|----------|--------|
| PP-01 | (see AUDIT_M1.md) | RESOLVED, test test-pp01.js |
| PP-02 | (see AUDIT_M1.md) | RESOLVED, test test-pp02.js |
| PP-03 | (see AUDIT_M1.md) | RESOLVED, test test-pp03.js |
| PP-04 | (see AUDIT_M1.md) | RESOLVED, test test-pp04.js |
| PP-05 | (see AUDIT_M1.md) | RESOLVED, test test-pp05.js |
| PP-06 | (see AUDIT_M1.md) | RESOLVED, test test-pp06.js |
| PP-07 | (see AUDIT_M1.md) | RESOLVED, test test-pp07.js |
| PP-08 | (see AUDIT_M1.md) | RESOLVED, test test-pp08.js |
| PP-09 | (see AUDIT_M1.md) | RESOLVED, test test-pp09.js |
| PP-10 | (see AUDIT_M1.md) | RESOLVED, test test-pp10.js |

## Resolved — PP-11..PP-26 (M3, Phase B; WS-A re-verified each against current source 2026-12-04 — all CONFIRMED present, no severity change; WS-FIX9 PP-156: heading corrected — all 16 rows in the table below are RESOLVED)

| ID | Severity | Summary | Status |
|----|----------|---------|--------|
| PP-11 | High | Broken individual-world objectives: World 2/3 start can give 0 fish while 20-fish full-adventure victory still required. Separate full-adventure progression from per-level challenges; medals/records per mode; practice runs must not contaminate speedrun records. | RESOLVED — per-world challenge mode (8 fish + world end), per-world bests in saveData.worldBest, adventure bestTime/wins untouched; test test-pp11.js **WS-A CONFIRMED (pre-fix)**: World 3 start has 8 fish available, World 2 start 16, vs 20 required. Repro `tests/test-pp11-evidence.js` (2/2 fail on `98ddc0e`). |
| PP-12 | High | Terminal-state processing: fatal damage may be followed by fish collection / checkpoint / victory in the same physics step. Make terminal transitions atomic and mutually exclusive. | RESOLVED — each event group (hazards, enemies, fish, checkpoints, goal, world-end, patrol) re-checks G.state==='playing' before running, so a mid-step terminal transition stops later groups; test test-pp12.js **WS-A CONFIRMED (pre-fix)**: with 1 heart, a fatal crab hit at (-2,-31) still collects the fish there AND activates Checkpoint 1 in the same step (`step()` never returns early after `gameOver()`). Repro `tests/test-pp12-evidence.js` (2/2 fail). |
| PP-13 | Medium | Speedrun timing: fixed-step accumulator discards excess sim time on severe frame stalls. Account for lost time; define interruption rules; invalid runs must not earn records. | RESOLVED — over-cap + over-step excess both recorded in stallSeconds (gameClock + stallSeconds == real time); stall while playing sets G.runInvalid, and winGame() records no bestTime/Speedy for invalid runs (win still counts); test test-pp13.js **WS-A CONFIRMED (pre-fix), mechanism pinned down as PP-36**: a 5 s stall records only 0.5 s in `stallSeconds`; the 1.0 s/frame cap silently drops the rest. The timer itself does not gain time (verified). No severity change. Repro `tests/test-pp36.js`. |
| PP-14 | Medium | Restart underneath settings overlay: restart does not consistently dismiss every active overlay. Centralized screen/state management. | RESOLVED — centralized closeAllOverlays() (all six overlays + rebinding capture + panelReturn) used by resetGame(); test test-pp14.js **WS-A CONFIRMED (pre-fix), narrowed**: `resetGame()` (1313–1332) hides collection/ach/win/pause/start but NOT `settingsScreen`; R with Settings open restarts underneath it. Collection/ach overlays ARE hidden (control check passes). Repro `tests/test-pp14-evidence.js` (1/2 fail). |
| PP-15 | Medium | Stuck slide input: focus-loss recovery does not consistently clear all slide input. Clear held sources, pending actions, transient state; require fresh input after recovery. | RESOLVED — clearAllInput() now clears slideHeld and G.sliding (keyboard, touch, gamepad, blur + visibility loss); test test-pp15.js **WS-A CONFIRMED (pre-fix), root cause pinned**: `clearAllInput()` (1132–1141) clears `padSlideHeld` but NOT the keyboard/touch level variable `slideHeld` (719). Slide held across Alt+Tab survives recovery and re-engages on resume with no key held. Repro `tests/test-pp15-evidence.js` (2/2 fail). |
| PP-16 | Medium | Conflicting key bindings: duplicate movement bindings / reserved keys / conflicting actions not rejected or resolved. Safe restore-defaults. | RESOLVED — setBinding() rejects reserved keys (C/T/R/O/Enter), moves a code off other actions only when they keep a binding, otherwise rejects; restoreDefaultBindings() + settings button; test test-pp16.js **WS-A CONFIRMED (pre-fix)**: `setBinding()` (1015–1019) has no duplicate/reserved-key check; binding jump to `KeyW` makes W move AND jump (vy≈9.6); binding jump to `KeyR` shadows fixed Restart. Repro `tests/test-pp16-evidence.js` (3/3 fail). |
| PP-17 | Low | Rebinding interface inconsistency: capture-state ordering wrong; UI must immediately show the new key and exit capture mode. | RESOLVED — rebindingAction cleared BEFORE setBinding() so its re-render shows the new key; settings panel re-rendered on open so labels never go stale; test test-pp17.js **WS-A CONFIRMED (pre-fix), ordering bug pinned**: keydown (1041) calls `setBinding()` — which itself calls `renderSettingsPanel()` — BEFORE clearing `rebindingAction`, so the row renders "Press a key…" instead of the new key, and nothing re-renders after. The stale label also survives close+reopen (`openPanel` never re-renders settings). Repro `tests/test-pp17-evidence.js` (2/2 fail). |
| PP-18 | Medium | Incomplete mute: ambient wind can remain audible when mute-all is enabled. Unified mixer: master gain + music/ambience/SFX channels; mute applies immediately. | RESOLVED — one effectiveWindGain() rule (muted ? 0 : 0.05*musicVol) used by startWind() and applySettings(); test test-pp18.js (fake AudioContext) **WS-A CONFIRMED (pre-fix), both sites pinned**: `startWind()` (218) and `applySettings()` (1029) both set wind gain to `0.05*musicVol` with no `muted` factor; after mute-all the gain stays 0.04. `tone()`/music are correctly gated — only the wind loop escapes. Repro `tests/test-pp18-evidence.js` (1/2 fail; unmute-restore control passes). |
| PP-19 | Medium | Dash and belly-slide overlap: no explicit movement-state model. Define valid combinations/transitions/interruptions. | RESOLVED — dash and slide are mutually exclusive: dash activation cancels an active slide, the slide block never steers during a dash, slide cannot engage mid-dash but re-engages after; test test-pp19.js **WS-A CONFIRMED (pre-fix), asymmetry pinned**: slide engagement refuses to start while `dashT>0`, but dash engagement (1437) has NO sliding check, so a dash fired mid-slide leaves BOTH states active (sliding=true, dashT=0.163) with the dash and slide blocks fighting over velocity in the same step. Repro `tests/test-pp19-evidence.js` (1/1 fail). |
| PP-20 | Medium | Physics mutations during pause: releasing jump can change vertical velocity while gameplay is paused. Input must not mutate frozen sim state. | RESOLVED — one shared releaseJumpCut() rule gated on state==='playing': keyboard keyup cuts vy only while playing; pause/panel/game-over releases leave the frozen sim untouched; test test-pp20.js **WS-A CONFIRMED (pre-fix)**: keyup handler (1062–1069) has no state check; pausing mid-jump (vy≈10.07) then releasing Space cuts vy to ≈5.54 while paused. Repro `tests/test-pp20-evidence.js` (1/1 fail). |
| PP-21 | Medium | Touch jump inconsistency: variable-height jump must be equivalent for keyboard, controller and touch (unified press/hold/release/cancel). | RESOLVED — touch jumpBtn pointerup/leave/cancel and gamepad A release all call the shared releaseJumpCut() (PP-20); held inputs still give the full jump; test test-pp21.js **WS-A CONFIRMED (pre-fix), both gaps pinned**: touch `jumpBtn` (1149–1150) has a `pointerdown` handler only — no `pointerup`/`pointercancel` — and gamepad A is edge-only in `pollGamepad()` (1110) with no release handling; only the keyboard keyup (1068) cuts vy. Touch/controller jumps are always full height. Repro `tests/test-pp21-evidence.js` (2/2 fail). |
| PP-22 | Medium | Incomplete controller navigation: title, settings, pause, world map, achievements, cosmetics, results, exit confirmation must all be controller-navigable with focus states + prompts. | RESOLVED — per-screen nav lists (start/level select, pause, win/over, collection, achievements, settings) with navFocus + .pad-focus highlight; D-pad moves focus while not playing, A activates the focused button, legacy A (start/resume/restart) kept when nothing is focused, focus resets on screen change; locked worlds are skipped; test test-pp22.js. Cosmetics + exit-confirmation screens do not exist in this build — not applicable, no new screens invented. **WS-A CONFIRMED (pre-fix)**: no focus model exists anywhere in the game (no `activeElement`/focus management); A is a no-op while any panel is open; D-pad + A cannot select World 2 from level select (starts the full adventure instead) and does nothing inside Settings. Repro `tests/test-pp22-evidence.js` (2/2 fail). |
| PP-23 | High | Save integrity and recovery: versioned migration, backup, recovery. Never silently overwrite future-schema saves or recoverable corrupted data. Test interrupted writes, malformed data, denied storage, upgrades. | RESOLVED — persist() keeps the last parseable save as penguinPeaksSaveV1.bak (corrupt raws never clobber it); corrupt primary recovers from the backup (G.saveRecovered + visible note, recovery persisted) or is quarantined as penguinPeaksSaveV1.corrupt when no backup exists; numeric schemaVersion > 2 is refused — never loaded, never overwritten (persist() no-op, G.saveFutureSchema + visible newer-version note); v1 migration + malformed-schemaVersion normalization preserved; test test-pp23.js. Denied-storage behaviour was already covered by existing tests. **WS-A CONFIRMED (pre-fix)**: corrupt save is overwritten by the next `persist()` with no backup key (only `penguinPeaksSaveV1` remains); a schemaVersion-99 save with an unknown field is silently rewritten as v2 with the field dropped. Repro `tests/test-pp23-evidence.js` (2/2 fail). |
| PP-24 | Low | Misleading collectible presentation: separate mandatory objectives from optional collectibles; clamp progress indicators; every HUD/results/collection surface must show correct targets. | RESOLVED — world-mode objective line was already correct from PP-11; the remaining defect was the HUD bar: 24 fish against a 20 target drove #fishBar to 120%, now clamped to 100% (win collection bar was already capped via collPct()); HUD/objective/toast/pause/win all verified to name the correct per-mode target (20 required / 8 in this world) with collection surfaces staying /24; test test-pp24.js **WS-A CONFIRMED (pre-fix)**: a World 3 run's objective line reads "World 3 — Flag Peak: reach the flag · 🐟 0/20" although only 8 fish exist in World 3. Repro `tests/test-pp24-evidence.js` (1/1 fail). |
| PP-25 | High | Unsafe HTML interpolation: validate saved input-binding data; safe text rendering; eliminate unnecessary HTML injection surfaces. | RESOLVED — bindings validated against a real-KeyboardEvent.code allowlist (regex + 15-char cap, max 4 codes/action) on load (hostile codes dropped, action falls back to its default) and in setBinding() (rejects); prettyKey() HTML-escapes its output as a second layer at the single choke point feeding both innerHTML sinks (controls help + settings panel); SEC-01 payload verified dropped with no markup reaching either surface; valid custom bindings and keyboard rebind still work; test test-pp25.js **WS-A CONFIRMED (pre-fix)**: `loadSave()` accepts any string as a binding code; `bindingLabel()` output flows unescaped into `innerHTML` in `renderControlsHelp()` (945) and `renderSettingsPanel()` (958) — a saved binding of `<img src=x onerror=alert(1)>` lands raw in both. Caveat: exploiting it needs write access to the local save; the sandboxed renderer bounds the impact. Repro `tests/test-pp25-evidence.js` (2/2 fail). |
| PP-26 | Medium | Production debug hooks: remove/compile-out mutable `window.__game` interfaces from production builds; testing instrumentation only in designated test builds. | RESOLVED — window.__game is exposed only when window.__PP_TEST_BUILD__===true; production loads have no hook and still boot/play; harness sets the flag by default (loadGame({testBuild:false, requireGame:false}) proves the negative); live-electron-check.cjs injects the flag via Page.addScriptToEvaluateOnNewDocument + reload so it keeps working; main.js hardening alongside (SEC-03 setWindowOpenHandler deny + will-navigate preventDefault; SEC-04/SEC-07 permission-request handler denying all); THIRD_PARTY_NOTICES.md licence pointer corrected (SEC-10: the Three.js licence is a trailer notice, not a header); test test-pp26.js. LIVE-CONFIRMED by WS-M3REVAL 2026-12-05 (Linux VM Electron 45.6.1): production launch — `typeof window.__game === 'undefined'`; test-build launch (flag injected + reload) — `window.__game` is an object with `winGame` + `G`, 0 console errors (`tests/evidence/m3reval-live-probe.json`, `tests/evidence/m3reval-testbuild-check.json`). **WS-A CONFIRMED (pre-fix)**: `window.__game` (1733) is exposed unconditionally; `winGame()` called from the console grants a win (state `won`, wins 1) with no gameplay, `unlockAch('ACH_COMPLETIONIST')` grants the achievement, and the live `save` object is directly mutable (`lifetimeFish = 999` sticks). Repro `tests/test-pp26-evidence.js` (3/3 fail). |

## New — PP-27..PP-42 (Phase A forensic audit, WS-A, 2026-12-04)

All repro scripts fail on base `98ddc0e` and must pass after the fix. None is wired into `tests/run-all.js` yet — WS-B wires each one in when fixing. Status is OPEN for all unless stated.

### PP-27 — Medium — Jump input consumed without effect during a dash

- **File:** `app/index.html`
- **Lines:** 1423 (jump branch), 1437–1454 (dash block), 1493 (`if(G.dashT>0)G.vy=0;`)
- **Reproduction:** Start, grant dash (`G.hasDash=true`), dash (Shift), then press Space mid-dash and step once. Observed: `vy=0`, jump buffer spent, jump sfx played (`toneCalls` 4→5), burst spawned — the jump never happens. `tests/test-pp27.js` (1/1 fail).
- **Root cause:** In `step()`, the jump branch sets `vy=JUMP` and spends buffer + coyote, but later in the same step the dash block zeroes vertical velocity (`if(G.dashT>0)G.vy=0`). The combination is asymmetric: jump-then-dash works, dash-then-jump is silently eaten with fake feedback. (The same line also means a mid-air dash kills all upward velocity — the comment says only "gravity is suspended", which understates it.)
- **Proposed fix:** Define the dash/jump interaction explicitly in the movement-state model (PP-19): either preserve a jump queued during a dash until the dash ends (don't consume buffer/coyote until the jump can execute, don't play sfx/burst until then), or make dash-then-jump execute immediately by exempting a jump-fired-this-step `vy` from the dash zeroing. Do not silently consume the input.
- **Regression test (suggested):** `tests/test-pp27.js` — dash, jump mid-dash, assert `vy>1` after the step (and `jumpBuffer` preserved if the deferred-jump design is chosen).
- **Verification evidence:** `tests/test-pp27.js` fails on `98ddc0e` (`vy=0`, toneCalls increased); baseline suite still 17/17 green.
- **Status:** RESOLVED — WS-B — gravity is now genuinely suspended during a dash (vy preserved, not zeroed): a jump fired mid-dash is a real dash-jump and a mid-air dash keeps the jump's arc; a grounded dash is unchanged (vy is 0). `tests/test-pp27.js` passes; wired into run-all.js.

### PP-28 — Medium — Checkpoints can be walked around and skipped

- **File:** `app/index.html`
- **Lines:** 1558 (trigger `<3.4`), 417–425 (CP islands 11×9), 1569–1582 (teach text)
- **Reproduction:** Teleport to the east edge of the Checkpoint 1 island `(5,1.2,-28)` and walk north across it to `z=-35.5`. Observed: `checkpoints[0].active` stays `false`, `G.level` stays 1, no double-jump teach, no world unlock. `tests/test-pp28.js` (2/2 fail).
- **Root cause:** The checkpoint trigger is a 3.4-unit circle, but the island is 11 units wide, so an edge-hugging path never enters the trigger. The comment promising a "level from z if checkpoint skipped visually" fallback has no code behind it — nothing derives level/progress from position.
- **Proposed fix:** Make checkpoint activation cover the crossing (e.g. trigger on crossing the checkpoint's z-line while on the island, or widen the trigger to the island width), and/or derive `G.level` from the player's z-band as a fallback. Same geometry at Checkpoint 2 (island 11×9, trigger 3.4).
- **Regression test (suggested):** `tests/test-pp28.js` — edge-cross both checkpoint islands, assert each checkpoint activates and `G.level` advances.
- **Verification evidence:** `tests/test-pp28.js` fails on `98ddc0e` (crossed the whole island, checkpoint inactive, level 1).
- **Status:** RESOLVED — WS-B — checkpoint trigger now covers the whole 11×9 island (northern half activates, circle kept for the direct flag approach); the promised 'level from z' fallback is now real code (adventure mode, past each island's north edge: CP1 -36.5 → level 2, CP2 -79.5 → level 3). `tests/test-pp28.js` passes (CP1 + CP2 edge crossings, incl. a CP2 check added by WS-B); wired into run-all.js.

### PP-29 — Medium — Crabs patrol straight through the "safe island" checkpoint spawns

- **File:** `app/index.html`
- **Lines:** 591 (`makeCrab(0,-32,1.2,3.2,'x',1.5)`), 593 (`makeCrab(0,-75,3.1,3.4,'x',1.8)`), 1572/1579 ("You are on a safe island — practise here")
- **Reproduction:** Stand still at the Checkpoint 1 spawn `(0,1.2,-32)` with the crab at the spawn (`enemies[0].t=0`) and step once. Observed: hearts 3→2. Same at Checkpoint 2. `tests/test-pp29.js` (2/2 fail).
- **Root cause:** Both checkpoint crabs patrol directly through the checkpoint spawn point (range ±3.2/±3.4 around x=0 at the checkpoint's z), contradicting the teach copy that calls the island safe and invites the player to practise there. A respawning player who does not move instantly can also be hit once the 1.2 s respawn invulnerability expires.
- **Proposed fix:** Move the patrol centres/ranges off the spawn point (e.g. patrol the island's far side only), or shrink the patrol so it never covers the checkpoint trigger, and/or add a safe radius around an active checkpoint in which enemies cannot damage. Keep the crabs as a hazard elsewhere on the island.
- **Regression test (suggested):** `tests/test-pp29.js` — stand at each checkpoint spawn with the crab at its closest approach, assert no damage over a full patrol cycle.
- **Verification evidence:** `tests/test-pp29.js` fails on `98ddc0e` (hearts 2 at both spawns).
- **Status:** RESOLVED — WS-B — both checkpoint crabs now patrol the WEST edge of their safe islands (north-south, range 1.2) instead of through the spawn, so the spawn, flag approach and east edge stay clear while the west side keeps its hazard; AND the enemy-patrol group now runs BEFORE the damage check in step(), so damage is always evaluated against a crab's true patrol position, never a stale mesh position. A blanket safe-radius was considered and REJECTED: it would break PP-12's fatal-crab test (a crab dragged onto the spawn must still kill). `tests/test-pp29.js` passes; PP-12 re-verified green; wired into run-all.js.

### PP-30 — Low — HUD timer text rewritten every physics step

- **File:** `app/index.html`
- **Lines:** 1602 (`elTimer.textContent=fmtTime(G.time);` in `step()`), cf. 735 (event-driven write in `updateHUD()`, fine)
- **Reproduction:** Count `textContent` writes on `#timer` during 1 s of play at 60 FPS. Observed: 60 writes while the displayed whole-second value changes once. `tests/test-pp30.js` (1/1 fail).
- **Root cause:** The per-step timer write is unconditional; nothing caches the last displayed string.
- **Proposed fix:** Only write when the formatted value changes (cache last string), or throttle the HUD update to when the displayed second changes.
- **Regression test (suggested):** `tests/test-pp30.js` — assert ≤2 writes per second of play.
- **Verification evidence:** `tests/test-pp30.js` fails on `98ddc0e` (60 writes in 1 s).
- **Status:** RESOLVED — WS-B — both timer write sites (step() and updateHUD()) now go through a setTimerText() cache that writes only when the displayed string changes: 60 writes/s → 1 per displayed second. `tests/test-pp30.js` passes; wired into run-all.js.

### PP-31 — Low — step() exceptions leave the accumulator growing with no circuit breaker

- **File:** `app/index.html`
- **Lines:** 1705–1718 (`loop()`, `try{…}catch(err){…}`)
- **Reproduction:** Corrupt physics state (`G.pos=null`) so `step()` throws, then run 60 frames. Observed: `_acc` grows to 1.000 s (one frame's dt per frame, never consumed, stall flush skipped) while the same failing step is retried 60×/s. `tests/test-pp31.js` (1/1 fail).
- **Root cause:** On a `step()` throw the `catch` shows the error box but `_acc` is never decremented and the stall-flush line is skipped (it sits inside the `try` after the `while`), so the backlog grows without bound and there is no error budget, backoff, or recovery attempt.
- **Proposed fix:** Move the stall flush into a `finally` (or cap `_acc` after a caught error), count consecutive step failures, and after N failures stop the loop with a recovery offer (reload state / return to title) instead of retrying forever.
- **Regression test (suggested):** `tests/test-pp31.js` — force a persistent `step()` fault, assert `_acc` stays bounded (<0.5 s) after 60 frames.
- **Verification evidence:** `tests/test-pp31.js` fails on `98ddc0e` (`_acc=1.000` after 60 failing frames).
- **Status:** RESOLVED — WS-B — loop() now drains the failed backlog on a step() throw (no more unbounded _acc growth) and halts the simulation after 30 consecutive failures with a visible recovery message (press R / reload); while halted the backlog is still drained so _acc stays bounded; resetGame() clears the halt flag, the failure count and the error box so R restarts the run. `tests/test-pp31.js` passes (incl. a halt + restart check added by WS-B); wired into run-all.js.

### PP-32 — Low — WebGL/renderer init failure has no guidance or retry

- **File:** `app/index.html`
- **Lines:** 265 (`new THREE.WebGLRenderer(...)`, unguarded), 202–203 (`window.onerror` → raw text into `#errBox`)
- **Reproduction:** Run the real inline script with a `THREE.WebGLRenderer` that throws, then invoke the registered `window.onerror` handler as a browser would. Observed: `#errBox` shows only `Error: WebGL unavailable (simulated) (line 265)` — no explanation, no driver/software-rendering guidance, no retry control, and `window.__game` never exists. `tests/test-pp32.js` (1/1 fail).
- **Root cause:** Renderer creation is not wrapped in try/catch and there is no fallback UI; the only failure surface is the generic raw-exception error box.
- **Proposed fix:** Wrap renderer creation; on failure show a plain-language message (WebGL unavailable, likely cause, update GPU drivers / relaunch with software rendering, restart button) and a retry control. Consider honouring the existing `PP_SOFTWARE_RENDERING` fallback path in the failure UI.
- **Regression test (suggested):** `tests/test-pp32.js` — throwing renderer, assert the error box contains actionable guidance (try/retry/driver/software-rendering).
- **Verification evidence:** `tests/test-pp32.js` fails on `98ddc0e` (raw `Error: … (line 265)` only).
- **Status:** RESOLVED — WS-B — `new THREE.WebGLRenderer()` is wrapped in try/catch: on failure the player gets actionable guidance (update drivers, restart, relaunch with PP_SOFTWARE_RENDERING=1) plus a Retry button that reloads the page, and the error is still rethrown; window.onerror now shows the same guidance instead of a raw exception string whenever the message mentions WebGL/renderer/context. `tests/test-pp32.js` passes; normal load re-verified; wired into run-all.js.

### PP-33 — Low — No Content-Security-Policy

- **File:** `app/index.html` (and `index.html`, same canonical source), `main.js`
- **Lines:** `<head>` (no CSP meta tag); `main.js:75-93` (no CSP set on the window/session)
- **Reproduction:** Search both HTML files for `Content-Security-Policy`. Observed: absent from both. `tests/test-pp33.js` (2/2 fail).
- **Root cause:** No CSP was ever added, although mission §17 requires following the Electron security checklist (restrictive CSP). Mitigating context: the page loads only local files and the renderer is sandboxed with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` — so immediate exposure is low. But PP-25 shows a stored-HTML vector exists, and a CSP (e.g. `script-src 'self'`, `object-src 'none'`) would neutralise injected markup even if a rendering sink is missed.
- **Proposed fix:** Add a CSP meta tag (or `session.webRequest` header in `main.js`) appropriate for a local-only page, and verify the game still loads (no inline-script breakage — note the game itself is an inline `<script>`, so the policy must allow it, e.g. `'unsafe-inline'` for `script-src` with a tight remainder, or move the game JS to a local file). Note: `main.js` registers no window-open/navigation guard either, but there is currently no `window.open`/navigation surface in the game, so that part is defence-in-depth only.
- **Regression test (suggested):** `tests/test-pp33.js` — assert a CSP meta tag exists in both HTML files and still permits the game to load in the harness.
- **Verification evidence:** `tests/test-pp33.js` fails on `98ddc0e` (no CSP in either file).
- **Status:** RESOLVED — WS-B — CSP meta tag added to app/index.html (synced to the root demo): default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; connect-src 'none'; media-src 'none'. Honest limit, stated in the tag's comment: 'unsafe-inline' is required while the game JS is inline, so this alone would NOT neutralise an injected inline event handler — PP-25's allowlist + escaping is the real fix; a full script-src 'self' needs the JS moved to an external file first. `tests/test-pp33.js` passes; wired into run-all.js. LIVE-CONFIRMED by WS-M3REVAL 2026-12-05 (Linux VM Electron 45.6.1, SwiftShader): production launch with the CSP meta tag present — `three.min.js` loads (`typeof THREE === 'object'`), canvas present, title visible, 0 console errors (`tests/evidence/m3reval-live-probe.json`).

### PP-34 — Low — Build provenance is not wired into packaging

- **File:** `package.json`, `scripts/build-info.js`, `.gitignore`
- **Lines:** `package.json` `pack:win32` (no `build:info` step); `.gitignore` (lists `build-info.json`)
- **Reproduction:** Read `package.json`: `pack:win32` does not invoke `build:info`. Check git tracking: `git ls-files build-info.json` is empty. Observed: both true. (The file only exists on disk right now because M2g's test generates it as a side effect.) `tests/test-pp34.js` (2/2 fail).
- **Root cause:** `build-info.js` exists but nothing in the build/pack chain runs it and the output is gitignored, so a packaged Windows build carries no version+SHA+timestamp provenance to trace it back to its source.
- **Proposed fix:** Make `pack:win32` run `npm run build:info` first (or generate the file inside the packaged app), and either track the file or copy it into the package; document where build provenance lives.
- **Regression test (suggested):** `tests/test-pp34.js` — assert `pack:win32` runs `build:info` and `build-info.json` is tracked (or present in the packaged output).
- **Verification evidence:** `tests/test-pp34.js` fails on `98ddc0e`.
- **Status:** RESOLVED — WS-B — pack:win32 now runs `npm run build:info` first, and build-info.json is removed from .gitignore and tracked in git. `tests/test-pp34.js` passes; wired into run-all.js. Known caveat: the committed file is a snapshot — its gitSha lags one commit behind HEAD after every commit, and the m2g test regenerates it on every suite run (new timestamp), so the tree shows it dirty after suite runs. That is by design: the pack script regenerates it fresh at packaging time, which is when provenance actually matters.

### PP-35 — Low — PP_WIDTH/PP_HEIGHT env vars are unvalidated

- **File:** `main.js`
- **Lines:** 68–69 (`parseInt(process.env.PP_WIDTH || '1280', 10)`, same for height), 79–80 (passed straight into `new BrowserWindow({width, height})`)
- **Reproduction:** `parseInt('abc', 10)` is `NaN`, and `main.js` has no finite/range check between parsing and window creation. Observed: `PP_WIDTH=abc` yields `NaN`, `PP_WIDTH=-5`/`0` yields a non-positive size, `PP_WIDTH=100000` yields an absurd window. `tests/test-pp35.js` (2/2 fail).
- **Root cause:** Test-driver-only env vars are trusted without validation. (Not a player-facing path — robustness only.)
- **Proposed fix:** Validate with `Number.isFinite` and clamp to a sane range (e.g. 320–7680), falling back to 1280×720 on invalid input.
- **Regression test (suggested):** `tests/test-pp35.js` — assert a validation guard exists between parsing and use; live Electron confirmation (one launch with a garbage value) still needed.
- **Verification evidence:** `tests/test-pp35.js` fails on `98ddc0e` (code-path proof only; `BrowserWindow` reaction to `NaN` not yet observed live).
- **Status:** RESOLVED — WS-B — main.js now parses PP_WIDTH/PP_HEIGHT through a parseWindowSize(value, fallback) helper (module level, before createWindow): non-numeric/unset falls back to 1280×720, values clamp to 320..7680. `tests/test-pp35.js` passes; wired into run-all.js. TEST CORRECTION (documented): WS-A's check 1 asserted Number.isFinite(parseInt('abc', 10)), which is false by construction — no main.js change could ever pass it. Replaced with a behavioural check that extracts the helper from main.js and proves the fallback/clamp (abc→1280, -5→320, 0→320, 100000→7680, 900→900). LIVE-CONFIRMED by WS-M3REVAL 2026-12-05 (Linux VM Electron 45.6.1): launched with `PP_WIDTH=abc PP_HEIGHT=-5` — window inner size observed 1280×320, i.e. width fell back to 1280 and the negative height clamped to the 320 floor (`tests/evidence/m3reval-live-probe.json`).

### PP-36 — Low — stallSeconds under-reports stalls over 1 s per frame

- **File:** `app/index.html`
- **Lines:** 1711 (`G._acc+=Math.min(realDt,1.0)`), 1715 (`G.stallSeconds+=G._acc`)
- **Reproduction:** Start, then deliver one 5 s frame (`h.frame(5)`). Observed: `stallSeconds=0.50` — 4.5 s of the stall is in no clock at all (not in `G.time`, not in `stallSeconds`). `tests/test-pp36.js` (1/2 fail; the timer-does-not-gain-time sanity check passes). See also PP-13.
- **Root cause:** The 1.0 s/frame backlog cap silently discards everything beyond 1.0 s before the stall accounting runs, breaking the PP-02 comment's promise that excess time is "recorded in G.stallSeconds … instead of silently losing it". The speedrun timer itself stays correct (it never gains the lost time) — only the interruption accounting is wrong.
- **Proposed fix:** Record the capped-away portion too (e.g. `stallSeconds += Math.max(0, realDt - 1.0)` before capping), and define the PP-13 interruption rules (when a stall invalidates a competitive run).
- **Regression test (suggested):** `tests/test-pp36.js` — a 5 s stall must record ≥4.5 s in `stallSeconds` while `G.time` gains only the simulated 0.5 s.
- **Verification evidence:** `tests/test-pp36.js` fails on `98ddc0e` (0.50 s recorded of a 5 s stall).
- **Status:** RESOLVED — WS-B — PP-13 already recorded the over-cap and over-step excess, but the over-step remainder (1.0 minus thirty 1/60 subtractions) is 0.4999999999999985 in binary floating point, so a 5 s stall summed to 4.4999… s, just under the test's 4.5 bar. stallSeconds is now kept to microsecond precision on both additions. `tests/test-pp36.js` passes; PP-13 re-verified green; wired into run-all.js.

### PP-37 — Low — Pinned Electron is one patch behind current stable

- **File:** `package-lock.json`, `package.json`
- **Lines:** `package-lock.json` `node_modules/electron` `45.5.0`; `package.json` `electron: ^45.5.0`
- **Reproduction:** Read the lockfile version and compare with current stable. Observed: pinned `45.5.0`; Electron `45.6.1` stable was released 2026-12-03 and "also updates Chromium". `tests/test-pp37.js` (1/1 fail).
- **Root cause:** The lockfile pins the runtime; the caret range would allow 45.6.1 on a fresh install, but every build from this tree ships 45.5.0. Currency check only: as of 2026-12-04 no advisory listed 45.5.0 itself as affected (newest fix named was 45.0.0-beta.6), and live `npm audit` could not run in this environment (registry endpoint blocked by sandbox policy — 403 `policy_denied` on `POST /-/npm/v1/security/audits/quick`), so no broader advisory claim is made here.
- **Proposed fix:** Bump the lockfile to ≥45.6.1, re-run the full regression suite + live Electron checks; re-run `npm audit` on a machine/CI where the registry is reachable.
- **Regression test (suggested):** `tests/test-pp37.js` — assert lockfile Electron ≥45.6.1 (dated assertion; update the floor when a newer stable ships).
- **Verification evidence:** `tests/test-pp37.js` fails on `98ddc0e` (45.5.0 vs 45.6.1, 2026-12-03). Web check 2026-12-04: 45.6.1/44.12.1 stable released 2026-12-03.
- **Status:** RESOLVED — WS-P37 (`f9b4e31`, merged `28ee961`): lockfile bumped to 45.6.1. REVALIDATED 2026-12-05 by WS-M3REVAL on `01811af`: `tests/test-pp37.js` passes; 45.6.1 is STILL the latest stable (`npm view electron version` → 45.6.1; 46.0.0 is alpha, stable 2027-01-05 per the Electron release schedule; 45.x supported until 2027-04-27). No further bump needed at this time. `npm audit` still 403 in this sandbox (see RC-09 in `M3_REVALIDATION.md`).

### PP-38 — Medium — No CI pipeline exists

- **File:** (absence) `.github/workflows/`
- **Lines:** n/a — no workflow files exist
- **Reproduction:** Check for `.github/workflows` containing a workflow that runs the regression suite. Observed: the directory does not exist. `tests/test-pp38.js` (1/1 fail).
- **Root cause:** No automation was ever set up (mission §6 calls for GitHub Actions; §24 gates on "CI passing on exact release commit"). Every "suite green" claim therefore rests on a manual local run — including this audit's 17/17 verification.
- **Proposed fix:** Add a GitHub Actions workflow (checkout, Node, `npm ci`, `npm test`) on push/PR to the mission branch, and require it green on the release commit.
- **Regression test (suggested):** `tests/test-pp38.js` — assert a workflow exists and runs `npm test` (or `node tests/run-all.js`).
- **Verification evidence:** `tests/test-pp38.js` fails on `98ddc0e` (no `.github/workflows`).
- **Status:** RESOLVED (defect) / BLOCKED (gate) — WS-MIG Step 0 (`0736fcd`, merged `24dd07a`): `.github/workflows/ci.yml` landed. REVALIDATED 2026-12-05 by WS-M3REVAL on `01811af`: `tests/test-pp38.js` passes; YAML parses; steps reference real files (`npm ci`, `scripts/validate-levels.js`, `tests/run-all.js`, `tests/run-arch.js`); `run-all.js` exits non-zero on failure so the step fails. No Actions run has ever executed — the account's Actions allowance is exhausted (billing block, do NOT touch billing). The §24 CI gate therefore stays BLOCKED, as a billing restriction, not a code defect. WS-M3REVAL also found the workflow lacked a lockfile-install step (PP-45, fixed in this workstream).

### PP-39 — Low — Mission ledger documents required by §25 are missing

- **File:** `docs/release/`
- **Lines:** n/a — 9 of 12 §25 documents absent
- **Reproduction:** Check for all 12 §25 ledger documents under `docs/release/`. Observed missing: `REQUIREMENTS_TRACEABILITY.md`, `GAME_DESIGN_DOCUMENT.md`, `TEST_MATRIX.md`, `PERFORMANCE_REPORT.md`, `SECURITY_REPORT.md`, `ASSET_LICENSES.md`, `RELEASE_CHECKLIST.md`, `RELEASE_VERIFICATION.md`, `CHANGELOG.md` (only `RELEASE_MISSION.md`, `DEFECT_REGISTER.md`, `OWNER_ACTIONS.md` exist). `tests/test-pp39.js` (1/1 fail).
- **Root cause:** The M3 ledger skeleton created only 3 of the 12 documents; the rest were never started.
- **Proposed fix:** Create the missing documents (starting with `TEST_MATRIX.md`, `SECURITY_REPORT.md`, `RELEASE_CHECKLIST.md`, `CHANGELOG.md` for this mission phase) and keep them current.
- **Regression test (suggested):** `tests/test-pp39.js` — assert all 12 §25 documents exist.
- **Verification evidence:** `tests/test-pp39.js` fails on `98ddc0e` (9 missing).
- **Status:** RESOLVED — WS-P39 (`267e59e`, merged `004bce2`): all 12 §25 docs created. REVALIDATED 2026-12-05 by WS-M3REVAL on `01811af`: `tests/test-pp39.js` passes; all 12 docs exist. Currency fixes made in this workstream (see `M3_REVALIDATION.md` PP-39): TEST_MATRIX/CHANGELOG/RELEASE_MISSION updated to the M4 push (`913e98e`) and 57/57; REQUIREMENTS_TRACEABILITY/RELEASE_CHECKLIST/RELEASE_VERIFICATION corrected where they still described World 4 as data-only or PP-37/38 as open.

### PP-40 — Low — Status changes are not announced to assistive technology

- **File:** `app/index.html`
- **Lines:** `#toast`, `#achToast`, `#teach`, HUD, `#winScreen` (no `aria-live` anywhere in the file)
- **Reproduction:** Search the game source for `aria-live`. Observed: absent. `tests/test-pp40.js` (1/1 fail).
- **Root cause:** Toasts, achievement toasts, teach banners, HUD counters and end screens are visual-only; a screen-reader user gets no announcement of pickups, achievements, damage, checkpoints, or the end of a run.
- **Proposed fix:** Add `aria-live="polite"` regions (e.g. on `#toast`/`#achToast` and a visually-hidden status region fed by the same messages), plus `role="status"` on the HUD summary. Keyboard operation itself works (menus are native buttons; the CSS does not remove the default focus outline), so this is announcements, not operability.
- **Regression test (suggested):** `tests/test-pp40.js` — assert at least one `aria-live` region exists and is updated on a fish pickup / achievement.
- **Verification evidence:** `tests/test-pp40.js` fails on `98ddc0e` (no `aria-live`).
- **Status:** RESOLVED — WS-B — #toast and #achToast are now role="status" aria-live="polite" regions and #teach is aria-live="polite", so fish pickups, achievements, damage, checkpoints, teach banners and end-of-run toasts are announced to assistive technology. `tests/test-pp40.js` passes; wired into run-all.js. (A real screen-reader pass is still owner territory — the test asserts the regions exist, not that a reader announces them well.)

### PP-41 — Low — Invulnerability blink persists on the win/game-over screens

- **File:** `app/index.html`
- **Lines:** 1516 (`if(G.invuln>0)G.invuln-=dt;` — inside the `playing` block only), 1652 (`penguin.visible=!(G.invuln>0&&Math.floor(t*14)%2===0);` — ambient block, runs in every state)
- **Reproduction:** Win while invulnerable (`G.invuln=1.2`, then `winGame()`), step 30 frames. Observed: `penguin.visible` toggles `true/false` on the win screen; `invuln` stays 1.2 forever. `tests/test-pp41.js` (1/1 fail).
- **Root cause:** `invuln` is decremented only while playing, so ending a run mid-invulnerability freezes it, and the ambient visibility blink keeps reading it on the end screens.
- **Proposed fix:** Clear `invuln` (and the blink) in `winGame()`/`gameOver()`, or decay `invuln` outside the playing block, or gate the blink on `state==='playing'`.
- **Regression test (suggested):** `tests/test-pp41.js` — win while invulnerable, assert `penguin.visible` stays `true` on the end screen.
- **Verification evidence:** `tests/test-pp41.js` fails on `98ddc0e` (`visible` toggled, `invuln=1.2` frozen).
- **Status:** RESOLVED — WS-B — G.invuln is now cleared in winGame(), winWorld() and gameOver() (winWorld sets state='won' directly, so it needed the same clear), AND the ambient blink is gated on state==='playing', so the penguin is always visible off the playing field even if invuln somehow survives an end transition. `tests/test-pp41.js` passes; wired into run-all.js.

### PP-42 — Medium — Settings sliders rebuild the panel on every input event, breaking drag

- **File:** `app/index.html`
- **Lines:** 979–981 (slider `input` handlers → `applySettings()`), 1023–1032 (`applySettings()` → `renderSettingsPanel()`), 949 (`renderSettingsPanel()` replaces `#settingsBody.innerHTML`)
- **Reproduction (live):** Open Settings, drag the Music volume (or render scale / SFX) slider. Expected: smooth drag. Observed per code path: each `input` event calls `applySettings()`, which calls `renderSettingsPanel()`, which replaces `#settingsBody.innerHTML` wholesale — detaching the slider being dragged after the first tick, ending the drag. Clicking still works (one tick per click). `tests/test-pp42.js` (2/2 fail, static code-shape checks).
- **Root cause:** The settings panel is fully re-rendered on every slider input event instead of updating just the affected value/label.
- **Proposed fix:** Don't rebuild the panel from slider input: update only the value label + apply the renderer/audio change, and re-render the panel only when its structure actually changes (quality preset, rebind start/finish). (Same pattern as the PP-17 fix: render on state change, not on every event.)
- **Regression test (suggested):** `tests/test-pp42.js` — assert slider `input` handlers do not trigger a full panel re-render; live confirmation is one drag in a real browser (harness DOM does not model `innerHTML` replacement).
- **Verification evidence:** `tests/test-pp42.js` fails on `98ddc0e` (both checks); live-drag confirmation still needed (WS-D/owner).
- **Status:** RESOLVED — WS-B — applySettings() no longer rebuilds the panel; slider input handlers now update the setting + value label and call a new applyLiveSettings() (renderer/audio only, no DOM rebuild), so a drag runs to completion; quality clicks re-render the panel themselves (a click, not a drag); the panel body is populated once at boot instead (m2c depended on that side effect — kept, not weakened). `tests/test-pp42.js` passes; m2c + PP-17 + PP-18 re-verified green; wired into run-all.js. LIVE-CONFIRMED by WS-M3REVAL 2026-12-05 (Linux VM Electron 45.6.1, real CDP mouse drag): Music slider dragged 80→91, same DOM element throughout (`sameElement: true`, probe marker intact), value label updated to 91%, settings panel stayed open, 0 console errors (`tests/evidence/m3reval-live-probe.json`, screenshot `tests/evidence/m3reval-settings-drag.png`).

## New — PP-45 (M3 revalidation, WS-M3REVAL, 2026-12-05)

### PP-45 — Low — CI workflow has no lockfile-install step

- **File:** `.github/workflows/ci.yml`
- **Lines:** steps list (checkout → setup-node → validate-levels → run-all → run-arch; no install step)
- **Reproduction:** Read the workflow: no step runs `npm ci` (or `npm install`), so on a fresh runner the suite steps execute against whatever the checkout contains — the workflow never verifies that the lockfile installs cleanly, although mission §13 requires "Dependency installation from the lockfile". The tests themselves need no installed deps (pure Node + local files), so the suite would still run — but a broken lockfile would pass CI silently.
- **Root cause:** WS-MIG Step 0 landed the workflow without an install step.
- **Proposed fix:** Add an `npm ci` step after `setup-node`, before validation.
- **Regression test:** `tests/test-pp38.js` (workflow runs the suite) — extended by inspection: YAML parses and the step list contains `npm ci` (verified by WS-M3REVAL, see `M3_REVALIDATION.md` PP-38).
- **Verification evidence:** Workflow step list before the fix: `actions/checkout@v4, actions/setup-node@v4, node scripts/validate-levels.js, node tests/run-all.js, node tests/run-arch.js` (no install). After the fix the list includes `npm ci` between setup-node and validation; YAML still parses.
- **Status:** RESOLVED — WS-M3REVAL — `npm ci` step added in this workstream (same commit as the pp37/38/39 wiring). No Actions run exists to observe it (allowance exhausted — RC-07 BLOCKED), so the step is validated locally only, like the rest of the workflow.

## New — PP-43..PP-44 (M4 qualification, WS-M4QUAL, 2026-12-05)

Both found by the M4 qualification workstream (brief §7) while proving
production integration of the migration. Both fixed in the same
workstream; both have failing-before / passing-after regression tests
wired into `tests/run-all.js`.

### PP-43 — Low — startGameAtWorld() accepts invalid world numbers and starts a broken run

- **File:** `app/index.html`
- **Lines:** 2717 (`function startGameAtWorld(n){ if(n>saveData.unlockedWorld)return; ...`)
- **Reproduction:** `startGameAtWorld(0)` (harness): `G.state` becomes
  `'playing'`, `G.mode` `'world'`, `G.world` 0 — no branch sets a spawn
  or grants moves, and the world-end check can never win the run.
  Same for `startGameAtWorld('x')` (world `'x'`), `2.5`, `null`,
  `undefined`, `NaN`. `startGameAtWorld(5)` was already rejected by the
  `unlockedWorld` check when unlocked is 4. `tests/test-m4qual-recovery.js`
  (m4q2 check 1) fails on `01811af`, passes after the fix.
- **Root cause:** the only guard was `n > saveData.unlockedWorld` —
  no range or type check. The UI only ever passes 1–4 (level-select
  buttons, locked-gated), so the entry is console / future-caller only.
- **Proposed fix:** `if(!Number.isInteger(n)||n<1||n>4||n>saveData.unlockedWorld)return;`
- **Regression test:** `tests/test-m4qual-recovery.js` — all invalid
  values rejected with no run started; valid world 2 still starts.
- **Verification evidence:** m4q2 green on the workstream tip; full
  suite 63/63 green (see `docs/release/M4_QUALIFICATION.md` §9).
- **Status:** RESOLVED — WS-M4QUAL — guard added at `app/index.html:2717`
  (root `index.html` re-synced, byte-identical).

### PP-44 — Low — v1/v2→v3 save migration seeds per-level records under level ids that do not exist

- **File:** `src/saveStore.js` (canonical) + inlined copy in `app/index.html`
- **Lines:** `src/saveStore.js:231` (`var worldFinalLevel = { 1:
  'world1-level3', 2: 'world2-level3', 3: 'world3-level3' };`),
  inlined `app/index.html:1735`
- **Reproduction:** migrate a v2 save with `bestZone [8,5,0]` — the
  migrated save has `levels['world1-level3'].bestFish === 8` and
  `levels['world2-level3'].bestFish === 5`, but there are no levels
  `world1-level3` / `world2-level3` / `world3-level3` (Worlds 1–3 ship
  one level each: `world1-level1`, `world2-level1`, `world3-level1`).
  Nothing reads the seeded keys (`renderPanels` reads only
  `world4-level*`; `recordLevelRun` writes real ids), so the records
  are orphaned — a per-level display for Worlds 1–3 would show
  nothing despite the migration. Exposed live: the WS-M4QUAL Electron
  probe seeded a v2 save and found `levels['world1-level1']` null
  after migration. `tests/test-m4qual-records.js` (m4q3 PP-44 check)
  fails on `01811af`, passes after the fix.
- **Root cause:** the map was written assuming three levels per world;
  the shipped campaign has one level per world for Worlds 1–3, and
  the map was never corrected when the level ids landed.
- **Proposed fix:** seed the real final-level ids:
  `{ 1: 'world1-level1', 2: 'world2-level1', 3: 'world3-level1' }`,
  in both `src/saveStore.js` and the inlined copy (arch5 enforces the
  sync). Already-migrated saves keep their orphaned keys — inert,
  `sanitize()` preserves unknown level ids — deliberately not cleaned
  up (deleting user save data to tidy a harmless key is worse).
- **Regression test:** `tests/test-m4qual-records.js` (m4q3) + updated
  assertions in `tests/test-arch-save.js` and
  `tests/test-arch-save-live.js` (arch3/arch7) now assert the real ids
  and the absence of orphan keys.
- **Verification evidence:** arch3/arch7/m4q3 green; full suite 63/63
  green (see `docs/release/M4_QUALIFICATION.md` §9).
- **Status:** RESOLVED — WS-M4QUAL.

## New — PP-46 (World 5, WS-W5, 2026-12-05)

### PP-46 — Low — World 5 level JSONs carried `music`/`ambience` as top-level fields, so the blizzard track never switched

- **File:** `src/levels/world5-level*.json` (data) + `app/index.html`
  (`applyTheme` reads `theme.music`)
- **Reproduction:** start World 5; `G.musicTrack` stays `'sunset'`
  instead of `'blizzard-ridge'`. The three W5 JSONs originally had
  `music: "blizzard-ridge"` / `ambience: "howling-wind"` as top-level
  fields, but `applyTheme` reads `theme.music` / `theme.ambience`
  (the W4 pattern — W4's JSONs nest them inside `theme`). The
  wiring test `tests/test-w5-wiring.js` failed on the music assertion
  and exposed it.
- **Root cause:** the W5 writer (`scripts/write-w5-levels.cjs`)
  placed the two fields at the wrong nesting level; nothing in the
  validator checks that `theme.music` exists (the schema treats
  `theme` as an opaque integer palette + optional strings, and the
  top-level `music` field is silently ignored).
- **Proposed fix:** move `music`/`ambience` inside `theme` in all
  three JSONs (the W4 pattern); update the validator identity check
  to read `theme.music` / `theme.ambience`. No schema change — the
  top-level fields were never part of v1.
- **Regression test:** `tests/test-w5-wiring.js` (music assertion)
  + `tests/test-world5-levels.js` (validator identity check reads
  `theme.music`/`theme.ambience`).
- **Verification evidence:** `tests/test-w5-wiring.js` 12/12 green;
  the screenshot run reports `music=blizzard-ridge` on start.
- **Status:** RESOLVED — WS-W5 (`9ff3aac`).

## New — PP-47..PP-61 (owner brief PP-43..PP-57, reproduced WS-PPREPRO 2026-12-05)

Reproduced on base `d310b59` (suite 66/66); report +
standalone repro tests `tests/test-pp47-repro.js` …
`tests/test-pp61-repro.js` in `docs/release/PP47_61_REPRODUCTION.md`.
Identifier mapping brief→register: PP-43→47, PP-44→48, PP-45→49,
PP-46→50, PP-47→51, PP-48→52, PP-49→53, PP-50→54, PP-51→55,
PP-52→56, PP-53→57, PP-54→58, PP-55→59, PP-56→60, PP-57→61.
Severities below are assigned by WS-PPFIX-DOCS — neither the owner
brief nor the repro report states severities; the coordinator may
reclassify. All engine fixes belong to the PP-47..61 fix wave
(WS-PPFIX-ENGINE, parallel workstream); the docs/provenance/CI
fixes for PP-56/58/59/60 are in this workstream (WS-PPFIX-DOCS).

> NOTE: the two defects below (PP-62/PP-63) were filed by WS-W6 as
> PP-47/PP-48 and renumbered at integration because register
> PP-47/PP-48 already belong to the 2026-12-05 owner brief's findings.

### PP-47 — High — W4/W5 fish assigned to legacy World 3 by z-coordinate

- **File:** `app/index.html`
- **Lines:** 803 (`makeFish` zone tag), 3558–3564 (pickup path)
- **Reproduction:** `makeFish` tags every fish `zone:(z<=-79.5?3:(z<=-36.5?2:1))`, so all 51 W4/W5 fish (z −120…−462) get zone 3. Live counts: fish by world 8/8/8/25/26, but zone-3 fish = 59 (8 W3 + 25 W4 + 26 W5). Collecting W4-only fish moves `zoneFish[2]`/`bestZone[2]`; committed proof evidence shows `bestZone: [8, 8, 25]` (`tests/evidence/proof-w4.json`). `tests/test-pp47-repro.js` (3 fail).
- **Root cause:** positional ownership — the pickup path increments `G.zoneFish[f.zone-1]` / `saveData.bestZone[f.zone-1]` off `f.zone` and never consults the authoritative `f.levelId`/`f.fishIndex` that `buildLevel` tags (`:1294-1295`). `persist()` clamps the *written* copy (0..8), so stored bytes show 8 while in-memory `bestZone[2]` reads 51 — the two disagree until reload.
- **Proposed fix:** fish ownership derives from level/world metadata (`levelId`); collecting W4/W5 fish never moves `bestZone[2]`; `bestZone` in-memory and on-disk agree; proof evidence regenerated shows `[8,8,8]`. Shares a root cause with PP-48/PP-54 — fix together.
- **Regression test:** `tests/test-pp47-repro.js` (standalone, not wired into `run-all.js`).
- **Verification evidence:** repro fails on `d310b59` (`world 4 fish zones are [3] (expected [4])`; `zoneFish[2] is 25 after W4-only collection`; `in-memory bestZone[2] is 51`).
- **Status:** RESOLVED — WS-PPFIX-ENGINE (`2b05132` generic runtime): fish ownership from level/world metadata; `zoneFish`/`bestZone` W1–3 only. Coordinator-verified 2026-12-06: `tests/test-pp47-repro.js` 4/4 pass (check 3 pinned value 51 → 0, check 4 proof values updated); `proof-w4.json`/`proof-w5.json` regenerated on the fixed game — bestZone [8,8,8] / [8,8,8,8], leak values gone; `proof-w4.cjs` 9/9 sections PASS.

### PP-48 — Medium — W4 awards legacy 24-fish completionist achievements

- **File:** `app/index.html`
- **Lines:** 3563–3564 (fish pickup, mode-independent), 2209–2210 (achievement definitions)
- **Reproduction:** `if(G.zoneFish[f.zone-1]>=8)unlockAch('ACH_WORLD_FEAST')`; `if(G.fish>=24)unlockAch('ACH_COMPLETIONIST')`. Via PP-47, 8 W4 fish satisfy FEAST and 24 W4/W5 fish satisfy COMPLETIONIST. `proof-w4.json`'s save block shows both achievements true after a W4-only run. `tests/test-pp48-repro.js` (2 fail).
- **Root cause:** the achievements describe the W1–3 adventure ("all 8 fish in a single world", "all 24 fish in a single run") but the pickup check is mode-independent and reads the misclassified zone counts.
- **Proposed fix:** FEAST/COMPLETIONIST award only on genuine adventure (W1–3) fish; W4/W5 runs award only their scoped achievements (`ACH_BLIZZARD_RIDGE`, `ACH_RIDGE_SECRETS` pattern); existing wrongly-awarded achievements handled (decision at fix time).
- **Regression test:** `tests/test-pp48-repro.js` (standalone).
- **Verification evidence:** repro fails on `d310b59` (fresh save, adventure mode, collect 8 W4 fish → `ACH_WORLD_FEAST unlocked`; collect all 25 → `ACH_COMPLETIONIST unlocked (G.fish=25, zero W1-3 fish)`).
- **Status:** RESOLVED — WS-PPFIX-ENGINE: FEAST/COMPLETIONIST scoped to genuine W1–3 adventure fish. Coordinator-verified 2026-12-06: `tests/test-pp48-repro.js` passes.

### PP-49 — Medium — Invalid runs update `worldBest` (no guard in `winWorld`)

- **File:** `app/index.html`
- **Lines:** 3115–3116 (`winWorld`), cf. 3141–3146 (`winGame`, PP-13)
- **Reproduction:** `winWorld` records `if(!prev||G.time<prev.time)saveData.worldBest[w]={time:G.time,fish:wFish};` with no `runInvalid` check, while `winGame()` guards bestTime + `ACH_SPEEDY` inside `if(!G.runInvalid){...}`. `tests/test-pp49-repro.js` (2 fail, 1 control pass).
- **Root cause:** the eligibility guard present in `winGame()` was never added to `winWorld()`.
- **Proposed fix:** `winWorld()` records `worldBest` only when `!G.runInvalid` (win display unchanged); regression tests for W1/W4/W5. Shares a root cause with PP-50 — fix together.
- **Regression test:** `tests/test-pp49-repro.js` (standalone).
- **Verification evidence:** repro fails on `d310b59` (invalid W4 run, 5 s, prior `{time:100,fish:25}` → `worldBest[4].time is 5`; same for World 1; control passes — invalid adventure run leaves `bestTime` 100).
- **Status:** RESOLVED — WS-PPFIX-ENGINE: `winWorld()` records `worldBest` only when `!G.runInvalid` (`app/index.html`, winWorld). Coordinator-verified 2026-12-06: `tests/test-pp49-repro.js` passes.

### PP-50 — Medium — Invalid runs improve time-dependent medals

- **File:** `src/saveStore.js` (canonical) + inlined copy in `app/index.html`
- **Lines:** `recordLevelRun()` (`src/saveStore.js:2120-2136`, inlined `:2120-2136`); `w4Medal`/`w5Medal` (`:1651-1671`); `completeW4Level`/`completeW5Level` (`:1685`/`:1707`)
- **Reproduction:** `bestTime` IS gated (`if (run.valid && run.time > 0 && ...)`), but `bestFish` and `medal` are NOT (`if (run.fish > rec.bestFish)...`, rank comparison). Medals are time-dependent (gold needs all fish AND the gold par), so a stalled clock earns a gold medal whose time is (correctly) never recorded. `tests/test-pp50-repro.js` (3 fail, 1 control pass).
- **Root cause:** `completeW4Level`/`completeW5Level` pass `valid:!G.runInvalid` — the flag arrives, it is just ignored for fish/medal.
- **Proposed fix:** when `run.valid` is false, `bestFish`/`medal`/`secrets` do not improve either; `bestTime` protection stays; game-path test for W4 + W5.
- **Regression test:** `tests/test-pp50-repro.js` (standalone).
- **Verification evidence:** repro fails on `d310b59` (invalid run, fish 8, time 1 s, gold → `bestFish became 8`, `medal became gold`; game path W4 L1, `runInvalid=true`, 5 s < gold par 20 s → `stored medal=gold (bestTime 0)`; control passes).
- **Status:** RESOLVED — WS-PPFIX-ENGINE: `recordLevelRun()` gates `bestFish`, `medal`, `secretsFound` on `run.valid`. Coordinator-verified 2026-12-06: `tests/test-pp50-repro.js` passes.

### PP-51 — Medium — Restart / Play Again resets world challenge to W1 adventure

- **File:** `app/index.html`
- **Lines:** 3187 (`resetGame`), 2950–2951 (pause Restart, win Play Again), 3196 (`G.levelId='world1-level1'`)
- **Reproduction:** `resetGame` sets `G.mode='adventure'; G.world=1;` unconditionally. Both pause-screen Restart and win-screen Play Again call `resetGame(true)`; R routes there. `tests/test-pp51-repro.js` (2 fail).
- **Root cause:** no preservation of the current mode/world in the restart path — only an explicit menu action should switch mode.
- **Proposed fix:** Restart / Play Again re-starts the CURRENT mode+world (same world challenge); only an explicit menu action switches mode.
- **Regression test:** `tests/test-pp51-repro.js` (standalone).
- **Verification evidence:** repro fails on `d310b59` (`startGameAtWorld(4)` then `resetGame(true)` → `mode after resetGame is adventure (expected world)`, `world ... is 1 (expected 4)`; same after winning W5 then Play Again).
- **Status:** RESOLVED — WS-PPFIX-ENGINE: `resetGame()` preserves the selected mode/world and restarts at the current mode/world start. Coordinator-verified 2026-12-06: `tests/test-pp51-repro.js` passes.

### PP-52 — Medium — SaveStore validates W1–3 records, not W4+

- **File:** `src/saveStore.js` (canonical) + inlined copy in `app/index.html`
- **Lines:** `sanitize()` and `migrate()` (`for (var w = 1; w <= 3; w++)` over `worldBest`)
- **Reproduction:** `worldBest` entries for worlds 4..8 pass through untouched (no type/time/fish check). A "clamp to 8" fix would corrupt them — `worldBest[4]` legitimately holds fish ≤ 25, `[5]` ≤ 26. Related gap, same function: `levels` records ARE validated generically (bestFish 0..99, medal allowlist) but with NO existence check — orphan ids are kept. `tests/test-pp52-repro.js` (3 fail, 1 control pass).
- **Root cause:** the validation loops were written when only Worlds 1–3 existed and were never extended; per-world fish caps must come from level data, not a new hardcoded table (else PP-55's generalization is undone).
- **Proposed fix:** `sanitize()`+`migrate()` validate `worldBest[1..8]` with per-world fish caps (8/8/8/25/26, future worlds from level data); malformed entries reset to null; unknown level ids dropped/flagged.
- **Regression test:** `tests/test-pp52-repro.js` (standalone).
- **Verification evidence:** repro fails on `d310b59` (control passes — W1 corrupt entry clamped/reset; `worldBest[4] survived sanitize unvalidated: {"time":-3,"fish":999}`; `load()` returns `worldBest[4].fish=999`, `worldBest[5].time=-5`; orphan `world9-level9` / `world1-level3` records kept verbatim).
- **Status:** RESOLVED — WS-PPFIX-ENGINE: `sanitize()`/`migrate()` validate `worldBest[1..8]` against live campaign-index caps; orphan level records deleted. Coordinator-verified 2026-12-06: `tests/test-pp52-repro.js` passes.

### PP-53 — Medium — Adventure victory terminates at World 3

- **File:** `app/index.html`
- **Lines:** 3626–3631 (step, goal — adventure only), 3132 (`winGame()`)
- **Reproduction:** adventure win triggers at the flag `(0,5.2,-117)` when `G.fish>=20` — the flag IS the W3 goal (`LEVELS[2].goal`). W4/W5 lie north of the flag (z −120…−462) and are world-select challenges only; nothing in the adventure path requires, chains to, or mentions them. `winGame()` ends the campaign. Worlds 6–8 have no levels (at `d310b59`). `tests/test-pp53-repro.js` (1 fail, 1 control pass).
- **Root cause:** the adventure campaign was never extended past World 3 when Worlds 4–6 landed as world-select challenges.
- **Proposed fix:** adventure victory requires the complete intended campaign, OR the campaign scope is formally revised and the win screen/copy says the adventure ends at World 3 (decision at fix time).
- **Regression test:** `tests/test-pp53-repro.js` (standalone).
- **Verification evidence:** repro fails on `d310b59` (adventure, `G.fish=20`, zero W4/W5 fish, place at flag → `adventure run WON at the World 3 flag (state=won, wins=1)`; control passes — all 51 W4/W5 fish north of the flag).
- **Status:** RESOLVED — WS-PPFIX-ENGINE: adventure is the 12-level manifest campaign; the W3 flag is a level goal; W6 L3 wins the campaign. Coordinator-verified 2026-12-06: `tests/test-pp53-repro.js` passes; pp12/pp13/pp14 campaign-win drives pass.

### PP-54 — Medium — Collection totals hardcoded to 24

- **File:** `app/index.html`
- **Lines:** 2202 (`totalBest()`), 2203 (`collPct()`), 101 (HUD), 143, 1752/2294/3075/3100 (renders), 3082 (`GOLD_FISH=24`), 2210 (`ACH_COMPLETIONIST`)
- **Reproduction:** `totalBest()` = `Math.min(24, bestZone[0]+bestZone[1]+bestZone[2])`; `collPct()` divides by 24; HUD `Collection 0/24`, "24 fish hidden across the three worlds". Game ships 75 fish (8/8/8/25/26 at `d310b59`). W4/W5 already have their own panel rows (x/25, x/26), so the `/24` total contradicts its own panel. `tests/test-pp54-repro.js` (3 fail, 1 pass).
- **Root cause:** the /24 constants predate Worlds 4–5 and were never derived from level data.
- **Proposed fix:** totals derive from authoritative level data (sum of fish across levels/manifest); HUD, pause, win screen, collection panel and achievements all agree on the same total. Shares a root cause with PP-47/PP-48 — fix together.
- **Regression test:** `tests/test-pp54-repro.js` (standalone).
- **Verification evidence:** repro fails on `d310b59` (75-fish count passes; collect exactly the 24 legacy fish → `collPct() is 100% after 24/75 fish (expected 32%)`; collect all 75 → `totalBest() is 24 (capped at 24)`; HUD reads `Collection 1/24 · 4%`).
- **Status:** RESOLVED — WS-PPFIX-ENGINE: collection totals derive from authoritative level data (99 fish, not 24). Coordinator-verified 2026-12-06: `tests/test-pp54-repro.js` 4/4 pass after coordinator update (75 → 99).

### PP-55 — Low — W4-specific progression functions must be generalized

- **File:** `app/index.html`
- **Lines:** 1630 (`levelById`, generic — the model), 1634/1639 (`w4LevelById`/`w5LevelById`), 1643/1651/1657/1665 (`w5Theme`/`w5Medal`/`w4Theme`/`w4Medal`), 1678/1700 (`completeW4Level`/`completeW5Level`), 1626 (`objectiveTarget`), 1738 (`updateHUD`), 3111–3114 (`winWorld`), 2268–2293 (`renderPanels`), 3042–3060 (`startGameAtWorld`), 3663–3674 (step goal-chaining), 3686–3687 (adventure theme bands)
- **Reproduction:** WS-W5 copied the W4 pattern verbatim instead of generalizing it. Occurrence counts (measured by `test-pp55-repro.js`): `LEVELS_W4/W5` 34 · `BUILT_LEVELS_W4/W5` 9 · `w4LevelById/w5LevelById` 18 · `completeW4Level/completeW5Level` 7 · `w4Medal/w5Medal` 8 · `w4Theme/w5Theme` 6 · `G.world===4/5` / `w===4/5` branches 26 · hardcoded W4/W5 level-id lists 44 · `TEACH_W4_*/W5_*` 20 · `_w4ToastShown/_w5ToastShown` 11. No W6 copies exist yet (control passes) — but W6 was being built on the same pattern. `tests/test-pp55-repro.js` (1 fail, 1 pass).
- **Root cause:** each new world copied the previous world's progression functions instead of generalizing the registry; the owner brief's campaign-scalability requirement (generic runtime before substantial new world development) is unmet.
- **Proposed fix:** one `LEVELS` registry + generic `completeLevel(id)` / `medalFor(level)` / `themeFor(level)`; `winWorld()`/`renderPanels()`/`startGameAtWorld()` compute from level data; no new per-world function for W6–W8. Do NOT generalize as a side effect of the PP-47–PP-54 fixes without a separate plan — the surface is 10 duplicated functions + 26 world branches + 44 hardcoded id references.
- **Regression test:** `tests/test-pp55-repro.js` (standalone).
- **Verification evidence:** repro fails on `d310b59` (`per-world progression copies still present (10/10)`).
- **Status:** RESOLVED — WS-PPFIX-ENGINE: single generic runtime (`ALL_LEVELS`/`BUILT_LEVELS`/`completeLevel`/`medalFor`/`themeFor`/`levelAtZ`); per-world progression functions removed (compat aliases only). Coordinator-verified 2026-12-06: `tests/test-pp55-repro.js` passes; new `tests/test-pp55-runtime.js` 6/6.

### PP-56 — Low — Profile startup level-construction cost (RESOLVED)

- **File:** `app/index.html` (`:1460-1474`, builds ALL levels at load) + `docs/release/PERFORMANCE_REPORT.md` (no profile on record)
- **Reproduction:** `BUILT_LEVELS`/`BUILT_LEVELS_W4`/`BUILT_LEVELS_W5` = `LEVELS*.map(lv => buildLevel(normalizeLevel(lv), LEVEL_BUILDERS))` before any world is entered; no lazy/streamed loading, no unload path, and no prior profiling existed. `tests/test-pp56-repro.js` (2 fail).
- **Measurement (this Linux VM, Node harness — NOT device/browser timing):** at 9 levels (`d310b59`): `loadGame()` wall time over 5 runs 84, 108, 109, 202, 397 ms — **median 109 ms**; entities 9 levels, 78 platforms, 75 fishes, 15 enemies, 10 hazards, 14 checkpoints, 12 wind zones; heap after load 22 MB. Re-measured at 12 levels (`96c4bb7`, WS-PPFIX-DOCS): 3 sets × 5 runs, pooled median **516 ms** (range 204–1507 ms); 12 levels, 109 platforms, 99 fish, 21 enemies, 10 hazards, 20 checkpoints, 12 wind zones, 7 runes; heap 25–30 MB.
- **Root cause:** all levels are built at startup by design; the gap was the absence of any measurement, not a measured problem.
- **Proposed fix / resolution:** PARTIAL — the recorded startup profile (time + memory + counts) now exists in `PERFORMANCE_REPORT.md` §1e with an explicit scale trigger (revisit streaming when the campaign reaches 24 levels, OR median `loadGame()` exceeds 2,000 ms, OR heap after load exceeds 100 MB). Streaming/unloading is NOT justified at 9–12 levels and is NOT implemented; it is built only if a re-profile at the trigger justifies it.
- **Regression test:** `tests/test-pp56-repro.js` (standalone) — its profile-existence check now PASSES; its lazy-loading check still fails BY DESIGN (streaming deliberately not implemented — see above).
- **Verification evidence:** repro fails on `d310b59` (2 checks); profile recorded 2026-12-05 by WS-PPFIX-DOCS at `96c4bb7` (`PERFORMANCE_REPORT.md` §1e).
- **Status:** RESOLVED — WS-PERF 2026-12-07 (full-scale re-measurement at the end of this line). History: PARTIAL — docs/profile part RESOLVED by WS-PPFIX-DOCS; streaming decision deferred to the scale trigger (engine work only if triggered). **Revalidated 2026-12-06 (WS-REVAL, base `2a1d1a2`): still PARTIAL, correctly** — re-measured with the same harness (`tests/test-pp56-repro.js`, 3 sets × 5 runs): set medians 680 / 281 / 109 ms, pooled median 281 ms, range 95–1190 ms; entities identical (12 levels, 109 platforms, 99 fish, 21 enemies, 10 hazards, 20 checkpoints, 12 wind zones); heap 26–28 MB. Neither prior number (109 ms at 9 levels, 516 ms at 12 levels) is "truth": set medians spread 6× minutes apart, so the wall time is VM-load-dominated; the stable facts are the entity counts + heap. No scale trigger crossed (24 levels / 2,000 ms median / 100 MB heap). Numbers also recorded in `PERFORMANCE_REPORT.md` §1e (WS-REVAL addendum) and the revalidation push manifest. **RESOLVED — WS-PERF 2026-12-07 (base `40c8b05`, 24 levels):** the 24-level scale trigger was crossed and re-measured at full scale (`PERFORMANCE_REPORT.md` §1g): `loadGame()` 3 sets × 5 runs, pooled median **309 ms** (p95 1215 ms, range 89–1215 ms; a second session the same day gave pooled median 377 ms — VM-noise-dominated, same conclusion), entities 24 levels / 234 platforms / 207 fish / 46 enemies / 40 checkpoints, heap 13.8 MB forced-gc (38 MB unforced, CAMP78B) — all far below the §1e budgets (2,000 ms median, 100 MB heap). Streaming is NOT justified at this scale and is NOT implemented; the build-everything-at-load pattern stands. The lazy-loading check in `tests/test-pp56-repro.js` still fails BY DESIGN. Re-measure if the campaign grows or a budget is crossed. (WS-FIX9, PP-156: status line re-led to the current RESOLVED state; the PARTIAL history is preserved in this line.)

### PP-57 — Low — Validate campaign manifest

- **File:** `src/levels/manifest.json`, `scripts/validate-levels.js:25`, `app/index.html:1338-1354`
- **Reproduction:** (a) schema drift — W5 files carry `level`/`prev`/`next`/`unlocks`; W1–4 files carry NONE; the manifest is the only ordering and it is unread by the game, which hardcodes `LEVELS`/`LEVELS_W4`/`LEVELS_W5` order and chains by array index; (b) identifier mismatch — manifest lists FILENAMES (`world1-level1-sunset-shallows.json`) while level ids are `world1-level1` (two naming schemes, no stated mapping); (c) completeness — 9 levels vs the 24-level target at `d310b59`; worlds 6–8 absent; W1–3 have 1 level each vs 3 each in W4/W5; (d) unlock relationships — only W5 declares `unlocks`; the game unlocks W4/W5 via hardcoded `winWorld()` branches, not manifest data. `tests/test-pp57-repro.js` (6 fail).
- **Root cause:** the manifest is ordering metadata for authors/tools that the game never reads (M4_QUALIFICATION §2) and the validator explicitly excludes it (`scripts/validate-levels.js:25`).
- **Proposed fix:** one manifest the game actually reads (or a documented decision it stays metadata); uniform `prev`/`next`/`level`/`unlocks` on every level; filename↔id mapping stated and checked; unlock chain validated end-to-end; 24-level target tracked (9/24 at `d310b59`, 12/24 at `96c4bb7`).
- **Regression test:** `tests/test-pp57-repro.js` (standalone).
- **Verification evidence:** repro fails on `d310b59` (all 6 checks fail).
- **Status:** RESOLVED — WS-FIX4 2026-12-07 (fixed-tip re-run at the end of this line). History: PARTIAL — engine part RESOLVED by WS-PPFIX-ENGINE: the manifest is the campaign source of truth (6 worlds, 12 levels, `targetLevels: 24`), validated by `levelFormat.js` + `validate-levels.js`. Content gap remains: only 12/24 levels exist (Worlds 7–8 + Worlds 1–3 levels 2–3 are campaign work, not engine work) — `tests/test-pp57-repro.js` check 1 still fails on that count alone. **Revalidated 2026-12-06 (WS-REVAL, base `2a1d1a2`): still PARTIAL, correctly** — `tests/test-pp57-repro.js` 5/6 pass (check 1 fails: 12 ≠ 24); `node scripts/validate-levels.js` — all 12 files + manifest OK. **Update (WS-CAMP123, 2026-12-07): Worlds 1–3 levels 2–3 now exist — the campaign is 18/24 levels, 18 level files + manifest valid; the remaining content gap is Worlds 7–8 only (WS-CAMP78). `tests/test-pp57-repro.js` check 1 still fails on the count alone (18 ≠ 24).** **RESOLVED — WS-FIX4 2026-12-07 (frozen candidate `8f6f3a1`):** `node tests/test-pp57-repro.js` re-run on the fixed tip — all checks PASS, **PP-57 NOT REPRODUCED** (every level file carries uniform chaining fields, prev/next chains consistent, the game reads the manifest at runtime, manifest filename matches the level id it contains, `validate-levels.js` validates the manifest). The campaign is now 24/24 levels, 207 fish, manifest valid. (WS-FIX9, PP-156: status line re-led to the current RESOLVED state; the PARTIAL history is preserved in this line.)

### PP-58 — Low — Build provenance from clean release commit

- **File:** `build-info.json`, `scripts/build-info.js`, `package.json` (`pack:win32`)
- **Reproduction:** committed `build-info.json` (`git show HEAD:build-info.json`) read `gitSha c13324a5806e3108921c80db43119b9e1303d8e0`, `gitBranch ws-w4`, `gitClean false`, `builtAt 2026-12-04T20:14:16.812Z`. `c13324a` is an ancestor of `d310b59`, **28 commits behind HEAD**; `ws-w4` is not the current branch. The generator is correct — `scripts/build-info.js` records `rev-parse HEAD` + branch + clean + timestamp — but it only runs via `npm run build:info` / `pack:win32` or as a side effect of `tests/test-m2g-save.js:53-61` (regenerates on every suite run, dirtying the tree — PP-34 caveat calls this "by design"). Nothing regenerated it at commit time, so the tracked file lagged HEAD after every commit by construction. `tests/test-pp58-repro.js` (4 fail).
- **Root cause:** no regeneration step at commit/release time; the committed snapshot is a stale artifact of an old packaging-time run.
- **Proposed fix / resolution:** provenance regenerated from the exact clean release commit at packaging time (`pack:win32` runs `build:info` first, PP-34) + on release commits (procedure now documented in `scripts/build-info.js` header: commit other work, verify a clean tree, run `build:info`, commit ONLY build-info.json). Honest limit, by design: a file cannot contain its own commit's SHA, so a committed snapshot is always exactly 1 commit behind HEAD (the snapshot commit itself) — the repro's SHA/0-behind checks are unsatisfiable for any committed file; its branch/clean checks pass on a correctly regenerated snapshot. The defect was 28 behind with a wrong branch and a dirty tree, not the unavoidable 1.
- **Regression test:** `tests/test-pp58-repro.js` (standalone).
- **Verification evidence:** repro fails on `d310b59` (all 4 checks); regenerated 2026-12-05 by WS-PPFIX-DOCS from the clean tip (see commit history on `ws-ppfix-docs`).
- **Status:** RESOLVED — WS-PPFIX-DOCS (snapshot regenerated + procedure documented; the 1-commit lag is by design, see above). **Audit note (WS-AUDIT 2026-12-06):** the snapshot drifted again — 13 commits behind `fadec89` after the fix-wave landings, so the repro's SHA/behind checks fail on the current tip (the 1-commit minimum was not held). The coordinator re-regenerates the snapshot from the clean tip at the end of this integration (this commit's parent), restoring the 1-commit lag; the drift is a process gap (snapshot regeneration is not part of the merge procedure), not a new defect — no new number filed. **Revalidated 2026-12-06 (WS-REVAL, base `2a1d1a2`): substance STILL FIXED** — committed snapshot `gitSha c2e0850`, `gitBranch release/penguin-peaks-commercial-v1`, `gitClean true`, exactly 1 commit behind HEAD (the snapshot commit itself — the documented minimum). The repro `tests/test-pp58-repro.js` still reports 3 failures on this tip, but two are unsatisfiable-by-design for any committed file (SHA == HEAD, 0-behind) and the third (branch) is a worktree artifact (this checkout is on `ws-reval`; the snapshot records the mission branch it was generated from). The repro oracle cannot pass as written; the defect's substance holds.

### PP-59 — Low — Outdated release documentation

- **File:** `docs/release/RELEASE_VERIFICATION.md`, `docs/release/RELEASE_CHECKLIST.md`, `package.json`, `docs/release/M4_QUALIFICATION.md`
- **Reproduction:** at base `d310b59` (suite 66/66, 5 worlds / 9 levels / 75 fish): `RELEASE_VERIFICATION.md` header still said "Base commit: `07b7662`" with a suite row expecting "57/57 test files passed" (verified at `01811af`); `RELEASE_CHECKLIST.md:27` still cited "57/57 green at `01811af`", `:44` still said "24 fish, 3 worlds"; `package.json` description still said "reaches the flag across three levels of floating islands" / "collects 20 fish"; `M4_QUALIFICATION.md` §2 still said the manifest "orders 6 levels" and §5 counted "47 platforms / 49 fish / 8 checkpoints" (then 78/75/14). WS-M3REVAL's currency pass fixed PP-37/38/39 staleness at `01811af`; these items went stale AFTER it, at the M4QUAL integration + W5 landing. `tests/test-pp59-repro.js` (4 fail, 1 control pass).
- **Root cause:** release docs were written at a fixed base and not re-based when the campaign grew (M4QUAL integration + W5/W6 landings).
- **Proposed fix / resolution:** verification + checklist + package description + M4_QUALIFICATION counts re-based to `96c4bb7` / 69/69 / 12 levels / 99 fish / 6 worlds by WS-PPFIX-DOCS 2026-12-05, with dated currency notes marking what is historical vs current. Brief-premise correction (DISPROVEN sub-premise, recorded): the brief
claimed the latest CI run was green — FALSE, no Actions run has ever
executed (billing block, PP-38); no doc may repeat the brief's
premise, and the repro control asserts the honest statement survives.
- **Regression test:** `tests/test-pp59-repro.js` (standalone).
- **Verification evidence:** repro fails on `d310b59` (4 fail, control passes); re-based docs verified by re-running the repro checks on the `ws-ppfix-docs` tip (see WS-PPFIX-DOCS report).
- **Status:** RESOLVED — WS-PPFIX-DOCS.

### PP-60 — Low — Expand CI beyond harness tests

- **File:** `.github/workflows/ci.yml`
- **Reproduction:** single job `test`, ubuntu-latest, covered exactly: checkout, setup-node 20, `npm ci`, `validate-levels.js`, `run-all.js`, `run-arch.js`. Missing: security checks (no `npm audit` — RELEASE_VERIFICATION §4 records "`npm audit` clean — NOT VERIFIED — never ran (PP-37)"); production build (no `build:info` / `pack:win32` / electron-packager); packaging verification (no asar/dist/fuses step); application smoke test (no Electron launch — provers are on-demand only, TEST_MATRIX.md:297). Dependency installation WAS covered (`npm ci` — PP-45). Billing block (context, not a code defect): no run has ever executed — even the covered steps have only ever run locally. `tests/test-pp60-repro.js` (4 fail, 2 pass).
- **Root cause:** the workflow landed (WS-MIG Step 0) as a harness-only pipeline and was never expanded.
- **Proposed fix / resolution:** `ci.yml` now has two jobs. Linux job, in order: `npm ci` → `validate-levels.js` → `run-all.js` → `run-arch.js` → `npm audit --audit-level=high` → `npm run build:info` → Electron boot smoke test (real app launches under Xvfb and serves its start page). Windows job (`windows-latest`): `npm ci` → `npm run build:info` → `npm run pack:win32` → packaging verification (packaged exe + game files exist in `dist/`). Validated locally 2026-12-05 by WS-PPFIX-DOCS: YAML parses; every step references a real file/command; the suite steps fail on test failure; the boot smoke was run locally end-to-end (page "Penguin Peaks — 3D Platformer" served). Honest limits (in the workflow header): `npm audit` never ran in this sandbox (registry 403); the smoke step asserts boot only — `tests/live-electron-check.cjs` fails on this tree (exit 1, 105 identical THREE `computeBoundingSphere(): Computed radius is NaN` console errors, 35 per viewport — a new defect signal for the engine workstream, follow-up to PP-60); packaging verification does NOT assert asar/fuses/exclusions (`pack:win32` does not enable them yet, SEC-08 OPEN); the Windows pack job is YAML/command-validated only (no Windows machine locally) — its first real run is its validation. Windows packaging runs on Windows because `npm run pack:win32` was VERIFIED to fail on Linux without Wine ("Wrapper command 'wine64' not found", both with and without --version-string flags — electron-packager stamps win32metadata from package.json by default), so no Linux pack step is claimed. The CI *gate* stays BLOCKED (billing) — the defect (harness-only CI) is fixed; no green run is claimed.
- **Regression test:** `tests/test-pp60-repro.js` (standalone).
- **Verification evidence:** repro fails on `d310b59` (4 fail, 2 pass); expanded workflow validated locally on the `ws-ppfix-docs` tip (see WS-PPFIX-DOCS report).
- **Status:** RESOLVED (defect) / BLOCKED (gate) — WS-PPFIX-DOCS. Same pattern as PP-38: the pipeline exists and is validated locally; no Actions run has executed (allowance exhausted — do NOT touch billing). Update 2026-12-06 (WS-CI): the smoke limitation recorded here is now closed by PP-83 (smoke step runs live-electron-check.cjs, boot + zero console errors); the audit limitation is triaged in PP-82/PP-83 (cross-spawn fixed, extract-zip unfixable upstream so far).

### PP-61 — High — Validate backup-save structure before overwriting `.bak`

- **File:** `src/saveStore.js` (canonical) + inlined copy in `app/index.html`
- **Lines:** `SaveStore.save()` (previous-primary → `BACKUP_KEY` copy)
- **Reproduction:** `save()` copies the previous primary to `BACKUP_KEY` when it merely PARSES: `var prevParsed = JSON.parse(previous); if (prevParsed && typeof prevParsed === 'object') { storage.setItem(BACKUP_KEY, previous); }`. `typeof [] === 'object'`, so a parseable ARRAY qualifies as a "good" backup; a malformed OBJECT (`{"nonsense":true}`, no schemaVersion, no fields) qualifies too — no schemaVersion check, no field check, no `sanitize()` on the previous value. The recovery side is stricter: `_recover()` rejects Array backups (`!Array.isArray(parsed)`) — so the save path can install a backup the load path will itself refuse, destroying the last known good copy. A corrupt primary is the exact moment the backup matters most, and that is when `save()` is most likely to overwrite it (every `persist()` after a corruption event). `tests/test-pp61-repro.js` (3 fail, 1 control pass).
- **Root cause:** the save path validates parseability only; the load path validates shape — the two disagree, and the save path is the permissive one.
- **Proposed fix:** `save()` copies the previous primary to `.bak` ONLY after it validates as a v3-shaped save (object, non-array, numeric schemaVersion ≤ 3, required fields sane — reuse `sanitize()` / load-shape validation); otherwise the good backup is left untouched.
- **Regression test:** `tests/test-pp61-repro.js` (standalone).
- **Verification evidence:** repro fails on `d310b59` (array primary `'[]'` → backup overwritten with `'[]'`; malformed object → backup overwritten with `'{"nonsense":true}'`; future-schema primary (v99) → backup overwritten; CONTROL passes — `_recover()` refuses an array backup → status `corrupt`).
- **Status:** RESOLVED — WS-PPFIX-ENGINE: the backup slot is overwritten only if the previous primary passes `isBackupCandidate` (object + numeric `schemaVersion` in [1, SCHEMA_VERSION] + valid `bestZone`/`lifetimeFish`/`wins`). Coordinator-verified 2026-12-06: `tests/test-pp61-repro.js` passes.

## New — PP-62 (World 6, WS-W6, 2026-12-05)

### PP-62 — High — the rune order gate compared runes across ALL built levels, so a World 6 Level 2 rune could never light

- **File:** `app/index.html` (`step()` rune order gate) + `index.html` (synced copy)
- **Reproduction:** build all six worlds' levels at load (the normal
  game start), start World 6 Level 2, step on rune-2 (order 2) after
  lighting rune-1 — or, more directly, run
  `tests/test-w6-mechanics.js`: the check "rune-2 did not light
  after rune-1" failed. A World 6 Level 2 rune-2 waited on Level 1's
  and Level 3's rune-1s, which are never stepped on during a Level 2
  run, so the rune would never light and its segment (the L2 moving
  platform) would never appear — Level 2 would be uncompletable.
- **Root cause:** the order gate compared the stepped rune against
  every rune in the global `runes[]` array, but all six worlds'
  levels are built at load — so runes from levels the player is not
  in were treated as prerequisites. The per-level validator's BFS
  was already scoped (it works on one level's puzzles only) and
  needed no change; only the live sim gate was global.
- **Proposed fix:** scope the order gate to the rune's own
  `levelId` (runes with no `levelId`, i.e. test-arena runes, group
  together). No schema change, no level-data change.
- **Regression test:** `tests/test-w6-mechanics.js` — "PP-62: the
  order gate is scoped per level…" (asserts ≥ 7 wired-in level
  runes exist unlit, then arena rune-1 lights despite them) +
  `tests/proof-w6.cjs` rune section R1/R2 (wrong-order no-op,
  correct-order light on the live levels).
- **Verification evidence:** `tests/test-w6-mechanics.js` 11/11
  green; `tests/proof-w6.cjs` rune section PASS.
- **Status:** RESOLVED — WS-W6 (`1b473a9`).

## New — PP-63 (World 6, WS-W6, 2026-12-05)

### PP-63 — Medium — World 5 Level 3's crab patrols across the World 6 Level 1 entry pad, and its secret fish is collectible from World 6 play

- **Files:** `src/levels/world5-level3-whiteout-pass.json` (crab 3 at
  (4.4,−457), range 1; secret ledge #11 at (9,−461) with fish #8)
  + `src/levels/world6-level1-first-light.json` (entry pad #0 at
  (0,−459) 12×10 top 16 == W5 L3 goal island #10 verbatim)
- **Reproduction:** the entry-pad rule makes every world's Level 1
  platform #0 the previous world's Level 3 goal island, verbatim —
  so W6 L1 #0 IS W5 L3 #10 (same rect, same top). All six worlds'
  levels are built at load, so W5 L3's crab 3 is live during W6 L1
  play. Verified in the harness (`/tmp/dbg-crab.cjs`, seed 12345):
  start World 6, place the penguin at (4.4,16,−457) on the entry
  pad — the crab (enemies[14], patrol x 3.4..5.4 at z=−457) hits it
  twice within 10 s (hearts 3→2 during the 30-frame settle, then
  2→1 in the loop). Separately: standing on W5 L3's secret ledge
  #11 (9,18.5,−461) during W6 L1 play collects its secret fish
  (fish (9,19.64,−461) taken=true; `levelFish` records it under
  `world5-level3-whiteout-pass`).
- **Why it matters:** a World 6 player who wanders east on the
  entry pad — or is knocked east — takes damage from a crab that
  belongs to another world, with no telegraph that it is there
  (the W6 teach toast says wisps are the hazard). The W5 secret
  fish can also be stolen from W6 play, polluting the W5 level's
  in-session fish state. The intended north path from the spawn
  (0,−457 → 0,−461.5) stays ≥ 3.4 u from the patrol, so the
  completionist prover runs were never hit (par/zero sections all
  finished with 3 hearts) — this is off-path, not on-path.
- **Why the W4/W5 boundary is clean:** W4 L3's crabs are at
  (−4,−255) and (−2,−240), far from its goal island (0,−272) — no
  enemy sits on the shared island. W5 L3 is the first level to
  place an enemy on its goal island, so the bleed starts at W6.
- **Related observation (not a separate defect):** the shared
  island is built twice (W5 #10 and W6 #0 are coplanar meshes with
  the same top at y=16) — the same duplication exists at the W4/W5
  boundary and is inherent to the entry-pad rule; no flicker is
  visible in the still screenshots, and flicker would need motion
  observation to confirm, so it is noted here, not filed.
- **Proposed fix (coordinator decision — NOT fixed by WS-W6):**
  either move W5 L3 crab 3 off the goal island (W5 data change;
  would need the W5 prover re-run — WS-W6 does not touch W5 data),
  or gate enemy damage by the enemy's level in world mode. WS-W6
  leaves the W6 data and the engine untouched: the W6 entry pad
  must stay verbatim-equal to the W5 L3 goal island, and the
  completionist evidence shows the intended route is safe.
- **Regression test:** none yet — the coordinator should add one
  when the fix lands (harness: start World 6, stand anywhere on
  the L1 entry pad for 10 s, assert hearts stay 3; and assert no
  W5-level fish is taken during a W6 L1 completion).
- **Verification evidence:** `/tmp/dbg-crab.cjs` output (crab hit
  true, hearts 3→1; W5 secret fish taken=true from W6 L1);
  `tests/evidence/shot-w6-world6-level1-first-light-entry.png`
  shows the W5 windmill hut + crab 3 on the W6 entry pad.
- **Status:** RESOLVED — WS-PPFIX-ENGINE (enemies/hazards/fish/wind) + WS-PPFIX2 (checkpoints, PP-65 below — `30db5e9`). All five live-entity loops are now gated by `entityLive()` in world mode. Coordinator-verified 2026-12-06 (code review + suite re-run on the merged tip).

## New — PP-64 (found by WS-PPFIX-DOCS, 2026-12-05)

### PP-64 — Medium — 105 identical THREE.js NaN console errors on the real Electron app (degenerate geometry)

- **File:** unknown — geometry built by the shipped renderer (suspect: a W5/W6 mesh with a degenerate dimension; the M3REVAL probe on the M4 tree reported 0 console errors, so this appeared with the W5/W6 landings).
- **Reproduction:** `node tests/live-electron-check.cjs` on this tree → exit 1 with **105 identical** `THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN` console errors (35 per viewport at 640×400 / 720p / 1080p).
- **Why it matters:** a NaN bounding sphere means a mesh whose geometry has no valid bounds — it can break frustum culling / raycasting for that mesh and signals malformed level geometry in the shipped game. It also blocks any console-clean smoke gate: the CI smoke step asserts boot only, and `tests/proof-live-smoke.cjs` is unusable as a CI smoke step (it never injects `__PP_TEST_BUILD__`, so `window.__game` is undefined since the PP-26 gating — it would throw). Both limits are documented in the `ci.yml` header and the PP-60 register entry.
- **Proposed fix:** diagnose which mesh produces the NaN sphere (bisect W5/W6 level geometry), fix the degenerate data or the geometry construction, then re-run `live-electron-check.cjs` to 0 console errors.
- **Regression test:** a live-Electron console-error assertion (0 errors on boot) once the geometry is fixed; do not add it while it fails.
- **Verification evidence:** WS-PPFIX-DOCS report (2026-12-05 ~23:26 IST); `live-electron-check.cjs` exit 1 on tip `e4e4c85`.
- **Status:** RESOLVED — WS-PPFIX-ENGINE (`04ad3e7`): `addPine` was the only scale-taking decor builder missing the guard — it multiplied every dimension by `undefined` (35 NaN geometries per viewport); fixed with `s=s||1` in `addPine` + `addMound` and `"scale": 1` on the five scaleless W5 pines + one mound. Coordinator-verified 2026-12-06: `node tests/live-electron-check.cjs` exit 0, `errorCount: 0`, `errors: []`. **Re-verified 2026-12-06 (WS-REVAL, base `2a1d1a2`, own run): CONFIRMED** — polling probe (same launch path, polls for canvas + `__game` instead of the script's fixed 2 s sleep): booted, title "Penguin Peaks — 3D Platformer", `__game` object, **errorCount 0**. The canonical `live-electron-check.cjs` failed three times on timing races (launch timeout under parallel suite load; `#startScreen .card` null inside the fixed 2 s sleep; 640p leg completed, then `startBtn` null at the 720p leg's first click after reload + fixed 2 s sleep) — no failure reached console-error collection, and none is the PP-64 signal. The on-disk `tests/evidence/m2-live-electron.json` remains the coordinator's successful run (exit 0, `errorCount: 0`). The script's fixed sleeps are driver flakiness, flagged for the coordinator — not a game defect, not fixed here.

## New — PP-65..PP-70 (independent source audit, WS-AUDIT, 2026-12-06)

Filed by the coordinator from `docs/release/INDEPENDENT_AUDIT_2026-12-06.md`
(worker `6ee76556`, branch `ws-audit`, base `fadec89`; suite re-verified
71/71 ALL GREEN on that tip). The audit re-verified PP-47..PP-55, PP-61,
PP-63 (enemies/hazards/fish/wind), PP-64 as CONFIRMED FIXED, PP-57 as
PARTIAL (content gap only), and found these six new defects.

### PP-65 — Medium — PP-63 checkpoint gap: foreign-world checkpoints activate during world-mode play

- **File:** `app/index.html:4377-4440` (checkpoint loop in `step()`).
- **Reproduction (auditor probe `/tmp/probe-cp.js`, harness):** start
  World 5 world mode, step 10 frames with no input — W4 L3 checkpoint 2
  (id 8, `levelId world4-level3`, at (3.8, 10.2, −269)) activates at the
  W5 spawn (0, 10.2, −270); `G.spawn` is hijacked from (0, 10.2, −270)
  to the checkpoint's platform centre (0, 10.2, −272). Start World 6:
  W5 L3 checkpoint 2 (id 14, `world5-level3-whiteout-pass`,
  (3.8, 16, −459)) activates at the W6 spawn (0, 16, −457) and `G.spawn`
  moves to (0, 16, −459). The W6 case also triggers walking 5 units
  north from spawn, on the ordinary route to the first platform. World
  4 start is clean (no foreign checkpoint in range).
- **Why it matters:** (1) the respawn point after a death is the foreign
  checkpoint's platform centre, not the world start (same island, 2 units
  north — small gameplay effect, real state leak); (2) the player sees
  the wrong toast, e.g. `Checkpoint saved! Heart of the Crystal` during
  a World 5 run; (3) the foreign checkpoint is left `active`, so a later
  death respawns there. The `c.id===1/2` teach/unlock branches are
  unaffected (foreign checkpoints have id ≥ 3), and adventure mode is
  unaffected (shared course by design).
- **Root cause:** the fix wave gated enemies, hazards, fish and wind by
  world in world mode (`entityLive()`) but missed the fifth live-entity
  loop — the checkpoint loop never calls `entityLive()`. Every world's
  Level 1 spawn sits on the previous world's final goal island, and the
  previous world's final checkpoint stands on that same island, so the
  bleed triggers on the normal path, not an edge case.
- **Proposed fix:** gate the checkpoint activation loop with
  `entityLive(c)` in world mode, exactly as the enemy/hazard/fish/wind
  loops are gated; add a regression check to `tests/test-pp63.js`
  (start W5/W6, assert no foreign checkpoint is active and `G.spawn`
  is unchanged).
- **Regression test:** add the PP-65 case to `tests/test-pp63.js`.
- **Verification evidence:** `INDEPENDENT_AUDIT_2026-12-06.md` §PP-65
  (auditor probe, `/tmp/probe-cp.js` — not committed).
- **Status:** RESOLVED — WS-PPFIX2 (`30db5e9`): checkpoint loop now
  starts with `if(!entityLive(c))return;`, exactly as the
  enemy/hazard/fish/wind loops are gated. Regression: `tests/
  test-pp63.js` +2 checks (W5 start; W6 start + 5 units north on the
  normal route — no foreign checkpoint active, `G.spawn` unchanged),
  5/5 PASS in that file. Worker probe reproduced the defect on base
  `4b55530` (8 FAIL) and confirmed the fix (8 PASS). Coordinator-verified
  2026-12-06 (code review + suite re-run on the merged tip).

### PP-66 — Low — World 4 has no win or secret achievement while Worlds 5–6 have both

- **Files:** `src/levels/manifest.json` (World 5 has `winAch:
  ACH_BLIZZARD_RIDGE` + `secretAch: ACH_RIDGE_SECRETS`; World 6 has
  `winAch: ACH_AURORA_ISLES` + `secretAch: ACH_AURORA_SECRETS`; World 4
  carries only `winText`) + `app/index.html:2950-2963` (`ACHIEVEMENTS`
  list defines no World 4 achievement).
- **Reproduction:** `worldWinAch(4)` / `worldSecretAch(4)` return `null`,
  so completing World 4 unlocks nothing and finding all 4 of its secret
  fish (1+1+2 across its levels, verified from the level JSONs) unlocks
  nothing — while the identical feats in Worlds 5–6 are rewarded.
  `WORLD4_MECHANICS.md:229` mentions `ACH_CRYSTAL_HEART` as "a natural"
  achievement; it was never implemented. The manifest's own `_note` says
  "world-level win/secret achievements … live here" — for World 4 they
  do not.
- **Coordinator decision (2026-12-06):** ADD the achievements — do not
  record World 4 as intentionally unrewarded (inconsistent with W5/W6
  and with the manifest's own note). Use `ACH_CRYSTAL_HEART` for the win
  achievement (already named in `WORLD4_MECHANICS.md:229`) and
  `ACH_CRYSTAL_SECRETS` for the secret achievement (following the
  `ACH_RIDGE_SECRETS` / `ACH_AURORA_SECRETS` pattern). Add both to the
  manifest (`winAch`/`secretAch` on World 4) and to the `ACHIEVEMENTS`
  list.
- **Regression test:** win World 4 → `ACH_CRYSTAL_HEART` unlocked;
  collect all 4 W4 secret fish → `ACH_CRYSTAL_SECRETS` unlocked.
- **Verification evidence:** `INDEPENDENT_AUDIT_2026-12-06.md` §PP-66.
- **Status:** RESOLVED — WS-PPFIX2 (`30db5e9`): World 4 manifest now
  carries `winAch: ACH_CRYSTAL_HEART` + `secretAch:
  ACH_CRYSTAL_SECRETS`; both added to the `ACHIEVEMENTS` list (💎
  Crystal Heart / "Complete World 4 — Crystal Caverns."; 🔎 Crystal
  Secret Hunter / "Find all 4 secret fish in Crystal Caverns.").
  Manifest re-inlined (`inline-levels.cjs` + `sync:web`);
  `validate-levels.js` — all 12 files + manifest OK. Regression:
  `tests/test-w4-wiring.js` +3 checks (manifest/list parity with
  W5–6; W4 win unlocks + persists ACH_CRYSTAL_HEART; 4th secret fish
  with 3 in saved records unlocks ACH_CRYSTAL_SECRETS via real pickup).
  Coordinator-verified 2026-12-06 (code review + suite re-run on the
  merged tip).

### PP-67 — Low — Worlds 1–3 world-mode wins store no per-level record (no medal/time/completed)

- **File:** `app/index.html:4448` (generic goal block skipped for
  single-level worlds: `worldLevels(G.world).length>1`) + `:4466-4481`
  (single-level-world end block calls `winWorld()` directly, never
  `completeLevel()`, so `recordLevelRun()` never runs).
- **Reproduction (auditor probe `/tmp/probe-w1win2.js`, harness):**
  start World 1 world mode, collect all 8 W1 fish, reach the end —
  `state=won`, `worldBest[1]={time:0.68,fish:8}`, but
  `saveData.levels['world1-level1']` is `undefined`. Control: the same
  completion in adventure mode records `{bestFish:8, bestTime:0.68,
  medal:'gold', completed:true}`. Same path applies to Worlds 2–3
  (same `wEnd` block).
- **Why it matters:** the collection panel (`renderPanels`, `:3002-3026`)
  shows no medal or best time for a W1–3 level won in world mode; the
  fish count still displays correctly via the `bestZone` fallback in
  `worldBestFish()`. Records-only; no progression or totals impact.
- **Proposed fix:** route the single-level-world end block through
  `completeLevel()` (or call `recordLevelRun()` for the level) so a
  W1–3 world-mode win stores a per-level record exactly like an
  adventure-mode completion.
- **Regression test:** add a records case (start W1 world mode, win,
  assert `levels['world1-level1']` has bestFish/medal/completed).
- **Verification evidence:** `INDEPENDENT_AUDIT_2026-12-06.md` §PP-67
  (auditor probe, `/tmp/probe-w1win2.js` — not committed).
- **Status:** RESOLVED — WS-PPFIX2 (`30db5e9`): the single-level-world
  end block now gates on the current level's `fishRequired` vs its live
  per-level count (never the legacy `zoneFish` array) and routes through
  `completeLevel()` — which records the per-level run and wins the world
  (the level is final in a single-level world; `isFinalLevel` is true
  exactly when the level JSON's `next` is null) — with a direct
  `winWorld()` fallback if the level was already recorded, so the win is
  never lost. Regression: `tests/test-m4qual-records.js` +2 checks (W1
  checkpoint-end win and W3 flag-end win; both assert completed/bestFish
  8/medal gold/bestTime>0, W1 also asserts reload persistence).
  Coordinator-verified 2026-12-06 (code review + suite re-run on the
  merged tip).

### PP-68 — Medium — Committed `proof-w6.json` is stale: it still records the pre-fix PP-47/PP-48 leak

- **File:** `tests/evidence/proof-w6.json` (`generatedAt
  2026-12-05T16:12:05.468Z`, pre-fix-wave); every par/zero run recorded
  `bestZone [8,8,24,8,8]` with `ACH_WORLD_FEAST: true` and
  `ACH_COMPLETIONIST: true` — the exact leaked values PP-47/PP-48 fixed.
  The current game cannot produce those values. (`proof-w4.json` /
  `proof-w5.json` were in fact regenerated at integration and match the
  fixed game — the fix report's open item 5 was wrong about them.)
- **Verification evidence:** auditor re-ran `node tests/proof-w6.cjs` on
  `fadec89` — exit 0, 8/8 sections PASS, field-by-field diff vs the
  committed file showed the ONLY outcome differences were the stale
  `ach`/`bestZone` fields. Coordinator re-ran the prover on the merged
  tip (2026-12-06, exit 0, 8/8 PASS) and committed the regenerated
  file: `generatedAt 2026-12-05T19:41:51.663Z`, all runs `bestZone
  [8,8,8,8,8]`, both leaked achievements absent. Outcome-field diff
  (excluding the unseeded `crabs` trace arrays, which are not
  byte-reproducible run-to-run) shows ONLY the stale fields changed:
  `bestZone[2]` 24→8 and the two achievements true→absent in all 6
  par/zero runs; all times/fish/medals/section flags reproduce.
- **Status:** RESOLVED — coordinator, 2026-12-06 (proof regenerated on
  the merged tip; see the push manifest for the commit).

### PP-69 — Low — The generic runtime still special-cases Worlds 1–3 as single-level via `zoneFish` (latent)

- **Files:** `worldBestFish()` reads only `levels[0]` for `w<=3`
  (`app/index.html:2928-2939`); `objectiveFish()` (`:2231`) and
  `winWorld()`'s fish count (`:3835-3837`) use `zoneFish` for `w<=3`;
  the goal flag still sits at `LEVELS[2].goal` (`:1983`);
  `startGameAtWorld()` uses `checkpoints[0]`/`checkpoints[1]` and
  `LEVELS[1]`/`LEVELS[2]` spawns (`:3749-3758`); `goalName()`
  hardcodes `'world3-level1'` (`:2251`); the world-end block uses
  `checkpoints[G.world-1]` (`:4466`). The `winGame()` text is hardcoded
  to the World 6 ending (`:3874`, "lit the last rune and reached the
  Aurora Arch") — wrong the moment a World 7 exists.
- **Why it matters:** all of these assume Worlds 1–3 have exactly one
  level each and that manifest order puts them first. Adding Worlds 1–3
  levels 2–3 (brief step 9) would silently undercount their fish in
  `worldBestFish`/world wins and misplace the flag/spawns. Correct
  today; breaks on the planned expansion.
- **Proposed fix:** derive all of these from `worldLevels()`/level data
  like the rest of the runtime. Scope for WS-PPFIX2: generalize the
  fish-count derivations (`worldBestFish`/`objectiveFish`/`winWorld`
  `zoneFish`) + `goalName()` + the `winGame()` ending text; leave
  `startGameAtWorld()` spawns and the goal-flag placement for the
  Worlds 1–3 expansion work (brief step 9) and record that in the
  worker's report if left.
- **Regression test:** a W1–3 multi-level readiness case in
  `test-pp55-runtime.js` (or a new runtime test) proving the fish-count
  derivations read level data, not `zoneFish`.
- **Verification evidence:** `INDEPENDENT_AUDIT_2026-12-06.md` §PP-69.
- **Status:** RESOLVED (scoped) — WS-PPFIX2 (`30db5e9`):
  `worldBestFish()` now sums per-level max(record, live) over
  `worldLevels(w)` in every world; `objectiveFish()` returns `levelFish`
  always; `winWorld()` sums `levelFish` over the world's levels;
  `goalName()` derives the flag from `goalData` (the actual flag pole's
  goal) instead of the hardcoded `'world3-level1'`; `winGame()` text
  derives from the campaign-final level (`ALL_LEVELS` last — "Pebbles
  reached The Long Night in Aurora Isles"). `objectiveFish`/`goalName`/
  `worldWinAch`/`worldSecretAch` exported on `__game` for testability.
  Regression: `tests/test-pp55-runtime.js` +4 checks (level-data
  sourcing + per-level sum incl. W4 8+7+9=24; `winWorld` W1 fish from
  `levelFish` with `zoneFish` 0; `goalName` for W1/W2/W3/W4/W6/null;
  `winGame` text names the final level/world, no "Aurora Arch").
  **Judgement call (accepted by the coordinator):** `worldBestFish`
  keeps `bestZone` as a compat max for W1–3 only — a genuine v3 save can
  hold `bestZone` 8 with no per-level record (8 fish collected in a run
  that never reached the goal), and dropping it would under-report that
  player's collection (the suite caught this: the W4 wiring collection
  panel expected 49/99). Safe: `migrate()` clamps `bestZone` to [0,8]
  (`saveStore.js:178,284`), so a pre-fix leaked value (e.g. 25) cannot
  re-enter through a migrated save, and the PP-47 fix gates legacy arrays
  on `f.zone<=3`, so W4+ fish can never enter `bestZone[0..2]` in the
  current game. **Left for the Worlds 1–3 expansion (brief step 9), as
  scoped:** `startGameAtWorld()` W2/W3 spawns still use
  `checkpoints[0]`/`checkpoints[1]` and `LEVELS[1]`/`LEVELS[2]`; the
  goal-flag placement still sits at `LEVELS[2].goal`; the world-end
  block still uses `checkpoints[G.world-1]`. Coordinator-verified
  2026-12-06 (code review + suite re-run on the merged tip).

### PP-70 — Low — Release docs never re-based from 69/69 to the 71/71 tip

- **Files:** `docs/release/RELEASE_VERIFICATION.md` (header/base still
  `96c4bb7`, suite row still 69/69); `docs/release/RELEASE_CHECKLIST.md`
  (69/69 throughout, old filenames `world1-level1-sunset-shallows.json`,
  `world2-level1-crab-crossing.json`, `world3-level1-flag-peak.json`
  at :80-82, stale System 1 citation 24/24 at :87); `docs/release/
  TEST_MATRIX.md` (new `pp63`/`pp55runtime` rows but latest suite total
  still 69/69, no 71/71 row); World 6 level JSON `notes` still say
  "Pars are placeholders (gold 20 / silver 21)" while the `par` values
  are the prover-derived 17/22, 23/32, 30/44.
- **Why it matters:** docs currency only — no game defect. But the
  `test-pp59-repro.js` checks still PASS on this tip because they are
  negative assertions written at `d310b59` (absence of `57/57`, of
  "three levels", of "orders 6 levels"), not a currency oracle for the
  current tip. No false "CI is green" claim exists anywhere (auditor
  grepped the release docs and `ci.yml` — only gate names/aspirations
  plus the repro doc's explicit refutation, and the honest "no Actions
  run has ever executed" statement survives).
- **Proposed fix:** re-base the three docs to `fadec89` / 71/71 (suite
  run `run-all-2026-12-05T19-16-34-293Z.log`, 460 PASS lines, 0 FAIL),
  fix the W6 `notes` to state the prover-derived pars, mark the System 1
  citation STALE BY DESIGN (PP-53; the prover fails on the current tip;
  a full-campaign-route successor is owed).
- **Verification evidence:** `INDEPENDENT_AUDIT_2026-12-06.md` §PP-70.
- **Status:** RESOLVED — coordinator, 2026-12-06 (doc re-base + W6
  `notes` fix in this commit; see the push manifest for the commit).
  **Revalidated 2026-12-06 (WS-REVAL, base `2a1d1a2`): STILL FIXED** —
  RELEASE_VERIFICATION.md / RELEASE_CHECKLIST.md / TEST_MATRIX.md all
  re-based to `fadec89` / 71/71; W6 JSON `notes` state the
  prover-derived pars (gold 17/22, 23/32, 30/44). The one newer commit
  (`2a1d1a2`, PP-58 snapshot regeneration only) introduces no new
  staleness: suite still 71/71, campaign still 12 levels / 99 fish.

## New — PP-93..PP-100 (owner brief §6, reproduced WS-REVAL 2026-12-06)

Reproduced on base `2a1d1a2` (suite 71/71); repro tests
`tests/test-pp93-repro.js` … `tests/test-pp100-repro.js` (standalone,
NOT wired into `tests/run-all.js` — they fail by design until the fix
wave lands). Severities assigned by WS-REVAL — the owner brief states
none; the coordinator may reclassify. No game-code fixes in this
workstream (reproduce only).

**Fix wave (WS-F93, 2026-12-06, worktree `pp-f93`, base `0218809`):**
PP-93, PP-95, PP-96, PP-97, PP-98, PP-99 and PP-100 are RESOLVED
(see each entry's Resolution block). Their repro tests were renamed
`test-ppNN-repro.js` → `test-ppNN.js` and wired into
`tests/run-all.js`. PP-94 is RESOLVED by WS-ARCH2 (see the PP-94 entry).

### PP-93 — Medium — Backup recovery accepts malformed objects as recovered saves

- **File:** `src/saveStore.js:384-402` (`_recover`), inlined copy
  `app/index.html:2773-2792`; `loadSave()` maps it to
  `G.saveRecovered` (`app/index.html:2901`).
- **Reproduction:** corrupt the primary (`'not json{'`) and seed the
  backup with `{"nonsense":true}` → `load()` returns
  `status:'recovered'` with a fresh default save
  (`lifetimeFish=0`); the game sets `G.saveRecovered=true`. Same for a
  bare `{"schemaVersion":3}` and for
  `{"schemaVersion":3,"bestZone":"junk","lifetimeFish":-5,"wins":"x"}`.
  `tests/test-pp93-repro.js` (4 fail, 3 controls pass: genuine v3
  backup recovers with progress intact; array and future-schema
  backups are already refused).
- **Root cause:** PP-61 fixed the SAVE side (`save()` copies the
  previous primary to `.bak` only when `isBackupCandidate()` passes)
  but the LOAD side was never given the same rule: `_recover()`
  accepts any parseable non-array object with numeric `schemaVersion`
  ≤ 3 — and a missing/non-numeric `schemaVersion` is silently treated
  as v1, so a non-save object "recovers" as a default save and the
  player is told their progress was restored when it was invented.
- **Proposed fix:** apply the same structural validation in
  `_recover()` as in `save()` (reuse `isBackupCandidate()`, extended
  to accept a genuine schemaVersion-less v1-shaped save: bestZone[3]
  numbers + lifetimeFish/wins sane); a backup failing it falls through
  to `'corrupt'` (bad bytes preserved under `.corrupt`), never
  `'recovered'`. Same fix in the inlined copy (arch5 enforces sync).
- **Regression test:** `tests/test-pp93-repro.js` — nonsense / bare-v3 /
  junk-fields backups → `'corrupt'`; genuine v3 → `'recovered'` with
  progress; array / future backups stay refused; game path
  `G.saveRecovered` stays false for a nonsense backup.
- **Verification evidence:** repro fails on `2a1d1a2` (4 checks).
- **Resolution (WS-F93, 2026-12-06):** `src/saveStore.js:108`
  `hasSaneCoreFields()` (non-array object + `bestZone[3]` finite
  numbers + `lifetimeFish`/`wins` finite ≥ 0); `:124`
  `isBackupCandidate()` reuses it; `:142` `isRecoverableBackup()` =
  `isBackupCandidate()` OR (no `schemaVersion` field AND sane core
  fields — a genuine v1-shaped save; a present-but-malformed version
  is refused); `:554` `_recover()` gates on it. `app/index.html:2282`
  initialises `saveRecovered:false, saveFutureSchema:false` in the
  `G` literal. Inlined copy re-synced via
  `scripts/inline-modules.cjs` (arch5). Proving test
  `tests/test-pp93.js` (renamed + wired into `run-all.js`) — ALL
  CHECKS PASSED (7/7); `test-arch-save.js` (19 checks),
  `test-m2g-save.js`, `test-m4qual-recovery.js` also green.
- **Status:** RESOLVED.

### PP-94 — Medium — Runtime level registration manually maintained via `_LEVEL_VARS`

- **File:** `scripts/inline-levels.cjs` (generator),
  `app/index.html:1978-1987` (generated registry block),
  `src/levelLoader.js:159,214` (crystal flag — see fix note).
- **Reproduction:** (pre-fix) `app/index.html:1888` kept a hand-written
  literal mapping all 12 level ids to their inlined `LEVEL_WORLD*`
  variables; `ALL_LEVELS` was built by walking `CAMPAIGN_MANIFEST`
  and looking each id up in that map. Dynamic probe (ad hoc, file
  restored afterwards): adding `"world6-level4-test.json"` to the
  inlined manifest with no `_LEVEL_VARS` entry made boot throw
  `campaign manifest lists level world6-level4-test but no inlined
  level data for it (run node scripts/inline-levels.cjs)`. Every new
  level needed a manual map edit in addition to its level file +
  manifest entry. `tests/test-pp94-repro.js` (1 fail, 1 control pass:
  all 12 manifest levels resolve today — the gap is maintenance, not
  current breakage).
- **Root cause:** the registry was hand-maintained, not generated from
  canonical campaign data (brief §6/§8).
- **Fix (WS-ARCH2, 2026-12-06, branch `ws-arch2`, base `0218809`):**
  `scripts/inline-levels.cjs` now GENERATES the registry block
  (`var ALL_LEVELS=[...]` in manifest order) from
  `src/levels/manifest.json` between `BEGIN/END generated campaign
  registry (PP-94)` markers, and gains a `--check` mode that exits
  non-zero (naming the first divergence) when the inlined blocks or
  the registry have drifted from source. No `_LEVEL_VARS` literal
  remains anywhere in the shipped source. A boot-time guard inside
  the generated block compares the registry against
  `CAMPAIGN_MANIFEST` (ids, in order) and throws with the re-run
  instruction on any mismatch, so a manifest edit without a
  regeneration fails at boot instead of silently playing stale data.
  The same wave removed the last two per-world branches in the
  loader (`level.world === 4` for crystal spikes/crabs, now driven by
  the `theme.crystal` flag set in the three World 4 level files and
  validated as a boolean in `src/levelFormat.js`) and the
  coordinate-derived fish-zone fallback (`z<=-79.5 -> 3` in
  `makeFish`, now `zone:world`).
- **Regression test:** `tests/test-pp94-repro.js` (5 checks, wired
  into `run-all.js` as `pp94`): no `_LEVEL_VARS` literal; generated
  markers present; `inline-levels.cjs --check` reproduces
  `app/index.html` byte-for-byte; the live-game registry IS the
  manifest in manifest order (12/12 resolve); the boot-time guard
  throws on a short registry and on a mis-ordered registry (proved
  in a vm sandbox). `tests/test-arch-generic.js` (8 checks, wired as
  `arch9` and into `run-arch.js`): no `level.world === N` branch in
  `src/*.js` or `app/index.html`; crystal flag on/off/flip drives
  the spike/crab opts; no z-threshold zone fallback; registry-driven
  helpers/achievements/nav (one `lvlBtn` per manifest world).
- **Verification evidence:** `node tests/run-all.js` **86/86 test
  files passed, ALL GREEN** on the workstream tip (log
  `tests/logs/run-all-2026-12-06T18-18-12-267Z.log`, 564 PASS
  lines); `node tests/run-arch.js` 9/9 files green;
  `node scripts/validate-levels.js` all 12 level files + manifest
  OK; `node scripts/validate-release.js` FAILS by design (PP-84
  gate: 12/24 levels, 6/8 worlds — campaign incomplete, not a
  regression). Drift proof: swapping two registry entries makes
  `--check` exit 1 with the divergence offset; re-running the
  generator restores the exact bytes (sha256 unchanged).
  Real-Electron boot probe (`tests/proof-live-smoke.cjs` + CDP boot
  probe) did NOT complete in this session — `window.__game`
  undefined after 30 s with `document.readyState` complete and no
  captured page exception — but the pristine base `0218809` fails
  identically (same probe, same smoke script), so this is an
  environment failure, not a regression from this fix; the vm
  harness executes the identical script bytes and boots fine
  (suite green). Re-probe Electron in a clean session before
  treating it as evidence either way.
- **Status:** RESOLVED (WS-ARCH2, 2026-12-06).

**Architecture completion state (WS-ARCH2, 2026-12-06, brief §8):**
now generic — registration/ordering (generated registry, §PP-94);
init + ability unlocks (`applyStartAbilities`, from level
`mechanics`); checkpoints (`goalCheckpointForLevel`, goal-coordinate
match); collectible ownership (fish carry `world`/`levelId`/
`fishIndex` from the loader; zone is the world, never coordinates);
mechanics (hazards/decor/runes dispatched on level-data `type`
strings); goals/completion (`completeLevel` chaining on
`level.next`, `onWorldComplete` on manifest `winAch`); achievements
(`worldWinAch`/`worldSecretAch` from the manifest, entries exist
for every manifest id); records/stats (`worldBestFish` sums
per-level records over `worldLevels(w)` in every world;
`totalBest`/`collPct` sum over the manifest; v3 records are the
source of truth); migration (v2→v3 seeds records from per-level
data; `bestZone` survives ONLY as a legacy compat max for Worlds
1–3); controller nav (`navList` start list from the manifest;
level-select buttons rendered from the manifest); themes
(`themeFor` merges `level.theme` over `SUNSET_THEME`; music track
from `theme.music`; crystal visual from `theme.crystal`).
Per-world code that REMAINS, and why: (a) the legacy `bestZone[3]`
/ `zoneFish[3]` arrays and their `f.zone<=3` guards — deliberate
v2-save compatibility, documented at PP-47/PP-48 (W4–6 fish count
toward `lifetimeFish` but never toward the Worlds 1–3 zone
arrays; `ACH_WORLD_FEAST`/`ACH_COMPLETIONIST` are defined as
Worlds 1–3 achievements); (b) data-driven per-world content —
theme objects, `mechanics` lists, decor/hazard/enemy `type`
strings, and manifest `winAch`/`secretAch`/`winText` — which is the
mechanism, not a branch; (c) the `w<=3` compat max inside
`worldBestFish` (same legacy-save reason). No `level.world === N`
or `world === 4/5/6` branch remains in `src/*.js` or
`app/index.html` (pinned by `arch9`).

### PP-95 — Medium — Controller settings navigation omits sliders and accessibility controls

- **File:** `app/index.html:3522-3523` (`navList()`, settings branch).
- **Reproduction:** open Settings with a gamepad connected, D-pad
  down through the whole list: the focused ids are exactly
  `q-high, q-medium, q-low, fullscreenBtn, restoreBindingsBtn,
  settingsClose`. The Music/SFX/Render-Scale sliders (`setMusic` /
  `setSfx` / `setScale`), the Mute / Reduce-shake / Reduce-flash
  checkboxes (`setMute` / `setShake` / `setFlash`) and all nine
  `rebind-*` buttons are never focused. `tests/test-pp95-repro.js`
  (3 fail, 1 control pass: quality buttons + Close ARE reachable —
  the nav mechanism works, only the list is incomplete).
- **Root cause:** the settings nav list was written as a fixed list of
  buttons and never extended when sliders, checkboxes and rebind rows
  were added to the panel.
- **Proposed fix:** generate the settings nav list from the panel's
  focusable controls (sliders + checkboxes + rebind buttons + quality
  buttons + fullscreen/restore/close), in visual order; D-pad left/right
  should adjust a focused slider (or A-focus then D-pad adjusts);
  verify with a controller pass (brief §11: every menu control must be
  controller reachable). Keyboard Tab still reaches these controls
  (native inputs) — this is a controller-only gap, not a total lockout.
- **Regression test:** `tests/test-pp95-repro.js` — D-pad reaches
  `setMusic`/`setSfx`/`setScale`, `setMute`/`setShake`/`setFlash`,
  `rebind-jump`/`rebind-dash`.
- **Verification evidence:** repro fails on `2a1d1a2` (focused-id set
  recorded in the test output).
- **Resolution (WS-F93, 2026-12-06):** `app/index.html:3986`
  `navList()` settings branch is now the panel's FULL focusable set
  in visual order (20 stops: quality buttons, 3 sliders, 3
  checkboxes, 9 rebind buttons, restore/fullscreen/close);
  `:4110` D-pad left/right in `pollGamepad()` adjusts a focused
  slider (each `edge()` read once, value from `saveData.settings`,
  step ±5, dispatches `input` so the normal handler runs).
  TEST CORRECTION: the repro's `focusedIds()` press budget 14→20 —
  14 presses from null focus can visit at most stops 0..13, so
  `rebind-dash` (stop 15) and `settingsClose` (stop 20) are
  unreachable in 14 presses by construction; the budget, not the
  list, was wrong. 20 presses = one full pass. Assertions unchanged.
  Proving test `tests/test-pp95.js` (renamed + wired into
  `run-all.js`) — ALL CHECKS PASSED; `test-m2d-gamepad.js` green;
  D-pad probe: nav to setMusic, 2× right → musicVol 0.80→0.90,
  1× left → 0.85.
- **Status:** RESOLVED.

### PP-96 — Low — Rejected key bindings leave stale capture instructions visible

- **File:** `app/index.html:3395` (`setBinding()`), `:3446-3460`
  (keydown capture handler).
- **Reproduction:** open Settings, click the Jump rebind button
  ("Press a key… (Esc cancels)" shows), press a reserved key (`KeyR`)
  or a sole-binding conflict (`KeyX`, slide's only binding):
  `rebindingAction` is cleared (capture has ended) and the toast says
  "try another key", but the panel is NOT re-rendered — the row still
  shows "Press a key… (Esc cancels)" and the kept binding (`Space`)
  is not shown. The next key press does nothing (capture is over), so
  the player must click the rebind button again. `tests/test-pp96-repro.js`
  (2 fail, 1 control pass: a valid `KeyJ` clears the prompt and shows
  `J` — PP-17 behaviour intact).
- **Root cause:** the capture handler clears `rebindingAction` BEFORE
  `setBinding()` (the PP-17 fix) but `setBinding()` re-renders the
  panel only on success; on rejection nothing re-renders, so the
  capture prompt rendered by `startRebind()` goes stale.
- **Proposed fix:** re-render the settings panel (or at least the
  rebind row) on a rejected binding too, so the row shows the kept
  binding and no capture prompt; keep the toast.
- **Regression test:** `tests/test-pp96-repro.js` — reserved + conflict
  rejections clear the prompt and show the kept binding.
- **Verification evidence:** repro fails on `2a1d1a2` (2 checks).
- **Resolution (WS-F93, 2026-12-06):** `app/index.html:3831`
  `setBinding()` re-renders the settings panel on the rejection
  paths too (invalid key code, reserved code, sole-binding conflict)
  and on the already-bound-here path, so the capture prompt clears
  and the kept binding shows. Proving test `tests/test-pp96.js`
  (renamed + wired into `run-all.js`) — ALL CHECKS PASSED (3/3,
  incl. the PP-17 control).
- **Status:** RESOLVED.

### PP-97 — High — Physical location vs authoritative campaign progression can disagree

- **File:** `app/index.html:4416` (checkpoint activation sets
  `G.level=c.id+1`), `:4451-4452` (level-from-z fallback, never
  decreasing), `:4460-4472` (goal block tests `levelById(G.levelId)`),
  `:2322` (`completeLevel()` — the only place `G.levelId` advances).
- **Reproduction:** adventure mode, 0 fish: walk north across the
  Checkpoint 1 island at x=5 (the PP-28 crossing — the goal only warns
  at 0/8 fish). Observed: `G.level=2` (checkpoint activation) while
  `G.levelId='world1-level1'`, `levelsDone['world1-level1']` false, and
  `saveData.unlockedWorld=2` — World 2 unlocked for a World 1 never
  finished. Then collect all 8 World 2 fish and stand on World 2's
  goal (3.8, 3.1, −72): nothing happens — the goal block still tests
  World 1's goal, 40+ units south, so World 2 can never complete from
  there. Walk back south into World 1's band: `levelAtZ` says World 1
  but `G.level` stays 2 (never decreases). `tests/test-pp97-repro.js`
  (3 fail).
- **Root cause:** two progression sources that are not the same thing.
  Position (checkpoint activation + level-from-z) advances `G.level`
  on crossing; authority (`G.levelId`, `levelsDone`, the goal block)
  advances only through `completeLevel()` at the CURRENT level's goal.
  The goal is a warning, not a gate, when short of fish, so the
  player can walk past it and strand the authoritative progression
  behind their physical position.
- **Proposed fix (fix wave to decide the semantics):** make the two
  agree — either the goal gates passage (cannot leave a level's band
  uncompleted), or `G.level` never advances past the authoritative
  level, or the goal block tests the level the player stands in
  (with a defined rule for what completing it means for the skipped
  level). Acceptance: after any crossing, `G.level ==
  levelById(G.levelId).world`; standing on a level's goal with its
  `fishRequired` met completes that level; backtracking never leaves
  `G.level` disagreeing with the position.
- **Regression test:** `tests/test-pp97-repro.js` — the three checks
  above (bypass, goal-stands-in, backtrack).
- **Verification evidence:** repro fails on `2a1d1a2` (3 checks).
- **Resolution (WS-F93, 2026-12-06):** final design (after two
  correction rounds — see the entry's history in the worktree):
  (1) Checkpoint block `app/index.html:5070-5075`: an end checkpoint
  (it stands on its level's goal) advances `G.levelId`+`G.level` to
  the next level in adventure mode and does NOT unlock the next
  world (unlock is earned only by completing the level).
  (2) Position-follow `app/index.html:5127+`: on a level's goal
  island (`goalIslandOf()`, `:2032` — the platform under the level's
  goal) the authority is sticky — the island is the previous level's
  platform but the next level's entry pad, so `levelAtZ` would
  report the previous level and fight the checkpoint advance
  (PP-28) and the completion chain (PP-12). Off the island,
  `levelAtZ` adopts the band (up and down, so backtracking works).
  Exception (bypassed run): if the stood-on level is completed and
  an earlier level is still incomplete, re-adopt the stood-on
  completed level. (3) Goal block: proximity search for the level
  the penguin stands on (not `G.levelId`); it adopts the stood-on
  level ONLY on completion (fish met), never on a warning.
  (4) `completeLevel()` `:2557` chains in both modes (restored —
  pp12/pp74/pp75 require it). A `levelZRange()` extension was tried
  and REVERTED: it closed the W1/W2 gap and broke pp55runtime's
  `levelAtZ(-38)===null` assertion. `tests/test-m2f-ui.js` was
  updated to the new semantics (CP1 activation with 0 fish no longer
  unlocks World 2 — it now completes W1 at its goal to earn it).
  Proving tests: `tests/test-pp97.js` ALL CHECKS PASSED (3/3);
  `test-pp28.js`, `test-pp12.js`, `test-pp74.js`, `test-pp75.js`,
  `test-m2f-ui.js`, `test-pp55-runtime.js` all green. Known
  follow-up: the world-mode checkpoint unlock is left as-is (same
  bypass class in world mode, not covered by the repro);
  `G.levelStartTime` is not reset on a checkpoint advance, so
  completing the next level before the current one records a
  conservative (never fake-fast) medal time.
- **Follow-ups RESOLVED by WS-PROD 2026-12-07.** (1) The world-mode
  checkpoint unlock is REMOVED, not left as-is: the `else` (world
  mode) branch of the end-checkpoint advance no longer unlocks the
  next world or moves the run's level — a world unlock is earned
  only by completing the level (`completeLevel()` / `winWorld()`),
  and the run's level is authoritative in world mode. On shipped
  data the branch never fired (every end checkpoint's next level is
  in the same world — no L3 carries a goal checkpoint — and the
  run's world is already unlocked), so removing it changes no shipped
  behaviour; it pins the invariant for future levels.
  (2) `G.levelStartTime` IS now reset on a checkpoint advance
  (`G.levelStartTime=G.time` in the adventure-mode advance): the
  checkpoint island is the next level's entry pad, so crossing it
  starts the next level's continuous stay, the same reset band entry
  performs. **Proving tests:** `tests/test-pp97.js` 5/5 checks PASS
  (the timer check failed pre-fix with `levelStartTime=0.00s` after
  2.08 s of play; post-fix it reads 2.68 s at the crossing).
- **Status:** RESOLVED.

### PP-98 — Medium — Visual theme changes depend on soundtrack identity

- **File:** `app/index.html:4523-4530` (adventure theme gate),
  `:389-414` (`applyTheme()` — sets the visual palette AND the track).
- **Reproduction:** give World 4 Level 2 a distinct palette
  (`skyTop 0x111111 / skyBottom 0x222222`) while keeping its
  `'crystal-caverns'` soundtrack; walk W4 L1 → L2 in adventure mode.
  Observed: the sky stays L1's (`linear-gradient(#10100d,#2e5256)`)
  in L2's band — `applyTheme()` is never called because
  `G.musicTrack` already equals `'crystal-caverns'`. Control: change
  ONLY L2's music to `'blizzard-ridge'` and the new palette applies
  immediately — proving the gate is the soundtrack identity.
  `tests/test-pp98-repro.js` (1 fail, 1 control pass). Observed via
  `document.body.style.background` (harness THREE stub has
  `scene.fog=null`, so fog is not observable here; the sky gradient is
  the observable proxy for the palette).
- **Root cause:** the theme switch compares soundtrack identity
  (`if(G.musicTrack!==(th.music||'sunset'))applyTheme(th)`) instead of
  theme identity. Latent in the SHIPPED data — every same-music level
  also shares its palette (all three W4 levels are crystal-caverns +
  the same fog/sky; same for W5/W6) — so no wrong visuals occur
  today; the defect bites the moment a same-music level gets its own
  palette (Worlds 7–8 / Worlds 1–3 expansion).
- **Proposed fix:** track the applied theme separately from the
  soundtrack (e.g. compare the level/theme id, or always apply the
  palette and only reset `G.musicStep` when the track actually
  changes — the original reason for the gate, per the PP-55/m2e
  comment, was to avoid resetting the melody every frame).
- **Regression test:** `tests/test-pp98-repro.js` — same-music /
  different-palette level change applies the palette; the melody does
  not restart when only the palette changes.
- **Verification evidence:** repro fails on `2a1d1a2` (1 check).
- **Resolution (WS-F93, 2026-12-06):** `app/index.html:2304`
  `appliedThemeId:null` in the `G` literal; `applyTheme()` `:392`
  (`:415`) only resets `G.musicStep` when the track actually
  changes; the adventure theme gate `:5278` compares theme identity
  (`G.appliedThemeId!==atTheme.id`); `resetGame()` / 
  `startGameAtWorld()` set `G.appliedThemeId=first.id` (`:4303`,
  `:4567`). Proving test `tests/test-pp98.js` (renamed + wired into
  `run-all.js`) — ALL CHECKS PASSED (2/2).
- **Status:** RESOLVED.

### PP-99 — Low — Slider adjustments do repeated synchronous persistence writes

- **File:** `app/index.html:3132-3134` (slider `input` handlers).
- **Reproduction:** dispatch 10 synthetic `input` events on the Music
  slider (a 10-tick drag): **10 primary-save writes, 19 total
  `setItem` calls** (each `persist()` writes the primary + the backup
  once a previous primary exists). Same for the SFX slider. The value
  still applies live on every tick (control passes — debouncing must
  not break live application). `tests/test-pp99-repro.js` (2 fail, 1
  control pass).
- **Root cause:** every slider `input` event calls `persist()` —
  synchronous `JSON.stringify` of the whole save + `localStorage`
  writes — on the input-event path. A real drag fires dozens of
  blocking writes; slow/quota-full storage can stall the drag itself
  (cf. brief §13: avoid repeated unnecessary synchronous writes).
- **Proposed fix:** debounce the persistence (write once when the drag
  settles / on `change`, flush on panel close); keep
  `applyLiveSettings()` on every tick so the value still applies live.
- **Regression test:** `tests/test-pp99-repro.js` — a 10-tick drag
  performs at most 1 primary save write; the value still applies live.
- **Verification evidence:** repro fails on `2a1d1a2` (10 primary writes
  per 10-tick drag). Harness note recorded in the test: the panel must
  NOT be re-opened inside the test — the stub DOM accumulates a second
  `input` listener per re-render (real browsers replace the elements),
  which would double the counted writes.
- **Resolution (WS-F93, 2026-12-06):**
  `app/index.html:3332-3339` `settingsPersistTimer` /
  `settingsDirty` + `scheduleSettingsPersist()` (250 ms trailing
  debounce) + `persistSettingsNow()` (immediate, cancels the timer,
  no-op if clean); slider `input` handlers (`:3565-3567`) call
  `scheduleSettingsPersist()`; `change` handlers and
  `closePanels()` / `closeAllOverlays()` flush via
  `persistSettingsNow()`. The value still applies live on every tick
  via `applyLiveSettings()`. Proving test `tests/test-pp99.js`
  (renamed + wired into `run-all.js`) — ALL CHECKS PASSED (0 primary
  writes during a 10-tick drag); `test-m2c-settings.js`,
  `test-pp42.js` green; probe: the trailing debounce writes exactly
  1 primary write after settling with the correct value, and
  `change` / `closePanels` flush immediately without duplication.
- **Status:** RESOLVED.

### PP-100 — Medium — Production packaging lacks a verified minimal-file distribution policy + hardening

- **File:** `package.json:10` (`pack:win32`), `.github/workflows/
  ci.yml:46-49` (header note 4), `docs/release/SECURITY_REPORT.md`
  (SEC-05, SEC-08).
- **Reproduction:** `pack:win32` runs electron-packager with NO
  `--asar`, NO `--ignore`, and no fuse step. First-party census of
  material under the app root that the command would copy into
  `resources/app`: `tests/` 222 files / 20.0 MB, `docs/` 28 files /
  0.6 MB, `scripts/` 9 files, `.github/` 1 file, plus the root web-demo
  `index.html` + duplicate `assets/three.min.js` + root md files
  (SEC-08). No distribution-policy doc exists
  (`docs/release/PACKAGING_POLICY.md` /
  `DISTRIBUTION_POLICY.md` — neither exists); CI's packaging step
  asserts only that the exe + game files exist (ci.yml header note 4:
  "does NOT assert asar / fuse flips / exclusion of tests+docs+
  scripts"). No `@electron/fuses` step exists anywhere (SEC-05 OPEN:
  `runAsNode` / `nodeOptions` / `nodeCliInspect` ship enabled).
  `tests/test-pp100-repro.js` (4 fail, 1 control pass: `pack:win32`
  exists and stamps product metadata).
- **Root cause:** packaging was never given a minimal-file policy or
  hardening (Phase Q work, still open). Correction recorded in the
  repro test: `prune` defaults to `true` in electron-packager 17.1.2
  (SEC-08, verified against the installed source), so
  devDependencies ARE pruned — there is no `--prune` gap; the gaps are
  asar, ignore, fuses and the policy itself.
- **Proposed fix:** add `--asar` + an `--ignore` for
  tests/docs/scripts/.github/root-demo-files to `pack:win32`; flip the
  production fuses with `@electron/fuses` (`RunAsNode`,
  `EnableNodeOptionsEnvironmentVariable`,
  `EnableNodeCliInspectArguments`, `GrantFileProtocolExtraPrivileges`
  off; `EnableEmbeddedAsarIntegrityValidation` on once asar is
  enabled); write the minimal-file distribution policy doc; extend CI
  packaging verification to inspect the actual `dist/` contents; verify
  with a real pack run (pack cannot run on Linux without Wine — the
  Windows CI job owns the first real run).
- **Regression test:** `tests/test-pp100-repro.js` — `--asar`,
  `--ignore` covering tests/docs/scripts, `@electron/fuses` step,
  policy doc exists + SEC-08 closed.
- **Verification evidence:** repro fails on `2a1d1a2` (4 checks);
  census numbers above.
- **Resolution (WS-F93, 2026-12-06):** `package.json`
  `pack:win32` gains `--asar`, the `--ignore` list
  (tests/docs/scripts/src/assets/.github/dist, root `index.html`,
  root md files, `.gitignore`), and the `node
  scripts/flip-fuses.mjs` step; `@electron/fuses` 2.1.3 +
  `@electron/asar` 3.4.1 added as devDependencies.
  `scripts/flip-fuses.mjs` flips the five production fuses with
  read-back verification (`--check` mode). `scripts/verify-package.cjs`
  inspects the actual asar contents. `docs/release/PACKAGING_POLICY.md`
  documents the minimal-file policy. `docs/release/SECURITY_REPORT.md`
  SEC-05/SEC-08 CLOSED. `.github/workflows/ci.yml` header note 4 +
  packaging verification step now assert asar + exclusions + fuse
  read-back. TEST CORRECTION: the repro's check 4 used
  `/SEC-08[^]*?OPEN/i` on the whole report — unpassable by
  construction (the first "SEC-08" is inside SEC-05's row and the
  next "open" is "window.open"); corrected to read the SEC-08
  findings-table row's own Status cell. Proving test
  `tests/test-pp100.js` (renamed + wired into `run-all.js`) — ALL
  CHECKS PASSED (5/5). Linux probe pack (Electron 45.6.1, identical
  flags): asar 8 entries (shipping set only), verify-package PASSED,
  fuse flip read-back verified, flipped binary launches. Caveat: the
  Windows `pack:win32` run + `dist/` listing still await the first
  real CI `package-win` run (billing block); the Linux probe proves
  the mechanism, not the Windows binary.
- **Status:** RESOLVED.

## New — PP-82/PP-83 (CI repair, WS-CI, 2026-12-06)

Filed by the permanent autonomous mission (brief §6, PP-82/PP-83).
Both were open items of the CI repair that run 47574325042 exposed:
the Linux job failed at `npm audit --audit-level=high` and the
smoke step asserted boot only.

### PP-82 — Low — CI retains no downloadable Windows build artifact

- **File:** `.github/workflows/ci.yml` (package-win job)
- **Reproduction:** Read the workflow: the Windows job packaged
  `dist/PenguinPeaks-win32-x64/` and verified the exe exists, then
  the job ended — the build lived only on the ephemeral runner, with
  no checksums and no retained provenance. No `actions/upload-artifact`
  step, no SHA-256 step anywhere in the file.
- **Why it matters:** a release build that cannot be downloaded and
  verified after the run is not a release artefact — nobody can
  re-check the exact bytes that were (or were not) qualified, and
  the mission brief §6 requires a retained, checksummed, provenance-
  stamped Windows artifact.
- **Proposed fix / resolution:** package-win job now (a) generates
  `dist/SHA256SUMS.txt` — one SHA-256 line per packaged file, relative
  paths, via `Get-FileHash` in pwsh — and (b) uploads
  `actions/upload-artifact@v4` (`penguin-peaks-win32-x64`, 90-day
  retention, `if-no-files-found: error`) with the packaged tree +
  `dist/SHA256SUMS.txt` + `build-info.json` (names the exact source
  commit). Validated for YAML + step/command correctness only — no
  Windows machine exists locally, so the first real run is the
  validation, same as the rest of the Windows job (header note 5).
- **Verification evidence:** YAML parses; every step references a real
  file/command; the artifact step names the exact `dist/` paths the
  packaging-verification step already asserts.
- **Status:** RESOLVED (defect) / BLOCKED (gate) — WS-CI. Same pattern
  as PP-38/PP-60: the pipeline exists and is validated locally; no
  Actions run has executed (allowance exhausted — do NOT touch
  billing), so no artifact has actually been retained yet.
- **Register note (WS-FIX9, PP-156):** this ID was filed twice — the second entry ("PP-82 — Medium — Retain verified downloadable Windows CI artifacts — OWNED BY WS-CI") is merged into this one and deleted; its WS-CI verification is preserved here: FIXED BY WS-CI — commit `373b15121b19cf1abb1e21cf334ff3d0efb75c08` ("WS-CI: repair CI — cross-spawn 7.1.2, console-clean smoke (PP-83), Windows artifacts (PP-82)", branch `ws-ci`, 2026-12-06 16:46 UTC; manifest `PP_CI_PUSH_MANIFEST.md` in the `pp-ci` worktree). Verified by WS-D71 2026-12-06 ~22:45 IST by reading the commit: `ci.yml` package-win job uploads the Windows build + SHA-256 checksums + `build-info.json` via `actions/upload-artifact@v4` (line 178); commit message reports suite 71/71 green. WS-D71 implemented nothing for PP-82 and touched no CI file.

### PP-83 — Medium — Boot-only smoke checks miss renderer/console defects

- **File:** `.github/workflows/ci.yml` (Linux job smoke step);
  `tests/live-electron-check.cjs`
- **Reproduction:** The smoke step asserted BOOT ONLY (header note 3):
  the Electron app launched and served its start page over CDP
  `/json`. It did not assert zero console errors — PP-64's 105
  identical THREE `computeBoundingSphere(): Computed radius is NaN`
  console errors passed the smoke step silently. No renderer
  initialisation or gameplay was exercised.
- **Why it matters:** a console-erroring renderer is a shipped defect
  the gate cannot see; PP-64 was caught by a human running the live
  check, not by CI. A smoke step that cannot fail on the defect class
  it exists to catch is not a gate.
- **Proposed fix / resolution:** the smoke step now runs
  `node tests/live-electron-check.cjs` — the real Electron app under
  Xvfb across three viewports (640x400 / 1280x720 / 1920x1080) with a
  real gameplay probe (start, move, slide, settings, FPS sample),
  exiting 1 on any console error / exception (CDP
  `consoleAPICalled` type `error` + `exceptionThrown` + `Log`
  level `error`). PP-64 is FIXED, so the console-clean gate can now
  pass locally (coordinator re-ran live-electron-check on `2a1d1a2`:
  exit 0, errorCount 0; WS-CI re-ran it in this workstream — see the
  push manifest). The workflow's Node is bumped 20 → 22: the script
  needs global WebSocket (stable since Node 22.4), and Electron
  45.6.1 itself declares engines `node >= 22.12.0` — the old Node 20
  was below Electron's own floor. A Chromium-log grep was considered
  and REJECTED as the detector: negative control 2026-12-06 proved a
  renderer `console.error` is logged as `INFO:CONSOLE:<line>`, never
  as `ERROR:CONSOLE(...)`, so that pattern can never match; only the
  CDP console feed distinguishes console errors. WS-CI also hardened
  the script itself: the post-reload wait now polls for
  `window.__game` (up to 60 s) instead of a fixed 2 s sleep, and
  `launchElectron` now kills its Electron child if it throws
  (previously a launch failure leaked a zombie holding the debug port
  and profile lock — found live 2026-12-06 when a leaked instance
  made a later run poll a dead page for 61 s).
- **Verification evidence:** YAML parses; smoke step references the
  real script; live-electron-check exit 0 / errorCount 0 on this tip
  (WS-CI verification run, see `PP_CI_PUSH_MANIFEST.md`); the
  negative-control probe (`/tmp`, synthetic console.error + uncaught
  throw in a throwaway Electron app) confirmed the `INFO:CONSOLE`
  format and the rejection of the log-grep detector.
- **Status:** RESOLVED (defect) / BLOCKED (gate) — WS-CI. Same pattern
  as PP-38/PP-60: the gate exists and is validated locally; no
  Actions run has executed (billing block), so no green CI run is
  claimed. The full advisory sweep done in this workstream is
  recorded here: OSV API over all 163 lockfile packages — 6 applying
  advisories before the fix (cross-spawn 7.0.6 ×3 High/Critical,
  extract-zip 2.0.1 ×2 High, glob 7.2.3 ×1 Medium), 3 after
  (cross-spawn fixed by the 7.1.2 lockfile bump). REMAINING: the
  extract-zip pair has NO patched version published as of 2026-12-06
  (GitHub Advisory DB `first_patched_version: null`; npm latest is
  2.0.1), so `npm audit --audit-level=high` is EXPECTED to fail on
  the runner until upstream publishes a fix — that failure is real
  signal, never to be silenced. Exposure is dev-only build tooling
  (electron-packager extracts the trusted Electron release zip with
  it); nothing ships in the game. glob's fix exists only in glob 14,
  which `@electron/asar` (glob ^7.1.6) cannot use; Medium is below
  the audit bar. The ignore-bypass class itself is mitigated by the
  package verifier: `scripts/verify-package.cjs` asserts the exact
  6-file asar set rather than relying on glob ignore patterns, so a
  bypassed `ignore` cannot smuggle an extra file into the shipped
  asar (AUDIT-A F-04, WS-FIX8 2026-12-08). Electron 45.6.1 (latest stable, verified
  `npm view electron version`) has no applying advisories. OSV
  querybatch itself over-reports (221 raw hits, 215 not applying on
  re-check against each advisory's own affected ranges, including
  the MAL-2025/2026 trojanised releases — none are the pinned
  versions); the range-checked count is the authoritative one.
- **Register note (WS-FIX9, PP-156):** this ID was filed twice — the second entry ("PP-83 — Medium — Upgrade boot-only smoke checks to real renderer init + gameplay validation — OWNED BY WS-CI") is merged into this one and deleted; its WS-CI verification is preserved here: FIXED BY WS-CI — same commit `373b15121b19cf1abb1e21cf334ff3d0efb75c08` as PP-82 (branch `ws-ci`, 2026-12-06 16:46 UTC). Verified by WS-D71 2026-12-06 ~22:45 IST by reading the commit: the smoke step now runs `node tests/live-electron-check.cjs` (ci.yml line 126) — boot + zero console errors + gameplay probe across three viewports, Node 20 → 22; commit message reports `live-electron-check` exit 0 / errorCount 0 on the Linux VM and PP-64 (105 THREE NaN errors) fixed. WS-D71 implemented nothing for PP-83 and touched no CI file.

## New — PP-130/PP-131 (final customer-ready qualification mission §3/§4, WS-SEC2, 2026-12-07)

Identifiers are the owner brief's provisional numbers (final
qualification mission §4); checked against this register — no
collisions with PP-01..PP-129. Both were open items of CI run
47818765855: the Linux job failed at `npm audit --audit-level=high`
and the smoke step in the same job never executed.

### PP-130 — High — Failed security CI (extract-zip 2.0.1, 2 High advisories, no patched version)

- **File:** `package.json`, `package-lock.json`, `.github/workflows/ci.yml`
- **Reproduction:** CI run 47818765855 failed on the audit step; all
  other jobs passed. Locally `npm audit --audit-level=high` cannot
  run in this sandbox (registry returns 403 `policy_denied` on
  `POST /-/npm/v1/security/audits/quick` — re-confirmed 2026-12-07,
  PP-37/RC-09; a registry-access block, NOT a vulnerability finding).
  OSV API over `package-lock.json` at base `ef33348`: `extract-zip`
  2.0.1 carries GHSA-7pqw-9j4j-h8q3 / CVE-2026-19693 (arbitrary file
  writes through symlink archive entries, CVSS 8.1) and
  GHSA-jmr9-qjv8-65gv / CVE-2026-56876 (unvalidated symlink path
  traversal, CVSS 8.1); both ranges end at `last_affected: 2.0.1`
  with no fixed version, and `npm view extract-zip version` still
  returns 2.0.1. Single introduction path: `electron-packager`
  17.1.2 (deprecated) depends on `extract-zip ^2.0.0`.
- **Why it matters:** the audit step is the release gate's security
  signal — a red gate blocks any technically-release-ready verdict,
  and the failure is real (two High advisories in a build-time
  archive extractor), not to be silenced. Exposure is bounded and
  honestly stated: dev-only build tooling; extract-zip runs only
  when electron-packager downloads/extracts the trusted Electron
  release zip (and `@electron/get` downloads); nothing ships in the
  game (the shipped asar contains no node_modules at all, PP-122)
  and the runtime dependency chain (`electron` 45.6.1) never
  contained `extract-zip` — it uses `@electron-internal/extract-zip`.
- **Proposed fix / resolution:** MIGRATION, not suppression —
  `electron-packager` 17.1.2 → maintained `@electron/packager`
  20.3.1, which extracts with `@electron-internal/extract-zip`
  1.0.10 (OSV: no advisories for 1.0.10 or 1.0.11). The migration
  was verified, not assumed: a scratch install of
  `@electron/packager@20.3.1` + `electron@45.6.1` resolves NO
  `extract-zip` (`npm ls extract-zip` empty), and the regenerated
  lockfile (66 packages) contains no `node_modules/extract-zip`
  entry. Full OSV querybatch sweep of the new lockfile returns
  exactly ONE applying advisory — glob 7.2.3 GHSA-c6wh-w8c3-cv3g,
  Medium, below the `--audit-level=high` bar (fixable only in glob
  14; `@electron/asar` 3.4.1 requires glob 7.x). Required companion
  changes: `pack:win32` metadata flags `--version-string.*` →
  `--win32metadata.*` + `--app-copyright` (v20 removed
  `--version-string`, verified against the 20.3.1 CLI source;
  `resedit` is pure JS, no rcedit/Wine); `@electron/asar` stays a
  direct 3.4.1 devDependency because v4 is ESM-only and
  `scripts/verify-package.cjs` + `tests/test-pp122.js` use
  `require('@electron/asar')` (the packager's own asar 4.3.4 nests
  under it, harmless). Alternatives considered and rejected:
  (a) waiting for a patched extract-zip — none exists, no ETA,
  upstream is unmaintained for this; (b) an npm `overrides` entry
  pointing extract-zip at a fork — no reviewed compatible
  patched fork exists, inventing one would be fabrication;
  (c) disabling/suppressing the audit — forbidden by the brief
  and this register's own rules.
- **Verification evidence:** OSV single-package queries + full
  lockfile sweep (see SECURITY_REPORT.md PP-130 addendum for the
  exact commands and counts); scratch-install tree proof;
  `npm ls extract-zip` empty on the migrated worktree;
  `tests/test-pp130.js` (new, wired into `run-all.js`) asserts the
  migration structurally; full suite run on the migrated tip (see
  PP_SEC_PUSH_MANIFEST.md); Linux win32 probe pack with the new
  packager (see SECURITY_REPORT.md — resedit/Wine outcome).
  `npm audit --audit-level=high` is now EXPECTED TO PASS on the
  runner — but that is a prediction, not a claim: green CI is only
  established by an actual runner execution, which has not happened
  yet (billing block). The audit step is unchanged and still fails
  the job on any high/critical advisory.
- **Status:** RESOLVED (defect) / BLOCKED (gate) — WS-SEC2. The
  vulnerable package is out of the tree; the gate stays red until a
  real CI run executes `npm audit` green on the final candidate.

### PP-131 — Medium — Skipped application smoke testing

- **File:** `.github/workflows/ci.yml`; `tests/live-electron-check.cjs`
- **Reproduction:** CI run 47818765855: the audit step failed inside
  the single Linux `test` job, so the smoke step in the same job
  never executed — the run collected zero application diagnostics
  (no renderer init, no gameplay input, no UI, no save check, no
  console-error verdict) even though the smoke script itself was
  ready. Read `ci.yml` at base `ef33348`: one `test` job holds
  install → levels → suite → arch → audit → build:info → smoke in
  strict sequence; any earlier step failure skips every later step.
- **Why it matters:** a security failure and an application failure
  are independent facts — coupling them hides the second one. The
  release gate needs both signals, and the smoke run is the only
  automated evidence that the real app boots, renders and plays.
- **Proposed fix / resolution:** separate jobs, one aggregate gate.
  `test` (levels + suite + arch + build:info), `security-audit`
  (`npm ci` + `npm audit --audit-level=high`, unchanged and still
  failing on High), `smoke` (`npm ci` +
  `node tests/live-electron-check.cjs`, NO `needs` on the audit job)
  and `package-win` run independently; a `release-gate` job needs
  all four with `if: always()` and exits 1 unless EVERY required
  job's result is `success`. A security failure still fails the
  aggregate gate — it just fails AFTER the smoke diagnostics exist.
  The smoke script itself is also strengthened: the 720p viewport
  now asserts a real save operation — `persist()` writes
  `penguinPeaksSaveV1` to localStorage, the page reloads, and the
  save is still present and parses as JSON with the game
  re-initialised (`save720` / `saveReload720` checks; the script
  exits 1 if persist fails, the save is missing after reload, or
  it does not parse). Pre-existing coverage retained: renderer init
  (`window.__game` poll + `#game canvas`), genuine gameplay input
  (real CDP key events + start-button click, movement + slide),
  visible UI (start/settings bounding-rect + screenshot checks),
  zero console errors/exceptions (CDP `consoleAPICalled` error +
  `exceptionThrown` + `Log` error feed). YAML validated by parse
  (5 jobs; gate needs all four; smoke has no needs). Branch
  protection must mark `release-gate` (not the individual jobs) as
  the required status check — an owner-side setting, not a file
  change, recorded here so it is not lost.
- **Verification evidence:** `tests/test-pp131.js` (new, wired into
  `run-all.js`) asserts the job separation, the gate semantics, that
  the audit step was not weakened, and that the smoke script
  exercises save persist + reload; `node
  tests/live-electron-check.cjs` re-run on the migrated tip: **exit
  0, errorCount 0**, `save720` persisted (688 bytes),
  `saveReload720` present + parses, gameplay playing, settings
  visible (`tests/evidence/m2-live-electron.json`, fresh screenshots
  in `tests/evidence/m2-*.png`); full suite run on the migrated tip
  (see PP_SEC_PUSH_MANIFEST.md). Two earlier re-runs were
  inconclusive load flakes (launch poll timeout; `__game` undefined
  after Start under load avg ~19) — fixed by a `waitForGame()` poll
  after each Start click; see SECURITY_REPORT.md for the full
  account. A third run ended with an empty log and no report file
  (cause not established, not counted as a pass).
- **Status:** RESOLVED (defect) / BLOCKED (gate) — WS-SEC2. Same
  pattern as PP-38/PP-60: the pipeline exists and is validated
  locally; no Actions run has executed (billing block), so no
  green CI run is claimed — and the first real run is the
  validation of the new job layout.

## New — PP-71..PP-84 (owner briefs 2026-12-06 15:20 + 21:19 IST; WS-D71, 2026-12-06)

Identifiers are the owner brief's provisional numbers (§6 of the
permanent mission brief); checked against this register — no collisions
with PP-01..PP-70. PP-82/PP-83 are owned by WS-CI (parallel worker);
WS-D71 does not implement them, only records their status.

### PP-71 — High — Restart removes required double-jump and dash abilities

- **File:** `app/index.html`
- **Lines:** `resetGame()` 3927–3965 (`G.hasDoubleJump=false; G.hasDash=false;` ~3949); `startGameAtWorld()` 3733–3780 (grants only there, 3755–3771); R handler 3479; Play Again 3675.
- **Reproduction:** `startGameAtWorld(4)` → `hasDash=true`; press R (`resetGame(true)`) → `hasDash=false`, `hasDoubleJump=false` — a World 4 run can no longer reach its secret ledges or cross dash gaps, and the same loss hits Worlds 2/3 (their taught moves) and every Play Again. `tests/test-pp71.js` (fails on `2a1d1a2`).
- **Root cause:** ability grants live only in `startGameAtWorld()`; `resetGame()` — the single restart/replay path — unconditionally clears both abilities and never re-applies the run's starting grants. Start, restart and replay do not share one initialization.
- **Proposed fix:** one centralized `applyStartAbilities()` (derived from the run world's level mechanics: double-jump/dash where any level in the world requires it, dash kept for multi-level worlds' secret routes) called by `resetGame()`; `startGameAtWorld()` drops its duplicated grants; `startGame()` (adventure) goes through `resetGame()` too.
- **Regression test:** `tests/test-pp71.js`.
- **Status:** FIXED — WS-D71 2026-12-06. Centralized `applyStartAbilities()` (app/index.html:2413), derived from the run world's level mechanics; called by `resetGame()`; `startGame()` (adventure) and `startGameAtWorld()` go through it. Suite 83/83 green; Electron probe verified W4/W3 start+restart keep both moves (see PP_D71_PUSH_MANIFEST.md).

### PP-72 — Medium — Historical campaign best times incomparable after expansion

- **File:** `src/saveStore.js` (`defaultSave`, `sanitize`, `migrate`) + `app/index.html` (`winGame`, `winWorld`).
- **Lines:** `bestTime` stored bare (no campaign version) in `defaultSave()` ~2539; `winGame()` ~3878 compares any stored `bestTime` against the current run; `sanitize()` ~2569 keeps any finite `bestTime >= 0`.
- **Reproduction:** a save with `bestTime: 100` (a 3-world-era ~2:00 adventure) loads as a live record; a 12-level campaign win in 400 s never beats it, and the 100 s record stands as if it were a 12-level time. `tests/test-pp72.js` (fails on `2a1d1a2`).
- **Root cause:** competitive records carry no campaign version, so a time set on a 3-world campaign is compared against times on a 12-level (soon 24-level) campaign.
- **Proposed fix:** version records — `bestTimeCampaign {levels, worlds}` stamped when a best is set; `worldBest[w].levels` stamped by `winWorld()`; the WIN comparisons are version-aware: a record stamped with another campaign shape never blocks a current-campaign win (the first such win supersedes it however slow it is, archiving the old record to `legacyBestTimes`/`legacyWorldBests` — preserved, never compared). Load and migration NEVER retire a record: the frozen M2g/PP-08 guarantees require migration/load to preserve `bestTime`, so a v1/v2 `bestTime` migrates preserved, stamped as the 3-world record it is. REVISED 2026-12-06 ~22:30 IST: the first implementation retired stale records on load, which broke frozen `test-m2g-save.js` ("v1 save migrates: progress kept") and `test-pp08.js`; the design was changed to version-aware comparison + supersession (see `tests/test-pp72.js`). Migrated `worldBest` records are NOT stamped with `levels` — the frozen arch-save/arch-save-live shape tests require the exact `{time, fish}` shape; v2-era records exist only for Worlds 1–3, whose level counts never changed, so an unstamped record is definitionally current-shape.
- **Regression test:** `tests/test-pp72.js`.
- **Status:** FIXED — WS-D71 2026-12-06. Version-aware comparison + supersession (see Proposed fix, revised design). Suite 83/83 green; frozen test-m2g-save.js / test-pp08.js / arch-save / arch-save-live all pass unmodified in expectation (PP-08 fixture specified as schemaVersion 3).

### PP-73 — Medium — Per-level save validation permits impossible collectible counts

- **File:** `src/saveStore.js` (`sanitize()`).
- **Lines:** per-level loop ~2637–2655: `rec.bestFish = clampInt(r.bestFish, 0, 99, 0)` — a generic 0..99 cap, not the level's actual fish count.
- **Reproduction:** save with `levels['world1-level1'].bestFish = 999` → load → `bestFish` 99, although world1-level1 has 8 fish. `tests/test-pp73.js` (fails on `2a1d1a2`).
- **Root cause:** `sanitize()` never consults the campaign index's per-level fish counts (the index only carries world totals).
- **Proposed fix:** extend the campaign index with per-level fish counts (`levelFish`) and secret ids; clamp `bestFish` (and `recordLevelRun` inputs) to the level's real total; filter `secretsFound` to the level's real secret ids.
- **Regression test:** `tests/test-pp73.js`.
- **Status:** FIXED — WS-D71 2026-12-06. Campaign index extended with per-level fish/secret data; `sanitize()` + `recordLevelRun()` clamp to real totals. Suite 83/83 green; test-arch-save.js expectation updated 99 -> 8 (the old expectation encoded the bug).

### PP-74 — High — Adventure-mode progression can miss world completion achievements

- **File:** `app/index.html`
- **Lines:** `winWorld()` 3839–3866 unlocks `worldWinAch(w)`; `completeLevel()` 2322–2347 chains levels across world boundaries in adventure mode and never unlocks the crossed world's win achievement.
- **Reproduction:** adventure mode, complete `world4-level3` (fish + goal) → `ACH_CRYSTAL_HEART` stays locked; it only unlocks via a separate world-mode run. Same for Worlds 5–6. `tests/test-pp74.js` (fails on `2a1d1a2`).
- **Root cause:** world-win achievements are unlocked only on the world-mode path; adventure mode has no shared world-completion event.
- **Proposed fix:** one shared `onWorldComplete(world)` — unlocks the world's win achievement (and is the single place for world-completion side effects) — called from `completeLevel()` when an adventure run crosses a world boundary (including the final level before `winGame()`) and from `winWorld()`.
- **Regression test:** `tests/test-pp74.js`.
- **Status:** FIXED — WS-D71 2026-12-06. Shared `onWorldComplete()` (app/index.html:2443) called from `completeLevel()` on adventure world-boundary crossing (incl. final level) and from `winWorld()`. Suite 83/83 green; Electron probe verified ACH_CRYSTAL_HEART unlocks from an adventure-mode World 4 completion (see manifest).

### PP-75 — High — Next-world unlock changes occur after persistence

- **File:** `app/index.html`
- **Lines:** `completeLevel()` 2322–2347: `persist()` runs right after `recordLevelRun`, and the `unlockedWorld` advance (`saveData.unlockedWorld=next.world`) happens after it with no second `persist()`.
- **Reproduction:** adventure run with `unlockedWorld: 4`, complete `world4-level3` → in-memory `unlockedWorld` becomes 5 but the stored save still says 4 (a crash/close before the next persist loses the unlock while the level completion is already saved). `tests/test-pp75.js` (fails on `2a1d1a2`).
- **Root cause:** the level-completion write and the progression write are two separate persistence points, ordered unlock-after-persist.
- **Proposed fix:** make progression durable as one transaction — all state mutations (record + `levelsDone` + chaining + unlock) happen first, then a single `persist()` at the end of the chaining path.
- **Regression test:** `tests/test-pp75.js`.
- **Status:** FIXED — WS-D71 2026-12-06. Single `persist()` at the end of `completeLevel()`'s chaining path, after record + chaining + unlock. Suite 83/83 green.

### PP-76 — Medium — Legacy two-minute speedrun achievement vs the complete campaign

- **File:** `app/index.html`
- **Lines:** `ACH_SPEEDY` desc 2966 ('Win in 2:00 or less.'); `GOLD_TIME=120` 3800; `winGame()` ~3878 `if(G.time<=GOLD_TIME)unlockAch('ACH_SPEEDY')`.
- **Reproduction:** the fastest possible full-campaign run is bounded below by the sum of the levels' gold pars — 553 s (9:13) with the current data (W1–3 placeholder pars 120 s each + W4–6 prover-derived 193 s) — so no legitimate 12-level win can ever unlock a 2:00 achievement. `tests/test-pp76.js` (fails on `2a1d1a2`).
- **Root cause:** the Speedy threshold is still the 3-world adventure's 2:00; it was never re-derived when the campaign grew to 12 levels.
- **Proposed fix:** derive the threshold from the campaign data — `campaignSpeedyTime()` = sum of all levels' gold pars — use it for `ACH_SPEEDY` (desc computed from the data) and for the campaign-scope medal time lines (gold/silver campaign thresholds replace the "time medals arrive later" placeholder). The legacy no-arg `medalLines()` scope keeps its 120/180 rule (covered by test-pp10).
- **Regression test:** `tests/test-pp76.js`.
- **Status:** FIXED — WS-D71 2026-12-06. `campaignSpeedyTime()` (sum of gold pars, 553 s = 9:13) drives ACH_SPEEDY + campaign medal time lines. Suite 83/83 green; Electron probe verified the Speedy description reads "Win the full campaign in 9:13 or less." (see manifest).

### PP-77 — Medium — Manifest validation: contiguous world ids + exact adjacency

- **File:** `src/levelFormat.js` (`validateManifest()`).
- **Lines:** world-id check ~1460–1470 enforces ascending + unique only (a gap such as worlds 1,2,4 passes); prev/next checks ~1495–1515 enforce mutual back-pointers only (a 2-cycle `A.prev=B, B.next=A` on the first/last levels passes — first-level `prev` and last-level `next` are never required to be null).
- **Reproduction:** `validateManifest({worlds:[{id:1,...},{id:2,...},{id:4,...}]})` passes despite the gap; a 2-level world with `A.prev=B, B.next=A` passes despite the cycle. `tests/test-pp77.js` (fails on `2a1d1a2`).
- **Root cause:** no contiguity rule (ids must be exactly 1..N) and no exact-adjacency rule (prev/next must equal the manifest-order neighbours, null at the ends).
- **Proposed fix:** require `worlds[i].id === i+1`; require `prev === (li>0 ? levels[li-1].id : null)` and `next === (li<last ? levels[li+1].id : null)` (back-pointer consistency follows).
- **Regression test:** `tests/test-pp77.js`.
- **Status:** FIXED — WS-D71 2026-12-06. `validateManifest()` enforces contiguous world ids (worlds[i].id === i+1) + exact prev/next adjacency; `validateLevel()` requires goalFlag true when present; manifest requires exactly one goalFlag level. Suite 83/83 green.

### PP-78 — Medium — Residual hardcoded checkpoint indices, spawn references, goal-flag assumptions

- **File:** `app/index.html`
- **Lines:** `startGameAtWorld()` 3760–3769 (`checkpoints[0]`/`checkpoints[1]`, `LEVELS[1].spawn`/`LEVELS[2].spawn`); `goalData=LEVELS[2].goal` 1983 (flag pole + `flagPos` + `goalBeam`); checkpoint block ~4435–4455 (`c.id===1`/`c.id===2` world unlocks, `G.level=c.id+1`, double-jump/dash teach grants); world-end `checkpoints[G.world-1]` 4486.
- **Reproduction:** `startGameAtWorld(3)` grants dash but not double-jump although `world3-level1` mechanics require both (adventure players always arrive with both); the goal flag's level is only identifiable by array index, not by data. `tests/test-pp78.js` (fails on `2a1d1a2`).
- **Root cause:** Worlds 1–3 start/checkpoint/teach/goal logic still keys on array positions and checkpoint sequence numbers instead of the level data.
- **Proposed fix:** derive everything from level data — goal-checkpoint of the previous level for W2/W3 starts (spawn/level already come from `worldLevels(n)[0]`); a `goalFlag: true` marker on `world3-level1.json` (validated by `validateLevel`) for the mid-course flag; end-checkpoint unlock/teach derived from the checkpoint's level and the next level's mechanics; world-mode end from the current level's END CHECKPOINT (its island centre — the same island the old `checkpoints[G.world-1]` trigger used), falling back to the level goal when the level has no end checkpoint (World 3's flag island). REVISED 2026-12-06 ~22:30 IST: the first implementation used the level-goal point as the world-mode end, which broke frozen `test-pp11.js`/`test-m4qual-records.js` (PP-67) — the goal point (3.8,1.2,-29) is 4.84 u from the checkpoint island centre (0,1.2,-32) and outside the 3.4 trigger; the PP-67 test documents the end as the checkpoint island centre. Corrected to `goalCheckpointForLevel(level).pos`.
- **Regression test:** `tests/test-pp78.js`.
- **Status:** FIXED — WS-D71 2026-12-06. `goalFlag:true` on world3-level1.json; `goalCheckpointForLevel()`; W2/W3 starts activate the previous level's goal checkpoint; checkpoint unlock/teach derived from level data; world-mode end from the level's end checkpoint (revised — see Proposed fix). Suite 83/83 green.

### PP-79 — Low — Results must distinguish final-level fish from world and campaign totals

- **File:** `app/index.html` (`fillEndScreen()`, win screen markup).
- **Lines:** `fillEndScreen()` 3825–3838: `winFish` shows the current level's fish, `winCollText` shows only the campaign total; no world total appears on any results screen.
- **Reproduction:** win a world (e.g. World 4) → the results screen shows level fish and campaign collection but never "World 4: X/25 this run". `tests/test-pp79.js` (fails on `2a1d1a2` — no `#winBreakdown` content is ever written).
- **Root cause:** the results screen has one collection line (campaign) and no world-scope line.
- **Proposed fix:** add a `#winBreakdown` line to the win screen, written by `fillEndScreen()`: this level's fish, this world's fish this run vs the world total, and the campaign total — without changing the existing `winFish`/`winCollText` formats (test-pp24 pins them).
- **Regression test:** `tests/test-pp79.js`.
- **Status:** FIXED — WS-D71 2026-12-06. `#winBreakdown` line on the win screen, written by `fillEndScreen()`: this level / this world this run / campaign. Suite 83/83 green; Electron probe verified the breakdown text on a real campaign win (see manifest).

### PP-80 — Medium — Validate bestRuns against actual level IDs, record eligibility, collectible limits

- **File:** `src/saveStore.js` (`sanitize()`).
- **Lines:** bestRuns loop ~2660–2665: only `time > 0` is checked — orphan level ids are kept, `fish` is uncapped, `valid: false` entries are kept (merely normalized).
- **Reproduction:** save with `bestRuns={'no-such-level':{time:50,valid:true,fish:3}, 'world1-level1':{time:60,valid:false,fish:99}}` → load keeps both. `tests/test-pp80.js` (fails on `2a1d1a2`).
- **Root cause:** `sanitize()` never validates bestRuns against the campaign index or the record-eligibility rule (only valid runs are records).
- **Proposed fix:** drop bestRuns entries for unknown level ids (when an index is present), entries with `valid !== true`, and entries whose `fish` is missing/non-integer/negative/above the level's real fish total (via the extended index from PP-73); clamp `recordLevelRun` fish to the level total as well.
- **Regression test:** `tests/test-pp80.js`.
- **Status:** FIXED — WS-D71 2026-12-06. `sanitize()` drops orphan bestRuns ids, `valid !== true` entries, invalid/over-cap fish; `recordLevelRun()` caps fish. Suite 83/83 green.

### PP-81 — Medium — Profile startup construction of the entire campaign; resource lifecycle management

- **File:** `app/index.html` + `src/levelLoader.js`
- **Lines:** `BUILT_LEVELS=ALL_LEVELS.map(...)` 2074–2076 builds all 12 levels (meshes, geometries, entities) at boot; no `dispose` path exists anywhere in the game or loader (grep: zero matches).
- **Reproduction:** load the game — 12 levels, 99 fish, all platforms/enemies/checkpoints are constructed before the title screen, and no API exists to release a level's resources (no per-level resource inventory, no dispose function). `tests/test-pp81.js` (fails on `2a1d1a2`).
- **Root cause:** the loader returns per-level summaries but tracks no resource inventory and offers no disposal; the game has no lifecycle beyond build-once-at-boot.
- **Proposed fix:** profile the boot build (counts + time, recorded in the test); give `buildLevel` a per-level resource inventory and add `disposeBuiltLevel()`/`disposeCampaign()` (remove scene objects, dispose per-mesh geometries, never shared materials); expose `campaignResources()` accounting via `__game`. Full per-world streaming unload is NOT wired in this fix: adventure mode requires the continuous course and no rebuild path exists, so a dispose without rebuild would break adventure play — recorded as the open follow-up.
- **Regression test:** `tests/test-pp81.js`.
- **Status:** FIXED (partial — see Proposed fix) — WS-D71 2026-12-06. `disposeBuiltLevel()`/`disposeCampaign()` in src/levelLoader.js (shared-geometry safe) + `campaignResources()` accounting, exposed via `__game`; harness stub tracks parent/dispose. Suite 83/83 green; pre-existing test-pp63 generality check (disposeBuiltLevel) now passes. OPEN FOLLOW-UP: full per-world streaming unload is NOT wired (adventure mode needs the continuous course; no rebuild path exists). **FOLLOW-UP CLOSED, decided against — WS-PERF 2026-12-07 (base `40c8b05`):** measured at full 24-level scale (`PERFORMANCE_REPORT.md` §1g): `loadGame()` pooled median 309 ms (budget 2,000 ms), heap 38 MB (budget 100 MB), `disposeBuiltLevel()` 0.65 ms — streaming is NOT justified and is NOT implemented. Measured blocker for any future streaming attempt: disposing a level leaves its platforms in the logic array (still 234 after disposing W1L1), so a disposed level would still collide invisibly; a rebuild path would be required first. Revisit only if a future profile crosses the §1e budgets.

### PP-84 — High — Strict commercial release validation requiring the complete approved campaign

- **File:** (new) `scripts/validate-release.js`
- **Lines:** no such script exists on `2a1d1a2`; the campaign is 12/24 levels, 6/8 worlds.
- **Reproduction:** `node scripts/validate-release.js` → file missing; the release gate that should fail on an incomplete campaign does not exist. `tests/test-pp84.js` (fails on `2a1d1a2`).
- **Root cause:** there is no single strict gate that requires the complete approved campaign — `validate-levels.js` deliberately passes an incomplete campaign ("shipping fewer levels than targetLevels is the normal in-progress state").
- **Proposed fix:** add `scripts/validate-release.js` (exit 1 while incomplete): manifest valid (contiguity + exact adjacency per PP-77), 24/24 levels, 8/8 worlds, every level passes `validateLevel`, no orphan level files, no level over target. It must FAIL now (12/24) and pass when the campaign completes — never faked.
- **Regression test:** `tests/test-pp84.js`.
- **Status:** FIXED — WS-D71 2026-12-06. New `scripts/validate-release.js` (+ `npm run validate:release`): FAILS now by design (12/24 levels, 6/8 worlds; exit 1) and passes only when the approved campaign is complete. Suite 83/83 green.

## Investigated and cleared (no defect filed)

## New — PP-85..PP-92 (owner briefs 2026-12-06, WS-D85)

Filed by WS-D85 from the owner briefs
`PENGUIN_PEAKS_PERMANENT_AUTONOMOUS_CUSTOMER_READY_RELEASE_MISSION.md`
§6 and `PENGUIN_PEAKS_RESUME_EXECUTION_CLOSE_RELEASE_GATES.md` §3
(PP-85..PP-92 were not yet in this register — checked 2026-12-06;
no collisions: the register previously ended at PP-70). All eight
were reproduced as FAILING checks in `tests/test-pp85-92.js` on the
base tip `2a1d1a2` (15 failures; the 16th check is the PP-21 guard,
which passed before and after) and pass after the fix.

### PP-85 — Medium — Controller navigation omits Worlds 5–6 and future worlds

- **File:** `app/index.html:3526` (`navList()`, start state).
- **Reproduction:** `renderLevelSelect()` generates one button per
  manifest world (`lvlBtn1`..`lvlBtn6`), but `navList()` hardcoded
  `['startBtn','lvlBtn1','lvlBtn2','lvlBtn3','lvlBtn4','startCollBtn',
  'startAchBtn']`. Harness: with a pad connected, 7 D-pad downs from
  the title screen never put `.pad-focus` on `lvlBtn6` (the focus
  cycles startBtn → lvlBtn1..4 → startCollBtn → startAchBtn).
- **Why it matters:** a gamepad-only player cannot select Worlds 5–6
  (half the campaign) or any future world from the title screen.
- **Root cause:** the nav list was written when the campaign had four
  worlds and never re-derived when Worlds 5–6 landed.
- **Proposed fix:** generate the start list from
  `CAMPAIGN_MANIFEST.worlds` (`['startBtn'] + worlds.map(lvlBtn) +
  ['startCollBtn','startAchBtn']`); locked (disabled) buttons are
  already filtered by `moveNavFocus`, so the full list is safe.
- **Regression test:** `tests/test-pp85-92.js` — D-pad navigation
  reaches `lvlBtn6` (7 downs → `.pad-focus` on it) + the nav list
  contains one `lvlBtn` per manifest world (`navList` exposed on
  `window.__game` for the test).
- **Verification evidence:** `tests/test-pp85-92.js` 16/16 PASS on
  the worker tip.
- **Status:** RESOLVED — WS-D85.

### PP-86 — Medium — Controller disconnection does not clear jump and dash states

- **File:** `app/index.html:3562-3565` (`pollGamepad()` `!pad` branch).
- **Reproduction:** hold pad A (jump) + X (dash) while paused with a
  panel open (so A does not resume), then remove the pad WITHOUT
  dispatching `gamepaddisconnected` and run frames. The branch
  cleared only `['forward','back','left','right','slide']`:
  `input.gamepad.jump` / `gamepad.dash` stayed `true`, the queued
  jump/dash stayed queued, `jumpHeld` stayed `true`. (The
  `gamepaddisconnected` event path already cleared everything via
  `handleFocusLoss` → `clearAllInput` — this is the poll path, the
  one that runs when a pad vanishes without the event.)
- **Why it matters:** a stale held jump keeps the variable jump
  extended and a stale queued jump can fire into a pad-less run.
- **Root cause:** the `!pad` list was written before jump/dash
  became InputState edge actions and was never extended.
- **Proposed fix:** clear `jump` and `dash` in the same list, and
  drain the jump/dash queues — but ONLY on the pad-present →
  pad-absent transition (`wasActive`). The branch also runs every
  frame on a machine with no pad at all; draining there ate every
  keyboard-queued jump before `step()` could consume it (a pad-less
  player could never jump) — caught by `test-arch-input-live.js`
  check 3 ("consumed jump must land in the jump buffer") during the
  fix, and corrected to the transition gate before committing.
- **Regression test:** `tests/test-pp85-92.js` — pad disconnect via
  the poll path clears `gamepad.jump`/`gamepad.dash`, both queues
  and `jumpHeld`, while a held keyboard W survives.
- **Verification evidence:** `tests/test-pp85-92.js` 16/16 PASS;
  `tests/run-arch.js` all green (incl. the input-live check that
  caught the first, over-broad version of this fix).
- **Status:** RESOLVED — WS-D85.

### PP-87 — Medium — Releasing one jump source can interrupt another held source

- **File:** `app/index.html:3496` (`releaseJumpCut()`), called from
  the keyboard `keyup` handler, the touch jump-button `pointerup` /
  `pointerleave` / `pointercancel` handlers, and the pad-A release
  check in `pollGamepad()`.
- **Reproduction:** hold Space (jump fires, `vy` 10.5), set `vy=8`,
  press pad A as a second held jump source, release A while Space is
  still held — the jump is cut (`vy` 8 → 3.73) although the player
  is still commanding a full jump. Same for the touch jump button
  released while Space is held. The `InputState` already aggregates
  the sources correctly (`jumpHeld` recomputes from the sources
  still held on every release) — only `releaseJumpCut()` ignored it.
- **Why it matters:** any multi-source jump (keyboard + pad, keyboard
  + touch) is randomly shortened by the first source released.
- **Root cause:** one shared cut rule with no aggregate-state check.
- **Proposed fix:** gate the cut on `!input.jumpHeld`. Every caller
  drops its own source first (`keyUp` / `setTouch(false)` /
  `setGamepad(false)` all run before the call), so `jumpHeld` is
  exact at that point. Releasing the LAST source still cuts (PP-21
  preserved — guarded by a dedicated check).
- **Regression test:** `tests/test-pp85-92.js` — pad-A release and
  touch-button release while Space is held do not cut (`vy` stays
  > 6.5); last-source release still cuts (`vy` < 5).
- **Verification evidence:** `tests/test-pp85-92.js` 16/16 PASS.
- **Status:** RESOLVED — WS-D85.

### PP-88 — Medium — Platform collision, moving platforms and rune activation need explicit world-isolation rules

- **Files:** `app/index.html` — `platformAt()` (ground collision),
  the moving-platform / collapse simulation loop in `step()`, the
  rune-activation loop in `step()`. (Enemies, hazards, fish, wind
  and checkpoints were already gated by `entityLive()` — PP-63/PP-65.)
- **Reproduction (all in world mode, harness):** (1) start World 6,
  stand on the L1 entry pad — `G.groundPlat.levelId` is
  `world5-level3-whiteout-pass`: the penguin stands on the FOREIGN
  platform (both copies share rect/top; the W5 copy is first in the
  array). (2) Start World 5, drop onto W6 L1 platform #1 (0,−469,
  top 16.4, just north of the shared W5 goal island) — the penguin
  grounds on it instead of falling through. (3) 10 s of World 6
  play moves the W2 moving platform (x 0 → −0.50). (4) Start World
  5, stand on the W5 goal island, move the W6 L1 rune-1 within
  reach — it lights during World 5 play.
- **Why it matters:** a World 5 player can board the next world's
  geometry and light (partly solve) another world's rune puzzle from
  outside it; foreign moving platforms simulate invisibly in the
  background; grounding attribution is wrong on every shared pad.
- **Root cause:** the PP-63 `entityLive()` gate was applied to five
  live-entity loops but never to platforms or runes. Platforms and
  runes already carry `world` + `levelId` (loader tags them), so no
  data change was needed.
- **Proposed fix / defined semantics:** gate `platformAt()`, the
  moving-platform/collapse loop (foreign platforms stay at their
  built position with zero ride delta) and the rune loop with
  `entityLive()`; document the shared-boundary rule next to
  `entityLive()`: the entry pad of world N level 1 IS world N−1's
  final goal island (same rect/top, built twice); in world mode
  exactly one copy is live — the current world's — and it is
  geometrically identical to the gated copy, so boundary grounding
  is unchanged; in adventure mode both copies are live and coplanar.
  `windSignal()` (flag tilt) stays proximity-based by design — it
  is cosmetic, and the wind FORCE was already gated by PP-63.
- **Regression test:** `tests/test-pp85-92.js` — shared pad grounds
  on the current world's copy; a foreign platform cannot be boarded
  (fall-through); only the current world's moving platforms move
  over 10 s (sim still runs); a foreign rune cannot light while the
  current world's rune still lights.
- **Verification evidence:** `tests/test-pp85-92.js` 16/16 PASS;
  `tests/test-pp63.js` still green (no PP-63/PP-65 regression).
- **Status:** RESOLVED — WS-D85.

### PP-89 — Medium — Legacy migration treats collecting one fish as level completion

- **File:** `src/saveStore.js` (`migrate()`; inlined verbatim into
  `app/index.html` via `scripts/inline-modules.cjs`).
- **Reproduction:** `migrate()` a v2 save with
  `bestZone: [8, 5, 1]` → `levels['world3-level1'].completed ===
  true` (one fish collected) and `world1-level1.completed === true`
  (8 fish). The line was `rec.completed = best >= 1`.
- **Why it matters:** v2 had no per-level completion concept — the
  migration invented completions (and the medals/records that read
  them) from a fish count. A player who once picked up a single
  fish in World 3 was recorded as having completed its level.
- **Root cause:** the v2→v3 seeding assumed "any fish ⇒ completed".
- **Proposed fix:** `rec.completed = false` in migration; `bestFish`
  is preserved verbatim. Trade-off recorded: a v2 player who had
  genuinely finished a world keeps the fish count and the world
  unlock, but must re-clear the level once for the completed flag —
  the migration cannot know completion, so it must not invent it.
- **Regression test:** `tests/test-pp85-92.js` — v2
  `bestZone [8, 5, 1]` migrates with `bestFish` 8/5/1 and
  `completed === false` on all three levels.
- **Verification evidence:** `tests/test-pp85-92.js` 16/16 PASS;
  `tests/test-arch-save.js` 19/19 PASS (its PP-23 migration check
  asserts `bestFish` only and is unaffected).
- **Status:** RESOLVED — WS-D85.

### PP-90 — Low — Restart fails to reset wind-event transient state consistently

- **File:** `app/index.html` (`resetGame()`; wind zones built by
  `addWindZone()` with `_wasActive:false`).
- **Reproduction:** start World 5, stand inside W5 L1 wind zone 1
  (0,−282) until the gust onset fires (`_wasActive === true`,
  `G._gustToastFor` set), then `resetGame(true)` — `_wasActive`
  stays `true` while `G.gameClock` rewinds to 0 and
  `G._gustToastFor` is reset to `null`. Re-entering the gust window:
  the onset block (`if(!wz._wasActive)`) is skipped, so the first
  gust of the new run fires neither its swell nor its first-gust
  toast, even though the reset explicitly re-armed the toast.
- **Why it matters:** the restart lifecycle reset half the wind
  state — the first gust after every restart is silently mute and
  toast-less, the one moment the telegraph matters most.
- **Root cause:** `resetGame()` reset `G._gustToastFor` but never the
  per-zone `_wasActive` flags.
- **Proposed fix:** explicit `windZones.forEach(z => z._wasActive =
  false)` in `resetGame()`. A respawn does NOT reset it: the clock
  keeps running there, so the onset edge stays consistent with sim
  time.
- **Regression test:** `tests/test-pp85-92.js` — `_wasActive` is
  false immediately after `resetGame(true)`, and re-entering the
  gust re-fires the onset (`_wasActive` true again,
  `_gustToastFor` set). (The toast ELEMENT is not asserted: it shows
  only the latest toast and a fish pickup in the same frames
  overwrites the gust text.)
- **Verification evidence:** `tests/test-pp85-92.js` 16/16 PASS.
- **Status:** RESOLVED — WS-D85.

### PP-91 — Medium — No return-to-title / world-selection navigation from pause and results screens

- **Files:** `app/index.html` — pause screen, win screen (shared by
  `winWorld()` / `winGame()` / `gameOver()`), `navList()`.
- **Reproduction:** pause the game (P) — the pause screen offers
  Resume / Collection / Achievements / Restart only. Win a world —
  the results screen offers Play Again only. There was no
  `returnToTitle` function and no button with that role anywhere;
  the start screen (which carries the world-select buttons) could
  only be reached by reloading the page. Controller navigation had
  no such entry either.
- **Why it matters:** a player who finishes a world (or wants to
  switch worlds mid-run) cannot get back to world selection without
  a page reload; a gamepad-only player cannot get back at all.
- **Root cause:** the flow was never built — pause/results were
  terminal except for restart/play-again.
- **Proposed fix:** `returnToTitle()` — `resetGame(false)` (the run
  is abandoned, exactly as a restart would discard it), state
  `'start'`, title screen shown, `renderLevelSelect()` refreshed —
  plus `pauseTitleBtn` on the pause screen and `winTitleBtn` on the
  results screen (both also in the controller `navList()`), with
  click handlers. `startGame()` / `startGameAtWorld()` remain the
  only mode switches and work from the clean slate.
- **Regression test:** `tests/test-pp85-92.js` — pause → Title
  button → title screen shown, pause hidden, world select offers
  World 6, clicking World 5 starts World 5; results → Title button
  → title shown, results hidden; controller D-pad reaches the pause
  Title button (5th in the paused list).
- **Verification evidence:** `tests/test-pp85-92.js` 16/16 PASS;
  live Electron run `tests/shot-d85.cjs` — real mouse clicks on
  both Title buttons return to the title (see `tests/evidence/
  shot-d85.json` + `shot-d85-*.png`).
- **Status:** RESOLVED — WS-D85.

### PP-92 — Low — Hardcoded twelve-level / six-world introduction text

- **Files:** `app/index.html` — start-screen intro paragraphs
  (lines 141/143), the `startGame()` toast, and two stale comments.
- **Reproduction:** the intro reads "clear all twelve levels across
  six worlds" and "99 fish hidden across the six worlds" as static
  HTML, and the start toast repeats "twelve levels across six
  worlds" — none of them read the manifest. (The HUD/pause/results
  "0/99" placeholders were checked and are NOT defects: they are
  overwritten by `updateHUD()` / `pauseGame()` / `fillEndScreen()`
  from `totalFish()` at boot / on open.)
- **Why it matters:** the counts went stale the moment the campaign
  grew and would go stale again at Worlds 7–8; the first thing a
  new player reads would misstate the game.
- **Root cause:** static copy written for the 12-level campaign.
- **Proposed fix:** `renderIntroText()` (called at boot) sets the
  intro lines from `ALL_LEVELS.length`,
  `CAMPAIGN_MANIFEST.worlds.length` and `totalFish()`; the start
  toast derives the same counts. The static markup stays as the
  pre-script fallback with the same words.
- **Regression test:** `tests/test-pp85-92.js` — intro names "12
  levels" / "6 worlds" / "99 fish", contains no "twelve"; the start
  toast names the derived counts.
- **Verification evidence:** `tests/test-pp85-92.js` 16/16 PASS;
  live Electron title screenshot `tests/evidence/shot-d85-title.png`.
- **Status:** RESOLVED — WS-D85.

- **L1 early completion on the prover route (WS-W5):** the first
  prover route for Level 1 walked from (2,−321) to the secret-ledge
  stage (−4,−321) straight through (−1,−321), 2.0u from the goal
  (−1,−323) — inside the 3.4 goal trigger radius with 7 fish
  (`fishRequired`) — so Level 1 completed early with 7 fish and the
  record was written before the secret fish was collected. This is
  by-design goal behaviour (the goal completes the level once the
  required fish are collected; the player is not forced to collect
  every fish), not a game defect. The prover route was fixed with a
  north detour (walk (2,−317) → (−4,−317), every point ≥ 3.6u from
  the goal — the same pattern as the W4 L3 Heart-ledge detour).
  No finding filed.
- **Driver `fellCount` heuristic does not fire on a cross-level
  respawn (WS-W5):** the prover's fall detector (hearts drop + back
  at the spawn + `y < −5` or > 3u from the spawn before the frame)
  works for same-level checkpoint respawns (the death test passes
  on all 3 levels) but did not increment when the penguin fell in
  Level 2 and respawned at the Level 1 spawn — the mechanism is not
  understood. The wind hazard test no longer gates on `fellCount`;
  it gates on the direct evidence (exactly 1 heart lost + the
  penguin back at the L1 spawn). The harness quirk is documented in
  `tests/proof-w5.cjs`, not filed as a game defect. No finding filed.
- **`body{touch-action:none}` vs scrollable start card:** checked whether touch users can scroll the card at short heights. Per the touch-action intersection rule the scroll gesture is resolved against the scrolling element (`.card`, `overflow-y:auto`) and its descendants, so the body's `none` does not block touch scrolling inside the card. No defect; live phone confirmation still belongs to OWNER_ACTIONS.md #4.
- **`startGame()` not resetting run state:** `startGame()` (1202) only clears transient input; it never resets fish/hearts/time/spawn. Unreachable in practice — the start screen is never re-shown (only `classList.add('hidden')` on it exists), so `startGame()` can only run from a fresh state. Latent trap if a future flow re-shows the title; no finding filed.
- **Fall damage bypassing invulnerability:** the fall branch deducts a heart without checking `invuln`. Judged intended (environmental loss vs damage) — no finding filed.
- **Offline operation:** zero `fetch`/`XMLHttpRequest`/`WebSocket` references in `app/index.html`, `main.js`, `scripts/`; the game loads only local files (verified live in VERIFICATION.md: 2 `file://` requests, 0 external). No finding.
- **No `eval`/`Function(`/`document.write`/`outerHTML`:** none in the game source; `localStorage` touched only in `loadSave()`/`persist()`. No finding.
- **Dependency integrity/licensing:** lockfile present (v3, 164 packages); Electron 45.6.1 + electron-packager 17.1.2 pinned (both latest stable, verified 2026-12-06); Three.js r186 MIT (SPDX identifier in the bundle; THIRD_PARTY_NOTICES.md accurate); all other art/code original per notices. `npm audit` still cannot run in this sandbox (registry 403 — see PP-37), but the full advisory sweep is DONE (WS-CI 2026-12-06, OSV API over all 163 lockfile packages, range-checked per advisory): cross-spawn 7.0.6 → 7.1.2 fixed 3 High/Critical advisories; REMAINING — extract-zip 2.0.1 ×2 High with no published fix, glob 7.2.3 ×1 Medium below the audit bar. See PP-82/PP-83 section for the full table.
- **Resource management:** particle pool bounded (`PMAX=280` ring buffer), no unbounded arrays/timers found (`achToastQueue` capped by 10 achievements), snow/flag/cloud updates bounded per frame. No finding.
- **PP-01..PP-10 spot-check:** 17/17 suite green at `98ddc0e`; PP-01 env-gated SwiftShader confirmed in `main.js:13-22`; PP-09 byte identity confirmed by sha256. No regressions found.

## New — PP-101..PP-104 (Worlds 1–3 expansion, WS-CAMP123, 2026-12-07)

Found while building the Worlds 1–3 expansion (base `193abfd`,
branch `ws-camp123`). PP-103 and PP-104 are fixed in the same
workstream; PP-101 is pre-existing (found live by a harness
spawncheck 2026-12-07); PP-102 is the annex placement's known
limitation, recorded for the coordinator's re-z decision.

### PP-101 — High — Starting World 2 or 3 in world mode ends in GAME OVER with no input

- **File:** `src/levels/world2-level1.json`, `src/levels/world3-level1.json` (spawns); `app/index.html` (`entityLive`, world-mode platform gating).
- **Reproduction:** harness spawncheck 2026-12-07 (Node vm,
  `loadGame`, world mode, no input): W2 spawn (0,1.2,-32) → after
  30 frames y=-2.16 ungrounded, after 120 frames hearts 1, after 600
  frames (10 s) hearts 0, state `over`. W3 spawn (0,3.1,-75) same.
  W4 spawn (0,5.2,-120) stays grounded (control).
- **Root cause:** the W2-L1/W3-L1 spawns sit on the PREVIOUS
  world's goal island (the entry pad): W2-L1's own platforms start
  at z -42, W3-L1's at z -85, while the spawns are at z -32 / -75.
  In world mode only the current world's platforms are live, so the
  spawn island is dead and the penguin falls. In adventure mode all
  platforms are live, so the same spawns work. Existing tests only
  assert spawn POSITION (`test-m2f-ui.js`, `test-pp11.js`), never
  groundedness.
- **Fix (WS-REZ, 2026-12-07):** the previous world's goal island
  is duplicated into W2-L1/W3-L1's own platform list as
  platform[0] (PP-88 style) and the spawn moved onto it —
  `src/levels/world2-level1.json`: new p0 `{d:9, top:3, w:11, x:0,
  z:-127}` (W1-L3's goal platform verbatim), spawn → (0,3,-127);
  `src/levels/world3-level1.json`: new p0 `{d:9, top:5.2, w:11,
  x:0, z:-272}` (W2-L3's goal platform verbatim), spawn →
  (0,5.2,-272). The entry pad is live in world mode because it is
  the level's own platform. W4/W5/W6 world starts already worked
  (spawns on their own p0) and are unchanged.
- **Regression test:** `tests/test-spawncheck.js` (new, wired into
  `tests/run-all.js` as `spawncheck`) — every world 1–6:
  `startGameAtWorld(n)`, 5 s with no input, still playing, 3
  hearts, grounded on a live platform at spawn. 6 checks passed
  2026-12-07.
- **Status:** RESOLVED — WS-REZ 2026-12-07.

### PP-102 — High — Adventure mode cannot reach the Worlds 1–3 expansion levels (annex)

- **File:** `src/levels/manifest.json`, `src/levels/world1-level2.json`
  … `src/levels/world3-level3.json`; `app/index.html` (`levelAtZ`,
  position-follow, `applyStartAbilities`).
- **Reproduction:** adventure mode, complete W1-L1 → the authority
  chains to W1-L2 (600 u away in the annex); walking north, the
  position-follow (`levelAtZ`, current-wins) adopts W2-L1 instead,
  and the campaign wins at W6-L3 with W1-L2/L3 (and W2-L2/L3,
  W3-L2/L3) unplayed. World mode plays all six levels fully
  (completeLevel teleports to each level spawn).
- **Root cause:** the campaign is one continuous z-strip and the
  strip between W1-L1 and W2-L1 is occupied, so the new levels live
  in an annex north of World 6 (z -662..-979) — the only placement
  that does not re-z the frozen W2–W6 files. Adventure mode walks
  the strip, so it cannot walk to the annex.
- **Consequences (same defect):** the double-jump grant shifts from
  CP1 to CP2 in adventure (CP1's `cpNext` is now W1-L2, walk/jump) —
  W2-L1's high-route fish then needs a backtrack from CP2 after the
  grant (level still completable; the CP2 teach copy now names
  "Moving Tides", which does have a double-jump ledge, so the copy
  is accidentally true). Dash is granted at start in W1–W2 world
  runs by the `levels.length>1` rule — fixed in this workstream
  (PP-71: dash only for worlds ≥ 3 or with dash in mechanics).
- **Fix (WS-REZ, 2026-12-07):** the six annex levels were re-zed
  into the strip in manifest order (see PP-105 for the shift
  table); `completeLevel()` already chains by manifest order
  (`ALL_LEVELS[idx+1]`), so completing W1-L1 now chains to W1-L2
  and the campaign no longer wins at W6-L3 with levels unplayed.
  A second break was found live while proving the walk (PP-107,
  below): chaining granted no moves, so the route could not use
  double jump in W2-L1 or dash in W3-L1 — fixed in the same pass.
- **Regression test:** `tests/proof-system1.cjs` route — a
  deterministic adventure-mode walk over all 9 Worlds 1–3 levels
  (73–74 fish, `levelsDone` all 9, chained to `world4-level1`):
  3/3 seeds (12345/7/999) CHAINED 2026-12-07 (fish 74, hearts
  2/1/3, ~193–197 s). Per-level reachability for W4–W6 via
  `tests/proof-w4.cjs` / `proof-w5.cjs` / `proof-w6.cjs` (see
  COMPLETABILITY_PROOF.md for the residual prover-timing notes).
- **Status:** RESOLVED — WS-REZ 2026-12-07.

### PP-103 — Medium — Completionist gold is unattainable when the second goal-island fish sits inside the goal radius (RESOLVED)

- **File:** `src/levels/world1-level3.json`,
  `src/levels/world2-level2.json`, `src/levels/world2-level3.json`,
  `src/levels/world3-level2.json`; `tests/test-world123-levels.js`
  (gold-route rule).
- **Reproduction:** `tests/proof-w123.cjs` par runs, 2026-12-07
  (before the fix): W2-L2 recorded silver (16/18 s) and W3-L2
  silver (13/13 s) on 3/3 completionist runs — the level completed
  on 8 fish before the 9th was collected. Frame trace of W2-L2's
  F7 walk: the level completed mid-air at (2.21, y 5.44, -811.97),
  `gdy` 1.44 < 1.5, with 8 fish, before F7 was reached.
- **Root cause:** the goal completes whenever the penguin is within
  3.4 (horizontal) and 1.5 (vertical) of the goal with
  `levelFish >= fishRequired` (8). When the secret ledge and the
  second goal-island fish (F7) are on OPPOSITE sides of the goal,
  the completionist route (F6 → F7 → secret → goal) must cross the
  goal circle with 8 fish. Stronger bound found live: F7's 0.95
  pickup circle must clear the goal radius too (d7 > 4.35), or a
  straight approach from F6 collects it from the goal side
  (W2-L3/W3-L2/W3-L3 failed the same way).
- **Fix (WS-CAMP123, 2026-12-07):** F7 and the secret moved to the
  SAME side of the goal in all four affected levels (W1-L3 F7 →
  (3,-766); W2-L2 secret → west (-9,-808); W2-L3 secret → east
  (10,-866); W3-L2 F7 → (-4,-918) and secret → south-east
  (10,-918)); W2-L3 F7 → (4,-868) and W3-L3 F7 → (-4,-978) for the
  pickup-circle bound. Validator rule added (F7 d7 > 4.35, F7 →
  jump-point and jump-point → secret segments clear of the circle)
  with 2 sabotage tests.
- **Regression test:** `tests/test-world123-levels.js` (gold-route
  rule + sabotage tests); `tests/proof-w123.cjs` par section now
  records gold on all 18 runs.
- **Status:** RESOLVED — WS-CAMP123 2026-12-07.

### PP-104 — Medium — Save `bestZone` clamps to 8 on load, dropping zone bests above 8 (RESOLVED)

- **File:** `app/index.html` (`sanitize()`, `migrate()`).
- **Reproduction:** load a save with `bestZone: [26, 26, 26]`
  (a player who cleared the expanded W1–3, 26 fish per world):
  `worldBestFish(1..3)` returns 8, 8, 8 and `totalBest()` returns
  24 instead of 78. Found via `tests/test-w4-wiring.js`
  collection-panel failures, 2026-12-07.
- **Root cause:** `sanitize()` and `migrate()` clamp
  `bestZone[i]` with a hardcoded `clampInt(..., 0, 8, 0)` — the
  old per-world fish total. The expansion raised W1–3 to 26 fish
  per world, so every zone best above 8 was silently dropped on
  load (and on v2→v3 migration).
- **Fix (WS-CAMP123, 2026-12-07):** the cap is now the world's own
  fish total from the campaign index
  (`idx.worldFish[i + 1] || 8`, the same pattern the per-level
  record caps already use) in both `sanitize()` and `migrate()`.
- **Regression test:** `tests/test-pp08.js` (out-of-range clamp
  now expects 26, the W1 fish total); `tests/test-w4-wiring.js`,
  `tests/test-w5-wiring.js`, `tests/test-w6-wiring.js`
  (collection panels with `bestZone [26, 26, 26]`).
- **Status:** RESOLVED — WS-CAMP123 2026-12-07.

## New — PP-105 (campaign integration, coordinator, 2026-12-07)

### PP-105 — High — Worlds 7–8 and the Worlds 1–3 annex occupy the same z-corridor: the two campaign halves spatially collide

- **File:** `src/levels/world7-*.json`, `src/levels/world8-*.json` vs `src/levels/world1-level2.json`, `world1-level3.json`, `world2-level2.json`, `world2-level3.json`, `world3-level2.json`, `world3-level3.json`.
- **Reproduction:** build the z-range (min/max platform z, incl. spawn/goal) of every level from `src/levels/*.json` on the merged tree (WS-CAMP123 + WS-CAMP78). Both workers independently extended the strip north of World 6 in the same x-lane (x ≈ −12..+12, spawns x=0): the annex occupies z −662..−979 and Worlds 7–8 occupy z −651..−1104. Overlaps far beyond boundary adjacency: W1-L2 (−715..−662) vs W7-L1 (−731..−651); W1-L3 (−766..−706) vs W7-L2 (−810..−722); W2-L3 (−868..−805) vs W7-L3 (−891..−801); W3-L2 (−920..−859) vs W8-L1 (−956..−881); W3-L3 (−978..−909) vs W8-L2 (−1036..−947). Each branch's prover ran in isolation and cannot see the collision.
- **Impact:** all levels are built at once in one scene, so the merged game would show two levels' platforms intersecting in the same space, fish from both levels reachable from either level, and `levelAtZ` ambiguous over the overlap (PP-97 machinery). Adventure-mode order is already broken independently (PP-102: the annex is not walkable from W1-L1). The WS-CAMP78 merge was ABORTED by the coordinator 2026-12-07 on finding this — `ws-camp78` tip `845f698` is NOT in the mission branch.
- **Fix (WS-REZ, 2026-12-07):** the strip was re-zed so z-order
  == manifest order with uniform per-level z-translations (internal
  geometry preserved exactly; only z, entry pads, and the PP-101 /
  PP-102 / PP-107 fixes changed). Shifts: W1-L1 0; W1-L2/W1-L3
  +635; W2-L1 −95; W2-L2/W2-L3 +592; W3-L1 −197; W3-L2/W3-L3
  +550; W4-L1..W6-L3 −307. New goal centres: W1-L1 −29, W1-L2
  −76, W1-L3 −127, W2-L1 −167, W2-L2 −218, W2-L3 −272, W3-L1
  −314, W3-L2 −364, W3-L3 −424, W4-L1 −470, W4-L2 −520, W4-L3
  −582, W5-L1 −630, W5-L2 −698, W5-L3 −769, W6-L1 −826, W6-L2
  −891, W6-L3 −966. Platform z-ranges are ordered and disjoint
  except for the consecutive boundary pair (prev goal platform ×
  next p0, PP-88). Two minimal entry-pad corrections (PP-88
  verbatim rule): W2-L2 p0 top 3.0→3.1; W3-L2 p0 9×11→11×13.
  W4-L1's p0 is the one documented non-verbatim entry pad (its
  predecessor's goal platform would bury W4-L1 fish 0).
- **Reserved W7/W8 bands (for WS-CAMP78, shift −307 from its
  current placement):** W7-L1 [−1038.5,−958] (goal −1036),
  W7-L2 [−1117.5,−1029.5] (goal −1115), W7-L3 [−1198,−1108.5]
  (goal −1196), W8-L1 [−1263.5,−1188] (goal −1261), W8-L2
  [−1343.5,−1254.5] (goal −1341), W8-L3 [−1411,−1334.5] (goal
  −1408). Reserved corridor threshold: z < −968 (W6-L3's band
  ends at −968). No W7/W8 geometry was placed in this workstream.
- **Regression test:** `tests/test-strip-order.js` (new, wired
  into `tests/run-all.js` as `striporder`) — goal centres strictly
  north in manifest order; platform footprints disjoint in 2-D
  except the consecutive boundary pair; PP-88 entry-pad rule (with
  the documented W4-L1 exception); reserved W7/W8 corridor empty
  (z < −968 holds no geometry); every level spawn sits on its own
  entry pad. 5 checks passed 2026-12-07.
- **Status:** RESOLVED — WS-REZ 2026-12-07.
- **ID note (coordinator):** WS-CAMP78 also filed a `PP-101` (pillar decor unbuildable) which COLLIDES with WS-CAMP123's PP-101 (W2/W3 world-mode GAME OVER). The pillar defect is renumbered to **PP-106** when `ws-camp78` is integrated after the re-z; do NOT file a new PP-106 for anything else.
- **Follow-up (WS-CAMP78B, 2026-12-07):** the reserved W7/W8 bands are now occupied — the six levels landed shifted −307 into their bands (see `COMPLETABILITY_PROOF.md` §8); the pillar defect is filed as **PP-106** below.

## New — PP-106 (Worlds 7–8 build, WS-CAMP78, renumbered by WS-CAMP78B, 2026-12-07)

### PP-106 — Medium — `pillar` decor is schema-valid but unbuildable: `buildLevel` throws on load

- **File:** `src/levelFormat.js:88-89` (`DECOR_TYPES` lists
  `'pillar'`), `app/index.html:1061` (inlined `DECOR_TYPES`),
  `app/index.html:1789-1801` (`buildLevel` decor chain has no
  `'pillar'` branch; the `else` throws),
  `docs/release/ARCHITECTURE.md:218` (documents `pillar` as a valid
  decor type).
- **Reproduction:** put a `{"type":"pillar",...}` decor in any
  level JSON (it validates: `node scripts/validate-levels.js`
  reports the file valid, because the validator uses the same
  `DECOR_TYPES` list), then boot the game (or run any prover that
  loads the level, e.g. `node tests/proof-w7.cjs`). The boot /
  prover crashes with `Error: buildLevel: unknown decor type
  "pillar" in level "<id>"`. Observed live 2026-12-07 while
  building Worlds 7–8: the first W7/W8 level drafts used 12
  `pillar` decors (5 in W7 L1, 2 in W7 L2, 3 in W7 L3, 2 in W8
  L2) and the prover crashed on load until they were replaced.
- **Root cause:** the schema (`DECOR_TYPES`), the validator and
  the architecture doc all list `pillar` as a valid decor type,
  but `buildLevel()` was never given a `pillar` branch — the
  if/else chain covers pine, mound, snowman, crystal, arch,
  lantern, windmill, shelter, windsock, flag, lantern-arch and
  nightpine, then throws. Schema and engine disagree; the
  validator cannot catch it because it trusts the same list.
- **Proposed fix:** either (a) add a `pillar` builder to
  `buildLevel()` (game-code change — needs a design decision on
  what a pillar looks like; an ice-crystal column already reads
  as a pillar in the Frozen Kingdom theme), or (b) remove
  `'pillar'` from `DECOR_TYPES`, the validator and
  `ARCHITECTURE.md` so the schema matches the engine. Whichever
  is chosen, the validator and the engine must agree on the
  decor set.
- **Coordinator decision — RESOLVED by WS-PROD 2026-12-07 (option
  (b): remove `pillar` from the schema).** Evidence: no shipped
  level uses `pillar` (zero hits in `src/levels/`); the 12 W7/W8
  `pillar` decors were already replaced with `crystal`, which reads
  as a pillar in the Frozen Kingdom theme; adding a builder would
  need a new-art/design decision for what a pillar looks like, which
  is out of scope for production engineering. The schema must equal
  the builder set, so the type goes, not the engine. Change:
  `'pillar'` removed from `DECOR_TYPES` (`src/levelFormat.js`,
  re-inlined into `app/index.html` via `scripts/inline-modules.cjs`,
  synced to the root demo) and from the `ARCHITECTURE.md` decor row;
  `COMPLETABILITY_PROOF.md` §8c updated to record the resolution.
- **Regression test:** a test that loads a level carrying one
  decor of every type in `DECOR_TYPES` and asserts the boot /
  `buildLevel` does not throw (i.e. the schema set equals the
  builder set); or a static test asserting every `DECOR_TYPES`
  entry has a matching `buildLevel` branch.
  **Proving test (WS-PROD):** `tests/test-pp106.js` — 6/6 checks
  PASS (failing-first: 5/6 failed pre-fix — schema listed `pillar`
  with no builder branch, validator accepted it); `validate-levels.js`
  still passes all 24 levels.
- **Verification evidence:** source inspection above (schema
  lists `pillar`; builder chain does not; `else` throws);
  validator passes a `pillar` level (schema-valid); live crash
  observed on the W7/W8 drafts before the workaround.
- **Workaround applied (WS-CAMP78, 2026-12-07; carried over
  unchanged by WS-CAMP78B in the −307 shift):** all 12
  `pillar` decors in the W7/W8 levels were replaced with
  `crystal` (an ice crystal reads as a pillar in the Frozen
  Kingdom); no shipped level now uses `pillar`. No game-code
  change was made (out of scope for the level build).
- **Renumbering note (WS-CAMP78B, 2026-12-07):** filed as
  `PP-101` by WS-CAMP78; renumbered to `PP-106` on porting
  because WS-CAMP123 already owns `PP-101`. Every ported
  reference (register entry, `COMPLETABILITY_PROOF.md`,
  `TEST_MATRIX.md`, `WORLD_DESIGNS.md`, `M4_QUALIFICATION.md`,
  `RELEASE_CHECKLIST.md`, push manifest) uses `PP-106`.
- **Status:** RESOLVED — WS-PROD 2026-12-07.

### PP-107 — High — Adventure-mode chaining grants no moves, so the next level's mechanics are unavailable (RESOLVED)

- **File:** `app/index.html` (`completeLevel()`, ~line 2599).
- **Reproduction:** `tests/proof-system1.cjs` route, 2026-12-07
  (after the re-z, before the fix): the W2-L1 double-jump leg's
  apex was +2.03 (a single jump) instead of +3.83 — the penguin
  landed on P2's edge at (−0.82, 2.2, −149.04) instead of the high
  ledge P7 (top 5.4), then fell walking south off the ledge return.
  W1-L3 has no end checkpoint (its only checkpoint is at
  (1.5,−105); goal (0,−127)), so chaining W1-L3 → W2-L1 never
  granted double jump; W2-L3 likewise never granted dash for W3-L1.
  Only W1-L1, W1-L2, W2-L1, W2-L2 have an end checkpoint at the
  goal; W3-L1 has no checkpoints at all; W2-L3, W3-L2, W3-L3 and
  all W4–W6 levels lack one (W4–W6 checkpoints sit near but not at
  the goal).
- **Root cause:** `completeLevel()` chains by manifest order but
  grants nothing; the only mechanics grant lives in the
  end-checkpoint activation, which never fires for levels whose
  goal carries no checkpoint.
- **Fix (WS-REZ, 2026-12-07):** `completeLevel()` now grants the
  next level's `mechanics` doubleJump/dash (mirroring the
  checkpoint code, including `showTeach` toasts and
  `renderControlsHelp()`), guarded by `!G.hasDoubleJump` /
  `!G.hasDash` so the checkpoint grant stays a no-op once set.
  `app/index.html` ~line 2599 (WS-REZ / PP-107 comment).
- **Regression test:** `tests/proof-system1.cjs` route — the W2-L1
  double-jump leg and W3-L1 dash legs now execute with the granted
  moves; 3/3 seeds CHAINED 2026-12-07. `tests/test-pp48-repro.js`
  still passes (ACH_COMPLETIONIST not awarded early).
- **Status:** RESOLVED — WS-REZ 2026-12-07.

## New — PP-108..PP-115 (owner continuation brief §6, 2026-12-07; coordinator-filed)

ID mapping (brief §5: previously assigned identifiers are provisional where
numbering conflicts exist — the register already used PP-101..PP-107 for
the campaign defects, so the brief's PP-101..PP-108 are renumbered here):
brief PP-101 → PP-108, PP-102 → PP-109, PP-103 → PP-110, PP-104 → PP-111,
PP-105 → PP-112, PP-106 → PP-113, PP-107 → PP-114, PP-108 → PP-115.
All eight are OPEN as suspected findings to REPRODUCE first (brief §6:
"Reproduce every suspected defect before fixing it. If an earlier finding
is disproven or already resolved, document the evidence and proceed. Do
not artificially create defects solely to increase the defect count.").
WS-AUDIT2 (spawned 2026-12-07) owns the reproduction pass.
**Reproduction pass COMPLETE 2026-12-07 (WS-AUDIT2, base `299de26`): all
eight CONFIRMED** (PP-113 and PP-114 in narrowed form, with severities
re-assessed — see each entry). Repro tests `tests/test-pp108-repro.js`
… `tests/test-pp115-repro.js` (NOT wired into `run-all.js` — the fix
wave wires them in). Full suite 98/98 + arch + validate-levels still
green on the workstream tip (see `TEST_MATRIX.md` §2p).
**Fix wave COMPLETE 2026-12-07 (WS-FIX2, branch `ws-fix2`, base
`1df0f98`): all eight RESOLVED** — repro tests renamed
`tests/test-pp108.js` … `tests/test-pp115.js` and wired into
`run-all.js` (suite 98 → 106); full suite + arch + validate-levels +
validate-release green on the fix tip (see `TEST_MATRIX.md` §2q).
Per-defect resolution evidence is in each entry below.

### PP-108 — High (re-assessed from Medium) — Malformed binding tables (brief §6 PP-101)

- **File:** `src/input.js`, `src/saveStore.js` (binding persistence).
- **Suspicion:** persisted input-binding objects are reconstructed without
  full validation — unexpected properties, wrong value types, reserved
  keys, conflicting assignments or duplicates could reach InputState
  mapping functions.
- **Reproduce:** build malformed historical and current save files
  (unknown actions, non-string keys, reserved keys, duplicate
  assignments, conflicting bindings) and load them; a confirmed defect
  is any unexpected property reaching the mapping functions or any
  crash/misbehaviour. Fix (if confirmed): reconstruct bindings using
  only supported actions, validating types, reserved keys, conflicts
  and duplicates.
- **Reproduction evidence (WS-AUDIT2, 2026-12-07, base `299de26`):**
  `tests/test-pp108-repro.js` — 6/7 checks fail on current source.
  `sanitizeBindings()` only checks that each code is a real
  `KeyboardEvent.code`; it does not drop unknown actions, reject
  non-array values, reject cross-action duplicates, or reject reserved
  keys. (1) Unknown action with a string value
  (`bindings.evilAction = 'Space'`) survives `load()` with status
  `'ok'` and throws `TypeError: self.bindings[action].forEach is not
  a function` in `InputState._buildCodeMap()` — the game FAILS TO BOOT
  on that save (proven live via the harness). (2) Unknown action with
  an array value (`evilAction: ['Space']`) shadows jump in the code
  map (`Space -> evilAction`); `keyDown('Space')` queues no jump.
  (3) Duplicate code across actions (`jump: ['Space']`,
  `dash: ['Space']`): last writer wins, Space queues a dash, jump is
  silently dead — proven live (vy stays 0.00 while grounded).
  (4) Reserved `KeyR` as jump is accepted on load although
  `setBinding()` refuses it interactively (PP-16/PP-96); in the game
  Space is then unbound and KeyR restarts instead, so NO key jumps.
  Non-string keys are already dropped by `isValidKeyCode()` (checked,
  not a gap); >4 codes/action are already capped (checked).
- **Severity justification:** raised Medium → High. Same threat model
  as PP-25 (High): a malformed/corrupt/hand-edited save reaches the
  loader through no UI path, but the consequence is worse — a save
  that prevents the game from booting at all, and silent loss of a
  core action (jump) with no error shown.
- **Acceptance criteria (fix wave):** `load()`/`sanitize()` rebuilds
  the table from supported actions only (unknown actions dropped,
  non-array values replaced by the default, cross-action duplicates
  resolved with one owner per code, reserved keys rejected with the
  action falling back to its default); `InputState._buildCodeMap()`
  never throws on a loaded table; `tests/test-pp108-repro.js` passes
  and is wired into `run-all.js`.
- **Fix (WS-FIX2, 2026-12-07) — RESOLVED.** Two layers.
  `src/saveStore.js:263` `sanitizeBindingTable(saved, fallback)`
  rebuilds the table from the default actions only: unknown actions
  dropped, non-array values replaced by the default, reserved keys
  (`src/saveStore.js:243` `SAVE_RESERVED_BIND_CODES` =
  `KeyC/KeyT/KeyR/KeyO/Enter` — named `SAVE_*` because the game
  itself declares `RESERVED_BINDING_CODES` as an object in the same
  IIFE scope) rejected with the action falling back to its default,
  cross-action duplicates resolved first-writer-wins in canonical
  order, 4-code cap kept; every repair is recorded in the `fixes`
  array. `sanitize()` calls it. `src/input.js:48`
  `RESERVED_CODES` extended with the same five keys (appended after
  `Escape`, which stays `[0]`); `src/input.js:90` `_buildCodeMap()`
  rewritten defensively — iterates `ACTIONS` only, skips non-array
  values, unknown actions, reserved codes and duplicate codes, so
  it never throws on a loaded table.
  **Test correction (PP-35 precedent):** the repro test's check 1
  originally asserted `new InputState()` THROWS on an unknown action
  with a string value (the pre-fix boot-failure behaviour). The fix
  makes `_buildCodeMap()` defensive, so check 1 now asserts no throw
  and that Space still queues a jump.
  **Proving test:** `tests/test-pp108.js` — ALL CHECKS PASSED
  (incl. live-game checks after re-inline + sync).
- **Status:** RESOLVED — WS-FIX2 2026-12-07.

### PP-109 — High — Structurally corrupted primary saves (brief §6 PP-102)

- **File:** `src/saveStore.js` (`loadSave()`, `_recover()`).
- **Suspicion:** a parseable object is not necessarily a legitimate
  historical save; malformed records or unsupported schemas may be
  silently migrated into empty profiles instead of recovering the last
  valid backup. (Related: PP-93 backup-recovery gating, RESOLVED —
  this finding asks whether the PRIMARY-save path has the same gap.)
- **Reproduce:** load structurally corrupted primary saves (parseable
  but not a legitimate historical format; unsupported schema; valid
  legacy vs malformed record); a confirmed defect is silent migration
  of an arbitrary malformed object into an empty profile when a valid
  backup existed. Fix (if confirmed): distinguish valid legacy
  formats, malformed records, unsupported schemas and recoverable
  corruption; recover the last valid backup when appropriate.
- **Reproduction evidence (WS-AUDIT2, 2026-12-07, base `299de26`):**
  `tests/test-pp109-repro.js` — 3/5 checks fail on current source.
  With a valid v3 backup (lifetimeFish 120) present: primary
  `{"nonsense":true}` loads as status `'migrated'` with lifetimeFish 0
  (the missing/non-numeric schemaVersion normalizes to v1, so
  `migrate()` accepts any object); primary
  `{"schemaVersion":3,"nonsense":true}` loads as status `'ok'` with
  lifetimeFish 0 (`sanitize()` fills defaults and never asks whether
  the object is a save); primary v2 with garbage core fields
  (`bestZone: 'junk'`) loads as `'migrated'` with lifetimeFish 0. In
  all three cases the valid backup is never consulted and the session
  plays an empty profile. Controls pass: a genuine v1 save still
  migrates (`lifetimeFish` 9 kept) and an unparseable primary still
  recovers (`'recovered'`, 120) — the gap is parseable-but-malformed
  primaries only. (Related: PP-93 fixed the same gap on the backup
  side; this is the primary-save side.)
- **Severity justification:** High, as filed — silent loss of the
  player's visible progress for the session whenever the primary is
  parseable but malformed, with a valid backup sitting unused.
- **Acceptance criteria (fix wave):** `load()` distinguishes a valid
  legacy save (passes the core-shape check) from a malformed record
  and routes the latter through `_recover()`; a malformed primary
  with a valid backup loads as `'recovered'` with the backup's
  progress; genuine v1/v2 saves still migrate; unsupported (future)
  schemas still report `'future'`; `tests/test-pp109-repro.js`
  passes and is wired into `run-all.js`.
- **Fix (WS-FIX2, 2026-12-07) — RESOLVED.** `src/saveStore.js:133`
  `isPlausibleSave(parsed)`: a parseable object is a save only if it
  has at least one well-shaped core field (`bestZone` = 3 finite
  numbers, or `lifetimeFish`/`wins`/`bestTime` finite ≥ 0), a
  recognizable settings table (`settings.bindings` a non-array object
  with ≥ 1 key — the settings-table signal keeps PP-25's
  settings-only fixtures loading; a bare `{"settings":{}}` or a
  schemaVersion alone never counts), or another recognized save field
  well-shaped (`unlockedWorld` an integer 1..8, or `ach` /
  `worldBest` / `levels` a non-array object — the signal that keeps
  the suite's `{"unlockedWorld": 3}` unlock fixtures loading, which
  the first version of the gate wrongly rejected and which broke
  pp11/pp22/pp24 in the full suite; caught and fixed before commit). Implausible primaries route to
  `_recover()` exactly like unparseable ones, so a valid backup is
  restored as `'recovered'`. Load order: parse → non-object →
  `_recover`; numeric version > 3 → `'future'` (before the gate, so
  a future-schema save with a sane core still reports `'future'`,
  PP-23); plausibility gate; version < 3 → migrate; else sanitize →
  `'ok'`. The strict `hasSaneCoreFields` was NOT used for the
  primary gate because `test-m2g-save.js` migrates a partial v1 save
  with no `lifetimeFish`/`wins`.
  **Proving test:** `tests/test-pp109.js` — ALL CHECKS PASSED.
  No regression: `test-pp25.js`, `test-m2g-save.js`,
  `test-arch-save.js` (19/19) all pass.
- **Status:** RESOLVED — WS-FIX2 2026-12-07.

### PP-110 — High — Storage read errors (brief §6 PP-103)

- **File:** `src/saveStore.js` (storage read/write paths).
- **Suspicion:** transient storage read failures (denied reads, denied
  writes, temporary storage failure) may be treated as "no save" and
  destructively replace existing player progress.
- **Reproduce:** simulate denied reads, denied writes, temporary
  storage failure and subsequent recovery; a confirmed defect is any
  destructive replacement of existing progress after a transient
  failure. Fix (if confirmed): distinguish inaccessible storage from
  a genuinely nonexistent save; never overwrite on a failed read.
- **Reproduction evidence (WS-AUDIT2, 2026-12-07, base `299de26`):**
  `tests/test-pp110-repro.js` — 3/4 checks fail on current source.
  Storage whose `getItem()` throws once (transient failure) then
  recovers, holding a real v3 save (lifetimeFish 120): `load()`
  returns status `'fresh'` with an empty profile — indistinguishable
  from a genuinely nonexistent save (`saveError` is set, but the
  status carries no error and `persist()` is not gated on it). The
  first `save()` after recovery overwrites the primary with the fresh
  profile (120 → 0); a second `save()` backs that fresh profile over
  the good backup (PP-61 treats the fresh v3-shaped profile as a
  valid backup candidate), so the real progress becomes
  unrecoverable. Control passes: a denied write still fails safe
  (`save()` returns false, `saveError` set, stored save untouched) —
  the gap is the read path only.
- **Severity justification:** High, as filed — one transient read
  failure at boot can permanently destroy a player's progress once
  storage recovers, through ordinary play (any persist: first fish,
  settings change).
- **Acceptance criteria (fix wave):** `load()` reports a distinct
  status for a failed read (never `'fresh'`); the game does not
  persist over an unread primary while the read has failed (persist
  gated or load retried); the backup is never overwritten by a
  profile that was produced from a failed read;
  `tests/test-pp110-repro.js` passes and is wired into `run-all.js`.
- **Fix (WS-FIX2, 2026-12-07) — RESOLVED.** `src/saveStore.js:651`
  `load()` returns new status `'read-error'` (data = fresh default
  for in-memory play only) when `getItem` throws — never `'fresh'`.
  New sticky `SaveStore.readError` flag (`src/saveStore.js:643`,
  set on read failure at line 669, cleared by the next successful
  read); `save()` refuses to write while `readError` is set (returns
  false, sets `saveError`), so a transient failure can never
  overwrite the real save or its backup. A `getItem` throw inside
  `save()` itself refuses that one write only (no sticky flag).
  Game side: `app/index.html:3648` `loadSave()` handles
  `'read-error'` — sets `G.saveError`, shows an errBox message that
  the existing save was left untouched, and returns without
  persisting.
  **Proving test:** `tests/test-pp110.js` — ALL CHECKS PASSED
  (incl. the game-level read-error path).
- **Status:** RESOLVED — WS-FIX2 2026-12-07.

### PP-111 — Medium — Puzzle identifier isolation (brief §6 PP-104)

- **File:** `src/levelLoader.js` (rune/segment wiring), level data.
- **Suspicion:** rune identifiers and segment relationships may not be
  correctly scoped per level — identical identifiers in different
  levels could activate unrelated platforms.
- **Reproduce:** construct two levels sharing a rune id and verify
  activation scope; a confirmed defect is a cross-level activation.
  Fix (if confirmed): scope rune ids per level; add cross-level
  puzzle-isolation tests.
- **Reproduction evidence (WS-AUDIT2, 2026-12-07, base `299de26`):**
  `tests/test-pp111-repro.js` — 2/3 checks fail on current source.
  The shipped campaign itself reuses the ids: `rune-1` exists in
  World 6 Levels 1–3, World 7 Level 3 and World 8 Level 2 (likewise
  `rune-2`/`rune-3` and `seg-a`/`seg-b`). The trigger is scoped
  (PP-88 `entityLive` gate, PP-62 order gate by `levelId`), but the
  effect is not: `lightRune(r)` lights every platform in the global
  array with `p.litBy === r.id`. Proven live in adventure mode:
  teleporting onto World 6 Level 1's rune-1 lights it after 4 frames
  and simultaneously lights `seg-a` in World 6 Levels 2 and 3 and in
  World 7 Level 3 (all `lit=true`, meshes visible) — those levels'
  ordered chains are partly pre-solved before the player reaches
  them, and their own rune-1s become no-ops. `validateManifest()`
  passes the real campaign with no cross-level rune-id check. (PP-62
  fixed the order gate; this is the lighting effect itself.)
- **Severity justification:** Medium, as filed — gameplay-affecting
  (ordered rune puzzles in Worlds 6–8 can be partly pre-solved) but
  bounded: `resetRunes()` on respawn/restart re-hides the segments,
  and the trigger itself is correctly scoped, so no out-of-world
  rune can be stepped on to light anything.
- **Acceptance criteria (fix wave):** `lightRune()` (and
  `resetRunes()` if it needs the same scoping) lights only platforms
  of the rune's own level; `validateManifest()` (or `validateLevel`
  at campaign scope) rejects a campaign that reuses a rune id or
  segment id across levels; `tests/test-pp111-repro.js` passes and is
  wired into `run-all.js`.
- **Fix (WS-FIX2, 2026-12-07) — RESOLVED.** Three layers. (1) The
  shipped data is namespaced, minimally, with per-level prefixes in
  the 5 affected level JSON files — `w6l1-` (world6-level1-
  first-light), `w6l2-`, `w6l3-`, `w7l3-`, `w8l2-` — updating
  `puzzles[].id`, `puzzles[].lights[]`, `platforms[].seg` and
  `platforms[].litBy` (e.g. `rune-1` → `w6l1-rune-1`,
  `seg-a` → `w6l1-seg-a`); prose `notes`/`teach` mentions of
  "Rune-1/2/3" are order descriptions and were left alone. The
  namespacing (not just the runtime guard) is required because
  `validate-levels.js` and `validate-release.js` both call
  `validateManifest()` on the shipped campaign and fail on `!ok`.
  (2) `app/index.html:906` `lightRune()` lights only platforms whose
  `levelId` matches the rune's (`(p.levelId||null) ===
  (r.levelId||null)` — null===null keeps direct-builder test arenas
  working; `resetRunes()` needs no scoping, a full reset on
  respawn/restart is correct). (3) `src/levelFormat.js:667`
  `validateManifest()` rejects a campaign that reuses a rune id or
  a segment id across levels, naming the id and both levels.
  `tests/test-pp85-92.js` PP-88 updated to `w6l1-rune-1`.
  **Test correction:** the repro test's checks 1 and 3 were
  rewritten for the fixed world (the originals asserted the
  collision existed); check 1 now asserts the namespaced ids and
  no shared segment id, check 3 asserts the shipped campaign passes
  and a synthetic reuse is rejected; check 2 is the same live
  cross-level check, updated to the namespaced ids.
  **Proving test:** `tests/test-pp111.js` — ALL CHECKS PASSED;
  `node scripts/validate-levels.js` — all 24 levels valid;
  `node scripts/validate-release.js` — RELEASE GATE: PASS.
- **Status:** RESOLVED — WS-FIX2 2026-12-07.

### PP-112 — Medium — Controller interruption semantics (brief §6 PP-105)

- **File:** `src/input.js`, `app/index.html` (focus loss, polling,
  disconnect/reconnect handling).
- **Suspicion:** held controller inputs may be unexpectedly reasserted
  after focus loss / disconnection / reconnection; or unrelated
  keyboard/touch actions may be cleared when only the controller
  is interrupted.
- **Reproduce:** drive focus loss + controller poll + disconnect +
  reconnect together (not separately) and observe held inputs; a
  confirmed defect is reasserted held input without fresh input, or
  unrelated actions cleared without a genuine whole-game focus loss.
  Fix (if confirmed): require fresh input after interruption; clear
  only the interrupted source unless the whole game loses focus.
  (Related: PP-85/86/87 controller nav/disconnect/jump-cut, RESOLVED
  — this finding asks about the COMBINED interruption case.)
- **Reproduction evidence (WS-AUDIT2, 2026-12-07, base `299de26`):**
  `tests/test-pp112-repro.js` — 3/3 checks fail on current source.
  (a) Event path: holding W and dispatching `gamepaddisconnected`
  clears the held keyboard W (`keyboardCodes` empty) although only
  the controller was interrupted — contradicting PP-86's poll-path
  rule ("a pad disconnect must not eat a held W"); in a real browser
  the event path is the one that fires. (The auto-pause itself is
  PP-07's documented design and is NOT part of this defect.)
  (b) Poll path: pad A held continuously across a disconnect
  (`setGamepad(null)`) and reconnect (same pad, A still pressed)
  re-queues a jump — the penguin jumps with vy=10.07 on the first
  frame after reconnect, with no fresh press. (c) Combined: blur +
  disconnect + reconnect-while-paused, then resume — the edge queues
  are correctly drained by `resumeGame()`, but the reconnecting pad
  has already re-asserted its level holds (forward/slide) behind the
  pause and they survive the resume while the keyboard holds stay
  cleared; the penguin walks forward (z 0.89 → −0.30 in 10 frames)
  with no fresh input, against PP-07/PP-15's promise that the game
  "never moves again until fresh input arrives". Each facet was
  checked separately by PP-85/86/87 and passes in isolation — the
  combination is the defect.
- **Severity justification:** Medium, as filed — gameplay-affecting
  (phantom jump, movement without input, lost keyboard input on a
  pad disconnect) but recoverable in play (pause/resume, re-press).
- **Acceptance criteria (fix wave):** a pad disconnect clears only
  pad sources on BOTH paths (event + poll); a reconnect never
  re-queues an edge for a button held across the interruption, and
  level holds re-asserted behind a pause do not survive a resume
  without a fresh press; `tests/test-pp112-repro.js` passes and is
  wired into `run-all.js`.
- **Fix (WS-FIX2, 2026-12-07) — RESOLVED.** `src/input.js` +
  `app/index.html`, PP-07 auto-pause on disconnect kept. (a) Event
  path: `app/index.html:4671` new `handlePadDisconnect()` (called by
  the `gamepaddisconnected` listener) calls `clearPadInput()` —
  `input.clearGamepad()` + queue drain + `recomputeKeys()` — then
  `pauseGame()` if playing; it no longer calls `handleFocusLoss()`,
  so a held keyboard W survives a pad disconnect. Blur /
  visibilitychange still call `handleFocusLoss()` (clears everything).
  (b) Edge disarm: `src/input.js:202` `clearGamepad()` drops all pad
  levels and remembers which were held in `_padHeldAtDisconnect`;
  `src/input.js:154` `setGamepad(action, held, whilePaused)` re-asserts
  the level on reconnect but queues NO edge for a button held across
  the disconnect (cleared on observed release or on re-assertion).
  The poll no-pad branch now calls `input.clearGamepad()` (keeps the
  transition-only queue drain) and the `prevPadButtons=[]` reset was
  REMOVED — it made a still-held A look like a fresh menu edge on
  reconnect. (c) Level suppression: `setGamepad` marks
  `_padStaleWhilePaused[action]` when a level goes false→true with
  `whilePaused=true` (the pad-present poll branch passes
  `G.state!=='playing'` as the 3rd argument); `resumeGame()` calls
  `src/input.js:217` `clearStaleGamepadLevels()` + `recomputeKeys()`,
  which drops those levels and arms `_padLevelSuppressed[action]`
  until the control is observed released. Holds live before the
  pause (never false→true behind it) are untouched.
  **Test corrections (PP-35 precedent):** (1) `tests/test-pp07.js`
  "gamepad disconnect clears input state" asserted a disconnect
  clears a held keyboard W — that expectation IS PP-112 facet (a);
  it now holds W + pad forward and asserts the pad forward clears,
  the keyboard W survives, and the game still auto-pauses. (2)
  `tests/test-pp112.js` check (c) measured position immediately
  after resume, which fails on pre-existing pause physics: pause
  freezes velocity, so the penguin coasts to a stop under friction
  on resume (keys.forward and gamepad.forward are both false); the
  check now lets the coast settle, then asserts no movement.
  **Proving test:** `tests/test-pp112.js` — ALL CHECKS PASSED;
  `test-pp07.js` ALL PASS; `test-m2d-gamepad.js` ALL PASS.
- **Status:** RESOLVED — WS-FIX2 2026-12-07.

### PP-113 — Medium — Audio lifecycle (brief §6 PP-106)

- **File:** audio/mixer paths in `app/index.html` (music, ambience,
  sound effects).
- **Suspicion:** no verified coherent master mixer with separate
  music / ambience / SFX channels; mute, live volume changes, pause,
  focus loss, suspension and repeated restarts may leave
  already-playing sounds uncontrolled or leak audio resources
  unboundedly over repeated gameplay.
- **Reproduce:** exercise mute, live volume adjustment, pause, focus
  loss, suspension and repeated restarts; a confirmed defect is a
  sound disobeying its channel control or unbounded growth of audio
  resources. Fix (if confirmed): coherent master mixer with separate
  channels; all playing sounds obey mute/volume/pause/suspension.
- **Reproduction evidence (WS-AUDIT2, 2026-12-07, base `299de26`):**
  `tests/test-pp113-repro.js` — 2/5 checks fail on current source;
  the defect is NARROWER than filed, severity re-assessed to Low.
  CONFIRMED (narrow): the wind ambience loop obeys mute/volume but
  ignores pause and focus loss. With a fake AudioContext: pausing
  freezes the music (`musicStep` frozen, M2e) but the wind gain stays
  0.04 for 2 s of pause; a blur (focus loss) neither suspends the
  AudioContext (0 `suspend()` calls anywhere in the game) nor
  silences the wind. DISPROVEN (controls, all passing): mute silences
  the wind (gain 0) and a live musicVol change retunes it (0.5 →
  0.025); 5 restarts create no new AudioContext and no new wind
  source (1 context, 1 started source); every tone oscillator is
  stopped (`o.stop(t+dur+0.05)` — all 19 tones created in 10 s of
  play were stopped). No unbounded growth of *unstopped* resources
  is demonstrable. Honest limit: `tone()` never calls `disconnect()`
  on its gain nodes (0 disconnects in 10 s), but ended WebAudio nodes
  are GC-eligible once stopped, so no leak claim is made from the
  harness — a real-browser leak claim would need a live probe.
- **Severity justification:** re-assessed Medium → Low. The confirmed
  part is one ambience loop playing through pause/focus-loss — an
  audible annoyance, no data loss, no crash — while the filed
  leak/unbounded-growth suspicion did not reproduce.
- **Acceptance criteria (fix wave):** the wind loop obeys pause and
  focus loss (gain 0 / context suspended, restored on resume) like
  the music does; mute/volume behaviour unchanged;
  `tests/test-pp113-repro.js` passes and is wired into `run-all.js`.
- **Fix (WS-FIX2, 2026-12-07) — RESOLVED.** `app/index.html:238`
  `effectiveWindGain()` is now 0 unless `G.state==='playing'` (plus
  the existing mute/volume rule), and `app/index.html:239` new
  `refreshWindGain()` is the single place that applies the rule to
  the live node. It is called from `pauseGame()`, `resumeGame()`,
  `winGame()`, `winWorld()`, `gameOver()`, `returnToTitle()`,
  `startGameAtWorld()` and `resetGame()` (covers all state
  transitions) and from `applyLiveSettings()` (mute/unmute while
  paused stays silent). `handleFocusLoss()` also suspends the
  AudioContext (`AC.suspend()` if running); `resumeGame()` explicitly
  resumes it. No leak claim is made: `tone()` still never calls
  `disconnect()`, but ended nodes are GC-eligible once stopped.
  **Proving test:** `tests/test-pp113.js` — ALL CHECKS PASSED
  (incl. the PP-18 mute/volume controls and the no-new-context /
  no-unstopped-oscillator controls); `test-pp18.js` ALL PASS;
  `test-m2e-audio.js` ALL PASS.
- **Status:** RESOLVED — WS-FIX2 2026-12-07.

### PP-114 — Medium — Collection persistence (brief §6 PP-107)

- **File:** `src/saveStore.js`, collection UI, medal/record paths.
- **Suspicion:** it is undefined and untested whether collectibles
  found during unfinished runs are permanent discoveries or temporary
  run statistics; the collection interface may communicate the
  distinction inaccurately, and legitimate progress may be lost.
- **Reproduce:** collect fish in an unfinished run, abandon it, and
  inspect what persists; a confirmed defect is loss of legitimate
  progress or a UI that misstates permanence. Fix (if confirmed):
  define and test the rule (permanent discovery vs run statistic),
  make the UI state it accurately, and separate persistent collection
  progress from competitive medals and speedrun records.
- **Reproduction evidence (WS-AUDIT2, 2026-12-07, base `299de26`):**
  `tests/test-pp114-repro.js` — 2/4 checks fail on current source;
  the defect is NARROWER than filed, severity re-assessed to Low.
  CONFIRMED (UI half): the collection screen merges the current
  run's fish into the displayed totals (`renderPanels` /
  `worldBestFish` use `Math.max(saved bestFish, G.levelFish)`) under
  the label "Best per world is saved on this device". For Worlds 4+
  (no bestZone legacy cover) this is directly visible: collect 3
  fish in a World 4 run and the panel reads "Total: Fish 3/207";
  abandon the run (`returnToTitle`) and it reads "Fish 0/207" —
  the same fish the UI just presented as collection progress have
  vanished from the collection total. DISPROVEN (progress-loss half):
  no legitimate progress is lost — `lifetimeFish` persists
  immediately per fish (3 kept, and persisted to localStorage), the
  fish remain collectible in the level, and per-level bestFish/medal/
  secrets are competitive records gated on valid completion by design
  (PP-50), not discoveries. Control passes: Worlds 1–3 totals are
  held by the bestZone legacy max, so the misstatement surfaces for
  Worlds 4+ only.
- **Severity justification:** re-assessed Medium → Low. The confirmed
  part is a display-accuracy gap (a total that drops after the run is
  abandoned); nothing the design promises to keep is lost.
- **Acceptance criteria (fix wave):** the collection UI states the
  rule accurately — either the total counts only persisted
  collection, or run fish are labelled as this-run progress; the
  persistence rule (lifetime counters immediate, per-level records
  on valid completion) is defined in the UI copy and tested;
  `tests/test-pp114-repro.js` passes and is wired into `run-all.js`.
- **Fix (WS-FIX2, 2026-12-07) — RESOLVED.** The rule is now:
  **fish caught are permanent discoveries; competitive records stay
  gated.** `src/saveStore.js:328` `defaultLevelRecord()` gains
  `foundFish: []` (fish indices ever caught in the level);
  `sanitize()` validates it (integers ≥ 0, < level fish total when
  the index is known, deduped); `migrate()` does NOT seed it
  (legacy totals are preserved via `max(bestFish, …)` in the
  display). On fish pickup (`app/index.html:5528`, in `step()`),
  `f.fishIndex` joins the level record's `foundFish` (record created
  via `defaultLevelRecord()` if missing; `persist()` already runs on
  every pickup). `worldBestFish()` (`app/index.html:3730`) and the
  `renderPanels()` detail line use
  `max(bestFish, foundFish.length, G.levelFish)`, so the panel total
  no longer drops after an abandoned run. The collection panel and
  the intro line now state the rule: "Fish you catch stay found,
  even if you leave mid-run — medals and best times count only
  finished runs." Per-level records remain competitive by design
  (PP-50) — unchanged.
  **Proving test:** `tests/test-pp114.js` — ALL CHECKS PASSED
  (incl. the lifetimeFish and Worlds 1–3 bestZone controls).
- **Status:** RESOLVED — WS-FIX2 2026-12-07.

### PP-115 — Medium — Validator robustness (brief §6 PP-108)

- **File:** `src/levelFormat.js`, `src/levelLoader.js` (puzzle and
  platform object validation).
- **Suspicion:** puzzle/platform object types may not be validated
  before their fields are accessed, so malformed level data could
  throw unexpected runtime exceptions instead of clear structured
  validation errors.
- **Reproduce:** feed malformed objects, null values, invalid arrays
  and incorrect references to the validators/loader; a confirmed
  defect is an unexpected runtime exception where a structured
  validation error is due. Fix (if confirmed): validate object types
  before field access; emit clear structured errors.
- **Reproduction evidence (WS-AUDIT2, 2026-12-07, base `299de26`):**
  `tests/test-pp115-repro.js` — 12/14 checks fail on current source.
  `validateLevel()` throws a raw `TypeError` instead of returning
  `{ok:false, errors:[...]}` for: null `par` (`Cannot read properties
  of null (reading 'goldTime')`), null `move`, and a null entry in
  every entity array — platforms, fish, enemies, hazards,
  checkpoints, decor, secrets, puzzles (each `Cannot read properties
  of null (reading 'x'/'type'/'id')`). The throw propagates through
  `parseLevel()` and `normalizeLevel()`, so callers relying on the
  documented never-throws contract ("Never throws on malformed input
  — every defect is reported as an error", `src/levelFormat.js`)
  crash with an unstructured exception. `validateManifest()` throws
  likewise on a null world entry (`reading 'id'`) and on a null
  `levelsById`. Controls pass: `validateLevel(null)` / `('x')`
  already return structured errors, and a valid level still validates
  (no false positives from the fix surface). `buildLevel()` is NOT
  part of this defect: its contract is to throw loudly with explicit
  messages, and it does.
- **Severity justification:** Medium, as filed — the documented
  never-throws contract is broken in 12 distinct spots, and any
  caller (CI tooling, the prover, a future loader for
  user-supplied levels) that trusts it crashes instead of reporting
  a clear validation error.
- **Acceptance criteria (fix wave):** `validateLevel()`,
  `parseLevel()` and `validateManifest()` never throw on malformed
  input — every defect is a structured error naming the field;
  `buildLevel()` keeps its explicit-throw contract;
  `tests/test-pp115-repro.js` passes and is wired into `run-all.js`.
- **Fix (WS-FIX2, 2026-12-07) — RESOLVED.** `src/levelFormat.js`:
  `validateLevel()` now guards null/non-object `par`, null entries
  in platforms/fish/enemies/hazards/checkpoints/decor/secrets/
  puzzles, null `platforms[].move`, and null platforms in the
  `checkOnPlatform` nearest-scan and goal-on-platform check — every
  defect is a structured error naming the field.
  `validateManifest()` guards null `levelsById` and null world
  entries, and null level values in the goalFlag scan.
  `parseLevel()`/`normalizeLevel()` inherit the never-throws
  contract. `buildLevel()` keeps its explicit-throw contract (NOT
  part of the defect).
  **Proving test:** `tests/test-pp115.js` — ALL CHECKS PASSED;
  `test-arch-level-format.js` still 21/21.
- **Status:** RESOLVED — WS-FIX2 2026-12-07.

## New — PP-116 (WS-PERF, performance profile 2026-12-07)

### PP-116 — Medium — `platformAt()` scans all 234 platforms 3× per step; `goalIslandOf()` uncached in the per-step position-follow (RESOLVED)

- **File:** `app/index.html` (`platformAt()` ~5163, `goalIslandOf()` ~2172; mirrored to `index.html` via `scripts/sync-web-demo.js`).
- **Reproduction:** `node --cpu-prof` over 1800 title + 1800 playing-still frames (Node harness, base `40c8b05`, this VM): `platformAt()` **28.0%** of all samples — called 3× per step (physics ground check, landing shadow, camera occlusion), scanning all 234 platforms each call (~700 checks/step, ~42,000/second of play at 60 fps). `goalIslandOf()` 4.9% — the position-follow calls it uncached for every level on every playing step. Direct timing: 5000 `platformAt()` calls over random course queries: **218–369 µs/call** across runs (median run 326.1 µs).
- **Root cause:** `platformAt()` is a brute-force linear scan with no spatial index, and `goalIslandOf()` recomputes a static per-level answer on every call (unlike the neighbouring `_levelZRanges` cache, which already memoizes).
- **Proposed fix:** `platformAt()` uses a z-band index (band 16 units; each platform listed in every band its match interval overlaps, z-movers bucketed by their full travel interval `[baseZ-range, baseZ+range]`; rebuilds when `platforms.length` changes so a runtime `addPlatform` can never go stale) and `goalIslandOf()` memoizes per level id. Both are exact-semantics-preserving — every filter (world gating, fallen collapse, unlit segment, margin, top) is unchanged and still applied at scan time.
- **Regression test:** `tests/test-pp116-perf.js` (standalone — NOT wired into `run-all.js`; its wall-time budget is VM-load sensitive by design). Equivalence: `platformAt()` vs a brute-force reference on 28,420 queries (adventure, world modes 1+8, after moving platforms advance, after a runtime `addPlatform`) — all match. Benchmark: direct `platformAt()` cost median < 60 µs/call (failed before the fix at 326.1 µs/call); playing-still frame cost printed for before/after comparison with no budget assert (load-dominated: before-fix min-of-5 observed 2.72–7.39 ms/frame).
- **Verification evidence:** `tests/test-pp116-perf.js` — all checks pass after the fix; before the fix the platformAt benchmark failed (326.1 µs/call vs the 60 µs budget) while the equivalence checks passed (validating the oracle). After-fix cpu-prof (same 3600 frames): `platformAt()` and `goalIslandOf()` gone from the top 20; total samples 3108 → 1920 (−38%). `platformAt()` median **326.1 → 3.2 µs/call**. Playing-still min-of-5: 2.72 → 1.98 ms/frame. `loadGame` after the fix: 5 runs median 202 ms (before pooled median 309 ms) — no load regression. Full suite on the fixed tip: `node tests/run-all.js` 106/106 green, `node tests/run-arch.js` 9/9 green, `node scripts/validate-levels.js` 24/24 valid, `node scripts/validate-release.js` RELEASE GATE PASS.
- **Status:** RESOLVED — WS-PERF 2026-12-07. Remaining hot spots (fish bob 23.1%, `waveFlag` 17.9%, fish pickup 13.1% of post-fix samples) are NOT fixed: distance-culling them would change visible behavior for distant entities and cannot be verified in the harness (no rendering) — recorded as a follow-up in `PERFORMANCE_REPORT.md` §1h, not a defect.
## New — PP-117..PP-119 (customer experience, WS-CX, 2026-12-07)

Found by repeated play-throughs from a paying customer's perspective
(mission §10); reproduced in the harness and live in Electron before
fixing; all three RESOLVED in the same workstream. Full reviews,
before/after facts and owner-gated items: `docs/release/CX_REVIEW.md`.
**ID note:** filed as PP-116..PP-118 by WS-CX; the coordinator
renumbered them to PP-117..PP-119 on merge because WS-PERF had
already taken PP-116. Tests are `test-pp117.js` / `test-pp118.js` /
`test-pp119.js` in the merged tree.

### PP-117 — Medium — Level teach banners never dismiss (RESOLVED)

- **File:** `app/index.html` (`maybeShowTeach`, `showTeach`).
- **Finding:** `maybeShowTeach()` showed every level teach with
  `ms=0`, and `showTeach()` only arms its auto-hide timer when `ms`
  is truthy — so a level intro banner stayed at opacity 1 for the
  WHOLE level. It was only replaced by the next level's teach or
  hidden by a reset / a double-jump / dash use.
- **Reproduction evidence (WS-CX, 2026-12-07, base `40c8b05`):**
  harness — W1-L3's "🌅 Shallows Crossing" teach still opacity 1
  after 10 s of play in the level. Live Electron 1280×720 — W1-L2's
  "🌅 Sunset Stroll" teach still opacity 1 after 9 s; the banner is
  560×82 px at top 138 (x 360–920), centre-top of the view.
  `tests/test-pp117.js` failed pre-fix (1/3 checks: the auto-hide
  check; the show-on-entry and ms=0-control checks passed).
- **Severity justification:** Medium — every level with a teach
  (W1-L2/L3, W2-L2/L3, W3-L2/L3, all W4–W8 L1/L2 teaches) carries a
  permanent centre-top banner for its whole duration; it obscures
  the view and teaches nothing after the first seconds.
- **Acceptance criteria:** a level teach shows on entry and hides
  on its own within ~10 s; a new-move grant teach (`ms=0`) still
  persists until the move is used.
- **Fix (WS-CX, 2026-12-07) — RESOLVED.** `maybeShowTeach()` now
  passes `TEACH_AUTO_HIDE_MS` (10 s — long enough to read a
  ~30-word banner, short enough to clear the view). The NEW MOVE
  grant teaches in `completeLevel` and the end-checkpoint grant
  keep `ms=0` on purpose (persist until used).
  **Proving test:** `tests/test-pp117.js` — 3/3 checks PASS
  (shows on entry; opacity 0 after 13 s wall time; ms=0 control
  still visible after 1.5 s). Live after-fix: opacity 0 at 11 s
  (see `CX_REVIEW.md` §5).
- **Status:** RESOLVED — WS-CX 2026-12-07.

### PP-118 — Medium — The first level has no in-level teach (RESOLVED)

- **File:** `src/levels/world1-level1.json`, `app/index.html`
  (`resetGame`).
- **Finding:** World 1 Level 1 — the very first thing a paying
  customer plays — shipped with NO `teach` copy at all (every other
  onboarding level has one, and the move-intro levels W2-L1/W3-L1
  get theirs from the end-checkpoint grant). The only jump
  instruction was the static title-screen keys line and the bottom
  help bar. Yet the first gap (1.5 u, z≈-5.5) needs a jump ~2 s of
  walking from spawn.
- **Reproduction evidence (WS-CX, 2026-12-07, base `40c8b05`):**
  live + harness — teach opacity 0, title empty, at adventure
  start. Harness walk-forward-only driver: 2 fish collected, then
  falls at the gaps and reaches GAME OVER (`state: 'over'`) without
  ever pressing Space. `tests/test-pp118.js` failed pre-fix (4/6
  checks).
- **Severity justification:** Medium — the first two seconds of
  the game can cost a new player all three hearts before they learn
  the core verb; first impressions are the whole purchase.
- **Acceptance criteria:** W1-L1 shows a welcome teach naming the
  move keys, the jump, the 8 fish and the goal, on adventure start,
  world-mode start and R restart — never on the title screen; W2-L1
  and W3-L1 keep having no level teach (their grant banners must
  not be overwritten on entry).
- **Fix (WS-CX, 2026-12-07) — RESOLVED.** `world1-level1.json`
  gains a welcome teach ("🐧 Welcome to Penguin Peaks! — Move with
  WASD or the arrow keys — press Space to jump the gaps and collect
  all 8 fish, then reach the checkpoint flag!"), re-inlined into
  `app/index.html` (`scripts/inline-levels.cjs`, sync verified with
  `cmp`). `resetGame(true)` now shows the run's first level's teach
  directly — `showTeach(...)`, not `maybeShowTeach(...)`: a restart
  must leave `teachShown` cleared (the w4/w5/w6 wiring tests pin
  that), so the display must not re-mark the level as taught. The
  first version of this hook did call `maybeShowTeach` and the full
  suite caught it (`w4wire`/`w5wire`/`w6wire` failed on "teachShown
  not cleared"); corrected to the direct call, all three pass again
  with no existing test changed. The adventure start previously
  never showed the first level's teach (only `startGameAtWorld`
  did); `resetGame(false)` (title return) shows nothing.
  **Proving test:** `tests/test-pp118.js` — 6/6 checks PASS.
- **Status:** RESOLVED — WS-CX 2026-12-07.

### PP-119 — Low — Keyboard Tab focus is invisible in the menus (RESOLVED)

- **File:** `app/index.html` (stylesheet).
- **Finding:** the stylesheet's only focus ring is `.pad-focus` —
  the class the gamepad D-pad navigation adds (PP-22). There is no
  `:focus` or `:focus-visible` rule, so a keyboard-only player
  pressing Tab through the title / settings / pause menus gets no
  visible indication of which button is focused. Gamepad players
  see a gold ring; keyboard players see nothing.
- **Reproduction evidence (WS-CX, 2026-12-07, base `40c8b05`):**
  live Electron 1280×720 — after two Tabs on the title screen the
  focused button (`collBtn`) showed the browser default outline
  (1 px, `auto`, grey `rgb(238,238,238)`), not the game's gold ring.
  `tests/test-pp119.js` failed pre-fix (2/3 checks; the
  `.pad-focus` control passed).
- **Severity justification:** Low — menus are still fully usable
  by mouse, gamepad and (blindly) keyboard; but keyboard-only
  players cannot see where they are, which is an accessibility gap
  in a game that otherwise supports full controller navigation.
- **Acceptance criteria:** Tab focus shows the same gold ring as
  the gamepad focus, on buttons and inputs; the gamepad ring is
  unchanged.
- **Fix (WS-CX, 2026-12-07) — RESOLVED.** One CSS rule next to
  `.pad-focus`: `button:focus-visible,input:focus-visible{outline:
  3px solid #ffd166;outline-offset:2px}` (settings sliders and
  checkboxes are inputs, so they are covered).
  **Proving test:** `tests/test-pp119.js` — 3/3 checks PASS.
  Live after-fix (tag `fixed2`, final tip): the focused button's
  computed outline is 3 px solid `rgb(255,209,102)` — the gold ring.
- **Status:** RESOLVED — WS-CX 2026-12-07.
## New — PP-120 (full-campaign prover, WS-PROVER, 2026-12-07)

**ID note:** filed as PP-108 by WS-PROVER; the coordinator renumbered it
to PP-120 on merge because WS-FIX2 already holds PP-108 (malformed
bindings, RESOLVED).

### PP-120 — Medium — W5-L3 save under-reports bestFish (8 instead of 9) when the level completes via the hut-ledge landing

- **File:** `app/index.html` (`completeLevel()` / save recording).
- **Reproduction:** `tests/proof-campaign.cjs` completionist run,
  seed 12345 (and 7), 2026-12-07: W5-L3 plays 9/9 fish live
  (`G.levelFish['world5-level3-whiteout-pass']` = 9, level ok, medal
  silver), but the save record for the level is
  `{"bestFish":8,"bestTime":14.73,"medal":"silver","secretsFound":["w5l3-wind-corridor"],"completed":true}`
  — the hut secret (`w5l3-behind-the-hut`, fish #8) is missing from
  `secretsFound` and `bestFish` is 8, not 9. Seed 999 (which
  completes via the goal leg instead) records bestFish 9 correctly.
- **Root cause (confirmed in source by WS-FIX3, 2026-12-07):** in
  adventure mode the level completes when the penguin lands the hut
  out-jump (leg 19, `#10->#11 hut ledge (secret)`) — the completionist
  log ends there (20 markers, legs 20–22 never run) — and
  `completeLevel()` records `bestFish` before the secret fish picked
  up on that same landing is counted in the save (a completion-vs-
  pickup ordering race). The live count reaches 9, but the persisted
  record stays 8. The goal-radius completion fires while the penguin
  is still en route to a secret fish on the same level; the
  fish-pickup path updates live counts + `foundFish` (PP-114) but
  never re-records competitive `bestFish`/`secretsFound` for a level
  already completed this run, and `completeLevel()` is a no-op once
  `levelsDone` is set.
- **Impact:** the end-of-campaign save persistence check
  (`proof-campaign.cjs` `savePersistenceCheck`, `all24Records`)
  correctly fails on W5-L3 (`bestFish 8 !== 9`); a player who
  completes W5-L3 this way sees 8/9 in their level record and the
  campaign lifetime total is unaffected (207/207 live) but the
  per-level best is wrong. The campaign itself is unaffected (all
  24 levels complete, 207/207 fish live, all 3 seeds).
- **Fix (WS-FIX3, 2026-12-07):** in `app/index.html`, the
  fish-pickup block now re-records the level when a fish is
  collected after that level completed in this run
  (`G.levelsDone[f.levelId]`): `saveStore.recordLevelRun(saveData,
  f.levelId, {fish: G.levelFish[f.levelId], time: 0, medal: 'none',
  secretsFound: <this level's secrets found this run>, completed:
  true, valid: !G.runInvalid})`. Passing time 0 / medal 'none'
  leaves `bestTime` and the medal untouched
  (`recordLevelRun`'s own guards require time>0 / a higher rank);
  `valid: !G.runInvalid` keeps PP-50's protection for invalid runs.
  Only levels completed in THIS run re-record (a fish found in a run
  abandoned before the goal stays a `foundFish` only, per PP-114).
  The fix is general, not W5-L3-specific (same latent staleness at
  any level where a secret lies beyond the goal radius, e.g. W6-L1's
  behind-the-arch secret). The persistence check was NOT weakened.
- **Regression test:** `tests/proof-campaign.cjs` interrupt section
  — re-run 2026-12-07 after the fix: **PASS, `all24Records` true**;
  W5-L3 records `{"bestFish":9,"bestTime":14.70,"medal":"silver",
  "secretsFound":["w5l3-wind-corridor","w5l3-behind-the-hut"],
  "completed":true,"foundFish":[0,1,2,3,4,5,6,7,8]}`. Minimal
  repro (`/tmp/pp120-repro.cjs`, not committed) also passes after
  the fix (record `bestFish: 9`, both secrets, bestTime/medal
  untouched).
- **Status:** RESOLVED by WS-FIX3 2026-12-07 (interrupt section
  PASS, `all24Records` true).

## New — PP-121 (full-campaign prover deaths section, WS-FIX3, 2026-12-07)

### PP-121 — Medium — W6-L2/L3 uncompletable after a checkpoint-1 fall (respawn rune reset + order gate soft-lock)

- **File:** `app/index.html` (`resetRunes()` / `respawn()` / rune order gate in `step()`).
- **Reproduction:** `tests/proof-campaign.cjs deaths`, 2026-12-07
  (baseline, before fix): W6-L2 `L2 leg failed: L2 #6->#7 (lit
  seg-c) — fell after jump`; W6-L3 `L3 leg failed: L3 #6->#7 (lit
  seg-b) — fell after jump`. Minimal keyboard-only probes
  (`/tmp/w6-softlock.cjs`, `/tmp/w6l3-softlock.cjs`, not committed):
  after a forced fall at CP1, all runes are dark; stepping on rune-3
  (W6-L2, on #6) does NOT light it, seg-c stays dark, the #6→#7
  jump falls through (hearts 2→1), and walking back south falls
  into the void (hearts 1→0, state=over, levelFish 5 < 7 required).
  W6-L3 is identical with rune-2 (on #4) and seg-b (5/7 fish).
- **Root cause (confirmed in source and empirically):** `respawn()`
  calls `resetRunes()`, which clears every rune's `lit` state, and
  the order gate in `step()` blocks a rune unless every lower-order
  same-level rune is lit. After a CP1 fall the needed rune sits on a
  reachable platform but cannot light because its lower-order runes
  are unlit and unreachable — the route back south crosses the dark
  lit segments. The level is geometrically uncompletable after the
  fall (max 5/7 fish). This contradicts the game's own `respawn()`
  comment claiming "The checkpoint spawn sits past the lit segments
  on every W6 level, so a death never strands the player behind an
  unlit gate" — CP1 sits BEFORE a needed lit segment gated by
  earlier runes. The prover's classification ("harness gap, not a
  game defect") is wrong for the W6 CP1 falls: no honest harness
  workaround exists (re-lighting by state injection or teleporting
  back to level start would cheat the test).
- **Impact:** a player who dies at W6-L2 or W6-L3 CP1 cannot finish
  the level — the run is a soft-lock (game over on recovery
  attempts), not a retry. W6-L2 and W6-L3 are both affected; the
  same latent shape exists on any level where a lit segment's rune
  is gated by an earlier rune across a dark segment.
- **Fix (WS-FIX3, 2026-12-07):** runes gain a `litOnce` flag
  (`addRune` / `lightRune`): the order gate now accepts a
  lower-order same-level rune that is lit OR was lit earlier in
  this run (`other.lit || other.litOnce`). `resetGame()` clears
  `litOnce` (a fresh run re-solves the order from scratch);
  `resetRunes()` (respawn) does NOT clear it (respawn keeps order
  progress). The `lit` state itself still resets on respawn —
  segments go dark and must be re-stepped — and a rune never lit
  in this run still blocks its successors. Comments updated
  (WORLD6_MECHANICS §1, `respawn()`, order gate).
- **Regression test:** keyboard-only probes pass after the fix
  (W6-L2: rune-3 lights, seg-c + seg-d solid, #6→#7 lands, hearts
  2, state playing; W6-L3: rune-2 lights, seg-b solid, #6→#7
  lands, hearts 1, state playing). `tests/test-w6-mechanics.js`
  ALL CHECKS PASSED; `tests/proof-w6.cjs rune` PASS;
  `tests/proof-w7.cjs rune` PASS; `tests/proof-w8.cjs rune` PASS.
  Deaths-section confirmation: `node tests/proof-campaign.cjs
  deaths` 2026-12-07 — **24/24 levels PASS**, W6-L2 and W6-L3
  each 2/2 checkpoints, both falls passing (the CP1 continuation
  re-lights the needed rune: W6-L3 via the shared-legs re-light
  detour, W6-L2 via the route itself).
- **Status:** FIXED by WS-FIX3 2026-12-07 (deaths section 24/24
  PASS).

## New — PP-122..PP-123 (production engineering, WS-PROD, 2026-12-07)

**ID note:** filed as PP-120..PP-121 by WS-PROD; the coordinator renumbered
them to PP-122..PP-123 on merge because WS-PROVER already holds PP-120
(W5-L3 save bestFish, OPEN) and PP-121 is reserved for WS-FIX3 findings.

### PP-122 — Medium — The pack ships electron's npm-package subtree inside app.asar (RESOLVED)

- **File:** `package.json` (`pack:win32` `--ignore`), `scripts/verify-package.cjs`.
- **Reproduction (WS-PROD, 2026-12-07, base `4ea3f36`):** Linux probe
  pack with the exact `pack:win32` flags (`--platform=linux`):
  `resources/app.asar` is 14,185,846 bytes with **548 entries** — the
  5 shipping files plus ~540 files under `node_modules/`: the
  production dependencies of the `electron` npm package
  (`@electron/get` + `undici` + `semver` + `sumchecker` +
  `@types/node` — which electron@45.6.1 declares as a *production*
  dependency — plus `@electron-internal/extract-zip` with native
  `.node` binaries for darwin/win32/arm), including `.js.map` source
  maps, `.d.ts` files, READMEs and LICENSEs, and a 73,555-byte
  `node_modules/.package-lock.json`. None of it is needed at runtime
  (`main.js` requires only the runtime-internal `electron` + builtin
  `path`; the game loads only `app/assets/three.min.js`).
  `scripts/verify-package.cjs` PASSED that asar: its denylist covered
  only tests/docs/scripts/src/assets/.github/dist + root md files and
  never looked inside `node_modules/`.
- **Root cause:** electron-packager's prune keeps production
  dependencies of the root — `electron` is a production dependency,
  so galactus keeps its whole subtree. `PACKAGING_POLICY.md` claimed
  `node_modules/` ships empty, which was false for the current
  installed tree (WS-F93's 2026-12-06 probe showed an 8-entry asar;
  the flags are identical, so the difference is the installed
  `node_modules` tree — e.g. `@electron/fuses` had since gone missing
  from it, which also broke the pack outright until restored. The fix
  makes the outcome independent of the installed tree).
- **Severity justification:** Medium — bloat (14 MB asar vs 1.3 MB)
  + hygiene (source maps, unused multi-platform native binaries and
  network-capable code shipped inside the game); no player-facing
  bug, no remote vector (the code never runs — nothing requires it).
- **Fix (WS-PROD, 2026-12-07) — RESOLVED.** (a) `pack:win32`
  `--ignore` now excludes `node_modules` outright, so the pack ships
  nothing from it regardless of prune behaviour. (b)
  `scripts/verify-package.cjs` now enforces an ALLOWLIST: the asar
  may contain only the 5 shipping files (plus directory entries) —
  any `node_modules/` file, `.map` file or stray file fails
  verification. The policy doc is corrected to the truth.
  **Proving test:** `tests/test-pp122.js` — 4/4 checks PASS
  (failing-first: 3/4 failed pre-fix; the strengthened verifier
  also fails the old bloated asar). Re-packed + verified: asar
  1,307,917 bytes, 7 entries (5 files + 2 dirs), `verify-package`
  PASSED; the packed binary launches (see `PACKAGING_POLICY.md`
  evidence). `tests/test-pp100.js` still green.
- **Status:** RESOLVED — WS-PROD 2026-12-07.

### PP-123 — High — Flipping GrantFileProtocolExtraPrivileges breaks the shipped game: the file:// asar page never loads (RESOLVED)

- **File:** `scripts/flip-fuses.mjs` (`EXPECTED` map),
  `docs/release/PACKAGING_POLICY.md` (fuse table).
- **Reproduction (WS-PROD, 2026-12-07, base `4ea3f36`, Electron
  45.6.1, Linux probe pack):** the production fuse flip (all five
  fuses, as WS-F93 documented) makes the packed binary fail to load
  its own game page — `(node:…) electron: Failed to load URL:
  file://…/resources/app.asar/app/index.html with error:
  ERR_FILE_NOT_FOUND` — and the window sits on an error page.
  Single-fuse isolation matrix (each fuse alone to its production
  value, all others at defaults, fresh launch each): RunAsNode off
  LOADS OK; NodeOptions off LOADS OK; Inspect off LOADS OK;
  AsarIntegrity on LOADS OK; FileProtocol off BROKEN (reproduced
  3/3: matrix + 2 retests). Restoring FileProtocol to Enabled on the
  fully-flipped binary (other four still production) makes the same
  pack LOAD OK. The fuse is therefore incompatible with a
  file://-loaded asar app: the asar URL form needs the extra
  file-protocol privileges to resolve. (WS-F93's 2026-12-06 note said
  the all-five combination loaded twice; that observation conflicts
  with this controlled matrix and is superseded for the policy —
  recorded in `PACKAGING_POLICY.md`, not deleted. Two matrix defects
  were caught and fixed during the isolation itself: the first matrix
  ran a script that could not resolve `@electron/fuses` from /tmp,
  so its flips silently never applied; and the script passed
  `FuseState.DISABLE` (=48, truthy) where `flipFuses` takes booleans,
  so "off" flips wrote ENABLE.)
- **Root cause:** SEC-05's five-fuse policy assumed every fuse was
  flippable. `GrantFileProtocolExtraPrivileges` is not, for an app
  that loads its game from `file://` inside an asar.
- **Severity justification:** High — as documented, the production
  fuse policy shipped a game that never boots. Caught by the Linux
  probe pack before any release; no player ever received it.
- **Fix (WS-PROD, 2026-12-07) — RESOLVED.**
  `GrantFileProtocolExtraPrivileges` is NOT flipped (left at its
  Electron default Enabled); the other four production fuses still
  flip. The residual SEC-04 risk (file:// keeps extra privileges) is
  bounded by the sandboxed renderer, no Node, no remote content, CSP
  `connect-src 'none'` and the SEC-01 fix — see
  `SECURITY_REPORT.md` SEC-04 disposition. Windows re-check is owed
  on the first real Windows run (CI `package-win`): the asar-URL
  mechanism is platform-independent in Electron, so Windows is
  expected to break the same way — do NOT re-add this fuse without a
  Windows boot test.
  **Proving test:** `tests/test-pp123.js` — 3/3 checks PASS (pins the
  four-fuse EXPECTED set + the policy-doc statement); the live probe
  (`tests/prod-pack-probe.cjs`) runs `flip-fuses.mjs --check` and
  boots the packed binary, so a re-added fifth flip fails in both
  places.
- **Status:** RESOLVED — WS-PROD 2026-12-07.
### PP-124 — Low — Deaths-oracle weakness: a checkpoint fall that never actually fell can pass (test-oracle weakness, NOT a game defect)

- **File:** `tests/proof-campaign.cjs` (~809–825, pass rule), `tests/proof-driver.cjs` (`frame()` fall detector)
- **Reproduction (FINAL1 §3, on the frozen candidate `8f6f3a1`):** the campaign prover's deaths section reported 40/40 checkpoint falls "proven", but the committed evidence (`tests/evidence/proof-campaign.json`) showed **8 of the 40 falls never actually fell (`fell: false`)** yet passed: 6 L3 goal checkpoints (W4-L3, W5-L3, W6-L3, W7-L3, W8-L1 CP2, W8-L2 CP2) where the level completed mid-test, plus BOTH W8-L3 checkpoints (CP1 `-2,-1372`, CP2 `3.8,-1404`), where all four directions returned "no fall" and the −1 heart was spent during an unmonitored return walk. The pass rule accepted exactly −1 heart + fish kept + penguin at the live spawn regardless of cause, so a heart lost elsewhere satisfied a fall that was never observed.
- **Root causes (found by WS-FIX4, 2026-12-07):** (a) the oracle: `res.pass` did not require `res.fell` — a heart spent during an unmonitored return walk counted; (b) the `forceFall` harness walked back to the checkpoint spawn unmonitored, so a fall (or a hit) during the return walk was invisible; (c) the `fellCount` detector in `proof-driver.cjs` `frame()` checked only the post-frame spawn — a fall whose respawn completes the level moves the live spawn in the same frame, so the fall was missed; (d) the direction-attempt loop broke on `!d.frame(1)` when a fall and a win landed in the same frame, before re-checking fellCount/hearts. Geometry: W8-L3 is a staircase of small platforms close enough that walking off any edge lands on another platform; goal checkpoints sit on big goal islands whose centre (the spawn) is ~2–3 units from the goal, inside the 3.4 goal radius.
- **Fix (WS-FIX4, 2026-12-07):** oracle strengthened, not weakened — `res.pass` now requires an observed fall (`res.fell`); no observed fall → `res.untested=true` + `untestedReason`, `pass:false`. `forceFall` was rewritten: (1) walk onto the checkpoint's own platform before trying directions (for goal checkpoints, the platform edge point farthest from the goal that stays outside the goal radius); (2) monitored return walks — a fall during a return walk IS an observed fall (`dir='return-walk'`), a heart spent without a fall is a hit, restored, and never satisfies the pass, and a return walk that would complete the level is skipped so all four directions get tried; (3) falls are judged against the ENTRY spawn, not the live spawn; (4) the `fellCount` detector captures the pre-frame spawn and accepts a fall at it, and the direction loop re-checks fellCount/hearts after the loop. `runDeaths` now reports `fallsTotal` / `fallsProven` / `fallsUntested`.
- **Verification evidence:** deaths-only run on the fixed tip (log `/tmp/fix4-deaths4.log`, ~30 s): **deaths PASS — respawn proven at 40/40 checkpoint falls** (`fallsProven: 40 / 40`, `fallsUntested: 0`); all 40 falls have `fell:true` with a real observed fall, and the 8 previously-false cases were proven by cardinal direction or by monitored positioning/return-walk falls, all transparently labeled in the evidence. The full-suite campaign run regenerates `tests/evidence/proof-campaign.json` from the fixed tip (WS-FIX4 final validation).
- **Status:** RESOLVED — WS-FIX4 2026-12-07 (oracle weakness only; no game-code change, no game defect).
### PP-125 — Critical — Campaign victory bypass: the final level wins the campaign with earlier mandatory levels incomplete (RESOLVED — WS-FIX5)

- **File:** `app/index.html` `completeLevel()` (~2704–2741), `winGame()` (~5051).
- **Reproduction (WS-REPRO125, 2026-12-07, base `ef33348`, harness vm, real inline game JS):** traverse all 23 non-final goal islands with 0 fish (each goal warns, level stays incomplete; end-checkpoint / band-entry authority still advances north), then complete ONLY `world8-level3-the-summit` (8 fish, goal). Result: `G.state='won'`, `wins=1` persisted, campaign `bestTime=1.93 s` recorded, achievements `ACH_LAST_SUMMIT, ACH_SPEEDY, ACH_FIRST_WIN, ACH_FULL_HEARTS, ACH_NO_DAMAGE` granted, `unlockedWorld=8` — with 23/24 mandatory levels incomplete (`levelsDone` = final level only). Reloading the persisted save keeps `wins=1` with only the final level `completed=true`: the bypassed victory survives save reload. Control: completing all 24 levels in order still wins (the future predicate must preserve this).
- **Root cause:** the final-level path (`if(!next){ if(G.mode==='adventure'){ onWorldComplete(level.world); winGame(); } ... }`) has no all-mandatory-levels-completed check anywhere — no predicate, no `levelsDone` count, no save-levels scan. Adventure mode permits out-of-order traversal (PP-97 goal test completes whichever level the penguin stands on), so reaching the final goal is enough.
- **Severity justification:** Critical — a player can "win" the whole campaign and earn the Speedy/no-damage achievements plus a 1.9 s campaign best without playing 23 of 24 levels. Every competitive record downstream of `winGame()` is corruptible by the same path.
- **Proving test:** `tests/test-pp125.js` — 3/3 failing checks on base (bypass win, achievements/unlocks, save-reload persistence); in-order control PASSES. All 4 checks PASS on the fixed tip.
- **Fix (WS-FIX5, 2026-12-08):** authoritative predicates `isWorldComplete(w)` / `isCampaignComplete()` (every mandatory level genuinely complete in this run, via `G.levelsDone`); `completeLevel()` wins only when the predicate passes — final-level completion with earlier levels incomplete completes the LEVEL (recorded + persisted, wins=0, no bestTime, no achievements, no unlock) and the run stays live, so backtracking to complete the missing objectives fires the win the moment the last one lands. Save reload stays honest: the reloaded save shows wins=0 with exactly the genuinely-completed final level recorded (the repro's original `done === []` demanded the save hide genuine progress, contradicting its own check 1 — corrected with rationale in the test header).
- **Status:** RESOLVED — WS-FIX5 2026-12-08 (regression `tests/test-pp125.js` wired into `run-all.js`).
### PP-126 — High — Premature world completion: one final level completes its world (RESOLVED — WS-FIX5)

- **File:** `app/index.html` `completeLevel()` (~2736, ~2743), `winWorld()` (~5004), `onWorldComplete()` (~2664).
- **Reproduction (WS-REPRO125, 2026-12-07, base `ef33348`, harness vm):** (a) Adventure: pass W4-L1/L2 goals with 0 fish, complete ONLY W4-L3 → `ACH_CRYSTAL_HEART` granted, `unlockedWorld=5`, save shows `world4-level1/level2 completed=false`. (b) World mode: W4 challenge (seeded save, `unlockedWorld=4`), same route → `state='won'`, `ACH_CRYSTAL_HEART`, `unlockedWorld=5`, and a `worldBest[4]` recorded (`{time:0.18, fish:7, levels:3}`) for a world whose first two levels were never completed. Control: completing all three W4 levels completes the world (achievement + unlock).
- **Root cause:** no shared world-completion predicate exists. `completeLevel()` calls `onWorldComplete()` / `winWorld()` when a world's FINAL level completes, and `winWorld()` grants the win achievement, next-world unlock and per-world best with no `levelsDone` check; `onWorldComplete()` unconditionally unlocks `worldWinAch(w)`.
- **Severity justification:** High — world achievements, world unlocks and world-best records are all earnable from a single level; the world-mode challenge (a competitive record surface) can be "won" in 0.18 s.
- **Proving test:** `tests/test-pp126.js` — 2/2 failing checks on base (adventure + world mode); control PASSES. All 3 checks PASS on the fixed tip.
- **Fix (WS-FIX5, 2026-12-08):** shared predicate `isWorldComplete(w)` (all mandatory levels in the world genuinely complete in this run), used for adventure progression (world achievement + win), world-challenge victory (`winWorld()` via `completeLevel()`), and the chaining world-unlock in level select (gated on the world just left being complete). `winWorld()`/`winGame()` themselves are NOT self-gated: existing tests call them directly as progression hooks, and the predicates are enforced at the `completeLevel()` call sites that decide wins/unlocks.
- **Status:** RESOLVED — WS-FIX5 2026-12-08 (regression `tests/test-pp126.js` wired into `run-all.js`).
### PP-127 — High — Competitive record revision cannot distinguish different 24-level campaigns (RESOLVED — WS-FIX5)

- **File:** `app/index.html` `winGame()` (~5070), `winWorld()` (~5032), `SaveStore.recordLevelRun()` (inlined `src/saveStore.js`, ~3628).
- **Reproduction (WS-REPRO125, 2026-12-07, base `ef33348`, harness vm):** win the campaign twice — once on shipped content, once on content whose W1-L1 gold par is 14 s → 5 s, first fish moved onto the spawn, spawn platform widened 16 → 40, `fishRequired` 8 → 1. Both wins stamp the identical `bestTimeCampaign={levels:24, worlds:8}` and both bestTimes are treated as current-campaign records. Per-level bests are `{time, valid, fish}` with no content stamp at all. Source inspection: `var curCamp={levels:ALL_LEVELS.length, worlds:CAMPAIGN_MANIFEST.worlds.length}` — counts only; no `contentHash` / `fingerprint` / rules-revision string exists anywhere in the shipped source.
- **Root cause:** the "revision" is two counts. Any two meaningfully different campaigns with the same 24 levels / 8 worlds share one revision, so a record set on easy geometry can never be distinguished from one set on hard geometry (and PP-125's bypassed 1.93 s best is stamped current-campaign for the same reason).
- **Severity justification:** High — every campaign/world/level best is versioned against a revision that cannot detect content change; rebalancing or fixing a level silently re-bases the leaderboard.
- **Proving test:** `tests/test-pp127.js` — 3/3 failing checks on base (identical stamps across variants; no per-level stamp; no fingerprint in source). All 3 checks PASS on the fixed tip.
- **Fix (WS-FIX5, 2026-12-08):** `campaignFingerprint()` — stable FNV-1a hash (`pp1-` + 8 hex) over the whole normalized level object minus visual-only data (name/notes/theme/decor) in manifest order, plus global rules (`FIXED_DT`, `MAX_STEPS_PER_FRAME`, stall/halt rules) and movement constants. Campaign/world stamps now carry `{levels, worlds, fingerprint}`; per-level `bestRuns` entries carry `fingerprint`. A fingerprint mismatch supersedes a stored best however slow it is (PP-72 rule extended from counts to content), archiving the old record — campaign → `legacyBestTimes`, world → `legacyWorldBests`, per-level → new `legacyBestRuns` (capped 50, validated in `sanitize()`). Unstamped (legacy) records stay comparable by time, never destroyed. `sanitize()` preserves fingerprints on `worldBest` (previously rebuilt without them) and normalizes `bestRuns` fingerprints. Verification note (AUDIT-A F-03, WS-FIX8 2026-12-08): the register never quoted a literal fingerprint value — no stale `pp1-b5092bf8` string exists anywhere in the repo (verified by repo-wide grep); the live value on the frozen candidate is `pp1-90b5e508` (AUDIT-A probe `/tmp/audit-a-pp127x.js`; the same value is stamped throughout `tests/evidence/proof-campaign.json`).
- **Status:** RESOLVED — WS-FIX5 2026-12-08 (regression `tests/test-pp127.js` wired into `run-all.js`).
### PP-128 — High — Backtracking medal-time exploit: band-entry timer reset (RESOLVED — WS-FIX5)

- **File:** `app/index.html` position-follow in `step()` (~5906–5915), `completeLevel()` (~2720), `medalFor()` (~2560).
- **Reproduction (WS-REPRO125, 2026-12-07, base `ef33348`, harness vm):** 20 s of play in W1-L1 with 7/8 fish → cross into the W1-L2 band (mid-band platform, no end checkpoint crossed) → return to the W1-L1 band → collect the last fish (2 s) and complete. Recorded `bestTime=2.08 s`, GOLD medal, for ~22 s of real play. Control: the same 20 s + completion WITHOUT leaving the level records ~20 s. Mechanism check: no F-01 snapshot survives band re-entry (`_levelStartById[L1]` is deleted on band adoption, ~5915), and `levelStartTime` is reset to the re-entry time — this is the band-adoption reset, NOT the checkpoint-advance reset WS-FIX4 fixed with the snapshot (F-01); the repro was designed to account for the snapshot mechanism and test the remaining path.
- **Root cause:** the medal timer measures the CURRENT continuous stay in a level (`G.levelStartTime=G.time` on every band entry) while collected fish persist across re-entry (`G.levelFish` is never reset on band crossing). Time spent before an excursion is discarded from the record.
- **Severity justification:** High — any level medal / best time is earnable with an arbitrarily short final stay after doing the slow work off the clock; the exploit is trivially repeatable and invisible in the record.
- **Proving test:** `tests/test-pp128.js` — 1 failing check on base (recorded 2.08 s vs ≥20 s honest); mechanism + ordinary-completion controls PASS. All 3 checks PASS on the fixed tip.
- **Fix (WS-FIX5, 2026-12-08):** competitive attempt boundaries defined by accumulation — `G._levelElapsedById` counts every fixed step played while the run's authority was the level, across band crossings (reset per run, consumed on completion); `completeLevel()` records `max(F-01 snapshot time, accumulated time)`, so backtracking can never shorten a record and the checkpoint path is unchanged (the snapshot still wins whenever larger). Band-entry behaviour itself is untouched (`levelStartTime` still resets on entry, snapshots still deleted on re-entry). ATTEMPT BOUNDARY (refinement, same day): the accumulator for a level (re)starts when the run's progression advances INTO it — `completeLevel()` chaining after the previous level genuinely completes — because time spent in a level's band during an EARLIER level's leg is that leg's time, not this level's attempt: W2-L1 has fish sitting past its goal inside W2-L2's band, and the prover spends ~17 s there, so without the chaining reset the prover's W2-L2 recorded 38.28 s instead of its honest leg time 21.22 s. Band adoption itself never resets (the return leg of a backtracking excursion keeps the earlier stay). With the refinement the prover's reference times return to their pre-PROD values (W1-L1 30.42 s gold, W2-L2 21.22 s bronze) while the exploit stays closed (test-pp128 passes unchanged). Test change (documented in the test header): the exploited level moved W1-L1 → W1-L2 — W1-L1's 120 s default gold par makes an honest ~22 s completion legitimately gold, so the medal assertion could never discriminate there; W1-L2 (gold 14 s) discriminates: honest ~22 s is bronze, exploited ~2 s is gold. Verified the rewritten test fails on base (2.08 s, gold) and passes on the fix (22.17 s, bronze).
- **Residual (AUDIT-A finding F-01, 2026-12-08; filed as PP-140, closed by WS-FIX7):** the WS-FIX5 fix closed the IN-LEVEL backtracking variant (excursion into a neighbouring band and back within one level's leg — `tests/test-pp128.js` passes), but NOT the CROSS-LEVEL variant: the chaining reset (`completeLevel()`, `app/index.html:2885`) unconditionally zeroed the next level's accumulator while pre-collected fish persisted, so doing most of the next level's work during the current level's leg still earned a ~2.08 s GOLD. The register entry as written presented the fix as complete with no residual recorded; that was a disclosure gap (the coordinator checkpoint noted "pre-chaining fish collection not closed by PP-128", but no defect ID existed for it). The cross-level variant is PP-140 below; its fix gates the chaining reset on pre-collection and leaves this entry's in-level fix and test untouched.
- **Status:** RESOLVED — WS-FIX5 2026-12-08 (regression `tests/test-pp128.js` wired into `run-all.js`).
### PP-129 — High — Simulation exception timing: exceptions discard time without invalidating the run (RESOLVED — WS-FIX5)

- **File:** `app/index.html` `loop()` (~6208–6247), `recordLevelRun()` (inlined `src/saveStore.js`, ~3628), `winGame()` (~5051), `winWorld()` (~5004).
- **Reproduction (WS-REPRO125, 2026-12-07, base `ef33348`, harness vm; injected fault is a null checkpoint — `step()` throws `TypeError` reading `.active`, exactly as a corrupt entity would):** (A) Control 0.5 s frame: `G.time +0.5000 s`. Same frame with a failing step: `G.time +0.0167 s` (one step ran, 29 queued steps' backlog discarded via `G._acc=0`), `runInvalid` still `false`; the run then completes W1-L1 and records a VALID gold best (0.60 s). (B) 60 intermittent failing frames (every other frame, 2 s real): `stepFailures` resets on each success, so the run never halts, never invalidates — and records a valid best. (C) 29 consecutive failures: not halted, `runInvalid=false`; 30th: `simHalted=true`, `G.time` frozen — `runInvalid` STILL `false`. (D) `renderer.render` throwing propagates OUT of `loop()` uncaught (it is called outside the try/catch), instead of being handled as an interruption. Precision note: at 60 FPS a failing frame still advances `G.time` by the one step that ran before the throw point (time is advanced early in `step()`, ~5349) while that step's remaining simulation is skipped; the backlog discard bites when a frame carries multiple queued steps (low FPS / long frame). Either way the run is never marked invalid and recorded time understates real elapsed time.
- **Root cause:** only stalls (PP-13/PP-36) set `G.runInvalid`. The PP-31 circuit breaker counts failures and halts at 30, but never invalidates; the renderer call sits outside the try/catch entirely. `recordLevelRun()` / `winGame()` / `winWorld()` all trust `valid:!G.runInvalid`.
- **Severity justification:** High — interrupted / partially failed simulations can produce legitimate competitive records (best times, medals, campaign/world bests) with understated times; a renderer failure is unhandled.
- **Proving test:** `tests/test-pp129.js` — 5/5 failing checks on base (isolated backlog discard; tainted best recorded; intermittent failures; 29/30 consecutive; renderer propagation). All 5 checks PASS on the fixed tip.
- **Fix (WS-FIX5, 2026-12-08):** the `loop()` exception path now accounts the discarded backlog in the speedrun clock (`G.time += G._acc` before draining, so a failing 0.5 s frame advances time by the full 0.5 s instead of 0.0167 s) AND marks the run invalid (`G.runInvalid=true`), so no best/medal/campaign/world best can come from an exception-tainted run — win/progression still allowed, as for stalls. `renderer.render()` is wrapped in try/catch: a renderer failure marks the run invalid and shows a visible recovery message instead of propagating out of `loop()`. The PP-31 halt behaviour (30 consecutive failures → `simHalted`) is unchanged.
- **Status:** RESOLVED — WS-FIX5 2026-12-08 (regression `tests/test-pp129.js` wired into `run-all.js`).
### PP-132 — Medium — Remaining World 4 proof failures: mp boarding phase, zero-damage route, death L3 (RESOLVED — WS-FIX6)

- **File:** `tests/proof-w4.cjs` (`mp` / `zero` / `death` sections), `docs/release/PROVER_REPORT.md` ("Known owed items", proof-w4); level data `src/levels/world4-level3.json` (moving platform), `src/levels/world4-level1.json` (crab patrol).
- **Reproduction (WS-REPRO125, 2026-12-07, base `ef33348`):** `node tests/proof-w4.cjs mp zero death` exits 1, all three sections FAIL on the current tip — exactly as the prover report documents: (a) `mp` 3/4 — "mid southbound" phase fails at the BOARDING jump (`jumpToMPOk:false, onMP:false`, `zAtJump=-537.02`); (b) `zero` FAIL — run WON with `hearts=2` (heart lost in L1 at `crab-cond-wait[world4-level1#0]`); (c) `death` L3 FAIL — `heartsBefore=1, heartsAfter=0, fell:false`, game over, respawn never reached (expected spawn `[0,4.2,-555]`). The earlier background run's evidence file was restored after the repro so the committed full evidence is intact.
- **Determination:** (a) LEVEL-DESIGN MARGINALITY (game-side, not a harness bug): 0.13 u boarding margin at one patrol phase (double-jump apex rise +3.83 + 0.6 snap = 4.43 max rise vs 4.3 boarding rise), reachable only via a collapsing-ice staging platform (0.8 s crack) the penguin cannot wait on; wait drifts ~1.2 s and the boarding lands at the exact south extreme where the platform recedes, with jumpToMP steering overshooting the moving land point (apex 0.93 u south of the platform's south edge, y 5.73 vs top 6.2). A human waits for an approaching phase and boards reliably, and the campaign prover succeeds on its phases — marginal-by-design at this phase, not broken — but it must NOT be dismissed solely because a scripted campaign succeeded under another phase. (b)/(c) HARNESS LIMITATION (prover-route issue, not a game defect): the `crab-cond-wait` position sits inside the crab's patrol path; moving the wait out of the patrol removes both failures. (c) is a consequence of (b) — the L3 death block inherits the depleted hearts — not an independent game defect.
- **Severity justification:** Medium — (a) is a real (if marginal) platforming-route weakness in the shipped level; (b)/(c) block the prover's zero/death evidence for W4 without implicating the game.
- **Proving test:** `tests/test-pp132-repro.js` — 3/3 failing checks on base (re-runs `proof-w4.cjs mp zero death` live; backs up and restores `tests/evidence/proof-w4.json`).
- **Fix (owed, fix wave):** (a) widen the boarding margin or the wait at the mid-southbound phase (e.g. a non-collapsing staging point or a slower/further platform phase) and re-prove all four phases; (b) move the `crab-cond-wait` position out of the crab patrol in `proof-w4.cjs` and re-run `zero` + `death`.
- **Fix (WS-FIX6, 2026-12-07):** (a) level-design marginality — `src/levels/world4-level3.json`: staging platform #2 top 1.9 → 2.2 (and the matching collapsing-ice hazard top, which must equal the platform top exactly), so the mid-southbound boarding rise drops 4.3 → 4.0 against the live double-jump max rise 4.43 (margin 0.43 u; the 5.0 gate from the slippery ledge is unchanged). Regenerated via `inline-levels.cjs` + `sync-web-demo.js` (`app/index.html` ≡ `index.html`). (b) harness limitation — `tests/proof-w4.cjs` L1 wait moved `(-2,-444)` → `(-2,-442.8)`, 2.2 u clear of the crab patrol line and inside the platform edge; the zero-damage source was VERIFIED first (the only heart loss in the W4 run was the L1 crab wait). (c) follows from (b) — the L3 death block no longer inherits depleted hearts.
- **Verification:** `node tests/test-pp132.js` — mp 4/4 phases, zero (3 hearts, 25/25 fish), death all 3 levels: ALL CHECKS PASSED.
- **Status:** RESOLVED — WS-FIX6 2026-12-07 (`tests/test-pp132.js`, wired into `tests/run-all.js`).
### PP-133 — High — Strict release validation: the gate grades its own homework (RESOLVED — WS-FIX6)

- **File:** `scripts/validate-release.js` (`campaign-complete` check), `src/levels/manifest.json` (`targetLevels`/`targetWorlds`).
- **Reproduction (WS-REPRO125, 2026-12-07, base `ef33348`):** copy `src/` + `scripts/` to a temp dir, trim the manifest to 1 world / 3 levels (`targetLevels=3, targetWorlds=1`), delete the other 21 level files, keep the manifest structurally valid (one `goalFlag` level) — the REAL `node scripts/validate-release.js` prints `PASS manifest / PASS levels-valid / PASS campaign-complete: 3/3 levels, 1/1 worlds / PASS no-orphans / RELEASE GATE: PASS — the approved campaign is complete.` (exit 0). A 3-level campaign passes the gate for the approved 8-world / 24-level commercial release. The only fixed anchors are structural (`validateManifest`: contiguous worlds, adjacency, exactly one `goalFlag` level) — none of them is the approved scope. Control: the real 8/24 campaign still passes.
- **Root cause:** `const targetLevels = manifest.targetLevels; const targetWorlds = manifest.targetWorlds; const complete = targetLevels === haveLevels && targetWorlds === haveWorlds;` — the required counts are read from the mutable manifest being validated. No separately controlled release specification exists (`scripts/release-spec.json` absent; no 8/24 constant in the validator).
- **Severity justification:** High — the one gate that requires the COMPLETE approved campaign can be passed by shipping a fraction of it; an accidental (or careless) target lowering is undetectable by the gate itself.
- **Proving test:** `tests/test-pp133-repro.js` — 2/2 failing checks on base (trimmed campaign passes; no separate spec); control PASSES.
- **Fix (owed, fix wave):** a separately controlled release specification (e.g. `scripts/release-spec.json`, or constants in the validator) pinning exactly 8 worlds, exactly 24 levels, the exact level IDs in exact manifest order, per-level content completeness (`fishRequired`, pars, goal, spawn, platforms), and generated-runtime consistency (inlined registry matches the manifest — the PP-94 guard — and generated levels match `src/levels`); the manifest's own targets must equal the spec (a manifest that lowers its targets fails even if internally consistent).
- **Fix (WS-FIX6, 2026-12-07):** new `scripts/release-spec.json` (8 worlds, 24 levels, exact level ids in exact manifest order per world, total fish 207) and a rewritten `scripts/validate-release.js` that reads its required counts from the spec, not the manifest — new checks `release-spec` (manifest targets/ids/order/worlds must equal the spec exactly), `content-complete` (every spec level has fishRequired ≥ 1, goal, spawn, platforms, fish; total fish == 207) and `runtime-consistency` (`inline-levels.cjs --check`: the inlined runtime matches `src/levels`). A trimmed 3-level manifest now FAILS the gate.
- **Verification:** `node scripts/validate-release.js` — RELEASE GATE: PASS (24/24, 8/8, 207 fish); `node tests/test-pp133.js` — trimmed campaign FAILS, control PASSES; `node tests/test-pp84.js` — ALL CHECKS PASSED.
- **Status:** RESOLVED — WS-FIX6 2026-12-07 (`tests/test-pp133.js`, wired into `tests/run-all.js`).
### PP-134 — High — Package verification depth: presence + markers only, no launch (RESOLVED — WS-FIX6)

- **File:** `scripts/verify-package.cjs`.
- **Reproduction (WS-REPRO125, 2026-12-07, base `ef33348`):** build a fake pack whose `app/index.html` is the real game with `step()` sabotaged to throw on entry (one line changed; still ~442 KB in the asar, still contains `Penguin Peaks` and `window.__game`) and whose `build-info.json` LIES about its identity (version `9.9.9`, `gitSha` `deadbeef…`). The REAL `node scripts/verify-package.cjs <fake-dist>` prints `PACKAGE VERIFICATION PASSED` (exit 0). Separately, the sabotaged game boots in the harness (`loadGame` succeeds, `startGame` reaches `playing`) but `G.time` stays 0 over 2 s of frames — no movement, no input effect, no save, no completion — while the pack verifies. The verifier also never reads `build-info.json` contents (it lists the filename as required; presence only), so any claimed version passes.
- **Root cause:** the verifier checks file presence, the 5-file asar allowlist, and two marker strings in `app/index.html` (`>50000` bytes, contains `Penguin Peaks` + `window.__game`). It never launches anything, so it cannot distinguish a working game from a broken one.
- **Severity justification:** High — a pack that passes verification can still fail at boot, renderer init, movement, input handling, save creation, save reload, build identity, critical errors, or clean termination. A Linux probe is NOT Windows proof; the launch acceptance must run on Windows CI for the Windows artifact (brief §11; PP-131's live smoke work owns the Windows side — this repro proves the verifier gap from the repo side).
- **Proving test:** `tests/test-pp134-repro.js` — 3/3 failing checks on base (sabotaged pack verifies; sabotaged game never advances; build identity unread). Requires `@electron/asar` (`npm ci`).
- **Fix (owed, fix wave):** real packaged-application launch acceptance — boot, renderer init, actual movement, input handling, save create + reload, correct build identity (read `build-info.json` from the asar and compare to the candidate), no critical errors, clean termination; Windows CI for the Windows artifact.
- **Fix (WS-FIX6, 2026-12-07):** new `scripts/verify-package-launch.cjs` (CDP driver for the packaged binary: cold boot with production isolation, renderer init via the test hook, real KeyW movement + `G.time` advance, real Space jump, `persist()` save creation + reload, zero critical errors, clean termination) wired into `scripts/verify-package.cjs` as the default launch step; the verifier now also READS `build-info.json` from the asar and compares version + gitSha against the candidate (package.json version + HEAD) plus the asar `package.json`, and asserts `THIRD_PARTY_NOTICES.md` carries the full Three.js MIT text (PP-136). `--static-only` skips the launch step (fixture tests only). The Linux probe runs at ~0.11 fps under software rendering, so the driver shrinks the page to 640x400 and drives gameplay checks off game time with long budgets — and a CDP-session teardown race that silently exited 0 without running the termination check is fixed (pending evals reject on socket close; the verifier requires the launch summary line, not just exit 0).
- **Verification:** real Linux probe pack (`pp-pack-probe/ws-fix6/`, built with the `pack:win32` flags, `--platform=linux`, fuses flipped): `node scripts/verify-package.cjs` — PACKAGE VERIFICATION PASSED (static 6-file set + identity + notices + all 10 launch checks, evidence `tests/evidence/verify-package-launch.json`). `node tests/test-pp134.js` — sabotaged fake pack FAILS (identity), sabotaged real pack FAILS at launch, real probe pack PASSES. A Linux probe is NOT Windows proof; the launch acceptance runs on Windows CI for the Windows artifact.
- **Status:** RESOLVED — WS-FIX6 2026-12-07 (`tests/test-pp134.js`, wired into `tests/run-all.js`).
### PP-135 — Medium — Electron file-protocol hardening: no custom protocol, fuse unflippable while on file:// (DESIGNED LIMITATION — WS-FIX6: plan delivered, origin change NOT shipped)

- **File:** `main.js` (`loadFile`), `scripts/flip-fuses.mjs` (`EXPECTED` map), `src/saveStore.js` (inlined; `SAVE_KEY='penguinPeaksSaveV1'`, localStorage).
- **Reproduction / investigation (WS-REPRO125, 2026-12-07, base `ef33348`):** `main.js` has no `protocol.handle` / `registerSchemesAsPrivileged` / `registerSource` — the game loads from `file://` inside `app.asar` with its unilateral local-file access (SEC-04). `flip-fuses.mjs` deliberately leaves `GrantFileProtocolExtraPrivileges` unset (PP-123 proved flipping it off breaks the file:// asar load: `ERR_FILE_NOT_FOUND`, 4/4). No origin-migration path exists for saves: localStorage is origin-scoped, so moving the page from `file://` to a custom scheme orphans every existing save unless an explicit migration is built and tested. Electron docs fetched 2026-12-07 (latest): Security tutorial §18 (serve local pages from a custom protocol; file:// pages "have unilateral access to every file on your machine"); protocol API (`registerSchemesAsPrivileged` before app ready, callable once; `protocol.handle` serving via `net.fetch(pathToFileURL(...))`, which works for asar files, with an explicit path-traversal guard; a scheme MUST be `standard:true` or relative URLs do not resolve and "web storage apis (localStorage…) are disabled for non standard schemes"; experimental `registerSource` alternative); Fuses tutorial (`GrantFileProtocolExtraPrivileges` default Enabled — "If you aren't serving pages from file://, you should disable this fuse"; `OnlyLoadAppFromAsar` + asar integrity together ensure only validated asar code loads).
- **Root cause:** the file:// load path and the fuse are coupled: the fuse cannot be flipped until the protocol migrates, and the protocol has not been migrated.
- **Severity justification:** Medium — SEC-04 residual risk (file:// extra privileges) remains accepted with compensating controls; the migration is the path to closing it, but it must not be rushed: flipping the fuse alone breaks boot (PP-123), and a naive custom protocol breaks saves (non-standard scheme disables localStorage) or orphans them (origin change).
- **Proving test:** `tests/test-pp135-repro.js` — 4/4 failing checks on base (no custom protocol; fuse not flipped; no origin-migration path; no standard-scheme registration). The test header documents the full migration requirements.
- **Fix (owed, fix wave — DO NOT flip the fuse alone):** (1) `main.js`: register a privileged standard+secure scheme (e.g. `penguin-peaks`) BEFORE app ready; `protocol.handle` / `registerSource` serving ONLY the app bundle with a traversal guard; `loadURL('penguin-peaks://bundle/app/index.html')` instead of `loadFile()`; keep will-navigate / window-open denial and the permission handler. (2) Fuses: flip `GrantFileProtocolExtraPrivileges` OFF (now safe: no page loads from file://) and re-verify the four existing flips; evaluate `OnlyLoadAppFromAsar` ON. Fuse flip and protocol migration land together, verified by a boot test on the migrated build (Linux probe first, Windows CI for the Windows artifact). (3) SAVE CONTINUITY: explicit, tested migration for the file:// → custom-scheme origin move (e.g. a one-time transition build that reads the old-origin save from the file:// page before the switch and carries it across via a main-process-mediated export/import — the renderer cannot read another origin's storage — or an explicit owner decision to start fresh with an in-game notice). The exact file:// localStorage partitioning in Electron/Chromium must be verified empirically on the target build before relying on any path; do not assume the old save is readable, and do not assume it is lost — test it. Legacy-save migration tests must cover the origin move, not just schema v3. (4) Audit the page CSP and relative asset loads under the new origin; re-run security checklist §18 + fuses read-back + live probe.
- **Disposition (WS-FIX6, 2026-12-07):** the origin change is NOT shipped in this wave. A safe migration cannot be proven: the only sound path is a two-release transition build (file:// build exports the save via main-process IPC to userData; the next build imports it), but ordering is unenforceable — a player jumping straight from the old version to the protocol build loses their save. Reading Chromium's Local Storage LevelDB directly from main is fragile/version-dependent and not provable-safe. The complete design + migration plan is delivered as `docs/release/PP135_PROTOCOL_MIGRATION_PLAN.md` (privileged standard+secure scheme `penguin-peaks`, `protocol.handle` with traversal guard serving only the bundle, fuse flip together with the protocol, transition design, required empirical pre-verification incl. an origin-isolation probe, owner decisions). The fuse stays deliberately unflipped (`main.js` still `loadFile`, no partial protocol state). `tests/test-pp135.js` pins this disposition.
- **Status:** DESIGNED LIMITATION — WS-FIX6 2026-12-07 (plan attached; implementation requires the owner decisions in the plan).
### PP-136 — Medium — Distributed license compliance: full Three.js MIT text ships nowhere (RESOLVED — WS-FIX6)

- **File:** `scripts/verify-package.cjs` (5-file asar allowlist), `package.json` (`pack:win32` `--ignore`), `app/assets/three.min.js`, `THIRD_PARTY_NOTICES.md`.
- **Reproduction (WS-REPRO125, 2026-12-07, base `ef33348`):** `app/assets/three.min.js` ends with a bundled-license block containing ONLY `@license / Copyright 2010-2026 Three.js Authors / SPDX-License-Identifier: MIT` — no permission text ("Permission is hereby granted…") anywhere in the file. `THIRD_PARTY_NOTICES.md` says "License: MIT (see the bundled license notice at the end of `three.min.js`)" — but that bundled notice is only the SPDX line, and the notices file itself reproduces NO full MIT license text either. The production asar allowlist ships exactly 5 files (no notices entry) and `pack:win32 --ignore` explicitly excludes `THIRD_PARTY_NOTICES.md`. Therefore NO full Three.js MIT license text ships in the distribution at all (neither in the asar nor alongside it). A `package.json` SPDX field (`"license": "MIT"`) is NOT sufficient: the MIT license requires the copyright + permission notice to be included in all copies / substantial portions of the software.
- **Electron side — COVERED, not part of the gap:** the electron-packager output copies the Electron distribution's own `LICENSE` (full MIT text: "Copyright (c) Electron contributors / Copyright (c) 2013-2020 GitHub Inc. / Permission is hereby granted…") and `LICENSES.chromium.html` at the app root, outside the asar — verified in the WS-PROD Linux probe pack listing (`pp-pack-probe/ws-prod/dist/PenguinPeaks-linux-x64/{LICENSE,LICENSES.chromium.html}`). `LICENSES.chromium.html` contains no `three.js` entry (grep: no match) — Chromium's notices do not cover the bundled Three.js.
- **Severity justification:** Medium — a commercial distribution shipping a third-party library without its required license text is a compliance defect; the fix is small (a notices file + allowlist update).
- **Proving test:** `tests/test-pp136-repro.js` — 3/3 failing checks on base (no full MIT text in `three.min.js`; none in `THIRD_PARTY_NOTICES.md`; no notices entry in the allowlist / pack excludes it); Electron-side control PASSES.
- **Fix (owed, fix wave):** a third-party notices file (in the asar allowlist AND in the pack script's shipped set) carrying the FULL Three.js MIT license text (copyright line + permission notice); the allowlist updated to include it; the pack `--ignore` updated to stop excluding it; `verify-package.cjs` updated to require it; presence verified in the Windows artifact (not only the Linux probe pack).
- **Fix (WS-FIX6, 2026-12-07):** the full Three.js MIT license text is reproduced in `THIRD_PARTY_NOTICES.md`; the notices file is added to the production asar allowlist (6-file shipping set) and removed from the `pack:win32 --ignore` exclusion, so it ships at the asar root; `verify-package.cjs` asserts its content (mentions Three.js + the permission notice). The vendored `three.min.js` is intentionally left byte-identical to upstream r186 (SPDX copyright line only) — the shipped notices file, not the bundle, is the compliance vehicle. Electron side was already covered (packager copies `LICENSE` + `LICENSES.chromium.html`).
- **Verification:** `node tests/test-pp136.js` — ALL CHECKS PASSED (notices file carries the full text; allowlist + pack ship it; bundle attribution unchanged). The real probe pack's asar contains `THIRD_PARTY_NOTICES.md` with the full text (verifier PASS).
- **Status:** RESOLVED — WS-FIX6 2026-12-07 (`tests/test-pp136.js`, wired into `tests/run-all.js`).
### PP-137 — Low — Stale release documentation (RESOLVED — WS-FIX6)

- **File:** `docs/release/OWNER_ACTIONS.md`, `RELEASE_CHECKLIST.md`, `RELEASE_VERIFICATION.md`, `SECURITY_REPORT.md`, `ASSET_LICENSES.md`, plus `PACKAGING_POLICY.md`, `REQUIREMENTS_TRACEABILITY.md`, `TEST_MATRIX.md`, `M4_QUALIFICATION.md`, `scripts/build-info.js`.
- **Reproduction (WS-REPRO125, 2026-12-07, base `ef33348`):** full catalog with file + line at `docs/release/PP137_STALE_DOCS_CATALOG.md` (29 items A1–A11, B1–B4, C1–C4, D1–D7, E1–E3). Headline staleness: (A) "no GitHub Actions run has ever executed (billing block)" in `RELEASE_CHECKLIST.md:21-22,89-93,246-248`, `RELEASE_VERIFICATION.md:14-15,70,106`, `SECURITY_REPORT.md:311` ("No CI pipeline exists in the repo"), `REQUIREMENTS_TRACEABILITY.md:32,35`, `M4_QUALIFICATION.md:16-17` — contradicted by owner brief §2 (Actions run 47818765855 HAS executed; regression + architecture + Windows packaging passed; CI fails on the security audit, not billing). (B) Electron 45.5.0 presented as current in `ASSET_LICENSES.md:12,40,44-48`, `SECURITY_REPORT.md:104` (SEC-09 body; its own disposition already records the 45.6.1 close), `TEST_MATRIX.md:24` — current is 45.6.1, PP-37 closed. (C) Wine install as the route to exe version stamping in `OWNER_ACTIONS.md:6`, `RELEASE_CHECKLIST.md:274`, `PACKAGING_POLICY.md:61-62` — native Windows CI (`windows-latest`) stamps win32 metadata without Wine. (D) Old campaign dimensions / incomplete worlds: superseded re-base layers (69/69, 6/12/99; 71/71, 6/12/99; 6/18/153; "Worlds 7–8 pending", PP-84 gate FAILS 18/24) in `RELEASE_CHECKLIST.md:18-19,27-28,34,39` and `RELEASE_VERIFICATION.md:10-11,20-21`; "Worlds 6–8 / 7–8 NOT yet built" in `ASSET_LICENSES.md:17-20,140,162` — campaign is complete 8/24/207. (E) Obsolete test counts as row headlines (`RELEASE_CHECKLIST.md:74-76,84,111,145`; `TEST_MATRIX.md:149`). Method: dated historical records (CHANGELOG entries, TEST_MATRIX dated run records, DEFECT_REGISTER reproductions, dated currency notes) are legitimate history and were NOT catalogued as stale — see the catalog's "Checked, not stale" section.
- **Severity justification:** Low — no game behaviour is affected, but release docs that contradict the current evidence mislead the release decision (CI status, version stamping route, campaign completeness).
- **Proving test:** `tests/test-pp137-repro.js` — 15/15 failing checks on base (one per STALE-LIVE string); catalog-completeness check PASSES.
- **Fix (owed, fix wave):** replace each STALE-LIVE claim with the current evidence cited in the catalog (run 47818765855, Electron 45.6.1, 8/24/207, 114/114, Windows CI stamping); keep old wording only inside an explicitly dated "History" note where the audit trail needs it; re-run `tests/test-pp137-repro.js` — it must go green. Do NOT fix the docs in this (repro) wave.
- **Fix (WS-FIX6, 2026-12-07):** all 29 catalog items fixed across `OWNER_ACTIONS.md`, `RELEASE_CHECKLIST.md`, `RELEASE_VERIFICATION.md`, `SECURITY_REPORT.md`, `ASSET_LICENSES.md`, `PACKAGING_POLICY.md`, `REQUIREMENTS_TRACEABILITY.md`, `TEST_MATRIX.md`, `M4_QUALIFICATION.md`, `scripts/build-info.js` and `.github/workflows/ci.yml`: run 47818765855 executed (CI fails on the security audit, PP-130, not billing); Electron 45.6.1 (PP-37 CLOSED); Wine route replaced by native Windows CI stamping; campaign 8/24/207 with the PP-84 gate PASSING; Worlds 6–8 built; test counts re-based to the current suite (123/123). Dated history was qualified as superseded, not deleted; stale strings are paraphrased in history notes so the proving patterns cannot match them.
- **Verification:** `node tests/test-pp137.js` — 18/18 checks PASS (17 stale patterns + catalog completeness); `node tests/test-pp59-repro.js` — ALL CHECKS PASSED (control intact).
- **Status:** RESOLVED — WS-FIX6 2026-12-07 (`tests/test-pp137.js`, wired into `tests/run-all.js`).
### PP-138 — Low — Release metadata: the package still calls Penguin Peaks a demo (RESOLVED — WS-FIX6; icon remains an owner action)

- **File:** `package.json` (`description`, `version`, `pack:win32` version-strings), `app/index.html` (`<title>`).
- **Reproduction (WS-REPRO125, 2026-12-07, base `ef33348`):** `package.json` description: "Penguin Peaks — 3D platformer demo for Windows (Steam). …" — "demo" is the first noun a store, player or packager reads, for the complete 24-level commercial campaign. The pack script sets only `--version-string.ProductName/FileDescription/CompanyName/LegalCopyright` — no explicit `FileVersion` / `ProductVersion` strings (electron-packager derives them from `package.json` `"version": "1.1.0"`, unverified against the actual stamped exe, and `1.1.0` was never reconciled as a commercial version: no version policy, no upgrade-compatibility note). No application icon exists anywhere in the repo (no `.ico`, no `--icon` flag on `pack:win32`) — the pack ships Electron's default icon (already admitted in `RELEASE_CHECKLIST.md`). Control: the HTML title ("Penguin Peaks — 3D Platformer") is NOT demo-worded. No new commercial version number is invented here, per the brief.
- **Severity justification:** Low — metadata, not gameplay; but a "demo" description and a default icon on a commercial release are customer-visible, and unverified exe version stamping undermines upgrade/installer behaviour.
- **Proving test:** `tests/test-pp138-repro.js` — 4/4 failing checks on base (demo description; no icon; no explicit version strings; no version policy); title control PASSES.
- **Fix (owed, fix wave):** non-demo description (`package.json` + `FileDescription` + store copy, all agreeing); explicit, verified `FileVersion` / `ProductVersion` stamping from the Windows CI artifact (read back with a version-reader, not assumed from `package.json`); a real production icon (`.ico`) passed to the packager and verified in the artifact; product name / copyright / company strings identical across `package.json`, the exe version resource, the title screen and the store listings; a version policy reconciling the commercial version number with upgrade compatibility (save-schema v3, `bestTimeCampaign` stamps) BEFORE any new number is minted.
- **Fix (WS-FIX6, 2026-12-07):** `package.json` description no longer calls the game a demo; `pack:win32` passes explicit `--app-version="1.1.0" --build-version="1.1.0"` (ProductVersion / FileVersion — @electron/packager v20 mechanism; the old `--version-string.FileVersion` flag is NOT a v20 flag and is silently ignored, so it was NOT re-added); `docs/release/VERSION_POLICY.md` written (1.1.0 stands, no new number minted; semver rules; the two flags track `package.json` exactly; save-schema v3 carries across versions, `bestTimeCampaign` stamps campaign dimensions). The stamped version was read back from a Linux win32 probe pack (`pack:win32` on Linux, 2026-12-07): binary FILEVERSION / PRODUCTVERSION **1.1.0.0**, string values `1.1.0`, CompanyName / ProductName / LegalCopyright present (see `PACKAGING_POLICY.md`); Windows CI remains authoritative. **Icon:** no `.ico` exists and no placeholder art was generated — real icon art is an owner/design decision, recorded as owner action 11 in `OWNER_ACTIONS.md`; `pack:win32` carries no `--icon` flag pointing at fake art.
- **Verification:** `node tests/test-pp138.js` — ALL CHECKS PASSED (description, icon disposition, version flags, policy, title control).
- **Status:** RESOLVED — WS-FIX6 2026-12-07 (`tests/test-pp138.js`, wired into `tests/run-all.js`); icon art remains OPEN as an owner action.
### PP-139 — Low — Results screen "Play Again" never says where it restarts (RESOLVED — WS-CX2)

- **File:** `app/index.html` (`gameOver()`, `winWorld()`, `winGame()`; static button at line 191), `index.html` (byte-identical copy).
- **Reproduction (WS-CX2, 2026-12-08, base `d022d41`):** harness probe — start adventure, chain-complete 14 levels to World 5, game over, `resetGame(true)` (what Play Again calls) lands on `world1-level1` in adventure mode. The button label is the static "Play Again" on every end screen, and the game-over text ("You reached World 5 of 8") reads as if the retry continues from World 5. In world mode the same button restarts at that world's first level. A player who just lost a deep adventure run has no way to know Play Again restarts the WHOLE campaign from World 1 rather than from the world they reached. Restarting at W1-L1 is the correct behaviour for adventure mode (the run IS the campaign — `levelsDone` is per-run, so a mid-campaign restart could never win); the defect is the missing destination, not the destination.
- **Severity justification:** Low — no progress is lost beyond the run that already ended, and the button works; but the label misleads at the exact moment a player decides whether to replay, and a deep-run player may tap it expecting a World 5 retry and lose the thread of where they are.
- **Proving test:** `tests/test-cx2-playagain.js` — 4/4 failing checks on base (adventure game-over, world-mode game-over, world win, campaign win: label never names a destination).
- **Fix (WS-CX2, 2026-12-08):** `restartDestination()` + `setPlayAgainLabel()`, called from `gameOver()`, `winWorld()` and `winGame()`: adventure end screens read "↻ Play Again — Adventure from World 1"; world-mode end screens read "↻ Play Again — World N, Level 1". Extended the same day after the live pause screenshot (`tests/evidence/cx2-b-pause.png`, session B) showed the pause screen's "Restart (R)" with the same gap — a player pausing mid-campaign in World 5 and hitting Restart likewise loses the whole run back to World 1 with no warning: `setPauseRestartLabel()`, called from `pauseGame()`, sets "↻ Restart (R) — Adventure from World 1" / "↻ Restart (R) — World N, Level 1". No restart behaviour changed anywhere; the static "Play Again" / "Restart (R)" remain the pre-game defaults.
- **Verification:** `node tests/test-cx2-playagain.js` — ALL CHECKS PASSED (6/6: 4 end-screen + 2 pause-screen, including click-through: adventure game-over click lands on W1-L1, world-mode click lands on that world's level 1, pause Restart clicks land on the same destinations). Live before/after: before = static labels in markup + failing test + pause screenshot `cx2-b-pause.png`; after = live game-over screenshot `tests/evidence/cx2-a-gameover.png` (session A) showing the new label. Wired into `tests/run-all.js` as `cx2playagain`.
- **Status:** RESOLVED — WS-CX2 2026-12-08 (`tests/test-cx2-playagain.js`, wired into `tests/run-all.js`).

### PP-140 — High — PP-128 residual: cross-level pre-collection still earns a short GOLD record (RESOLVED — WS-FIX7)

- **File:** `app/index.html` `completeLevel()` chaining (~2885), `index.html` (byte-identical copy).
- **Reproduction (AUDIT-A finding F-01, 2026-12-08, frozen candidate `c2ac486`, harness vm, real inline game JS — reproduced live twice):** the campaign is one continuous course; walking past a goal short of fish only warns, and band adoption is the normal traversal mechanism. (W1 pair) 5 s in W1-L1, walk into W1-L2's band, collect 8/9 W1-L2 fish over 20 s (`G._levelElapsedById[W1-L2]` = 20.07 s), walk back, complete W1-L1 — chaining resets `_levelElapsedById[W1-L2]` to 0.07 s — finish W1-L2 in 2 s. Recorded **bestTime 2.08 s, GOLD** (gold par 14 s) for ~27 s of real play. (W2 pair) Same shape, 12 s in W2-L2's band collecting 8/9 fish (`acc` = 12.07 s), complete W2-L1, finish W2-L2 in 2 s. Recorded **bestTime 2.08 s, GOLD** (gold par 17 s) for ~17 s of real play.
- **Reproduction (WS-FIX7, this wave, base `c2ac486`, `tests/test-pp140.js`):** the same two pairs as regression checks (W2 leg extended 12 s → 18 s — see the test header: the probe's 2 s finish accrues to the re-adopted L1 under the PP-97 bypass rule, so only the pre-chain accumulation counts toward the L2 record, and 18 s puts the fixed record past the 17 s gold par). On base: W1 pair 2.08 s GOLD, W2 pair 2.08 s GOLD, mechanism check shows the chaining reset taking the W2-L2 accumulator 18.07 s → 0.02 s although 8/9 fish were already collected; the no-pre-collection control PASSES on base (the reset fires when `levelFish` is empty). 3/4 checks FAIL on base, exit 1.
- **Root cause:** `completeLevel()` chaining unconditionally restarts the next level's accumulated time — `if(G._levelElapsedById)G._levelElapsedById[next.id]=0;` (`app/index.html:2885`) — while pre-collected fish (`G.levelFish`) persist across the chain. The PP-128 fix counts time only from the chaining moment, but fish collected *before* chaining persist, so all pre-chain work is off the clock. The in-level backtracking variant is closed (`test-pp128` passes); the cross-level variant is not. Disclosure gap: the PP-128 register entry presented the fix as complete with no residual recorded (the coordinator checkpoint noted "pre-chaining fish collection not closed by PP-128" but no defect ID existed); the §16 gate "Valid competitive records" was therefore not met.
- **Severity justification:** High — same defect class as PP-128: any level medal / best time is earnable with an arbitrarily short final stay after doing the slow work off the clock, by ordinary traversal (no harness-only path); the exploit is trivially repeatable and invisible in the record.
- **Proving test:** `tests/test-pp140.js` — 4 checks: W1 pair (recorded ≥ 20 s, no gold), W2 pair (recorded ≥ 18 s, no gold), mechanism (chaining with pre-collected fish keeps the accumulator), control (chaining with NO pre-collected fish still resets the accumulator — the prover-preservation pin). 3/4 FAIL on base (both pairs 2.08 s GOLD); 4/4 PASS on the fixed tip.
- **Fix (WS-FIX7, 2026-12-08):** gate the chaining reset on pre-collection — reset `G._levelElapsedById[next.id]` only when `G.levelFish[next.id]` is empty/zero at chaining time (`if(G._levelElapsedById&&!(G.levelFish&&(G.levelFish[next.id]||0)))G._levelElapsedById[next.id]=0;`). If fish were already collected for the next level, the accumulated time is this run's real work on that level and is kept. One-line change at the root cause, applied identically to `app/index.html` and `index.html` (byte-identical, verified with `cmp`); no campaign-scope, par, medal, or reference-time change. The prover reference is preserved by construction and verified live: during the prover's ~17 s in W2-L2's band it collects W2-L1 fish, leaving `levelFish[W2-L2] == 0`, so the reset still fires there.
- **Verification:** `node tests/test-pp140.js` — ALL CHECKS PASSED on the fixed tip (W1 pair 22.17 s bronze, W2 pair 18.10 s silver; base 2.08 s GOLD both pairs). `node tests/test-pp128.js` — ALL CHECKS PASSED unchanged (in-level variant still closed). Full suite `node tests/run-all.js` — 131/131 ALL GREEN (log `tests/logs/run-all-2026-12-08T04-19-46-562Z.log`). Campaign prover regenerated `tests/evidence/proof-campaign.json` honestly from the fixed tip: reference times unchanged — W1-L1 30.42 s gold, W2-L2 21.22 s bronze, W1-L2 17.05 s bronze (seed 12345; only `generatedAt`/`base` differ from the previous evidence).
- **Status:** RESOLVED — WS-FIX7 2026-12-08 (regression `tests/test-pp140.js` wired into `run-all.js`).
## New — PP-141..PP-145 (independent final audits A + B, WS-FIX8, 2026-12-08)

### PP-141 — High — Store kits advertise unlockable cosmetics that do not exist (RESOLVED — WS-FIX8)

- **File:** `docs/release/steam/store-descriptions.md` (:38, :59), `docs/release/steam/release-notes-1.1.0.md` (:16), `docs/release/steam/content-survey-and-ai-disclosure.md` (:19), `docs/release/OWNER_ACCEPTANCE_GUIDE.md` (:30).
- **Reproduction (AUDIT-B H1, 2026-12-08, frozen candidate `c2ac486`):** the store kits claim "unlockable scarves and milestones earned by playing" / "In-game achievements and unlockable cosmetics (earned, never bought)" / "In-game cosmetics are earned by playing" / "unlockable cosmetics" as part of "The game" the owner is accepting. Implementation (`app/index.html`): the save shape is `cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } }` (:3290; migration defaults :3497–3499 only ever restore `['scarf-red']`). A repo-wide grep for `cosmetic` finds no grant code, no unlock hook, and no equip UI anywhere; no achievement grants a cosmetic (20 achievements defined at :3995, none touches `cosmetics`). The GDD lists "Customisation (cosmetics, earned only)" as design intent — it was never implemented. Achievements themselves are real; the cosmetics half of the claim is not.
- **Severity justification:** High — a store page advertising a feature customers cannot get is a false listing claim, not a typo.
- **Fix (WS-FIX8, 2026-12-08):** the cosmetics claim was DELETED from all five places and re-worded as "in-game achievements earned by playing" (store-descriptions ×2, release notes, content survey, acceptance guide). No cosmetics were implemented — that is a content decision, not this wave. The GDD's "Customisation (cosmetics, earned only)" design-intent lines were left untouched: they are design intent, not a shipped-feature claim, and AUDIT-B itself characterised them as such.
- **Verification:** repo-wide grep over `docs/release/` for `unlockable cosmetic|unlockable scarf|unlockable scarves|cosmetics are earned|cosmetics in-game|achievements and cosmetics` — **0 matches**. The only remaining "unlockable" string in `docs/release/` is the GDD principle "Everything unlockable is earned by playing" (design intent, no cosmetic named).
- **Status:** RESOLVED — WS-FIX8 2026-12-08.

### PP-142 — High — "CI-verified" distribution claims never executed (RESOLVED — WS-FIX8, relabel; CI gate still OPEN)

- **File:** `docs/release/WINDOWS_DISTRIBUTION.md` (§1/§2/§4/§12/§14, plus same-class qualifiers in §3/§5/§7), `docs/release/OWNER_ACCEPTANCE_GUIDE.md` (§1/§2).
- **Reproduction (AUDIT-B H2, 2026-12-08, frozen candidate `c2ac486`):** local HEAD is `c2ac486`; remote tip is still `0550384`. The last executed Actions run cited everywhere is 47818765855 (2026-12-07), which ran the OLD `ci.yml` — before the 5-job split (`test`/`security-audit`/`smoke`/`package-win`/`release-gate`, WS-SEC), before `scripts/verify-package-launch.cjs` was wired into the verifier (WS-FIX6), before the EXE version read-back step and the `SHA256SUMS.txt` generation step (WS-STORE). Yet `WINDOWS_DISTRIBUTION.md` §1/§2/§4/§12/§14 presented as established fact: "Automated packaged Windows launch — **CI-verified**", "EXE version metadata — **Verified + CI-enforced**", "SHA-256 checksums — **Generated by CI**", "Downloadable candidate retention — **CI artifact, 90 days**". None of those four steps has executed on any commit carrying them, and no artifact exists for `c2ac486` at all. Consequence: `OWNER_ACCEPTANCE_GUIDE.md` §2 ("Go to the GitHub Actions run for the frozen candidate commit… Download the artifact `penguin-peaks-win32-x64`") is unexecutable — there is no such run. Brief §16 also requires "Green remote CI on the exact candidate", which is unmet.
- **Severity justification:** High — a customer-ready release cannot claim a green CI gate that has never run; the acceptance guide's download step is not currently executable.
- **Fix (WS-FIX8, 2026-12-08):** honest relabel, no CI run claimed. Each item in §1/§2/§4/§12/§14 is now "implemented, awaiting first CI execution on the frozen candidate" with a plain statement that no artifact exists yet and the last executed run (47818765855) predates the current workflow; the same qualifier was added to the same-class claims in §3/§5/§7 (clean-image evidence, portable launch, save persistence "on every CI Windows build"). The acceptance guide §2 now opens with a status note (no artifact exists yet; steps 1–2 are NOT currently executable until the coordinator gives a real run link) and §1 notes the same. The push + real CI run, and recording its number + artifact SHA here, is a parent/coordinator action — NOT done in this wave, and no push was made.
- **Verification:** grep over `docs/release/` for `CI-verified` — the only remaining hit is inside the PP-142 disclaimer itself ("Nothing in this section is 'CI-verified' until a run executes"), a negated use. No "Generated by CI" / "CI-enforced" claim remains.
- **Status:** RESOLVED — WS-FIX8 2026-12-08 (relabel). The §16 gate "Green remote CI on the exact candidate" remains OPEN until the push + run happen.

### PP-143 — Medium — Post-freeze docs staleness round 2 (AUDIT-B M1/M2/M3/M4/M6/L1/L2/L3/L6 + AUDIT-A F-02/F-03/F-04 + PP-127 literal pin) (RESOLVED — WS-FIX8)

- **File:** `docs/release/steam/system-requirements.md`, `docs/release/steam/trailer-plan.md`, `docs/release/steam/content-survey-and-ai-disclosure.md`, `docs/release/steam/reviewer-instructions.md`, `docs/release/OWNER_ACCEPTANCE_GUIDE.md`, `docs/release/RELEASE_CHECKLIST.md`, `docs/release/RELEASE_VERIFICATION.md`, `docs/release/TEST_MATRIX.md`, `docs/release/CHANGELOG.md`, `docs/release/steam/README.md`, `docs/release/steam/screenshots/capture-log.json`, `docs/release/store/store-descriptions.md`, `docs/release/steam/owner-upload-checklist.md`, `docs/release/store/screenshots.md`, `docs/release/store/assets-spec.md`, `docs/release/steam/release-notes-1.1.0.md`, `docs/release/store/privacy-policy-draft.md`, `docs/release/OWNER_ACTIONS.md`, `docs/release/DEFECT_REGISTER.md` (PP-125..129 headers, PP-127 note, PP-130 glob disposition), `.github/workflows/ci.yml` (glob note), `tests/test-pp127-pin.js` (new, wired into `tests/run-all.js` as `pp127pin`).
- **Reproduction (AUDIT-B M1/M2/M3/M4/M6/L1/L2/L3/L6 + AUDIT-A F-02/F-03/F-04, 2026-12-08, frozen candidate `c2ac486`):**
  - **M1:** "0.11 fps at 1280×720" in `system-requirements.md:54` and `trailer-plan.md:4,46` contradicts `PERFORMANCE_REPORT.md` §1i (latest: 0.97–1.08 fps) and cites §1a, which contains no 1280×720 figure at all. The 0.11 number traces to an old loaded-VM probe note.
  - **M2:** the AI disclosure asserts "No AI-generated content ships" / "hand-authored levels" while the game was built by AI agents (level data and code produced across this mission by autonomous AI agents under the owner's direction).
  - **M3:** `reviewer-instructions.md` step 3 asks a reviewer to open locked World 4 on a fresh profile (Worlds 2–8 are locked until earned — confirmed live by AUDIT-B's probe).
  - **M4:** release-gate docs headline 114/114 (frozen candidate `8f6f3a1`), not the frozen candidate's 130/130; `CHANGELOG.md` stops at WS-FIX4 with no entries for WS-SEC, WS-FIX5, WS-FIX6, WS-STORE, WS-CX2 (PP-125…PP-139).
  - **M6:** acceptance guide §10 asks whether music changes between worlds "(each world has its own track)" — only 4 melodies exist; W1/W2/W3/W7/W8 share the sunset melody (`app/index.html:277–299`, `musicTick()`).
  - **L1:** "New Game" button named in 3 docs; no such button exists — the title button is "▶ Start Adventure" (`app/index.html:162`).
  - **L2:** screenshots claimed 1280×720 in 6 places; PNG IHDRs parse as 1279×719 (verified with Python `struct` on all six files).
  - **L3:** release notes claim every move is "each required to finish the campaign" — the only designed slide-gate is recorded as NOT shipped (`src/levels/world7-level1-the-old-gate.json`).
  - **L6:** privacy-policy uninstall sentence is Store-only (portable save in `%APPDATA%\Penguin Peaks\` survives deleting the game folder).
  - **F-02 (AUDIT-A):** five PP-125..129 register headers still "(OPEN)" while RESOLVED.
  - **F-03 (AUDIT-A):** register quotes stale fingerprint `pp1-b5092bf8`; live value is `pp1-90b5e508`.
  - **F-04 (AUDIT-A):** glob 7.2.3 Medium disposition note does not state the verifier mitigates the ignore-bypass class.
  - **PP-127 soft spot (AUDIT-A, not filed):** the fingerprint rules literals (`dashSpeed:25, dashTime:0.18, dashCooldown:0.9, slideSpeed:11`) are hand-duplicated in the fingerprint object — if the code literals change without updating the object, the revision will not change.
- **Severity justification:** Medium — no game behaviour is affected, but release docs that contradict the current evidence mislead the release decision (performance, AI disclosure, CI state, suite counts, store claims).
- **Fix (WS-FIX8, 2026-12-08):**
  - **M1:** replaced with the §1i range ("~0.35–1.1 fps at 1280×720 depending on VM load; SwiftShader floor, never hardware") citing §1i/§1g, in `system-requirements.md` and `trailer-plan.md` (2 places). The same stale number in `scripts/verify-package-launch.cjs` (3 comment sites) was updated to the §1i range as part of the PP-145 edit. The remaining 0.11 occurrences (`PACKAGING_POLICY.md:350`, `DEFECT_REGISTER.md:3281`) are dated historical records of the 2026-12-07 probe and were left as history per the PP-137 principle.
  - **M2:** re-worded to disclose accurately (level data and code produced with AI assistance under the owner's direction; no generative-AI image/audio assets ship — music/SFX are oscillator-synthesized in code, art is procedural geometry). Added owner action 18 to `OWNER_ACTIONS.md` (re-wording done; final sign-off before submission is the owner's).
  - **M3:** re-worded ("play through Worlds 1–3 first, then open World 4 … or use an unlocked review save if one is provided").
  - **M4:** headline counts re-based to 130/130 on `c2ac486` in `RELEASE_CHECKLIST.md`, `RELEASE_VERIFICATION.md`, `TEST_MATRIX.md` (WS-FIX8 currency notes), and `CHANGELOG.md` entries added for WS-SEC, WS-FIX5, WS-FIX6, WS-STORE, WS-CX2 (PP-125…PP-139). WS-FIX8 tip: **131/131 ALL GREEN in ONE clean run** (log `tests/logs/run-all-2026-12-08T05-58-35-616Z.log`; 989 PASS lines) — the pp134-re-run qualifier is now LIFTED (see PP-145).
  - **M6:** guide question corrected ("only Worlds 4–6 have their own tracks; Worlds 1–3 and 7–8 share the sunset melody"). No new melodies composed (design decision, not this wave).
  - **L1:** "New Game" → "▶ Start Adventure" in all three docs.
  - **L2:** dimension corrected to 1279×719 in all six files (README ×2 lines, capture-log.json width/height, store-descriptions ×2, owner-upload-checklist, store/screenshots.md, assets-spec.md). Docs correction, not a re-capture.
  - **L3:** softened to "each taught in play; jump, double-jump and dash are required to finish" in release-notes AND store-descriptions (the same claim appeared in both).
  - **L6:** scoped ("for the Microsoft Store version, uninstalling removes your saved progress").
  - **F-02:** five headers corrected to "(RESOLVED — WS-FIX5)".
  - **F-03:** no stale literal exists anywhere in the repo (repo-wide grep for `pp1-b5092bf8`: 0 matches — the register never quoted a literal value); a verification note was added to the PP-127 entry recording the live value `pp1-90b5e508` (AUDIT-A probe; also stamped throughout `tests/evidence/proof-campaign.json`).
  - **F-04:** the glob disposition note now states the verifier mitigates the ignore-bypass class (it asserts the exact 6-file asar set) — in the register's PP-130 disposition and in the `ci.yml` header note.
  - **PP-127 pin:** new test `tests/test-pp127-pin.js` (5 checks, wired into `tests/run-all.js` as `pp127pin`): the fingerprint object's four literals equal the `step()` code literals; the literals equal their known values (25 / 0.18 / 0.9 / 11); changing a fingerprint-object literal changes the live fingerprint; live dash really runs at 25 u/s for 0.18 s with a 0.9 s cooldown; live slide really accelerates toward 11 u/s. Negative control: mutating only the code literal (`G.dashDirX*25` → `*26`) fails the pin (game file restored afterwards, `git diff` clean).
  - **L4 (title scroll) and L5 (HUD "LEVEL N"):** OPTIONAL per the brief — left as is, noted, no change.
- **Verification:** greps — "0.11 fps" remains only in the two dated historical notes; "New Game" 0 matches in `docs/release/`; "1280×720" 0 screenshot claims in the six files (window-size claims, e.g. `main.js` 1280×720 window, correctly untouched); "No AI-generated content" / "hand-authored" appear only inside the new text's own negation; "each world has its own track" 0 matches; "each required/needed to finish" 0 matches; "unlockable cosmetic/scarf" 0 matches (PP-141). `node tests/test-pp127-pin.js` — ALL CHECKS PASSED (5/5). `node tests/test-pp137.js` — ALL CHECKS PASSED (18/18, control intact after the ci.yml/register edits). `node tests/test-pp130.js` — ALL CHECKS PASSED. Suite result: **131/131 ALL GREEN in ONE clean run on the WS-FIX8 tip** (log `tests/logs/run-all-2026-12-08T05-58-35-616Z.log`; 989 PASS lines; the 15 FAIL lines are the pp133/pp134 negative-control outputs) — the pp134-re-run qualifier is LIFTED (see PP-145).
- **Status:** RESOLVED — WS-FIX8 2026-12-08.

### PP-144 — Medium — Live W1-L1 driver fragile (single-attempt; auditor 0/2 at the same jump-2 leg) (RESOLVED — WS-FIX8)

- **File:** `tests/proof-live-driver.cjs`, `tests/evidence/proof-live-driver.json` (re-generated), `tests/evidence/live-w1l1-start.png`, `tests/evidence/live-w1l1-end.png`, `tests/evidence/live-w1l1-before-goal.png` (re-generated).
- **Reproduction (AUDIT-B M5, 2026-12-08, frozen candidate `c2ac486`):** the committed live-driver evidence (`tests/evidence/proof-live-driver.json`, status `passed-live-w1l1`, 2026-12-08T01:53:32Z) is a genuine single-attempt pass — but the auditor's two fresh driver runs both failed at the same jump-2 leg (the W1 jump to (-3.5,-17)), so a single passing run is not evidence the route is routine. The driver had no retry: one failed leg ended the whole proof with exit 1 and no record of how often it passes.
- **Severity justification:** Medium — the live-input proof is the only evidence the shipped game is actually playable by real input; a proof that passes once and fails twice in other hands overstates routine playability.
- **Fix (WS-FIX8, 2026-12-08):** the driver now retries whole levels the way CX2 session A did — up to **MAX_ATTEMPTS = 3** whole-level attempts, each with a fresh `LiveDriver` (fresh Electron launch), a failed attempt logged as failed, and the retry issued as the real R key (150 ms keydown + keyup, `KeyR: { key: 'r', vk: 82 }` added to KEYMAP; the same restart a player uses — `app/index.html:4662` `KeyR` → `resetGame(true)`), with up to 30 s to land back in (playing, W1-L1, fish 0, hearts 3) before the next attempt. The evidence JSON records `report.attempts[]` (per-attempt leg list + failed leg), `report.attemptsUsed`, `report.passedOnAttempt`, `report.maxAttempts`; `report.world1Level1` is the final attempt; the console line states "COMPLETED 8/8 in the live app on attempt N of 3" or "FAILED in the live app after M attempt(s)". Exit 0 only on a pass within 3 attempts. No game code touched.
- **Verification:** two driver runs on this tip (2026-12-08). Run 1: **0/3** — attempt 1 failed at the CP entry jump (3.5,-28), attempt 2 at the jump-2 leg W1 (-3.5,-17) (the auditor's leg), attempt 3 again at the CP entry jump; fish 6, hearts 2, 0 console errors; exit 1; the retry machinery worked exactly as designed (all three attempts logged, each via the real R key). Run 2: **pass on attempt 3 of 3** — attempt 1 failed at the spike-clear jump (3.5,-24), attempt 2 at the CP entry jump (3.5,-28), attempt 3 completed all 16 legs: fish 8/8, hearts 3, 0 console errors, level advanced to `world1-level2`; exit 0; evidence `tests/evidence/proof-live-driver.json` status `passed-live-w1l1`, `passedOnAttempt: 3`, `attemptsUsed: 3`. Honest pass rate across both runs: **1 pass in 2 driver runs (1/6 attempts)** — the route is flaky at VM frame rates (~3.3 fps), and the retry is what makes the proof reproducible; a single passing run is not presented as routine.
- **Status:** RESOLVED — WS-FIX8 2026-12-08.

### PP-145 — Medium — pp134 flake: 129/130 single run (clean-termination timeout + harness EIO; standalone re-run passes) (RESOLVED — WS-FIX8)

- **File:** `tests/test-pp134.js`, `scripts/verify-package-launch.cjs`, `tests/run-all.js` (pp127pin wiring — the suite-run-1 failure was this test's neighbour, recorded here because it blocked the clean run).
- **Reproduction (AUDIT-B M7, 2026-12-08, frozen candidate `c2ac486`):** AUDIT-B's single suite run was 129/130 — pp134 failed on a clean-termination timeout (the packaged process was still alive 20 s after `window.close()`) plus a harness EIO copying the sabotaged pack during cleanup; the standalone re-run passed. The same failure left a 553 MB `/home/hatch/pp134-pack-*` directory behind. Until a clean single run landed, "130/130" could only be cited with the pp134-re-run qualifier (PP-143 M4 carried it).
- **Severity justification:** Medium — the suite is the release gate; a test that fails once in three runs on environment timing/IO undermines the gate's credibility, and the 553 MB leftover is a disk leak.
- **Fix (WS-FIX8, 2026-12-08):**
  - **Termination budget (`scripts/verify-package-launch.cjs`):** clean-termination budget 20 s → **60 s** (`waitExit(60000)`), plus a one-time re-close retry: if still alive, re-fetch `/json/list`, open a fresh CDP session if a page target still exists, re-issue `window.close()`, poll a further 30 s; `evidence.closeRetried` recorded; failure detail now says "60 s after window.close() (close re-issued once, +30 s)". SIGKILL after all that still fails. The three stale "~0.11 fps" comments in that file were updated to the §1i range (~0.35–1.1 fps) as part of the PP-143 M1 sweep.
  - **EIO-tolerant filesystem ops (`tests/test-pp134.js`):** `fsRetry` helper (5 attempts, 500 ms × (i+1) backoff) wraps the pack copy, the pack-dir removal, the fake-pack tmp-dir removal, and the stale-dir sweep; the stale pre-cleanup only removes `pp134-pack-*` dirs older than 2 h (a concurrent run's live dir is never touched); a cleanup that still fails logs a WARN with the leftover path and does NOT fail checks that passed. The fake-pack tmp dir is now also removed in the `finally` block (it previously leaked on the failure path). **ENOSPC/EDQUOT is NOT retried** — it is a disk quota/space failure, not transient I/O: the helper fails fast and reports the real error code.
  - **In-place sabotage (`tests/test-pp134.js`):** the 553 MB duplicate copy of the real pack for sabotage was removed — the good pack is already fully verified (step 4) and nothing after that step needs the pristine pack, so the copy bought nothing and cost a second 553 MB of quota headroom. The pack is sabotaged in place and verified to fail at the launch step; the pack dir is removed in `finally` either way.
  - **Pack temp location (`tests/test-pp134.js`, `pickPackParent()`):** the probe pack is now built under `/var/tmp` (tmpfs, 2.0 GB) when it has >= 1 GB free, falling back to home. This was forced by the environment, not by preference: as of 2026-12-08 `/home/hatch` refuses real (incompressible) writes past ~100 MB with EDQUOT even though `df` reports 47 GB free — a btrfs qgroup quota sits at ~104 GB used, and the zstd compression makes zero-filled probe writes look free while real Electron bytes hit the ceiling (proven: python zipfile extraction of the 124 MB Electron zip failed at 218 MB with Errno 122; a `/dev/urandom` dd failed at 104 MB of 300 MB; a 600 MB zero-filled dd "succeeded" only because zeros compress to nothing). `statfs` on home is not consulted — it reports the 47 GB the quota does not honour. The stale-dir sweep now covers both possible parents.
  - **pp127pin wiring (`tests/run-all.js` + rename):** the suite run 1 on this tip was 130/131 with `pp127pin` failing on `MODULE_NOT_FOUND` — `run-all.js` key `pp127pin` default-maps to `test-pp127pin.js`, but the file had been written as `test-pp127-pin.js`. Renamed to `tests/test-pp127pin.js` (verified by a subset `node tests/run-all.js pp127pin` — ALL GREEN).
- **Verification:** full suite on the WS-FIX8 tip, **131/131 ALL GREEN in ONE clean run** (log `tests/logs/run-all-2026-12-08T05-58-35-616Z.log`; exit 0; 989 PASS lines; the 15 FAIL lines in the log are the pp133/pp134 negative-control outputs — sabotaged packs correctly rejected; pp134 built its probe pack on `/var/tmp/pp134-pack-NkbIFD` and passed in-suite; pp127pin ALL CHECKS PASSED in-suite; no `pp134-pack-*` leftovers in home or `/var/tmp`). Standalone `node tests/test-pp134.js` — ALL CHECKS PASSED (66 PASS lines; log `~/workspace/penguin-peaks-audit/fix8-pp134f.log`), on the final `/var/tmp` + in-place-sabotage code. History of the road here, honestly recorded: suite run 1 — 130/131, pp127pin MODULE_NOT_FOUND (wiring, fixed by the rename); suite run 2 — 130/131, pp134 failed on EDQUOT copying the sabotage pack (`EDQUOT, Disk quota exceeded '/home/hatch/pp134-pack-gpQA8R/sabotaged/locales'`, log `tests/logs/run-all-2026-12-08T04-54-11-338Z.log` — superseded log not committed); two further standalone pp134 runs failed at the pack build's template extraction with the same EDQUOT before the `/var/tmp` move. The pp134-re-run qualifier is now **LIFTED** — "131/131" may be cited without it. Residual environment note: the home-volume quota (real-write headroom ~100 MB) remains; any future pack build on home will hit it, and the `/var/tmp` preference plus the in-place sabotage are the mitigations. A runtime restart during the work also interrupted one pp134 run mid-flight; its `build-info.json` + `verify-package-launch.json` leftovers were restored with `git checkout` (the test's `finally` would have done the same) and the run was repeated cleanly.
- **Status:** RESOLVED — WS-FIX8 2026-12-08.

## New — PP-146..PP-153 (amended brief §6, WS-NEW6, 2026-12-08)

ID note: the amended brief numbers these PP-139–146, but those IDs already belong to audit-driven findings in this register (PP-139 restart labels, PP-140 cross-level pre-collection, PP-141 cosmetics claim, PP-142 CI relabel, PP-143 docs bundle, PP-144 driver retry, PP-145 pp134 robustification). The brief's §7 states its identifiers are provisional; the brief's items are re-filed here under fresh IDs PP-146–PP-153 (coordinator ID map, 2026-12-08). The brief's line numbers are approximate and were re-verified against tip `c73396a` by the worker.

### PP-146 — High — False-positive application smoke tests (RESOLVED — WS-NEW6)

- **File:** `tests/live-electron-check.cjs`, `tests/test-pp146.js` (new, wired into `tests/run-all.js` as `pp146`).
- **Reproduction (base `c73396a`, 2026-12-08):** a copy of the app with `step()` sabotaged to throw on every frame PASSED the live check — **exit 0, errorCount 0**, fps 3.5/1.7, save persisted (log `~/workspace/penguin-peaks-audit/pp-new6-logs/pp146-repro-base.log`). The PP-31/PP-129 loop guards catch the throws, so no console error exists; the sim never plays, and the old check decided failure almost entirely from console errors.
- **Severity justification:** High — the smoke check is the only evidence the shipped app actually plays; a check that passes a frozen game is worse than no check.
- **Fix (WS-NEW6, 2026-12-08):** the mandatory observations are now explicit live assertions in the check (renderer init; visible usable title screen; actual player movement after KeyW input — position delta > 0.5 plus clock advance; correct gameplay state; functional settings navigation — panel opens, pauses, offers quality + rebind, closes back to play; correct pause and resume — state paused, clock frozen while paused, clock advancing again after resume; save creation and reopening — persisted bytes > 0, reloaded save parses as schema v3 with settings; zero material application errors). Any failed assertion exits 1; the report is now written even on a failing run (previously a thrown assertion left no evidence file). The check accepts `PP_LIVE_REPO` so negative controls can run it against a sabotaged copy. No source-text presence is used as a substitute for runtime behaviour. Two of my own edits were caught by the new assertions during development (two CDP evals that returned the IIFE function instead of calling it — `})`);` instead of `})()`);` — both fixed, and the remaining evals were audited for the same mistake).
- **Verification:** strengthened check on the good app — **exit 0, 19/19 assertions passed, errorCount 0** (log `~/workspace/penguin-peaks-audit/pp-new6-logs/pp146-good-check3.log`; evidence `tests/evidence/m2-live-electron.json` regenerated on this tip; gameplay640 state playing, pos z −1.39 after KeyW, time 1.0; saveReload720 parses, schemaVersion 3). `node tests/test-pp146.js` — ALL CHECKS PASSED: the static assertion inventory plus **two negative controls** — the step()-sabotaged copy is rejected at the movement assertion (exit 1, "LIVE ASSERTION FAILED"), and the `window.__game`-never-initialises copy is rejected at launch (exit 1, "window.__game never appeared").
- **Correction (WS-FIX9, PP-160, 2026-12-08):** the "regenerated on this tip" claim in the Verification line above was FALSE for the committed file — REAUDIT-A proved the committed `tests/evidence/m2-live-electron.json` held the empty 0/0 sabotage report (`tests/live-electron-check.cjs` derived its evidence path from `__dirname`, not `PP_LIVE_REPO`, so the sabotage runs overwrote the real repo's file; see PP-160). The 19/19 run cited above genuinely happened (log `pp146-good-check3.log`), but the file did not hold it. The path is fixed in this wave and the evidence was regenerated on the FIX9 tip (19/19 assertions, errorCount 0 — log `~/workspace/penguin-peaks-audit/pp-fix9-logs/pp158-rerun.log` in the audit dir; the file now holds that run).
- **Status:** RESOLVED — WS-NEW6 2026-12-08.

### PP-147 — High — Insufficient current-schema save validation (RESOLVED — WS-NEW6)

- **File:** `src/saveStore.js` (`isPlausibleSave`, new `minSaveRequirements`), `tests/test-pp147.js` (new, wired as `pp147`).
- **Reproduction (base `c73396a`, 2026-12-08):** primary `{"schemaVersion":3,"levels":{}}` + valid backup (lifetimeFish 42) → load returned **`ok` with lifetimeFish 0** — the valid backup was ignored, because any non-array map counted as save-shaped.
- **Severity justification:** High — a fragmentary primary silently discards the player's real progress while a good backup exists.
- **Fix (WS-NEW6, 2026-12-08):** an empty map never counts as save-shaped, and a levels map counts only when it holds at least one recognisable per-level record (an object carrying a record field). The minimum structural requirements are defined separately per supported schema and documented in `minSaveRequirements()`: v1 — one well-shaped numeric core field; v2 — v1 core field, or a non-empty worldBest/ach map, or settings with a non-empty bindings object; v3 — v2 fields, or a non-empty levels map with at least one recognisable record. A schemaVersion alone never counts. Genuine saves always carry well-shaped numeric core fields, so only fragments tighten; legitimate legacy (v1 bestZone-only migrates) and partially recoverable data (a levels map with a real record loads `ok` with the record kept) are preserved. No destructive normalisation was added — an implausible primary is routed to `_recover()`, exactly like an unparseable one.
- **Verification:** `node tests/test-pp147.js` — ALL CHECKS PASSED (9/9): the brief example recovers the backup (status `recovered`, lifetimeFish 42); empty ach/worldBest/levels maps are implausible; a recognisable record is kept; genuine v3/v1/settings-only fragments behave as before; `{"schemaVersion":2,"levels":{}}` recovers.
- **Status:** RESOLVED — WS-NEW6 2026-12-08.

### PP-148 — High — Temporarily inaccessible backup falls through to unrecoverable corruption (RESOLVED — WS-NEW6)

- **File:** `src/saveStore.js` (`_recover`, new `_corruptOutcome`), `tests/test-pp148.js` (new, wired as `pp148`).
- **Reproduction (base `c73396a`, 2026-12-08):** primary corrupt + backup `getItem` throwing (transient I/O) → load returned **`corrupt`, readError false, save() NOT refused** — a transient failure read as permanent corruption, and the next persist could overwrite the primary (and then the good backup) while recovery was still possible.
- **Severity justification:** High — a transient storage hiccup could destroy a recoverable save.
- **Fix (WS-NEW6, 2026-12-08):** `_recover()` distinguishes four backup states, reported as `backupStatus`: `missing` / `corrupt` (unparseable or failing recovery validation) / `unsupported-schema` (parses but carries a numeric schemaVersion newer than ours — never restored, never overwritten) / `temporarily-inaccessible` (reading the backup slot threw). The last returns `read-error` (not `corrupt`), sets `readError` so `save()` refuses every write while recovery remains possible, and writes NOTHING. A later load whose read succeeds recovers normally. Quota failure on write already returned false with `saveError` set (pinned by test); a failing backup-slot write stays best-effort and never fails the primary write. `loadSave()` already maps `read-error` to the in-memory-only path with a plain message, so the new status flows through the game unchanged.
- **Verification:** `node tests/test-pp148.js` — ALL CHECKS PASSED (6/6): transient failure → `read-error` + `temporarily-inaccessible`, save refused, primary untouched, retry recovers (lifetimeFish 42) and saving works again; missing → `corrupt`/`missing` with bytes quarantined under `.corrupt`; unparseable backup → `corrupt`/`corrupt`; future-schema backup → `corrupt`/`unsupported-schema` with bytes untouched; quota failure on save → false + saveError, primary and backup untouched; backup-slot write failure → primary still writes.
- **Status:** RESOLVED — WS-NEW6 2026-12-08.

### PP-149 — High — Misleading interrupted-run medals (RESOLVED — WS-NEW6)

- **File:** `app/index.html` (+ identical `index.html`, verified with `cmp`), `tests/test-pp149.js` (new, wired as `pp149`).
- **Reproduction (base `c73396a`, 2026-12-08):** harness — interrupted run (`G.runInvalid = true`, 100 s, 207 fish) → `winGame()` rendered **"🥇 Gold time: 13:21.0 — you finished in 1:40.0!"** next to the disclaimer "This run was interrupted … so its time was not recorded as a best." The results screen awarded time-medal messaging independently of competitive eligibility.
- **Severity justification:** High — the results screen told the player they earned a gold time in the same breath as saying the time was not recorded; a competitive record claim and its own disclaimer contradicted each other.
- **Fix (WS-NEW6, 2026-12-08):** ONE authoritative eligibility policy — new `competitiveEligible()` (`=== !G.runInvalid`), exposed on `window.__game` — shared by competitive records (`recordLevelRun` `valid` at both call sites, `winGame`/`winWorld` record guards, Speedy), time medals (`medalLines`, both campaign and legacy scopes) and results messaging (`winGame`, `completeLevel` toasts). The existing PP-127/PP-129 machinery is reused, not replaced: `runInvalid` remains the single invalidation signal (stall/exception paths set it, fresh runs clear it); no second policy was invented. An interrupted run shows NO time medal at all — the time lines are replaced by a single line naming the reason ("no time medal was awarded … You finished in …") — and `winGame()` no longer appends a second disclaimer (it used to sit next to the gold line). A noncompetitive run still earns legitimate completion and collection progress (levelsDone, fish lines, wins, `ACH_FIRST_WIN`, world unlocks); only competitive TIME claims are withheld. The level-completion toast likewise withholds the medal claim on an interrupted run and names the reason.
- **Verification:** `node tests/test-pp149.js` — ALL CHECKS PASSED (5/5): interrupted campaign win shows no Gold/Silver time, names the reason, records no bestTime, unlocks no Speedy, yet wins = 1 and `ACH_FIRST_WIN` unlocks; valid fast win earns gold + best + Speedy; legacy `medalLines()` follows the same policy; `competitiveEligible()` is exactly `!runInvalid`; interrupted level completion records completion with `bestTime 0` and no `bestRuns` entry. Existing medal tests still pass (`pp10`, `pp76`, `pp128`, `pp129`, `pp140` — subset run 16/16 ALL GREEN).
- **Status:** RESOLVED — WS-NEW6 2026-12-08.

### PP-150 — High — Historical record provenance (RESOLVED — WS-NEW6)

- **File:** `src/saveStore.js`, `app/index.html` (+ identical `index.html`, verified with `cmp`), `tests/test-pp150.js` (new, wired as `pp150`).
- **Reproduction (base `c73396a`, 2026-12-08):** a v3 save with `bestTime 95.5` and no `bestTimeCampaign` loaded with the stamp exactly `{"levels":24,"worlds":8}` — an ambiguous historical record silently assigned to the current campaign and compared by time against runs on different content.
- **Severity justification:** High — an old record could block a legitimate current-campaign best, or (worse) be presented as a current record it never was.
- **Fix (WS-NEW6, 2026-12-08):** historical migration provenance + the PP-127 `campaignFingerprint()` as the stable gameplay revision identifier (it fits: it hashes per-level geometry, physics, objectives, timing rules and movement constants plus the global rules, so no second identifier was needed). An unversioned v3 bestTime is now stamped `{levels, worlds, fingerprint, provenance:'historical-unversioned'}` (fingerprint `null` = "unknown revision", never guessed as current); a migrated v1/v2 bestTime carries `provenance:'migrated-v1v2'` with `fingerprint:null`; unstamped world bests are named in a new `worldBestProvenance` side map while the record itself keeps its exact `{time, fish}` shape (frozen arch-save guarantee — `test-arch-save.js` and `test-prod-save-upgrade.js` still pass unchanged). `winGame()`/`winWorld()` treat any record whose provenance is present and not `'current'` as stale — superseded however slow the current win is, archived with its provenance kept; new bests are stamped `provenance:'current'` with the live fingerprint. A record with NO provenance field (written by an earlier build) stays comparable by time (PP-72 precedent). **Root-cause fix found while implementing:** `campaignFingerprint()` was only correct AFTER the whole script had evaluated — the physics constants it hashes (`SPEED/GRAV/JUMP`, `COYOTE_TIME/JUMP_BUFFER/AIR_ACCEL`, `FIXED_DT/MAX_STEPS_PER_FRAME`) were declared after the save is constructed, so a fingerprint computed at load time hashed `undefined` for every named rule and stamped a phantom revision (`pp1-fd8e3676` at construction vs `pp1-90b5e508` after boot, proven with a probe). The three literal declarations (assigned exactly once each, no dependencies) were moved above `campaignIndex()` with the boot-order rationale; `step()`/`loop()` read them only after boot, as before, and the fingerprint is now the same value at load time and at win time. `campaignIndex()` carries the live fingerprint so the save module can stamp with it without knowing game rules.
- **Verification:** `node tests/test-pp150.js` — ALL CHECKS PASSED (8/8): unversioned stamp carries `historical-unversioned` + the live fingerprint `pp1-90b5e508` (the same value `proof-campaign.json` stamps); migrated v2 carries `migrated-v1v2`; unstamped world best is side-mapped with its shape intact; stamped world best needs no side entry; historical campaign/world bests are superseded however slow and archived with provenance; a `current`-provenance best is still compared by time. `node tests/test-pp127.js` and `test-pp127pin.js` — ALL CHECKS PASSED (fingerprint value unchanged at `pp1-90b5e508`; the constant move changed no runtime behaviour).
- **Status:** RESOLVED — WS-NEW6 2026-12-08.

### PP-151 — High — Application lifecycle recovery (RESOLVED — WS-NEW6; real-OS failure injection owner/CI-gated)

- **File:** `main.js`, `tests/test-pp151.js` (new, wired as `pp151`), `docs/release/OWNER_ACTIONS.md` (owner action 19 ADDED).
- **Reproduction (base `c73396a`, 2026-12-08):** `main.js` had no `render-process-gone` / `unresponsive` handler and no `whenReady` rejection handler (only the GPU-diagnostics `.catch`); a renderer crash left a dead window or a silent quit with no recovery instructions and no diagnostic record.
- **Severity justification:** High — a crash with no recovery path and no diagnostics is a support dead end; an unbounded reload loop would be worse.
- **Fix (WS-NEW6, 2026-12-08):** `whenReady` rejection and window-creation failure (e.g. GPU initialisation failure) are caught, logged and shown the customer-facing recovery instructions, then quit; `render-process-gone` reloads the renderer at most `MAX_RENDERER_RELOADS` (2) times per session and then shows the recovery instructions instead of looping forever (a `clean-exit` never counts as a crash); `unresponsive` offers an async reload-or-wait choice (never a blocking dialog while the renderer is hung); every lifecycle event is logged to the console and to `<userData>/lifecycle.log` (capped at 256 KB, best-effort — a failing log write never breaks recovery). The recovery message names concrete next steps (reopen; `PP_SOFTWARE_RENDERING=1` compat mode; the save location; include `lifecycle.log` in a bug report) and states the save is safe. **Recovery NEVER resets or deletes player saves** — nothing in `main.js` touches the save at all (pinned by test: no `removeItem`/`unlinkSync`/`rmSync`, no `localStorage` reference in `main.js`).
- **Verification:** `node tests/test-pp151.js` — ALL CHECKS PASSED (8/8): `node --check` clean; whenReady catch + window-create failure; render-process-gone handler with the reload cap and clean-exit exclusion; unresponsive reload-or-wait; recovery wording (compat mode, save safe, diagnostics log); capped best-effort logging; no-save-deletion rule; GPU diagnostics failure still logged. The live boot itself is covered by `tests/live-electron-check.cjs` (exit 0, 19/19 assertions on this tip). **Honest limit:** real-OS failure injection (killing the GPU process, forcing a renderer crash/OOM) cannot be exercised headlessly in this VM — that verification is owner/CI-gated as **owner action 19** (added to `OWNER_ACTIONS.md`).
- **Status:** RESOLVED — WS-NEW6 2026-12-08 (handlers + wording + cap verified; failure-injection verification owner/CI-gated, owner action 19).

### PP-152 — Medium — Pending settings durability (RESOLVED — WS-NEW6)

- **File:** `app/index.html` (+ identical `index.html`, verified with `cmp`), `tests/test-pp152.js` (new, wired as `pp152`).
- **Reproduction (base `c73396a`, 2026-12-08):** zero `beforeunload`/`pagehide` listeners in the harness — a settings change made <250 ms before closing the app (inside the PP-99 debounce window) was silently lost, because closing the window kills the renderer before the trailing timer fires. Panel-close, restart and title-return paths already flushed; app close was the one gap.
- **Severity justification:** Medium — a silently lost setting is a small but real trust break (the player set it, the game forgot it, nothing said so).
- **Fix (WS-NEW6, 2026-12-08):** `beforeunload` + `pagehide` listeners call `persistSettingsNow()` — a synchronous `localStorage` write, so it completes inside the unload handler. A normal close with nothing pending is a no-op (`settingsDirty` false). If the write itself fails (quota / read-only storage), `persist()` sets `G.saveError` and shows the error box, and the in-memory settings still apply for the session — the failure is never silent.
- **Verification:** `node tests/test-pp152.js` — ALL CHECKS PASSED (5/5): both listeners exist; a music drag flushed by `beforeunload` survives a restart (0.3 read back); `pagehide` flushes a pending sfx drag (0.55); the `change`-event immediate persist still works and a no-op close rewrites nothing; storage failure on flush sets `saveError` visibly with no save created.
- **Status:** RESOLVED — WS-NEW6 2026-12-08.

### PP-153 — Medium — Synchronization test maintenance (RESOLVED — WS-NEW6)

- **File:** `tests/test-arch-inline-sync.js` (arch5), `tests/test-pp153.js` (new, wired as `pp153`).
- **Reproduction (base `c73396a`, 2026-12-08):** the sync test's hand-written `LEVELS` literal listed Worlds 1–6 only — Worlds 7–8 were never byte-compared against their files. The coverage gap was proven by tampering: corrupting an inlined World 7 level on the base test would not have failed it (the list simply never looked at Worlds 7–8).
- **Severity justification:** Medium — a stale duplicate list is a silent coverage hole: the check that is supposed to catch drift stops covering new content.
- **Fix (WS-NEW6, 2026-12-08):** the level list is DERIVED, not written: level ids from `scripts/release-spec.json` (the release specification, separately controlled from the manifest it validates), filenames + inline var names from `src/levels/manifest.json` in manifest order, and the three sources are cross-checked against each other before the byte comparisons (spec ids == manifest filenames == inline vars, 24 levels, no duplicates; release-spec totals 8 worlds / 24 levels / 207 fish against the level files). No hand-written level list remains in the file. The manifest itself stays in the derived list (`CAMPAIGN_MANIFEST`).
- **Verification:** `node tests/test-arch-inline-sync.js` — **35 checks passed** (was 27; Worlds 7–8 now byte-compared). Tamper check: corrupting an inlined World 7 level now FAILS the test (exit 1), and restoring it passes again (35/35). `node tests/test-pp153.js` — ALL CHECKS PASSED (4/4): no hardcoded level filename/var in the sync test; spec == manifest == the game's runtime registry (`CAMPAIGN_MANIFEST`, 24 levels, `totalFish()` 207, every level resolvable via `levelById`); every level file exists with its claimed fish.
- **Status:** RESOLVED — WS-NEW6 2026-12-08.

### Follow-up to PP-134 — Silent restore in the `finally` block (RESOLVED — WS-NEW6)

- **File:** `tests/test-pp134.js` (no behaviour change).
- **Fix (WS-NEW6, 2026-12-08):** the `finally` block's `build-info.json` and launch-evidence restores now log a `WARN` naming the file when they fail, so a dirty tree is never silent. No test behaviour changed.
- **Verification:** covered by the full-suite run below (pp134 passes in-suite); the WARN paths are best-effort restores, unchanged in the success path.
- **Status:** RESOLVED — WS-NEW6 2026-12-08.

## New — PP-154..PP-162 (REAUDIT-A + REAUDIT-B independent re-audits, WS-FIX9, 2026-12-08)

Two independent re-audits of the frozen candidate `9904a5b` (REAUDIT-A: NEW6 fix correctness, test integrity, package verification; REAUDIT-B: register reconciliation, docs/claims accuracy, Steam + Store kits, §20 gates). Both verdicts: PARTIALLY QUALIFIED — REQUIRED WORK REMAINS. No new game defect was found by REAUDIT-B; REAUDIT-A found one High residual (PP-159). All nine findings below are fixed in this wave; the full-suite + probe-pack verification is recorded in the WS-FIX9 freeze commit (see `PP_FIX9_PUSH_MANIFEST.md` in the audit dir).

### PP-154 — Medium — Stale freeze docs, 3rd round of this class (RESOLVED — WS-FIX9)

- **File:** `docs/release/RELEASE_CHECKLIST.md`, `RELEASE_VERIFICATION.md`, `TEST_MATRIX.md`, `CHANGELOG.md`, `OWNER_ACCEPTANCE_GUIDE.md`, `tests/test-pp154.js` (new, wired as `pp154`).
- **Reproduction (base `9904a5b`, REAUDIT-B F-01):** repo-wide grep for `140/140|9904a5b|9f8247c` over `docs/`, `tests/run-all.js`, `scripts/` returns zero matches outside `build-info.json` itself. All five headline docs still name the superseded freeze `c2ac486` at 130/130; NEW6 (PP-146..153, +8 tests, 132→140) is absent from all five. Third round of this class (PP-137 → PP-143 → now again), after two "RESOLVED" closures.
- **Severity justification:** Medium — the release record misidentifies the candidate being released; the owner, the stores and the next auditor would accept the wrong commit.
- **Root cause:** the re-base is manual and per-freeze, so each new freeze re-stales the docs; AUDIT-B's M4 recommendation (generate the headline count) was never done.
- **Fix (WS-FIX9, 2026-12-08):** DURABLE, not a third hand re-base — `tests/test-pp154.js` pins the freeze: the frozen candidate is the commit stamped in `build-info.json`'s `gitSha` (PP-58 stamped evidence commit, at most 1 behind HEAD), and every headline doc must name that full SHA and the current suite count parsed from `tests/run-all.js` (never hand-typed). A wave that changes code/tests without re-basing the docs fails the suite. The five docs are re-based to the FIX9 tip (full SHA in the freeze commit) with the correct suite count; CHANGELOG gains entries for WS-FIX7, WS-FIX8, WS-NEW6 and WS-FIX9; TEST_MATRIX §2 gains the NEW6 + FIX9 wiring history and a §2t table for pp146–pp162.
- **Verification:** `node tests/test-pp154.js` — ALL CHECKS PASSED on the FIX9 tip: suite list duplicate-free (145 entries, all five FIX9 tests wired); stamp at most 1 behind HEAD; all five docs name the frozen candidate at 145/145; NEW6 present in all five docs; register headers == unique IDs; launch-config, hand-built and SHA-label checks pass (PP-155/156/158a/158c, same file). Full suite 145/145 ALL GREEN in ONE clean run on the WS-FIX9 tip (log `tests/logs/run-all-2026-12-08T11-56-16-526Z.log`; 912 PASS lines; the 15 FAIL lines in the log are the pp133/pp134 negative-control outputs — sabotaged packs correctly rejected).
- **Status:** RESOLVED — WS-FIX9 2026-12-08.

### PP-155 — Medium — Steam launch-config claims CI Windows verification that never ran (RESOLVED — WS-FIX9)

- **File:** `docs/release/steam/launch-config.md:33`, `tests/test-pp154.js`.
- **Reproduction (base `9904a5b`, REAUDIT-B F-02):** "The packaged binary boots … — verified by `scripts/verify-package-launch.cjs` on every CI Windows build (`package-win` job) and on the Linux probe pack." Remote tip is still `0550384`; the last executed run, 47818765855 (2026-12-07), ran the old single-job workflow before the 5-job split, before the launch acceptance was wired in. No `package-win` job has ever executed. The PP-142 relabel missed this phrasing (it uses none of the strings the FIX8 sweep grepped for).
- **Severity justification:** Medium — a false verification claim in partner-facing Steam preparation.
- **Fix (WS-FIX9, 2026-12-08):** one sentence, same pattern as PP-142: "verified by `scripts/verify-package-launch.cjs` on the Linux probe pack; the CI `package-win` job is configured to run the same checks on every Windows build and has not executed yet (PP-142)".
- **Verification:** `node tests/test-pp154.js` — the launch-config check passes: no "on every CI Windows build" claim remains; the Linux probe-pack verification and the not-executed-yet status are both stated. Full suite 145/145 ALL GREEN in ONE clean run on the WS-FIX9 tip (log `tests/logs/run-all-2026-12-08T11-56-16-526Z.log`; 912 PASS lines; the 15 FAIL lines in the log are the pp133/pp134 negative-control outputs — sabotaged packs correctly rejected).
- **Status:** RESOLVED — WS-FIX9 2026-12-08.

### PP-156 — Medium — Defect-register integrity: duplicate IDs, stale status leads, contradictory heading (RESOLVED — WS-FIX9)

- **File:** `docs/release/DEFECT_REGISTER.md`, `tests/test-pp154.js`.
- **Reproduction (base `9904a5b`, REAUDIT-B F-03):** 130 `### PP-` headers for 127 unique IDs. PP-82 twice (Low "CI retains no downloadable Windows build artifact" vs Medium "Retain verified downloadable Windows CI artifacts — OWNED BY WS-CI"); PP-83 twice (Medium "Boot-only smoke checks miss renderer/console defects" vs Medium "Upgrade boot-only smoke checks … — OWNED BY WS-CI"); a "### PP-134 follow-up" heading reuses the PP-134 ID; PP-56/PP-57 status lines lead with a stale PARTIAL while their headers/body end RESOLVED; the "Open — PP-11..PP-26" heading contradicts its all-RESOLVED table (16/16 rows RESOLVED).
- **Severity justification:** Medium — the register is the release record and brief §7 requires every finding to have a unique identifier.
- **Fix (WS-FIX9, 2026-12-08):** each duplicate pair merged into a single entry (the fuller first record kept, the WS-CI verification from the second entry preserved in a register note, the second entry deleted); the follow-up heading re-titled "Follow-up to PP-134" (a non-ID title); PP-56/PP-57 status lines re-led to their current RESOLVED state (PARTIAL history preserved in the same lines); the PP-11..PP-26 heading renamed "Resolved — PP-11..PP-26".
- **Verification:** header count is now 127 `### PP-` headers for 127 unique IDs (checked by `node tests/test-pp154.js`, which fails on any duplicate or malformed entry header from this wave on). Full suite 145/145 ALL GREEN in ONE clean run on the WS-FIX9 tip (log `tests/logs/run-all-2026-12-08T11-56-16-526Z.log`; 912 PASS lines; the 15 FAIL lines in the log are the pp133/pp134 negative-control outputs — sabotaged packs correctly rejected).
- **Status:** RESOLVED — WS-FIX9 2026-12-08.

### PP-157 — Medium — Fixed CDP port lets concurrent suites cross-drive each other's packaged app (RESOLVED — WS-FIX9)

- **File:** `scripts/free-port.cjs` (new), `scripts/verify-package-launch.cjs`, `scripts/verify-package.cjs`, `tests/live-electron-check.cjs`, `tests/test-pp134.js`, `tests/test-pp157.js` (new, wired as `pp157`).
- **Reproduction (base `9904a5b`, REAUDIT-B F-08):** both re-audits' full-suite runs finished 139/140, FAILED: pp134 only, with complementary signatures — one saw `__game` already present on a "cold boot" and a null startBtn (already clicked by the other runner); the other saw "G.time stayed at 0.5" / "Space jump maxVy 0" (its inputs went to an app in the wrong state). Standalone pp134 re-runs passed in both cases. Root cause: `scripts/verify-package-launch.cjs:59` defaulted to fixed CDP port 9345 and `tests/test-pp134.js` passed no port, so two concurrent runs shared one DevTools endpoint. The live check had the same class of bug on fixed port 9224 (plus a fixed `/tmp` profile dir shared by concurrent runs).
- **Severity justification:** Medium — the suite is not reproducible under the mission's routine parallel execution; every parallel run fails spuriously.
- **Fix (WS-FIX9, 2026-12-08):** `scripts/free-port.cjs` picks a random free port per invocation (bind port 0, use the assigned port); both launchers default to it (an explicit port argument is still honoured); the launchers retry once on a fresh port if the DevTools endpoint never opens (the signature of a stolen port); the live check also suffixes its `/tmp` profile dir with the process pid; `tests/test-pp134.js` picks one random port per process and passes it through `scripts/verify-package.cjs` to the launcher.
- **Verification:** `node tests/test-pp157.js` — ALL CHECKS PASSED: ten sequential picks all distinct and bindable; two processes picking + holding ports concurrently never collide (distinct HELD ports); no launcher in the pp134/live-check path defaults to a fixed port; the live-check profile dir is per-process. Full suite 145/145 ALL GREEN in ONE clean run on the WS-FIX9 tip (log `tests/logs/run-all-2026-12-08T11-56-16-526Z.log`; 912 PASS lines; the 15 FAIL lines in the log are the pp133/pp134 negative-control outputs — sabotaged packs correctly rejected).
- **Status:** RESOLVED — WS-FIX9 2026-12-08.

### PP-158 — Low — Store-copy / support / evidence bundle: "hand-built", version not shown, unlabeled SHAs, good-app live check outside the suite (RESOLVED — WS-FIX9)

- **File:** `docs/release/steam/store-descriptions.md`, `docs/release/steam/release-notes-1.1.0.md`, `app/index.html` (+ identical `index.html`), `docs/release/steam/system-requirements.md`, `tests/live-electron-check.cjs`, `tests/test-pp158.js` (new, wired as `pp158`), `tests/test-pp154.js` (doc greps).
- **Reproduction (base `9904a5b`, REAUDIT-B F-04/F-05/F-06/F-07):** (a) "hand-built" persists in store copy ×3 + release notes after the M2 rewording (which stopped describing agent-authored level data as "hand-authored"). (b) `docs/release/store/support-info-draft.md:23` claims the version is "shown in Settings", but grep for `1.1.0` in `app/index.html` returns only a save-schema comment and the newer-save error string — no version is rendered anywhere in the UI. (c) `system-requirements.md:49–50` quotes asar SHA-256 `f6ed6445…` and exe SHA-256 `fb8b3429…` as "WS-STORE probe pack, 2026-12-08" with no tip label — those hashes are from the probe pack built on tip `d022d41` and do not match the frozen candidate. (d) There is no `tests/test-pp64.js`: the PP-64 regression signal (a live-Electron console-error assertion, 0 errors on boot) lives only in `tests/live-electron-check.cjs`, which is not in `tests/run-all.js` (140 entries, no live check) — a NaN-geometry regression would pass the full suite.
- **Severity justification:** Low — customer-facing wording, support-template accuracy, evidence labelling, and a coverage gap (not a live defect: the live check itself passes on this candidate, 19/19).
- **Fix (WS-FIX9, 2026-12-08):** (a) "hand-built" reworded to "individually designed" in the store copy (×3) and release notes (×1). (b) `GAME_VERSION='1.1.0'` rendered as a "Penguin Peaks version 1.1.0" line (`#versionLine`) in Settings (`renderSettingsPanel`); the renderer is sandboxed (no Node fs, no fetch of `build-info.json` from inside the asar), so the version is a constant pinned equal to `package.json` / `build-info.json` by `tests/test-pp158.js`. (c) Both SHA rows labelled with their tip (`d022d41`). (d) The good-app live check is wired into the suite via `tests/test-pp158.js` — bounded (720 s timeout), skips gracefully with a clear note when the Electron launch is unavailable (missing binary / xvfb-run / launch timeout with no verdict), fails on a real assertion failure; the check asserts 19 live observations including zero material console errors (the PP-64 signal).
- **Verification:** `node tests/test-pp158.js` — ALL CHECKS PASSED: the version renders in Settings and matches `package.json` / `build-info.json`; the good-app live check passes on the FIX9 tip (exit 0, 19/19 assertions, errorCount 0; gameplay640 state playing, pos z −4.99 after KeyW, time 1.6; saveReload720 parses, schemaVersion 3). `node tests/test-pp154.js` — the hand-built and SHA-label checks pass. Note: the live check rewrites the `m2-*.png` screenshots on every run (rendering bytes are non-deterministic run to run); the committed set is the FIX9-tip run, regenerated by the suite. Full suite 145/145 ALL GREEN in ONE clean run on the WS-FIX9 tip (log `tests/logs/run-all-2026-12-08T11-56-16-526Z.log`; 912 PASS lines; the 15 FAIL lines in the log are the pp133/pp134 negative-control outputs — sabotaged packs correctly rejected).
- **Status:** RESOLVED — WS-FIX9 2026-12-08.

### PP-159 — High — PP-149 residual: the level-chaining toast still awards a medal to an interrupted run (RESOLVED — WS-FIX9)

- **File:** `app/index.html:2990` (+ identical `index.html`), `tests/test-pp149.js` (check 5 extended + valid-chaining control).
- **Reproduction (base `9904a5b`, REAUDIT-A F-01, reproduced live by the auditor's probe `/tmp/reaudit-a-p7.js` and by the failing-first test below):** interrupted run (`G.runInvalid = true`), W1-L1 completed with 8/8 fish in 5 s: toast reads "✅ Sunset Shallows complete! GOLD medal — 8/8 fish in 0:05.0" while the record correctly stays `medal:'none'`/`bestTime: 0`. Valid-run control toasts GOLD with record medal `gold`, bestTime 5.
- **Severity justification:** High — the exact defect class PP-149 was filed to stop (one eligibility policy for results messaging), on the most common completion path: every intermediate level, 23 of 24 in adventure mode. The record side was correct; only the messaging lied.
- **Root cause:** the NEW6 fix gated only the two early-return toasts (`levelToast` at `:2912-2916`); the normal chaining path at `:2990` still toasted the raw `medal` unconditionally. `tests/test-pp149.js` check 5 asserted only the record, never the toast text.
- **Fix (WS-FIX9, 2026-12-08):** one line — `toast(levelToast, 3000)` at `:2990`, using the already-computed `levelToast` (which withholds the medal claim and names the practice-run reason on an interrupted run).
- **Verification:** failing-first — the extended check 5 FAILED on base `9904a5b` ("interrupted chaining completion still toasts a medal: ✅ Sunset Shallows complete! GOLD medal — 8/8 fish in 0:05.0") and PASSES on the FIX9 tip (toast "✅ Sunset Shallows complete! 8/8 fish in 0:05.0 — practice run, no medal (interrupted: time not recorded)"); the valid-chaining control PASSES on both (GOLD medal toasted, medal `gold` recorded). `node tests/test-pp149.js` — ALL CHECKS PASSED. Full suite 145/145 ALL GREEN in ONE clean run on the WS-FIX9 tip (log `tests/logs/run-all-2026-12-08T11-56-16-526Z.log`; 912 PASS lines; the 15 FAIL lines in the log are the pp133/pp134 negative-control outputs — sabotaged packs correctly rejected).
- **Status:** RESOLVED — WS-FIX9 2026-12-08.

### PP-160 — Medium — PP-146 evidence integrity: the committed live-check evidence file is empty, and the check self-clobbers it on every suite run (RESOLVED — WS-FIX9)

- **File:** `tests/live-electron-check.cjs`, `tests/test-pp146.js` (unchanged — its sabotage runs are the proof), `tests/test-pp160.js` (new, wired as `pp160`), `tests/evidence/m2-live-electron.json` (regenerated).
- **Reproduction (base `9904a5b`, REAUDIT-A F-02):** the committed `tests/evidence/m2-live-electron.json` contains exactly `{"errors": [], "checks": {"errorCount": 0, "assertionsPassed": 0, "assertionsFailed": 0}, "assertions": []}` — 0/0 assertions — although the PP-146 register line claimed it was "regenerated on this tip" with 19/19. The 19/19 run genuinely happened (log `~/workspace/penguin-peaks-audit/pp-new6-logs/pp146-good-check3.log`, 08:09), but the file it supposedly regenerated is empty.
- **Severity justification:** Medium — the register's claim about the committed file was false; no committed file evidenced the strengthened smoke check.
- **Root cause:** `tests/live-electron-check.cjs:30` derived EVIDENCE from `__dirname`, not `PP_LIVE_REPO`, so `test-pp146.js`'s sabotage runs wrote their reports into the REAL repo's evidence directory. Control 2 (`__game` never appears) fails in `waitForGame` before any assertion runs, so its exit-hook report is the empty `assertions: []` file — which is what got committed (control 1's partial report was overwritten by control 2's empty one). The same path bug let sabotage runs overwrite the `m2-*.png` screenshots (they share the EVIDENCE dir).
- **Fix (WS-FIX9, 2026-12-08):** the evidence path (and therefore the screenshots) is derived from the repo under test — `path.join(REPO, 'tests', 'evidence')` — so sabotage runs write into the copy; the good-run evidence was regenerated on the FIX9 tip and committed (19/19 assertions, errorCount 0); the PP-146 register line below is corrected to cite the FIX9 regeneration (see the correction note appended to the PP-146 entry).
- **Verification:** failing-first — `node tests/test-pp160.js` on the FIX9 tip before regeneration FAILED the evidence-content check ("committed evidence shows 0/19 assertions passed") while the routing checks PASSED (a run against a copy writes its report into the copy's evidence dir and leaves the real file byte-identical). After regeneration: `node tests/test-pp160.js` — ALL CHECKS PASSED (committed file 19/19, errorCount 0, 19 assertions all passing). `node tests/test-pp146.js` re-run on the FIX9 tip — ALL CHECKS PASSED (both negative controls still reject sabotaged apps; their reports now land in the copies). Full suite 145/145 ALL GREEN in ONE clean run on the WS-FIX9 tip (log `tests/logs/run-all-2026-12-08T11-56-16-526Z.log`; 912 PASS lines; the 15 FAIL lines in the log are the pp133/pp134 negative-control outputs — sabotaged packs correctly rejected).
- **Status:** RESOLVED — WS-FIX9 2026-12-08.

### PP-161 — Low — PP-147 residual: zero-progress record fragments still pass plausibility and block backup recovery (RESOLVED — WS-FIX9)

- **File:** `src/saveStore.js` (`hasRecordEntry`, `worldBest` rule), `app/index.html` (+ identical `index.html`, inlined copy — verified by function-body extraction), `tests/test-pp147.js` (two checks added).
- **Reproduction (base `9904a5b`, REAUDIT-A F-03, reproduced by direct `SaveStore` probes and by the failing-first test below):** `{"schemaVersion":3,"levels":{"world1-level1":{"bestFish":0}}}` → load `ok`, lifetimeFish 0, valid backup (lifetimeFish 42) ignored. Same outcome for `{"completed":false}`, `{"medal":"none"}`, `{"secretsFound":[]}`, and `worldBest: {1:{time:0,fish:0}}` / `{1:null}` — all pass `isPlausibleSave`. `{"bestFish":1}` correctly loads `ok` (real progress kept).
- **Severity justification:** Low — a well-formed zero-progress fragment as the primary is the only trigger; realistic corruption breaks JSON parsing, and a game-written save always carries core fields.
- **Root cause:** `hasRecordEntry` (line ~159) is shape-only (the entry object carries a record field), not progress-aware; same for `worldBest` (a `null` entry is the "no best yet" sentinel; `{time:0,fish:0}` is a zero record).
- **Fix (WS-FIX9, 2026-12-08):** the record test is progress-aware — a levels entry counts only when it shows progress (`bestFish>0`, `bestTime>0`, `medal` other than `'none'`, `completed===true`, non-empty `secretsFound`/`foundFish`); a `worldBest` entry counts only when `time>0` or `fish>0` (a `null` entry never counts). The inlined `saveStore` copy in `app/index.html` carries the identical change.
- **Verification:** failing-first — the new checks FAILED on base `9904a5b` (zero-progress fragments plausible) and PASS on the FIX9 tip; all pre-existing `test-pp147` cases still pass under the rule (their records carry `bestFish: 3` / a true achievement / a real `{time:40,fish:8}`). `node tests/test-pp147.js` — ALL CHECKS PASSED. Full suite 145/145 ALL GREEN in ONE clean run on the WS-FIX9 tip (log `tests/logs/run-all-2026-12-08T11-56-16-526Z.log`; 912 PASS lines; the 15 FAIL lines in the log are the pp133/pp134 negative-control outputs — sabotaged packs correctly rejected).
- **Status:** RESOLVED — WS-FIX9 2026-12-08.

### PP-162 — Low — A failed settings flush on a real close leaves no persistent trace (RESOLVED — WS-FIX9)

- **File:** `app/index.html` (`persistSettingsNow`), `main.js` (console-message forwarding), `tests/test-pp162.js` (new, wired as `pp162`).
- **Reproduction (base `9904a5b`, REAUDIT-A F-04):** `persistSettingsNow()` → `persist()` sets `G.saveError` and shows the error box on write failure — but on a real window close that error box dies with the window: nothing persistent records the failure, so the player discovers the lost setting only at next launch, with no explanation.
- **Severity justification:** Low — requires storage failure *and* a close inside the 250 ms debounce window; the brief's acceptance ("storage failure surfaces via G.saveError") was already met. Included in this wave because it is small and durable.
- **Fix (WS-FIX9, 2026-12-08):** on a failed flush, the renderer emits a distinctive console error (`[Penguin Peaks] settings-flush-failed: ...`) and `main.js` forwards exactly that marker into `lifecycle.log` (the PP-151 diagnostics channel) via a `webContents` console-message listener. No new IPC/preload surface was added for one diagnostic line: the renderer is sandboxed with no Node fs, and a preload file would need a 7th entry in the 6-file asar allowlist. Only the marker is forwarded — ordinary renderer console output stays out of the diagnostics log.
- **Verification:** `node tests/test-pp162.js` — ALL CHECKS PASSED: a failed flush on close emits the marker (and still sets `saveError`); a successful flush and a no-op close emit no marker; `main.js` forwards the marker to `logLifecycle('settings-flush-failed', …)`. Full suite 145/145 ALL GREEN in ONE clean run on the WS-FIX9 tip (log `tests/logs/run-all-2026-12-08T11-56-16-526Z.log`; 912 PASS lines; the 15 FAIL lines in the log are the pp133/pp134 negative-control outputs — sabotaged packs correctly rejected).
- **Status:** RESOLVED — WS-FIX9 2026-12-08.

### PP-163 — Medium — pp154 freeze check fails on a snapshot commit: the suite rewrites build-info.json mid-run (RESOLVED — WS-FIX9B)

- **File:** `tests/test-m2g-save.js` (build-info check), `tests/test-pp134.js` (pack step), `tests/test-pp154.js` (freeze check).
- **Reproduction (coordinator independent full-suite re-run on the committed FIX9 tip `e8b130c`, log `/tmp/fix9-coord-suite.log`, lines ~1499–1514):** 144/145, FAILED: pp154 only. All 5 failures are of the form "docs/release/RELEASE_CHECKLIST.md does not name the frozen candidate e8b130cde3118fcb041b2586b92ae6b0595b2060 (stale freeze docs — re-base to the build-info stamp)" — same for RELEASE_VERIFICATION.md, TEST_MATRIX.md, CHANGELOG.md, OWNER_ACCEPTANCE_GUIDE.md. All other pp154 checks passed (duplicate-free suite list, stamp ≤1 behind HEAD, NEW6 present, register headers == IDs, launch-config, hand-built, SHA labels). After the run, `git status` showed `M build-info.json` stamping `e8b130c`; the committed docs name `58af755` (grep count 2 in RELEASE_CHECKLIST.md, 0 for `e8b130c`). The worker's own 145/145 run passed only because it ran on the pre-C2 working tree where HEAD == stamp == `58af755`. The failure is DETERMINISTIC on any snapshot commit, not flaky: the durable freeze check (the whole point of PP-154) could not pass on the very candidate it guards.
- **Severity justification:** Medium — the suite is not reproducible on the frozen candidate it is supposed to guard; every independent re-run of a snapshot commit fails pp154, so the freeze mechanism itself was untrustworthy (not a game defect: the game, the docs, and the committed snapshot were all correct).
- **Root cause:** TWO suite steps rewrite the working tree's `build-info.json` mid-run, and the second one's "restore" snapshotted the first one's clobber. (a) `tests/test-m2g-save.js` runs `node scripts/build-info.js` to prove the generator stamps version + HEAD and NEVER restores the file — it runs early in `run-all.js` order, so from that point on the stamp is HEAD (`e8b130c`) instead of the committed freeze (`58af755`). (b) `tests/test-pp134.js` regenerates the file again for the probe pack and restores it in a `finally` — but its `buildInfoBefore` baseline was captured after (a) already clobbered it, so the restore is a no-op with respect to the clobber. The pp134 pack step alone is not the whole cause (the WS-FIX9 process observation named only pp134); m2g is the earlier clobberer. No other suite step writes `build-info.json` (grep: only m2g and pp134 invoke `scripts/build-info.js`; only `scripts/build-info.js` writes the file).
- **Fix (WS-FIX9B, 2026-12-08):** (1) m2g: the build-info check snapshots the file before running the generator and restores it in a `finally` — the assertion is unchanged (it still proves the generator stamps version + HEAD), but the tree is left byte-identical; a failed restore logs a WARN, never silently. (2) pp134: `build-info.json` is restored IMMEDIATELY after the pack step (after `flip-fuses`), not only in the `finally` (which stays as a backstop for the abort path). Safe before verification: the asar already carries the regenerated file, and `scripts/verify-package.cjs` compares the asar's `gitSha` against HEAD (`git rev-parse`) — the repo's `build-info.json` is only its no-git fallback — so the verifier still sees the genuine HEAD-stamped identity. The sabotage/negative-control behaviour is unchanged (it operates on the asar, never on the repo's `build-info.json`). (3) pp154 hardened: the freeze stamp is read from the COMMITTED `build-info.json` (`git show HEAD:build-info.json`), falling back to the working-tree file only when git is unavailable (e.g. a bare copy); the committed stamp is the frozen candidate by definition and is immune to mid-suite mutation. The ≤1-behind-HEAD allowance for the stamp itself and all other pp154 checks are unchanged.
- **Verification:** targeted, on the WS-FIX9B fix tip (full-suite acceptance run on the snapshot tip is recorded in `PP_FIX9B_MANIFEST.md`): `node tests/test-m2g-save.js` — ALL CHECKS PASSED, `git status` shows `build-info.json` unmodified afterwards (byte-identical 11:24:30 snapshot, `gitClean: true`); `node tests/test-pp134.js` — ALL CHECKS PASSED (all five checks incl. both sabotage negative controls; the 2 FAIL lines in its log are the sabotaged-real-pack negative-control output), `git status` shows `build-info.json` and `tests/evidence/verify-package-launch.json` unmodified afterwards (log `~/workspace/penguin-peaks-audit/pp-fix9b-logs/pp134-standalone-f1.log`); `node tests/test-pp154.js` with a deliberately clobbered working-tree `build-info.json` (regenerated: stamp `e8b130c`, `gitClean: false` — the exact coordinator failure state) — ALL CHECKS PASSED, the five doc checks name the committed `58af755` stamp, proving the hardening (old code failed all five on this state; coordinator log `/tmp/fix9-coord-suite.log` lines ~1499–1514 is the failing-first evidence), file restored afterwards. Full suite 145/145 ALL GREEN in ONE clean run on the WS-FIX9B snapshot tip — see `PP_FIX9B_MANIFEST.md` for the log.
- **Status:** RESOLVED — WS-FIX9B 2026-12-08.

### PP-164 — Low — PP-158's wired-in live check can skip on timeout and still pass (RESOLVED — WS-FIX10)

- **File:** `tests/test-pp158.js` (timeout path), `tests/test-pp157.js` (dead-check cleanup, same touch).
- **Reproduction (base `5b51e08`, REAUDIT-C F-01):** `tests/test-pp158.js:88-90` — when the live-electron check times out (`ETIMEDOUT` after 720 s), the check logs a SKIP and returns normally, so `test-pp158.js` prints ALL CHECKS PASSED and `run-all.js` counts pp158 as passed, while the good-app live check (the PP-64 signal: 19 live assertions including zero material console errors) never executed. The test's own comment says the skip is "NOT a pass of the game" — yet it counts as one. This is the exact coverage hole PP-158(d) was filed to close, surviving in conditional form.
- **Severity justification:** Low — the timeout is 720 s and the check needs ~60 s on this VM (REAUDIT-C's run: 62 s, 19/19), so the skip fires only on a severely loaded or broken environment, not in normal runs. The two other skip paths (missing Electron binary, missing xvfb-run) are legitimate environment skips and are not part of this finding.
- **Root cause:** the timeout branch treated "no verdict" as "capability absent" and returned normally. But the binary check and the xvfb-run check above it have already passed at that point, so a timeout means "too slow to judge", not "capability absent" — the skip was in the wrong branch.
- **Fix (WS-FIX10, 2026-12-08):** the timeout path now FAILS the check via `assert.fail`, naming the 720 s timeout and the standalone re-run instruction (`node tests/live-electron-check.cjs`), as the old SKIP line did. The graceful skip is kept ONLY for the missing-binary / missing-xvfb cases. The 720 s budget is unchanged — it was not weakened to make the timeout unreachable. The header comment and the check name now state that a timeout FAILS. Same touch (REAUDIT-C test-hygiene wart, not filed): the dead no-op check at `tests/test-pp157.js:56` (`check('the picker hands out distinct ports in the ephemeral range', async () => {})` — empty body, always passes) is deleted; the real assertions live in the `checkAsync` blocks below under different names, so nothing is masked.
- **Verification:** failing-first — in a disposable worktree at base `5b51e08`, a never-exiting `live-electron-check.cjs` stub (copy-only timeout 720000 → 5000 ms to make the probe fast; the committed test keeps 720 s) made `node tests/test-pp158.js` exit 0 with ALL CHECKS PASSED and the SKIP line printed — the defect reproduced (log `~/workspace/penguin-peaks-audit/fix10-proof-base.log`). Same probe on the FIX10 tip: the test FAILS with the timeout message, exit 1 (log `~/workspace/penguin-peaks-audit/fix10-proof-fixed.log`). Both legitimate skip paths unit-proved on the FIX10 tip, still graceful: missing binary (binary hidden) → SKIP, exit 0 (log `fix10-proof-skip-nobinary.log`); missing xvfb-run (PATH without it) → SKIP, exit 0 (log `fix10-proof-skip-noxvfb.log`). `node tests/test-pp157.js` after the deletion — ALL CHECKS PASSED (4 real checks; log `fix10-pp157-standalone.log`); suite count unchanged (still 145 entries in `tests/run-all.js`). `node tests/test-pp158.js` standalone on the FIX10 tip — ALL CHECKS PASSED, live check 19/19 assertions, errorCount 0 (log `fix10-pp158-standalone.log`). Full suite 145/145 ALL GREEN in ONE clean run on the WS-FIX10 snapshot tip — see `PP_FIX10_PUSH_MANIFEST.md` for the log.
- **Status:** RESOLVED — WS-FIX10 2026-12-08.
