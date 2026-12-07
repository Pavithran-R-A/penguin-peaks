'use strict';
/* WS-CAMP78 — World 8 (The Last Summit) level validation, schema v1 / v1.1.
 * Validates src/levels/world8-level*.json in TWO layers:
 *  (1) schema (src/levelFormat.js parseLevel): zero errors AND zero
 *      warnings (M4 per-level acceptance). L1/L3 are formatVersion 1
 *      (no puzzles); L2 is 1.1 (it carries a `puzzles` array).
 *  (2) geometric/reachability validation, adapted from the W6/W7
 *      validators (same physics tables, same 0.92 comfort model and
 *      x1.0 live model), plus the World 8 rules:
 *      - RUNE-AWARE BFS (as W6/W7): reachability over (platform,
 *        litMask) states; a rune lights when its host platform is
 *        reached AND every smaller-order rune is already lit. (L2
 *        only; vacuous on L1/L3. As in W7 L3, L2's rune order is a
 *        soft guide, not a hard gate — the #1->#3 and #3->#5
 *        double+dash edges bypass seg-a/seg-b, so a reversed order
 *        does not deadlock; only the 1..N contiguity is enforced.)
 *      - WIND rules (as W5, L1 only): every wind hazard's lull
 *        (period - duration) is >= 2.5s; the zone sits on a platform;
 *        checkpoint platforms are shelter OR outside every wind zone;
 *        enemies sit ONLY on shelter platforms; a fish inside a wind
 *        zone is >= 1.5u from the platform edge in the wind
 *        direction; the 1-second gust drift (strength/36 + 0.4u)
 *        fits inside the platform's half-extent in the wind
 *        direction.
 *      - DOUBLE-JUMP-ONLY secrets (as W7): from any platform
 *        reachable without a secret platform, no single-jump / dash /
 *        walk / drop edge may reach a secret host — only a
 *        double-family edge — and the 0.55 landing tolerance is
 *        accounted for (a 2.5-rise ledge is single-jumpable live).
 *        Every W8 secret ledge rises 3.0 above every main-route
 *        platform that can see it. (This check caught a real flaw
 *        in W7 L3 during development: its first secret ledge rose
 *        only 2.6 above the goal island.)
 *      - gaps <= 6.0u (the W7/W8 design bound, WORLD_DESIGNS.md):
 *        every platform except secret ledges and the goal island
 *        has a neighbouring platform within 6.0u in either
 *        direction — no platform is stranded by distance.
 *      - crabs: patrol envelope inside the host platform (0.6
 *        margin). (No wisps in World 8; the wisp-vs-checkpoint rule
 *        is carried over verbatim and is vacuous here.)
 *      - cross-file chain: L1's entry pad == World 7 Level 3's goal
 *        platform, L2's == L1's, L3's == L2's.
 *      - L3 is the victory lap: every route step is a single jump
 *        or a walk — no double jump, no dash, no hazard is needed
 *        to reach the summit.
 * Fish totals: 8 + 9 + 10 = 27 entries (7 + 7 + 8 non-secret +
 * 5 secrets); fishRequired is every non-secret fish on each level
 * (7 / 7 / 8) — the campaign total after W8 is 207 of 207.
 * Also runs sabotage tests: deliberately broken in-memory copies must
 * each be caught, proving the validator is not vacuous.
 * Usage: node tests/test-world8-levels.js (wired into run-all.js as world8).
 */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { parseLevel } = require('../src/levelFormat');

const LEVELS_DIR = path.join(__dirname, '..', 'src', 'levels');
const FILES = ['world8-level1-the-long-climb.json', 'world8-level2-auroras-farewell.json',
  'world8-level3-the-summit.json'];
const EXPECTED_FISH = [8, 9, 10];
const EXPECTED_REQUIRED = [7, 7, 8];
const EXPECTED_CRABS = [2, 3, 3];
const EXPECTED_WISPS = [0, 0, 0];
const EXPECTED_SECRETS = [1, 2, 2];
const EXPECTED_COLLAPSING = [0, 0, 0];
const EXPECTED_FORMAT = [1, 1.1, 1];
/* Mechanics each level must list (the teach/rune/finale identity). */
const MECH_REQUIRED = {
  'world8-level1-the-long-climb': ['wind', 'slippery'],
  'world8-level2-auroras-farewell': ['rune', 'dash'],
  'world8-level3-the-summit': ['doubleJump'],
};
/* Per-level themes: the dawn brightens across the world — L1 sunset
 * recall, L2 golden hour, L3 the brightest frame in the game.
 * (Decimal values are the JSON theme values, copied verbatim.) */
