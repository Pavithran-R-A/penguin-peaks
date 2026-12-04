'use strict';
/* WS-A Phase A evidence for PP-23 (save integrity and recovery).
 * (a) loadSave() (app/index.html:790) reports a corrupt save and keeps
 * defaults — but nothing backs the corrupt blob up, so the next
 * persist() silently overwrites it with a fresh profile: recoverable
 * data is destroyed. (b) A future-schema save (schemaVersion 99 with
 * unknown fields) is silently downgraded: loadSave() forces
 * schemaVersion=2 and drops unknown fields, and persist() writes the
 * downgraded save back over the original.
 * Run: node tests/test-pp23-evidence.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-23 evidence — save integrity and recovery');

check('a corrupt save is backed up, not silently overwritten by the next persist', () => {
  const corrupt = 'corrupt{{{not json';
  const h = loadGame({ save: corrupt });
  assert.equal(h.game.G.saveError, true, 'setup failed: corrupt save did not set saveError');
  h.game.persist(); // first write after the failed load (e.g. a fish pickup)
  const keys = Object.keys(h.ls._store);
  const backup = keys.filter((k) => k !== 'penguinPeaksSaveV1').map((k) => h.ls.getItem(k));
  const preserved = backup.some((v) => v === corrupt) || h.ls.getItem('penguinPeaksSaveV1') === corrupt;
  assert.ok(preserved, 'corrupt save was overwritten with no backup (keys now: ' + keys.join(', ') + ')');
});

check('a future-schema save is not silently downgraded on persist', () => {
  const future = JSON.stringify({ schemaVersion: 99, futureField: 'keepme', bestZone: [8, 8, 8] });
  const h = loadGame({ save: future });
  h.game.persist();
  const written = JSON.parse(h.ls.getItem('penguinPeaksSaveV1'));
  assert.equal(written.schemaVersion, 99, 'future-schema save was silently rewritten as v' + written.schemaVersion);
  assert.equal(written.futureField, 'keepme', 'unknown future field was dropped by the rewrite');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
