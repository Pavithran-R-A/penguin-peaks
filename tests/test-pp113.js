'use strict';
/* PP-113 (WS-AUDIT2, Low — narrowed) — Audio lifecycle: the wind
 * ambience loop ignores pause and focus loss.
 * What was checked and DISPROVEN (controls below, all passing):
 *  - mute and live volume DO control the wind (PP-18's
 *    effectiveWindGain; muted -> 0, musicVol 0.5 -> 0.025);
 *  - the music DOES stop on pause (musicTick is gated on playing,
 *    musicStep freezes — M2e covers this);
 *  - repeated restarts do NOT leak audio resources: exactly one
 *    AudioContext and one wind source exist after 5 restarts, and
 *    every tone() oscillator is stopped (o.stop(t+dur+0.05));
 *    there is no unbounded growth of *unstopped* audio resources.
 *    (tone() never calls disconnect() on its gain nodes — 0
 *    disconnects over 10 s of play — but ended WebAudio nodes are
 *    GC-eligible once stopped, so no leak is demonstrable from the
 *    harness; a real-browser leak claim would need a live probe.)
 * What is CONFIRMED (failing check below): the wind loop is the one
 * playing sound that obeys no lifecycle state. Pausing (or losing
 * focus, which pauses) freezes the music but leaves the wind loop
 * playing at full gain — and the AudioContext is never suspended on
 * focus loss (0 suspend calls). The fix direction's rule is "all
 * playing sounds obey mute/volume/pause/suspension"; the wind obeys
 * only the first two.
 * Run: node tests/test-pp113.js — EXPECTED: PASS on fixed source (WS-FIX2).
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function makeFakeAC(stats) {
  return class FakeAC {
    constructor() {
      stats.contexts++;
      this.sampleRate = 44100; this.currentTime = 0; this.state = 'running'; this.destination = {};
    }
    createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
    createBufferSource() {
      stats.sources++;
      return { buffer: null, loop: false, connect() {}, start() { stats.startedSources++; } };
    }
    createBiquadFilter() { return { type: '', frequency: { value: 0 }, connect() {} }; }
    createGain() {
      stats.gains++;
      const g = { gain: { value: 0, setValueAtTime(v) { this.value = v; },
          exponentialRampToValueAtTime(v) { this.value = v; } },
        connect() {}, disconnect() { stats.disconnects++; } };
      stats.gainRefs.push(g);
      return g;
    }
    createOscillator() {
      stats.oscs++;
      return { type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {}, start() {}, stop() { stats.stopped++; } };
    }
    resume() { stats.resumes++; return Promise.resolve(); }
    suspend() { stats.suspends++; this.state = 'suspended'; return Promise.resolve(); }
  };
}
function freshStats() {
  return { contexts: 0, sources: 0, startedSources: 0, gains: 0, oscs: 0,
    stopped: 0, disconnects: 0, resumes: 0, suspends: 0, gainRefs: [] };
}

console.log('PP-113 — audio lifecycle');

check('the wind ambience obeys pause (music stops on pause; the wind must too)', () => {
  const stats = freshStats();
  const h = loadGame({ audioContext: makeFakeAC(stats) });
  const g = h.game;
  g.startGame();
  g.musicTick(); // forces audio() -> AC creation + startWind
  assert.ok(g.windGainValue > 0, 'setup failed: wind loop never started (gain=' + g.windGainValue + ')');
  const stepBefore = g.G.musicStep;
  h.keyDown('KeyP');
  assert.equal(g.G.state, 'paused', 'setup failed: P did not pause');
  h.runSeconds(2, 60);
  assert.equal(g.G.musicStep, stepBefore, 'setup failed: music advanced while paused');
  assert.equal(g.windGainValue, 0,
    'wind keeps playing at full gain while paused (windGain=' + g.windGainValue + ') although the music is frozen');
  h.keyUp('KeyP');
});

check('focus loss suspends the audio graph (a backgrounded game must not keep playing ambience)', () => {
  const stats = freshStats();
  const h = loadGame({ audioContext: makeFakeAC(stats) });
  const g = h.game;
  g.startGame();
  g.musicTick();
  assert.ok(g.windGainValue > 0, 'setup failed: wind loop never started');
  h.dispatchWindow('blur', {}); // focus loss: game pauses
  assert.equal(g.G.state, 'paused', 'setup failed: blur did not pause');
  assert.ok(stats.suspends > 0 || g.windGainValue === 0,
    'focus loss neither suspended the AudioContext (suspends=' + stats.suspends + ') nor silenced the wind (gain=' + g.windGainValue + ')');
});

check('CONTROL: mute and live volume control the wind (PP-18)', () => {
  const stats = freshStats();
  const h = loadGame({ audioContext: makeFakeAC(stats) });
  const g = h.game;
  g.startGame();
  g.musicTick();
  g.settings.muted = true; g.applySettings();
  assert.equal(g.windGainValue, 0, 'wind did not silence on mute (gain=' + g.windGainValue + ')');
  g.settings.muted = false; g.settings.musicVol = 0.5; g.applySettings();
  assert.ok(Math.abs(g.windGainValue - 0.025) < 1e-9, 'wind did not follow live musicVol (gain=' + g.windGainValue + ', expected 0.025)');
});

check('CONTROL: repeated restarts create no new AudioContext and no new wind source', () => {
  const stats = freshStats();
  const h = loadGame({ audioContext: makeFakeAC(stats) });
  const g = h.game;
  g.startGame();
  g.musicTick();
  for (let i = 0; i < 5; i++) { g.resetGame(true); g.startGame(); g.musicTick(); }
  assert.equal(stats.contexts, 1, 'restarts created ' + stats.contexts + ' AudioContexts');
  assert.equal(stats.startedSources, 1, 'restarts started ' + stats.startedSources + ' wind sources');
});

check('CONTROL: every tone oscillator is stopped (no unbounded unstopped resources)', () => {
  const stats = freshStats();
  const h = loadGame({ audioContext: makeFakeAC(stats) });
  const g = h.game;
  g.startGame();
  g.musicTick();
  const oscsBefore = stats.oscs;
  const stoppedBefore = stats.stopped;
  h.runSeconds(10, 60);
  const created = stats.oscs - oscsBefore;
  const stopped = stats.stopped - stoppedBefore;
  assert.ok(created > 0, 'setup failed: no tones were created in 10 s of play');
  assert.ok(stopped >= created, 'only ' + stopped + ' of ' + created + ' tone oscillators were stopped');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
