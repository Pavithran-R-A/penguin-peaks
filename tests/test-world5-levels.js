'use strict';
/* WS-W5 — World 5 (Blizzard Ridge) level validation, schema v1.
 * Validates src/levels/world5-level*.json in TWO layers:
 *  (1) schema v1 (src/levelFormat.js parseLevel): zero errors AND zero
 *      warnings (M4 per-level acceptance).
 *  (2) geometric/reachability validation, adapted from the W4 validator
 *      (test-world4-levels.js — same physics tables, same BFS, same
 *      0.92 comfort model and x1.0 live model), plus the World 5
 *      wind rules:
 *      - every wind/updraft hazard is well-formed and its lull
 *        (period - duration) is >= 2.5 s — the design floor, never
 *        shorter (task + breakdown);
 *      - every wind zone sits on a platform (its centre + top match a
 *        platform) and every updraft has a high ledge in its lift band
 *        ([zone.top+1, zone.top+6]);
 *      - checkpoint platforms are shelter OR outside every wind zone —
 *        a gust NEVER pushes the player off a checkpoint island;
 *      - enemies sit ONLY on shelter platforms (wind + enemy is never
 *        a double hazard on the same jump);
 *      - a fish inside a wind zone is >= 1.5u from the platform edge
 *        in the wind direction (it must stay collectible in a gust);
 *      - the 1-second drift rule: a gust's steady drift from a
 *        platform's centre (strength/36 u/s grounded — the input accel
 *        and ground friction compound, measured in test-w5-mechanics:
 *        0.97u over 100 frames at strength 18 — plus a 0.4u transient)
 *        must fit inside the platform's half-extent in the wind
 *        direction, so idling through one gust never carries the
 *        player off;
 *      - gaps <= 5.5u: every platform (except secret ledges and the
 *        goal island) has a next step north within 5.5u — the
 *        challenge is timing, not distance;
 *      - the designated lull-only jumps (L2 #2->#3, 4.7u into a
 *        headwind; L3 #7->#8, 4.6u diagonal against an east wind) clear
 *        on a single jump in a lull and FAIL on a single jump against
 *        the gust (measured wind effect: +/-1.02u at strength 18,
 *        test-w5-mechanics; a double jump bypasses both, by design —
 *        mastery, not a defect);
 *      - cross-file chain: L2's entry pad == L1's goal platform,
 *        L3's entry pad == L2's goal platform, and L1's entry pad ==
 *        World 4 Level 3's goal platform (the worlds chain).
 * Also runs sabotage tests: deliberately broken in-memory copies must
 * each be caught, proving the validator is not vacuous.
 * Usage: node tests/test-world5-levels.js (wired into run-all.js as world5).
 */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { parseLevel } = require('../src/levelFormat');

const LEVELS_DIR = path.join(__dirname, '..', 'src', 'levels');
const FILES = ['world5-level1-first-gust.json', 'world5-level2-shelter-run.json',
  'world5-level3-whiteout-pass.json'];
const EXPECTED_FISH = [8, 9, 9];
const EXPECTED_REQUIRED = [7, 8, 7];
const EXPECTED_CRABS = [1, 2, 3];
/* Designated lull-only jumps: [fromPlatform, toPlatform] (the wind
 * zone covering the landing platform makes the jump fail in a gust;
 * its strength is read from the actual hazard, not hardcoded here). */
const LULL_ONLY = {
  'world5-level2-shelter-run': [[2, 3]],
  'world5-level3-whiteout-pass': [[7, 8]],
};
const W5_THEME = {
  fog: 0xdfe9f2, skyTop: 0xe8f2fa, skyBottom: 0x8fa8c0,
  sunColor: 0xffe0a0, hemiSky: 0xdceaf5, hemiGround: 0x5a6a7a,
  music: 'blizzard-ridge', ambience: 'howling-wind',
};

