'use strict';
/* M4 Step 3 live tests: SaveStore adopted in app/index.html.
 *
 * The module is covered by tests/test-arch-save.js; this file proves the
 * GAME migrates through it: v1->v3, v2->v3, corrupt, future-schema, and
 * that every v2 field (incl. worldBest and the settings bindings) survives
 * a real loadSave()/persist() round-trip in the running game.
 *
 * Run: node tests/test-arch-save-live.js (wired into run-all.js as arch7).
 */
const assert = require('node:assert');
const { loadGame } = require('./harness');
const { defaultSave } = require('../src/saveStore');

let n = 0;
function check(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

const KEY = 'penguinPeaksSaveV1';
const BAK = KEY + '.bak';
const CORRUPT = KEY + '.corrupt';
function zone(h) { return JSON.parse(JSON.stringify(h.game.save.bestZone)); }

check('v1 save migrates to v3 in the game, progress kept, level records seeded', () => {
  const v1 = JSON.stringify({
    bestZone: [8, 6, 0], lifetimeFish: 42, wins: 1, bestTime: 50.5,
    ach: { ACH_FIRST_CATCH: true }
  });
  const h = loadGame({ save: v1 });
  assert.deepStrictEqual(zone(h), [8, 6, 0]);
  assert.strictEqual(h.game.save.lifetimeFish, 42);
  assert.strictEqual(h.game.save.schemaVersion, 3);
  assert.strictEqual(h.game.save.levels['world1-level3'].bestFish, 8);
  assert.strictEqual(h.game.save.levels['world2-level3'].bestFish, 6);
  assert.strictEqual(h.game.save.worldBest[1], null);
  h.game.persist();
  const written = JSON.parse(h.ls.getItem(KEY));
  assert.strictEqual(written.schemaVersion, 3);
  assert.deepStrictEqual(written.bestZone, [8, 6, 0]);
});

check('v2 save migrates to v3: worldBest kept, hostile bindings dropped, settings kept', () => {
  const settings = defaultSave().settings;
  settings.quality = 'low';
  settings.bindings.jump = ['<img src=x>', 'Space'];
  const v2 = JSON.stringify({
    schemaVersion: 2, bestZone: [5, 2, 0], lifetimeFish: 10, wins: 0, bestTime: 0,
    ach: {}, settings: settings, unlockedWorld: 2,
    worldBest: { 1: { time: 95.5, fish: 8 }, 2: null, 3: null }
  });
  const h = loadGame({ save: v2 });
  assert.strictEqual(h.game.save.schemaVersion, 3);
  assert.deepStrictEqual(zone(h), [5, 2, 0]);
  assert.strictEqual(h.game.save.unlockedWorld, 2);
  assert.strictEqual(h.game.save.settings.quality, 'low');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(h.game.save.worldBest[1])), { time: 95.5, fish: 8 });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(h.game.save.settings.bindings.jump)), ['Space']);
  assert.strictEqual(h.game.save.settings.bindings.pause[0], 'KeyP');
});

check('v3 save loads as ok and survives a persist round-trip with worldBest', () => {
  const v3 = defaultSave();
  v3.bestZone = [8, 8, 8]; v3.lifetimeFish = 500; v3.wins = 4; v3.bestTime = 88;
  v3.worldBest[2] = { time: 120, fish: 8 };
  const h = loadGame({ save: JSON.stringify(v3) });
  assert.strictEqual(h.game.save.schemaVersion, 3);
  assert.strictEqual(h.game.save.lifetimeFish, 500);
  h.game.save.worldBest[3] = { time: 200, fish: 8 };
  h.game.persist();
  const written = JSON.parse(h.ls.getItem(KEY));
  assert.deepStrictEqual(written.worldBest[2], { time: 120, fish: 8 });
  assert.deepStrictEqual(written.worldBest[3], { time: 200, fish: 8 });
  assert.strictEqual(written.schemaVersion, 3);
});

check('corrupt primary recovers from the backup in the game (PP-23)', () => {
  const good = defaultSave(); good.bestZone = [5, 2, 0]; good.lifetimeFish = 42;
  const h = loadGame({ save: { [KEY]: '{this is not json', [BAK]: JSON.stringify(good) } });
  assert.strictEqual(h.game.G.saveRecovered, true);
  assert.strictEqual(h.game.save.lifetimeFish, 42);
  const now = JSON.parse(h.ls.getItem(KEY));
  assert.strictEqual(now.lifetimeFish, 42, 'recovery was not persisted');
  assert.strictEqual(now.schemaVersion, 3);
});

check('corrupt primary + corrupt backup quarantines and starts fresh (PP-23)', () => {
  const h = loadGame({ save: { [KEY]: '{corrupt{{{', [BAK]: '{also bad' } });
  assert.deepStrictEqual(zone(h), [0, 0, 0]);
  assert.strictEqual(h.game.G.saveError, true);
  assert.strictEqual(h.ls.getItem(CORRUPT), '{corrupt{{{');
  h.game.persist();
  assert.strictEqual(h.ls.getItem(CORRUPT), '{corrupt{{{', 'persist destroyed the quarantine');
});

check('future schema (v99) is never loaded and never overwritten (PP-23)', () => {
  const future = JSON.stringify({ schemaVersion: 99, bestZone: [8, 8, 8], lifetimeFish: 999 });
  const h = loadGame({ save: { [KEY]: future } });
  assert.deepStrictEqual(zone(h), [0, 0, 0]);
  assert.strictEqual(h.game.G.saveFutureSchema, true);
  h.game.persist();
  assert.strictEqual(h.ls.getItem(KEY), future);
});

check('denied storage: persist fails visibly, never throws, progress kept in memory', () => {
  const h = loadGame({ failWrites: true });
  h.game.save.lifetimeFish = 7;
  h.game.persist();
  assert.strictEqual(h.game.G.saveError, true);
  assert.strictEqual(h.game.save.lifetimeFish, 7, 'in-memory progress was lost on a failed persist');
});

console.log('\n' + n + ' SaveStore live-adoption checks passed.');
