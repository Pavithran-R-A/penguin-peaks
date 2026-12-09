'use strict';
/* PP-127 (WS-REPRO125; fix wave owns the fix) — Competitive record revision.
 *
 * The campaign "revision" is only two counts. winGame()
 * (app/index.html ~5070) stamps a campaign best as:
 *   var curCamp = { levels: ALL_LEVELS.length, worlds: CAMPAIGN_MANIFEST.worlds.length };
 * and a best stamped with another campaign is archived only when
 * those counts differ (PP-72). winWorld() does the same per world
 * ({levels: worldLevels(w).length}, ~5032). recordLevelRun()
 * (src/saveStore.js, inlined ~3628) stores per-level bests as
 * {time, valid, fish} with no content stamp at all.
 * Two meaningfully different campaigns with the same 24 levels /
 * 8 worlds therefore share one revision: a record set on easy
 * geometry can never be distinguished from one set on hard geometry.
 *
 * REPRODUCTION (base ef33348): win the campaign twice — once on the
 * shipped content, once on content whose W1-L1 gold par is 14 s ->
 * 5 s, whose first fish is moved onto the spawn, and whose W1-L1
 * first platform is widened — and show both wins stamp the
 * identical {levels:24, worlds:8} and both bestTimes are treated
 * as current-campaign records.
 *
 * WS-FIX5 NOTE: winCampaign() below originally won by completing
 * ONLY the final level — which was itself the PP-125 bypass. After
 * the PP-125 fix that route no longer wins, so the helper now wins
 * by completing all 24 levels in order (the legitimate route, as in
 * the PP-125 control); the mutation is applied before the run. The
 * assertions under test — different contents stamp different
 * revisions — are unchanged.
 *
 * WHAT A PROPER REVISION MUST COVER (fix-wave requirement):
 * a stable content fingerprint (or explicit gameplay-rules
 * revision) computed over, per level: platform geometry
 * (position/size/top/move), fish positions, fishRequired, goal
 * position, par times, mechanics, enemy/hazard placement and
 * timing, checkpoint positions; plus global timing rules
 * (FIXED_DT, MAX_STEPS_PER_FRAME, stall/validity rules), movement
 * constants (speeds, jump/double-jump/dash/slide), and difficulty
 * settings. Historical records must be PRESERVED (archived with
 * their fingerprint, as PP-72 already archives by counts) — never
 * destroyed when the fingerprint changes.
 *
 * EXPECTED (after the fix wave): the two content variants stamp
 * different revisions, and a record set on one variant does not
 * block/overwrite a record on the other.
 * Run: node tests/test-pp127.js
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-127 — competitive record revision cannot distinguish different 24-level campaigns');

function winCampaign(h, mutate) {
  const g = h.game, G = g.G;
  g.startGame();
  if (mutate) mutate(g);
  // Legitimate route: complete all 24 levels in order (the PP-125
  // control). The old helper completed only the final level — the
  // PP-125 bypass, which the fix correctly refuses to win.
  const IDS = [];
  g.campaign.worlds.forEach((w) => w.levels.forEach((f) => IDS.push(f.replace(/\.json$/, ''))));
  for (const id of IDS) {
    const lv = g.levelById(id);
    G.levelFish[lv.id] = lv.fishRequired;
    G.pos.set(lv.goal.x, lv.goal.top, lv.goal.z);
    G.vel.set(0, 0, 0);
    h.runFrames(5, 1 / 60);
  }
  assert.equal(G.state, 'won', 'setup: campaign did not win (state=' + G.state + ')');
  return JSON.parse(h.ls.getItem('penguinPeaksSaveV1'));
}

check('two meaningfully different campaign contents share one revision stamp', () => {
  const base = winCampaign(loadGame(), null);
  assert.equal(base.bestTimeCampaign.levels, 24, 'setup: base stamp levels is not 24');
  assert.equal(base.bestTimeCampaign.worlds, 8, 'setup: base stamp worlds is not 8');
  assert.equal(typeof base.bestTimeCampaign.fingerprint, 'string', 'setup: base stamp carries no content fingerprint');
  assert.ok(base.bestTimeCampaign.fingerprint.length > 0, 'setup: base stamp fingerprint is empty');
  const variant = winCampaign(loadGame(), (g) => {
    const l1 = g.levelById('world1-level1');
    l1.par = { goldTime: 5, silverTime: 6 }; // gold par 14 s -> 5 s (W1-L1 carries no par literal; the 120/180 default is filled at runtime)
    l1.fish[0].x = l1.spawn.x; l1.fish[0].z = l1.spawn.z; // first fish moved onto the spawn
    l1.platforms[0].w = 40; // spawn platform widened 16 -> 40
    l1.fishRequired = 1; // objective gutted 8 -> 1
  });
  assert.notDeepEqual(variant.bestTimeCampaign, base.bestTimeCampaign,
    'BUG REPRODUCED: a campaign with gold par 14->5 s, a moved fish, a widened platform and fishRequired 8->1 stamps the SAME revision ' +
    JSON.stringify(variant.bestTimeCampaign) + ' as the shipped campaign — records from the two cannot be told apart');
});

check('per-level bests carry no content stamp either', () => {
  const h = loadGame();
  const g = h.game, G = g.G;
  g.startGame();
  const l1 = g.levelById('world1-level1');
  G.levelFish[l1.id] = l1.fishRequired;
  G.pos.set(l1.goal.x, l1.goal.top, l1.goal.z);
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / 60);
  const sd = JSON.parse(h.ls.getItem('penguinPeaksSaveV1'));
  const run = sd.bestRuns[l1.id];
  assert.ok(run, 'setup: no bestRuns entry recorded for W1-L1');
  assert.ok(run.fingerprint || run.revision || run.contentHash,
    'BUG REPRODUCED: per-level best run is ' + JSON.stringify(run) + ' — no content fingerprint/revision, so a best set on different geometry is indistinguishable');
});

check('the stamp is a content fingerprint, not counts only, in the shipped source', () => {
  const fs = require('fs');
  const path = require('path');
  const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  assert.ok(!/var curCamp=\{levels:ALL_LEVELS\.length,worlds:CAMPAIGN_MANIFEST\.worlds\.length\}/.test(src),
    'BUG REPRODUCED: the counts-only winGame() stamp is still present — the revision cannot distinguish same-count campaigns');
  assert.ok(/campaignFingerprint\(\)/.test(src),
    'BUG REPRODUCED: no campaignFingerprint() call exists in the shipped game source — the stamp is counts only');
  assert.ok(/contentHash|fingerprint|gameplayRulesRevision|rulesRevision/i.test(src),
    'BUG REPRODUCED: no content fingerprint / gameplay-rules revision exists anywhere in the shipped game source');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
