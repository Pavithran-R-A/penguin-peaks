'use strict';
/**
 * Penguin Peaks — save storage (Phase C prototype).
 *
 * Extracted from the save handling that today lives inline in
 * app/index.html (lines ~749-834): localStorage key
 * 'penguinPeaksSaveV1', schemaVersion 2, bestZone[3], lifetimeFish,
 * wins, bestTime, ach{}, settings, unlockedWorld.
 *
 * This module owns persistence and NOTHING else: it knows no DOM, no
 * THREE, no game state. The storage backend is injected (localStorage
 * in the game, an in-memory fake in tests), so migration, corruption
 * recovery and quota failure are all unit-testable.
 *
 * Schema v3 (this prototype) extends v2 without breaking it:
 *  - v2 fields are preserved verbatim (bestZone, lifetimeFish, wins,
 *    bestTime, ach, settings, unlockedWorld, worldBest) so a v3 build can
 *    still read a v2 save and a downgrade does not destroy progress.
 *    worldBest (PP-11 per-world challenge records) was missing from the
 *    first prototype draft and is preserved since M4 Step 3.
 *  - Settings bindings are sanitized on load against the PP-25 key-code
 *    allowlist (a hostile saved binding is dropped, the action keeps its
 *    default); the default bindings include the game's pause binding.
 *  - New: per-level records keyed by level id — { bestFish, bestTime,
 *    medal: 'none'|'bronze'|'silver'|'gold', secretsFound: [ids],
 *    completed: bool } — replacing the 3-slot bestZone array as the
 *    source of truth once all 8 worlds exist (bestZone caps at 3
 *    worlds and cannot represent 24 levels).
 *  - New: cosmetics { owned: [], equipped: { scarf, hat, trail } }.
 *  - New: speedrun records carry a `valid` flag; runs interrupted by a
 *    stall, pause-abuse or practice mode are stored as practice and
 *    never overwrite a valid best (PP-11, PP-13).
 *
 * Safety rules (PP-23):
 *  - A save whose schemaVersion is NEWER than ours is NEVER overwritten
 *    or migrated down; load() reports 'future' and the game must offer
 *    "keep playing on the newer version" / "start fresh (explicit)".
 *  - A corrupt primary is recovered from the backup slot when the backup
 *    parses; only when both are corrupt do we start fresh — and we keep
 *    the corrupt bytes under the '.corrupt' key for diagnosis instead of
 *    silently deleting the player's data.
 *  - Every value is validated and clamped on load (hand-edited saves
 *    cannot report impossible progress, PP-25-adjacent hardening).
 *  - Writes are best-effort: a denied/quota-full write sets saveError
 *    and keeps the in-memory data, never throws into the game loop.
 */

var SCHEMA_VERSION = 3;
var SAVE_KEY = 'penguinPeaksSaveV1';
var BACKUP_KEY = SAVE_KEY + '.bak';
var CORRUPT_KEY = SAVE_KEY + '.corrupt';
var MAX_LEVELS = 8 * 4; // 8 worlds x up to 4 levels; generous upper bound
var COSMETIC_SLOTS = ['scarf', 'hat', 'trail'];

