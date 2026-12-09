'use strict';
/* PP-125 (WS-REPRO125; fix wave owns the fix) — Campaign victory bypass.
 *
 * completeLevel() (app/index.html ~2704-2741) wins the campaign the
 * moment the final level completes:
 *   if (!next) { if (G.mode==='adventure') { onWorldComplete(level.world); winGame(); } ... }
 * There is no all-mandatory-levels-completed check anywhere on that
 * path: no predicate, no levelsDone count, no save-levels scan.
 * Adventure mode permits out-of-order traversal: walking past a
 * level's goal short of its fishRequired leaves the level incomplete
 * (the goal test only warns), while the end checkpoint / band entry
 * still advances the run's authority north, and the generic goal
 * test completes whichever level the penguin stands on. So a player
 * can reach the final goal having completed nothing else.
 *
 * REPRODUCTION (base ef33348, harness vm, real inline game JS):
 *   - Traverse all 23 non-final goal islands with 0 fish, then
 *     complete ONLY world8-level3-the-summit: state 'won', wins=1,
 *     bestTime 1.93 s recorded as the campaign best, ACH_FIRST_WIN +
 *     ACH_SPEEDY + ACH_NO_DAMAGE + ACH_FULL_HEARTS + ACH_LAST_SUMMIT
 *     granted, unlockedWorld=8 — with 23/24 levels incomplete.
 *   - The bypassed victory survives a save reload (wins=1, only the
 *     final level completed=true in the persisted save).
 *   - Control: completing all 24 levels in order still wins (the
 *     future all-mandatory predicate must preserve this).
 *
 * EXPECTED (after the fix wave): the bypass checks FAIL (no win
 * with incomplete mandatory levels; no bestTime/achievements from
 * it) and the in-order control still PASSES.
 * WS-FIX5 NOTE on check 3 (save reload): the repro's original
 * `done === []` assertion demanded the reloaded save show NO
 * completed level — but the final level WAS genuinely completed in
 * this run (check 1 requires levelsDone to hold exactly it), and
 * checks 1+3 both require a persisted save to exist at all (nothing
 * persists before a win; JSON.parse(null) would throw). A save that
 * hides genuine progress is not "honest" — the mission requires the
 * reload to stay honest. The corrected assertion pins the exact
 * honest state: wins=0, no bestTime, no achievements, no unlock,
 * and exactly the genuinely-completed final level recorded. The
 * anti-bypass assertions are unchanged and unweakened.
 * Run: node tests/test-pp125.js
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-125 — campaign victory bypass (final level wins with earlier mandatory levels incomplete)');

const IDS = [];
{
  const probe = loadGame();
  probe.game.campaign.worlds.forEach((w) => w.levels.forEach((f) => IDS.push(f.replace(/\.json$/, ''))));
}
const FINAL_ID = IDS[IDS.length - 1];

function place(h, lv) {
  const G = h.game.G;
  G.pos.set(lv.goal.x, lv.goal.top, lv.goal.z);
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / 60);
}
function loadSave(h) { return JSON.parse(h.ls.getItem('penguinPeaksSaveV1')); }

check('no campaign win when the final level completes with earlier mandatory levels incomplete', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  // Walk past every non-final goal short of fish: each stays incomplete.
  for (let i = 0; i < IDS.length - 1; i++) place(h, g.levelById(IDS[i]));
  assert.equal(Object.keys(G.levelsDone).length, 0, 'traversal completed a level it should only have passed');
  assert.equal(G.state, 'playing', 'traversal ended the run early (state=' + G.state + ')');
  // Complete ONLY the final level.
  const fin = g.levelById(FINAL_ID);
  G.levelFish[fin.id] = fin.fishRequired;
  place(h, fin);
  assert.equal(Object.keys(G.levelsDone).length, 1, 'more than the final level is marked done: ' + Object.keys(G.levelsDone).join(','));
  assert.notEqual(G.state, 'won', 'BUG REPRODUCED: campaign won with 23/24 mandatory levels incomplete (state=won, wins persisted)');
  const sd = loadSave(h);
  assert.equal(sd.wins, 0, 'BUG REPRODUCED: bypassed win persisted (wins=' + sd.wins + ')');
  assert.equal(sd.bestTime, 0, 'BUG REPRODUCED: bypassed run recorded a campaign bestTime of ' + sd.bestTime + ' s');
});

check('multiple skipped goals: no world/campaign achievement may fire from one final-level completion', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  for (let i = 0; i < IDS.length - 1; i++) place(h, g.levelById(IDS[i]));
  const fin = g.levelById(FINAL_ID);
  G.levelFish[fin.id] = fin.fishRequired;
  place(h, fin);
  const sd = loadSave(h);
  assert.deepEqual(Object.keys(sd.ach), [], 'BUG REPRODUCED: achievements granted by the bypassed win: ' + Object.keys(sd.ach).join(','));
  assert.ok(sd.unlockedWorld < 8, 'BUG REPRODUCED: bypassed win unlocked all worlds (unlockedWorld=' + sd.unlockedWorld + ')');
});

check('save reload during incomplete progression must not turn the bypass into a legitimate win', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  for (let i = 0; i < IDS.length - 1; i++) place(h, g.levelById(IDS[i]));
  const fin = g.levelById(FINAL_ID);
  G.levelFish[fin.id] = fin.fishRequired;
  place(h, fin);
  // Reload the persisted save into a fresh game: the bypassed win must not be there.
  const raw = h.ls.getItem('penguinPeaksSaveV1');
  const h2 = loadGame({ save: raw });
  const sd2 = JSON.parse(h2.ls.getItem('penguinPeaksSaveV1'));
  assert.equal(sd2.wins, 0, 'BUG REPRODUCED: bypassed win survived a save reload (wins=' + sd2.wins + ')');
  const done = Object.keys(sd2.levels).filter((k) => sd2.levels[k].completed);
  /* WS-FIX5: the final level was genuinely completed (check 1), so
     the honest reloaded save records exactly it — and nothing else.
     What must not survive is the WIN, not the progress. */
  assert.deepEqual(done, [FINAL_ID], 'reloaded save does not show exactly the genuinely-completed final level: ' + done.join(','));
});

check('CONTROL: completing all 24 levels in order still wins the campaign', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  for (let i = 0; i < IDS.length; i++) {
    const lv = g.levelById(IDS[i]);
    G.levelFish[lv.id] = lv.fishRequired;
    place(h, lv);
  }
  assert.equal(G.state, 'won', 'legitimate in-order completion did not win (state=' + G.state + ')');
  assert.equal(Object.keys(G.levelsDone).length, 24, 'in-order run completed ' + Object.keys(G.levelsDone).length + '/24 levels');
  const sd = loadSave(h);
  assert.equal(sd.wins, 1, 'legitimate win did not persist (wins=' + sd.wins + ')');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
