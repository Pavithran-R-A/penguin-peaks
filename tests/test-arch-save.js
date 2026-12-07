'use strict';
/* Phase C prototype tests: save storage (src/saveStore.js).
 * Standalone: node tests/test-arch-save.js — exit 0 iff all pass.
 * Uses an in-memory localStorage stand-in; no disk, no DOM.
 */
const assert = require('node:assert');
const {
  SaveStore, SCHEMA_VERSION, SAVE_KEY, BACKUP_KEY, CORRUPT_KEY,
  defaultSave, migrate
} = require('../src/saveStore');

function memStorage(initial) {
  const map = Object.assign({}, initial || {});
  return {
    getItem: (k) => (k in map ? map[k] : null),
    setItem: (k, v) => { map[k] = String(v); },
    removeItem: (k) => { delete map[k]; },
    _map: map
  };
}

let n = 0;
function check(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

check('fresh load returns a v3 default save', () => {
  const store = new SaveStore(memStorage());
  const r = store.load();
  assert.strictEqual(r.status, 'fresh');
  assert.strictEqual(r.data.schemaVersion, SCHEMA_VERSION);
  assert.deepStrictEqual(r.data.bestZone, [0, 0, 0]);
  assert.deepStrictEqual(r.data.cosmetics.owned, ['scarf-red']);
});

check('save then load round-trips', () => {
  const storage = memStorage();
  const store = new SaveStore(storage);
  const data = defaultSave();
  data.lifetimeFish = 42; data.wins = 2; data.bestTime = 95.5;
  data.ach.ACH_FISH_50 = true;
  assert.strictEqual(store.save(data), true);
  const r = new SaveStore(storage).load();
  assert.strictEqual(r.status, 'ok');
  assert.strictEqual(r.data.lifetimeFish, 42);
  assert.strictEqual(r.data.bestTime, 95.5);
  assert.strictEqual(r.data.ach.ACH_FISH_50, true);
});

check('PP-23: v2 save migrates to v3 and seeds per-level records', () => {
  const v2 = {
    schemaVersion: 2, bestZone: [8, 5, 0], lifetimeFish: 120, wins: 3,
    bestTime: 110.2, ach: { ACH_FISH_50: true },
    settings: { quality: 'low', renderScale: 0.75, musicVol: 0.5, sfxVol: 0.5, muted: false, reduceShake: true, reduceFlash: false, bindings: defaultSave().settings.bindings },
    unlockedWorld: 2
  };
  const store = new SaveStore(memStorage({ [SAVE_KEY]: JSON.stringify(v2) }));
  const r = store.load();
  assert.strictEqual(r.status, 'migrated');
  assert.strictEqual(r.data.schemaVersion, SCHEMA_VERSION);
  assert.deepStrictEqual(r.data.bestZone, [8, 5, 0], 'v2 fields preserved');
  assert.strictEqual(r.data.levels['world1-level1'].bestFish, 8);
  assert.strictEqual(r.data.levels['world2-level1'].bestFish, 5);
  assert.strictEqual(r.data.levels['world3-level1'], undefined);
  assert.strictEqual(r.data.settings.quality, 'low');
});

check('v1 save (no schemaVersion, no settings) migrates with defaults', () => {
  const v1 = { bestZone: [3, 0, 0], lifetimeFish: 10, wins: 0, bestTime: 0, ach: {} };
  const store = new SaveStore(memStorage({ [SAVE_KEY]: JSON.stringify(v1) }));
  const r = store.load();
  assert.strictEqual(r.status, 'migrated');
  assert.strictEqual(r.data.settings.quality, 'high', 'missing settings get defaults');
  assert.strictEqual(r.data.unlockedWorld, 1);
});

check('PP-23: future schema is never overwritten', () => {
  const future = JSON.stringify({ schemaVersion: 99, bestZone: [8, 8, 8] });
  const storage = memStorage({ [SAVE_KEY]: future });
  const store = new SaveStore(storage);
  const r = store.load();
  assert.strictEqual(r.status, 'future');
  assert.strictEqual(r.data, null);
  assert.strictEqual(r.futureVersion, 99);
  assert.strictEqual(storage._map[SAVE_KEY], future, 'future save bytes untouched');
});

check('PP-23: corrupt primary recovers from backup', () => {
  const good = defaultSave(); good.lifetimeFish = 77;
  const storage = memStorage({
    [SAVE_KEY]: '{corrupt json!!!',
    [BACKUP_KEY]: JSON.stringify(good)
  });
  const store = new SaveStore(storage);
  const r = store.load();
  assert.strictEqual(r.status, 'recovered');
  assert.strictEqual(r.data.lifetimeFish, 77);
});

check('PP-23: corrupt primary + corrupt backup starts fresh but preserves the bad bytes', () => {
  const storage = memStorage({ [SAVE_KEY]: '{bad', [BACKUP_KEY]: '{also bad' });
  const store = new SaveStore(storage);
  const r = store.load();
  assert.strictEqual(r.status, 'corrupt');
  assert.strictEqual(r.data.lifetimeFish, 0);
  assert.strictEqual(storage._map[CORRUPT_KEY], '{bad');
});

check('save writes the previous good value to the backup slot', () => {
  const storage = memStorage();
  const store = new SaveStore(storage);
  const first = defaultSave(); first.lifetimeFish = 5;
  assert.strictEqual(store.save(first), true);
  const second = defaultSave(); second.lifetimeFish = 9;
  assert.strictEqual(store.save(second), true);
  assert.strictEqual(JSON.parse(storage._map[BACKUP_KEY]).lifetimeFish, 5);
  assert.strictEqual(JSON.parse(storage._map[SAVE_KEY]).lifetimeFish, 9);
});

check('hand-edited impossible values are clamped on load', () => {
  const bad = defaultSave();
  bad.bestZone = [99, -5, 3]; bad.lifetimeFish = -4; bad.unlockedWorld = 42;
  bad.levels = { 'world1-level1': { bestFish: 999, medal: 'platinum', bestTime: -1, completed: 'yes' } };
  const storage = memStorage({ [SAVE_KEY]: JSON.stringify(bad) });
  const r = new SaveStore(storage).load();
  assert.strictEqual(r.status, 'ok');
  assert.deepStrictEqual(r.data.bestZone, [26, 0, 3]); // WS-CAMP123 (PP-104): cap is the world's fish total (26), not 8
  assert.strictEqual(r.data.lifetimeFish, 0);
  assert.strictEqual(r.data.unlockedWorld, 8);
  // PP-73: the cap is the level's real fish total (8 for world1-level1),
  // not the old generic 99 — a 999-fish claim clamps to 8, not 99.
  assert.strictEqual(r.data.levels['world1-level1'].bestFish, 8);
  assert.strictEqual(r.data.levels['world1-level1'].medal, 'none');
  assert.strictEqual(r.data.levels['world1-level1'].completed, false);
});

check('storage failure on save returns false and sets saveError, never throws', () => {
  const failing = {
    getItem: () => null,
    setItem: () => { throw new Error('QuotaExceededError'); }
  };
  const store = new SaveStore(failing);
  assert.strictEqual(store.save(defaultSave()), false);
  assert.strictEqual(store.saveError, true);
});

check('PP-11/PP-13: practice/invalid runs never overwrite a valid best', () => {
  const store = new SaveStore(memStorage());
  const data = defaultSave();
  store.recordLevelRun(data, 'world1-level1', { fish: 8, time: 95, medal: 'gold', completed: true, valid: true });
  assert.strictEqual(data.levels['world1-level1'].bestTime, 95);
  assert.strictEqual(data.bestRuns['world1-level1'].time, 95);
  // A faster but INVALID run (stalled / practice) must not touch the record.
  store.recordLevelRun(data, 'world1-level1', { fish: 8, time: 40, medal: 'gold', completed: true, valid: false });
  assert.strictEqual(data.levels['world1-level1'].bestTime, 95);
  assert.strictEqual(data.bestRuns['world1-level1'].time, 95);
  // A slower valid run must not overwrite either; best fish still updates.
  store.recordLevelRun(data, 'world1-level1', { fish: 8, time: 120, medal: 'silver', completed: true, valid: true });
  assert.strictEqual(data.levels['world1-level1'].bestTime, 95);
  assert.strictEqual(data.levels['world1-level1'].medal, 'gold', 'best medal kept');
});

check('recordLevelRun accumulates secrets without duplicates', () => {
  const store = new SaveStore(memStorage());
  const data = defaultSave();
  store.recordLevelRun(data, 'world4-level1', { fish: 6, time: 100, medal: 'bronze', completed: true, valid: true, secretsFound: ['w4l1-hidden-ledge'] });
  store.recordLevelRun(data, 'world4-level1', { fish: 6, time: 90, medal: 'bronze', completed: true, valid: true, secretsFound: ['w4l1-hidden-ledge'] });
  assert.deepStrictEqual(data.levels['world4-level1'].secretsFound, ['w4l1-hidden-ledge']);
});

check('migrate() is pure: it does not mutate its input', () => {
  const v2 = { schemaVersion: 2, bestZone: [8, 0, 0], lifetimeFish: 1 };
  const before = JSON.stringify(v2);
  migrate(v2);
  assert.strictEqual(JSON.stringify(v2), before);
});

check('defaultSettings include the pause binding (game parity, M4 Step 3)', () => {
  const { defaultSettings } = require('../src/saveStore');
  assert.deepStrictEqual(defaultSettings().bindings.pause, ['KeyP', 'Escape']);
  assert.deepStrictEqual(defaultSave().settings.bindings.pause, ['KeyP', 'Escape']);
});

check('PP-11: v2 worldBest migrates to v3 intact; malformed entries are dropped', () => {
  const v2 = {
    schemaVersion: 2, bestZone: [8, 8, 0], lifetimeFish: 5, wins: 1, bestTime: 95,
    ach: {}, settings: defaultSave().settings,
    worldBest: { 1: { time: 95.5, fish: 8 }, 2: { time: -3, fish: 99 }, 3: null },
    unlockedWorld: 2
  };
  const store = new SaveStore(memStorage({ [SAVE_KEY]: JSON.stringify(v2) }));
  const r = store.load();
  assert.strictEqual(r.status, 'migrated');
  assert.deepStrictEqual(r.data.worldBest[1], { time: 95.5, fish: 8 });
  assert.strictEqual(r.data.worldBest[2], null, 'negative time must not migrate');
  assert.strictEqual(r.data.worldBest[3], null);
});

check('PP-25: hostile saved bindings are dropped on load, action keeps its default', () => {
  const { isValidKeyCode } = require('../src/saveStore');
  assert.strictEqual(isValidKeyCode('Space'), true);
  assert.strictEqual(isValidKeyCode('KeyW'), true);
  assert.strictEqual(isValidKeyCode('<img src=x>'), false);
  assert.strictEqual(isValidKeyCode('javascript:alert(1)'), false);
  assert.strictEqual(isValidKeyCode(''), false);
  const bad = defaultSave();
  bad.settings.bindings.jump = ['<img src=x>', 'Space'];
  bad.settings.bindings.forward = ['<script>alert(1)</script>'];
  bad.settings.bindings.slide = 'not-an-array';
  const store = new SaveStore(memStorage({ [SAVE_KEY]: JSON.stringify(bad) }));
  const r = store.load();
  assert.strictEqual(r.status, 'ok');
  assert.deepStrictEqual(r.data.settings.bindings.jump, ['Space']);
  assert.deepStrictEqual(r.data.settings.bindings.forward, ['KeyW', 'ArrowUp']);
  assert.deepStrictEqual(r.data.settings.bindings.slide, ['KeyX']);
});

check('PP-23: save() never lets a corrupt primary clobber the good backup', () => {
  const good = defaultSave(); good.lifetimeFish = 77;
  const storage = memStorage({
    [SAVE_KEY]: '{corrupt json!!!',
    [BACKUP_KEY]: JSON.stringify(good)
  });
  const store = new SaveStore(storage);
  const fresh = defaultSave(); fresh.lifetimeFish = 1;
  assert.strictEqual(store.save(fresh), true);
  assert.strictEqual(JSON.parse(storage._map[BACKUP_KEY]).lifetimeFish, 77,
    'the good backup must survive a persist that follows a corrupt primary');
  assert.strictEqual(JSON.parse(storage._map[SAVE_KEY]).lifetimeFish, 1);
});

check('m2g: malformed (non-numeric) schemaVersion normalizes to v1 and migrates, not future', () => {
  for (const bad of ['banana', NaN, null, {}, []]) {
    const store = new SaveStore(memStorage({ [SAVE_KEY]: JSON.stringify({ bestZone: [3, 0, 0], schemaVersion: bad }) }));
    const r = store.load();
    assert.strictEqual(r.status, 'migrated', 'schemaVersion ' + JSON.stringify(bad) + ' gave ' + r.status);
    assert.strictEqual(r.data.bestZone[0], 3, 'progress lost on malformed schemaVersion');
    assert.strictEqual(r.data.schemaVersion, SCHEMA_VERSION);
  }
  const future = new SaveStore(memStorage({ [SAVE_KEY]: JSON.stringify({ schemaVersion: 99, bestZone: [8, 8, 8] }) }));
  const rf = future.load();
  assert.strictEqual(rf.status, 'future');
  assert.strictEqual(rf.futureVersion, 99);
});

check('PP-23: a future-versioned backup is never restored (falls through to corrupt)', () => {
  const storage = memStorage({
    [SAVE_KEY]: '{corrupt',
    [BACKUP_KEY]: JSON.stringify({ schemaVersion: 99, bestZone: [8, 8, 8] })
  });
  const r = new SaveStore(storage).load();
  assert.strictEqual(r.status, 'corrupt');
  assert.deepStrictEqual(r.data.bestZone, [0, 0, 0]);
});

console.log(`\nPASS: ${n} save-storage checks`);
