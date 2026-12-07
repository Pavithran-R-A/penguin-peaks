'use strict';
/* PP-93 (WS-REVAL, Medium) — Backup recovery accepts malformed objects
 * as successfully recovered saves.
 *
 * PP-61 fixed the SAVE side: save() copies the previous primary to
 * .bak only when isBackupCandidate() passes (object + numeric
 * schemaVersion in [1,3] + bestZone[3] numbers + lifetimeFish/wins
 * sane). The LOAD side was never given the same rule:
 * SaveStore._recover() (src/saveStore.js, inlined app/index.html:2773)
 * accepts any parseable non-array object whose schemaVersion is
 * numeric <= 3 — and a MISSING or NON-NUMERIC schemaVersion is
 * silently treated as v1, so {"nonsense":true} "recovers" as a fresh
 * default save and the game reports G.saveRecovered with no progress.
 * The recovery side must apply the same structural validation as the
 * save side (consistent validation — brief §13); a backup that fails
 * it must fall through to 'corrupt' (bad bytes preserved under
 * .corrupt), never 'recovered'.
 *
 * Wired into tests/run-all.js (WS-F93, 2026-12-06).
 * Run: node tests/test-pp93-repro.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { SaveStore, SAVE_KEY, BACKUP_KEY } = require('../src/saveStore');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-93 — backup recovery accepts malformed objects');

function memStore(seed) {
  const store = Object.assign({}, seed || {});
  return {
    getItem(k) { return k in store ? store[k] : null; },
    setItem(k, v) { store[k] = String(v); },
    _store: store,
  };
}
function genuineV3() {
  return JSON.stringify({
    schemaVersion: 3, bestZone: [8, 8, 8], lifetimeFish: 50, wins: 2,
    bestTime: 12.5, ach: { ACH_COMPLETIONIST: true }, settings: undefined,
    unlockedWorld: 3, worldBest: { 1: null, 2: null, 3: null },
    levels: {}, cosmetics: undefined, bestRuns: {},
  });
}

check('a nonsense-object backup is NOT a recovered save', () => {
  const s = memStore({ [SAVE_KEY]: 'not json{', [BACKUP_KEY]: '{"nonsense":true}' });
  const r = new SaveStore(s).load();
  assert.equal(r.status, 'corrupt',
    'backup {"nonsense":true} was accepted as status=' + r.status +
    ' (recovered data lifetimeFish=' + (r.data && r.data.lifetimeFish) + ')');
});

check('a bare {"schemaVersion":3} backup (no save fields) is NOT recovered', () => {
  const s = memStore({ [SAVE_KEY]: 'not json{', [BACKUP_KEY]: '{"schemaVersion":3}' });
  const r = new SaveStore(s).load();
  assert.equal(r.status, 'corrupt',
    'backup {"schemaVersion":3} was accepted as status=' + r.status + ' with default data');
});

check('a v3 backup with junk core fields is NOT recovered', () => {
  const s = memStore({ [SAVE_KEY]: 'not json{',
    [BACKUP_KEY]: '{"schemaVersion":3,"bestZone":"junk","lifetimeFish":-5,"wins":"x"}' });
  const r = new SaveStore(s).load();
  assert.equal(r.status, 'corrupt',
    'backup with bestZone="junk", lifetimeFish=-5 was accepted as status=' + r.status);
});

check('CONTROL: a genuine v3 backup with real progress still recovers', () => {
  const s = memStore({ [SAVE_KEY]: 'not json{', [BACKUP_KEY]: genuineV3() });
  const r = new SaveStore(s).load();
  assert.equal(r.status, 'recovered', 'genuine backup was not recovered (status=' + r.status + ')');
  assert.equal(r.data.lifetimeFish, 50, 'recovered progress lost (lifetimeFish=' + r.data.lifetimeFish + ')');
  assert.equal(r.data.wins, 2, 'recovered progress lost (wins=' + r.data.wins + ')');
});

check('CONTROL: an array backup is refused (already correct)', () => {
  const s = memStore({ [SAVE_KEY]: 'not json{', [BACKUP_KEY]: '[]' });
  const r = new SaveStore(s).load();
  assert.equal(r.status, 'corrupt', 'array backup was accepted (status=' + r.status + ')');
});

check('CONTROL: a future-schema backup is refused (already correct)', () => {
  const s = memStore({ [SAVE_KEY]: 'not json{', [BACKUP_KEY]: '{"schemaVersion":99,"bestZone":[0,0,0],"lifetimeFish":0,"wins":0}' });
  const r = new SaveStore(s).load();
  assert.equal(r.status, 'corrupt', 'future backup was accepted (status=' + r.status + ')');
});

check('game path: a nonsense backup does not set G.saveRecovered', () => {
  const h = loadGame({ save: { [SAVE_KEY]: 'not json{', [BACKUP_KEY]: '{"nonsense":true}' } });
  assert.equal(h.game.G.saveRecovered, false,
    'game reported saveRecovered=true from a {"nonsense":true} backup');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
