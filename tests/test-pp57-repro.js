'use strict';
/* WS-PPREPRO — PP-57 (brief PP-53): validate the complete campaign
 * manifest, references, identifiers, ordering, unlock relationships,
 * completeness.
 * REPRO ONLY. Standalone, NOT wired into tests/run-all.js.
 * Run: node tests/test-pp57-repro.js   (expect FAILs on d310b59)
 *
 * Evidence: src/levels/manifest.json lists 5 worlds / 9 levels and
 * nothing else; the game NEVER reads it at runtime (M4_QUALIFICATION
 * §2: "manifest NOT read at runtime"; grep finds no 'manifest.json'
 * reference in app/index.html). Cross-checks below show:
 *  (a) schema drift: W5 files carry level/prev/next/unlocks; W1-4
 *      files carry NONE of those fields (no level number, no chaining,
 *      no unlocks) — the manifest is the only ordering, and it is
 *      unread by the game, which instead hardcodes LEVELS/LEVELS_W4/
 *      LEVELS_W5 order (:1338-1354) and chains by array index
 *      (completeW4Level :1688-1690).
 *  (b) identifier mismatch: manifest lists FILENAMES
 *      (world1-level1-sunset-shallows.json) while level ids are
 *      world1-level1 — two naming schemes with no stated mapping rule.
 *  (c) completeness: 9 levels vs the 24-level target; worlds 6-8
 *      absent; W1-3 have 1 level each vs 3 each in W4/W5.
 *  (d) unlock relationships: only W5 declares unlocks (L1 unlocks 2,
 *      L2 unlocks 3 — meaning unstated); W4 has no unlock fields and
 *      the game unlocks W4/W5 via hardcoded winWorld() branches
 *      (:3117-3118), not manifest data. scripts/validate-levels.js
 *      validates each JSON file but never reads manifest.json
 *      (it explicitly excludes it, :25).
 * Fix acceptance: one manifest that the game actually reads (or a
 * documented decision that it stays metadata); uniform prev/next/
 * level/unlocks fields on every level; filename<->id mapping stated
 * and checked; unlock chain validated end-to-end; 24-level target
 * tracked (9/24 now).
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
const LEVELS_DIR = path.join(__dirname, '..', 'src', 'levels');
const manifest = JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, 'manifest.json'), 'utf8'));
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
const files = manifest.worlds.flatMap((w) => w.levels);
const levels = files.map((f) => JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, f), 'utf8')));

console.log('PP-57 (brief PP-53) repro — campaign manifest validation');

check('manifest covers the 24-level campaign target', () => {
  assert.strictEqual(levels.length, 24,
    'manifest lists ' + levels.length + ' levels in ' + manifest.worlds.length + ' worlds (target: 24 levels, 8 worlds)');
});

check('every level file carries uniform chaining fields (level/prev/next/unlocks)', () => {
  const missing = levels.filter((l) => l.level === undefined || l.prev === undefined || l.next === undefined || l.unlocks === undefined)
    .map((l) => l.id);
  assert.deepStrictEqual(missing, [],
    'levels missing level/prev/next/unlocks: ' + JSON.stringify(missing) + ' (only W5 files carry them)');
});

check('prev/next chains are consistent within each world', () => {
  const byId = {};
  levels.forEach((l) => { byId[l.id] = l; });
  const bad = [];
  levels.forEach((l) => {
    if (l.next && (!byId[l.next] || byId[l.next].prev !== l.id)) bad.push(l.id + ' next=' + l.next);
    if (l.prev && (!byId[l.prev] || byId[l.prev].next !== l.id)) bad.push(l.id + ' prev=' + l.prev);
  });
  // W1-4 files have no prev/next at all, so the chain cannot even be checked.
  const noChain = levels.filter((l) => l.next === undefined && l.prev === undefined).map((l) => l.id);
  assert.strictEqual(noChain.length, 0, 'levels with no prev/next chain: ' + JSON.stringify(noChain));
  assert.deepStrictEqual(bad, [], 'inconsistent links: ' + JSON.stringify(bad));
});

check('the game reads the manifest at runtime (single source of truth)', () => {
  assert.ok(SRC.indexOf('manifest.json') >= 0,
    'app/index.html never references manifest.json — the manifest is metadata only; the game hardcodes LEVELS/LEVELS_W4/LEVELS_W5 order');
});

check('manifest filename matches the level id it contains (stated mapping)', () => {
  const mismatched = files.filter((f, i) => f.replace('.json', '') !== levels[i].id);
  assert.deepStrictEqual(mismatched, [],
    'filenames differ from contained ids: ' + JSON.stringify(mismatched) + ' (e.g. world1-level1-sunset-shallows.json contains id world1-level1)');
});

check('validate-levels.js validates the manifest (not just the level files)', () => {
  const v = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'validate-levels.js'), 'utf8');
  assert.ok(v.indexOf('manifest') >= 0 && v.indexOf("!== 'manifest.json'") < 0,
    'scripts/validate-levels.js explicitly excludes manifest.json and never validates it');
});

console.log(failures ? ('PP-57 REPRODUCED: ' + failures + ' check(s) failing — manifest incomplete/unvalidated') : 'PP-57 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
