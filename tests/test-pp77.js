'use strict';
/* PP-77 — manifest validation: contiguous world ids + exact adjacency.
 *
 * validateManifest() enforces ascending unique world ids (a gap such
 * as 1,2,4 passes) and mutual prev/next back-pointers only (a cycle
 * such as A.prev=B, B.next=A on the first/last levels passes — the
 * first level's prev and the last level's next are never required to
 * be null, and prev/next need not be the manifest-order neighbours).
 *
 * Fix: require worlds[i].id === i+1 (contiguity) and require prev/next
 * to equal the manifest-order neighbours (null at the ends).
 * Usage: node tests/test-pp77.js (wired into run-all.js as pp77).
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { validateManifest, parseLevel } = require('../src/levelFormat');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
/* Minimal two-level world: A <-> B, correct chain. */
function twoLevelWorld() {
  const A = { id: 'world1-level1', world: 1, level: 1, prev: null, next: 'world1-level2', unlocks: 2, goalFlag: true };
  const B = { id: 'world1-level2', world: 1, level: 2, prev: 'world1-level1', next: null, unlocks: null };
  const levelsById = { 'world1-level1': A, 'world1-level2': B };
  const manifest = { worlds: [{ id: 1, name: 'One', levels: ['world1-level1.json', 'world1-level2.json'] }] };
  return { A, B, levelsById, manifest };
}

console.log('PP-77 — manifest validation must enforce contiguity + exact adjacency');

check('a gap in world ids fails validation', () => {
  const { levelsById } = twoLevelWorld();
  const manifest = {
    worlds: [
      { id: 1, name: 'One', levels: ['world1-level1.json', 'world1-level2.json'] },
      { id: 2, name: 'Two', levels: ['world1-level1.json'] },
      { id: 4, name: 'Four', levels: ['world1-level1.json'] },
    ],
  };
  // (Duplicate level listings would also error; the gap must be named
  // among the errors, not hidden behind them.)
  const r = validateManifest(manifest, levelsById);
  assert.equal(r.ok, false, 'worlds 1,2,4 must not validate');
  assert.ok(r.errors.some((e) => /contiguous|gap|3/.test(e)), 'no error names the missing world 3: ' + r.errors.join('; '));
});

check('a cyclic prev/next chain fails validation', () => {
  const { A, B, levelsById, manifest } = twoLevelWorld();
  A.prev = 'world1-level2'; // first level points back at the last
  B.next = 'world1-level1'; // last level points forward to the first
  const r = validateManifest(manifest, levelsById);
  assert.equal(r.ok, false, 'a cyclic chain must not validate');
  assert.ok(r.errors.some((e) => /prev|next|adjacent|neighbour|neighbor|cycle/.test(e)),
    'no error names the adjacency break: ' + r.errors.join('; '));
});

check('a non-adjacent prev pointer fails validation', () => {
  // Three levels A,B,C; C.prev points at A instead of B (back-pointer
  // still mutual if A.next is also bent — here only C.prev is wrong).
  const A = { id: 'world1-level1', world: 1, level: 1, prev: null, next: 'world1-level2', unlocks: 2, goalFlag: true };
  const B = { id: 'world1-level2', world: 1, level: 2, prev: 'world1-level1', next: 'world1-level3', unlocks: 3 };
  const C = { id: 'world1-level3', world: 1, level: 3, prev: 'world1-level1', next: null, unlocks: null };
  const levelsById = { 'world1-level1': A, 'world1-level2': B, 'world1-level3': C };
  const manifest = { worlds: [{ id: 1, name: 'One', levels: ['world1-level1.json', 'world1-level2.json', 'world1-level3.json'] }] };
  const r = validateManifest(manifest, levelsById);
  assert.equal(r.ok, false, 'C.prev=A (not B) must not validate');
});

check('the correct chain still validates (no regression)', () => {
  const { levelsById, manifest } = twoLevelWorld();
  const r = validateManifest(manifest, levelsById);
  assert.equal(r.ok, true, 'correct chain must validate: ' + r.errors.join('; '));
});

check('the real campaign manifest validates', () => {
  const levelsDir = path.join(__dirname, '..', 'src', 'levels');
  const manifest = JSON.parse(fs.readFileSync(path.join(levelsDir, 'manifest.json'), 'utf8'));
  const levelsById = {};
  manifest.worlds.forEach((w) => {
    w.levels.forEach((f) => {
      const r = parseLevel(fs.readFileSync(path.join(levelsDir, f), 'utf8'));
      assert.equal(r.ok, true, 'setup: level ' + f + ' does not parse: ' + (r.errors || []).join('; '));
      levelsById[r.level.id] = r.level;
    });
  });
  const r = validateManifest(manifest, levelsById);
  assert.equal(r.ok, true, 'real manifest must validate: ' + r.errors.join('; '));
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-77 CHECKS PASSED');
