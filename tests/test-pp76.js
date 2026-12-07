'use strict';
/* PP-76 — legacy two-minute speedrun achievement vs the complete campaign.
 *
 * ACH_SPEEDY ("Win in 2:00 or less") and its GOLD_TIME=120 s threshold
 * are the 3-world adventure's bar. The fastest possible 24-level
 * campaign run is bounded below by the sum of the levels' gold pars —
 * 801 s (13:21) with current data — so no legitimate full-campaign win
 * can ever unlock it.
 *
 * Fix: derive the threshold from the campaign data — campaignSpeedyTime()
 * = sum of all levels' gold pars — use it for ACH_SPEEDY (desc computed
 * from the data) and for the campaign-scope medal time lines.
 * Usage: node tests/test-pp76.js (wired into run-all.js as pp76).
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
    bestZone: [8, 8, 8], lifetimeFish: 24, wins: 1, bestTime: 0, ach: {},
    unlockedWorld: 6, schemaVersion: 3, worldBest: {}, levels: {},
    cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}
/* Sum of gold pars across the campaign, from the level data itself
 * (Worlds 1-3 have no measured par, so normalizeLevel's 120 s default
 * applies — the same rule the game uses). */
function goldParSum(g) {
  let sum = 0;
  g.campaign.worlds.forEach((w) => {
    w.levels.forEach((file) => {
      const lv = g.levelById(file.replace(/\.json$/, ''));
      sum += (lv.par && lv.par.goldTime) || 120;
    });
  });
  return sum;
}

console.log('PP-76 — Speedy must be rebalanced against the complete campaign');

check('the gold-par sum is the fastest possible campaign time (and it is far above 2:00)', () => {
  const h = loadGame({ save: unlockedSave() });
  const sum = goldParSum(h.game);
  assert.ok(sum > 120, 'setup: gold-par sum should exceed the legacy 2:00 (' + sum + ' s)');
  assert.equal(sum, 801, 'gold-par sum changed — update the expectations below (got ' + sum + ' s)'); // WS-CAMP78B: +154 s from the six W7/W8 pars (22+30+27+21+27+27)
});

check('a gold-standard campaign win unlocks Speedy', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGame();
  G.time = 400; G.hearts = 3; G.tookDamage = false; G.runInvalid = false;
  g.winGame();
  assert.equal(g.save.ach.ACH_SPEEDY, true,
    'a 400 s campaign win (faster than the 801 s gold-par sum) did not unlock Speedy');
});

check('a slow campaign win does not unlock Speedy', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGame();
  G.time = 900; G.hearts = 3; G.tookDamage = false; G.runInvalid = false;
  g.winGame();
  assert.equal(g.save.ach.ACH_SPEEDY, undefined, 'a 900 s win must not unlock Speedy');
});

check('the Speedy description names the campaign threshold', () => {
  const h = loadGame({ save: unlockedSave() });
  const speedy = h.game.ACHIEVEMENTS.find((a) => a.id === 'ACH_SPEEDY');
  assert.ok(speedy, 'setup: ACH_SPEEDY missing');
  assert.ok(/13:21/.test(speedy.desc), 'Speedy desc must name the 13:21 campaign threshold (got "' + speedy.desc + '")');
  assert.ok(!/2:00/.test(speedy.desc), 'Speedy desc must not still promise 2:00');
});

check('campaign medal lines name real gold/silver campaign time thresholds', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGame();
  G.time = 400; G.fish = 207;
  const lines = g.medalLines('campaign').join(' | ');
  assert.ok(/13:21/.test(lines), 'campaign lines must name the 13:21 gold time (got "' + lines + '")');
  assert.ok(!/arrive after the first measured/.test(lines), 'campaign lines must not defer time medals');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-76 CHECKS PASSED');
