'use strict';
/* WS-F — World 4 (Crystal Caverns) level validation, schema v1.
 * Validates src/levels/world4-level*.json in TWO layers:
 *  (1) WS-C's schema v1 (src/levelFormat.js parseLevel): zero errors AND
 *      zero warnings (M4 per-level acceptance).
 *  (2) WS-F geometric/reachability validation against the M4 breakdown:
 *      bounds, solid-geometry overlap, cross-file chain (entry pad ==
 *      previous level's goal platform), BFS reachability using the
 *      engine's own physics constants (SPEED 7.2, GRAV 26, JUMP 10.5,
 *      double jump JUMP*0.94, dash 25 u/s x 0.18 s, landing tolerance
 *      0.55) with a 0.92 safety factor, fish reachability, checkpoint/goal
 *      placement, hazard fairness, enemy envelopes, collapsing-ice rules
 *      (fixed 0.8 s crack / 3 s respawn per GDD §5 — crossing depth
 *      <= 4.3 units), secret-optionality, and the per-level collapsing
 *      gate expectations (4-1: alternative route exists; 4-2/4-3: the
 *      collapsing platforms gate the route).
 * Also runs sabotage tests: deliberately broken in-memory copies must
 * each be caught, proving the validator is not vacuous.
 * Usage: node tests/test-world4-levels.js
 */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { parseLevel } = require('../src/levelFormat');

const LEVELS_DIR = path.join(__dirname, '..', 'src', 'levels');
const FILES = ['world4-level1-crystal-entry.json', 'world4-level2-shard-descent.json',
  'world4-level3-heart-of-the-crystal.json'];
const EXPECTED_FISH = [8, 8, 9];
/* Collapsing-gate expectation per level (M4): 4-1 has an alternative route
 * past its bridge; 4-2's bridge is the only way down; 4-3's bridges gate
 * the climb. True = goal unreachable without collapsing platforms. */
const GATE = { 'world4-level1': false, 'world4-level2': true, 'world4-level3': true };

/* ---- engine physics (app/index.html at base 98ddc0e) ---- */
const SPEED = 7.2, GRAV = 26, JUMP = 10.5, SAFETY = 0.92;
const CRACK_TIME = 0.8; // GDD §5 / M4: collapsing ice cracks on touch, falls after 0.8 s
function jumpMax(rise) {
  const disc = 110.25 - 52 * rise; // JUMP^2 - 2*GRAV*rise
  if (disc < 0) return -1;
  return SAFETY * SPEED * (JUMP + Math.sqrt(disc)) / GRAV;
}
function doubleMax(rise) { // double jump: total height 2.12 + 1.87 = 3.99
  if (rise > 3.99) return -1;
  return SAFETY * SPEED * (0.784 + Math.sqrt(Math.max(0, 2 * (3.99 - rise)) / GRAV));
}
function dashMax(rise) {
  const j = jumpMax(rise);
  if (j < 0) return -1;
  return Math.min(9.5, j + 4.0);
}
function dropMax(drop) { // jump, then fall `drop` below the takeoff height
  return SAFETY * SPEED * (0.404 + Math.sqrt(2 * (2.12 + drop) / GRAV));
}

/* ---- geometry helpers (plan view) ---- */
function rect(p) { return { x0: p.x - p.w / 2, x1: p.x + p.w / 2, z0: p.z - p.d / 2, z1: p.z + p.d / 2 }; }
function rectGap(a, b) {
  const sx = Math.max(a.x0 - b.x1, b.x0 - a.x1, 0);
  const sz = Math.max(a.z0 - b.z1, b.z0 - a.z1, 0);
  return Math.hypot(sx, sz);
}
function rectsOverlap(a, b) {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
}
function positions(p) { // sampled platform positions over its patrol (base + extremes)
  const out = [{ x: p.x, z: p.z, top: p.top }];
  if (p.move) {
    const q1 = { x: p.x, z: p.z, top: p.top };
    const q2 = { x: p.x, z: p.z, top: p.top };
    if (p.move.axis === 'x') { q1.x -= p.move.range; q2.x += p.move.range; }
    if (p.move.axis === 'z') { q1.z -= p.move.range; q2.z += p.move.range; }
    out.push(q1, q2);
  }
  return out;
}
function platformAt(level, x, z, y) { // index of the platform under (x,z) at height y, or -1
  for (let i = 0; i < level.platforms.length; i++) {
    const p = level.platforms[i];
    const r = rect(p);
    if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 && Math.abs(y - p.top) < 0.001) return i;
  }
  return -1;
}

