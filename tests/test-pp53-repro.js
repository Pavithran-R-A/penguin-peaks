'use strict';
/* WS-PPREPRO — PP-53 (brief PP-49): adventure victory still terminates
 * at World 3.
 * REPRO ONLY. Standalone, NOT wired into tests/run-all.js.
 * Run: node tests/test-pp53-repro.js   (expect FAILs on d310b59)
 *
 * Evidence (original, base d310b59): app/index.html step, goal —
 * adventure only: if(G.mode==='adventure' && near flagPos
 * (0,5.2,-117) && G.fish>=20) winGame(); the flag WAS the World 3
 * goal. An adventure run could therefore win with 20/24 adventure
 * fish having never entered Worlds 4/5. Fix acceptance: adventure
 * victory requires the complete intended campaign; the win must not
 * present itself as completing the full game.
 *
 * CURRENT STATE (REVAL2, WS-FIX6): the campaign is 24 levels / 8
 * worlds / 207 fish and the adventure win requires the complete
 * campaign — the World 3 flag is a mid-campaign checkpoint, not the
 * end. The W3-L1 goal is re-zed to (0, 5.2, -314) in the manifest
 * order; the old hardcoded z=-117 in this test is stale. Both
 * checks below now derive the flag position from level data
 * (src/levels/world3-level1.json) and the W4/W5 fish count from
 * the level files, instead of hardcoding them.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadGame } = require('./harness');

const repo = path.join(__dirname, '..');
/* REVAL2 (WS-FIX6): the World 3 flag position comes from level data,
   not from a hardcoded z. W3-L1's goal is (0, 5.2, -314) after the
   WS-REZ re-z; the old -117 is stale. */
const w3l1 = JSON.parse(fs.readFileSync(path.join(repo, 'src', 'levels', 'world3-level1.json'), 'utf8'));
const W3_FLAG = { x: w3l1.goal.x, y: w3l1.goal.top, z: w3l1.goal.z };
/* W4/W5 fish count, also derived from level data (25 + 26 = 51). */
const W45_FISH = ['world4-level1', 'world4-level2', 'world4-level3',
  'world5-level1-first-gust', 'world5-level2-shelter-run', 'world5-level3-whiteout-pass']
  .reduce((n, id) => n + JSON.parse(fs.readFileSync(path.join(repo, 'src', 'levels', id + '.json'), 'utf8')).fish.length, 0);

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

check('reaching the W3 flag with 20 fish must NOT end the campaign while W4/W5 are unplayed', () => {
  const h = loadGame({ save: freshSave() });
  const g = h.game, G = g.G;
  /* Start the World 3 challenge: its first level's flag is the
     W3-L1 goal derived from level data above. */
  g.startGameAtWorld(3);
  assert.strictEqual(G.mode, 'world');
  G.fish = 20; // 20 fish, zero W4/W5 fish, zero W4/W5 levels done
  assert.strictEqual(Object.keys(G.levelFish).length, 0, 'W4/W5 level fish already collected: ' + JSON.stringify(G.levelFish));
  G.pos.set(g.flagPos.x, g.flagPos.y, g.flagPos.z);
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / FPS);
  assert.notStrictEqual(G.state, 'won',
    'run WON at the World 3 flag (state=' + G.state + ', wins=' + g.save.wins + ') with Worlds 4/5 never entered');
  assert.strictEqual(g.save.wins, 0, 'wins incremented at the World 3 flag');
});

check('control: the win above really is the World 3 flag (flagPos from level data; Worlds 4/5 lie north of it)', () => {
  const h = loadGame({ save: freshSave() });
  const g = h.game;
  g.startGameAtWorld(3);
  assert.deepStrictEqual({ x: g.flagPos.x, y: g.flagPos.y, z: g.flagPos.z }, W3_FLAG);
  const w4 = g.fishes.filter((f) => (f.levelId || '').indexOf('world4-') === 0);
  const w5 = g.fishes.filter((f) => (f.levelId || '').indexOf('world5-') === 0);
  assert.ok(w4.every((f) => f.mesh.position.z < W3_FLAG.z), 'W4 fish are north of the flag');
  assert.ok(w5.every((f) => f.mesh.position.z < W3_FLAG.z), 'W5 fish are north of the flag');
  assert.strictEqual(w4.length + w5.length, W45_FISH, W45_FISH + ' fish sit beyond the World 3 flag (derived from level data)');
});

console.log(failures ? ('PP-53 REPRODUCED: ' + failures + ' check(s) failing — defect present') : 'PP-53 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
