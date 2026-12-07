'use strict';
/* PP-98 (WS-REVAL, Medium) — Visual theme changes depend on soundtrack
 * identity.
 *
 * The adventure-mode theme switch (app/index.html ~4523-4530) applies
 * a level's theme ONLY when its soundtrack differs from the current
 * one:
 *   if(G.musicTrack!==(th.music||'sunset'))applyTheme(th);
 * applyTheme() itself is what sets the VISUAL palette (fog, sun, sky
 * gradient, sea) — but it is never called for a level whose music
 * matches the previous level's, so two adjacent levels with the same
 * soundtrack and different palettes render with the wrong visuals.
 * In the SHIPPED data every same-music level also shares its palette
 * (all three W4 levels are crystal-caverns + the same fog/sky; same
 * for W5/W6), so the symptom is latent today — the coupling is real
 * and bites the moment a same-music level gets its own palette (the
 * Worlds 7-8 / Worlds 1-3 expansion). This test proves the coupling
 * by giving World 4 Level 2 a distinct palette while keeping its
 * 'crystal-caverns' soundtrack, then walking W4 L1 -> L2 in
 * adventure mode: the sky must follow the player into L2.
 * Observable in the harness via document.body.style.background, which
 * applyTheme() writes from theme.skyTop/skyBottom (scene.fog is null
 * in the THREE stub, so fog is not observable here).
 *
 * Wired into tests/run-all.js (WS-F93, 2026-12-06).
 * Run: node tests/test-pp98-repro.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-98 — visual theme changes depend on soundtrack identity');

function sky(h) { return h.document.body.style.background || ''; }

check('entering a same-music level with a different palette changes the visuals', () => {
  const h = loadGame();
  h.game.startGame(); // adventure
  h.runFrames(5, 1 / 60);
  const l1 = h.game.levelById('world4-level1');
  const l2 = h.game.levelById('world4-level2');
  assert.ok(l1 && l2, 'setup failed: W4 levels not found');
  // Give L2 a DISTINCT palette while keeping its 'crystal-caverns' music.
  l2.theme = Object.assign({}, l2.theme, { skyTop: 0x111111, skyBottom: 0x222222, fog: 0x333333 });
  assert.equal(h.game.themeFor(l2).music, 'crystal-caverns', 'setup failed: L2 music is not crystal-caverns');
  // Stand in W4 L1: music switches sunset -> crystal-caverns, L1 sky applies.
  h.game.G.pos.set(0, 5.6, -437); // W4 L1 platform #1 (0,−437) — WS-REZ: was −130
  h.runFrames(5, 1 / 60);
  assert.equal(h.game.G.musicTrack, 'crystal-caverns', 'setup failed: music did not switch to crystal-caverns');
  const l1Sky = sky(h);
  assert.ok(l1Sky && !l1Sky.includes('#111111'), 'setup failed: L1 sky already shows the L2 palette (' + l1Sky + ')');
  // Walk into W4 L2 (same soundtrack, different palette).
  h.game.G.pos.set(0, 6.2, -477); // W4 L2 platform #1 (0,−477) — WS-REZ: was −170
  h.runFrames(5, 1 / 60);
  assert.equal(h.game.G.musicTrack, 'crystal-caverns', 'music changed unexpectedly');
  const l2Sky = sky(h);
  assert.ok(l2Sky.includes('#111111') && l2Sky.includes('#222222'),
    'visuals did not follow into W4 L2: sky stayed "' + l2Sky + '" (L1 sky was "' + l1Sky +
    '") although L2\'s palette is #111111/#222222 with the same soundtrack');
});

check('CONTROL: changing the soundtrack DOES apply the new palette (the gate is the music identity)', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  const l2 = h.game.levelById('world4-level2');
  l2.theme = Object.assign({}, l2.theme, { skyTop: 0x111111, skyBottom: 0x222222, fog: 0x333333 });
  h.game.G.pos.set(0, 5.6, -437); // W4 L1 platform #1 (0,−437) — WS-REZ: was −130 // W4 L1: music -> crystal-caverns
  h.runFrames(5, 1 / 60);
  h.game.G.pos.set(0, 6.2, -477); // W4 L2 platform #1 (0,−477) — WS-REZ: was −170 // W4 L2, same music: palette does not apply (PP-98)
  h.runFrames(5, 1 / 60);
  const stuckSky = sky(h);
  // Now change ONLY the soundtrack identity of the level the penguin stands in.
  l2.theme = Object.assign({}, l2.theme, { music: 'blizzard-ridge' });
  h.runFrames(5, 1 / 60);
  const newSky = sky(h);
  assert.ok(newSky.includes('#111111') && newSky.includes('#222222'),
    'even a soundtrack change did not apply the palette (sky "' + newSky + '", was "' + stuckSky + '") — the gate is not the music identity');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
