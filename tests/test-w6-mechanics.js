'use strict';
/* WS-W6 — World 6 mechanics prototype (M4: prototype BEFORE building 6-1).
 *
 * Proves the signature mechanic in a test arena, using the REAL game
 * (harness vm, real step(), real keyboard input) before any World 6
 * level is wired in:
 *  (1) rune step order: stepping on rune-2 (order 2) before rune-1
 *      (order 1) lights NOTHING; stepping rune-1 then rune-2 lights
 *      both, in order, and each lights its own lit-path segment;
 *  (2) lit-path solidity: an unlit segment is hidden and NOT solid
 *      (platformAt skips it; a jump over the gap falls through), a
 *      lit segment is visible and solid (the same jump lands on it);
 *  (3) relighting + respawn reset: stepping on a lit rune is a no-op
 *      (no extra chime); a fall/respawn resets every rune and hides
 *      every lit segment, and stepping on the rune lights it again;
 *      resetGame() resets runes the same way;
 *  (4) wisp drift: a wisp patrols inside its envelope (never outside
 *      cx +/- range), floats at top+0.9 with a gentle bob, hurts on
 *      touch like a crab, and never enters a checkpoint island (its
 *      patrol envelope is bounded — the level validator enforces the
 *      checkpoint-island rule on real levels, see test-world6-levels).
 * The arena is the real W1 spawn platform (16x15 at (0,2), top 0)
 * plus two synthetic runes and two synthetic lit-path segments north
 * of it — no level JSON is involved. Direct-state setup (G.pos writes)
 * is used ONLY for the single-step measurements, as in the w5mech
 * arena; the order/solidity/respawn checks drive the real keyboard
 * path.
 * Usage: node tests/test-w6-mechanics.js (wired into run-all.js as w6mech).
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

/* The rune arena: two runes on the W1 spawn platform (top 0) and two
 * lit-path segments north of it (top 0.4, 2.5u gap from the spawn
 * platform's north edge at z=-5.5). Rune-1 (order 1) lights seg-a;
 * rune-2 (order 2) lights seg-b. Spawn is (0,0,2) — 4u from each
 * rune, outside the 1.0 step radius, so nothing lights at spawn. */
function arena(h) {
  const g = h.game;
  const r1 = g.addRune({ type: 'rune', id: 'rune-1', x: -4, z: 2, top: 0, lights: ['seg-a'], order: 1 }, 6);
  const r2 = g.addRune({ type: 'rune', id: 'rune-2', x: 4, z: 2, top: 0, lights: ['seg-b'], order: 2 }, 6);
  const segA = g.addPlatform(-4, -10, 5, 4, 0.4, { seg: 'seg-a', litBy: 'rune-1' });
  const segB = g.addPlatform(4, -10, 5, 4, 0.4, { seg: 'seg-b', litBy: 'rune-2' });
  return { r1, r2, segA, segB };
}

console.log('World 6 mechanics prototype (light runes + lit paths + wisps)');

/* ---- (1) step order ---- */
check('rune order: stepping rune-2 before rune-1 lights nothing (no fail state, no sound)', () => {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const a = arena(h);
  h.game.startGame();
  d.frame(10);
  const tonesBefore = h.game.toneCalls.length;
  assert.ok(d.walkTo(4, 2, 20), 'could not walk onto rune-2');
  d.settle();
  assert.equal(a.r2.lit, false, 'rune-2 lit out of order');
  assert.equal(a.segB.lit, false, 'seg-b lit out of order');
  assert.equal(a.segB.mesh.visible, false, 'seg-b mesh visible out of order');
  assert.equal(h.game.toneCalls.length, tonesBefore, 'a wrong-order step played a sound');
  // The correct order lights both, in order.
  assert.ok(d.walkTo(-4, 2, 20), 'could not walk onto rune-1');
  d.settle();
  assert.equal(a.r1.lit, true, 'rune-1 did not light on step');
  assert.equal(a.segA.lit, true, 'seg-a did not light with rune-1');
  assert.equal(a.segA.mesh.visible, true, 'seg-a mesh not visible after lighting');
  assert.equal(a.r2.lit, false, 'rune-2 lit before being stepped on');
  assert.ok(d.walkTo(4, 2, 20), 'could not walk back onto rune-2');
  d.settle();
  assert.equal(a.r2.lit, true, 'rune-2 did not light after rune-1');
  assert.equal(a.segB.lit, true, 'seg-b did not light with rune-2');
  assert.equal(a.segB.mesh.visible, true, 'seg-b mesh not visible after lighting');
  d.releaseAll();
});

