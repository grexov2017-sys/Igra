"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");

function script(id){
  const marker='<script id="'+id+'"';
  const start=html.indexOf(marker);
  assert.ok(start>=0,"missing script "+id);
  const end=html.indexOf("</script>",start);
  assert.ok(end>start,"unterminated script "+id);
  return html.slice(start,end);
}

function adapterContract(id,{cleanup,stop}){
  const src=script(id);
  const cleanupStart=src.indexOf("function cleanup()");
  assert.ok(cleanupStart>=0,id+": cleanup function missing");
  const boundaries=["\n/*","\nvar ","\nfunction "].map(x=>src.indexOf(x,cleanupStart)).filter(x=>x>cleanupStart);
  const cleanupEnd=boundaries.length?Math.min.apply(null,boundaries):-1;
  assert.ok(cleanupEnd>cleanupStart,id+": cleanup function boundary missing");
  const body=src.slice(cleanupStart,cleanupEnd);
  for(const [label,re] of cleanup){
    assert.match(body,re,id+": cleanup must "+label);
  }
  const stopAt=src.indexOf("stop:function");
  assert.ok(stopAt>=0,id+": adapter stop hook missing");
  const stopBody=src.slice(stopAt,stopAt+260);
  assert.match(stopBody,stop,id+": adapter stop must invoke the resource cleanup");
}

adapterContract("crystalsJS",{
  cleanup:[
    ["cancel the owned animation frame",/if\(BAG\.raf\)\{cancelAnimationFrame\(BAG\.raf\);BAG\.raf=0;\}/],
    ["clear owned delayed callbacks",/BAG\.to\.forEach|for\(i=0;i<BAG\.to\.length;i\+\+\)clearTimeout\(BAG\.to\[i\]\)/],
    ["remove owned event listeners",/BAG\.ls\[i\]\[0\]\.removeEventListener/]
  ],
  stop:/cleanup\(\)/
});

for(const id of ["rebusV2JS","anagramLockedJS","riddlesLockedJS","matchesLockedJS"]){
  const src=script(id);
  assert.match(src,/function loop\([^)]*\)\{var h=\{id:0,dead:false,step:null\};function step\(t\)\{if\(h\.dead\)return;if\(D\.hidden\)\{h\.id=0;return;\}/,id+": RAF loop must stop scheduling while hidden");
  assert.match(src,/function rafVisibility\(\)\{[\s\S]{0,300}if\(D\.hidden\)\{if\(h\.id\)W\.cancelAnimationFrame\(h\.id\);h\.id=0;\}else if\(!h\.dead&&!h\.id&&h\.step\)h\.id=W\.requestAnimationFrame\(h\.step\);\}/,id+": visibility handler must cancel and resume the owned RAF handle");
  assert.match(src,/D\.addEventListener\("visibilitychange",rafVisibility\)/,id+": visibility handler must be registered once");
}

for(const [id,loop,visibility] of [
  ["grRoyalJS",/function loop\(K\)\{if\(!alive\(K\)\)return;if\(D\.hidden\)\{K\.raf=0;return;\}/,/function onVisibility\(\)\{var K=A\.Play\.state&&A\.Play\.state\.gk;if\(!K\)return;if\(D\.hidden\)\{if\(K\.raf\)cancelAnimationFrame\(K\.raf\);K\.raf=0;\}else if\(!K\.raf\)loop\(K\);\}\s*D\.addEventListener\("visibilitychange",onVisibility\)/],
  ["hnProJS",/function loop\(K\)\{if\(!\(A\.Play\.state&&A\.Play\.state\.hn===K\)\)return;if\(D\.hidden\)\{K\.raf=0;return;\}/,/function onVisibility\(\)\{var K=A\.Play\.state&&A\.Play\.state\.hn;if\(!K\)return;if\(D\.hidden\)\{if\(K\.raf\)cancelAnimationFrame\(K\.raf\);K\.raf=0;\}else if\(!K\.raf\)loop\(K\);\}\s*D\.addEventListener\("visibilitychange",onVisibility\)/],
  ["sn2JS",/function loop\(K,ts\)\{[\s\S]{0,150}D\.hidden\)\{K\.raf=0;return;\}/,/function onVisibility\(\)\{var K=A\.Play\.state&&A\.Play\.state\.sn;if\(!K\)return;if\(D\.hidden\)\{if\(!K\.paused&&!K\.over\)\{K\.paused=true;sync\(K\);\}if\(K\.raf\)W\.cancelAnimationFrame\(K\.raf\);K\.raf=0;K\.last=0;K\.acc=0;\}else if\(K\.paused\)\{sync\(K\);\}else if\(!K\.over&&!K\.raf\)\{K\.last=0;K\.raf=W\.requestAnimationFrame\(function\(ts\)\{loop\(K,ts\);\}\);\}\}\s*D\.addEventListener\("visibilitychange",onVisibility\)/]
]){
 const src=script(id);
 assert.match(src,loop,id+": continuous RAF must stop while hidden");
 assert.match(src,visibility,id+": visibility handler must pause on hide and wait for explicit Continue after foreground");
}

for(const [id,loop,visibility,resume] of [
  ["crystalsJS",/function loop\(st\)\{[\s\S]{0,100}D\.hidden\|\|st\.over/,/D\.addEventListener\("visibilitychange",function\(\)\{if\(D\.hidden\)\{if\(BAG\.raf\)/,/resume:function\(st\)[\s\S]{0,180}BAG\.raf=W\.requestAnimationFrame/],
  ["hn2JS",/function loop\(K\)\{[\s\S]{0,120}D\.hidden/,/D\.addEventListener\("visibilitychange",function\(\)\{[\s\S]{0,250}K\.raf=0;/,/resume:function\(S\)[\s\S]{0,180}K\.raf=requestAnimationFrame/]
]){
  const src=script(id);
  assert.match(src,loop,id+": render loop must stop while hidden");
  assert.match(src,visibility,id+": visibility handler must cancel its pending frame");
  assert.match(src,resume,id+": adapter resume must restart rendering after foreground");
}

for(const id of ["rebusV2JS","anagramLockedJS","riddlesLockedJS"]){
  adapterContract(id,{
    cleanup:[
      ["cancel each owned RAF handle",/BAG\.raf\[i\]\.dead=true;try\{W\.cancelAnimationFrame\(BAG\.raf\[i\]\.id\);\}/],
      ["clear owned timeouts",/for\(i=0;i<BAG\.to\.length;i\+\+\)clearTimeout\(BAG\.to\[i\]\)/],
      ["clear owned intervals",/for\(i=0;i<BAG\.iv\.length;i\+\+\)clearInterval\(BAG\.iv\[i\]\)/],
      ["remove owned event listeners",/BAG\.ls\[i\]\[0\]\.removeEventListener/]
    ],
    stop:/destroy\(\)/
  });
}

console.log("Animation lifecycle: Gems, Rebus, Anagram and Riddles release RAF, timers and listeners on game exit.");
