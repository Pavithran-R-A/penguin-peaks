'use strict';
/* WS-PPREPRO — PP-49 (brief PP-45): invalid/interrupted runs can update
 * worldBest — winWorld() lacks the eligibility guard present in winGame().
 * REPRO ONLY. Standalone, NOT wired into tests/run-all.js.
 * Run: node tests/test-pp49-repro.js   (expect FAILs on d310b59)
 *
 * Evidence: app/index.html:3115-3116 (winWorld):
 *   var prev=saveData.worldBest[w];
 *   if(!prev||G.time<prev.time)saveData.worldBest[w]={time:G.time,fish:wFish};
 * — no runInvalid check. Compare winGame() :3141-3146 (PP-13): the
 * bestTime update and ACH_SPEEDY are inside `if(!G.runInvalid){...}`.
 * G.runInvalid is set when a long stall loses sim time (PP-02/PP-13).
 * Fix acceptance: winWorld() records worldBest only when !G.runInvalid
 * (a win still displays, but the record/ unlock side effects that
 * depend on validity must not fire — decide at fix time whether the
 * world unlock also gates; at minimum the time/fish record must not).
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

console.log('PP-49 (brief PP-45) repro — winWorld() has no runInvalid guard');

check('CONTROL (winGame): an invalid adventure run does NOT improve bestTime', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGame();
  G.runInvalid = true; G.time = 5; G.fish = 20;
  g.winGame();
  assert.strictEqual(g.save.bestTime, 100, 'bestTime became ' + g.save.bestTime + ' from an invalid run');
});

check('winWorld: an invalid World 4 run must NOT improve worldBest[4]', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  G.runInvalid = true; G.time = 5;
  G.levelFish = { 'world4-level1': 8, 'world4-level2': 8, 'world4-level3': 9 };
  g.winWorld();
  const wb = g.save.worldBest[4];
  assert.strictEqual(wb.time, 100, 'worldBest[4].time is ' + wb.time + ' after an invalid 5s run (expected 100)');
  assert.strictEqual(wb.fish, 25, 'worldBest[4].fish is ' + wb.fish + ' (expected 25)');
});

check('winWorld: an invalid World 1 run must NOT improve worldBest[1]', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.save.worldBest[1] = { time: 100, fish: 8 };
  g.startGameAtWorld(1);
  G.runInvalid = true; G.time = 5;
  G.zoneFish = [8, 0, 0];
  g.winWorld();
  const wb = g.save.worldBest[1];
  assert.strictEqual(wb.time, 100, 'worldBest[1].time is ' + wb.time + ' after an invalid 5s run (expected 100)');
  assert.strictEqual(wb.fish, 8, 'worldBest[1].fish is ' + wb.fish + ' (expected 8)');
});

console.log(failures ? ('PP-49 REPRODUCED: ' + failures + ' check(s) failing — defect present') : 'PP-49 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
