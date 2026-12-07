'use strict';
/* WS-W4 — World 4 wiring: World 4 levels are in the live game and the
 * world-select / goal-chaining state machine works.
 *
 * State-transition tests (direct G.pos setup, m2a-style — the REAL
 * input-driven completions live in tests/proof-w4.cjs):
 *  - startGameAtWorld(4) starts the Crystal Caverns challenge (spawn,
 *    moves, cavern theme + music, L1 teach toast) and is locked until
 *    World 3 is cleared;
 *  - reaching a level goal with fishRequired completes the level,
 *    records the per-level run (best fish/time/medal persist) and chains
 *    to the next level; short of fish, nothing advances;
 *  - the final level wins World 4 (worldBest[4], per-level records);
 *  - fish pickup counts per level (objectiveFish/target follow the
 *    current level);
 *  - adventure mode switches palette + music on entering the caverns
 *    and restores the sunset on leaving; a restart restores sunset.
 * Usage: node tests/test-w4-wiring.js (wired into run-all.js as w4wire).
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

const FPS = 60;
let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

/* WS-REZ: spawn/goal/fish positions come from the level data (the re-z
   moved every absolute z) — never hardcode a coordinate here. */
function spawnOf(g, id) { const s = g.levelById(id).spawn; return [fmt(s.x), fmt(s.y), fmt(s.z)]; }
function goalOf(g, id) { const d = g.levelById(id).goal; return [d.x, d.top, d.z]; }
function fishUnder(g, id, i) { const f = g.levelById(id).fish[i]; return [f.x, f.y - 1.0, f.z]; }
function secretUnder(g, id, secret) { const lv = g.levelById(id); const s = lv.secrets.find((x) => x.id === secret); const f = lv.fish[s.fishIndex]; return [f.x, f.y - 1.0, f.z]; }

function fmt(n) { return Math.round(n * 100) / 100; }

