'use strict';
/* WS-W5 — World 5 wiring: World 5 levels are in the live game and the
 * world-select / goal-chaining state machine works.
 *
 * State-transition tests (direct G.pos setup, m2a-style — the REAL
 * input-driven completions live in tests/proof-w5.cjs):
 *  - startGameAtWorld(5) starts the Blizzard Ridge challenge (spawn,
 *    moves, blizzard theme + music, L1 teach toast) and is locked until
 *    World 4 is cleared;
 *  - reaching a level goal with fishRequired completes the level,
 *    records the per-level run (best fish/time/medal persist) and chains
 *    to the next level; short of fish, nothing advances;
 *  - the final level wins World 5 (worldBest[5], per-level records,
 *    ACH_BLIZZARD_RIDGE);
 *  - fish pickup counts per level (objectiveFish/target follow the
 *    current level); collecting the 4th secret fish (3 already in the
 *    saved records) unlocks ACH_RIDGE_SECRETS;
 *  - adventure mode switches palette + music on entering the blizzard
 *    (and the cavern band between) and restores the sunset on leaving;
 *    a restart restores sunset;
 *  - winning World 4 unlocks World 5 in level select.
 * Usage: node tests/test-w5-wiring.js (wired into run-all.js as w5wire).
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

/* A save as a player who has cleared Worlds 1-4 (World 5 unlocked). */
function unlockedSave() {
  return JSON.stringify({
    bestZone: [26, 26, 26], lifetimeFish: 78, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: 5, schemaVersion: 3, worldBest: { 1: null, 2: null, 3: { time: 100, fish: 8 }, 4: { time: 200, fish: 25 } },
    levels: {}, cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}

console.log('World 5 wiring (world select + goal chaining + records)');

check('World 5 geometry is built: 26 fish, 6 checkpoints, 31 platforms, 6 crabs, 1 spike, 8 shelter platforms, 12 wind zones', () => {
  const h = loadGame();
  const g = h.game;
  const w5fish = g.fishes.filter((f) => (f.levelId || '').indexOf('world5-') === 0);
  const w5cp = g.checkpoints.filter((c) => (c.levelId || '').indexOf('world5-') === 0);
  const w5plat = g.platforms.filter((p) => (p.levelId || '').indexOf('world5-') === 0);
  assert.strictEqual(w5fish.length, 26, 'W5 fish');
  assert.strictEqual(w5cp.length, 6, 'W5 checkpoints');
  assert.strictEqual(w5plat.length, 9 + 10 + 12, 'W5 platforms (9+10+12)');
  assert.strictEqual(w5plat.filter((p) => p.shelter).length, 8, 'W5 shelter platforms (2+3+3)');
  assert.strictEqual(g.enemies.filter((e) => (e.levelId || '').indexOf('world5-') === 0).length, 6, 'W5 crabs');
  assert.strictEqual(g.hazards.filter((hz) => (hz.levelId || '').indexOf('world5-') === 0).length, 1, 'W5 damage hazards (1 spike)');
  assert.strictEqual(g.windZones.length, 14, 'wind zones (2+3+7 W5 + 2 W8 L1)');
  const z1 = g.windZones.find((z) => z.levelId === 'world5-level1-first-gust');
  assert.ok(z1, 'L1 wind zone missing from windZones');
  assert.strictEqual(z1.direction, 90, 'L1 Z1 direction');
  assert.strictEqual(z1.strength, 18, 'L1 Z1 strength');
  assert.strictEqual(z1.period, 5.5, 'L1 Z1 period');
  assert.strictEqual(z1.duration, 2, 'L1 Z1 duration');
  assert.strictEqual(g.checkpoints.length, 40, 'total checkpoints (10 + 6 + 6 + 6 + 6 + 6)');
  assert.strictEqual(g.platforms.length, 72 + 29 + 31 + 31 + 37 + 34, 'total platforms (72 + 29 + 31 + 31 + 37 + 34)');
  assert.strictEqual(g.worldLevels(5).length, 3, 'worldLevels(5)');
  assert.ok(g.levelById('world5-level2-shelter-run'), 'levelById missing from __game');
  assert.strictEqual(g.levelById('world5-level2-shelter-run').name, 'Shelter Run');
  // the adventure flag is still the World 3 goal — World 5 did not move it
  /* WS-REZ: flagPos is the World 3 flag — the W3-L1 goal (the flag end
     of the original 3-zone campaign), not the W3-L3 goal. */
  assert.deepStrictEqual({ x: g.flagPos.x, y: g.flagPos.y, z: g.flagPos.z }, { x: g.levelById('world3-level1').goal.x, y: g.levelById('world3-level1').goal.top, z: g.levelById('world3-level1').goal.z });
});

check('World 5 is locked until World 4 is cleared', () => {
  const h = loadGame(); // fresh save: unlockedWorld 1
  h.game.startGameAtWorld(5);
  assert.equal(h.game.G.state, 'start', 'startGameAtWorld(5) started a locked world');
  assert.ok(h.elsById.levelSelect.innerHTML.indexOf('🔒 World 5') >= 0, 'level select does not show World 5 locked');
  const h2 = loadGame({ save: unlockedSave().replace('"unlockedWorld":5', '"unlockedWorld":4') });
  h2.game.startGameAtWorld(5);
  assert.equal(h2.game.G.state, 'start', 'startGameAtWorld(5) started with only World 4 unlocked');
  const h3 = loadGame({ save: unlockedSave() });
  assert.ok(h3.elsById.levelSelect.innerHTML.indexOf('World 5 — Blizzard Ridge') >= 0, 'level select does not list World 5');
  assert.ok(h3.elsById.levelSelect.innerHTML.indexOf('🔒 World 5') < 0, 'level select shows World 5 locked while unlocked');
  h3.game.startGameAtWorld(5);
  assert.equal(h3.game.G.state, 'playing', 'unlocked World 5 did not start');
});

check('startGameAtWorld(5): spawn, moves, blizzard theme + music, L1 teach toast, level select shows World 5', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  assert.equal(G.mode, 'world');
  assert.equal(G.world, 5);
  assert.equal(G.level, 5);
  assert.equal(G.levelId, 'world5-level1-first-gust');
  assert.deepStrictEqual([fmt(G.spawn.x), fmt(G.spawn.y), fmt(G.spawn.z)], spawnOf(g, 'world5-level1-first-gust'));
  assert.deepStrictEqual([fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], spawnOf(g, 'world5-level1-first-gust'));
  assert.ok(G.hasDoubleJump && G.hasDash, 'both moves must be granted for World 5');
  assert.equal(G.musicTrack, 'blizzard-ridge', 'music track');
  assert.equal(G.teachShown['world5-level1-first-gust'], true, 'L1 teach toast shown at start');
  assert.equal(h.elsById.teachTitle.textContent, '🌬️ NEW WORLD — Blizzard Ridge!');
  g.renderLevelSelect();
  assert.ok(h.elsById.levelSelect.innerHTML.indexOf('lvlBtn5') >= 0, 'lvlBtn5 missing');
  assert.ok(h.elsById.levelSelect.innerHTML.indexOf('🔒 World 5') < 0, 'World 5 shows locked while unlocked');
  // Worlds 1-3 checkpoints stay inactive in a World 5 run
  assert.ok(g.checkpoints.slice(0, 2).every((c) => !c.active), 'W1-3 checkpoints must not activate in a W5 run');
});

check('fish pickup counts per level; objective follows the current level', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  assert.equal(g.G.level, 5);
  // Stand on the bridge (platform #1) under L1 fish #0: real pickup
  // through step(), no injection — the fish is 1.0 above the penguin.
  // (A tailwind gust is running — gameClock starts at 0 — but the
  // pickup lands within a few frames, long before the drift matters.)
  G.pos.set(...fishUnder(g, 'world5-level1-first-gust', 0));
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / FPS);
  assert.equal(G.levelFish['world5-level1-first-gust'], 1, 'L1 fish not counted');
  assert.equal(G.fish, 1);
  // objectiveFish/objectiveTarget are the CURRENT level's, not the zone's
  // (objectiveFish/target are not exposed on __game — read the state the
  // same way updateHUD does).
  assert.equal(G.levelFish['world5-level1-first-gust'], 1);
  assert.equal(g.levelById(G.levelId).fishRequired, 7, 'objectiveTarget must be L1 fishRequired 7');
  h.runFrames(5, 1 / FPS);
  assert.equal(G.levelFish['world5-level1-first-gust'], 1, 'fish counted twice');
});

