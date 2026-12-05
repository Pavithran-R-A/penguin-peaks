'use strict';
/* Phase C prototype tests: data-driven level format (src/levelFormat.js).
 * Standalone: node tests/test-arch-level-format.js — exit 0 iff all pass.
 * (Wiring into tests/run-all.js is a coordinator step; see ARCHITECTURE.md §4.)
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parseLevel, validateLevel, normalizeLevel, FORMAT_VERSION } = require('../src/levelFormat');

let n = 0;
function check(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

const examplePath = path.join(__dirname, '..', 'src', 'levels', 'world4-level1-crystal-entry.json');
const exampleText = fs.readFileSync(examplePath, 'utf8');

check('worked example level parses and validates', () => {
  const r = parseLevel(exampleText);
  assert.strictEqual(r.ok, true, JSON.stringify(r.errors));
  assert.strictEqual(r.level.id, 'world4-level1');
  assert.strictEqual(r.level.world, 4);
  assert.strictEqual(r.level.formatVersion, FORMAT_VERSION);
  assert.strictEqual(r.level.platforms.length, 8);
  assert.strictEqual(r.level.fish.length, 8);
  assert.strictEqual(r.level.fishRequired, 7);
  assert.strictEqual(r.level.goal.z, -163);
  assert.strictEqual(r.level.theme.music, 'crystal-caverns');
  assert.deepStrictEqual(r.level.mechanics.slice(0, 2), ['walk', 'jump']);
  assert.strictEqual(r.warnings.length, 0, 'example must be warning-free: ' + r.warnings.join('; '));
});

check('example file round-trips through normalize with defaults filled', () => {
  const r = parseLevel(JSON.parse(exampleText));
  /* WS-W4: par set from the best/slowest of 5 prover runs (was the
     provisional 90/150). */
  assert.strictEqual(r.level.par.goldTime, 20);
  assert.strictEqual(r.level.par.silverTime, 21);
  assert.strictEqual(r.level.secrets.length, 1);
  assert.strictEqual(r.level.secrets[0].fishIndex, 7);
});

check('rejects wrong formatVersion', () => {
  const bad = JSON.parse(exampleText); bad.formatVersion = 99;
  const r = validateLevel(bad);
  assert.strictEqual(r.ok, false);
  assert.match(r.errors.join(' '), /formatVersion/);
});

check('rejects bad id, world out of range, empty name', () => {
  const bad = JSON.parse(exampleText);
  bad.id = 'World 4 Level 1'; bad.world = 9; bad.name = '  ';
  const r = validateLevel(bad);
  assert.strictEqual(r.ok, false);
  assert.ok(r.errors.length >= 3, r.errors.join('; '));
});

check('rejects fishRequired above fish placed', () => {
  const bad = JSON.parse(exampleText); bad.fishRequired = 99;
  assert.strictEqual(validateLevel(bad).ok, false);
});

check('rejects goal floating in the void (not on any platform)', () => {
  const bad = JSON.parse(exampleText); bad.goal = { x: 50, z: -200, top: 9 };
  const r = validateLevel(bad);
  assert.strictEqual(r.ok, false);
  assert.match(r.errors.join(' '), /goal does not sit on any platform/);
});

check('rejects unknown mechanic / enemy / hazard / decor types', () => {
  const bad = JSON.parse(exampleText);
  bad.mechanics = ['teleport'];
  bad.enemies = [{ type: 'dragon', x: 0, z: -32, top: 1.2, range: 1, axis: 'x', speed: 1 }];
  bad.hazards = [{ type: 'lava', x: 0, z: -10 }];
  bad.decor = [{ type: 'statue', x: 0, z: 0, top: 0 }];
  const r = validateLevel(bad);
  assert.strictEqual(r.ok, false);
  assert.ok(r.errors.length >= 4, r.errors.join('; '));
});

check('rejects invalid moving-platform spec', () => {
  const bad = JSON.parse(exampleText);
  bad.platforms[6].move = { axis: 'y', range: 99, speed: 0 };
  const r = validateLevel(bad);
  assert.strictEqual(r.ok, false);
  assert.ok(r.errors.length >= 2, r.errors.join('; '));
});

check('rejects par where silver is faster than gold', () => {
  const bad = JSON.parse(exampleText); bad.par = { goldTime: 150, silverTime: 90 };
  assert.strictEqual(validateLevel(bad).ok, false);
});

check('rejects malformed JSON text without throwing', () => {
  const r = parseLevel('{not json');
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.level, null);
  assert.match(r.errors[0], /invalid JSON/);
});

check('rejects non-object input without throwing', () => {
  assert.strictEqual(validateLevel(null).ok, false);
  assert.strictEqual(validateLevel([1, 2]).ok, false);
  assert.strictEqual(validateLevel('nope').ok, false);
});

check('warns (does not fail) on a fish far above any platform', () => {
  const data = JSON.parse(exampleText);
  data.fish.push({ x: 0, y: 30, z: -130 });
  const r = validateLevel(data);
  assert.strictEqual(r.ok, true, JSON.stringify(r.errors));
  assert.ok(r.warnings.some((w) => /above the nearest platform/.test(w)), r.warnings.join('; '));
});

check('warns on a fish with no platform nearby', () => {
  const data = JSON.parse(exampleText);
  data.fish.push({ x: 60, y: 1, z: -9.5 });
  const r = validateLevel(data);
  assert.strictEqual(r.ok, true);
  assert.ok(r.warnings.some((w) => /no platform within/.test(w)));
});

check('normalize fills defaults and never mutates the caller object', () => {
  const data = JSON.parse(exampleText);
  delete data.theme; delete data.par; delete data.enemies; delete data.fishRequired;
  const before = JSON.stringify(data);
  const level = normalizeLevel(data);
  assert.strictEqual(JSON.stringify(data), before, 'input was mutated');
  assert.strictEqual(level.theme.music, 'sunset', 'default theme applied');
  assert.strictEqual(level.par.goldTime, 120);
  assert.strictEqual(level.fishRequired, level.fish.length, 'default = all fish');
  assert.deepStrictEqual(level.enemies, []);
});

check('normalize throws on invalid input', () => {
  assert.throws(() => normalizeLevel({ formatVersion: 2 }), /invalid level/);
});

console.log(`\nPASS: ${n} level-format checks`);
