'use strict';
/* WS-A Phase A evidence for PP-22 (incomplete controller navigation).
 * pollGamepad() only maps A/X/Y/Start/B to in-game actions. There is no
 * focus model at all (no activeElement/focus management anywhere in
 * app/index.html): the A button is a complete no-op while any panel is
 * open, the D-pad cannot move between controls, and the level-select
 * buttons on the start screen cannot be reached — A just starts the full
 * adventure instead of the highlighted world.
 * Run: node tests/test-pp22-evidence.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-22 evidence — incomplete controller navigation');

function makePad() {
  const buttons = [];
  for (let i = 0; i < 17; i++) buttons.push({ pressed: false });
  return { connected: true, axes: [0, 0], buttons };
}

check('D-pad + A on the start screen can choose World 2 from level select', () => {
  const save = JSON.stringify({ unlockedWorld: 3, schemaVersion: 2 });
  const h = loadGame({ save });
  const pad = makePad();
  h.setGamepad(pad);
  pad.buttons[13].pressed = true; // D-pad down: move highlight to World 2
  h.runFrames(2, 1 / 60);
  pad.buttons[0].pressed = true; // A: activate the highlighted world
  h.runFrames(2, 1 / 60);
  assert.equal(h.game.G.level, 2, 'controller could not select World 2 (level=' + h.game.G.level + ', spawn=' + JSON.stringify(h.game.G.spawn) + ')');
});

check('D-pad + A inside Settings changes something (navigates/activates a control)', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.openPanel('settingsScreen');
  const pad = makePad();
  h.setGamepad(pad);
  const qualityBefore = h.game.save.settings.quality;
  pad.buttons[13].pressed = true; // D-pad down
  h.runFrames(2, 1 / 60);
  pad.buttons[0].pressed = true; // A: activate the focused control
  h.runFrames(2, 1 / 60);
  const moved = h.game.save.settings.quality !== qualityBefore || h.game.rebinding !== null;
  assert.ok(moved, 'D-pad + A inside Settings did nothing (no focus movement, no activation)');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
