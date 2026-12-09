'use strict';
/* PP-149 (High) — Misleading interrupted-run medals (WS-NEW6).
 *
 * The results screen (winGame, app/index.html medalLines('campaign'))
 * awarded time-medal messaging independently of competitive
 * eligibility: an interrupted run (G.runInvalid, set by the PP-129
 * stall/exception paths) showed "🥇 Gold time" AND a disclaimer that
 * its time was not recorded as a best — in the same screen
 * (reproduced 2026-12-08 on base c73396a via the harness: invalid
 * run at 100 s showed "🥇 Gold time: 13:21.0" next to the
 * interrupted-run note).
 *
 * FIX: ONE authoritative eligibility policy — competitiveEligible()
 * (=== !G.runInvalid) — shared by competitive records
 * (recordLevelRun `valid`, winGame/winWorld record guards, Speedy),
 * time medals (medalLines, both scopes) and results messaging
 * (winGame, completeLevel toasts). A noncompetitive run still earns
 * legitimate completion and collection progress (levelsDone, wins,
 * ACH_FIRST_WIN, fish lines) but shows NO time medal and records no
 * competitive time. The existing PP-127/PP-129 machinery is reused,
 * not replaced: runInvalid remains the single invalidation signal.
 * Run: node tests/test-pp149.js
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function freshSave(extra) {
  const base = { schemaVersion: 3, bestZone: [8, 0, 0], lifetimeFish: 0, wins: 0, bestTime: 0,
    ach: {}, unlockedWorld: 8, worldBest: {}, levels: {} };
  return JSON.stringify(Object.assign(base, extra || {}));
}

console.log('PP-149 — one competitive-eligibility policy for records, medals, achievements, results');

check('an interrupted run shows NO time medal and records NO competitive time', () => {
  const h = loadGame({ save: freshSave() });
  const g = h.game, G = g.G;
  g.startGame();
  G.time = 100; G.fish = 207; G.runInvalid = true; // long stall lost game time
  g.winGame();
  const html = h.document.getElementById('winMedals').innerHTML;
  assert.ok(!/Gold time/.test(html) && !/Silver time/.test(html),
    'interrupted run still shows a time medal: ' + html);
  assert.ok(/no time medal was awarded/.test(html), 'interrupted run names no reason: ' + html);
  assert.ok(!/🥇 Gold time|🥈 Silver time/.test(html), 'medal emoji shown for an invalid run: ' + html);
  assert.equal(g.save.bestTime, 0, 'interrupted run recorded a competitive bestTime');
  assert.equal(g.save.ach.ACH_SPEEDY, undefined, 'interrupted run unlocked the Speedy achievement');
  assert.equal(g.save.wins, 1, 'the win itself must still count (completion is legitimate)');
  assert.equal(g.save.ach.ACH_FIRST_WIN, true, 'the first-win achievement must still unlock (completion, not a time record)');
});

check('a valid fast run DOES earn its gold time medal and best', () => {
  const h = loadGame({ save: freshSave() });
  const g = h.game, G = g.G;
  g.startGame();
  G.time = 100; G.fish = 207; G.runInvalid = false;
  g.winGame();
  const html = h.document.getElementById('winMedals').innerHTML;
  assert.ok(/🥇 Gold time/.test(html), 'valid run shows no gold time medal: ' + html);
  assert.equal(g.save.bestTime, 100, 'valid run did not record its bestTime');
  assert.equal(g.save.ach.ACH_SPEEDY, true, 'valid fast run did not unlock Speedy');
});

check('the legacy medalLines() scope follows the same policy', () => {
  const h = loadGame();
  h.game.G.time = 100; h.game.G.fish = 24; h.game.G.runInvalid = true;
  const lines = h.game.medalLines().join(' | ');
  assert.ok(!/Gold time/.test(lines) && !/Silver time/.test(lines), 'legacy lines award a time medal to an invalid run: ' + lines);
  assert.ok(/no time medal was awarded/.test(lines), 'legacy lines name no reason: ' + lines);
  h.game.G.runInvalid = false;
  assert.ok(/🥇 Gold time/.test(h.game.medalLines().join(' | ')), 'valid run lost its legacy gold time medal');
});

check('competitiveEligible() is the single policy: it IS !runInvalid, and records use it', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  assert.equal(g.competitiveEligible(), true, 'a fresh run must be competitive');
  G.runInvalid = true;
  assert.equal(g.competitiveEligible(), false, 'an invalid run must not be competitive');
  G.runInvalid = false;
  assert.equal(g.competitiveEligible(), true, 'clearing the flag must restore eligibility');
});

check('an interrupted level completion records completion + collection but no medal claim', () => {
  const h = loadGame({ save: freshSave() });
  const g = h.game, G = g.G;
  g.startGame();
  // Complete W1-L1 as an interrupted run: stand on its goal with all fish.
  const level = g.levelById('world1-level1');
  G.levelId = 'world1-level1';
  G.levelFish = { 'world1-level1': 8 };
  G.runInvalid = true;
  G.time = 5; G.levelStartTime = 0;
  g.completeLevel();
  assert.equal(G.levelsDone['world1-level1'], true, 'the level completion itself must count');
  const rec = g.save.levels['world1-level1'];
  assert.ok(rec, 'no per-level record was written');
  assert.equal(rec.completed, true, 'completion flag lost');
  assert.equal(rec.bestTime, 0, 'interrupted run recorded a competitive bestTime for the level');
  assert.equal(g.save.bestRuns['world1-level1'], undefined, 'interrupted run wrote a competitive bestRun');
  /* WS-FIX9 (PP-159, REAUDIT-A F-01): the chaining toast is results
     messaging too — on the base it still awards the medal ("GOLD medal")
     on this, the most common completion path (every intermediate level).
     The toast must name no medal and must name the practice-run reason. */
  const toastText = h.document.getElementById('toast').textContent;
  /* No medal AWARD claim: "GOLD medal" / "medal —" must be absent. The
     practice-run reason itself contains the words "no medal" — that is
     the disclosure, not an award, so the check targets the award
     phrasing, not the bare word. */
  assert.ok(!/GOLD medal|SILVER medal|BRONZE medal/i.test(toastText), 'interrupted chaining completion still toasts a medal award: ' + toastText);
  assert.ok(!/medal —/.test(toastText), 'interrupted chaining completion still toasts a medal award: ' + toastText);
  assert.ok(/practice run, no medal/.test(toastText), 'interrupted chaining toast names no practice-run reason: ' + toastText);
});

check('a valid chaining completion DOES toast its medal (PP-159 control)', () => {
  const h = loadGame({ save: freshSave() });
  const g = h.game, G = g.G;
  g.startGame();
  const level = g.levelById('world1-level1');
  G.levelId = 'world1-level1';
  G.levelFish = { 'world1-level1': 8 };
  G.runInvalid = false;
  G.time = 5; G.levelStartTime = 0;
  g.completeLevel();
  assert.equal(g.save.levels['world1-level1'].medal, 'gold', 'valid run did not record its gold medal');
  const toastText = h.document.getElementById('toast').textContent;
  assert.ok(/GOLD medal/.test(toastText), 'valid chaining completion lost its medal toast: ' + toastText);
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-149 CHECKS PASSED');
