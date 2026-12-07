'use strict';
/* PP-106 (WS-PROD, Medium) — `pillar` decor is schema-valid but
 * unbuildable: `buildLevel` throws on load.
 *
 * Decision (WS-PROD 2026-12-07): REMOVE `pillar` from the schema.
 * Evidence: no shipped level uses `pillar` (grep over src/levels/:
 * zero hits); the 12 W7/W8 `pillar` decors were already replaced with
 * `crystal`, which reads as a pillar in the Frozen Kingdom theme; adding
 * a builder would need a new-art/design decision for what a pillar
 * looks like, which is out of scope for production engineering. The
 * schema must equal the builder set, so the type goes, not the engine.
 *
 * Regression: every DECOR_TYPES entry has a matching `buildLevel`
 * branch in the shipped game (static scan of app/index.html), the
 * validator accepts a level carrying one decor of every schema type,
 * and `pillar` is rejected by the validator and absent from the schema
 * and the architecture doc.
 * Run: node tests/test-pp106.js — EXPECTED: PASS on fixed source.
 * Wired into tests/run-all.js (WS-PROD).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DECOR_TYPES, validateLevel, parseLevel } = require('../src/levelFormat');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

const REPO = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(REPO, 'app', 'index.html'), 'utf8');

console.log('PP-106 — schema decor set equals the buildLevel builder set');

check('pillar is no longer a schema decor type', () => {
  assert.ok(!DECOR_TYPES.includes('pillar'),
    'DECOR_TYPES still lists pillar: ' + DECOR_TYPES.join(','));
});

check('every DECOR_TYPES entry has a buildLevel branch in the shipped game', () => {
  const missing = DECOR_TYPES.filter((t) => !html.includes("d.type === '" + t + "'"));
  assert.deepEqual(missing, [],
    'schema types with no buildLevel branch: ' + missing.join(', ') +
    ' (schema and engine disagree — the next level using one crashes on load)');
});

check('the validator accepts a level carrying one decor of every schema type', () => {
  const base = JSON.parse(fs.readFileSync(
    path.join(REPO, 'src', 'levels', 'world4-level1.json'), 'utf8'));
  base.decor = DECOR_TYPES.map((t, i) => ({ type: t, x: -8 + i, z: -460 - i, top: 5.2, scale: 1 }));
  const r = validateLevel(base);
  assert.equal(r.ok, true, 'level with every decor type rejected: ' + JSON.stringify(r.errors));
});

check('a pillar decor is rejected by the validator (schema and engine agree)', () => {
  const base = JSON.parse(fs.readFileSync(
    path.join(REPO, 'src', 'levels', 'world4-level1.json'), 'utf8'));
  base.decor = [{ type: 'pillar', x: 0, z: -460, top: 5.2 }];
  const r = validateLevel(base);
  assert.equal(r.ok, false, 'pillar decor validated — the schema still accepts an unbuildable type');
  assert.match(r.errors.join(' '), /unknown decor type "pillar"/);
});

check('no shipped level uses pillar, and the architecture doc no longer lists it', () => {
  const levelsDir = path.join(REPO, 'src', 'levels');
  const users = fs.readdirSync(levelsDir)
    .filter((f) => f.endsWith('.json') && f !== 'manifest.json')
    .filter((f) => {
      const lv = JSON.parse(fs.readFileSync(path.join(levelsDir, f), 'utf8'));
      return (lv.decor || []).some((d) => d.type === 'pillar');
    });
  assert.deepEqual(users, [], 'levels still using pillar: ' + users.join(', '));
  const arch = fs.readFileSync(path.join(REPO, 'docs', 'release', 'ARCHITECTURE.md'), 'utf8');
  assert.ok(!arch.includes("'pillar'"), 'ARCHITECTURE.md still documents pillar as a valid decor type');
});

check('parseLevel of a pillar level fails (the same gate the loader uses)', () => {
  const base = JSON.parse(fs.readFileSync(
    path.join(REPO, 'src', 'levels', 'world4-level1.json'), 'utf8'));
  base.decor = [{ type: 'pillar', x: 0, z: -460, top: 5.2 }];
  const r = parseLevel(base);
  assert.equal(r.ok, false, 'parseLevel accepted a pillar level');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
