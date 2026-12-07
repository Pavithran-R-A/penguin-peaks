'use strict';
/* WS-REZ — world-mode spawncheck (PP-101).
 *
 * startGameAtWorld(n) used to spawn the penguin on the previous
 * world's non-live goal island, so W2/W3 world-mode starts fell to
 * GAME OVER with no input. Proves, for every world 1-6: starting
 * the world, then standing still for 5 s with NO input, leaves the
 * game playing with 3 hearts, the penguin grounded on a live
 * platform at its spawn (the level's entry pad, shared with the
 * previous level's goal island).
 *
 * Run: node tests/test-spawncheck.js (wired into run-all.js as spawncheck).
 */
const assert = require('node:assert');
const { loadGame } = require('./harness');

let n = 0;
function check(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

for (let world = 1; world <= 6; world++) {
  check('world ' + world + ' start: no input, no GAME OVER, grounded on the entry pad', () => {
    const save = JSON.stringify({
      bestZone: [0, 0, 0], lifetimeFish: 0, wins: 0, bestTime: 0, ach: {},
      unlockedWorld: world, schemaVersion: 2,
    });
    const h = loadGame({ seed: 12345, save });
    const G = h.game.G;
    h.game.startGameAtWorld(world);
    // 5 s of standing still — no keys at all.
    for (let i = 0; i < 5 * 60; i++) {
      h.runFrames(1, 1 / 60);
      assert.strictEqual(G.state, 'playing', 'world ' + world + ': state is ' + G.state + ' after ' + (i + 1) + ' frames with no input');
    }
    assert.strictEqual(G.hearts, 3, 'world ' + world + ': hearts ' + G.hearts + ' (expected 3 — the spawn must not sit on a crab line or a hazard)');
    assert.ok(G.grounded, 'world ' + world + ': penguin is not grounded after 5 s idle (pos ' + G.pos.x.toFixed(2) + ',' + G.pos.y.toFixed(2) + ',' + G.pos.z.toFixed(2) + ')');
    // the spawn is on a live platform (the entry pad)
    const plat = h.game.platformAt(G.spawn.x, G.spawn.z, G.spawn.y);
    assert.ok(plat, 'world ' + world + ': no live platform under the spawn (' + G.spawn.x + ',' + G.spawn.y + ',' + G.spawn.z + ')');
    assert.ok(Math.abs(G.pos.z - G.spawn.z) < 1.0, 'world ' + world + ': penguin drifted from the spawn (z ' + G.pos.z.toFixed(2) + ' vs spawn ' + G.spawn.z + ')');
    console.log('  world ' + world + ': spawn (' + G.spawn.x + ',' + G.spawn.y + ',' + G.spawn.z + ') on ' + plat.levelId + ' z=' + plat.z + ', levelId=' + G.levelId);
  });
}

console.log('\nspawncheck: ' + n + ' checks passed (all 6 worlds playable from spawn, no input)');
