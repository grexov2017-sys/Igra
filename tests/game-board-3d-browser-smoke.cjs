"use strict";
const {chromium}=require("playwright");
const path=require("node:path");
(async()=>{
 const file=process.env.PORTAL_FILE||"Hello World.html";
 const browser=await chromium.launch({headless:true,args:["--enable-webgl","--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"]});
 const page=await browser.newPage({viewport:{width:900,height:900},deviceScaleFactor:1});
 const errors=[];
 page.on("pageerror",e=>errors.push(String(e)));
 page.on("requestfailed",req=>{if(/game-board-3d\.js|three\.module\.js/.test(req.url()))errors.push("3D runtime request failed: "+req.url());});
 await page.route("**/*",route=>{
  const u=route.request().url();
  if(u.startsWith("http://127.0.0.1:8765/")||u.startsWith("data:")||u.startsWith("blob:")||u.startsWith("about:"))return route.continue();
  return route.abort();
 });
 await page.goto("http://127.0.0.1:8765/"+encodeURIComponent(file),{waitUntil:"domcontentloaded",timeout:60000});
 await page.waitForFunction(()=>window.UMBoard3D&&window.UMBoard3D.revision==="160",{timeout:30000});
 const adapters=await page.evaluate(()=>["checkers","backgammon","solitaire","mines","sea","p15"].map(k=>({kind:k,installed:!!(window.G&&window.G[k]&&window.G[k].__um3dWrapped)})));
 const missing=adapters.filter(x=>!x.installed);if(missing.length)throw new Error("Live 3D gameplay adapters missing: "+JSON.stringify(missing));
 const result=await page.evaluate(async()=>{
  const kinds=["chess","checkers","backgammon","solitaire","mines","sea","p15"],out=[];
  for(const kind of kinds){
   const host=document.createElement("div");host.style.cssText="position:fixed;left:8px;top:8px;width:520px;height:520px;z-index:999999;background:#10182e";document.body.appendChild(host);
   let selected=-1;
   const board=await window.UMBoard3D.mount(host,kind,index=>{selected=index;});
   const pieces=Array.from({length:8},(_,i)=>({square:i+8,type:i===4?"king":"pawn",side:i%2?"dark":"light"}));
   board.setState(kind==="chess"||kind==="checkers"?{pieces}:
    kind==="backgammon"?{points:[2,0,0,0,0,-2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]}:
    kind==="solitaire"?{cards:[{face:true,x:0,z:0,stack:0},{face:false,x:1,z:0,stack:1}]}:
    kind==="mines"?{cells:[{open:true,mine:false},{flag:true,mine:true}]}:
    kind==="sea"?{ships:[{length:3,x:0,z:0,index:0,rotation:0}],shots:[44]}:
    {tiles:[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,0]});
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const canvas=host.querySelector("canvas"),rect=canvas.getBoundingClientRect();
   canvas.dispatchEvent(new PointerEvent("pointerup",{bubbles:true,clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2,pointerId:1,pointerType:"mouse"}));
   await new Promise(resolve=>setTimeout(resolve,30));
   out.push({kind,canvas:!!canvas,width:canvas&&canvas.width,height:canvas&&canvas.height,selected});
   board.destroy();host.remove();
  }
  return out;
 });
 const bad=result.filter(x=>!x.canvas||x.width<100||x.height<100);
 if(bad.length)throw new Error("3D scenes failed to render: "+JSON.stringify(bad));
 if(errors.length)throw new Error("Browser errors: "+errors.join(" | "));
 console.log("Three.js r160 game-scene browser smoke passed:",result.map(x=>x.kind+" "+x.width+"x"+x.height).join(", "));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
