'use strict';
/* WS-W6 — World 6 (Aurora Isles) level validation, schema v1.1.
 * Validates src/levels/world6-level*.json in TWO layers:
 *  (1) schema v1.1 (src/levelFormat.js parseLevel): zero errors AND
 *      zero warnings (M4 per-level acceptance). W6 files are
 *      formatVersion 1.1 (they carry a `puzzles` array); v1 files
 *      still parse unchanged (arch1 covers that).
 *  (2) geometric/reachability validation, adapted from the W5
 *      validator (test-world5-levels.js — same physics tables, same
 *      0.92 comfort model and x1.0 live model), plus the World 6
 *      rune rules:
 *      - RUNE-AWARE BFS: reachability is computed over
 *        (platform, litMask) states. An edge onto a platform with
 *        `litBy` is traversable only when its rune's bit is set; a
 *        rune lights when its host platform is reached AND every
 *        rune with a smaller defined `order` is already lit. A rune
 *        whose host is only reachable through its own lit segment
 *        deadlocks — the BFS proves it by never reaching the goal.
 *      - every rune sits on a platform, lights >= 1 segment, and
 *        its host platform is reachable (in the rune-aware BFS);
 *        defined orders form a contiguous 1..N sequence;
 *      - every platform with `seg` has a `litBy`, and every `litBy`
 *        platform is named in its rune's `lights` (the schema also
 *        enforces the reverse direction — a segment no rune lights
 *        is dead geometry);
 *      - wisps (the only enemy type in W6): patrol envelope inside
 *        the host platform (0.6 margin, same as crabs), AND the
 *        patrol rect never overlaps any checkpoint platform rect —
 *        a wisp NEVER enters a checkpoint island;
 *      - gaps <= 5.0u (the W6 task bound, tighter than W5's 5.5u):
 *        every platform except secret ledges and the goal island
 *        has a next step north within 5.0u — the challenge is
 *        route-finding, not distance;
 *      - the moving lit platform (L2 #4, seg-b, z range 2): its fish
 *        must stay over the platform at every patrol phase (the
 *        same A4 rule as W5's moving-platform fish), and the jump
 *        onto it clears at the platform's near phase;
 *      - cross-file chain: L2's entry pad == L1's goal platform,
 *        L3's entry pad == L2's goal platform, and L1's entry pad ==
 *        World 5 Level 3's goal platform (the worlds chain).
 * Fish totals: 7 + 8 + 9 = 24 entries (6 + 7 + 7 non-secret +
 * 4 secrets); fishRequired is every non-secret fish on each level
 * (6 / 7 / 7) — the mission's running total after W6 is 99 of 153.
 * Also runs sabotage tests: deliberately broken in-memory copies must
 * each be caught, proving the validator is not vacuous.
 * Usage: node tests/test-world6-levels.js (wired into run-all.js as world6).
 */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { parseLevel } = require('../src/levelFormat');

const LEVELS_DIR = path.join(__dirname, '..', 'src', 'levels');
const FILES = ['world6-level1-first-light.json', 'world6-level2-rune-garden.json',
  'world6-level3-the-long-night.json'];
const EXPECTED_FISH = [7, 8, 9];
const EXPECTED_REQUIRED = [6, 7, 7];
const EXPECTED_WISPS = [1, 2, 3];
const EXPECTED_SECRETS = [1, 1, 2];
const W6_THEME = {
  fog: 0x0c1226, skyTop: 0x0c1226, skyBottom: 0x1a2b4a,
  sunColor: 0xb78cff, hemiSky: 0x2a3a5e, hemiGround: 0x0c1226,
  music: 'aurora-isles', ambience: 'night-crickets',
};
const MAX_GAP = 5.0; /* W6 task bound: gaps <= 5u */

/* ---- engine physics (app/index.html at base 5d31d4a; same as W4/W5) ---- */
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

