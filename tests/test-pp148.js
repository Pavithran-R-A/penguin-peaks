'use strict';
/* PP-148 (High) — Temporarily inaccessible backup (WS-NEW6).
 *
 * src/saveStore.js _recover() used to swallow a backup-read
 * exception and fall through to the unrecoverable-corruption
 * outcome: a TRANSIENT I/O failure was reported as 'corrupt', the
 * game started a fresh profile, and the next persist could
 * overwrite the primary (and then the good backup) while recovery
 * was still possible (reproduced 2026-12-08 on base c73396a:
 * status 'corrupt', readError false, save() NOT refused).
 *
 * FIX: _recover() distinguishes missing / structurally corrupted /
 * unsupported-schema / temporarily-inaccessible backups and reports
 * the state as `backupStatus`. A transient read failure returns
 * 'read-error' and sets readError, so save() refuses every write
 * while recovery remains possible; a later load whose read succeeds
 * recovers normally. Quota failure on write already returns false
 * with saveError set (pinned here); the backup slot is never
 * overwritten by a failed write.
 * Run: node tests/test-pp148.js
 */
const assert = require('node:assert/strict');
const { SaveStore, defaultSave } = require('../src/saveStore');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function memStore(seed) {
  const m = Object.assign({}, seed || {});
  return { getItem(k) { return k in m ? m[k] : null; }, setItem(k, v) { m[k] = String(v); }, _m: m };
}
function goodBackup() {
  const g = defaultSave();
  g.lifetimeFish = 42; g.wins = 2; g.bestTime = 123.4; g.bestZone = [5, 0, 0];
  return JSON.stringify(g);
}

console.log('PP-148 — backup recovery: transient inaccessibility must not read as corruption');

check('a transient backup-read failure returns read-error, blocks writes, and recovers on retry', () => {
  let throws = true;
  const m = { penguinPeaksSaveV1: 'not json{{{', 'penguinPeaksSaveV1.bak': goodBackup() };
  const storage = {
    getItem(k) { if (k === 'penguinPeaksSaveV1.bak' && throws) throw new Error('EIO transient'); return k in m ? m[k] : null; },
    setItem(k, v) { m[k] = String(v); },
  };
  const store = new SaveStore(storage);
  const r = store.load();
  assert.equal(r.status, 'read-error', 'status was ' + r.status + ' (expected read-error, not corrupt)');
  assert.equal(r.backupStatus, 'temporarily-inaccessible', 'backupStatus was ' + r.backupStatus);
  assert.equal(store.readError, true, 'readError flag not set — save() would overwrite the real save');
  assert.equal(store.save(defaultSave()), false, 'save() must refuse while recovery remains possible');
  assert.equal(m.penguinPeaksSaveV1, 'not json{{{', 'the corrupt primary was overwritten during the transient failure');
  throws = false; // storage recovered
  const r2 = new SaveStore(storage).load();
  assert.equal(r2.status, 'recovered', 'retry status was ' + r2.status);
  assert.equal(r2.data.lifetimeFish, 42, 'retry did not restore the backup');
  assert.equal(new SaveStore(storage).save(r2.data), true, 'save() must work again after recovery');
});

check('missing backup is corrupt with backupStatus missing, and the bad bytes are quarantined', () => {
  const s = memStore({ penguinPeaksSaveV1: 'bad{{{' });
  const r = new SaveStore(s).load();
  assert.equal(r.status, 'corrupt', 'status was ' + r.status);
  assert.equal(r.backupStatus, 'missing', 'backupStatus was ' + r.backupStatus);
  assert.equal(s._m['penguinPeaksSaveV1.corrupt'], 'bad{{{', 'corrupt bytes were not preserved under .corrupt');
});

check('structurally corrupted backup (unparseable) is corrupt with backupStatus corrupt', () => {
  const r = new SaveStore(memStore({ penguinPeaksSaveV1: 'bad{{{', 'penguinPeaksSaveV1.bak': 'also bad{{{' })).load();
  assert.equal(r.status, 'corrupt', 'status was ' + r.status);
  assert.equal(r.backupStatus, 'corrupt', 'backupStatus was ' + r.backupStatus);
});

check('future-schema backup is unsupported-schema (never restored, never overwritten)', () => {
  const future = JSON.stringify({ schemaVersion: 99, bestZone: [1, 0, 0], lifetimeFish: 1, wins: 0, bestTime: 1 });
  const s = memStore({ penguinPeaksSaveV1: 'bad{{{', 'penguinPeaksSaveV1.bak': future });
  const r = new SaveStore(s).load();
  assert.equal(r.status, 'corrupt', 'status was ' + r.status);
  assert.equal(r.backupStatus, 'unsupported-schema', 'backupStatus was ' + r.backupStatus);
  assert.equal(s._m['penguinPeaksSaveV1.bak'], future, 'the future-schema backup was overwritten');
});

check('quota failure on save: save() returns false, sets saveError, leaves primary and backup untouched', () => {
  const s = memStore({ penguinPeaksSaveV1: goodBackup(), 'penguinPeaksSaveV1.bak': goodBackup() });
  s.setItem = function (k, v) { if (k === 'penguinPeaksSaveV1') throw new Error('QuotaExceededError'); s._m[k] = String(v); };
  const store = new SaveStore(s);
  const data = defaultSave(); data.lifetimeFish = 999;
  assert.equal(store.save(data), false, 'quota-failing save must return false, not throw');
  assert.equal(store.saveError, true, 'saveError not set on quota failure');
  assert.equal(JSON.parse(s._m.penguinPeaksSaveV1).lifetimeFish, 42, 'quota failure overwrote the primary');
  assert.equal(JSON.parse(s._m['penguinPeaksSaveV1.bak']).lifetimeFish, 42, 'quota failure overwrote the backup');
});

check('a failing BACKUP write does not fail the save (best-effort backup, primary still writes)', () => {
  const s = memStore({ penguinPeaksSaveV1: goodBackup() });
  s.setItem = function (k, v) { if (k === 'penguinPeaksSaveV1.bak') throw new Error('EIO on backup slot'); s._m[k] = String(v); };
  const store = new SaveStore(s);
  const data = defaultSave(); data.lifetimeFish = 7;
  assert.equal(store.save(data), true, 'a backup-slot failure must not fail the primary write');
  assert.equal(JSON.parse(s._m.penguinPeaksSaveV1).lifetimeFish, 7, 'primary did not write');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-148 CHECKS PASSED');
