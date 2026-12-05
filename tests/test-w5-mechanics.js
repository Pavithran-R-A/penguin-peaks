'use strict';
/* WS-W5 — World 5 mechanics prototype (M4: prototype BEFORE building 5-1).
 *
 * Proves the signature mechanic in a test arena, using the REAL game
 * (harness vm, real step(), real keyboard input) before any World 5
 * level is wired in:
 *  (1) wind force property: a single step from rest adds exactly
 *      strength * dt along the direction (0=+x, 90=-z, 180=-x,
 *      270=+z), and zero in a shelter; an updraft adds (strength-26)
 *      * dt to vy (lift fights gravity) and never lets vy run away.
 *      Steady drift: strength/14 u/s in the air, strength/36 u/s
 *      grounded (the input accel and ground friction compound), so a
 *      strength-28 gust drifts a standing penguin ~0.8 u/s — enough
 *      to matter, never enough to overpower a player bracing against
 *      it (run speed 7.2).
 *  (2) gust timing: the same northward jump travels further with a
 *      tailwind gust than in a lull, and less far into a headwind
 *      gust — timing matters, and the lull jump always works;
 *  (3) telegraphs: windStateAt reports a 0.5 s telegraph window before
 *      each gust, windSignal() exposes the gust vector near the player
 *      (and null in a lull), and the windsock/flag tilt + windmill
 *      spin follow the signal;
 *  (4) pause/focus-loss freeze: a gust neither moves the player nor
 *      advances its own clock while paused (KeyP and window blur),
 *      and the run resumes into the same gust afterwards.
 * The arena is the real spawn platform (a synthetic wind zone covers
 * it) plus synthetic shelter toggling — no level JSON is involved.
 * Direct-state setup (G.pos / G.gameClock writes) is used ONLY for the
 * single-step physics measurements, as in the w4mech arena; the jump
 * and pause checks drive the real keyboard path.
 * Usage: node tests/test-w5-mechanics.js (wired into run-all.js as w5mech).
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
function approx(a, b, tol) { return Math.abs(a - b) <= tol; }

/* ---- tiny keyboard driver (steer + jump), same pattern as proof-system1 ---- */
function makeDriver(h) {
  const G = h.game.G;
  const held = new Set();
  function hold(c) { if (!held.has(c)) { h.keyDown(c); held.add(c); } }
  function release(c) { if (held.has(c)) { h.keyUp(c); held.delete(c); } }
  function releaseAll() { [...held].forEach(release); }
  function frame(n) { for (let i = 0; i < (n || 1); i++) h.runFrames(1, 1 / FPS); }
  function settle() { releaseAll(); frame(30); }
  function steer(tx, tz, db) {
    const d = db === undefined ? 0.25 : db;
    const dx = tx - G.pos.x, dz = tz - G.pos.z;
    if (dz < -d) hold('KeyW'); else release('KeyW');
    if (dz > d) hold('KeyS'); else release('KeyS');
    if (dx < -d) hold('KeyA'); else release('KeyA');
    if (dx > d) hold('KeyD'); else release('KeyD');
    return Math.hypot(dx, dz);
  }
  function walkTo(tx, tz, maxSec) {
    const limit = (maxSec || 20) * FPS;
    for (let i = 0; i < limit; i++) {
      if (steer(tx, tz) < 0.45 && G.grounded) { releaseAll(); return true; }
      frame(1);
      if (G.state !== 'playing') return false;
    }
    releaseAll();
    return Math.hypot(tx - G.pos.x, tz - G.pos.z) < 0.9 && G.grounded;
  }
  function pressSpace(frames) { hold('Space'); frame(frames || 24); release('Space'); }
  return { G, hold, release, releaseAll, frame, steer, settle, walkTo, pressSpace };
}

/* A wind zone covering the whole W1 spawn platform (16x15 at (0,2),
 * top 0). Gust cycle: period 6 s, on for 2 s (lull 4 s). */
function arenaZone(h, direction, strength, type) {
  return h.game.addWindZone({
    type: type || 'wind', x: 0, z: 2, w: 16, d: 15, top: 0,
    direction: direction, strength: strength, period: 6, duration: 2, phase: 0,
  }, 5);
}

console.log('World 5 mechanics prototype (wind gusts + updrafts + shelter + telegraphs)');

