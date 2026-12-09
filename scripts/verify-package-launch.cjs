'use strict';
/* PP-134 (WS-FIX6) — packaged-application launch acceptance.
 *
 * Presence + marker checks cannot tell a working game from a broken
 * one: a pack whose step() throws on entry used to PASS
 * verify-package.cjs while G.time never advanced. This script is the
 * launch half of the verifier: it boots the PACKAGED binary (not the
 * repo's `electron .`), drives it over CDP with real key events, and
 * asserts the whole play loop on the shipped artifact:
 *   boot            — title + THREE + canvas, production isolation
 *                     (window.__game undefined on the cold boot)
 *   renderer init   — window.__game appears after the test hook is
 *                     injected (see below) and the page stays live
 *   movement        — real KeyW input moves the penguin and G.time
 *                     advances (a sabotaged step() freezes both)
 *   input handling  — a real Space keypress leaves the ground
 *   save creation   — persist() writes penguinPeaksSaveV1 (schema v3)
 *   save reload     — the save is still present and parses after a
 *                     full page reload
 *   no critical errors — zero Runtime exceptions / console errors /
 *                     Log errors across the whole session
 *   clean termination — window.close() ends the process on its own
 *                     (SIGKILL is a failure, not a shutdown)
 *
 * The test hook: production builds deliberately expose no
 * window.__game (PP-26). The probe injects
 * window.__PP_TEST_BUILD__=true via CDP
 * Page.addScriptToEvaluateOnNewDocument and reloads — exactly the
 * mechanism tests/live-electron-check.cjs uses for the repo build.
 * The flag only exists in the probed process (it requires the debug
 * port); the shipped artifact is unchanged, and the cold-boot check
 * above still asserts the production isolation first.
 *
 * Usage: node scripts/verify-package-launch.cjs <packaged-app-dir> [port]
 *   e.g. node scripts/verify-package-launch.cjs dist/PenguinPeaks-linux-x64
 *        node scripts/verify-package.cjs dist/PenguinPeaks-win32-x64
 *           (the verifier runs this script as its launch step)
 * A Linux probe is NOT Windows proof: this script runs on Windows CI
 * for the Windows artifact, where it is the authoritative Windows
 * launch check. On Linux it runs under xvfb-run with software
 * rendering (the documented compat mode); frame rates here are a VM
 * floor, not a hardware claim. Latest measurement
 * (PERFORMANCE_REPORT.md §1i, 2026-12-08): ~0.35–1.1 fps at
 * 1280x720 depending on VM load (SwiftShader floor, never hardware),
 * so the script shrinks the page to 640x400 and drives every gameplay
 * check off GAME time with long wall-clock budgets — a 2 s fixed sleep
 * contains at most ~2 game frames at that rate, and a probe
 * written with fixed sleeps fails the good pack by luck.
 * Exit 0 only when every check passes. Evidence:
 * tests/evidence/verify-package-launch.json.
 */
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const { pickFreePort } = require('./free-port.cjs');
const appDir = path.resolve(process.argv[2] || '');
/* WS-FIX9 (PP-157, REAUDIT-B F-08): NO fixed CDP port. The old
   default ('9345') meant two concurrent suites shared one DevTools
   endpoint and cross-drove each other's packaged app — both
   re-audits failed pp134 spuriously (139/140) while standalone
   re-runs passed. An explicit argv[3] port is still honoured; the
   default is a random free port picked per invocation. */
