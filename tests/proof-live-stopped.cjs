'use strict';
/**
 * System 2b — STOPPED-CALIBRATED live driver (WS-D2, Phase D follow-up).
 *
 * Same REAL Electron app over CDP, same rules (real key/mouse input only,
 * state read-only, no teleports/fish/winGame/heart edits). The difference
 * from proof-live.cjs is the jump primitive: stoppedJump() fires each jump
 * from a FULL STOP at a calibrated takeoff point, with the run keys and
 * Space dispatched back-to-back so both are processed by the same frame.
 * The fly-by jump's failure mode (~0.4 s frame time -> the penguin runs
 * 2.5-3.6 units between keydown dispatch and processing, past the 0.16 s
 * coyote window) does not apply: from a stop, step() snaps velocity to
 * 7.2 in the same step the jump fires (velocity update precedes the jump
 * check), so the stopped jump has near-full range from a known position.
 * Modes (one Electron instance; each attempt = releaseAll + reload + Start):
 *   jump17  prove the (-3.5,-17) jump: >=3/5 stopped landings
 *   chain   W1 legs to CP1 with stopped jumps (expect 8 fish, 3 hearts)
 *   route   full 20-fish run with stopped jumps
 *
 * Usage: node tests/proof-live-stopped.cjs --mode jump17|chain|route
 *        [--attempts N] [--port 9251] [--display :111] [--releaseLead 2.0]
 * Output: tests/evidence/proof-live-stopped-<mode>.json + *.png
 */
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const ELECTRON = path.join(REPO, 'node_modules', '.bin', 'electron');
const EVIDENCE = path.join(__dirname, 'evidence');
fs.mkdirSync(EVIDENCE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fmt = (n) => (n === undefined || n === null || Number.isNaN(n) ? null : Math.round(n * 100) / 100);

const argv = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : dflt;
};
const MODE = opt('--mode', 'jump17');
const PORT = Number(opt('--port', '9251'));
const DISPLAY = opt('--display', ':111');
const ATTEMPTS = Number(opt('--attempts', '5'));
const RELEASE_LEAD = Number(opt('--releaseLead', '1.5'));
const PROFILE_ARG = opt('--profile', null);
const PROFILE = PROFILE_ARG || '/tmp/pp-proof-live-stopped-profile';

/* ---------------- CDP ---------------- */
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
    if (r.exceptionDetails) throw new Error('page eval threw: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result.value;
  }
  async shot(name) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    const p = path.join(EVIDENCE, name);
    fs.writeFileSync(p, Buffer.from(r.data, 'base64'));
    return p;
  }
  async key(type, code, key, vk) {
    await this.send('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: vk });
  }
  async click(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1 });
  }
}
const VK = { KeyW: 87, KeyA: 65, KeyS: 83, KeyD: 68, Space: 32, ShiftLeft: 16, KeyX: 88, KeyP: 80, KeyR: 82 };
const KEYCH = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', Space: ' ', ShiftLeft: 'Shift', KeyX: 'x', KeyP: 'p', KeyR: 'r' };

let xvfbChild = null;
function startXvfb() {
  try {
    xvfbChild = spawn('Xvfb', [DISPLAY, '-screen', '0', '1280x1024x24', '-nolisten', 'tcp'], { stdio: 'ignore', detached: true });
  } catch (e) { /* may already run */ }
}
function stopXvfb() {
  if (xvfbChild) { try { process.kill(-xvfbChild.pid, 'SIGKILL'); } catch (e) { try { xvfbChild.kill('SIGKILL'); } catch (e2) {} } xvfbChild = null; }
}
async function launchElectron(profile, fresh = true) {
  if (fresh) fs.rmSync(profile, { recursive: true, force: true });
  const child = spawn(ELECTRON, ['.', `--remote-debugging-port=${PORT}`, '--no-sandbox'], {
    cwd: REPO, detached: true, stdio: 'ignore',
    // Window size is env-configurable (PP_LIVE_W/H): at 640x400 the
    // SwiftShader renderer runs at 2.4 fps, so every key change takes
    // ~0.3 game-s to take effect and the jump takeoff point swings
    // ±1.5 units — wider than the margin to most platform edges.
    // 320x200 (4x fewer pixels) should lift the frame rate and
    // shrink that latency. Physics is resolution-independent.
    env: { ...process.env, DISPLAY, PP_WIDTH: process.env.PP_LIVE_W || '640', PP_HEIGHT: process.env.PP_LIVE_H || '400', PP_SOFTWARE_RENDERING: '1', PP_TEST_USER_DATA: profile, ELECTRON_DISABLE_SANDBOX: '1' },
  });
  let page = null;
  for (let i = 0; i < 240; i++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      page = targets.find((t) => t.type === 'page' && t.url.includes('index.html'));
      if (page) break;
    } catch (e) { /* not up yet */ }
    await sleep(500);
  }
  if (!page) throw new Error('Electron page target never appeared');
  // The title check is racy: under CPU load the page target appears
  // before the HTML <title> is parsed, so the title is still the
  // filename ("index.html") — that is NOT the wrong app. Poll the
  // SAME target's title (not the first page in the list, which may
  // be a different window) until it settles.
  let title = page.title;
  for (let i = 0; i < 60 && !(title && title.includes('Penguin Peaks')); i++) {
    await sleep(500);
    try {
      const t = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const p = t.find((x) => x.id === page.id) || t.find((x) => x.type === 'page' && x.url.includes('index.html'));
      if (p) { page = p; title = p.title; }
    } catch (e) { /* not up yet */ }
  }
  if (title && !title.includes('Penguin Peaks')) throw new Error('attached to the wrong app: ' + title);
  const cdp = new CDP(page.webSocketDebuggerUrl);
  await cdp.ready;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await sleep(2000);
  // Low graphics for the software renderer: the VM's SwiftShader runs
  // at 2.4 fps at default quality, so every key change takes ~0.3
  // game-s to take effect and the jump takeoff point swings ±1.5
  // units — wider than the margin to most platform edges. The game's
  // OWN settings (Low quality disables shadows; renderScale 0.5 halves
  // the pixel ratio) lift the frame rate toward real-hardware
  // responsiveness. This is a graphics configuration only — the same
  // thing the in-game settings panel does (quality/renderScale) — it
  // does not touch physics, fish, hearts, or the win condition.
  // Applied via the game's exposed save/applySettings (the same calls
  // the settings UI buttons make). Recorded in the evidence as
  // graphics:'low/0.5'. A smaller window is NOT an alternative: at
  // 320x200 the start button's rect (y=468) falls outside the window
  // and the game never starts.
  try {
    await cdp.eval(`(() => { const g = window.__game; if (g && g.save && g.save.settings) { g.save.settings.quality = 'low'; g.save.settings.renderScale = 0.5; g.persist(); g.applySettings(); return [g.save.settings.quality, g.save.settings.renderScale]; } return null; })()`);
  } catch (e) { /* graphics setting is best-effort; the run proceeds at default quality */ }
  return { child, cdp };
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

/* ---------------- LiveDriver (async port of the System 1 driver) ----------------
 * Same route logic, same leg names, same tolerances — but every action is
 * a REAL CDP key/mouse event and every wait is paced in GAME time with a
 * real-time cap. State is READ ONLY (window.__game); nothing is written
 * except keys. No winGame(), no fish/hearts/pos writes anywhere. */
