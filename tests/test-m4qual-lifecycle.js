'use strict';
/* WS-M4QUAL — lifecycle qualification (brief §7): level loads, restarts,
 * world transitions, pause/resume, and asset retention across repeated
 * cycles, run against the REAL game code in app/index.html (harness).
 *
 * The game builds all 6 levels once at load (buildLevel via the inlined
 * levelLoader on the inlined level JSON); a restart must never rebuild
 * geometry, leak entities, leave a collapsing bridge fallen, or leave
 * fish taken. Pause must freeze the sim clock and resume must continue
 * it. Successive world starts must each land on the right spawn.
 *
 * Run: node tests/test-m4qual-lifecycle.js (wired into run-all.js as m4q1).
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

const FPS = 60;
let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

/* WS-REZ: spawn/goal/fish positions come from the level data (the re-z
   moved every absolute z) — never hardcode a coordinate here. */
function spawnOf(g, id) { const s = g.levelById(id).spawn; return [fmt(s.x), fmt(s.y), fmt(s.z)]; }
function goalOf(g, id) { const d = g.levelById(id).goal; return [d.x, d.top, d.z]; }
function fishUnder(g, id, i) { const f = g.levelById(id).fish[i]; return [f.x, f.y - 1.0, f.z]; }
function secretUnder(g, id, secret) { const f = g.levelById(id).fish.find((x) => x.secret === secret); return [f.x, f.y - 1.0, f.z]; }
function fmt(n) { return Math.round(n * 100) / 100; }

function unlockedSave() {
  return JSON.stringify({
    bestZone: [8, 8, 8], lifetimeFish: 24, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: 4, schemaVersion: 3, worldBest: { 1: null, 2: null, 3: { time: 100, fish: 8 } },
    levels: {}, cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}
function counts(g) {
  return { platforms: g.platforms.length, fishes: g.fishes.length, checkpoints: g.checkpoints.length, enemies: g.enemies.length };
}

console.log('M4QUAL lifecycle — loads, restarts, transitions, pause/resume');

check('all 24 levels are built once at load: 234 platforms, 207 fish, 40 checkpoints, 46 enemies', () => {
  const h = loadGame();
  assert.deepStrictEqual(counts(h.game), { platforms: 234, fishes: 207, checkpoints: 40, enemies: 46 });
  assert.strictEqual(h.game.builtLevels.length, 24);
  assert.strictEqual(h.game.worldLevels(4).length, 3);
  assert.strictEqual(h.game.worldLevels(5).length, 3);
  assert.strictEqual(h.game.worldLevels(6).length, 3);
});

check('repeated restarts + world starts never rebuild geometry or leak entities', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  const before = counts(g);
  for (let i = 0; i < 5; i++) {
    g.resetGame(false);
    g.startGame();
    h.runFrames(30, 1 / FPS);
    g.resetGame(false);
    g.startGameAtWorld(4);
    h.runFrames(30, 1 / FPS);
    g.startGameAtWorld(2);
    h.runFrames(30, 1 / FPS);
  }
  assert.deepStrictEqual(counts(g), before, 'entity counts changed across restarts (geometry rebuilt or leaked)');
  assert.strictEqual(G.state, 'playing');
});

check('restart resets fish, collapsing bridges, checkpoints and run state', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  // Take a fish for real (stand under L1 fish #0) and crack a bridge.
  G.pos.set(...spawnOf(g, 'world4-level1')); G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / FPS);
  assert.strictEqual(G.levelFish['world4-level1'], 1, 'setup: fish not taken');
  const bridge = g.platforms.find((p) => p.levelId === 'world4-level1' && p.collapse);
  assert.ok(bridge, 'setup: no collapsing bridge in L1');
  bridge.collapse.state = 'cracked'; bridge.collapse.t = 0.5;
  if (bridge.crackGroup) bridge.crackGroup.visible = true;
  const cp = g.checkpoints.find((c) => c.levelId === 'world4-level1');
  cp.active = true;
  g.resetGame(true);
  assert.strictEqual(G.levelFish['world4-level1'], undefined, 'level fish not cleared on restart');
  assert.ok(g.fishes.every((f) => !f.taken), 'a fish stayed taken after restart');
  assert.ok(g.fishes.every((f) => f.mesh.visible), 'a fish mesh stayed hidden after restart');
  assert.strictEqual(bridge.collapse.state, 'idle', 'collapsing bridge not reset to idle');
  assert.strictEqual(bridge.collapse.t, 0, 'collapsing bridge timer not reset');
  assert.ok(g.checkpoints.every((c) => !c.active), 'a checkpoint stayed active after restart');
  /* PP-51: the restart returns to the CURRENT world/mode's start — a
     World 4 run restarts at World 4 Level 1, not at the adventure
     start — with that level's spawn. */
  assert.strictEqual(G.levelId, 'world4-level1', 'restart did not return to the World 4 start');
  assert.strictEqual(G.mode, 'world', 'restart changed the mode');
  assert.strictEqual(G.world, 4, 'restart changed the world');
  assert.deepStrictEqual([fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], spawnOf(g, 'world4-level1'), 'restart spawn wrong');
});

