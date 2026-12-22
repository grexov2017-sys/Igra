"use strict";

/*
 * UMNY MOZG — region-based coloring engine.
 * Original line-art assets are supplied by the album; this module detects
 * enclosed white regions and lets the player fill a whole region with one tap.
 * UMD: available as UMColoringRegions in browsers and CommonJS in tests.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports) module.exports=api;
  if(root) root.UMColoringRegions=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  function labelRegions(imageData, options){
    if(!imageData||!imageData.data||!imageData.width||!imageData.height)
      throw new TypeError("Ожидается ImageData с пикселями рисунка");
    const width=imageData.width,height=imageData.height,data=imageData.data;
    const threshold=options&&Number.isFinite(options.threshold)?options.threshold:218;
    const minArea=options&&Number.isFinite(options.minArea)?options.minArea:10;
    const labels=new Int32Array(width*height);
    const queue=new Int32Array(width*height);
    const regions=[{id:0,area:0,excluded:true}];
    let next=0,largestId=0,largestArea=0;
    for(let start=0;start<labels.length;start++){
      if(labels[start])continue;
      const p=start*4;
      const luminance=(data[p]*299+data[p+1]*587+data[p+2]*114)/1000;
      if(luminance<threshold){labels[start]=-1;continue;}
      const id=++next;let head=0,tail=0;queue[tail++]=start;labels[start]=id;
      while(head<tail){
        const at=queue[head++],x=at%width,y=(at/width)|0;
        const neighbors=[];
        if(x)neighbors.push(at-1);if(x+1<width)neighbors.push(at+1);
        if(y)neighbors.push(at-width);if(y+1<height)neighbors.push(at+width);
        for(let k=0;k<neighbors.length;k++){
          const ni=neighbors[k];if(labels[ni])continue;
          const q=ni*4,lum=(data[q]*299+data[q+1]*587+data[q+2]*114)/1000;
          if(lum>=threshold){labels[ni]=id;queue[tail++]=ni;}else labels[ni]=-1;
        }
      }
      regions[id]={id,area:tail,excluded:false};
      if(tail>largestArea){largestArea=tail;largestId=id;}
    }
    // The largest connected white area is normally the page/background.
    if(largestId){regions[largestId].excluded=true;}
    for(let i=1;i<regions.length;i++)
      if(regions[i]&&regions[i].area<minArea)regions[i].excluded=true;
    return {width,height,labels,regions,regionCount:regions.reduce((n,r)=>n+(r&&!r.excluded?1:0),0)};
  }

  function paintRegion(model,paint, x,y,color){
    if(!model||!paint)throw new TypeError("Не передана карта областей или палитра");
    x=Math.floor(x);y=Math.floor(y);
    if(x<0||y<0||x>=model.width||y>=model.height)return {changed:false,reason:"outside"};
    const id=model.labels[y*model.width+x],region=model.regions[id];
    if(id<=0||!region||region.excluded)return {changed:false,reason:"line-or-background"};
    paint[id]=color;
    return {changed:true,regionId:id,area:region.area};
  }

  function render(imageData,model,paint){
    const out=new Uint8ClampedArray(imageData.data);
    for(let i=0;i<model.labels.length;i++){
      const id=model.labels[i],region=model.regions[id],color=paint[id];
      if(id>0&&region&&!region.excluded&&color){
        const p=i*4;out[p]=color[0];out[p+1]=color[1];out[p+2]=color[2];out[p+3]=255;
      }
    }
    return {width:model.width,height:model.height,data:out};
  }

  return {labelRegions,paintRegion,render};
});