check('windStateAt: gust active [0,2), lull [2,6), 0.5 s telegraph before onset', () => {
  const h = loadGame();
  const z = arenaZone(h, 90, 18);
  const st = (t) => h.game.windStateAt(z, t);
  assert.equal(st(0).active, true, 't=0 must be gust');
  assert.equal(st(1.99).active, true, 't=1.99 must be gust');
  assert.equal(st(2).active, false, 't=2 must be lull');
  assert.equal(st(5.4).active, false, 't=5.4 must be lull');
  assert.equal(st(5.4).telegraph, false, 't=5.4 is 0.6 s before onset: no telegraph yet');
  assert.equal(st(5.6).telegraph, true, 't=5.6 is 0.4 s before onset: telegraph');
  assert.equal(st(5.99).telegraph, true, 't=5.99: telegraph');
  assert.ok(approx(st(5.6).timeToGust, 0.4, 0.01), 'timeToGust at 5.6');
  assert.equal(st(0).telegraph, false, 'an active gust is not a telegraph');
  assert.equal(st(6).active, true, 't=6 wraps to the next gust');
  assert.equal(st(8.5).active, false, 't=8.5 is mid-lull of cycle 2');
});

/* ---- (1) wind force property: one step from rest ---- */
[0, 90, 180, 270].forEach((dir) => {
  check('wind force: one step from rest adds strength*dt along direction ' + dir + ' (push magnitude = strength)', () => {
    const h = loadGame({ seed: 12345 });
    const G = h.game.G;
    arenaZone(h, dir, 18);
    h.game.startGame();
    // Airborne, at rest, inside the zone, gust active (gameClock 0).
    G.pos.set(0, 3, 2); G.vel.set(0, 0, 0); G.vy = 0;
    G.gameClock = 0;
    h.runFrames(1, 1 / FPS);
    const r = dir * Math.PI / 180;
    const ex = Math.cos(r) * 18 / FPS, ez = -Math.sin(r) * 18 / FPS;
    assert.ok(approx(G.vel.x, ex, 0.01), 'vel.x=' + fmt(G.vel.x) + ' expected ' + fmt(ex));
    assert.ok(approx(G.vel.z, ez, 0.01), 'vel.z=' + fmt(G.vel.z) + ' expected ' + fmt(ez));
  });
});

check('wind force: zero in a shelter — a sheltered platform feels no gust', () => {
  const h = loadGame({ seed: 12345 });
  const G = h.game.G;
  arenaZone(h, 0, 18); // eastward gust over the whole spawn platform
  h.game.platforms[0].shelter = true; // the 16-wide spawn platform
  h.game.startGame();
  // Stand on the shelter, grounded, no input, gust active.
  G.pos.set(0, 0, 2); G.vel.set(0, 0, 0); G.vy = 0;
  G.gameClock = 0;
  h.runFrames(10, 1 / FPS); // settle onto the platform so groundPlat is set
  assert.ok(G.grounded, 'setup: penguin is not grounded on the shelter');
  assert.equal(G.groundPlat, h.game.platforms[0], 'setup: not standing on the shelter platform');
  const x0 = G.pos.x;
  h.runFrames(100, 1 / FPS); // 1.67 s of gust
  assert.ok(approx(G.pos.x, x0, 0.05), 'sheltered penguin drifted ' + fmt(G.pos.x - x0) + 'u in the gust');
  assert.ok(Math.hypot(G.vel.x, G.vel.z) < 0.05, 'sheltered penguin has velocity ' + fmt(Math.hypot(G.vel.x, G.vel.z)));
  // Control: the same setup WITHOUT shelter drifts east. (Grounded the
  // input accel (22/s^2) and ground friction (14/s^2) compound, so the
  // steady drift is strength/36 ~= 0.5 u/s — ~0.97u over 100 frames.)
  const h2 = loadGame({ seed: 12345 });
  const G2 = h2.game.G;
  arenaZone(h2, 0, 18);
  h2.game.startGame();
  G2.pos.set(0, 0, 2); G2.vel.set(0, 0, 0); G2.vy = 0;
  G2.gameClock = 0;
  h2.runFrames(10, 1 / FPS);
  const x2 = G2.pos.x;
  h2.runFrames(100, 1 / FPS);
  assert.ok(G2.pos.x - x2 > 0.5, 'unsheltered control did not drift (moved ' + fmt(G2.pos.x - x2) + 'u)');
});

