'use strict';
/* WS-W6 — World 6 wiring: World 6 levels are in the live game and the
 * world-select / goal-chaining state machine works.
 *
 * State-transition tests (direct G.pos setup, m2a-style — the REAL
 * input-driven completions live in tests/proof-w6.cjs):
 *  - startGameAtWorld(6) starts the Aurora Isles challenge (spawn,
 *    moves, aurora theme + music, L1 teach toast) and is locked until
 *    World 5 is cleared;
 *  - reaching a level goal with fishRequired completes the level,
 *    records the per-level run (best fish/time/medal persist) and chains
 *    to the next level; short of fish, nothing advances;
 *  - the final level wins World 6 (worldBest[6], per-level records,
 *    ACH_AURORA_ISLES); the win does NOT unlock World 7 (not built);
 *  - fish pickup counts per level (objectiveFish/target follow the
 *    current level); collecting the 4th secret fish (3 already in the
 *    saved records) unlocks ACH_AURORA_SECRETS;
 *  - adventure mode switches palette + music on entering the aurora
 *    (and the blizzard/cavern bands between) and restores the sunset
 *    on leaving; a restart restores sunset;
 *  - winning World 5 unlocks World 6 in level select.
 * Usage: node tests/test-w6-wiring.js (wired into run-all.js as w6wire).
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

/* A save as a player who has cleared Worlds 1-5 (World 6 unlocked). */
function unlockedSave() {
  return JSON.stringify({
    bestZone: [26, 26, 26], lifetimeFish: 78, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: 6, schemaVersion: 3, worldBest: { 1: null, 2: null, 3: { time: 100, fish: 8 }, 4: { time: 200, fish: 25 }, 5: { time: 250, fish: 26 } },
    levels: {}, cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}

console.log('World 6 wiring (world select + goal chaining + records)');

check('World 6 geometry is built: 24 fish, 6 checkpoints, 31 platforms, 6 wisps, 0 crabs, 0 hazards, 7 runes', () => {
  const h = loadGame();
  const g = h.game;
  const w6fish = g.fishes.filter((f) => (f.levelId || '').indexOf('world6-') === 0);
  const w6cp = g.checkpoints.filter((c) => (c.levelId || '').indexOf('world6-') === 0);
  const w6plat = g.platforms.filter((p) => (p.levelId || '').indexOf('world6-') === 0);
  assert.strictEqual(w6fish.length, 24, 'W6 fish');
  assert.strictEqual(w6cp.length, 6, 'W6 checkpoints');
  assert.strictEqual(w6plat.length, 9 + 10 + 12, 'W6 platforms (9+10+12)');
  assert.strictEqual(g.enemies.filter((e) => (e.levelId || '').indexOf('world6-') === 0).length, 6, 'W6 enemies');
  assert.strictEqual(g.enemies.filter((e) => (e.levelId || '').indexOf('world6-') === 0 && e.wisp).length, 6, 'W6 wisps (all 6 enemies are wisps)');
  assert.strictEqual(g.enemies.filter((e) => (e.levelId || '').indexOf('world6-') === 0 && !e.wisp).length, 0, 'W6 crabs (none — wisps only)');
  assert.strictEqual(g.hazards.filter((hz) => (hz.levelId || '').indexOf('world6-') === 0).length, 0, 'W6 damage hazards (none)');
  assert.strictEqual(g.runes.filter((r) => (r.levelId || '').indexOf('world6-') === 0).length, 7, 'W6 runes (1+3+3)');
  assert.strictEqual(g.checkpoints.length, 40, 'total checkpoints (22 + 6 + 6 + 6)');
  assert.strictEqual(g.platforms.length, 72 + 29 + 31 + 31 + 37 + 34, 'total platforms (72 + 29 + 31 + 31 + 37 + 34)');
  assert.strictEqual(g.worldLevels(6).length, 3, 'worldLevels(6)');
  assert.ok(g.levelById('world6-level2-rune-garden'), 'levelById missing from __game');
  assert.strictEqual(g.levelById('world6-level2-rune-garden').name, 'Rune Garden');
  // the adventure flag is still the World 3 goal — World 6 did not move it
  /* WS-REZ: flagPos is the World 3 flag — the W3-L1 goal (the flag end
     of the original 3-zone campaign), not the W3-L3 goal. */
  assert.deepStrictEqual({ x: g.flagPos.x, y: g.flagPos.y, z: g.flagPos.z }, { x: g.levelById('world3-level1').goal.x, y: g.levelById('world3-level1').goal.top, z: g.levelById('world3-level1').goal.z });
});

check('World 6 is locked until World 5 is cleared', () => {
  const h = loadGame(); // fresh save: unlockedWorld 1
  h.game.startGameAtWorld(6);
  assert.equal(h.game.G.state, 'start', 'startGameAtWorld(6) started a locked world');
  assert.ok(h.elsById.levelSelect.innerHTML.indexOf('🔒 World 6') >= 0, 'level select does not show World 6 locked');
  const h2 = loadGame({ save: unlockedSave().replace('"unlockedWorld":6', '"unlockedWorld":5') });
  h2.game.startGameAtWorld(6);
  assert.equal(h2.game.G.state, 'start', 'startGameAtWorld(6) started with only World 5 unlocked');
  const h3 = loadGame({ save: unlockedSave() });
  assert.ok(h3.elsById.levelSelect.innerHTML.indexOf('World 6 — Aurora Isles') >= 0, 'level select does not list World 6');
  assert.ok(h3.elsById.levelSelect.innerHTML.indexOf('🔒 World 6') < 0, 'level select shows World 6 locked while unlocked');
  h3.game.startGameAtWorld(6);
  assert.equal(h3.game.G.state, 'playing', 'unlocked World 6 did not start');
});

check('startGameAtWorld(6): spawn, moves, aurora theme + music, L1 teach toast, level select shows World 6', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(6);
  assert.equal(G.mode, 'world');
  assert.equal(G.world, 6);
  assert.equal(G.level, 6);
  assert.equal(G.levelId, 'world6-level1-first-light');
  assert.deepStrictEqual([fmt(G.spawn.x), fmt(G.spawn.y), fmt(G.spawn.z)], spawnOf(g, 'world6-level1-first-light'));
  assert.deepStrictEqual([fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], spawnOf(g, 'world6-level1-first-light'));
  assert.ok(G.hasDoubleJump && G.hasDash, 'both moves must be granted for World 6');
  assert.equal(G.musicTrack, 'aurora-isles', 'music track');
  assert.equal(G.teachShown['world6-level1-first-light'], true, 'L1 teach toast shown at start');
  assert.equal(h.elsById.teachTitle.textContent, '🌌 NEW WORLD — Aurora Isles!');
  g.renderLevelSelect();
  assert.ok(h.elsById.levelSelect.innerHTML.indexOf('lvlBtn6') >= 0, 'lvlBtn6 missing');
  assert.ok(h.elsById.levelSelect.innerHTML.indexOf('🔒 World 6') < 0, 'World 6 shows locked while unlocked');
  // Worlds 1-3 checkpoints stay inactive in a World 6 run
  assert.ok(g.checkpoints.slice(0, 2).every((c) => !c.active), 'W1-3 checkpoints must not activate in a W6 run');
});

check('fish pickup counts per level; objective follows the current level', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(6);
  assert.equal(g.G.level, 6);
  // Stand on the rune isle (platform #1) under L1 fish #0: real
  // pickup through step(), no injection — the fish is 1.0 above the
  // penguin. Standing here also steps on rune-1 (it lights seg-a),
  // which is the intended L1 behaviour.
  G.pos.set(...fishUnder(g, 'world6-level1-first-light', 0));
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / FPS);
  assert.equal(G.levelFish['world6-level1-first-light'], 1, 'L1 fish not counted');
  assert.equal(G.fish, 1);
  assert.equal(g.levelById(G.levelId).fishRequired, 6, 'objectiveTarget must be L1 fishRequired 6');
  h.runFrames(5, 1 / FPS);
  assert.equal(G.levelFish['world6-level1-first-light'], 1, 'fish counted twice');
});

