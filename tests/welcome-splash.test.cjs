"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const html = fs.readFileSync("Hello World.html", "utf8");
const greeting = "🎄 С наступающим Новым годом! Пусть мысли будут ясными, реакции -- молниеносными, а победы -- лёгкими! ✨";
const wish = "Желаем крепкой памяти, спокойного внимания и удачи в каждом из 3000 уровней. Играйте всей семьёй -- и пусть каждый день приносит маленькую победу! 🎁";
assert.ok(html.includes('<div id="splash"'), "Welcome splash must remain in the main HTML");
assert.ok(html.includes(greeting), "Original greeting line must remain unchanged");
assert.ok(html.includes(wish), "Original wish paragraph must remain unchanged");
assert.ok(html.includes('class="sp-sleigh-flight"'), "Santa sleigh vector scene is missing");
assert.ok(html.includes('class="sp-santa"'), "Santa figure is missing");
assert.ok(html.includes('class="sp-deer sp-deer-front"') && html.includes('class="sp-deer sp-deer-back"'), "Two reindeer must pull the sleigh");
assert.ok(html.includes('id="spReindeerCoat"') && html.includes('id="spSleighGold"'), "Detailed warm material gradients are missing");
assert.ok(html.includes("@keyframes spSleighTravel") && html.includes("@keyframes spDeerGallop"), "Sleigh and reindeer motion is missing");
assert.ok(html.includes("-webkit-text-stroke:1px #fff0c2"), "Title glyphs need a high-contrast outline");
assert.ok(html.includes("-webkit-text-stroke:.22px #071326"), "Greeting glyphs need a readable dark edge");
assert.ok(html.includes("prefers-reduced-motion:reduce"), "Splash animation must respect reduced-motion preferences");
const realism = fs.readFileSync("engines/realism-engine.js", "utf8");
assert.ok(realism.includes("mountWelcomeScene"), "Welcome splash must mount through UMRealismEngine");
assert.ok(realism.includes("data-realism-engine"), "Realism engine must mark the mounted scene");
assert.ok(html.includes('viewBox="0 0 400 800"'), "Vector art must remain resolution-independent for high-DPI and 4K displays");
console.log("Welcome splash checks passed: original copy preserved, Santa sleigh and two animated reindeer present, high-contrast lettering and reduced-motion support verified.");

assert.ok(html.includes('id="spLoadHint"'), "Splash must show the name of the resource currently loading");
assert.ok(html.includes('id="spLoadError"') && html.includes('id="spLoadRetry"'), "A failed required load must remain visible and offer retry");
assert.ok(html.includes('function coreMissing()') && html.includes('function taskCore()'), "Mandatory runtime and game-adapter gate is missing");
assert.ok(html.includes('ST.coreReady') && html.includes('!ST.coreReady||queue.length||running'), "Splash release must wait for all required game modules and queued resources");
assert.ok(html.includes('app.setAttribute("inert","")') && html.includes('app.removeAttribute("inert")'), "The game application must remain inert until the preload gate passes");
assert.ok(html.includes('label:"Загрузка темы') && html.includes('label:"Загрузка музыки') && html.includes('label:"Загрузка словаря'), "Preload tasks must identify the resource being loaded");
assert.ok(!html.includes("setTimeout(finish,CAP+500)"), "A timeout must never force the game to start with missing required files");
const startAt = html.indexOf("function startApp(){");
const bootAt = html.indexOf("function boot(){", startAt);
const startBlock = html.slice(startAt, bootAt);
assert.ok(startBlock.includes("var gate=win.__UM_PRELOAD__") && startBlock.includes("if(!gate||!gate.done)"), "Application startup must wait for the preload gate");
assert.ok(!startBlock.includes("splashCountdown();"), "The old independent splash countdown must not bypass the preload gate");
console.log("Welcome splash readiness gate checks passed: named progress, required game-module validation, inert app, retry on failure, and no timeout bypass.");

