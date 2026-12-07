'use strict';
/* PP-115 (WS-AUDIT2, Medium) — Validator robustness: validateLevel()
 * throws raw TypeErrors on malformed input instead of returning
 * structured validation errors, contradicting its own contract
 * ("Never throws on malformed input — every defect is reported as
 * an error", src/levelFormat.js). A null `par`, a null `move`, or a
 * null entry in any entity array (platforms/fish/enemies/hazards/
 * checkpoints/decor/secrets/puzzles) throws `TypeError: Cannot read
 * properties of null`, and the throw propagates through parseLevel()
 * and normalizeLevel() too — so any caller that reasonably relies on
 * the documented never-throws contract (CI tooling, the prover, a
 * future loader for user-supplied levels) crashes with an unstructured
 * exception instead of a clear "level is invalid because ..." error.
 * validateManifest() has the same shape of hole (a null world entry
 * or a null levelsById throws). buildLevel() is NOT part of this
 * defect: its contract is to throw loudly on structurally invalid
 * input, and it does so with explicit messages.
 * Run: node tests/test-pp115.js — EXPECTED: PASS on fixed source (WS-FIX2).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { validateLevel, validateManifest, parseLevel } = require('../src/levelFormat');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function baseLevel(mut) {
  const d = { formatVersion: 1.1, id: 'world6-level1', world: 6, name: 'T',
    spawn: { x: 0, y: 0, z: 0 }, platforms: [{ x: 0, z: 0, w: 10, d: 10, top: 0 }],
    fish: [{ x: 0, y: 1, z: 0 }], checkpoints: [], goal: { x: 0, z: 0, top: 0 } };
  if (mut) mut(d);
  return d;
}
function expectStructured(name, data) {
  let res;
  assert.doesNotThrow(() => { res = validateLevel(data); },
    name + ': validateLevel threw instead of returning a structured error');
  assert.equal(res.ok, false, name + ': validateLevel accepted the malformed level (ok=true)');
  assert.ok(res.errors.length > 0, name + ': validateLevel returned ok=false with no errors');
}

console.log('PP-115 — validator robustness');

check('null par returns a structured error (does not throw)', () => {
  expectStructured('par:null', baseLevel((d) => { d.par = null; }));
});
check('null platform entry returns a structured error (does not throw)', () => {
  expectStructured('platforms:[null]', baseLevel((d) => { d.platforms = [null]; }));
});
check('null platform move returns a structured error (does not throw)', () => {
  expectStructured('platforms[0].move:null', baseLevel((d) => { d.platforms[0].move = null; }));
});
check('null fish entry returns a structured error (does not throw)', () => {
  expectStructured('fish:[null]', baseLevel((d) => { d.fish = [null]; }));
});
check('null enemy entry returns a structured error (does not throw)', () => {
  expectStructured('enemies:[null]', baseLevel((d) => { d.enemies = [null]; }));
});
check('null hazard entry returns a structured error (does not throw)', () => {
  expectStructured('hazards:[null]', baseLevel((d) => { d.hazards = [null]; }));
});
check('null checkpoint entry returns a structured error (does not throw)', () => {
  expectStructured('checkpoints:[null]', baseLevel((d) => { d.checkpoints = [null]; }));
});
check('null decor entry returns a structured error (does not throw)', () => {
  expectStructured('decor:[null]', baseLevel((d) => { d.decor = [null]; }));
});
check('null secret entry returns a structured error (does not throw)', () => {
  expectStructured('secrets:[null]', baseLevel((d) => { d.secrets = [null]; }));
});
check('null puzzle entry returns a structured error (does not throw)', () => {
  expectStructured('puzzles:[null]', baseLevel((d) => { d.puzzles = [null]; }));
});
check('parseLevel() returns {ok:false, errors} for malformed input (does not throw)', () => {
  let res;
  assert.doesNotThrow(() => { res = parseLevel(baseLevel((d) => { d.fish = [null]; })); },
    'parseLevel threw a raw TypeError instead of returning a structured result');
  assert.equal(res.ok, false, 'parseLevel accepted a level with a null fish entry');
  assert.ok(res.errors.length > 0, 'parseLevel returned ok=false with no errors');
});
check('validateManifest() returns a structured error for a null world entry (does not throw)', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', 'manifest.json'), 'utf8'));
  const levelsById = {};
  manifest.worlds.forEach((w) => w.levels.forEach((f) => {
    const lv = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', f), 'utf8'));
    levelsById[lv.id] = lv;
  }));
  const bad = JSON.parse(JSON.stringify(manifest));
  bad.worlds[0] = null;
  let res;
  assert.doesNotThrow(() => { res = validateManifest(bad, levelsById); },
    'validateManifest threw instead of returning a structured error');
  assert.equal(res.ok, false, 'validateManifest accepted a manifest with a null world entry');
});

check('CONTROL: validateLevel(null) and validateLevel("x") already return structured errors', () => {
  assert.equal(validateLevel(null).ok, false, 'validateLevel(null) did not return ok=false');
  assert.equal(validateLevel('x').ok, false, 'validateLevel("x") did not return ok=false');
  assert.ok(validateLevel(null).errors.length > 0, 'validateLevel(null) returned no errors');
});
check('CONTROL: a valid level still validates (no false positives from the fix surface)', () => {
  const res = validateLevel(baseLevel());
  assert.equal(res.ok, true, 'valid level rejected: ' + JSON.stringify(res.errors));
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
