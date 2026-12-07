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

check('the registry IS the manifest: 24 levels, 8 worlds, manifest order', () => {
  const h = loadGame();
  const g = h.game;
  const m = g.campaign;
  assert.strictEqual(m.worlds.length, 8, 'manifest worlds');
  const ids = m.worlds.flatMap((w) => w.levels.map((f) => f.replace('.json', '')));
  assert.strictEqual(ids.length, 24, 'manifest levels');
  assert.strictEqual(g.builtLevels.length, 24, 'builtLevels must hold all 24 levels');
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

check('totals and names come from level data: 207 fish, 26/26/26/25/26/24/27/27', () => {
  const h = loadGame();
  const g = h.game;
  assert.strictEqual(g.totalFish(), 207, 'totalFish');
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7, 8].map((w) => g.worldFishTotal(w)), [26, 26, 26, 25, 26, 24, 27, 27], 'worldFishTotal');
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7, 8].map((w) => g.worldName(w)),
    ['Sunset Shallows', 'Crab Crossing', 'Flag Peak', 'Crystal Caverns', 'Blizzard Ridge', 'Aurora Isles', 'Frozen Kingdom', 'The Last Summit'], 'worldName');
  assert.strictEqual(g.fishes.length, 207, 'live fish count');
});

check('navigation follows the level fields: next/prev/isFinalLevel/worldOfLevel', () => {
  const h = loadGame();
  const g = h.game;
  assert.strictEqual(g.nextLevel('world4-level1').id, 'world4-level2', 'W4 L1 next');
  assert.strictEqual(g.nextLevel('world4-level2').id, 'world4-level3', 'W4 L2 next');
  assert.strictEqual(g.nextLevel('world4-level3'), null, 'W4 L3 next must be null');
  assert.strictEqual(g.prevLevel('world4-level3').id, 'world4-level2', 'W4 L3 prev');
  assert.strictEqual(g.prevLevel('world4-level1'), null, 'W4 L1 prev must be null');
  /* WS-CAMP123: World 1 is no longer single-level — L1 chains to L2. */
  assert.strictEqual(g.nextLevel('world1-level1').id, 'world1-level2', 'W1 L1 next is L2');
  assert.strictEqual(g.nextLevel('world1-level2').id, 'world1-level3', 'W1 L2 next is L3');
  assert.strictEqual(g.nextLevel('world1-level3'), null, 'W1 L3 next must be null');
  assert.strictEqual(g.prevLevel('world1-level2').id, 'world1-level1', 'W1 L2 prev is L1');
  assert.strictEqual(g.prevLevel('world1-level1'), null, 'W1 L1 prev must be null');
  assert.strictEqual(g.nextLevel('bogus'), null, 'unknown id next must be null');
  assert.strictEqual(g.isFinalLevel('world4-level3'), true, 'W4 L3 is final');
  assert.strictEqual(g.isFinalLevel('world6-level3-the-long-night'), true, 'W6 L3 is final');
  assert.strictEqual(g.isFinalLevel('world4-level1'), false, 'W4 L1 is not final');
  assert.strictEqual(g.isFinalLevel('world1-level1'), false, 'W1 L1 is not final');
  assert.strictEqual(g.isFinalLevel('world1-level3'), true, 'W1 L3 is final');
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
  /* WS-REZ: the strip is continuous now (z-order == manifest order,
     shared entry pads between consecutive levels) — sample each
     world's L1 at its second platform's centre (never a shared pad),
     from the level data, with the current level set far away so the
     current-wins rule cannot interfere. */
  const zOf = (id) => g.levelById(id).platforms[1].z;
  G.levelId = 'world6-level3-the-long-night';
  assert.strictEqual(g.levelAtZ(zOf('world1-level1')).id, 'world1-level1', 'levelAtZ W1');
  assert.strictEqual(g.levelAtZ(zOf('world3-level1')).id, 'world3-level1', 'levelAtZ W3');
  assert.strictEqual(g.levelAtZ(zOf('world4-level1')).id, 'world4-level1', 'levelAtZ W4 L1');
  assert.strictEqual(g.levelAtZ(zOf('world5-level1-first-gust')).id, 'world5-level1-first-gust', 'levelAtZ W5 L1');
  assert.strictEqual(g.levelAtZ(zOf('world6-level1-first-light')).id, 'world6-level1-first-light', 'levelAtZ W6 L1');
  /* No internal gaps remain (the old W1/W2 gap at -38 closed when the
     expansion levels filled the strip) — only outside the strip is
     null: south of the first platform edge, north of the last. */
  let stripMin = Infinity, stripMax = -Infinity;
  g.builtLevels.forEach((b) => {
    b.level.platforms.forEach((p) => {
      stripMin = Math.min(stripMin, p.z - p.d / 2);
      stripMax = Math.max(stripMax, p.z + p.d / 2);
    });
  });
  assert.strictEqual(g.levelAtZ(stripMax + 5), null, 'levelAtZ south of the strip must be null');
  assert.strictEqual(g.levelAtZ(stripMin - 5), null, 'levelAtZ north of the strip must be null');
  // Overlap: the current level wins inside its own range even when a
  // northern level also contains the z (the W1-L3/W2-L1 shared entry
  // pad, centred on W1-L3's goal — from the level data).
  const padZ = g.levelById('world1-level3').goal.z;
  G.levelId = 'world1-level3';
  assert.strictEqual(g.levelAtZ(padZ).id, 'world1-level3', 'levelAtZ overlap: current level wins');
  G.levelId = 'world1-level1';
  assert.strictEqual(g.levelAtZ(padZ).id, 'world2-level1', 'levelAtZ overlap: northernmost otherwise');
});

