'use strict';
/* WS-FIX9 (PP-157, REAUDIT-B F-08) — one random free CDP port per
 * launcher invocation.
 *
 * The packaged-launch probe (scripts/verify-package-launch.cjs) and
 * the live Electron check (tests/live-electron-check.cjs) used to
 * default to FIXED CDP ports (9345 and 9224). Two concurrent suites
 * therefore shared one DevTools endpoint: the second run's
 * /json/list fetch returned the FIRST run's page target, and each
 * runner drove the other runner's app — both re-audits failed pp134
 * spuriously (139/140) while standalone re-runs passed. A fixed port
 * also collides with any leftover Electron from an earlier run.
 *
 * pickFreePort() binds port 0 on 127.0.0.1 and returns the port the
 * OS assigned, so every invocation gets its own port. The bind-then-
 * close window is milliseconds; both callers additionally retry a
 * launch once on a fresh port if the DevTools endpoint never opens
 * (the signature of a stolen port), so a residual collision degrades
 * to one retry, never to cross-driving. Callers that accept an
 * explicit port (verify-package-launch.cjs argv[3],
 * verify-package.cjs [port], PP_CDP_PORT) keep honouring it — the
 * random pick is only the default.
 */
const net = require('net');

function pickFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
  });
}

module.exports = { pickFreePort };