check('goal chaining: 5/6 fish at the L1 goal completes nothing; 6/6 advances to L2; the L2 teach toast fires', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(6);
  // Short of fish: stand on the L1 goal, nothing advances.
  G.levelFish['world6-level1-first-light'] = 5;
  G.pos.set(...goalOf(g, 'world6-level1-first-light'));
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world6-level1-first-light', 'advanced short of fishRequired');
  assert.equal(G.levelsDone['world6-level1-first-light'], undefined);
  // With fishRequired: the same position completes the level.
  G.levelFish['world6-level1-first-light'] = 6;
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world6-level2-rune-garden', 'did not advance to L2');
  assert.equal(G.levelsDone['world6-level1-first-light'], true);
  assert.deepStrictEqual([fmt(G.spawn.x), fmt(G.spawn.y), fmt(G.spawn.z)], spawnOf(g, 'world6-level2-rune-garden'));
  const rec = g.save.levels['world6-level1-first-light'];
  assert.ok(rec && rec.completed, 'L1 record not completed');
  assert.equal(rec.bestFish, 6, 'L1 best fish');
  assert.ok(rec.bestTime > 0, 'L1 best time not recorded');
  assert.ok(['bronze', 'silver', 'gold'].indexOf(rec.medal) >= 0, 'L1 medal missing');
  // the L2 teach toast fires on the advance
  assert.equal(h.elsById.teachTitle.textContent, '🌌 Rune Garden');
});

