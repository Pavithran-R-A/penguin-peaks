'use strict';
/* WS-A Phase A evidence for PP-14 (restart underneath settings overlay).
 * resetGame() (app/index.html:1313) hides collectionScreen, achScreen,
 * winScreen, pauseScreen and startScreen — but NOT settingsScreen — so
 * pressing R with Settings open restarts the game underneath the open
 * settings overlay, leaving it on top of live gameplay.
 * Run: node tests/test-pp14-evidence.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-14 evidence — restart underneath settings overlay');

check('R restart hides the settings overlay', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.game.openPanel('settingsScreen');
  assert.equal(h.game.G.state, 'paused', 'opening settings should pause, got ' + h.game.G.state);
  h.keyDown('KeyR'); // restart (R)
  assert.equal(h.game.G.state, 'playing', 'expected playing after R restart, got ' + h.game.G.state);
  const hidden = h.document.getElementById('settingsScreen').classList.contains('hidden');
  assert.equal(hidden, true, 'settings overlay still visible over the restarted (playing) game');
});

check('R restart hides the collection overlay (control — already handled)', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.game.openPanel('collectionScreen');
  h.keyDown('KeyR');
  const hidden = h.document.getElementById('collectionScreen').classList.contains('hidden');
  assert.equal(hidden, true, 'collection overlay still visible after R restart');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