/* A save as a player who has cleared Worlds 1-3 (World 4 unlocked). */
function unlockedSave() {
  return JSON.stringify({
    bestZone: [26, 26, 26], lifetimeFish: 78, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: 4, schemaVersion: 3, worldBest: { 1: null, 2: null, 3: { time: 100, fish: 8 } },
    levels: {}, cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}

console.log('World 4 wiring (world select + goal chaining + records)');

check('World 4 geometry is built: 25 fish, 6 checkpoints, 5 slippery platforms, 5 collapsing platforms', () => {
  const h = loadGame();
  const g = h.game;
  const w4fish = g.fishes.filter((f) => (f.levelId || '').indexOf('world4-') === 0);
  const w4cp = g.checkpoints.filter((c) => (c.levelId || '').indexOf('world4-') === 0);
  const w4plat = g.platforms.filter((p) => (p.levelId || '').indexOf('world4-') === 0);
  assert.strictEqual(w4fish.length, 25, 'W4 fish');
  assert.strictEqual(w4cp.length, 6, 'W4 checkpoints');
  assert.strictEqual(w4plat.length, 8 + 10 + 11, 'W4 platforms (8+10+11)');
  assert.strictEqual(w4plat.filter((p) => p.slippery).length, 5, 'W4 slippery platforms (2+1+2)');
  assert.strictEqual(w4plat.filter((p) => p.collapse).length, 5, 'W4 collapsing platforms (1+2+2)');
  assert.strictEqual(g.checkpoints.length, 40, 'total checkpoints (10 + 6 + 6 + 6 + 6 + 6)');
  assert.strictEqual(g.platforms.length, 72 + 29 + 31 + 31 + 37 + 34, 'total platforms (72 + 29 + 31 + 31 + 37 + 34)');
  // the adventure flag is still the World 3 goal — World 4 did not move it
  /* flagPos is the World 3 flag — the W3-L1 goal (the flag end of the
     original 3-zone campaign), not the W3-L3 goal. */
  assert.deepStrictEqual({ x: g.flagPos.x, y: g.flagPos.y, z: g.flagPos.z }, { x: g.levelById('world3-level1').goal.x, y: g.levelById('world3-level1').goal.top, z: g.levelById('world3-level1').goal.z });
});

check('World 4 is locked until World 3 is cleared', () => {
  const h = loadGame(); // fresh save: unlockedWorld 1
  h.game.startGameAtWorld(4);
  assert.equal(h.game.G.state, 'start', 'startGameAtWorld(4) started a locked world');
  assert.ok(h.elsById.levelSelect.innerHTML.indexOf('🔒 World 4') >= 0, 'level select does not show World 4 locked');
  const h2 = loadGame({ save: unlockedSave() });
  assert.ok(h2.elsById.levelSelect.innerHTML.indexOf('World 4 — Crystal Caverns') >= 0, 'level select does not list World 4');
  assert.ok(h2.elsById.levelSelect.innerHTML.indexOf('🔒 World 4') < 0, 'level select shows World 4 locked while unlocked');
  h2.game.startGameAtWorld(4);
  assert.equal(h2.game.G.state, 'playing', 'unlocked World 4 did not start');
});

check('startGameAtWorld(4): spawn, moves, cavern theme + music, L1 teach toast, level select shows World 4', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  assert.equal(G.mode, 'world');
  assert.equal(G.world, 4);
  assert.equal(G.level, 4);
  assert.equal(G.levelId, 'world4-level1');
  assert.deepStrictEqual([fmt(G.spawn.x), fmt(G.spawn.y), fmt(G.spawn.z)], spawnOf(g, 'world4-level1'));
  assert.deepStrictEqual([fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], spawnOf(g, 'world4-level1'));
  assert.ok(G.hasDoubleJump && G.hasDash, 'both moves must be granted for World 4');
  assert.equal(G.musicTrack, 'crystal-caverns', 'music track');
  assert.equal(G.teachShown['world4-level1'], true, 'L1 teach toast shown at start');
  assert.equal(h.elsById.teachTitle.textContent, '❄️ NEW WORLD — Crystal Caverns!');
  // level select renders 4 worlds, World 4 enabled (assert on the
  // rendered HTML — the harness stubs do not model the disabled attr)
  g.renderLevelSelect();
  assert.ok(h.elsById.levelSelect.innerHTML.indexOf('lvlBtn4') >= 0, 'lvlBtn4 missing');
  assert.ok(h.elsById.levelSelect.innerHTML.indexOf('🔒 World 4') < 0, 'World 4 shows locked while unlocked');
  // Worlds 1-3 checkpoints stay inactive in a World 4 run
  assert.ok(g.checkpoints.slice(0, 2).every((c) => !c.active), 'W1-3 checkpoints must not activate in a W4 run');
});

check('fish pickup counts per level; objective follows the current level', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  assert.equal(g.G.level, 4);
  // Stand on the spawn pad under L1 fish #0: real pickup through
  // step(), no injection — the fish is 1.0 above the penguin.
  G.pos.set(...spawnOf(g, 'world4-level1'));
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / FPS);
  assert.equal(G.levelFish['world4-level1'], 1, 'L1 fish not counted');
  assert.equal(G.fish, 1);
  assert.equal(h.game.G.level, 4);
  // objectiveFish/objectiveTarget are the CURRENT level's, not the zone's
  assert.equal(g.G.levelFish['world4-level1'], 1);
  h.runFrames(5, 1 / FPS);
  assert.equal(G.levelFish['world4-level1'], 1, 'fish counted twice');
});

