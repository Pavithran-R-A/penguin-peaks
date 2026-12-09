'use strict';
/* PP-74 — adventure-mode progression can miss world completion achievements.
 *
 * worldWinAch() achievements (ACH_CRYSTAL_HEART, ACH_BLIZZARD_RIDGE,
 * ACH_AURORA_ISLES) unlock only in winWorld(), i.e. only on the
 * world-mode path. An adventure run that clears World 4/5/6 never
 * unlocks them — the player must replay each world separately.
 *
 * Fix: one shared onWorldComplete(world) — the single place that
 * unlocks a world's win achievement — called from completeLevel()
 * when an adventure run crosses a world boundary (including the
 * final level, before winGame()) and from winWorld().
 * WS-FIX5 (PP-126): a world completes only when EVERY mandatory
 * level in it is genuinely complete — completing a world's final
 * level alone no longer completes the world. Checks 1-2 below were
 * therefore re-based on legitimate setups (all three W4 levels /
 * all 24 levels but the final one); the assertions are unchanged.
 * Usage: node tests/test-pp74.js (wired into run-all.js as pp74).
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

console.log('PP-74 — adventure runs must unlock world completion achievements');

check('adventure: completing World 4\'s final level unlocks ACH_CRYSTAL_HEART', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGame();
  /* WS-FIX5 (PP-126): the world completes only when all three of
     its levels are genuinely complete — completing the final level
     alone must NOT unlock the achievement (test-pp126 pins that).
     Complete W4-L1 and W4-L2 first, then the final level. */
  G.levelId = 'world4-level1';
  G.levelFish = { 'world4-level1': 7 };
  G.levelStartTime = 0; G.time = 40; G.levelsDone = {};
  g.completeLevel();
  assert.equal(G.levelId, 'world4-level2', 'run did not chain into W4-L2');
  G.levelFish = { 'world4-level2': 7 };
  g.completeLevel();
  assert.equal(G.levelId, 'world4-level3', 'run did not chain into W4-L3');
  G.levelFish = { 'world4-level3': 7 };
  G.time = 60;
  g.completeLevel();
  assert.equal(g.save.ach.ACH_CRYSTAL_HEART, true,
    'adventure completion of World 4 did not unlock ACH_CRYSTAL_HEART');
  assert.equal(G.levelId, 'world5-level1-first-gust', 'run did not chain into World 5');
});

check('adventure: completing the campaign\'s final level unlocks the final world\'s win achievement', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGame();
  /* WS-FIX5 (PP-125): the campaign wins only when every mandatory
     level is genuinely complete — completing the final level alone
     must NOT win (test-pp125 pins that). The other 23 levels were
     completed earlier in this run; the final level is the last one. */
  const IDS = [];
  g.campaign.worlds.forEach((w) => w.levels.forEach((f) => IDS.push(f.replace(/\.json$/, ''))));
  G.levelsDone = {};
  IDS.slice(0, -1).forEach((id) => { G.levelsDone[id] = true; });
  G.levelId = 'world8-level3-the-summit';
  G.levelFish = { 'world8-level3-the-summit': 8 };
  G.levelStartTime = 0; G.time = 300;
  g.completeLevel();
  assert.equal(G.state, 'won', 'setup: final level did not win the campaign');
  assert.equal(g.save.ach.ACH_LAST_SUMMIT, true,
    'adventure completion of World 8 did not unlock ACH_LAST_SUMMIT');
  assert.equal(g.save.ach.ACH_FIRST_WIN, true, 'setup: campaign win achievement missing');
});

check('world mode still unlocks the win achievement (no regression)', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  G.time = 120;
  g.winWorld();
  assert.equal(g.save.ach.ACH_BLIZZARD_RIDGE, true, 'world-mode win did not unlock ACH_BLIZZARD_RIDGE');
});

check('a world without a win achievement completes silently (Worlds 1-3)', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGame();
  /* WS-CAMP123: World 1 is 3 levels now — complete all three to cross
     into World 2. */
  G.levelId = 'world1-level1';
  G.levelFish = { 'world1-level1': 8 };
  G.levelStartTime = 0; G.time = 40; G.levelsDone = {};
  g.completeLevel();
  assert.equal(G.levelId, 'world1-level2', 'run did not chain into W1-L2');
  G.levelFish = { 'world1-level2': 9 };
  g.completeLevel();
  assert.equal(G.levelId, 'world1-level3', 'run did not chain into W1-L3');
  G.levelFish = { 'world1-level3': 9 };
  g.completeLevel();
  assert.equal(G.levelId, 'world2-level1', 'run did not chain into World 2');
  assert.equal(g.save.ach.ACH_CRYSTAL_HEART, undefined, 'no achievement should have fired here');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-74 CHECKS PASSED');