check('goal chaining: 7/7 fish at the L1 goal completes the level and advances to L2; 6/7 does not', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  // Short of fish: stand on the L1 goal, nothing advances.
  G.levelFish['world5-level1-first-gust'] = 6;
  G.pos.set(...goalOf(g, 'world5-level1-first-gust'));
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world5-level1-first-gust', 'advanced short of fishRequired');
  assert.equal(G.levelsDone['world5-level1-first-gust'], undefined);
  // With fishRequired: the same position completes the level.
  G.levelFish['world5-level1-first-gust'] = 7;
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world5-level2-shelter-run', 'did not advance to L2');
  assert.equal(G.levelsDone['world5-level1-first-gust'], true);
  assert.deepStrictEqual([fmt(G.spawn.x), fmt(G.spawn.y), fmt(G.spawn.z)], spawnOf(g, 'world5-level2-shelter-run'));
  const rec = g.save.levels['world5-level1-first-gust'];
  assert.ok(rec && rec.completed, 'L1 record not completed');
  assert.equal(rec.bestFish, 7, 'L1 best fish');
  assert.ok(rec.bestTime > 0, 'L1 best time not recorded');
  assert.ok(['bronze', 'silver', 'gold'].indexOf(rec.medal) >= 0, 'L1 medal missing');
  // the L2 teach toast fires on the advance
  assert.equal(h.elsById.teachTitle.textContent, '🏠 Shelter Run');
});

