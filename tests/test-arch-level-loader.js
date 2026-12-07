'use strict';
/* M4 Step 4 loader tests: src/levelLoader.js buildLevel().
 *
 * Two halves:
 *  (A) Node-side, recording stubs: buildLevel(level) calls the builders
 *      with exactly the level JSON's entities, in order — platforms
 *      (incl. the move/slippery option mapping), decor (incl. the
 *      (x,top,z,scale) argument order), hazards, fish, checkpoints,
 *      enemies — and throws loudly on invalid input instead of building
 *      half a level.
 *  (B) Live-game diff: the same stub-built summaries match the live game
 *      arrays per world (platforms/fish/crabs/checkpoints/spikes/decor
 *      positions), proving the game wires the same loader to the same
 *      data. The goal is returned in the summary, not materialized
 *      (it is a game-level singleton — see levelLoader.js).
 *
 * The diff against the HARD-CODED world is transitive, and the chain is
 * stated, not hidden: Step 1 (tests/test-arch-levels-w123.js, still
 * green) proved the JSON == the hard-coded world; (A) proves
 * loader(JSON) == JSON; (B) proves loader(JSON) == the live game.
 * Therefore loader output == the hard-coded world.
 *
 * Run: node tests/test-arch-level-loader.js (wired into run-all.js as arch8).
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parseLevel } = require('../src/levelFormat');
const { buildLevel } = require('../src/levelLoader');
const { loadGame } = require('./harness');

let n = 0;
function check(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

const FILES = {
  1: 'world1-level1.json',
  2: 'world2-level1.json',
  3: 'world3-level1.json',
};
const levels = {};
for (const w of [1, 2, 3]) {
  const r = parseLevel(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', FILES[w]), 'utf8'));
  assert.strictEqual(r.ok, true, FILES[w] + ' must parse: ' + JSON.stringify(r.errors));
  levels[w] = r.level;
}

/* Recording stubs: each builder records its call and returns a marker. */
function recordingBuilders() {
  const calls = [];
  function rec(name, args, ret) { calls.push({ fn: name, args: args }); return ret; }
  return {
    calls: calls,
    builders: {
      addPlatform: (x, z, w, d, top, opts) => rec('addPlatform', [x, z, w, d, top, opts], { x: x, z: z, w: w, d: d, top: top, opts: opts }),
      makeFish: (x, y, z) => rec('makeFish', [x, y, z], { x: x, y: y, z: z }),
      makeCrab: (x, z, top, range, axis, speed, opts) => rec('makeCrab', [x, z, top, range, axis, speed, opts], { x: x, z: z, top: top, range: range, axis: axis, speed: speed }),
      addSpikes: (x, z, top, opts) => rec('addSpikes', [x, z, top, opts], { x: x, z: z, top: top }),
      addPine: (x, top, z, s) => rec('addPine', [x, top, z, s], { type: 'pine', x: x, top: top, z: z, scale: s }),
      addMound: (x, top, z, s) => rec('addMound', [x, top, z, s], { type: 'mound', x: x, top: top, z: z, scale: s }),
      addSnowman: (x, top, z) => rec('addSnowman', [x, top, z], { type: 'snowman', x: x, top: top, z: z }),
      addCrystal: (x, top, z, s) => rec('addCrystal', [x, top, z, s], { type: 'crystal', x: x, top: top, z: z, scale: s }),
      addArch: (x, top, z, s) => rec('addArch', [x, top, z, s], { type: 'arch', x: x, top: top, z: z, scale: s }),
      addLantern: (x, top, z, s) => rec('addLantern', [x, top, z, s], { type: 'lantern', x: x, top: top, z: z, scale: s }),
      /* WS-W5: Blizzard Ridge decor + wind zones (same (x,top,z,scale)
         argument order as the other decor builders; addWindZone
         returns a zone object shaped like the game's). */
      addWindmill: (x, top, z, s) => rec('addWindmill', [x, top, z, s], { type: 'windmill', x: x, top: top, z: z, scale: s }),
      addShelter: (x, top, z, s) => rec('addShelter', [x, top, z, s], { type: 'shelter', x: x, top: top, z: z, scale: s }),
      addWindsock: (x, top, z, s) => rec('addWindsock', [x, top, z, s], { type: 'windsock', x: x, top: top, z: z, scale: s }),
      addFlag: (x, top, z, s) => rec('addFlag', [x, top, z, s], { type: 'flag', x: x, top: top, z: z, scale: s }),
      addWindZone: (hz, world) => rec('addWindZone', [hz, world],
        { type: hz.type, x: hz.x, z: hz.z, w: hz.w, d: hz.d, top: hz.top, direction: hz.direction, strength: hz.strength, period: hz.period, duration: hz.duration, phase: hz.phase || 0, world: world }),
      markCollapsing: (p) => rec('markCollapsing', [p], p),
      makeCheckpoint: (x, z, top) => rec('makeCheckpoint', [x, z, top], { x: x, z: z, top: top }),
      /* WS-W6: light runes + wisps + Aurora Isles decor (same argument
         shapes as the game builders; addRune returns the rune
         descriptor, makeWisp the wisp enemy). */
      addRune: (pz, world) => rec('addRune', [pz, world],
        { type: 'rune', id: pz.id, x: pz.x, z: pz.z, top: pz.top, lights: pz.lights || [], order: pz.order, world: world }),
      makeWisp: (x, z, top, range, axis, speed) => rec('makeWisp', [x, z, top, range, axis, speed],
        { type: 'wisp', x: x, z: z, top: top, range: range, axis: axis, speed: speed }),
      addLanternArch: (x, top, z, s) => rec('addLanternArch', [x, top, z, s], { type: 'lantern-arch', x: x, top: top, z: z, scale: s }),
      addNightPine: (x, top, z, s) => rec('addNightPine', [x, top, z, s], { type: 'nightpine', x: x, top: top, z: z, scale: s }),
    }
  };
}

