'use strict';
/* PP-22 — controller navigation.
 * No focus model exists: A is a no-op while any panel is open and
 * D-pad + A cannot select anything on the start/pause/win screens —
 * a gamepad-only player cannot navigate the menus at all.
 * Repair: per-screen button lists, a navFocus id + .pad-focus highlight,
 * D-pad up/down moves focus when not playing, A activates the focused
 * button (legacy A = start/resume/restart is kept when nothing is
 * focused). Cosmetics and exit-confirmation screens do not exist in
 * this build, so there is no nav list for them.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-22 controller navigation');

function makePad() {
  return {
    connected: true, id: 'Test Pad',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  };
}
function press(h, pad, i) { pad.buttons[i].pressed = true; h.runFrames(1, 1 / 60); }
function release(h, pad, i) { pad.buttons[i].pressed = false; h.runFrames(1, 1 / 60); }
function tap(h, pad, i) { press(h, pad, i); release(h, pad, i); }
function down(h, pad) { tap(h, pad, 13); } // D-pad down
function up(h, pad) { tap(h, pad, 12); } // D-pad up
function confirm(h, pad) { tap(h, pad, 0); } // A
function focused(h, id) { return h.elsById[id].classList.contains('pad-focus'); }

check('D-pad navigates the start screen and A starts the focused world', () => {
  const h = loadGame({ save: JSON.stringify({ unlockedWorld: 3 }) });
  const pad = makePad();
  h.setGamepad(pad);
  down(h, pad);
  assert.ok(focused(h, 'startBtn'), 'first D-pad down did not focus Start Adventure');
  down(h, pad);
  assert.ok(focused(h, 'lvlBtn1'), 'second D-pad down did not focus World 1');
  assert.ok(!focused(h, 'startBtn'), 'focus highlight stayed on Start Adventure');
  confirm(h, pad);
  assert.equal(h.game.G.state, 'playing');
  assert.equal(h.game.G.mode, 'world');
  assert.equal(h.game.G.world, 1);
});

check('D-pad + A can select World 2 from level select', () => {
  const h = loadGame({ save: JSON.stringify({ unlockedWorld: 3 }) });
  const pad = makePad();
  h.setGamepad(pad);
  down(h, pad); down(h, pad); down(h, pad); // startBtn, lvlBtn1, lvlBtn2
  assert.ok(focused(h, 'lvlBtn2'), 'did not reach World 2 button');
  confirm(h, pad);
  assert.equal(h.game.G.state, 'playing');
  assert.equal(h.game.G.mode, 'world');
  assert.equal(h.game.G.world, 2);
  assert.ok(Math.abs(h.game.G.pos.z - (-127)) < 0.01, 'World 2 spawn is wrong (z=' + h.game.G.pos.z + ')'); /* WS-REZ: W2-L1 spawn moved onto its entry pad (was −32) */
});

check('A with no focus still starts the adventure (legacy behaviour)', () => {
  const h = loadGame();
  const pad = makePad();
  h.setGamepad(pad);
  confirm(h, pad);
  assert.equal(h.game.G.state, 'playing');
  assert.equal(h.game.G.mode, 'adventure');
});

check('D-pad up wraps to the last button; focus clears on screen change', () => {
  const h = loadGame({ save: JSON.stringify({ unlockedWorld: 3 }) });
  const pad = makePad();
  h.setGamepad(pad);
  up(h, pad);
  assert.ok(focused(h, 'startAchBtn'), 'D-pad up from no focus did not wrap to the last button');
  confirm(h, pad); // open Achievements panel
  assert.equal(h.game.G.state, 'start');
  assert.ok(!h.elsById.achScreen.classList.contains('hidden'), 'Achievements panel did not open');
  assert.ok(!focused(h, 'startAchBtn'), 'focus was not cleared when the panel opened');
  down(h, pad);
  assert.ok(focused(h, 'achClose'), 'panel navigation did not focus Close');
  confirm(h, pad);
  assert.ok(h.elsById.achScreen.classList.contains('hidden'), 'A on Close did not close the panel');
});

check('pause screen: D-pad navigates to Restart and A restarts', () => {
  const h = loadGame();
  const pad = makePad();
  h.setGamepad(pad);
  h.game.startGame();
  h.keyDown('KeyP');
  assert.equal(h.game.G.state, 'paused');
  down(h, pad); down(h, pad); down(h, pad); down(h, pad); // resume, coll, ach, restart
  assert.ok(focused(h, 'restartBtn2'), 'did not reach Restart');
  h.game.G.fish = 5; // prove the restart is real, not a resume
  confirm(h, pad);
  assert.equal(h.game.G.state, 'playing');
  assert.equal(h.game.G.fish, 0, 'A on Restart resumed instead of restarting');
});

check('pause screen: A on Collection opens the panel, Close returns', () => {
  const h = loadGame();
  const pad = makePad();
  h.setGamepad(pad);
  h.game.startGame();
  h.keyDown('KeyP');
  down(h, pad); down(h, pad); // resume, pauseCollBtn
  assert.ok(focused(h, 'pauseCollBtn'), 'did not reach Collection');
  confirm(h, pad);
  assert.ok(!h.elsById.collectionScreen.classList.contains('hidden'), 'Collection panel did not open');
  down(h, pad);
  assert.ok(focused(h, 'collClose'), 'did not focus Close inside the panel');
  confirm(h, pad);
  assert.ok(h.elsById.collectionScreen.classList.contains('hidden'), 'Close did not close the panel');
  assert.equal(h.game.G.state, 'paused', 'closing the panel resumed the game');
});

check('win screen: D-pad focuses Play Again and A restarts', () => {
  const h = loadGame();
  const pad = makePad();
  h.setGamepad(pad);
  h.game.startGame();
  h.game.winGame();
  assert.equal(h.game.G.state, 'won');
  down(h, pad);
  assert.ok(focused(h, 'playAgainBtn'), 'did not focus Play Again');
  confirm(h, pad);
  assert.equal(h.game.G.state, 'playing');
});

check('settings panel: D-pad navigates quality buttons and A applies one', () => {
  const h = loadGame();
  const pad = makePad();
  h.setGamepad(pad);
  h.game.openPanel('settingsScreen');
  h.game.save.settings.quality = 'low'; // start somewhere definite
  down(h, pad); down(h, pad); // q-high, q-medium
  assert.ok(focused(h, 'q-medium'), 'did not reach Medium quality');
  confirm(h, pad);
  assert.equal(h.game.save.settings.quality, 'medium', 'A did not apply the focused quality');
});

check('D-pad does NOT navigate while playing (it still moves the penguin)', () => {
  const h = loadGame();
  const pad = makePad();
  h.setGamepad(pad);
  h.game.startGame();
  const z0 = h.game.G.pos.z;
  press(h, pad, 13); // D-pad down held: walk back
  h.runFrames(30, 1 / 60);
  release(h, pad, 13);
  assert.ok(h.game.G.pos.z > z0 + 0.5, 'D-pad down did not move the penguin while playing');
  assert.ok(!focused(h, 'startBtn') && !focused(h, 'resumeBtn'), 'a button gained focus while playing');
});

if (failures) { console.log(`PP-22: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-22: ALL PASS');
