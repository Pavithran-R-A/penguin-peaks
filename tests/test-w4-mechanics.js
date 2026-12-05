'use strict';
/* WS-W4 — World 4 mechanics prototype (M4: prototype BEFORE building 4-1).
 *
 * Proves the two signature mechanics in a test arena, using the REAL game
 * (harness vm, real step(), real keyboard input) before any World 4 level
 * is wired in:
 *  (1) slippery crystal: ground friction ~1/4 of normal (3.5/s vs 14/s)
 *      — stopping distance from full run speed is ~4x longer, while the
 *      belly-slide brake (6/s^2) still stops the penguin;
 *  (2) collapsing ice: idle -> cracking 0.8s -> fallen -> respawn 3s, with
 *      a visible crack warning before the fall, the standing player
 *      falling with the platform, and the platform solid again after
 *      respawn; a full-speed crossing of a 4-deep platform fits the
 *      0.8 s window.
 * The arena is the real spawn platform (friction: its `slippery` flag is
 * toggled) plus one synthetic platform pushed into game.platforms for the
 * collapse tests (a 6x4 island at (0,-15), top 0, with a 6x5 landing
 * island at (0,-21) for the crossing test). No level JSON is involved.
 * Usage: node tests/test-w4-mechanics.js (wired into run-all.js as w4mech).
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

const FPS = 60;
let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function fmt(n) { return Math.round(n * 100) / 100; }

/* ---- tiny keyboard driver (steer + jump), same pattern as proof-system1 ---- */
function makeDriver(h) {
  const G = h.game.G;
  const held = new Set();
  function hold(c) { if (!held.has(c)) { h.keyDown(c); held.add(c); } }
  function release(c) { if (held.has(c)) { h.keyUp(c); held.delete(c); } }
  function releaseAll() { [...held].forEach(release); }
  function frame(n) { for (let i = 0; i < (n || 1); i++) h.runFrames(1, 1 / FPS); }
  function steer(tx, tz, db) {
    const d = db === undefined ? 0.25 : db;
    const dx = tx - G.pos.x, dz = tz - G.pos.z;
    if (dz < -d) hold('KeyW'); else release('KeyW');
    if (dz > d) hold('KeyS'); else release('KeyS');
    if (dx < -d) hold('KeyA'); else release('KeyA');
    if (dx > d) hold('KeyD'); else release('KeyD');
    return Math.hypot(dx, dz);
  }
  function settle() { releaseAll(); frame(30); }
  function walkTo(tx, tz, maxSec) {
    // Edge-staged gap crossing (same pattern as proof-system1): when the
    // target sits on a DIFFERENT platform, first walk to the point on
    // the CURRENT platform closest to the target, then jump straight at
    // it — a diagonal jump from a corner falls past the far platform.
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const limit = (maxSec || 20) * FPS;
    for (let i = 0; i < limit; i++) {
      if (steer(tx, tz) < 0.45 && G.grounded) { releaseAll(); return true; }
      const cur = h.game.platformAt(G.pos.x, G.pos.z, G.pos.y);
      const tgt = h.game.platformAt(tx, tz, G.pos.y + 3);
      if (cur && tgt && cur !== tgt && G.grounded) {
        const sx = clamp(tx, cur.x - cur.w / 2 + 0.4, cur.x + cur.w / 2 - 0.4);
        const sz = clamp(tz, cur.z - cur.d / 2 + 0.4, cur.z + cur.d / 2 - 0.4);
        if (Math.hypot(sx - G.pos.x, sz - G.pos.z) < 0.6) {
          steer(tx, tz); frame(4); pressSpace(24);
        } else steer(sx, sz);
      }
      frame(1);
      if (G.state !== 'playing') return false;
    }
    releaseAll();
    return Math.hypot(tx - G.pos.x, tz - G.pos.z) < 0.9 && G.grounded;
  }
  function pressSpace(frames) { hold('Space'); frame(frames || 24); release('Space'); }
  return { G, hold, release, releaseAll, frame, steer, settle, walkTo, pressSpace };
}

