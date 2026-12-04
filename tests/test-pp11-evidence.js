'use strict';
/* WS-A Phase A evidence for PP-11 (broken individual-world objectives).
 * A World 3 start has only 8 fish available, a World 2 start only 16,
 * but victory still requires 20 fish — so neither mode can ever be won.
 * Run: node tests/test-pp11-evidence.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-11 evidence — individual-world objectives');

check('World 3 start: only 8 fish exist in World 3, but 20 are required to win', () => {
  const save = JSON.stringify({ unlockedWorld: 3, schemaVersion: 2 });
  const h = loadGame({ save });
  h.game.startGameAtWorld(3);
  const available = h.game.fishes.filter((f) => f.zone === 3).length;
  assert.equal(available, 8, 'expected 8 fish in World 3, got ' + available);
  assert.ok(available >= 20, 'World 3 start can never reach the 20-fish win requirement: only ' + available + ' fish exist in World 3');
});

check('World 2 start: only 16 fish exist in Worlds 2+3, but 20 are required to win', () => {
  const save = JSON.stringify({ unlockedWorld: 3, schemaVersion: 2 });
  const h = loadGame({ save });
  h.game.startGameAtWorld(2);
  const available = h.game.fishes.filter((f) => f.zone >= 2).length;
  assert.equal(available, 16, 'expected 16 fish in Worlds 2+3, got ' + available);
  assert.ok(available >= 20, 'World 2 start can never reach the 20-fish win requirement: only ' + available + ' fish exist in Worlds 2+3');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