check('PP-62: the order gate is scoped per level — other levels\' runes never gate an arena rune', () => {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  // The wired-in game already holds the 7 World 6 level runes
  // (orders 1/2/3 on three different levels), all unlit.
  const levelRunes = h.game.runes.filter((r) => r.levelId);
  assert.ok(levelRunes.length >= 7, 'expected >= 7 wired-in level runes, got ' + levelRunes.length);
  assert.ok(levelRunes.every((r) => !r.lit), 'a level rune is lit before play');
  const a = arena(h);
  h.game.startGame();
  d.frame(10);
  // The arena's rune-1 (order 1) must light even though the three
  // level rune-1s are unlit — the gate only looks at its own level.
  assert.ok(d.walkTo(-4, 2, 20), 'could not walk onto arena rune-1');
  d.settle();
  assert.equal(a.r1.lit, true, 'arena rune-1 did not light (gated on another level\'s rune-1?)');
  assert.ok(d.walkTo(4, 2, 20), 'could not walk onto arena rune-2');
  d.settle();
  assert.equal(a.r2.lit, true, 'arena rune-2 did not light after arena rune-1');
  d.releaseAll();
});

check('rune order: a rune with no order lights on step, any time', () => {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const g = h.game;
  const r = g.addRune({ type: 'rune', id: 'rune-free', x: 0, z: 5, top: 0, lights: [] }, 6);
  h.game.startGame();
  d.frame(10);
  assert.ok(d.walkTo(0, 5, 20), 'could not walk onto the unordered rune');
  d.settle();
  assert.equal(r.lit, true, 'unordered rune did not light on step');
  d.releaseAll();
});

/* ---- (2) lit-path solidity ---- */
check('lit-path solidity: an unlit segment is not solid — the penguin falls through the gap', () => {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const G = d.G;
  const a = arena(h);
  h.game.startGame();
  d.frame(10);
  // platformAt over the unlit segment returns nothing (not even the
  // segment itself — the spawn platform does not reach z=-10).
  assert.strictEqual(h.game.platformAt(-4, -10, 0.4), null, 'platformAt returned the unlit segment');
  assert.ok(d.walkTo(-4, -5, 20), 'could not stage at the north edge');
  d.settle();
  d.hold('KeyW');
  d.frame(4);
  d.pressSpace(24);
  // Run until the fall triggers a respawn (hearts 3 -> 2) or 5 s pass.
  let respawned = false;
  for (let i = 0; i < 5 * FPS; i++) {
    d.frame(1);
    if (G.hearts < 3) { respawned = true; break; }
    if (G.state !== 'playing') break;
  }
  d.releaseAll();
  assert.ok(respawned, 'the penguin did not fall through the unlit segment (hearts=' + G.hearts + ', pos=' + fmt(G.pos.x) + ',' + fmt(G.pos.y) + ',' + fmt(G.pos.z) + ')');
  assert.equal(a.segA.lit, false, 'seg-a lit without its rune');
  assert.equal(G.hearts, 2, 'expected exactly one heart lost to the fall');
});