/* ---- engine physics (app/index.html at base 5d31d4a; same as W4) ---- */
const SPEED = 7.2, GRAV = 26, JUMP = 10.5, SAFETY = 0.92;
function jumpMax(rise) {
  const disc = 110.25 - 52 * rise; // JUMP^2 - 2*GRAV*rise
  if (disc < 0) return -1;
  return SAFETY * SPEED * (JUMP + Math.sqrt(disc)) / GRAV;
}
function doubleMax(rise) { // double jump: total height 2.12 + 1.87 = 3.99; ceiling 4.59
  if (rise > 4.59) return -1;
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

/* ---- measured jump tables (proof-w4.cjs micro section, apex-timed) ---- */
const DD_TABLE = [[-6.0, 17.32], [-4.8, 16.96], [-4.7, 16.96], [-4.4, 16.84], [-3.0, 16.24], [-2.8, 16.24], [-2.7, 16.12], [-2.2, 16.00], [-1.8, 15.76], [-0.8, 15.40], [0, 15.04], [1.4, 14.20], [2.0, 13.84], [3.0, 12.86], [3.4, 12.35], [3.8, 11.42], [4.59, 11.42]];
const DASH_TABLE = [[-6.0, 13.96], [-4.8, 13.60], [-4.7, 13.48], [-4.4, 13.36], [-3.0, 12.88], [-2.8, 12.76], [-2.7, 12.64], [-2.2, 12.52], [-1.8, 12.28], [-0.8, 11.68], [0, 11.20], [1.4, 9.97], [2.0, 8.36]];
const DOUBLE_TABLE = [[-6.0, 11.88], [-4.8, 11.52], [-4.7, 11.40], [-4.4, 11.40], [-3.0, 10.80], [-2.8, 10.80], [-2.7, 10.68], [-2.2, 10.56], [-1.8, 10.32], [-0.8, 9.96], [0, 9.48], [1.4, 8.76], [2.0, 8.28], [3.0, 7.44], [3.4, 6.96], [3.8, 5.88], [4.59, 5.88]];
const SINGLE_TABLE = [[-6.0, 8.52], [-4.8, 8.16], [-4.7, 8.04], [-4.4, 7.92], [-3.0, 7.44], [-2.8, 7.32], [-2.7, 7.20], [-2.2, 6.96], [-1.8, 6.84], [-0.8, 6.24], [0, 5.76], [1.4, 4.44], [2.0, 3.24]];
function interpTable(table, h, ceiling) {
  if (h > ceiling) return -1;
  const top = table[table.length - 1];
  if (h >= top[0]) {
    if (ceiling <= top[0]) return top[1];
    return top[1] * (ceiling - h) / (ceiling - top[0]);
  }
  const bot = table[0];
  if (h <= bot[0]) return Math.min(bot[1] + 2.0, bot[1] + 0.3 * (bot[0] - h));
  for (let i = 0; i < table.length - 1; i++) {
    const a = table[i], b = table[i + 1];
    if (h >= a[0] && h <= b[0]) return a[1] + (b[1] - a[1]) * (h - a[0]) / (b[0] - a[0]);
  }
  return -1;
}
function doubleDashMax(rise) {
  const v = interpTable(DD_TABLE, rise, 4.59);
  return v < 0 ? -1 : SAFETY * v;
}
function doubleDashLive(rise) { return interpTable(DD_TABLE, rise, 4.59); }
function dashLive(rise) { return interpTable(DASH_TABLE, rise, 2.03); }
function doubleLive(rise) {
  const m = interpTable(DOUBLE_TABLE, rise, 4.59);
  const a = doubleMax(rise);
  const ac = a < 0 ? -1 : a / SAFETY;
  return Math.max(m, ac);
}
function singleLive(rise) {
  if (rise >= 0) {
    const a = jumpMax(rise);
    return a < 0 ? -1 : a / SAFETY;
  }
  const m = interpTable(SINGLE_TABLE, rise, 2.03);
  const a = dropMax(-rise);
  return Math.max(m, a / SAFETY);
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
function positions(p) {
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
function platformAt(level, x, z, y) {
  for (let i = 0; i < level.platforms.length; i++) {
    const p = level.platforms[i];
    const r = rect(p);
    if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 && Math.abs(y - p.top) < 0.001) return i;
  }
  return -1;
}
/* Wind direction (degrees, 0=+x east, 90=-z north, 180=-x, 270=+z south)
 * as a unit vector in plan view. */
function windVec(direction) {
  const r = direction * Math.PI / 180;
  return { x: Math.cos(r), z: -Math.sin(r) };
}
/* The zone rect of a wind/updraft hazard. */
function zoneRect(hz) {
  return { x0: hz.x - hz.w / 2, x1: hz.x + hz.w / 2, z0: hz.z - hz.d / 2, z1: hz.z + hz.d / 2 };
}
/* Is platform p inside the wind zone's rect AND y-band? */
function platformInZone(p, hz) {
  const r = zoneRect(hz);
  const pr = rect(p);
  return rectsOverlap(r, pr) && p.top >= hz.top - 1.5 && p.top <= hz.top + 6;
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

  /* World 5 identity (music/ambience live INSIDE theme — applyTheme
     reads theme.music; a top-level field would be ignored). */
  if (level.world !== 5) err('world must be 5, got ' + level.world);
  Object.keys(W5_THEME).forEach((k) => {
    if (level.theme[k] !== W5_THEME[k]) err('theme.' + k + ' must be ' + JSON.stringify(W5_THEME[k]) + ', got ' + JSON.stringify(level.theme[k]));
  });
  if (!Array.isArray(level.mechanics) || !level.mechanics.includes('wind')) err('mechanics must include wind');

  /* entry platform (holds the spawn) and goal platform */
  const entryIdx = platformAt(level, level.spawn.x, level.spawn.z, level.spawn.y);
  if (entryIdx < 0) err('spawn is not on any platform');
  const goalIdx = platformAt(level, level.goal.x, level.goal.z, level.goal.top);
  if (goalIdx < 0) err('goal is not on any platform (schema should have caught this)');
  const goalPlat = goalIdx >= 0 ? plats[goalIdx] : null;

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

  /* no overlapping solid geometry */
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

  /* reachability BFS (0.92 comfort model; live model for gates) */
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
      if (rise <= 4.59 && bestGap <= doubleMax(rise)) return 'double';
      if (rise <= 2.0 && bestGap <= dashMax(rise)) return 'dash';
      if (rise <= 4.59 && bestGap <= doubleDashMax(rise)) return 'doubleDash';
    } else {
      if (bestGap <= dropMax(-rise)) return 'drop';
      if (bestGap <= doubleMax(rise)) return 'doubleDrop';
      if (bestGap <= SAFETY * interpTable(DASH_TABLE, rise, 2.03)) return 'dashDrop';
      if (bestGap <= doubleDashMax(rise)) return 'doubleDashDrop';
    }
    return null;
  }
  function edgeKindLive(a, b) {
    let bestGap = Infinity;
    for (const pa of positions(a)) for (const pb of positions(b)) {
      bestGap = Math.min(bestGap, rectGap(
        rect({ x: pa.x, z: pa.z, w: a.w, d: a.d }), rect({ x: pb.x, z: pb.z, w: b.w, d: b.d })));
    }
    const rise = b.top - a.top;
    if (bestGap <= 0.05 && rise <= 0.55 && rise >= -0.55) return 'walk';
    if (rise >= 0) {
      if (bestGap <= singleLive(rise)) return 'jump';
      if (bestGap <= doubleLive(rise)) return 'double';
      if (bestGap <= dashLive(rise)) return 'dash';
      if (bestGap <= doubleDashLive(rise)) return 'doubleDash';
    } else {
      if (bestGap <= singleLive(rise)) return 'drop';
      if (bestGap <= doubleLive(rise)) return 'doubleDrop';
      if (bestGap <= dashLive(rise)) return 'dashDrop';
      if (bestGap <= doubleDashLive(rise)) return 'doubleDashDrop';
    }
    return null;
  }
  function reachableSet(excludes, live) {
    const kind = live ? edgeKindLive : edgeKind;
    const reach = new Set([entryIdx]);
    const queue = [entryIdx];
    while (queue.length) {
      const cur = queue.shift();
      for (let i = 0; i < plats.length; i++) {
        if (reach.has(i) || (excludes && excludes.has(i))) continue;
        if (kind(plats[cur], plats[i])) { reach.add(i); queue.push(i); }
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
      if (p.move) {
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

  /* ---- World 5 wind rules ---- */
  const windHazards = (level.hazards || []).filter((h) => h.type === 'wind' || h.type === 'updraft');
  const secretHosts = new Set();
  (level.secrets || []).forEach((s) => {
    if (s.fishIndex === undefined) return;
    const f = level.fish[s.fishIndex];
    if (!f) return;
    const host = plats.findIndex((p) => {
      const r = rect(p);
      return f.x >= r.x0 && f.x <= r.x1 && f.z >= r.z0 && f.z <= r.z1 && Math.abs(f.y - (p.top + 1.0)) < 1.3;
    });
    if (host >= 0) secretHosts.add(host);
  });
  windHazards.forEach((hz, hi) => {
    const lull = hz.period - hz.duration;
    if (lull < 2.5 - 0.001) {
      err('wind hazard #' + hi + ': lull is ' + lull.toFixed(2) + 's — the design floor is 2.5s, never shorter');
    }
    /* the zone must sit on a platform. A ground wind's centre + top
     * match its platform; an updraft spans a gap, so its rect must
     * overlap a launch platform at the zone's top instead. */
    if (hz.type === 'wind') {
      const host = platformAt(level, hz.x, hz.z, hz.top);
      if (host < 0) err('wind hazard #' + hi + ' sits on no platform (centre ' + hz.x + ',' + hz.z + ' top ' + hz.top + ')');
    } else {
      const launch = plats.some((p) => {
        const r = rect(p);
        const zr = zoneRect(hz);
        return Math.abs(p.top - hz.top) < 0.5 && rectsOverlap(r, zr);
      });
      if (!launch) err('updraft hazard #' + hi + ': no launch platform at top ' + hz.top + ' overlapping the zone rect');
    }
    if (hz.type === 'updraft') {
      /* a high ledge must sit in the lift band, overlapping the zone rect */
      const ledge = plats.some((p) => {
        const r = rect(p);
        const zr = zoneRect(hz);
        return p.top >= hz.top + 1 && p.top <= hz.top + 6 && rectsOverlap(r, zr);
      });
      if (!ledge) err('updraft hazard #' + hi + ': no platform top in the lift band [' + (hz.top + 1) + ', ' + (hz.top + 6) + '] overlapping the zone');
    }
  });
  /* checkpoint platforms: shelter, or outside every wind zone */
  (level.checkpoints || []).forEach((c, i) => {
    const host = platformAt(level, c.x, c.z, c.top);
    if (host < 0) return; // already reported above
    const p = plats[host];
    const exposed = windHazards.some((hz) => hz.type === 'wind' && platformInZone(p, hz));
    if (exposed && !p.shelter) {
      err('checkpoint #' + i + ' sits on windy platform #' + host + ' which is not a shelter — a gust could push the player off the checkpoint island');
    }
  });
  /* enemies: ONLY on shelter platforms */
  (level.enemies || []).forEach((e, ei) => {
    const host = platformAt(level, e.x, e.z, e.top);
    if (host < 0) return; // the enemy-envelope check below reports it
    if (!plats[host].shelter) {
      err('enemy #' + ei + ' is on platform #' + host + ', which is not a shelter — wind + enemy must never be a double hazard');
    }
  });
  /* fish inside a wind zone: >= 1.5u from the platform edge in the wind direction */
  level.fish.forEach((f, i) => {
    const host = plats.findIndex((p) => {
      const r = rect(p);
      return f.x >= r.x0 && f.x <= r.x1 && f.z >= r.z0 && f.z <= r.z1 && Math.abs(f.y - (p.top + 1.0)) < 1.3;
    });
    if (host < 0) return;
    const p = plats[host], r = rect(p);
    windHazards.forEach((hz) => {
      if (hz.type !== 'wind' || !platformInZone(p, hz)) return;
      const v = windVec(hz.direction);
      const dist = v.x > 0.5 ? r.x1 - f.x : v.x < -0.5 ? f.x - r.x0 : v.z > 0.5 ? r.z1 - f.z : f.z - r.z0;
      if (dist < 1.5) {
        err('fish #' + i + ' is only ' + dist.toFixed(2) + 'u from the ' +
          (v.x > 0.5 ? 'east' : v.x < -0.5 ? 'west' : v.z > 0.5 ? 'south' : 'north') +
          ' edge of platform #' + host + ' in a wind zone — needs >= 1.5u');
      }
    });
  });
  /* 1-second drift rule: a gust's steady grounded drift from the platform
   * centre (strength/36 u/s + 0.4u transient) must fit inside the
   * platform's half-extent in the wind direction. */
  plats.forEach((p, i) => {
    if (p.shelter) return;
    windHazards.forEach((hz) => {
      if (hz.type !== 'wind' || !platformInZone(p, hz)) return;
      const v = windVec(hz.direction);
      const half = Math.abs(v.x) > 0.5 ? p.w / 2 : p.d / 2;
      const drift = hz.strength / 36 + 0.4;
      if (drift >= half) {
        err('platform #' + i + ': 1s gust drift ' + drift.toFixed(2) + 'u >= half-extent ' +
          half.toFixed(2) + 'u in the wind direction — idling through a gust could carry the player off');
      }
    });
  });
  /* gaps <= 5.5u: every platform except secret ledges and the goal island
   * has a next step north within 5.5u. */
  plats.forEach((p, i) => {
    if (i === goalIdx || secretHosts.has(i)) return;
    const hasStep = plats.some((q, j) => j !== i && q.z < p.z - 0.5 && rectGap(rect(p), rect(q)) <= 5.5);
    if (!hasStep) err('platform #' + i + ' has no next step north within 5.5u — the challenge is timing, not distance');
  });
  /* designated lull-only jumps: single jump clears in a lull, fails
   * against the gust (measured wind effect +/-1.02u at strength 18,
   * test-w5-mechanics; scaled linearly with the ACTUAL hazard
   * strength covering the landing platform). */
  (LULL_ONLY[level.id] || []).forEach(([a, b]) => {
    const pa = plats[a], pb = plats[b];
    const gap = rectGap(rect(pa), rect(pb));
    const rise = pb.top - pa.top;
    const lullRange = singleLive(rise);
    if (lullRange < 0 || gap > lullRange) {
      err('lull-only jump #' + a + '->#' + b + ': gap ' + gap.toFixed(2) + 'u exceeds the single-jump lull range ' +
        (lullRange < 0 ? 'unreachable' : lullRange.toFixed(2) + 'u') + ' — the intended lull crossing is impossible');
    }
    const hz = windHazards.find((h) => h.type === 'wind' && platformInZone(pb, h));
    if (!hz) {
      err('lull-only jump #' + a + '->#' + b + ': no wind zone covers the landing platform — the jump is not wind-gated at all');
      return;
    }
    const gustRange = lullRange - (hz.strength / 18) * 1.02;
    /* the component of the gap in the wind direction is what the gust
     * shortens: for a headwind along z it is the z-gap, for a crosswind
     * along x it is the x-gap. */
    const v = windVec(hz.direction);
    const rA = rect(pa), rB = rect(pb);
    const windGap = Math.abs(v.x) > 0.5
      ? Math.max(rA.x0 - rB.x1, rB.x0 - rA.x1, 0)
      : Math.max(rA.z0 - rB.z1, rB.z0 - rA.z1, 0);
    if (gustRange >= windGap) {
      err('lull-only jump #' + a + '->#' + b + ': gust range ' + gustRange.toFixed(2) +
        'u still clears the wind-direction gap ' + windGap.toFixed(2) +
        'u — the jump is not lull-only (strength ' + hz.strength + ' too weak or gap too small)');
    }
  });

  /* hazards (non-wind): on a platform, safe standing point */
  (level.hazards || []).forEach((h, hi) => {
    if (h.type === 'wind' || h.type === 'updraft' || h.type === 'collapsing-ice') return;
    const host = platformAt(level, h.x, h.z, h.top);
    if (host < 0) { err('hazard #' + hi + ' (' + h.type + ') sits on no platform'); return; }
    const hp = plats[host];
    const r = rect(hp);
    let safe = false;
    for (let sx = r.x0 + 0.3; sx <= r.x1 - 0.3 + 0.001; sx += 0.5) {
      for (let sz = r.z0 + 0.3; sz <= r.z1 - 0.3 + 0.001; sz += 0.5) {
        const near = (level.hazards || []).some((h2) => h2.type !== 'collapsing-ice' && h2.type !== 'wind' && h2.type !== 'updraft' &&
          Math.abs(h2.top - hp.top) < 0.5 && Math.hypot(sx - h2.x, sz - h2.z) < 1.2);
        if (!near) safe = true;
      }
    }
    if (!safe) err('no safe standing point on platform #' + host + ' (hazard covers it)');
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

  /* decor: inside bounds, clear of fish, checkpoints and the goal */
  (level.decor || []).forEach((d, di) => {
    if (Math.abs(d.x) > 14 || d.z > 9) err('decor #' + di + ' outside world bounds');
    level.fish.forEach((f, i) => { if (Math.hypot(d.x - f.x, d.z - f.z) < 1.0) err('decor #' + di + ' (' + d.type + ') within 1.0 of fish #' + i); });
    (level.checkpoints || []).forEach((c, i) => { if (Math.hypot(d.x - c.x, d.z - c.z) < 1.0) err('decor #' + di + ' (' + d.type + ') within 1.0 of checkpoint #' + i); });
    if (Math.hypot(d.x - level.goal.x, d.z - level.goal.z) < 1.0) err('decor #' + di + ' (' + d.type + ') within 1.0 of the goal');
  });

  /* secrets: fishIndex in range (schema), secret fish's platform optional,
   * and the secret platform must not be the goal platform or on the
   * critical path (live model). */
  (level.secrets || []).forEach((s) => {
    if (s.fishIndex === undefined) return;
    const f = level.fish[s.fishIndex];
    if (!f) return;
    const host = plats.findIndex((p) => {
      const r = rect(p);
      return f.x >= r.x0 && f.x <= r.x1 && f.z >= r.z0 && f.z <= r.z1 && Math.abs(f.y - (p.top + 1.0)) < 1.3;
    });
    if (host < 0) { err('secret ' + s.id + ': fish #' + s.fishIndex + ' sits on no platform'); return; }
    if (host === goalIdx) err('secret ' + s.id + ': secret fish sits on the goal platform — not a secret');
    const without = reachableSet(new Set([host]), true);
    if (goalIdx >= 0 && !without.has(goalIdx)) {
      err('secret ' + s.id + ': goal is unreachable without the secret platform — the secret is on the critical path');
    }
  });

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

console.log('World 5 level validation (schema v1 + wind rules + reachability)');
const levels = FILES.map((f) => JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, f), 'utf8')));
const w4l3 = JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, 'world4-level3.json'), 'utf8'));
levels.forEach((lv, i) => {
  const prev = i > 0 ? levels[i - 1] : w4l3; // L1 chains from World 4's goal island
  const errs = validateLevel(lv, prev);
  check(lv.id + ' validates under schema v1 (' + lv.platforms.length + ' platforms, ' +
    lv.fish.length + ' fish, ' + (lv.hazards || []).length + ' hazards, ' +
    (lv.enemies || []).length + ' enemies, ' + lv.checkpoints.length + ' checkpoints, goal set)', () => {
    assert.deepEqual(errs, [], errs.join(' | '));
  });
  check(lv.id + ' has ' + EXPECTED_FISH[i] + ' fish, fishRequired ' + EXPECTED_REQUIRED[i] +
    ', ' + EXPECTED_CRABS[i] + ' crab(s), ' + (lv.secrets || []).length + ' secret(s)', () => {
    assert.equal(lv.fish.length, EXPECTED_FISH[i]);
    assert.equal(lv.fishRequired, EXPECTED_REQUIRED[i]);
    assert.equal((lv.enemies || []).length, EXPECTED_CRABS[i]);
    assert.equal((lv.secrets || []).length, i === 2 ? 2 : 1);
  });
});
check('world fish total is 26 (8 + 9 + 9)', () => {
  assert.equal(levels.reduce((n, lv) => n + lv.fish.length, 0), 26);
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
check('physics sanity: doubleDashMax(0) ~= 13.84, (2.0) ~= 12.73, live(4.6) = -1', () => {
  assert.ok(Math.abs(doubleDashMax(0) - 13.84) < 0.05, 'doubleDashMax(0)=' + doubleDashMax(0));
  assert.ok(Math.abs(doubleDashMax(2.0) - 12.73) < 0.05, 'doubleDashMax(2.0)=' + doubleDashMax(2.0));
  assert.strictEqual(doubleDashLive(4.6), -1, 'doubleDashLive(4.6)=' + doubleDashLive(4.6));
});
check('wind sanity: lull-only jumps clear in a lull and fail in a gust (model)', () => {
  // L2 #2->#3: gap 4.7, single-jump lull range ~5.67, gust range ~4.31.
  assert.ok(singleLive(0.2) > 4.7, 'lull range ' + singleLive(0.2).toFixed(2) + ' must clear 4.7');
  assert.ok(singleLive(0.2) - (24 / 18) * 1.02 < 4.7, 'gust range must NOT clear 4.7');
  // L3 #7->#8: x-gap 4.5, single-jump lull range ~5.67, gust x-range ~4.09.
  assert.ok(singleLive(0.2) - (28 / 18) * 1.02 < 4.5, 'gust x-range must NOT clear 4.5');
});

/* ---- sabotage tests: the validator must catch broken data ---- */
check('sabotage: unreachable fish is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.fish[0].y = 30;
  const errs = validateLevel(bad, w4l3);
  assert.ok(errs.some((e) => e.includes('fish #0 unreachable')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: overlapping platforms are caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.platforms[2].z = -636; bad.platforms[2].x = 0; // shoved onto platform #1 (0,−636) — WS-REZ: was −329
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
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.platforms[4].w = 2; bad.platforms[4].d = 2; // shrink to 2x2; the centred spike leaves no safe point
  bad.hazards[3].x = 5; bad.hazards[3].z = -659; // onto platform #4 (5,−659) — WS-REZ: was −352
  const errs = validateLevel(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('no safe standing point')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: secret on the critical path is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.fish[7] = { x: 0, y: 13.4, z: -627 }; // secret fish moved onto the goal platform (0,−627) — WS-REZ: was −320
  const errs = validateLevel(bad, w4l3);
  assert.ok(errs.some((e) => e.includes('not a secret') || e.includes('critical path')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: schema warning (floating fish) is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.fish.push({ x: 0, y: 30, z: -282 });
  const errs = validateLevel(bad, w4l3);
  assert.ok(errs.some((e) => e.includes('schema warning')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a lull shorter than 2.5s is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[2]));
  bad.hazards[0].period = 4.0; // lull 4.0 - 2.0 = 2.0s < 2.5s floor
  const errs = validateLevel(bad, levels[1]);
  assert.ok(errs.some((e) => e.includes('lull is 2.00s')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a checkpoint on a windy non-shelter platform is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.checkpoints[0] = { x: -4, top: 11.2, z: -604 }; // onto platform #4 (wind Z2, not a shelter) — WS-REZ: was −297
  const errs = validateLevel(bad, w4l3);
  assert.ok(errs.some((e) => e.includes('checkpoint #0') && e.includes('not a shelter')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: an enemy on a non-shelter platform is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.platforms[2].shelter = false; // the alcove loses its shelter; the crab stays
  const errs = validateLevel(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('enemy #0') && e.includes('not a shelter')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a lull-only jump made gust-possible is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.hazards[1].strength = 12; // headwind too weak: gust range 5.67-0.68=4.99 > 4.7 gap
  const errs = validateLevel(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('lull-only jump') && e.includes('not lull-only')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a fish too close to the windward edge is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.fish[0].z = -592; // 0.5u from the north edge of the windy bridge — WS-REZ: was −285
  const errs = validateLevel(bad, w4l3);
  assert.ok(errs.some((e) => e.includes('fish #0') && e.includes('edge')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a gap over 5.5u with no next step is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.platforms[6].x = 11; // shove platform #6 east: #5->#6 gap becomes 5.85u
  bad.fish[5].x = 11; // keep its fish on it
  const errs = validateLevel(bad, w4l3);
  assert.ok(errs.some((e) => e.includes('no next step north within 5.5u')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: an updraft with no ledge in its lift band is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.platforms[7].top = 20.0; // high ledge raised out of the [14.6, 19.6] lift band
  bad.fish[6].y = 21.0;
  const errs = validateLevel(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('no platform top in the lift band')), 'no error raised: ' + errs.join(' | '));
});

console.log(failures === 0
  ? '\nWorld 5 levels: ALL CHECKS PASSED (3 levels, 26 fish, 6 checkpoints, 3 goals, 6 crabs)'
  : '\nWorld 5 levels: ' + failures + ' CHECK(S) FAILED');
process.exitCode = failures ? 1 : 0;