assert.ok(html.includes("ResizeObserver loop (?:completed with undelivered notifications|limit exceeded)"), "Benign ResizeObserver scheduling warnings must not create a blocking error overlay");
assert.ok(html.includes('if(!W.UMJigsawCatalog)return "каталог изображений для «Пазлов»"'), "Puzzle catalog must be present before the game shell is released");
assert.ok(html.includes("W.UMJigsawCommonsSeed.target!==1000") && html.includes("полный серверный каталог из 1 000 изображений пазлов"), "The 1,000-image puzzle seed must be ready before the portal unlocks");

assert.ok(html.includes('function taskGameAsset(key,name)') && html.includes('W.UMAssets.preloadGame(key)'), "Each catalog game must preload its manifest-listed media before the portal unlocks");
assert.ok(html.includes('if(!W.UMAssets||typeof W.UMAssets.preloadGame!=="function")'), "Local asset manager is a required runtime dependency");

const preloadStart = html.indexOf("/* UM_PRELOAD v3");
const preloadEnd = html.indexOf("</script>", preloadStart);
const preloadCode = html.slice(preloadStart, preloadEnd);
assert.ok(preloadCode.includes("target.origin!==W.location.origin"), "Preloader must reject non-project origins");
assert.ok(html.includes("serverOnlyFetch") && html.includes("Внешняя загрузка отключена") && html.includes("target.origin!==w.location.origin&&target.origin!==\"https://imlhbhmnmitryhonbqhl.supabase.co\""), "Runtime fetch must be restricted to the project origin and its Supabase server");
assert.ok(html.includes("if(P&&P.done&&!P.error)") && !html.includes("Date.now()-st0>12500") && html.includes("Все обязательные игровые файлы загружены"), "The welcome screen must never show 100% or close before every required file is ready");
assert.ok(html.includes("Загрузка 10 стартовых изображений пазлов"), "Loading progress must name the exact puzzle resources being fetched");
assert.ok(!/https?:\/\/(?:raw\.githubusercontent\.com|cdn\.jsdelivr\.net|allorigins\.win|weserv\.nl|wsrv\.nl)/i.test(preloadCode), "Preloader must not request third-party mirrors or CDNs");
assert.ok(html.includes('/* All theme art is generated locally until verified files are present in the project server bucket. */'), "Theme image loading must not fall back to external image hosts");
const dictStart = html.indexOf('<script id="w5SrvDictJS">');
const dictEnd = html.indexOf("</script>", dictStart);
const dictCode = html.slice(dictStart, dictEnd);
assert.ok(dictCode.includes('serverRead(function(){') && dictCode.includes('lastSrc="сервер игры / локальный кэш"'), "Wordle dictionary must sync from the project's Supabase server");
assert.ok(!dictCode.includes('var OWN=[') && !dictCode.includes('var EXT=['), "Wordle dictionary must not use GitFlic, GitHub, CDN or public proxy fallbacks");
console.log("Server-only startup checks passed: preload requests are same-origin, theme art is local, and Wordle dictionary sync uses the project server only.");

assert.ok(html.includes("function pumpBackground()") && html.includes("backgroundQueue.push(taskTheme"), "Optional themes, music and dictionaries must continue in the background without blocking the mandatory game startup gate");

const bootWatchAt = html.indexOf('<script id="umBootWatch">');
const bootWatchEnd = html.indexOf("</script>", bootWatchAt);
const bootWatch = html.slice(bootWatchAt, bootWatchEnd);
assert.ok(bootWatch.includes("if(!P||!P.done||P.error)return false;"), "Independent boot watcher must not launch the menu before preload completion");
assert.ok(!bootWatch.includes("setTimeout(kill,CAP+500)") && !bootWatch.includes("function kill()"), "Independent boot watcher must not remove the splash by timeout");
assert.ok(html.includes("if(!_preloadState.done||_preloadState.error)return;"), "Core recovery timer must not reload or bypass an incomplete preload gate");

assert.ok(html.includes('script[data-um-bundle="games/coloring.js"]') && html.includes('script[data-um-bundle="games/extra-games.js"]'), "Standalone inline game modules must pass the same required-file gate as multi-file script tags");
