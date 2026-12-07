'use strict';
/* WS-CAMP123 — Worlds 1-3 expansion level validation (schema v1 + reachability).
 * Validates the six new levels (world1/2/3-level2/3.json) in TWO layers:
 *  (1) WS-C's schema v1 (src/levelFormat.js parseLevel): zero errors AND
 *      zero warnings.
 *  (2) Geometric/reachability validation adapted from test-world4-levels.js
 *      (WS-F): bounds, solid-geometry overlap, cross-file entry-pad chain,
 *      BFS reachability, fish reachability, checkpoint/goal placement,
 *      hazard fairness, enemy envelopes, and secret-optionality.
 * The physics core below (SPEED/GRAV/JUMP, the measured jump tables, the
 * 0.92 comfort envelope and the x1.0 live envelope) is copied verbatim
 * from tests/test-world4-levels.js — one model, two validators; if the
 * model ever changes, change it in both places (or extract it then).
 *
 * Worlds 1-3 rules (the differences from World 4):
 *  - MODE-RESTRICTED BFS: the edge set is the moves the player actually
 *    has in that world. World 1: single jump only (walk/jump — double
 *    jump is not granted until Checkpoint 2). World 2: + double jump.
 *    World 3: + dash and double+dash. A World 1 gap that only a double
 *    jump could cross is UNREACHABLE here, however easy it looks.
 *  - CHECKPOINTS: Worlds 1-2 keep the "goal IS the checkpoint" identity
 *    (L2: mid + end checkpoint AT the goal, like CP1/CP2); World 3 keeps
 *    its "flag is the end" identity (no checkpoint on the goal). L3 of
 *    every world carries NO goal checkpoint — by design, so
 *    goalCheckpointForLevel() returns null for it and startGameAtWorld()
 *    for the next world falls back to first.spawn (PP-78). So: L2 has
 *    exactly 2 checkpoints (last one at the goal), L3 exactly 1 (mid).
 *  - ENTRY PAD: platform #0 == the previous manifest level's goal
 *    platform verbatim (PP-88 chain rule), for every level — WS-REZ
 *    put the expansion levels in the strip in manifest order, so the
 *    spatial predecessor IS the manifest predecessor now (no annex
 *    break: W2-L2 follows W2-L1, W3-L2 follows W3-L1).
 *  - NO FISH on a shared entry island (the previous level's goal island
 *    already holds that level's fish — a second set at the same spot
 *    would double-collect in a same-world run) — UNLESS the previous
 *    level requires ALL its fish (fishRequired == fish.length): a
 *    completed previous level leaves the island empty. W1-L1 is 8==8,
 *    so world1-level2's fish 0 may sit on the shared pad; every other
 *    L2/L3's predecessor leaves 1 fish behind, so a pad fish there is
 *    still an error.
 *  - No collapsing ice in Worlds 1-3 (that mechanic is World 4's), so
 *    there is no collapsing-gate check here.
 * Usage: node tests/test-world123-levels.js
 */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { parseLevel } = require('../src/levelFormat');

const LEVELS_DIR = path.join(__dirname, '..', 'src', 'levels');
const NEW_FILES = ['world1-level2.json', 'world1-level3.json',
  'world2-level2.json', 'world2-level3.json',
  'world3-level2.json', 'world3-level3.json'];
const L1_FILES = ['world1-level1.json', 'world2-level1.json', 'world3-level1.json'];
/* Manifest order of all nine Worlds 1-3 levels (the strip chain order). */
const CHAIN = ['world1-level1', 'world1-level2', 'world1-level3',
  'world2-level1', 'world2-level2', 'world2-level3',
  'world3-level1', 'world3-level2', 'world3-level3'];