/* ---- the validator: returns an array of error strings (empty = valid) ---- */
function validateLevel(level, prevLevel) {
  const errs = [];
  const err = (m) => errs.push(level.id + ': ' + m);
  const plats = level.platforms;

  /* schema v1 first: errors AND warnings both fail (M4 acceptance) */
  const schema = parseLevel(JSON.parse(JSON.stringify(level)));
  if (!schema.ok) { schema.errors.forEach((e) => err('schema: ' + e)); return errs; }
  if (schema.warnings.length) { schema.warnings.forEach((w) => err('schema warning: ' + w)); }

  /* entry platform (holds the spawn) and goal platform */
  const entryIdx = platformAt(level, level.spawn.x, level.spawn.z, level.spawn.y);
  if (entryIdx < 0) err('spawn is not on any platform');
  const goalIdx = platformAt(level, level.goal.x, level.goal.z, level.goal.top);
  if (goalIdx < 0) err('goal is not on any platform (schema should have caught this)');
  const goalPlat = goalIdx >= 0 ? plats[goalIdx] : null;

  /* collapsing platforms are derived from collapsing-ice hazards */
  const collapsing = new Set();
  (level.hazards || []).forEach((h) => {
    if (h.type !== 'collapsing-ice') return;
    const host = platformAt(level, h.x, h.z, h.top);
    if (host < 0) { err('collapsing-ice hazard at (' + h.x + ',' + h.z + ') sits on no platform'); return; }
    collapsing.add(host);
    const p = plats[host];
    if (host === goalIdx) err('goal platform must not be collapsing');
    /* fixed 0.8 s crack time: the crossing (depth d, travelled toward -z)
     * must fit in the crack window with a landing allowance of 0.2 s. */
    if (p.d / SPEED + 0.2 > CRACK_TIME + 0.001) {
      err('collapsing platform #' + host + ' is ' + p.d + ' deep — crossing takes ~' +
        (p.d / SPEED + 0.2).toFixed(2) + 's, over the fixed ' + CRACK_TIME + 's crack time');
    }
  });
  plats.forEach((p, i) => {
    if (Math.abs(p.x) + p.w / 2 > 14.001) err('platform #' + i + ': outside engine x bounds (|x|+w/2 > 14)');
    if (p.z + p.d / 2 > 9.001) err('platform #' + i + ': outside engine z bound (z+d/2 > 9)');
  });
  if (!Array.isArray(level.checkpoints) || level.checkpoints.length !== 2) {
    err('level must have exactly 2 checkpoints (GDD §4 / M4 shared checklist), got ' +
      (Array.isArray(level.checkpoints) ? level.checkpoints.length : 'none'));
  }
  (level.checkpoints || []).forEach((c, i) => {
    const host = platformAt(level, c.x, c.z, c.top);
    if (host < 0) err('checkpoint #' + i + ' sits on no platform');
    if (host === goalIdx && i !== level.checkpoints.length - 1) err('checkpoint #' + i + ' is on the goal platform but is not the last checkpoint');
  });
  if (goalPlat) {
    const onGoal = (level.checkpoints || []).filter((c) => platformAt(level, c.x, c.z, c.top) === goalIdx);
    if (onGoal.length !== 1) err('exactly 1 checkpoint must sit on the goal platform (the exit checkpoint), got ' + onGoal.length);
    (level.checkpoints || []).forEach((c) => {
      if (Math.hypot(c.x - level.goal.x, c.z - level.goal.z) < 3.5) err('checkpoint too close to the goal flag (flags would overlap)');
    });
  }

  /* no overlapping solid geometry (base + patrol extremes) */
  for (let i = 0; i < plats.length; i++) {
    for (let j = i + 1; j < plats.length; j++) {
      for (const pa of positions(plats[i])) {
        for (const pb of positions(plats[j])) {
          if (rectsOverlap(rect({ x: pa.x, z: pa.z, w: plats[i].w, d: plats[i].d }),
            rect({ x: pb.x, z: pb.z, w: plats[j].w, d: plats[j].d })) &&
            Math.abs(pa.top - pb.top) < 2.2) {
            err('overlapping solid geometry: platforms #' + i + ' vs #' + j +
              ' (top ' + pa.top + ' vs ' + pb.top + ')');
          }
        }
      }
    }
  }

  /* reachability BFS from the spawn platform (excludes = platform indices to skip) */
  function edgeKind(a, b) {
    let bestGap = Infinity;
    for (const pa of positions(a)) for (const pb of positions(b)) {
      bestGap = Math.min(bestGap, rectGap(
        rect({ x: pa.x, z: pa.z, w: a.w, d: a.d }), rect({ x: pb.x, z: pb.z, w: b.w, d: b.d })));
    }
    const rise = b.top - a.top;
    if (bestGap <= 0.05 && rise <= 0.55 && rise >= -0.55) return 'walk';
    if (rise >= 0) {
      if (rise <= 2.0 && bestGap <= jumpMax(rise)) return 'jump';
      if (rise <= 3.8 && bestGap <= doubleMax(rise)) return 'double';
      if (rise <= 2.0 && bestGap <= dashMax(rise)) return 'dash';
    } else if (bestGap <= dropMax(-rise)) return 'drop';
    return null;
  }
  function reachableSet(excludes) {
    const reach = new Set([entryIdx]);
    const queue = [entryIdx];
    while (queue.length) {
      const cur = queue.shift();
      for (let i = 0; i < plats.length; i++) {
        if (reach.has(i) || (excludes && excludes.has(i))) continue;
        if (edgeKind(plats[cur], plats[i])) { reach.add(i); queue.push(i); }
      }
    }
    return reach;
  }
  const reachable = entryIdx >= 0 ? reachableSet(null) : new Set();
  plats.forEach((p, i) => { if (!reachable.has(i)) err('platform #' + i + ' unreachable from spawn'); });
  if (goalIdx >= 0 && !reachable.has(goalIdx)) err('goal platform unreachable from spawn');

  /* fish reachability (standing pickup; moving platforms: fish must stay
   * over the platform at every patrol phase) */
  function fishReachable(f) {
    for (let i = 0; i < plats.length; i++) {
      if (!reachable.has(i)) continue;
      const p = plats[i];
      const r = rect(p);
      const inRect = f.x >= r.x0 - 0.95 && f.x <= r.x1 + 0.95 && f.z >= r.z0 - 0.95 && f.z <= r.z1 + 0.95;
      if (!inRect || f.y <= p.top - 0.4 || f.y >= p.top + 2.2) continue;
      if (p.move) { // must stay over the platform at base AND both extremes
        const ok = positions(p).every((pos) => {
          const rr = rect({ x: pos.x, z: pos.z, w: p.w, d: p.d });
          return f.x >= rr.x0 && f.x <= rr.x1 && f.z >= rr.z0 && f.z <= rr.z1;
        });
        if (!ok) continue;
      }
      return 'standing on #' + i;
    }
    const reach = plats.filter((p, i) => reachable.has(i));
    for (let i = 0; i < reach.length; i++) for (let j = i + 1; j < reach.length; j++) {
      const a = reach[i], b = reach[j];
      const lo = Math.min(a.top, b.top), hi = Math.max(a.top, b.top);
      if (f.y < lo - 0.5 || f.y > hi + 3.0) continue;
      const segLen = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const t = Math.max(0, Math.min(1, ((f.x - a.x) * (b.x - a.x) + (f.z - a.z) * (b.z - a.z)) / (segLen * segLen)));
      if (Math.hypot(f.x - (a.x + t * (b.x - a.x)), f.z - (a.z + t * (b.z - a.z))) <= 1.0) return 'jump arc';
    }
    return null;
  }
  level.fish.forEach((f, i) => { if (!fishReachable(f)) err('fish #' + i + ' unreachable at (' + f.x + ',' + f.y + ',' + f.z + ')'); });

  /* hazards: on a platform, safe standing point, slippery entry clearance */
  (level.hazards || []).forEach((h, hi) => {
    if (h.type === 'collapsing-ice') return; // handled above (marks its platform)
    const host = platformAt(level, h.x, h.z, h.top);
    if (host < 0) { err('hazard #' + hi + ' (' + h.type + ') sits on no platform'); return; }
    const hp = plats[host];
    const r = rect(hp);
    let safe = false;
    for (let sx = r.x0 + 0.3; sx <= r.x1 - 0.3 + 0.001; sx += 0.5) {
      for (let sz = r.z0 + 0.3; sz <= r.z1 - 0.3 + 0.001; sz += 0.5) {
        const near = (level.hazards || []).some((h2) => h2.type !== 'collapsing-ice' &&
          Math.abs(h2.top - hp.top) < 0.5 && Math.hypot(sx - h2.x, sz - h2.z) < 1.2);
        if (!near) safe = true;
      }
    }
    if (!safe) err('no safe standing point on platform #' + host + ' (hazard covers it)');
    if (hp.slippery) {
      let prev = null, prevGap = Infinity;
      plats.forEach((p, i) => {
        if (i === host) return;
        const g = rectGap(rect(p), rect(hp));
        if (g < prevGap) { prevGap = g; prev = p; }
      });
      if (prev) {
        const facingZ = prev.z > hp.z ? r.z1 : r.z0;
        const facingX = prev.x > hp.x ? r.x1 : r.x0;
        const dFacing = Math.min(Math.abs(h.z - facingZ), Math.abs(h.x - facingX));
        if (dFacing < 2.0) err('hazard on slippery platform #' + host + ' only ' + dFacing.toFixed(2) +
          ' from the entry edge (needs >= 2.0 braking room)');
      }
    }
  });

  /* enemies: patrol envelope inside the host platform */
  (level.enemies || []).forEach((e, ei) => {
    const host = platformAt(level, e.x, e.z, e.top);
    if (host < 0) { err('enemy #' + ei + ' patrol centre sits on no platform'); return; }
    const r = rect(plats[host]);
    if (e.axis === 'x') {
      if (e.x - e.range < r.x0 + 0.6 || e.x + e.range > r.x1 - 0.6) err('enemy #' + ei + ' patrol leaves platform #' + host + ' along x');
      if (e.z < r.z0 + 0.6 || e.z > r.z1 - 0.6) err('enemy #' + ei + ' patrol leaves platform #' + host + ' along z');
    } else {
      if (e.z - e.range < r.z0 + 0.6 || e.z + e.range > r.z1 - 0.6) err('enemy #' + ei + ' patrol leaves platform #' + host + ' along z');
      if (e.x < r.x0 + 0.6 || e.x > r.x1 - 0.6) err('enemy #' + ei + ' patrol leaves platform #' + host + ' along x');
    }
  });

  /* collapsing platforms: no fish / checkpoint / enemy on them */
  collapsing.forEach((ci) => {
    const r = rect(plats[ci]);
    level.fish.forEach((f, i) => {
      if (f.x >= r.x0 && f.x <= r.x1 && f.z >= r.z0 && f.z <= r.z1 && Math.abs(f.y - (plats[ci].top + 1.0)) < 1.3) {
        err('fish #' + i + ' sits on collapsing platform #' + ci);
      }
    });
    (level.checkpoints || []).forEach((c, i) => {
      if (c.x >= r.x0 && c.x <= r.x1 && c.z >= r.z0 && c.z <= r.z1) err('checkpoint #' + i + ' on collapsing platform #' + ci);
    });
    (level.enemies || []).forEach((e, i) => {
      if (Math.abs(e.top - plats[ci].top) < 0.001 && e.x >= r.x0 && e.x <= r.x1 && e.z >= r.z0 && e.z <= r.z1) {
        err('enemy #' + i + ' on collapsing platform #' + ci);
      }
    });
  });

  /* decor: inside bounds, clear of fish, checkpoints and the goal */
  (level.decor || []).forEach((d, di) => {
    if (Math.abs(d.x) > 14 || d.z > 9) err('decor #' + di + ' outside world bounds');
    level.fish.forEach((f, i) => { if (Math.hypot(d.x - f.x, d.z - f.z) < 1.0) err('decor #' + di + ' (' + d.type + ') within 1.0 of fish #' + i); });
    (level.checkpoints || []).forEach((c, i) => { if (Math.hypot(d.x - c.x, d.z - c.z) < 1.0) err('decor #' + di + ' (' + d.type + ') within 1.0 of checkpoint #' + i); });
    if (Math.hypot(d.x - level.goal.x, d.z - level.goal.z) < 1.0) err('decor #' + di + ' (' + d.type + ') within 1.0 of the goal');
  });

  /* secrets: fishIndex in range (schema), secret fish's platform optional,
   * and the secret platform must not be the goal platform */
  (level.secrets || []).forEach((s) => {
    if (s.fishIndex === undefined) return; // lore-only secret: no fish to check
    const f = level.fish[s.fishIndex];
    if (!f) return; // schema already errors on out-of-range fishIndex
    const host = plats.findIndex((p) => {
      const r = rect(p);
      return f.x >= r.x0 && f.x <= r.x1 && f.z >= r.z0 && f.z <= r.z1 && Math.abs(f.y - (p.top + 1.0)) < 1.3;
    });
    if (host < 0) { err('secret ' + s.id + ': fish #' + s.fishIndex + ' sits on no platform'); return; }
    if (host === goalIdx) err('secret ' + s.id + ': secret fish sits on the goal platform — not a secret');
    const without = reachableSet(new Set([host]));
    if (goalIdx >= 0 && !without.has(goalIdx)) {
      err('secret ' + s.id + ': goal is unreachable without the secret platform — the secret is on the critical path');
    }
  });

  /* collapsing-gate expectation for this level */
  if (collapsing.size > 0 && goalIdx >= 0 && entryIdx >= 0) {
    const withoutCollapse = reachableSet(new Set(collapsing));
    const gated = !withoutCollapse.has(goalIdx);
    if (gated !== GATE[level.id]) {
      err('collapsing-gate mismatch: goal ' + (gated ? 'IS' : 'is NOT') +
        ' gated by collapsing platforms, expected ' + (GATE[level.id] ? 'gated' : 'not gated'));
    }
  }

  /* cross-file chain: entry pad == previous level's goal platform */
  if (prevLevel) {
    const prevGoalIdx = platformAt(prevLevel, prevLevel.goal.x, prevLevel.goal.z, prevLevel.goal.top);
    const prevGoal = prevGoalIdx >= 0 ? prevLevel.platforms[prevGoalIdx] : null;
    const entry = entryIdx >= 0 ? plats[entryIdx] : null;
    if (prevGoal && entry) {
      ['x', 'z', 'w', 'd', 'top'].forEach((k) => {
        if (Math.abs(prevGoal[k] - entry[k]) > 0.001) {
          err('entry pad mismatch vs previous goal platform: ' + k + ' ' + entry[k] + ' != ' + prevGoal[k]);
        }
      });
    }
  }
  return errs;
}

