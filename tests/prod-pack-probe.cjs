'use strict';
/* WS-PROD live probe of a PACKED Penguin Peaks build (evidence-only,
 * NOT wired into run-all.js — it needs a pack output + Xvfb + a CDP
 * port, like tests/m3reval-live-probe.cjs).
 *
 * What it proves on the real packed binary (not the harness):
 *   0. Production fuses read back at their production values
 *      (PP-123 four-fuse policy) via scripts/flip-fuses.mjs --check.
 *   1. The packed build boots: title, THREE, canvas, zero console errors.
 *   2. Production isolation: window.__game is undefined (PP-26/SEC-06).
 *   3. Offline operation: every network request during a reload +
 *      play is file:// — zero http(s), zero external hosts (SEC-01..
 *      SEC-10 threat model: no remote vector exists). The reload is
 *      used because the cold boot predates the CDP Network listener;
 *      static proof backs it (zero http strings, no fetch/XHR/
 *      WebSocket/sendBeacon in app/index.html or main.js).
 *   4. Save upgrade live: a v2 save seeded into localStorage survives
 *      a boot untouched (no wipe on load), and after a real UI persist
 *      (settings quality click) it is stored as v3 with its progress
 *      intact (lifetimeFish, wins, unlockedWorld).
 *
 * Usage: node tests/prod-pack-probe.cjs <pack-dir> [port]
 *   e.g. node tests/prod-pack-probe.cjs dist/PenguinPeaks-linux-x64
 * Output: tests/evidence/prod-pack-probe.json (+ console PASS/FAIL).
 * The pack dir is expected to contain the electron-packager output
 * (PenguinPeaks binary + resources/app.asar). The probe launches the
 * binary with PP_SOFTWARE_RENDERING=1 under Xvfb.
 */
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { defaultBindings } = require('../src/input');

const REPO = path.resolve(__dirname, '..');
const packDir = path.resolve(process.argv[2] || path.join(REPO, 'dist', 'PenguinPeaks-linux-x64'));
const binary = path.join(packDir, 'PenguinPeaks');
const port = parseInt(process.argv[3] || '9344', 10);
const EVIDENCE = path.join(__dirname, 'evidence');
fs.mkdirSync(EVIDENCE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!fs.existsSync(binary)) {
  console.error('FAIL packed binary not found: ' + binary);
  process.exit(2);
}
/* PP-123: the packed binary must carry the production fuses (four-fuse
 * policy — GrantFileProtocolExtraPrivileges deliberately NOT flipped). */
const fuseCheck = spawnSync('node', [path.join(REPO, 'scripts', 'flip-fuses.mjs'), '--check', binary],
  { encoding: 'utf8' });
console.log(fuseCheck.stdout.trim());
if (fuseCheck.status !== 0) {
  console.error('FAIL production fuses do not read back at their production values');
  console.error(fuseCheck.stderr.trim());
  process.exit(2);
}
console.log('  PASS production fuses read back at their production values (PP-123 four-fuse policy)');

const failures = [];
function check(name, cond, detail) {
  if (cond) console.log('  PASS ' + name);
  else { failures.push(name); console.log('  FAIL ' + name + (detail ? ': ' + detail : '')); }
}

/* A genuine v2 save as the previous release wrote it (see
 * tests/test-prod-save-upgrade.js for the shape). */
