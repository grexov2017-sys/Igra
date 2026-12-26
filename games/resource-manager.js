/* УМНЫЙ МОЗГ · local-first asset and audio manager
 * Only project-owned or explicitly licensed files belong in assets/.
 * No remote asset URLs are required for normal play.
 */
(function (W, D) {
  "use strict";
  if (W.UMAssets) return;
  var ROOT = "assets/";
  var FALLBACK = {
    version: 1,
    buildId: "um-assets-manifest-v2",
    policy: "No binary asset is shipped until its file, SHA-256, source, creator and redistribution license are recorded and verified.",
    images: {},
    audio: { music: {}, victory: {}, sfx: {} },
    games: {},
    licenses: []
  };
  var manifest = FALLBACK, manifestPromise = null, manifestError = null, audioCache = Object.create(null);
  var imageCache = Object.create(null), activeMusic = null, activeSounds = [], muted = false, generatedCacheJobs = Object.create(null);
  function safePath(path) {
    if (typeof path !== "string" || path.indexOf(ROOT) !== 0 || path.indexOf("\\") >= 0 ||
        /[?#\u0000-\u001f]/.test(path) || /%2e|%2f|%5c/i.test(path)) return false;
    var parts = path.split("/");
    return parts.length >= 2 && parts.every(function (part, index) {
      return index === 0 ? part === "assets" : !!part && part !== "." && part !== "..";
    });
  }
  function entryPath(entry) {
    var p = typeof entry === "string" ? entry : entry && entry.path;
    return safePath(p) ? p : null;
  }
  function puzzleAssetPath(theme, id) {
    var value = String(id || ""), a = 2166136261, b = 2246822519;
    for (var i = 0; i < value.length; i++) {
      var c = value.charCodeAt(i);
      a = Math.imul(a ^ c, 16777619);
      b = Math.imul(b ^ c, 3266489917);
    }
    function hex(n) { return ("00000000" + (n >>> 0).toString(16)).slice(-8); }
    return "assets/puzzles/" + theme + "/" + hex(a) + hex(b) + ".webp";
  }
  function safeRuntimePath(path) {
    if (typeof path !== "string" || path.indexOf("\\") >= 0 ||
        path.indexOf("?") >= 0 || path.indexOf("#") >= 0 || /%2e|%2f|%5c/i.test(path)) return false;
    for (var i = 0; i < path.length; i++) if (path.charCodeAt(i) < 32) return false;
    var parts = path.split("/");
    if (parts.length < 2 || ["assets","games","engines","portal","vendor","data"].indexOf(parts[0]) < 0) return false;
    return parts.every(function (part) { return !!part && part !== "." && part !== ".."; });
  }
  function preloadRequiredFile(path) {
    if (!safeRuntimePath(path) || !W.fetch) return Promise.reject(new Error("Invalid required game file path: " + path));
    var url;
    try { url = new W.URL(path, D.baseURI || W.location.href); }
    catch (_) { return Promise.reject(new Error("Invalid required game file URL: " + path)); }
    if (url.origin !== W.location.origin) return Promise.reject(new Error("External game file blocked: " + path));
    return W.fetch(url.href, { cache: "force-cache" }).then(function (response) {
      if (!response.ok) throw new Error("Required game file unavailable: " + path + " (" + response.status + ")");
      return response.arrayBuffer();
    }).then(function (buffer) {
      if (!buffer || buffer.byteLength < 64) throw new Error("Required game file is empty: " + path);
      return true;
    });
  }
  function loadManifest() {
    if (manifestPromise) return manifestPromise;
    if (D.querySelector && D.querySelector('meta[name="um-standalone-build"]')) {
      manifestError = null;
      manifestPromise = Promise.resolve(manifest);
      return manifestPromise;
    }
    manifestPromise = new Promise(function (resolve) {
      if (!W.fetch || W.location.protocol === "file:") { manifestError = null; resolve(manifest); return; }
      var controller = W.AbortController ? new W.AbortController() : null;
      var timer = W.setTimeout(function () {
        if (controller) controller.abort();
        manifestError = new Error("Не загружен обязательный манифест игровых ресурсов.");
        resolve(manifest);
      }, 5000);
      W.fetch(ROOT + "manifest.json", controller ? { signal: controller.signal, cache: "no-cache" } : {})
        .then(function (r) { if (!r.ok) throw new Error("manifest " + r.status); return r.json(); })
        .then(function (m) {
          if (!m || m.version !== 1 || typeof m !== "object") throw new Error("unsupported asset manifest");
          manifest = m; manifestError = null; resolve(manifest);
        })
        .catch(function (error) {
          manifestError = error || new Error("manifest unavailable");
          resolve(manifest);
        })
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
    if (typeof value === "object") {
      if (typeof value.path === "string") { out.push(value); return; }
      Object.keys(value).forEach(function (k) { listEntries(value[k], out); });
    }
  }
  function preloadGame(gameKey) {
    return loadManifest().then(function () {
      if (manifestError) throw new Error("Game resources manifest failed: " + manifestError.message);
      var items = [], sounds = [], game = (manifest.games || {})[gameKey] || {};
      listEntries(game.images, items); listEntries(game.audio, sounds);
      if (game.music) sounds.push(entryPath(group("music")[game.music]));
      if (game.victory) sounds.push(entryPath(group("victory")[game.victory]));
      var jobs = items.map(function (item) {
        var path = entryPath(item), required = !!(item && typeof item === "object" && item.required === true);
        return preloadImage(path).then(function (image) {
          if (required && !image) throw new Error("Required game image failed: " + path);
          return image;
        });
      });
      if (gameKey === "jigsaw") {
        // Puzzle media is a game-level dependency, not a portal boot dependency.
        // Missing puzzle files must not prevent the rest of the game hub from starting.
        // The jigsaw screen performs its own availability check before a deal begins.
        var seed = W.UMJigsawCommonsSeed;
        var themeKeys = seed && seed.themes ? Object.keys(seed.themes) : [];
        if (!seed || seed.target !== 1000 || themeKeys.length !== 10) {
          throw new Error("Каталог пазлов повреждён: ожидаются 1000 записей в 10 темах.");
        }
      }

      sounds.forEach(function (item) { jobs.push(preloadAudio(entryPath(item))); });
      (Array.isArray(game.requiredFiles) ? game.requiredFiles : []).forEach(function (path) {
        jobs.push(preloadRequiredFile(path));
      });
      return Promise.all(jobs);
    });
  }
  function registerGeneratedArtWorker() {
    if (D.querySelector && D.querySelector('meta[name="um-standalone-build"]')) return;
    if (!W.navigator || !W.navigator.serviceWorker || !/^https?:$/.test(W.location.protocol)) return;
    try { W.navigator.serviceWorker.register("service-worker.js").catch(function(){}); } catch (_) {}
  }
  function cacheGeneratedArt(kind) {
    if (generatedCacheJobs[kind]) return generatedCacheJobs[kind];
    if (!W.caches || !W.fetch || W.location.protocol === "file:") return Promise.resolve({cached:0,total:0,available:false});
    var paths=[];
    if (kind === "puzzles") { ["nature","animals","sea","space","cities","architecture","travel","art","transport","plants"].forEach(function(theme){for(var i=1;i<=100;i++)paths.push("assets/generated-art/puzzles/"+theme+"/"+String(i).padStart(3,"0")+".svg");}); }
    else if (kind === "patterns") { ["crown","compass","diamond","watch","butterfly","knight","car","camera","ship","lantern","balloon","coffee","sunflower","gift","owl","shell","guitar","rocket","telescope","key","trophy"].forEach(function(type){paths.push("assets/generated-art/patterns/"+type+".svg");}); }
    else return Promise.resolve({cached:0,total:0,available:false});
    generatedCacheJobs[kind] = W.caches.open("um-generated-art-v1").then(function(cache){var next=0,done=0;function worker(){if(next>=paths.length)return Promise.resolve();var path=paths[next++],url=new W.URL(path,D.baseURI).href;return cache.match(url).then(function(hit){if(hit){done++;return;}return W.fetch(url,{cache:"force-cache"}).then(function(response){if(!response.ok)throw new Error("Generated art unavailable: "+path);return cache.put(url,response.clone()).then(function(){done++;});}).catch(function(){});}).then(worker);}var jobs=[];for(var n=0;n<6;n++)jobs.push(worker());return Promise.all(jobs).then(function(){return{cached:done,total:paths.length,available:true};});}).catch(function(error){delete generatedCacheJobs[kind];return{cached:0,total:paths.length,available:false,error:error.message};});
    return generatedCacheJobs[kind];
  }
  function forgetSound(audio) {
    var index = activeSounds.indexOf(audio);
    if (index >= 0) activeSounds.splice(index, 1);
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
      if (kind === "music") activeMusic = audio;
      else {
        activeSounds.push(audio);
        var onEnded = function () { forgetSound(audio); };
        if (audio.addEventListener) audio.addEventListener("ended", onEnded, { once: true });
        else audio.onended = onEnded;
      }
      var playback;
      try { playback = audio.play(); }
      catch (_) {
        if (kind === "music" && activeMusic === audio) activeMusic = null;
        if (kind !== "music") forgetSound(audio);
        return Promise.resolve(false);
      }
      return Promise.resolve(playback).then(function () { return true; }).catch(function () {
        if (kind === "music" && activeMusic === audio) activeMusic = null;
        if (kind !== "music") forgetSound(audio);
        return false;
      });
    });
  }
  function playGameMusic(gameKey) {
    return loadManifest().then(function () {
      var game = (manifest.games || {})[gameKey] || {};
      return game.music ? play("music", game.music, { loop: true }) : false;
    });
  }
  function playGameVictory(gameKey) {
    return loadManifest().then(function () {
      var game = (manifest.games || {})[gameKey] || {};
      return play("victory", game.victory || "default", { loop: false });
    });
  }
  function status() {
    return { manifestVersion: manifest.version, imageCount: Object.keys(manifest.images || {}).length,
      musicCount: Object.keys(group("music")).length, victoryCount: Object.keys(group("victory")).length,
      sfxCount: Object.keys(group("sfx")).length, activeMusic: !!activeMusic, activeSounds: activeSounds.length, muted: muted };
  }
  W.UMAssets = {
    loadManifest: loadManifest,
    preloadGame: preloadGame,
    cacheGeneratedArt: cacheGeneratedArt,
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
  registerGeneratedArtWorker();
  loadManifest();
})(window, document);
