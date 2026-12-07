'use strict';
/* M2f — progression & UI (PDF §05).
 * Achievement toasts queue instead of overwriting each other; level
 * select (worlds unlock by reaching checkpoints, persisted); the
 * objective line names the current world, next goal and fish count;
 * compact card CSS for short viewports (640x400). Layout pixels are
 * verified live in headless Chrome (see AUDIT_M2.md), not here.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('M2f progression & UI');

check('achievement toasts queue: three rapid unlocks show in order, none lost', () => {
  const h = loadGame();
  h.game.unlockAch('ACH_FIRST_CATCH');
  assert.equal(h.game.achShowing, true, 'first toast did not show');
  assert.equal(h.elsById.achToast.textContent.indexOf('First Catch') >= 0, true, 'first toast has the wrong achievement');
  h.game.unlockAch('ACH_FISH_50');
  h.game.unlockAch('ACH_DOUBLE_JUMP');
  assert.equal(h.game.achQueueLen, 2, `queued toasts lost (queue ${h.game.achQueueLen}, expected 2)`);
  assert.ok(h.elsById.achToast.textContent.indexOf('First Catch') >= 0,
    'second unlock overwrote the showing toast');
});

/* World 1 fish spots, from the level data (x, y, z) — same pattern as
   test-pp11.js (collectSpots teleports just under each fish). */
const ZONE1 = [[0, 1.0, -9.5], [-3.5, 1.6, -17], [3.5, 2.1, -24], [-2, 2.2, -31],
  [2.5, 2.2, -34], [-5, 1.0, 4], [5, 1.0, 0], [0, 1.0, -4]];
/* WS-REZ: fish spots and goals for the expansion levels come from the
   level JSONs (never hardcoded z) — the re-z moved every absolute z. */
function levelJson(id) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', id + '.json'), 'utf8'));
}
function fishSpots(id) {
  return levelJson(id).fish.map((f) => [f.x, f.y, f.z]);
}
function collectSpots(h, spots) {
  h.game.G.invuln = 999; // keep stray crabs out of this progression test
  for (const s of spots) {
    h.game.G.pos.set(s[0], s[1] - 0.9, s[2]);
    h.runFrames(2, 1 / 60);
  }
}

check('checkpoint 1 alone does NOT unlock World 2 (PP-97); completing World 1 does, and it persists', () => {
  const h = loadGame();
  assert.equal(h.game.save.unlockedWorld, 1, 'fresh save should start at World 1');
  h.game.startGame();
  h.game.G.pos.set(0, 1.2, -31);
  h.runFrames(5, 1 / 60);
  assert.ok(h.game.checkpoints[0].active, 'checkpoint 1 did not activate');
  /* PP-97: reaching the checkpoint with 0 fish is not completing the
     level — the world must stay locked until the goal is actually
     completed (the old assertion here, unlockedWorld===2 on mere
     activation, encoded the defect PP-97 removes). */
  assert.equal(h.game.save.unlockedWorld, 1, 'PP-97: World 2 unlocked by merely reaching checkpoint 1 with 0 fish');
  collectSpots(h, ZONE1);
  assert.equal(h.game.G.levelFish['world1-level1'], 8, 'World 1 fish collected: ' + h.game.G.levelFish['world1-level1']);
  h.game.G.pos.set(3.8, 1.2, -29); // World 1 goal, on the Checkpoint 1 island
  h.runFrames(5, 1 / 60);
  assert.ok(h.game.G.levelsDone['world1-level1'], 'World 1 did not complete on its goal with all 8 fish');
  /* WS-CAMP123: completing W1-L1 alone no longer unlocks World 2 —
     World 1 is 3 levels now; the unlock comes from finishing W1-L3. */
  assert.equal(h.game.save.unlockedWorld, 1, 'World 2 unlocked by completing only W1-L1');
  const W1L2 = fishSpots('world1-level2');
  const W1L3 = fishSpots('world1-level3');
  collectSpots(h, W1L2);
  const g2 = levelJson('world1-level2').goal;
  h.game.G.pos.set(g2.x, g2.top, g2.z); // W1-L2 goal
  h.runFrames(5, 1 / 60);
  assert.ok(h.game.G.levelsDone['world1-level2'], 'W1-L2 did not complete on its goal with all 9 fish');
  collectSpots(h, W1L3);
  const g3 = levelJson('world1-level3').goal;
  h.game.G.pos.set(g3.x, g3.top, g3.z); // W1-L3 goal
  h.runFrames(5, 1 / 60);
  assert.ok(h.game.G.levelsDone['world1-level3'], 'W1-L3 did not complete on its goal with all 9 fish');
  assert.equal(h.game.save.unlockedWorld, 2, 'World 2 was not unlocked by completing World 1');
  const h2 = loadGame({ save: h.ls.getItem('penguinPeaksSaveV1') });
  assert.equal(h2.game.save.unlockedWorld, 2, 'unlockedWorld did not persist');
  const sel = h2.elsById.levelSelect.innerHTML;
  assert.ok(sel.indexOf('lvlBtn2') >= 0, 'level select has no World 2 button');
  assert.ok(sel.indexOf('lvlBtn3') >= 0, 'level select has no World 3 button');
  assert.ok(sel.indexOf('🔒 World 3') >= 0, 'locked World 3 is not shown locked');
});

