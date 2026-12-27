/* Rebind a connected Party 2 host when its native game root is replaced. */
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
 await page.waitForFunction(()=>window.__UM_PRELOAD__&&window.__UM_PRELOAD__.done&&window.UMParty2Scene&&window.UMParty2Scene.revision==="160-party2",{timeout:45000});
 await page.evaluate(async()=>await window.UMParty2Scene.ready);
 const kinds=["gems","matches","jigsaw","snake","tetris","block","bubbles","sokoban","maze","celted"];
 const result=await page.evaluate(async(kinds)=>{
  const A=window.__UM_DEBUG__,sleep=ms=>new Promise(r=>setTimeout(r,ms)),out=[];
  if(!A||!A.Play||!A.G)throw new Error("debug game API is unavailable");
  for(const kind of kinds){
   A.Play.startFree(kind);
   for(let i=0;i<100&&(!A.Play.state||A.Play.type!==kind);i++)await sleep(50);
   if(!A.Play.state||A.Play.type!==kind)throw new Error("game did not start: "+kind);
   const S=A.Play.state;
   /* The bubble board is created by the game's draw handler; startFree may publish state before its first DOM mount. Mount it explicitly before asserting the live board/host contract. */
   if(kind==="bubbles"&&typeof A.G[kind].draw==="function")A.G[kind].draw(S);
   if(kind==="maze"&&typeof A.G[kind].draw==="function")A.G[kind].draw(S);
   for(let i=0;i<100;i++){window.UMParty2Scene.refresh();if(S.__umP2Scene)break;await sleep(50);}
   if(!S.__umP2Scene)throw new Error("live 3D adapter did not attach to "+kind);
   let instance=S.__umP2Scene;await instance.ready;
   let stats=instance.stats();
   for(let i=0;i<60&&(!stats.renderer||stats.frames<2||stats.models<1);i++){await sleep(50);const latest=S.__umP2Scene;if(latest&&latest!==instance){instance=latest;await instance.ready;}stats=instance.stats();}
   if(!stats.renderer||!stats.frames||stats.models<1){const chain=[];for(let n=S.ui&&S.ui.root;n&&chain.length<10;n=n.parentElement){const r=n.getBoundingClientRect(),cs=getComputedStyle(n);chain.push({tag:n.tagName,id:n.id,cls:String(n.className||"").slice(0,90),display:cs.display,visibility:cs.visibility,width:Math.round(r.width),height:Math.round(r.height)});if(n.id==="stage")break;}throw new Error("3D renderer did not produce live models for "+kind+": "+JSON.stringify({stats,root:S.ui&&S.ui.root&&S.ui.root.getBoundingClientRect().toJSON(),host:instance.host&&instance.host.getBoundingClientRect().toJSON(),hostParent:instance.host&&instance.host.parentElement&&instance.host.parentElement.getBoundingClientRect().toJSON(),hostStyle:instance.host&&{inline:instance.host.getAttribute("style"),computed:(function(c){return{display:c.display,position:c.position,width:c.width,height:c.height,visibility:c.visibility,transform:c.transform};})(getComputedStyle(instance.host))},chain}));}
   const normalized=window.UMParty2Scene.normalize(kind,S);
   if(!normalized||!(normalized.rows>0&&normalized.cols>0)&&!(normalized.items&&normalized.items.length))throw new Error("live state adapter returned no board data for "+kind);
   const liveStage=document.querySelector("#stage");let liveHost=instance.host||document.querySelector('[data-um-p2-host="'+kind+'"]');for(let retry=0;retry<12&&(!liveHost||!liveHost.isConnected||!liveStage||!liveStage.contains(liveHost.parentElement));retry++){window.UMParty2Scene.refresh();await sleep(50);const current=S.__umP2Scene;if(current&&current!==instance){instance=current;await instance.ready;}liveHost=instance.host||document.querySelector('[data-um-p2-host="'+kind+'"]');}const host=liveHost,canvas=host&&host.querySelector("canvas.um-p2-3d-canvas");if(!host)throw new Error("Party 2 adapter published a scene without a live DOM host for "+kind+": "+JSON.stringify({stateHost:!!(S.__umP2Scene&&S.__umP2Scene.host),stateHostConnected:!!(S.__umP2Scene&&S.__umP2Scene.host&&S.__umP2Scene.host.isConnected),root:S.ui&&S.ui.root&&{connected:S.ui.root.isConnected,tag:S.ui.root.tagName,id:S.ui.root.id,cls:String(S.ui.root.className||"")},wrap:S.ui&&S.ui.wrap&&{connected:S.ui.wrap.isConnected,tag:S.ui.wrap.tagName,cls:String(S.ui.wrap.className||"")},adapter:window.UMParty2Scene.stats()}));
   if(!liveStage||!host.isConnected||!liveStage.contains(host.parentElement))throw new Error("Party 2 host failed to rebind to live #stage for "+kind+": "+JSON.stringify({stage:!!liveStage,hostConnected:!!(host&&host.isConnected),parent:host&&host.parentElement&&{connected:host.parentElement.isConnected,id:host.parentElement.id,cls:String(host.parentElement.className||"")},root:S.ui&&S.ui.root&&{connected:S.ui.root.isConnected,parent:S.ui.root.parentElement&&S.ui.root.parentElement.id},adapter:window.UMParty2Scene.stats()}));const targetRect=host.parentElement.getBoundingClientRect();if(targetRect.width<100||targetRect.height<179.9)throw new Error("Party 2 target has zero/undersized layout for "+kind+": "+JSON.stringify({width:targetRect.width,height:targetRect.height}));
   if(kind==="bubbles"){const stage=document.querySelector("#stage"),liveBoard=stage&&(stage.querySelector("[data-bubble-board]")||stage.querySelector("[role=application][aria-label*=пузырькового]"));if(!liveBoard||!stage.contains(liveBoard)||S.ui.board!==liveBoard)throw new Error("Bubble field container was not rebound to the live #stage DOM before redraw: "+JSON.stringify({stage:!!stage,liveBoard:!!liveBoard,stateBoardConnected:!!(S.ui&&S.ui.board&&S.ui.board.isConnected),stateBoardMatches:!!(liveBoard&&S.ui&&S.ui.board===liveBoard)}));}
   if(!host||!canvas||canvas.width<100||canvas.height<80)throw new Error("invalid 3D canvas for "+kind+": "+JSON.stringify({host:!!host,canvas:!!canvas,width:canvas&&canvas.width,height:canvas&&canvas.height,rect:host&&host.getBoundingClientRect().toJSON(),parent:host&&host.parentElement&&host.parentElement.getBoundingClientRect().toJSON(),stats:stats}));
   if(kind==="block"){const chain=[];for(let n=host;n&&chain.length<12;n=n.parentElement){const r=n.getBoundingClientRect(),s=getComputedStyle(n);chain.push({tag:n.tagName,class:String(n.className||"").slice(0,120),display:s.display,visibility:s.visibility,width:Math.round(r.width),height:Math.round(r.height)});}const r=host.parentElement&&host.parentElement.getBoundingClientRect(),hostRect=host.getBoundingClientRect();if(!r||r.width<100||r.height<180)throw new Error("BlockPuzzle 3D host has zero/invalid layout; ancestor chain="+JSON.stringify(chain));if(hostRect.width>window.innerWidth||r.width>window.innerWidth)throw new Error("BlockPuzzle host expanded beyond mobile viewport: "+JSON.stringify({viewport:window.innerWidth,target:r.toJSON(),host:hostRect.toJSON(),chain}));if(chain.some(x=>x.display==="none"||x.visibility==="hidden"))throw new Error("BlockPuzzle has hidden ancestor: "+JSON.stringify(chain));}
   if(kind==="tetris"){const r=host.parentElement&&host.parentElement.getBoundingClientRect();if(!r||r.width<100||r.height<180)throw new Error("Tetris 3D host must attach to a measurable mobile game container: "+JSON.stringify({rect:r&&{width:r.width,height:r.height},root:S.ui.root&&S.ui.root.getBoundingClientRect().toJSON(),wrap:S.ui.wrap&&S.ui.wrap.getBoundingClientRect().toJSON(),grid:S.ui.grid&&S.ui.grid.getBoundingClientRect().toJSON()}));}
   if(getComputedStyle(canvas).pointerEvents!=="none")throw new Error("3D canvas intercepts native touch input for "+kind);
   const target=host.parentElement;
   if(!target||!target.isConnected)throw new Error("native board host was detached for "+kind);
   const nativeNodes=Array.from(target.children).filter(n=>n!==host);
   if(!nativeNodes.length)throw new Error("native game controls/board were removed for "+kind);
   if(typeof A.G[kind].draw==="function")A.G[kind].draw(S);
   if(kind==="maze"){const priorRoot=S.mz.ui.root;S.mz.ui.root=null;A.G.maze.draw(S);if(S.mz.ui.root===priorRoot||priorRoot.isConnected)throw new Error("Maze native redraw did not replace its UI root");for(let i=0;i<40;i++){window.UMParty2Scene.refresh();const liveStage=document.querySelector("#stage .mz2-stage"),liveHost=liveStage&&liveStage.querySelector("[data-um-p2-host=maze]");if(liveStage&&liveHost&&liveHost.isConnected)break;await sleep(60);}const liveStage=document.querySelector("#stage .mz2-stage"),liveHost=liveStage&&liveStage.querySelector("[data-um-p2-host=maze]");if(!liveStage||!liveHost||S.mz.ui.stage!==liveStage||liveHost.parentElement!==liveStage)throw new Error("Maze 3D host did not rebind after native root replacement: "+JSON.stringify({liveStage:!!liveStage,liveHost:!!liveHost,stateStageConnected:!!(S.mz.ui.stage&&S.mz.ui.stage.isConnected),stateRootConnected:!!(S.mz.ui.root&&S.mz.ui.root.isConnected)}));}
    if(kind==="tetris"){const priorRoot=S.ui.root;S.ui.root=null;A.G.tetris.draw(S);if(S.ui.root===priorRoot||priorRoot.isConnected)throw new Error("Tetris reflow did not replace its native root");for(let i=0;i<40;i++){window.UMParty2Scene.refresh();const liveHost=document.querySelector('[data-um-p2-host="tetris"]');if(liveHost&&liveHost.isConnected&&liveHost.parentElement===S.ui.root)break;await sleep(60);}}
   for(let i=0;i<60;i++){await sleep(50);window.UMParty2Scene.refresh();const latest=S.__umP2Scene;if(latest&&latest!==instance){instance=latest;await instance.ready;}stats=instance&&instance.stats();if(instance&&instance.canvas&&stats&&stats.renderer&&stats.frames>0)break;}
   if(!instance||!instance.canvas||!stats||!stats.renderer)throw new Error("scene did not survive the game's real draw handler: "+kind+" "+JSON.stringify({stats,host:instance&&instance.host&&{connected:instance.host.isConnected,parent:instance.host.parentElement&&String(instance.host.parentElement.className),rect:instance.host.getBoundingClientRect().toJSON()},ui:{root:S.ui&&S.ui.root&&S.ui.root.isConnected,wrap:S.ui&&S.ui.wrap&&S.ui.wrap.isConnected,grid:S.ui&&S.ui.grid&&S.ui.grid.isConnected},adapter:window.UMParty2Scene.stats()}));
   if(kind==="bubbles"){const liveStage=document.querySelector("#stage"),liveBoard=liveStage&&liveStage.querySelector("[data-bubble-board]"),liveHost=liveBoard&&liveBoard.querySelector('[data-um-p2-host="bubbles"]');if(!liveBoard||S.ui.board!==liveBoard||!liveHost||!liveHost.isConnected||liveHost.parentElement!==liveBoard)throw new Error("Bubbles 3D host was not rebound after a full board redraw: "+JSON.stringify({liveBoard:!!liveBoard,stateBoardConnected:!!(S.ui&&S.ui.board&&S.ui.board.isConnected),stateBoardMatches:!!(liveBoard&&S.ui&&S.ui.board===liveBoard),hostParent:liveHost&&liveHost.parentElement&&liveHost.parentElement.getAttribute("data-bubble-board")}));}
   out.push({kind,rows:normalized.rows,cols:normalized.cols,items:normalized.items.length,models:stats.models,frames:stats.frames,canvas:!!instance.canvas,nativeNodes:nativeNodes.length});
  }
  return out;
 },kinds);
 if(result.length!==10)throw new Error("not all Party 2 scenes were accepted");
 if(errors.length)throw new Error("browser errors: "+errors.join(" | "));
 console.log("Party 2 Three.js r160 browser smoke passed:",JSON.stringify(result));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
