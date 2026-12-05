'use strict';
/* WS-PPREPRO — PP-50 (brief PP-46): invalid runs can improve
 * time-dependent medals despite best-time protection.
 * REPRO ONLY. Standalone, NOT wired into tests/run-all.js.
 * Run: node tests/test-pp50-repro.js   (expect FAILs on d310b59)
 *
 * Evidence: src/saveStore.js recordLevelRun() (:2120-2136, inlined
 * app/index.html:2120-2136): bestTime IS gated — `if (run.valid &&
 * run.time > 0 && ...)` — but bestFish and medal are NOT:
 *   if (run.fish > rec.bestFish) rec.bestFish = run.fish;
 *   if ((rank[run.medal]||0) > (rank[rec.medal]||0)) rec.medal = run.medal;
 * A medal is time-dependent (w4Medal/w5Medal, :1651-1671: gold needs
 * all fish AND the gold par time), so an interrupted run whose clock
 * lost sim time can earn a gold medal it did not legitimately run,
 * and that medal persists even though its time is (correctly) not
 * recorded as a best. completeW4Level/completeW5Level (:1685/:1707)
 * pass valid:!G.runInvalid into recordLevelRun, so the invalid flag
 * arrives — it is just ignored for fish/medal.
 * Fix acceptance: when run.valid is false, bestFish/medal/secrets must
 * not improve either (or medal must be recomputed only from valid
 * runs); bestTime protection (already correct) stays.
 */
const assert = require('node:assert/strict');
const { SaveStore, defaultSave } = require('../src/saveStore');
const { loadGame } = require('./harness');

const FPS = 60;
let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function memStorage() {
  const store = {};
  return {
    getItem(k) { return k in store ? store[k] : null; },
    setItem(k, v) { store[k] = String(v); },
    removeItem(k) { delete store[k]; },
  };
}
function unlockedSave() {
  return JSON.stringify({
    bestZone: [8, 8, 8], lifetimeFish: 24, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: 4, schemaVersion: 3, worldBest: { 1: null, 2: null, 3: { time: 100, fish: 8 } },
    levels: {}, cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}

console.log('PP-50 (brief PP-46) repro — invalid runs improve medals/fish');

check('CONTROL: an invalid run does NOT improve bestTime (protection exists)', () => {
  const ss = new SaveStore(memStorage());
  const data = defaultSave();
  ss.recordLevelRun(data, 'world4-level1', { fish: 5, time: 100, medal: 'bronze', secretsFound: [], completed: true, valid: true });
  ss.recordLevelRun(data, 'world4-level1', { fish: 8, time: 1, medal: 'gold', secretsFound: [], completed: true, valid: false });
  assert.strictEqual(data.levels['world4-level1'].bestTime, 100,
    'bestTime became ' + data.levels['world4-level1'].bestTime + ' from an invalid run');
});

check('an invalid run must NOT improve bestFish', () => {
  const ss = new SaveStore(memStorage());
  const data = defaultSave();
  ss.recordLevelRun(data, 'world4-level1', { fish: 5, time: 100, medal: 'bronze', secretsFound: [], completed: true, valid: true });
  ss.recordLevelRun(data, 'world4-level1', { fish: 8, time: 1, medal: 'gold', secretsFound: [], completed: true, valid: false });
  assert.strictEqual(data.levels['world4-level1'].bestFish, 5,
    'bestFish became ' + data.levels['world4-level1'].bestFish + ' from an invalid run');
});

check('an invalid run must NOT improve the medal (gold earned on a 1s stalled clock)', () => {
  const ss = new SaveStore(memStorage());
  const data = defaultSave();
  ss.recordLevelRun(data, 'world4-level1', { fish: 5, time: 100, medal: 'bronze', secretsFound: [], completed: true, valid: true });
  ss.recordLevelRun(data, 'world4-level1', { fish: 8, time: 1, medal: 'gold', secretsFound: [], completed: true, valid: false });
  assert.strictEqual(data.levels['world4-level1'].medal, 'bronze',
    'medal became ' + data.levels['world4-level1'].medal + ' from an invalid run');
});

check('game path: completing a W4 level with runInvalid=true must NOT store a gold medal', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  const lv = g.w4LevelById(G.levelId);
  G.runInvalid = true;
  G.levelFish[lv.id] = lv.fish.length; // all 8 fish
  G.time = 5; G.levelStartTime = 0; // 5s < gold par 20s -> gold medal
  G.pos.set(lv.goal.x, lv.goal.top, lv.goal.z);
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  const rec = g.save.levels[lv.id];
  assert.ok(rec, 'no per-level record written');
  assert.notStrictEqual(rec.medal, 'gold',
    'invalid W4 level completion stored medal=' + rec.medal + ' (bestTime ' + rec.bestTime + ')');
});

console.log(failures ? ('PP-50 REPRODUCED: ' + failures + ' check(s) failing — defect present') : 'PP-50 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