function makeDriver(cdp, log, tag) {
  const held = new Set();
  let fellCount = 0;
  let prev = null; // previous state snapshot (fall detection)
  let maxY = 0;
  let lastJumpWall = 0;

  async function state() {
    const s = await cdp.eval(`(() => { const g = window.__game; const G = g.G;
      return { state: G.state, x: G.pos.x, y: G.pos.y, z: G.pos.z,
        vx: G.vel.x, vz: G.vel.z, vy: G.vy, fish: G.fish, hearts: G.hearts,
        time: G.time, level: G.level, grounded: G.grounded,
        hasDoubleJump: G.hasDoubleJump, hasDash: G.hasDash, sliding: G.sliding,
        speed: Math.hypot(G.vel.x, G.vel.z),
        spawn: [G.spawn.x, G.spawn.y, G.spawn.z], flagWarned: G._flagWarned,
        crabs: g.enemies.map(e => [e.mesh.position.x, e.mesh.position.z]),
        mp1x: g.platforms[6].x, mp2x: g.platforms[11].x,
        onMp1: G.groundPlat === g.platforms[6], onMp2: G.groundPlat === g.platforms[11],
        groundPlatIdx: g.platforms.indexOf(G.groundPlat) }; })()`);
    // Fall detector (same rule as System 1): hearts dropped AND the
    // penguin is suddenly back at the spawn AND it was far from the
    // spawn just before. A crab hit AT the spawn is not a fall.
    // Live polling is coarse (a CDP eval can take 300-500 ms while
    // the renderer runs at 2.4 fps), so the penguin may already have
    // walked ~2.4 units from the spawn by the next poll — the spawn
    // radius is 3.0 here, not 1.5 as in the sim.
    if (prev && s.hearts < prev.hearts && s.state === 'playing') {
      const dSpawn = Math.hypot(s.x - s.spawn[0], s.z - s.spawn[2]);
      const dPrev = Math.hypot(prev.x - s.spawn[0], prev.z - s.spawn[2]);
      if (dSpawn < 3.0 && (dPrev > 3 || prev.y < -5)) fellCount++;
    }
    if (s.y > maxY) maxY = s.y;
    prev = s;
    return s;
  }
  async function plats(x1, z1, y1, x2, z2, y2) {
    return cdp.eval(`(() => { const g = window.__game;
      const a = g.platformAt(${x1}, ${z1}, ${y1});
      const b = g.platformAt(${x2}, ${z2}, ${y2});
      return [a ? g.platforms.indexOf(a) : -1, b ? g.platforms.indexOf(b) : -1]; })()`);
  }
  async function hold(code) {
    if (held.has(code)) return;
    held.add(code);
    await cdp.key('keyDown', code, KEYCH[code], VK[code]);
  }
  async function release(code) {
    if (!held.has(code)) return;
    held.delete(code);
    await cdp.key('keyUp', code, KEYCH[code], VK[code]);
  }
  async function releaseAll() {
    for (const code of [...held]) await release(code);
  }
  let steerDB = 0.25;
  async function steer(s, tx, tz) {
    const dx = tx - s.x, dz = tz - s.z;
    if (dz < -steerDB) await hold('KeyW'); else await release('KeyW');
    if (dz > steerDB) await hold('KeyS'); else await release('KeyS');
    if (dx < -steerDB) await hold('KeyA'); else await release('KeyA');
    if (dx > steerDB) await hold('KeyD'); else await release('KeyD');
    return Math.hypot(dx, dz);
  }
  async function settle() { await releaseAll(); await sleep(400); }
  // Hold Space until GAME time advances by gameSec (adapts to the VM
  // rate) — a fixed real-time hold would be a 2-frame tap at rate 0.02
  // and a full jump at rate 1.0.
  async function pressSpace(gameSec) {
    // Dispatch the keydown FIRST, then read the time: the pre-keydown
    // state() eval cost ~0.15 game-s of latency, during which a
    // penguin running at 7.2 toward a stage 1.1 from an edge covers
    // another unit — past the 0.16 s coyote window (the (3.5,-24)
    // jump fell exactly this way). Reading the time after the
    // keydown shortens the measured hold by that eval time, but the
    // 0.6 s hold still leaves ~0.45 s of effective hold, past the
    // apex, so nothing is cut.
    await hold('Space');
    const s0 = await state();
    const t0 = s0.time;
    const wall0 = Date.now();
    for (;;) {
      const s = await state();
      if (s.time - t0 >= (gameSec || 0.4)) break;
      if (Date.now() - wall0 > 8000) break;
      if (s.state !== 'playing') break;
      await sleep(90);
    }
    await release('Space');
  }
  function legResult(name, ok, note, s0, s) {
    const r = {
      leg: name, ok, note,
      fish: s0.fish + '->' + s.fish, hearts: s0.hearts + '->' + s.hearts,
      pos: [fmt(s.x), fmt(s.y), fmt(s.z)], state: s.state,
      speed: fmt(s.speed), vx: fmt(s.vx), vz: fmt(s.vz),
      crabs: s.crabs.map((c) => [fmt(c[0]), fmt(c[1])]),
    };
    log.push(r);
    return r;
  }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  async function waitFor(cond, maxRealMs, sx, sz) {
    const wall0 = Date.now();
    const f0 = fellCount;
    for (;;) {
      const s = await state();
      if (await cond(s)) return { ok: true, s };
      if (fellCount > f0) return { ok: false, s, note: 'fell' };
      if (s.state !== 'playing') return { ok: false, s, note: 'state=' + s.state };
      if (sx !== undefined && sx !== null) await steer(s, sx, sz);
      if (Date.now() - wall0 > maxRealMs) return { ok: false, s, note: 'TIMEOUT' };
      await sleep(80);
    }
  }
  // Crab wait with position + velocity (two samples 500 ms apart).
  async function waitCrabCond(idx, test, maxSec, sx, sz) {
    const s0 = await state();
    let prevC = null, prevWall = 0;
    const w = await waitFor(async (s) => {
      const now = s.crabs[idx];
      let vx = 0, vz = 0;
      if (prevC) {
        const dt = Math.max(1, Date.now() - prevWall) / 1000;
        vx = (now[0] - prevC[0]) / dt; vz = (now[1] - prevC[1]) / dt;
      }
      prevC = now; prevWall = Date.now();
      return test(now, vx, vz);
    }, (maxSec || 30) * 1000, sx, sz);
    const s = await state();
    log.push({ leg: 'crab-cond-wait[' + idx + ']', ok: w.ok, note: w.ok ? 'clear' : (w.note || 'TIMEOUT proceeded anyway'), pos: [fmt(s.x), fmt(s.y), fmt(s.z)], fish: s.fish, hearts: s.hearts, state: s.state, crabs: s.crabs.map((c) => [fmt(c[0]), fmt(c[1])]) });
    return w.ok;
  }
  async function waitCrabClear(idx, px, pz, minDist, maxSec, sx, sz) {
    const s0 = await state();
    const w = await waitFor(async (s) => Math.hypot(s.crabs[idx][0] - px, s.crabs[idx][1] - pz) >= minDist, (maxSec || 30) * 1000, sx, sz);
    const s = await state();
    log.push({ leg: 'crab-wait[' + idx + ']@(' + px + ',' + pz + ')', ok: w.ok, note: w.ok ? 'clear' : 'TIMEOUT proceeded anyway', pos: [fmt(s.x), fmt(s.y), fmt(s.z)], fish: s.fish, hearts: s.hearts, state: s.state, crabs: s.crabs.map((c) => [fmt(c[0]), fmt(c[1])]) });
    return w.ok;
  }
  async function walkTo(tx, tz, name, maxSec, opts) {
    const s0 = await state();
    const f0 = fellCount;
    const wall0 = Date.now();
    const limit = (maxSec || 150) * 1000;
    const noAutoJump = opts && opts.noAutoJump;
    const flyBy = opts && opts.flyBy;
    // stop: the walk only "arrives" when the penguin is BOTH within
    // arriveR AND slow (speed < 1.0). A fly-by break leaves the
    // penguin moving at 7.2, so the jump takeoff point is a latency
    // lottery (±2-3 units); a stopped break makes the takeoff
    // deterministic (the stage + the run-up distance). The coast-in
    // + tap already converge to a stop near the target (the tap
    // crosses it, the coast-in stops it ~0.5 past it on alternating
    // sides, and the next poll catches it stopped within 0.9).
    const stopAtTarget = opts && opts.stop;
    // approach: require the penguin to be moving TOWARD the stage
    // before the walk breaks (jump stages only). A plain fly-by
    // (e.g. the (0,-4) fish pass-through) must NOT require it: the
    // polls are coarse (1.4 units per poll at 7.2 u/s), so the only
    // poll inside 2.5 can be just AFTER the stage (moving away) —
    // requiring vToward>0 there makes the walk time out while the
    // penguin runs off the platform's north edge.
    // (A landing-based approach condition was tried and REVERTED:
    // requiring the velocity to point at the landing made the stage
    // walk steer the penguin toward the edge while turning, and it
    // fell off before the walk ever broke — or timed out at d=0.14
    // never aligned. The velocity-toward-stage check plus the
    // jumpTo vTowardL/cross gate is the best-known combination.)
    const approach = opts && opts.approach;
    // Default arrival 1.2: a walk only needs to PASS near its target
    // (a fish is collected within 0.95), never stop on it — and the
    // window must be wider than the per-poll travel (up to 1.7 units
    // at rate 1.28), or the penguin jumps clean over it between
    // polls and the walk never "arrives".
    const arriveR = (opts && opts.arrive) || 1.2;
    const prevDB = steerDB; steerDB = (opts && opts.deadband) || 0.25;
    // The live poll loop is coarse (~0.17-0.27 game-s per iteration
    // with the platform evals): at 7.2 u/s the penguin covers 1.2-1.9
    // units per iteration, so a full-speed approach overshoots a
    // 0.3-radius target by up to a unit — past a platform edge.
    // Neither a 50%-duty PULSE nor a passive BRAKE-AND-TAP fixes
    // this: the pulse averages ~5 u/s and oscillates with growing
    // amplitude, and the passive coast from a tap carries ~1.5
    // units past the target (the (-5,4) walk timed out at d=1.57,
    // oscillating). Precise stops (arrive <= 0.5) therefore use a
    // COAST-IN stop (arrive <= 0.5): the game's velocity lerps
    // toward input x 7.2 at 22/s, so any effective key hold takes
    // the penguin to full speed — speed is binary (0 or 7.2), and
    // every key change takes ~0.3 game-s to take effect (rAF lag),
    // during which the penguin runs ~2 units. No reactive
    // controller can stop it precisely: a counter-steer takes
    // effect after the penguin has already passed the target (and
    // then accelerates it backward), and a 50%-duty pulse averages
    // ~5 u/s. So: inside 2.4 units, RELEASE ALL KEYS and coast —
    // the release takes ~0.27 game-s to take effect and the
    // friction (14/s) then stops the penguin in ~0.5 units, so
    // releasing at 2.4 stops it at the target (variance ~±0.75
    // from the latency jitter). Do NOT re-engage while it is still
    // moving. If it stops short (speed < 0.5, d > arriveR), tap
    // toward the target once: the tap accelerates to ~7 and PASSES
    // THROUGH the target — the arrival check (d < 0.9, the fish
    // pickup radius) fires on the pass-through, and the next
    // coast-in stops it on the far side. A stop is never required:
    // a fish is collected by passing within 0.95, not by stopping.
    // The (0,-4) fish is the one exception — 1.5 from the spawn
    // platform's north edge, where a coast overshoot falls off —
    // so it is a FLY-BY on the way to the (0,-9.5) stage, never a
    // stop (see runRoute).
    // The platform lookup is cached per walk (platforms don't
    // move) and refreshed only near the staged point, so it doesn't
    // cost a CDP round trip every iteration.
    let platCache = null;
    let lastS = null; // last polled state (used for the fly-by final check)
    // The staged point only depends on (current platform, target
    // platform). The current platform index comes free in state()
    // (groundPlatIdx); the target's platform is fixed for the walk.
    // The old cache refreshed the plats() lookup on EVERY iteration
    // once the penguin was near the staged point (2 CDP evals per
    // iteration, ~0.5 game-s per poll — the penguin moved 3.6 units
    // per poll and jumped clean over the 1.8-wide arrival window,
    // so walks timed out at d=1-2 oscillating). Now the lookup runs
    // once per platform change, and the per-iteration cost is just
    // the state() eval.
    const getPlats = async (s) => {
      if (!platCache) {
        const [, targetPlat] = await plats(s.x, s.z, s.y, tx, tz, s.y + 3);
        platCache = { cur: -1, targetPlat, sx: tx, sz: tz, platBounds: null };
      }
      if (platCache.cur !== s.groundPlatIdx) {
        platCache.cur = s.groundPlatIdx;
        platCache.sx = tx; platCache.sz = tz; platCache.platBounds = null;
        if (platCache.cur >= 0 && platCache.targetPlat >= 0 && platCache.cur !== platCache.targetPlat && !noAutoJump) {
          const curP = await cdp.eval(`(() => { const p = window.__game.platforms[${platCache.cur}]; return { x: p.x, z: p.z, w: p.w, d: p.d }; })()`);
          platCache.platBounds = curP;
          platCache.sx = clamp(tx, curP.x - curP.w / 2 + 0.4, curP.x + curP.w / 2 - 0.4);
          platCache.sz = clamp(tz, curP.z - curP.d / 2 + 0.4, curP.z + curP.d / 2 - 0.4);
        }
      }
      return platCache;
    };
    try {
      for (;;) {
        const s = await state();
        lastS = s;
        if (s.state !== 'playing') return legResult(name, false, 'state=' + s.state, s0, s);
        if (fellCount > f0) return legResult(name, false, 'fell (respawned)', s0, s);
        if (s.y < -9) return legResult(name, false, 'fell', s0, s);
        // Edge-staged gap crossing (same rule as System 1).
        const pc = await getPlats(s);
        const sx = pc.sx, sz = pc.sz;
        if (pc.cur >= 0 && pc.targetPlat >= 0 && pc.cur !== pc.targetPlat && !noAutoJump) {
          if (s.grounded && Math.hypot(sx - s.x, sz - s.z) < 0.6 && Date.now() - lastJumpWall > 1500) {
            await steer(s, tx, tz); await sleep(150);
            await pressSpace(0.6); lastJumpWall = Date.now();
            platCache = null;
          }
        }
        const d = Math.hypot(sx - s.x, sz - s.z);
        if (process.env.PP_DEBUG_WALK) console.error(`[walk ${name}] d=${d.toFixed(2)} speed=${s.speed.toFixed(2)} vx=${s.vx.toFixed(2)} vz=${s.vz.toFixed(2)} pos=(${s.x.toFixed(2)},${s.z.toFixed(2)}) held=[${[...held].join(',')}] grounded=${s.grounded}`);
        // arrival counts only while grounded: a falling penguin can pass
        // over the target horizontally without ever landing on it.
        // A fly-by break (jumpTo stages) leaves the keys HELD: the
        // penguin must keep moving through the gate and the jump —
        // releasing them lets it coast off the platform before the
        // jump keydown is processed (coyote 0.16 s < the ~0.25 s
        // key-processing latency at 2.4 fps render).
        // An approach break ALSO requires the penguin to be moving
        // TOWARD the stage: after the (0,-9.5) jump the penguin lands
        // at (0.13,-11.21) already within 2.5 of the (-3.5,-17) stage
        // but moving NORTH (away from it) — the old break fired at
        // once, the jump went north, and the latency carried it off
        // the platform edge before the keydown was processed.
        // With the velocity condition the walk steers it west first
        // and only breaks once it is actually approaching the stage.
        const vTowardStage = d > 0 ? ((s.vx * (sx - s.x)) + (s.vz * (sz - s.z))) / d : 0;
        if (d < arriveR && s.grounded && (!approach || vTowardStage > 0) && (!stopAtTarget || s.speed < 1.0)) { if (!flyBy) await releaseAll(); break; }
        // The coast-in fires ONLY while the penguin is moving: when
        // it is stopped inside the coast zone (d < 2.4, speed < 0.5)
        // the coast-in's releaseAll() swallows the tap — the tap
        // branch is unreachable and the penguin sits stopped forever
        // (the W walk timed out at d=1.93 with 1,485 identical
        // polls, held=[]). The coast itself is short (~0.5 units:
        // the 14/s friction stops it in ~10 frames), so a coast-in
        // from 2.4 stops it at ~1.9-2.1 and the TAP does the work.
        if (!flyBy && s.speed > 0.5 && d < 2.4) {
          await releaseAll(); // coast-in: stop at the target
        } else if (!flyBy && s.speed <= 0.5 && d >= arriveR) {
          // Stopped short: one tap (passes through the target). The
          // tap MUST be held across an rAF boundary: a keydown and
          // the next iteration's keyup dispatched within one rAF
          // interval are both processed between frames, so the game
          // never sees the key held — a 0-frame tap that moves
          // nothing (the W walk timed out at d=1.93 tapping
          // uselessly). And the hold is measured in GAME time
          // (0.33 game-s ≈ 2.4 units at 7.2 u/s), not real time:
          // at rate 1.28 a 500 ms real hold is 0.64 game-s (4.6
          // units) and overshoots off the platform edge (the W
          // walk fell off the west edge exactly this way).
          const t0 = s.time;
          await steer(s, sx, sz);
          for (;;) {
            const s2 = await state();
            if (s2.time - t0 >= 0.33) break;
            if (Date.now() - wall0 > limit) break;
            await sleep(60);
          }
        } else {
          await steer(s, sx, sz);
        }
        if (Date.now() - wall0 > limit) {
          const s2 = await state();
          return legResult(name, false, 'timeout dist=' + fmt(Math.hypot(tx - s2.x, tz - s2.z)) + ' grounded=' + s2.grounded, s0, s2);
        }
        // Poll every 30 ms, not 80: at rate ~1.2 the game advances
        // ~0.23 game-s per 80 ms poll (1.7 units of travel — the
        // penguin jumps clean over the 2.5-wide stage window between
        // polls). A 30 ms poll is ~0.1 game-s (0.7 units) — finer
        // control of the jump takeoff point.
        await sleep(30);
      }
      // Fly-by: use the loop's last polled state for the final check —
      // a fresh state() read costs ~0.1-0.2 game-s, during which the
      // penguin (still moving at ~7 u/s, keys held) runs another
      // ~1 unit toward the edge before the jump keydown is even sent.
      // Non-fly-by walks read a fresh state (the penguin is stopped,
      // so the read is accurate and the latency is harmless).
      const s2 = flyBy ? lastS : await state();
      if (!flyBy) await releaseAll();
      const d = Math.hypot(tx - s2.x, tz - s2.z);
      const ok = d < Math.max(0.9, arriveR) && s2.grounded;
      return legResult(name, ok, ok ? 'arrived' : 'timeout dist=' + fmt(d), s0, s2);
    } finally { steerDB = prevDB; }
  }
  async function jumpTo(stage, land, mode, name, maxSec) {
    const s0 = await state();
    const f0 = fellCount;
    const wall0 = Date.now();
    // FLY-BY jump (Nov lesson #7, live adaptation): the stage walk
    // breaks 2.5 short of the stage while the penguin is still moving
    // at ~7 u/s, and the jump fires immediately, so the keydown+rAF
    // latency run carries the penguin to the stage. A stopped
    // approach was tried and REVERTED: the fixed 2.4-unit tap cannot
    // land in a 0.9 window 1.3 from an edge (it oscillates and falls
    // off), and a proportional tap is impossible (the minimum
    // effective hold is one frame, ~3.6 units). The vTowardL/cross
    // gate below corrects a wrong takeoff velocity by turning the
    // penguin toward the landing before the jump fires.
    const w = await walkTo(stage.x, stage.z, name + ':stage', maxSec || 150, { noAutoJump: true, arrive: 2.5, flyBy: true, approach: true });
    if (!w.ok) { const s = await state(); return legResult(name, false, 'stage failed: ' + w.note, s0, s); }
    // Fire the jump FIRST, before any further eval: the penguin
    // arrives at the stage at ~7 u/s with the steer keys held, and
    // every CDP eval between the walk break and the keydown costs
    // ~0.1-0.2 game-s of running toward the edge — the gate poll +
    // land/landPlat evals together let it run 4-6 units past the
    // edge before the keydown is processed, past the 0.16 s coyote
    // window (the (-3.5,-17) jump fell exactly this way; the
    // (0,-9.5) jump survived only by luck). L and landPlat are used
    // solely by the landing loop, which runs after the jump, so
    // they are computed after pressSpace. The steer keys held
    // through the hold already point roughly at the landing (the
    // stage lies on the line to it).
    // The Space hold is 0.6 game-s, not 0.4: the hold timer starts at
    // the keyDown dispatch, but the game only processes the keydown
    // on the next rAF tick (~0.15 game-s later at 2.4 fps render),
    // so a 0.4 hold is effectively ~0.25 during the jump — the
    // release cuts vy while it is still >3.5 and the apex is cut to
    // ~1.9 (range ~2.5-4.5 instead of 5.8). A 0.6 hold is still
    // effectively ~0.45, past the apex, so vy is already <3.5 at
    // release and nothing is cut. Holding past the apex is harmless.
    // Run-up gate (only when the break speed is low): a fly-by
    // assumes the penguin arrives at full speed, but some stage
    // walks end at a standstill (the CP-entry stage follows a crab
    // wait) — jumping from speed 0 with a cut apex lands in the
    // 1.0-wide gap. If the break speed is below 3.0, accelerate
    // toward the landing until it reaches 3.0 (the run-up covers
    // only ~0.3-0.5 units from a standstill, safe for stages 0.8+
    // from an edge); the gate is skipped at full speed, so it adds
    // no latency to a genuine fly-by.
    const yBefore = w.pos[1]; maxY = yBefore;
    const w0 = Date.now();
    // Velocity toward the LANDING at the break — not just the speed:
    // the stage walk can break with the penguin moving at 7.2 in the
    // WRONG direction (e.g. westward at the (0,-9.5) stage, when the
    // landing is due north — the steer released W because dz was
    // inside the deadband — so the jump flew west off the platform).
    // If the velocity toward the landing is below 5.0, STOP first
    // (releaseAll + settle — turning while moving fast near an edge
    // runs the penguin off it), then run up toward the landing
    // until the velocity toward it is >= 5.0 (the run-up from a
    // standstill covers ~0.6 units, safe for stages 0.8+ from an
    // edge). The gate is skipped at full speed toward the landing,
    // so it adds no latency to a genuine fly-by.
    const Lgate = typeof land === 'function' ? await land(await state()) : land;
    const dL = Math.hypot(Lgate.x - w.pos[0], Lgate.z - w.pos[2]);
    const vTowardL = dL > 0 ? ((w.vx * (Lgate.x - w.pos[0])) + (w.vz * (Lgate.z - w.pos[2]))) / dL : 0;
    // Cross-track velocity (perpendicular to the line to the landing):
    // the along-track component alone is not enough — a northward
    // velocity toward a SW landing has a large along-track component
    // (the landing is mostly north) but a 3.5 cross-track, so the
    // jump flies north of the platform and lands in the gap (the
    // (-3.5,-17) jump fell exactly this way). The gate fires when
    // the velocity is not actually POINTING at the landing.
    const ux = dL > 0 ? (Lgate.x - w.pos[0]) / dL : 0, uz = dL > 0 ? (Lgate.z - w.pos[2]) / dL : 0;
    const crossL = Math.abs(w.vx * (-uz) + w.vz * ux);
    if (vTowardL < 5.0 || crossL > 2.0) {
      // Turn toward the landing WITHOUT stopping first when already
      // moving: the velocity lerps at 22/s, so a 90-degree turn takes
      // ~0.1 game-s (~0.7 units) — stopping first and running up
      // reintroduces the latency run toward the edge. Only settle
      // (stop) when the penguin is already slow, where a turn would
      // take it nowhere useful.
      if (w.speed < 3.0) { await releaseAll(); await sleep(400); }
      const gw0 = Date.now();
      for (;;) {
        const s = await state();
        const dd = Math.hypot(Lgate.x - s.x, Lgate.z - s.z);
        const ux2 = dd > 0 ? (Lgate.x - s.x) / dd : 0, uz2 = dd > 0 ? (Lgate.z - s.z) / dd : 0;
        const vt = dd > 0 ? ((s.vx * (Lgate.x - s.x)) + (s.vz * (Lgate.z - s.z))) / dd : 0;
        const cx = Math.abs(s.vx * (-uz2) + s.vz * ux2);
        if (vt >= 5.0 && cx <= 2.0) break;
        if (Date.now() - gw0 > 1500) break;
        await steer(s, Lgate.x, Lgate.z);
        await sleep(80);
      }
    }
    await pressSpace(0.6);
    lastJumpWall = Date.now();
    const L = typeof land === 'function' ? await land(await state()) : land;
    const sB = await state();
    // Platform-based landing: the penguin only needs to land ON the
    // target's platform, not within 1.6 of its centre — several jumps
    // are near max range to the centre but short to the platform's
    // near edge (e.g. (3.5,-24) is 6.8 to the centre, 3.9 to its NW
    // corner). Either condition counts as landed.
    const landPlat = (await plats(L.x, L.z, sB.y + 3, L.x, L.z, sB.y + 3))[1];
    if (mode === 'double') {
      let fired = false;
      const dw0 = Date.now();
      for (;;) {
        const s = await state();
        await steer(s, L.x, L.z);
        if (s.vy < 2.5) { await pressSpace(0.5); fired = true; break; }
        if (Date.now() - dw0 > 6000) break;
        if (s.state !== 'playing') break;
        await sleep(90);
      }
      if (!fired) { const s = await state(); const r = legResult(name, false, 'double jump never fired', s0, s); Object.assign(r, tele, { jumpFired }); return r; }
    } else if (mode === 'dash') {
      // Dash shortly after the jump (game-time paced).
      const sJ = await state(); const tJ = sJ.time;
      for (;;) {
        const s = await state();
        if (s.time - tJ >= 0.2) break;
        if (Date.now() - w0 > 8000) break;
        await sleep(90);
      }
      await hold('ShiftLeft');
      const d0 = Date.now(); const sD = await state(); const tD = sD.time;
      for (;;) {
        const s = await state();
        if (s.time - tD >= 0.1) break;
        if (Date.now() - d0 > 4000) break;
        await sleep(90);
      }
      await release('ShiftLeft');
    }
    let landed = false;
    const lw0 = Date.now();
    for (;;) {
      const s = await state();
      await steer(s, L.x, L.z);
      if (s.grounded && (Math.hypot(L.x - s.x, L.z - s.z) < 1.6 || (landPlat >= 0 && s.groundPlatIdx === landPlat))) { landed = true; break; }
      if (fellCount > f0) { const s2 = await state(); return legResult(name, false, 'fell after jump', s0, s2); }
      if (s.y < -9) { const s2 = await state(); return legResult(name, false, 'fell after jump', s0, s2); }
      if (s.state !== 'playing') { const s2 = await state(); return legResult(name, false, 'state=' + s2.state, s0, s2); }
      if (Date.now() - lw0 > 90000) break;
      await sleep(30);
    }
    await releaseAll();
    const s2 = await state();
    const apex = fmt(maxY - yBefore); maxY = s2.y;
    const r = legResult(name, landed, landed ? 'landed apex=+' + apex : 'no landing', s0, s2);
    r.apex = apex; r.mode = mode;
    return r;
  }
  // Moving-platform exit: ride until the platform x is inside
  // exitXRange, then jump at once toward land. While WAITING, the
  // penguin stands 0.8 inside the north edge (edgeZ+0.5): the live
  // poll loop coasts ~0.3-0.5 past a target, and waiting AT the edge
  // (0.3 inside, as the Nov driver did) risks coasting off the
  // platform before the window opens. It moves to the edge only at
  // fire time, when the jump follows within ~150 ms.
  async function mpExit(mpIdx, exitXRange, landFn, name) {
    const s0 = await state();
    const f0 = fellCount;
    const wall0 = Date.now();
    let fired = false, L = null, landPlat = -1;
    for (;;) {
      const s = await state();
      const mpX = mpIdx === 6 ? s.mp1x : s.mp2x;
      const onMp = mpIdx === 6 ? s.onMp1 : s.onMp2;
      const edgeZ = (mpIdx === 6 ? -51 : -93) - 2.2;
      if (onMp && s.z <= edgeZ + 0.8 && mpX >= exitXRange[0] && mpX <= exitXRange[1]) {
        L = landFn({ x: mpX });
        landPlat = (await plats(L.x, L.z, s.y + 3, L.x, L.z, s.y + 3))[1];
        await steer(s, L.x, L.z); await sleep(150);
        maxY = s.y;
        await pressSpace(0.6); lastJumpWall = Date.now(); fired = true; break;
      }
      if (fellCount > f0) { const s2 = await state(); return legResult(name, false, 'fell while riding', s0, s2); }
      if (s.state !== 'playing') { const s2 = await state(); return legResult(name, false, 'state=' + s2.state, s0, s2); }
      await steer(s, s.x, edgeZ + 0.5);
      if (Date.now() - wall0 > 120000) { const s2 = await state(); return legResult(name, false, 'exit window never came (mp.x=' + fmt(mpX) + ')', s0, s2); }
      await sleep(80);
    }
    if (!fired) { const s = await state(); return legResult(name, false, 'exit never fired', s0, s); }
    const yBefore = maxY;
    let landed = false;
    const lw0 = Date.now();
    for (;;) {
      const s = await state();
      await steer(s, L.x, L.z);
      if (s.grounded && (Math.hypot(L.x - s.x, L.z - s.z) < 1.6 || (landPlat >= 0 && s.groundPlatIdx === landPlat))) { landed = true; break; }
      if (fellCount > f0) { const s2 = await state(); return legResult(name, false, 'fell after exit jump', s0, s2); }
      if (s.y < -9) { const s2 = await state(); return legResult(name, false, 'fell after exit jump', s0, s2); }
      if (s.state !== 'playing') { const s2 = await state(); return legResult(name, false, 'state=' + s2.state, s0, s2); }
      if (Date.now() - lw0 > 90000) break;
      await sleep(80);
    }
    await releaseAll();
    const s2 = await state();
    const r = legResult(name, landed, landed ? 'landed apex=+' + fmt(maxY - yBefore) : 'no landing', s0, s2);
    r.mode = 'single'; r.apex = fmt(maxY - yBefore); maxY = s2.y;
    return r;
  }
  // Ride a moving platform until the fish on it is collected: centre on
  // the fish's z first, then stand still for the x-sweep.
  async function rideFish(name, fx, fz) {
    const s0 = await state();
    const f0 = fellCount;
    const wall0 = Date.now();
    for (;;) {
      const s = await state();
      if (Math.abs(s.z - fz) < 0.2) break;
      await steer(s, s.x, fz);
      if (fellCount > f0) { const s2 = await state(); return legResult(name, false, 'fell while centring', s0, s2); }
      if (Date.now() - wall0 > 20000) break;
      await sleep(80);
    }
    await releaseAll();
    const w0 = Date.now();
    for (;;) {
      const s = await state();
      if (s.fish > s0.fish) return legResult(name, true, 'collected while riding', s0, s);
      if (fellCount > f0) return legResult(name, false, 'fell while riding', s0, s);
      if (s.state !== 'playing') return legResult(name, false, 'state=' + s.state, s0, s);
      if (Date.now() - w0 > 30000) return legResult(name, false, 'not collected in 30 s (fish still ' + s.fish + ')', s0, s);
      await sleep(150);
    }
  }
  /* ---- STOPPED-CALIBRATED JUMPS (WS-D2) ----
   * The fly-by jump's failure mode is takeoff variance: the VM's ~0.4 s
   * frame time lets the penguin run 2.5-3.6 units between the jump
   * keydown dispatch and the game processing it, past the 0.16 s coyote
   * window. The stopped jump removes the run-up latency from the
   * equation instead of fighting it:
   *  - coastStop(): drive to a FULL STOP near a calibrated takeoff
   *    point, verify the stopped position is inside a per-jump window
   *    (computed from the platform geometry), retry the approach if not.
   *  - stoppedJump(): from the stop, dispatch the run keys and Space
   *    back-to-back with NO eval in between, so both are processed by
   *    the same frame. The physics makes this nearly as far as a
   *    running jump: step() updates velocity BEFORE the jump check, and
   *    with dt ~0.4 game-s per frame the 22/s ground accel snaps vel to
   *    7.2 in the same step the jump fires (air accel 14/s snaps it on
   *    the next step). Only a ~0.25% frame-boundary straddle between
   *    the two keydowns can still make the penguin run a frame first.
   *  - The takeoff point is the recorded stopped position; the window
   *    is chosen so the on-time landing is well inside the target
   *    platform. No teleporting, no state writes: steering is by real
   *    key events only, state is read-only. */
  async function fullStop(timeoutMs) {
    await releaseAll();
    const wall0 = Date.now();
    let last = null, stable = 0;
    for (;;) {
      const s = await state();
      if (s.speed < 0.5) {
        if (last && Math.hypot(s.x - last.x, s.z - last.z) < 0.05) {
          stable++;
          if (stable >= 1) return { ok: true, s };
        } else stable = 0;
      } else stable = 0;
      last = s;
      if (Date.now() - wall0 > (timeoutMs || 5000)) return { ok: false, s: last, note: 'never settled' };
      await sleep(150);
    }
  }
  // Coast to a stop near (tx,tz) with NO taps: steer at full speed,
  // release when the polled distance first drops below releaseLead,
  // then wait for a full stop. Used for run-up points, where the exact
  // stop does not matter and a walkTo tap could throw the penguin off
  // a platform edge (a 0.33 game-s tap moves ~2.4 units and can span
  // two steps, ~5.8). Returns the stopped position.
  async function coastTo(tx, tz, name, releaseLead) {
    const s0 = await state();
    const f0 = fellCount;
    const wall0 = Date.now();
    // Minimum-travel guard: if the penguin starts within releaseLead of
    // the target it must still MOVE (>=0.8 units) before releasing, or
    // the coast-in is a no-op and every retry stops at the same spot
    // (chain attempt 2: the CP-entry run-up never moved).
    const sx0 = s0.x, sz0 = s0.z;
    for (;;) {
      const st = await state();
      if (st.state !== 'playing') return { ok: false, note: 'state=' + st.state, pos: [fmt(st.x), fmt(st.z)] };
      if (fellCount > f0) return { ok: false, note: 'fell during coast-in', pos: [fmt(st.x), fmt(st.z)] };
      if (st.y < -9) return { ok: false, note: 'fell during coast-in', pos: [fmt(st.x), fmt(st.z)] };
      const moved = Math.hypot(st.x - sx0, st.z - sz0);
      if ((moved >= 0.8 || st.speed < 0.5) && Math.hypot(tx - st.x, tz - st.z) < (releaseLead || RELEASE_LEAD)) { await releaseAll(); break; }
      await steer(st, tx, tz);
      if (Date.now() - wall0 > 60000) return { ok: false, note: 'coast-in TIMEOUT', pos: [fmt(st.x), fmt(st.z)] };
      await sleep(30);
    }
    const st2 = await fullStop(5000);
    const s2 = await state();
    log.push({ leg: name + ':coast-stop', ok: st2.ok, note: 'stopped at (' + fmt(s2.x) + ',' + fmt(s2.z) + ')', pos: [fmt(s2.x), fmt(s2.y), fmt(s2.z)], fish: s2.fish, hearts: s2.hearts, state: s2.state });
    return { ok: st2.ok, pos: [s2.x, s2.y, s2.z] };
  }
  // Tap-free positioning leg: coast to a stop near (tx,tz) and report
  // it as a leg. Used where walkTo's tap oscillation cannot converge
  // (chain attempt 1: the (0,2) recenter timed out at d=1.9 after 150 s
  // of tap oscillation). The stop lands within ~1.5 of the target,
  // which is enough for a setup point.
  async function walkCoast(tx, tz, name, releaseLead) {
    const s0 = await state();
    const r = await coastTo(tx, tz, name, releaseLead);
    const s = await state();
    return legResult(name, r.ok, r.ok ? 'coast-stopped' : r.note, s0, s);
  }
  // Coast to a stop near (tx,tz): steer at full speed, release all keys
  // when the polled distance first drops below releaseLead, then wait
  // for a full stop. The stop scatters ~+/-1.5 along the approach axis
  // (one step is ~2.9 units and polls are ~0.15 game-s apart), so the
  // stopped position is CHECKED against opts.window and the approach
  // is retried (from opts.retreat, a safe mid-platform point) until it
  // lands in-window or opts.maxTries runs out. Returns the stopped
  // position either way, with ok=false + the last position when it
  // never landed in-window.
  async function coastStop(tx, tz, name, opts) {
    opts = opts || {};
    const win = opts.window || null;
    const releaseLead = (opts.releaseLead !== undefined) ? opts.releaseLead : RELEASE_LEAD;
    const retreat = opts.retreat || null;
    const maxTries = opts.maxTries || 3;
    const s0 = await state();
    let lastStop = null;
    for (let attempt = 1; attempt <= maxTries; attempt++) {
      // Guarantee a run-up: if the penguin starts within releaseLead+1
      // of the target, the approach loop would release immediately
      // without ever moving. Walk to the retreat point and STOP there
      // first (safe mid-platform area), then coast in from ~3 units.
      if (retreat) {
        const sR = await state();
        if (Math.hypot(tx - sR.x, tz - sR.z) < releaseLead + 1.0) {
          const rr = await coastTo(retreat.x, retreat.z, name + ':runup', releaseLead);
          if (!rr.ok) { const s2 = await state(); return { ok: false, note: 'run-up coast failed: ' + rr.note, pos: [fmt(s2.x), fmt(s2.z)], tries: attempt }; }
        }
      }
      // aStart AFTER the run-up: `moved` must measure travel since
      // the approach started, not displacement from the pre-run-up spot
      // (a run-up out and back leaves displacement <0.8 while the
      // penguin sits on the stage -> 60 s TIMEOUT, chain run #4 a3).
      const aStart = await state();
      const f0 = fellCount;
      const wall0 = Date.now();
      for (;;) {
        const s = await state();
        if (s.state !== 'playing') { const s2 = await state(); return { ok: false, note: 'state=' + s.state, pos: [fmt(s2.x), fmt(s2.z)], tries: attempt }; }
        if (fellCount > f0) { const s2 = await state(); return { ok: false, note: 'fell during approach', pos: [fmt(s2.x), fmt(s2.z)], tries: attempt }; }
        if (s.y < -9) { const s2 = await state(); return { ok: false, note: 'fell during approach', pos: [fmt(s2.x), fmt(s2.z)], tries: attempt }; }
        const d = Math.hypot(tx - s.x, tz - s.z);
        const moved = Math.hypot(s.x - aStart.x, s.z - aStart.z);
        if (moved >= 0.8 && d < releaseLead) { await releaseAll(); break; }
        await steer(s, tx, tz);
        if (Date.now() - wall0 > 60000) { const s2 = await state(); return { ok: false, note: 'approach TIMEOUT', pos: [fmt(s2.x), fmt(s2.z)], tries: attempt }; }
        await sleep(30);
      }
      const st = await fullStop(5000);
      const s = await state();
      lastStop = { x: s.x, z: s.z, speed: s.speed };
      const inWin = opts.windowFn ? opts.windowFn(s)
        : (!win || (s.x >= win.x[0] && s.x <= win.x[1] && s.z >= win.z[0] && s.z <= win.z[1]));
      log.push({ leg: name + ':stop#' + attempt, ok: inWin, note: 'stopped at (' + fmt(s.x) + ',' + fmt(s.z) + ') speed=' + fmt(s.speed) + (st.ok ? '' : ' UNSETTLED') + (inWin ? '' : ' outside window' + (opts.windowFn ? ' (windowFn)' : ' x[' + (win ? win.x.join(',') : '-') + '] z[' + (win ? win.z.join(',') : '-') + ']')), pos: [fmt(s.x), fmt(s.y), fmt(s.z)], fish: s.fish, hearts: s.hearts, state: s.state });
      if (inWin) return { ok: true, pos: [s.x, s.y, s.z], speed: s.speed, tries: attempt };
      if (attempt < maxTries && retreat) {
        // coastTo, not walkTo: a walkTo tap (0.33 game-s hold, measured
        // by coarse polls, so up to ~0.6 game-s / ~4.3 units of travel)
        // can throw the penguin off a platform edge; a coast-in cannot.
        const r = await coastTo(retreat.x, retreat.z, name + ':retreat', releaseLead);
        if (!r.ok) { const s2 = await state(); return { ok: false, note: 'retreat failed: ' + r.note, pos: [fmt(s2.x), fmt(s2.z)], tries: attempt }; }
      }
    }
    return { ok: false, note: 'no in-window stop in ' + maxTries + ' tries', pos: lastStop ? [fmt(lastStop.x), fmt(lastStop.z)] : null, tries: maxTries };
  }
  // Fire a jump from a full stop at (stage.x, stage.z). opts.window /
  // opts.retreat / opts.maxTries are passed to coastStop. mode:
  // single|double|dash (same second-jump/dash timing as jumpTo).
  async function stoppedJump(stage, land, mode, name, opts) {
    const s0 = await state();
    const f0 = fellCount;
    const cs = await coastStop(stage.x, stage.z, name + ':stop', opts);
    if (!cs.ok) { const s = await state(); return legResult(name, false, 'no stopped position: ' + cs.note, s0, s); }
    // Optional pre-fire wait (e.g. a crab window) run AT the stopped
    // position: the wait steers and drifts the penguin, so re-stop and
    // re-check the window before firing.
    if (opts && opts.preWait) {
      const w = await opts.preWait();
      if (w === false) { const s = await state(); return legResult(name, false, 'pre-wait aborted', s0, s); }
      await fullStop(5000);
      const sW = await state();
      const win = opts.window;
      if (win && !(sW.x >= win.x[0] && sW.x <= win.x[1] && sW.z >= win.z[0] && sW.z <= win.z[1])) {
        const s = await state();
        return legResult(name, false, 'drifted out of window after wait: (' + fmt(sW.x) + ',' + fmt(sW.z) + ')', s0, s);
      }
    }
    const L = typeof land === 'function' ? await land(await state()) : land;
    const sStop = await state();
    // Run keys from the ACTUAL stopped position, not the nominal stage.
    const dx = L.x - sStop.x, dz = L.z - sStop.z;
    const runCodes = [];
    if (dz < -0.25) runCodes.push('KeyW'); else if (dz > 0.25) runCodes.push('KeyS');
    if (dx < -0.25) runCodes.push('KeyA'); else if (dx > 0.25) runCodes.push('KeyD');
    if (!runCodes.length) { const s = await state(); return legResult(name, false, 'no run direction (stopped on the landing?)', s0, s); }
    const yBefore = sStop.y; maxY = yBefore;
    // Fire: run keys + Space dispatched back-to-back, NO eval between
    // them, so both land in the same frame's input. If Space were
    // dispatched after a state() eval, the penguin would already be
    // running toward the edge — the exact failure this replaces.
    for (const c of runCodes) await hold(c);
    await hold('Space');
    const sFire = await state();
    // The first post-fire poll usually still shows vy=0 (the keydown
    // has not been processed by a step yet); sample the jump during the
    // Space hold instead.
    let jumpFired = sFire.vy > 0.5 || sFire.y > yBefore + 0.1;
    const tele = { stoppedPos: [fmt(cs.pos[0]), fmt(cs.pos[2])], stopSpeed: fmt(cs.speed), stopTries: cs.tries,
      jumpFired: false, firePos: [fmt(sFire.x), fmt(sFire.y), fmt(sFire.z)], fireVy: fmt(sFire.vy), runCodes };
    // Hold Space 0.6 game-s measured from the first post-fire poll
    // (the fire itself is ~0.1-0.3 game-s earlier, so the effective
    // hold is ~0.7-0.9 — safely past the ~0.4 game-s apex).
    const t0 = sFire.time;
    const wall0 = Date.now();
    for (;;) {
      const s = await state();
      if (s.vy > 0.5 || s.y > yBefore + 0.1) jumpFired = true;
      // Steer THROUGHOUT the hold: without this the penguin flies the
      // first ~60% of the jump on its initial (diagonal, from an
      // x-offset stop) heading and overshoots sideways past the
      // platform's near edge before the landing loop ever steers.
      await steer(s, L.x, L.z);
      if (s.time - t0 >= 0.6) break;
      if (Date.now() - wall0 > 8000) break;
      if (s.state !== 'playing') break;
      await sleep(90);
    }
    await release('Space');
    lastJumpWall = Date.now();
    const landPlat = (await plats(L.x, L.z, sFire.y + 3, L.x, L.z, sFire.y + 3))[1];
    if (mode === 'double') {
      let fired = false;
      const dw0 = Date.now();
      for (;;) {
        const s = await state();
        await steer(s, L.x, L.z);
        if (s.vy < 2.5) { await pressSpace(0.5); fired = true; break; }
        if (Date.now() - dw0 > 6000) break;
        if (s.state !== 'playing') break;
        await sleep(90);
      }
      if (!fired) { const s = await state(); const r = legResult(name, false, 'double jump never fired', s0, s); Object.assign(r, tele, { jumpFired }); return r; }
    } else if (mode === 'dash') {
      const sJ = await state(); const tJ = sJ.time;
      for (;;) {
        const s = await state();
        if (s.time - tJ >= 0.2) break;
        if (Date.now() - wall0 > 8000) break;
        await sleep(90);
      }
      await hold('ShiftLeft');
      const d0 = Date.now(); const sD = await state(); const tD = sD.time;
      for (;;) {
        const s = await state();
        if (s.time - tD >= 0.1) break;
        if (Date.now() - d0 > 4000) break;
        await sleep(90);
      }
      await release('ShiftLeft');
    }
    let landed = false;
    const lw0 = Date.now();
    for (;;) {
      const s = await state();
      await steer(s, L.x, L.z);
      if (s.grounded && (Math.hypot(L.x - s.x, L.z - s.z) < 1.6 || (landPlat >= 0 && s.groundPlatIdx === landPlat))) { landed = true; break; }
      if (fellCount > f0) { const s2 = await state(); const r = legResult(name, false, 'fell after jump', s0, s2); Object.assign(r, tele, { jumpFired, apex: fmt(maxY - yBefore) }); return r; }
      if (s.y < -9) { const s2 = await state(); const r = legResult(name, false, 'fell after jump', s0, s2); Object.assign(r, tele, { jumpFired, apex: fmt(maxY - yBefore) }); return r; }
      if (s.state !== 'playing') { const s2 = await state(); const r = legResult(name, false, 'state=' + s2.state, s0, s2); Object.assign(r, tele, { jumpFired, apex: fmt(maxY - yBefore) }); return r; }
      if (Date.now() - lw0 > 90000) break;
      await sleep(30);
    }
    await releaseAll();
    const s2 = await state();
    const apex = fmt(maxY - yBefore); maxY = s2.y;
    const r = legResult(name, landed, landed ? 'landed apex=+' + apex : 'no landing', s0, s2);
    r.apex = apex; r.mode = mode;
    Object.assign(r, tele, { jumpFired });
    return r;
  }
  return {
    cdp, log, state, plats, hold, release, releaseAll, settle, pressSpace,
    waitFor, walkTo, jumpTo, waitCrabCond, waitCrabClear, mpExit, rideFish,
    fullStop, coastStop, coastTo, walkCoast, stoppedJump,
    get fellCount() { return fellCount; },
    get maxY() { return maxY; }, resetMaxY() { maxY = 0; },
    async shot(name) { return cdp.shot(name); },
    async save() { return cdp.eval(`(() => { const s = JSON.parse(localStorage.getItem('penguinPeaksSaveV1') || 'null'); return s; })()`); },
    async hud() { return cdp.eval(`(() => ({ fish: document.getElementById('fishCount') ? document.getElementById('fishCount').textContent : null, coll: document.getElementById('hudColl') ? document.getElementById('hudColl').textContent : null, hearts: (document.querySelectorAll('#hudHearts .heart').length || null) })()`); },
  };
}

