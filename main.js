'use strict';
// Penguin Peaks — Electron main process (Windows desktop / Steam target).
// Loads the bundled game (app/index.html + app/assets/three.min.js, local only,
// no network, no CDN) in a single window. No devtools, no external menu.
//
// PP-01: the production default uses hardware GL. The previous build forced
// the SwiftShader CPU backend unconditionally (use-gl=angle +
// use-angle=swiftshader); that is now opt-in only, for test/compatibility
// runs where no usable GPU exists:
//   PP_SOFTWARE_RENDERING=1  (or PP_COMPAT_MODE=1)
// GPU/backend diagnostics are logged at startup via app.getGPUInfo().

const { app, BrowserWindow, Menu, dialog } = require('electron');
const fs = require('fs');
const path = require('path');

// Explicit test/compatibility mode only — never the production default.
const SOFTWARE_RENDERING = process.env.PP_SOFTWARE_RENDERING === '1' ||
  process.env.PP_COMPAT_MODE === '1';
if (SOFTWARE_RENDERING) {
  // Software WebGL fallback for machines without a GPU (and CI / VMs).
  app.commandLine.appendSwitch('enable-unsafe-swiftshader');
  app.commandLine.appendSwitch('use-gl', 'angle');
  app.commandLine.appendSwitch('use-angle', 'swiftshader');
}

// PP-08: single-instance lock. A second launch used to open a second
// window sharing one profile directory, and the second instance saw an
// empty save (STATUS.md). Now the second instance just focuses the
// primary window instead of opening a new one.
if (process.env.PP_TEST_USER_DATA) {
  // Test-only isolated profile directory (never the production default).
  app.setPath('userData', process.env.PP_TEST_USER_DATA);
}
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

let mainWindow = null;

/* WS-NEW6 (PP-151): application lifecycle recovery.
 *
 * Startup rejection, renderer-process termination, unresponsive
 * windows and GPU initialization failure used to have no handling at
 * all: app.whenReady().then(createWindow) had no rejection handler,
 * and no webContents listener existed — a renderer crash left a dead
 * window (or a silent quit) with no recovery instructions and no
 * diagnostic record.
 *
 * Rules:
 *  - Recovery NEVER resets or deletes player saves. The save lives in
 *    the userData folder; nothing in this section reads, writes or
 *    removes it — a reload re-reads the same save.
 *  - Controlled diagnostic logging: every lifecycle event is logged to
 *    the console AND appended to <userData>/lifecycle.log (best
 *    effort, capped — a failing log write never breaks recovery).
 *  - Crash-loop protection: a crashed renderer is reloaded at most
 *    MAX_RENDERER_RELOADS times per session; past that, the game
 *    shows the recovery instructions and quits instead of reloading
 *    forever. A clean exit (window closed normally) never counts.
 *  - Customer-facing recovery instructions name the concrete next
 *    steps (reopen; software-rendering compat mode; where the save
 *    and the diagnostics log live) instead of a bare error code.
 *  - What is NOT covered here, honestly: real-OS failure injection
 *    (killing the GPU process, forcing a renderer OOM) cannot be
 *    exercised headlessly in this VM — see owner action 19. The
 *    handlers below are unit-checked by source + the live boot check;
 *    the failure paths themselves are owner/CI-gated. */
const MAX_RENDERER_RELOADS = 2;
let rendererCrashCount = 0;