/* ---- run ---- */
let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('World 4 level validation (schema v1 + WS-F reachability)');
const levels = FILES.map((f) => JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, f), 'utf8')));
levels.forEach((lv, i) => {
  const errs = validateLevel(lv, i > 0 ? levels[i - 1] : null);
  check(lv.id + ' validates under schema v1 (' + lv.platforms.length + ' platforms, ' +
    lv.fish.length + ' fish, ' + (lv.hazards || []).length + ' hazards, ' +
    (lv.enemies || []).length + ' enemies, ' + lv.checkpoints.length + ' checkpoints, goal set)', () => {
    assert.deepEqual(errs, [], errs.join(' | '));
  });
  check(lv.id + ' has ' + EXPECTED_FISH[i] + ' fish, fishRequired 7', () => {
    assert.equal(lv.fish.length, EXPECTED_FISH[i]);
    assert.equal(lv.fishRequired, 7);
  });
});
check('world fish total is 25 (8 + 8 + 9)', () => {
  assert.equal(levels.reduce((n, lv) => n + lv.fish.length, 0), 25);
});
check('every level has exactly 2 checkpoints and 1 goal', () => {
  levels.forEach((lv) => {
    assert.equal(lv.checkpoints.length, 2, lv.id);
    assert.ok(lv.goal && isFinite(lv.goal.x) && isFinite(lv.goal.z), lv.id + ' has no goal');
  });
});
check('physics sanity: jumpMax(0) ~= 5.35, jumpMax(2.0) ~= 3.31, doubleMax(3.2) ~= 6.83', () => {
  assert.ok(Math.abs(jumpMax(0) - 5.35) < 0.05, 'jumpMax(0)=' + jumpMax(0));
  assert.ok(Math.abs(jumpMax(2.0) - 3.31) < 0.05, 'jumpMax(2.0)=' + jumpMax(2.0));
  assert.ok(doubleMax(3.2) > 6.5 && doubleMax(3.2) < 7.0, 'doubleMax(3.2)=' + doubleMax(3.2));
});