function arenaPlatform(h, x, z, w, d, top) {
  // A plain platform object, shaped exactly like addPlatform's return
  // (the physics only reads these fields + mesh.position for the sink).
  const p = {
    mesh: { position: { x: x, y: top - 1.1, z: z } }, tip: null,
    x: x, z: z, w: w, d: d, top: top, baseX: x, baseZ: z, baseTop: top,
    moveAxis: null, moveRange: 0, moveSpeed: 1, phase: 0, dx: 0, dz: 0, dtop: 0,
    slippery: false, collapse: null, crackGroup: null,
  };
  h.game.platforms.push(p);
  return p;
}

console.log('World 4 mechanics prototype (friction + collapsing ice)');

check('collapse constants: crack 0.8 s, respawn 3.0 s (GDD §5, fixed)', () => {
  const h = loadGame();
  assert.equal(h.game.CRACK_TIME, 0.8);
  assert.equal(h.game.COLLAPSE_RESPAWN, 3.0);
});

/* ---- (1) slippery friction ---- */
function stopDistance(slippery) {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const G = d.G;
  h.game.platforms[0].slippery = slippery; // the 16-wide spawn platform
  h.game.startGame();
  d.frame(10);
  // Stage at the west end, then run east at full speed.
  assert.ok(d.walkTo(-6, 2, 20), 'could not stage at (-6,2)');
  d.settle();
  d.hold('KeyD');
  let x0 = null, v0 = null;
  for (let i = 0; i < 5 * FPS; i++) {
    d.frame(1);
    if (G.pos.x >= -1) { x0 = G.pos.x; v0 = Math.hypot(G.vel.x, G.vel.z); break; }
  }
  assert.ok(x0 !== null, 'never reached the release point');
  assert.ok(v0 > 6.5, 'not at full run speed at release (v=' + fmt(v0) + ')');
  d.release('KeyD');
  // Coast to a stop (speed < 0.5) — or 3 s, whichever comes first.
  let x1 = G.pos.x;
  for (let i = 0; i < 3 * FPS; i++) {
    d.frame(1);
    x1 = G.pos.x;
    if (Math.hypot(G.vel.x, G.vel.z) < 0.5) break;
    if (G.pos.y < -9) break; // fell off the edge: still a (bad) stop
  }
  d.releaseAll();
  return { dist: fmt(x1 - x0), fell: G.pos.y < -9, speedAtRelease: fmt(v0) };
}

check('slippery friction: stopping distance ~4x normal from full run speed', () => {
  const ice = stopDistance(false);
  const slip = stopDistance(true);
  console.log('    normal stop: ' + ice.dist + 'u (v=' + ice.speedAtRelease + ')' +
    ' | slippery stop: ' + slip.dist + 'u (v=' + slip.speedAtRelease + ')');
  assert.ok(!ice.fell && !slip.fell, 'penguin fell off the spawn platform during the stop test');
  assert.ok(ice.dist < 1.0, 'normal ice stops too slowly (' + ice.dist + 'u, expected < 1.0)');
  assert.ok(slip.dist > 1.4, 'slippery surface stops too fast (' + slip.dist + 'u, expected > 1.4)');
  assert.ok(slip.dist > ice.dist * 2.5,
    'slippery stop (' + slip.dist + 'u) is not ~4x the normal stop (' + ice.dist + 'u)');
});

