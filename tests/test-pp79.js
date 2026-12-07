'use strict';
/* PP-79 — results must distinguish final-level fish from world and
 * campaign totals.
 *
 * fillEndScreen() shows the current level's fish (winFish) and the
 * campaign collection total (winCollText), but no world total appears
 * anywhere on a results screen — after a World 4 win the player
 * cannot tell "this level / this world / the campaign" apart.
 *
 * Fix: add a #winBreakdown line to the win screen, written by
 * fillEndScreen(): this level's fish, this world's fish this run vs
 * the world total, and the campaign total. The existing winFish /
 * winCollText formats are unchanged (test-pp24 pins them).
 * Usage: node tests/test-pp79.js (wired into run-all.js as pp79).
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

console.log('PP-79 — results must separate level, world and campaign fish');

check('a World 4 win shows level, world and campaign fish separately', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  G.levelId = 'world4-level3';
  G.levelFish = { 'world4-level1': 8, 'world4-level2': 8, 'world4-level3': 7 };
  G.time = 120; G.hearts = 3;
  g.winWorld();
  const text = h.document.getElementById('winBreakdown').textContent;
  assert.ok(text.length > 0, 'no #winBreakdown content was written on the results screen');
  assert.ok(/World 4/.test(text), 'breakdown must name the world (got "' + text + '")');
  assert.ok(/23\/25/.test(text), 'breakdown must show this run\'s world fish 23/25 (got "' + text + '")');
  assert.ok(/7\/9/.test(text), 'breakdown must show the final level\'s fish 7/9 (got "' + text + '")');
  assert.ok(/Campaign/.test(text), 'breakdown must show the campaign total (got "' + text + '")');
});

check('a campaign win shows the final level, its world and the campaign', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGame();
  G.levelId = 'world8-level3-the-summit';
  G.levelFish = { 'world8-level3-the-summit': 8 };
  G.time = 400; G.hearts = 3; G.tookDamage = false; G.runInvalid = false;
  g.winGame();
  const text = h.document.getElementById('winBreakdown').textContent;
  assert.ok(text.length > 0, 'no #winBreakdown content was written on the campaign win screen');
  assert.ok(/World 8/.test(text), 'breakdown must name World 8 (got "' + text + '")');
  assert.ok(/8\/10/.test(text), 'breakdown must show the final level\'s fish 8/10 (got "' + text + '")');
  assert.ok(/Campaign/.test(text), 'breakdown must show the campaign total (got "' + text + '")');
});

check('existing winFish / winCollText formats are unchanged', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  G.levelId = 'world4-level3';
  G.levelFish = { 'world4-level1': 8, 'world4-level2': 8, 'world4-level3': 7 };
  G.time = 120; G.hearts = 3;
  g.winWorld();
  assert.equal(h.elsById.winFish.textContent, '7 / 7 in this level',
    'winFish must stay the level fish line (got "' + h.elsById.winFish.textContent + '")');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-79 CHECKS PASSED');
