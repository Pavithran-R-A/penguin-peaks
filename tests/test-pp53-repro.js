'use strict';
/* WS-PPREPRO — PP-53 (brief PP-49): adventure victory still terminates
 * at World 3.
 * REPRO ONLY. Standalone, NOT wired into tests/run-all.js.
 * Run: node tests/test-pp53-repro.js   (expect FAILs on d310b59)
 *
 * Evidence: app/index.html:3626-3631 (step, goal — adventure only):
 *   if(G.mode==='adventure' && near flagPos (0,5.2,-117) && G.fish>=20) winGame();
 * The flag IS the World 3 goal (LEVELS[2].goal / flagPos, :1327). An
 * adventure run can therefore win with 20/24 adventure fish having
 * never entered Worlds 4/5 (which live north of the flag, z -120..-462,
 * and are world-select challenges only). winGame() (:3132) increments
 * wins and ends the campaign; nothing in the adventure path requires,
 * chains to, or even mentions W4/W5 completion. The 24-level campaign
 * (brief §"Mandatory execution order" 10) does not exist as an
 * adventure progression: worlds 6-8 have no levels at all.
 * Fix acceptance: adventure victory requires the complete intended
 * campaign (or the campaign scope is formally revised and the win
 * screen/copy says so); until then the win must not present itself as
 * completing the full game.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

const FPS = 60;
let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function freshSave() {
  return JSON.stringify({
    bestZone: [0, 0, 0], lifetimeFish: 0, wins: 0, bestTime: 0, ach: {},
    unlockedWorld: 5, schemaVersion: 3, worldBest: { 1: null, 2: null, 3: null },
    levels: {}, cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}

console.log('PP-53 (brief PP-49) repro — adventure victory terminates at World 3');

check('reaching the W3 flag with 20 fish in adventure mode must NOT end the campaign while W4/W5 are unplayed', () => {
  const h = loadGame({ save: freshSave() });
  const g = h.game, G = g.G;
  g.startGame();
  assert.strictEqual(G.mode, 'adventure');
  G.fish = 20; // 20/24 adventure fish, zero W4/W5 fish, zero W4/W5 levels done
  assert.strictEqual(Object.keys(G.levelFish).length, 0, 'W4/W5 level fish already collected: ' + JSON.stringify(G.levelFish));
  G.pos.set(g.flagPos.x, g.flagPos.y, g.flagPos.z);
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / FPS);
  assert.notStrictEqual(G.state, 'won',
    'adventure run WON at the World 3 flag (state=' + G.state + ', wins=' + g.save.wins + ') with Worlds 4/5 never entered');
});

check('control: the win above really is the World 3 flag (flagPos z=-117, Worlds 4/5 lie north of it)', () => {
  const h = loadGame({ save: freshSave() });
  const g = h.game;
  assert.deepStrictEqual({ x: g.flagPos.x, y: g.flagPos.y, z: g.flagPos.z }, { x: 0, y: 5.2, z: -117 });
  const w4 = g.fishes.filter((f) => (f.levelId || '').indexOf('world4-') === 0);
  const w5 = g.fishes.filter((f) => (f.levelId || '').indexOf('world5-') === 0);
  assert.ok(w4.every((f) => f.mesh.position.z < -117), 'W4 fish are north of the flag');
  assert.ok(w5.every((f) => f.mesh.position.z < -117), 'W5 fish are north of the flag');
  assert.strictEqual(w4.length + w5.length, 51, '51 fish sit beyond the adventure win point');
});

console.log(failures ? ('PP-53 REPRODUCED: ' + failures + ' check(s) failing — defect present') : 'PP-53 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
