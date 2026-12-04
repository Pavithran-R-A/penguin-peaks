'use strict';
/* PP-24 — misleading collectible presentation.
 * The world-mode objective line was already fixed by PP-11 (it reads
 * /8 in a world run), but the HUD progress bar was never clamped:
 * collecting all 24 fish in adventure mode drives #fishBar to 120%
 * against a 20-fish objective — a bar that overflows its track while
 * the "required" wording says 20.
 * Repair: clamp the objective bar to 100%; every surface (HUD,
 * objective line, toast, pause, win, collection) names the correct
 * target for the current mode.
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

check('HUD fish bar never exceeds 100% (24 fish against a 20 target)', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.G.fish = 23; // one short of the full collection
  const f = h.game.fishes[0]; // fish at (0,1.0,-9.5)
  collectFish(h, f, 0, 1.0, -9.5); // 24th fish: 24/20 = 120% unclamped
  assert.equal(h.game.G.fish, 24, 'setup failed: fish count is ' + h.game.G.fish);
  const w = parseFloat(h.elsById.fishBar.style.width);
  assert.ok(w <= 100, 'fish bar overflowed: ' + h.elsById.fishBar.style.width);
  assert.ok(w >= 99, 'fish bar did not fill on 24/20: ' + h.elsById.fishBar.style.width);
  assert.equal(h.elsById.fishTarget.textContent, ' / 20 required', 'HUD target wording wrong: "' + h.elsById.fishTarget.textContent + '"');
});

check('adventure surfaces name the 20-fish objective; collection stays /24', () => {
  const h = loadGame();
  h.game.startGame();
  const f = h.game.fishes[0];
  collectFish(h, f, 0, 1.0, -9.5);
  assert.ok(/1 \/ 20 required/.test(h.elsById.toast.textContent), 'toast did not name the 20 target: "' + h.elsById.toast.textContent + '"');
  assert.ok(/1\/20/.test(h.elsById.objective.textContent), 'objective line wrong: "' + h.elsById.objective.textContent + '"');
  h.keyDown('KeyP');
  assert.equal(h.elsById.pauseFish.textContent, '1 / 20 required', 'pause fish text wrong: "' + h.elsById.pauseFish.textContent + '"');
  assert.ok(/1\/24/.test(h.elsById.pauseColl.textContent), 'pause collection text wrong: "' + h.elsById.pauseColl.textContent + '"');
});

check('world-mode surfaces name the 8-fish objective (no 0/20)', () => {
  const h = loadGame({ save: JSON.stringify({ unlockedWorld: 3 }) });
  h.game.startGameAtWorld(3);
  const f = h.game.fishes[16]; // a World 3 fish
  collectFish(h, f, f.mesh.position.x, f.mesh.position.y, f.mesh.position.z);
  assert.equal(h.elsById.fishTarget.textContent, ' / 8 in this world', 'HUD target wrong in world mode: "' + h.elsById.fishTarget.textContent + '"');
  assert.ok(/\/8/.test(h.elsById.objective.textContent) && !/20/.test(h.elsById.objective.textContent),
    'objective line mentions 20 in world mode: "' + h.elsById.objective.textContent + '"');
  assert.ok(/1 \/ 8 in this world/.test(h.elsById.toast.textContent), 'toast wrong in world mode: "' + h.elsById.toast.textContent + '"');
  h.keyDown('KeyP');
  assert.equal(h.elsById.pauseFish.textContent, '1 / 8 in this world', 'pause fish text wrong in world mode: "' + h.elsById.pauseFish.textContent + '"');
});

check('win screen names the correct target and the collection bar stays <= 100%', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.G.fish = 24;
  h.game.save.bestZone = [8, 8, 8];
  h.game.winGame();
  assert.equal(h.elsById.winFish.textContent, '24 / 20 required', 'win fish text wrong: "' + h.elsById.winFish.textContent + '"');
  assert.equal(h.elsById.winCollText.textContent, '24/24 · 100%', 'win collection text wrong: "' + h.elsById.winCollText.textContent + '"');
  const w = parseFloat(h.elsById.winCollBar.style.width);
  assert.ok(w <= 100, 'win collection bar overflowed: ' + h.elsById.winCollBar.style.width);
});

if (failures) { console.log(`PP-24: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-24: ALL PASS');
