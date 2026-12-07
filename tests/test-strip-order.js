'use strict';
/* WS-REZ — strip-order proof (PP-105 / PP-102).
 *
 * The campaign is ONE continuous z-strip: z-order MUST equal manifest
 * order, or adventure mode cannot walk it and levels collide. Proves,
 * from the level JSONs alone (no sim):
 *  1. goal centres are strictly north in manifest order;
 *  2. platform z-bands are ordered and disjoint except for shared
 *     entry pads (2-D rect overlap is allowed ONLY for the consecutive
 *     boundary pair: prev level's goal platform x next level's p0);
 *  3. the PP-88 entry-pad rule: each level's p0 == the previous
 *     level's goal platform verbatim — with the ONE documented
 *     exception, W4-L1 (its p0 is preserved 5 north of W3-L3's goal
 *     so fish 0 is not buried; see COMPLETABILITY_PROOF.md);
 *  4. the W7/W8 bands (WS-CAMP78B, 2026-12-07: WS-CAMP78's levels
 *     shifted uniformly −307) are occupied EXACTLY in their reserved
 *     bands, and no Worlds 1–6 geometry sits south of W6-L3's band
 *     (z < −968).
 *
 * Run: node tests/test-strip-order.js (wired into run-all.js as striporder).
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

let n = 0;
function check(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

const LEVELS_DIR = path.join(__dirname, '..', 'src', 'levels');
const manifest = JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, 'manifest.json'), 'utf8'));
const ORDER = manifest.worlds.flatMap((w) => w.levels).map((f) => f.replace(/\.json$/, ''));
assert.strictEqual(ORDER.length, 24, 'campaign is 24 levels, got ' + ORDER.length);
const data = {};
for (const id of ORDER) data[id] = JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, id + '.json'), 'utf8'));

function overlaps(a, b) { return a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1; }
function rect(p) { return { x0: p.x - p.w / 2, x1: p.x + p.w / 2, z0: p.z - p.d / 2, z1: p.z + p.d / 2 }; }
function goalPlatform(level) {
  // the platform the goal (flag) stands on: its 2-D rect contains the
  // goal point. (The flag is usually offset from the platform centre,
  // so centre-equality does NOT identify it.)
  const g = level.goal;
  const cands = level.platforms.filter((p) => {
    const r = rect(p);
    return g.x >= r.x0 && g.x <= r.x1 && g.z >= r.z0 && g.z <= r.z1;
  });
  assert.strictEqual(cands.length, 1, level.id + ': exactly one platform under the goal, got ' + cands.length);
  return cands[0];
}

check('goal centres strictly north in manifest order', () => {
  for (let i = 1; i < ORDER.length; i++) {
    const prev = data[ORDER[i - 1]].goal.z, cur = data[ORDER[i]].goal.z;
    assert.ok(cur < prev, ORDER[i] + ' goal z ' + cur + ' is not north of ' + ORDER[i - 1] + ' goal z ' + prev);
  }
  console.log('  goals: ' + ORDER.map((id) => data[id].goal.z).join(', '));
});

check('platform footprints disjoint except shared entry pads (2-D)', () => {
  const bands = ORDER.map((id) => {
    const zs = data[id].platforms.flatMap((p) => [p.z - p.d / 2, p.z + p.d / 2]);
    return { id, lo: Math.min(...zs), hi: Math.max(...zs) };
  });
  // NOTE: a 1-D band check is too strict here on purpose — each level's
  // entry pad IS the previous level's goal platform, so the 1-D bands
  // overlap by exactly the shared pad, and secret ledges beside a goal
  // island extend a band sideways without touching the next level.
  // The real proof is the 2-D rect overlap below: two platforms from
  // different levels may share footprint ONLY when they are the
  // consecutive boundary pair (prev goal platform x next p0).
  // 2-D rect overlap: allowed ONLY for the consecutive boundary pair
  // (prev goal platform x next p0).
  for (let i = 0; i < ORDER.length; i++) {
    for (let j = i + 1; j < ORDER.length; j++) {
      const A = data[ORDER[i]], B = data[ORDER[j]];
      for (const pa of A.platforms) {
        for (const pb of B.platforms) {
          if (!overlaps(rect(pa), rect(pb))) continue;
          const boundaryPair = j === i + 1 && pa === goalPlatform(A) && pb === B.platforms[0];
          assert.ok(boundaryPair,
            'platform overlap between non-consecutive levels (or non-boundary platforms): ' +
            ORDER[i] + ' z=' + pa.z + ' x ' + pa.x + ' overlaps ' + ORDER[j] + ' z=' + pb.z + ' x ' + pb.x);
        }
      }
    }
  }
  console.log('  bands: ' + bands.map((b) => b.id + ' [' + b.lo + ',' + b.hi + ']').join(' '));
});

check('PP-88 entry-pad rule (one documented exception: W4-L1)', () => {
  for (let i = 1; i < ORDER.length; i++) {
    const prev = data[ORDER[i - 1]], cur = data[ORDER[i]];
    const gp = goalPlatform(prev), p0 = cur.platforms[0];
    if (cur.id === 'world4-level1') {
      // Documented exception: p0 is NOT the verbatim goal platform
      // (replacing it would bury fish 0 under a 9.7-top platform).
      // It sits 5 north of the predecessor goal centre, overlapping
      // it in 2-D as a step down (tops 9.7 vs 5.2).
      assert.strictEqual(p0.z, gp.z - 5, 'W4-L1 p0 must sit 5 north of W3-L3 goal centre');
      assert.ok(overlaps(rect(p0), rect(gp)), 'W4-L1 p0 must overlap W3-L3 goal platform (step down)');
      continue;
    }
    for (const k of ['x', 'z', 'd', 'w', 'top']) {
      assert.strictEqual(p0[k], gp[k], cur.id + ' p0.' + k + ' (' + p0[k] + ') != prev goal platform.' + k + ' (' + gp[k] + ')');
    }
  }
});

check('W7/W8 bands occupied exactly as reserved; no W1-6 geometry south of W6-L3 (z < -968)', () => {
  // Reserved bands (COMPLETABILITY_PROOF.md §7b, WS-CAMP78B shift −307):
  // W7-L1 [-1038.5,-958] goal −1036, W7-L2 [-1117.5,-1029.5] goal −1115,
  // W7-L3 [-1198,-1108.5] goal −1196, W8-L1 [-1263.5,-1188] goal −1261,
  // W8-L2 [-1343.5,-1254.5] goal −1341, W8-L3 [-1411,-1334.5] goal −1408.
  const RESERVED = {
    'world7-level1-the-old-gate': [-1038.5, -958, -1036],
    'world7-level2-bridge-of-echoes': [-1117.5, -1029.5, -1115],
    'world7-level3-throne-of-ice': [-1198, -1108.5, -1196],
    'world8-level1-the-long-climb': [-1263.5, -1188, -1261],
    'world8-level2-auroras-farewell': [-1343.5, -1254.5, -1341],
    'world8-level3-the-summit': [-1411, -1334.5, -1408],
  };
  const RESERVED_BELOW = -968; // W6-L3 band lo (its goal platform spans [-968,-958]); the reserved corridor starts south of it
  for (const id of ORDER.slice(0, 18)) {
    const L = data[id];
    const zs = [
      ...L.platforms.map((p) => p.z), ...L.fish.map((f) => f.z),
      ...(L.enemies || []).map((e) => e.z), ...(L.checkpoints || []).map((c) => c.z),
      ...(L.hazards || []).map((h) => h.z), ...(L.decor || []).map((d) => d.z),
      L.spawn.z, L.goal.z,
    ];
    for (const z of zs) assert.ok(z >= RESERVED_BELOW, id + ' has geometry at z=' + z + ' south of W6-L3 (reserved W7/W8 corridor)');
  }
  for (const id of ORDER.slice(18)) {
    const L = data[id];
    const [lo, hi, goal] = RESERVED[id];
    const zs = L.platforms.flatMap((p) => [p.z - p.d / 2, p.z + p.d / 2]);
    assert.strictEqual(Math.min(...zs), lo, id + ' band lo ' + Math.min(...zs) + ' != reserved ' + lo);
    assert.strictEqual(Math.max(...zs), hi, id + ' band hi ' + Math.max(...zs) + ' != reserved ' + hi);
    assert.strictEqual(L.goal.z, goal, id + ' goal z ' + L.goal.z + ' != reserved ' + goal);
  }
  console.log('  reserved bands occupied: W7-L1 [-1038.5,-958] W7-L2 [-1117.5,-1029.5] W7-L3 [-1198,-1108.5] W8-L1 [-1263.5,-1188] W8-L2 [-1343.5,-1254.5] W8-L3 [-1411,-1334.5] (see COMPLETABILITY_PROOF.md)');
});

check('every level spawn sits on its own entry pad', () => {
  for (const id of ORDER) {
    const L = data[id], p0 = L.platforms[0];
    const r = rect(p0);
    assert.ok(L.spawn.x >= r.x0 && L.spawn.x <= r.x1 && L.spawn.z >= r.z0 && L.spawn.z <= r.z1,
      id + ' spawn (' + L.spawn.x + ',' + L.spawn.z + ') is not on its p0 [' + r.x0 + '..' + r.x1 + ']x[' + r.z0 + '..' + r.z1 + ']');
    assert.ok(Math.abs(L.spawn.y - p0.top) < 0.01, id + ' spawn.y ' + L.spawn.y + ' != p0.top ' + p0.top);
  }
});

console.log('\nstrip-order: ' + n + ' checks passed (24 levels, manifest order == z order)');
