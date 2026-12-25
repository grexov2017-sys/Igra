(function(root){
"use strict";
var MAX_PIXELS=3840*2160,MAX_DIMENSION=4096;
function qualityFor(input){
 input=input||{};
 var width=Math.max(1,Math.floor(+input.width||1280)),height=Math.max(1,Math.floor(+input.height||720));
 var dpr=Math.max(1,Math.min(4,+input.dpr||1)),cores=Math.max(1,+input.hardwareConcurrency||4),memory=+input.deviceMemory||4;
 var reduced=!!input.reducedMotion,save=!!input.saveData;
 var pixelRatio=Math.min(dpr,2,MAX_DIMENSION/width,MAX_DIMENSION/height,Math.sqrt(MAX_PIXELS/(width*height)));
 if(cores<=2||memory<=2||save)pixelRatio=Math.min(pixelRatio,1);
 if(reduced)pixelRatio=Math.min(pixelRatio,1.25);
 var pixels=width*height*pixelRatio*pixelRatio;
 return {width:width,height:height,pixelRatio:Math.max(.5,pixelRatio),renderWidth:Math.max(1,Math.round(width*pixelRatio)),renderHeight:Math.max(1,Math.round(height*pixelRatio)),tier:pixels>=5000000?"ultra":pixels>=2000000?"high":pixels>=700000?"medium":"low",maxParticles:reduced?0:(save||cores<=2?48:cores>=8&&memory>=8?900:320),shadows:cores>=4&&!save&&!reduced,antialias:!save&&cores>=4,reducedMotion:reduced};
}
function configureCanvas(canvas,profile){
 if(!canvas||!profile)throw new TypeError("canvas and profile are required");
 canvas.width=profile.renderWidth;canvas.height=profile.renderHeight;
 if(canvas.style){canvas.style.width=profile.width+"px";canvas.style.height=profile.height+"px";}
 var ctx=canvas.getContext&&canvas.getContext("2d");
 if(ctx&&ctx.setTransform)ctx.setTransform(profile.pixelRatio,0,0,profile.pixelRatio,0,0);
 return {context:ctx,profile:profile};
}
function capabilities(){
 var d=typeof document!=="undefined"?document:null,c2=d&&d.createElement?d.createElement("canvas"):null,cg=d&&d.createElement?d.createElement("canvas"):null;
 var gl=null;if(cg&&cg.getContext)try{gl=cg.getContext("webgl2",{failIfMajorPerformanceCaveat:true});}catch(_){}
 return {canvas2d:!!(c2&&c2.getContext&&c2.getContext("2d")),webgl2:!!gl,dpr:typeof devicePixelRatio==="number"?devicePixelRatio:1};
}
root.UMRenderCore={qualityFor:qualityFor,configureCanvas:configureCanvas,capabilities:capabilities,MAX_PIXELS:MAX_PIXELS,MAX_DIMENSION:MAX_DIMENSION};
})(typeof globalThis!=="undefined"?globalThis:this);