check('successive world starts land on the right spawn, in any order', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  /* WS-REZ: spawns come from the level data (the W2/W3 spawns moved
     onto the live entry pads; every z moved with the re-z). */
  const want = {};
  for (const w of [1, 2, 3, 4]) {
    const s = g.levelById('world' + w + '-level1').spawn;
    want[w] = [s.x, s.y, s.z];
  }
  for (const w of [4, 1, 3, 2, 4, 1]) {
    g.startGameAtWorld(w);
    assert.equal(G.state, 'playing', 'world ' + w + ' did not start');
    assert.equal(G.world, w, 'world mismatch');
    assert.deepStrictEqual([fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], want[w], 'world ' + w + ' spawn wrong');
  }
});

check('pause freezes the sim (vy, time, collapsing timers); resume continues it', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  h.runFrames(5, 1 / FPS);
  h.keyDown('Space'); // jump
  h.runFrames(1, 1 / FPS);
  assert.ok(G.vy > 3.5, 'setup: jump did not leave vy rising');
  h.keyDown('KeyP');
  assert.equal(G.state, 'paused', 'KeyP did not pause');
  const vyAtPause = G.vy, timeAtPause = G.time, clockAtPause = G.gameClock;
  h.runFrames(60, 1 / FPS); // a full second while paused
  assert.equal(G.vy, vyAtPause, 'vy changed while paused');
  assert.equal(G.time, timeAtPause, 'run time advanced while paused');
  assert.equal(G.gameClock, clockAtPause, 'sim clock advanced while paused');
  h.keyDown('KeyP');
  assert.equal(G.state, 'playing', 'KeyP did not resume');
  h.runFrames(30, 1 / FPS);
  assert.ok(G.time > timeAtPause, 'time did not advance after resume');
});

check('World 4 chain restarts cleanly: completing L1 then restarting returns to L1 with no record kept in-run', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  G.levelFish['world4-level1'] = 7;
  G.pos.set(...goalOf(g, 'world4-level1')); G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world4-level2', 'L1 did not chain to L2');
  assert.equal(G.levelsDone['world4-level1'], true);
  g.resetGame(false);
  g.startGameAtWorld(4);
  assert.equal(G.levelId, 'world4-level1', 'restart did not return to L1');
  // Cross-realm compare: G.levelsDone lives in the vm sandbox (different
  // Object prototype), so compare a host-realm JSON copy.
  assert.deepStrictEqual(JSON.parse(JSON.stringify(G.levelsDone)), {}, 'levelsDone survived a restart');
  assert.equal(G.levelFish['world4-level1'], undefined, 'level fish survived a restart');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
