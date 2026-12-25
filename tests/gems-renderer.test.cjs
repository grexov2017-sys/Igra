"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");

const start=html.indexOf("function startFx(S){");
const end=html.indexOf("function armHint(S){",start);
assert.ok(start>=0&&end>start,"Gems particle renderer block must exist");
const fx=html.slice(start,end);
assert.match(fx,/UMAnimationEngine\.createCanvas\(u\.fx/,"Gems particles must use the shared Canvas2D renderer");
assert.doesNotMatch(fx,/requestAnimationFrame/,"Gems particle loop must not own a parallel RAF loop");
assert.match(fx,/frame\.delta\/16\.67/,"particle physics must compensate for frame-rate changes");
assert.match(fx,/S\._fxProfile= S\._fxRenderer\.getProfile\(\)|S\._fxProfile=S\._fxRenderer\.getProfile\(\)/,"Gems must retain the adaptive render profile");
assert.match(html,/UMAnimationEngine\.animateElement\(boomSvg/,"Gems gem destruction must use the shared Web Animations API");
assert.match(html,/gm-gem\.boom\.waapi svg\{animation:none!important\}/,"WAAPI animation must not compete with the CSS fallback");

const burstAt=html.indexOf("function burst(S,i,n,col){");
const beamAt=html.indexOf("function beam(S,i,dir){",burstAt);
const armAt=html.indexOf("function armHint(S){",beamAt);
assert.ok(burstAt>=0&&beamAt>burstAt&&armAt>beamAt,"Gems effect helpers must exist");
const effects=html.slice(burstAt,armAt);
assert.match(effects,/S\._fxProfile\.maxParticles/,"particle count must obey device quality budget");
assert.match(effects,/S\._fxProfile\.reducedMotion/,"reduced-motion must suppress beam effects");

const availAt=html.indexOf("var avail=Math.min(width()-8,560);");
const buildAt=html.lastIndexOf("function build(S){",availAt);
assert.ok(buildAt>=0,"Gems UI builder must exist");
assert.match(html.slice(buildAt,buildAt+240),/S\._fxRenderer\.dispose\(\)/,"rebuild must dispose the previous canvas renderer");
const stopAt=html.indexOf("stop:function(S){",armAt);
assert.ok(stopAt>=0,"Gems stop lifecycle must exist");
assert.match(html.slice(stopAt,stopAt+260),/S\._fxRenderer\.dispose\(\)/,"game exit must dispose the canvas renderer");
assert.match(html,/src="engines\/animation-engine\.js"/,"shared animation engine must be loaded by the HTML entry point");

console.log("Gems Canvas2D migration: adaptive particle budget, reduced-motion support and renderer lifecycle OK");
