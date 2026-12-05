'use strict';
/* WS-W5 — writes the three World 5 level JSONs (minified single-line,
 * like the W4 files) from JS objects so theme colours can be written
 * as hex literals. Geometry is the designed layout; the validator
 * (test-world5-levels.js) and the prover are the authority on whether
 * it stands — rerun this script after any geometry change, then
 * re-inline + re-validate.
 */
const fs = require('node:fs');
const path = require('node:path');
const DIR = path.join(__dirname, '..', 'src', 'levels');

const THEME = {
  fog: 0xdfe9f2, skyTop: 0xe8f2fa, skyBottom: 0x8fa8c0,
  sunColor: 0xffe0a0, hemiSky: 0xdceaf5, hemiGround: 0x5a6a7a,
  /* music/ambience live INSIDE theme (W4 pattern): applyTheme reads
     theme.music to set the track — top-level fields are ignored. */
  music: 'blizzard-ridge', ambience: 'howling-wind',
};
const COMMON = {
  world: 5, formatVersion: 1,
  theme: THEME, mechanics: ['walk', 'jump', 'doubleJump', 'wind'],
};
function plat(x, z, w, d, top, extra) {
  return Object.assign({ x, z, w, d, top, material: 'ice' }, extra || {});
}
function fish(x, y, z) {
  return { x, y, z };
}
function crab(x, y, z, range, axis, speed) {
  return { type: 'crab', x, top: y, z, range, axis, speed };
}
function wind(x, z, w, d, top, direction, strength, period, duration, phase) {
  return { type: 'wind', x, z, w, d, top, direction, strength, period, duration, phase };
}
function decor(type, x, y, z, extra) {
  return Object.assign({ type, x, top: y, z }, extra || {});
}

const L1 = Object.assign({}, COMMON, {
  id: 'world5-level1-first-gust', name: 'First Gust', level: 1,
  prev: null, next: 'world5-level2-shelter-run', unlocks: 2,
  fishRequired: 7, par: { goldTime: 19, silverTime: 20 },
  spawn: { x: 0, y: 10.2, z: -270 },
  platforms: [
    plat(0, -272, 12, 10, 10.2),            // #0 entry pad
    plat(0, -282, 8, 7, 10.4),             // #1 bridge (wind Z1)
    plat(6.5, -282, 5, 4, 10.4, { shelter: true }), // #2 alcove
    plat(0, -290, 6, 5, 10.8),             // #3
    plat(-4, -297, 7, 5, 11.2),            // #4 (wind Z2)
    plat(0, -305, 6, 5, 11.6, { shelter: true }),  // #5
    plat(4, -312, 5, 5, 12.0),             // #6
    plat(0, -320, 11, 9, 12.4),            // #7 goal island
    plat(-9, -322, 4, 4, 14.9),            // #8 secret ledge (rise 2.5)
  ],
  fish: [
    fish(0, 11.4, -282), fish(8, 11.4, -282), fish(0, 11.8, -290),
    fish(-4, 12.2, -297), fish(2, 12.6, -305), fish(4, 13.0, -312),
    fish(2, 13.4, -321),
    fish(-9, 15.9, -322),
  ],
  secrets: [{ id: 'w5l1-behind-the-windmill', fishIndex: 7, hint: 'Behind the windmill on the goal island — jump west from the island\'s edge onto the hidden ledge.' }],
  notes: 'World 5 opener: wind is taught on a wide safe bridge (platform index 1) with a 3.5 s lull and a tailwind that helps, never hurts. The alcove (index 2) teaches shelter: the crab guards a fish there but the platform is wind-free. The goal island\'s windmill (decor, scale 1.2) hides the secret ledge west of it (index 8, rise 2.5). Gusts never push the player off a checkpoint island: both checkpoints sit on sheltered or wind-free platforms. Pars from the 5-seed prover (2026-12-05): best 18.10 s, slowest 19.03 s — gold 19, silver 20.',
  checkpoints: [
    { x: -2, top: 11.6, z: -305 }, { x: 3.8, top: 12.4, z: -318 },
  ],
  goal: { x: -1, top: 12.4, z: -323 },
  enemies: [crab(5.8, 10.4, -282, 1.0, 'x', 1.2)],
  hazards: [
    wind(0, -282, 8, 7, 10.4, 90, 18, 5.5, 2, 0),
    wind(-4, -297, 7, 5, 11.2, 0, 18, 5.5, 2, 2.75),
  ],
  decor: [
    decor('windsock', 3.5, 10.4, -283), decor('shelter', 4.5, 10.4, -284),
    decor('lantern', 8.5, 10.4, -284), decor('flag', -2.5, 10.8, -291.5),
    decor('pine', 2.5, 10.8, -288.5), decor('lantern', -2.5, 11.6, -307),
    decor('shelter', 2.5, 11.6, -307), decor('mound', 2, 12.0, -310),
    decor('windmill', -4.5, 12.4, -322, { scale: 1.2 }),
    decor('windsock', 5, 12.4, -324),
  ],
});