let port = process.argv[3] ? parseInt(process.argv[3], 10) : null;
const EVIDENCE = path.join(REPO, 'tests', 'evidence');
fs.mkdirSync(EVIDENCE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!appDir || !fs.existsSync(appDir)) {
  console.error('Usage: node scripts/verify-package-launch.cjs <packaged-app-dir> [port]');
  process.exit(2);
}
const binaryName = process.platform === 'win32' ? 'PenguinPeaks.exe' : 'PenguinPeaks';
const binary = path.join(appDir, binaryName);
if (!fs.existsSync(binary)) {
  /* WS-STORE (§11): a pack built for another platform has the OTHER
     platform's binary name (a win32 pack's binary is PenguinPeaks.exe
     even when verified on Linux, and a linux pack's is PenguinPeaks
     even on Windows). Report that as a platform mismatch — a Windows
     binary cannot be launched on Linux at all (no Wine here) — rather
     than the misleading "no binary to launch". The Linux probe pack
     therefore uses a linux-x64 build for launch acceptance (WS-FIX6
     precedent); the win32 pack gets static checks + an objcopy
     metadata read-back instead. Exit 2 either way: an unlaunched
     pack never passes. */
  const otherName = process.platform === 'win32' ? 'PenguinPeaks' : 'PenguinPeaks.exe';
  const otherBinary = path.join(appDir, otherName);
  if (fs.existsSync(otherBinary)) {
    console.error('FAIL packaged binary ' + binaryName + ' not found, but ' + otherName + ' is present: this is a ' +
      (process.platform === 'win32' ? 'linux' : 'Windows') + '-platform pack on a ' + process.platform +
      ' host — it cannot be launched here. Run launch acceptance on the matching platform (Windows CI for the win32 artifact).');
  } else {
    console.error('FAIL packaged binary not found: ' + binary + ' (no binary to launch — a pack without an executable cannot pass launch acceptance)');
  }
  process.exit(2);
}

const failures = [];
function check(name, cond, detail) {
  if (cond) console.log('  PASS launch: ' + name);
  else { failures.push(name); console.log('  FAIL launch: ' + name + (detail ? ': ' + detail : '')); }
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    /* If the target goes away (e.g. window.close() tears the page
       down), pending evals must reject — otherwise an awaited eval
       never settles, the event loop drains, and Node exits 0
       silently WITHOUT running the remaining checks (a false PASS:
       seen 2026-12-07, when the close eval lost that race and the
       clean-termination check never ran, yet the verifier passed). */
    this.ws.onclose = () => {
      for (const { rej } of this.pending.values()) rej(new Error('CDP socket closed'));
      this.pending.clear();
    };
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
  async keyDown(code, key, vk) {
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: vk });
  }
  async keyUp(code, key, vk) {
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk });
  }
}

