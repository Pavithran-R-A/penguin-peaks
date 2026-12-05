'use strict';
/* WS-W6 — writes the three World 6 level JSONs (minified single-line,
 * like the W4/W5 files) from JS objects so theme colours can be
 * written as hex literals. Geometry is the designed layout; the
 * validator (test-world6-levels.js) and the prover are the authority
 * on whether it stands — rerun this script after any geometry change,
 * then re-inline + re-validate.
 *
 * World 6 — Aurora Isles (WORLD_DESIGNS.md): night indigo, green
 * aurora bands, lantern light. The course continues north from the
 * World 5 goal island (0,-459) 12x10 top 16 — each level's platform
 * #0 == the previous level's goal platform verbatim (entry-pad rule).
 * All gaps <= 3.5u except the L3 wisp-crossing leg (4.5u, rise 0.8 —
 * a running single jump clears ~5.2u; the prover is the authority).
 * Secret ledges rise 2.5 above their goal island — double-jump only.
 * Pars are placeholders (gold 20 / silver 21) until the 5-seed
 * prover derives real ones — update them from the prover, never
 * invent them.
 */
const fs = require('node:fs');
const path = require('node:path');
const DIR = path.join(__dirname, '..', 'src', 'levels');

const THEME = {
  fog: 0x0c1226, skyTop: 0x0c1226, skyBottom: 0x1a2b4a,
  sunColor: 0xb78cff, hemiSky: 0x2a3a5e, hemiGround: 0x0c1226,
  /* music/ambience live INSIDE theme (W4 pattern): applyTheme reads
     theme.music to set the track — top-level fields are ignored
     (PP-46: the W5 JSONs first carried them top-level and the
     blizzard track never switched). */
  music: 'aurora-isles', ambience: 'night-crickets',
};
const COMMON = {
  world: 6, formatVersion: 1.1,
  theme: THEME, mechanics: ['walk', 'jump', 'doubleJump', 'rune'],
};
function plat(x, z, w, d, top, extra) {
  return Object.assign({ x, z, w, d, top, material: 'ice' }, extra || {});
}
function fish(x, y, z) {
  return { x, y, z };
}
function wisp(x, y, z, range, axis, speed) {
  return { type: 'wisp', x, top: y, z, range, axis, speed };
}
function rune(id, x, y, z, lights, order) {
  return { type: 'rune', id, x, top: y, z, lights, order };
}
function decor(type, x, y, z, extra) {
  return Object.assign({ type, x, top: y, z }, extra || {});
}

const L1 = Object.assign({}, COMMON, {
  id: 'world6-level1-first-light', name: 'First Light', level: 1,
  prev: null, next: 'world6-level2-rune-garden', unlocks: 2,
  fishRequired: 6, par: { goldTime: 17, silverTime: 22 }, // WS-W6: 5-seed prover 2026-12-05 — best 16.63, slowest 21.68
  spawn: { x: 0, y: 16.0, z: -457 },
  platforms: [
    plat(0, -459, 12, 10, 16.0),            // #0 entry (= W5 L3 goal island)
    plat(0, -469, 7, 6, 16.4),             // #1 rune isle (rune-1)
    plat(-4, -477, 6, 5, 16.8),            // #2 wisp isle
    plat(0, -485, 6, 5, 17.2, { seg: 'seg-a', litBy: 'rune-1' }), // #3 lit segment
    plat(4, -492, 6, 5, 17.6),             // #4
    plat(0, -500, 7, 6, 18.0),            // #5 checkpoint isle
    plat(-4, -508, 6, 5, 18.4),            // #6
    plat(0, -516, 11, 9, 18.8),            // #7 goal island
    plat(-9, -518, 4, 4, 21.3),            // #8 secret ledge (rise 2.5)
  ],
  fish: [
    fish(0, 17.4, -469), fish(-4, 17.8, -477), fish(0, 18.2, -485),
    fish(4, 18.6, -492), fish(0, 19.0, -500), fish(2, 19.8, -517),
    fish(-9, 22.3, -518),
  ],
  secrets: [{ id: 'w6l1-behind-the-arch', fishIndex: 6, hint: 'Behind the arch on the goal island — double-jump west from the island\'s edge onto the hidden ledge.' }],
  notes: 'Aurora Isles opener: one rune, one path. Step on the rune on the first isle and the glowing segment ahead lights up — a wrong step lights nothing, so there is nothing to lose. The wisp on the second isle drifts slowly and is easy to wait out. The goal island\'s lantern arch hides the secret ledge west of it (index 8, rise 2.5, double-jump only). 7 fish (6 on the route + 1 secret); fishRequired 6 is every non-secret fish. Pars are placeholders (gold 20 / silver 21) until the 5-seed prover derives real ones.',
  checkpoints: [
    { x: -2, top: 18.0, z: -500 }, { x: 3.8, top: 18.8, z: -514 },
  ],
  goal: { x: -1, top: 18.8, z: -519 },
  puzzles: [
    rune('rune-1', 0, 16.4, -469, ['seg-a'], 1),
  ],
  enemies: [wisp(-4, 16.8, -477, 2, 'x', 0.6)],
  decor: [
    decor('nightpine', 4.5, 16.0, -462), decor('lantern', -2.5, 16.4, -471),
    decor('nightpine', -6.5, 16.8, -479), decor('lantern', 2.5, 17.2, -487),
    decor('nightpine', 5.5, 17.6, -494), decor('lantern', -3, 18.0, -502),
    decor('nightpine', -6.5, 18.4, -510),
    decor('lantern-arch', -4, 18.8, -520, { scale: 1.5 }),
    decor('lantern', 4.5, 18.8, -518),
  ],
});

