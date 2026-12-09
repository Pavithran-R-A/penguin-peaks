'use strict';
/* PP-126 (WS-REPRO125; fix wave owns the fix) — Premature world completion.
 *
 * World completion has no shared predicate requiring all mandatory
 * levels in the world. The two paths that declare a world complete:
 *   - completeLevel() (app/index.html ~2736, ~2743): completing a
 *     world's FINAL level calls onWorldComplete(level.world) /
 *     winWorld() and unlocks the next world — regardless of whether
 *     the world's earlier levels were ever completed.
 *   - winWorld() (app/index.html ~5004): grants the world win
 *     achievement, the next-world unlock and a per-world best time
 *     with no levelsDone check.
 * onWorldComplete() itself (app/index.html ~2664) unconditionally
 * unlocks worldWinAch(w). There is no function anywhere that asks
 * "are all of world w's levels complete?".
 *
 * REPRODUCTION (base ef33348, harness vm, real inline game JS):
 *   Adventure mode: pass W4-L1/L2 goals with 0 fish, complete ONLY
 *     W4-L3 -> ACH_CRYSTAL_HEART granted, unlockedWorld=5, save
 *     shows world4-level1/level2 completed=false.
 *   World mode: W4 challenge, same route -> state 'won',
 *     ACH_CRYSTAL_HEART, unlockedWorld=5, worldBest[4] recorded
 *     (0.18 s, 7 fish) for a world whose first two levels were never
 *     completed.
 *
 * EXPECTED (after the fix wave): both routes FAIL to complete the
 * world (no achievement, no unlock, no world best) until L1+L2 are
 * genuinely complete; completing all three levels then completes
 * the world (control).
 * Run: node tests/test-pp126.js
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-126 — premature world completion (one final level completes its world)');

const W4 = ['world4-level1', 'world4-level2', 'world4-level3'];
function place(h, lv) {
  const G = h.game.G;
  G.pos.set(lv.goal.x, lv.goal.top, lv.goal.z);
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / 60);
}
function loadSave(h) { return JSON.parse(h.ls.getItem('penguinPeaksSaveV1')); }
function w4Done(sd) { return W4.map((id) => id + '=' + !!((sd.levels[id] || {}).completed)).join(' '); }

check('adventure: completing only W4-L3 must not complete World 4', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  const L1 = g.levelById(W4[0]), L2 = g.levelById(W4[1]), L3 = g.levelById(W4[2]);
  place(h, L1); // 0 fish: goal warns, level stays incomplete
  place(h, L2);
  assert.deepEqual(Object.keys(G.levelsDone), [], 'traversal completed a W4 level it only passed');
  G.levelFish[L3.id] = L3.fishRequired;
  place(h, L3);
  assert.deepEqual(Object.keys(G.levelsDone), [W4[2]], 'levelsDone is not exactly W4-L3: ' + Object.keys(G.levelsDone).join(','));
  const sd = loadSave(h);
  assert.ok(!sd.ach.ACH_CRYSTAL_HEART, 'BUG REPRODUCED: ACH_CRYSTAL_HEART granted with W4 incomplete (' + w4Done(sd) + ')');
  assert.ok(sd.unlockedWorld < 5, 'BUG REPRODUCED: World 5 unlocked by an incomplete World 4 (unlockedWorld=' + sd.unlockedWorld + ')');
});

check('world mode: completing only W4-L3 must not win the W4 challenge or record a world best', () => {
  // Seed a save with World 4 unlocked, as earned by reaching it.
  const seed = loadGame();
  seed.game.startGame();
  // startGame() does not persist by itself, so there may be no save
  // yet in this seed's storage; sanitize() fills the defaults on load.
  const raw = JSON.parse(seed.ls.getItem('penguinPeaksSaveV1') || '{}');
  raw.unlockedWorld = 4;
  const h = loadGame({ save: JSON.stringify(raw) });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  assert.equal(G.state, 'playing', 'W4 challenge did not start (state=' + G.state + ')');
  const L1 = g.levelById(W4[0]), L2 = g.levelById(W4[1]), L3 = g.levelById(W4[2]);
  place(h, L1);
  place(h, L2);
  G.levelFish[L3.id] = L3.fishRequired;
  place(h, L3);
  assert.notEqual(G.state, 'won', 'BUG REPRODUCED: W4 challenge won with L1+L2 incomplete (state=won)');
  const sd = loadSave(h);
  assert.ok(!sd.ach.ACH_CRYSTAL_HEART, 'BUG REPRODUCED: ACH_CRYSTAL_HEART granted by the incomplete W4 challenge');
  assert.ok(!sd.worldBest[4], 'BUG REPRODUCED: worldBest[4] recorded for an incomplete world: ' + JSON.stringify(sd.worldBest[4]));
  assert.ok(sd.unlockedWorld < 5, 'BUG REPRODUCED: World 5 unlocked by an incomplete W4 challenge (unlockedWorld=' + sd.unlockedWorld + ')');
});

check('CONTROL: completing all three W4 levels completes the world', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  for (const id of W4) {
    const lv = g.levelById(id);
    G.levelFish[lv.id] = lv.fishRequired;
    place(h, lv);
  }
  assert.deepEqual(Object.keys(G.levelsDone).sort(), W4.slice().sort(), 'in-order W4 run did not complete all three levels');
  const sd = loadSave(h);
  assert.ok(sd.ach.ACH_CRYSTAL_HEART, 'legitimate W4 completion did not grant ACH_CRYSTAL_HEART');
  assert.ok(sd.unlockedWorld >= 5, 'legitimate W4 completion did not unlock World 5 (unlockedWorld=' + sd.unlockedWorld + ')');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
