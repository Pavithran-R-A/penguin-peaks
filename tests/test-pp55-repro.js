'use strict';
/* WS-PPREPRO — PP-55 (brief PP-51): W4-specific progression functions
 * must be generalized before expanding W5-8.
 * REPRO ONLY (inventory + measurement, no fix). Standalone, NOT wired
 * into tests/run-all.js. Run: node tests/test-pp55-repro.js
 * (expect FAILs on d310b59 — the per-world copies exist).
 *
 * Evidence: the W5 workstream copied the W4 pattern verbatim instead
 * of generalizing it, so the surface below is now DOUBLED. Every
 * entry is a separate hardcoded branch a W6 workstream would have to
 * copy a third time (the brief notes W6 is being built now — on this
 * same pattern). NOTE: do NOT generalize here; this worker only
 * inventories + measures. Generic replacements needed (fix time):
 * levelById() already exists (:1630, searches LEVELS+W4+W5) and is the
 * model — completeLevel(id)/medalFor(level)/themeFor(level) should
 * follow it, with LEVELS_W4/LEVELS_W5 folded into one LEVELS registry,
 * winWorld() computing wFish/wTotal from level data, renderPanels()
 * iterating worlds, and startGameAtWorld() dispatching on the manifest.
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
function count(re) { return (SRC.match(re) || []).length; }

console.log('PP-55 (brief PP-51) repro — W4/W5-specific progression surface (inventory)');

const INVENTORY = [
  ['LEVELS_W4 / LEVELS_W5 (separate per-world level arrays)', /LEVELS_W[45]/g],
  ['BUILT_LEVELS_W4 / BUILT_LEVELS_W5 (separate built arrays)', /BUILT_LEVELS_W[45]/g],
  ['w4LevelById / w5LevelById (per-world lookup; cf. generic levelById)', /w[45]LevelById/g],
  ['completeW4Level / completeW5Level (near-identical ~25-line bodies)', /completeW[45]Level/g],
  ['w4Medal / w5Medal (identical medal rule, duplicated)', /w[45]Medal/g],
  ['w4Theme / w5Theme (per-world theme wrappers)', /w[45]Theme/g],
  ['G.world===4 / G.world===5 branches (objective, HUD, step, win)', /G\.world===4|G\.world===5|w===4|w===5/g],
  ['hardcoded W4/W5 level-id lists (winWorld wFish sums, renderPanels w4Ids/w5Ids, lvlFish [8,8,9]/[8,9,9])', /world4-level|world5-level/g],
  ['TEACH_W4_* / TEACH_W5_* per-world teach constants', /TEACH_W[45]_/g],
  ['_w4ToastShown / _w5ToastShown per-world flags', /_w[45]ToastShown/g],
];
INVENTORY.forEach(([label, re]) => {
  console.log('  surface: ' + label + ' — ' + count(re) + ' occurrence(s)');
});

check('no per-world progression copies exist (generic runtime only)', () => {
  const copies = [
    ['completeW4Level', /function completeW4Level\(\)/],
    ['completeW5Level', /function completeW5Level\(\)/],
    ['w4LevelById', /function w4LevelById\(/],
    ['w5LevelById', /function w5LevelById\(/],
    ['w4Medal', /function w4Medal\(/],
    ['w5Medal', /function w5Medal\(/],
    ['w4Theme', /function w4Theme\(/],
    ['w5Theme', /function w5Theme\(/],
    ['BUILT_LEVELS_W4', /var BUILT_LEVELS_W4=/],
    ['BUILT_LEVELS_W5', /var BUILT_LEVELS_W5=/],
  ];
  const present = copies.filter(([, re]) => re.test(SRC)).map(([n]) => n);
  assert.strictEqual(present.length, 0,
    'per-world progression copies still present (' + present.length + '/10): ' + present.join(', '));
});

check('W6 would not need a third copy (completeW6Level/w6LevelById pattern absent)', () => {
  assert.ok(!/completeW6Level|w6LevelById|LEVELS_W6|BUILT_LEVELS_W6/.test(SRC),
    'W6 copies already exist — the pattern has been copied a third time');
});

console.log(failures ? ('PP-55 REPRODUCED: ' + failures + ' check(s) failing — per-world copies present, generalization not done') : 'PP-55 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