const summaries = {};
for (const w of [1, 2, 3]) {
  check('world ' + w + ': loader calls match the JSON, in order', () => {
    const rec = recordingBuilders();
    const out = buildLevel(levels[w], rec.builders);
    summaries[w] = out;
    assert.strictEqual(out.platforms.length, levels[w].platforms.length);
    assert.strictEqual(out.fishes.length, levels[w].fish.length);
    assert.strictEqual(out.enemies.length, levels[w].enemies.length);
    assert.strictEqual(out.hazards.length, levels[w].hazards.length);
    assert.strictEqual(out.checkpoints.length, levels[w].checkpoints.length);
    assert.strictEqual(out.decor.length, levels[w].decor.length);
    assert.deepStrictEqual(out.goal, levels[w].goal);
    assert.deepStrictEqual(out.spawn, levels[w].spawn);
    levels[w].platforms.forEach((p, i) => {
      const want = { moveAxis: null, moveRange: 0, moveSpeed: 1 };
      if (p.move) { want.moveAxis = p.move.axis; want.moveRange = p.move.range; want.moveSpeed = p.move.speed; }
      const got = out.platforms[i].opts;
      assert.strictEqual(got.moveAxis || null, want.moveAxis, 'world ' + w + ' platform[' + i + '] moveAxis');
      assert.strictEqual(got.moveRange || 0, want.moveRange, 'world ' + w + ' platform[' + i + '] moveRange');
      assert.strictEqual(got.moveSpeed || 1, want.moveSpeed, 'world ' + w + ' platform[' + i + '] moveSpeed');
      assert.deepStrictEqual(
        { x: out.platforms[i].x, z: out.platforms[i].z, w: out.platforms[i].w, d: out.platforms[i].d, top: out.platforms[i].top },
        { x: p.x, z: p.z, w: p.w, d: p.d, top: p.top });
    });
    levels[w].fish.forEach((f, i) => {
      assert.deepStrictEqual(out.fishes[i], { x: f.x, y: f.y, z: f.z, levelId: levels[w].id, fishIndex: i, world: w }, 'world ' + w + ' fish[' + i + ']');
    });
    levels[w].enemies.forEach((e, i) => {
      assert.deepStrictEqual(out.enemies[i],
        { x: e.x, z: e.z, top: e.top, range: e.range, axis: e.axis, speed: e.speed, levelId: levels[w].id, world: w }, 'world ' + w + ' crab[' + i + ']');
    });
    levels[w].hazards.forEach((hz, i) => {
      assert.deepStrictEqual(out.hazards[i], { x: hz.x, z: hz.z, top: hz.top, levelId: levels[w].id, world: w }, 'world ' + w + ' spike[' + i + ']');
    });
    levels[w].decor.forEach((d, i) => {
      const got = out.decor[i];
      assert.strictEqual(got.type, d.type, 'world ' + w + ' decor[' + i + '] type');
      assert.deepStrictEqual({ x: got.x, top: got.top, z: got.z, scale: got.scale || undefined },
        { x: d.x, top: d.top, z: d.z, scale: d.scale }, 'world ' + w + ' decor[' + i + ']');
    });
    levels[w].checkpoints.forEach((c, i) => {
      assert.deepStrictEqual(out.checkpoints[i], { x: c.x, z: c.z, top: c.top, levelId: levels[w].id, world: w }, 'world ' + w + ' checkpoint[' + i + ']');
    });
  });
}

