'use strict';
/* WS-A Phase A evidence for PP-26 (production debug hooks).
 * window.__game is exposed unconditionally (app/index.html:1733) with
 * no test-build gate: winGame(), gameOver(), hurtPlayer(), unlockAch(),
 * resetGame(), startGameAtWorld() and the LIVE mutable save object are
 * all callable from the console in the shipped build, so completion,
 * achievements and records can be granted without playing.
 * Run: node tests/test-pp26-evidence.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-26 evidence — production debug hooks');

check('winGame() is not callable from the console in a production build', () => {
  const h = loadGame();
  h.game.winGame(); // called directly, with no gameplay at all
  assert.notEqual(h.game.G.state, 'won', 'winGame() granted a win from the console (state=' + h.game.G.state + ', wins=' + h.game.save.wins + ')');
});

check('the live save object is not mutable from the console', () => {
  const h = loadGame();
  h.game.save.lifetimeFish = 999;
  h.game.save.bestZone = [8, 8, 8];
  assert.notEqual(h.game.save.lifetimeFish, 999, 'console could rewrite lifetimeFish to 999');
});

check('unlockAch() is not callable from the console in a production build', () => {
  const h = loadGame();
  h.game.unlockAch('ACH_COMPLETIONIST');
  assert.equal(!!h.game.save.ach.ACH_COMPLETIONIST, false, 'unlockAch() granted Every Last Fish from the console');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
