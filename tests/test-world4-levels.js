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
const FILES = ['world4-level1.json', 'world4-level2.json',
  'world4-level3.json'];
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
  // WS-W4FIX: the ceiling is 4.59, not 3.99 — the landing check
  // (app/index.html:3120) lets the penguin land when its previous
  // frame was within 0.6 BELOW the platform top, so a jump whose apex
  // is 3.99 can land on a platform at rise 3.99 + 0.6 = 4.59. The
  // live G2/G3 proofs boarded/landed at rise 4.0, which the old 3.99
  // ceiling called impossible. A gate rise must exceed 4.59.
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

/* ---- WS-W4FIX: double+dash jump model (measured live, apex-timed) ----
 * The old model covered dash as single-jump+dash only (dashMax, cap 9.5)
 * and had no double+dash at all — yet the live engine allows a dash
 * after a double jump (0.9 s cooldown, no per-airtime limit), and the
 * dash fires at the jump's apex for maximum range. Measured live in
 * tests/proof-w4.cjs (micro section, harness vm, real inline game JS,
 * seeded RNG, fixed 60 Hz, full-speed run-up, KeyW held): one flight
 * per mode gives the range at every target height H (rise = target top
 * minus takeoff top; negative H is a drop). The table value at H is
 * distAt[H] — the horizontal distance when the penguin first falls to
 * the target height, i.e. the landing range to a platform at that
 * height (the 0.55 landing tolerance adds ~0.3 beyond it, which the
 * 0.92 safety factor below more than covers). Entries with maxAbove 0
 * (the penguin never reached the height) are omitted: that height is
 * unreachable in that mode. Dash timing matters: the apex-timed dash
 * reaches 11.42 u at rise 3.8 where the old fixed-delay dash reached
 * 0 u, and 15.04 u at rise 0 (vs 14.80 fixed-delay). The tables below
 * are the apex-timed values, i.e. the strongest attempt a skilled
 * player can make — the model must match the live engine, not the
 * driver's old timing.
 *   single:     rise 0: 5.76, rise 2.0: 3.24, drop 2.7: 7.20
 *   dash:       rise 0: 11.20, rise 2.0: 8.36, drop 2.7: 12.64
 *   double:     rise 0: 9.48, rise 2.0: 8.28, rise 3.8: 5.88, drop 2.7: 10.68
 *   doubleDash: rise 0: 15.04, rise 2.0: 13.84, rise 3.8: 11.42, drop 2.7: 16.12
 * The tables are keyed by height (rise, negative = drop). Linear
 * interpolation between anchors; above the top anchor the range falls
 * linearly to 0 at the mode's ceiling (single/dash 2.03 = the single
 * jump apex; double/doubleDash 4.59 = the double jump apex 2.12+1.87
 * PLUS the 0.6 landing tolerance — the engine lets the penguin land
 * when its previous frame was within 0.6 below the platform top, so
 * a 3.99 apex can land at rise 4.59; the live G2/G3 proofs boarded
 * at rise 4.0, which a 3.99 ceiling called impossible); above the
 * ceiling the height is unreachable (-1). The double/doubleDash
 * tables carry a flat anchor at 4.59 (the apex distance): near the
 * ceiling the landable window narrows to the apex, so the apex
 * distance is the range there — a conservative (fail-closed) value
 * for the gate check. Below the bottom anchor (-6.0) the range grows
 * 0.3 per extra unit of drop, capped at +2.0 over the -6.0 value
 * (terminal-velocity limit).
 * Two envelopes are built from the tables:
 *  - doubleDashMax(rise): 0.92 x measured — the REACHABILITY model
 *    (an intended jump must be comfortably within capability, same
 *    0.92 safety factor as the analytic functions above).
 *  - the LIVE model (suffix Live, x1.0, no discount) — the GATE model.
 *    A gate verdict ("the goal is unreachable without the collapsing
 *    platforms") must match what the live engine can actually do: a
 *    0.92-discounted model can pass a gate the engine bypasses (e.g.
 *    L2 #1->#6, gap 15.6: discounted 14.94 says "no edge", live 16.24
 *    says "edge"). So the gate (and secret-critical-path) checks use
 *    the live envelope, while plain reachability keeps the 0.92 factor.
 *    For single/double/drop the live envelope is the analytic ceiling
 *    (analytic / SAFETY — a perfect player firing at the exact apex);
 *    for dash/doubleDash it is the measured table (the analytic dashMax
 *    was calibrated to the old late dash and understates the apex dash
 *    by ~1 u, and there is no analytic double+dash form). */
