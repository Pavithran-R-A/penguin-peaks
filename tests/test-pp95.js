'use strict';
/* PP-95 (WS-REVAL, Medium) — Controller settings navigation omits
 * sliders and accessibility controls.
 *
 * navList() (app/index.html:3522) for the settings screen returns
 * exactly ['q-high','q-medium','q-low','fullscreenBtn',
 * 'restoreBindingsBtn','settingsClose'] — the three quality buttons,
 * fullscreen, restore-defaults and Close. The three sliders
 * (setScale/setMusic/setSfx), the three accessibility checkboxes
 * (setMute/setShake/setFlash) and all nine rebind-* buttons are
 * missing, so a controller-only player can never reach volume, render
 * scale, mute, reduced shake/flash, or any key rebinding from the
 * gamepad (brief §11: every menu control must be controller
 * reachable). Keyboard Tab still reaches them (native inputs) — this
 * is a controller-navigation gap, not a total lockout.
 *
 * Wired into tests/run-all.js (WS-F93, 2026-12-06).
 * Run: node tests/test-pp95-repro.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-95 — controller settings navigation omits sliders/accessibility controls');

function makePad() {
  return {
    connected: true, id: 'Test Pad',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  };
}
function press(pad, i) { pad.buttons[i].pressed = true; }
function release(pad, i) { pad.buttons[i].pressed = false; }

/* Drive D-pad down through the whole settings nav list and record
 * every element id that ever receives the .pad-focus highlight.
 * PP-95 TEST CORRECTION (2026-12-06, WS-F93): the loop was 14 presses,
 * written when the list had 6 items (14 wrapped it twice). The fixed
 * list has 20 stops (3 quality + 3 sliders + 3 checkboxes + 8 rebinds
 * + restore/fullscreen/Close), so 14 presses from a null focus can
 * only ever visit stops 0..13 — rebind-dash (stop 15) and settingsClose
 * (stop 20) are unreachable in 14 presses by construction, and no
 * game-code change can fix that: the budget, not the list, was wrong
 * (same class as the PP-35 test correction). 20 presses = one full
 * pass over the 20-stop list, exactly what this helper's comment
 * promises. The assertions below are unchanged. */
function focusedIds(h, pad) {
  const seen = new Set();
  for (let n = 0; n < 20; n++) {
    press(pad, 13); // D-pad down
    h.runFrames(2, 1 / 60);
    release(pad, 13);
    h.runFrames(2, 1 / 60);
    Object.keys(h.elsById).forEach((id) => {
      if (h.elsById[id].classList.contains('pad-focus')) seen.add(id);
    });
  }
  return seen;
}

check('controller can reach the volume/render-scale sliders', () => {
  const h = loadGame();
  const pad = makePad();
  h.setGamepad(pad);
  h.game.openPanel('settingsScreen');
  h.runFrames(3, 1 / 60);
  const seen = focusedIds(h, pad);
  console.log('  (focused ids seen: ' + [...seen].join(', ') + ')');
  assert.ok(seen.has('setMusic'), 'D-pad never focused the Music slider (setMusic)');
  assert.ok(seen.has('setSfx'), 'D-pad never focused the SFX slider (setSfx)');
  assert.ok(seen.has('setScale'), 'D-pad never focused the Render Scale slider (setScale)');
});

check('controller can reach the mute / reduced-motion checkboxes', () => {
  const h = loadGame();
  const pad = makePad();
  h.setGamepad(pad);
  h.game.openPanel('settingsScreen');
  h.runFrames(3, 1 / 60);
  const seen = focusedIds(h, pad);
  assert.ok(seen.has('setMute'), 'D-pad never focused Mute all audio (setMute)');
  assert.ok(seen.has('setShake'), 'D-pad never focused Reduce screen shake (setShake)');
  assert.ok(seen.has('setFlash'), 'D-pad never focused Reduce hurt flash (setFlash)');
});

check('controller can reach the key-rebind buttons', () => {
  const h = loadGame();
  const pad = makePad();
  h.setGamepad(pad);
  h.game.openPanel('settingsScreen');
  h.runFrames(3, 1 / 60);
  const seen = focusedIds(h, pad);
  assert.ok(seen.has('rebind-jump'), 'D-pad never focused the Jump rebind button (rebind-jump)');
  assert.ok(seen.has('rebind-dash'), 'D-pad never focused the Dash rebind button (rebind-dash)');
});

check('CONTROL: the nav mechanism itself works (quality buttons + Close are reachable)', () => {
  const h = loadGame();
  const pad = makePad();
  h.setGamepad(pad);
  h.game.openPanel('settingsScreen');
  h.runFrames(3, 1 / 60);
  const seen = focusedIds(h, pad);
  assert.ok(seen.has('q-high'), 'D-pad never focused q-high — the nav mechanism itself is broken, not just the list');
  assert.ok(seen.has('settingsClose'), 'D-pad never focused settingsClose');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