const L2 = Object.assign({}, COMMON, {
  id: 'world5-level2-shelter-run', name: 'Shelter Run', level: 2,
  prev: 'world5-level1-first-gust', next: 'world5-level3-whiteout-pass', unlocks: 3,
  fishRequired: 8, par: { goldTime: 18, silverTime: 19 },
  spawn: { x: 0, y: 12.4, z: -318 },
  platforms: [
    plat(0, -320, 11, 9, 12.4),            // #0 entry (= L1 goal island)
    plat(0, -329, 7, 8, 12.6),             // #1 (wind Z1)
    plat(-5, -336, 6, 5, 12.8, { shelter: true }), // #2
    plat(0, -345.7, 6, 5, 13.0),           // #3 (wind Z2; 4.7u lull-only jump)
    plat(5, -352, 5, 5, 13.2, { shelter: true }),  // #4
    plat(0, -360, 6, 5, 13.4),             // #5
    plat(-5, -368, 5, 5, 13.6),            // #6
    plat(-5, -374, 4, 4, 16.6),            // #7 high ledge (rise 3.0)
    plat(0, -377, 6, 5, 13.8),             // #8
    plat(0, -388, 11, 9, 13.8, { shelter: true }), // #9 goal island
  ],
  fish: [
    fish(0, 13.6, -329), fish(-3.5, 13.8, -336), fish(0, 14.0, -345.7),
    fish(3.5, 14.2, -352), fish(0, 14.4, -360), fish(-5, 14.6, -367),
    fish(-5, 17.6, -374),
    fish(0, 14.8, -377), fish(-2, 14.8, -386),
  ],
  secrets: [{ id: 'w5l2-updraft-ledge', fishIndex: 6, hint: 'A high ledge north of the sixth platform — ride the updraft, or double-jump from the platform\'s edge.' }],
  notes: 'Shelter Run: alternating gust/shelter rhythm. The jump from the shelter alcove (index 2) to platform index 3 is 4.7u into a headwind — a single jump clears it in a lull (max ~5.2) but not against the gust (headwind range ~4.5); a double jump bypasses it, by design (mastery). The updraft lifts the player to the high ledge (index 7, rise 3.0) for the secret fish. Spikes + crab share the sheltered platform index 4 — the only double hazard in the world, and the spikes sit in the corner, off the path. Pars from the 5-seed prover (2026-12-05): best 17.15 s, slowest 18.08 s — gold 18, silver 19.',
  checkpoints: [
    { x: -2, top: 13.4, z: -360 }, { x: 3.8, top: 13.8, z: -388 },
  ],
  goal: { x: 0, top: 13.8, z: -391 },
  enemies: [
    crab(-6.4, 12.8, -336, 1.0, 'x', 1.3),
    crab(6, 13.2, -352, 1.0, 'z', 1.3),
  ],
  hazards: [
    wind(0, -329, 7, 8, 12.6, 90, 22, 5, 2, 0),
    wind(0, -344.2, 6, 12, 13.0, 270, 24, 5, 2, 2.5), // covers #3 + the gap
    { type: 'updraft', x: -5, z: -371, w: 4, d: 6, top: 13.6, strength: 34, period: 5, duration: 2.5, phase: 1.0 },
    { type: 'spikes', x: 6.5, top: 13.2, z: -350 },
  ],
  decor: [
    decor('windsock', 3, 12.6, -330), decor('lantern', -7, 12.8, -337),
    decor('shelter', -7.5, 12.8, -334), decor('flag', -2.5, 13.0, -346),
    decor('lantern', 7, 13.2, -353), decor('pine', -4, 13.4, -361),
    decor('windsock', 2.5, 13.6, -369), decor('flag', -6.5, 16.6, -375),
    decor('pine', 2.5, 13.8, -378), decor('windsock', 5, 13.8, -388),
    decor('shelter', -4.5, 13.8, -388),
  ],
});