/* ---------------- Route legs (port of System 1 runRoute) ---------------- */
async function cpIslandEntry(d) {
  const s1 = await d.walkTo(3.5, -25.3, 'CP entry: stage via SE corner', 150, { noAutoJump: true });
  if (!s1.ok) return s1;
  const s2 = await d.walkTo(1.4, -25.3, 'CP entry: stage', 150, { noAutoJump: true });
  if (!s2.ok) return s2;
  await d.waitCrabCond(0, (p, vx) => p[0] < -2.4 && vx < 0, 30, 1.4, -25.3);
  const j = await d.jumpTo({ x: 1.4, z: -24.3 }, { x: -2, z: -31 }, 'single', 'CP entry jump to (-2,-31)');
  if (!j.ok) return j;
  return d.walkTo(-2, -34, 'CP entry: retreat south');
}

// The full route. collect24=false skips the ledge fish (0,-55) and the
// dash-spur fish (-12,-85) and wins with exactly 20 fish; true collects
// all 24. Returns { ok, won, fish, hearts, time, fail, micro }.
async function runRoute(d, collect24, shotPrefix) {
  const out = { micro: {} };
  const mp1 = async () => (await d.state()).mp1x;
  const mp2 = async () => (await d.state()).mp2x;
  const legs = [
    () => d.walkTo(-5, 4, 'W1 spawn fish W (-5,4)'),
    () => d.walkTo(5, 0, 'W1 spawn fish E (5,0)'),
    () => d.walkCoast(0, 2, 'W1 recenter (0,2)'),
    // (0,-4) is 1.5 from the spawn platform's north edge: a stop
    // there coasts off the edge (the release takes ~0.27 game-s
    // to take effect). So it is a FLY-BY to the (0,-9.5) stage:
    // the recenter sets up a due-north approach, the penguin
    // passes (0,-4) at full speed (collecting the fish) and
    // carries northward momentum into the jump.
    () => d.walkTo(0, -4.2, 'W1 spawn fish N (0,-4) fly-by', 150, { flyBy: true, arrive: 2.5 }),
    async () => { const r = await d.jumpTo({ x: 0, z: -4.2 }, { x: 0, z: -9.5 }, 'single', 'W1 jump to (0,-9.5)'); out.micro.singleJumpApex = r.apex; out.micro.singleJumpTheory = '2.12'; return r; },
    () => d.jumpTo({ x: -2, z: -10.0 }, { x: -3.5, z: -17 }, 'single', 'W1 jump to (-3.5,-17)'),
    () => d.jumpTo({ x: -1.3, z: -17.4 }, { x: 3.5, z: -24 }, 'single', 'W1 jump to (3.5,-24) spike-clear'),
    () => cpIslandEntry(d),
    () => d.walkTo(2.5, -34, 'W1 CP island fish (2.5,-34)'),
    async () => { const r = await d.jumpTo({ x: 0, z: -35.2 }, { x: 0, z: -42 }, 'single', 'W2 jump to (0,-42)'); await d.shot(shotPrefix + '-cp1-teach.png'); return r; },
    async () => {
      const ok = await d.waitFor(async (s) => Math.abs(s.mp1x) < 0.8, 30000, 0, -42);
      const s = await d.state();
      d.log.push({ leg: 'MP1 entry wait', ok: ok.ok, note: 'mp.x=' + fmt(s.mp1x), pos: [fmt(s.x), fmt(s.y), fmt(s.z)], fish: s.fish, hearts: s.hearts, state: s.state });
      if (!ok.ok) return { ok: false, leg: 'MP1 entry wait' };
      return d.jumpTo({ x: 0, z: -43.0 }, async () => ({ x: (await d.state()).mp1x, z: -51 }), 'single', 'MP1 entry');
    },
    () => d.rideFish('MP1 fish (0,-51) ride', 0, -51),
    () => d.mpExit(6, [-3.4, -2.2], (m) => ({ x: Math.max(-6, Math.min(-2, m.x)), z: -58.0 }), 'MP1 exit to (-4,-60)'),
    async () => {
      await d.waitCrabCond(1, (p) => p[1] < -61.2, 30, -2.5, -58.2);
      const a = await d.walkTo(-3.2, -58.2, 'W2 lane start west', 150, { arrive: 0.15, deadband: 0.05 });
      if (!a.ok) return a;
      await d.settle();
      const b = await d.walkTo(-2.9, -62.2, 'W2 south in golden lane x=-2.9', 150, { deadband: 0.05 });
      if (!b.ok) return b;
      return d.walkTo(-2, -62, 'W2 fish (-2,-62)');
    },
    async () => {
      await d.waitCrabCond(1, (p, vx, vz) => p[1] > -59.3 && vz > 0, 30, -2, -62);
      const a = await d.walkTo(-5.5, -62.2, 'W2 cross crab line at south edge');
      if (!a.ok) return a;
      const b = await d.walkTo(-5.5, -60, 'W2 west edge north');
      if (!b.ok) return b;
      await d.waitCrabCond(1, (p) => p[1] > -58.75, 30, -5.5, -60);
      const c = await d.walkTo(-4, -60, 'W2 fish (-4,-60) dart in');
      if (!c.ok) return c;
      return d.walkTo(-5.5, -60, 'W2 dart back west');
    },
  ];
  if (collect24) {
    legs.push(
      () => d.walkTo(-5.5, -60, 'W2 retreat west from crab home'),
      () => d.walkTo(-5.5, -58.0, 'W2 west edge north'),
      async () => {
        await d.waitCrabCond(1, (p) => p[1] < -61.2, 30, -5.5, -58.0);
        return { ok: true, leg: 'W2 wait crab south for ledge stage', note: 'clear' };
      },
      async () => {
        d.resetMaxY();
        const r = await d.jumpTo({ x: -2, z: -58.8 }, { x: 0, z: -55 }, 'double', 'W2 double-jump ledge (0,-55)');
        out.micro.doubleJumpApex = r.apex; out.micro.doubleJumpTheory = '3.99';
        await d.shot(shotPrefix + '-ledge.png');
        return r;
      },
      () => d.walkTo(-2.5, -58.5, 'W2 ledge return east side', 150, { noAutoJump: true }),
    );
  }
  legs.push(
    async () => {
      await d.waitCrabCond(1, (p) => p[1] < -61.2, 30, -2.5, -58.5);
      const a = await d.walkTo(-3.2, -58.5, 'W2 lane start west to (4,-67)', 150, { arrive: 0.15, deadband: 0.05 });
      if (!a.ok) return a;
      await d.settle();
      return d.walkTo(-2.9, -62.2, 'W2 south in golden lane to (4,-67) stage', 150, { deadband: 0.05 });
    },
    () => d.jumpTo({ x: -1.8, z: -61.4 }, { x: 2.5, z: -65.5 }, 'single', 'W2 jump to (4,-67) edge'),
    () => d.walkTo(4, -67, 'W2 fish (4,-67) on landing platform'),
    () => d.walkTo(-2.5, -74, 'W2 CP island fish (-2.5,-74)'),
    async () => {
      await d.waitCrabCond(2, (p, vx) => p[0] > 0.5 && vx > 0, 30, -2.5, -74);
      return d.walkTo(-2.5, -77, 'W2 cross crab2 line south');
    },
    () => d.walkTo(3, -77, 'W2 CP island fish (3,-77)'),
    async () => { const r = await d.jumpTo({ x: 0, z: -78.2 }, { x: 0, z: -85 }, 'single', 'W3 jump to (0,-85)'); await d.shot(shotPrefix + '-cp2-teach.png'); return r; },
  );
  if (collect24) {
    legs.push(
      async () => {
        const r = await d.jumpTo({ x: -2.0, z: -85 }, { x: -12, z: -85 }, 'dash', 'W3 dash spur west (-12,-85)');
        out.micro.dashJumpGap = 7.5; out.micro.dashJumpTheoryRange = '10.3';
        await d.shot(shotPrefix + '-dash-spur.png');
        return r;
      },
      () => d.jumpTo({ x: -10.5, z: -85 }, { x: 0, z: -85 }, 'dash', 'W3 dash back east (0,-85)'),
    );
  }
  legs.push(
    async () => {
      const ok = await d.waitFor(async (s) => Math.abs(s.mp2x) < 0.8, 30000, 0, -85);
      const s = await d.state();
      d.log.push({ leg: 'MP2 entry wait', ok: ok.ok, note: 'mp.x=' + fmt(s.mp2x), pos: [fmt(s.x), fmt(s.y), fmt(s.z)], fish: s.fish, hearts: s.hearts, state: s.state });
      if (!ok.ok) return { ok: false, leg: 'MP2 entry wait' };
      return d.jumpTo({ x: 0, z: -86.4 }, async () => ({ x: (await d.state()).mp2x, z: -93 }), 'single', 'MP2 entry');
    },
    () => d.rideFish('MP2 fish (0,-93) ride', 0, -93),
    () => d.mpExit(11, [-3.8, -2.6], (m) => ({ x: Math.max(-5.5, Math.min(-1.5, m.x)), z: -99.0 }), 'MP2 exit to (-3.5,-101)'),
    () => d.walkTo(-3.5, -101, 'W3 fish (-3.5,-101) on landing platform'),
    () => d.jumpTo({ x: -1.2, z: -102.4 }, { x: 2, z: -106.5 }, 'single', 'W3 jump to (3,-108) edge'),
    () => d.walkTo(3, -108, 'W3 fish (3,-108) on landing platform'),
    () => d.walkTo(-2, -113, 'W3 flag island fish (-2,-113)'),
  );
  if (collect24) legs.push(() => d.walkTo(-3, -115, 'W3 flag island fish (-3,-115)'));
  legs.push(
    () => d.walkTo(-3, -113, 'W3 detour north (-3,-113)'),
    () => d.walkTo(5, -113, 'W3 detour north (5,-113)'),
    () => d.walkTo(5, -115, 'W3 flag island east edge (5,-115)'),
    async () => {
      await d.waitCrabClear(3, 5, -117, 2.5, 30, 5, -115);
      return d.walkTo(5, -119, 'W3 cross flag line at x=5');
    },
  );
  if (collect24) legs.push(() => d.walkTo(3.5, -119, 'W3 flag island fish (3.5,-119)'));
  legs.push(
    () => d.walkTo(5, -119, 'W3 return to east edge'),
    async () => {
      await d.waitCrabClear(3, 5, -117, 2.5, 30, 5, -119);
      return d.walkTo(5, -115, 'W3 cross back at x=5');
    },
    () => d.walkTo(5, -113, 'W3 detour north back (5,-113)'),
    () => d.walkTo(-3, -113, 'W3 detour north back (-3,-113)'),
    // 20-fish mode: go straight to the flag approach from (-3,-113)
    // (walking via (-3,-115) would collect fish 21 and spoil the
    // exact-20 count). 24-fish mode: (-3,-115) is fish 23.
    async () => {
      if (!collect24) {
        const r = await d.walkTo(-1.5, -115, 'W3 flag approach (-1.5,-115) direct');
        const s = await d.state();
        if (s.state === 'won') return { ok: true, leg: 'W3 flag approach (-1.5,-115) direct', note: 'WON with ' + s.fish + '/24 fish' };
        return r;
      }
      return d.walkTo(-3, -115, 'W3 return to flag approach');
    },
    async () => {
      if (!collect24) return { ok: true, leg: 'W3 flag approach (already won)', note: 'skipped in 20-fish mode' };
      const r = await d.walkTo(-1.5, -115, 'W3 flag approach (-1.5,-115)');
      const s = await d.state();
      if (s.state === 'won') return { ok: true, leg: 'W3 flag approach (-1.5,-115)', note: 'WON with ' + s.fish + '/24 fish' };
      return r;
    },
  );
  for (const leg of legs) {
    const r = await leg();
    const s = await d.state();
    if (!r.ok) {
      return { ok: false, won: false, fish: s.fish, hearts: s.hearts, time: fmt(s.time), state: s.state, fail: 'leg failed: ' + r.leg + ' — ' + r.note, micro: out.micro };
    }
    if (s.state === 'won') {
      return { ok: true, won: true, fish: s.fish, hearts: s.hearts, time: fmt(s.time), state: 'won', pos: [fmt(s.x), fmt(s.y), fmt(s.z)], micro: out.micro };
    }
    if (s.state === 'over') {
      return { ok: false, won: false, fish: s.fish, hearts: s.hearts, time: fmt(s.time), state: 'over', fail: 'game over during leg: ' + r.leg, micro: out.micro };
    }
  }
  const s = await d.state();
  return { ok: s.state === 'won', won: s.state === 'won', fish: s.fish, hearts: s.hearts, time: fmt(s.time), state: s.state, fail: s.state === 'won' ? undefined : 'route finished without winning', micro: out.micro };
}

