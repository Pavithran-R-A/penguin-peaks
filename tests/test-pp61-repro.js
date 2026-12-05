'use strict';
/* WS-PPREPRO — PP-61 (brief PP-57): validate backup-save structure
 * before replacing the last known good backup.
 * REPRO ONLY. Standalone, NOT wired into tests/run-all.js.
 * Run: node tests/test-pp61-repro.js   (expect FAILs on d310b59)
 *
 * Evidence: src/saveStore.js SaveStore.save() (:~342-360): the
 * previous primary is copied to BACKUP_KEY when it merely PARSES:
 *   var prevParsed = JSON.parse(previous);
 *   if (prevParsed && typeof prevParsed === 'object') {
 *     storage.setItem(BACKUP_KEY, previous); }
 * typeof [] === 'object', so a parseable ARRAY qualifies as a "good"
 * backup; a malformed OBJECT (e.g. {"nonsense":true}, no schemaVersion,
 * no fields at all) qualifies too — there is no schemaVersion check,
 * no field check, no sanitize() call on the previous value. The
 * recovery side is stricter: _recover() rejects Array backups
 * (:~300-310, `!Array.isArray(parsed)`) — so the save path can
 * install a backup the load path will itself refuse, destroying the
 * last known good copy. A corrupt primary is the exact moment the
 * backup matters most, and this is when save() is most likely to
 * overwrite it (every persist() after a corruption event).
 * Fix acceptance: save() copies the previous primary to .bak ONLY
 * after it validates as a v3-shaped save (object, non-array,
 * numeric schemaVersion <= SCHEMA_VERSION, required fields sane —
 * reuse sanitize()/load-shape validation); otherwise the good backup
 * is left untouched.
 */
const assert = require('node:assert/strict');
const { SaveStore, defaultSave, BACKUP_KEY, SAVE_KEY } = require('../src/saveStore');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function memStorage(seed) {
  const store = { ...seed };
  return {
    _store: store,
    getItem(k) { return k in store ? store[k] : null; },
    setItem(k, v) { store[k] = String(v); },
    removeItem(k) { delete store[k]; },
  };
}
function goodSaveRaw() {
  const d = defaultSave();
  d.bestZone = [8, 8, 8]; d.lifetimeFish = 24; d.wins = 1;
  return JSON.stringify(d);
}

console.log('PP-61 (brief PP-57) repro — backup overwritten by unvalidated previous primary');

check('a parseable ARRAY primary must NOT replace the good backup', () => {
  const goodBackup = goodSaveRaw();
  const st = memStorage({ [SAVE_KEY]: '[]', [BACKUP_KEY]: goodBackup });
  const ss = new SaveStore(st);
  const fresh = defaultSave();
  fresh.bestZone = [1, 0, 0];
  assert.strictEqual(ss.save(fresh), true, 'save failed');
  assert.strictEqual(st.getItem(BACKUP_KEY), goodBackup,
    'backup was overwritten with the array primary: ' + st.getItem(BACKUP_KEY));
});

check('a malformed OBJECT primary (no schema, no fields) must NOT replace the good backup', () => {
  const goodBackup = goodSaveRaw();
  const st = memStorage({ [SAVE_KEY]: '{"nonsense":true}', [BACKUP_KEY]: goodBackup });
  const ss = new SaveStore(st);
  const fresh = defaultSave();
  fresh.bestZone = [1, 0, 0];
  assert.strictEqual(ss.save(fresh), true, 'save failed');
  assert.strictEqual(st.getItem(BACKUP_KEY), goodBackup,
    'backup was overwritten with the malformed object: ' + st.getItem(BACKUP_KEY));
});

check('a primary with a FUTURE schemaVersion must NOT replace the good backup', () => {
  const goodBackup = goodSaveRaw();
  const future = defaultSave();
  future.schemaVersion = 99;
  const st = memStorage({ [SAVE_KEY]: JSON.stringify(future), [BACKUP_KEY]: goodBackup });
  const ss = new SaveStore(st);
  const fresh = defaultSave();
  fresh.bestZone = [1, 0, 0];
  assert.strictEqual(ss.save(fresh), true, 'save failed');
  assert.strictEqual(st.getItem(BACKUP_KEY), goodBackup,
    'backup was overwritten with a future-schema primary: ' + st.getItem(BACKUP_KEY).slice(0, 80));
});

check('CONTROL: _recover() itself refuses an array backup (the load side is stricter than the save side)', () => {
  const st = memStorage({ [SAVE_KEY]: '{corrupt', [BACKUP_KEY]: '[]' });
  const ss = new SaveStore(st);
  const res = ss.load();
  assert.strictEqual(res.status, 'corrupt',
    'load() recovered from an array backup (status ' + res.status + ') — expected corrupt');
});

console.log(failures ? ('PP-61 REPRODUCED: ' + failures + ' check(s) failing — backup can be clobbered by bad primaries') : 'PP-61 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