check('updraft: one step adds (strength-gravity)*dt to vy; lift builds but vy never runs away', () => {
  const h = loadGame({ seed: 12345 });
  const G = h.game.G;
  arenaZone(h, 0, 34, 'updraft');
  h.game.startGame();
  G.pos.set(0, 2, 2); G.vel.set(0, 0, 0); G.vy = 0;
  G.gameClock = 0;
  h.runFrames(1, 1 / FPS);
  // Net vertical accel is lift 34 minus gravity 26 = +8 u/s^2.
  assert.ok(approx(G.vy, 8 / FPS, 0.01), 'vy after one updraft step=' + fmt(G.vy) + ' expected ' + fmt(8 / FPS));
  // 30 more frames: vy keeps building (still inside the band).
  h.runFrames(30, 1 / FPS);
  assert.ok(G.vy > 3, 'updraft did not build lift (vy=' + fmt(G.vy) + ')');
  assert.ok(G.pos.y > 2.5, 'updraft did not lift the penguin (y=' + fmt(G.pos.y) + ')');
  // The cap: a vy of 20 entering an updraft is clamped, not amplified.
  G.vy = 20; G.pos.set(0, 2, 2); G.gameClock = 0;
  h.runFrames(1, 1 / FPS);
  assert.ok(G.vy <= 12.5, 'updraft let vy run away (vy=' + fmt(G.vy) + ')');
});

/* ---- (2) gust timing: the same jump at lull vs gust onset ---- */
function northJumpDistance(clockAtJump, direction) {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const G = d.G;
  arenaZone(h, direction, 18);
  h.game.startGame();
  d.frame(10);
  assert.ok(d.walkTo(0, 6, 20), 'could not stage at (0,6)');
  d.settle();
  G.gameClock = clockAtJump; // 3.0 = mid-lull, 0 = gust onset
  d.hold('KeyW');
  d.frame(4);
  d.pressSpace(24);
  // Run until the penguin lands again (grounded after having been airborne).
  let wasAir = false, landedZ = null;
  for (let i = 0; i < 5 * FPS; i++) {
    d.frame(1);
    if (!G.grounded) wasAir = true;
    if (wasAir && G.grounded) { landedZ = G.pos.z; break; }
  }
  d.releaseAll();
  assert.ok(landedZ !== null, 'jump never landed (state=' + G.state + ')');
  return landedZ;
}

check('gust timing: a tailwind gust carries the same jump further north than a lull jump', () => {
  const lull = northJumpDistance(3.0, 90);
  const gust = northJumpDistance(0, 90);
  console.log('    lull landing z=' + fmt(lull) + ' | tailwind-gust landing z=' + fmt(gust));
  assert.ok(gust < lull - 0.4, 'tailwind gust did not extend the jump (lull ' + fmt(lull) + ', gust ' + fmt(gust) + ')');
});

check('gust timing: a headwind gust shortens the same jump vs a lull jump', () => {
  const lull = northJumpDistance(3.0, 270);
  const gust = northJumpDistance(0, 270);
  console.log('    lull landing z=' + fmt(lull) + ' | headwind-gust landing z=' + fmt(gust));
  assert.ok(gust > lull + 0.4, 'headwind gust did not shorten the jump (lull ' + fmt(lull) + ', gust ' + fmt(gust) + ')');
});

/* ---- (3) telegraphs: signal + visual tilt + blade spin ---- */
check('telegraph: windSignal() exposes the gust vector in the 0.5 s window, null in a lull', () => {
  const h = loadGame({ seed: 12345 });
  const G = h.game.G;
  arenaZone(h, 90, 18);
  h.game.startGame();
  G.pos.set(0, 0, 2);
  G.gameClock = 3.0; // mid-lull
  assert.strictEqual(h.game.windSignal(), null, 'signal present during a lull');
  G.gameClock = 5.7; // 0.3 s before onset
  const sig = h.game.windSignal();
  assert.ok(sig, 'no signal in the telegraph window');
  assert.ok(approx(sig.dx, 0, 0.01) && approx(sig.dz, -1, 0.01), 'signal direction wrong: ' + JSON.stringify(sig));
  assert.equal(sig.strength, 18, 'signal strength wrong');
  assert.equal(sig.active, false, 'telegraph must not report active');
  G.gameClock = 0.5; // mid-gust
  const sig2 = h.game.windSignal();
  assert.ok(sig2 && sig2.active, 'no active signal during the gust');
  // Far from every zone: no signal even during a gust.
  G.pos.set(0, 0, -100);
  assert.strictEqual(h.game.windSignal(), null, 'signal leaked far from the zone');
});

