'use strict';
/* PP-14 — restart underneath the settings overlay (WS-A narrowed: only
 * the settings overlay is missed — collection/achievements ARE hidden).
 * Baseline: resetGame() hides collection/ach/win/pause/start but NOT
 * settingsScreen, so R with Settings open restarts the game underneath
 * the still-open panel. Repair: one centralized closeAllOverlays()
 * used by resetGame(), so every overlay is dismissed on restart.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-14 restart underneath overlays');

function isHidden(h, id) { return h.document.getElementById(id).classList.contains('hidden'); }

/* PP-53: the adventure win is the full 24-level campaign now — the W3
   flag is a level goal, not the win. Complete levels by direct-state
   setup (m2a-style): required fish set, penguin on the goal, step()
   runs the real completeLevel() path. */
const CAMPAIGN_ORDER = ['world1-level1', 'world1-level2', 'world1-level3',
  'world2-level1', 'world2-level2', 'world2-level3',
  'world3-level1', 'world3-level2', 'world3-level3',
  'world4-level1', 'world4-level2', 'world4-level3',
  'world5-level1-first-gust', 'world5-level2-shelter-run', 'world5-level3-whiteout-pass',
  'world6-level1-first-light', 'world6-level2-rune-garden', 'world6-level3-the-long-night',
  'world7-level1-the-old-gate', 'world7-level2-bridge-of-echoes', 'world7-level3-throne-of-ice',
  'world8-level1-the-long-climb', 'world8-level2-auroras-farewell', 'world8-level3-the-summit'];
function completeLevels(h, n) {
  const g = h.game, G = g.G;
  for (let i = 0; i < n; i++) {
    const id = CAMPAIGN_ORDER[i];
    const lv = g.levelById(id);
    assert.equal(G.levelId, id, 'campaign order broke at ' + id + ' (at ' + G.levelId + ')');
    G.levelFish[id] = lv.fishRequired;
    G.pos.set(lv.goal.x, lv.goal.top, lv.goal.z);
    G.vel.set(0, 0, 0);
    h.runFrames(10, 1 / 60);
  }
}

check('R with Settings open: settings dismissed, game restarts underneath', () => {
  const h = loadGame();
  h.game.startGame();
  h.keyDown('KeyO'); // open settings
  assert.ok(!isHidden(h, 'settingsScreen'), 'setup failed: settings did not open');
  h.keyDown('KeyR'); // restart
  assert.ok(isHidden(h, 'settingsScreen'), 'settings overlay still open after restart');
  assert.equal(h.game.G.state, 'playing', 'game did not restart into playing');
  assert.equal(h.game.G.fish, 0, 'run state was not reset');
});

check('R with Settings open from the pause menu dismisses both', () => {
  const h = loadGame();
  h.game.startGame();
  h.keyDown('KeyP'); // pause
  assert.ok(!isHidden(h, 'pauseScreen'), 'setup failed: pause did not open');
  h.keyDown('KeyO'); // settings over pause
  assert.ok(!isHidden(h, 'settingsScreen'), 'setup failed: settings did not open over pause');
  h.keyDown('KeyR');
  assert.ok(isHidden(h, 'settingsScreen'), 'settings still open after restart from pause');
  assert.ok(isHidden(h, 'pauseScreen'), 'pause still open after restart');
  assert.equal(h.game.G.state, 'playing');
});

check('R with Settings open from the win screen dismisses settings', () => {
  const h = loadGame();
  h.game.startGame();
  completeLevels(h, 24); // the full campaign win (PP-53: the flag is a level goal, not the win)
  assert.equal(h.game.G.state, 'won', 'setup failed: did not win');
  h.keyDown('KeyO'); // settings over the win screen
  assert.ok(!isHidden(h, 'settingsScreen'), 'setup failed: settings did not open over win');
  h.keyDown('KeyR');
  assert.ok(isHidden(h, 'settingsScreen'), 'settings still open after restart from win');
  assert.ok(isHidden(h, 'winScreen'), 'win screen still open after restart');
  assert.equal(h.game.G.state, 'playing');
});

check('restart clears an in-progress key rebinding (direct reset + Esc-then-R)', () => {
  const h = loadGame();
  h.game.startGame();
  h.keyDown('KeyO');
  h.document.getElementById('rebind-jump').click(); // start capturing
  assert.equal(h.game.rebinding, 'jump', 'setup failed: rebinding did not start');
  // While capturing, a keypress IS the new binding (capture works as
  // designed) — R here rebinds jump, it does not restart. So the
  // restart-during-capture path is the reset itself:
  h.game.resetGame(true);
  assert.equal(h.game.rebinding, null, 'rebinding capture survived the reset');
  assert.ok(isHidden(h, 'settingsScreen'), 'settings still open after reset mid-rebind');
  // And via the keyboard: Esc cancels the capture, then R restarts.
  const h2 = loadGame();
  h2.game.startGame();
  h2.keyDown('KeyO');
  h2.document.getElementById('rebind-jump').click();
  h2.keyDown('Escape'); // cancel capture
  assert.equal(h2.game.rebinding, null, 'Escape did not cancel the capture');
  h2.keyDown('KeyR');
  assert.ok(isHidden(h2, 'settingsScreen'), 'settings still open after Esc-then-R restart');
  assert.equal(h2.game.G.state, 'playing');
});

check('collection / achievements overlays were already dismissed by restart (control)', () => {
  const h = loadGame();
  h.game.startGame();
  h.keyDown('KeyC');
  assert.ok(!isHidden(h, 'collectionScreen'), 'setup failed: collection did not open');
  h.keyDown('KeyR');
  assert.ok(isHidden(h, 'collectionScreen'), 'collection overlay survived restart');
  assert.equal(h.game.G.state, 'playing');
});

if (failures) { console.log(`PP-14: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-14: ALL PASS');