check('PP-69: fish-count derivations read level data, not the legacy zoneFish/bestZone arrays', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  // The per-level sum is the authority: a record or a live run counts
  // even when the legacy arrays say nothing — and a live zoneFish
  // claim alone never counts (objectiveFish is the current level's
  // live count). The legacy bestZone array survives only as a compat
  // max inside worldBestFish (a v3 save can hold bestZone 8 with no
  // per-level record yet), so it is asserted separately, not here.
  g.save.levels = {}; g.save.bestZone = [0, 0, 0]; G.levelFish = {};
  assert.strictEqual(g.worldBestFish(1), 0, 'worldBestFish(1) non-zero with no record, no live run, no legacy best');
  g.save.levels = { 'world1-level1': { bestFish: 8, bestTime: 30, medal: 'gold', secretsFound: [], completed: true } };
  assert.strictEqual(g.worldBestFish(1), 8, 'worldBestFish(1) did not read the per-level record');
  // The sum is over ALL of the world's levels, not levels[0] only:
  // World 4's three per-level records add up (the old w<=3 branch
  // read only the first level — the exact PP-69 defect).
  g.save.levels = {
    'world4-level1': { bestFish: 8, bestTime: 30, medal: 'gold', secretsFound: [], completed: true },
    'world4-level2': { bestFish: 7, bestTime: 30, medal: 'gold', secretsFound: [], completed: true },
    'world4-level3': { bestFish: 9, bestTime: 30, medal: 'gold', secretsFound: [], completed: true },
  };
  assert.strictEqual(g.worldBestFish(4), 24, 'worldBestFish(4) did not sum the per-level records');
  // A live run counts even with no record — and a zoneFish claim alone
  // never does (objectiveFish is the current level's live count).
  g.save.levels = {}; G.levelFish = { 'world1-level1': 5 };
  assert.strictEqual(g.worldBestFish(1), 5, 'worldBestFish(1) did not read the live levelFish');
  g.startGameAtWorld(1);
  G.levelFish = { 'world1-level1': 5 }; G.zoneFish = [8, 0, 0];
  assert.strictEqual(g.objectiveFish(), 5, 'objectiveFish() still reads zoneFish for World 1');
});

check('PP-69: winWorld fish counts read levelFish, not zoneFish, in World 1', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGameAtWorld(1);
  G.levelFish = { 'world1-level1': 8 }; G.zoneFish = [0, 0, 0]; G.time = 30;
  g.winWorld();
  assert.ok(g.save.worldBest[1], 'worldBest[1] missing');
  assert.strictEqual(g.save.worldBest[1].fish, 8, 'worldBest[1].fish is ' + g.save.worldBest[1].fish + ' (zoneFish said 0)');
  assert.strictEqual(g.save.worldBest[1].time, 30, 'worldBest[1].time');
});

check('PP-69: goalName derives the flag from the goal-flag data, not a hardcoded level id', () => {
  const h = loadGame();
  const g = h.game;
  assert.strictEqual(g.goalName(g.levelById('world1-level1')), 'Checkpoint 1', 'W1 goalName');
  assert.strictEqual(g.goalName(g.levelById('world2-level1')), 'Checkpoint 5', 'W2 goalName'); // WS-CAMP123: CP2 is now the 5th checkpoint (3 annex checkpoints precede it)
  assert.strictEqual(g.goalName(g.levelById('world3-level1')), 'the flag', 'W3 goalName');
  assert.strictEqual(g.goalName(g.levelById('world4-level1')), 'the goal', 'W4 L1 goalName');
  assert.strictEqual(g.goalName(g.levelById('world6-level3-the-long-night')), 'the goal', 'W6 L3 goalName');
  assert.strictEqual(g.goalName(null), 'the goal', 'goalName(null)');
});

check('PP-69: winGame text derives from the campaign-final level, not a hardcoded World 6 ending', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  G.time = 60;
  g.winGame();
  const t = h.elsById.winText.textContent;
  assert.ok(t.indexOf('The Summit') >= 0, 'winGame text does not name the final level: ' + t);
  assert.ok(t.indexOf('The Last Summit') >= 0, 'winGame text does not name the final world: ' + t);
  assert.ok(t.indexOf('Aurora Arch') < 0, 'winGame text still hardcodes the Aurora Arch: ' + t);
  assert.ok(t.indexOf('8 worlds') >= 0, 'winGame text does not carry the world count: ' + t);
});

if (failures) { console.log(`PP-55 runtime: ${failures} FAILURE(S)`); process.exitCode = 1; }
else console.log('PP-55 runtime: ALL PASS');
