'use strict';
/* M4 Step 1 cross-check: Worlds 1-3 JSON must match the live game 1:1.
 *
 * src/levels/world{1,2,3}-level1-*.json were transcribed from the
 * hard-coded addPlatform / fishSpots / makeCrab / addSpikes / decor calls
 * in app/index.html. This test proves every platform, fish, crab,
 * spike strip, checkpoint and the flag goal in the JSON matches the live
 * game — platforms/fish/crabs/checkpoints/spikes against the live arrays
 * via the harness, decor positions against the loader's live output.
 *
 * M4 Step 4: the game now LOADS Worlds 1-3 from the JSON (via
 * src/levelLoader.js), so this file is the loader's contract test: the
 * JSON is the authority and the live game must match it. The spikes /
 * decor / goal checks used to parse the hard-coded source calls; they
 * now read the live hazards array, the loader's built-level summaries
 * and flagPos (exposed on __game for the tests). Decor type/scale are
 * verified by the loader's stub test (test-arch-level-loader.js),
 * which records the exact builder arguments.
 *
 * Run: node tests/test-arch-levels-w123.js (wired into run-all.js as arch4).
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parseLevel } = require('../src/levelFormat');
const { loadGame } = require('./harness');

let n = 0;
function check(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

/* WS-W4: entities are matched by levelId, not by z-thresholds — the old
 * worldOf(z) filter lumped every World 4 entity (z < -119) into World 3
 * once the caverns were built. The loader tags every entity, so the
 * per-world diff is exact. (The game's fish zones still use z-thresholds
 * internally; this test does not rely on them.) */

const FILES = {
  1: 'world1-level1.json',
  2: 'world2-level1.json',
  3: 'world3-level1.json',
};
/* WS-CAMP123: Worlds 1-3 now ship 3 levels each (their data is
 * covered by test-world123-levels.js — this file keeps the L1
 * transcription cross-check and the campaign totals). WS-REZ: the
 * expansion levels sit in the strip in manifest order now (no annex). */