const L2 = Object.assign({}, COMMON, {
  id: 'world6-level2-rune-garden', name: 'Rune Garden', level: 2,
  prev: 'world6-level1-first-light', next: 'world6-level3-the-long-night', unlocks: 3,
  fishRequired: 7, par: { goldTime: 23, silverTime: 32 }, // WS-W6: 5-seed prover — best 22.98, slowest 31.97
  spawn: { x: 0, y: 18.8, z: -514 },
  platforms: [
    plat(0, -516, 11, 9, 18.8),            // #0 entry (= L1 goal island)
    plat(0, -525, 7, 6, 19.2),             // #1 rune-1 isle
    plat(-4, -533, 6, 5, 19.6),            // #2 rune-2 isle (wisp-1)
    plat(0, -541, 6, 5, 20.0, { seg: 'seg-a', litBy: 'rune-1' }), // #3 lit segment
    plat(4, -549, 5, 4, 20.4, { seg: 'seg-b', litBy: 'rune-2', move: { axis: 'z', range: 2, speed: 1.0 } }), // #4 moving lit platform
    plat(0, -557, 7, 6, 20.8),             // #5 checkpoint isle
    plat(-4, -565, 6, 5, 21.2),            // #6 rune-3 isle (wisp-2)
    plat(0, -573, 6, 5, 21.6, { seg: 'seg-c', litBy: 'rune-3' }), // #7 lit segment
    plat(0, -581, 11, 9, 22.0),            // #8 goal island
    plat(9, -581, 4, 4, 24.5, { seg: 'seg-d', litBy: 'rune-3' }), // #9 secret ledge (rise 2.5)
  ],
  fish: [
    fish(0, 20.2, -525), fish(-4, 20.6, -533), fish(0, 21.0, -541),
    fish(4, 21.4, -549), fish(0, 21.8, -557), fish(0, 22.6, -573),
    fish(2, 23.0, -580),
    fish(9, 25.5, -581),
  ],
  secrets: [{ id: 'w6l2-third-rune-ledge', fishIndex: 7, hint: 'The third rune lights a hidden ledge east of the goal island — double-jump from the island\'s east edge once the rune is lit.' }],
  notes: 'Rune Garden: the three-rune sequence. Rune-1 lights the segment ahead; rune-2 lights a MOVING platform\'s path (index 4, z range 2 — time the jump for the platform\'s near phase; the fish sits at the platform\'s base centre and stays over it at every patrol phase); rune-3 lights the segment ahead AND the secret ledge east of the goal island (index 9, rise 2.5, double-jump only). A rune stepped on out of order lights nothing — the order is 1, 2, 3. 8 fish (7 on the route + 1 secret); fishRequired 7 is every non-secret fish. Pars are placeholders (gold 20 / silver 21) until the 5-seed prover derives real ones.',
  checkpoints: [
    { x: -2, top: 20.8, z: -557 }, { x: 3.8, top: 22.0, z: -579 },
  ],
  goal: { x: 0, top: 22.0, z: -584 },
  puzzles: [
    rune('rune-1', 0, 19.2, -525, ['seg-a'], 1),
    rune('rune-2', -4, 19.6, -533, ['seg-b'], 2),
    rune('rune-3', -4, 21.2, -565, ['seg-c', 'seg-d'], 3),
  ],
  enemies: [
    wisp(-4, 19.6, -533, 1.5, 'x', 0.6),
    wisp(-4, 21.2, -565, 1.5, 'x', 0.6),
  ],
  decor: [
    decor('nightpine', 4.5, 18.8, -519), decor('lantern', -3, 19.2, -527),
    decor('nightpine', -6.5, 19.6, -535), decor('lantern', -2.5, 20.0, -543),
    decor('nightpine', 3, 20.8, -559), decor('lantern', -6.5, 21.2, -567),
    decor('lantern', -2.5, 21.6, -575),
    decor('lantern-arch', -4, 22.0, -584, { scale: 1.5 }),
    decor('nightpine', 5, 22.0, -578),
  ],
});