check('goal chaining: L2 -> L3 -> World 6 win, with per-level records, worldBest[6] and ACH_AURORA_ISLES', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(6);
  // L1 -> L2
  G.levelFish['world6-level1-first-light'] = 7; // all 7 fish: gold-eligible
  G.pos.set(...goalOf(g, 'world6-level1-first-light'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world6-level2-rune-garden');
  assert.equal(g.save.levels['world6-level1-first-light'].bestFish, 7);
  assert.equal(g.save.levels['world6-level1-first-light'].medal, 'gold', 'L1 medal should be gold (7/7 in ~0s)');
  // L2 -> L3
  G.levelFish['world6-level2-rune-garden'] = 8;
  G.pos.set(...goalOf(g, 'world6-level2-rune-garden'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world6-level3-the-long-night');
  assert.equal(g.save.levels['world6-level2-rune-garden'].completed, true);
  assert.deepStrictEqual([fmt(G.spawn.x), fmt(G.spawn.y), fmt(G.spawn.z)], spawnOf(g, 'world6-level3-the-long-night'));
  // L3 goal wins the world
  G.levelFish['world6-level3-the-long-night'] = 9; // all 9 fish
  G.pos.set(...goalOf(g, 'world6-level3-the-long-night'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.state, 'won', 'L3 goal did not win World 6');
  assert.equal(g.save.levels['world6-level3-the-long-night'].completed, true);
  assert.equal(g.save.levels['world6-level3-the-long-night'].bestFish, 9);
  assert.ok(g.save.worldBest[6], 'worldBest[6] missing');
  assert.equal(g.save.worldBest[6].fish, 24, 'worldBest[6] fish should be 7+8+9');
  assert.equal(h.elsById.winTitle.textContent, '🏆 World 6 Complete!');
  assert.ok(g.save.ach['ACH_AURORA_ISLES'], 'ACH_AURORA_ISLES not unlocked on the World 6 win');
  // WS-CAMP78B: World 7 is built now, so the win DOES unlock World 7
  assert.equal(g.save.unlockedWorld, 7, 'World 6 win must unlock World 7');
  // the record survives a save/load round-trip (persist writes it)
  const raw = h.ls.getItem('penguinPeaksSaveV1');
  assert.ok(raw, 'no save written');
  const parsed = JSON.parse(raw);
  assert.equal(parsed.levels['world6-level1-first-light'].completed, true);
  assert.equal(parsed.levels['world6-level3-the-long-night'].bestFish, 9);
  assert.equal(parsed.worldBest[6].fish, 24);
  assert.ok(parsed.ach['ACH_AURORA_ISLES'], 'ACH_AURORA_ISLES not persisted');
});

check('ACH_AURORA_SECRETS unlocks when the 4th secret fish is collected (3 already in the saved records)', () => {
  const save = JSON.parse(unlockedSave());
  save.levels = {
    'world6-level2-rune-garden': { bestFish: 8, bestTime: 30, medal: 'gold', secretsFound: ['w6l2-third-rune-ledge'], completed: true },
    'world6-level3-the-long-night': { bestFish: 9, bestTime: 35, medal: 'gold', secretsFound: ['w6l3-high-route', 'w6l3-behind-the-chain'], completed: true },
  };
  const h = loadGame({ save: JSON.stringify(save) });
  const g = h.game, G = g.G;
  g.startGameAtWorld(6);
  assert.ok(!g.save.ach['ACH_AURORA_SECRETS'], 'achievement already unlocked before the 4th secret');
  // Stand on the secret ledge (#8) under the L1 secret fish:
  // real pickup through step().
  G.pos.set(...secretUnder(g, 'world6-level1-first-light', 'w6l1-behind-the-arch'));
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / FPS);
  assert.ok(G.levelSecrets.indexOf('w6l1-behind-the-arch') >= 0, 'L1 secret fish not tracked');
  assert.ok(g.save.ach['ACH_AURORA_SECRETS'], 'ACH_AURORA_SECRETS did not unlock on the 4th secret fish');
});

check('adventure mode switches to the aurora theme inside World 6, blizzard/cavern between, and back to sunset outside', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  assert.equal(G.musicTrack, 'sunset');
  // Step onto the L1 rune isle (platform #1) inside the aurora.
  G.pos.set(...fishUnder(g, 'world6-level1-first-light', 0));
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  assert.equal(G.musicTrack, 'aurora-isles', 'theme did not switch on entering the aurora');
  assert.equal(G.teachShown['world6-level1-first-light'], true, 'L1 teach toast did not fire on aurora entry');
  assert.equal(h.elsById.teachTitle.textContent, '🌌 NEW WORLD — Aurora Isles!');
  // Step back south into the blizzard band (W5-L1 bridge): blizzard-ridge.
  G.pos.set(...fishUnder(g, 'world5-level1-first-gust', 0));
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  assert.equal(G.musicTrack, 'blizzard-ridge', 'theme did not switch to the blizzard band on the way back');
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
  g.startGameAtWorld(6);
  G.levelFish['world6-level1-first-light'] = 6;
  G.pos.set(...goalOf(g, 'world6-level1-first-light'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world6-level2-rune-garden');
  g.resetGame(true);
  assert.equal(G.musicTrack, 'aurora-isles', 'restart left the World 6 theme');
  assert.equal(G.levelId, 'world6-level1-first-light', 'restart did not return to the World 6 start');
  assert.equal(G.mode, 'world', 'restart changed the mode');
  assert.equal(G.world, 6, 'restart changed the world');
  assert.equal(Object.keys(G.levelFish).length, 0, 'levelFish not cleared');
  assert.equal(Object.keys(G.levelsDone).length, 0, 'levelsDone not cleared');
  assert.equal(G.teachShown['world6-level1-first-light'], undefined, 'teachShown not cleared');
});

check('collection panel shows World 6 (fish count + per-level medals/times)', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(6);
  // Win the world through the real goal chain, so recordLevelRun
  // writes the per-level records.
  G.levelFish['world6-level1-first-light'] = 7;
  G.pos.set(...goalOf(g, 'world6-level1-first-light'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world6-level2-rune-garden');
  G.levelFish['world6-level2-rune-garden'] = 8;
  G.pos.set(...goalOf(g, 'world6-level2-rune-garden'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world6-level3-the-long-night');
  G.levelFish['world6-level3-the-long-night'] = 9;
  G.pos.set(...goalOf(g, 'world6-level3-the-long-night'));
  h.runFrames(10, 1 / FPS);
  assert.equal(G.state, 'won', 'did not win World 6');
  g.openPanel('collectionScreen');
  const html = h.elsById.collBody.innerHTML;
  assert.ok(html.indexOf('World 6 — Aurora Isles') >= 0, 'panel omits World 6');
  assert.ok(html.indexOf('24/24') >= 0, 'panel does not show 24/24 W6 fish');
  assert.ok(html.indexOf('First Light 7/7') >= 0, 'panel omits the L1 record');
  assert.ok(html.indexOf('Rune Garden 8/8') >= 0, 'panel omits the L2 record');
  assert.ok(html.indexOf('The Long Night 9/9') >= 0, 'panel omits the L3 record');
  assert.ok(html.indexOf('Fish 102/207') >= 0, 'campaign total wrong (expected 102/207: 78 + 24)');
});

check('winning World 5 unlocks World 6 in level select', () => {
  const h = loadGame({ save: unlockedSave().replace('"unlockedWorld":6', '"unlockedWorld":5') });
  const g = h.game, G = g.G;
  assert.equal(g.save.unlockedWorld, 5);
  g.startGameAtWorld(5);
  // Win World 5 through the real goal chain.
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
  assert.equal(g.save.unlockedWorld, 6, 'World 5 win did not unlock World 6');
  assert.ok(h.elsById.levelSelect.innerHTML.indexOf('World 6 — Aurora Isles') >= 0, 'level select does not list World 6 after the unlock');
});

check('gameOver in a World 6 run reports World 6 of 8', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(6);
  G.hearts = 1;
  g.hurtPlayer(0, 0, 0);
  assert.equal(G.state, 'over', 'hurtPlayer at 1 heart did not end the run');
  assert.ok(h.elsById.winMedals.innerHTML.indexOf('World 6 of 8') >= 0, 'gameOver does not report World 6 of 8: ' + h.elsById.winMedals.innerHTML);
});

console.log(failures === 0
  ? '\nWorld 6 wiring: ALL CHECKS PASSED'
  : '\nWorld 6 wiring: ' + failures + ' CHECK(S) FAILED');
process.exitCode = failures ? 1 : 0;