const WORLD_FILES = {
  1: ['world1-level1.json', 'world1-level2.json', 'world1-level3.json'],
  2: ['world2-level1.json', 'world2-level2.json', 'world2-level3.json'],
  3: ['world3-level1.json', 'world3-level2.json', 'world3-level3.json'],
};
const worldLevels = {};
for (const w of [1, 2, 3]) {
  worldLevels[w] = WORLD_FILES[w].map((f) => {
    const r = parseLevel(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', f), 'utf8'));
    assert.strictEqual(r.ok, true, f + ': ' + JSON.stringify(r.errors));
    return r.level;
  });
}
const levels = {};
for (const w of [1, 2, 3]) {
  const text = fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', FILES[w]), 'utf8');
  const r = parseLevel(text);
  check('world ' + w + ' JSON parses, validates, warning-free', () => {
    assert.strictEqual(r.ok, true, JSON.stringify(r.errors));
    assert.strictEqual(r.warnings.length, 0, 'warnings: ' + r.warnings.join('; '));
    assert.strictEqual(r.level.world, w);
    assert.strictEqual(r.level.id, 'world' + w + '-level1');
  });
  levels[w] = r.level;
}

check('manifest orders worlds 1-3 with the right files', () => {
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', 'manifest.json'), 'utf8'));
  assert.strictEqual(m.worlds.length, 8, 'manifest must list worlds 1-8 now');
  for (const w of [1, 2, 3]) {
    assert.strictEqual(m.worlds[w - 1].id, w);
    assert.deepStrictEqual(m.worlds[w - 1].levels, WORLD_FILES[w]);
  }
});

check('each world has 26 fish (8+9+9) and fishRequired 8 (78 total)', () => {
  let total = 0;
  for (const w of [1, 2, 3]) {
    let wf = 0;
    for (const lv of worldLevels[w]) {
      assert.strictEqual(lv.fishRequired, 8, lv.id);
      wf += lv.fish.length;
    }
    assert.strictEqual(wf, 26, 'world ' + w);
    total += wf;
  }
  assert.strictEqual(total, 78);
});

check('spawns match startGameAtWorld / adventure start', () => {
  assert.deepStrictEqual(levels[1].spawn, { x: 0, y: 0, z: 2 });
  /* WS-REZ (PP-101): the W2/W3 spawns moved onto the live entry pads
     (W1-L3 / W2-L3 goal islands, duplicated as platform[0]). */
  assert.deepStrictEqual(levels[2].spawn, { x: 0, y: 3, z: -127 });
  assert.deepStrictEqual(levels[3].spawn, { x: 0, y: 5.2, z: -272 });
});

const h = loadGame();
const game = h.game;
/* No frames have run yet, so moving platforms still sit at baseX/baseZ
 * (their x/z fields are the build-time values the JSON transcribed). */
/* WS-CAMP78B: 234 total now (72 in Worlds 1-3 + 29 in World 4 + 31 in
 * World 5 + 31 in World 6 + 37 in World 7 + 34 in World 8) — the +2 are the PP-101 live entry pads
 * (W2-L1 / W3-L1 platform[0]); the per-world 1:1 diff below is
 * unchanged — Worlds 1-3 still match their JSON (L1 here; L2/L3 in
 * test-world123-levels.js). */
check('platforms: 234 total, same x/z/w/d/top/move per world, same order', () => {
  assert.strictEqual(game.platforms.length, 234);
  for (const w of [1, 2, 3]) {
    const live = game.platforms.filter((p) => p.levelId === levels[w].id);
    const json = levels[w].platforms;
    assert.strictEqual(json.length, live.length, 'world ' + w + ' platform count');
    json.forEach((jp, i) => {
      const lp = live[i];
      assert.deepStrictEqual(
        { x: jp.x, z: jp.z, w: jp.w, d: jp.d, top: jp.top },
        { x: lp.x, z: lp.z, w: lp.w, d: lp.d, top: lp.top },
        'world ' + w + ' platform[' + i + ']');
      if (jp.move) {
        assert.strictEqual(lp.moveAxis, jp.move.axis, 'world ' + w + ' platform[' + i + '] moveAxis');
        assert.strictEqual(lp.moveRange, jp.move.range, 'world ' + w + ' platform[' + i + '] moveRange');
        assert.strictEqual(lp.moveSpeed, jp.move.speed, 'world ' + w + ' platform[' + i + '] moveSpeed');
      } else {
        assert.strictEqual(lp.moveAxis, null, 'world ' + w + ' platform[' + i + '] must not move');
      }
    });
  }
});

/* WS-CAMP78B: 207 total now (78 in Worlds 1-3 + 25 in World 4 + 26 in World 5 + 24 in World 6 + 27 in World 7 + 27 in World 8). */
check('fish: 207 total, same x/y/z per world (game order), level matches world', () => {
  assert.strictEqual(game.fishes.length, 207);
  for (const w of [1, 2, 3]) {
    const live = game.fishes.filter((f) => f.levelId === levels[w].id);
    const json = levels[w].fish;
    assert.strictEqual(json.length, live.length, 'world ' + w + ' fish count');
    json.forEach((jf, i) => {
      const lf = live[i];
      assert.deepStrictEqual(
        { x: jf.x, y: jf.y, z: jf.z },
        { x: lf.mesh.position.x, y: lf.baseY, z: lf.mesh.position.z },
        'world ' + w + ' fish[' + i + ']');
    });
  }
});

/* WS-CAMP78B: 46 total now (12 in Worlds 1-3 + 5 crystal crabs in World 4 + 6 in World 5 + 6 wisps in World 6 + 9 in World 7 + 8 in World 8). */
check('enemies: 46 total, same cx/cz/top/range/axis/speed per world', () => {
  assert.strictEqual(game.enemies.length, 46);
  for (const w of [1, 2, 3]) {
    const live = game.enemies.filter((e) => e.levelId === levels[w].id);
    const json = levels[w].enemies;
    assert.strictEqual(json.length, live.length, 'world ' + w + ' crab count');
    json.forEach((je, i) => {
      const le = live[i];
      assert.deepStrictEqual(
        { type: je.type, x: je.x, z: je.z, top: je.top, range: je.range, axis: je.axis, speed: je.speed },
        { type: 'crab', x: le.cx, z: le.cz, top: le.top, range: le.range, axis: le.axis, speed: le.speed },
        'world ' + w + ' crab[' + i + ']');
    });
  }
});

/* WS-CAMP78B: 40 total now (10 in Worlds 1-3 + 6 in World 4 + 6 in World 5 + 6 in World 6 + 6 in World 7 + 6 in World 8). */
check('checkpoints: CP1 in world 1, CP2 in world 2, none in world 3', () => {
  assert.strictEqual(game.checkpoints.length, 40);
  for (const w of [1, 2, 3]) {
    const live = game.checkpoints.filter((c) => c.levelId === levels[w].id);
    const json = levels[w].checkpoints;
    assert.strictEqual(json.length, live.length, 'world ' + w + ' checkpoint count');
    json.forEach((jc, i) => {
      assert.deepStrictEqual({ x: jc.x, z: jc.z, top: jc.top },
        { x: live[i].x, z: live[i].z, top: live[i].top }, 'world ' + w + ' checkpoint[' + i + ']');
    });
  }
});

/* Spikes, decor and the flag goal are read from the live game (the
 * loader's output), via the hazards array, the built-level summaries
 * and flagPos exposed on window.__game. */
/* WS-CAMP123: 15 total now (9 in Worlds 1-3 + 5 crystal spike strips in World 4 + 1 in World 5). */
check('spike strips: 15 total, same x/z/top per world (live hazards array)', () => {
  assert.strictEqual(game.hazards.length, 15);
  for (const w of [1, 2, 3]) {
    /* Build the list with a host-side loop: .filter().map() on the
     * vm-realm hazards array returns a vm-realm array, which
     * deepStrictEqual rejects against a host array (Step 2 gotcha). */
    const live = [];
    for (const s of game.hazards) {
      if (s.levelId === levels[w].id) live.push({ type: 'spikes', x: s.x, z: s.z, top: s.top });
    }
    const json = levels[w].hazards.filter((hh) => hh.type === 'spikes');
    assert.deepStrictEqual(json, live, 'world ' + w + ' spikes');
  }
});

check('decor: pines/mounds/snowmen at the same positions, in order (live loader output)', () => {
  let total = 0;
  for (const w of [1, 2, 3]) {
    /* WS-CAMP123: builtLevels is manifest order (18 levels) — find the
       L1 by id, not by world index. */
    const live = game.builtLevels.find((b) => b.level.id === levels[w].id).decor
      .map((g) => ({ x: g.position.x, y: g.position.y, z: g.position.z }));
    const json = levels[w].decor;
    assert.strictEqual(json.length, live.length, 'world ' + w + ' decor count');
    json.forEach((jd, i) => {
      assert.deepStrictEqual(live[i], { x: jd.x, y: jd.top, z: jd.z }, 'world ' + w + ' decor[' + i + '] position');
    });
    total += live.length;
  }
  assert.strictEqual(total, 15);
});

check('goals: world 3 goal is the flag (flagPos); worlds 1-2 goals are their checkpoints', () => {
  const fp = game.flagPos;
  assert.ok(fp, 'flagPos not on __game');
  assert.deepStrictEqual(levels[3].goal, { x: fp.x, top: fp.y, z: fp.z });
  assert.deepStrictEqual(levels[1].goal, levels[1].checkpoints[0]);
  assert.deepStrictEqual(levels[2].goal, levels[2].checkpoints[0]);
});

console.log('\n' + n + ' cross-checks passed — Worlds 1-3 JSON match the live game 1:1.');