/* ---------------- Mode helpers ---------------- */
async function clickButton(cdp, id) {
  const b = await cdp.eval(`(() => { const el = document.getElementById('${id}');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, disabled: el.disabled,
      visible: r.bottom <= innerHeight && r.top >= 0, text: el.textContent.slice(0, 60) }; })()`);
  if (!b) return { ok: false, note: 'button ' + id + ' not found' };
  if (b.disabled) return { ok: false, note: 'button ' + id + ' disabled', btn: b };
  await cdp.click(b.x, b.y);
  await sleep(800);
  return { ok: true, btn: b };
}
async function clickStart(cdp) {
  return clickButton(cdp, 'startBtn');
}
async function gameTimeRate(cdp, ms) {
  const t0 = await cdp.eval('window.__game.G.time');
  const w0 = Date.now();
  await sleep(ms);
  const t1 = await cdp.eval('window.__game.G.time');
  return +(((t1 - t0) / ((Date.now() - w0) / 1000)).toFixed(3));
}

// World-2 legs from a World 2 start (CP1 spawn), port of System 1 w2Legs.
async function world2Legs(d) {
  const legs = [
    () => d.jumpTo({ x: 0, z: -35.2 }, { x: 0, z: -42 }, 'single', 'W2 start jump to (0,-42)'),
    async () => {
      const ok = await d.waitFor(async (s) => Math.abs(s.mp1x) < 0.8, 30000, 0, -42);
      if (!ok.ok) return { ok: false, leg: 'MP1 entry wait' };
      return d.jumpTo({ x: 0, z: -43.0 }, async () => ({ x: (await d.state()).mp1x, z: -51 }), 'single', 'MP1 entry');
    },
    () => d.rideFish('MP1 fish (0,-51) ride', 0, -51),
    () => d.mpExit(6, [-3.4, -2.2], (m) => ({ x: Math.max(-6, Math.min(-2, m.x)), z: -58.0 }), 'MP1 exit'),
    async () => {
      await d.waitCrabCond(1, (p) => p[1] < -61.2, 30, -2.5, -58.2);
      const a = await d.walkTo(-3.2, -58.2, 'W2 lane start west', 150, { arrive: 0.15, deadband: 0.05 });
      if (!a.ok) return a;
      await d.settle();
      const b = await d.walkTo(-2.9, -62.2, 'W2 south in golden lane x=-2.9', 150, { deadband: 0.05 });
      if (!b.ok) return b;
      return d.walkTo(-2, -62, 'W2 fish (-2,-62)');
    },
    async () => {
      await d.waitCrabCond(1, (p, vx, vz) => p[1] > -59.3 && vz > 0, 30, -2, -62);
      const a = await d.walkTo(-5.5, -62.2, 'W2 cross crab line at south edge');
      if (!a.ok) return a;
      const b = await d.walkTo(-5.5, -60, 'W2 west edge north');
      if (!b.ok) return b;
      await d.waitCrabCond(1, (p) => p[1] > -58.75, 30, -5.5, -60);
      const c = await d.walkTo(-4, -60, 'W2 fish (-4,-60) dart in');
      if (!c.ok) return c;
      return d.walkTo(-5.5, -60, 'W2 dart back west');
    },
    () => d.walkTo(-5.5, -60, 'W2 retreat west from crab home'),
    () => d.walkTo(-5.5, -58.0, 'W2 west edge north 2'),
    async () => {
      await d.waitCrabCond(1, (p) => p[1] < -61.2, 30, -5.5, -58.0);
      return { ok: true, leg: 'W2 wait crab south for ledge stage', note: 'clear' };
    },
    () => d.jumpTo({ x: -2, z: -58.8 }, { x: 0, z: -55 }, 'double', 'W2 ledge'),
    () => d.walkTo(-2.5, -58.5, 'W2 ledge return east side', 150, { noAutoJump: true }),
    async () => {
      await d.waitCrabCond(1, (p) => p[1] < -61.2, 30, -2.5, -58.5);
      const a = await d.walkTo(-3.2, -58.5, 'W2 lane start west to (4,-67)', 150, { arrive: 0.15, deadband: 0.05 });
      if (!a.ok) return a;
      await d.settle();
      return d.walkTo(-2.9, -62.2, 'W2 south in golden lane to (4,-67) stage', 150, { deadband: 0.05 });
    },
    () => d.jumpTo({ x: -1.8, z: -61.4 }, { x: 2.5, z: -65.5 }, 'single', 'W2 jump (4,-67)'),
    () => d.walkTo(4, -67, 'W2 fish (4,-67)'),
    () => d.walkTo(-2.5, -74, 'W2 fish (-2.5,-74)'),
    async () => {
      await d.waitCrabCond(2, (p, vx) => p[0] > 0.5 && vx > 0, 30, -2.5, -74);
      return d.walkTo(-2.5, -77, 'W2 cross crab2 line south');
    },
    () => d.walkTo(3, -77, 'W2 fish (3,-77)'),
    () => d.jumpTo({ x: 0, z: -78.2 }, { x: 0, z: -85 }, 'single', 'W3 jump (0,-85)'),
    () => d.jumpTo({ x: -2.0, z: -85 }, { x: -12, z: -85 }, 'dash', 'W3 dash spur'),
    () => d.jumpTo({ x: -10.5, z: -85 }, { x: 0, z: -85 }, 'dash', 'W3 dash back'),
    async () => {
      const ok = await d.waitFor(async (s) => Math.abs(s.mp2x) < 0.8, 30000, 0, -85);
      if (!ok.ok) return { ok: false, leg: 'MP2 entry wait' };
      return d.jumpTo({ x: 0, z: -86.4 }, async () => ({ x: (await d.state()).mp2x, z: -93 }), 'single', 'MP2 entry');
    },
    () => d.rideFish('MP2 fish (0,-93) ride', 0, -93),
    () => d.mpExit(11, [-3.8, -2.6], (m) => ({ x: Math.max(-5.5, Math.min(-1.5, m.x)), z: -99.0 }), 'MP2 exit'),
    () => d.walkTo(-3.5, -101, 'W3 fish (-3.5,-101)'),
    () => d.jumpTo({ x: -1.2, z: -102.4 }, { x: 2, z: -106.5 }, 'single', 'W3 jump (3,-108)'),
    () => d.walkTo(3, -108, 'W3 fish (3,-108)'),
    () => d.walkTo(-2, -113, 'W3 fish (-2,-113)'),
    () => d.walkTo(-3, -115, 'W3 fish (-3,-115)'),
    () => d.walkTo(-3, -113, 'W3 detour north (-3,-113)'),
    () => d.walkTo(5, -113, 'W3 detour north (5,-113)'),
    () => d.walkTo(5, -115, 'W3 east edge (5,-115)'),
    async () => {
      await d.waitCrabClear(3, 5, -117, 2.5, 30, 5, -115);
      return d.walkTo(5, -119, 'W3 cross flag line at x=5');
    },
    () => d.walkTo(3.5, -119, 'W3 fish (3.5,-119)'),
    () => d.walkTo(5, -119, 'W3 return to east edge'),
    async () => {
      await d.waitCrabClear(3, 5, -117, 2.5, 30, 5, -119);
      return d.walkTo(5, -115, 'W3 cross back at x=5');
    },
    () => d.walkTo(5, -113, 'W3 detour north back (5,-113)'),
    () => d.walkTo(-3, -113, 'W3 detour north back (-3,-113)'),
    () => d.walkTo(-3, -115, 'W3 return to flag approach'),
    async () => {
      await d.walkTo(-1.5, -115, 'flag approach (-1.5,-115)');
      const s = await d.state();
      const warned = s.flagWarned > 0;
      await d.walkTo(-1.5, -113.5, 'flag approach: retreat north');
      await sleep(2000);
      const s2 = await d.state();
      return { ok: true, leg: 'flag approach check', note: 'warned=' + warned + ' state=' + s2.state + ' fish=' + s2.fish, _warned: warned };
    },
  ];
  for (const leg of legs) {
    const r = await leg();
    const s = await d.state();
    if (!r.ok) return { ok: false, fail: 'leg failed: ' + r.leg + ' — ' + r.note, final: s };
    if (s.state === 'won') return { ok: false, fail: 'UNEXPECTED WIN during world run (leg ' + r.leg + ')', final: s };
    if (s.state === 'over') return { ok: false, fail: 'game over during leg: ' + r.leg, final: s };
  }
  return { ok: true, final: await d.state() };
}

