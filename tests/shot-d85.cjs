'use strict';
/* WS-D85 — PP-91/PP-92 rendered evidence on the real Electron app.
 *
 * Captures the title screen (PP-92 derived intro text), the pause
 * screen (PP-91 Title button) and the results screen (PP-91 Title
 * button) at 1280x720, and drives the two Title buttons with REAL
 * mouse events through CDP (Input.dispatchMouseEvent at the buttons'
 * real bounding rects) — asserting the app returns to the title /
 * world select after each click.
 *
 * The win screen is reached by calling winWorld() through
 * window.__game (setup only, same framing allowance as shot-w6.cjs);
 * no completion, fish or win state is claimed from that shot — the
 * claim is only that the results screen carries the button and the
 * click returns to the title. The pause screen is reached by starting
 * the game and pressing P through a real key event.
 *
 * Usage: node tests/shot-d85.cjs [--port 9254] [--display :114]
 * Output: tests/evidence/shot-d85-*.png + tests/evidence/shot-d85.json
 *
 * Xvfb display :114 / CDP port 9254 are OURS (shot-w4 :111/9251,
 * shot-w5 :112/9252, shot-w6 :113/9253, proof-live :110/9250 — never
 * pkill, kill only our own PIDs).
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const ELECTRON = path.join(REPO, 'node_modules', '.bin', 'electron');
const EVIDENCE = path.join(__dirname, 'evidence');
fs.mkdirSync(EVIDENCE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const argv = process.argv.slice(2);
const opt = (name, dflt) => { const i = argv.indexOf(name); return i >= 0 && argv[i + 1] ? argv[i + 1] : dflt; };
const PORT = Number(opt('--port', '9254'));
const DISPLAY = opt('--display', ':114');
const PROFILE = '/tmp/pp-shot-d85-profile';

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
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true });
    if (r.exceptionDetails) throw new Error('page eval threw: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result.value;
  }
  async shot(name) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    const p = path.join(EVIDENCE, name);
    fs.writeFileSync(p, Buffer.from(r.data, 'base64'));
    return p;
  }
  async key(type, key, code, keyCode) {
    await this.send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
  }
  async clickAt(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }
  async clickEl(id) {
    const rect = await this.eval(`(() => { const el = document.getElementById(${JSON.stringify(id)}); if (!el) return null; const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; })()`);
    if (!rect) throw new Error('element not found: ' + id);
    await this.clickAt(Math.round(rect[0]), Math.round(rect[1]));
    return rect;
  }
}

let xvfbChild = null;
function startXvfb() {
  try { xvfbChild = spawn('Xvfb', [DISPLAY, '-screen', '0', '1280x720x24', '-nolisten', 'tcp'], { stdio: 'ignore', detached: true }); }
  catch (e) { /* may already run */ }
}
function stopXvfb() {
  if (xvfbChild) { try { process.kill(-xvfbChild.pid, 'SIGKILL'); } catch (e) { try { xvfbChild.kill('SIGKILL'); } catch (e2) {} } xvfbChild = null; }
}

