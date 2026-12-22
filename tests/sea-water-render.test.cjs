"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const sea=html.indexOf("var SeaWater=");
const start=html.indexOf("Engine.prototype.draw=function(){",sea);
const end=html.indexOf("\nfunction clsLive()",start);
assert.ok(sea>=0&&start>sea&&end>start,"Sea Battle water renderer exists");
const draw=html.slice(start,end);
assert.ok(draw.includes("createLinearGradient")&&draw.includes("createRadialGradient"),"water is rendered with smooth gradients");
assert.ok(draw.includes("clearRect"),"each frame clears the previous frame");
assert.doesNotMatch(draw,/drawImage|this\.img|\.tile\(/,"water renderer must not tile external bitmaps or stretch a damaged texture");
assert.ok(!html.includes("try{SeaAssets.warm();}catch(e){}"),"Sea Battle does not fetch the unused remote water texture");
assert.ok(!html.includes("win.__SEA_PERF__=1"),"Sea Battle water is not forcibly disabled on every device");
assert.ok((html.match(/win\.__SEA_PERF__=!!\(UMX\.HW&&UMX\.HW\.weak\)/g)||[]).length===2,"water animation is disabled only on weak devices");
assert.ok(html.includes("Engine.prototype.refresh=function(){this.size();};"),"resize refresh only recalculates canvas geometry");
console.log("Sea Battle water: smooth local gradients only; no repeated bitmap tiling or remote texture dependency.");


/* Chess skin shop must suspend its RAF while hidden and resume on visibility. */
assert.match(html,/function sloop\(t\)\{if\(!modal\|\|!sren\|\|!scv\|\|!scont\)\{sraf=0;return;\}if\(doc\.hidden\)\{sraf=0;return;\}sraf=requestAnimationFrame\(sloop\);/);
assert.match(html,/on\(doc,"visibilitychange",function\(\)\{if\(!doc\.hidden&&modal&&sren&&!sraf\)\{lastT=0;sraf=requestAnimationFrame\(sloop\);\}\}\);/);

/* New Year splash canvas must suspend RAF while hidden and resume on visibility. */
assert.ok(html.includes("function frame(ts){if(dead)return;if(!D.getElementById(\"splash\")){destroy();return;}\nif(D.hidden||!ctx){raf=0;return;}raf=W.requestAnimationFrame(frame);"));
assert.ok(html.includes("function onVisibility(){if(D.hidden){if(raf){W.cancelAnimationFrame(raf);raf=0;}return;}if(!dead&&ctx&&!reduce&&!raf)raf=W.requestAnimationFrame(frame);}"));
assert.ok(html.includes("D.removeEventListener(\"visibilitychange\",onVisibility);"));
assert.ok(html.includes("D.addEventListener(\"visibilitychange\",onVisibility);"));
/* New Year splash must release RAF, timers and visibility listeners on teardown. */
assert.ok(html.includes('function destroy(){if(dead)return;dead=true;\nif(raf){W.cancelAnimationFrame(raf);raf=0;}\nif(timer){clearInterval(timer);timer=0;}\nif(guard){clearTimeout(guard);guard=0;}\nW.removeEventListener("resize",onResize);D.removeEventListener("pointerdown",gesture);D.removeEventListener("visibilitychange",onVisibility);'));
assert.ok(html.includes('if(!D.getElementById("splash")){destroy();return;}'));
assert.ok(html.includes('guard=setTimeout(destroy,15000);'));

/* Chess 3D renderer must stop RAF in background and resume exactly once. */
assert.match(html,/function loop\(\)\{if\(st\.dead\)return;if\(doc\.hidden\)\{st\.raf=0;return;\}st\.raf=requestAnimationFrame\(loop\);/);
assert.match(html,/function visibility\(\)\{if\(doc\.hidden\)\{if\(st\.raf\)\{cancelAnimationFrame\(st\.raf\);st\.raf=0;\}return;\}if\(st\.ready&&!st\.dead&&!st\.raf\)st\.raf=requestAnimationFrame\(loop\);\}/);
assert.match(html,/destroy:function\(\)\{st\.dead=true;doc\.removeEventListener\("visibilitychange",visibility\);if\(st\.raf\)cancelAnimationFrame\(st\.raf\);st\.raf=0;/);

/* Expedition map animation must pause while hidden and unregister on destroy. */
assert.match(html,/function req\(\)\{if\(M\.dead\|\|doc\.hidden\)return;/);
assert.ok(html.includes("function loop(){if(M.dead){M.raf=0;return;}")&&html.includes("if(doc.hidden){M.raf=0;return;}")&&html.includes("M.raf=requestAnimationFrame(loop);"),"Expedition map RAF must stop while hidden and clear its handle");
assert.match(html,/M\.visibility=function\(\)\{if\(doc\.hidden\)\{if\(M\.raf\)\{cancelAnimationFrame\(M\.raf\);M\.raf=0;\}return;\}if\(!M\.rm&&!M\.dead&&!M\.raf\)M\.raf=requestAnimationFrame\(loop\);\};/);
assert.match(html,/doc\.removeEventListener\("visibilitychange",map\.visibility\);/);

/* Sea Water must release the consumed RAF handle while hidden and restart on return. */
assert.ok(html.includes('if(!allowed()){suspend();return;}'),"Sea Water must clear its running/RAF state when motion is disallowed");
assert.ok(html.includes('on(doc,"visibilitychange",function(){if(doc.hidden)SeaWater.suspend();else SeaWater.resume();});'),"Sea Water must suspend in background and resume when visible");