// World-3 legs from a World 3 start (CP2 spawn), port of System 1 w3Legs.
async function world3Legs(d) {
  const legs = [
    () => d.jumpTo({ x: 0, z: -78.2 }, { x: 0, z: -85 }, 'single', 'W3 jump (0,-85)'),
    () => d.jumpTo({ x: -2.0, z: -85 }, { x: -12, z: -85 }, 'dash', 'W3 dash spur'),
    () => d.jumpTo({ x: -10.5, z: -85 }, { x: 0, z: -85 }, 'dash', 'W3 dash back'),
    async () => {
      const ok = await d.waitFor(async (s) => Math.abs(s.mp2x) < 0.8, 30000, 0, -85);
      if (!ok.ok) return { ok: false, leg: 'MP2 entry wait' };
      return d.jumpTo({ x: 0, z: -86.4 }, async () => ({ x: (await d.state()).mp2x, z: -93 }), 'single', 'MP2 entry');
    },
    () => d.rideFish('MP2 fish (0,-93) ride', 0, -93),
    () => d.mpExit(11, [-3.8, -2.6], (m) => ({ x: Math.max(-5.5, Math.min(-1.5, m.x)), z: -99.0 }), 'MP2 exit'),
    () => d.walkTo(-3.5, -101, 'W3 fish (-3.5,-101)'),
    () => d.jumpTo({ x: -1.2, z: -102.4 }, { x: 2, z: -106.5 }, 'single', 'W3 jump (3,-108)'),
    () => d.walkTo(3, -108, 'W3 fish (3,-108)'),
    () => d.walkTo(-2, -113, 'W3 fish (-2,-113)'),
    () => d.walkTo(-3, -115, 'W3 fish (-3,-115)'),
    () => d.walkTo(-3, -113, 'W3 detour north (-3,-113)'),
    () => d.walkTo(5, -113, 'W3 detour north (5,-113)'),
    () => d.walkTo(5, -115, 'W3 east edge (5,-115)'),
    async () => {
      await d.waitCrabClear(3, 5, -117, 2.5, 30, 5, -115);
      return d.walkTo(5, -119, 'W3 cross flag line at x=5');
    },
    () => d.walkTo(3.5, -119, 'W3 fish (3.5,-119)'),
    () => d.walkTo(5, -119, 'W3 return to east edge'),
    async () => {
      await d.waitCrabClear(3, 5, -117, 2.5, 30, 5, -119);
      return d.walkTo(5, -115, 'W3 cross back at x=5');
    },
    () => d.walkTo(5, -113, 'W3 detour north back (5,-113)'),
    () => d.walkTo(-3, -113, 'W3 detour north back (-3,-113)'),
    () => d.walkTo(-3, -115, 'W3 return to flag approach'),
    async () => {
      await d.walkTo(-1.5, -115, 'flag approach (-1.5,-115)');
      const s = await d.state();
      const warned = s.flagWarned > 0;
      await d.walkTo(-1.5, -113.5, 'flag approach: retreat north');
      await sleep(2000);
      const s2 = await d.state();
      return { ok: true, leg: 'flag approach check', note: 'warned=' + warned + ' state=' + s2.state + ' fish=' + s2.fish, _warned: warned };
    },
  ];
  for (const leg of legs) {
    const r = await leg();
    const s = await d.state();
    if (!r.ok) return { ok: false, fail: 'leg failed: ' + r.leg + ' — ' + r.note, final: s };
    if (s.state === 'won') return { ok: false, fail: 'UNEXPECTED WIN during world run (leg ' + r.leg + ')', final: s };
    if (s.state === 'over') return { ok: false, fail: 'game over during leg: ' + r.leg, final: s };
  }
  return { ok: true, final: await d.state() };
}

