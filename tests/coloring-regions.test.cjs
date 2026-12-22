"use strict";
const assert=require("node:assert/strict");
const regions=require("../games/coloring-regions.js");

// A 9x9 image with a closed 5x5 white chamber, black walls and white outside.
const w=9,h=9,data=new Uint8ClampedArray(w*h*4);
for(let i=0;i<w*h;i++){data[i*4]=data[i*4+1]=data[i*4+2]=255;data[i*4+3]=255;}
function black(x,y){const p=(y*w+x)*4;data[p]=data[p+1]=data[p+2]=0;}
for(let x=2;x<=6;x++){black(x,2);black(x,6);}
for(let y=2;y<=6;y++){black(2,y);black(6,y);}
const model=regions.labelRegions({width:w,height:h,data},{minArea:2});
assert.equal(model.regionCount,1,"closed inner chamber should be detected separately from page background");
const paint=[];
assert.equal(regions.paintRegion(model,paint,4,4,[240,20,30]).changed,true);
assert.equal(regions.paintRegion(model,paint,0,0,[1,2,3]).changed,false,"page background must not be paintable");
assert.equal(regions.paintRegion(model,paint,2,4,[1,2,3]).changed,false,"black outline must not be paintable");
const rendered=regions.render({width:w,height:h,data},model,paint);
const center=(4*w+4)*4;
assert.deepEqual(Array.from(rendered.data.slice(center,center+3)),[240,20,30]);
const corner=(0*w+0)*4;
assert.deepEqual(Array.from(rendered.data.slice(corner,corner+3)),[255,255,255]);
assert.equal(regions.paintRegion(model,paint,-1,0,[1,1,1]).reason,"outside");
console.log("Coloring enclosed-region engine: OK");