function clampInt(v, lo, hi, fallback) {
  v = Math.floor(Number(v));
  if (!isFinite(v)) return fallback;
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

function defaultSettings() {
  return {
    quality: 'high', renderScale: 1, musicVol: 0.8, sfxVol: 0.8, muted: false,
    reduceShake: false, reduceFlash: false,
    bindings: {
      forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'],
      left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
      jump: ['Space'], dash: ['ShiftLeft', 'ShiftRight', 'KeyK'], slide: ['KeyX'],
      // M4 Step 3: the pause binding is part of the game's saved table
      // (the prototype omitted it — the game would have lost Pause on
      // defaults). InputState ignores it (not a gameplay action).
      pause: ['KeyP', 'Escape']
    }
  };
}

/* PP-25/SEC-01: allowlist of real KeyboardEvent.code values — the single
 * copy, owned here. A saved binding must be one of these; anything else
 * (markup, script, junk) is dropped by sanitize() on load and rejected
 * by the game's setBinding() at rebind time. Built from the UI Events
 * code tables; length capped (real codes are <= 15 chars). */
var VALID_KEY_CODE_RE = /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|F([1-9]|1[0-9]|2[0-4])|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Space|ShiftLeft|ShiftRight|ControlLeft|ControlRight|AltLeft|AltRight|MetaLeft|MetaRight|Escape|Enter|Tab|Backspace|Delete|Insert|Home|End|PageUp|PageDown|CapsLock|NumLock|ScrollLock|Pause|PrintScreen|ContextMenu|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Backquote|Backslash|Comma|Period|Slash|IntlBackslash|IntlRo|IntlYen|NumpadAdd|NumpadSubtract|NumpadMultiply|NumpadDivide|NumpadDecimal|NumpadEnter|NumpadEqual|AudioVolumeUp|AudioVolumeDown|AudioVolumeMute|MediaPlayPause|MediaStop|MediaTrackNext|MediaTrackPrevious|BrowserBack|BrowserForward|BrowserRefresh|BrowserHome|LaunchApplication1|LaunchApplication2)$/;
function isValidKeyCode(code) {
  return typeof code === 'string' && code.length <= 15 && VALID_KEY_CODE_RE.test(code);
}
/* PP-25: keep at most 4 allowlisted codes per action; an action left
 * with nothing keeps its default binding instead of going unbound. */
function sanitizeBindings(list, fallback) {
  if (!Array.isArray(list)) return fallback.slice();
  var out = [];
  for (var i = 0; i < list.length && out.length < 4; i++) if (isValidKeyCode(list[i])) out.push(list[i]);
  return out.length ? out : fallback.slice();
}

function defaultSave() {
  return {
    schemaVersion: SCHEMA_VERSION,
    bestZone: [0, 0, 0],          // v2 compat: best fish per world 1-3
    lifetimeFish: 0, wins: 0, bestTime: 0,
    ach: {}, settings: defaultSettings(), unlockedWorld: 1,
    // M4 Step 3: per-world challenge records (PP-11) are a v2 field and
    // must survive the v3 migration — the prototype dropped them.
    worldBest: { 1: null, 2: null, 3: null },
    levels: {},                    // v3: levelId -> record (see below)
    cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {}                   // v3: levelId -> { time, valid, fish }
  };
}

function defaultLevelRecord() {
  return { bestFish: 0, bestTime: 0, medal: 'none', secretsFound: [], completed: false };
}

