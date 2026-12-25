/* УМНЫЙ МОЗГ · local-first asset and audio manager
 * Only project-owned or explicitly licensed files belong in assets/.
 * No remote asset URLs are required for normal play.
 */
(function (W, D) {
  "use strict";
  if (W.UMAssets) return;
  var ROOT = "assets/";
  var FALLBACK = {
    "version": 1,
    "policy": "Local-first. Add only assets with documented redistribution rights and a verified checksum.",
    "images": {
      "waterCaustics": {
        "path": "assets/images/games/water/caustics.png"
      },
      "waterNormal": {
        "path": "assets/images/games/water/normal.png"
      }
    },
    "audio": {
      "music": {
        "menu": {
          "path": "assets/audio/music/menu/menu-loop.mp3"
        },
        "level": {
          "path": "assets/audio/music/gameplay/level-loop.mp3"
        },
        "logic": {
          "path": "assets/audio/music/gameplay/logic-loop.mp3"
        },
        "words": {
          "path": "assets/audio/music/gameplay/words-loop.mp3"
        },
        "arcade": {
          "path": "assets/audio/music/gameplay/arcade-loop.mp3"
        }
      },
      "victory": {
        "default": {
          "path": "assets/audio/music/victory/default-win.mp3"
        },
        "level": {
          "path": "assets/audio/music/victory/level-win.mp3"
        }
      },
      "sfx": {
        "click": {
          "path": "assets/audio/sfx/click.mp3"
        },
        "correct": {
          "path": "assets/audio/sfx/correct-answer.mp3"
        },
        "wrong": {
          "path": "assets/audio/sfx/wrong-answer.mp3"
        },
        "move": {
          "path": "assets/audio/sfx/board-move.mp3"
        },
        "levelUp": {
          "path": "assets/audio/sfx/level-up.mp3"
        },
        "explosion": {
          "path": "assets/audio/sfx/explosion.mp3"
        }
      }
    },
    "games": {
      "sea": {
        "images": [
          "assets/images/games/water/caustics.png",
          "assets/images/games/water/normal.png"
        ]
      }
    },
    "licenses": [],
    "buildId": "um-assets-manifest-v1"
  };
  var manifest = FALLBACK, manifestPromise = null, audioCache = Object.create(null);
  var imageCache = Object.create(null), activeMusic = null, activeSounds = [], muted = false;
  function safePath(path) {
    return typeof path === "string" && path.indexOf(ROOT) === 0 &&
      path.indexOf("..") < 0 && !/^(?:https?:|data:|blob:|file:)/i.test(path);
  }
  function entryPath(entry) {
    var p = typeof entry === "string" ? entry : entry && entry.path;
    return safePath(p) ? p : null;
  }
  function loadManifest() {
    if (manifestPromise) return manifestPromise;
    manifestPromise = new Promise(function (resolve) {
      if (!W.fetch || W.location.protocol === "file:") { resolve(manifest); return; }
      var controller = W.AbortController ? new W.AbortController() : null;
      var timer = W.setTimeout(function () { if (controller) controller.abort(); resolve(manifest); }, 2500);
      W.fetch(ROOT + "manifest.json", controller ? { signal: controller.signal, cache: "no-cache" } : {})
        .then(function (r) { if (!r.ok) throw new Error("manifest " + r.status); return r.json(); })
        .then(function (m) {
          if (!m || m.version !== 1 || typeof m !== "object") throw new Error("unsupported asset manifest");
          manifest = m; resolve(manifest);
        })
        .catch(function () { resolve(manifest); })
        .then(function () { W.clearTimeout(timer); });
    });
    return manifestPromise;
  }
  function group(kind) {
    var audio = manifest.audio || {};
    return audio[kind] || {};
  }
  function find(kind, name) {
    var bucket = kind === "images" ? (manifest.images || {}) : group(kind);
    return entryPath(bucket[name]);
  }
  function preloadImage(path) {
    if (!safePath(path)) return Promise.resolve(null);
    if (imageCache[path]) return imageCache[path];
    imageCache[path] = new Promise(function (resolve) {
      if (!W.Image) { resolve(null); return; }
      var img = new W.Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { delete imageCache[path]; resolve(null); };
      img.src = path;
    });
    return imageCache[path];
  }
  function preloadAudio(path) {
    if (!safePath(path)) return Promise.resolve(null);
    if (audioCache[path]) return Promise.resolve(audioCache[path]);
    if (!W.Audio) return Promise.resolve(null);
    var audio = new W.Audio();
    audio.preload = "auto";
    audio.src = path;
    audioCache[path] = audio;
    return Promise.resolve(audio);
  }
  function listEntries(value, out) {
    if (!value) return;
    if (typeof value === "string") { out.push(value); return; }
    if (Array.isArray(value)) { value.forEach(function (v) { listEntries(v, out); }); return; }
    if (typeof value === "object") Object.keys(value).forEach(function (k) { listEntries(value[k], out); });
  }
  function preloadGame(gameKey) {
    return loadManifest().then(function () {
      var items = [], sounds = [], game = (manifest.games || {})[gameKey] || {};
      listEntries(game.images, items); listEntries(game.audio, sounds);
      if (game.music) sounds.push(entryPath(group("music")[game.music]));
      if (game.victory) sounds.push(entryPath(group("victory")[game.victory]));
      var jobs = items.map(function (item) { return preloadImage(entryPath(item)); });
      sounds.forEach(function (item) { jobs.push(preloadAudio(entryPath(item))); });
      return Promise.all(jobs);
    });
  }
  function stopMusic() {
    if (!activeMusic) return;
    try { activeMusic.pause(); activeMusic.currentTime = 0; } catch (_) {}
    activeMusic = null;
  }
  function play(kind, name, options) {
    options = options || {};
    if (muted || (W.matchMedia && W.matchMedia("(prefers-reduced-data: reduce)").matches)) return Promise.resolve(false);
    return loadManifest().then(function () {
      var path = find(kind, name);
      if (!path || !W.Audio) return false;
      if (kind === "music") stopMusic();
      var audio = new W.Audio(path);
      audio.preload = "auto";
      audio.loop = kind === "music" && options.loop !== false;
      audio.volume = Math.max(0, Math.min(1, Number(options.volume == null ? 0.65 : options.volume)));
      if (kind === "music") activeMusic = audio; else activeSounds.push(audio);
      var playback; try { playback = audio.play(); } catch (_) { if (kind === "music" && activeMusic === audio) activeMusic = null; return Promise.resolve(false); }
      return Promise.resolve(playback).then(function () { return true; }).catch(function () { if (kind === "music" && activeMusic === audio) activeMusic = null; return false; });
    });
  }
  function playGameMusic(gameKey) { var game = (manifest.games || {})[gameKey] || {}; return game.music ? play("music", game.music, { loop: true }) : Promise.resolve(false); }
  function playGameVictory(gameKey) { var game = (manifest.games || {})[gameKey] || {}; return play("victory", game.victory || "default", { loop: false }); }
  function status() {
    return { manifestVersion: manifest.version, imageCount: Object.keys(manifest.images || {}).length,
      musicCount: Object.keys(group("music")).length, victoryCount: Object.keys(group("victory")).length,
      sfxCount: Object.keys(group("sfx")).length, activeMusic: !!activeMusic, muted: muted };
  }
  W.UMAssets = {
    loadManifest: loadManifest,
    preloadGame: preloadGame,
    preloadImage: function (name) { return loadManifest().then(function () { return preloadImage(find("images", name)); }); },
    imageUrl: function (name) { return find("images", name); },
    playMusic: function (name, options) { return play("music", name, options); },
    playVictory: function (name, options) { return play("victory", name, options); },
    playSfx: function (name, options) { return play("sfx", name, options); },
    playGameMusic: playGameMusic,
    playGameVictory: playGameVictory,
    stopMusic: stopMusic,
    setMuted: function (value) { muted = !!value; if (muted) { stopMusic(); activeSounds.forEach(function (audio) { try { audio.pause(); audio.currentTime = 0; } catch (_) {} }); activeSounds = []; } },
    status: status
  };
  loadManifest();
})(window, document);
