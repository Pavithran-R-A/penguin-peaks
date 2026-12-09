'use strict';
/**
 * M2 live visual check — the REAL Electron app (not the logic harness).
 *
 * Launches the repo's own Electron build under Xvfb, one viewport per
 * launch (640x400 / 1280x720 / 1920x1080), drives it over CDP with real
 * mouse clicks and real key events, and records screenshots + DOM
 * measurements + console errors + an FPS sample. The 720p viewport
 * also asserts a real save operation (persist + reload, PP-131).
 *
 * Usage: node tests/live-electron-check.cjs
 * Output: <repo-under-test>/tests/evidence/m2-*.png +
 *   <repo-under-test>/tests/evidence/m2-live-electron.json
 *   (WS-FIX9 PP-160: the evidence path is derived from PP_LIVE_REPO,
 *   so the negative controls in tests/test-pp146.js write their
 *   reports into the sabotaged COPY, never into the real repo.)
 *
 * NOTE: this VM has no GPU, so the app runs with PP_SOFTWARE_RENDERING=1
 * (the documented opt-in compat mode). Frame rates here are a VM floor,
 * not a claim about real hardware — the fixed-timestep logic tests
 * (PP-02) are what prove frame-rate independence; this check proves the
 * game renders and plays live in its real shell.
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { pickFreePort } = require('../scripts/free-port.cjs');

/* WS-NEW6 (PP-146): PP_LIVE_REPO lets the negative controls
   (tests/test-pp146.js) run this same check against a sabotaged copy
   of the app. Default is the repo itself. */
const REPO = process.env.PP_LIVE_REPO || path.resolve(__dirname, '..');
const ELECTRON = path.join(REPO, 'node_modules', '.bin', 'electron');
/* WS-FIX9 (PP-157, REAUDIT-B F-08): NO fixed CDP port — the old
   fixed 9224 let two concurrent suites share one DevTools endpoint
   and cross-drive each other's app (the pp134 class of failure).
   PP_CDP_PORT honours an explicit port; otherwise one random free
   port is picked per process (resolved at startup, below) and used
   for all three viewports, which run sequentially in this process. */
let PORT = process.env.PP_CDP_PORT ? parseInt(process.env.PP_CDP_PORT, 10) : null;
/* WS-FIX9 (PP-160, REAUDIT-A F-02): the evidence path is derived
   from the repo under test (PP_LIVE_REPO), NOT from __dirname. The
   old path made test-pp146's sabotage runs overwrite the REAL repo's
   evidence file — control 2's empty 0/0 report is what got
   committed — and every suite run re-clobbered it. Sabotage runs now
   write their reports + screenshots into the copy. */
const EVIDENCE = path.join(REPO, 'tests', 'evidence');
fs.mkdirSync(EVIDENCE, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else if (msg.method) this.events.push(msg);
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression, awaitPromise = false) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
    if (r.exceptionDetails) {
      throw new Error('page eval threw: ' +
        (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    }
    return r.result.value;
  }
  async shot(name) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    const p = path.join(EVIDENCE, name);
    fs.writeFileSync(p, Buffer.from(r.data, 'base64'));
    return p;
  }
  async keyDown(code, key, vk) {
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: vk });
  }
  async keyUp(code, key, vk) {
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk });
  }
}

