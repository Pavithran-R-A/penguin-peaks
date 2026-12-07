'use strict';
/* WS-M4QUAL — campaign records (brief §7): per-level best fish/time/medal
 * written by World 4 level completion must persist across a full game
 * reload, and a legacy v2 save must migrate its per-world bests onto the
 * REAL level ids (PP-44: the old map seeded worldN-level3, ids that do
 * not exist). Run against the REAL game code in app/index.html (harness);
 * reloads are fresh loadGame() instances seeded with the exact bytes the
 * previous instance persisted — the same bytes a real restart would read.
 *
 * Level completion here uses direct-state setup (fish count + goal
 * position, m2a/w4wire style); the input-driven completions live in
 * tests/proof-w4.cjs (not wired — see M4_QUALIFICATION.md §9).
 *
 * Run: node tests/test-m4qual-records.js (wired into run-all.js as m4q3).
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

const FPS = 60;
const KEY = 'penguinPeaksSaveV1';
let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function fmt(n) { return Math.round(n * 100) / 100; }

function unlockedSave() {
  return JSON.stringify({
    bestZone: [8, 8, 8], lifetimeFish: 24, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: 4, schemaVersion: 3, worldBest: { 1: null, 2: null, 3: { time: 100, fish: 8 } },
    levels: {}, cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}
/* Complete the current W4 level by direct-state setup: the required fish
 * count is set, the penguin is placed on the level goal, and step() runs
 * the real completeLevel() path (record + persist + chain). */
function completeCurrentLevel(h) {
  const g = h.game, G = g.G;
  const lv = g.levelById(G.levelId);
  assert.ok(lv, 'no current W4 level: ' + G.levelId);
  G.levelFish[lv.id] = lv.fishRequired;
  G.pos.set(lv.goal.x, lv.goal.top, lv.goal.z);
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  return lv;
}

console.log('M4QUAL campaign records — persistence across reloads');

check('PP-44: a v2 save migrates onto REAL level ids (world1/2-level1), no orphan keys', () => {
  const v2 = JSON.stringify({
    schemaVersion: 2, bestZone: [8, 5, 0], lifetimeFish: 120, wins: 3,
    bestTime: 110.2, ach: { ACH_FISH_50: true }, unlockedWorld: 2,
  });
  const h = loadGame({ save: v2 });
  const levels = JSON.parse(JSON.stringify(h.game.save.levels));
  assert.strictEqual(h.game.save.schemaVersion, 3);
  assert.strictEqual(levels['world1-level1'].bestFish, 8, 'W1 best not seeded on world1-level1');
  assert.strictEqual(levels['world2-level1'].bestFish, 5, 'W2 best not seeded on world2-level1');
  assert.strictEqual(levels['world1-level3'], undefined, 'orphan world1-level3 record seeded');
  assert.strictEqual(levels['world2-level3'], undefined, 'orphan world2-level3 record seeded');
  assert.strictEqual(levels['world3-level3'], undefined, 'orphan world3-level3 record seeded');
  // The seeded records are the real ids the game reads: a fresh load
  // keeps them (no silent drop on the next sanitize round-trip).
  h.game.persist();
  const h2 = loadGame({ save: h.ls.getItem(KEY) });
  assert.strictEqual(h2.game.save.levels['world1-level1'].bestFish, 8);
  assert.strictEqual(h2.game.save.levels['world2-level1'].bestFish, 5);
});

check('PP-67: a World 1 world-mode win stores a per-level record (medal/time/completed), like adventure mode', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(1);
  /* WS-CAMP123: World 1 is 3 levels now — win by playing all three
     through their goals (multi-level worlds use the goal trigger).
     Real-play state: all 26 fish collected this run (both counters
     agree). */
  /* WS-REZ: goal points + fish counts come from the level data —
     the re-z moved every absolute z. */
  const w1Goals = ['world1-level1', 'world1-level2', 'world1-level3'];
  for (const id of w1Goals) {
    const lv = g.levelById(id);
    G.levelFish[id] = lv.fish.length;
    G.pos.set(lv.goal.x, lv.goal.top, lv.goal.z);
    G.vel.set(0, 0, 0);
    h.runFrames(10, 1 / FPS);
  }
  G.zoneFish = [26, 0, 0];
  assert.equal(G.state, 'won', 'W1 world win did not happen, state=' + G.state);
  assert.ok(g.save.worldBest[1], 'worldBest[1] missing');
  assert.strictEqual(g.save.worldBest[1].fish, 26, 'worldBest[1].fish');
  const rec = g.save.levels['world1-level1'];
  assert.ok(rec && rec.completed, 'no per-level record for world1-level1: ' + JSON.stringify(rec));
  assert.strictEqual(rec.bestFish, 8, 'record bestFish ' + (rec && rec.bestFish));
  assert.strictEqual(rec.medal, 'gold', 'record medal ' + (rec && rec.medal));
  assert.ok(rec.bestTime > 0, 'record bestTime not recorded');
  // The record survives a full reload, exactly like an adventure win.
  const h2 = loadGame({ save: h.ls.getItem(KEY) });
  const rec2 = h2.game.save.levels['world1-level1'];
  assert.ok(rec2 && rec2.completed, 'W1 record lost across reload');
  assert.strictEqual(rec2.bestFish, 8, 'W1 best fish changed across reload');
  assert.strictEqual(rec2.medal, 'gold', 'W1 medal changed across reload');
});

