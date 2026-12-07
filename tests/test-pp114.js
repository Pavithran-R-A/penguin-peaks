'use strict';
/* PP-114 (WS-AUDIT2, Low — narrowed) — Collection persistence: the
 * collection UI presents unfinished-run fish as permanent progress.
 * The persistence rule itself is defined and works (controls below):
 *  - lifetimeFish / bestZone / achievements persist IMMEDIATELY per
 *    fish collected (the fish block persists on every pickup), so an
 *    abandoned run keeps its lifetime count;
 *  - per-level records (bestFish/medal/secretsFound/bestTime) update
 *    only via recordLevelRun() on level completion, for valid runs
 *    only (PP-50: they are competitive records, not discoveries).
 * What is CONFIRMED (failing checks below): the collection screen
 * merges the CURRENT RUN's fish into the displayed totals
 * (renderPanels/worldBestFish use Math.max(saved bestFish,
 * G.levelFish)), and the panel labels the total as saved collection
 * ("Best per world is saved on this device"). For Worlds 4+ there is
 * no legacy bestZone cover, so the misstatement is directly visible:
 * collect 3 fish in a World 4 run and the panel reads "Total: Fish
 * 3/207"; abandon the run and it reads "Fish 0/207" — the same fish
 * the UI just presented as collection progress have vanished from
 * the collection total, although lifetimeFish still says 3. Worlds
 * 1-3 are masked by the bestZone legacy max, so the gap is W4+.
 * The "loss of legitimate progress" half of the suspicion is
 * DISPROVEN: nothing re-collectible is lost (the fish are still in
 * the level, lifetimeFish keeps the count, and per-level bests are
 * competitive records by design, not discoveries).
 * Run: node tests/test-pp114.js — EXPECTED: PASS on fixed source (WS-FIX2).
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function totalLine(h) {
  h.game.openPanel('collectionScreen');
  const m = /Total:.*?Fish (\d+)\/(\d+)/.exec(h.elsById.collBody.innerHTML);
  h.game.closePanels();
  return m ? m[0] : null;
}
function collectFish(h, levelPrefix, n) {
  const g = h.game;
  const fishes = g.fishes.filter((f) => f.levelId && f.levelId.indexOf(levelPrefix) === 0);
  let collected = 0;
  for (const f of fishes.slice(0, n)) {
    g.G.pos.set(f.mesh.position.x, f.mesh.position.y, f.mesh.position.z);
    h.runFrames(3, 1 / 60);
    collected = g.G.fish;
  }
  return collected;
}

console.log('PP-114 — collection persistence');

check('an abandoned run\'s fish stay in the collection total the UI shows', () => {
  const h = loadGame();
  const g = h.game;
  g.save.unlockedWorld = 8;
  g.startGameAtWorld(4);
  assert.equal(g.G.state, 'playing', 'setup failed: World 4 did not start');
  assert.equal(collectFish(h, 'world4-', 3), 3, 'setup failed: did not collect 3 fish');
  const during = g.totalBest();
  assert.equal(during, 3, 'setup failed: totalBest during the run was ' + during);
  g.returnToTitle(); // abandon the unfinished run
  assert.equal(g.totalBest(), during,
    'collection total dropped from ' + during + ' to ' + g.totalBest() + ' after abandoning the run (the UI showed those fish as collection progress)');
});

check('the collection panel does not show a total that vanishes when the run is abandoned', () => {
  const h = loadGame();
  const g = h.game;
  g.save.unlockedWorld = 8;
  g.startGameAtWorld(4);
  collectFish(h, 'world4-', 3);
  const duringLine = totalLine(h);
  assert.ok(/Fish 3\/207/.test(duringLine || ''), 'setup failed: panel did not show 3/207 during the run (' + duringLine + ')');
  g.returnToTitle();
  const afterLine = totalLine(h);
  assert.ok(/Fish 3\/207/.test(afterLine || ''),
    'panel showed "' + duringLine + '" during the run but "' + afterLine + '" after abandoning it');
});

check('CONTROL: lifetimeFish (the permanent counter) survives the abandoned run', () => {
  const h = loadGame();
  const g = h.game;
  g.save.unlockedWorld = 8;
  g.startGameAtWorld(4);
  collectFish(h, 'world4-', 3);
  g.returnToTitle();
  assert.equal(g.save.lifetimeFish, 3, 'lifetimeFish was ' + g.save.lifetimeFish + ' after abandoning (expected 3)');
  const stored = JSON.parse(h.ls.getItem('penguinPeaksSaveV1'));
  assert.equal(stored.lifetimeFish, 3, 'persisted lifetimeFish was ' + stored.lifetimeFish + ' (expected 3)');
});

check('CONTROL: Worlds 1-3 totals are held by the bestZone legacy cover (the gap is W4+)', () => {
  const h = loadGame();
  const g = h.game;
  g.startGameAtWorld(1);
  assert.equal(collectFish(h, 'world1-', 2), 2, 'setup failed: did not collect 2 fish');
  assert.equal(g.totalBest(), 2, 'setup failed: W1 totalBest during the run was ' + g.totalBest());
  g.returnToTitle();
  assert.equal(g.totalBest(), 2, 'W1 totalBest dropped to ' + g.totalBest() + ' after abandoning (bestZone cover did not hold it)');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
