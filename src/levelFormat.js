'use strict';
/**
 * Penguin Peaks — data-driven level format (Phase C prototype).
 *
 * Pure logic, no THREE / DOM / Electron dependency, so it runs unchanged in
 * Node (tests, tooling, level validation in CI) and in the browser (level
 * loading in the game). This file is the canonical definition of the level
 * format; ARCHITECTURE.md §5 is the human-readable spec and must stay in
 * sync with the constants and checks here.
 *
 * A level is a plain JSON object:
 *
 *   {
 *     "formatVersion": 1,
 *     "id": "world4-level1",          // kebab-case, unique per level
 *     "world": 4,                     // 1..8
 *     "name": "Crystal Entry",
 *     "theme": { "sky": 167370... }, // optional, defaults in normalizeLevel
 *     "spawn": { "x": 0, "y": 0, "z": 2 },
 *     "fishRequired": 6,              // <= fish.length, default fish.length
 *     "par": { "goldTime": 90, "silverTime": 150 },
 *     "mechanics": ["doubleJump"],    // mechanics this level teaches/uses
 *     "platforms": [ { "x":0, "z":2, "w":16, "d":15, "top":0,
 *                      "move": { "axis":"x", "range":3.4, "speed":1.1 } } ],
 *     "fish":      [ { "x":0, "y":1.0, "z":-9.5 } ],
 *     "enemies":   [ { "type":"crab", "x":0, "z":-32, "top":1.2,
 *                      "range":3.2, "axis":"x", "speed":1.5 } ],
 *     "hazards":   [ { "type":"spikes", "x":1.2, "z":-24, "top":1.1 } ],
 *     "checkpoints": [ { "x":3.8, "z":-29, "top":1.2 } ],
 *     "goal":      { "x":0, "z":-120, "top":5.2 },
 *     "decor":     [ { "type":"pine", "x":6.8, "z":7.6, "top":0, "scale":1.1 } ],
 *     "secrets":   [ { "id":"w4l1-hidden-ledge", "fishIndex": 7,
 *                      "hint":"Behind the tall crystal, west of the flag island." } ]
 *   }
 *
 * Coordinate convention (matches app/index.html today): +x east, +z south
 * (the course runs toward -z), y up, `top` is the platform surface height.
 * All distances are in world units; the penguin runs at SPEED 7.2 u/s and
 * jumps with JUMP 10.5 u/s against GRAV 26 u/s^2 (see ARCHITECTURE.md §2).
 *
 * Validation policy: structural problems are ERRORS (level must not load);
 * suspicious-but-loadable content is a WARNING (level loads, CI fails on
 * warnings until a designer signs them off). Reachability (can the penguin
 * actually jump between two platforms) is NOT decided here — that belongs
 * to the deterministic simulation verifier (Phase D), which runs the real
 * physics. This loader only guarantees the data is well-formed.
 */

var FORMAT_VERSION = 1;
var MAX_WORLD = 8;
var ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
var ENEMY_TYPES = ['crab'];
var HAZARD_TYPES = ['spikes', 'wind', 'updraft', 'collapsing-ice'];
var DECOR_TYPES = ['pine', 'mound', 'snowman', 'crystal', 'lantern', 'arch', 'pillar',
  'windmill', 'shelter', 'windsock', 'flag'];
var MECHANICS = ['walk', 'jump', 'doubleJump', 'dash', 'slide', 'movingPlatform',
  'wind', 'collapsingIce', 'slippery', 'vertical', 'puzzle'];

function isNum(v) { return typeof v === 'number' && isFinite(v); }
function isVec3(o) { return !!o && isNum(o.x) && isNum(o.y) && isNum(o.z); }

function defaultTheme() {
  return {
    fog: 0xf2824f, skyTop: 0xff9e64, skyBottom: 0x51386e,
    sunColor: 0xffb066, hemiSky: 0xffd9a0, hemiGround: 0x3a5a8c,
    music: 'sunset', ambience: 'wind'
  };
}

/**
 * Validate a parsed level object.
 * Returns { ok, errors: string[], warnings: string[] }.
 * Never throws on malformed input — every defect is reported as an error.
 */