const L3 = Object.assign({}, COMMON, {
  id: 'world5-level3-whiteout-pass', name: 'Whiteout Pass', level: 3,
  prev: 'world5-level2-shelter-run', next: null, unlocks: null,
  fishRequired: 7, par: { goldTime: 19, silverTime: 20 },
  spawn: { x: 0, y: 13.8, z: -386 },
  platforms: [
    plat(0, -388, 11, 9, 13.8),            // #0 entry (= L2 goal island)
    plat(0, -397, 7, 6, 14.0),             // #1 (wind Z1)
    plat(-5, -404, 6, 5, 14.2, { shelter: true }), // #2
    plat(0, -412, 8, 5, 14.4),             // #3 (wind Z2)
    plat(4, -419, 6, 6, 14.6),             // #4 (wind Z3)
    plat(0, -427, 7, 6, 14.8, { shelter: true }),  // #5
    plat(-4, -435, 8, 5, 15.0),            // #6 (wind Z4)
    plat(0, -443, 6, 8, 15.2),             // #7 (wind Z5)
    plat(-10, -450, 5, 4, 15.4),           // #8 wind corridor (secret)
    plat(0, -451, 6, 6, 15.4),             // #9 (wind Z7)
    plat(0, -459, 12, 10, 16.0, { shelter: true }), // #10 hut island
    plat(9, -461, 4, 4, 18.5),             // #11 hut ledge (rise 2.5)
  ],
  fish: [
    fish(0, 15.0, -397), fish(-3.5, 15.2, -404), fish(0, 15.4, -412),
    fish(4, 15.6, -419), fish(2, 15.8, -425), fish(-2.5, 16.0, -435),
    fish(0, 16.2, -443),
    fish(-10, 16.4, -450),
    fish(9, 19.5, -461),
  ],
  secrets: [{ id: 'w5l3-wind-corridor', fishIndex: 7, hint: 'A windy corridor west of the seventh platform — wait for the lull, then jump west across the gap.' }, { id: 'w5l3-behind-the-hut', fishIndex: 8, hint: 'Behind the windmill hut on the final island — jump east from the island\'s edge onto the hidden ledge.' }],
  notes: 'Whiteout Pass: sustained wind, 2.5 s lulls, the hardest timing level. Every platform carries wind except the three sheltered guard posts (indices 2, 5, 10). The wind corridor (index 8) is a lull-only single jump west from platform index 7 (4.6u diagonal against an east wind; a double jump bypasses it, by design). The hut island (index 10, sheltered) is the final checkpoint; the windmill hut (decor, scale 2.0) is the world landmark, visible from the entry. The secret ledge east of the hut (index 11, rise 2.5) holds the last fish. Pars from the 5-seed prover (2026-12-05): best 18.28 s, slowest 18.32 s — gold 19, silver 20 (the route is near-deterministic, so the 1 s silver grace is the validator minimum; gold needs all 9 fish in 19 s, silver 8 fish in 20 s).',
  checkpoints: [
    { x: 2.5, top: 14.8, z: -427 }, { x: 3.8, top: 16.0, z: -459 },
  ],
  goal: { x: 0, top: 16.0, z: -462 },
  enemies: [
    crab(-6.4, 14.2, -404, 1.0, 'x', 1.4),
    crab(-2.8, 14.8, -427, 1.0, 'z', 1.4),
    crab(4.4, 16.0, -457, 1.0, 'x', 1.5),
  ],
  hazards: [
    wind(0, -397, 7, 6, 14.0, 90, 28, 4.5, 2, 0),
    wind(0, -412, 8, 5, 14.4, 0, 28, 4.5, 2, 2.25),
    wind(4, -419, 6, 6, 14.6, 270, 28, 4.5, 2, 0),
    wind(-4, -435, 8, 5, 15.0, 180, 28, 4.5, 2, 2.25),
    wind(0, -443, 6, 8, 15.2, 90, 28, 4.5, 2, 0),
    wind(-7.5, -448.5, 11, 9, 15.4, 0, 28, 4.5, 2, 0), // covers the #7->#8 flight
    wind(0, -451, 6, 6, 15.4, 270, 28, 4.5, 2, 2.25),
  ],
  decor: [
    decor('windsock', 3, 14.0, -398), decor('lantern', -7, 14.2, -405),
    decor('shelter', -7.5, 14.2, -402), decor('flag', -3, 14.4, -413),
    decor('pine', 3.5, 14.6, -417), decor('lantern', -3.5, 14.8, -429),
    decor('shelter', 3, 14.8, -429), decor('windsock', 2.5, 15.2, -444),
    decor('flag', -2.5, 15.4, -452),
    decor('windmill', -4, 16.0, -461, { scale: 2.0 }),
    decor('pine', -5.5, 16.0, -456), decor('shelter', 5, 16.0, -462),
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
fs.writeFileSync(path.join(DIR, 'world5-level1-first-gust.json'), JSON.stringify(sortKeys(L1)) + '\n');
fs.writeFileSync(path.join(DIR, 'world5-level2-shelter-run.json'), JSON.stringify(sortKeys(L2)) + '\n');
fs.writeFileSync(path.join(DIR, 'world5-level3-whiteout-pass.json'), JSON.stringify(sortKeys(L3)) + '\n');
console.log('wrote world5-level1-first-gust.json, world5-level2-shelter-run.json, world5-level3-whiteout-pass.json');
