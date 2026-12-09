'use strict';
/* WS-CX2 (§8) — restart in every world (harness evidence, labelled).
 *
 * The live run (tests/cx2-live-scenarios.cjs session A, S3a/S3b)
 * proves R-restart and pause-menu restart by REAL input in World 1
 * only: worlds 2-8 are locked on a fresh profile until unlocked by
 * play, so a live restart in each world is unavailable in this VM
 * session. This test proves the same resetGame(true) path for every
 * world in the real game logic: start each world from an unlocked
 * save fixture, move and advance the run state, press the real R key
 * binding, and assert the run restarts at that world\'s first level
 * with a clean slate (PP-51: mode/world preserved; PP-55: per-level
 * state cleared; PP-118: the first level\'s teach shows again).
 *
 * Usage: node tests/test-cx2-restart-worlds.js (wired into run-all.js
 * as cx2restart). Category: (a/b) harness logic evidence — NOT live
 * input evidence for worlds 2-8.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('CX2 restart in every world (harness)');

for (let w = 1; w <= 8; w++) {
  check('world ' + w + ': R restart returns to its first level, clean', () => {
    const h = loadGame();
    const g = h.game;
    g.save.unlockedWorld = 8;
    g.startGameAtWorld(w);
    assert.strictEqual(g.G.state, 'playing', 'must be playing after start');
    assert.strictEqual(g.G.mode, 'world', 'mode must be world');
    assert.strictEqual(g.G.world, w, 'world must be ' + w);
    const first = g.worldLevels(w)[0];
    assert.strictEqual(g.G.levelId, first.id, 'must start on ' + first.id);
    /* Advance the run: walk forward, jump, spend game time. */
    h.keyDown('KeyW');
    h.runSeconds(1.5, 60);
    h.keyUp('KeyW');
    h.pressKey('Space', 6);
    h.runSeconds(0.5, 60);
    assert.ok(g.G.time > 1, 'run must have advanced (time ' + g.G.time + ')');
    const posBefore = { x: g.G.pos.x, y: g.G.pos.y, z: g.G.pos.z };
    assert.ok(Math.hypot(posBefore.x - first.spawn.x, posBefore.z - first.spawn.z) > 0.5,
      'penguin must have moved from spawn before restart');
    /* The real R key binding (the same code path the live driver uses).
     * Assert the reset IMMEDIATELY: W4-L1's first fish sits exactly on
     * the spawn point, so a respawned penguin re-collects it within
     * ~0.2 s of frames — fish==1 after frames there is the spawn fish,
     * not a failed reset. */
    h.keyDown('KeyR');
    h.keyUp('KeyR');
    assert.strictEqual(g.G.fish, 0, 'fish must reset');
    assert.strictEqual(g.G.hearts, 3, 'hearts must reset');
    assert.strictEqual(Object.keys(g.G.levelsDone).length, 0, 'levelsDone must clear');
    assert.strictEqual(Object.keys(g.G.levelFish).length, 0, 'levelFish must clear');
    assert.ok(!g.G.runInvalid, 'runInvalid must clear');
    h.runSeconds(0.2, 60);
    assert.strictEqual(g.G.state, 'playing', 'must be playing after R');
    assert.strictEqual(g.G.mode, 'world', 'R must preserve world mode (PP-51)');
    assert.strictEqual(g.G.world, w, 'R must preserve world ' + w + ' (PP-51)');
    assert.strictEqual(g.G.levelId, first.id, 'R must restart at ' + first.id);
    assert.ok(g.G.time < 1, 'time must reset (got ' + g.G.time + ')');
    assert.ok(Math.abs(g.G.pos.x - first.spawn.x) < 0.01 && Math.abs(g.G.pos.z - first.spawn.z) < 0.01,
      'position must be back at spawn (got ' + g.G.pos.x + ',' + g.G.pos.z + ')');
    /* PP-118: the first level's teach shows again on a restart. */
    if (first.teach && first.teach.title) {
      assert.strictEqual(g.G.teachShown[first.id], undefined, 'teachShown must stay cleared after restart');
    }
  });
}

check('adventure restart returns to W1-L1 in adventure mode', () => {
  const h = loadGame();
  const g = h.game;
  g.startGame();
  h.keyDown('KeyW');
  h.runSeconds(1, 60);
  h.keyUp('KeyW');
  h.keyDown('KeyR');
  h.keyUp('KeyR');
  h.runSeconds(0.2, 60);
  assert.strictEqual(g.G.mode, 'adventure', 'adventure mode preserved');
  assert.strictEqual(g.G.levelId, 'world1-level1', 'adventure restarts at W1-L1');
  assert.strictEqual(g.G.fish, 0, 'fish reset');
  assert.strictEqual(g.G.hearts, 3, 'hearts reset');
});

check('pause-menu restart path (resetGame via pause) resets every world the same way', () => {
  for (let w = 1; w <= 8; w++) {
    const h = loadGame();
    const g = h.game;
    g.save.unlockedWorld = 8;
    g.startGameAtWorld(w);
    h.runSeconds(0.5, 60);
    g.resetGame(true); /* the pause-menu Restart button calls resetGame(true) */
    const first = g.worldLevels(w)[0];
    assert.strictEqual(g.G.levelId, first.id, 'world ' + w + ' pause-restart level');
    assert.strictEqual(g.G.state, 'playing', 'world ' + w + ' pause-restart state');
    assert.strictEqual(g.G.fish, 0, 'world ' + w + ' pause-restart fish');
  }
});

console.log(failures ? failures + ' CHECK(S) FAILED' : 'CX2 restart worlds: ALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
