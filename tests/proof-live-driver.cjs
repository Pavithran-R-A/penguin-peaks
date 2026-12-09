'use strict';
/**
 * WS-PROVER — Layer 3 live driver (owner brief §9, layer (c)).
 *
 * Feeds REAL key events into the REAL running Electron app over CDP
 * (Input.dispatchKeyEvent) and steers by polling window.__game — the
 * same steering math as the harness driver (W=-z, S=+z, A=-x, D=+x),
 * but in real time instead of the vm's fixed-step clock. No state is
 * injected: the driver only READS __game.G / __game.enemies and sends
 * keydown/keyup events, exactly as a human player's keyboard would.
 *
 * Scope: the driver is general (walkTo/jumpTo/waitFor work for any
 * level); the bundled routine plays World 1 Level 1 only, as the
 * proof that the live path works end to end. Extending the routine
 * to all 24 levels is future work — the driver records whatever it
 * actually did, and a level it did not attempt is recorded as NOT
 * ATTEMPTED, never as passed.
 *
 * * Environment (2026-12-07, re-verified live): the Electron live check
 * PASSES in this VM session (exit 0, errors [] — coordinator re-ran it
 * twice ~07:15 IST; WS-PROVER re-ran it and got fps640 2.9, fps720 1.4).
 * The app window appears and the game runs; the constraint is FRAME
 * RATE, not availability: at 640x400 the game renders ~2-3 FPS under
 * Xvfb software rendering (1242 draw calls / ~69k triangles per frame;
 * quality LOW + pixelRatio 0.25 only reach ~3.2 FPS — the bottleneck is
 * draw-call count, not fill rate). At ~2-3 FPS the fixed-step physics
 * advances up to 0.5 game-seconds per rendered frame, so the penguin
 * moves in ~3.6-unit bursts per frame and a continuous closed-loop
 * steer with a 0.45 arrival radius can NEVER converge (attempt 1:
 * leg 1 timed out after 60 s at 1.88 from its target). This driver
 * therefore steers FRAME-SYNCHRONOUSLY (one decision per completed
 * frame, detected by G.time advancing) with BURST-AWARE arrival: a leg
 * completes when a burst segment passes within fish-pickup range of
 * its target (and the fish count rose), or the penguin lands within
 * 1.2 of it. Jump stages use strict positional arrival (a burst that
 * overshoots a stage can walk off a platform edge). A pass is recorded
 * ONLY if the live app actually completed W1-L1 with 8/8 fish; a
 * failure records the genuine leg log, never a pass.
 * WS-CX2 (2026-12-08): the diagonal jumps 2 and 3 are SPRINT jumps
 * (see jumpTo opts.sprint / walkTo keepKeys): from a standstill the
 * normalised diagonal input flies 45° while the target sits at ~25°
 * from north, and the flight falls ~0.6 short of the landing platform
 * (telemetry: takeoff (0,-9.66) -> (-4.86,-14.84), below platform 3's
 * top) — the harness crosses them only with approach velocity. The
 * committed evidence (2026-12-07) is a FAILED W1-L1 attempt at jump 2;
 * the sprint is the driver fix for exactly that failure.
 * PP-144 (WS-FIX8, 2026-12-08): a single-attempt pass is fragile in
 * this VM (AUDIT-B reproduced 0/2 at the same jump-2 leg the committed
 * PASS cleared once). The driver therefore retries the WHOLE level
 * via the real R key, the way CX2 session A did (attempt 1 failed at
 * jump 2's collect walk, attempt 2 passed): a failed attempt is
 * logged as failed, a retry is the same restart a player uses
 * (resetGame(true) via the real KeyR binding — R works in playing /
 * paused / won / over), and the pass is recorded honestly as
 * "passed on attempt N of M" in tests/evidence/proof-live-driver.json
 * (attempts[] + passedOnAttempt + attemptsUsed). A single passing run
 * is never presented as if routine.
 *
 * Usage: node tests/proof-live-driver.cjs
 * Output: tests/evidence/proof-live-driver.json (+ .png screenshots)
 *
 * Evidence categories stay STRICTLY distinct: this file is layer (c)
 * real application input-driven completion. It proves NOTHING about
 * (b) rendered screenshots as a visual verdict (screenshots here are
 * diagnostic attachments, not a visual pass), (d) packaged Windows
 * execution, or (e) human acceptance.
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const ELECTRON = path.join(REPO, 'node_modules', '.bin', 'electron');
const PORT = 9225;
const EVIDENCE = path.join(__dirname, 'evidence');
fs.mkdirSync(EVIDENCE, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fmt = (n) => (n === undefined || n === null ? null : +n.toFixed(2));

const KEYMAP = {
  KeyW: { key: 'w', vk: 87 }, KeyA: { key: 'a', vk: 65 },
  KeyS: { key: 's', vk: 83 }, KeyD: { key: 'd', vk: 68 },
  Space: { key: ' ', vk: 32 }, KeyP: { key: 'p', vk: 80 },
  Escape: { key: 'Escape', vk: 27 }, ShiftLeft: { key: 'Shift', vk: 16 },
  KeyX: { key: 'x', vk: 88 }, KeyR: { key: 'r', vk: 82 },
};

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else if (msg.method) this.events.push(msg);
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression, awaitPromise = false) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
    if (r.exceptionDetails) {
      throw new Error('page eval threw: ' +
        (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    }
    return r.result.value;
  }
  async shot(name) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    const p = path.join(EVIDENCE, name);
    fs.writeFileSync(p, Buffer.from(r.data, 'base64'));
    return p;
  }
  async keyDown(code) {
    const k = KEYMAP[code] || { key: code, vk: 0 };
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: k.key, windowsVirtualKeyCode: k.vk });
  }
  async keyUp(code) {
    const k = KEYMAP[code] || { key: code, vk: 0 };
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k.key, windowsVirtualKeyCode: k.vk });
  }
}

async function launchElectron(w, h) {
  const profile = `/tmp/pp-electron-profile-live-${w}x${h}`;
  fs.rmSync(profile, { recursive: true, force: true });
  const child = spawn('xvfb-run', ['-a', ELECTRON, '.', `--remote-debugging-port=${PORT}`, '--no-sandbox'], {
    cwd: REPO, detached: true, stdio: 'ignore',
    env: {
      ...process.env,
      PP_WIDTH: String(w), PP_HEIGHT: String(h),
      PP_SOFTWARE_RENDERING: '1',
      PP_TEST_USER_DATA: profile,
      ELECTRON_DISABLE_SANDBOX: '1',
    },
  });
  try {
    let page = null;
    for (let i = 0; i < 60; i++) {
      try {
        const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
        page = targets.find((t) => t.type === 'page' && t.url.includes('index.html'));
        if (page) break;
      } catch (e) { /* not up yet */ }
      await sleep(500);
    }
    if (!page) throw new Error(`Electron page target never appeared (${w}x${h})`);
    const cdp = new CDP(page.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__PP_TEST_BUILD__=true;' });
    await cdp.send('Page.reload', { ignoreCache: true });
    let gameReady = false;
    for (let i = 0; i < 30; i++) {
      await sleep(2000);
      gameReady = await cdp.eval(`typeof window.__game === 'object'`).catch(() => false);
      if (gameReady) break;
    }
    if (!gameReady) throw new Error(`window.__game never appeared after reload (${w}x${h})`);
    return { child, cdp };
  } catch (e) {
    stopElectron(child);
    throw e;
  }
}