const THEMES = [
  {
    fog: 16752228, skyTop: 16752228, skyBottom: 8370408,
    sunColor: 16757575, hemiSky: 16767392, hemiGround: 8370408,
    music: 'the-last-summit', ambience: 'dawn-wind',
  },
  {
    fog: 16767370, skyTop: 16767370, skyBottom: 8370408,
    sunColor: 16761963, hemiSky: 16771520, hemiGround: 8370408,
    music: 'the-last-summit', ambience: 'dawn-wind',
  },
  {
    fog: 16774096, skyTop: 16774096, skyBottom: 10473712,
    sunColor: 16767370, hemiSky: 16777215, hemiGround: 10473712,
    music: 'the-last-summit', ambience: 'dawn-wind',
  },
];
const MAX_GAP = 6.0; /* W7/W8 design bound: gaps <= 6u chained */

/* ---- engine physics (app/index.html; same as W4/W5/W6) ---- */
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
 * as a unit vector in plan view (as W5). */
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

/* ---- edge kinds (top-level so the design checks can reuse them) ----
 * edgeKind is the 0.92 COMFORT model; edgeKindLive is the x1.0 LIVE
 * (gate) model. A gate verdict must use the live model: the discounted
 * model can pass a gate the engine bypasses. */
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
const DOUBLE_FAMILY = ['double', 'doubleDash', 'doubleDrop', 'doubleDashDrop'];
/* Landing-tolerance single jump (engine app/index.html line 4674:
 * `p.top<=footY+0.55` — a platform whose top is at most 0.55 above
 * the penguin's feet is a landing candidate). A single jump tops out
 * at apex 2.12, so it can land on a platform at rise r (0 < r <= 2.67)
 * if the horizontal gap fits the time to reach height r - 0.55 on the
 * way down — jumpMax(r - 0.55) — and a single jump + dash extends
 * that by the dash distance, dashMax(r - 0.55). The comfort model's
 * jumpMax(rise) does NOT include the tolerance (it returns -1 for
 * rise 2.5), so the plain edgeKind would call a 2.5-rise ledge
 * "double" while the live engine single-jumps it — the W6 lesson.
 * This helper is used ONLY by the secret double-only check, where
 * the tolerance is the whole question; the main BFS keeps the
 * conservative W6-validated model. */
function toleranceSingleKind(a, b) {
  let bestGap = Infinity;
  for (const pa of positions(a)) for (const pb of positions(b)) {
    bestGap = Math.min(bestGap, rectGap(
      rect({ x: pa.x, z: pa.z, w: a.w, d: a.d }), rect({ x: pb.x, z: pb.z, w: b.w, d: b.d })));
  }
  const rise = b.top - a.top;
  if (rise <= 0 || rise > 2.67) return null;
  if (bestGap <= jumpMax(rise - 0.55)) return 'jump';
  if (bestGap <= dashMax(rise - 0.55)) return 'dash';
  return null;
}

