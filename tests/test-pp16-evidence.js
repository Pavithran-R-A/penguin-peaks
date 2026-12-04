'use strict';
/* WS-A Phase A evidence for PP-16 (conflicting key bindings).
 * setBinding() (app/index.html:1015) replaces one action's binding with
 * any code, with no check for duplicates, reserved keys (C/T/O/R/Enter)
 * or conflicts with another action. Binding jump to W makes W both move
 * forward AND jump; binding an action to KeyR/KeyC shadows a fixed key.
 * Run: node tests/test-pp16-evidence.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-16 evidence — conflicting key bindings');

check('setBinding rejects a code already bound to another action', () => {
  const h = loadGame();
  h.game.setBinding('jump', 'KeyW'); // W is already Move forward
  const b = h.game.save.settings.bindings;
  const overlap = b.jump.some((c) => b.forward.indexOf(c) >= 0);
  assert.equal(overlap, false, 'jump and forward now share a code: ' + JSON.stringify(b.jump) + ' vs ' + JSON.stringify(b.forward));
});

check('pressing W does not also jump after jump was bound to W', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.game.setBinding('jump', 'KeyW');
  h.keyDown('KeyW');
  h.runFrames(2, 1 / 60);
  assert.equal(h.game.G.vy, 0, 'W both moved forward AND jumped (vy=' + h.game.G.vy + ')');
});

check('setBinding rejects reserved fixed keys (C/T/O/R/Enter)', () => {
  const h = loadGame();
  h.game.setBinding('jump', 'KeyR'); // R is the fixed Restart key
  const b = h.game.save.settings.bindings;
  assert.ok(b.jump.indexOf('KeyR') < 0, 'jump was bound to the reserved Restart key R');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