/** Validate + clamp a parsed save object in place. Returns list of fixes applied. */
function sanitize(data) {
  var fixes = [];
  if (!Array.isArray(data.bestZone)) { data.bestZone = [0, 0, 0]; fixes.push('bestZone reset'); }
  for (var i = 0; i < 3; i++) {
    var before = data.bestZone[i];
    data.bestZone[i] = clampInt(data.bestZone[i], 0, 8, 0);
    if (data.bestZone[i] !== before) fixes.push('bestZone[' + i + '] clamped');
  }
  data.lifetimeFish = clampInt(data.lifetimeFish, 0, 1e9, 0);
  data.wins = clampInt(data.wins, 0, 1e9, 0);
  data.bestTime = (typeof data.bestTime === 'number' && isFinite(data.bestTime) && data.bestTime >= 0)
    ? data.bestTime : 0;
  if (!data.ach || typeof data.ach !== 'object' || Array.isArray(data.ach)) { data.ach = {}; fixes.push('ach reset'); }
  else Object.keys(data.ach).forEach(function (k) { if (data.ach[k] !== true) delete data.ach[k]; });
  data.unlockedWorld = clampInt(data.unlockedWorld, 1, 8, 1);
  // PP-11: per-world challenge records — null or {time >= 0, fish 0..8};
  // anything else is ignored (reset to null) rather than trusted.
  if (!data.worldBest || typeof data.worldBest !== 'object' || Array.isArray(data.worldBest)) {
    data.worldBest = { 1: null, 2: null, 3: null };
  } else {
    for (var w = 1; w <= 3; w++) {
      var wb = data.worldBest[w];
      if (wb && typeof wb === 'object' && typeof wb.time === 'number' && isFinite(wb.time) && wb.time >= 0 &&
          typeof wb.fish === 'number' && isFinite(wb.fish)) {
        data.worldBest[w] = { time: wb.time, fish: Math.max(0, Math.min(8, Math.floor(wb.fish))) };
      } else if (wb !== null && wb !== undefined) {
        data.worldBest[w] = null; fixes.push('worldBest[' + w + '] reset');
      }
    }
  }
  if (!data.settings || typeof data.settings !== 'object') {
    data.settings = defaultSettings(); fixes.push('settings reset');
  } else {
    var def = defaultSettings();
    if (['high', 'medium', 'low'].indexOf(data.settings.quality) < 0) data.settings.quality = def.quality;
    data.settings.renderScale = clampInt((data.settings.renderScale || 1) * 100, 50, 100, 100) / 100;
    data.settings.musicVol = Math.max(0, Math.min(1, Number(data.settings.musicVol) || 0));
    data.settings.sfxVol = Math.max(0, Math.min(1, Number(data.settings.sfxVol) || 0));
    if (typeof data.settings.muted !== 'boolean') data.settings.muted = false;
    if (typeof data.settings.reduceShake !== 'boolean') data.settings.reduceShake = false;
    if (typeof data.settings.reduceFlash !== 'boolean') data.settings.reduceFlash = false;
    // PP-25: a hostile or junk saved binding is dropped on load; an
    // action left with nothing keeps its default binding.
    if (!data.settings.bindings || typeof data.settings.bindings !== 'object') {
      data.settings.bindings = JSON.parse(JSON.stringify(def.bindings));
    } else {
      Object.keys(def.bindings).forEach(function (a) {
        data.settings.bindings[a] = sanitizeBindings(data.settings.bindings[a], def.bindings[a]);
      });
    }
  }
  if (!data.levels || typeof data.levels !== 'object' || Array.isArray(data.levels)) data.levels = {};
  Object.keys(data.levels).slice(0, MAX_LEVELS).forEach(function (id) {
    var r = data.levels[id] || {};
    var rec = defaultLevelRecord();
    rec.bestFish = clampInt(r.bestFish, 0, 99, 0);
    rec.bestTime = (typeof r.bestTime === 'number' && isFinite(r.bestTime) && r.bestTime >= 0) ? r.bestTime : 0;
    rec.medal = ['none', 'bronze', 'silver', 'gold'].indexOf(r.medal) >= 0 ? r.medal : 'none';
    rec.secretsFound = Array.isArray(r.secretsFound) ? r.secretsFound.filter(function (s) { return typeof s === 'string'; }) : [];
    rec.completed = r.completed === true;
    data.levels[id] = rec;
  });
  if (!data.cosmetics || typeof data.cosmetics !== 'object') {
    data.cosmetics = defaultSave().cosmetics;
  } else {
    if (!Array.isArray(data.cosmetics.owned)) data.cosmetics.owned = ['scarf-red'];
    if (!data.cosmetics.equipped || typeof data.cosmetics.equipped !== 'object') {
      data.cosmetics.equipped = { scarf: 'scarf-red', hat: null, trail: null };
    }
  }
  if (!data.bestRuns || typeof data.bestRuns !== 'object' || Array.isArray(data.bestRuns)) data.bestRuns = {};
  Object.keys(data.bestRuns).forEach(function (id) {
    var run = data.bestRuns[id];
    if (!run || typeof run.time !== 'number' || !isFinite(run.time) || run.time <= 0) delete data.bestRuns[id];
    else run.valid = run.valid === true; // invalid/ambiguous runs never count as records
  });
  return fixes;
}