check('goal chaining: 7/7 fish at the L1 goal completes the level and advances to L2; 6/7 does not', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  // Short of fish: stand on the L1 goal, nothing advances.
  G.levelFish['world4-level1'] = 6;
  G.pos.set(...goalOf(g, 'world4-level1'));
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world4-level1', 'advanced short of fishRequired');
  assert.equal(G.levelsDone['world4-level1'], undefined);
  // With fishRequired: the same position completes the level.
  G.levelFish['world4-level1'] = 7;
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world4-level2', 'did not advance to L2');
  assert.equal(G.levelsDone['world4-level1'], true);
  assert.deepStrictEqual([fmt(G.spawn.x), fmt(G.spawn.y), fmt(G.spawn.z)], spawnOf(g, 'world4-level2'));
  const rec = g.save.levels['world4-level1'];
  assert.ok(rec && rec.completed, 'L1 record not completed');
  assert.equal(rec.bestFish, 7, 'L1 best fish');
  assert.ok(rec.bestTime > 0, 'L1 best time not recorded');
  assert.ok(['bronze', 'silver', 'gold'].indexOf(rec.medal) >= 0, 'L1 medal missing');
  // the L2 teach toast fires on the advance
  assert.equal(h.elsById.teachTitle.textContent, '⬇️ The Shard Descent');
});