function validateLevel(data) {
  var errors = [];
  var warnings = [];
  function err(msg) { errors.push(msg); }
  function warn(msg) { warnings.push(msg); }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, errors: ['level must be a JSON object'], warnings: warnings };
  }
  if (data.formatVersion !== FORMAT_VERSION) {
    err('formatVersion must be ' + FORMAT_VERSION + ' (got ' +
      JSON.stringify(data.formatVersion) + ')');
  }
  if (typeof data.id !== 'string' || !ID_RE.test(data.id)) {
    err('id must be kebab-case (e.g. "world4-level1"), got ' + JSON.stringify(data.id));
  }
  if (!isNum(data.world) || Math.floor(data.world) !== data.world ||
      data.world < 1 || data.world > MAX_WORLD) {
    err('world must be an integer 1..' + MAX_WORLD + ', got ' + JSON.stringify(data.world));
  }
  if (typeof data.name !== 'string' || !data.name.trim()) {
    err('name must be a non-empty string');
  }
  if (!isVec3(data.spawn)) {
    err('spawn must be {x,y,z} finite numbers');
  }
  if (data.fishRequired !== undefined &&
      (!isNum(data.fishRequired) || Math.floor(data.fishRequired) !== data.fishRequired ||
       data.fishRequired < 1)) {
    err('fishRequired must be a positive integer, got ' + JSON.stringify(data.fishRequired));
  }
  if (data.par !== undefined) {
    if (!isNum(data.par.goldTime) || data.par.goldTime <= 0) err('par.goldTime must be > 0');
    if (!isNum(data.par.silverTime) || data.par.silverTime <= 0) err('par.silverTime must be > 0');
    if (isNum(data.par.goldTime) && isNum(data.par.silverTime) &&
        data.par.silverTime <= data.par.goldTime) {
      err('par.silverTime must be greater than par.goldTime');
    }
  }
  if (data.mechanics !== undefined) {
    if (!Array.isArray(data.mechanics)) err('mechanics must be an array');
    else data.mechanics.forEach(function (m) {
      if (MECHANICS.indexOf(m) < 0) err('unknown mechanic "' + m + '" (see MECHANICS)');
    });
  }

  // Platforms: the ground truth every other entity is checked against.
  if (!Array.isArray(data.platforms) || data.platforms.length === 0) {
    err('platforms must be a non-empty array');
  }
  var platforms = Array.isArray(data.platforms) ? data.platforms : [];
  platforms.forEach(function (p, i) {
    var at = 'platforms[' + i + ']';
    if (!isNum(p.x) || !isNum(p.z) || !isNum(p.top)) err(at + ': x, z, top must be finite numbers');
    if (!isNum(p.w) || p.w <= 0 || !isNum(p.d) || p.d <= 0) err(at + ': w and d must be > 0');
    if (p.w > 40 || p.d > 40) warn(at + ': unusually large platform (' + p.w + 'x' + p.d + ')');
    if (p.move !== undefined) {
      if (p.move.axis !== 'x' && p.move.axis !== 'z') err(at + '.move.axis must be "x" or "z"');
      if (!isNum(p.move.range) || p.move.range <= 0 || p.move.range > 12) {
        err(at + '.move.range must be in (0, 12]');
      }
      if (!isNum(p.move.speed) || p.move.speed <= 0 || p.move.speed > 4) {
        err(at + '.move.speed must be in (0, 4]');
      }
    }
    if (p.slippery !== undefined && typeof p.slippery !== 'boolean') {
      err(at + '.slippery must be a boolean');
    }
    /* WS-W5: a shelter platform is wind-free (Blizzard Ridge shelter
       alcoves) — the sim skips wind force while the player is grounded
       on one; the W5 validator requires every checkpoint platform to
       be shelter or outside every wind zone. */
    if (p.shelter !== undefined && typeof p.shelter !== 'boolean') {
      err(at + '.shelter must be a boolean');
    }
  });

  function checkOnPlatform(list, label, yField) {
    (Array.isArray(list) ? list : []).forEach(function (e, i) {
      var at = label + '[' + i + ']';
      if (!isNum(e.x) || !isNum(e.z)) { err(at + ': x, z must be finite numbers'); return; }
      if (yField && !isNum(e[yField])) { err(at + ': ' + yField + ' must be a finite number'); return; }
      // Warn (don't fail) when an entity floats far from any platform top:
      // the level may legitimately place a fish mid-jump arc, but a fish
      // 10 units above the nearest surface is almost certainly a typo.
      var nearest = null;
      platforms.forEach(function (p) {
        if (Math.abs(e.x - p.x) <= p.w / 2 + 1 && Math.abs(e.z - p.z) <= p.d / 2 + 1) {
          if (nearest === null || p.top > nearest) nearest = p.top;
        }
      });
      if (nearest === null) {
        warn(at + ': no platform within 1 unit — check it is reachable');
      } else if (yField && e[yField] - nearest > 6) {
        warn(at + ': ' + e[yField] + ' is ' + (e[yField] - nearest).toFixed(1) +
          ' above the nearest platform top (' + nearest + ') — likely unreachable');
      }
    });
  }

  if (!Array.isArray(data.fish)) err('fish must be an array');
  else {
    if (data.fish.length === 0) warn('fish is empty — a level with nothing to collect');
    checkOnPlatform(data.fish, 'fish', 'y');
    data.fish.forEach(function (f, i) {
      if (!isNum(f.y) || f.y < -5) err('fish[' + i + '].y must be a finite number >= -5');
    });
  }
  if (data.fishRequired !== undefined && Array.isArray(data.fish) &&
      data.fishRequired > data.fish.length) {
    err('fishRequired (' + data.fishRequired + ') exceeds fish placed (' + data.fish.length + ')');
  }

  if (data.enemies !== undefined) {
    if (!Array.isArray(data.enemies)) err('enemies must be an array');
    else data.enemies.forEach(function (e, i) {
      var at = 'enemies[' + i + ']';
      if (ENEMY_TYPES.indexOf(e.type) < 0) err(at + ': unknown enemy type ' + JSON.stringify(e.type));
      if (!isNum(e.x) || !isNum(e.z) || !isNum(e.top)) err(at + ': x, z, top must be finite numbers');
      if (!isNum(e.range) || e.range <= 0) err(at + ': range must be > 0');
      if (e.axis !== 'x' && e.axis !== 'z') err(at + ': axis must be "x" or "z"');
      if (!isNum(e.speed) || e.speed <= 0 || e.speed > 4) err(at + ': speed must be in (0, 4]');
    });
  }
  if (data.hazards !== undefined) {
    if (!Array.isArray(data.hazards)) err('hazards must be an array');
    else data.hazards.forEach(function (h, i) {
      var at = 'hazards[' + i + ']';
      if (HAZARD_TYPES.indexOf(h.type) < 0) err(at + ': unknown hazard type ' + JSON.stringify(h.type));
      if (!isNum(h.x) || !isNum(h.z)) err(at + ': x, z must be finite numbers');
      /* WS-W5: wind / updraft zones (Blizzard Ridge). A zone is a rect
         (x, z, w, d) with a vertical band [top - 1.5, top + 6]; the gust
         cycle is period seconds long with the gust on for duration
         (lull = period - duration, >= 2.5 s by the W5 validator).
         direction is degrees in the horizontal plane (0 = +x east,
         90 = -z north, 180 = -x, 270 = +z south); an updraft has no
         direction — its strength is vertical lift. strength is an
         acceleration in u/s^2 (horizontal push or vertical lift). */
      if (h.type === 'wind' || h.type === 'updraft') {
        if (!isNum(h.w) || h.w <= 0 || !isNum(h.d) || h.d <= 0) {
          err(at + ': wind/updraft hazards need w and d (zone size, > 0)');
        }
        if (!isNum(h.top)) err(at + ': wind/updraft hazards need top (finite number)');
        if (!isNum(h.strength) || h.strength <= 0 || h.strength > 40) {
          err(at + ': strength must be in (0, 40]');
        }
        if (!isNum(h.period) || h.period <= 0 || h.period > 30) {
          err(at + ': period must be in (0, 30]');
        }
        if (!isNum(h.duration) || h.duration <= 0 ||
            (isNum(h.period) && h.duration >= h.period)) {
          err(at + ': duration must be in (0, period)');
        }
        if (h.phase !== undefined &&
            (!isNum(h.phase) || h.phase < 0 || (isNum(h.period) && h.phase >= h.period))) {
          err(at + ': phase must be in [0, period)');
        }
        if (h.type === 'wind' && !isNum(h.direction)) {
          err(at + ': wind hazards need direction (degrees, 0=+x, 90=-z)');
        }
      }
    });
  }
  if (!Array.isArray(data.checkpoints)) err('checkpoints must be an array');
  else checkOnPlatform(data.checkpoints, 'checkpoints', 'top');
  if (!data.goal || !isNum(data.goal.x) || !isNum(data.goal.z) || !isNum(data.goal.top)) {
    err('goal must be {x,z,top} finite numbers');
  } else {
    // The goal must sit on (or just above) a platform, like a checkpoint.
    var onPlat = platforms.some(function (p) {
      return Math.abs(data.goal.x - p.x) <= p.w / 2 &&
        Math.abs(data.goal.z - p.z) <= p.d / 2 &&
        Math.abs(data.goal.top - p.top) < 0.01;
    });
    if (!onPlat) err('goal does not sit on any platform top — the flag would float in the void');
  }
  if (data.decor !== undefined) {
    if (!Array.isArray(data.decor)) err('decor must be an array');
    else data.decor.forEach(function (d, i) {
      var at = 'decor[' + i + ']';
      if (DECOR_TYPES.indexOf(d.type) < 0) err(at + ': unknown decor type ' + JSON.stringify(d.type));
      if (!isNum(d.x) || !isNum(d.z) || !isNum(d.top)) err(at + ': x, z, top must be finite numbers');
      if (d.scale !== undefined && (!isNum(d.scale) || d.scale <= 0)) err(at + ': scale must be > 0');
    });
  }
  if (data.secrets !== undefined) {
    if (!Array.isArray(data.secrets)) err('secrets must be an array');
    else data.secrets.forEach(function (s, i) {
      if (typeof s.id !== 'string' || !s.id) err('secrets[' + i + '].id must be a non-empty string');
      if (s.fishIndex !== undefined &&
          (!isNum(s.fishIndex) || s.fishIndex < 0 ||
           (Array.isArray(data.fish) && s.fishIndex >= data.fish.length))) {
        err('secrets[' + i + '].fishIndex is out of range');
      }
    });
  }
  return { ok: errors.length === 0, errors: errors, warnings: warnings };
}