/* ---- the validator: returns an array of error strings (empty = valid) ---- */
function validateLevel(level, prevLevel) {
  const errs = [];
  const err = (m) => errs.push(level.id + ': ' + m);
  const plats = level.platforms;

  /* schema v1.1 first: errors AND warnings both fail (M4 acceptance) */
  const schema = parseLevel(JSON.parse(JSON.stringify(level)));
  if (!schema.ok) { schema.errors.forEach((e) => err('schema: ' + e)); return errs; }
  if (schema.warnings.length) { schema.warnings.forEach((w) => err('schema warning: ' + w)); }

  /* World 6 identity (music/ambience live INSIDE theme — applyTheme
     reads theme.music; a top-level field would be ignored, PP-46). */
  if (level.world !== 6) err('world must be 6, got ' + level.world);
  if (level.formatVersion !== 1.1) err('formatVersion must be 1.1 (W6 levels carry puzzles), got ' + level.formatVersion);
  Object.keys(W6_THEME).forEach((k) => {
    if (level.theme[k] !== W6_THEME[k]) err('theme.' + k + ' must be ' + JSON.stringify(W6_THEME[k]) + ', got ' + JSON.stringify(level.theme[k]));
  });
  if (!Array.isArray(level.mechanics) || !level.mechanics.includes('rune')) err('mechanics must include rune');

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

  /* ---- World 6 rune rules (checked before the BFS, which needs them) ---- */
  const runes = level.puzzles || [];
  const runeById = {};
  runes.forEach((r) => { runeById[r.id] = r; });
  const runeHost = runes.map((r) => platformAt(level, r.x, r.z, r.top));
  runes.forEach((r, i) => {
    if (runeHost[i] < 0) err('rune "' + r.id + '" sits on no platform (at ' + r.x + ',' + r.top + ',' + r.z + ')');
    if (!Array.isArray(r.lights) || r.lights.length < 1) err('rune "' + r.id + '" lights no segment — a rune that lights nothing is decoration, not a puzzle');
  });
  /* defined orders form a contiguous 1..N sequence (the design's
     chains are 1, 2, 3; a gap would leave a rune permanently gated). */
  const orders = runes.filter((r) => r.order !== undefined).map((r) => r.order).sort((a, b) => a - b);
  orders.forEach((o, i) => { if (o !== i + 1) err('rune orders are not a contiguous 1..N sequence (got ' + orders.join(',') + ')'); });
  /* every seg has a litBy (a segment no rune lights is dead geometry —
     the schema enforces the reverse direction, lights -> seg). */
  plats.forEach((p, i) => {
    if (p.seg !== undefined && p.litBy === undefined) err('platform #' + i + ' has seg "' + p.seg + '" but no litBy — the segment is never gated');
    if (p.litBy !== undefined && p.seg === undefined) err('platform #' + i + ' has litBy "' + p.litBy + '" but no seg — the rune cannot name it');
  });

  /* ---- rune-aware reachability BFS over (platform, litMask) states ----
     An edge onto a litBy platform is traversable only when its rune's
     bit is set; stepping onto a platform lights the runes hosted on
     it whose order gate is satisfied by the current mask. */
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
  /* every rune's host platform must be reachable — a rune the player
     can never step on lights nothing and its segments stay dark. */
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

  /* gaps <= 5.0u: every platform except secret ledges and the goal island
   * has a next step north within 5.0u. */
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
    const hasStep = plats.some((q, j) => j !== i && q.z < p.z - 0.5 && rectGap(rect(p), rect(q)) <= MAX_GAP);
    if (!hasStep) err('platform #' + i + ' has no next step north within ' + MAX_GAP + 'u — the challenge is route-finding, not distance');
  });

  /* hazards (non-wind): on a platform, safe standing point — W6 has
   * none, but the rule is shared with W4/W5 and must hold if one lands. */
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

  /* enemies (W6: wisps only): patrol envelope inside the host platform,
   * AND the patrol rect never overlaps any checkpoint platform rect —
   * a wisp NEVER enters a checkpoint island. */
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

  /* secrets: fishIndex in range (schema), secret fish's platform optional,
   * and the secret platform must not be the goal platform or on the
   * critical path (live model, rune-aware). */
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