function lifecycleLogPath() {
  try { return path.join(app.getPath('userData'), 'lifecycle.log'); }
  catch (e) { return null; }
}
function logLifecycle(event, detail) {
  const line = '[' + new Date().toISOString() + '] ' + event +
    (detail ? ': ' + detail : '');
  console.log('[Penguin Peaks] lifecycle: ' + line);
  try {
    const p = lifecycleLogPath();
    if (!p) return;
    try {
      if (fs.existsSync(p) && fs.statSync(p).size > 256 * 1024) {
        const tail = fs.readFileSync(p, 'utf8').slice(-65536);
        fs.writeFileSync(p, tail);
      }
    } catch (e) { /* cap best-effort */ }
    fs.appendFileSync(p, line + '\n');
  } catch (e) { /* diagnostics must never break the game */ }
}
function recoveryMessage() {
  let saveLoc = '(unknown — the app could not read its profile folder)';
  try { saveLoc = app.getPath('userData'); } catch (e) { /* keep fallback */ }
  return 'Penguin Peaks could not keep its game window running.\n\n' +
    'Your saved progress is safe — recovery never deletes or resets saves.\n\n' +
    'Please try these steps, in order:\n' +
    '1. Close the game and open it again.\n' +
    '2. If it keeps failing, launch with software graphics mode:\n' +
    '   PP_SOFTWARE_RENDERING=1 Penguin Peaks\n' +
    '   (on Windows: set the environment variable PP_SOFTWARE_RENDERING=1 before launching).\n' +
    '3. If it still fails, your save is at:\n' +
    '   ' + saveLoc + '\n' +
    '   Back it up before reinstalling anything, and include the\n' +
    '   diagnostics log (lifecycle.log in the same folder) in a bug report.';
}
function showRecoveryAndQuit(title) {
  logLifecycle('recovery-shown', title);
  try { dialog.showErrorBox(title, recoveryMessage()); }
  catch (e) { console.log('[Penguin Peaks] recovery dialog failed: ' + (e && e.message)); }
  app.quit();
}
function handleRendererGone(details) {
  const reason = (details && details.reason) || 'unknown';
  const exitCode = details && details.exitCode;
  logLifecycle('render-process-gone', 'reason=' + reason + ' exitCode=' + exitCode);
  /* A clean exit is the window closing normally — not a crash. */
  if (reason === 'clean-exit') return;
  if (!mainWindow || mainWindow.isDestroyed()) return;
  rendererCrashCount += 1;
  if (rendererCrashCount <= MAX_RENDERER_RELOADS) {
    logLifecycle('renderer-reload', 'attempt ' + rendererCrashCount + ' of ' + MAX_RENDERER_RELOADS);
    try { mainWindow.webContents.reload(); } catch (e) {
      logLifecycle('renderer-reload-failed', String(e && e.message));
      showRecoveryAndQuit('Penguin Peaks — the game window stopped');
    }
    return;
  }
  /* Crash loop: stop reloading and tell the player what to do. */
  showRecoveryAndQuit('Penguin Peaks — the game window kept stopping');
}
function handleUnresponsive() {
  logLifecycle('window-unresponsive', 'renderer stopped responding to input');
  if (!mainWindow || mainWindow.isDestroyed()) return;
  /* Async message box: it must never block the event loop the way a
     sync dialog would while the renderer is already hung. */
  dialog.showMessageBox(mainWindow, {
    type: 'warning',
    title: 'Penguin Peaks — not responding',
    message: 'The game window has stopped responding.',
    detail: 'Your saved progress is safe — nothing will be deleted. Reloading restarts the window from your last save.',
    buttons: ['Reload window', 'Wait a little longer'],
    defaultId: 0, cancelId: 1,
  }).then((res) => {
    if (res && res.response === 0 && mainWindow && !mainWindow.isDestroyed()) {
      logLifecycle('unresponsive-reload', 'player chose to reload');
      try { mainWindow.webContents.reload(); } catch (e) {
        logLifecycle('unresponsive-reload-failed', String(e && e.message));
      }
    } else {
      logLifecycle('unresponsive-wait', 'player chose to wait');
    }
  }).catch((e) => { logLifecycle('unresponsive-dialog-failed', String(e && e.message)); });
}

function logGpuDiagnostics() {
  if (typeof app.getGPUInfo !== 'function') {
    console.log('[Penguin Peaks] GPU diagnostics unavailable (no app.getGPUInfo)');
    return;
  }
  app.getGPUInfo('complete').then((info) => {
    const aux = (info && info.auxAttributes) || {};
    const status = typeof app.getGPUFeatureStatus === 'function' ? app.getGPUFeatureStatus() : {};
    console.log('[Penguin Peaks] GPU diagnostics: softwareRendering=' + SOFTWARE_RENDERING +
      ' glVersion=' + (aux.glVersion || 'unknown') +
      ' glRenderer=' + (aux.glRenderer || 'unknown') +
      ' webgl=' + (status.webgl || 'unknown') +
      ' webgl2=' + (status.webgl2 || 'unknown'));
  }).catch((err) => {
    console.log('[Penguin Peaks] GPU diagnostics failed: ' + (err && err.message));
  });
}

