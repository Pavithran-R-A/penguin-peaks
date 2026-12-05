'use strict';
/* PP-23 — save integrity / recovery.
 * Today a corrupt save is silently overwritten by the next persist()
 * (no backup, no recovery), and a save from a NEWER schema version
 * (schemaVersion 99) is silently rewritten as v2 — future progress
 * destroyed by an older build.
 * Repair: persist() keeps the last parseable save as
 * penguinPeaksSaveV1.bak; a corrupt primary is recovered from the
 * backup (and the recovery persisted); with no backup the corrupt raw
 * is quarantined under penguinPeaksSaveV1.corrupt; a numeric
 * schemaVersion > 3 is refused — never loaded, never overwritten
 * (persist() becomes a no-op, with a visible message). Malformed
 * (non-numeric) schemaVersion still normalizes to v3 (m2g behaviour).
 * (M4 Step 3: the current schema is v3 — the v2 numbers in this file's
 * history were updated by the migration; every behavioural assertion
 * is unchanged.)
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-23 save integrity / recovery');

const KEY = 'penguinPeaksSaveV1';
const BAK = KEY + '.bak';
const CORRUPT = KEY + '.corrupt';

function goodSave(over = {}) {
  return JSON.stringify(Object.assign({
    bestZone: [5, 2, 0], lifetimeFish: 42, wins: 1, bestTime: 88.5,
    unlockedWorld: 2, schemaVersion: 2, ach: { ACH_FIRST_CATCH: true },
  }, over));
}

check('corrupt primary + valid backup restores the backup', () => {
  const h = loadGame({ save: { [KEY]: '{this is not json', [BAK]: goodSave() } });
  assert.equal(h.game.save.bestZone[0], 5, 'backup progress was not restored');
  assert.equal(h.game.save.lifetimeFish, 42, 'backup lifetimeFish was not restored');
  assert.equal(h.game.G.saveRecovered, true, 'saveRecovered flag not set');
  assert.ok(/backup/i.test(h.elsById.errBox.textContent), 'no visible recovery note: "' + h.elsById.errBox.textContent + '"');
  // The recovery is durable: the primary now holds the restored save.
  const now = JSON.parse(h.ls.getItem(KEY));
  assert.equal(now.bestZone[0], 5, 'restored save was not persisted back to the primary');
});

check('corrupt primary + no backup quarantines the raw and starts fresh', () => {
  const h = loadGame({ save: { [KEY]: '{corrupt{{{', } });
  assert.deepEqual(JSON.parse(JSON.stringify(h.game.save.bestZone)), [0, 0, 0], 'did not start fresh');
  assert.equal(h.game.G.saveError, true, 'saveError not set');
  assert.equal(h.ls.getItem(CORRUPT), '{corrupt{{{', 'corrupt raw was not quarantined');
  assert.ok(/corrupt/i.test(h.elsById.errBox.textContent), 'no visible corrupt-save note');
  // The next persist writes fresh progress WITHOUT destroying the quarantine.
  h.game.persist();
  assert.ok(JSON.parse(h.ls.getItem(KEY)), 'primary was not rewritten on persist');
  assert.equal(h.ls.getItem(CORRUPT), '{corrupt{{{', 'quarantine was destroyed by persist');
});

check('future schema (v99) is never loaded and never overwritten', () => {
  const future = goodSave({ schemaVersion: 99, bestZone: [8, 8, 8], lifetimeFish: 999 });
  const h = loadGame({ save: { [KEY]: future } });
  assert.deepEqual(JSON.parse(JSON.stringify(h.game.save.bestZone)), [0, 0, 0], 'future save was loaded');
  assert.equal(h.game.G.saveFutureSchema, true, 'saveFutureSchema flag not set');
  assert.ok(/newer version/i.test(h.elsById.errBox.textContent), 'no visible newer-version note: "' + h.elsById.errBox.textContent + '"');
  h.game.persist(); // must be a no-op
  assert.equal(h.ls.getItem(KEY), future, 'persist overwrote the future save');
  h.game.save.bestZone = [1, 0, 0];
  h.game.persist();
  assert.equal(h.ls.getItem(KEY), future, 'persist overwrote the future save after play');
});

check('persist keeps the last good save as a backup; a corrupt raw never clobbers it', () => {
  const original = goodSave();
  const h = loadGame({ save: { [KEY]: original } });
  assert.equal(h.game.save.bestZone[0], 5, 'setup failed');
  h.game.persist();
  assert.equal(h.ls.getItem(BAK), original, 'backup was not written on persist');
  // Corrupt the primary in storage, then persist again: the good backup
  // must survive (persist only backs up saves that parse).
  h.ls.setItem(KEY, '{broken');
  h.game.persist();
  assert.equal(h.ls.getItem(BAK), original, 'corrupt raw clobbered the good backup');
});

check('v1 save still migrates and malformed schemaVersion still normalizes (controls)', () => {
  const h1 = loadGame({ save: { [KEY]: JSON.stringify({ bestZone: [3, 0, 0] }) } });
  assert.equal(h1.game.save.bestZone[0], 3, 'v1 progress lost');
  assert.equal(h1.game.save.schemaVersion, 3, 'v1 save did not migrate to v3');
  const h2 = loadGame({ save: { [KEY]: JSON.stringify({ bestZone: [3, 0, 0], schemaVersion: 'banana', settings: 'nope' }) } });
  assert.equal(h2.game.save.bestZone[0], 3, 'progress lost on malformed schemaVersion');
  assert.equal(h2.game.save.schemaVersion, 3, 'malformed schemaVersion did not normalize to v3');
  assert.equal(h2.game.G.saveFutureSchema, undefined, 'malformed schemaVersion wrongly flagged as future');
});

if (failures) { console.log(`PP-23: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-23: ALL PASS');
