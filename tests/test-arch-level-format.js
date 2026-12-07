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

const examplePath = path.join(__dirname, '..', 'src', 'levels', 'world4-level1.json');
const exampleText = fs.readFileSync(examplePath, 'utf8');

check('worked example level parses and validates', () => {
  const r = parseLevel(exampleText);
  assert.strictEqual(r.ok, true, JSON.stringify(r.errors));
  assert.strictEqual(r.level.id, 'world4-level1');
  assert.strictEqual(r.level.world, 4);
  /* WS-W6: the W4 example stays a v1 file (formatVersion 1) — v1.1 is
     the current version, v1 still parses unchanged. */
  assert.strictEqual(r.level.formatVersion, 1);
  assert.strictEqual(FORMAT_VERSION, 1.1);
  assert.strictEqual(r.level.platforms.length, 8);
  assert.strictEqual(r.level.fish.length, 8);
  assert.strictEqual(r.level.fishRequired, 7);
  assert.strictEqual(r.level.goal.z, -470); /* WS-REZ: W4-L1 re-zed −307 (was −163) */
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
  data.fish.push({ x: 0, y: 30, z: -437 }); // above W4-L1 platform #1 (0,−437) — WS-REZ: was −130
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

/* ---- WS-W6: format v1.1 — `puzzles` (light runes), wisps, new decor ---- */
function w6Example() {
  const data = JSON.parse(exampleText);
  data.formatVersion = 1.1;
  data.puzzles = [{ type: 'rune', id: 'rune-1', x: 0, z: -130, top: 5.6, lights: ['seg-a'], order: 1 }];
  data.platforms = data.platforms.concat([{ x: 0, z: -134, w: 5, d: 4, top: 6.0, seg: 'seg-a', litBy: 'rune-1' }]);
  return data;
}

check('v1.1: a level with a rune puzzle + lit segment parses, warning-free', () => {
  const r = parseLevel(w6Example());
  assert.strictEqual(r.ok, true, JSON.stringify(r.errors));
  assert.strictEqual(r.warnings.length, 0, 'warnings: ' + r.warnings.join('; '));
  assert.strictEqual(r.level.formatVersion, 1.1);
  assert.strictEqual(r.level.puzzles.length, 1);
  assert.strictEqual(r.level.puzzles[0].id, 'rune-1');
});

check('v1.1: normalize fills puzzles=[] for a v1 file (backward-compatible)', () => {
  const data = JSON.parse(exampleText);
  assert.strictEqual(data.formatVersion, 1);
  assert.strictEqual(data.puzzles, undefined);
  const level = normalizeLevel(data);
  assert.deepStrictEqual(level.puzzles, []);
  assert.strictEqual(level.formatVersion, 1, 'normalize must not rewrite the file version');
});

check('v1.1: rejects a puzzle with an unknown type / duplicate id / duplicate order', () => {
  const badType = w6Example();
  badType.puzzles[0].type = 'mirror';
  assert.strictEqual(validateLevel(badType).ok, false);
  const badId = w6Example();
  badId.puzzles.push({ type: 'rune', id: 'rune-1', x: 1, z: -130, top: 5.6 });
  assert.ok(validateLevel(badId).errors.some((e) => /duplicated/.test(e)), validateLevel(badId).errors.join('; '));
  const badOrder = w6Example();
  badOrder.puzzles.push({ type: 'rune', id: 'rune-2', x: 1, z: -130, top: 5.6, order: 1 });
  assert.ok(validateLevel(badOrder).errors.some((e) => /order 1 is duplicated/.test(e)), validateLevel(badOrder).errors.join('; '));
});

check('v1.1: rejects lights naming an unknown segment, and litBy naming an unknown rune', () => {
  const badLights = w6Example();
  badLights.puzzles[0].lights = ['seg-nowhere'];
  assert.ok(validateLevel(badLights).errors.some((e) => /unknown segment/.test(e)), validateLevel(badLights).errors.join('; '));
  const badLitBy = w6Example();
  badLitBy.platforms[badLitBy.platforms.length - 1].litBy = 'rune-nowhere';
  assert.ok(validateLevel(badLitBy).errors.some((e) => /unknown rune/.test(e)), validateLevel(badLitBy).errors.join('; '));
  const wrongRune = w6Example();
  wrongRune.puzzles.push({ type: 'rune', id: 'rune-2', x: 1, z: -130, top: 5.6, lights: ['seg-a'] });
  assert.ok(validateLevel(wrongRune).errors.some((e) => /lit by "rune-1", not "rune-2"/.test(e)), validateLevel(wrongRune).errors.join('; '));
});

check('v1.1: a lit segment no rune lights is rejected (completeness, the other direction)', () => {
  const orphan = w6Example();
  orphan.puzzles[0].lights = []; // rune-1 lights nothing now; seg-a can never light
  assert.ok(validateLevel(orphan).errors.some((e) => /can never light/.test(e)), validateLevel(orphan).errors.join('; '));
  const noSeg = w6Example();
  delete noSeg.platforms[noSeg.platforms.length - 1].seg; // litBy with no seg
  assert.ok(validateLevel(noSeg).errors.some((e) => /no seg/.test(e)), validateLevel(noSeg).errors.join('; '));
});

check('v1.1: accepts a wisp enemy and the new decor types (lantern-arch, nightpine)', () => {
  const data = w6Example();
  data.enemies = [{ type: 'wisp', x: 0, z: -130, top: 5.6, range: 1.5, axis: 'x', speed: 0.6 }];
  data.decor = [{ type: 'lantern-arch', x: 0, z: -130, top: 5.6, scale: 1.5 },
    { type: 'nightpine', x: 2, z: -132, top: 5.6 }];
  const r = parseLevel(data);
  assert.strictEqual(r.ok, true, JSON.stringify(r.errors));
  assert.strictEqual(r.warnings.length, 0, 'warnings: ' + r.warnings.join('; '));
});

console.log(`\nPASS: ${n} level-format checks`);