/* PP-35: the test-driver window size is validated — a garbage
   PP_WIDTH / PP_HEIGHT (non-numeric, non-positive, absurd) used to
   reach new BrowserWindow() as NaN and could crash window creation.
   Now it falls back to the 1280x720 default and clamps to 320..7680.
   Parsed once at module load; the env cannot change before createWindow. */
function parseWindowSize(value, fallback) {
  const n = parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(320, Math.min(7680, n));
}
const WINDOW_WIDTH = parseWindowSize(process.env.PP_WIDTH, 1280);
const WINDOW_HEIGHT = parseWindowSize(process.env.PP_HEIGHT, 720);

function createWindow() {
  // Window size overridable via env for testing (defaults to 1280x720).
  const width = WINDOW_WIDTH;
  const height = WINDOW_HEIGHT;
  // M2: explicit local save location, logged at startup so a player or
  // tester can find (or back up) the profile. The game itself shows the
  // same location in its Settings panel.
  console.log('[Penguin Peaks] save location (userData): ' + app.getPath('userData'));

  mainWindow = new BrowserWindow({
    width,
    height,
    title: 'Penguin Peaks',
    backgroundColor: '#2e1a52',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      devTools: false
    }
  });

  // No application menu at all — this is a game, not a document editor.
  Menu.setApplicationMenu(null);

  // PP-26/SEC-03: the game is local-only — never open a new window or
  // navigate away from the bundled page (a link or injected markup
  // must not reach the network or a file:// target).
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (e) => { e.preventDefault(); });
  // PP-26/SEC-04 + SEC-07: the game needs no device permissions at all.
  mainWindow.webContents.session.setPermissionRequestHandler((webContents, permission, callback) => callback(false));

  mainWindow.loadFile(path.join(__dirname, 'app', 'index.html'));

  /* WS-NEW6 (PP-151): lifecycle handlers — see the block above
     mainWindow for the rules (reload cap, no save deletion, logged). */
  /* WS-FIX9 (PP-162, REAUDIT-A F-04): the renderer cannot write
     lifecycle.log itself (sandboxed, no Node fs, no IPC channel —
     adding a preload/IPC surface for one diagnostic line would
     widen the PP-135 security surface and need a new file in the
     6-file asar allowlist). Instead the renderer emits a distinctive
     console error on a failed settings flush, and this listener
     forwards exactly that marker into lifecycle.log. Only the marker
     is forwarded — ordinary renderer console output stays out of the
     diagnostics log. */
  mainWindow.webContents.on('console-message', (event, level, message) => {
    if (typeof message === 'string' && message.indexOf('[Penguin Peaks] settings-flush-failed') !== -1) {
      logLifecycle('settings-flush-failed', 'settings write failed on flush (pending setting lost; saveError set in renderer)');
    }
  });
  mainWindow.webContents.on('render-process-gone', (event, details) => handleRendererGone(details));
  mainWindow.webContents.on('unresponsive', () => handleUnresponsive());
  mainWindow.webContents.on('responsive', () => logLifecycle('window-responsive', 'renderer responding again'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  logGpuDiagnostics();
  try {
    createWindow();
  } catch (e) {
    /* WS-NEW6 (PP-151): window creation itself failed (e.g. GPU
       initialization failure) — log it, show the recovery
       instructions and quit, instead of an unhandled rejection. */
    logLifecycle('window-create-failed', String(e && (e.stack || e.message || e)));
    showRecoveryAndQuit('Penguin Peaks — the game window could not open');
  }
}).catch((e) => {
  /* WS-NEW6 (PP-151): startup rejection (app.whenReady() never
     resolved) — same treatment: log, instruct, quit. */
  logLifecycle('startup-failed', String(e && (e.stack || e.message || e)));
  showRecoveryAndQuit('Penguin Peaks — the game could not start');
});

app.on('window-all-closed', () => {
  // Quit on every platform when the game window closes (incl. Windows).
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
