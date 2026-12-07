'use strict';
/* WS-PPREPRO — PP-54 (brief PP-50): collection totals hardcoded to 24.
 * REPRO ONLY. Standalone, NOT wired into tests/run-all.js.
 * Run: node tests/test-pp54-repro.js   (expect FAILs on d310b59)
 *
 * Evidence: app/index.html — totalBest() :2202 caps at 24
 *   Math.min(24, bestZone[0]+bestZone[1]+bestZone[2]);
 * collPct() :2203 divides by 24; HUD :101 'Collection 0/24', :143
 * '24 fish hidden across the three worlds', :1752/:2294/:3075/:3100
 * all render totalBest()+'/24'; GOLD_FISH=24 / ACH_COMPLETIONIST
 * 'all 24 fish' (:3082/:2210) are the same legacy constant. The game
 * now ships 207 fish (W1-3: 78, W4: 25, W5: 26, W6: 24, W7: 27, W8: 27 — counted live below),
 * and W4/W5 already have their own panel rows (W4 x/25, W5 x/26,
 * :2280-2293), so the /24 total is inconsistent with the panel it
 * sits in. Fix acceptance: totals derive from authoritative level
 * data (sum of fish across LEVELS+LEVELS_W4+LEVELS_W5 / manifest);
 * HUD, pause, win screen, collection panel and achievements all agree.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

const FPS = 60;
let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function freshSave() {
  return JSON.stringify({
    bestZone: [0, 0, 0], lifetimeFish: 0, wins: 0, bestTime: 0, ach: {},
    unlockedWorld: 5, schemaVersion: 3, worldBest: { 1: null, 2: null, 3: null },
    levels: {}, cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}
function collectOne(h, f) {
  const G = h.game.G;
  // WS-CAMP78: the teleport sweep crosses crab platforms — a real player
  // would dodge, but the sweep cannot. Top hearts up so incidental crab
  // hits cannot end the run mid-sweep (damage itself is covered by PP-12).
  G.hearts = 3;
  G.pos.set(f.mesh.position.x, f.mesh.position.y - 0.9, f.mesh.position.z);
  G.vel.set(0, 0, 0);
  h.runFrames(2, 1 / FPS);
}

console.log('PP-54 (brief PP-50) repro — collection totals hardcoded to 24');

check('the game ships 207 fish, so the campaign total is 207, not 24', () => {
  const h = loadGame({ save: freshSave() });
  const g = h.game;
  assert.strictEqual(g.fishes.length, 207, 'fishes.length is ' + g.fishes.length);
  const byWorld = [1, 2, 3, 4, 5, 6, 7, 8].map((w) =>
    g.fishes.filter((f) => { const lv = g.levelById(f.levelId); return lv && lv.world === w; }).length);
  assert.deepStrictEqual(byWorld, [26, 26, 26, 25, 26, 24, 27, 27], 'fish per world ' + JSON.stringify(byWorld));
});

check('collecting only the 24 legacy fish must NOT show 100% collection', () => {
  const h = loadGame({ save: freshSave() });
  const g = h.game, G = g.G;
  g.startGame();
  // Collect exactly the 24 W1-3 Level 1 fish (the old 3-world campaign total).
  const legacy = g.fishes.filter((f) => { const lv = g.levelById(f.levelId); return lv && lv.world <= 3 && lv.level === 1; });
  assert.strictEqual(legacy.length, 24);
  legacy.forEach((f) => collectOne(h, f));
  assert.strictEqual(G.fish, 24, 'G.fish=' + G.fish);
  assert.ok(g.collPct() < 100, 'collPct() is ' + g.collPct() + '% after 24/207 fish (expected ~12%)');
  assert.strictEqual(g.totalBest(), 24, 'sanity: totalBest()=' + g.totalBest());
});

check('collecting all 207 fish must show totalBest 207 / 100%', () => {
  const h = loadGame({ save: freshSave() });
  const g = h.game;
  g.startGame();
  g.fishes.slice().forEach((f) => collectOne(h, f));
  assert.strictEqual(g.totalBest(), 207, 'totalBest() is ' + g.totalBest() + ' after all 207 fish');
  assert.strictEqual(g.collPct(), 100, 'collPct() is ' + g.collPct() + '%');
});

check('HUD collection text uses the campaign total, not /24', () => {
  const h = loadGame({ save: freshSave() });
  const g = h.game;
  g.startGame();
  g.fishes.slice(0, 1).forEach((f) => collectOne(h, f));
  const txt = h.elsById.hudColl.textContent;
  assert.ok(txt.indexOf('/207') >= 0, 'hudColl text is "' + txt + '" (expected "Collection 1/207 ...")');
});

console.log(failures ? ('PP-54 REPRODUCED: ' + failures + ' check(s) failing — defect present') : 'PP-54 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