check('goal chaining: L2 -> L3 -> World 5 win, with per-level records, worldBest[5] and ACH_BLIZZARD_RIDGE', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  // L1 -> L2
  G.levelFish['world5-level1-first-gust'] = 8; // all 8 fish: gold-eligible
  G.pos.set(...goalOf(g, 'world5-level1-first-gust'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world5-level2-shelter-run');
  assert.equal(g.save.levels['world5-level1-first-gust'].bestFish, 8);
  assert.equal(g.save.levels['world5-level1-first-gust'].medal, 'gold', 'L1 medal should be gold (8/8 in ~0s)');
  // L2 -> L3
  G.levelFish['world5-level2-shelter-run'] = 8;
  G.pos.set(...goalOf(g, 'world5-level2-shelter-run'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world5-level3-whiteout-pass');
  assert.equal(g.save.levels['world5-level2-shelter-run'].completed, true);
  assert.deepStrictEqual([fmt(G.spawn.x), fmt(G.spawn.y), fmt(G.spawn.z)], spawnOf(g, 'world5-level3-whiteout-pass'));
  // L3 goal wins the world
  G.levelFish['world5-level3-whiteout-pass'] = 9; // all 9 fish
  G.pos.set(...goalOf(g, 'world5-level3-whiteout-pass'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.state, 'won', 'L3 goal did not win World 5');
  assert.equal(g.save.levels['world5-level3-whiteout-pass'].completed, true);
  assert.equal(g.save.levels['world5-level3-whiteout-pass'].bestFish, 9);
  assert.ok(g.save.worldBest[5], 'worldBest[5] missing');
  assert.equal(g.save.worldBest[5].fish, 25, 'worldBest[5] fish should be 8+8+9');
  assert.equal(h.elsById.winTitle.textContent, '🏆 World 5 Complete!');
  assert.ok(g.save.ach['ACH_BLIZZARD_RIDGE'], 'ACH_BLIZZARD_RIDGE not unlocked on the World 5 win');
  // the record survives a save/load round-trip (persist writes it)
  const raw = h.ls.getItem('penguinPeaksSaveV1');
  assert.ok(raw, 'no save written');
  const parsed = JSON.parse(raw);
  assert.equal(parsed.levels['world5-level1-first-gust'].completed, true);
  assert.equal(parsed.levels['world5-level3-whiteout-pass'].bestFish, 9);
  assert.equal(parsed.worldBest[5].fish, 25);
  assert.ok(parsed.ach['ACH_BLIZZARD_RIDGE'], 'ACH_BLIZZARD_RIDGE not persisted');
});

check('ACH_RIDGE_SECRETS unlocks when the 4th secret fish is collected (3 already in the saved records)', () => {
  const save = JSON.parse(unlockedSave());
  save.levels = {
    'world5-level2-shelter-run': { bestFish: 8, bestTime: 30, medal: 'gold', secretsFound: ['w5l2-updraft-ledge'], completed: true },
    'world5-level3-whiteout-pass': { bestFish: 9, bestTime: 35, medal: 'gold', secretsFound: ['w5l3-wind-corridor', 'w5l3-behind-the-hut'], completed: true },
  };
  const h = loadGame({ save: JSON.stringify(save) });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  assert.ok(!g.save.ach['ACH_RIDGE_SECRETS'], 'achievement already unlocked before the 4th secret');
  // Stand on the secret ledge (#8) under the L1 secret fish:
  // real pickup through step().
  G.pos.set(...secretUnder(g, 'world5-level1-first-gust', 'w5l1-behind-the-windmill'));
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / FPS);
  assert.ok(G.levelSecrets.indexOf('w5l1-behind-the-windmill') >= 0, 'L1 secret fish not tracked');
  assert.ok(g.save.ach['ACH_RIDGE_SECRETS'], 'ACH_RIDGE_SECRETS did not unlock on the 4th secret fish');
});

check('adventure mode switches to the blizzard theme inside World 5, cavern between, and back to sunset outside', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  assert.equal(G.musicTrack, 'sunset');
  // Step onto the L1 bridge (platform #1) inside the blizzard.
  G.pos.set(...fishUnder(g, 'world5-level1-first-gust', 0));
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  assert.equal(G.musicTrack, 'blizzard-ridge', 'theme did not switch on entering the blizzard');
  assert.equal(G.teachShown['world5-level1-first-gust'], true, 'L1 teach toast did not fire on blizzard entry');
  assert.equal(h.elsById.teachTitle.textContent, '🌬️ NEW WORLD — Blizzard Ridge!');
  // Step back south into the cavern band (W4-L2 goal island): crystal-caverns.
  G.pos.set(...goalOf(g, 'world4-level2'));
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  assert.equal(G.musicTrack, 'crystal-caverns', 'theme did not switch to the cavern band on the way back');
  // Step back south of the boundary (W3-L3 goal island): sunset returns.
  G.pos.set(...goalOf(g, 'world3-level3'));
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  assert.equal(G.musicTrack, 'sunset', 'theme did not restore on leaving the caverns');
});

check('a restart returns to the world start and clears run state (PP-51: mode/world preserved)', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  G.levelFish['world5-level1-first-gust'] = 7;
  G.pos.set(...goalOf(g, 'world5-level1-first-gust'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world5-level2-shelter-run');
  g.resetGame(true);
  assert.equal(G.musicTrack, 'blizzard-ridge', 'restart left the World 5 theme');
  assert.equal(G.levelId, 'world5-level1-first-gust', 'restart did not return to the World 5 start');
  assert.equal(G.mode, 'world', 'restart changed the mode');
  assert.equal(G.world, 5, 'restart changed the world');
  assert.equal(Object.keys(G.levelFish).length, 0, 'levelFish not cleared');
  assert.equal(Object.keys(G.levelsDone).length, 0, 'levelsDone not cleared');
  assert.equal(G.teachShown['world5-level1-first-gust'], undefined, 'teachShown not cleared');
  assert.equal(G._gustToastFor, null);
});

check('collection panel shows World 5 (fish count + per-level medals/times)', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  // Win the world through the real goal chain, so recordLevelRun
  // writes the per-level records.
  G.levelFish['world5-level1-first-gust'] = 8;
  G.pos.set(...goalOf(g, 'world5-level1-first-gust'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world5-level2-shelter-run');
  G.levelFish['world5-level2-shelter-run'] = 9;
  G.pos.set(...goalOf(g, 'world5-level2-shelter-run'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world5-level3-whiteout-pass');
  G.levelFish['world5-level3-whiteout-pass'] = 9;
  G.pos.set(...goalOf(g, 'world5-level3-whiteout-pass'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.state, 'won', 'did not win World 5');
  g.openPanel('collectionScreen');
  const html = h.elsById.collBody.innerHTML;
  assert.ok(html.indexOf('World 5 — Blizzard Ridge') >= 0, 'panel omits World 5');
  assert.ok(html.indexOf('26/26') >= 0, 'panel does not show 26/26 W5 fish');
  assert.ok(html.indexOf('First Gust 8/8') >= 0, 'panel omits the L1 record');
  assert.ok(html.indexOf('Shelter Run 9/9') >= 0, 'panel omits the L2 record');
  assert.ok(html.indexOf('Whiteout Pass 9/9') >= 0, 'panel omits the L3 record');
  assert.ok(html.indexOf('Fish 104/207') >= 0, 'campaign total wrong (expected 104/207: 78 + 26)');
});

check('winning World 4 unlocks World 5 in level select', () => {
  const h = loadGame({ save: unlockedSave().replace('"unlockedWorld":5', '"unlockedWorld":4') });
  const g = h.game, G = g.G;
  assert.equal(g.save.unlockedWorld, 4);
  g.startGameAtWorld(4);
  // Win World 4 through the real goal chain.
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
  assert.equal(g.save.unlockedWorld, 5, 'World 4 win did not unlock World 5');
  assert.ok(h.elsById.levelSelect.innerHTML.indexOf('World 5 — Blizzard Ridge') >= 0, 'level select does not list World 5 after the unlock');
});

check('gameOver in a World 5 run reports World 5 of 8', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  G.hearts = 1;
  g.hurtPlayer(0, 0, 0);
  assert.equal(G.state, 'over', 'hurtPlayer at 1 heart did not end the run');
  assert.ok(h.elsById.winMedals.innerHTML.indexOf('World 5 of 8') >= 0, 'gameOver does not report World 5 of 8: ' + h.elsById.winMedals.innerHTML);
});

console.log(failures === 0
  ? '\nWorld 5 wiring: ALL CHECKS PASSED'
  : '\nWorld 5 wiring: ' + failures + ' CHECK(S) FAILED');
process.exitCode = failures ? 1 : 0;