check('call order follows the game construction sequence (platforms, decor, hazards, fish, checkpoints, enemies)', () => {
  const rec = recordingBuilders();
  buildLevel(levels[1], rec.builders);
  const seq = rec.calls.map((c) => c.fn);
  const first = (fn) => seq.indexOf(fn);
  const last = (fn) => seq.lastIndexOf(fn);
  assert.ok(last('addPlatform') < first('addPine'), 'decor must follow platforms');
  assert.ok(last('addPine') < first('addSpikes') || last('addMound') < first('addSpikes'), 'hazards must follow decor');
  assert.ok(last('addSpikes') < first('makeFish'), 'fish must follow hazards');
  assert.ok(last('makeFish') < first('makeCheckpoint'), 'checkpoints must follow fish');
  assert.ok(last('makeCheckpoint') < first('makeCrab'), 'enemies must follow checkpoints');
});

check('loader throws loudly on invalid input (never half-builds)', () => {
  const rec = recordingBuilders();
  assert.throws(() => buildLevel(null, rec.builders), /must be a level object/);
  assert.throws(() => buildLevel({ id: 'x', platforms: [] }, rec.builders), /no platforms/);
  assert.throws(() => buildLevel({ id: 'x', platforms: [{ x: 0, z: 0, w: 1, d: 1, top: 0 }], fish: [], checkpoints: [] }, rec.builders), /no valid goal/);
  assert.throws(() => buildLevel(levels[1], {}), /missing builder/);
  const badEnemy = JSON.parse(JSON.stringify(levels[1]));
  badEnemy.enemies = [{ type: 'dragon', x: 0, z: 0, top: 0, range: 1, axis: 'x', speed: 1 }];
  assert.throws(() => buildLevel(badEnemy, rec.builders), /unknown enemy type/);
  const badDecor = JSON.parse(JSON.stringify(levels[1]));
  badDecor.decor = [{ type: 'obelisk', x: 0, top: 0, z: 0 }];
  assert.throws(() => buildLevel(badDecor, rec.builders), /unknown decor type/);
});

/* WS-W4: the W4-only features now build (this check replaces the old
 * "refuses loudly" check — the loader is the W4 wiring contract). */
const W4_FILES = ['world4-level1.json', 'world4-level2.json',
  'world4-level3.json'];