/**
 * Fill defaults and freeze the shape a level consumer can rely on.
 * Throws on invalid input (use validateLevel first for user-facing errors).
 */
function normalizeLevel(data) {
  var v = validateLevel(data);
  if (!v.ok) throw new Error('invalid level "' + (data && data.id) + '": ' + v.errors.join('; '));
  var level = JSON.parse(JSON.stringify(data)); // deep copy: caller's object is never mutated
  level.theme = Object.assign(defaultTheme(), level.theme || {});
  level.fishRequired = level.fishRequired !== undefined ? level.fishRequired : level.fish.length;
  level.par = level.par || { goldTime: 120, silverTime: 180 };
  level.mechanics = level.mechanics || [];
  level.enemies = level.enemies || [];
  level.hazards = level.hazards || [];
  level.decor = level.decor || [];
  level.secrets = level.secrets || [];
  level.warnings = v.warnings;
  return level;
}

/**
 * Parse level JSON text (or accept an already-parsed object).
 * Returns { ok, level|null, errors: string[], warnings: string[] }.
 */
function parseLevel(input) {
  var data = input;
  if (typeof input === 'string') {
    try { data = JSON.parse(input); }
    catch (e) { return { ok: false, level: null, errors: ['invalid JSON: ' + e.message], warnings: [] }; }
  }
  var v = validateLevel(data);
  if (!v.ok) return { ok: false, level: null, errors: v.errors, warnings: v.warnings };
  return { ok: true, level: normalizeLevel(data), errors: [], warnings: v.warnings };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    FORMAT_VERSION: FORMAT_VERSION, MAX_WORLD: MAX_WORLD,
    ENEMY_TYPES: ENEMY_TYPES, HAZARD_TYPES: HAZARD_TYPES,
    DECOR_TYPES: DECOR_TYPES, MECHANICS: MECHANICS,
    validateLevel: validateLevel, normalizeLevel: normalizeLevel,
    parseLevel: parseLevel, defaultTheme: defaultTheme
  };
}