async function launchElectron(w, h) {
  /* WS-FIX9 (PP-157): per-process profile dir — the old fixed path
     meant two concurrent live checks shared one profile (lock
     conflict) as well as one CDP port. */
  const profile = `/tmp/pp-electron-profile-m2-${w}x${h}-${process.pid}`;
  fs.rmSync(profile, { recursive: true, force: true });
  const child = spawn('xvfb-run', ['-a', ELECTRON, '.', `--remote-debugging-port=${PORT}`, '--no-sandbox'], {
    cwd: REPO, detached: true, stdio: 'ignore',
    env: {
      ...process.env,
      PP_WIDTH: String(w), PP_HEIGHT: String(h),
      PP_SOFTWARE_RENDERING: '1',
      PP_TEST_USER_DATA: profile,
      ELECTRON_DISABLE_SANDBOX: '1',
    },
  });
  /* WS-CI (2026-12-06): if anything below throws, the caller never
     receives `child` and the viewport's `finally` never runs — so the
     Electron process must be stopped here, or it leaks as a zombie
     holding the debug port (and the profile lock) for later runs. */
  try {
    // Wait for the DevTools endpoint, then for the game page target.
    let page = null;
    for (let i = 0; i < 60; i++) {
      try {
        const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
        page = targets.find((t) => t.type === 'page' && t.url.includes('index.html'));
        if (page) break;
      } catch (e) { /* not up yet */ }
      await sleep(500);
    }
    if (!page) throw new Error(`Electron page target never appeared (${w}x${h})`);
    const cdp = new CDP(page.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    /* PP-26: window.__game is test-build only — set the flag before the
       game script runs, then reload so it takes effect. */
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__PP_TEST_BUILD__=true;' });
    await cdp.send('Page.reload', { ignoreCache: true });
    /* WS-CI (2026-12-06): poll for window.__game instead of a fixed
       2 s sleep — on a loaded VM (software rendering + parallel suites,
       load avg 27) the game script can take 10-30 s to evaluate, and
       the fixed wait made the later evals throw "__game is undefined"
       even though the game itself was fine (0 console errors once it
       loaded). Poll up to 60 s; if __game never appears the game script
       itself is broken, so fail loudly rather than proceeding. */
    let gameReady = false;
    for (let i = 0; i < 30; i++) {
      await sleep(2000);
      gameReady = await cdp.eval(`typeof window.__game === 'object'`).catch(() => false);
      if (gameReady) break;
    }
    if (!gameReady) throw new Error(`window.__game never appeared after reload (${w}x${h})`);
    return { child, cdp };
  } catch (e) {
    stopElectron(child);
    throw e;
  }
}

function stopElectron(child) {
  try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { try { child.kill('SIGKILL'); } catch (e2) {} }
}

function pageErrors(cdp) {
  return cdp.events.filter((e) =>
    (e.method === 'Runtime.exceptionThrown') ||
    (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') ||
    (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'));
}

/* WS-SEC2 (2026-12-07, PP-131): same poll-instead-of-fixed-sleep
   hardening WS-CI applied at launch. Under heavy VM load the game
   script can take 10-30 s to (re-)evaluate, and a renderer recovery
   after a screenshot can drop window.__game until the script runs
   again — a fixed 400 ms wait then makes the gameplay eval throw
   "__game is undefined" even though the game itself is fine
   (reproduced 2026-12-07: the game stayed playing with __game
   present for 40 s after Start in an instrumented probe). Poll for
   the hook before any eval that reads window.__game.G. */
async function waitForGame(cdp, label) {
  for (let i = 0; i < 30; i++) {
    const ok = await cdp.eval(`typeof window.__game === 'object'`).catch(() => false);
    if (ok) return;
    await sleep(2000);
  }
  throw new Error(`window.__game never appeared (${label})`);
}

/* WS-NEW6 (PP-146): mandatory observations are explicit
   assertions, not just recorded values. The old check collected
   gameplay/movement/settings observations but decided failure
   almost entirely from console errors — so a game whose step()
   throws every frame (caught by the PP-31/PP-129 loop guards, no
   console error) PASSED with exit 0 and errorCount 0 (reproduced
   2026-12-08 on a step()-sabotaged copy: exit 0, fps 3.5/1.7,
   save persisted). Every assert() below records into
   report.assertions and throws on failure, so the run exits 1.
   Do not use source-text presence as a substitute for runtime
   behaviour: every assertion below reads live state from the
   running app (DOM visibility, G.state, positions, clock). */
function assertLive(report, name, cond, detail) {
  report.assertions.push({ name, pass: !!cond, detail: detail === undefined ? null : detail });
  if (!cond) throw new Error('LIVE ASSERTION FAILED: ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : ''));
}

(async () => {
  if (!PORT) PORT = await pickFreePort();
  console.log('Live Electron check — CDP port: ' + PORT + ' (random free port, PP-157); evidence: ' + EVIDENCE);
  const report = { errors: [], checks: {}, assertions: [] };
  /* WS-NEW6 (PP-146): the report is written even when an assertion
     throws — a failed run must leave its evidence behind, not just a
     console line. */
  let reportWritten = false;
  const writeReport = () => {
    if (reportWritten) return;
    reportWritten = true;
    report.checks.errorCount = report.errors.length;
    const failedAssertions = report.assertions.filter((a) => !a.pass);
    report.checks.assertionsPassed = report.assertions.length - failedAssertions.length;
    report.checks.assertionsFailed = failedAssertions.length;
    fs.writeFileSync(path.join(EVIDENCE, 'm2-live-electron.json'), JSON.stringify(report, null, 2));
  };
  process.on('exit', writeReport);
  process.on('SIGINT', () => { writeReport(); process.exit(1); });

  /* ---------- 640x400 ---------- */
  {
    const { child, cdp } = await launchElectron(640, 400);
    try {
      report.checks.start640 = await cdp.eval(`(() => {
        const c = document.querySelector('#startScreen .card');
        const r = c.getBoundingClientRect();
        const b = document.getElementById('startBtn').getBoundingClientRect();
        return { cardTop: Math.round(r.top), cardBottom: Math.round(r.bottom),
          scrollH: c.scrollHeight, clientH: c.clientHeight,
          startBtn: { top: Math.round(b.top), bottom: Math.round(b.bottom),
            visible: b.bottom <= innerHeight && b.top >= 0 },
          titleVisible: !document.getElementById('startScreen').classList.contains('hidden'),
          canvas: !!document.querySelector('#game canvas'), game: !!window.__game };
      })()`);
      /* PP-146: renderer init + visible usable title screen, asserted. */
      assertLive(report, 'renderer initialised (window.__game present)', report.checks.start640.game, report.checks.start640);
      assertLive(report, 'title screen visible', report.checks.start640.titleVisible, report.checks.start640);
      assertLive(report, 'Start button visible and usable', report.checks.start640.startBtn.visible, report.checks.start640);
      assertLive(report, 'game canvas present', report.checks.start640.canvas, report.checks.start640);
      await cdp.shot('m2-start-640x400.png');
      await cdp.eval(`(() => { const c = document.querySelector('#startScreen .card'); c.scrollTop = c.scrollHeight; return c.scrollTop; })()`);
      await sleep(300);
      report.checks.start640AfterScroll = await cdp.eval(`(() => {
        const b = document.getElementById('startBtn').getBoundingClientRect();
        return { top: Math.round(b.top), bottom: Math.round(b.bottom), visible: b.bottom <= innerHeight && b.top >= 0 };
      })()`);
      await cdp.eval(`document.getElementById('startBtn').click()`);
      await waitForGame(cdp, '640x400 after Start');
      await sleep(400);
      const beforeMove = await cdp.eval(`(() => { const G = window.__game.G;
        return { state: G.state, x: G.pos.x, z: G.pos.z, time: G.time }; })()`);
      await cdp.keyDown('KeyW', 'w', 87);
      await sleep(2000);
      report.checks.gameplay640 = await cdp.eval(`(() => { const G = window.__game.G;
        return { state: G.state, pos: { x: +G.pos.x.toFixed(2), y: +G.pos.y.toFixed(2), z: +G.pos.z.toFixed(2) },
          fish: G.fish, hearts: G.hearts, time: +G.time.toFixed(1) }; })()`);
      /* PP-146: correct gameplay state + ACTUAL player movement after
         input (position delta + clock advance), asserted — not just
         recorded. A frozen sim (step() throwing, input ignored)
         fails here even with zero console errors. */
      assertLive(report, 'gameplay state is playing after Start', report.checks.gameplay640.state === 'playing', report.checks.gameplay640);
      const moved = Math.hypot(report.checks.gameplay640.pos.x - beforeMove.x, report.checks.gameplay640.pos.z - beforeMove.z);
      assertLive(report, 'player actually moved after KeyW input', moved > 0.5, { moved: +moved.toFixed(2), before: beforeMove, after: report.checks.gameplay640.pos });
      assertLive(report, 'game clock advanced during play', report.checks.gameplay640.time > beforeMove.time, { before: beforeMove.time, after: report.checks.gameplay640.time });
      /* PP-146: correct pause and resume, asserted live. */
      await cdp.keyUp('KeyW', 'w', 87);
      await cdp.keyDown('KeyP', 'p', 80);
      await cdp.keyUp('KeyP', 'p', 80);
      await sleep(500);
      report.checks.pause640 = await cdp.eval(`(() => { const G = window.__game.G;
        return { state: G.state, time: G.time, pauseVisible: !document.getElementById('pauseScreen').classList.contains('hidden') }; })()`);
      assertLive(report, 'pause shows the pause screen and freezes the state', report.checks.pause640.state === 'paused' && report.checks.pause640.pauseVisible, report.checks.pause640);
      await sleep(1000);
      const pausedTime = await cdp.eval(`window.__game.G.time`);
      assertLive(report, 'game clock frozen while paused', Math.abs(pausedTime - report.checks.pause640.time) < 0.05, { atPause: report.checks.pause640.time, after1s: pausedTime });
      await cdp.keyDown('KeyP', 'p', 80);
      await cdp.keyUp('KeyP', 'p', 80);
      await sleep(500);
      report.checks.resume640 = await cdp.eval(`(() => { const G = window.__game.G;
        return { state: G.state, time: G.time, pauseVisible: !document.getElementById('pauseScreen').classList.contains('hidden') }; })()`);
      assertLive(report, 'resume returns to playing and hides the pause screen', report.checks.resume640.state === 'playing' && !report.checks.resume640.pauseVisible, report.checks.resume640);
      await sleep(1200);
      const resumedTime = await cdp.eval(`window.__game.G.time`);
      assertLive(report, 'game clock advances again after resume', resumedTime > report.checks.resume640.time, { atResume: report.checks.resume640.time, after: resumedTime });
      await cdp.keyDown('KeyW', 'w', 87);
      await sleep(2000);
      await cdp.shot('m2-gameplay-640x400.png');
      await cdp.keyDown('KeyX', 'x', 88);
      await sleep(800);
      report.checks.slide640 = await cdp.eval(`(() => { const G = window.__game.G;
        return { sliding: G.sliding, speed: +Math.hypot(G.vel.x, G.vel.z).toFixed(2) }; })()`);
      await cdp.shot('m2-slide-640x400.png');
      await cdp.keyUp('KeyX', 'x', 88);
      await cdp.keyUp('KeyW', 'w', 87);
      report.checks.fps640 = await cdp.eval(`new Promise(res => {
        let n = 0; const t0 = performance.now();
        (function f() { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f);
          else res({ frames: n, fps: +(n / ((performance.now() - t0) / 1000)).toFixed(1) }); })();
      })`, true);
      report.errors.push(...pageErrors(cdp).map((e) => '640x400: ' + JSON.stringify(e.params).slice(0, 400)));
    } finally { stopElectron(child); await sleep(1000); }
    console.log('VIEWPORT 640x400 DONE');
  }

  /* ---------- 1280x720 ---------- */
  {
    const { child, cdp } = await launchElectron(1280, 720);
    try {
      await cdp.eval(`document.getElementById('startBtn').click()`);
      await waitForGame(cdp, '720p after Start');
      await sleep(300);
      await cdp.keyDown('KeyW', 'w', 87);
      await sleep(1500);
      await cdp.keyUp('KeyW', 'w', 87);
      await cdp.shot('m2-gameplay-720p.png');
      await cdp.eval(`document.getElementById('settingsBtn').click()`);
      await sleep(400);
      report.checks.settings720 = await cdp.eval(`(() => {
        const s = document.getElementById('settingsScreen');
        const r = s.querySelector('.card').getBoundingClientRect();
        return { visible: !s.classList.contains('hidden'), state: window.__game.G.state,
          cardH: Math.round(r.height),
          hasQuality: document.getElementById('settingsBody').innerHTML.includes('Quality'),
          hasRebind: document.getElementById('settingsBody').innerHTML.includes('rebind-jump') };
      })()`);
      /* PP-146: functional settings navigation, asserted — the panel
         opens, pauses the game, and offers quality + rebind controls. */
      assertLive(report, 'settings panel opens and is visible', report.checks.settings720.visible, report.checks.settings720);
      assertLive(report, 'settings panel pauses the game', report.checks.settings720.state === 'paused', report.checks.settings720);
      assertLive(report, 'settings panel offers quality controls', report.checks.settings720.hasQuality, report.checks.settings720);
      assertLive(report, 'settings panel offers rebind controls', report.checks.settings720.hasRebind, report.checks.settings720);
      await cdp.shot('m2-settings-720p.png');
      await cdp.eval(`document.getElementById('settingsClose').click()`);
      await sleep(300);
      report.checks.settingsClosed720 = await cdp.eval(`(() => ({ hidden: document.getElementById('settingsScreen').classList.contains('hidden'), state: window.__game.G.state }))()`);
      assertLive(report, 'closing settings returns to play', report.checks.settingsClosed720.hidden && report.checks.settingsClosed720.state === 'playing', report.checks.settingsClosed720);
      /* PP-131 (WS-SEC2): a smoke run must exercise a real save
         operation — persist() has to write penguinPeaksSaveV1 to
         localStorage, and the save must still be present (and parse)
         after a full page reload, with the game re-initialising. */
      report.checks.save720 = await cdp.eval(`(() => {
        window.__game.persist();
        const raw = localStorage.getItem('penguinPeaksSaveV1');
        return { persisted: !!raw, bytes: raw ? raw.length : 0 };
      })()`);
      if (!report.checks.save720.persisted) throw new Error('save did not persist to localStorage (720p)');
      await cdp.send('Page.reload', { ignoreCache: true });
      let saveReloaded = false;
      for (let i = 0; i < 30; i++) {
        await sleep(2000);
        saveReloaded = await cdp.eval(`typeof window.__game === 'object' && !!localStorage.getItem('penguinPeaksSaveV1')`).catch(() => false);
        if (saveReloaded) break;
      }
      if (!saveReloaded) throw new Error('window.__game / save missing after reload (720p)');
      report.checks.saveReload720 = await cdp.eval(`(() => {
        const raw = localStorage.getItem('penguinPeaksSaveV1');
        let parsed = null; try { parsed = JSON.parse(raw); } catch (e) {}
        return { present: !!raw, parses: parsed !== null, schemaVersion: parsed ? parsed.schemaVersion : null,
          hasSettings: !!(parsed && parsed.settings), hasLevels: !!(parsed && parsed.levels) };
      })()`);
      /* PP-146: successful save creation AND reopening, asserted —
         the reloaded save must parse as a v3 save with settings. */
      assertLive(report, 'save creation persisted to localStorage', report.checks.save720.persisted && report.checks.save720.bytes > 0, report.checks.save720);
      assertLive(report, 'save survives reload and parses as a v3 save', report.checks.saveReload720.parses && report.checks.saveReload720.schemaVersion === 3, report.checks.saveReload720);
      report.checks.fps720 = await cdp.eval(`new Promise(res => {
        let n = 0; const t0 = performance.now();
        (function f() { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f);
          else res({ frames: n, fps: +(n / ((performance.now() - t0) / 1000)).toFixed(1) }); })();
      })`, true);
      report.errors.push(...pageErrors(cdp).map((e) => '720p: ' + JSON.stringify(e.params).slice(0, 400)));
    } finally { stopElectron(child); await sleep(1000); }
    console.log('VIEWPORT 720p DONE');
  }

  /* ---------- 1920x1080 ---------- */
  {
    const { child, cdp } = await launchElectron(1920, 1080);
    try {
      report.checks.start1080 = await cdp.eval(`(() => {
        const c = document.querySelector('#startScreen .card');
        const r = c.getBoundingClientRect();
        const b = document.getElementById('startBtn').getBoundingClientRect();
        return { cardFits: r.bottom <= innerHeight, startVisible: b.bottom <= innerHeight && b.top >= 0 };
      })()`);
      assertLive(report, '1080p title card fits and Start is visible', report.checks.start1080.cardFits && report.checks.start1080.startVisible, report.checks.start1080);
      await cdp.shot('m2-start-1080p.png');
      report.errors.push(...pageErrors(cdp).map((e) => '1080p: ' + JSON.stringify(e.params).slice(0, 400)));
    } finally { stopElectron(child); await sleep(1000); }
    console.log('VIEWPORT 1080p DONE');
  }

  /* PP-146: the gate is the assertions AND zero material errors —
     either failing exits 1. A passing run must have every mandatory
     observation asserted true, not merely recorded. (The report is
     also written by the process-exit hook if an assertion throws
     above, so a failed run still leaves its evidence.) */
  writeReport();
  console.log(JSON.stringify(report, null, 2));
  const failedAssertions = report.assertions.filter((a) => !a.pass);
  if (failedAssertions.length) throw new Error('LIVE CHECK FAILED: ' + failedAssertions.length + ' assertion(s) failed: ' + failedAssertions.map((a) => a.name).join('; '));
  process.exitCode = report.errors.length ? 1 : 0;
})().catch((e) => { console.error('LIVE CHECK FAILED:', e); process.exit(1); });