console.log('World 6 level validation (schema v1.1 + rune rules + reachability)');
const levels = FILES.map((f) => JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, f), 'utf8')));
const w5l3 = JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, 'world5-level3-whiteout-pass.json'), 'utf8'));
levels.forEach((lv, i) => {
  const prev = i > 0 ? levels[i - 1] : w5l3; // L1 chains from World 5's goal island
  const errs = validateLevel(lv, prev);
  check(lv.id + ' validates under schema v1.1 (' + lv.platforms.length + ' platforms, ' +
    lv.fish.length + ' fish, ' + (lv.puzzles || []).length + ' rune(s), ' +
    (lv.enemies || []).length + ' wisp(s), ' + lv.checkpoints.length + ' checkpoints, goal set)', () => {
    assert.deepEqual(errs, [], errs.join(' | '));
  });
  check(lv.id + ' has ' + EXPECTED_FISH[i] + ' fish, fishRequired ' + EXPECTED_REQUIRED[i] +
    ', ' + EXPECTED_WISPS[i] + ' wisp(s), ' + EXPECTED_SECRETS[i] + ' secret(s), 0 crabs', () => {
    assert.equal(lv.fish.length, EXPECTED_FISH[i]);
    assert.equal(lv.fishRequired, EXPECTED_REQUIRED[i]);
    assert.equal((lv.enemies || []).filter((e) => e.type === 'wisp').length, EXPECTED_WISPS[i]);
    assert.equal((lv.enemies || []).filter((e) => e.type === 'crab').length, 0, 'W6 has no crabs — wisps only');
    assert.equal((lv.secrets || []).length, EXPECTED_SECRETS[i]);
  });
});
check('world fish total is 24 (7 + 8 + 9); non-secret fish 6 + 7 + 7 = 20', () => {
  assert.equal(levels.reduce((n, lv) => n + lv.fish.length, 0), 24);
  const nonSecret = levels.reduce((n, lv) => n + lv.fish.length - (lv.secrets || []).length, 0);
  assert.equal(nonSecret, 20, 'non-secret fish total is ' + nonSecret + ', expected 20');
  assert.equal(levels.reduce((n, lv) => n + lv.fishRequired, 0), 20, 'fishRequired must equal the non-secret fish on every level');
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
check('rune sanity: the L3 crossing leg (4.5u, rise 0.8) clears on a single jump in the comfort model', () => {
  // L3 #8->#9: gap 4.5, rise 0.8 — jumpMax(0.8) ~= 4.79, live ~5.2.
  assert.ok(jumpMax(0.8) > 4.5, 'jumpMax(0.8)=' + jumpMax(0.8).toFixed(2) + ' must clear 4.5');
  assert.ok(singleLive(0.8) > 4.5, 'singleLive(0.8)=' + singleLive(0.8).toFixed(2) + ' must clear 4.5');
});

/* ---- sabotage tests: the validator must catch broken data ---- */
check('sabotage: unreachable fish is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.fish[0].y = 30;
  const errs = validateLevel(bad, w5l3);
  assert.ok(errs.some((e) => e.includes('fish #0 unreachable')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: overlapping platforms are caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.platforms[2].z = -832; bad.platforms[2].x = 0; // shoved onto platform #1 (0,−832) — WS-REZ: was −525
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
  bad.platforms[0].top = 18.0; // entry pad no longer matches level 1's goal platform
  bad.spawn.y = 18.0;
  const errs = validateLevel(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('entry pad mismatch')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: secret on the critical path is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.fish[6] = { x: 0, y: 19.8, z: -823 }; // secret fish moved onto the goal platform (0,−823) — WS-REZ: was −517
  const errs = validateLevel(bad, w5l3);
  assert.ok(errs.some((e) => e.includes('not a secret') || e.includes('critical path')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: schema warning (floating fish) is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.fish.push({ x: 0, y: 30, z: -469 });
  const errs = validateLevel(bad, w5l3);
  assert.ok(errs.some((e) => e.includes('schema warning')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a reversed rune order deadlocks the route (unreachable platforms)', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  // Full reversal: rune-1 needs rune-2 and rune-3, but rune-3 sits
  // past the segments rune-1 lights — no backtracking can satisfy
  // the gate, so the route stalls at platform #2.
  bad.puzzles[0].order = 3; bad.puzzles[1].order = 2; bad.puzzles[2].order = 1;
  const errs = validateLevel(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('unreachable')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a rune that lights no segment is caught by the schema (dead geometry)', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.puzzles[1].lights = []; // rune-2 lights nothing; seg-b can never light
  const errs = validateLevel(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('can never light')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a rune hosted on the segment it lights deadlocks the route', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.puzzles[1].x = 4; bad.puzzles[1].z = -549; bad.puzzles[1].top = 20.4; // rune-2 moved onto seg-b itself
  const errs = validateLevel(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('unreachable')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a rune floating on no platform is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.puzzles[0].z = -600; // rune-1 moved off its isle into the void
  const errs = validateLevel(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('sits on no platform')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a wisp moved onto a checkpoint island is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.enemies[0].x = 0; bad.enemies[0].z = -807; bad.enemies[0].top = 18.0; // onto the checkpoint isle (0,−807) — WS-REZ: was −500
  const errs = validateLevel(bad, w5l3);
  assert.ok(errs.some((e) => e.includes('checkpoint') && e.includes('wisp')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a segment with no litBy is caught (never gated)', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.platforms[4].seg = 'seg-orphan'; // a seg no rune references, on a plain platform
  const errs = validateLevel(bad, w5l3);
  assert.ok(errs.some((e) => e.includes('never gated')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: a gap over 5.0u with no next step is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[2]));
  bad.platforms[8].x = 11; // shove the wisp-crossing platform east: #7->#8 gap becomes 5.39u
  const errs = validateLevel(bad, levels[1]);
  assert.ok(errs.some((e) => e.includes('no next step north within 5u')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: decor within 1.0 of a fish is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.decor[0].x = 0; bad.decor[0].z = -776; // onto fish #0 (0,−776) — WS-REZ: was −469
  const errs = validateLevel(bad, w5l3);
  assert.ok(errs.some((e) => e.includes('within 1.0 of fish #0')), 'no error raised: ' + errs.join(' | '));
});

console.log(failures === 0
  ? '\nWorld 6 levels: ALL CHECKS PASSED (3 levels, 24 fish, 6 checkpoints, 3 goals, 6 wisps, 0 crabs)'
  : '\nWorld 6 levels: ' + failures + ' CHECK(S) FAILED');
process.exitCode = failures ? 1 : 0;