const EXPECTED_FISH = 9;
const EXPECTED_REQUIRED = 8;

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
/* ---- Worlds 1-3 rules ---- */
const WORLD_MODES = {
  1: new Set(['walk', 'jump', 'drop']),
  2: new Set(['walk', 'jump', 'drop', 'double', 'doubleDrop']),
  3: new Set(['walk', 'jump', 'drop', 'double', 'doubleDrop', 'dash', 'dashDrop', 'doubleDash', 'doubleDashDrop']),
};

/* ---- the validator: returns an array of error strings (empty = valid) ---- */
function validateLevel123(level, prevLevel) {
  const errs = [];
  const err = (m) => errs.push(level.id + ': ' + m);
  const plats = level.platforms;
  const modes = WORLD_MODES[level.world] || WORLD_MODES[1];

  /* schema v1 first: errors AND warnings both fail */
  const schema = parseLevel(JSON.parse(JSON.stringify(level)));
  if (!schema.ok) { schema.errors.forEach((e) => err('schema: ' + e)); return errs; }
  if (schema.warnings.length) { schema.warnings.forEach((w) => err('schema warning: ' + w)); }

  /* entry platform (holds the spawn) and goal platform */
  const entryIdx = platformAt(level, level.spawn.x, level.spawn.z, level.spawn.y);
  if (entryIdx < 0) err('spawn is not on any platform');
  const goalIdx = platformAt(level, level.goal.x, level.goal.z, level.goal.top);
  if (goalIdx < 0) err('goal is not on any platform (schema should have caught this)');
  const goalPlat = goalIdx >= 0 ? plats[goalIdx] : null;

  /* no collapsing ice in Worlds 1-3 (that mechanic is World 4's) */
  (level.hazards || []).forEach((h) => {
    if (h.type === 'collapsing-ice') err('collapsing-ice is a World 4 mechanic, not Worlds 1-3');
  });

  plats.forEach((p, i) => {
    if (Math.abs(p.x) + p.w / 2 > 14.001) err('platform #' + i + ': outside engine x bounds (|x|+w/2 > 14)');
    if (p.z + p.d / 2 > 9.001) err('platform #' + i + ': outside engine z bound (z+d/2 > 9)');
  });

  /* checkpoints: Worlds 1-2 L2 has mid + end (end AT the goal, the
   * "goal IS the checkpoint" identity); L3 has mid only — no goal
   * checkpoint by design (startGameAtWorld fallback, PP-78). World 3
   * keeps its "flag is the end" identity at every level: no checkpoint
   * on the goal, so W3-L2 also has mid only. */
  const wantCkpts = (level.world === 3 || level.level === 3) ? 1 : 2;
  if (!Array.isArray(level.checkpoints) || level.checkpoints.length !== wantCkpts) {
    err('level must have exactly ' + wantCkpts + ' checkpoint(s), got ' +
      (Array.isArray(level.checkpoints) ? level.checkpoints.length : 'none'));
  }
  (level.checkpoints || []).forEach((c, i) => {
    const host = platformAt(level, c.x, c.z, c.top);
    if (host < 0) err('checkpoint #' + i + ' sits on no platform');
    if (host === goalIdx && (level.world === 3 || level.level === 3)) err('checkpoint #' + i + ' is on the goal platform — World 3 / L3 must carry no goal checkpoint');
    if (host === goalIdx && level.level === 2 && level.world !== 3 && i !== level.checkpoints.length - 1) {
      err('checkpoint #' + i + ' is on the goal platform but is not the last checkpoint');
    }
  });
  if (goalPlat) {
    const onGoal = (level.checkpoints || []).filter((c) => platformAt(level, c.x, c.z, c.top) === goalIdx);
    if (level.level === 2 && level.world !== 3 && onGoal.length !== 1) {
      err('exactly 1 checkpoint must sit on the goal platform (the exit checkpoint), got ' + onGoal.length);
    }
    if ((level.level === 3 || level.world === 3) && onGoal.length !== 0) {
      err('no checkpoint may sit on the goal platform (L3), got ' + onGoal.length);
    }
    if (level.level === 2 && level.world !== 3 && onGoal.length === 1) {
      const c = onGoal[0];
      if (Math.hypot(c.x - level.goal.x, c.z - level.goal.z) > 0.01) {
        err('exit checkpoint must stand AT the goal (Worlds 1-2 identity), offset ' +
          Math.hypot(c.x - level.goal.x, c.z - level.goal.z).toFixed(2));
      }
    }
    /* a mid checkpoint must not sit on the goal flag */
    (level.checkpoints || []).forEach((c) => {
      if (platformAt(level, c.x, c.z, c.top) !== goalIdx &&
          Math.hypot(c.x - level.goal.x, c.z - level.goal.z) < 3.5) {
        err('mid checkpoint too close to the goal flag (flags would overlap)');
      }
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

  /* reachability BFS from the spawn platform, restricted to the moves
   * the player actually has in this world (see WORLD_MODES). The edge
   * model itself is the W4 comfort model (0.92), only the allowed
   * kinds are filtered. */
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
        const k = kind(plats[cur], plats[i]);
        if (k && (!live || WORLD_MODES[level.world].has(k)) && (live || modes.has(k))) {
          reach.add(i); queue.push(i);
        }
      }
    }
    return reach;
  }
  const reachable = entryIdx >= 0 ? reachableSet(null) : new Set();
  plats.forEach((p, i) => { if (!reachable.has(i)) err('platform #' + i + ' unreachable from spawn (world-' + level.world + ' moves only)'); });
  if (goalIdx >= 0 && !reachable.has(goalIdx)) err('goal platform unreachable from spawn (world-' + level.world + ' moves only)');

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

  /* hazards: on a platform, safe standing point */
  (level.hazards || []).forEach((h, hi) => {
    const host = platformAt(level, h.x, h.z, h.top);
    if (host < 0) { err('hazard #' + hi + ' (' + h.type + ') sits on no platform'); return; }
    const hp = plats[host];
    const r = rect(hp);
    let safe = false;
    for (let sx = r.x0 + 0.3; sx <= r.x1 - 0.3 + 0.001; sx += 0.5) {
      for (let sz = r.z0 + 0.3; sz <= r.z1 - 0.3 + 0.001; sz += 0.5) {
        const near = (level.hazards || []).some((h2) =>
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

  /* secrets: exactly one per new level, fish on a real platform that is
   * not the goal platform, goal reachable without the secret platform */
  if (!Array.isArray(level.secrets) || level.secrets.length !== 1) {
    err('exactly 1 secret expected, got ' + (Array.isArray(level.secrets) ? level.secrets.length : 'none'));
  }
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

  /* Gold-route rule (PP-103): the completionist route collects the
   * goal-island fish (F6, F7) then the secret, then the goal. The
   * second goal-island fish (F7) is the 8th fish — it must sit OUTSIDE
   * the 3.4 goal radius, and the walk from F7 to the secret jump
   * point (the goal-island edge point nearest the secret fish) plus
   * the jump itself must stay outside the circle. Otherwise the level
   * completes on 8 fish the moment the penguin crosses the radius and
   * gold (all 9) is unattainable — found live by proof-w123 on
   * 2026-12-07 (W2-L2/W3-L2 recorded silver, W1-L3/W2-L3 never
   * reached the 9th fish). F6 has no constraint: it is the 7th fish,
   * collected before fishRequired is met, so the goal cannot fire. */
  {
    const segDist = (ax, az, bx, bz, px, pz) => {
      const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
      let t = len2 === 0 ? 0 : ((px - ax) * dx + (pz - az) * dz) / len2;
      t = Math.max(0, Math.min(1, t));
      return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
    };
    const goalFish = level.fish.filter((f) => platformAt(level, f.x, f.z, f.y - 1.0) === goalIdx);
    const secret = (level.secrets || [])[0] ? level.fish[(level.secrets || [])[0].fishIndex] : undefined;
    if (goalFish.length < 2) err('expected 2 fish on the goal platform, got ' + goalFish.length);
    if (secret && goalFish.length >= 2) {
      const f7 = goalFish[1];
      const d7 = Math.hypot(f7.x - level.goal.x, f7.z - level.goal.z);
      if (d7 <= 4.35) err('second goal-island fish F7 (' + f7.x + ',' + f7.z + ') is ' + (Math.round(d7 * 100) / 100) + ' from the goal — its 0.95 pickup circle reaches inside the 3.4 goal radius, so a straight approach from F6 collects it as the 8th fish and the level completes before the secret');
      const gp = level.platforms[goalIdx];
      const jx = Math.max(gp.x - gp.w / 2, Math.min(gp.x + gp.w / 2, secret.x));
      const jz = Math.max(gp.z - gp.d / 2, Math.min(gp.z + gp.d / 2, secret.z));
      const dWalk = segDist(f7.x, f7.z, jx, jz, level.goal.x, level.goal.z);
      if (dWalk <= 3.4) err('walk from F7 to the secret jump point passes ' + (Math.round(dWalk * 100) / 100) + ' from the goal — inside the 3.4 radius, the level completes on 8 fish before the secret');
      const dJump = segDist(jx, jz, secret.x, secret.z, level.goal.x, level.goal.z);
      if (dJump <= 3.4) err('secret jump passes ' + (Math.round(dJump * 100) / 100) + ' from the goal — inside the 3.4 radius');
    }
  }

  /* cross-file chain (PP-88): entry pad == previous level's goal
   * platform verbatim, for every level — WS-REZ removed the annex
   * break, so world1-level2's pad IS W1-L1's goal island now. */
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

  /* no fish on a shared entry island (the previous level's goal-island
   * fish already live there in a same-world run) — unless the previous
   * level requires all its fish, in which case a completed run leaves
   * the island empty and a pad fish cannot double-collect (W1-L1 is
   * 8==8, so world1-level2's fish 0 is allowed). */
  if (entryIdx >= 0 && prevLevel && prevLevel.fishRequired !== prevLevel.fish.length) {
    const er = rect(plats[entryIdx]);
    level.fish.forEach((f, i) => {
      if (f.x >= er.x0 && f.x <= er.x1 && f.z >= er.z0 && f.z <= er.z1) {
        err('fish #' + i + ' sits on the shared entry island (previous level\'s goal island)');
      }
    });
  }
  return errs;
}

/* ---- run ---- */
let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('Worlds 1-3 expansion level validation (schema v1 + mode-restricted reachability)');
const byId = {};
CHAIN.forEach((id) => {
  const f = id + '.json';
  byId[id] = JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, f), 'utf8'));
});
const levels = NEW_FILES.map((f) => byId[f.replace(/\.json$/, '')]);
levels.forEach((lv, i) => {
  /* WS-REZ: spatial predecessor == manifest predecessor now (the strip
   * is in manifest order) — W2-L2 follows W2-L1, W3-L2 follows W3-L1,
   * not W1-L3 / W2-L3 as in the annex. */
  const prev = byId[CHAIN[CHAIN.indexOf(lv.id) - 1]];
  const errs = validateLevel123(lv, prev);
  check(lv.id + ' validates (' + lv.platforms.length + ' platforms, ' +
    lv.fish.length + ' fish, ' + (lv.hazards || []).length + ' hazards, ' +
    (lv.enemies || []).length + ' enemies, ' + lv.checkpoints.length + ' checkpoints, goal set)', () => {
    assert.deepEqual(errs, [], errs.join(' | '));
  });
  check(lv.id + ' has 9 fish, fishRequired 8, par gold < silver', () => {
    assert.equal(lv.fish.length, EXPECTED_FISH);
    assert.equal(lv.fishRequired, EXPECTED_REQUIRED);
    assert.ok(lv.par && isFinite(lv.par.goldTime) && isFinite(lv.par.silverTime), 'par missing');
    assert.ok(lv.par.silverTime > lv.par.goldTime, 'silver must exceed gold');
  });
});
check('world fish totals are 26 each (8 + 9 + 9), Worlds 1-3 total 78', () => {
  [1, 2, 3].forEach((w) => {
    const total = CHAIN.filter((id) => byId[id].world === w)
      .reduce((n, id) => n + byId[id].fish.length, 0);
    assert.equal(total, 26, 'world ' + w);
  });
  const total = CHAIN.reduce((n, id) => n + byId[id].fish.length, 0);
  assert.equal(total, 78);
});
check('level-1 chain fields point at the new levels (next/unlocks)', () => {
  assert.equal(byId['world1-level1'].next, 'world1-level2');
  assert.equal(byId['world1-level1'].unlocks, 2);
  assert.equal(byId['world2-level1'].next, 'world2-level2');
  assert.equal(byId['world2-level1'].unlocks, 2);
  assert.equal(byId['world3-level1'].next, 'world3-level2');
  assert.equal(byId['world3-level1'].unlocks, 2);
  assert.equal(byId['world3-level1'].goalFlag, true, 'goalFlag stays on world3-level1');
});
check('manifest lists the nine Worlds 1-3 levels in chain order', () => {
  const m = JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, 'manifest.json'), 'utf8'));
  [1, 2, 3].forEach((w) => {
    assert.deepEqual(m.worlds[w - 1].levels,
      CHAIN.filter((id) => byId[id].world === w).map((id) => id + '.json'), 'world ' + w);
  });
});
check('physics sanity: jumpMax(0) ~= 5.35, jumpMax(2.0) ~= 3.31, doubleMax(3.2) ~= 6.83', () => {
  assert.ok(Math.abs(jumpMax(0) - 5.35) < 0.05, 'jumpMax(0)=' + jumpMax(0));
  assert.ok(Math.abs(jumpMax(2.0) - 3.31) < 0.05, 'jumpMax(2.0)=' + jumpMax(2.0));
  assert.ok(doubleMax(3.2) > 6.5 && doubleMax(3.2) < 7.0, 'doubleMax(3.2)=' + doubleMax(3.2));
});
check('dash gap is dash-only: single max 5.35 < 7.0 < dash max 11.20', () => {
  assert.ok(jumpMax(0.2) < 7.0, 'single jump could cross the 7.0 dash gap: ' + jumpMax(0.2));
  assert.ok(dashLive(0.2) > 7.0, 'dash cannot cross its own gap: ' + dashLive(0.2));
  assert.ok(doubleLive(2.5) > 0, 'double jump must clear the 2.5 secret rises');
});

