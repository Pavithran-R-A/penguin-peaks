'use strict';
/* PP-129 (WS-REPRO125; fix wave owns the fix) — Simulation exception timing.
 *
 * loop() (app/index.html ~6208-6247) wraps the fixed-step simulation
 * in try/catch (PP-31 circuit breaker). On a step() throw it:
 *   - drains the whole step backlog (G._acc = 0): every queued
 *     fixed step that did not run is DISCARDED, so game time
 *     (G.time, the speedrun clock) does not advance for it;
 *   - counts the failure (G.stepFailures++), halting only at 30
 *     consecutive failures (G.simHalted);
 *   - NEVER sets G.runInvalid. Only stalls (PP-13/PP-36) set it.
 * recordLevelRun() (inlined src/saveStore.js ~3628) then happily
 * records bestTime/medal/bestFish for the run as valid, and
 * winGame()/winWorld() do the same for campaign/world bests.
 * A renderer failure is worse: renderer.render() is called OUTSIDE
 * the try/catch, so a WebGL/context failure propagates out of
 * loop() unhandled instead of being treated as an interruption.
 *
 * REPRODUCTION (base ef33348, harness vm, real inline game JS;
 * a null checkpoint is the injected fault — step() reads
 * c.active on it and throws TypeError, exactly as a corrupt
 * entity would):
 *   A. Control 0.5 s frame: G.time +0.5000 s. Same frame with a
 *      failing step: G.time +0.0167 s (one step ran, 29 queued
 *      steps discarded) — 0.48 s of real time vanished from the
 *      speedrun clock, runInvalid still false; the run then
 *      completes W1-L1 and records a VALID gold best (0.60 s).
 *   B. 60 intermittent failing frames (every other frame, 2 s
 *      real): stepFailures resets on each success, so the run
 *      never halts, never invalidates — and records a valid best.
 *   C. 29 consecutive failures: not halted, runInvalid false.
 *      30th: simHalted, G.time frozen — runInvalid STILL false.
 *   D. renderer.render throwing propagates out of frame()/loop().
 *
 * What "discarded" means precisely: at 60 FPS a failing frame
 * still advances G.time by the one step that ran before the throw
 * point (time is advanced early in step(), ~5349), but that
 * step's remaining simulation (movement, collection, goals) is
 * skipped; when a frame carries a backlog (low FPS / long frame)
 * the whole backlog is dropped. Either way the run is never
 * marked invalid and the recorded time understates real elapsed
 * time. The fix must mark any exception-tainted run invalid for
 * competitive records (while still allowing the win/progression),
 * and handle renderer failure as an interruption.
 *
 * EXPECTED (after the fix wave): every check below PASSES — an
 * exception sets runInvalid, no best is recorded for a tainted
 * run, and a renderer failure is caught/handled, not propagated.
 * Run: node tests/test-pp129.js
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-129 — simulation exception timing (exceptions discard time, never invalidate the run)');

const L1_ID = 'world1-level1';
function completeL1(h) {
  const g = h.game, G = g.G;
  const L1 = g.levelById(L1_ID);
  G.levelFish[L1.id] = L1.fishRequired;
  G.pos.set(L1.goal.x, L1.goal.top, L1.goal.z);
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / 60);
  return JSON.parse(h.ls.getItem('penguinPeaksSaveV1'));
}

check('isolated exception: a failing long frame discards accumulated time without invalidating the run', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  h.frame(0.5);
  assert.ok(Math.abs(G.time - 0.5) < 0.01, 'setup: control 0.5 s frame did not advance G.time by 0.5 s (got ' + G.time.toFixed(4) + ')');
  g.checkpoints.push(null); // step() throws reading .active of null
  h.frame(1 / 60);
  assert.equal(G.stepFailures, 1, 'setup: one failing frame did not register one step failure');
  const t0 = G.time;
  h.frame(0.5);
  const advanced = G.time - t0;
  g.checkpoints.pop();
  h.runFrames(3, 1 / 60);
  assert.ok(advanced >= 0.49, 'BUG REPRODUCED: a failing 0.5 s frame advanced game time by only ' + advanced.toFixed(4) + ' s (29 queued steps discarded) yet runInvalid=' + G.runInvalid);
  assert.equal(G.runInvalid, true, 'BUG REPRODUCED: an exception-tainted run is still marked valid (runInvalid=false)');
});

check('isolated exception: the tainted run must not record a valid competitive best', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  g.checkpoints.push(null);
  h.frame(1 / 60);
  g.checkpoints.pop();
  h.runFrames(3, 1 / 60);
  assert.equal(G.stepFailures, 0, 'setup: step failures did not clear after recovery');
  const sd = completeL1(h);
  const rec = sd.levels[L1_ID];
  assert.ok(rec, 'setup: no level record was written');
  assert.ok(rec.bestTime === 0, 'BUG REPRODUCED: exception-tainted run recorded a valid best (bestTime=' + rec.bestTime.toFixed(2) + ' s, medal=' + rec.medal + ')');
});

check('recurring exceptions: intermittent failures never halt and never invalidate', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  for (let i = 0; i < 120; i++) {
    if (i % 2 === 0) { g.checkpoints.push(null); h.frame(1 / 60); g.checkpoints.pop(); }
    else h.frame(1 / 60);
  }
  assert.equal(G.simHalted, false, 'setup: intermittent failures halted the simulation (expected: never halts)');
  assert.equal(G.runInvalid, true, 'BUG REPRODUCED: 60 intermittent simulation failures left the run valid (runInvalid=false, stepFailures=' + G.stepFailures + ')');
});

check('recurring exceptions: 29 consecutive failures stay valid; the 30th halts but still stays valid', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  g.checkpoints.push(null);
  for (let i = 0; i < 29; i++) h.frame(1 / 60);
  assert.equal(G.simHalted, false, 'setup: simulation halted before 30 failures');
  assert.equal(G.runInvalid, true, 'BUG REPRODUCED: 29 consecutive simulation failures left the run valid');
  h.frame(1 / 60);
  g.checkpoints.pop();
  assert.equal(G.simHalted, true, 'setup: 30th consecutive failure did not halt the simulation');
  assert.equal(G.runInvalid, true, 'BUG REPRODUCED: a halted-after-30-failures run is still marked valid (runInvalid=false)');
});

check('renderer failure: a throwing renderer must be handled, not propagate out of the game loop', () => {
  const h = loadGame();
  const g = h.game;
  g.startGame();
  g.renderer.render = () => { throw new Error('WebGL context lost (simulated)'); };
  let threw = false;
  try { h.frame(1 / 60); } catch (e) { threw = true; }
  g.renderer.render = () => {};
  assert.equal(threw, false, 'BUG REPRODUCED: a renderer failure propagated out of loop() uncaught instead of being handled as an interruption');
  assert.equal(g.G.runInvalid, true, 'BUG REPRODUCED: a renderer failure did not mark the run invalid');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