const DD_TABLE = [[-6.0, 17.32], [-4.8, 16.96], [-4.7, 16.96], [-4.4, 16.84], [-3.0, 16.24], [-2.8, 16.24], [-2.7, 16.12], [-2.2, 16.00], [-1.8, 15.76], [-0.8, 15.40], [0, 15.04], [1.4, 14.20], [2.0, 13.84], [3.0, 12.86], [3.4, 12.35], [3.8, 11.42], [4.59, 11.42]];
const DASH_TABLE = [[-6.0, 13.96], [-4.8, 13.60], [-4.7, 13.48], [-4.4, 13.36], [-3.0, 12.88], [-2.8, 12.76], [-2.7, 12.64], [-2.2, 12.52], [-1.8, 12.28], [-0.8, 11.68], [0, 11.20], [1.4, 9.97], [2.0, 8.36]];
const DOUBLE_TABLE = [[-6.0, 11.88], [-4.8, 11.52], [-4.7, 11.40], [-4.4, 11.40], [-3.0, 10.80], [-2.8, 10.80], [-2.7, 10.68], [-2.2, 10.56], [-1.8, 10.32], [-0.8, 9.96], [0, 9.48], [1.4, 8.76], [2.0, 8.28], [3.0, 7.44], [3.4, 6.96], [3.8, 5.88], [4.59, 5.88]];
const SINGLE_TABLE = [[-6.0, 8.52], [-4.8, 8.16], [-4.7, 8.04], [-4.4, 7.92], [-3.0, 7.44], [-2.8, 7.32], [-2.7, 7.20], [-2.2, 6.96], [-1.8, 6.84], [-0.8, 6.24], [0, 5.76], [1.4, 4.44], [2.0, 3.24]];
function interpTable(table, h, ceiling) {
  if (h > ceiling) return -1;
  const top = table[table.length - 1];
  if (h >= top[0]) { // between the top anchor and the ceiling (range -> 0)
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
function doubleDashMax(rise) { // reachability envelope: 0.92 x measured
  const v = interpTable(DD_TABLE, rise, 4.59);
  return v < 0 ? -1 : SAFETY * v;
}
function doubleDashLive(rise) { return interpTable(DD_TABLE, rise, 4.59); } // gate envelope: x1.0
function dashLive(rise) { return interpTable(DASH_TABLE, rise, 2.03); }
function doubleLive(rise) { // measured table, floored by the analytic ceiling
  const m = interpTable(DOUBLE_TABLE, rise, 4.59);
  const a = doubleMax(rise);
  const ac = a < 0 ? -1 : a / SAFETY;
  return Math.max(m, ac);
}
function singleLive(rise) { // analytic ceiling for rises, measured table for drops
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

  /* reachability BFS from the spawn platform (excludes = platform indices to skip).
   * edgeKind is the 0.92 COMFORT model: an intended jump must be comfortably
   * within capability. WS-W4FIX: it now covers double+dash (doubleDashMax,
   * 0.92 x measured) and the drop variants the old model lacked entirely
   * (doubleDrop, dashDrop, doubleDashDrop) — the old model only allowed a
   * single-jump drop, so a platform reachable only by a double-jump drop
   * was "unreachable". The rise guards match each mode's ceiling. */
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
  /* edgeKindLive is the GATE model: the x1.0 live capability envelope
   * (see the WS-W4FIX block above the tables). A gate verdict — "the
   * goal is unreachable without the collapsing platforms" — must use
   * this, not the discounted comfort model: the discounted model can
   * pass a gate the live engine bypasses (L2 #1->#6, gap 15.6: the
   * discounted double+dash envelope is 14.94, "no edge"; live it is
   * 16.24, an edge). */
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
    // WS-W4FIX: the secret-critical-path question ("can the player reach
    // the goal without the secret platform?") is a live-capability
    // question, so it uses the live model, like the gate check below.
    const without = reachableSet(new Set([host]), true);
    if (goalIdx >= 0 && !without.has(goalIdx)) {
      err('secret ' + s.id + ': goal is unreachable without the secret platform — the secret is on the critical path');
    }
  });

  /* collapsing-gate expectation for this level.
   * WS-W4FIX: uses the LIVE model (reachableSet(..., true)) — the gate
   * must hold against what the engine can actually do, including
   * double+dash. Under the old discounted model L2 and L3 passed this
   * check while the live engine bypassed both gates; the corrected
   * model must FAIL the gate check on the old geometry (that failure is
   * the intended exposure — see the commit message). */
  if (collapsing.size > 0 && goalIdx >= 0 && entryIdx >= 0) {
    const withoutCollapse = reachableSet(new Set(collapsing), true);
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
/* WS-W4FIX: double+dash model sanity — the anchors of the measured
 * table (proof-w4.cjs micro section, apex-timed). The reachability
 * envelope is 0.92 x measured; the live envelope is x1.0. The ceiling
 * is 4.59 (3.99 apex + 0.6 landing tolerance): a rise of 4.0 is
 * LANDABLE (the live G2/G3 proofs boarded at 4.0), and a rise of 4.6
 * is not. The L3 gate redesign relies on rise 5.0, 0.41 above the
 * ceiling. */
check('physics sanity: doubleDashMax(0) ~= 13.84, (2.0) ~= 12.73, (-2.7) ~= 14.83, live(4.0) ~= 11.42, live(4.6) = -1', () => {
  assert.ok(Math.abs(doubleDashMax(0) - 13.84) < 0.05, 'doubleDashMax(0)=' + doubleDashMax(0));
  assert.ok(Math.abs(doubleDashMax(2.0) - 12.73) < 0.05, 'doubleDashMax(2.0)=' + doubleDashMax(2.0));
  assert.ok(Math.abs(doubleDashMax(-2.7) - 14.83) < 0.05, 'doubleDashMax(-2.7)=' + doubleDashMax(-2.7));
  assert.ok(Math.abs(doubleDashLive(0) - 15.04) < 0.05, 'doubleDashLive(0)=' + doubleDashLive(0));
  assert.ok(Math.abs(doubleDashLive(2.0) - 13.84) < 0.05, 'doubleDashLive(2.0)=' + doubleDashLive(2.0));
  assert.ok(Math.abs(doubleDashLive(4.0) - 11.42) < 0.05, 'doubleDashLive(4.0)=' + doubleDashLive(4.0));
  assert.ok(Math.abs(doubleLive(4.0) - 5.88) < 0.05, 'doubleLive(4.0)=' + doubleLive(4.0));
  assert.strictEqual(doubleDashLive(4.6), -1, 'doubleDashLive(4.6)=' + doubleDashLive(4.6));
  assert.strictEqual(doubleLive(4.6), -1, 'doubleLive(4.6)=' + doubleLive(4.6));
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
  bad.platforms[2].z = -477; bad.platforms[2].x = 0; // shoved onto platform #1 (0,−477) — WS-REZ: was −170 in the old layout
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
  bad.hazards[0].x = 3; bad.hazards[0].z = -453; // onto platform #3 (3,−453) — WS-REZ: was −146
  const errs = validateLevel(bad, null);
  assert.ok(errs.some((e) => e.includes('no safe standing point')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: fish on a collapsing platform is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[2]));
  bad.fish[0] = { x: -5, y: 2.9, z: -533 }; // onto collapsing platform #2 (−5,−533) — WS-REZ: was −226
  const errs = validateLevel(bad, levels[1]);
  assert.ok(errs.some((e) => e.includes('sits on collapsing platform')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: secret on the critical path is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.fish[7] = { x: 0, y: 8.0, z: -468 }; // secret fish moved onto the goal platform (0,−468) — WS-REZ: was −161
  const errs = validateLevel(bad, null);
  assert.ok(errs.some((e) => e.includes('not a secret') || e.includes('critical path')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: schema warning (floating fish) is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.fish.push({ x: 0, y: 30, z: -130 });
  const errs = validateLevel(bad, null);
  assert.ok(errs.some((e) => e.includes('schema warning')), 'no error raised: ' + errs.join(' | '));
});
/* WS-W4FIX sabotage tests: each gate's redesign must be load-bearing.
 * L2's fix is individually load-bearing (the secret ledge is directly
 * reachable from ledge #2, which needs no collapsing platform). L3's
 * two fixes are JOINTLY load-bearing and individually redundant: the
 * route to the Heart island runs through the moving platform, so
 * reverting either fix alone still gates (the other fix blocks the
 * route) — that redundancy is deliberate defence in depth, and the
 * two checks below pin it. Reverting BOTH L3 fixes re-creates the
 * full old bypass route and must trip the gate check. */
check('sabotage: L2 secret ledge moved back to the bypassable spot is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.platforms[5].x = -6; bad.platforms[5].z = -497; // old G1 spot: 9.0 gap, drop 2.7 from ledge #2 — WS-REZ: was −190
  bad.fish[7].x = -6; bad.fish[7].z = -497; // keep the secret fish on its ledge
  const errs = validateLevel(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('collapsing-gate mismatch')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: L3 both gate fixes reverted is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[2]));
  bad.platforms[3].top = 2.6; // old G2 height: rise 1.4 from ledge #1, live double+dash 14.20 > 6.5 gap
  bad.fish[6].y = 3.6; // keep the moving-platform fish on it
  bad.platforms[9].top = 7.2; // old G3 height: rise 2.0 from ledge #7, live double+dash 13.84 > 9.5 gap
  bad.goal.top = 7.2; // goal sits on the island
  bad.checkpoints[1].top = 7.2; // checkpoint 2 sits on the island
  bad.fish[4].y = 8.2; bad.fish[5].y = 8.2; // keep the island fish on it
  const errs = validateLevel(bad, levels[1]);
  assert.ok(errs.some((e) => e.includes('collapsing-gate mismatch')), 'no error raised: ' + errs.join(' | '));
});
check('defence in depth: L3 moving platform reverted alone still gates (Heart island rise 5.0)', () => {
  const bad = JSON.parse(JSON.stringify(levels[2]));
  bad.platforms[3].top = 2.6; // G2 fix reverted: the platform is boardable from ledge #1 again
  bad.fish[6].y = 3.6; // keep the moving-platform fish on it
  const errs = validateLevel(bad, levels[1]);
  assert.ok(!errs.some((e) => e.includes('collapsing-gate mismatch')),
    'gate broke with only the MP fix reverted: ' + errs.join(' | '));
});
check('defence in depth: L3 Heart island reverted alone still gates (first collapse blocks the ledge)', () => {
  const bad = JSON.parse(JSON.stringify(levels[2]));
  bad.platforms[9].top = 7.2; // G3 fix reverted: the island is reachable from ledge #7 again
  bad.goal.top = 7.2;
  bad.checkpoints[1].top = 7.2;
  bad.fish[4].y = 8.2; bad.fish[5].y = 8.2;
  const errs = validateLevel(bad, levels[1]);
  assert.ok(!errs.some((e) => e.includes('collapsing-gate mismatch')),
    'gate broke with only the island fix reverted: ' + errs.join(' | '));
});

console.log(failures === 0
  ? '\nWorld 4 levels: ALL CHECKS PASSED (3 levels, 25 fish, 6 checkpoints, 3 goals)'
  : '\nWorld 4 levels: ' + failures + ' CHECK(S) FAILED');
process.exitCode = failures ? 1 : 0;