/* ---- sabotage tests: the validator must catch broken data ---- */
check('sabotage: unreachable fish is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.fish[0].y = 30;
  const errs = validateLevel123(bad, byId['world1-level1']);
  assert.ok(errs.some((e) => e.includes('fish #0 unreachable')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: overlapping platforms are caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  /* WS-REZ: shove platform #2 onto platform #1's own z (from the data). */
  bad.platforms[2].z = bad.platforms[1].z; bad.platforms[2].x = 0; // shoved onto platform #1
  const errs = validateLevel123(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('overlapping solid geometry')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: missing goal is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[2]));
  delete bad.goal;
  const errs = validateLevel123(bad, byId['world2-level1']);
  assert.ok(errs.some((e) => e.includes('schema: goal must be')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: broken entry-pad chain is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.platforms[0].top = 9.9; // entry pad no longer matches W1-L2's goal platform
  bad.spawn.y = 9.9;
  const errs = validateLevel123(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('entry pad mismatch')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: widened dash gap is caught (goal unreachable)', () => {
  const bad = JSON.parse(JSON.stringify(levels[4]));
  bad.platforms[3].z = -899; // dash gap 7.0 -> 14.0, beyond even double+dash (13.6)
  bad.platforms[4].z = -905; // keep the P3->P4 leg intact so only the gap breaks
  bad.fish[3].z = -899; bad.fish[4].z = -905;
  bad.enemies[0].z = -899;
  const errs = validateLevel123(bad, levels[3]);
  assert.ok(errs.some((e) => e.includes('goal platform unreachable')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: World 1 gap crossable only by double jump is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  bad.platforms[2].top = 3.6; // rise 2.4 from platform #1 — single jump cannot climb it
  bad.fish[2].y = 4.6;
  const errs = validateLevel123(bad, byId['world1-level1']);
  assert.ok(errs.some((e) => e.includes('unreachable from spawn')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: secret on the critical path is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[0]));
  /* WS-REZ: sabotage coordinates come from the level data — the secret
     fish moves onto this level's goal platform (centre = goal z). */
  bad.fish[8] = { x: 0, y: 3.0, z: levels[0].goal.z }; // secret fish moved onto the goal platform
  const errs = validateLevel123(bad, byId['world1-level1']);
  assert.ok(errs.some((e) => e.includes('not a secret') || e.includes('critical path')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: F7 inside the goal radius is caught (gold unattainable)', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.fish[7].x = -3; bad.fish[7].z = levels[1].goal.z - 1; // W1-L3 F7 back inside the 3.4 circle
  const errs = validateLevel123(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('pickup circle reaches inside the 3.4 goal radius')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: secret on the opposite side of the goal from F7 is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[2]));
  bad.platforms[8].x = 9; bad.fish[8].x = 9; // W2-L2 secret back east, F7 west
  const errs = validateLevel123(bad, byId['world2-level1']);
  assert.ok(errs.some((e) => e.includes('inside the 3.4 radius')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: fish on the shared entry island is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  /* W1-L3's entry pad == W1-L2's goal island (centre = W1-L2 goal z);
     W1-L2 leaves 1 fish behind (8 required of 9), so a pad fish here
     is still an error — unlike W1-L2's own fish 0 on the W1-L1 pad. */
  bad.fish[0] = { x: 0, y: 3.0, z: levels[0].goal.z }; // onto W1-L2's goal island (= this level's entry pad)
  const errs = validateLevel123(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('shared entry island')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: checkpoint off its platform is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[2]));
  /* Find a genuine internal void between two platform z-spans of this
     level, from the data — the mid checkpoint goes there. */
  const spans = levels[2].platforms.map((p) => [p.z - p.d / 2, p.z + p.d / 2]).sort((a, b) => a[0] - b[0]);
  let voidZ = null;
  for (let i = 1; i < spans.length; i++) {
    if (spans[i][0] - spans[i - 1][1] >= 0.5) { voidZ = (spans[i - 1][1] + spans[i][0]) / 2; break; }
  }
  assert.ok(voidZ !== null, 'setup: no internal void in W2-L2 to sabotage into');
  bad.checkpoints[0].z = voidZ; // mid checkpoint into the void between platforms
  const errs = validateLevel123(bad, byId['world2-level1']);
  assert.ok(errs.some((e) => e.includes('sits on no platform')), 'no error raised: ' + errs.join(' | '));
});
check('sabotage: L3 goal checkpoint is caught', () => {
  const bad = JSON.parse(JSON.stringify(levels[1]));
  bad.checkpoints.push({ top: levels[1].goal.top, x: levels[1].goal.x, z: levels[1].goal.z }); // a checkpoint on W1-L3's goal
  const errs = validateLevel123(bad, levels[0]);
  assert.ok(errs.some((e) => e.includes('no goal checkpoint') || e.includes('exactly 1 checkpoint')), 'no error raised: ' + errs.join(' | '));
});

console.log(failures === 0
  ? '\nWorlds 1-3 expansion levels: ALL CHECKS PASSED (6 levels, 54 fish, 9 checkpoints, 6 goals)'
  : '\nWorlds 1-3 expansion levels: ' + failures + ' CHECK(S) FAILED');
process.exitCode = failures ? 1 : 0;
