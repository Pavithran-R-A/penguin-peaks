'use strict';
/* PP-24 — misleading collectible presentation.
 * The world-mode objective line was already fixed by PP-11 (it reads
 * /8 in a world run), but the HUD progress bar was never clamped:
 * collecting all 24 fish in adventure mode drove #fishBar to 120%
 * against a 20-fish objective — a bar that overflows its track while
 * the "required" wording said 20.
 * PP-47/PP-53/PP-54 (generic runtime): the objective is now per
 * level — adventure mode names the current level's fishRequired
 * (8 for World 1 Level 1) — and the collection is the campaign total
 * (207 fish over 8 worlds), never capped at 24. Repair: clamp the
 * objective bar to 100%; every surface (HUD, objective line, toast,
 * pause, win, collection) names the correct target for the current
 * mode and level.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-24 misleading collectible presentation');

function collectFish(h, fish, x, y, z) {
  h.game.G.pos.set(x, y, z);
  h.runFrames(3, 1 / 60);
  assert.ok(fish.taken, 'setup failed: fish was not collected');
}

check('HUD fish bar never exceeds 100% (8th fish of World 1 Level 1)', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.G.levelFish['world1-level1'] = 7; // one short of the level target
  const f = h.game.fishes[0]; // fish at (0,1.0,-9.5)
  collectFish(h, f, 0, 1.0, -9.5); // 8th fish of the level: 8/8 = 100%
  assert.equal(h.game.G.levelFish['world1-level1'], 8, 'setup failed: level fish count is ' + h.game.G.levelFish['world1-level1']);
  const w = parseFloat(h.elsById.fishBar.style.width);
  assert.ok(w <= 100, 'fish bar overflowed: ' + h.elsById.fishBar.style.width);
  assert.ok(w >= 99, 'fish bar did not fill on 8/8: ' + h.elsById.fishBar.style.width);
  assert.equal(h.elsById.fishTarget.textContent, ' / 8 required', 'HUD target wording wrong: "' + h.elsById.fishTarget.textContent + '"');
});

check('adventure surfaces name the level objective; collection stays /207', () => {
  const h = loadGame();
  h.game.startGame();
  const f = h.game.fishes[0];
  collectFish(h, f, 0, 1.0, -9.5);
  assert.ok(/1 \/ 8 required/.test(h.elsById.toast.textContent), 'toast did not name the 8 target: "' + h.elsById.toast.textContent + '"');
  assert.ok(/1\/8/.test(h.elsById.objective.textContent), 'objective line wrong: "' + h.elsById.objective.textContent + '"');
  h.keyDown('KeyP');
  assert.equal(h.elsById.pauseFish.textContent, '1 / 8 required', 'pause fish text wrong: "' + h.elsById.pauseFish.textContent + '"');
  assert.ok(/1\/207/.test(h.elsById.pauseColl.textContent), 'pause collection text wrong: "' + h.elsById.pauseColl.textContent + '"');
});

check('world-mode surfaces name the 8-fish objective (no 0/20)', () => {
  const h = loadGame({ save: JSON.stringify({ unlockedWorld: 3 }) });
  h.game.startGameAtWorld(3);
  /* WS-CAMP123: find a World 3 fish by level, not by index — the annex
     added 18 fish before it in build order. */
  const f = h.game.fishes.find((x) => x.levelId === 'world3-level1');
  collectFish(h, f, f.mesh.position.x, f.mesh.position.y, f.mesh.position.z);
  assert.equal(h.elsById.fishTarget.textContent, ' / 8 in this level', 'HUD target wrong in world mode: "' + h.elsById.fishTarget.textContent + '"');
  assert.ok(/\/8/.test(h.elsById.objective.textContent) && !/20/.test(h.elsById.objective.textContent),
    'objective line mentions 20 in world mode: "' + h.elsById.objective.textContent + '"');
  assert.ok(/1 \/ 8 in this world/.test(h.elsById.toast.textContent), 'toast wrong in world mode: "' + h.elsById.toast.textContent + '"');
  h.keyDown('KeyP');
  assert.equal(h.elsById.pauseFish.textContent, '1 / 8 in this world', 'pause fish text wrong in world mode: "' + h.elsById.pauseFish.textContent + '"');
});

check('win screen names the correct target and the collection bar stays <= 100%', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.G.levelFish['world1-level1'] = 8;
  h.game.save.bestZone = [8, 8, 8];
  h.game.winGame();
  assert.equal(h.elsById.winFish.textContent, '8 / 8 required', 'win fish text wrong: "' + h.elsById.winFish.textContent + '"');
  assert.equal(h.elsById.winCollText.textContent, '24/207 · 12%', 'win collection text wrong: "' + h.elsById.winCollText.textContent + '"');
  const w = parseFloat(h.elsById.winCollBar.style.width);
  assert.ok(w <= 100, 'win collection bar overflowed: ' + h.elsById.winCollBar.style.width);
});

if (failures) { console.log(`PP-24: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-24: ALL PASS');
