'use strict';
/**
 * Penguin Peaks — level loader (Phase C, M4 Step 4; extended WS-W4).
 *
 * Builds a level from parsed level data by calling the game's existing
 * builder functions (addPlatform, makeFish, makeCrab, addSpikes, the
 * decor builders, makeCheckpoint). Pure mapping, no THREE / DOM / I/O:
 * the caller supplies the builders, so the same code runs in Node tests
 * (recording stubs) and in the game (the real builders).
 *
 * Contract: `level` must already be normalized (normalizeLevel /
 * parseLevel from src/levelFormat.js) — the loader trusts the normalized
 * shape but still fails loudly (throws) on structurally invalid input
 * rather than building half a level. The game normalizes the embedded
 * level data and then calls buildLevel once per world.
 *
 * The GOAL is validated and returned in the summary but NOT materialized
 * here: the goal flag is a game-level singleton (one flag, one
 * flagPos), built by the game from the final level's goal. Worlds 1-2
 * goals are their end checkpoints, not separate flags — routing them
 * through a goal builder would build three flags.
 *
 * The caller owns the shared arrays: each builder is expected to push
 * into the game's platforms / fishes / enemies / hazards arrays (as the
 * existing builders do) and return the created object; buildLevel
 * collects the return values into the summary so tests can diff them.
 * Call order follows the game's original construction sequence:
 * platforms, decor, hazards, fish, checkpoints, enemies.
 *
 * WS-W4 additions (World 4, Crystal Caverns):
 *  - decor types crystal / arch / lantern (addCrystal / addArch /
 *    addLantern builders); the Heart (a crystal with scale >= 2.0) is
 *    distinguished by the game builder, not the loader;
 *  - hazard type collapsing-ice: the loader resolves the host platform
 *    (the platform under the hazard's x/z at its top) and calls
 *    markCollapsing(platform) — the hazard itself is not a separate
 *    solid and never enters the game's damage-hazard array; the summary
 *    records a {type:'collapsing-ice', ..., platform} descriptor;
 *  - world-4 spikes and crabs are built with a {crystal:true} option so
 *    the game renders the crystal visual (same trigger / patrol).
 *    PP-94 (WS-ARCH2): the option comes from the level's theme flag
 *    (level.theme.crystal, set in the World 4 level files) — never
 *    from a world-number branch, so any future crystal world is data,
 *    not a code change;
 *  - every built entity is tagged with levelId (and fish with their
 *    fishIndex) so the game can count per-level fish, chain goals and
 *    tell worlds apart without z-thresholds.
 *
 * WS-W5 additions (World 5, Blizzard Ridge):
 *  - decor types windmill / shelter / windsock / flag (addWindmill /
 *    addShelter / addWindsock / addFlag builders); the windmill hut
 *    (scale >= 2.0) is the world landmark, distinguished by the game
 *    builder, not the loader;
 *  - hazard types wind / updraft: the loader does NOT resolve a host
 *    platform (a zone is a rect, not a platform) — it calls
 *    builders.addWindZone(hz, level.world), which registers the zone
 *    in the game's windZones array (never in the damage-hazard array);
 *    the summary records a {type:'wind'|'updraft', ...} descriptor;
 *  - platforms carry a shelter flag (platforms[].shelter) through to
 *    the platform opts, so the sim can make shelter alcoves wind-free.
 *
 * WS-W6 additions (World 6, Aurora Isles; format v1.1):
 *  - puzzles (light runes): each puzzle entry calls builders.addRune
 *    (pz, level.world), which registers the rune in the game's runes
 *    array (never in hazards[] or decor[]); the summary records a
 *    {type:'rune', id, ...} descriptor. Runes are built right after
 *    the platforms (they sit on them) and before the decor.
 *  - platforms carry `seg` / `litBy` through to the platform opts, so
 *    the sim can hide a lit-path segment until its rune is stepped on
 *    (platformAt skips unlit segments; the mesh starts invisible).
 *  - enemy type 'wisp': builders.makeWisp(x, z, top, range, axis,
 *    speed) — a slow drifting light that patrols like a crab and hurts
 *    on touch; it is registered in the game's enemies array with
 *    wisp:true so the patrol/damage loops reuse the crab plumbing.
 *  - decor types 'lantern-arch' (addLanternArch) and 'nightpine'
 *    (addNightPine) reach their builders like the other decor types.
 */
