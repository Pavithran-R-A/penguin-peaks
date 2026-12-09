'use strict';
/* PP-140 (High) — PP-128 residual: cross-level pre-collection still
 * earns a short GOLD record (AUDIT-A finding F-01, frozen candidate
 * c2ac486; filed as PP-140 by the auditor).
 *
 * The campaign is one continuous course: walking past a goal short of
 * fish only warns, and band adoption is the normal traversal
 * mechanism. The PP-128 fix (WS-FIX5) accumulates eligible time per
 * level in G._levelElapsedById, but completeLevel() chaining
 * UNCONDITIONALLY resets the next level's accumulator
 * (app/index.html:2885):
 *   if(G._levelElapsedById)G._levelElapsedById[next.id]=0;
 * while pre-collected fish (G.levelFish) persist across the chain.
 * So a player can do most of the next level's slow work during the
 * current level's leg, complete the current level, and finish the
 * next level in ~2 s with a recorded bestTime of ~2.08 s — GOLD
 * against a 14 s / 17 s gold par — for ~17-27 s of real play.
 * The in-level backtracking variant is closed (test-pp128 passes);
 * the cross-level variant is not.
 *
 * AUDITOR REPRODUCTION (AUDIT-A, live, twice):
 *   W1 pair: 5 s in W1-L1, into W1-L2's band, 8/9 W1-L2 fish over
 *     20 s (acc[W1-L2] = 20.07 s), back, complete W1-L1 (chaining
 *     resets acc[W1-L2] to 0.07 s), finish W1-L2 in 2 s.
 *     Recorded bestTime 2.08 s, GOLD (gold par 14 s), ~27 s real.
 *   W2 pair: 12 s in W2-L2's band collecting 8/9 fish
 *     (acc = 12.07 s), complete W2-L1, finish W2-L2 in 2 s.
 *     Recorded bestTime 2.08 s, GOLD, ~17 s real.
 *
 * W2 TIMING NOTE (why this test pre-collects 18 s, not the auditor's
 * 12 s): W2-L2's gold par is 17 s, and the probe's 2 s finish does
 * NOT accrue to L2 — after W2-L1 completes, the penguin stands on
 * its goal island, and the PP-97 bypass rule re-adopts the completed
 * L1 (the probe skips W1, so earlier levels are incomplete and the
 * island authority flips back: verified live — levelId is
 * world2-level1 through the whole 2 s finish, acc[W2-L2] frozen).
 * Only the pre-chain accumulation counts toward the L2 record, so
 * a 12 s leg would record ~12.1 s after the fix — all 12 s counted,
 * still gold by par (the probe's teleports compress the leg below
 * the prover's honest 21.22 s leg; that is harness compression, not
 * discarded time). The TIME assertion (>= 18 s) is the primary
 * discriminator on both pairs; extending the W2 leg to 18 s makes
 * the MEDAL assertion discriminate too (fixed ~18.1 s > 17 s gold
 * par -> silver). The W1 pair keeps the auditor's verbatim 20 s
 * leg (W1-L1 is the first level, so no re-adoption: the 2 s finish
 * accrues to L2 and the fixed record is ~22.2 s, bronze).
 *
 * FIX (WS-FIX7): gate the chaining reset on pre-collection — reset
 * G._levelElapsedById[next.id] only when G.levelFish[next.id] is
 * empty/zero at chaining time. If fish were already collected for
 * the next level, keep the accumulated time: that time IS this
 * run's work on the next level. The prover reference is preserved
 * because during the prover's ~17 s in W2-L2's band it collects
 * W2-L1 fish, leaving levelFish[W2-L2] == 0, so the reset still
 * fires there (pinned by check 4 below, and by the regenerated
 * tests/evidence/proof-campaign.json: W1-L1 30.42 s gold,
 * W2-L2 21.22 s bronze, W1-L2 17.05 s bronze).
 *
 * EXPECTED: after the fix, the recorded bestTime reflects the real
 * accumulated time (>= 20 s W1, >= 18 s W2) and no short gold is
 * earned. On base c2ac486 both pairs record 2.08 s GOLD.
 * Run: node tests/test-pp140.js
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-140 — cross-level pre-collection short-GOLD residual (PP-128 variant)');

function place(h, x, y, z) {
  const G = h.game.G;
  G.pos.set(x, y, z);
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / 60);
}

function savedRecord(h, levelId) {
  const sd = JSON.parse(h.ls.getItem('penguinPeaksSaveV1'));
  return sd.levels[levelId];
}

check('W1 pair: pre-collecting W1-L2 fish during W1-L1 must not earn a short GOLD', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  const L1 = g.levelById('world1-level1'), L2 = g.levelById('world1-level2');
  // 5 s in W1-L1, then into W1-L2's band; 8/9 W1-L2 fish over 20 s.
  place(h, L1.platforms[1].x, L1.platforms[1].top, L1.platforms[1].z);
  h.runSeconds(5, 60);
  place(h, L2.platforms[1].x, L2.platforms[1].top, L2.platforms[1].z);
  assert.equal(G.levelId, L2.id, 'setup: entering the L2 band did not adopt L2 (levelId=' + G.levelId + ')');
  G.levelFish[L2.id] = 8;
  h.runSeconds(20, 60);
  const accPre = G._levelElapsedById[L2.id] || 0;
  assert.ok(accPre >= 19.9, 'setup: pre-chain accumulator for L2 is not ~20 s (got ' + accPre.toFixed(2) + ' s)');
  // Walk back, complete W1-L1.
  place(h, L1.platforms[1].x, L1.platforms[1].top, L1.platforms[1].z);
  G.levelFish[L1.id] = L1.fishRequired;
  place(h, L1.goal.x, L1.goal.top, L1.goal.z);
  assert.ok(G.levelsDone[L1.id], 'setup: W1-L1 did not complete');
  // Finish W1-L2 quickly (2 s) and complete.
  h.runSeconds(2, 60);
  G.levelFish[L2.id] = 9;
  place(h, L2.goal.x, L2.goal.top, L2.goal.z);
  assert.ok(G.levelsDone[L2.id], 'setup: W1-L2 did not complete');
  const rec = savedRecord(h, L2.id);
  assert.ok(rec.bestTime >= 20, 'BUG REPRODUCED: ~27 s of real play recorded as bestTime=' + rec.bestTime.toFixed(2) + ' s (medal=' + rec.medal + ') — chaining discarded ~20 s of pre-collected work');
  assert.notEqual(rec.medal, 'gold', 'BUG REPRODUCED: cross-level pre-collection earned a GOLD medal for a 2 s finish (honest ~22 s on a 14 s gold par is bronze)');
});

check('W2 pair: pre-collecting W2-L2 fish during W2-L1 must not earn a short GOLD', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  const L1 = g.levelById('world2-level1'), L2 = g.levelById('world2-level2');
  // 3 s in W2-L1, then into W2-L2's band; 8/9 W2-L2 fish over 18 s
  // (auditor used 12 s; see header note — 18 s makes the medal
  // assertion discriminate against the 17 s gold par).
  place(h, L1.platforms[1].x, L1.platforms[1].top, L1.platforms[1].z);
  h.runSeconds(3, 60);
  place(h, L2.platforms[1].x, L2.platforms[1].top, L2.platforms[1].z);
  assert.equal(G.levelId, L2.id, 'setup: entering the L2 band did not adopt L2 (levelId=' + G.levelId + ')');
  G.levelFish[L2.id] = 8;
  h.runSeconds(18, 60);
  const accPre = G._levelElapsedById[L2.id] || 0;
  assert.ok(accPre >= 17.9, 'setup: pre-chain accumulator for L2 is not ~18 s (got ' + accPre.toFixed(2) + ' s)');
  // Walk back, complete W2-L1.
  place(h, L1.platforms[1].x, L1.platforms[1].top, L1.platforms[1].z);
  G.levelFish[L1.id] = L1.fishRequired;
  place(h, L1.goal.x, L1.goal.top, L1.goal.z);
  assert.ok(G.levelsDone[L1.id], 'setup: W2-L1 did not complete');
  // Finish W2-L2 quickly (2 s) and complete.
  h.runSeconds(2, 60);
  G.levelFish[L2.id] = 9;
  place(h, L2.goal.x, L2.goal.top, L2.goal.z);
  assert.ok(G.levelsDone[L2.id], 'setup: W2-L2 did not complete');
  const rec = savedRecord(h, L2.id);
  assert.ok(rec.bestTime >= 18, 'BUG REPRODUCED: ~23 s of real play recorded as bestTime=' + rec.bestTime.toFixed(2) + ' s (medal=' + rec.medal + ') — chaining discarded ~18 s of pre-collected work');
  assert.notEqual(rec.medal, 'gold', 'BUG REPRODUCED: cross-level pre-collection earned a GOLD medal for a 2 s finish (honest ~18 s on a 17 s gold par is silver, not gold)');
});

check('mechanism: chaining with pre-collected fish must KEEP the next level accumulator', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  const L1 = g.levelById('world2-level1'), L2 = g.levelById('world2-level2');
  place(h, L1.platforms[1].x, L1.platforms[1].top, L1.platforms[1].z);
  h.runSeconds(3, 60);
  place(h, L2.platforms[1].x, L2.platforms[1].top, L2.platforms[1].z);
  G.levelFish[L2.id] = 8;
  h.runSeconds(18, 60);
  const accPre = G._levelElapsedById[L2.id] || 0;
  place(h, L1.platforms[1].x, L1.platforms[1].top, L1.platforms[1].z);
  G.levelFish[L1.id] = L1.fishRequired;
  place(h, L1.goal.x, L1.goal.top, L1.goal.z);
  assert.ok(G.levelsDone[L1.id], 'setup: W2-L1 did not complete');
  const accPost = G._levelElapsedById ? G._levelElapsedById[L2.id] : undefined;
  assert.ok(accPost !== undefined && accPost >= accPre - 0.01,
    'BUG REPRODUCED: chaining reset the W2-L2 accumulator from ' + accPre.toFixed(2) + ' s to ' + (accPost === undefined ? 'undefined' : accPost.toFixed(2)) + ' s although 8/9 fish were already collected for it');
});

check('CONTROL: chaining with NO pre-collected fish still resets the next level accumulator (prover preservation)', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  const L1 = g.levelById('world2-level1'), L2 = g.levelById('world2-level2');
  // Spend time in W2-L2's band collecting W2-L1 fish only (the
  // prover's shape): levelFish[W2-L2] stays 0 throughout. A fish sits
  // over every W2-L2 platform centre, so standing on a centre would
  // really collect one — the stand is the north-west corner of
  // platform 6 (-2.8, 4, -212), >3 u from every W2-L2 fish and
  // outside both checkpoint radii, where 12 s of standing collects
  // nothing (verified by probe: acc 12.07 s, fish undefined).
  place(h, L1.platforms[1].x, L1.platforms[1].top, L1.platforms[1].z);
  h.runSeconds(3, 60);
  place(h, -2.8, 4, -212);
  assert.equal(G.levelId, L2.id, 'setup: the corner stand did not adopt L2 (levelId=' + G.levelId + ')');
  G.levelFish[L1.id] = 4;
  h.runSeconds(12, 60);
  assert.ok(!G.levelFish[L2.id], 'setup: W2-L2 fish must stay 0 in the control (got ' + G.levelFish[L2.id] + ')');
  const accPre = G._levelElapsedById[L2.id] || 0;
  assert.ok(accPre >= 11.9, 'setup: control pre-chain accumulator for L2 is not ~12 s (got ' + accPre.toFixed(2) + ' s)');
  place(h, L1.platforms[1].x, L1.platforms[1].top, L1.platforms[1].z);
  G.levelFish[L1.id] = L1.fishRequired;
  place(h, L1.goal.x, L1.goal.top, L1.goal.z);
  assert.ok(G.levelsDone[L1.id], 'setup: W2-L1 did not complete');
  const accPost = G._levelElapsedById ? G._levelElapsedById[L2.id] : undefined;
  assert.ok(accPost !== undefined && accPost < 0.1,
    'REGRESSION: chaining did NOT reset the W2-L2 accumulator when no fish were pre-collected (acc went ' + accPre.toFixed(2) + ' s -> ' + (accPost === undefined ? 'undefined' : accPost.toFixed(2)) + ' s); the prover reference time (21.22 s) would inflate toward 38 s');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
