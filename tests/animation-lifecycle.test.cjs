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
  const boundaries=["\\n/*","\\nvar ","\\nfunction "].map(x=>src.indexOf(x.slice(1),cleanupStart)).filter(x=>x>cleanupStart);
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