check('PP-67: a World 3 world-mode win (flag end, not checkpoint end) also stores a per-level record', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(3);
  /* WS-CAMP123: World 3 is 3 levels now — the flag end is the final
     level's goal, reached by playing all three. */
  const w3Goals = ['world3-level1', 'world3-level2', 'world3-level3'];
  for (const id of w3Goals) {
    const lv = g.levelById(id);
    G.levelFish[id] = lv.fish.length;
    G.pos.set(lv.goal.x, lv.goal.top, lv.goal.z);
    G.vel.set(0, 0, 0);
    h.runFrames(10, 1 / FPS);
  }
  G.zoneFish = [0, 0, 26];
  assert.equal(G.state, 'won', 'W3 world win did not happen, state=' + G.state);
  const rec = g.save.levels['world3-level1'];
  assert.ok(rec && rec.completed, 'no per-level record for world3-level1: ' + JSON.stringify(rec));
  assert.strictEqual(rec.bestFish, 8, 'record bestFish ' + (rec && rec.bestFish));
  assert.strictEqual(rec.medal, 'gold', 'record medal ' + (rec && rec.medal));
});

check('a W4 per-level record written in-game survives a full reload', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game;
  g.startGameAtWorld(4);
  const lv = completeCurrentLevel(h);
  assert.equal(g.G.levelId, 'world4-level2', 'L1 did not chain to L2');
  const rec = g.save.levels['world4-level1'];
  assert.ok(rec && rec.completed, 'L1 record not completed in-memory');
  assert.strictEqual(rec.bestFish, 7);
  assert.ok(['bronze', 'silver', 'gold'].indexOf(rec.medal) >= 0, 'L1 medal missing: ' + rec.medal);
  // The exact persisted bytes are what a real restart reads.
  const written = h.ls.getItem(KEY);
  assert.ok(written, 'nothing persisted after level completion');
  const h2 = loadGame({ save: written });
  const rec2 = h2.game.save.levels['world4-level1'];
  assert.ok(rec2 && rec2.completed, 'L1 record lost across reload');
  assert.strictEqual(rec2.bestFish, 7, 'L1 best fish changed across reload');
  assert.strictEqual(rec2.medal, rec.medal, 'L1 medal changed across reload');
  assert.ok(rec2.bestTime > 0, 'L1 best time lost across reload');
});

check('all three W4 records + worldBest[4] survive a reload after a full World 4 win', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  completeCurrentLevel(h); // L1 -> L2
  assert.equal(G.levelId, 'world4-level2');
  completeCurrentLevel(h); // L2 -> L3
  assert.equal(G.levelId, 'world4-level3');
  completeCurrentLevel(h); // L3 -> winWorld
  assert.equal(G.state, 'won', 'World 4 win did not happen, state=' + G.state);
  assert.ok(g.save.worldBest[4], 'worldBest[4] not recorded');
  // fishRequired-only runs collect 7+7+7=21 of the 25 available fish;
  // worldBest[4].fish is the sum actually collected, not the world total.
  assert.strictEqual(g.save.worldBest[4].fish, 21, 'worldBest[4] fish should be 21 (7+7+7), got ' + g.save.worldBest[4].fish);
  const written = h.ls.getItem(KEY);
  const h2 = loadGame({ save: written });
  for (const id of ['world4-level1', 'world4-level2', 'world4-level3']) {
    const r = h2.game.save.levels[id];
    assert.ok(r && r.completed, id + ' record lost across reload');
    assert.ok(r.bestFish >= 7, id + ' best fish wrong: ' + r.bestFish);
  }
  assert.ok(h2.game.save.worldBest[4], 'worldBest[4] lost across reload');
  assert.strictEqual(h2.game.save.worldBest[4].fish, 21);
  // A slower replay must NOT overwrite the better record (valid-run rule:
  // best time is the minimum, best fish the maximum, best medal the rank).
  const h3 = loadGame({ save: written });
  const g3 = h3.game;
  g3.startGameAtWorld(4);
  const before = JSON.parse(JSON.stringify(g3.save.levels['world4-level1']));
  assert.ok(before.bestTime > 0 && before.bestTime < 1, 'setup: expected a fast L1 best time, got ' + before.bestTime);
  h3.runFrames(600, 1 / FPS); // ~10 s of game time before completing
  completeCurrentLevel(h3);
  const after = g3.save.levels['world4-level1'];
  assert.strictEqual(after.bestFish, before.bestFish, 'best fish regressed on a replay');
  assert.ok(Math.abs(after.bestTime - before.bestTime) < 0.001, 'slower replay overwrote best time: ' + before.bestTime + ' -> ' + after.bestTime);
  assert.strictEqual(after.medal, before.medal, 'medal regressed on a replay');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