check('lit-path solidity: the same jump lands on the segment once its rune is lit', () => {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const G = d.G;
  const a = arena(h);
  h.game.startGame();
  d.frame(10);
  assert.ok(d.walkTo(-4, 2, 20), 'could not walk onto rune-1');
  d.settle();
  assert.equal(a.segA.lit, true, 'setup: seg-a did not light');
  assert.ok(h.game.platformAt(-4, -10, 0.4) === a.segA, 'platformAt did not return the lit segment');
  assert.ok(d.walkTo(-4, -5, 20), 'could not stage at the north edge');
  d.settle();
  d.hold('KeyW');
  d.frame(4);
  d.pressSpace(24);
  let landed = false;
  for (let i = 0; i < 5 * FPS; i++) {
    d.frame(1);
    if (G.grounded && Math.abs(G.pos.y - 0.4) < 0.05 && Math.abs(G.pos.z + 10) < 2.5) { landed = true; break; }
    if (G.hearts < 3) break;
  }
  d.releaseAll();
  assert.ok(landed, 'the penguin did not land on the lit segment (hearts=' + G.hearts + ', pos=' + fmt(G.pos.x) + ',' + fmt(G.pos.y) + ',' + fmt(G.pos.z) + ')');
  assert.equal(G.groundPlat, a.segA, 'grounded platform is not seg-a');
  assert.equal(G.hearts, 3, 'the lit jump cost a heart');
});

/* ---- (3) relighting + respawn reset ---- */
check('relighting: stepping on a lit rune is a no-op (no extra chime)', () => {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const a = arena(h);
  h.game.startGame();
  d.frame(10);
  assert.ok(d.walkTo(-4, 2, 20), 'could not walk onto rune-1');
  d.settle();
  assert.equal(a.r1.lit, true, 'setup: rune-1 did not light');
  const tonesAfterLight = h.game.toneCalls.length;
  d.frame(30); // stand on the lit rune for half a second
  assert.equal(h.game.toneCalls.length, tonesAfterLight, 'standing on a lit rune played extra tones');
  assert.equal(a.r1.lit, true, 'rune-1 unlit itself');
  d.releaseAll();
});

check('respawn reset: a fall resets every rune and hides every lit segment; stepping lights them again', () => {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const G = d.G;
  const a = arena(h);
  h.game.startGame();
  d.frame(10);
  assert.ok(d.walkTo(-4, 2, 20), 'could not walk onto rune-1');
  d.settle();
  assert.equal(a.r1.lit, true, 'setup: rune-1 did not light');
  assert.equal(a.segA.lit, true, 'setup: seg-a did not light');
  // Fall off the east edge (x > 8): the real respawn() runs. (The
  // south edge does not work — the soft world bound clamps z at 9,
  // inside the spawn platform's south edge at 9.5.)
  assert.ok(d.walkTo(7, 2, 20), 'could not stage at the east edge');
  d.hold('KeyD');
  let respawned = false;
  for (let i = 0; i < 5 * FPS; i++) {
    d.frame(1);
    if (G.hearts < 3) { respawned = true; break; }
  }
  d.releaseAll();
  assert.ok(respawned, 'the penguin did not fall off the south edge');
  assert.equal(G.hearts, 2, 'expected exactly one heart lost to the fall');
  assert.equal(a.r1.lit, false, 'rune-1 stayed lit after respawn');
  assert.equal(a.segA.lit, false, 'seg-a stayed lit after respawn');
  assert.equal(a.segA.mesh.visible, false, 'seg-a mesh stayed visible after respawn');
  assert.ok(approx(G.pos.x, 0, 0.5) && approx(G.pos.z, 2, 0.5), 'respawn did not return the penguin to the spawn (pos ' + fmt(G.pos.x) + ',' + fmt(G.pos.z) + ')');
  // Relighting works: step on the rune again and the segment lights.
  d.frame(30); // invuln + settle
  assert.ok(d.walkTo(-4, 2, 20), 'could not walk back onto rune-1');
  d.settle();
  assert.equal(a.r1.lit, true, 'rune-1 did not relight after respawn');
  assert.equal(a.segA.lit, true, 'seg-a did not relight after respawn');
  d.releaseAll();
});

check('resetGame: a restart resets every rune and lit segment', () => {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const a = arena(h);
  h.game.startGame();
  d.frame(10);
  assert.ok(d.walkTo(-4, 2, 20), 'could not walk onto rune-1');
  d.settle();
  assert.equal(a.r1.lit, true, 'setup: rune-1 did not light');
  h.game.resetGame(true);
  assert.equal(a.r1.lit, false, 'rune-1 stayed lit after resetGame');
  assert.equal(a.segA.lit, false, 'seg-a stayed lit after resetGame');
  assert.equal(a.segA.mesh.visible, false, 'seg-a mesh stayed visible after resetGame');
  d.releaseAll();
});

