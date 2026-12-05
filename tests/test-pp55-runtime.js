'use strict';
/* PP-55 — generic campaign runtime: the progression system is driven
 * by the campaign manifest, not by per-world code. There is one
 * registry (ALL_LEVELS, manifest order), one builder set, one
 * completion path (completeLevel), one medal rule (medalFor), one
 * theme rule (themeFor), one level-from-position rule (levelAtZ) and
 * one navigation rule (next/prev from the level fields). No
 * completeW4/W5/W6Level, no w4/w5/w6LevelById/Medal/Theme, no
 * LEVELS_W4/W5/W6 or BUILT_LEVELS_W4/W5/W6 anywhere in the game.
 *
 * This test pins the generic surface; the per-world wiring tests
 * (w4/w5/w6-wiring) pin the behaviour through the same functions.
 * Usage: node tests/test-pp55-runtime.js (wired into run-all.js as
 * pp55runtime).
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-55 generic campaign runtime');

check('the registry IS the manifest: 12 levels, 6 worlds, manifest order', () => {
  const h = loadGame();
  const g = h.game;
  const m = g.campaign;
  assert.strictEqual(m.worlds.length, 6, 'manifest worlds');
  const ids = m.worlds.flatMap((w) => w.levels.map((f) => f.replace('.json', '')));
  assert.strictEqual(ids.length, 12, 'manifest levels');
  assert.strictEqual(g.builtLevels.length, 12, 'builtLevels must hold all 12 levels');
  assert.deepStrictEqual(g.builtLevels.map((b) => b.level.id), ids, 'built order is not manifest order');
  ids.forEach((id) => assert.ok(g.levelById(id), 'levelById misses manifest id ' + id));
  assert.strictEqual(g.levelById('world9-level9'), null, 'unknown id must resolve to null');
  assert.strictEqual(m.targetLevels, 24, 'manifest tracks the 24-level target');
  assert.strictEqual(m.targetWorlds, 8, 'manifest tracks the 8-world target');
});

check('per-world functions are gone from the runtime surface (compat aliases only)', () => {
  const h = loadGame();
  const g = h.game;
  assert.strictEqual(g.builtLevelsW4, undefined, 'builtLevelsW4 still exported');
  assert.strictEqual(g.builtLevelsW5, undefined, 'builtLevelsW5 still exported');
  assert.strictEqual(g.builtLevelsW6, undefined, 'builtLevelsW6 still exported');
  assert.strictEqual(g.w6LevelById, undefined, 'w6LevelById still exported');
  assert.strictEqual(g.completeW4Level, undefined, 'completeW4Level still exported');
  assert.strictEqual(g.w4Medal, undefined, 'w4Medal still exported');
  assert.strictEqual(g.w5Theme, undefined, 'w5Theme still exported');
  // The frozen pp50 repro test calls g.w4LevelById at runtime, so the
  // compat aliases stay — as the same function, not per-world code.
  assert.strictEqual(g.w4LevelById, g.levelById, 'w4LevelById alias is not levelById');
  assert.strictEqual(g.w5LevelById, g.levelById, 'w5LevelById alias is not levelById');
});

check('totals and names come from level data: 99 fish, 8/8/8/25/26/24', () => {
  const h = loadGame();
  const g = h.game;
  assert.strictEqual(g.totalFish(), 99, 'totalFish');
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6].map((w) => g.worldFishTotal(w)), [8, 8, 8, 25, 26, 24], 'worldFishTotal');
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6].map((w) => g.worldName(w)),
    ['Sunset Shallows', 'Crab Crossing', 'Flag Peak', 'Crystal Caverns', 'Blizzard Ridge', 'Aurora Isles'], 'worldName');
  assert.strictEqual(g.fishes.length, 99, 'live fish count');
});

check('navigation follows the level fields: next/prev/isFinalLevel/worldOfLevel', () => {
  const h = loadGame();
  const g = h.game;
  assert.strictEqual(g.nextLevel('world4-level1').id, 'world4-level2', 'W4 L1 next');
  assert.strictEqual(g.nextLevel('world4-level2').id, 'world4-level3', 'W4 L2 next');
  assert.strictEqual(g.nextLevel('world4-level3'), null, 'W4 L3 next must be null');
  assert.strictEqual(g.prevLevel('world4-level3').id, 'world4-level2', 'W4 L3 prev');
  assert.strictEqual(g.prevLevel('world4-level1'), null, 'W4 L1 prev must be null');
  assert.strictEqual(g.nextLevel('world1-level1'), null, 'single-level world next must be null');
  assert.strictEqual(g.prevLevel('world1-level1'), null, 'single-level world prev must be null');
  assert.strictEqual(g.nextLevel('bogus'), null, 'unknown id next must be null');
  assert.strictEqual(g.isFinalLevel('world4-level3'), true, 'W4 L3 is final');
  assert.strictEqual(g.isFinalLevel('world6-level3-the-long-night'), true, 'W6 L3 is final');
  assert.strictEqual(g.isFinalLevel('world4-level1'), false, 'W4 L1 is not final');
  assert.strictEqual(g.isFinalLevel('world1-level1'), true, 'single-level world is final');
  assert.strictEqual(g.worldOfLevel('world5-level2-shelter-run'), 5, 'worldOfLevel W5 L2');
  assert.strictEqual(g.worldOfLevel('world6-level1-first-light'), 6, 'worldOfLevel W6 L1');
  assert.strictEqual(g.worldOfLevel('bogus'), null, 'worldOfLevel unknown must be null');
});

check('medalFor: gold needs all fish + gold par; silver all-but-1 + silver par; else bronze', () => {
  const h = loadGame();
  const g = h.game;
  const w4l1 = g.levelById('world4-level1'); // par 20/21, 8 fish
  assert.strictEqual(g.medalFor(w4l1, 8, 20), 'gold', 'W4 L1 gold at par');
  assert.strictEqual(g.medalFor(w4l1, 8, 20.1), 'silver', 'W4 L1 over gold par drops to silver');
  assert.strictEqual(g.medalFor(w4l1, 7, 21), 'silver', 'W4 L1 silver at par');
  assert.strictEqual(g.medalFor(w4l1, 7, 21.1), 'bronze', 'W4 L1 over silver par drops to bronze');
  assert.strictEqual(g.medalFor(w4l1, 6, 10), 'bronze', 'W4 L1 short of fish is bronze');
  const w1 = g.levelById('world1-level1'); // no par: default 120/180
  assert.strictEqual(g.medalFor(w1, 8, 120), 'gold', 'W1 default gold par');
  assert.strictEqual(g.medalFor(w1, 7, 180), 'silver', 'W1 default silver par');
  assert.strictEqual(g.medalFor(w1, 8, 180.1), 'bronze', 'W1 over default silver par is bronze');
});

check('themeFor: per-level theme over the sunset default; levelAtZ: position resolves the level', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  assert.strictEqual(g.themeFor(g.levelById('world4-level1')).music, 'crystal-caverns', 'W4 theme');
  assert.strictEqual(g.themeFor(g.levelById('world5-level1-first-gust')).music, 'blizzard-ridge', 'W5 theme');
  assert.strictEqual(g.themeFor(g.levelById('world6-level1-first-light')).music, 'aurora-isles', 'W6 theme');
  assert.strictEqual(g.themeFor(g.levelById('world1-level1')).music, undefined, 'W1 carries no theme override');
  assert.strictEqual(g.themeFor(g.levelById('world1-level1')).sunIntensity, 2.0, 'W1 theme is the sunset render values');
  g.applyTheme(g.themeFor(g.levelById('world1-level1')));
  assert.strictEqual(G.musicTrack, 'sunset', 'applyTheme of the sunset theme plays the sunset track');
  assert.strictEqual(g.levelAtZ(-20).id, 'world1-level1', 'levelAtZ W1');
  assert.strictEqual(g.levelAtZ(-100).id, 'world3-level1', 'levelAtZ W3');
  assert.strictEqual(g.levelAtZ(-130).id, 'world4-level1', 'levelAtZ W4 L1');
  assert.strictEqual(g.levelAtZ(-300).id, 'world5-level1-first-gust', 'levelAtZ W5 L1');
  assert.strictEqual(g.levelAtZ(-500).id, 'world6-level1-first-light', 'levelAtZ W6 L1');
  assert.strictEqual(g.levelAtZ(-38), null, 'levelAtZ in the W1/W2 gap must be null');
  // Overlap: the current level wins inside its own range even when a
  // northern level also contains the z (the W3/W4 entry-pad overlap).
  G.levelId = 'world3-level1';
  assert.strictEqual(g.levelAtZ(-120).id, 'world3-level1', 'levelAtZ overlap: current level wins');
  G.levelId = 'world1-level1';
  assert.strictEqual(g.levelAtZ(-120).id, 'world4-level1', 'levelAtZ overlap: northernmost otherwise');
});

if (failures) { console.log(`PP-55 runtime: ${failures} FAILURE(S)`); process.exitCode = 1; }
else console.log('PP-55 runtime: ALL PASS');