async function main() {
  const out = { generatedAt: new Date().toISOString(), width: 1280, height: 720, shots: [], checks: [], errors: [] };
  const check = (name, ok, detail) => { out.checks.push({ name, ok: !!ok, detail: detail || '' }); console.log((ok ? '  PASS ' : '  FAIL ') + name + (detail ? ' — ' + detail : '')); if (!ok) out.errors.push(name); };
  startXvfb();
  await sleep(1500);
  fs.rmSync(PROFILE, { recursive: true, force: true });
  const child = spawn(ELECTRON, ['.', `--remote-debugging-port=${PORT}`, '--no-sandbox'], {
    cwd: REPO, detached: true, stdio: 'ignore',
    env: { ...process.env, DISPLAY, PP_WIDTH: '1280', PP_HEIGHT: '720', PP_SOFTWARE_RENDERING: '1', PP_TEST_USER_DATA: PROFILE, ELECTRON_DISABLE_SANDBOX: '1' },
  });
  try {
    let page = null;
    for (let i = 0; i < 240; i++) {
      try {
        const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
        page = targets.find((t) => t.type === 'page' && t.url.includes('index.html'));
        if (page) break;
      } catch (e) { /* not up yet */ }
      await sleep(500);
    }
    if (!page) throw new Error('Electron page target never appeared');
    const cdp = new CDP(page.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__PP_TEST_BUILD__=true;' });
    await cdp.send('Page.reload', { ignoreCache: true });
    let hasGame = false;
    for (let i = 0; i < 120; i++) {
      try { hasGame = await cdp.eval('!!(window.__game && window.__game.G)'); if (hasGame) break; } catch (e) { /* not ready */ }
      await sleep(500);
    }
    if (!hasGame) throw new Error('window.__game never appeared');
    await sleep(2000);

    // Console errors (PP-64 gate: the app must boot console-clean).
    const consoleErrors = [];
    cdp.events.length = 0;

    // 1 — title screen with the derived intro text (PP-92).
    const intro = await cdp.eval(`(() => {
      const g = window.__game;
      g.save.unlockedWorld = 6; g.persist(); g.renderLevelSelect();
      return { line: document.getElementById('introLine').textContent,
        fish: document.getElementById('introFish').textContent,
        levels: g.campaign.worlds.length, fishTotal: g.totalFish(),
        state: g.G.state };
    })()`);
    check('PP-92 title intro names the derived counts', intro.line.indexOf('12 levels') >= 0 && intro.line.indexOf('6 worlds') >= 0 && intro.fish.indexOf('99 fish') >= 0, JSON.stringify(intro));
    check('PP-92 intro has no hardcoded words', intro.line.indexOf('twelve') < 0 && intro.fish.indexOf('six worlds') < 0, intro.line);
    await sleep(1000);
    out.shots.push(await cdp.shot('shot-d85-title.png'));

    // 2 — start the game with a REAL mouse click on Start Adventure,
    // then pause with a REAL key event (P) and screenshot the pause
    // screen (PP-91 button visible).
    await cdp.clickEl('startBtn');
    await sleep(1500);
    const started = await cdp.eval('window.__game.G.state');
    check('real click on Start Adventure starts the game', started === 'playing', 'state=' + started);
    await cdp.key('keyDown', 'p', 'KeyP', 80);
    await cdp.key('keyUp', 'p', 'KeyP', 80);
    await sleep(800);
    const paused = await cdp.eval(`(() => ({ state: window.__game.G.state,
      pauseShown: !document.getElementById('pauseScreen').classList.contains('hidden'),
      titleBtn: !!document.getElementById('pauseTitleBtn'),
      titleBtnText: (document.getElementById('pauseTitleBtn') || {}).textContent || '' }))()`);
    check('real P key pauses the game', paused.state === 'paused' && paused.pauseShown, JSON.stringify(paused));
    check('PP-91 pause screen carries the Title button', paused.titleBtn && paused.titleBtnText.indexOf('Title') >= 0, paused.titleBtnText);
    await sleep(500);
    out.shots.push(await cdp.shot('shot-d85-pause.png'));

    // 3 — click the pause Title button with a REAL mouse click.
    await cdp.clickEl('pauseTitleBtn');
    await sleep(800);
    const backAtTitle = await cdp.eval(`(() => ({ state: window.__game.G.state,
      startShown: !document.getElementById('startScreen').classList.contains('hidden'),
      pauseHidden: document.getElementById('pauseScreen').classList.contains('hidden'),
      levelSelect: document.getElementById('levelSelect').innerHTML.indexOf('World 6') >= 0 }))()`);
    check('PP-91 real click on pause Title button returns to title/world select', backAtTitle.state === 'start' && backAtTitle.startShown && backAtTitle.pauseHidden && backAtTitle.levelSelect, JSON.stringify(backAtTitle));
    out.shots.push(await cdp.shot('shot-d85-title-after-pause.png'));

    // 4 — results screen: start World 4, trigger the world win via
    // __game (setup only), screenshot, then click its Title button
    // with a REAL mouse click.
    const won = await cdp.eval(`(() => {
      const g = window.__game;
      g.startGameAtWorld(4);
      g.winWorld();
      return { state: g.G.state,
        winShown: !document.getElementById('winScreen').classList.contains('hidden'),
        titleBtn: !!document.getElementById('winTitleBtn'),
        titleBtnText: (document.getElementById('winTitleBtn') || {}).textContent || '' };
    })()`);
    check('results screen shows with the Title button (PP-91)', won.state === 'won' && won.winShown && won.titleBtn && won.titleBtnText.indexOf('Title') >= 0, JSON.stringify(won));
    await sleep(500);
    out.shots.push(await cdp.shot('shot-d85-results.png'));
    await cdp.clickEl('winTitleBtn');
    await sleep(800);
    const backAtTitle2 = await cdp.eval(`(() => ({ state: window.__game.G.state,
      startShown: !document.getElementById('startScreen').classList.contains('hidden'),
      winHidden: document.getElementById('winScreen').classList.contains('hidden') }))()`);
    check('PP-91 real click on results Title button returns to title', backAtTitle2.state === 'start' && backAtTitle2.startShown && backAtTitle2.winHidden, JSON.stringify(backAtTitle2));
    out.shots.push(await cdp.shot('shot-d85-title-after-results.png'));

    // Console errors observed during the run.
    const errs = cdp.events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'));
    check('no console errors during the live run', errs.length === 0, errs.length + ' error event(s)');
    out.consoleErrorCount = errs.length;
  } catch (e) {
    out.errors.push(String(e && e.message || e));
    console.error('FATAL', e);
  } finally {
    try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { try { child.kill('SIGKILL'); } catch (e2) {} }
    stopXvfb();
  }
  fs.writeFileSync(path.join(EVIDENCE, 'shot-d85.json'), JSON.stringify(out, null, 2));
  console.log('shots: ' + out.shots.join(', '));
  console.log(out.errors.length ? 'FAILURES: ' + out.errors.join('; ') : 'ALL D85 LIVE CHECKS PASSED');
  process.exitCode = out.errors.length ? 1 : 0;
}

main();