check('level select: World 2 starts at checkpoint 1 with double jump; World 3 with dash', () => {
  const h = loadGame();
  h.game.save.unlockedWorld = 3;
  h.game.persist();
  h.game.startGameAtWorld(2);
  assert.equal(h.game.G.state, 'playing', 'World 2 select did not start the game');
  assert.equal(h.game.G.level, 2, 'level is not 2 after World 2 select');
  assert.ok(h.game.G.hasDoubleJump, 'double jump not taught on World 2 start');
  /* WS-REZ (PP-101): the W2/W3 spawns moved onto the live entry pads
     (W1-L3 / W2-L3 goal islands) — assert the full spawn triple from
     the level data, not a hardcoded z. */
  const s2 = levelJson('world2-level1').spawn;
  assert.ok(Math.abs(h.game.G.pos.x - s2.x) < 0.01 && Math.abs(h.game.G.pos.y - s2.y) < 0.01 && Math.abs(h.game.G.pos.z - s2.z) < 0.01,
    `World 2 spawn wrong (got ${h.game.G.pos.x},${h.game.G.pos.y},${h.game.G.pos.z}, want ${s2.x},${s2.y},${s2.z})`);
  const h2 = loadGame();
  h2.game.save.unlockedWorld = 3;
  h2.game.startGameAtWorld(3);
  assert.equal(h2.game.G.level, 3, 'level is not 3 after World 3 select');
  assert.ok(h2.game.G.hasDash, 'dash not taught on World 3 start');
  const s3 = levelJson('world3-level1').spawn;
  assert.ok(Math.abs(h2.game.G.pos.x - s3.x) < 0.01 && Math.abs(h2.game.G.pos.y - s3.y) < 0.01 && Math.abs(h2.game.G.pos.z - s3.z) < 0.01,
    `World 3 spawn wrong (got ${h2.game.G.pos.x},${h2.game.G.pos.y},${h2.game.G.pos.z}, want ${s3.x},${s3.y},${s3.z})`);
  const h3 = loadGame();
  h3.game.startGameAtWorld(2);
  assert.equal(h3.game.G.state, 'start', 'locked World 2 started the game on a fresh save');
});

check('objective line names the world, next goal and fish count', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(3, 1 / 60);
  const obj = h.elsById.objective.textContent;
  assert.ok(obj.indexOf('World 1') >= 0, `objective lacks the world (got "${obj}")`);
  assert.ok(obj.indexOf('Checkpoint 1') >= 0, `objective lacks the next goal (got "${obj}")`);
  assert.ok(obj.indexOf('0/8') >= 0, `objective lacks the fish count (got "${obj}")`);
});

check('compact small-viewport CSS is present in the game source', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  assert.ok(src.indexOf('@media (max-height:520px)') >= 0, 'no short-viewport media query');
  assert.ok(src.indexOf('@media (max-width:640px)') >= 0, 'no narrow-viewport objective rule');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL M2f CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