const L3 = Object.assign({}, COMMON, {
  id: 'world6-level3-the-long-night', name: 'The Long Night', level: 3,
  prev: 'world6-level2-rune-garden', next: null, unlocks: null,
  fishRequired: 7, par: { goldTime: 30, silverTime: 44 }, // WS-W6: 5-seed prover — best 29.30, slowest 43.02 (wisp-wait variance)
  spawn: { x: 0, y: 22.0, z: -579 },
  platforms: [
    plat(0, -581, 11, 9, 22.0),            // #0 entry (= L2 goal island)
    plat(0, -590, 7, 6, 22.4),             // #1 rune-1 isle
    plat(-4, -598, 6, 5, 22.8),            // #2 wisp-1 isle
    plat(0, -606, 6, 5, 23.2, { seg: 'seg-a', litBy: 'rune-1' }), // #3 lit segment
    plat(4, -613, 6, 5, 23.6),             // #4 rune-2 isle
    plat(0, -621, 7, 6, 24.0),             // #5 checkpoint isle
    plat(-4, -629, 6, 5, 24.4),            // #6 rune-3 isle (wisp-2)
    plat(0, -637, 6, 5, 24.8, { seg: 'seg-b', litBy: 'rune-2' }), // #7 lit segment
    plat(4, -644, 6, 5, 25.2),             // #8 wisp-3 crossing (no fish)
    plat(0, -656, 12, 10, 26.0),           // #9 goal island (Aurora Arch)
    plat(-9, -654, 4, 4, 28.5),            // #10 high ledge secret (rise 2.5)
    plat(9, -658, 4, 4, 28.5, { seg: 'seg-d', litBy: 'rune-3' }), // #11 chain ledge secret (rise 2.5)
  ],
  fish: [
    fish(0, 23.4, -590), fish(-4, 23.8, -598), fish(0, 24.2, -606),
    fish(4, 24.6, -613), fish(0, 25.0, -621), fish(-4, 25.4, -629),
    fish(0, 25.8, -637),
    fish(-9, 29.5, -654),
    fish(9, 29.5, -658),
  ],
  secrets: [{ id: 'w6l3-high-route', fishIndex: 7, hint: 'A high ledge west of the goal island — double-jump from the island\'s west edge.' }, { id: 'w6l3-behind-the-chain', fishIndex: 8, hint: 'The third rune lights a hidden ledge east of the goal island — double-jump from the island\'s east edge once the rune is lit.' }],
  notes: 'The Long Night: the full rune chain across the isles (1, 2, 3) with three wisps. The wisp-crossing platform (index 8) carries no fish — it is a crossing, not a stop: wait for the wisp to drift clear. The last leg from the crossing to the goal island is 4.5u with a 0.8 rise — a running single jump clears it (~5.2u); the prover is the authority. The goal island holds two secrets: the high ledge west (index 10) and the rune-3-lit chain ledge east (index 11), both rise 2.5, double-jump only. 9 fish (7 on the route + 2 secrets); fishRequired 7 is every non-secret fish. Pars are placeholders (gold 20 / silver 21) until the 5-seed prover derives real ones.',
  checkpoints: [
    { x: -2, top: 24.0, z: -621 }, { x: 3.8, top: 26.0, z: -654 },
  ],
  goal: { x: 0, top: 26.0, z: -659 },
  puzzles: [
    rune('rune-1', 0, 22.4, -590, ['seg-a'], 1),
    rune('rune-2', 4, 23.6, -613, ['seg-b'], 2),
    rune('rune-3', -4, 24.4, -629, ['seg-d'], 3),
  ],
  enemies: [
    wisp(-4, 22.8, -598, 1.5, 'x', 0.6),
    wisp(-4, 24.4, -629, 1.2, 'z', 0.7),
    wisp(4, 25.2, -644, 1.5, 'x', 0.8),
  ],
  decor: [
    decor('nightpine', 4.5, 22.0, -584), decor('lantern', -3, 22.4, -592),
    decor('nightpine', -6.5, 22.8, -600), decor('lantern', -2.5, 23.2, -608),
    decor('nightpine', 6.5, 23.6, -615), decor('lantern', 3, 24.0, -623),
    decor('nightpine', -6.5, 24.4, -631), decor('lantern', -2.5, 24.8, -639),
    decor('nightpine', 6.5, 25.2, -646),
    decor('lantern-arch', -4, 26.0, -658, { scale: 2.0 }),
    decor('lantern', 5, 26.0, -654), decor('nightpine', 5.5, 26.0, -660),
  ],
});

function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') {
    const o = {};
    Object.keys(v).sort().forEach((k) => { o[k] = sortKeys(v[k]); });
    return o;
  }
  return v;
}
fs.writeFileSync(path.join(DIR, 'world6-level1-first-light.json'), JSON.stringify(sortKeys(L1)) + '\n');
fs.writeFileSync(path.join(DIR, 'world6-level2-rune-garden.json'), JSON.stringify(sortKeys(L2)) + '\n');
fs.writeFileSync(path.join(DIR, 'world6-level3-the-long-night.json'), JSON.stringify(sortKeys(L3)) + '\n');
console.log('wrote world6-level1-first-light.json, world6-level2-rune-garden.json, world6-level3-the-long-night.json');
