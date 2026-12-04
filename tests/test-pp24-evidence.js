'use strict';
/* WS-A Phase A evidence for PP-24 (misleading collectible presentation).
 * In a World 3 level-select run only 8 fish exist, yet the objective
 * line still promises the full-adventure target ("reach the flag ·
 * 🐟 0/20") and the HUD fish plate still reads "0 / 20". The mandatory
 * objective is not separated from what is actually collectible in the
 * selected mode (see also PP-11).
 * Run: node tests/test-pp24-evidence.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-24 evidence — misleading collectible presentation');

check('a World 3 run does not present the impossible 20-fish target', () => {
  const save = JSON.stringify({ unlockedWorld: 3, schemaVersion: 2 });
  const h = loadGame({ save });
  h.game.startGameAtWorld(3);
  const obj = h.document.getElementById('objective').textContent;
  assert.ok(obj.indexOf('/20') < 0, 'objective promises an impossible target in a World 3 run: "' + obj + '" (only 8 fish exist in World 3)');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
