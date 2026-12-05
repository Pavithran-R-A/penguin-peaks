'use strict';
/* WS-PPREPRO — PP-48 (brief PP-44): W4 incorrectly awards legacy
 * 24-fish adventure completionist achievements.
 * REPRO ONLY. Standalone, NOT wired into tests/run-all.js.
 * Run: node tests/test-pp48-repro.js   (expect FAILs on d310b59)
 *
 * Evidence: app/index.html:3563-3564 (fish pickup, mode-independent):
 *   if(G.zoneFish[f.zone-1]>=8)unlockAch('ACH_WORLD_FEAST');
 *   if(G.fish>=24)unlockAch('ACH_COMPLETIONIST');
 * Because PP-47 misclassifies every W4/W5 fish as zone 3, 8 W4 fish
 * satisfy "all 8 fish in a single world" and 24 W4/W5 fish satisfy
 * "all 24 fish in a single run" — even though neither is the 24-fish
 * adventure (W1-3) run the achievements describe (ACHIEVEMENTS :2209-2210).
 * Committed proof-w4.json save block shows both achievements true
 * after a W4-only completionist run. Fix acceptance: FEAST/COMPLETIONIST
 * award only on genuine adventure (W1-3) fish; W4/W5 runs award only
 * their own scoped achievements (cf. ACH_BLIZZARD_RIDGE / ACH_RIDGE_SECRETS).
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

const FPS = 60;
let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function unlockedSave() {
  return JSON.stringify({
    bestZone: [0, 0, 0], lifetimeFish: 0, wins: 0, bestTime: 0, ach: {},
    unlockedWorld: 5, schemaVersion: 3, worldBest: { 1: null, 2: null, 3: null },
    levels: {}, cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}
function collectWorld(h, world, max) {
  const g = h.game, G = g.G;
  const fish = g.fishes.filter((f) => { const lv = g.levelById(f.levelId); return lv && lv.world === world; });
  let n = 0;
  for (const f of fish) {
    if (max !== undefined && n >= max) break;
    if (f.taken) continue;
    G.pos.set(f.mesh.position.x, f.mesh.position.y - 0.9, f.mesh.position.z);
    G.vel.set(0, 0, 0);
    h.runFrames(2, 1 / FPS);
    n++;
  }
  return n;
}

console.log('PP-48 (brief PP-44) repro — W4 awards legacy completionist achievements');

check('8 W4 fish in one adventure run must NOT award ACH_WORLD_FEAST (a W1-3 world achievement)', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game;
  g.startGame();
  assert.strictEqual(collectWorld(h, 4, 8), 8, 'collected 8 W4 fish');
  assert.strictEqual(g.save.ach.ACH_WORLD_FEAST, undefined,
    'ACH_WORLD_FEAST unlocked after 8 World-4 fish (no World 1-3 fish collected)');
});

check('25 W4 fish in one run must NOT award ACH_COMPLETIONIST (all 24 adventure fish)', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game;
  g.startGame();
  assert.strictEqual(collectWorld(h, 4), 25, 'collected all 25 W4 fish');
  assert.strictEqual(g.save.ach.ACH_COMPLETIONIST, undefined,
    'ACH_COMPLETIONIST unlocked after a W4-only run (G.fish=' + g.G.fish + ', zero W1-3 fish)');
});

console.log(failures ? ('PP-48 REPRODUCED: ' + failures + ' check(s) failing — defect present') : 'PP-48 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