check('slide brake still works on slippery ice (the only reliable brake)', () => {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const G = d.G;
  h.game.platforms[0].slippery = true;
  h.game.startGame();
  d.frame(10);
  assert.ok(d.walkTo(-6, 2, 20), 'could not stage at (-6,2)');
  d.hold('KeyD');
  d.frame(45); // build run speed eastward
  assert.ok(Math.hypot(G.vel.x, G.vel.z) > 6.5, 'not at run speed before the slide');
  d.hold('KeyX'); // drop onto the belly
  let slid = false;
  for (let i = 0; i < 120; i++) { d.frame(1); if (G.sliding) { slid = true; break; } }
  assert.ok(slid, 'belly slide never engaged on slippery ice');
  d.frame(10); // let the slide accelerate toward 11 u/s
  const slideSpeed = Math.hypot(G.vel.x, G.vel.z);
  assert.ok(slideSpeed > 7.2, 'slide did not exceed run speed (' + fmt(slideSpeed) + ')');
  // Brake: push WEST, back against the eastward slide, X still held.
  d.release('KeyD');
  d.hold('KeyA');
  let braked = false;
  for (let i = 0; i < 120; i++) {
    d.frame(1);
    if (Math.hypot(G.vel.x, G.vel.z) < slideSpeed * 0.5) { braked = true; break; }
    if (G.pos.x < -6.5) break; // edge safety
  }
  d.releaseAll();
  assert.ok(braked, 'slide brake did not slow the penguin on slippery ice (still ' +
    fmt(Math.hypot(G.vel.x, G.vel.z)) + ' of ' + fmt(slideSpeed) + ')');
});

/* ---- (2) collapsing ice ---- */
function collapseArena(h) {
  // 6x4 collapsing island at (0,-15) + 6x5 landing island at (0,-21),
  // both top 0, 1u / 1.5u gaps from the W1 platform #1 (0,-9.5).
  const bridge = arenaPlatform(h, 0, -15, 6, 4, 0);
  const far = arenaPlatform(h, 0, -21, 6, 5, 0);
  h.game.markCollapsing(bridge);
  return { bridge: bridge, far: far };
}

check('collapsing lifecycle: crack warning -> fall -> player falls with it -> respawn 3 s -> solid again', () => {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const G = d.G;
  const a = collapseArena(h);
  h.game.startGame();
  d.frame(10);
  // Walk north to the bridge: stage on W1 platform #1, jump the 1u gap.
  assert.ok(d.walkTo(0, -11.5, 20), 'could not stage at (0,-11.5)');
  d.steer(0, -15); d.frame(4); d.pressSpace(24);
  let landed = false;
  for (let i = 0; i < 5 * FPS; i++) {
    d.steer(0, -15);
    if (G.grounded && G.groundPlat === a.bridge) { landed = true; break; }
    d.frame(1);
  }
  d.releaseAll();
  assert.ok(landed, 'never landed on the collapsing bridge');
  assert.equal(a.bridge.collapse.state, 'cracking',
    'standing on the bridge did not start cracking (state=' + a.bridge.collapse.state + ')');
  assert.ok(a.bridge.crackGroup && a.bridge.crackGroup.visible,
    'crack warning decals not visible during cracking');
  // Wait for the fall (0.8 s from the landing) — the penguin must fall too.
  let fallen = false;
  for (let i = 0; i < 2 * FPS; i++) {
    d.frame(1);
    if (a.bridge.collapse.state === 'fallen') { fallen = true; break; }
  }
  assert.ok(fallen, 'bridge never fell (state=' + a.bridge.collapse.state + ')');
  assert.equal(h.game.platformAt(0, -15, 0), null, 'fallen bridge still reports as solid');
  assert.ok(!a.bridge.crackGroup.visible, 'crack decals still visible after the fall');
  // The standing player falls with the platform: y drops, then a heart
  // is lost and the penguin respawns at the spawn point.
  let heartLost = false;
  for (let i = 0; i < 3 * FPS; i++) {
    d.frame(1);
    if (G.hearts === 2) { heartLost = true; break; }
  }
  assert.ok(heartLost, 'player standing on the bridge did not fall with it (hearts=' + G.hearts + ', y=' + fmt(G.pos.y) + ')');
  assert.ok(Math.abs(G.pos.x) < 0.1 && Math.abs(G.pos.z - 2) < 0.1, 'did not respawn at the spawn point');
  // Respawn: 3 s after the fall the bridge is solid again.
  let respawned = false;
  for (let i = 0; i < 4 * FPS; i++) {
    d.frame(1);
    if (a.bridge.collapse.state === 'idle') { respawned = true; break; }
  }
  assert.ok(respawned, 'bridge never respawned (state=' + a.bridge.collapse.state + ')');
  assert.equal(h.game.platformAt(0, -15, 0), a.bridge, 'respawned bridge is not solid again');
  // Walk back and stand on it: it grounds the penguin again.
  assert.ok(d.walkTo(0, -11.5, 20), 'could not re-stage at (0,-11.5)');
  d.steer(0, -15); d.frame(4); d.pressSpace(24);
  let relanded = false;
  for (let i = 0; i < 5 * FPS; i++) {
    d.steer(0, -15);
    if (G.grounded && G.groundPlat === a.bridge) { relanded = true; break; }
    d.frame(1);
  }
  d.releaseAll();
  assert.ok(relanded, 'could not re-land on the respawned bridge');
});

