'use strict';
/* WS-M4QUAL — error recovery (brief §7): corrupt level data, missing
 * levels, invalid world selection, unknown saved level records, corrupt
 * saves — the app must fail gracefully, never hang, and never wipe valid
 * data. Run against the REAL game code in app/index.html (harness) plus
 * the canonical src/ modules and the level manifest on disk.
 *
 * Run: node tests/test-m4qual-recovery.js (wired into run-all.js as m4q2).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadGame } = require('./harness');
const { parseLevel, normalizeLevel } = require('../src/levelFormat');
const { buildLevel } = require('../src/levelLoader');

const FPS = 60;
let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

function unlockedSave() {
  return JSON.stringify({
    bestZone: [8, 8, 8], lifetimeFish: 24, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: 4, schemaVersion: 3, worldBest: { 1: null, 2: null, 3: { time: 100, fish: 8 } },
    levels: {}, cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}

console.log('M4QUAL error recovery — corrupt/missing data, invalid selection');

check('PP-43: startGameAtWorld rejects 0, 7, non-integers and non-numbers (no broken run)', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  for (const bad of [0, 7, -1, 2.5, 'x', null, undefined, NaN]) {
    g.startGameAtWorld(bad);
    assert.equal(G.state, 'start', 'startGameAtWorld(' + String(bad) + ') started a run (state=' + G.state + ')');
    assert.equal(G.mode, 'adventure', 'startGameAtWorld(' + String(bad) + ') changed mode to ' + G.mode);
    assert.equal(G.world, 1, 'startGameAtWorld(' + String(bad) + ') changed world to ' + G.world);
  }
  // Positive control: a valid world still starts after the rejections.
  g.startGameAtWorld(2);
  assert.equal(G.state, 'playing');
  assert.equal(G.world, 2);
});

check('PP-43 (WS-W5): startGameAtWorld(5) is rejected while World 5 is locked, and starts once unlocked', () => {
  // unlockedSave() has unlockedWorld 4: World 5 is still locked.
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  assert.equal(G.state, 'start', 'startGameAtWorld(5) started a locked world');
  assert.equal(G.mode, 'adventure', 'startGameAtWorld(5) changed mode while locked');
  // A save with World 5 unlocked starts it (double jump + dash taught,
  // blizzard theme, L1 teach toast shown).
  const unlocked5 = JSON.parse(unlockedSave());
  unlocked5.unlockedWorld = 5;
  const h2 = loadGame({ save: JSON.stringify(unlocked5) });
  h2.game.startGameAtWorld(5);
  assert.equal(h2.game.G.state, 'playing', 'startGameAtWorld(5) did not start when unlocked');
  assert.equal(h2.game.G.world, 5);
  assert.equal(h2.game.G.levelId, 'world5-level1-first-gust');
  assert.equal(h2.game.G.musicTrack, 'blizzard-ridge', 'World 5 run did not switch to the blizzard track');
});

check('unknown level ids resolve to null and never throw; a bogus in-run level id is a no-op', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  assert.strictEqual(g.levelById('no-such-level'), null);
  assert.strictEqual(g.w4LevelById('world9-level9'), null);
  assert.strictEqual(g.levelById(null), null);
  assert.strictEqual(g.levelById(undefined), null);
  g.startGameAtWorld(4);
  G.levelId = 'bogus-level-id';
  h.runFrames(30, 1 / FPS); // step() calls completeW4Level() every frame
  assert.equal(G.state, 'playing', 'bogus level id broke the run');
  assert.equal(G.levelId, 'bogus-level-id', 'bogus level id was rewritten');
});

check('corrupt level JSON is refused loudly at parse/normalize time, never half-built', () => {
  const badJson = '{ "formatVersion": 1, "id": "broken", ';
  const r = parseLevel(badJson);
  assert.strictEqual(r.ok, false, 'malformed JSON parsed as ok');
  assert.ok(r.errors.length > 0, 'malformed JSON produced no errors');
  const noGoal = { formatVersion: 1, id: 'x', world: 1, name: 'X', spawn: { x: 0, y: 0, z: 0 }, platforms: [{ x: 0, z: 0, w: 5, d: 5, top: 0 }], fish: [], checkpoints: [] };
  assert.throws(() => normalizeLevel(noGoal), /goal/, 'level without a goal normalized without throwing');
  assert.throws(() => buildLevel(null, {}), /must be a level object/);
  const wrongWorld = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', 'world1-level1-sunset-shallows.json'), 'utf8'));
  wrongWorld.world = 9;
  assert.throws(() => normalizeLevel(wrongWorld), /world/, 'world 9 normalized without throwing');
});

check('every level file the manifest orders exists on disk and parses clean', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', 'manifest.json'), 'utf8'));
  assert.ok(Array.isArray(manifest.worlds) && manifest.worlds.length === 6, 'manifest must list 6 worlds');
  const seen = [];
  for (const w of manifest.worlds) {
    for (const f of w.levels) {
      const p = path.join(__dirname, '..', 'src', 'levels', f);
      assert.ok(fs.existsSync(p), 'manifest lists missing file: ' + f);
      const r = parseLevel(fs.readFileSync(p, 'utf8'));
      assert.strictEqual(r.ok, true, f + ' fails validation: ' + JSON.stringify(r.errors));
      assert.ok(seen.indexOf(r.level.id) < 0, 'duplicate level id: ' + r.level.id);
      seen.push(r.level.id);
    }
  }
  assert.strictEqual(seen.length, 12, 'manifest must order 12 levels, saw ' + seen.length);
});

check('a save carrying records for unknown level ids still loads and plays (nothing wiped)', () => {
  const save = JSON.parse(unlockedSave());
  save.levels = {
    'world4-level1': { bestFish: 7, bestTime: 19.5, medal: 'gold', secretsFound: [], completed: true },
    'bogus-level': { bestFish: 99, bestTime: -5, medal: 'platinum', secretsFound: 'junk', completed: 'yes' },
  };
  const h = loadGame({ save: JSON.stringify(save) });
  const g = h.game;
  assert.strictEqual(g.G.saveError, false, 'unknown level record set saveError');
  assert.strictEqual(g.save.levels['world4-level1'].bestFish, 7, 'valid record lost');
  // The junk record is sanitized (clamped to the record shape), not trusted as-is.
  assert.strictEqual(g.save.levels['bogus-level'].bestFish, 99, 'sanitize must keep the record shape (clamped, not dropped)');
  assert.strictEqual(g.save.levels['bogus-level'].medal, 'none', 'junk medal was trusted');
  assert.strictEqual(g.save.levels['bogus-level'].completed, false, 'junk completed flag was trusted');
  g.startGame();
  h.runFrames(30, 1 / FPS);
  assert.equal(g.G.state, 'playing', 'game did not play with an unknown level record present');
});

check('corrupt save in the game quarantines, starts fresh, and never overwrites the quarantine on persist', () => {
  const KEY = 'penguinPeaksSaveV1';
  const h = loadGame({ save: { [KEY]: '{corrupt{{{', [KEY + '.bak']: '{also bad' } });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(h.game.save.bestZone)), [0, 0, 0]);
  assert.strictEqual(h.game.G.saveError, true);
  assert.strictEqual(h.ls.getItem(KEY + '.corrupt'), '{corrupt{{{');
  h.game.startGame();
  h.runFrames(10, 1 / FPS);
  h.game.persist();
  assert.strictEqual(h.ls.getItem(KEY + '.corrupt'), '{corrupt{{{', 'persist destroyed the quarantine');
  assert.equal(h.game.G.state, 'playing', 'fresh start did not play after corrupt save');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