function buildLevel(level, builders) {
  if (!level || typeof level !== 'object' || Array.isArray(level)) {
    throw new Error('buildLevel: level must be a level object');
  }
  var id = level.id || '(unnamed)';
  if (!Array.isArray(level.platforms) || level.platforms.length === 0) {
    throw new Error('buildLevel: level "' + id + '" has no platforms');
  }
  if (!Array.isArray(level.fish)) {
    throw new Error('buildLevel: level "' + id + '" has no fish array');
  }
  if (!Array.isArray(level.checkpoints)) {
    throw new Error('buildLevel: level "' + id + '" has no checkpoints array');
  }
  if (!level.goal || typeof level.goal.x !== 'number' ||
      typeof level.goal.z !== 'number' || typeof level.goal.top !== 'number') {
    throw new Error('buildLevel: level "' + id + '" has no valid goal');
  }
  var need = ['addPlatform', 'makeFish', 'makeCrab', 'makeWisp', 'addRune',
    'addSpikes', 'addPine', 'addMound', 'addSnowman', 'addCrystal', 'addArch', 'addLantern',
    'addWindmill', 'addShelter', 'addWindsock', 'addFlag', 'addLanternArch', 'addNightPine',
    'addWindZone', 'makeCheckpoint', 'markCollapsing'];
  need.forEach(function (name) {
    if (!builders || typeof builders[name] !== 'function') {
      throw new Error('buildLevel: missing builder "' + name + '"');
    }
  });

  var out = {
    level: level, platforms: [], fishes: [], enemies: [],
    hazards: [], checkpoints: [], decor: [], puzzles: [],
    goal: level.goal, spawn: level.spawn
  };

  level.platforms.forEach(function (p) {
    var opts = {};
    if (p.move) opts = { moveAxis: p.move.axis, moveRange: p.move.range, moveSpeed: p.move.speed };
    // Worlds 1-3 have no slippery platforms; the flag is passed through
    // so a future slippery level is not silently flattened (the game
    // has no slippery physics yet — that is World 4 work).
    if (p.slippery) opts.slippery = true;
    // WS-W5: shelter alcoves are wind-free (Blizzard Ridge).
    if (p.shelter) opts.shelter = true;
    // WS-W6: lit-path segments (Aurora Isles) — `seg` is the segment
    // id, `litBy` the rune id that lights it; the sim hides the
    // platform until its rune is stepped on.
    if (p.seg) opts.seg = p.seg;
    if (p.litBy) opts.litBy = p.litBy;
    var plat = builders.addPlatform(p.x, p.z, p.w, p.d, p.top, opts);
    plat.levelId = level.id;
    out.platforms.push(plat);
  });
  // WS-W6: light runes — one addRune call per puzzle entry (never a
  // decor item: a rune changes gameplay state, so the validator, the
  // prover and the loader must all see it as a puzzle, not scenery).
  (level.puzzles || []).forEach(function (pz) {
    if (pz.type !== 'rune') {
      throw new Error('buildLevel: unsupported puzzle type "' + pz.type + '" in level "' + id + '"');
    }
    var rune = builders.addRune(pz, level.world);
    rune.levelId = level.id;
    out.puzzles.push(rune);
  });
  (level.decor || []).forEach(function (d) {
    var built;
    if (d.type === 'pine') built = builders.addPine(d.x, d.top, d.z, d.scale);
    else if (d.type === 'mound') built = builders.addMound(d.x, d.top, d.z, d.scale);
    else if (d.type === 'snowman') built = builders.addSnowman(d.x, d.top, d.z);
    else if (d.type === 'crystal') built = builders.addCrystal(d.x, d.top, d.z, d.scale);
    else if (d.type === 'arch') built = builders.addArch(d.x, d.top, d.z, d.scale);
    else if (d.type === 'lantern') built = builders.addLantern(d.x, d.top, d.z, d.scale);
    else if (d.type === 'windmill') built = builders.addWindmill(d.x, d.top, d.z, d.scale);
    else if (d.type === 'shelter') built = builders.addShelter(d.x, d.top, d.z, d.scale);
    else if (d.type === 'windsock') built = builders.addWindsock(d.x, d.top, d.z, d.scale);
    else if (d.type === 'flag') built = builders.addFlag(d.x, d.top, d.z, d.scale);
    else if (d.type === 'lantern-arch') built = builders.addLanternArch(d.x, d.top, d.z, d.scale);
    else if (d.type === 'nightpine') built = builders.addNightPine(d.x, d.top, d.z, d.scale);
    else throw new Error('buildLevel: unknown decor type "' + d.type + '" in level "' + id + '"');
    built.levelId = level.id;
    out.decor.push(built);
  });
  (level.hazards || []).forEach(function (hz) {
    if (hz.type === 'spikes') {
      // PP-94 (WS-ARCH2): crystal spikes are a theme render flag
      // (level.theme.crystal) — same trigger, crystal visual.
      var spike = builders.addSpikes(hz.x, hz.z, hz.top,
        (level.theme && level.theme.crystal) ? { crystal: true } : undefined);
      if (spike) { spike.levelId = level.id; out.hazards.push(spike); }
      else out.hazards.push({ x: hz.x, z: hz.z, top: hz.top, levelId: level.id });
    } else if (hz.type === 'collapsing-ice') {
      var host = null;
      out.platforms.forEach(function (p) {
        if (Math.abs(p.x - hz.x) < 0.001 && Math.abs(p.z - hz.z) < 0.001 &&
            Math.abs(p.top - hz.top) < 0.001) host = p;
      });
      if (!host) {
        throw new Error('buildLevel: collapsing-ice at (' + hz.x + ',' + hz.z +
          ') sits on no platform in level "' + id + '"');
      }
      builders.markCollapsing(host);
      out.hazards.push({ type: 'collapsing-ice', x: hz.x, z: hz.z, top: hz.top,
        levelId: level.id, platform: host });
    } else if (hz.type === 'wind' || hz.type === 'updraft') {
      // WS-W5: a wind/updraft zone is a rect, not a platform and not a
      // damage hazard — the game registers it in windZones (step()
      // applies it as an acceleration on sim time) and it never enters
      // the damage-hazard array.
      var zone = builders.addWindZone(hz, level.world);
      zone.levelId = level.id;
      out.hazards.push(zone);
    } else {
      throw new Error('buildLevel: unsupported hazard type "' + hz.type + '" in level "' + id + '"');
    }
  });
  level.fish.forEach(function (f, i) {
    var fish = builders.makeFish(f.x, f.y, f.z, level.world);
    fish.levelId = level.id;
    fish.fishIndex = i;
    // PP-47: a fish carries its world, so ownership never depends on
    // coordinates (the loader's caller — the game — tags zone from
    // this too, via makeFish's world argument above).
    fish.world = level.world;
    out.fishes.push(fish);
  });
  level.checkpoints.forEach(function (c) {
    var cp = builders.makeCheckpoint(c.x, c.z, c.top);
    cp.levelId = level.id;
    out.checkpoints.push(cp);
  });
  (level.enemies || []).forEach(function (e) {
    if (e.type !== 'crab' && e.type !== 'wisp') {
      throw new Error('buildLevel: unknown enemy type "' + e.type + '" in level "' + id + '"');
    }
    var enemy;
    if (e.type === 'wisp') {
      // WS-W6: wisps are slow drifting lights (Aurora Isles) — same
      // patrol shape as a crab, a glowing orb instead of a body.
      enemy = builders.makeWisp(e.x, e.z, e.top, e.range, e.axis, e.speed);
    } else {
      // PP-94 (WS-ARCH2): crystal-shell crabs are a theme render flag
      // (level.theme.crystal) — same patrol, crystal-shell visual.
      enemy = builders.makeCrab(e.x, e.z, e.top, e.range, e.axis, e.speed,
        (level.theme && level.theme.crystal) ? { crystal: true } : undefined);
    }
    enemy.levelId = level.id;
    out.enemies.push(enemy);
  });
  // PP-63: every built entity carries its world, so the sim can tell
  // whether it is live during world-mode play — an entity from another
  // level is never live in this world's challenge (a crab from the
  // level below must not patrol or hurt across the entry pad, and a
  // fish from another level must not be collectible from this one).
  // The tag rides the same objects the game arrays hold, so the sim
  // reads it without a lookup.
  [out.platforms, out.fishes, out.enemies, out.hazards, out.checkpoints,
   out.decor, out.puzzles].forEach(function (arr) {
    arr.forEach(function (e) { if (e && typeof e === 'object') e.world = level.world; });
  });
  return out;
}