const w4levels = W4_FILES.map((f) => parseLevel(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', f), 'utf8')).level);

check('World 4 levels build: decor, collapsing-ice, crystal visuals, level tagging', () => {
  const expectCollapse = [1, 2, 2]; // collapsing-ice hazards per level (WS-W4FIX: L2 has two bridges now)
  const expectCrystalSpikes = [1, 1, 3];
  w4levels.forEach((lv, li) => {
    const rec = recordingBuilders();
    const out = buildLevel(lv, rec.builders);
    assert.strictEqual(out.platforms.length, lv.platforms.length, lv.id + ' platforms');
    assert.strictEqual(out.fishes.length, lv.fish.length, lv.id + ' fish');
    assert.strictEqual(out.checkpoints.length, 2, lv.id + ' checkpoints');
    assert.strictEqual(out.decor.length, lv.decor.length, lv.id + ' decor');
    // slippery passes through to the platform opts
    lv.platforms.forEach((p, i) => {
      assert.strictEqual(!!out.platforms[i].opts.slippery, !!p.slippery, lv.id + ' platform[' + i + '] slippery');
      assert.strictEqual(out.platforms[i].levelId, lv.id, lv.id + ' platform[' + i + '] levelId');
    });
    // decor types incl. crystal / arch / lantern reach their builders
    lv.decor.forEach((d, i) => {
      assert.strictEqual(out.decor[i].type, d.type, lv.id + ' decor[' + i + '] type');
      assert.strictEqual(out.decor[i].levelId, lv.id, lv.id + ' decor[' + i + '] levelId');
    });
    assert.ok(lv.decor.some((d) => d.type === 'crystal'), lv.id + ' has no crystal decor');
    // collapsing-ice resolves to its host platform (markCollapsing called
    // with the platform object under the hazard) and is recorded in the
    // summary — it is NOT a damage hazard and never enters hazards[] as
    // a spike.
    const collapses = rec.calls.filter((c) => c.fn === 'markCollapsing');
    assert.strictEqual(collapses.length, expectCollapse[li], lv.id + ' markCollapsing calls');
    const descs = out.hazards.filter((h) => h.type === 'collapsing-ice');
    assert.strictEqual(descs.length, expectCollapse[li], lv.id + ' collapsing descriptors');
    descs.forEach((desc, i) => {
      assert.strictEqual(desc.platform, collapses[i].args[0], lv.id + ' collapse descriptor platform');
      assert.strictEqual(desc.levelId, lv.id, lv.id + ' collapse descriptor levelId');
    });
    // crystal visuals: spikes and crabs get {crystal:true}
    const spikeCalls = rec.calls.filter((c) => c.fn === 'addSpikes');
    assert.strictEqual(spikeCalls.length, expectCrystalSpikes[li], lv.id + ' spike calls');
    spikeCalls.forEach((c) => assert.deepStrictEqual(c.args[3], { crystal: true }, lv.id + ' spike crystal opt'));
    const crabCalls = rec.calls.filter((c) => c.fn === 'makeCrab');
    assert.strictEqual(crabCalls.length, lv.enemies.length, lv.id + ' crab calls');
    crabCalls.forEach((c) => assert.deepStrictEqual(c.args[6], { crystal: true }, lv.id + ' crab crystal opt'));
    // fish / checkpoints tagged for per-level counting and goal chaining
    out.fishes.forEach((f, i) => {
      assert.strictEqual(f.levelId, lv.id, lv.id + ' fish[' + i + '] levelId');
      assert.strictEqual(f.fishIndex, i, lv.id + ' fish[' + i + '] fishIndex');
    });
    out.checkpoints.forEach((c, i) => {
      assert.strictEqual(c.levelId, lv.id, lv.id + ' checkpoint[' + i + '] levelId');
    });
  });
});

check('World 4 loader still refuses unknown types and orphan collapsing-ice', () => {
  const bad = JSON.parse(JSON.stringify(w4levels[0]));
  bad.hazards.push({ type: 'collapsing-ice', x: 99, z: -999, top: 0 });
  const rec = recordingBuilders();
  assert.throws(() => buildLevel(bad, rec.builders), /sits on no platform/);
  const bad2 = JSON.parse(JSON.stringify(w4levels[0]));
  bad2.decor = [{ type: 'obelisk', x: 0, top: 0, z: 0 }];
  assert.throws(() => buildLevel(bad2, rec.builders), /unknown decor type/);
});

/* WS-W5: the World 5 levels build through the same loader — wind and
 * updraft zones resolve to addWindZone calls (never damage hazards),
 * shelter passes through to platform opts, and the new decor types
 * reach their builders. */
const W5_FILES = ['world5-level1-first-gust.json', 'world5-level2-shelter-run.json',
  'world5-level3-whiteout-pass.json'];
const w5levels = W5_FILES.map((f) => parseLevel(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', f), 'utf8')).level);

check('World 5 levels build: wind/updraft zones, shelter, new decor, level tagging', () => {
  const expectWindZones = [2, 3, 7]; // L1: 2 wind; L2: 2 wind + 1 updraft; L3: 7 wind
  const expectSpikes = [0, 1, 0];
  w5levels.forEach((lv, li) => {
    const rec = recordingBuilders();
    const out = buildLevel(lv, rec.builders);
    assert.strictEqual(out.platforms.length, lv.platforms.length, lv.id + ' platforms');
    assert.strictEqual(out.fishes.length, lv.fish.length, lv.id + ' fish');
    assert.strictEqual(out.checkpoints.length, 2, lv.id + ' checkpoints');
    assert.strictEqual(out.decor.length, lv.decor.length, lv.id + ' decor');
    // shelter passes through to the platform opts
    lv.platforms.forEach((p, i) => {
      assert.strictEqual(!!out.platforms[i].opts.shelter, !!p.shelter, lv.id + ' platform[' + i + '] shelter');
      assert.strictEqual(out.platforms[i].levelId, lv.id, lv.id + ' platform[' + i + '] levelId');
    });
    // decor types incl. the new windmill / shelter / windsock / flag
    lv.decor.forEach((d, i) => {
      assert.strictEqual(out.decor[i].type, d.type, lv.id + ' decor[' + i + '] type');
      assert.strictEqual(out.decor[i].levelId, lv.id, lv.id + ' decor[' + i + '] levelId');
    });
    assert.ok(lv.decor.some((d) => d.type === 'windsock'), lv.id + ' has no windsock');
    if (li !== 1) assert.ok(lv.decor.some((d) => d.type === 'windmill'), lv.id + ' has no windmill');
    // wind/updraft zones: one addWindZone call each, world 5, and the
    // returned zone is recorded in the summary with its levelId — it is
    // NOT a damage hazard (no addSpikes call for it).
    const zoneCalls = rec.calls.filter((c) => c.fn === 'addWindZone');
    assert.strictEqual(zoneCalls.length, expectWindZones[li], lv.id + ' addWindZone calls');
    zoneCalls.forEach((c) => assert.strictEqual(c.args[1], 5, lv.id + ' addWindZone world'));
    const zones = out.hazards.filter((h) => h.type === 'wind' || h.type === 'updraft');
    assert.strictEqual(zones.length, expectWindZones[li], lv.id + ' wind descriptors');
    zones.forEach((z) => assert.strictEqual(z.levelId, lv.id, lv.id + ' zone levelId'));
    const spikeCalls = rec.calls.filter((c) => c.fn === 'addSpikes');
    assert.strictEqual(spikeCalls.length, expectSpikes[li], lv.id + ' spike calls');
    const crabCalls = rec.calls.filter((c) => c.fn === 'makeCrab');
    assert.strictEqual(crabCalls.length, lv.enemies.length, lv.id + ' crab calls');
    // fish / checkpoints tagged for per-level counting and goal chaining
    out.fishes.forEach((f, i) => {
      assert.strictEqual(f.levelId, lv.id, lv.id + ' fish[' + i + '] levelId');
      assert.strictEqual(f.fishIndex, i, lv.id + ' fish[' + i + '] fishIndex');
    });
    out.checkpoints.forEach((c, i) => {
      assert.strictEqual(c.levelId, lv.id, lv.id + ' checkpoint[' + i + '] levelId');
    });
  });
});

/* ---- (B) live-game diff ---- */
/* WS-W4: entities are filtered by levelId, not by z-thresholds — the old
 * worldOf(z) filter lumped every World 4 entity (z < -119) into World 3
 * once the caverns were built. The loader tags every entity, so the
 * diff is exact per level. */

check('live game matches the stub-built summaries per world (platforms/fish/crabs/checkpoints/spikes)', () => {
  const h = loadGame();
  const game = h.game;
  for (const w of [1, 2, 3]) {
    const live = {
      platforms: game.platforms.filter((p) => p.levelId === levels[w].id),
      fishes: game.fishes.filter((f) => f.levelId === levels[w].id),
      enemies: game.enemies.filter((e) => e.levelId === levels[w].id),
      checkpoints: game.checkpoints.filter((c) => c.levelId === levels[w].id),
      hazards: game.hazards.filter((hz) => hz.levelId === levels[w].id),
    };
    const s = summaries[w];
    assert.strictEqual(live.platforms.length, s.platforms.length, 'world ' + w + ' live platform count');
    s.platforms.forEach((sp, i) => {
      const lp = live.platforms[i];
      assert.deepStrictEqual({ x: lp.x, z: lp.z, w: lp.w, d: lp.d, top: lp.top }, { x: sp.x, z: sp.z, w: sp.w, d: sp.d, top: sp.top });
      assert.strictEqual(lp.moveAxis, sp.opts.moveAxis || null, 'world ' + w + ' live platform[' + i + '] moveAxis');
      assert.strictEqual(lp.moveRange, sp.opts.moveRange || 0, 'world ' + w + ' live platform[' + i + '] moveRange');
      assert.strictEqual(lp.moveSpeed, sp.opts.moveSpeed || 1, 'world ' + w + ' live platform[' + i + '] moveSpeed');
    });
    s.fishes.forEach((sf, i) => {
      const lf = live.fishes[i];
      assert.deepStrictEqual(
        { x: lf.mesh.position.x, y: lf.baseY, z: lf.mesh.position.z },
        { x: sf.x, y: sf.y, z: sf.z }, 'world ' + w + ' live fish[' + i + ']');
    });
    s.enemies.forEach((se, i) => {
      const le = live.enemies[i];
      assert.deepStrictEqual(
        { x: le.cx, z: le.cz, top: le.top, range: le.range, axis: le.axis, speed: le.speed },
        { x: se.x, z: se.z, top: se.top, range: se.range, axis: se.axis, speed: se.speed }, 'world ' + w + ' live crab[' + i + ']');
    });
    s.checkpoints.forEach((sc, i) => {
      const lc = live.checkpoints[i];
      assert.deepStrictEqual({ x: lc.x, z: lc.z, top: lc.top }, { x: sc.x, z: sc.z, top: sc.top }, 'world ' + w + ' live checkpoint[' + i + ']');
    });
    s.hazards.forEach((sh, i) => {
      const lh = live.hazards[i];
      assert.deepStrictEqual({ x: lh.x, z: lh.z, top: lh.top }, { x: sh.x, z: sh.z, top: sh.top }, 'world ' + w + ' live spike[' + i + ']');
    });
  }
});

check('live decor positions match the stub-built summaries (wiring check)', () => {
  const h = loadGame();
  for (const w of [1, 2, 3]) {
    /* WS-CAMP123: builtLevels is manifest order (18 levels) — find the
       L1 by id, not by world index. */
    const built = h.game.builtLevels.find((b) => b.level.id === 'world' + w + '-level1');
    assert.ok(built, 'world' + w + '-level1 missing from __game');
    assert.strictEqual(built.decor.length, summaries[w].decor.length, 'world ' + w + ' live decor count');
    summaries[w].decor.forEach((sd, i) => {
      const g = built.decor[i];
      assert.deepStrictEqual(
        { x: g.position.x, y: g.position.y, z: g.position.z },
        { x: sd.x, y: sd.top, z: sd.z }, 'world ' + w + ' live decor[' + i + '] position');
    });
  }
});

check('live World 4 matches the stub-built summaries (platforms/fish/crabs/checkpoints/spikes/collapsing/slippery)', () => {
  const h = loadGame();
  const game = h.game;
  assert.ok(game.worldLevels, 'worldLevels missing from __game');
  assert.strictEqual(game.worldLevels(4).length, 3, 'worldLevels(4) must hold 3 levels');
  const w4built = game.builtLevels.filter((b) => b.level.world === 4);
  assert.strictEqual(w4built.length, 3, 'builtLevels must hold 3 World 4 levels');
  w4levels.forEach((lv) => {
    const built = w4built[w4levels.indexOf(lv)];
    assert.strictEqual(built.level.id, lv.id, 'built level id');
    const live = {
      platforms: game.platforms.filter((p) => p.levelId === lv.id),
      fishes: game.fishes.filter((f) => f.levelId === lv.id),
      enemies: game.enemies.filter((e) => e.levelId === lv.id),
      checkpoints: game.checkpoints.filter((c) => c.levelId === lv.id),
      hazards: game.hazards.filter((hz) => hz.levelId === lv.id),
    };
    assert.strictEqual(live.platforms.length, lv.platforms.length, lv.id + ' live platforms');
    assert.strictEqual(live.fishes.length, lv.fish.length, lv.id + ' live fish');
    assert.strictEqual(live.enemies.length, lv.enemies.length, lv.id + ' live crabs');
    assert.strictEqual(live.checkpoints.length, 2, lv.id + ' live checkpoints');
    assert.strictEqual(live.hazards.length,
      lv.hazards.filter((hz) => hz.type === 'spikes').length, lv.id + ' live spikes (collapsing-ice is not a damage hazard)');
    lv.platforms.forEach((p, i) => {
      const lp = live.platforms[i];
      assert.deepStrictEqual({ x: lp.x, z: lp.z, w: lp.w, d: lp.d, top: lp.top },
        { x: p.x, z: p.z, w: p.w, d: p.d, top: p.top }, lv.id + ' live platform[' + i + ']');
      assert.strictEqual(!!lp.slippery, !!p.slippery, lv.id + ' live platform[' + i + '] slippery');
      if (p.slippery) {
        assert.notStrictEqual(lp.mesh.material[2], game.platforms[0].mesh.material[2],
          lv.id + ' slippery platform[' + i + '] must use the glossy crystal top material');
      }
    });
    // collapsing platforms are registered on exactly the hazard hosts
    const collapsing = live.platforms.filter((p) => p.collapse);
    assert.strictEqual(collapsing.length,
      (lv.hazards || []).filter((hz) => hz.type === 'collapsing-ice').length, lv.id + ' collapsing count');
    collapsing.forEach((p) => assert.strictEqual(p.collapse.state, 'idle', lv.id + ' collapsing starts idle'));
    // decor positions match the stub-built summary
    assert.strictEqual(built.decor.length, lv.decor.length, lv.id + ' live decor');
    lv.decor.forEach((d, i) => {
      const g = built.decor[i];
      assert.deepStrictEqual({ x: g.position.x, y: g.position.y, z: g.position.z },
        { x: d.x, y: d.top, z: d.z }, lv.id + ' live decor[' + i + '] position');
    });
    // the Heart: the scale-2.0 crystal on the L3 goal island
    if (lv.id === 'world4-level3') {
      const heartIdx = lv.decor.findIndex((d) => d.type === 'crystal' && (d.scale || 1) >= 2.0);
      assert.ok(heartIdx >= 0, 'Crystal Heart decor missing');
      const heart = built.decor[heartIdx];
      assert.ok(Math.hypot(heart.position.x - lv.goal.x, heart.position.z - lv.goal.z) < 6,
        'Heart not on the goal island');
    }
  });
});

check('live World 5 matches the stub-built summaries (platforms/fish/crabs/checkpoints/spikes/shelter/wind)', () => {
  const h = loadGame();
  const game = h.game;
  assert.ok(game.worldLevels, 'worldLevels missing from __game');
  assert.strictEqual(game.worldLevels(5).length, 3, 'worldLevels(5) must hold 3 levels');
  const w5built = game.builtLevels.filter((b) => b.level.world === 5);
  assert.strictEqual(w5built.length, 3, 'builtLevels must hold 3 World 5 levels');
  const expectShelter = [2, 3, 3]; // shelter platforms per level
  const expectZones = [2, 3, 7]; // wind/updraft zones per level
  w5levels.forEach((lv) => {
    const li = w5levels.indexOf(lv);
    const built = w5built[li];
    assert.strictEqual(built.level.id, lv.id, 'built level id');
    const live = {
      platforms: game.platforms.filter((p) => p.levelId === lv.id),
      fishes: game.fishes.filter((f) => f.levelId === lv.id),
      enemies: game.enemies.filter((e) => e.levelId === lv.id),
      checkpoints: game.checkpoints.filter((c) => c.levelId === lv.id),
      hazards: game.hazards.filter((hz) => hz.levelId === lv.id),
    };
    assert.strictEqual(live.platforms.length, lv.platforms.length, lv.id + ' live platforms');
    assert.strictEqual(live.fishes.length, lv.fish.length, lv.id + ' live fish');
    assert.strictEqual(live.enemies.length, lv.enemies.length, lv.id + ' live crabs');
    assert.strictEqual(live.checkpoints.length, 2, lv.id + ' live checkpoints');
    assert.strictEqual(live.hazards.length,
      lv.hazards.filter((hz) => hz.type === 'spikes').length, lv.id + ' live spikes (wind is not a damage hazard)');
    lv.platforms.forEach((p, i) => {
      const lp = live.platforms[i];
      assert.deepStrictEqual({ x: lp.x, z: lp.z, w: lp.w, d: lp.d, top: lp.top },
        { x: p.x, z: p.z, w: p.w, d: p.d, top: p.top }, lv.id + ' live platform[' + i + ']');
      assert.strictEqual(!!lp.shelter, !!p.shelter, lv.id + ' live platform[' + i + '] shelter');
    });
    // shelter platforms are exactly the JSON's shelter flags
    assert.strictEqual(live.platforms.filter((p) => p.shelter).length, expectShelter[li], lv.id + ' shelter count');
    // wind zones are registered live, with the JSON's cycle parameters
    const zones = game.windZones.filter((z) => z.levelId === lv.id);
    assert.strictEqual(zones.length, expectZones[li], lv.id + ' live wind zones');
    zones.forEach((z, i) => {
      const hz = lv.hazards.filter((h) => h.type === 'wind' || h.type === 'updraft')[i];
      assert.strictEqual(z.type, hz.type, lv.id + ' zone[' + i + '] type');
      assert.deepStrictEqual({ x: z.x, z: z.z, w: z.w, d: z.d, top: z.top },
        { x: hz.x, z: hz.z, w: hz.w, d: hz.d, top: hz.top }, lv.id + ' zone[' + i + '] rect');
      assert.strictEqual(z.strength, hz.strength, lv.id + ' zone[' + i + '] strength');
      assert.strictEqual(z.period, hz.period, lv.id + ' zone[' + i + '] period');
      assert.strictEqual(z.duration, hz.duration, lv.id + ' zone[' + i + '] duration');
    });
    // decor positions match the stub-built summary
    assert.strictEqual(built.decor.length, lv.decor.length, lv.id + ' live decor');
    lv.decor.forEach((d, i) => {
      const g = built.decor[i];
      assert.deepStrictEqual({ x: g.position.x, y: g.position.y, z: g.position.z },
        { x: d.x, y: d.top, z: d.z }, lv.id + ' live decor[' + i + '] position');
    });
    // the windmill hut: the scale-2.0 windmill on the L3 goal island
    if (lv.id === 'world5-level3-whiteout-pass') {
      const hutIdx = lv.decor.findIndex((d) => d.type === 'windmill' && (d.scale || 1) >= 2.0);
      assert.ok(hutIdx >= 0, 'windmill hut decor missing');
      const hut = built.decor[hutIdx];
      assert.ok(Math.hypot(hut.position.x - lv.goal.x, hut.position.z - lv.goal.z) < 6,
        'windmill hut not on the goal island');
    }
  });
});

check('live goal flag sits at the World 3 goal (flagPos)', () => {
  const h = loadGame();
  const fp = h.game.flagPos;
  assert.ok(fp, 'flagPos missing from __game');
  assert.deepStrictEqual(
    { x: fp.x, y: fp.y, z: fp.z },
    { x: levels[3].goal.x, y: levels[3].goal.top, z: levels[3].goal.z });
});

console.log('\n' + n + ' level-loader checks passed.');
