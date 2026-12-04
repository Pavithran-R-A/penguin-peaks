'use strict';
/* PP-19 — dash and belly-slide overlap (WS-A pin: slide engagement
 * refuses while dashT>0, but dash engagement has NO sliding check, so
 * a dash fired mid-slide leaves BOTH states active with the dash and
 * slide blocks fighting over velocity in the same step).
 * Repair: an explicit movement-state rule — dash and slide are mutually
 * exclusive. Firing a dash cancels an active slide (and the slide block
 * never steers during a dash); a slide still cannot engage during a
 * dash, but can engage again once the dash ends.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-19 dash and belly-slide overlap');

function startSliding(h) {
  h.game.startGame();
  h.game.G.hasDash = true;
  h.game.G.pos.set(0, 0, 6); // south half of the big start island, room to dash north
  h.keyDown('KeyW');
  h.runSeconds(0.4, 60);
  h.keyDown('KeyX');
  h.runFrames(10, 1 / 60);
  assert.ok(h.game.G.sliding, 'setup failed: slide did not engage (speed=' +
    Math.hypot(h.game.G.vel.x, h.game.G.vel.z).toFixed(1) + ')');
}

check('dash fired mid-slide cancels the slide and owns the velocity', () => {
  const h = loadGame();
  startSliding(h);
  h.keyDown('ShiftLeft'); // dash
  h.runFrames(2, 1 / 60);
  assert.ok(h.game.G.dashT > 0, 'setup failed: dash did not engage');
  assert.equal(h.game.G.sliding, false, 'slide stayed active through the dash');
  const speed = Math.hypot(h.game.G.vel.x, h.game.G.vel.z);
  assert.ok(speed > 20, 'dash velocity was blended down by the slide block (speed=' + speed.toFixed(1) + ')');
  // The slide stays off for the whole dash.
  h.runFrames(8, 1 / 60);
  assert.equal(h.game.G.sliding, false, 'slide re-engaged during the dash');
});

check('slide cannot engage while a dash is active', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.G.hasDash = true;
  h.game.G.pos.set(0, 0, 6);
  h.keyDown('KeyW');
  h.runSeconds(0.4, 60);
  h.keyDown('ShiftLeft'); // dash first
  h.runFrames(1, 1 / 60);
  assert.ok(h.game.G.dashT > 0, 'setup failed: dash did not engage');
  h.keyDown('KeyX'); // slide mid-dash
  h.runFrames(5, 1 / 60);
  assert.equal(h.game.G.sliding, false, 'slide engaged during the dash');
});

check('slide can engage again once the dash ends', () => {
  const h = loadGame();
  startSliding(h);
  h.keyDown('ShiftLeft');
  h.runFrames(2, 1 / 60);
  assert.equal(h.game.G.sliding, false, 'setup failed: dash did not cancel the slide');
  h.runSeconds(0.3, 60); // dash (0.18 s) ends; X still held, W still held
  assert.ok(h.game.G.dashT <= 0, 'setup failed: dash still active');
  assert.equal(h.game.G.sliding, true, 'slide did not re-engage after the dash ended');
});

check('dash without a slide still works (control)', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.G.hasDash = true;
  h.game.G.pos.set(0, 0, 6);
  h.keyDown('KeyW');
  h.runSeconds(0.4, 60);
  h.keyDown('ShiftLeft');
  h.runFrames(2, 1 / 60);
  assert.ok(h.game.G.dashT > 0, 'dash did not engage');
  const speed = Math.hypot(h.game.G.vel.x, h.game.G.vel.z);
  assert.ok(speed > 20, 'dash velocity wrong (speed=' + speed.toFixed(1) + ')');
});

if (failures) { console.log(`PP-19: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-19: ALL PASS');
