'use strict';
/* PP-71 — restart removes required double-jump and dash abilities.
 *
 * startGameAtWorld() grants the run's starting moves, but resetGame()
 * — the single restart / Play Again path (R key, pause Restart,
 * playAgainBtn) — unconditionally clears hasDoubleJump/hasDash and
 * never re-applies them. A World 4 restart loses both moves; a
 * World 2 restart loses double jump; a World 3 restart loses dash.
 *
 * Fix: one centralized applyStartAbilities(), derived from the run
 * world's level mechanics, called by resetGame(); startGameAtWorld()
 * drops its duplicated grants; startGame() (adventure) goes through
 * resetGame() too.
 * Usage: node tests/test-pp71.js (wired into run-all.js as pp71).
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function unlockedSave() {
  return JSON.stringify({
    bestZone: [8, 8, 8], lifetimeFish: 24, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: 6, schemaVersion: 3, worldBest: {}, levels: {},
    cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}

console.log('PP-71 — restart must restore the run\'s required abilities');

check('World 4 start grants both moves; R (resetGame) keeps both', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  assert.equal(G.hasDoubleJump, true, 'setup: W4 start did not grant double jump');
  assert.equal(G.hasDash, true, 'setup: W4 start did not grant dash');
  g.resetGame(true);
  assert.equal(G.hasDoubleJump, true, 'restart lost double jump in a World 4 run');
  assert.equal(G.hasDash, true, 'restart lost dash in a World 4 run');
});

check('World 2 restart keeps double jump; World 3 restart keeps dash AND double jump', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(2);
  assert.equal(G.hasDoubleJump, true, 'setup: W2 start did not grant double jump');
  g.resetGame(true);
  assert.equal(G.hasDoubleJump, true, 'restart lost double jump in a World 2 run');
  g.startGameAtWorld(3);
  assert.equal(G.hasDash, true, 'setup: W3 start did not grant dash');
  assert.equal(G.hasDoubleJump, true, 'W3 start must grant double jump too (world3-level1 mechanics require it)');
  g.resetGame(true);
  assert.equal(G.hasDoubleJump, true, 'restart lost double jump in a World 3 run');
  assert.equal(G.hasDash, true, 'restart lost dash in a World 3 run');
});

check('Play Again (resetGame after a win) restores the world run\'s moves', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  g.winWorld();
  assert.equal(G.state, 'won', 'setup: winWorld did not win');
  g.resetGame(true);
  assert.equal(G.state, 'playing', 'setup: resetGame did not restart');
  assert.equal(G.hasDoubleJump, true, 'Play Again lost double jump in a World 5 run');
  assert.equal(G.hasDash, true, 'Play Again lost dash in a World 5 run');
});

check('adventure start still grants no moves (World 1 needs none)', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGame();
  assert.equal(G.hasDoubleJump, false, 'adventure start must not grant double jump');
  assert.equal(G.hasDash, false, 'adventure start must not grant dash');
  g.resetGame(true);
  assert.equal(G.hasDoubleJump, false, 'adventure restart must not grant double jump');
  assert.equal(G.hasDash, false, 'adventure restart must not grant dash');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-71 CHECKS PASSED');
