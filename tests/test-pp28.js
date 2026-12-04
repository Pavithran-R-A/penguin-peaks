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
  assert.equal(h.game.G.level, 2, 'level stayed at ' + h.game.G.level + ' after crossing the CP1 island');
});

check('crossing the Checkpoint 2 island activates Checkpoint 2 (same geometry)', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.game.G.pos.set(5, 3.1, -71); // east edge of the CP2 island (11 wide)
  h.keyDown('KeyW');
  let guard = 0;
  while (h.game.G.pos.z > -79 && guard++ < 150) h.runFrames(1, 1 / 60);
  h.keyUp('KeyW');
  assert.ok(h.game.G.pos.z <= -79, 'setup failed: did not cross the island (z=' + h.game.G.pos.z + ')');
  assert.equal(h.game.checkpoints[1].active, true, 'crossed the whole CP2 island at x=5 without triggering the checkpoint');
  assert.equal(h.game.G.level, 3, 'level stayed at ' + h.game.G.level + ' after crossing the CP2 island');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
