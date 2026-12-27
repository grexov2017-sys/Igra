"use strict";
const {chromium}=require("playwright");
(async()=>{
 const file=process.env.PORTAL_FILE||"Hello World.html";
 const browser=await chromium.launch({headless:true,args:["--enable-webgl","--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"]});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[];
 page.on("pageerror",e=>errors.push(String(e)));
 page.on("requestfailed",r=>{if(/game-party2-3d\.js|three\.module\.js/.test(r.url()))errors.push("Party 2 runtime request failed: "+r.url());});
 await page.route("**/*",route=>{const u=route.request().url();if(u.startsWith("http://127.0.0.1:8765/")||u.startsWith("data:")||u.startsWith("blob:")||u.startsWith("about:"))return route.continue();return route.abort();});
 await page.goto("http://127.0.0.1:8765/"+encodeURIComponent(file),{waitUntil:"domcontentloaded",timeout:60000});
 await page.waitForFunction(()=>window.__UM_PRELOAD__&&window.__UM_PRELOAD__.done&&window.UMParty2Three&&window.UMParty2Three.revision==="160",{timeout:45000});
 const kinds=["gems","matches","jigsaw","snake","tetris","block","bubbles","sokoban","maze","celted"];
 const result=await page.evaluate(async(kinds)=>{
  const A=window.__UM_DEBUG__,sleep=ms=>new Promise(r=>setTimeout(r,ms)),out=[];
  if(!A||!A.Play||!A.G)throw new Error("debug game API is unavailable");
  for(const kind of kinds){
   A.Play.startFree(kind);
   for(let i=0;i<100&&(!A.Play.state||A.Play.type!==kind);i++)await sleep(50);
   if(!A.Play.state||A.Play.type!==kind)throw new Error("game did not start: "+kind);
   const S=A.Play.state;
   for(let i=0;i<120;i++){
    const d=window.UMParty2Three.inspect(S);
    if(d&&d.connected&&d.canvas&&d.stats)break;
    await sleep(50);
   }
   const d=window.UMParty2Three.inspect(S),n=window.UMParty2Three.normalize(kind,S);
   if(!d||!d.connected||!d.canvas||!d.stats)throw new Error("3D stage/canvas did not mount: "+kind+" "+JSON.stringify(d));
   if(!(n.rows>0&&n.cols>0)&&!(n.items&&n.items.length))throw new Error("live game state adapter returned no board data: "+kind+" "+JSON.stringify({rows:n.rows,cols:n.cols,items:n.items&&n.items.length}));
   const host=document.querySelector('[data-party2-scene="'+kind+'"]'),canvas=host&&host.querySelector("canvas");
   if(!host||!canvas||canvas.width<100||canvas.height<60)throw new Error("scene has invalid canvas dimensions: "+kind);
   if(getComputedStyle(canvas).pointerEvents!=="none")throw new Error("3D scene is intercepting the native game input: "+kind);
   const nativeControls=Array.from(document.querySelectorAll("#stage button,#stage canvas,#stage [role=button],#stage [data-piece-id]")).filter(x=>!x.closest(".um-party2-3d-stage")).length;
   if(!nativeControls)throw new Error("native game controls disappeared under the 3D layer: "+kind);
   if(typeof A.G[kind].draw==="function")A.G[kind].draw(S);
   let after=null;for(let i=0;i<60;i++){await sleep(50);after=window.UMParty2Three.inspect(S);if(after&&after.connected&&after.canvas&&after.stats)break;}
   if(!after||!after.connected||!after.canvas)throw new Error("scene was lost after the real game's draw handler: "+kind);
   out.push({kind,rows:n.rows,cols:n.cols,items:n.items.length,meshes:after.stats.children,controls:nativeControls});
  }
  return out;
 },kinds);
 if(result.length!==10)throw new Error("not all Party 2 scenes were accepted");
 if(errors.length)throw new Error("browser errors: "+errors.join(" | "));
 console.log("Party 2 Three.js r160 browser smoke passed:",JSON.stringify(result));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