/* ---- the validator: returns an array of error strings (empty = valid) ---- */
function validateLevel(level, prevLevel) {
  const errs = [];
  const err = (m) => errs.push(level.id + ': ' + m);
  const plats = level.platforms;

  /* schema first: errors AND warnings both fail (M4 acceptance) */
  const schema = parseLevel(JSON.parse(JSON.stringify(level)));
  if (!schema.ok) { schema.errors.forEach((e) => err('schema: ' + e)); return errs; }
  if (schema.warnings.length) { schema.warnings.forEach((w) => err('schema warning: ' + w)); }

  /* World 8 identity (music/ambience live INSIDE theme — applyTheme
     reads theme.music; a top-level field would be ignored, PP-46).
     Each level has its own dawn theme (brightening L1 -> L3). */
  if (level.world !== 8) err('world must be 8, got ' + level.world);
  if (level.formatVersion !== EXPECTED_FORMAT[level.level - 1]) {
    err('formatVersion must be ' + EXPECTED_FORMAT[level.level - 1] + ' (L1/L3 carry no puzzles, L2 does), got ' + level.formatVersion);
  }
  Object.keys(THEMES[level.level - 1]).forEach((k) => {
    if (level.theme[k] !== THEMES[level.level - 1][k]) err('theme.' + k + ' must be ' + JSON.stringify(THEMES[level.level - 1][k]) + ', got ' + JSON.stringify(level.theme[k]));
  });
  (MECH_REQUIRED[level.id] || []).forEach((m) => {
    if (!Array.isArray(level.mechanics) || !level.mechanics.includes(m)) err('mechanics must include ' + m);
  });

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

  /* ---- World 8 wind rules (as W5; vacuous on levels without wind) ---- */
  const windHazards = (level.hazards || []).filter((h) => h.type === 'wind' || h.type === 'updraft');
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
  /* enemies: ONLY on shelter platforms (in a wind level — wind + enemy
   * must never be a double hazard). On windless levels this is vacuous:
   * the check only fires when a wind hazard exists at all. */
  if (windHazards.length > 0) {
    (level.enemies || []).forEach((e, ei) => {
      const host = platformAt(level, e.x, e.z, e.top);
      if (host < 0) return; // the enemy-envelope check below reports it
      if (!plats[host].shelter) {
        err('enemy #' + ei + ' is on platform #' + host + ', which is not a shelter — wind + enemy must never be a double hazard');
      }
    });
  }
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

  /* ---- World 7 rune rules (as W6; vacuous on levels without runes) ---- */
  const runes = level.puzzles || [];
  const runeById = {};
  runes.forEach((r) => { runeById[r.id] = r; });
  const runeHost = runes.map((r) => platformAt(level, r.x, r.z, r.top));
  runes.forEach((r, i) => {
    if (runeHost[i] < 0) err('rune "' + r.id + '" sits on no platform (at ' + r.x + ',' + r.top + ',' + r.z + ')');
    if (!Array.isArray(r.lights) || r.lights.length < 1) err('rune "' + r.id + '" lights no segment — a rune that lights nothing is decoration, not a puzzle');
  });
  const orders = runes.filter((r) => r.order !== undefined).map((r) => r.order).sort((a, b) => a - b);
  orders.forEach((o, i) => { if (o !== i + 1) err('rune orders are not a contiguous 1..N sequence (got ' + orders.join(',') + ')'); });
  plats.forEach((p, i) => {
    if (p.seg !== undefined && p.litBy === undefined) err('platform #' + i + ' has seg "' + p.seg + '" but no litBy — the segment is never gated');
    if (p.litBy !== undefined && p.seg === undefined) err('platform #' + i + ' has litBy "' + p.litBy + '" but no seg — the rune cannot name it');
  });

  /* ---- rune-aware reachability BFS over (platform, litMask) states ---- */
  function reachableSet(excludes, live) {
    const kind = live ? edgeKindLive : edgeKind;
    const litBit = {};
    plats.forEach((p, i) => {
      if (p.litBy !== undefined && runeById[p.litBy]) litBit[i] = 1 << runes.indexOf(runeById[p.litBy]);
    });
    function litMaskAfter(i, m) {
      let nm = m;
      runes.forEach((r, ri) => {
        if (runeHost[ri] !== i || (nm & (1 << ri))) return;
        if (r.order !== undefined) {
          for (let oj = 0; oj < runes.length; oj++) {
            const o = runes[oj];
            if (o !== r && o.order !== undefined && o.order < r.order && !(nm & (1 << oj))) return;
          }
        }
        nm |= (1 << ri);
      });
      return nm;
    }
    const reach = new Set();
    if (entryIdx < 0) return reach;
    const seen = new Set();
    const startMask = litMaskAfter(entryIdx, 0);
    const queue = [[entryIdx, startMask]];
    seen.add(entryIdx + ':' + startMask);
    reach.add(entryIdx);
    while (queue.length) {
      const cur = queue.shift();
      const ci = cur[0], cm = cur[1];
      for (let i = 0; i < plats.length; i++) {
        if (excludes && excludes.has(i)) continue;
        if (litBit[i] !== undefined && !(cm & litBit[i])) continue; /* unlit segment: not solid */
        if (!kind(plats[ci], plats[i])) continue;
        const nm = litMaskAfter(i, cm);
        if (!seen.has(i + ':' + nm)) { seen.add(i + ':' + nm); queue.push([i, nm]); reach.add(i); }
      }
    }
    return reach;
  }
  const reachable = entryIdx >= 0 ? reachableSet(null) : new Set();
  plats.forEach((p, i) => { if (!reachable.has(i)) err('platform #' + i + ' unreachable from spawn (rune-aware BFS)'); });
  if (goalIdx >= 0 && !reachable.has(goalIdx)) err('goal platform unreachable from spawn (rune-aware BFS)');
  runes.forEach((r, i) => {
    if (runeHost[i] >= 0 && !reachable.has(runeHost[i])) err('rune "' + r.id + '" sits on unreachable platform #' + runeHost[i] + ' — it can never be stepped on');
  });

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

  /* gaps <= 6.0u (the W7/W8 design bound): every platform except
   * secret ledges and the goal island has a neighbouring platform
   * within 6.0u in either direction — no platform is stranded by
   * distance. (A spur such as L2's side ledge #3 has its only step
   * SOUTH, back to #2, so the check is directional-neutral; the
   * route gaps themselves are enforced by the BFS edge model.) */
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
  plats.forEach((p, i) => {
    if (i === goalIdx || secretHosts.has(i)) return;
    const hasStep = plats.some((q, j) => j !== i && rectGap(rect(p), rect(q)) <= MAX_GAP);
    if (!hasStep) err('platform #' + i + ' has no neighboring platform within ' + MAX_GAP + 'u — isolated by distance');
  });

  /* hazards (non-wind, non-collapsing): on a platform, safe standing point */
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

  /* enemies: patrol envelope inside the host platform, AND a wisp
   * patrol rect never overlaps any checkpoint platform rect. */
  const cpHosts = (level.checkpoints || []).map((c) => platformAt(level, c.x, c.z, c.top)).filter((h) => h >= 0);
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
    if (e.type === 'wisp') {
      const pr = e.axis === 'x'
        ? { x0: e.x - e.range - 0.6, x1: e.x + e.range + 0.6, z0: e.z - 0.6, z1: e.z + 0.6 }
        : { x0: e.x - 0.6, x1: e.x + 0.6, z0: e.z - e.range - 0.6, z1: e.z + e.range + 0.6 };
      cpHosts.forEach((ch) => {
        if (rectsOverlap(pr, rect(plats[ch]))) {
          err('wisp #' + ei + ' patrol rect overlaps checkpoint platform #' + ch + ' — a wisp must never enter a checkpoint island');
        }
      });
    }
  });

  /* decor: inside bounds, clear of fish, checkpoints and the goal */
  (level.decor || []).forEach((d, di) => {
    if (Math.abs(d.x) > 14 || d.z > 9) err('decor #' + di + ' outside world bounds');
    level.fish.forEach((f, i) => { if (Math.hypot(d.x - f.x, d.z - f.z) < 1.0) err('decor #' + di + ' (' + d.type + ') within 1.0 of fish #' + i); });
    (level.checkpoints || []).forEach((c, i) => { if (Math.hypot(d.x - c.x, d.z - c.z) < 1.0) err('decor #' + di + ' (' + d.type + ') within 1.0 of checkpoint #' + i); });
    if (Math.hypot(d.x - level.goal.x, d.z - level.goal.z) < 1.0) err('decor #' + di + ' (' + d.type + ') within 1.0 of the goal');
  });

  /* secrets: host exists, not the goal platform, not on the critical
   * path (live model), AND double-jump only from the main route:
   * from any platform reachable without a secret platform, no
   * single-jump / dash / walk / drop edge may reach the secret host
   * — only a double-family edge. (A secret reached from another
   * secret ledge does not count: the first ledge already needed the
   * double jump.) */
  const reachableNoSecrets = reachableSet(secretHosts.size ? secretHosts : null);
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
    for (const pi of reachableNoSecrets) {
      if (pi === host) continue;
      const kind = edgeKind(plats[pi], plats[host]);
      const tolKind = toleranceSingleKind(plats[pi], plats[host]);
      if (kind && DOUBLE_FAMILY.indexOf(kind) < 0) {
        err('secret ' + s.id + ': reachable from main-route platform #' + pi + ' by a ' + kind +
          ' — secrets must be double-jump only (rise 3.0 beats the 2.67 single-jump ceiling)');
        break;
      }
      if (tolKind) {
        err('secret ' + s.id + ': reachable from main-route platform #' + pi + ' by a ' + tolKind +
          ' via the 0.55 landing tolerance (rise ' + (plats[host].top - plats[pi].top).toFixed(1) +
          ' <= 2.67) — secrets must be double-jump only');
        break;
      }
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

console.log('World 8 level validation (schema v1/v1.1 + rune/wind rules + reachability)');
const levels = FILES.map((f) => JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, f), 'utf8')));
const w7l3 = JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, 'world7-level3-throne-of-ice.json'), 'utf8'));
levels.forEach((lv, i) => {
  const prev = i > 0 ? levels[i - 1] : w7l3; // L1 chains from World 7's goal island
  const errs = validateLevel(lv, prev);
  const windN = (lv.hazards || []).filter((h) => h.type === 'wind').length;
  check(lv.id + ' validates under schema v1' + (EXPECTED_FORMAT[i] === 1.1 ? '.1' : '') + ' (' + lv.platforms.length + ' platforms, ' +
    lv.fish.length + ' fish, ' + (lv.puzzles || []).length + ' rune(s), ' +
    (lv.enemies || []).length + ' enem(ies), ' + windN + ' wind zone(s), ' +
    lv.checkpoints.length + ' checkpoints, goal set)', () => {
    assert.deepEqual(errs, [], errs.join(' | '));
  });
  check(lv.id + ' has ' + EXPECTED_FISH[i] + ' fish, fishRequired ' + EXPECTED_REQUIRED[i] +
    ', ' + EXPECTED_CRABS[i] + ' crab(s), ' + EXPECTED_WISPS[i] + ' wisp(s), ' + EXPECTED_SECRETS[i] +
    ' secret(s), ' + EXPECTED_COLLAPSING[i] + ' collapsing platform(s)', () => {
    assert.equal(lv.fish.length, EXPECTED_FISH[i]);
    assert.equal(lv.fishRequired, EXPECTED_REQUIRED[i]);
    assert.equal((lv.enemies || []).filter((e) => e.type === 'crab').length, EXPECTED_CRABS[i]);
    assert.equal((lv.enemies || []).filter((e) => e.type === 'wisp').length, EXPECTED_WISPS[i]);
    assert.equal((lv.secrets || []).length, EXPECTED_SECRETS[i]);
    assert.equal((lv.hazards || []).filter((h) => h.type === 'collapsing-ice').length, EXPECTED_COLLAPSING[i]);
  });
});
check('world fish total is 27 (8 + 9 + 10); non-secret fish 7 + 7 + 8 = 22', () => {
  assert.equal(levels.reduce((n, lv) => n + lv.fish.length, 0), 27);
  const nonSecret = levels.reduce((n, lv) => n + lv.fish.length - (lv.secrets || []).length, 0);
  assert.equal(nonSecret, 22, 'non-secret fish total is ' + nonSecret + ', expected 22');
  assert.equal(levels.reduce((n, lv) => n + lv.fishRequired, 0), 22, 'fishRequired must equal the non-secret fish on every level');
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
check('physics sanity: single-jump ceiling 2.12 + 0.55 landing tolerance = 2.67 < secret rise 3.0', () => {
  // A single jump can land at most 2.67 above its takeoff (engine
  // app/index.html line 4674: p.top <= footY + 0.55); every W8 secret
  // ledge rises 3.0 above EVERY main-route platform that can see it,
  // so the double-jump-only claim is arithmetic, not hope. The
  // per-ledge enforcement lives in the validator's secret check
  // (edgeKind + the tolerance test), which runs on every level above.
  const singleCeiling = (JUMP * JUMP) / (2 * GRAV) + 0.55;
  assert.ok(Math.abs(singleCeiling - 2.67) < 0.01, 'single-jump ceiling=' + singleCeiling.toFixed(2));
});
check('design: L1 wind zones are fair (lull 3.5s, crabs on shelters, CP1 sheltered)', () => {
  const l1 = levels[0];
  const winds = (l1.hazards || []).filter((h) => h.type === 'wind');
  assert.equal(winds.length, 2, 'L1 must have exactly 2 wind zones');
  winds.forEach((hz, i) => {
    assert.ok(Math.abs((hz.period - hz.duration) - 3.5) < 0.001, 'wind #' + i + ' lull is ' + (hz.period - hz.duration) + 's, expected 3.5s');
    assert.equal(hz.strength, 18, 'wind #' + i + ' strength is ' + hz.strength + ', expected 18');
  });
  // Both crabs sit on shelter platforms; CP1 sits on a shelter island.
  l1.enemies.forEach((e, i) => {
    const host = platformAt(l1, e.x, e.z, e.top);
    assert.ok(host >= 0 && l1.platforms[host].shelter, 'enemy #' + i + ' is not on a shelter platform');
  });
  const cp1Host = platformAt(l1, l1.checkpoints[0].x, l1.checkpoints[0].z, l1.checkpoints[0].top);
  assert.ok(cp1Host >= 0 && l1.platforms[cp1Host].shelter, 'CP1 is not on a shelter platform');
});
check('design: L2 chain gap #5->#7 (9.22u, rise 0.4) needs a double+dash, not a double', () => {
  const l2 = levels[1];
  assert.strictEqual(edgeKind(l2.platforms[5], l2.platforms[7]), 'doubleDash',
    'L2 #5->#7 edge is ' + edgeKind(l2.platforms[5], l2.platforms[7]) + ', expected doubleDash');
  assert.strictEqual(edgeKind(l2.platforms[5], l2.platforms[6]), 'jump',
    'L2 #5->#5b stepping stone must be a single jump');
  assert.strictEqual(edgeKind(l2.platforms[6], l2.platforms[7]), 'jump',
    'L2 #5b->#7 stepping stone must be a single jump');
});
check('design: L3 is the victory lap — every route step is a single jump or a walk', () => {
  const l3 = levels[2];
  // Route platforms #0..#8 (the summit island); #9/#10 are the secret
  // ledges, which DO need a double jump (checked by the secret rule).
  for (let i = 0; i < 8; i++) {
    const kind = edgeKind(l3.platforms[i], l3.platforms[i + 1]);
    assert.ok(kind === 'jump' || kind === 'walk',
      'L3 #' + i + '->#' + (i + 1) + ' is a ' + kind + ', expected a single jump or walk');
  }
  // And no enemy on the final approach (#7) or the summit island (#8).
  l3.enemies.forEach((e, i) => {
    const host = platformAt(l3, e.x, e.z, e.top);
    assert.ok(host !== 7 && host !== 8, 'enemy #' + i + ' sits on platform #' + host + ' — the final approach and summit must be clear');
  });
});

/* ---- sabotage tests: the validator must catch broken data ---- */
check('sabotage: unreachable fish is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  // y=47: above the jump-arc band (highest platform, the secret ledge
  // at 43.0, + 3.0 = 46.0) at a spot no double jump can reach — the
  // only platform under it is #1 (37.2, apex 41.19). y=36 would NOT
  // do: it is 1.2 below #1's top, inside the live 1.3 pickup radius.
  bad.fish[0].y = 47;
  const errs = validateLevel(bad, w7l3);
  assert.ok(errs.some((e) => e.includes('fish #0 unreachable')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: overlapping platforms are caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.platforms[2].z = -1268; bad.platforms[2].x = 0; // shove seg-a onto platform #1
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
  bad.platforms[0].top = 41.0; // entry pad no longer matches level 1's goal platform
  bad.spawn.y = 41.0;
  const errs = validateLevel(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('entry pad mismatch')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: secret on the critical path is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[2]));
  bad.fish[8] = { x: 0, y: 48, z: -1408 }; // photo-spot fish moved onto the goal platform
  const errs = validateLevel(bad, levels[1]);
  assert.ok(errs.some((e) => e.includes('not a secret') || e.includes('critical path')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: schema warning (floating fish) is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  // y=44 is 6.8 above the nearest platform top (37.2) — over the
  // schema's 6-unit "likely unreachable" warning threshold.
  bad.fish.push({ x: 0, y: 44, z: -1202 });
  const errs = validateLevel(bad, w7l3);
  assert.ok(errs.some((e) => e.includes('schema warning')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a non-contiguous rune order is caught', () => {
  // NOTE: a plain reversal (rune-1 order 2, rune-2 order 1) does NOT
  // deadlock L2 — the #1->#3 and #3->#5 double+dash edges bypass
  // seg-a/seg-b, so the player can light rune-2 first and backtrack
  // (the order is a soft guide here, not a hard gate; the prover
  // confirms completability). What the validator does enforce is
  // the 1..N contiguity of the order sequence.
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.puzzles[1].order = 3; // orders become [1, 3] — not 1..N
  const errs = validateLevel(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('not a contiguous 1..N sequence')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a rune that lights no segment is caught by the schema (dead geometry)', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.puzzles[1].lights = []; // rune-2 lights nothing; seg-b can never light
  const errs = validateLevel(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('can never light')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a wind lull of 2.0s is caught (design floor is 2.5s)', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.hazards[0].duration = 3.5; // lull 5.5 - 3.5 = 2.0s
  const errs = validateLevel(bad, w7l3);
  assert.ok(errs.some((e) => e.includes('lull is 2.00s')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: an enemy on a non-shelter platform in a wind level is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.enemies[0].x = 4; bad.enemies[0].z = -1218; bad.enemies[0].top = 38; // crab moved onto windy #3
  const errs = validateLevel(bad, w7l3);
  assert.ok(errs.some((e) => e.includes('not a shelter')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a wind zone sitting on no platform is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.hazards[0].x = 0; // zone #3 centre moved off its platform (x=0 is outside #3's rect)
  const errs = validateLevel(bad, w7l3);
  assert.ok(errs.some((e) => e.includes('sits on no platform')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a fish too close to the windward edge is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  // Fish #2 moved to the north edge of #3 in a north wind: only
  // 0.5u from the edge (needs >= 1.5u) — a gust would blow the
  // player off before the pickup.
  bad.fish[2].z = -1220;
  const errs = validateLevel(bad, w7l3);
  assert.ok(errs.some((e) => e.includes('from the north edge')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a platform with no neighbour within 6.0u is caught', () => {
  // L1 #2 shoved west and south: its nearest neighbours become #4
  // (6.40u) and #3 (9.0u). |x|+w/2 stays 14, inside the engine x
  // bound, so the only new error class is the isolation itself.
  // (L3 was tried first and is too dense — #4 sits 5.83u diagonally
  // from any westward move of #2 there.)
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.platforms[2].x = -11; bad.platforms[2].z = -1217;
  const errs = validateLevel(bad, w7l3);
  // (JS stringifies MAX_GAP 6.0 as "6" in the message.)
  assert.ok(errs.some((e) => e.includes('no neighboring platform within 6u')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: decor within 1.0 of a fish is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[2]));
  bad.decor[0].x = 0; bad.decor[0].z = -1348; // onto fish #0
  const errs = validateLevel(bad, levels[1]);
  assert.ok(errs.some((e) => e.includes('within 1.0 of fish #0')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a secret ledge lowered to rise 2.5 is caught (single-jumpable)', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.platforms[9].top = 42.5; // sunset shelf rise 2.5: a single jump reaches it
  bad.fish[7].y = 43.5;
  const errs = validateLevel(bad, w7l3);
  assert.ok(errs.some((e) => e.includes('double-jump only')), 'no error raised: ' + errs.join(' | '));
});

console.log(failures === 0
  ? '\nWorld 8 levels: ALL CHECKS PASSED (3 levels, 27 fish, 6 checkpoints, 3 goals, 8 crabs, 0 wisps, 2 wind zones, 2 runes)'
  : '\nWorld 8 levels: ' + failures + ' CHECK(S) FAILED');
process.exitCode = failures ? 1 : 0;