/* ---------------- Stopped-jump tables (WS-D2) ----------------
 * Per-jump calibrated takeoff points, derived from the platform
 * geometry in index.html (see docs/release/LIVE_DRIVER_D2.md for the
 * derivation). stage = nominal stopped takeoff point; window = the
 * acceptable stopped region (the on-time jump from anywhere in it
 * lands on the target platform with margin); retreat = a safe
 * mid-platform point the coast-in runs up from (guarantees a run-up
 * of ~3 units so the release poll catches the penguin mid-approach
 * instead of already on top of the stage). */
const J = {
  jump95: { stage: { x: 0, z: -3.5 }, land: { x: 0, z: -9.5 }, mode: 'single', name: 'W1 jump to (0,-9.5)',
    window: { x: [-1, 1], z: [-5, -2] }, retreat: { x: 0, z: 2 } },
  jump17: { stage: { x: -1.9, z: -11.0 }, land: { x: -3.5, z: -17 }, mode: 'single', name: 'W1 jump to (-3.5,-17)',
    windowFn: (st) => st.x >= -2.9 && st.x <= -0.7 && st.z >= -11.95 && st.z <= -10.0 && (st.z + 0.414 * st.x <= -11.78),
    window: { x: [-2.9, -0.7], z: [-11.9, -10.0] }, retreat: { x: 0, z: -9.5 } },
  jump24: { stage: { x: -2.0, z: -18.5 }, land: { x: 3.5, z: -24 }, mode: 'single', name: 'W1 jump to (3.5,-24)',
    window: { x: [-2.8, -1.3], z: [-19.3, -17.7] }, retreat: null },
  jump42: { stage: { x: 0, z: -35.2 }, land: { x: 0, z: -42 }, mode: 'single', name: 'W2 jump to (0,-42)',
    window: { x: [-1, 1], z: [-36, -34.5] }, retreat: { x: 0, z: -32.5 } },
  mp1entry: { stage: { x: 0, z: -43.9 }, land: async (s) => ({ x: s.mp1x, z: -51 }), mode: 'single', name: 'MP1 entry',
    window: { x: [-1, 1], z: [-44.4, -43.4] }, retreat: { x: 0, z: -41.0 } },
  ledge: { stage: { x: -2.2, z: -58.3 }, land: { x: 0, z: -55 }, mode: 'double', name: 'W2 double-jump ledge (0,-55)',
    window: { x: [-3.0, -1.6], z: [-59.0, -57.8] }, retreat: { x: -5.0, z: -58.5 } },
  jump67: { stage: { x: -2.2, z: -61.8 }, land: { x: 2.5, z: -65.5 }, mode: 'single', name: 'W2 jump to (4,-67)',
    window: { x: [-2.8, -1.6], z: [-62.4, -61.2] }, retreat: { x: -2.9, z: -59.0 } },
  jump85: { stage: { x: 0, z: -78.5 }, land: { x: 0, z: -85 }, mode: 'single', name: 'W3 jump to (0,-85)',
    window: { x: [-1, 1], z: [-79.3, -77.8] }, retreat: { x: 0, z: -76.5 } },
  dashSpur: { stage: { x: -1.5, z: -85 }, land: { x: -12, z: -85 }, mode: 'dash', name: 'W3 dash spur west (-12,-85)',
    window: { x: [-2.4, -1.0], z: [-86, -84] }, retreat: { x: 2.0, z: -85 } },
  dashBack: { stage: { x: -11.5, z: -85 }, land: { x: 0, z: -85 }, mode: 'dash', name: 'W3 dash back east (0,-85)',
    window: { x: [-12.5, -10.2], z: [-86, -84] }, retreat: { x: -13.8, z: -85 } },
  mp2entry: { stage: { x: 0, z: -86.4 }, land: async (s) => ({ x: s.mp2x, z: -93 }), mode: 'single', name: 'MP2 entry',
    window: { x: [-1, 1], z: [-87.3, -85.5] }, retreat: { x: 0, z: -84.0 } },
  jump108: { stage: { x: -1.5, z: -102.5 }, land: { x: 2, z: -106.5 }, mode: 'single', name: 'W3 jump to (3,-108)',
    window: { x: [-2.5, -1.3], z: [-103.2, -101.8] }, retreat: { x: -3.0, z: -100.0 } },
};
function sj(d, key) {
  const j = J[key];
  return d.stoppedJump(j.stage, j.land, j.mode, j.name, { window: j.window, windowFn: j.windowFn, retreat: j.retreat });
}

