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
 * Environment (2026-12-07, re-verified live): the Electron live check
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
  KeyX: { key: 'x', vk: 88 },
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
    for (const c of [...this.held]) await this.release(c);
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
    for (const c of codes) {
      if (!this.held.has(c)) { sends.push(this.cdp.keyDown(c)); this.held.add(c); }
    }
    if (!this.held.has('Space')) { sends.push(this.cdp.keyDown('Space')); this.held.add('Space'); }
    await Promise.all(sends);
    const firedAt = Date.now();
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
  async waitFor(cond, maxMs, sx, sz, steerIf) {
    const t0 = Date.now();
    while (Date.now() - t0 < maxMs) {
      const s = await this.state();
      if (!s || s.state === 'over' || s.state === 'won') return { ok: false, state: s };
      if (cond(s)) return { ok: true, state: s };
      if (sx !== undefined) {
        if (!steerIf || steerIf(s)) await this.steer(s, sx, sz);
        else await this.releaseAll();
      }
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
   * mid-leg) }. Stage walks (jump takeoffs) must pass segment:false:
   * a burst that overshoots a stage can walk off a platform edge. */
  async walkTo(tx, tz, name, maxSec, opts) {
    const o = opts || {};
    const arrive = o.arrive !== undefined ? o.arrive : (o.fishLeg ? 0.9 : 1.2);
    const t0 = Date.now();
    const s0 = await this.state();
    let prev = s0;
    let lastProg = Date.now();
    let lastD = Infinity;
    let stuckJumps = 0;
    let frames = 0;
    while (Date.now() - t0 < (maxSec || 60) * 1000) {
      const s = await this.waitFrame(prev ? prev.time : undefined, 5000);
      if (!s) return this.leg(name, false, 'no game state', t0, s0);
      if (s.state === 'over' || s.state === 'won') return this.leg(name, false, 'state=' + s.state, t0, s0, s);
      if (o.doneIf && o.doneIf(s)) { await this.releaseAll(); return this.leg(name, true, 'doneIf', t0, s0, s); }
      frames++;
      const d = await this.steer(s, tx, tz);
      // Arrive: close to the point, or the last burst's segment passed
      // within fish-pickup range of it AND the fish count rose (the
      // fish/goal fires mid-burst, not at a sampled position).
      const crossed = o.segment !== false && prev &&
        LiveDriver.segDist(tx, tz, prev.x, prev.z, s.x, s.z) < 1.0 &&
        s.fish > (s0 ? s0.fish : 0);
      if (s.grounded && (d < arrive || crossed)) {
        await this.releaseAll();
        return this.leg(name, true, crossed && d >= arrive ? 'arrived via burst segment' : 'arrived', t0, s0, s);
      }
      // Stuck (no progress for 3 s while grounded — at ~3 FPS that is
      // ~9 frames with no displacement): jump once, as the harness
      // walkTo's gap auto-jump does in fixed-step time.
      if (d < lastD - 0.05) { lastD = d; lastProg = Date.now(); }
      if (s.grounded && Date.now() - lastProg > 3000 && stuckJumps < 6) {
        stuckJumps++;
        lastProg = Date.now();
        await this.pressSpace(2000);
      }
      prev = s;
    }
    const s = await this.state();
    await this.releaseAll();
    return this.leg(name, false, 'timeout dist=' + fmt(s ? Math.hypot(tx - s.x, tz - s.z) : null) + ' frames=' + frames, t0, s0, s);
  }
  async jumpTo(stage, land, mode, name, maxSec) {
    const t0 = Date.now();
    const s0 = await this.state();
    // Stage arrival is STRICT (no segment rule, 1.5 radius): a burst
    // that overshoots a takeoff can walk off a platform edge.
    const w = await this.walkTo(stage.x, stage.z, name + ':stage', maxSec || 60, { arrive: 1.5, segment: false });
    if (!w.ok) return this.leg(name, false, 'stage failed: ' + w.note, t0, s0);
    // Single jumps hold Space for the full airtime (no cut). Double
    // jumps hold only 500 ms so the caller can fire the second jump
    // near the apex (~450 ms); double-jump timing at ~2 FPS is
    // approximate and untested live (W1-L1 is single-jump only).
    const t1 = await this.jumpNow(stage, land, (mode === 'double' || mode === 'doubleDash') ? 500 : 1200);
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
    const landDist = (s) => Math.hypot(land.x - s.x, land.z - s.z);
    const r = await this.waitFor((s) => s.grounded && landDist(s) < 3.0, (maxSec || 15) * 1000, land.x, land.z,
      (s) => !s.grounded || landDist(s) < 4.5);
    await this.releaseAll();
    if (!r.ok) return this.leg(name, false, 'no landing (state=' + (r.state && r.state.state) + ')', t0, s0, r.state);
    // The landing point IS the fish for every W1-L1 jump: step onto it
    // (burst-aware) so the fish is actually collected, not merely near.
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
  if (!await step(() => d.walkTo(-5, 4, 'W1 spawn fish W (-5,4)', 60, { fishLeg: true }))) return res;
  if (!await step(() => d.walkTo(5, 0, 'W1 spawn fish E (5,0)', 60, { fishLeg: true }))) return res;
  if (!await step(() => d.walkTo(0, -4, 'W1 spawn fish N (0,-4)', 60, { fishLeg: true }))) return res;
  // Burst-safe takeoffs: every stage is a PLATFORM CENTRE (the previous
  // landing point), never a corner — a ~3.6-unit burst overshooting a
  // corner stage walks off the platform edge into the void (attempt 2
  // died 3x at the old (-1.3,-19.2) corner stage). Centres have 2.5+
  // margin in every direction, so an overshoot stays on the platform,
  // and the jump range (~5.8/axis, ~8 diagonal) still reaches the next
  // platform's central part from a centre. Jump 1 keeps a near-edge
  // stage (0,-4.5, 1.0 from the edge) because the spawn island is the
  // only platform from which its gap is crossable at all.
  if (!await step(() => d.jumpTo({ x: 0, z: -4.5 }, { x: 0, z: -9.5 }, 'single', 'W1 jump to (0,-9.5)'))) return res;
  if (!await step(() => d.jumpTo({ x: 0, z: -9.5 }, { x: -3.5, z: -17 }, 'single', 'W1 jump to (-3.5,-17)'))) return res;
  if (!await step(() => d.jumpTo({ x: -3.5, z: -17 }, { x: 3.5, z: -24 }, 'single', 'W1 jump to (3.5,-24) spike-clear'))) return res;
  // CP island entry: jump from platform 4's centre straight north onto
  // the goal island's south edge (3.5,-28) — 4.0 of flight, no corner
  // stage, and the landing is 8 east of the crab line (crab patrols in
  // Z at x=-4.5), so no phase wait is needed.
  if (!await step(() => d.jumpTo({ x: 3.5, z: -24 }, { x: 3.5, z: -28 }, 'single', 'CP entry jump to (3.5,-28)'))) return res;
  if (!await step(() => d.walkTo(-2, -31, 'W1 CP island fish (-2,-31)', 60, { fishLeg: true }))) return res;
  if (!await step(() => d.walkTo(-2, -34, 'CP entry: retreat south'))) return res;
  // Collecting the 8th fish while standing on the goal island completes
  // the level on the next physics step, so these two legs succeed early
  // via doneIf if the level is already done when they are checked.
  const done = (s) => !!s.levelsDone['world1-level1'];
  if (!await step(() => d.walkTo(2.5, -34, 'W1 CP island fish (2.5,-34)', 60, { fishLeg: true, doneIf: done }))) return res;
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
    report.world1Level1 = await playWorld1Level1(d);
    await cdp.shot('live-w1l1-end.png');
    s = await d.state();
    report.finalState = s;
    report.errors = pageErrors(cdp).map((e) => JSON.stringify(e.params).slice(0, 400));
    report.status = report.world1Level1.ok ? 'passed-live-w1l1' : 'attempted-live-w1l1-failed';
    console.log('live driver: W1-L1 ' + (report.world1Level1.ok ? 'COMPLETED 8/8 in the live app' : 'FAILED in the live app') +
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