/* PP-81: per-level resource lifecycle. buildLevel returns a summary
 * whose arrays ARE the inventory of what the build created, so a
 * level's resources can be released again. disposeBuiltLevel removes
 * every scene object the build created and disposes its geometries.
 * Materials are NEVER disposed here — they are module-level shared
 * singletons (iceTopMat, spikeMat, fishBodyMat, ...) — and geometries
 * flagged userData.ppSharedGeo (the beams share one beamGeo) are
 * never disposed either: freeing a shared geometry would break every
 * other beam. disposeCampaign disposes a whole built-level list
 * (the Worlds 7-8 streaming work owns the call sites; adventure mode
 * needs the continuous course, so nothing disposes mid-run today).
 * Idempotent; returns true when it disposed, false when already done. */
function disposeBuiltLevel(built) {
  if (!built || built.disposed) return false;
  var roots = [];
  function push(v) { if (v && typeof v === 'object') roots.push(v); }
  (built.platforms || []).forEach(function (p) { push(p.mesh); push(p.tip); push(p.crackGroup); });
  (built.fishes || []).forEach(function (f) { push(f.mesh); });
  (built.enemies || []).forEach(function (e) { push(e.mesh); });
  (built.hazards || []).forEach(function (h) { push(h.mesh); });
  (built.checkpoints || []).forEach(function (c) {
    if (c.visual) push(c.visual.group);
    push(c.beam);
  });
  (built.decor || []).forEach(function (d) { push(d); });
  (built.puzzles || []).forEach(function (r) { push(r.mesh); });
  var seen = [];
  function disposeObject(root) {
    if (!root || typeof root !== 'object' || seen.indexOf(root) >= 0) return;
    seen.push(root);
    if (root.geometry && !(root.userData && root.userData.ppSharedGeo) &&
        typeof root.geometry.dispose === 'function') {
      root.geometry.dispose();
    }
    if (Array.isArray(root.children)) {
      root.children.slice().forEach(function (child) { disposeObject(child); });
    }
    if (root.parent && typeof root.parent.remove === 'function') root.parent.remove(root);
  }
  roots.forEach(function (r) { disposeObject(r); });
  built.disposed = true;
  return true;
}

function disposeCampaign(builtLevels) {
  var n = 0;
  (builtLevels || []).forEach(function (b) { if (disposeBuiltLevel(b)) n++; });
  return n;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildLevel: buildLevel, disposeBuiltLevel: disposeBuiltLevel, disposeCampaign: disposeCampaign };
}