check('collapsing crossing: a full-speed run across a 4-deep bridge fits the 0.8 s window', () => {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const G = d.G;
  const a = collapseArena(h);
  h.game.startGame();
  d.frame(10);
  // Run north without stopping: stage at the north edge of W1 platform
  // #1, SHORT-hop onto the bridge (a full jump from a running start
  // travels ~5u and overshoots the 4-deep bridge entirely — that is the
  // overshoot failure mode the M4 breakdown warns about), keep holding
  // W, then jump the far gap the moment the north edge nears.
  assert.ok(d.walkTo(0, -11.5, 20), 'could not stage at (0,-11.5)');
  d.hold('KeyW');
  d.frame(4);
  d.pressSpace(6); // early Space release cuts vy (x0.55) -> short hop
  let crossed = false;
  for (let i = 0; i < 6 * FPS; i++) {
    d.frame(1);
    // Jump the far gap as soon as the bridge's north edge is underfoot.
    if (G.grounded && G.groundPlat === a.bridge && G.pos.z < -16.2) d.pressSpace(24);
    if (G.grounded && G.groundPlat === a.far) { crossed = true; break; }
    if (G.hearts < 3) break;
  }
  d.releaseAll();
  assert.ok(crossed, 'did not cross the collapsing bridge (pos=' + fmt(G.pos.x) + ',' + fmt(G.pos.y) + ',' + fmt(G.pos.z) + ' hearts=' + G.hearts + ')');
  assert.equal(G.hearts, 3, 'crossing cost a heart — the 0.8 s window is too tight');
});

check('collapsing timer freezes while paused (a pause must not kill the player)', () => {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const G = d.G;
  const a = collapseArena(h);
  h.game.startGame();
  d.frame(10);
  assert.ok(d.walkTo(0, -11.5, 20), 'could not stage at (0,-11.5)');
  d.steer(0, -15); d.frame(4); d.pressSpace(24);
  let landed = false;
  for (let i = 0; i < 5 * FPS; i++) {
    d.steer(0, -15);
    if (G.grounded && G.groundPlat === a.bridge) { landed = true; break; }
    d.frame(1);
  }
  assert.ok(landed, 'never landed on the bridge');
  assert.equal(a.bridge.collapse.state, 'cracking', 'bridge not cracking on landing');
  const tAtPause = a.bridge.collapse.t;
  h.keyDown('KeyP'); // real pause binding (pauseGame is not exposed)
  assert.equal(G.state, 'paused');
  d.frame(120); // 2 s of paused frames
  assert.equal(a.bridge.collapse.state, 'cracking', 'collapse advanced while paused');
  assert.ok(Math.abs(a.bridge.collapse.t - tAtPause) < 0.001, 'crack timer moved while paused');
  h.keyDown('KeyP'); // resume via the same binding
  assert.equal(G.state, 'playing');
  let fallen = false;
  for (let i = 0; i < 2 * FPS; i++) {
    d.frame(1);
    if (a.bridge.collapse.state === 'fallen') { fallen = true; break; }
  }
  assert.ok(fallen, 'bridge did not fall after resume');
  d.releaseAll();
});

console.log(failures === 0
  ? '\nWorld 4 mechanics prototype: ALL CHECKS PASSED'
  : '\nWorld 4 mechanics prototype: ' + failures + ' CHECK(S) FAILED');
process.exitCode = failures ? 1 : 0;
