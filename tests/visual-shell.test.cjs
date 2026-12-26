"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const html=fs.readFileSync(path.join(root,"Hello World.html"),"utf8");

assert.match(html,/--tap:46px;/,"shared touch target must stay at least 44px");
assert.match(html,/#app\{position:relative;z-index:2;display:flex;flex-direction:column;height:100vh;height:100dvh/,"portal shell must size itself to the dynamic mobile viewport");
assert.match(html,/#stage\{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden/,"game stage must scroll vertically without horizontal overflow");
assert.match(html,/\.btn\{min-height:var\(--tap\);padding:12px 16px/,"game buttons must use the shared touch target");
assert.match(html,/\.card\{background:var\(--glass-bg\);border:var\(--glass-border\)/,"game panels must use the shared dimensional surface");
assert.match(html,/\.brand-t small\{[^}]*white-space:normal;overflow:visible;text-overflow:clip/s,"the brand subtitle must wrap instead of being clipped on narrow phones");
assert.match(html,/body:not\(\[data-game="menu"\]\) \.btn\{color:#fff3d4;background:linear-gradient/,"active-game controls must use the warm wooden finish");
assert.match(html,/background:linear-gradient\(180deg,#563a27,#2b211d\)/,"the global header must keep the wooden winter finish");
assert.match(html,/background:linear-gradient\(180deg,#5b3a26,#2c201b\)/,"the fixed game dock must keep the matching wooden finish");
assert.match(html,/body\.fs #top,body\.fs #hud,body\.fs #dock\{display:none!important\}/,"true fullscreen mode must hide the portal chrome");
assert.match(html,/УМНЫЙ МОЗГ/,"brand identity remains present");

console.log("Shared responsive game shell, wrap-safe brand, 46px touch controls and winter wood finish: OK");
