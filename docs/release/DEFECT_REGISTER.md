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

## Open — PP-11..PP-26 (M3, Phase B; WS-A re-verified each against current source 2026-12-04 — all CONFIRMED present, no severity change)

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

> NOTE (coordinator 2026-12-05): register PP-47..PP-61 are confirmed in `docs/release/PP47_61_REPRODUCTION.md`; their register entries are to be added by the PP-47..61 fix wave. The two defects below were filed by WS-W6 as PP-47/PP-48 and renumbered PP-62/PP-63 at integration because register PP-47/PP-48 already belong to the 2026-12-05 owner brief's findings.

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
- **Status:** OPEN — COORDINATOR DECISION 2026-12-05 ~22:15 IST: deferred to the PP-47..61 fix wave. The fix wave must first determine whether this is W5-data-only or a general "enemies from inactive levels are live during world-mode play" engine defect (check whether other levels' enemies are active during other levels' play), then fix at the right layer + add the regression test specified above (10 s entry-pad stand, hearts stay 3; no W5 fish taken during a W6 L1 completion). World 6 is still shippable as built: the intended route never touches the crab.

## Investigated and cleared (no defect filed)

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
- **Dependency integrity/licensing:** lockfile present (v3, 164 packages); Electron 45.5.0 + electron-packager 17.1.2 pinned; Three.js r186 MIT (SPDX identifier in the bundle; THIRD_PARTY_NOTICES.md accurate); all other art/code original per notices. `npm audit` could not run (see PP-37) — full advisory sweep deferred to WS-N/CI.
- **Resource management:** particle pool bounded (`PMAX=280` ring buffer), no unbounded arrays/timers found (`achToastQueue` capped by 10 achievements), snow/flag/cloud updates bounded per frame. No finding.
- **PP-01..PP-10 spot-check:** 17/17 suite green at `98ddc0e`; PP-01 env-gated SwiftShader confirmed in `main.js:13-22`; PP-09 byte identity confirmed by sha256. No regressions found.