function pageErrors(cdp) {
  return cdp.events.filter((e) =>
    (e.method === 'Runtime.exceptionThrown') ||
    (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') ||
    (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'));
}

async function waitForGame(cdp, label, timeoutMs) {
  const deadline = Date.now() + (timeoutMs || 90000);
  while (Date.now() < deadline) {
    const ok = await cdp.eval(`typeof window.__game === 'object'`).catch(() => false);
    if (ok) return true;
    await sleep(2000);
  }
  return false;
}

async function main() {
  console.log('Packaged launch acceptance — binary: ' + binary);
  if (!port) port = await pickFreePort();
  console.log('  CDP port: ' + port + (process.argv[3] ? ' (explicit)' : ' (random free port, PP-157)'));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-pkg-launch-'));
  const evidence = { binary, port, profile, checks: {} };
  const deadline = Date.now() + 420000; // hard 7-minute budget for the whole probe
  let child = null;
  try {
    const useXvfb = process.platform === 'linux' &&
      spawnSync('which', ['xvfb-run'], { encoding: 'utf8' }).status === 0;
    const cmd = useXvfb ? 'xvfb-run' : binary;
    let exited = false;
    const stopChild = () => {
      try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { try { child.kill('SIGKILL'); } catch (e2) {} }
    };
    /* WS-FIX9 (PP-157): launch with at most one port retry. The
       bind-0 pick leaves a millisecond window in which another
       process can take the port before Electron binds it; the
       signature is that the DevTools endpoint NEVER opens (no fetch
       ever succeeds) while the child stays alive. A slow boot still
       opens the endpoint within seconds, so 60 s with zero contact
       means a dead port, not a slow game — kill the child, pick a
       fresh port and launch once more. A page target that never
       appears AFTER contact is a game failure, not a port failure,
       and is never retried. */
    let page = null;
    for (let attempt = 0; attempt < 2 && !page; attempt++) {
      const cmdArgs = useXvfb
        ? ['-a', binary, `--remote-debugging-port=${port}`, '--no-sandbox']
        : (process.platform === 'win32'
          ? [`--remote-debugging-port=${port}`]
          : [`--remote-debugging-port=${port}`, '--no-sandbox']);
      child = spawn(cmd, cmdArgs, {
        cwd: appDir, detached: true, stdio: 'ignore',
        env: {
          ...process.env,
          PP_SOFTWARE_RENDERING: '1',
          PP_TEST_USER_DATA: profile,
          ELECTRON_DISABLE_SANDBOX: '1',
        },
      });
      exited = false;
      child.on('exit', () => { exited = true; });
      /* Wait for the DevTools endpoint, then for the game page target. */
      let everContacted = false;
      const firstContactBy = Date.now() + 60000;
      while (Date.now() < deadline) {
        if (exited) throw new Error('packaged binary exited before the DevTools endpoint came up');
        try {
          const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
          everContacted = true;
          page = targets.find((t) => t.type === 'page' && t.url.includes('index.html')) ||
            targets.find((t) => t.type === 'page');
          if (page) break;
        } catch (e) { /* not up yet */ }
        if (!everContacted && Date.now() > firstContactBy) {
          console.log('  WARN DevTools endpoint never opened on port ' + port + ' (no contact in 60 s — port likely taken); ' +
            (attempt === 0 ? 'retrying once on a fresh port' : 'no retries left'));
          break;
        }
        await sleep(1000);
      }
      if (!page && !everContacted && attempt === 0) {
        stopChild();
        await sleep(1000);
        port = await pickFreePort();
        evidence.port = port;
        console.log('  CDP port retry: ' + port + ' (fresh random free port, PP-157)');
        continue;
      }
    }
    if (!page) throw new Error('DevTools page target never appeared on port ' + port);
    const cdp = new CDP(page.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    /* Software rendering on this VM runs at ~0.35–1.1 fps at the
       default 1280x720 window (PERFORMANCE_REPORT.md §1i/§1g — a 2 s
       wall-clock wait contains at most ~2 game frames), so fixed
       sleeps cannot drive gameplay checks. Shrink
       the page to 640x400 (the smallest viewport the repo's own
       live check uses) to buy frames back, and drive every
       gameplay check below off GAME time with generous wall-clock
       budgets instead of fixed sleeps. The probe is slow on a VM;
       it is correct, not flaky. */
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 640, height: 400, deviceScaleFactor: 1, mobile: false });
    await sleep(3000); // let the cold boot settle
    /* Cold boot: production isolation first — no __game yet. */
    const boot = await cdp.eval(`JSON.stringify({
      title: document.title,
      three: typeof THREE,
      canvas: !!document.querySelector('canvas'),
      gameHook: typeof window.__game
    })`);
    const bootInfo = JSON.parse(boot);
    evidence.boot = bootInfo;
    check('packaged build boots (title + THREE + canvas)', bootInfo.title.startsWith('Penguin Peaks') && bootInfo.three === 'object' && bootInfo.canvas, JSON.stringify(bootInfo));
    check('production build exposes no window.__game on the cold boot (PP-26)', bootInfo.gameHook === 'undefined', 'typeof __game=' + bootInfo.gameHook);
    /* Inject the test hook (debug-port only — the artifact is
       unchanged) and reload so the game script exposes __game. */
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__PP_TEST_BUILD__=true;' });
    await cdp.send('Page.reload', { ignoreCache: true });
    const gameReady = await waitForGame(cdp, 'after reload with test hook', 90000);
    check('renderer initialises (window.__game appears after reload)', gameReady, 'window.__game never appeared');
    if (!gameReady) throw new Error('window.__game never appeared — cannot drive gameplay; stopping');
    /* Start the game with a real click, then real key input.
       Jump FIRST, at spawn: the penguin is definitely grounded
       there (coyote time is only 0.16 s — jumping after 2 s of
       walking north can land mid-gap-crossing, where coyote has
       expired and no jump fires, which is correct game behaviour
       and would make the probe fail for the wrong reason).
       Every gameplay check polls until GAME time shows the effect
       (long wall-clock budgets): at ~0.35–1.1 fps a 2 s fixed sleep
       contains at most ~2 frames, so fixed sleeps cannot drive
       these checks at all. */
    await cdp.eval(`document.getElementById('startBtn').click()`);
    await waitForGame(cdp, 'after Start', 30000);
    const readState = () => cdp.eval(`(() => { const G = window.__game.G;
      return { state: G.state, x: +G.pos.x.toFixed(2), y: +G.pos.y.toFixed(2), z: +G.pos.z.toFixed(2),
        vy: +G.vy.toFixed(2), grounded: G.grounded, time: +G.time.toFixed(2) }; })()`).catch(() => null);
    /* Wait for the loop to actually step (G.time advances). */
    const tStart = (await readState() || {}).time || 0;
    let stepped = false;
    for (let i = 0; i < 240; i++) {
      await sleep(500);
      const s = await readState();
      if (s && s.state === 'playing' && (s.time - tStart) >= 0.5) { stepped = true; break; }
    }
    check('the game loop steps after Start (G.time advances)', stepped, 'G.time stayed at ' + tStart);
    await cdp.keyDown('Space', ' ', 32);
    let maxVy = 0, maxY = 0, sawAirborne = false;
    for (let i = 0; i < 240; i++) {
      const s = await readState();
      if (s) {
        if (s.vy > maxVy) maxVy = s.vy;
        if (s.y > maxY) maxY = s.y;
        /* Airborne means UPWARD MOTION (vy > 0.5) or height (y >
           0.05) — NOT merely "!grounded": a game whose step()
           never runs (sabotaged) leaves grounded false forever at
           spawn, so "!grounded" alone would pass a dead game. */
        if (s.vy > 0.5 || s.y > 0.05) { sawAirborne = true; break; }
      }
      await sleep(250);
    }
    await cdp.keyUp('Space', ' ', 32);
    const jump = { maxVy, maxY, sawAirborne };
    evidence.jump = jump;
    check('real Space input jumps (penguin leaves the ground shortly after the keypress)', sawAirborne, JSON.stringify(jump));
    const before = await readState();
    evidence.before = before;
    await cdp.keyDown('KeyW', 'w', 87);
    let movedOk = false, afterMove = null;
    for (let i = 0; i < 120; i++) {
      await sleep(500);
      const s = await readState();
      if (s && before && s.state === 'playing' && (s.time - before.time) >= 0.5 &&
          Math.hypot(s.x - before.x, s.z - before.z) >= 0.5) { movedOk = true; afterMove = s; break; }
      if (s) afterMove = s;
    }
    await cdp.keyUp('KeyW', 'w', 87);
    evidence.afterMove = afterMove;
    const moved = afterMove && before ? Math.hypot(afterMove.x - before.x, afterMove.z - before.z) : 0;
    check('real KeyW input moves the penguin (G.time advances)', movedOk,
      'before=' + JSON.stringify(before) + ' after=' + JSON.stringify(afterMove) + ' moved=' + moved.toFixed(2));
    /* Save creation, then a full reload, then the save must be there. */
    const saved = await cdp.eval(`(() => {
      window.__game.persist();
      const raw = localStorage.getItem('penguinPeaksSaveV1');
      let parsed = null; try { parsed = JSON.parse(raw); } catch (e) {}
      return { present: !!raw, bytes: raw ? raw.length : 0, parses: parsed !== null, schemaVersion: parsed ? parsed.schemaVersion : null };
    })()`);
    evidence.saved = saved;
    check('save creation (persist writes penguinPeaksSaveV1, schema v3)', saved.present && saved.parses && saved.schemaVersion === 3, JSON.stringify(saved));
    await cdp.send('Page.reload', { ignoreCache: true });
    const reloaded = await waitForGame(cdp, 'after save reload', 90000);
    let reloadedSave = null;
    if (reloaded) {
      reloadedSave = await cdp.eval(`(() => {
        const raw = localStorage.getItem('penguinPeaksSaveV1');
        let parsed = null; try { parsed = JSON.parse(raw); } catch (e) {}
        return { present: !!raw, parses: parsed !== null, schemaVersion: parsed ? parsed.schemaVersion : null };
      })()`).catch(() => null);
    }
    evidence.reloadedSave = reloadedSave;
    check('save reload (save present and parses after a full reload)', !!reloaded && !!reloadedSave && reloadedSave.present && reloadedSave.parses && reloadedSave.schemaVersion === 3,
      'reloaded=' + reloaded + ' save=' + JSON.stringify(reloadedSave));
    /* Critical errors across the whole session (boot + play + save). */
    const errors = pageErrors(cdp);
    evidence.consoleErrors = errors.map((e) => JSON.stringify(e.params).slice(0, 400));
    check('no critical errors (zero Runtime exceptions / console errors / Log errors)', errors.length === 0,
      errors.slice(0, 3).map((e) => JSON.stringify(e.params).slice(0, 300)).join(' | '));
    /* Clean termination: close the window and the process must end
       on its own — SIGKILL here is a failure, not a shutdown.
       Do NOT await the close eval: closing the page tears down
       the CDP session, so the eval's response may never arrive —
       awaiting it can strand the probe (see the onclose note
       above) and skip the check entirely.
       PP-145 (WS-FIX8): the old 20 s budget flaked under VM load
       (AUDIT-B: process still alive 20 s after window.close() in a
       loaded suite run; the standalone re-run passed). Poll 60 s,
       then — once — try to re-issue window.close() over a FRESH CDP
       session if the page target is still there (the first close
       eval can be lost when the socket tears down with the page),
       and poll a further 30 s. A process that needs a SIGKILL
       after all that still fails. */
    async function waitExit(ms) {
      const tEnd = Date.now() + ms;
      while (Date.now() < tEnd) {
        if (exited) return true;
        await sleep(500);
      }
      return exited;
    }
    cdp.eval(`window.close()`).catch(() => {});
    let cleanExit = await waitExit(60000);
    let closeRetried = false;
    if (!cleanExit) {
      try {
        const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        const page2 = targets.find((t) => t.type === 'page' && t.url.includes('index.html')) ||
          targets.find((t) => t.type === 'page');
        if (page2) {
          const cdp2 = new CDP(page2.webSocketDebuggerUrl);
          await cdp2.ready;
          await cdp2.eval(`window.close()`).catch(() => {});
          closeRetried = true;
          try { cdp2.ws.close(); } catch (e) {}
        }
      } catch (e) { /* endpoint gone — the process may be exiting already */ }
      if (closeRetried) cleanExit = await waitExit(30000);
    }
    evidence.cleanExit = cleanExit;
    evidence.closeRetried = closeRetried;
    check('clean termination (process exits on its own after window.close())', cleanExit,
      'process still alive 60 s after window.close()' + (closeRetried ? ' (close re-issued once, +30 s)' : ''));
    if (!cleanExit) stopChild();
    evidence.checks = { failures };
  } finally {
    if (child && !child.killed) {
      try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { try { child.kill('SIGKILL'); } catch (e2) {} }
    }
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* best effort */ }
    fs.writeFileSync(path.join(EVIDENCE, 'verify-package-launch.json'), JSON.stringify(evidence, null, 2) + '\n');
  }
  console.log(failures.length ? `\nPACKAGED LAUNCH ACCEPTANCE FAILED: ${failures.length} check(s)` : '\nPACKAGED LAUNCH ACCEPTANCE PASSED');
  process.exit(failures.length ? 1 : 0);
}

main().catch((e) => { console.error('LAUNCH ACCEPTANCE ERROR: ' + (e && e.stack || e)); process.exit(2); });