const V2_SAVE = JSON.stringify({ schemaVersion: 2, bestZone: [8, 6, 0], lifetimeFish: 42,
  wins: 1, bestTime: 50.5, ach: { ACH_FIRST_CATCH: true },
  settings: { quality: 'high', renderScale: 1, musicVol: 0.8, sfxVol: 0.8,
    muted: false, reduceShake: false, reduceFlash: false, bindings: defaultBindings() },
  unlockedWorld: 3,
  worldBest: { 1: { time: 40, fish: 8 }, 2: { time: 60, fish: 7 }, 3: null } });

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0; this.pending = new Map(); this.events = [];
    this.ready = new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
      } else if (msg.method) this.events.push(msg);
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => { this.pending.set(id, { res, rej }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('page eval threw: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result.value;
  }
}

async function main() {
  console.log('PROD pack probe — packed binary: ' + binary);
  const profile = path.join('/tmp', `prod-pack-probe-${port}`);
  fs.rmSync(profile, { recursive: true, force: true });
  const child = spawn('xvfb-run', ['-a', binary, `--remote-debugging-port=${port}`, '--no-sandbox'], {
    cwd: packDir, env: { ...process.env, PP_SOFTWARE_RENDERING: '1', PP_TEST_USER_DATA: profile },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '', stderr = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.stderr.on('data', (d) => { stderr += d; });
  const evidence = { binary, port, requests: [], consoleErrors: [], checks: {} };
  try {
    const deadline = Date.now() + 60000;
    let list = null;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`);
        list = await res.json();
        if (list && list.length) break;
      } catch (e) { /* not up yet */ }
      await sleep(500);
    }
    if (!list || !list.length) throw new Error('DevTools endpoint never came up on port ' + port);
    const page = list.find((t) => t.type === 'page') || list[0];
    const cdp = new CDP(page.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Network.enable');
    /* Disable the cache so the reload below re-fetches both local files
     * through the network stack: without this, three.min.js is served
     * from the renderer's memory cache and emits no requestWillBeSent,
     * so the reload shows only index.html (observed 2026-12-07). */
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await sleep(3000); // let the cold boot settle
    const consoleErrors = cdp.events.filter((e) =>
      (e.method === 'Runtime.exceptionThrown') ||
      (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'));
    evidence.consoleErrors = consoleErrors.map((e) =>
      e.method === 'Runtime.exceptionThrown'
        ? (e.params.exceptionDetails.exception && e.params.exceptionDetails.exception.description || e.params.exceptionDetails.text)
        : JSON.stringify(e.params.args));
    const boot = await cdp.eval(`JSON.stringify({
      title: document.title,
      three: typeof THREE,
      canvas: !!document.querySelector('canvas'),
      gameHook: typeof window.__game,
      csp: !!(document.querySelector('meta[http-equiv="Content-Security-Policy"]'))
    })`);
    const bootInfo = JSON.parse(boot);
    evidence.boot = bootInfo;
    check('packed build boots (title + THREE + canvas)', bootInfo.title.startsWith('Penguin Peaks') && bootInfo.three === 'object' && bootInfo.canvas, JSON.stringify(bootInfo));
    check('production build exposes no window.__game (PP-26)', bootInfo.gameHook === 'undefined', 'typeof __game=' + bootInfo.gameHook);
    check('CSP meta tag present in the packed build (PP-33)', bootInfo.csp === true, JSON.stringify(bootInfo));
    check('zero console errors on boot', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 500));
    if (bootInfo.three !== 'object' || !bootInfo.canvas) {
      throw new Error('packed build did not boot (no THREE/canvas) — stopping before the save-upgrade steps, which need a live game page');
    }
    /* Offline: Network was enabled AFTER the cold boot, so the boot's
     * own requests predate the listener. Reload with the listener live
     * — a reload fetches exactly the same 2 local files — and count
     * those. (Static proof backs it: zero http strings, no fetch/XHR/
     * WebSocket/sendBeacon anywhere in app/index.html or main.js.)
     * Wait for the load event before counting: the subresource fetch
     * after a reload is slow to START under Xvfb/software rendering
     * (a fixed 3 s sleep caught only the document request on
     * 2026-12-07; the page fully recovers — THREE + canvas — by
     * ~4 s, so the check must wait for load, not a wall clock). */
    const waitForLoad = async (timeoutMs) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (cdp.events.some((e) => e.method === 'Page.loadEventFired')) return true;
        await sleep(500);
      }
      return false;
    };
    cdp.events.length = 0;
    await cdp.send('Page.reload', { ignoreCache: true });
    const loaded = await waitForLoad(30000);
    check('packed build reloads to a full load event', loaded, 'no Page.loadEventFired within 30 s');
    const requests = cdp.events
      .filter((e) => e.method === 'Network.requestWillBeSent')
      .map((e) => e.params.request.url);
    evidence.requests = requests;
    const nonFile = requests.filter((u) => !u.startsWith('file://'));
    check('offline: every reload request is file:// (zero network)', nonFile.length === 0,
      requests.length + ' requests: ' + requests.join(', '));
    check('offline: a reload fetches exactly the 2 local files (index.html + three.min.js)',
      requests.length === 2, requests.length + ' requests: ' + requests.join(', '));

    /* Save upgrade, live: seed a v2 save, reload, boot must not wipe it. */
    await cdp.eval(`localStorage.setItem('penguinPeaksSaveV1', ${JSON.stringify(V2_SAVE)})`);
    cdp.events.length = 0;
    await cdp.send('Page.reload', { ignoreCache: true });
    await waitForLoad(30000);
    const afterLoadRaw = await cdp.eval(`localStorage.getItem('penguinPeaksSaveV1')`);
    let afterLoad = null;
    try { afterLoad = JSON.parse(afterLoadRaw); } catch (e) { /* stays null */ }
    evidence.afterLoad = afterLoad;
    check('v2 save survives a boot untouched (no wipe on load)', !!afterLoad &&
      afterLoad.lifetimeFish === 42 && afterLoad.unlockedWorld === 3 && afterLoad.wins === 1,
      'stored after boot: ' + String(afterLoadRaw).slice(0, 200));
    /* A real UI persist (settings quality click) must store it as v3. */
    const clicked = await cdp.eval(`(function(){
      var b = document.getElementById('settingsBtn'); if(!b) return 'no settingsBtn';
      b.click(); var q = document.getElementById('q-low'); if(!q) return 'no q-low';
      q.click(); return 'ok'; })()`);
    evidence.persistClick = clicked;
    await sleep(1500);
    const afterPersistRaw = await cdp.eval(`localStorage.getItem('penguinPeaksSaveV1')`);
    let afterPersist = null;
    try { afterPersist = JSON.parse(afterPersistRaw); } catch (e) { /* stays null */ }
    evidence.afterPersist = afterPersist;
    check('UI persist path works in the packed build', clicked === 'ok', 'click result: ' + clicked);
    check('after a real persist the save is v3 with progress intact', !!afterPersist &&
      afterPersist.schemaVersion === 3 && afterPersist.lifetimeFish === 42 &&
      afterPersist.unlockedWorld === 3 && afterPersist.wins === 1,
      'stored after persist: ' + String(afterPersistRaw).slice(0, 200));
    /* Post-persist network: still nothing but file://. */
    const requests2 = cdp.events
      .filter((e) => e.method === 'Network.requestWillBeSent')
      .map((e) => e.params.request.url);
    evidence.requestsAfterPersist = requests2;
    const nonFile2 = requests2.filter((u) => !u.startsWith('file://'));
    check('offline: still zero network requests after play + persist', nonFile2.length === 0,
      nonFile2.join(', '));
    evidence.checks = { failures };
  } finally {
    child.kill('SIGTERM');
    await sleep(500);
    try { child.kill('SIGKILL'); } catch (e) { /* already dead */ }
    evidence.stdout = stdout.slice(-2000);
    evidence.stderr = stderr.slice(-2000);
    fs.writeFileSync(path.join(EVIDENCE, 'prod-pack-probe.json'),
      JSON.stringify(evidence, null, 2) + '\n');
    console.log('Evidence: tests/evidence/prod-pack-probe.json');
  }
  console.log(failures.length ? `\n${failures.length} FAILURES` : '\nALL CHECKS PASSED');
  process.exit(failures.length ? 1 : 0);
}

main().catch((e) => { console.error('PROBE ERROR: ' + (e && e.stack || e)); process.exit(2); });