check('telegraph: windsock droops in a lull and flies in a gust; windmill blades spin faster in a gust', () => {
  const h = loadGame({ seed: 12345 });
  const G = h.game.G;
  arenaZone(h, 90, 28); // strength 28: the tilt factor is 1.0 in a gust
  // Synthetic visuals, shaped like the real decor groups (the ambient
  // section only reads .rotation, so a plain object is a faithful stand-in).
  const sock = { rotation: { x: 0, y: 0, z: 0 } };
  const blade = { rotation: { x: 0, y: 0, z: 0 } };
  h.game.windVisuals.push({ group: sock, kind: 'windsock' });
  h.game.windmillBlades.push(blade);
  h.game.startGame();
  G.pos.set(0, 0, 2);
  G.gameClock = 3.0; // lull: the sock droops
  h.runFrames(10, 1 / FPS);
  const lullDroop = sock.rotation.z;
  assert.ok(lullDroop < -0.4, 'windsock did not droop in the lull (rot.z=' + fmt(lullDroop) + ')');
  const spinLull = blade.rotation.z;
  h.runFrames(30, 1 / FPS);
  const spinLull2 = blade.rotation.z;
  // Gust: the sock flies (near-horizontal) and the blades speed up.
  G.gameClock = 0.5;
  h.runFrames(10, 1 / FPS);
  assert.ok(sock.rotation.z > -0.1, 'windsock did not fly in the gust (rot.z=' + fmt(sock.rotation.z) + ')');
  assert.ok(sock.rotation.z > lullDroop + 0.3, 'windsock did not rise for the gust');
  const spinGust = blade.rotation.z;
  h.runFrames(30, 1 / FPS);
  const spinGust2 = blade.rotation.z;
  const lullRate = spinLull2 - spinLull, gustRate = spinGust2 - spinGust;
  assert.ok(gustRate > lullRate * 2, 'blades did not speed up in the gust (lull ' + fmt(lullRate) + ' vs gust ' + fmt(gustRate) + ' per 30 frames)');
});

/* ---- (4) pause / focus-loss freeze ---- */
check('pause freeze: a gust neither moves the player nor advances while paused (KeyP), and resumes after', () => {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const G = d.G;
  arenaZone(h, 0, 18); // eastward gust
  h.game.startGame();
  d.frame(10);
  // Stand at the east edge of the spawn platform, in the gust.
  assert.ok(d.walkTo(7, 2, 20), 'could not stage at (7,2)');
  d.settle();
  G.gameClock = 0; // gust onset
  h.keyDown('KeyP');
  assert.equal(G.state, 'paused', 'KeyP did not pause');
  const tAtPause = G.gameClock, xAtPause = G.pos.x, yAtPause = G.pos.y;
  d.frame(120); // 2 s of paused frames — a full gust
  assert.ok(approx(G.gameClock, tAtPause, 0.001), 'gameClock advanced while paused');
  assert.ok(approx(G.pos.x, xAtPause, 0.01), 'player moved while paused (x ' + fmt(xAtPause) + ' -> ' + fmt(G.pos.x) + ')');
  assert.ok(approx(G.pos.y, yAtPause, 0.01), 'player fell while paused');
  assert.equal(G.hearts, 3, 'player lost a heart while paused');
  h.keyDown('KeyP');
  assert.equal(G.state, 'playing', 'KeyP did not resume');
  // The same gust is still running: the player now drifts east.
  d.frame(60);
  assert.ok(G.pos.x > xAtPause + 0.5, 'player did not drift after resume (x=' + fmt(G.pos.x) + ')');
  d.releaseAll();
});

check('focus-loss freeze: a window blur pauses the game and the gust clock with it', () => {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const G = d.G;
  arenaZone(h, 0, 18);
  h.game.startGame();
  d.frame(10);
  assert.ok(d.walkTo(7, 2, 20), 'could not stage at (7,2)');
  d.settle();
  G.gameClock = 0;
  h.dispatchWindow('blur', {});
  assert.equal(G.state, 'paused', 'blur did not pause the game');
  const tAtPause = G.gameClock, xAtPause = G.pos.x;
  d.frame(120);
  assert.ok(approx(G.gameClock, tAtPause, 0.001), 'gameClock advanced while focus-lost');
  assert.ok(approx(G.pos.x, xAtPause, 0.01), 'player moved while focus-lost');
  assert.equal(G.hearts, 3, 'player lost a heart while focus-lost');
  d.releaseAll();
});

console.log(failures === 0
  ? '\nWorld 5 mechanics prototype: ALL CHECKS PASSED'
  : '\nWorld 5 mechanics prototype: ' + failures + ' CHECK(S) FAILED');
process.exitCode = failures ? 1 : 0;
