'use strict';
/* WS-PPREPRO — PP-51 (brief PP-47): Restart / Play Again resets
 * selected-world challenges to World 1 adventure mode.
 * REPRO ONLY. Standalone, NOT wired into tests/run-all.js.
 * Run: node tests/test-pp51-repro.js   (expect FAILs on d310b59)
 *
 * Evidence: app/index.html:3187 (resetGame):
 *   G.fish=0; G.hearts=3; G.time=0; G.level=1; G.mode='adventure'; G.world=1;
 * — unconditional. Both the pause-screen Restart button (:2950) and the
 * win-screen Play Again button (:2951) call resetGame(true), and the R
 * key routes there too, so a player who just won/cleared World 4 or 5
 * and hits Play Again is dropped into World 1 adventure. resetGame also
 * resets G.levelId to 'world1-level1' (:3196). There is no preservation
 * of G.mode/G.world anywhere in the reset path.
 * Fix acceptance: Restart / Play Again re-starts the CURRENT mode+world
 * (same world challenge, same level chain position or its level 1);
 * a distinct "back to adventure / main menu" action is the only path
 * that switches mode.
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
    unlockedWorld: 5, schemaVersion: 3,
    worldBest: { 1: null, 2: null, 3: { time: 100, fish: 8 }, 4: { time: 100, fish: 25 } },
    levels: {}, cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}

console.log('PP-51 (brief PP-47) repro — Restart resets world challenge to W1 adventure');

check('Restart during a World 4 challenge stays in World 4 challenge mode', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  assert.strictEqual(G.mode, 'world');
  assert.strictEqual(G.world, 4);
  g.resetGame(true); // what Restart (R) and Play Again both call
  assert.strictEqual(G.mode, 'world', 'mode after resetGame is ' + G.mode + ' (expected world)');
  assert.strictEqual(G.world, 4, 'world after resetGame is ' + G.world + ' (expected 4)');
  assert.strictEqual(G.levelId, 'world4-level1', 'levelId after resetGame is ' + G.levelId);
});

check('Play Again after winning World 5 stays in World 5 challenge mode', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  G.levelFish = { 'world5-level1-first-gust': 8, 'world5-level2-shelter-run': 9, 'world5-level3-whiteout-pass': 9 };
  G.time = 60;
  g.winWorld();
  assert.strictEqual(G.state, 'won');
  g.resetGame(true); // what the Play Again button calls
  assert.strictEqual(G.mode, 'world', 'mode after Play Again is ' + G.mode + ' (expected world)');
  assert.strictEqual(G.world, 5, 'world after Play Again is ' + G.world + ' (expected 5)');
});

console.log(failures ? ('PP-51 REPRODUCED: ' + failures + ' check(s) failing — defect present') : 'PP-51 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