/* ---- sabotage tests: the validator must catch broken data ---- */
check('sabotage: unreachable fish is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.fish[0].y = 30;
  const errs = validateLevel(bad, null);
  assert.ok(errs.some((e) => e.includes('fish #0 unreachable')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: overlapping platforms are caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.platforms[2].z = -170; bad.platforms[2].x = -2; // shoved onto platform #1
  const errs = validateLevel(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('overlapping solid geometry')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: missing goal is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[2]));
  delete bad.goal;
  const errs = validateLevel(bad, levels[1]);
  assert.ok(errs.some((e) => e.includes('schema: goal must be')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: broken entry-pad chain is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.platforms[0].top = 9.9; // entry pad no longer matches level 1's goal platform
  bad.spawn.y = 9.9;
  const errs = validateLevel(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('entry pad mismatch')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: hazard covering a whole platform is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.platforms[3].w = 2; bad.platforms[3].d = 2; // shrink to 2x2; the centred spike leaves no safe point
  bad.hazards[0].x = 3; bad.hazards[0].z = -146;
  const errs = validateLevel(bad, null);
  assert.ok(errs.some((e) => e.includes('no safe standing point')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: fish on a collapsing platform is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[2]));
  bad.fish[0] = { x: -5, y: 2.9, z: -218 }; // onto collapsing platform #2
  const errs = validateLevel(bad, levels[1]);
  assert.ok(errs.some((e) => e.includes('sits on collapsing platform')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: secret on the critical path is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.fish[7] = { x: 0, y: 8.0, z: -161 }; // secret fish moved onto the goal platform
  const errs = validateLevel(bad, null);
  assert.ok(errs.some((e) => e.includes('not a secret') || e.includes('critical path')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: schema warning (floating fish) is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.fish.push({ x: 0, y: 30, z: -130 });
  const errs = validateLevel(bad, null);
  assert.ok(errs.some((e) => e.includes('schema warning')), 'no error raised: ' + errs.join(' | '));
});

console.log(failures === 0
  ? '\nWorld 4 levels: ALL CHECKS PASSED (3 levels, 25 fish, 6 checkpoints, 3 goals)'
  : '\nWorld 4 levels: ' + failures + ' CHECK(S) FAILED');
process.exitCode = failures ? 1 : 0;