function stopElectron(child) {
  try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { try { child.kill('SIGKILL'); } catch (e2) {} }
}

function pageErrors(cdp) {
  return cdp.events.filter((e) =>
    (e.method === 'Runtime.exceptionThrown') ||
    (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') ||
    (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'));
}

/* ---------------- LiveDriver: real keys + polled state ---------------- */
class LiveDriver {
  constructor(cdp) {
    this.cdp = cdp;
    this.held = new Set();
    this.log = [];
  }
  async state() {
    return this.cdp.eval(`(() => { const G = window.__game.G; if (!G) return null;
      return { state: G.state, x: fmt0(G.pos.x), y: fmt0(G.pos.y), z: fmt0(G.pos.z),
        fish: G.fish, hearts: G.hearts, time: fmt0(G.time), levelId: G.levelId,
        level: G.level, grounded: G.grounded,
        levelFish: Object.assign({}, G.levelFish),
        levelsDone: Object.assign({}, G.levelsDone),
        hasDoubleJump: G.hasDoubleJump, hasDash: G.hasDash };
      function fmt0(n) { return +n.toFixed(2); } })()`);
  }
  async enemies() {
    return this.cdp.eval(`window.__game.enemies.map((e) => ({ x: +e.mesh.position.x.toFixed(2), z: +e.mesh.position.z.toFixed(2), levelId: e.levelId }))`);
  }
  /* Is the fish at (x,z) already taken? (WS-CX2: a fish collected
   * mid-flight or during the landing must end the collect walk —
   * without this the collect walk keeps steering at an already-eaten
   * fish, its segment rule can never fire (the count cannot rise
   * again), and the 0.9 strict arrival oscillates forever in ~3.6-unit
   * bursts — the W1-L1 jump-1 failure diagnosed 2026-12-08.) Returns
   * true/false, or null when no fish is found near the point. */
  async isFishTaken(x, z) {
    return this.cdp.eval(`(() => { const fs = window.__game.fishes;
      let best = null, bd = 1e9;
      for (const f of fs) { const d = Math.hypot(f.mesh.position.x - ${x}, f.mesh.position.z - ${z}); if (d < bd) { bd = d; best = f; } }
      return best && bd < 1.5 ? !!best.taken : null; })()`);
  }
  async hold(code) {
    if (this.held.has(code)) return;
    await this.cdp.keyDown(code);
    this.held.add(code);
  }
  async release(code) {
    if (!this.held.has(code)) return;
    await this.cdp.keyUp(code);
    this.held.delete(code);
  }
  async releaseAll() {
    // WS-CX2: send the keyups in parallel — under load a sequential
    // roundtrip per key can outlast a frame, and a frame that runs with
    // a stale direction key held walks the penguin off a platform edge
    // (the jump-2 landing drift, 2026-12-08: the penguin landed on
    // platform 3, then one more frame with KeyA held carried it off
    // the west edge before the release arrived).
    await Promise.all([...this.held].map((c) => this.release(c)));
  }
  /* Release every held DIRECTION key but keep Space held (WS-CX2
   * landing brake: cutting the direction keys mid-flight makes the
   * penguin drop vertically onto the platform instead of sailing past
   * it on residual velocity; Space stays held so the jump keeps its
   * full height — releasing Space would cut vy to 55%). */
  async releaseDirections() {
    await Promise.all([...this.held].filter((c) => c !== 'Space').map((c) => this.release(c)));
  }
  /* Steer toward (tx,tz) from the last-read state (same axes as the
   * harness driver: W=-z, S=+z, A=-x, D=+x; deadband 0.25). */
  async steer(s, tx, tz) {
    const dx = tx - s.x, dz = tz - s.z;
    if (dz < -0.25) await this.hold('KeyW'); else await this.release('KeyW');
    if (dz > 0.25) await this.hold('KeyS'); else await this.release('KeyS');
    if (dx < -0.25) await this.hold('KeyA'); else await this.release('KeyA');
    if (dx > 0.25) await this.hold('KeyD'); else await this.release('KeyD');
    return Math.hypot(dx, dz);
  }
  async pressSpace(ms) {
    // Fixed-length Space hold. Used ONLY where a hop suffices (the
    // walkTo stuck-jump, and the double-jump second press): a real
    // jump must use jumpNow's event-driven hold instead, because a
    // fixed wall hold can expire before the next frame runs at
    // 0.5-3 FPS and the jump then fires cut (attempt 4).
    await this.hold('Space');
    await sleep(ms || 1200);
    await this.release('Space');
  }
  /* Fire a jump along the PLANNED stage->land vector (not from the
   * penguin's actual position to the land point): the stage walk only
   * guarantees the penguin is within 1.5 of the stage, and an offset
   * takeoff recomputes the direction — attempt 6 jumped NE from
   * (-0.88,-5.42) instead of N and flew off platform 2's east edge.
   * The planned vector keeps the flight on the intended line whatever
   * the small stage offset is. Direction keys and Space are sent
   * back-to-back (no await between them): at ~2 FPS a frame runs
   * every 350-600 ms, and a direction key held for even one frame
   * before the jump fires walks the penguin ~3.6 units — off a
   * 5-wide takeoff platform (attempt 3 died 3x this way: the pre-jump
   * steer walked it off platform 2 before Space landed). Sending all
   * keydowns in one ~2 ms burst means the next frame sees the
   * direction AND the queued jump together, so the penguin jumps from
   * the stage instead of walking off it first.
   * Space is held until the jump has fired AND the penguin is back on
   * the ground (or clearly falling into the void): a FIXED wall hold
   * cannot work at 0.5-3 FPS — attempt 4 ran at 0.56 FPS, where the
   * next frame comes up to 1.8 s after the keydown, so a 1200 ms hold
   * expired before the frame ran and the jump fired with jumpHeld=false
   * (cut to a hop that walked off platform 2's west edge). The queue
   * fires once, so holding Space through the landing never bunny-hops.
   * holdMs overrides the event-driven hold (double jumps only: the
   * second jump must fire mid-flight, near the apex). */
  async jumpNow(stage, land, holdMs) {
    const s0 = await this.state();
    if (!s0) return null;
    const dx = land.x - stage.x, dz = land.z - stage.z;
    const codes = [];
    if (dz < -0.25) codes.push('KeyW');
    if (dz > 0.25) codes.push('KeyS');
    if (dx < -0.25) codes.push('KeyA');
    if (dx > 0.25) codes.push('KeyD');
    const sends = [];
    // WS-CX2: normalise the held direction keys to EXACTLY the
    // planned set before firing. The stage walk steers toward the
    // stage and can leave an OPPOSITE key held: if it overshot west
    // of the stage it steers back east (D held) when the jump fires,
    // and A+D cancel in the game's normalised input (ix=0) — the
    // flight then goes pure north instead of diagonal. That is the
    // jump-2 east-edge landing (2026-12-08, session A attempt 1:
    // takeoff (-1.5,-10.8) landed (-0.76,-17.34), i.e. north and
    // slightly EAST of the stage, teetering 0.04 inside platform 3's
    // 0.28 grounding margin, and the collect walk then lost the
    // heart). Releasing and re-sending within the same ~2 ms burst
    // cannot move the penguin (no frame runs in between), and the
    // takeoff VELOCITY is a game-state variable the key events do
    // not touch — so sprint approach velocity survives this.
    const dirs = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
    for (const c of dirs) {
      if (!codes.includes(c) && this.held.has(c)) { sends.push(this.cdp.keyUp(c)); this.held.delete(c); }
    }
    for (const c of codes) {
      if (!this.held.has(c)) { sends.push(this.cdp.keyDown(c)); this.held.add(c); }
    }
    if (!this.held.has('Space')) { sends.push(this.cdp.keyDown('Space')); this.held.add('Space'); }
    await Promise.all(sends);
    const firedAt = Date.now();
    // WS-CX2 holdMs === -1 (single jumps): return IMMEDIATELY after
    // the keydown burst and let the caller's landing waitFor own the
    // flight. A fixed wall sleep here is what overshot platform 2
    // (2026-12-08 probe: the 1200 ms hold kept W down for ~1.2
    // game-seconds at ~2-3 FPS, so the penguin flew over the platform
    // and fell past its north edge before waitFor ever polled — the
    // brake never got a chance). Space stays HELD through the flight
    // (released by the caller's releaseAll after the landing cond),
    // which is what keeps the jump at full height: releasing Space
    // while vy>3.5 cuts it to 55% (PP-21, line 4688).
    if (holdMs === -1) return firedAt;
    if (holdMs) {
      await sleep(holdMs);
    } else {
      // Hold Space until the penguin is back on the ground AFTER at
      // least 1.0 game-seconds have elapsed since the keydown (two
      // rendered frames: the jump fires in the first, the 0.8 s flight
      // ends in the second). Do NOT require observing the airborne
      // phase: at 0.5 FPS a Runtime.evaluate roundtrip can outlast a
      // whole frame, so the poll can miss the flight entirely — attempt
      // 5's loop then ran to its timeout while the held direction key
      // walked the landed penguin off the platform (the jump probe
      // /tmp/probe-live-jump.cjs showed the jump itself landing fine
      // at (0,-11.26) with the fish collected; the falls after it were
      // the unreleased direction key, not the jump). Release ALL keys
      // the moment the landing is detected, so the penguin stands
      // still instead of walking on in the jump direction.
      const tEnd = Date.now() + 15000;
      const t0 = s0.time;
      while (Date.now() < tEnd) {
        const s = await this.state();
        if (!s) break;
        if (s.state === 'over' || s.state === 'won') break;
        if (s.grounded && (s.time - t0) >= 1.0) break; // landed (or never left the ground)
        if (s.y < s0.y - 5) break; // falling into the void
        await sleep(100);
      }
      await this.releaseAll();
      return firedAt;
    }
    await this.release('Space');
    return firedAt;
  }
  /* Frame-synchronous poll: positions only change when a rendered frame
   * completes (G.time advances). Poll until it does, so each steering
   * decision follows a fresh frame instead of a stale mid-frame sample. */
  async waitFrame(prevTime, maxMs) {
    const t0 = Date.now();
    let s = await this.state();
    while (s && prevTime !== undefined && s.time === prevTime && Date.now() - t0 < (maxMs || 5000)) {
      await sleep(50);
      s = await this.state();
    }
    return s;
  }
  /* Distance from point (px,pz) to segment (ax,az)-(bx,bz). One burst
   * moves the penguin along a straight segment; a fish on that segment
   * is collected mid-burst even though no sampled position is near it. */
  static segDist(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz;
    let t = len2 === 0 ? 0 : ((px - ax) * dx + (pz - az) * dz) / len2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
  }
  /* Wait for cond; while waiting, steer toward (sx,sz) when given.
   * steerIf (optional) gates the steering: when it is defined and
   * false, all keys are released and the penguin stands still instead
   * of walking toward the point — used by jump landings so a penguin
   * that landed on the WRONG platform does not walk off its edge
   * toward the target across a gap. Airborne steering (air control)
   * is the caller's steerIf, not this function's default. */
  async waitFor(cond, maxMs, sx, sz, steerIf, opts) {
    const t0 = Date.now();
    let prev = null;
    // WS-CX2 seenAir: the landing waitFor must not release the keys
    // before the jump has even fired — its first poll usually runs
    // before the next frame (300-500 ms away at ~2 FPS), while the
    // penguin is still grounded at the stage with Space held; the
    // steerIf=false branch would releaseAll, Space would go up before
    // the physics step, and the jump would fire CUT (PP-21). Only
    // release-all-while-grounded after the penguin has been airborne.
    let seenAir = false;
    while (Date.now() - t0 < maxMs) {
      const s = await this.state();
      if (!s || s.state === 'over' || s.state === 'won') return { ok: false, state: s };
      // WS-CX2 fail-fast on heart loss (see walkTo): a fall mid-jump
      // respawns the penguin at spawn, and waiting out the 15 s
      // landing window from there only wastes the attempt.
      if (opts && opts.hearts0 !== undefined && s.hearts < opts.hearts0) return { ok: false, state: s, heartLost: true };
      // WS-CX2 requireAirborne (jump landings only): the cond must
      // not fire on the standing position before the jump has fired —
      // the CP-entry jump's land (3.5,-28) is 2.93 from a penguin
      // standing on platform 4, inside the 3.0 tolerance (session A
      // attempt 2, 2026-12-08: the cond fired without any jump, and
      // the collect walk then steered across the gap). The airborne
      // phase spans ~2 frames and the polls run every ~150 ms, so at
      // least one poll sees it.
      if (cond(s) && (!opts || !opts.requireAirborne || seenAir)) return { ok: true, state: s };
      if (!s.grounded) seenAir = true;
      if (sx !== undefined) {
        // WS-CX2 landing brake (opts.brakeR): while AIRBORNE and within
        // brakeR of the target, cut the direction keys (Space stays
        // held) so the penguin drops vertically onto the platform
        // instead of sailing past it on residual velocity — the jump-2
        // landing drift (2026-12-08) carried a good landing off
        // platform 3's west edge one frame later. Air accel (14/s)
        // kills the horizontal velocity within ~0.2 s of the cut. The
        // brake is SEGMENT-based (the burst segment between the last
        // two sampled positions): sampled positions are ~3.6 apart at
        // ~2 FPS, so a point check can skip clean over a 2.5 brake
        // zone in one frame, and a sprint takeoff is faster still.
        const ld = Math.hypot(sx - s.x, sz - s.z);
        const seg = prev ? LiveDriver.segDist(sx, sz, prev.x, prev.z, s.x, s.z) : null;
        // WS-CX2 landing-transition release: the moment the penguin
        // goes airborne->grounded, cut ALL keys before any steering.
        // The CP-entry jump overshoots its land by ~4.7 (a standstill
        // jump with W held covers ~8, the land is 4.0 from the stage),
        // so it lands at z=-32.66, outside the 3.0 cond — and the old
        // code kept steering (or released one poll too late) while it
        // ran north at 7.2 u/s off the goal island's north edge
        // (2026-12-08 probe: landed -32.66, ran to -37.10, fell).
        // Releasing on the landing transition stops it on the very
        // first grounded sample; the steer below then walks it back
        // toward the land if it is within 4.5, and the cond fires.
        // This also covers the case where the brake's polls miss the
        // airborne window (samples ~1/frame, the flight is ~2 frames).
        const justLanded = prev && !prev.grounded && s.grounded;
        if (justLanded) {
          await this.releaseAll();
        } else if (opts && opts.brakeR && !s.grounded && (ld < opts.brakeR || (seg !== null && seg < opts.brakeR))) {
          await this.releaseDirections();
        } else if (!steerIf || steerIf(s)) await this.steer(s, sx, sz);
        else if (seenAir) await this.releaseAll();
      }
      prev = s;
      await sleep(100);
    }
    const s = await this.state();
    return { ok: !!(s && cond(s)), state: s, timeout: true };
  }
  /* Burst-aware walk. opts: { arrive (default 1.2), fishLeg (default
   * false: the target IS a fish — arrival tightens to 0.9, inside the
   * 0.95 pickup radius, so a leg cannot "arrive" 1.1 away and stop
   * with the fish uncollected, as attempt 6's E-fish leg did),
   * segment (default true: a burst segment passing within fish-pickup
   * range of the target counts as arrival when the fish count rose),
   * doneIf (early success predicate, e.g. the level already completed
   * mid-leg), keepKeys (WS-CX2: sprint jumps — on arrival the direction
   * keys stay HELD so the penguin keeps its approach velocity into the
   * jump; without this the walk releases the keys on arrival, the next
   * frame brakes the penguin to a standstill, and a max-range diagonal
   * jump starts from rest and falls short — the W1-L1 jump-2 failure
   * diagnosed 2026-12-08: from standstill at (0,-9.66) the jump flew
   * (-4.86,-14.84) and fell 0.6 short of platform 3's south edge,
   * while the harness (which steers 6 frames before Space) crosses it) }.
   * Stage walks (jump takeoffs) must pass segment:false: a burst
   * that overshoots a stage can walk off a platform edge. */
  /* WS-CX2 settle: after a leg ends mid-burst (fish collected, segment
   * arrival), the penguin is moving at up to 7.2 u/s toward an edge
   * and the keyup can lose a frame race with the renderer's next
   * physics step (sprint12, 2026-12-08: fishE ended at (5.96,-0.46)
   * moving east; the next leg's first frame carried it off the east
   * edge before the release took effect). Release all keys, then wait
   * until the sampled position is unchanged across two NEW frames
   * (game time advanced, position did not — the velocity decayed) or
   * 2 s elapse. Returns {ok, state} — ok:false when a heart was lost
   * (or the game ended) during the settle. */
  async settle(hearts0, maxMs) {
    const t0 = Date.now();
    let lastPos = null, lastTime = null, stableFrames = 0;
    while (Date.now() - t0 < (maxMs || 2000)) {
      const s = await this.state();
      if (!s) return { ok: false, state: s };
      if (s.state === 'over' || s.state === 'won') return { ok: false, state: s };
      if (s.hearts < hearts0) return { ok: false, state: s };
      if (lastTime !== null && s.time !== lastTime && s.grounded) {
        if (lastPos && Math.hypot(s.x - lastPos.x, s.z - lastPos.z) < 0.05) {
          stableFrames++;
          if (stableFrames >= 2) return { ok: true, state: s };
        } else stableFrames = 0;
      }
      lastPos = { x: s.x, z: s.z }; lastTime = s.time;
      await sleep(120);
    }
    const s = await this.state();
    return { ok: !!(s && s.hearts >= hearts0 && s.state === 'playing'), state: s };
  }
  async walkTo(tx, tz, name, maxSec, opts) {
    const o = opts || {};
    const arrive = o.arrive !== undefined ? o.arrive : (o.fishLeg ? 0.9 : 1.2);
    const t0 = Date.now();
    const s0 = await this.state();
    const hearts0 = s0 ? s0.hearts : 3;
    // WS-CX2: a fish leg whose fish is ALREADY taken (an approach
    // waypoint's burst overshot onto it — the N-fish case, 2026-12-08:
    // the approach leg collected the fish, then the fish leg steered at
    // the eaten fish, overshot the island's north edge and fell)
    // succeeds immediately; steering at an eaten fish can only end in
    // an edge fall, since the count can never rise again.
    if (o.fishLeg) {
      const taken = await this.isFishTaken(tx, tz).catch(() => null);
      if (taken) return this.leg(name, true, 'fish already taken', t0, s0, s0);
    }
    let prev = s0;
    let lastProg = Date.now();
    let lastD = Infinity;
    let prevD = Infinity;
    let stuckJumps = 0;
    let frames = 0;
    while (Date.now() - t0 < (maxSec || 60) * 1000) {
      const s = await this.waitFrame(prev ? prev.time : undefined, 5000);
      if (!s) return this.leg(name, false, 'no game state', t0, s0);
      if (s.state === 'over' || s.state === 'won') return this.leg(name, false, 'state=' + s.state, t0, s0, s);
      // WS-CX2 fail-fast on heart loss (mirrors the harness driver):
      // a fall respawns the penguin at spawn/checkpoint, and steering
      // on from there across gaps just burns the remaining hearts
      // (the jump-1 stage death spiral, 2026-12-08: three falls in 13 s
      // while the stage walk kept re-approaching from spawn). The
      // whole-level retry (R key) is the recovery unit, not the leg.
      if (s.hearts < hearts0) { await this.releaseAll(); return this.leg(name, false, 'lost a heart', t0, s0, s); }
      if (o.doneIf && o.doneIf(s)) { if (!o.keepKeys) await this.releaseAll(); return this.leg(name, true, 'doneIf', t0, s0, s); }
      frames++;
      // WS-CX2: a fish leg's purpose IS the fish — the moment the count
      // rose, the leg is done, wherever the penguin's burst carried it.
      // Without this the driver keeps steering at an eaten fish and can
      // oscillate off a platform edge (the W1-L1 first-fish heart loss,
      // 2026-12-08: the fish was collected, the walk continued, a burst
      // overshot the spawn island's west edge). Grounded is required:
      // a burst can collect the fish AND sail off the edge in the same
      // frame (fishE, 2026-12-08) — calling that a success leaves the
      // next leg starting from a falling penguin.
      if (o.fishLeg && s.grounded && s.fish > (s0 ? s0.fish : 0)) {
        if (!o.keepKeys) await this.releaseAll();
        // WS-CX2 settle (see settle()): the penguin is mid-burst at up
        // to 7.2 u/s toward an edge; do not hand the next leg a moving
        // penguin — wait until it has stopped (or a heart is lost).
        if (!o.keepKeys) {
          const st = await this.settle(hearts0);
          if (!st.ok) return this.leg(name, false, 'lost a heart during settle', t0, s0, st.state);
          return this.leg(name, true, 'fish collected', t0, s0, st.state);
        }
        return this.leg(name, true, 'fish collected', t0, s0, s);
      }
      // WS-CX2 coast-brake (all legs except sprint stages, which keep
      // their keys): within 2.0 of the target, while still closing on
      // it, cut the direction keys and COAST instead of steering — the
      // existing velocity carries the penguin onto the target and
      // decays to ~0 there. A full-speed steered burst from this close
      // ends up to 3.6 past the target, and the fish/stages sit 1.5-3.0
      // from an edge, so the burst's endpoint can be 0.4 from the edge
      // with the keys still held — and at ~2.5 FPS the next frame comes
      // in ~400 ms, before the leg-boundary keyup is processed, so one
      // stale frame walks it off (the E-fish settle heart losses,
      // 2026-12-08: the leg ended at (6,0) moving east and fell during
      // the settle). The coast releases the keys EARLY, so by the time
      // the leg returns the keyup has landed and the penguin is stopped;
      // the next leg starts from a standstill. If the coast stops short,
      // the distance stops decreasing and the steer below runs a short
      // hop instead. (Fish legs also get this via the same rule; the
      // fish-specific note about the wrong-direction sprint velocity
      // lives in the stage-walk comment.)
      const dist = Math.hypot(tx - s.x, tz - s.z);
      const closing = prevD - dist > 0.05;
      if (s.grounded && dist < 2.0 && closing && !o.keepKeys) {
        await this.releaseAll();
        prevD = dist;
        prev = s;
        continue;
      }
      const d = await this.steer(s, tx, tz);
      // Arrive: close to the point, or the last burst's segment passed
      // within fish-pickup range of it AND the fish count rose (the
      // fish/goal fires mid-burst, not at a sampled position).
      const crossed = o.segment !== false && prev &&
        LiveDriver.segDist(tx, tz, prev.x, prev.z, s.x, s.z) < 1.0 &&
        s.fish > (s0 ? s0.fish : 0);
      // WS-CX2 sprint-stage arrival (opts.sprintStage + opts.dir): the
      // burst's segment passed within 1.2 of the stage while the
      // penguin was moving TOWARD the land (displacement dot land
      // direction > 0) — fire the jump mid-run, with the approach
      // velocity intact. A positional arrival can leave the penguin
      // correcting an overshoot with an opposite key held (eastward
      // velocity), and the jump then fires with the wrong velocity and
      // falls short (jump-2 probe, 2026-12-08). The segment arrival
      // never fires while moving away from the land (dot <= 0), so a
      // back-and-forth oscillation cannot trigger a bad jump.
      const segArrive = o.sprintStage && prev && o.dir &&
        LiveDriver.segDist(tx, tz, prev.x, prev.z, s.x, s.z) < 1.2 &&
        (s.x - prev.x) * o.dir.x + (s.z - prev.z) * o.dir.z > 0;
      if (s.grounded && (d < arrive || crossed || segArrive)) {
        if (!o.keepKeys) await this.releaseAll();
        // WS-CX2 settle for fish legs (see settle()): a segment
        // arrival can also leave the penguin mid-burst toward an edge.
        if (o.fishLeg && !o.keepKeys) {
          const st = await this.settle(hearts0);
          if (!st.ok) return this.leg(name, false, 'lost a heart during settle', t0, s0, st.state);
          return this.leg(name, true, crossed && d >= arrive ? 'arrived via burst segment' : (segArrive ? 'arrived via sprint segment' : 'arrived'), t0, s0, st.state);
        }
        return this.leg(name, true, crossed && d >= arrive ? 'arrived via burst segment' : (segArrive ? 'arrived via sprint segment' : 'arrived'), t0, s0, s);
      }
      // Stuck (no progress for 3 s while grounded — at ~3 FPS that is
      // ~9 frames with no displacement): jump once, as the harness
      // walkTo's gap auto-jump does in fixed-step time. WS-CX2: the
      // stuck-jump is a BLIND hop in the current steering direction —
      // near a platform edge that hop flies the penguin off it (the
      // approach-N heart losses, 2026-12-08: the leg oscillated around
      // the waypoint for 8.5 s, the hop fired steering north, and the
      // jump carried it past the island's north edge). opts.noStuckJump
      // disables it for legs on open ground with no wall to be stuck
      // on (all W1-L1 legs); it stays on by default for other levels.
      if (d < lastD - 0.05) { lastD = d; lastProg = Date.now(); }
      if (!o.noStuckJump && s.grounded && Date.now() - lastProg > 3000 && stuckJumps < 6) {
        stuckJumps++;
        lastProg = Date.now();
        await this.pressSpace(2000);
      }
      prevD = d;
      prev = s;
    }
    const s = await this.state();
    await this.releaseAll();
    return this.leg(name, false, 'timeout dist=' + fmt(s ? Math.hypot(tx - s.x, tz - s.z) : null) + ' frames=' + frames, t0, s0, s);
  }
  async jumpTo(stage, land, mode, name, maxSec, opts) {
    const t0 = Date.now();
    const s0 = await this.state();
    // WS-CX2 run-up (opts.runup): the takeoff velocity's DIRECTION is
    // set by the approach — at ~2 FPS the flight is ~2 frames, so the
    // velocity at takeoff dominates the trajectory. Approaching jump 2's
    // stage from the east (mostly westward velocity) flew the penguin
    // west and short of the platform (2026-12-08: heart lost 1.7 s
    // after takeoff). The run-up point sits SOUTH of the stage on the
    // same platform, so the sprint to the stage already runs toward the
    // land and the jump fires with diagonal approach velocity — the
    // harness sprintJumpTo's run-up, adapted for live frame rates.
    if (opts && opts.runup) {
      const ru = await this.walkTo(opts.runup.x, opts.runup.z, name + ':runup', maxSec || 60, { arrive: 1.2, segment: false, noStuckJump: true });
      if (!ru.ok) return this.leg(name, false, 'runup failed: ' + ru.note, t0, s0);
    }
    // Stage arrival is STRICT (no segment rule, 1.0 radius): a burst
    // that overshoots a takeoff can walk off a platform edge.
    // WS-CX2 sprint stages (opts.sprint): the stage walk uses the
    // segment arrival (sprintStage + dir) so the jump fires mid-run,
    // with the approach velocity intact and pointing at the land — a
    // positional arrival can leave the penguin correcting an overshoot
    // with an opposite key held, and the jump then fires with the
    // wrong velocity (the sprint is NECESSARY: a standstill jump's
    // acceleration ramp-up costs ~0.5 of northward distance, and jump
    // 2 lands 0.15 short of platform 3's south edge from rest). The
    // coast-brake is NOT used for sprint stages (it would kill the
    // approach velocity); non-sprint stages use coast:true and arrive
    // stopped, which is fine for their shorter jumps.
    const stageOpts = (opts && opts.sprint)
      ? { arrive: 1.0, segment: false, keepKeys: true, noStuckJump: true, sprintStage: true, dir: { x: land.x - stage.x, z: land.z - stage.z } }
      : { arrive: 1.0, segment: false, noStuckJump: true, coast: true };
    const w = await this.walkTo(stage.x, stage.z, name + ':stage', maxSec || 60, stageOpts);
    if (!w.ok) return this.leg(name, false, 'stage failed: ' + w.note, t0, s0);
    // Single jumps pass holdMs=-1: jumpNow returns right after the
    // keydown burst and the landing waitFor below owns the flight
    // (steer + segment brake + landing cond), with Space held until
    // the landing releaseAll — that hold is what keeps the jump at
    // full height (PP-21). A fixed 1200 ms wall sleep here overshot
    // platform 2 at ~2-3 FPS (see jumpNow's holdMs===-1 note).
    // Double jumps hold only 500 ms so the caller can fire the second
    // jump near the apex (~450 ms); double-jump timing at ~2 FPS is
    // approximate and untested live (W1-L1 is single-jump only).
    const t1 = await this.jumpNow(stage, land, (mode === 'double' || mode === 'doubleDash') ? 500 : -1);
    let fired = false;
    if (mode === 'double' || mode === 'doubleDash') {
      while (Date.now() - t1 < 1500) {
        const s = await this.state();
        if (!s) break;
        await this.steer(s, land.x, land.z);
        // Second jump near the apex (vy ~ 0): the harness fires when
        // vy < 2.5; live we approximate by waiting ~450 ms after the
        // first jump, then pressing again.
        if (Date.now() - t1 > 450) { await this.pressSpace(700); fired = true; break; }
        await sleep(50);
      }
      if (!fired) return this.leg(name, false, 'double jump never fired', t0, s0);
    }
    // Landing platforms are 5-6 wide with the target at the centre, so
    // 3.0 means "on the target platform, central part"; the harness's
    // 1.6 is unreachable in ~3.6-unit bursts. (Nearest neighbour
    // platform is 4.0+ from every W1-L1 landing target, so 3.0 cannot
    // mistake a neighbouring platform for the target.) Steer during the
    // flight (air control) and while grounded near the target; if
    // grounded far away (wrong platform), stand still — steering
    // toward the target across a gap would walk off an edge.
    // WS-CX2 landY (opts.landY: the target platform's top): platform
    // 4's top (1.1) and the goal island's top (1.2) are only 0.1
    // apart, and a penguin standing on platform 4's north edge is
    // 1.5 from the CP-entry land — inside any horizontal tolerance —
    // so the landing cond also requires the sampled y to match the
    // target platform's top (grounded y IS the top, exactly).
    const landDist = (s) => Math.hypot(land.x - s.x, land.z - s.z);
    const landY = opts && opts.landY;
    const r = await this.waitFor((s) => s.grounded && landDist(s) < 3.0 && (landY === undefined || Math.abs(s.y - landY) < 0.08), (maxSec || 15) * 1000, land.x, land.z,
      (s) => !s.grounded || landDist(s) < 4.5, { brakeR: 2.5, hearts0: s0 ? s0.hearts : 3, requireAirborne: true });
    await this.releaseAll();
    if (r.heartLost) return this.leg(name, false, 'lost a heart during jump', t0, s0, r.state);
    if (!r.ok) return this.leg(name, false, 'no landing (state=' + (r.state && r.state.state) + ')', t0, s0, r.state);
    // The landing point IS the fish for every W1-L1 jump: step onto it
    // (burst-aware) so the fish is actually collected, not merely near.
    // WS-CX2: the fish may already be collected — the flight can pass
    // over it, or the landing can be on it — so check first and skip
    // the collect walk when it is taken (see isFishTaken: without this
    // the walk oscillates forever, its segment rule unable to fire).
    // WS-CX2: isFishTaken returns null when NO fish is within 1.5 of
    // the land (the CP-entry jump lands on the goal island's entry,
    // not a fish) — there is nothing to collect, and a fishLeg walk
    // at a fish-less point oscillates until it falls off the island's
    // edge (sprint13, 2026-12-08: the CP-entry collect walk ran 40 s
    // around (3.5,-28), 0.5 from the south edge, and lost a heart).
    const taken = await this.isFishTaken(land.x, land.z);
    if (taken === null) {
      return this.leg(name, true, 'landed', t0, s0, await this.state());
    }
    if (taken) {
      return this.leg(name, true, 'landed, fish already taken', t0, s0, await this.state());
    }
    // WS-CX2 collectVia (opts.collectVia {x,z}): approach the land fish
    // via a safe waypoint instead of steering at it directly from the
    // landing. Jump 3's landing can sit 1.05 from platform 4's spikes
    // (1.2,-24) and 0.32 from its west edge (the 2.5 brake stops the
    // flight 2.41 short of the land, right beside the spikes), and a
    // direct collect walk from there lost a heart (2026-12-08 settings
    // probe). Via (3.5,-22) — north of the fish, east of the spikes —
    // the run to the fish is southward, parallel to the spike line.
    if (opts && opts.collectVia) {
      const v = await this.walkTo(opts.collectVia.x, opts.collectVia.z, name + ':via', 20, { noStuckJump: true, arrive: 1.2 });
      if (!v.ok) return this.leg(name, false, 'landed but via failed: ' + v.note, t0, s0, await this.state());
      if (await this.isFishTaken(land.x, land.z)) {
        return this.leg(name, true, 'landed, fish already taken', t0, s0, await this.state());
      }
    }
    const c = await this.walkTo(land.x, land.z, name + ':collect', 20, { fishLeg: true, segment: true });
    if (!c.ok) return this.leg(name, false, 'landed but fish not collected: ' + c.note, t0, s0, r.state);
    // Log the post-collect state (r.state predates the collect walk).
    return this.leg(name, true, 'landed', t0, s0, await this.state());
  }
  leg(name, ok, note, t0, s0, s1) {
    const r = {
      leg: name, ok, note,
      wallMs: Date.now() - t0,
      fish: (s0 ? s0.fish : null) + '->' + (s1 ? s1.fish : null),
      hearts: (s0 ? s0.hearts : null) + '->' + (s1 ? s1.hearts : null),
      pos: s1 ? [s1.x, s1.y, s1.z] : null,
      state: s1 ? s1.state : null,
    };
    this.log.push(r);
    return r;
  }
}

/* ---------------- W1-L1 by real input (same route as proof-system1) ---------------- */
async function playWorld1Level1(d) {
  const G0 = await d.state();
  const res = { level: 'world1-level1', steps: [], ok: false };
  const step = async (fn) => { const r = await fn(); res.steps.push(r); return r.ok; };
  // WS-CX2 waypoint approaches: the spawn-island fish sit 1.5-3.0 from
  // an edge, and a ~3.6-unit burst steered at the fish from the open
  // island can overshoot the edge (the first-fish heart loss,
  // 2026-12-08: a westward burst from x>-4.75 carried the penguin past
  // the island's west edge). Each fish is therefore approached from a
  // safe interior waypoint along a straight run, so the final burst's
  // segment passes through the fish (the segment rule + the fishLeg
  // early-exit then end the leg on collection). Waypoints use STRICT
  // positional arrival (segment:false): a segment arrival can leave the
  // penguin 3 units PAST the waypoint — for the E fish that put the
  // next burst's start past (5,0) and sailed it off the east edge
  // (2026-12-08). Same for the CP-island fish, which sit 2.5-3.5 from
  // the goal island's edges.
  // WS-CX2: the N fish (0,-4) sits only 1.5 from the spawn island's
  // north edge, so a northward run at it can collect the fish and sail
  // off the edge in the same burst (sprint8, 2026-12-08: fish 2->3,
  // then the penguin fell). It is therefore approached from the EAST
  // along its own latitude (3,-4): the run is westward, PARALLEL to
  // the edge, so a burst overshoot goes west across open island
  // instead of off the north edge. Same for the CP-E fish (2.5,-34),
  // 2.5 from the goal island's north edge: approached from the west
  // along z=-34 (0,-34), so the run is eastward, parallel to the edge.
  if (!await step(() => d.walkTo(-2, 4, 'W1 approach W (-2,4)', 60, { segment: false, noStuckJump: true, arrive: 1.8 }))) return res;
  if (!await step(() => d.walkTo(-5, 4, 'W1 spawn fish W (-5,4)', 60, { fishLeg: true, noStuckJump: true }))) return res;
  if (!await step(() => d.walkTo(2, 0, 'W1 approach E (2,0)', 60, { segment: false, noStuckJump: true, arrive: 1.8 }))) return res;
  if (!await step(() => d.walkTo(5, 0, 'W1 spawn fish E (5,0)', 60, { fishLeg: true, noStuckJump: true }))) return res;
  if (!await step(() => d.walkTo(3, -4, 'W1 approach N (3,-4)', 60, { segment: false, noStuckJump: true, arrive: 1.8 }))) return res;
  if (!await step(() => d.walkTo(0, -4, 'W1 spawn fish N (0,-4)', 60, { fishLeg: true, noStuckJump: true }))) return res;
  // Burst-safe takeoffs: every stage is a PLATFORM CENTRE (the previous
  // landing point), never a corner — a ~3.6-unit burst overshooting a
  // corner stage walks off the platform edge into the void (attempt 2
  // died 3x at the old (-1.3,-19.2) corner stage). Centres have 2.5+
  // margin in every direction, so an overshoot stays on the platform,
  // and the jump range (~5.8/axis, ~8 diagonal) still reaches the next
  // platform's central part from a centre. Jump 1 keeps a near-edge
  // stage (0,-4.5, 1.0 from the edge) because the spawn island is the
  // only platform from which its gap is crossable at all.
  // WS-CX2 sprint jumps (2 and 3): the diagonal jumps are near max
  // range and CANNOT be crossed from a standstill — the input direction
  // is normalised, so W+A flies 45° while the target sits at 25° from
  // north, and from rest the flight falls ~0.6 short of the landing
  // platform (telemetry 2026-12-08: takeoff (0,-9.66) -> (-4.86,-14.84),
  // below platform 3's top). The harness crosses them by steering
  // toward the land for 6 frames before Space, i.e. with approach
  // velocity. The live driver mirrors that with sprint stages near the
  // takeoff edge (kept 0.7+ inside the edge, unlike the harness's
  // 0.2-0.3 corner stages) and keepKeys, so Space fires while the
  // penguin is already running at the land. Jump 4 stays a standstill
  // hop (pure north, 4.0).
  // WS-CX2: jump 1's stage is the N-fish spot itself (0,-4.0), 1.5 from
  // the spawn island's north edge — the old (0,-4.5) stage sat 1.0 from
  // the edge and a burst overshoot walked the penguin off it (the
  // jump-1 stage death spiral, 2026-12-08). From -4.0 a standstill jump
  // still lands on platform 2 (centre -9.5, landing tolerance 3.0).
  if (!await step(() => d.jumpTo({ x: 0, z: -4.0 }, { x: 0, z: -9.5 }, 'single', 'W1 jump to (0,-9.5)', 60, { landY: 0 }))) return res;
  // WS-CX2 jump 2 stage (0.5,-11.0), runup due south (0,-8.5): the
  // stage sits 1.0 inside platform 2's north edge, and the approach is
  // straight north, so the sprint velocity is northward and the flight
  // (brake 2.5) drops onto platform 3 near its centre. The old stage
  // (-1.5,-10.8) with a NW runup let the stage walk overshoot WEST of
  // the stage and correct back east (KeyD held); the jump then fired
  // with eastward velocity and fell 0.5 short of platform 3's south
  // edge (jump-2 probe, 2026-12-08). A segment arrival from too far
  // south also fired early (the 1.2 radius caught the first burst
  // 0.6 south of the stage), so the stage is placed for a northward
  // run-through, not a diagonal one.
  if (!await step(() => d.jumpTo({ x: 0.5, z: -11.0 }, { x: -3.5, z: -17 }, 'single', 'W1 jump to (-3.5,-17)', 60, { sprint: true, runup: { x: 0, z: -8.5 }, landY: 0.6 }))) return res;
  // WS-CX2 jump 3 stage (-2.5,-18.5): 1.5 inside platform 3's east
  // edge (the old (-1.5,-18.5) sat 0.5 from it and the stage walk's
  // NE burst overshot the corner). The flight lands ~(1.5,-22.5) on
  // platform 4, 0.5 from its west edge; the collectVia (3.5,-23) then
  // walks east, away from the edge and the spikes.
  if (!await step(() => d.jumpTo({ x: -2.5, z: -18.5 }, { x: 3.5, z: -24 }, 'single', 'W1 jump to (3.5,-24) spike-clear', 60, { sprint: true, runup: { x: -5, z: -15.5 }, landY: 1.1, collectVia: { x: 3.5, z: -23 } }))) return res;
  // CP island entry: jump from platform 4's centre straight north onto
  // the goal island's south edge (3.5,-28) — 4.0 of flight, no corner
  // stage, and the landing is 8 east of the crab line (crab patrols in
  // Z at x=-4.5), so no phase wait is needed.
  if (!await step(() => d.jumpTo({ x: 3.5, z: -24 }, { x: 3.5, z: -28 }, 'single', 'CP entry jump to (3.5,-28)', 60, { landY: 1.2 }))) return res;
  // WS-CX2: the CP fish (-2,-31) is run SOUTH from (-2,-34), NOT
  // north-west from (0,-33): the crab patrols x=-4.5, z -33.2..-30.8
  // (hit radius 1.05), and a NW run's westward overshoot carried the
  // penguin to (-3.59,-30.3) — 1.04 from the crab at its northern
  // extreme — and it lost a heart during the settle (2026-12-08).
  // The southward run's overshoot goes south, toward the goal, away
  // from the crab. The approach reaches (-2,-34) via (2,-34) along
  // z=-34, staying >=4.0 from W1-L2's (0,-30) fish on the shared
  // entry pad (the old (0,-30) waypoint collected it instead of L1's
  // fish; session A attempt 5). The retreat leg is gone: the approach
  // already stands south, so the CP-E approach follows directly.
  if (!await step(() => d.walkTo(2, -34, 'W1 CP approach E (2,-34)', 60, { segment: false, noStuckJump: true, arrive: 1.8 }))) return res;
  if (!await step(() => d.walkTo(-2, -34, 'W1 CP approach N (-2,-34)', 60, { segment: false, noStuckJump: true, arrive: 1.8 }))) return res;
  if (!await step(() => d.walkTo(-2, -31, 'W1 CP island fish (-2,-31)', 60, { fishLeg: true, noStuckJump: true }))) return res;
  // Collecting the 8th fish while standing on the goal island completes
  // the level on the next physics step, so these two legs succeed early
  // via doneIf if the level is already done when they are checked.
  const done = (s) => !!s.levelsDone['world1-level1'];
  if (!await step(() => d.walkTo(0, -34, 'W1 CP approach E (0,-34)', 60, { segment: false, doneIf: done, noStuckJump: true, arrive: 1.8 }))) return res;
  if (!await step(() => d.walkTo(2.5, -34, 'W1 CP island fish (2.5,-34)', 60, { fishLeg: true, doneIf: done, noStuckJump: true }))) return res;
  await d.cdp.shot('live-w1l1-before-goal.png');
  if (!await step(() => d.walkTo(3.8, -29, 'W1 goal (3.8,-29)', 60, { doneIf: done }))) return res;
  const s = await d.state();
  res.ok = !!(s && s.levelsDone['world1-level1'] && (s.levelFish['world1-level1'] || 0) === 8);
  res.final = s;
  return res;
}

async function main() {
  const report = {
    generatedAt: new Date().toISOString(),
    method: 'real Electron app under Xvfb, real CDP key events, polled __game state; no injected state',
    status: 'not-attempted',
    attempt: {},
    world1Level1: null,
    errors: [],
  };
  let child = null;
  try {
    const started = Date.now();
    // 640x400: the smallest size the live check covers, and the fastest
    // this VM renders (~2.9 FPS vs 1.4 at 1280x720) — smaller bursts.
    const launched = await launchElectron(640, 400);
    child = launched.child;
    const cdp = launched.cdp;
    report.attempt.launchMs = Date.now() - started;
    report.attempt.pageAppeared = true;
    const d = new LiveDriver(cdp);
    await cdp.eval(`document.getElementById('startBtn').click()`);
    await sleep(500);
    let s = await d.state();
    report.attempt.afterStartClick = s ? { state: s.state, levelId: s.levelId } : null;
    if (!s || s.state !== 'playing') throw new Error('game did not enter playing state after Start click: ' + JSON.stringify(s));
    // Frame rate the control law actually ran under (rAF count over 3 s).
    report.attempt.fps = await cdp.eval(`new Promise(res => { let n = 0; const t0 = performance.now();
      (function f() { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f);
        else res({ frames: n, fps: +(n / ((performance.now() - t0) / 1000)).toFixed(2) }); })(); })`, true);
    await cdp.shot('live-w1l1-start.png');
    // PP-144 (WS-FIX8): retry the WHOLE level via the real R key (see
    // the header note) — up to MAX_ATTEMPTS whole-level attempts, each
    // logged as its own attempt with its own leg log. A retry is the
    // same restart a player uses; the pass rate is recorded honestly.
    const MAX_ATTEMPTS = 3;
    report.maxAttempts = MAX_ATTEMPTS;
    report.attempts = [];
    let passedOnAttempt = null;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const ad = new LiveDriver(cdp);
      const res = await playWorld1Level1(ad);
      await ad.releaseAll();
      const endState = await ad.state();
      report.attempts.push({ attempt, ok: res.ok, steps: res.steps, finalState: endState });
      report.world1Level1 = res;
      if (res.ok) { passedOnAttempt = attempt; break; }
      if (attempt === MAX_ATTEMPTS) break;
      const lastLeg = res.steps.length ? res.steps[res.steps.length - 1] : null;
      console.log('live driver: attempt ' + attempt + ' FAILED' +
        (lastLeg ? ' (' + lastLeg.leg + ': ' + lastLeg.note + ')' : '') +
        ' — retrying the whole level via the real R key');
      // Real R key: keydown + keyup, exactly as a player presses it.
      // R restarts the adventure at W1-L1 from playing / paused /
      // won / over (app/index.html keydown handler -> resetGame(true)).
      await cdp.keyDown('KeyR');
      await sleep(150);
      await cdp.keyUp('KeyR');
      // Wait for the restart to land: playing, W1-L1, fish 0, hearts 3.
      let resetOk = false;
      for (let i = 0; i < 60; i++) {
        const s2 = await ad.state();
        if (s2 && s2.state === 'playing' && s2.levelId === 'world1-level1' && s2.fish === 0 && s2.hearts === 3) { resetOk = true; break; }
        await sleep(500);
      }
      if (!resetOk) {
        console.log('live driver: R-key restart did not land after attempt ' + attempt + ' — stopping retries');
        break;
      }
    }
    report.attemptsUsed = report.attempts.length;
    report.passedOnAttempt = passedOnAttempt;
    await cdp.shot('live-w1l1-end.png');
    s = await d.state();
    report.finalState = s;
    report.errors = pageErrors(cdp).map((e) => JSON.stringify(e.params).slice(0, 400));
    report.status = report.world1Level1.ok ? 'passed-live-w1l1' : 'attempted-live-w1l1-failed';
    console.log('live driver: W1-L1 ' + (report.world1Level1.ok
      ? 'COMPLETED 8/8 in the live app on attempt ' + passedOnAttempt + ' of ' + MAX_ATTEMPTS
      : 'FAILED in the live app after ' + report.attemptsUsed + ' attempt(s)') +
      ' fish=' + (s && s.fish) + ' hearts=' + (s && s.hearts) + ' consoleErrors=' + report.errors.length);
  } catch (e) {
    // Environment failure (window never appears, __game never loads)
    // is recorded as such — it is NOT a gameplay failure and NOT a pass.
    report.status = 'environment-blocked';
    report.attempt.error = String((e && e.stack) || e);
    report.errors = [];
    console.log('live driver: ENVIRONMENT BLOCKED — ' + String(e && e.message || e));
  } finally {
    if (child) { stopElectron(child); await sleep(1000); }
  }
  fs.writeFileSync(path.join(EVIDENCE, 'proof-live-driver.json'), JSON.stringify(report, null, 2));
  console.log('live driver: ' + report.status + ' (evidence tests/evidence/proof-live-driver.json)');
  process.exit(report.status === 'passed-live-w1l1' ? 0 : 1);
}

if (require.main === module) main();
module.exports = { LiveDriver, playWorld1Level1, launchElectron, stopElectron, CDP };