/** Migrate a v1/v2 parsed save to v3. Returns the migrated object. */
function migrate(parsed) {
  var data = defaultSave();
  if (Array.isArray(parsed.bestZone)) {
    for (var i = 0; i < 3; i++) data.bestZone[i] = clampInt(parsed.bestZone[i], 0, 8, 0);
  }
  data.lifetimeFish = clampInt(parsed.lifetimeFish, 0, 1e9, 0);
  data.wins = clampInt(parsed.wins, 0, 1e9, 0);
  data.bestTime = (typeof parsed.bestTime === 'number' && isFinite(parsed.bestTime) && parsed.bestTime >= 0)
    ? parsed.bestTime : 0;
  if (parsed.ach && typeof parsed.ach === 'object') {
    Object.keys(parsed.ach).forEach(function (k) { if (parsed.ach[k] === true) data.ach[k] = true; });
  }
  // PP-11: per-world challenge records are a v2 field — carry them over
  // (a null or malformed entry is left null; sanitize() re-checks).
  if (parsed.worldBest && typeof parsed.worldBest === 'object') {
    for (var w = 1; w <= 3; w++) {
      var wb = parsed.worldBest[w];
      if (wb && typeof wb === 'object' && typeof wb.time === 'number' && isFinite(wb.time) && wb.time >= 0 &&
          typeof wb.fish === 'number' && isFinite(wb.fish)) {
        data.worldBest[w] = { time: wb.time, fish: Math.max(0, Math.min(8, Math.floor(wb.fish))) };
      }
    }
  }
  if (parsed.unlockedWorld) data.unlockedWorld = clampInt(parsed.unlockedWorld, 1, 8, 1);
  if (parsed.settings && typeof parsed.settings === 'object') {
    // Merge saved settings over defaults (v2 behaviour, preserved).
    var merged = defaultSettings();
    Object.keys(merged).forEach(function (k) {
      if (parsed.settings[k] !== undefined) merged[k] = parsed.settings[k];
    });
    data.settings = merged;
  }
  // Seed v3 per-level records from the v2 per-world bests, so existing
  // players keep their progress: world N's best maps to its final level.
  // WS-M4QUAL (PP-44): Worlds 1-3 ship ONE level each (worldN-level1);
  // the old map seeded records under worldN-level3, ids that do not
  // exist — orphaned records nothing ever reads. Seed the real ids.
  var worldFinalLevel = { 1: 'world1-level1', 2: 'world2-level1', 3: 'world3-level1' };
  [0, 1, 2].forEach(function (zi) {
    var best = data.bestZone[zi];
    if (best > 0) {
      var rec = defaultLevelRecord();
      rec.bestFish = best; rec.completed = best >= 1;
      data.levels[worldFinalLevel[zi + 1]] = rec;
    }
  });
  sanitize(data);
  data.schemaVersion = SCHEMA_VERSION;
  return data;
}

function SaveStore(storage) {
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
    throw new Error('SaveStore needs a storage with getItem/setItem (localStorage-compatible)');
  }
  this.storage = storage;
  this.saveError = false;
}

/**
 * Load the save. Returns { status, data, fixes } where status is:
 *  'ok' | 'fresh' (no save yet) | 'migrated' (v1/v2 upgraded to v3) |
 *  'recovered' (primary corrupt, backup restored) |
 *  'future' (newer schema — data is null, caller must NOT overwrite) |
 *  'corrupt' (both slots unreadable — data is a fresh default, the bad
 *  bytes were preserved under SAVE_KEY + '.corrupt' for diagnosis).
 */