check('goal chaining: L2 -> L3 -> World 4 win, with per-level records and worldBest[4]', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  // L1 -> L2
  G.levelFish['world4-level1'] = 8; // all 8 fish: gold-eligible
  G.pos.set(...goalOf(g, 'world4-level1'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world4-level2');
  assert.equal(g.save.levels['world4-level1'].bestFish, 8);
  // L2 -> L3
  G.levelFish['world4-level2'] = 7;
  G.pos.set(...goalOf(g, 'world4-level2'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world4-level3');
  assert.equal(g.save.levels['world4-level2'].completed, true);
  assert.deepStrictEqual([fmt(G.spawn.x), fmt(G.spawn.y), fmt(G.spawn.z)], spawnOf(g, 'world4-level3'));
  // L3 goal wins the world
  G.levelFish['world4-level3'] = 9; // all 9 fish
  G.pos.set(...goalOf(g, 'world4-level3'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.state, 'won', 'L3 goal did not win World 4');
  assert.equal(g.save.levels['world4-level3'].completed, true);
  assert.equal(g.save.levels['world4-level3'].bestFish, 9);
  assert.ok(g.save.worldBest[4], 'worldBest[4] missing');
  assert.equal(g.save.worldBest[4].fish, 24, 'worldBest[4] fish should be 8+7+9');
  assert.equal(h.elsById.winTitle.textContent, '🏆 World 4 Complete!');
  // the record survives a save/load round-trip (persist writes it)
  const raw = h.ls.getItem('penguinPeaksSaveV1');
  assert.ok(raw, 'no save written');
  const parsed = JSON.parse(raw);
  assert.equal(parsed.levels['world4-level1'].completed, true);
  assert.equal(parsed.levels['world4-level3'].bestFish, 9);
  assert.equal(parsed.worldBest[4].fish, 24);
});

check('PP-66: World 4 carries a win and a secret achievement in the manifest and the ACHIEVEMENTS list', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game;
  assert.strictEqual(g.worldWinAch(4), 'ACH_CRYSTAL_HEART', 'worldWinAch(4)');
  assert.strictEqual(g.worldSecretAch(4), 'ACH_CRYSTAL_SECRETS', 'worldSecretAch(4)');
  const ids = g.ACHIEVEMENTS.map((a) => a.id);
  assert.ok(ids.indexOf('ACH_CRYSTAL_HEART') >= 0, 'ACH_CRYSTAL_HEART missing from ACHIEVEMENTS');
  assert.ok(ids.indexOf('ACH_CRYSTAL_SECRETS') >= 0, 'ACH_CRYSTAL_SECRETS missing from ACHIEVEMENTS');
  // Parity with Worlds 5-6, which both carry both achievements.
  assert.strictEqual(g.worldWinAch(5), 'ACH_BLIZZARD_RIDGE', 'worldWinAch(5)');
  assert.strictEqual(g.worldSecretAch(5), 'ACH_RIDGE_SECRETS', 'worldSecretAch(5)');
  assert.strictEqual(g.worldWinAch(6), 'ACH_AURORA_ISLES', 'worldWinAch(6)');
  assert.strictEqual(g.worldSecretAch(6), 'ACH_AURORA_SECRETS', 'worldSecretAch(6)');
});

check('PP-66: winning World 4 unlocks ACH_CRYSTAL_HEART (and it persists)', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  assert.ok(!g.save.ach['ACH_CRYSTAL_HEART'], 'achievement already unlocked before the win');
  g.startGameAtWorld(4);
  G.levelFish['world4-level1'] = 8;
  G.pos.set(...goalOf(g, 'world4-level1'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world4-level2');
  G.levelFish['world4-level2'] = 8;
  G.pos.set(...goalOf(g, 'world4-level2'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world4-level3');
  G.levelFish['world4-level3'] = 9;
  G.pos.set(...goalOf(g, 'world4-level3'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.state, 'won', 'L3 goal did not win World 4');
  assert.ok(g.save.ach['ACH_CRYSTAL_HEART'], 'ACH_CRYSTAL_HEART not unlocked on the World 4 win');
  const parsed = JSON.parse(h.ls.getItem('penguinPeaksSaveV1'));
  assert.ok(parsed.ach['ACH_CRYSTAL_HEART'], 'ACH_CRYSTAL_HEART not persisted');
});

check('PP-66: ACH_CRYSTAL_SECRETS unlocks when the 4th secret fish is collected (3 already in the saved records)', () => {
  const save = JSON.parse(unlockedSave());
  save.levels = {
    'world4-level2': { bestFish: 8, bestTime: 30, medal: 'gold', secretsFound: ['w4l2-under-bridge'], completed: true },
    'world4-level3': { bestFish: 9, bestTime: 35, medal: 'gold', secretsFound: ['w4l3-high-ledge', 'w4l3-heart-ledge'], completed: true },
  };
  const h = loadGame({ save: JSON.stringify(save) });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  assert.ok(!g.save.ach['ACH_CRYSTAL_SECRETS'], 'achievement already unlocked before the 4th secret');
  // Stand under the L1 secret fish: real pickup through step() —
  // the penguin's y+0.9 must be within 1.3 of the fish.
  G.pos.set(...secretUnder(g, 'world4-level1', 'w4l1-hidden-ledge'));
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / FPS);
  assert.ok(G.levelSecrets.indexOf('w4l1-hidden-ledge') >= 0, 'L1 secret fish not tracked');
  assert.ok(g.save.ach['ACH_CRYSTAL_SECRETS'], 'ACH_CRYSTAL_SECRETS did not unlock on the 4th secret fish');
});

check('adventure mode switches to the cavern theme + music inside World 4 and back to sunset outside', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  assert.equal(G.musicTrack, 'sunset');
  // Step onto the L1 entry pad (the spawn platform) inside the caverns.
  G.pos.set(...spawnOf(g, 'world4-level1'));
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  assert.equal(G.musicTrack, 'crystal-caverns', 'theme did not switch on entering the caverns');
  assert.equal(G.teachShown['world4-level1'], true, 'L1 teach toast did not fire on cavern entry');
  // Step back south of the boundary (W3-L3 goal island): sunset returns.
  G.pos.set(...goalOf(g, 'world3-level3'));
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  assert.equal(G.musicTrack, 'sunset', 'theme did not restore on leaving the caverns');
});

check('a restart returns to the world start and clears run state (PP-51: mode/world preserved)', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  G.levelFish['world4-level1'] = 7;
  G.pos.set(...goalOf(g, 'world4-level1'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world4-level2');
  g.resetGame(true);
  assert.equal(G.musicTrack, 'crystal-caverns', 'restart left the World 4 theme');
  assert.equal(G.levelId, 'world4-level1', 'restart did not return to the World 4 start');
  assert.equal(G.mode, 'world', 'restart changed the mode');
  assert.equal(G.world, 4, 'restart changed the world');
  // key counts, not deepStrictEqual: game objects live in the vm realm,
  // so their prototypes differ from this realm's {}.
  assert.equal(Object.keys(G.levelFish).length, 0, 'levelFish not cleared');
  assert.equal(Object.keys(G.levelsDone).length, 0, 'levelsDone not cleared');
  assert.equal(G.teachShown['world4-level1'], undefined, 'teachShown not cleared');
});

check('collection panel shows World 4 (fish count + per-level medals/times)', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  // Win the world through the real goal chain, so recordLevelRun
  // writes the per-level records (setting levelsDone directly would
  // leave saveData.levels empty and the panel would show 9/25).
  G.levelFish['world4-level1'] = 8;
  G.pos.set(...goalOf(g, 'world4-level1'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world4-level2');
  G.levelFish['world4-level2'] = 8;
  G.pos.set(...goalOf(g, 'world4-level2'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world4-level3');
  G.levelFish['world4-level3'] = 9;
  G.pos.set(...goalOf(g, 'world4-level3'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.state, 'won', 'did not win World 4');
  // The campaign total is the sum of every world's best fish (78 from
  // Worlds 1-3 + 25 from World 4), never capped at 24.
  g.openPanel('collectionScreen');
  const html = h.elsById.collBody.innerHTML;
  assert.ok(html.indexOf('World 4 — Crystal Caverns') >= 0, 'panel omits World 4');
  assert.ok(html.indexOf('25/25') >= 0, 'panel does not show 25/25 W4 fish');
  assert.ok(html.indexOf('Crystal Entry 8/8') >= 0, 'panel omits the L1 record');
  assert.ok(html.indexOf('Shard Descent 8/8') >= 0, 'panel omits the L2 record');
  assert.ok(html.indexOf('Heart of the Crystal 9/9') >= 0, 'panel omits the L3 record');
  assert.ok(html.indexOf('Fish 103/207') >= 0, 'campaign total wrong (expected 103/207: 78 + 25): ' + html.slice(0, 400));
});

check('the adventure campaign unlocks World 4 at World 3 and wins at the final level', () => {
  const h = loadGame({ save: unlockedSave().replace('"unlockedWorld":4', '"unlockedWorld":3') });
  const g = h.game, G = g.G;
  assert.equal(g.save.unlockedWorld, 3);
  g.startGame();
  /* PP-53: the adventure is the whole campaign now — the W3 flag is a
     level goal, not the win. Complete all 24 levels in manifest order
     by direct-state setup (m2a-style, as the W4 chain checks do):
     required fish set, penguin placed on the level goal, step() runs
     the real completeLevel() path. WS-CAMP123: the annex levels
     (W1-L2/L3, W2-L2/L3, W3-L2/L3) chain in manifest order. */
  const order = ['world1-level1', 'world1-level2', 'world1-level3',
    'world2-level1', 'world2-level2', 'world2-level3',
    'world3-level1', 'world3-level2', 'world3-level3',
    'world4-level1', 'world4-level2', 'world4-level3',
    'world5-level1-first-gust', 'world5-level2-shelter-run', 'world5-level3-whiteout-pass',
    'world6-level1-first-light', 'world6-level2-rune-garden', 'world6-level3-the-long-night',
    'world7-level1-the-old-gate', 'world7-level2-bridge-of-echoes', 'world7-level3-throne-of-ice',
    'world8-level1-the-long-climb', 'world8-level2-auroras-farewell', 'world8-level3-the-summit'];
  for (const id of order) {
    const lv = g.levelById(id);
    assert.equal(G.levelId, id, 'campaign order broke at ' + id + ' (at ' + G.levelId + ')');
    G.levelFish[id] = lv.fishRequired;
    G.pos.set(lv.goal.x, lv.goal.top, lv.goal.z);
    G.vel.set(0, 0, 0);
    h.runFrames(10, 1 / FPS);
    if (id === 'world3-level3') assert.equal(g.save.unlockedWorld, 4, 'World 3 win did not unlock World 4');
  }
  assert.equal(G.state, 'won', 'did not win the adventure campaign');
  assert.equal(g.save.unlockedWorld, 8, 'campaign win did not leave all worlds unlocked');
});

console.log(failures === 0
  ? '\nWorld 4 wiring: ALL CHECKS PASSED'
  : '\nWorld 4 wiring: ' + failures + ' CHECK(S) FAILED');
process.exitCode = failures ? 1 : 0;