/* ---- (4) wisp drift ---- */
check('wisp drift: the patrol stays inside cx +/- range and the orb floats at top+0.9', () => {
  const h = loadGame({ seed: 12345 });
  const G = h.game.G;
  const w = h.game.makeWisp(0, 2, 0, 2, 'x', 0.6);
  h.game.startGame();
  let minX = Infinity, maxX = -Infinity, minOrbY = Infinity, maxOrbY = -Infinity;
  for (let i = 0; i < 10 * FPS; i++) {
    h.runFrames(1, 1 / FPS);
    minX = Math.min(minX, w.mesh.position.x);
    maxX = Math.max(maxX, w.mesh.position.x);
    minOrbY = Math.min(minOrbY, w.orb.position.y);
    maxOrbY = Math.max(maxOrbY, w.orb.position.y);
    if (G.state !== 'playing') break;
  }
  console.log('    wisp x range observed [' + fmt(minX) + ', ' + fmt(maxX) + '] (envelope [-2, 2]) | orb y [' + fmt(minOrbY) + ', ' + fmt(maxOrbY) + ']');
  assert.ok(minX >= -2.01 && maxX <= 2.01, 'wisp left its patrol envelope (x in [' + fmt(minX) + ', ' + fmt(maxX) + '])');
  assert.ok(maxX - minX > 1.0, 'wisp did not actually drift (range ' + fmt(maxX - minX) + 'u over 10 s)');
  assert.ok(approx(w.mesh.position.y, 0, 0.01), 'wisp group left the platform top (y=' + fmt(w.mesh.position.y) + ')');
  assert.ok(minOrbY >= 0.7 && maxOrbY <= 1.1, 'orb did not float at top+0.9 (y in [' + fmt(minOrbY) + ', ' + fmt(maxOrbY) + '])');
});

check('wisp drift: a wisp never enters a checkpoint island (bounded patrol, live check)', () => {
  const h = loadGame({ seed: 12345 });
  const G = h.game.G;
  // A checkpoint island 6u north of the wisp's patrol centre; the
  // wisp patrols east-west with range 2, so its closest approach to
  // the island rect is 4u — it must never come within 1.0u of it.
  const island = h.game.addPlatform(0, -4, 6, 5, 0.4, {});
  h.game.makeCheckpoint(0, -4, 0.4);
  const w = h.game.makeWisp(0, 2, 0, 2, 'x', 0.8);
  h.game.startGame();
  let closest = Infinity;
  for (let i = 0; i < 10 * FPS; i++) {
    h.runFrames(1, 1 / FPS);
    const dx = Math.max(Math.abs(w.mesh.position.x - island.x) - island.w / 2, 0);
    const dz = Math.max(Math.abs(w.mesh.position.z - island.z) - island.d / 2, 0);
    closest = Math.min(closest, Math.hypot(dx, dz));
    if (G.state !== 'playing') break;
  }
  console.log('    closest wisp approach to the checkpoint island: ' + fmt(closest) + 'u (must stay > 1.0u)');
  assert.ok(closest > 1.0, 'wisp entered the checkpoint island (closest ' + fmt(closest) + 'u)');
});

check('wisp damage: touching a wisp hurts like a crab (1 heart, knockback, invuln)', () => {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const G = d.G;
  h.game.makeWisp(6, 2, 0, 0, 'x', 0.6); // stationary wisp, east of spawn
  h.game.startGame();
  d.frame(10);
  assert.ok(d.walkTo(6, 2, 20), 'could not walk into the wisp');
  assert.ok(G.hearts < 3, 'walking into a wisp did not hurt (hearts=' + G.hearts + ')');
  assert.equal(G.hearts, 2, 'expected exactly one heart lost to the wisp');
  assert.ok(G.invuln > 0, 'no invulnerability window after the wisp hit');
  d.releaseAll();
});

console.log(failures === 0
  ? '\nWorld 6 mechanics prototype: ALL CHECKS PASSED'
  : '\nWorld 6 mechanics prototype: ' + failures + ' CHECK(S) FAILED');
process.exitCode = failures ? 1 : 0;
