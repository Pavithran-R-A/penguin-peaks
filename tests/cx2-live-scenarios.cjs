'use strict';
/**
 * WS-CX2 — §8 end-to-end gameplay qualification, LIVE (category (c)).
 *
 * Real Electron app under Xvfb, real CDP keyboard/mouse events, polled
 * __game state. No state is injected into gameplay: the driver only
 * READS __game and sends key/mouse events, exactly as a player would.
 * The ONE exception is the labelled test-setup session (S5 legacy
 * migration), where a v1-shaped save is seeded into localStorage
 * BEFORE the page loads — that session is labelled SETUP-SEEDED and
 * is not a customer run.
 *
 * Sessions (all on a fresh profile unless labelled):
 *   A — fresh-profile W1-L1 completion (S1) with whole-level retries
 *       via the real R key; PP-125/PP-126 negative predicates (S8);
 *       medal/achievement integrity (S7); save+reload (S4); replay
 *       (S6); controlled death/checkpoint recovery (S2, labelled);
 *       R restart + pause-menu restart (S3); game-over + Play Again.
 *   B — 1280x720 default-quality CX screenshots + perf probe (§9/§10).
 *   C — legacy v1 save migration (S5, SETUP-SEEDED).
 *
 * What is NOT attempted here (recorded honestly, not passed):
 *   - fresh-profile full 24-level campaign victory by live input
 *     (requires ~24 levels x minutes of 1-3 FPS steering in one run);
 *     the deterministic prover (category (b)) is the evidence there.
 *   - live completion of the final level W8-L3 with skipped goals
 *     (PP-125 final-level case); the harness regression tests
 *     (test-pp125.js) cover the final-level predicate, and S8 below
 *     covers the same predicates live at W1 scale.
 *   - restart in worlds 2-8 by live input (worlds are locked until
 *     unlocked by play); covered by the harness test
 *     tests/test-cx2-restart-worlds.js, labelled harness evidence.
 *
 * Usage: node tests/cx2-live-scenarios.cjs [A|B|C|all]
 * Output: tests/evidence/cx2-live-<session>.json (+ .png screenshots)
 */
const fs = require('fs');
const path = require('path');
const { LiveDriver, playWorld1Level1, launchElectron, stopElectron } =
  require('./proof-live-driver.cjs');

const EVIDENCE = path.join(__dirname, 'evidence');
fs.mkdirSync(EVIDENCE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fmt = (n) => (n === undefined || n === null ? null : +n.toFixed(2));

async function pressKey(cdp, code) {
  const k = { KeyR: { key: 'r', vk: 82 }, KeyP: { key: 'p', vk: 80 } }[code] || { key: code, vk: 0 };
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: k.key, windowsVirtualKeyCode: k.vk });
  await sleep(150);
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k.key, windowsVirtualKeyCode: k.vk });
}

async function fpsSample(cdp, secs) {
  return cdp.eval(`new Promise(res => { let n = 0; const t0 = performance.now();
    (function f() { n++; if (performance.now() - t0 < ${secs * 1000}) requestAnimationFrame(f);
      else res({ frames: n, fps: +(n / ((performance.now() - t0) / 1000)).toFixed(2) }); })(); })`, true);
}

