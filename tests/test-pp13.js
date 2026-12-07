'use strict';
/* PP-13 — inaccurate speedrun timing.
 * Baseline: the fixed-step accumulator caps one frame's backlog at 1 s
 * and drops anything beyond MAX_STEPS_PER_FRAME, recording only part of
 * the loss in stallSeconds — and a run that stalled still earns a best
 * time and the Speedy achievement, so a hitch can bank free speedrun time.
 * Repair: account for ALL lost time (over-cap excess + over-step excess
 * both land in stallSeconds), mark a run that stalls while playing as
 * invalid for competitive records (G.runInvalid), and never record a
 * best time / Speedy for an invalid run. The win itself still counts.
 * Interruption rules: pause and focus loss freeze the timer (no time is
 * lost); a stall is any frame that cannot be fully simulated.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-13 speedrun timing');

/* PP-53: the adventure win is the full 24-level campaign now — the W3
   flag is a level goal, not the win. Complete levels by direct-state
   setup (m2a-style): required fish set, penguin on the goal, step()
   runs the real completeLevel() path. The winning time is set just
   before the final level, as before (the winning step adds 1/60 s). */
const CAMPAIGN_ORDER = ['world1-level1', 'world1-level2', 'world1-level3',
  'world2-level1', 'world2-level2', 'world2-level3',
  'world3-level1', 'world3-level2', 'world3-level3',
  'world4-level1', 'world4-level2', 'world4-level3',
  'world5-level1-first-gust', 'world5-level2-shelter-run', 'world5-level3-whiteout-pass',
  'world6-level1-first-light', 'world6-level2-rune-garden', 'world6-level3-the-long-night',
  'world7-level1-the-old-gate', 'world7-level2-bridge-of-echoes', 'world7-level3-throne-of-ice',
  'world8-level1-the-long-climb', 'world8-level2-auroras-farewell', 'world8-level3-the-summit'];
function completeLevelAt(h, id) {
  const g = h.game, G = g.G;
  const lv = g.levelById(id);
  assert.equal(G.levelId, id, 'expected level ' + id + ' (at ' + G.levelId + ')');
  G.levelFish[id] = lv.fishRequired;
  G.pos.set(lv.goal.x, lv.goal.top, lv.goal.z);
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / 60);
}
function completeLevels(h, n) {
  for (let i = 0; i < n; i++) completeLevelAt(h, CAMPAIGN_ORDER[i]);
}

check('all lost time is accounted: 5 s frame after 1 s of play', () => {
  const h = loadGame();
  h.game.startGame();
  h.runSeconds(1, 60);
  h.frame(5); // one 5 s frame: 1 s capped backlog, 30 steps, rest discarded
  // gameClock advanced by exactly the 30 simulated steps (0.5 s)…
  assert.ok(Math.abs(h.game.G.gameClock - 1.5) < 1e-9,
    'gameClock is ' + h.game.G.gameClock + ', expected 1.5');
  // …and stallSeconds holds ALL the rest (4 s over the cap + 0.5 s over the step budget).
  assert.ok(Math.abs(h.game.G.stallSeconds - 4.5) < 1e-9,
    'stallSeconds is ' + h.game.G.stallSeconds + ', expected 4.5');
  assert.ok(Math.abs((h.game.G.gameClock + h.game.G.stallSeconds) - 6) < 1e-9,
    'gameClock + stallSeconds must equal the 6 s of real time');
});

check('a stall during a run marks the run invalid', () => {
  const h = loadGame();
  h.game.startGame();
  h.runSeconds(1, 60);
  assert.equal(h.game.G.runInvalid, false, 'fresh run already invalid');
  h.frame(5);
  assert.equal(h.game.G.runInvalid, true, 'stalled run not marked invalid');
});

check('an invalid run still wins but earns no best time and no Speedy', () => {
  const h = loadGame();
  h.game.startGame();
  h.runSeconds(1, 60);
  h.frame(5); // stall -> invalid
  completeLevels(h, 23); // through World 8 Level 2 (invalid run: no level bests improve)
  h.game.G.time = 50.4; // would beat gold and set a best
  completeLevelAt(h, 'world8-level3-the-summit'); // the campaign win
  assert.equal(h.game.G.state, 'won', 'invalid run did not win');
  assert.equal(h.game.save.wins, 1, 'win itself was not counted');
  assert.equal(h.game.save.bestTime, 0, 'stalled run recorded a bestTime');
  assert.ok(!h.game.save.ach.ACH_SPEEDY, 'stalled run unlocked Speedy');
  const medals = h.document.getElementById('winMedals').innerHTML;
  assert.ok(/interrupted/i.test(medals), 'win screen does not say the run was interrupted: ' + medals);
});

check('a clean run still records its best time and Speedy', () => {
  const h = loadGame();
  h.game.startGame();
  completeLevels(h, 23);
  h.game.G.time = 50.4 - 1 / 60; // the winning step adds one 1/60 s tick
  completeLevelAt(h, 'world8-level3-the-summit');
  assert.equal(h.game.G.state, 'won');
  assert.equal(h.game.save.bestTime, 50.4, 'clean run did not record bestTime');
  assert.ok(h.game.save.ach.ACH_SPEEDY, 'clean run did not unlock Speedy');
});

check('a stall outside a run (start screen) does not poison the next run', () => {
  const h = loadGame();
  h.frame(5); // stall while on the start screen
  assert.equal(h.game.G.runInvalid, false, 'stall on the start screen marked a run invalid');
  h.game.startGame();
  assert.equal(h.game.G.runInvalid, false, 'new run starts invalid');
  completeLevels(h, 23);
  h.game.G.time = 50.4 - 1 / 60; // the winning step adds one 1/60 s tick
  completeLevelAt(h, 'world8-level3-the-summit');
  assert.equal(h.game.save.bestTime, 50.4, 'run after a start-screen stall lost its record');
});

check('reset clears the invalid flag for the next run', () => {
  const h = loadGame();
  h.game.startGame();
  h.frame(5);
  assert.equal(h.game.G.runInvalid, true);
  h.game.resetGame(true);
  assert.equal(h.game.G.runInvalid, false, 'reset did not clear the invalid flag');
  assert.equal(h.game.G.stallSeconds, 0, 'reset did not clear stallSeconds');
});

check('pause freezes the timer: no stall accrues while paused', () => {
  const h = loadGame();
  h.game.startGame();
  h.runSeconds(1, 60);
  h.keyDown('KeyP'); // pause
  const t = h.game.G.time;
  h.frame(5); // a 5 s frame while paused
  assert.equal(h.game.G.time, t, 'timer advanced while paused');
  assert.equal(h.game.G.runInvalid, false, 'paused stall marked the run invalid');
});

if (failures) { console.log(`PP-13: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-13: ALL PASS');
