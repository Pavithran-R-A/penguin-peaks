'use strict';
/* PP-128 (WS-REPRO125; fixed WS-FIX5) — Backtracking medal-time exploit.
 *
 * The level medal timer (G.levelStartTime) measures the CURRENT
 * continuous stay in a level, and band entry restarts it: the
 * position-follow in step() (app/index.html ~5906-5915) sets
 *   G.levelId = atLv.id; G.levelStartTime = G.time;
 * whenever the penguin walks into a level's band. Fish already
 * collected are NOT reset on re-entry (G.levelFish persists for
 * the whole run). So a player can collect most of a level's fish
 * slowly, cross into the next level's band, walk back, and finish
 * the level with a recorded time covering only the final stay.
 *
 * F-01 HISTORY (accounted for, not re-litigated): WS-FIX4 fixed
 * the CHECKPOINT-advance reset with a level-start snapshot
 * (G._levelStartById, completeLevel() reads it back). That
 * snapshot only covers levels whose END CHECKPOINT was crossed;
 * this repro uses plain BAND entry (no end checkpoint crossed),
 * where no snapshot exists and the shared timer is restarted on
 * every crossing — the band-adoption reset the snapshot does not
 * cover. The repro also verifies the snapshot is absent on this
 * path (check 2), so the result cannot be mistaken for pre-FIX4
 * checkpoint behaviour.
 *
 * WS-FIX5 FIX: completeLevel() records max(snapshot time, the
 * per-level ACCUMULATED eligible time G._levelElapsedById — every
 * fixed step played while the run's authority was this level,
 * across band crossings). Backtracking can never shorten a record;
 * the F-01 snapshot behaviour for the checkpoint path is preserved
 * (the snapshot still wins when it is the larger value, so
 * ordinary times are unchanged). ATTEMPT BOUNDARY: the accumulator
 * for a level (re)starts when the run's progression advances INTO
 * it (completeLevel() chaining after the previous level genuinely
 * completes, or run start) — time spent in a level's band during
 * an EARLIER level's leg is that leg's time, not this level's
 * attempt (W2-L1 fish sit past its goal inside W2-L2's band).
 * Band adoption itself never resets.
 *
 * WS-FIX5 NOTE — level change L1 -> L2: the repro originally
 * exploited world1-level1, but W1-L1 carries no par literal, so
 * medalFor() falls back to the 120/180 s default par — an honest
 * ~22 s completion is legitimately GOLD there, and the medal
 * assertion could never discriminate the exploit from honest play
 * on that level. The exploit level is therefore world1-level2
 * (gold par 14 s, silver 15 s; the "14 s" the repro header cited):
 * honest ~22 s is bronze, an exploited ~2 s final stay is gold.
 * The mechanism (band-entry reset, no snapshot) is identical; only
 * the level pair moved one step north (L2 exploited, L3 excursion).
 *
 * REPRODUCTION (base ef33348, harness vm, real inline game JS):
 *   20 s of play in W1-L2 with 8/9 fish -> cross into the W1-L3
 *   band -> return to W1-L2 -> collect the last fish (2 s) and
 *   complete. On base: recorded bestTime 2.08 s, GOLD medal — for
 *   ~22 s of real play. After the fix: ~22 s, bronze.
 *
 * EXPECTED (after the fix wave): competitive attempts accumulate
 * eligible elapsed time across band crossings (attempt boundaries
 * defined, backtracking time counted), so the recorded time is
 * >= the honest ~22 s and no gold is earned from a 2 s final stay.
 * Run: node tests/test-pp128.js
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-128 — backtracking medal-time exploit (band-entry timer reset)');

const L2_ID = 'world1-level2';
function place(h, x, y, z) {
  const G = h.game.G;
  G.pos.set(x, y, z);
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / 60);
}

check('backtracking across a band boundary must not shorten the recorded level time', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  const L2 = g.levelById(L2_ID), L3 = g.levelById('world1-level3');
  // Enter L2's own band first (startGame spawns in L1).
  place(h, L2.platforms[1].x, L2.platforms[1].top, L2.platforms[1].z);
  assert.equal(G.levelId, L2.id, 'setup: entering the L2 band did not adopt L2 (levelId=' + G.levelId + ')');
  // 20 s of play in L2 with 8/9 fish collected.
  G.levelFish[L2.id] = 8;
  h.runSeconds(20, 60);
  assert.ok(Math.abs(G.time - 20) < 0.5, 'setup: G.time is not ~20 s after 20 s of play (got ' + G.time.toFixed(2) + ')');
  // Cross into the L3 band (mid-band platform, not the goal island), then return.
  place(h, L3.platforms[1].x, L3.platforms[1].top, L3.platforms[1].z);
  assert.equal(G.levelId, L3.id, 'setup: crossing into the L3 band did not adopt L3 (levelId=' + G.levelId + ')');
  place(h, L2.platforms[1].x, L2.platforms[1].top, L2.platforms[1].z);
  assert.equal(G.levelId, L2.id, 'setup: returning to the L2 band did not re-adopt L2 (levelId=' + G.levelId + ')');
  assert.equal(G.levelFish[L2.id], 8, 'setup: fish collected before the excursion did not persist');
  // Finish quickly (2 s) and complete.
  h.runSeconds(2, 60);
  G.levelFish[L2.id] = 9;
  place(h, L2.goal.x, L2.goal.top, L2.goal.z);
  assert.ok(G.levelsDone[L2.id], 'setup: L2 did not complete');
  const sd = JSON.parse(h.ls.getItem('penguinPeaksSaveV1'));
  const rec = sd.levels[L2.id];
  assert.ok(rec.bestTime >= 20, 'BUG REPRODUCED: ~22 s of real play recorded as bestTime=' + rec.bestTime.toFixed(2) + ' s (medal=' + rec.medal + ') — the band excursion discarded ~20 s');
  assert.notEqual(rec.medal, 'gold', 'BUG REPRODUCED: backtracking earned a GOLD medal for a 2 s final stay (honest ~22 s on a 14 s gold par is bronze)');
});

check('mechanism: no F-01 snapshot protects a band-entry re-adoption (this is not the fixed checkpoint path)', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  const L2 = g.levelById(L2_ID), L3 = g.levelById('world1-level3');
  place(h, L2.platforms[1].x, L2.platforms[1].top, L2.platforms[1].z);
  G.levelFish[L2.id] = 8;
  h.runSeconds(5, 60);
  place(h, L3.platforms[1].x, L3.platforms[1].top, L3.platforms[1].z);
  place(h, L2.platforms[1].x, L2.platforms[1].top, L2.platforms[1].z);
  // completeLevel() reads _levelStartById[L2] if present; band entry
  // deletes it (~5915). If a snapshot survived, the recorded time
  // would cover the pre-excursion stay — it does not.
  assert.ok(!G._levelStartById || G._levelStartById[L2.id] === undefined,
    'setup: a level-start snapshot survived band re-entry (this would be the F-01 path, not the band path)');
  assert.ok(Math.abs(G.levelStartTime - G.time) < 0.5,
    'setup: levelStartTime was not reset to the re-entry time (levelStartTime=' + G.levelStartTime.toFixed(2) + ', time=' + G.time.toFixed(2) + ')');
  // The fix must preserve the F-01 snapshot behaviour for the
  // checkpoint path while accumulating time across band crossings:
  // assert the mechanism that needs changing exists (band reset),
  // i.e. this check documents the reset; the failing check is #1.
});

check('CONTROL: an ordinary completion without leaving the level records the honest time', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  const L2 = g.levelById(L2_ID);
  place(h, L2.platforms[1].x, L2.platforms[1].top, L2.platforms[1].z);
  G.levelFish[L2.id] = 8;
  h.runSeconds(20, 60);
  G.levelFish[L2.id] = 9;
  place(h, L2.goal.x, L2.goal.top, L2.goal.z);
  assert.ok(G.levelsDone[L2.id], 'setup: control L2 did not complete');
  const sd = JSON.parse(h.ls.getItem('penguinPeaksSaveV1'));
  const rec = sd.levels[L2.id];
  assert.ok(rec.bestTime >= 19 && rec.bestTime <= 21, 'control recorded bestTime=' + rec.bestTime.toFixed(2) + ' s, expected ~20 s');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