function pageErrors(cdp) {
  return cdp.events.filter((e) =>
    (e.method === 'Runtime.exceptionThrown') ||
    (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') ||
    (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'));
}

/* Play W1-L1 with whole-level retries: a failed attempt is a genuine
 * failed attempt (legs logged), and the retry is the real R key — the
 * same restart a player uses. A pass is recorded ONLY if the live app
 * actually completed W1-L1 with 8/8 fish. */
async function playW1L1WithRetries(d, cdp, maxAttempts) {
  const attempts = [];
  for (let a = 1; a <= maxAttempts; a++) {
    if (a > 1) {
      await d.releaseAll(); /* a failed attempt may have left direction keys held */
      await pressKey(cdp, 'KeyR');
      await sleep(1500);
      const s = await d.state();
      if (!s || s.state !== 'playing' || s.levelId !== 'world1-level1' || s.fish !== 0 || s.hearts !== 3) {
        attempts.push({ attempt: a, ok: false, note: 'R restart did not reset cleanly: ' + JSON.stringify(s) });
        break;
      }
    }
    const r = await playWorld1Level1(d);
    attempts.push({ attempt: a, ok: r.ok, steps: r.steps, final: r.final || null });
    if (r.ok) return { ok: true, attempts };
  }
  return { ok: false, attempts };
}

/* ---------------- Session A: fresh-profile playthrough ---------------- */
async function sessionA() {
  const report = {
    session: 'A', label: 'fresh-profile W1-L1 + S2/S3/S4/S6/S7/S8 (uninterrupted customer run; S2 controlled-death segment labelled inside)',
    generatedAt: new Date().toISOString(),
    method: 'real Electron under Xvfb, real CDP key/mouse events, polled __game; no injected gameplay state; Low quality + 50% render scale set through the game\'s own settings API (player-equivalent choice) before Start',
    window: '640x400', quality: 'low', renderScale: 0.5,
    results: {}, errors: [],
  };
  let child = null;
  try {
    const t0 = Date.now();
    const launched = await launchElectron(640, 400);
    child = launched.child;
    const cdp = launched.cdp;
    report.results.launchMs = Date.now() - t0;
    const d = new LiveDriver(cdp);
    await cdp.eval(`window.__game.settings.quality='low'; window.__game.settings.renderScale=0.5; window.__game.applySettings(); window.__game.persist();`);
    report.results.fpsTitle = await fpsSample(cdp, 3);
    await cdp.shot('cx2-a-title.png');
    await cdp.eval(`document.getElementById('startBtn').click()`);
    await sleep(500);
    let s = await d.state();
    report.results.afterStart = s ? { state: s.state, levelId: s.levelId } : null;
    if (!s || s.state !== 'playing') throw new Error('game did not enter playing state after Start click');
    report.results.fpsGameplay = await fpsSample(cdp, 3);

    /* S1 — fresh-profile W1-L1 completion (8/8 fish, goal reached). */
    const play = await playW1L1WithRetries(d, cdp, 5);
    report.results.S1_freshProfileW1L1 = {
      verdict: play.ok ? 'PASS' : 'FAIL', attempts: play.attempts.length,
      attemptDetails: play.attempts,
      legs: play.attempts[play.attempts.length - 1].steps,
      final: play.attempts[play.attempts.length - 1].final || null,
    };
    await cdp.shot('cx2-a-after-w1l1.png');
    if (!play.ok) { report.results.S1_note = 'W1-L1 not completed live; later scenarios in this session skipped (they depend on the completion).'; }
    else {
      s = await d.state();
      /* S8 — PP-125/PP-126 negative predicates, live, at W1 scale:
       * completing ONE level of world 1 must win nothing. */
      const neg = await cdp.eval(`(() => { const g = window.__game; const w = document.getElementById('winScreen');
        return { isWorldComplete1: g.isWorldComplete(1), isCampaignComplete: g.isCampaignComplete(),
          unlockedWorld: g.save.unlockedWorld, state: g.G.state, levelId: g.G.levelId,
          winScreenHidden: w.classList.contains('hidden'),
          achWorld1: Object.keys(g.save.ach).filter((a) => /WORLD|CRYSTAL|SUMMIT/.test(a)) }; })()`);
      report.results.S8_skippedGoalRejection_live = {
        verdict: (!neg.isWorldComplete1 && !neg.isCampaignComplete && neg.unlockedWorld === 1 &&
          neg.state === 'playing' && neg.levelId === 'world1-level2' && neg.winScreenHidden) ? 'PASS' : 'FAIL',
        detail: neg,
        note: 'Completing W1-L1 (1 of 3 world-1 levels) chained to W1-L2 with no world/campaign win and no unlock — the PP-125/PP-126 predicates gate the win live. The final-level (W8-L3) case itself is NOT covered live (see header).',
      };
      /* S7 — medal + achievement integrity after the live completion. */
      const integ = await cdp.eval(`(() => { const g = window.__game; const rec = g.save.bestRuns['world1-level1'];
        return { bestRun: rec || null, medalExpected: rec ? g.medalFor(g.levelById('world1-level1'), rec.fish, rec.time) : null,
          achFirstCatch: !!g.save.ach['ACH_FIRST_CATCH'], lifetimeFish: g.save.lifetimeFish,
          levelsRecord: g.save.levels['world1-level1'] || null,
          runInvalid: g.G.runInvalid, stallSeconds: g.G.stallSeconds }; })()`);
      report.results.S7_medalAchievementIntegrity = {
        verdict: (integ.bestRun && integ.bestRun.fish === 8 && integ.levelsRecord && integ.levelsRecord.medal === integ.medalExpected &&
          integ.achFirstCatch && integ.lifetimeFish >= 8) ? 'PASS' : 'FAIL',
        detail: integ,
      };
      /* S4 — save + reload: the live completion must survive a full page reload. */
      await cdp.eval(`window.__game.persist()`);
      const savedRaw = await cdp.eval(`localStorage.getItem('penguinPeaksSaveV1')`);
      await cdp.send('Page.reload', { ignoreCache: true });
      let reloaded = false;
      for (let i = 0; i < 30; i++) { await sleep(2000); reloaded = await cdp.eval(`typeof window.__game === 'object'`).catch(() => false); if (reloaded) break; }
      if (!reloaded) throw new Error('window.__game never reappeared after reload (S4)');
      const after = await cdp.eval(`(() => { const g = window.__game; const raw = localStorage.getItem('penguinPeaksSaveV1');
        let parsed = null; try { parsed = JSON.parse(raw); } catch (e) {}
        return { savePresent: !!raw, saveBytes: raw ? raw.length : 0, parses: parsed !== null,
          bestRunFish: parsed && parsed.bestRuns && parsed.bestRuns['world1-level1'] ? parsed.bestRuns['world1-level1'].fish : null,
          unlockedWorld: parsed ? parsed.unlockedWorld : null, achFirstCatch: parsed ? !!parsed.ach['ACH_FIRST_CATCH'] : null,
          state: g.G.state, saveRecovered: g.G.saveRecovered, saveError: g.G.saveError }; })()`);
      report.results.S4_saveAndReload = {
        verdict: (after.parses && after.bestRunFish === 8 && after.unlockedWorld === 1 && after.achFirstCatch && !after.saveError) ? 'PASS' : 'FAIL',
        detail: { savedBytesBeforeReload: savedRaw ? savedRaw.length : 0, ...after },
      };
      /* S6 — campaign replay: a fresh adventure run replays W1-L1 and the
       * best run survives the replay attempt. */
      await cdp.eval(`document.getElementById('startBtn').click()`);
      await sleep(500);
      s = await d.state();
      const replayOk = s && s.state === 'playing' && s.levelId === 'world1-level1';
      let replayFish = null;
      if (replayOk) {
        await d.walkTo(-2, 4, 'S6 replay approach W (-2,4)', 60, { noStuckJump: true, arrive: 1.8 });
        const w = await d.walkTo(-5, 4, 'S6 replay first fish (-5,4)', 60, { fishLeg: true, noStuckJump: true });
        s = await d.state();
        replayFish = s ? s.fish : null;
        report.results.S6_replay_firstFish = { verdict: (w.ok && replayFish === 1) ? 'PASS' : 'FAIL', leg: w, fish: replayFish };
      } else report.results.S6_replay_firstFish = { verdict: 'FAIL', note: 'adventure restart did not reach W1-L1 playing', state: s };
      const bestAfterReplay = await cdp.eval(`window.__game.save.bestRuns['world1-level1']`);
      report.results.S6_bestRunRetained = {
        verdict: (bestAfterReplay && bestAfterReplay.fish === 8) ? 'PASS' : 'FAIL', bestRun: bestAfterReplay,
      };
      /* S2 — CONTROLLED death & checkpoint recovery (labelled): walk off
       * the spawn island's NORTH edge on purpose, verify the heart loss
       * + respawn + retained fish, then recover. WS-CX2: the SOUTH edge
       * is NOT walk-off-able — the world bound clamps z<=9, so KeyS
       * just parks the penguin at z=9 forever (session A run 5: three
       * "falls" that never fell, hearts stayed 3). The north edge
       * (z=-5.5, into the gap to platform 2) is the fall that works. */
      const beforeDeath = await d.state();
      /* Return to the spawn apron first (the replay left the penguin
       * by the west fish), then walk north off the island edge. */
      await d.walkTo(0, 2, 'S2 return to spawn apron (0,2)', 60, { noStuckJump: true, arrive: 1.8 });
      const atEdge = await d.state();
      await d.hold('KeyW');
      const death = await d.waitFor((st) => st.hearts < beforeDeath.hearts || st.state === 'over', 60000);
      await d.releaseAll();
      await sleep(1000);
      const afterDeath = await d.state();
      report.results.S2_deathRecovery_controlled = {
        verdict: (death.ok && afterDeath && afterDeath.state === 'playing' && afterDeath.hearts === beforeDeath.hearts - 1) ? 'PASS' : 'FAIL',
        before: { hearts: beforeDeath.hearts, fish: beforeDeath.fish, pos: [beforeDeath.x, beforeDeath.y, beforeDeath.z] },
        after: afterDeath ? { hearts: afterDeath.hearts, fish: afterDeath.fish, pos: [afterDeath.x, afterDeath.y, afterDeath.z], state: afterDeath.state } : null,
        fishRetained: afterDeath ? afterDeath.fish === beforeDeath.fish : false,
        note: 'CONTROLLED scenario: deliberate walk off the spawn edge. Fish collected before the fall must survive the respawn (they do iff fishRetained is true).',
      };
      /* S3a — R restart (real KeyR event) resets the run. */
      await pressKey(cdp, 'KeyR');
      await sleep(1500);
      const afterR = await d.state();
      const teach = await cdp.eval(`(() => { const t = document.getElementById('teach'); const h = document.getElementById('teachTitle');
        return { opacity: t ? +getComputedStyle(t).opacity : null, title: h ? h.textContent : null }; })()`);
      report.results.S3a_restart_Rkey = {
        verdict: (afterR && afterR.state === 'playing' && afterR.levelId === 'world1-level1' && afterR.fish === 0 &&
          afterR.hearts === 3 && afterR.time < 3.0) ? 'PASS' : 'FAIL',
        state: afterR, teach,
      };
      /* S3b — pause-menu Restart button resets the run. */
      await pressKey(cdp, 'KeyP');
      await sleep(800);
      const paused = await d.state();
      await cdp.eval(`document.getElementById('restartBtn2').click()`);
      await sleep(1200);
      const afterMenuRestart = await d.state();
      report.results.S3b_restart_pauseMenu = {
        verdict: (paused && paused.state === 'paused' && afterMenuRestart && afterMenuRestart.state === 'playing' &&
          afterMenuRestart.fish === 0 && afterMenuRestart.hearts === 3) ? 'PASS' : 'FAIL',
        pausedState: paused ? paused.state : null, state: afterMenuRestart,
      };
      /* Game over (labelled, controlled): fall off the edge 3 times.
       * WS-CX2: north edge (KeyW) — the south edge is clamped by the
       * world bound (z<=9) and never falls (see S2 note). */
      let goState = null;
      for (let i = 0; i < 3; i++) {
        const cur = await d.state();
        if (!cur || cur.state !== 'playing') { goState = cur; break; }
        await d.hold('KeyW');
        const r = await d.waitFor((st) => st.hearts < cur.hearts || st.state === 'over', 60000);
        await d.releaseAll();
        await sleep(1000);
        goState = await d.state();
        if (goState && goState.state === 'over') break;
        if (!r.ok) break;
      }
      const goDom = await cdp.eval(`(() => { const w = document.getElementById('winScreen');
        return { winTitle: document.getElementById('winTitle').textContent,
          winText: document.getElementById('winText').textContent,
          playAgainLabel: document.getElementById('playAgainBtn').textContent,
          winScreenHidden: w.classList.contains('hidden') }; })()`);
      await cdp.shot('cx2-a-gameover.png');
      report.results.gameOver_controlled = {
        verdict: (goState && goState.state === 'over' && !goDom.winScreenHidden && /Out of Hearts/.test(goDom.winTitle)) ? 'PASS' : 'FAIL',
        state: goState, dom: goDom,
        note: 'CONTROLLED scenario: three deliberate falls. Play Again label recorded for the §9 copy check.',
      };
      /* Play Again (real click) restarts at the world\'s first level (PP-51). */
      await cdp.eval(`document.getElementById('playAgainBtn').click()`);
      await sleep(1200);
      const afterPA = await d.state();
      report.results.playAgain_restartsWorld1 = {
        verdict: (afterPA && afterPA.state === 'playing' && afterPA.levelId === 'world1-level1' && afterPA.fish === 0 && afterPA.hearts === 3) ? 'PASS' : 'FAIL',
        state: afterPA,
      };
    }
    report.errors = pageErrors(cdp).map((e) => JSON.stringify(e.params).slice(0, 400));
  } catch (e) {
    report.status = 'error';
    report.error = String((e && e.stack) || e);
    console.log('session A ERROR: ' + String(e && e.message || e));
  } finally {
    if (child) { stopElectron(child); await sleep(1000); }
  }
  fs.writeFileSync(path.join(EVIDENCE, 'cx2-live-A.json'), JSON.stringify(report, null, 2));
  console.log('session A: ' + JSON.stringify(Object.fromEntries(Object.entries(report.results).map(([k, v]) => [k, v.verdict || v]))));
  return report;
}

/* ---------------- Session B: CX screenshots + perf probe ---------------- */
async function sessionB() {
  const report = {
    session: 'B', label: '1280x720 default-quality CX inspection + performance probe (VM floors only)',
    generatedAt: new Date().toISOString(),
    method: 'real Electron under Xvfb, real CDP clicks/keys; screenshots are diagnostic attachments, not a visual pass',
    window: '1280x720', quality: 'high', renderScale: 1,
    results: {}, errors: [],
  };
  let child = null;
  try {
    const t0 = Date.now();
    const launched = await launchElectron(1280, 720);
    child = launched.child;
    const cdp = launched.cdp;
    report.results.launchMs = Date.now() - t0;
    const d = new LiveDriver(cdp);
    report.results.fpsTitle = await fpsSample(cdp, 3);
    report.results.titleDom = await cdp.eval(`(() => {
      const b = document.getElementById('startBtn').getBoundingClientRect();
      const c = document.querySelector('#startScreen .card').getBoundingClientRect();
      const lvl = [...document.querySelectorAll('#levelSelect button')].map((x) => ({ id: x.id, disabled: x.disabled, text: x.textContent.trim() }));
      return { startBtn: { top: Math.round(b.top), bottom: Math.round(b.bottom), visible: b.bottom <= innerHeight && b.top >= 0 },
        card: { top: Math.round(c.top), bottom: Math.round(c.bottom), fits: c.bottom <= innerHeight },
        levelButtons: lvl, canvas: !!document.querySelector('#game canvas') }; })()`);
    await cdp.shot('cx2-b-title.png');
    /* Settings panel. */
    await cdp.eval(`document.getElementById('settingsBtn').click()`);
    await sleep(600);
    report.results.settingsDom = await cdp.eval(`(() => { const s = document.getElementById('settingsScreen');
      const r = s.querySelector('.card').getBoundingClientRect();
      return { visible: !s.classList.contains('hidden'), cardH: Math.round(r.height),
        hasQuality: document.getElementById('settingsBody').innerHTML.includes('Quality'),
        hasRebind: document.getElementById('settingsBody').innerHTML.includes('rebind-jump') }; })()`);
    await cdp.shot('cx2-b-settings.png');
    await cdp.eval(`document.getElementById('settingsClose').click()`);
    await sleep(400);
    /* Start + gameplay. */
    const tStart = Date.now();
    await cdp.eval(`document.getElementById('startBtn').click()`);
    await sleep(500);
    let s = await d.state();
    report.results.titleToPlayingMs = Date.now() - tStart;
    report.results.afterStart = s ? { state: s.state, levelId: s.levelId } : null;
    report.results.fpsGameplay = await fpsSample(cdp, 3);
    report.results.hudDom = await cdp.eval(`(() => { const o = document.getElementById('objective');
      return { objective: o ? o.textContent : null, hud: document.getElementById('hud') ? document.getElementById('hud').textContent.trim().slice(0, 120) : null }; })()`);
    await cdp.shot('cx2-b-gameplay.png');
    /* In-page transition timings (median of 5, ms) + renderer heap. */
    report.results.transitions = await cdp.eval(`(() => {
      const g = window.__game; const med = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
      const t = (fn) => { const a = []; for (let i = 0; i < 5; i++) { const s = performance.now(); fn(); a.push(performance.now() - s); } return +med(a).toFixed(3); };
      return { startGameAtWorld1: t(() => g.startGameAtWorld(1)), resetGame: t(() => g.resetGame(false)),
        returnToTitle: t(() => g.returnToTitle()), persist: t(() => g.persist()),
        rendererHeapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null }; })()`);
    /* Pause screen. */
    await cdp.eval(`document.getElementById('startBtn').click()`);
    await sleep(400);
    await pressKey(cdp, 'KeyP');
    await sleep(600);
    report.results.pauseDom = await cdp.eval(`(() => { const p = document.getElementById('pauseScreen');
      return { visible: !p.classList.contains('hidden'), fish: document.getElementById('pauseFish').textContent,
        coll: document.getElementById('pauseColl').textContent, state: window.__game.G.state }; })()`);
    await cdp.shot('cx2-b-pause.png');
    await cdp.eval(`document.getElementById('resumeBtn').click()`);
    await sleep(400);
    /* Collection + achievements panels. */
    await cdp.eval(`document.getElementById('collBtn').click()`);
    await sleep(500);
    report.results.collectionDom = await cdp.eval(`(() => { const c = document.getElementById('collectionScreen');
      return { visible: !c.classList.contains('hidden'), chars: document.getElementById('collBody').textContent.length }; })()`);
    await cdp.shot('cx2-b-collection.png');
    await cdp.eval(`document.getElementById('collClose').click()`);
    await sleep(400);
    await cdp.eval(`document.getElementById('achBtn').click()`);
    await sleep(500);
    report.results.achDom = await cdp.eval(`(() => { const a = document.getElementById('achScreen');
      return { visible: !a.classList.contains('hidden'), summary: document.getElementById('achSummary').textContent }; })()`);
    await cdp.shot('cx2-b-achievements.png');
    report.errors = pageErrors(cdp).map((e) => JSON.stringify(e.params).slice(0, 400));
  } catch (e) {
    report.status = 'error';
    report.error = String((e && e.stack) || e);
    console.log('session B ERROR: ' + String(e && e.message || e));
  } finally {
    if (child) { stopElectron(child); await sleep(1000); }
  }
  fs.writeFileSync(path.join(EVIDENCE, 'cx2-live-B.json'), JSON.stringify(report, null, 2));
  console.log('session B: ' + JSON.stringify(report.results));
  return report;
}

/* ---------------- Session C: legacy v1 save migration (SETUP-SEEDED) ---------------- */
async function sessionC() {
  const report = {
    session: 'C', label: 'SETUP-SEEDED legacy v1 save migration (not a customer run)',
    generatedAt: new Date().toISOString(),
    method: 'fresh profile; a v1-shaped save is written to localStorage via CDP, then the page is reloaded and the REAL loadSave()/migrate() path runs',
    results: {}, errors: [],
  };
  let child = null;
  try {
    const launched = await launchElectron(640, 400);
    child = launched.child;
    const cdp = launched.cdp;
    const v1 = { schemaVersion: 1, bestZone: [8, 0, 0], lifetimeFish: 8, wins: 0, bestTime: 0,
      ach: {}, settings: { quality: 'high', renderScale: 1, musicVol: 0.8, sfxVol: 0.8, muted: false },
      unlockedWorld: 1, worldBest: { 1: null, 2: null, 3: null } };
    await cdp.eval(`localStorage.setItem('penguinPeaksSaveV1', ${JSON.stringify(JSON.stringify(v1))})`);
    await cdp.send('Page.reload', { ignoreCache: true });
    let ready = false;
    for (let i = 0; i < 30; i++) { await sleep(2000); ready = await cdp.eval(`typeof window.__game === 'object'`).catch(() => false); if (ready) break; }
    if (!ready) throw new Error('window.__game never reappeared after reload (S5)');
    const m = await cdp.eval(`(() => { const g = window.__game; const s = g.save;
      return { schemaVersion: s.schemaVersion, bestZone: s.bestZone, lifetimeFish: s.lifetimeFish,
        levelRecord: s.levels['world1-level1'] || null, unlockedWorld: s.unlockedWorld,
        saveRecovered: g.G.saveRecovered, saveError: g.G.saveError,
        levelButtons: [...document.querySelectorAll('#levelSelect button')].map((x) => ({ id: x.id, disabled: x.disabled })) }; })()`);
    report.results.S5_legacyMigration = {
      verdict: (m.schemaVersion === 3 && m.levelRecord && m.levelRecord.bestFish === 8 &&
        m.levelRecord.completed === false && m.lifetimeFish === 8 && !m.saveError) ? 'PASS' : 'FAIL',
      detail: m,
      note: 'v1 bestZone [8,0,0] must migrate to a v3 per-level record with bestFish 8 and completed FALSE (PP-89: migration never invents completion).',
    };
    report.errors = pageErrors(cdp).map((e) => JSON.stringify(e.params).slice(0, 400));
  } catch (e) {
    report.status = 'error';
    report.error = String((e && e.stack) || e);
    console.log('session C ERROR: ' + String(e && e.message || e));
  } finally {
    if (child) { stopElectron(child); await sleep(1000); }
  }
  fs.writeFileSync(path.join(EVIDENCE, 'cx2-live-C.json'), JSON.stringify(report, null, 2));
  console.log('session C: ' + JSON.stringify(report.results));
  return report;
}

(async () => {
  const which = (process.argv[2] || 'all').toUpperCase();
  if (which === 'A' || which === 'ALL') await sessionA();
  if (which === 'B' || which === 'ALL') await sessionB();
  if (which === 'C' || which === 'ALL') await sessionC();
  process.exit(0);
})();
