'use strict';
/* WS-CX2 (§9) — PP-139: the results screen's "Play Again" button never
 * says WHERE it restarts. After an adventure game-over deep in the
 * campaign the button restarts the WHOLE adventure at W1-L1 (verified
 * in the harness: game over at World 5 -> resetGame(true) lands on
 * world1-level1, adventure mode) — but nothing on the screen says so,
 * and the game-over text ("You reached World 5 of 8") reads as if the
 * retry continues from World 5. In world mode the same button restarts
 * at that world's first level. The label must name the destination.
 *
 * Usage: node tests/test-cx2-playagain.js (wired into run-all.js as
 * cx2playagain). Failing-first: on the base the label is the static
 * "Play Again" on every end screen.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('CX2 Play Again destination label (PP-139)');

function completeLevelById(g, id) {
  const lv = g.levelById(id);
  g.G.levelId = id;
  g.G.levelFish[id] = lv.fish.length;
  g.G.levelStartTime = 0;
  g.G.time = 20;
  g.completeLevel();
}

check('adventure game-over deep in the campaign: label says the adventure restarts from World 1', () => {
  const h = loadGame(); const g = h.game;
  g.startGame();
  for (const id of ['world1-level1', 'world1-level2', 'world1-level3', 'world2-level1', 'world2-level2', 'world2-level3',
    'world3-level1', 'world3-level2', 'world3-level3', 'world4-level1', 'world4-level2', 'world4-level3',
    'world5-level1-first-gust', 'world5-level2-shelter-run']) completeLevelById(g, id);
  assert.strictEqual(g.G.level, 5, 'run must be in World 5 (level ' + g.G.level + ')');
  g.G.hearts = 0; g.gameOver();
  assert.strictEqual(g.G.state, 'over', 'must be game over');
  const label = h.elsById.playAgainBtn.textContent;
  assert.ok(/World 1/i.test(label), 'label must name World 1 as the restart destination, got: ' + JSON.stringify(label));
  assert.ok(/adventure/i.test(label), 'label must say it restarts the adventure, got: ' + JSON.stringify(label));
  h.elsById.playAgainBtn.click();
  assert.strictEqual(g.G.levelId, 'world1-level1', 'click must restart at W1-L1');
  assert.strictEqual(g.G.mode, 'adventure', 'click must stay in adventure mode');
});

check('world-mode game-over: label says the world restarts at its first level', () => {
  const h = loadGame(); const g = h.game;
  g.save.unlockedWorld = 8;
  g.startGameAtWorld(5);
  g.G.hearts = 0; g.gameOver();
  const label = h.elsById.playAgainBtn.textContent;
  assert.ok(/World 5/i.test(label), 'label must name World 5, got: ' + JSON.stringify(label));
  h.elsById.playAgainBtn.click();
  assert.strictEqual(g.G.levelId, 'world5-level1-first-gust', 'click must restart at World 5 level 1, got ' + g.G.levelId);
  assert.strictEqual(g.G.mode, 'world', 'click must stay in world mode');
});

check('world win: label says the world replays', () => {
  const h = loadGame(); const g = h.game;
  g.save.unlockedWorld = 8;
  g.startGameAtWorld(5);
  for (const lv of g.worldLevels(5)) completeLevelById(g, lv.id);
  assert.strictEqual(g.G.state, 'won', 'must have won World 5, state ' + g.G.state);
  const label = h.elsById.playAgainBtn.textContent;
  assert.ok(/World 5/i.test(label), 'label must name World 5, got: ' + JSON.stringify(label));
  h.elsById.playAgainBtn.click();
  assert.strictEqual(g.G.levelId, 'world5-level1-first-gust', 'click must replay World 5 from level 1');
});

check('campaign win: label says the adventure restarts from World 1', () => {
  const h = loadGame(); const g = h.game;
  g.startGame();
  for (const b of g.builtLevels) completeLevelById(g, b.level.id);
  assert.strictEqual(g.G.state, 'won', 'must have won the campaign, state ' + g.G.state);
  const label = h.elsById.playAgainBtn.textContent;
  assert.ok(/World 1/i.test(label), 'label must name World 1, got: ' + JSON.stringify(label));
  assert.ok(/adventure/i.test(label), 'label must say adventure, got: ' + JSON.stringify(label));
  h.elsById.playAgainBtn.click();
  assert.strictEqual(g.G.levelId, 'world1-level1', 'click must restart the adventure at W1-L1');
  assert.strictEqual(g.G.mode, 'adventure', 'click must stay in adventure mode');
});

check('pause screen, adventure deep in the campaign: Restart says the adventure restarts from World 1', () => {
  const h = loadGame(); const g = h.game;
  g.startGame();
  for (const id of ['world1-level1', 'world1-level2', 'world1-level3', 'world2-level1', 'world2-level2', 'world2-level3',
    'world3-level1', 'world3-level2', 'world3-level3', 'world4-level1', 'world4-level2', 'world4-level3',
    'world5-level1-first-gust', 'world5-level2-shelter-run']) completeLevelById(g, id);
  assert.strictEqual(g.G.level, 5, 'run must be in World 5');
  h.keyDown('KeyP');
  h.keyUp('KeyP');
  assert.strictEqual(g.G.state, 'paused', 'P must pause, state ' + g.G.state);
  const label = h.elsById.restartBtn2.textContent;
  assert.ok(/World 1/i.test(label), 'pause Restart must name World 1, got: ' + JSON.stringify(label));
  assert.ok(/adventure/i.test(label), 'pause Restart must say adventure, got: ' + JSON.stringify(label));
  h.elsById.restartBtn2.click();
  assert.strictEqual(g.G.levelId, 'world1-level1', 'click must restart the adventure at W1-L1');
});

check('pause screen, world mode: Restart says the world restarts at its first level', () => {
  const h = loadGame(); const g = h.game;
  g.save.unlockedWorld = 8;
  g.startGameAtWorld(5);
  h.keyDown('KeyP');
  h.keyUp('KeyP');
  assert.strictEqual(g.G.state, 'paused', 'P must pause');
  const label = h.elsById.restartBtn2.textContent;
  assert.ok(/World 5/i.test(label), 'pause Restart must name World 5, got: ' + JSON.stringify(label));
  h.elsById.restartBtn2.click();
  assert.strictEqual(g.G.levelId, 'world5-level1-first-gust', 'click must restart at World 5 level 1, got ' + g.G.levelId);
});

console.log(failures ? failures + ' CHECK(S) FAILED' : 'CX2 Play Again label: ALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