SaveStore.prototype.load = function () {
  var raw = null;
  try { raw = this.storage.getItem(SAVE_KEY); } catch (e) { this.saveError = true; }
  if (raw === null || raw === undefined) return { status: 'fresh', data: defaultSave(), fixes: [] };
  var parsed;
  try { parsed = JSON.parse(raw); }
  catch (e) { return this._recover(raw); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return this._recover(raw);
  // M4 Step 3: a missing or NON-NUMERIC schemaVersion is a malformed v1
  // save, not a future one — the game has always normalized those (m2g
  // behaviour); only a NUMERIC version newer than ours is future.
  var version = parsed.schemaVersion;
  if (typeof version !== 'number' || !isFinite(version)) version = 1;
  if (version > SCHEMA_VERSION) {
    return { status: 'future', data: null, fixes: [], futureVersion: parsed.schemaVersion };
  }
  if (version < SCHEMA_VERSION) {
    var migrated = migrate(parsed);
    return { status: 'migrated', data: migrated, fixes: ['migrated v' + version + ' -> v' + SCHEMA_VERSION] };
  }
  var fixes = sanitize(parsed);
  parsed.schemaVersion = SCHEMA_VERSION;
  return { status: 'ok', data: parsed, fixes: fixes };
};

SaveStore.prototype._recover = function (badRaw) {
  var backup = null;
  try { backup = this.storage.getItem(BACKUP_KEY); } catch (e) { /* fall through */ }
  if (backup) {
    try {
      var parsed = JSON.parse(backup);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        // Same version rule as load(): malformed normalizes to v1, only
        // a NUMERIC newer version is future — and a future backup is
        // never restored (the old game refused it too).
        var version = parsed.schemaVersion;
        if (typeof version !== 'number' || !isFinite(version)) version = 1;
        if (version <= SCHEMA_VERSION) {
          var data = version < SCHEMA_VERSION ? migrate(parsed) : parsed;
          if (version === SCHEMA_VERSION) sanitize(data);
          return { status: 'recovered', data: data, fixes: ['primary corrupt, restored backup'] };
        }
      }
    } catch (e) { /* backup also corrupt */ }
  }
  try { this.storage.setItem(CORRUPT_KEY, String(badRaw).slice(0, 100000)); } catch (e) { /* ignore */ }
  return { status: 'corrupt', data: defaultSave(), fixes: ['primary + backup unreadable, started fresh'] };
};

/**
 * Persist `data` (validated first). Writes the previous good primary to
 * the backup slot before overwriting, so an interrupted write is
 * recoverable. Returns true on success; on storage failure returns
 * false, sets saveError, and never throws into the caller.
 */
SaveStore.prototype.save = function (data) {
  try {
    var copy = JSON.parse(JSON.stringify(data));
    copy.schemaVersion = SCHEMA_VERSION;
    sanitize(copy);
    var previous = null;
    try { previous = this.storage.getItem(SAVE_KEY); } catch (e) { /* no previous */ }
    var text = JSON.stringify(copy);
    if (previous) {
      /* PP-23: only back up a previous primary that actually parses, so
         a corrupt primary never clobbers the good backup (the game
         parse-checked here before the migration; the module must too —
         after a recovery the primary is corrupt and the backup is the
         only good copy). */
      try {
        var prevParsed = JSON.parse(previous);
        if (prevParsed && typeof prevParsed === 'object') {
          try { this.storage.setItem(BACKUP_KEY, previous); } catch (e) { /* backup best-effort */ }
        }
      } catch (e) { /* corrupt previous: leave the backup alone */ }
    }
    this.storage.setItem(SAVE_KEY, text);
    this.saveError = false;
    return true;
  } catch (e) {
    this.saveError = true;
    return false;
  }
};

/** Record a finished level run. Practice/invalid runs never overwrite a valid best. */
SaveStore.prototype.recordLevelRun = function (data, levelId, run) {
  // run: { fish, time, medal, secretsFound, completed, valid }
  if (!data.levels[levelId]) data.levels[levelId] = defaultLevelRecord();
  var rec = data.levels[levelId];
  if (run.fish > rec.bestFish) rec.bestFish = run.fish;
  if (run.completed) rec.completed = true;
  var rank = { none: 0, bronze: 1, silver: 2, gold: 3 };
  if ((rank[run.medal] || 0) > (rank[rec.medal] || 0)) rec.medal = run.medal;
  (run.secretsFound || []).forEach(function (s) {
    if (rec.secretsFound.indexOf(s) < 0) rec.secretsFound.push(s);
  });
  if (run.valid && run.time > 0 && (rec.bestTime === 0 || run.time < rec.bestTime)) {
    rec.bestTime = run.time;
    data.bestRuns[levelId] = { time: run.time, valid: true, fish: run.fish };
  }
  return rec;
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SaveStore: SaveStore, SCHEMA_VERSION: SCHEMA_VERSION, SAVE_KEY: SAVE_KEY,
    BACKUP_KEY: BACKUP_KEY, CORRUPT_KEY: CORRUPT_KEY,
    defaultSave: defaultSave, defaultSettings: defaultSettings,
    defaultLevelRecord: defaultLevelRecord, migrate: migrate, sanitize: sanitize,
    isValidKeyCode: isValidKeyCode, sanitizeBindings: sanitizeBindings
  };
}
