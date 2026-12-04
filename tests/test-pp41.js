'use strict';
/* PP-41 (WS-A, Low) — Invulnerability blink freezes onto the end screens.
 * G.invuln is decremented only inside the playing block of step(), so
 * if the player wins (or loses) while invulnerable, invuln stays > 0
 * forever and the ambient block keeps toggling penguin.visible with
 * cosmeticT — the penguin blinks on the win / game-over screen behind
 * the overlay for the rest of the session (until the next reset).
 * Run: node tests/test-pp41.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-41 — invulnerability blink persists on end screens');

check('the penguin does not blink on the win screen after winning while invulnerable', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.game.G.invuln = 1.2; // as if hurt just before the flag
  h.game.winGame();
  const seen = new Set();
  for (let i = 0; i < 30; i++) { h.runFrames(1, 1 / 60); seen.add(h.game.penguin.visible); }
  assert.ok(seen.size === 1 && seen.has(true),
    'penguin.visible toggled on the win screen (saw ' + JSON.stringify([...seen]) + '); invuln=' + h.game.G.invuln + ' never decayed after the win');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
