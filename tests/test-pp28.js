'use strict';
/* PP-28 (WS-A, Medium) — Checkpoints can be walked around and skipped.
 * The checkpoint trigger is a 3.4-unit circle (app/index.html:1558)
 * around the checkpoint, but the checkpoint islands are 11 units wide:
 * a player hugging the east/west edge crosses the whole island without
 * ever entering the trigger. The checkpoint never activates, the spawn
 * never updates, the world never unlocks, G.level never advances, and
 * the double-jump/dash tutorial never fires — the comment promising a
 * "level from z if checkpoint skipped visually" fallback has no code
 * behind it. The high ledge / dash spur bonus fish then stay unreachable.
 * Run: node tests/test-pp28.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-28 — checkpoint skippable by walking around the trigger');

check('crossing the Checkpoint 1 island activates Checkpoint 1', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.game.G.pos.set(5, 1.2, -28); // east edge of the CP1 island (11 wide)
  h.keyDown('KeyW');
  let guard = 0;
  while (h.game.G.pos.z > -35.5 && guard++ < 150) h.runFrames(1, 1 / 60);
  h.keyUp('KeyW');
  assert.ok(h.game.G.pos.z <= -35.5, 'setup failed: did not cross the island (z=' + h.game.G.pos.z + ')');
  assert.equal(h.game.checkpoints[0].active, true, 'crossed the whole CP1 island at x=5 without triggering the checkpoint');
});

check('crossing the island advances the level to 2', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.game.G.pos.set(5, 1.2, -28);
  h.keyDown('KeyW');
  let guard = 0;
  while (h.game.G.pos.z > -35.5 && guard++ < 150) h.runFrames(1, 1 / 60);
  h.keyUp('KeyW');
  /* WS-CAMP123: CP1 is now the W1-L1/W1-L2 boundary (same world) — the
     level advances to world1-level2, the world number stays 1. */
  assert.equal(h.game.G.levelId, 'world1-level2', 'level stayed at ' + h.game.G.levelId + ' after crossing the CP1 island');
  assert.equal(h.game.G.level, 1, 'world changed to ' + h.game.G.level + ' after crossing the CP1 island');
});

check('crossing the Checkpoint 2 island activates Checkpoint 2 (same geometry)', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.game.G.pos.set(5, 3.1, -166); // east edge of the CP2 island (W2-L1 goal island, 11 wide, z −174.5..−165.5)
  h.keyDown('KeyW');
  let guard = 0;
  while (h.game.G.pos.z > -174 && guard++ < 150) h.runFrames(1, 1 / 60);
  h.keyUp('KeyW');
  assert.ok(h.game.G.pos.z <= -174, 'setup failed: did not cross the island (z=' + h.game.G.pos.z + ')');
  /* WS-CAMP123: find CP2 by level, not by index — the annex added 3
     checkpoints before it. CP2 is now the W2-L1/W2-L2 boundary. */
  const cp2 = h.game.checkpoints.find((c) => c.levelId === 'world2-level1');
  assert.equal(cp2.active, true, 'crossed the whole CP2 island at x=5 without triggering the checkpoint');
  assert.equal(h.game.G.levelId, 'world2-level2', 'level stayed at ' + h.game.G.levelId + ' after crossing the CP2 island');
  assert.equal(h.game.G.level, 2, 'world changed to ' + h.game.G.level + ' after crossing the CP2 island');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