// CP-island entry with a stopped jump: walk in via the SE corner, stop
// at the takeoff point, wait for the crab window AT the stage, re-stop
// (the wait steers and drifts the penguin) and fire only if still
// in-window. The spike at (1.2,-24) keeps the window east of x=2.3.
async function cpIslandEntryStopped(d) {
  const s1 = await d.walkTo(3.5, -25.3, 'CP entry: stage via SE corner', 150, { noAutoJump: true });
  if (!s1.ok) return s1;
  const j = { stage: { x: 2.8, z: -25.3 }, land: { x: -2, z: -31 }, mode: 'single', name: 'CP entry jump to (-2,-31)',
    window: { x: [2.5, 4.0], z: [-26.2, -24.3] }, retreat: { x: 4.5, z: -23.0 } };
  return d.stoppedJump(j.stage, j.land, j.mode, j.name, {
    window: j.window, retreat: j.retreat,
    preWait: async () => { await d.waitCrabCond(0, (p, vx) => p[0] < -2.4 && vx < 0, 30, 2.8, -25.3); return true; },
  });
}

/* ---------------- Mode helpers ---------------- */
async function clickButton(cdp, id) {
  const b = await cdp.eval(`(() => { const el = document.getElementById('${id}');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, disabled: el.disabled,
      visible: r.bottom <= innerHeight && r.top >= 0, text: el.textContent.slice(0, 60) }; })()`);
  if (!b) return { ok: false, note: 'button ' + id + ' not found' };
  if (b.disabled) return { ok: false, note: 'button ' + id + ' disabled', btn: b };
  await cdp.click(b.x, b.y);
  await sleep(800);
  return { ok: true, btn: b };
}
async function clickStart(cdp) {
  return clickButton(cdp, 'startBtn');
}
async function applyLowGraphics(cdp) {
  try {
    await cdp.eval(`(() => { const g = window.__game; if (g && g.save && g.save.settings) { g.save.settings.quality = 'low'; g.save.settings.renderScale = 0.5; g.persist(); g.applySettings(); return [g.save.settings.quality, g.save.settings.renderScale]; } return null; })()`);
  } catch (e) { /* best-effort; the run proceeds at default quality */ }
}
// Fresh attempt inside ONE Electron instance: release every key with
// real keyup events, reload the page (resetGame on Start gives a clean
// run: fish 0, hearts 3), re-apply low graphics, click Start.
async function freshAttempt(cdp, d) {
  for (const code of Object.keys(VK)) { try { await cdp.key('keyUp', code, KEYCH[code], VK[code]); } catch (e) {} }
  await d.releaseAll();
  await cdp.eval('location.reload()');
  await sleep(3500);
  await applyLowGraphics(cdp);
  const clicked = await clickStart(cdp);
  await sleep(1000);
  const s = await d.state();
  return { clicked, state: s.state, pos: [fmt(s.x), fmt(s.y), fmt(s.z)], fish: s.fish, hearts: s.hearts };
}
function pageErrors(cdp) {
  return cdp.events.filter((e) =>
    (e.method === 'Runtime.exceptionThrown') ||
    (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') ||
    (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'));
}

/* ---------------- Mode: jump17 — prove the (-3.5,-17) jump ---------------- */
async function runJump17() {
  const out = { mode: 'jump17', display: DISPLAY, port: PORT, releaseLead: RELEASE_LEAD, attempts: [], errors: [] };
  const { child, cdp } = await launchElectron(PROFILE, true);
  try {
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      const att = { attempt, legs: [] };
      const d = makeDriver(cdp, att.legs, 'jump17');
      try {
        att.freshAttempt = await freshAttempt(cdp, d);
        if (att.freshAttempt.state !== 'playing') {
          att.fail = 'start failed: state=' + att.freshAttempt.state;
        } else {
          const wall0 = Date.now();
          const legs = [
            () => d.walkCoast(0, 2, 'W1 recenter (0,2)'),
            () => d.walkTo(0, -4.2, 'W1 spawn fish N (0,-4) fly-by', 150, { flyBy: true, arrive: 2.5 }),
            () => sj(d, 'jump95'),
            () => sj(d, 'jump17'),
          ];
          for (const leg of legs) {
            const r = await leg();
            const s = await d.state();
            if (!r.ok) { att.fail = 'leg failed: ' + r.leg + ' — ' + r.note; break; }
            if (s.state !== 'playing') { att.fail = 'state=' + s.state + ' after leg ' + r.leg; break; }
          }
          att.wallSeconds = +((Date.now() - wall0) / 1000).toFixed(1);
          const s = await d.state();
          att.finalState = { state: s.state, pos: [fmt(s.x), fmt(s.y), fmt(s.z)], fish: s.fish, hearts: s.hearts, time: fmt(s.time) };
          const j17 = att.legs.find((l) => l.leg === J.jump17.name);
          att.jump17 = j17 ? { ok: j17.ok, stoppedPos: j17.stoppedPos, stopSpeed: j17.stopSpeed, stopTries: j17.stopTries, jumpFired: j17.jumpFired, firePos: j17.firePos, fireVy: j17.fireVy, apex: j17.apex, note: j17.note, pos: j17.pos } : null;
          const j95 = att.legs.find((l) => l.leg === J.jump95.name);
          att.jump95 = j95 ? { ok: j95.ok, stoppedPos: j95.stoppedPos, stopTries: j95.stopTries, apex: j95.apex, note: j95.note } : null;
          att.pass = !!(j17 && j17.ok);
          if (!att.pass) await cdp.shot(`proof-live-stopped-jump17-a${attempt}-fail.png`);
          else await cdp.shot(`proof-live-stopped-jump17-a${attempt}-pass.png`);
        }
      } catch (e) {
        att.exception = String(e && e.stack || e);
        att.pass = false;
        try { await cdp.shot(`proof-live-stopped-jump17-a${attempt}-exception.png`); } catch (e2) {}
      }
      att.errors = pageErrors(cdp).map((e) => JSON.stringify(e.params).slice(0, 300));
      out.errors.push(...att.errors.map((e) => 'attempt ' + attempt + ': ' + e));
      out.attempts.push(att);
      console.log(JSON.stringify({ mode: 'jump17', attempt, pass: !!att.pass, fail: att.fail || null, jump17: att.jump17 || null, finalState: att.finalState || null }));
    }
  } finally {
    stopElectron(child);
    await sleep(1000);
  }
  out.pass = out.attempts.filter((a) => a.pass).length >= 3;
  out.jump17Passes = out.attempts.filter((a) => a.pass).length;
  return out;
}

/* ---------------- Mode: chain — W1 legs to CP1 with stopped jumps ---------------- */
async function runChain() {
  const out = { mode: 'chain', display: DISPLAY, port: PORT, releaseLead: RELEASE_LEAD, attempts: [], errors: [] };
  const { child, cdp } = await launchElectron(PROFILE, true);
  try {
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      const att = { attempt, legs: [] };
      const d = makeDriver(cdp, att.legs, 'chain');
      try {
        att.freshAttempt = await freshAttempt(cdp, d);
        if (att.freshAttempt.state !== 'playing') {
          att.fail = 'start failed: state=' + att.freshAttempt.state;
        } else {
          const wall0 = Date.now();
          const legs = [
            () => d.walkTo(-5, 4, 'W1 spawn fish W (-5,4)'),
            () => d.walkTo(5, 0, 'W1 spawn fish E (5,0)'),
            () => d.walkCoast(0, 2, 'W1 recenter (0,2)'),
            () => d.walkTo(0, -4.2, 'W1 spawn fish N (0,-4) fly-by', 150, { flyBy: true, arrive: 2.5 }),
            () => sj(d, 'jump95'),
            () => d.walkTo(0, -9.5, 'W1 fish (0,-9.5) collect'),
            () => sj(d, 'jump17'),
            () => d.walkTo(-3.5, -17, 'W1 fish (-3.5,-17) collect'),
            () => sj(d, 'jump24'),
            () => d.walkTo(3.5, -24, 'W1 fish (3.5,-24) collect'),
            () => cpIslandEntryStopped(d),
            () => d.walkCoast(-2, -34, 'W1 CP south edge (-2,-34)'),
            () => d.walkCoast(2.5, -34, 'W1 CP island fish (2.5,-34)'),
          ];
          for (const leg of legs) {
            const r = await leg();
            const s = await d.state();
            if (!r.ok) { att.fail = 'leg failed: ' + r.leg + ' — ' + r.note; break; }
            if (s.state !== 'playing') { att.fail = 'state=' + s.state + ' after leg ' + r.leg; break; }
          }
          att.wallSeconds = +((Date.now() - wall0) / 1000).toFixed(1);
          const s = await d.state();
          att.finalState = { state: s.state, pos: [fmt(s.x), fmt(s.y), fmt(s.z)], fish: s.fish, hearts: s.hearts, time: fmt(s.time), level: s.level };
          att.pass = !att.fail && s.fish === 8 && s.hearts === 3;
          if (!att.pass) await cdp.shot(`proof-live-stopped-chain-a${attempt}-fail.png`);
          else await cdp.shot(`proof-live-stopped-chain-a${attempt}-pass.png`);
        }
      } catch (e) {
        att.exception = String(e && e.stack || e);
        att.pass = false;
        try { await cdp.shot(`proof-live-stopped-chain-a${attempt}-exception.png`); } catch (e2) {}
      }
      att.errors = pageErrors(cdp).map((e) => JSON.stringify(e.params).slice(0, 300));
      out.errors.push(...att.errors.map((e) => 'attempt ' + attempt + ': ' + e));
      out.attempts.push(att);
      console.log(JSON.stringify({ mode: 'chain', attempt, pass: !!att.pass, fail: att.fail || null, finalState: att.finalState || null }));
    }
  } finally {
    stopElectron(child);
    await sleep(1000);
  }
  out.pass = out.attempts.some((a) => a.pass);
  out.chainPasses = out.attempts.filter((a) => a.pass).length;
  return out;
}

/* ---------------- Mode: route — full 20-fish run with stopped jumps ---------------- */
async function runRouteStopped(d, shotPrefix) {
  const out = { micro: {} };
  const legs = [
    () => d.walkTo(-5, 4, 'W1 spawn fish W (-5,4)'),
    () => d.walkTo(5, 0, 'W1 spawn fish E (5,0)'),
    () => d.walkCoast(0, 2, 'W1 recenter (0,2)'),
    () => d.walkTo(0, -4.2, 'W1 spawn fish N (0,-4) fly-by', 150, { flyBy: true, arrive: 2.5 }),
    async () => { const r = await sj(d, 'jump95'); out.micro.singleJumpApex = r.apex; out.micro.singleJumpTheory = '2.12'; return r; },
    () => d.walkTo(0, -9.5, 'W1 fish (0,-9.5) collect'),
    () => sj(d, 'jump17'),
    () => d.walkTo(-3.5, -17, 'W1 fish (-3.5,-17) collect'),
    () => sj(d, 'jump24'),
    () => d.walkTo(3.5, -24, 'W1 fish (3.5,-24) collect'),
    () => cpIslandEntryStopped(d),
    () => d.walkCoast(-2, -34, 'W1 CP south edge (-2,-34)'),
    () => d.walkCoast(2.5, -34, 'W1 CP island fish (2.5,-34)'),
    () => sj(d, 'jump42'),
    async () => {
      const ok = await d.waitFor(async (s) => Math.abs(s.mp1x) < 0.8, 30000, 0, -42);
      const s = await d.state();
      d.log.push({ leg: 'MP1 entry wait', ok: ok.ok, note: 'mp.x=' + fmt(s.mp1x), pos: [fmt(s.x), fmt(s.y), fmt(s.z)], fish: s.fish, hearts: s.hearts, state: s.state });
      if (!ok.ok) return { ok: false, leg: 'MP1 entry wait' };
      return sj(d, 'mp1entry');
    },
    () => d.rideFish('MP1 fish (0,-51) ride', 0, -51),
    () => d.mpExit(6, [-3.4, -2.2], (m) => ({ x: Math.max(-6, Math.min(-2, m.x)), z: -58.0 }), 'MP1 exit to (-4,-60)'),
    async () => {
      await d.waitCrabCond(1, (p) => p[1] < -61.2, 30, -2.5, -58.2);
      const a = await d.walkTo(-3.2, -58.2, 'W2 lane start west', 150, { arrive: 0.15, deadband: 0.05 });
      if (!a.ok) return a;
      await d.settle();
      const b = await d.walkTo(-2.9, -62.2, 'W2 south in golden lane x=-2.9', 150, { deadband: 0.05 });
      if (!b.ok) return b;
      return d.walkTo(-2, -62, 'W2 fish (-2,-62)');
    },
    async () => {
      await d.waitCrabCond(1, (p, vx, vz) => p[1] > -59.3 && vz > 0, 30, -2, -62);
      const a = await d.walkTo(-5.5, -62.2, 'W2 cross crab line at south edge');
      if (!a.ok) return a;
      const b = await d.walkTo(-5.5, -60, 'W2 west edge north');
      if (!b.ok) return b;
      await d.waitCrabCond(1, (p) => p[1] > -58.75, 30, -5.5, -60);
      const c = await d.walkTo(-4, -60, 'W2 fish (-4,-60) dart in');
      if (!c.ok) return c;
      return d.walkTo(-5.5, -60, 'W2 dart back west');
    },
    () => d.walkTo(-5.5, -60, 'W2 retreat west from crab home'),
    () => d.walkTo(-5.5, -58.0, 'W2 west edge north'),
    async () => {
      await d.waitCrabCond(1, (p) => p[1] < -61.2, 30, -5.5, -58.0);
      return { ok: true, leg: 'W2 wait crab south for ledge stage', note: 'clear' };
    },
    async () => {
      d.resetMaxY();
      const r = await sj(d, 'ledge');
      out.micro.doubleJumpApex = r.apex; out.micro.doubleJumpTheory = '3.99';
      await d.shot(shotPrefix + '-ledge.png');
      return r;
    },
    () => d.walkTo(-2.5, -58.5, 'W2 ledge return east side', 150, { noAutoJump: true }),
    async () => {
      await d.waitCrabCond(1, (p) => p[1] < -61.2, 30, -2.5, -58.5);
      const a = await d.walkTo(-3.2, -58.5, 'W2 lane start west to (4,-67)', 150, { arrive: 0.15, deadband: 0.05 });
      if (!a.ok) return a;
      await d.settle();
      return d.walkTo(-2.9, -62.2, 'W2 south in golden lane to (4,-67) stage', 150, { deadband: 0.05 });
    },
    () => sj(d, 'jump67'),
    () => d.walkTo(4, -67, 'W2 fish (4,-67) on landing platform'),
    () => d.walkTo(-2.5, -74, 'W2 CP island fish (-2.5,-74)'),
    async () => {
      await d.waitCrabCond(2, (p, vx) => p[0] > 0.5 && vx > 0, 30, -2.5, -74);
      return d.walkTo(-2.5, -77, 'W2 cross crab2 line south');
    },
    () => d.walkTo(3, -77, 'W2 CP island fish (3,-77)'),
    () => sj(d, 'jump85'),
    async () => {
      const ok = await d.waitFor(async (s) => Math.abs(s.mp2x) < 0.8, 30000, 0, -85);
      const s = await d.state();
      d.log.push({ leg: 'MP2 entry wait', ok: ok.ok, note: 'mp.x=' + fmt(s.mp2x), pos: [fmt(s.x), fmt(s.y), fmt(s.z)], fish: s.fish, hearts: s.hearts, state: s.state });
      if (!ok.ok) return { ok: false, leg: 'MP2 entry wait' };
      return sj(d, 'mp2entry');
    },
    () => d.rideFish('MP2 fish (0,-93) ride', 0, -93),
    () => d.mpExit(11, [-3.8, -2.6], (m) => ({ x: Math.max(-5.5, Math.min(-1.5, m.x)), z: -99.0 }), 'MP2 exit to (-3.5,-101)'),
    () => d.walkTo(-3.5, -101, 'W3 fish (-3.5,-101) on landing platform'),
    () => sj(d, 'jump108'),
    () => d.walkTo(3, -108, 'W3 fish (3,-108) on landing platform'),
    () => d.walkTo(-2, -113, 'W3 flag island fish (-2,-113)'),
    () => d.walkTo(-3, -113, 'W3 detour north (-3,-113)'),
    () => d.walkTo(5, -113, 'W3 detour north (5,-113)'),
    () => d.walkTo(5, -115, 'W3 flag island east edge (5,-115)'),
    async () => {
      await d.waitCrabClear(3, 5, -117, 2.5, 30, 5, -115);
      return d.walkTo(5, -119, 'W3 cross flag line at x=5');
    },
    () => d.walkTo(5, -119, 'W3 return to east edge'),
    async () => {
      await d.waitCrabClear(3, 5, -117, 2.5, 30, 5, -119);
      return d.walkTo(5, -115, 'W3 cross back at x=5');
    },
    () => d.walkTo(5, -113, 'W3 detour north back (5,-113)'),
    () => d.walkTo(-3, -113, 'W3 detour north back (-3,-113)'),
    async () => {
      const r = await d.walkTo(-1.5, -115, 'W3 flag approach (-1.5,-115) direct');
      const s = await d.state();
      if (s.state === 'won') return { ok: true, leg: 'W3 flag approach (-1.5,-115) direct', note: 'WON with ' + s.fish + '/24 fish' };
      return r;
    },
  ];
  for (const leg of legs) {
    const r = await leg();
    const s = await d.state();
    if (!r.ok) {
      return { ok: false, won: false, fish: s.fish, hearts: s.hearts, time: fmt(s.time), state: s.state, fail: 'leg failed: ' + r.leg + ' — ' + r.note, micro: out.micro };
    }
    if (s.state === 'won') {
      return { ok: true, won: true, fish: s.fish, hearts: s.hearts, time: fmt(s.time), state: 'won', pos: [fmt(s.x), fmt(s.y), fmt(s.z)], micro: out.micro };
    }
    if (s.state === 'over') {
      return { ok: false, won: false, fish: s.fish, hearts: s.hearts, time: fmt(s.time), state: 'over', fail: 'game over during leg: ' + r.leg, micro: out.micro };
    }
  }
  const s = await d.state();
  return { ok: s.state === 'won', won: s.state === 'won', fish: s.fish, hearts: s.hearts, time: fmt(s.time), state: s.state, fail: s.state === 'won' ? undefined : 'route finished without winning', micro: out.micro };
}

async function runRouteMode() {
  const out = { mode: 'route', display: DISPLAY, port: PORT, releaseLead: RELEASE_LEAD, attempts: [], errors: [] };
  const { child, cdp } = await launchElectron(PROFILE, true);
  try {
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      const att = { attempt, legs: [] };
      const d = makeDriver(cdp, att.legs, 'route');
      try {
        att.freshAttempt = await freshAttempt(cdp, d);
        if (att.freshAttempt.state !== 'playing') {
          att.fail = 'start failed: state=' + att.freshAttempt.state;
        } else {
          const wall0 = Date.now();
          const res = await runRouteStopped(d, `proof-live-stopped-route-a${attempt}`);
          att.wallSeconds = +((Date.now() - wall0) / 1000).toFixed(1);
          att.gameTimeRate = res.time ? +(res.time / att.wallSeconds).toFixed(3) : null;
          att.result = res;
          att.micro = res.micro;
          const s = await d.state();
          att.finalState = { state: s.state, pos: [fmt(s.x), fmt(s.y), fmt(s.z)], fish: s.fish, hearts: s.hearts, time: fmt(s.time) };
          if (res.won) {
            await sleep(1500);
            await cdp.shot(`proof-live-stopped-route-a${attempt}-win.png`);
            att.winScreenText = await cdp.eval(`(() => { const el = document.getElementById('winScreen'); return el ? el.innerText.slice(0, 1200) : null; })()`);
            att.save = await d.save();
            att.hud = await d.hud();
          } else {
            await cdp.shot(`proof-live-stopped-route-a${attempt}-fail.png`);
          }
          att.errors = pageErrors(cdp).map((e) => JSON.stringify(e.params).slice(0, 300));
          att.pass = !!(res.won && att.errors.length === 0);
        }
      } catch (e) {
        att.exception = String(e && e.stack || e);
        att.pass = false;
        try { await cdp.shot(`proof-live-stopped-route-a${attempt}-exception.png`); } catch (e2) {}
      }
      if (!att.errors) att.errors = pageErrors(cdp).map((e) => JSON.stringify(e.params).slice(0, 300));
      out.errors.push(...att.errors.map((e) => 'attempt ' + attempt + ': ' + e));
      out.attempts.push(att);
      console.log(JSON.stringify({ mode: 'route', attempt, pass: !!att.pass, won: !!(att.result && att.result.won), fail: (att.result && att.result.fail) || att.fail || null, fish: att.finalState && att.finalState.fish }));
    }
  } finally {
    stopElectron(child);
    await sleep(1000);
  }
  out.pass = out.attempts.some((a) => a.pass);
  out.won = out.attempts.some((a) => a.result && a.result.won);
  return out;
}

(async () => {
  startXvfb();
  await sleep(1000);
  let out;
  try {
    if (MODE === 'jump17') out = await runJump17();
    else if (MODE === 'chain') out = await runChain();
    else if (MODE === 'route') out = await runRouteMode();
    else throw new Error('unknown mode: ' + MODE + ' (jump17|chain|route)');
  } catch (e) {
    out = { mode: MODE, exception: String(e && e.stack || e), pass: false };
  } finally {
    stopXvfb();
  }
  out.generatedAt = new Date().toISOString();
  fs.writeFileSync(path.join(EVIDENCE, `proof-live-stopped-${MODE}.json`), JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ mode: MODE, pass: out.pass, jump17Passes: out.jump17Passes, chainPasses: out.chainPasses, won: out.won, errors: out.errors }, null, 2));
  process.exitCode = out.pass ? 0 : 1;
})().catch((e) => { console.error('LIVE PROOF (STOPPED) FAILED:', e); process.exit(1); });
