'use strict';
/* WS-M3REVAL live Electron probe (evidence-only, NOT wired into run-all.js).
 * Launches the real app under Xvfb and exercises, with genuine CDP input,
 * the M3 live-confirmation items that are verifiable on the Linux VM:
 *  PP-26 production debug-hook isolation (negative + positive control),
 *  PP-33 CSP live check (meta present, three.min.js loads, game boots),
 *  PP-35 invalid window-size config (PP_WIDTH=abc / PP_HEIGHT=-5),
 *  PP-42 real drag of the Music slider (element stays attached, value moves),
 *  PP-40 aria-live regions present in the live DOM,
 *  keyboard accessibility (Tab moves focus across native buttons).
 * Output: tests/evidence/m3reval-live-probe.json (+ PNGs).
 * Run: node tests/m3reval-live-probe.cjs
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const ELECTRON = path.join(REPO, 'node_modules', '.bin', 'electron');
const EVIDENCE = path.join(__dirname, 'evidence');
fs.mkdirSync(EVIDENCE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true });
    if (r.exceptionDetails) throw new Error('page eval threw: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result.value;
  }
}

async function launch(port, env, injectTestFlag) {
  const profile = path.join('/tmp', `m3reval-profile-${port}`);
  fs.rmSync(profile, { recursive: true, force: true });
  const child = spawn('xvfb-run', ['-a', ELECTRON, '.', `--remote-debugging-port=${port}`, '--no-sandbox'], {
    cwd: REPO, env: { ...process.env, ...env, PP_SOFTWARE_RENDERING: '1', PP_TEST_USER_DATA: profile },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '', stderr = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.stderr.on('data', (d) => { stderr += d; });
  const result = { child, stdout: () => stdout, stderr: () => stderr };
  // Wait for DevTools endpoint.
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
  if (injectTestFlag) {
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__PP_TEST_BUILD__=true;' });
    await cdp.send('Page.reload', { ignoreCache: true });
  }
  await sleep(6000); // let the game boot under SwiftShader
  result.cdp = cdp;
  return result;
}

async function shot(cdp, name) {
  const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(EVIDENCE, name), Buffer.from(r.data, 'base64'));
}

async function main() {
  const out = { date: new Date().toISOString(), electron: null, runs: {} };
  try { out.electron = require(path.join(REPO, 'node_modules', 'electron', 'package.json')).version; } catch (e) { out.electron = 'unknown'; }

  // ---- Run 1: PRODUCTION load (no test flag), garbage window size ----
  const r1 = await launch(9226, { PP_WIDTH: 'abc', PP_HEIGHT: '-5' }, false);
  const cdp = r1.cdp;
  const errors = [];
  cdp.events.push = cdp.events.push; // events recorded in cdp.events
  const run1 = {};
  run1.windowInnerSize = await cdp.eval('({w: window.innerWidth, h: window.innerHeight})');
  run1.gameHookType = await cdp.eval('typeof window.__game'); // PP-26: expect 'undefined'
  run1.cspMeta = await cdp.eval(`(function(){var m=document.querySelector('meta[http-equiv="Content-Security-Policy"]');return m?m.getAttribute('content'):null;})()`); // PP-33
  run1.threeLoaded = await cdp.eval('typeof window.THREE');
  run1.canvasPresent = await cdp.eval('!!document.querySelector("canvas")');
  run1.titleVisible = await cdp.eval(`!document.getElementById('startScreen').classList.contains('hidden')`);
  run1.ariaLive = await cdp.eval(`({toast: document.getElementById('toast').getAttribute('aria-live'), toastRole: document.getElementById('toast').getAttribute('role'), achToast: document.getElementById('achToast').getAttribute('aria-live'), teach: document.getElementById('teach').getAttribute('aria-live')})`); // PP-40
  // Keyboard accessibility: Tab through the title screen buttons.
  const focusSeq = [];
  for (let i = 0; i < 6; i++) {
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await sleep(200);
    focusSeq.push(await cdp.eval('(document.activeElement && (document.activeElement.id || document.activeElement.tagName)) || null'));
  }
  run1.tabFocusSequence = focusSeq;
  // PP-42: open Settings, real-drag the Music slider.
  await cdp.eval(`document.getElementById('settingsBtn').click()`);
  await sleep(500);
  run1.settingsOpen = await cdp.eval(`!document.getElementById('settingsScreen').classList.contains('hidden')`);
  const rect = await cdp.eval(`(function(){var r=document.getElementById('setMusic').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})()`);
  const before = await cdp.eval(`(function(){var s=document.getElementById('setMusic');window.__probeSlider=s;s.dataset.probe='m3reval';return {value:s.value, attached:document.contains(s)};})()`);
  const y = Math.round(rect.y + rect.h / 2);
  const x0 = Math.round(rect.x + 5);
  const x1 = Math.round(rect.x + rect.w * 0.9);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y, button: 'left', clickCount: 1 });
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(x0 + (x1 - x0) * i / 10), y, button: 'left' });
    await sleep(60);
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y, button: 'left', clickCount: 1 });
  await sleep(400);
  const after = await cdp.eval(`(function(){var s=document.getElementById('setMusic');return {value:s.value, sameElement: s===window.__probeSlider, markerStillThere: s.dataset.probe==='m3reval', label: document.getElementById('musicVal').textContent, settingsStillOpen: !document.getElementById('settingsScreen').classList.contains('hidden')};})()`);
  run1.sliderDrag = { rect, before, after };
  run1.sliderDragMoved = Number(after.value) > Number(before.value);
  await shot(cdp, 'm3reval-settings-drag.png');
  // Console errors observed so far.
  run1.consoleErrors = cdp.events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map((e) => (e.params.exceptionDetails && e.params.exceptionDetails.text) || (e.params.args && e.params.args.map((a) => a.value || a.description).join(' ')) || e.method);
  run1.mainStderr = r1.stderr().slice(0, 2000);
  out.runs.production = run1;
  r1.child.kill('SIGKILL');
  await sleep(1000);

  // ---- Run 2: TEST-BUILD positive control (flag injected) ----
  const r2 = await launch(9227, { PP_WIDTH: '1280', PP_HEIGHT: '720' }, true);
  const cdp2 = r2.cdp;
  out.runs.testBuild = {
    gameHookType: await cdp2.eval('typeof window.__game'),
    hookHasWinGame: await cdp2.eval('typeof window.__game === "object" && typeof window.__game.winGame'),
    canvasPresent: await cdp2.eval('!!document.querySelector("canvas")'),
  };
  r2.child.kill('SIGKILL');
  await sleep(500);

  fs.writeFileSync(path.join(EVIDENCE, 'm3reval-live-probe.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => { console.error('PROBE FAILED:', e); process.exit(1); });
