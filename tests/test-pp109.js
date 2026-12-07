'use strict';
/* PP-109 (WS-AUDIT2, High) — Structurally corrupted primary saves are
 * silently migrated into empty profiles instead of recovering the last
 * valid backup.
 * SaveStore.load() treats ANY parseable object as a legacy save:
 * a missing/non-numeric schemaVersion normalizes to v1, so
 * {"nonsense":true} is migrated (status 'migrated') into a fresh
 * default profile, and a {"schemaVersion":3,"nonsense":true} object
 * passes straight to sanitize() (status 'ok') and comes out empty.
 * Neither path checks whether the object is a legitimate historical
 * save (hasSaneCoreFields), and neither consults the backup slot —
 * even when a valid backup holding the player's real progress exists.
 * The unparseable-primary path DOES recover (PP-23/PP-93), so only the
 * parseable-but-malformed primary has this gap. Controls below prove
 * a genuine v1 save still migrates and an unparseable primary still
 * recovers; the fix must keep both.
 * Run: node tests/test-pp109.js — EXPECTED: PASS on fixed source (WS-FIX2).
 */
const assert = require('node:assert/strict');
const { SaveStore, SAVE_KEY, BACKUP_KEY } = require('../src/saveStore');
const { defaultBindings } = require('../src/input');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function memStore(seed) {
  const s = Object.assign({}, seed || {});
  return { getItem(k) { return k in s ? s[k] : null; },
    setItem(k, v) { s[k] = String(v); }, removeItem(k) { delete s[k]; } };
}
function goodBackup() {
  return JSON.stringify({ schemaVersion: 3, bestZone: [8, 5, 0], lifetimeFish: 120, wins: 3,
    bestTime: 95.5, ach: {}, settings: { quality: 'high', renderScale: 1, musicVol: 0.8,
    sfxVol: 0.8, muted: false, reduceShake: false, reduceFlash: false, bindings: defaultBindings() },
    unlockedWorld: 3, worldBest: { 1: { time: 40, fish: 8 }, 2: null, 3: null }, levels: {},
    cosmetics: { owned: [], equipped: {} }, bestRuns: {},
    bestTimeCampaign: { levels: 24, worlds: 8 }, legacyBestTimes: [], legacyWorldBests: [] });
}

console.log('PP-109 — structurally corrupted primary saves');

check('parseable non-save primary {"nonsense":true} recovers the valid backup, not an empty profile', () => {
  const res = new SaveStore(memStore({
    [SAVE_KEY]: JSON.stringify({ nonsense: true }), [BACKUP_KEY]: goodBackup() })).load();
  assert.equal(res.status, 'recovered', 'status was ' + res.status + ' (silent migration to an empty profile)');
  assert.equal(res.data.lifetimeFish, 120, 'recovered profile has lifetimeFish=' + res.data.lifetimeFish + ' (backup held 120)');
});

check('v3 object with no save fields {"schemaVersion":3,"nonsense":true} recovers the valid backup', () => {
  const res = new SaveStore(memStore({
    [SAVE_KEY]: JSON.stringify({ schemaVersion: 3, nonsense: true }), [BACKUP_KEY]: goodBackup() })).load();
  assert.equal(res.status, 'recovered', 'status was ' + res.status + ' (sanitize turned it into an empty profile)');
  assert.equal(res.data.lifetimeFish, 120, 'profile has lifetimeFish=' + res.data.lifetimeFish + ' (backup held 120)');
});

check('v2-shaped primary with garbage core fields recovers the valid backup', () => {
  const res = new SaveStore(memStore({
    [SAVE_KEY]: JSON.stringify({ schemaVersion: 2, bestZone: 'junk', lifetimeFish: 'lots' }),
    [BACKUP_KEY]: goodBackup() })).load();
  assert.equal(res.status, 'recovered', 'status was ' + res.status + ' (garbage core migrated to an empty profile)');
  assert.equal(res.data.lifetimeFish, 120, 'profile has lifetimeFish=' + res.data.lifetimeFish + ' (backup held 120)');
});

check('CONTROL: a genuine v1 save still migrates (not recovered as corruption)', () => {
  const v1 = JSON.stringify({ bestZone: [4, 0, 0], lifetimeFish: 9, wins: 0, bestTime: 0, ach: {}, unlockedWorld: 1 });
  const res = new SaveStore(memStore({ [SAVE_KEY]: v1, [BACKUP_KEY]: goodBackup() })).load();
  assert.equal(res.status, 'migrated', 'genuine v1 status was ' + res.status);
  assert.equal(res.data.lifetimeFish, 9, 'genuine v1 lifetimeFish was ' + res.data.lifetimeFish + ' (expected 9)');
});

check('CONTROL: an unparseable primary still recovers from the backup (PP-23)', () => {
  const res = new SaveStore(memStore({ [SAVE_KEY]: '{not json', [BACKUP_KEY]: goodBackup() })).load();
  assert.equal(res.status, 'recovered', 'unparseable primary status was ' + res.status);
  assert.equal(res.data.lifetimeFish, 120, 'recovered lifetimeFish was ' + res.data.lifetimeFish + ' (expected 120)');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
