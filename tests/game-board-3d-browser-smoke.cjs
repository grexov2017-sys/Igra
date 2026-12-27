"use strict";
const {chromium}=require("playwright");
const path=require("node:path");
(async()=>{
 const file=process.env.PORTAL_FILE||"Hello World.html";
 const browser=await chromium.launch({headless:true,args:["--enable-webgl","--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"]});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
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
 const gameplay=await page.evaluate(async()=>{
  const A=window.__UM_DEBUG__,out=[],saved=[],sleep=ms=>new Promise(r=>setTimeout(r,ms));
  function assert(ok,msg){if(!ok)throw new Error(msg);}
  async function wait3d(S){for(let i=0;i<100&&!S.__um3dOverlay?.instance;i++)await sleep(50);assert(S.__um3dOverlay?.instance,"3D overlay did not mount for "+A.Play.type);return S.__um3dOverlay.instance;}
  async function touch(instance,index){const active=A.Play.state&&A.Play.state.__um3dOverlay&&A.Play.state.__um3dOverlay.instance||instance,p=active.projectCell(index),canvas=document.querySelector("#stage canvas.um-board3d-canvas");assert(canvas,"3D canvas missing");const hit=active.hitCellAt(p.x,p.y);assert(hit===index,"projected touch target missed: "+JSON.stringify({kind:active.kind,index,hit,point:p,connected:canvas.isConnected}));canvas.dispatchEvent(new PointerEvent("pointerup",{bubbles:true,clientX:p.x,clientY:p.y,pointerId:7,pointerType:"touch"}));await sleep(100);}
  async function checkMotion(instance,kind){const active=await wait3d(A.Play.state),a=active.motionSample();assert(a,"no animated subject meshes in "+kind);let z=a;for(let i=0;i<12&&z&&z.frame<=a.frame;i++){await sleep(120);z=active.motionSample();}assert(z&&z.frame>a.frame&&Math.abs(z.y-a.y)+Math.abs(z.rotation-a.rotation)>.000001&&!z.frameError,"3D animation did not advance cleanly for "+kind+": "+JSON.stringify({a,z,visibility:document.visibilityState,playType:A.Play.type,overlayDead:A.Play.state&&A.Play.state.__um3dOverlay&&A.Play.state.__um3dOverlay.dead,stats:active.stats()}));}
  async function checkVisibilityRecovery(instance,kind){const active=await wait3d(A.Play.state);let hidden=false;Object.defineProperty(document,"hidden",{configurable:true,get:()=>hidden});try{hidden=true;document.dispatchEvent(new Event("visibilitychange"));await sleep(100);const paused=active.motionSample();hidden=false;document.dispatchEvent(new Event("visibilitychange"));await sleep(220);const resumed=active.motionSample();assert(resumed&&resumed.frame>paused.frame&&!resumed.frameError,"3D render loop did not resume after visibility restoration for "+kind+": "+JSON.stringify({paused,resumed}));}finally{delete document.hidden;document.dispatchEvent(new Event("visibilitychange"));}}
  function persist(kind){A.Stat.hint(kind);A.DB.flushLocal();const raw=JSON.parse(localStorage.getItem("um11.stat")||"{}"),entry=raw.per&&raw.per[kind];assert(entry&&entry.h>0,"per-game statistics were not persisted for "+kind);saved.push(kind);}
  A.DB.set("um16.chess3d",1);A.Play.startFree("chess");await sleep(1200);
  let S=A.Play.state;assert(A.Play.type==="chess"&&S.ui.board,"chess scene not initialized");
  const chessCanvas=document.querySelector("#stage .chess-board-host canvas");assert(chessCanvas,"chess 3D board canvas missing");
  const e4=A.CH.findUci(S.pos,"e2e4");assert(e4!=null,"e2-e4 legal move missing");A.G.chess.tap(S,52);A.G.chess.tap(S,36);await sleep(900);
  assert(S.hist.length>=1,"chess move did not reach game state");persist("chess");out.push({game:"chess",move:S.hist.length,canvas:true});

  A.Play.startFree("checkers");await sleep(300);S=A.Play.state;let inst=await wait3d(S);
  let ck=A.CK.legal(S.pos)[0];assert(ck,"checkers has no legal opening move");
  await checkMotion(inst,"checkers");await touch(inst,ck.from);await touch(inst,ck.to);
  assert(S.hist.length>=1,"checkers 3D touch did not apply a legal move");
  for(let n=0;n<80&&S.thinking;n++)await sleep(100);
  assert(S.hist.length>=2&&!S.thinking,"checkers AI reply did not complete after the 3D move");
  persist("checkers");out.push({game:"checkers",moves:S.hist.length,touch:true});

  A.Play.startFree("backgammon");await sleep(300);S=A.Play.state;S.mode="local";S.p=Array(24).fill(0);S.p[0]=2;S.dice=[1];S.turn=1;S.opening=false;S.bar={1:0,"-1":0};S.off={1:0,"-1":0};S.sel=null;S.over=false;S.moves=0;A.G.backgammon.draw(S);inst=await wait3d(S);
  await checkMotion(inst,"backgammon");let beforeBg={p:S.p.slice(),moves:S.moves};await touch(inst,0);assert(S.sel&&S.sel.from==="point","backgammon 3D touch did not select the source point");await touch(inst,1);
  assert(S.moves===beforeBg.moves+1&&S.p[0]===1&&S.p[1]===1&&S.dice.length===0,"backgammon 3D touch did not execute a legal one-die move: "+JSON.stringify({beforeBg,after:{p:S.p,moves:S.moves,dice:S.dice}}));
  persist("backgammon");out.push({game:"backgammon",moves:S.moves,dice:S.dice.length});

  A.Play.startFree("solitaire");await sleep(300);S=A.Play.state;
  S.cols=[[{s:1,v:5,up:true}],[{s:0,v:6,up:true}],[],[],[],[],[]];S.stock=[];S.waste=[];S.found=[[],[],[],[]];S.sel=null;S.moves=0;S.score=0;A.G.solitaire.draw(S);inst=await wait3d(S);
  await checkMotion(inst,"solitaire");await touch(inst,0);assert(S.sel&&S.sel.from==="col","solitaire 3D touch did not select the face-up card");await touch(inst,1);
  assert(S.cols[0].length===0&&S.cols[1].length===2&&S.cols[1][1].v===5&&S.moves===1,"solitaire 3D touch did not complete the legal tableau move");
  persist("solitaire");out.push({game:"solitaire",moves:S.moves});

  A.Play.startFree("mines");await sleep(300);S=A.Play.state;inst=await wait3d(S);
  await touch(inst,0);assert(S.placed&&S.opened>0&&!S.g[0][0].m,"mines first 3D touch did not open the safe first cell");
  const mine=S.g.flatMap((row,r)=>row.map((cell,c)=>cell.m&&!cell.o&&!cell.f?{r,c}:null)).find(Boolean);assert(mine,"mines board has no unrevealed mine for flag test");
  S.flagMode=true;A.G.mines.draw(S);await touch(inst,mine.r*S.n+mine.c);assert(S.g[mine.r][mine.c].f&&S.flags>0,"mines 3D touch did not place a flag");
  await checkMotion(inst,"mines");await checkVisibilityRecovery(inst,"mines");persist("mines");out.push({game:"mines",opened:S.opened,flags:S.flags});

  A.Play.startFree("sea");await sleep(300);S=A.Play.state;A.G.sea.hint(S);A.G.sea.begin(S);await sleep(300);S=A.Play.state;inst=await wait3d(S);
  assert(S.phase==="battle","sea battle did not enter battle phase");await checkMotion(inst,"sea");const shots=S.shots||0;await touch(inst,0);assert(S.shots>=shots+1,"sea 3D touch did not fire at opponent grid");
  persist("sea");out.push({game:"sea",shots:S.shots});

  A.Play.startFree("p15");await sleep(300);S=A.Play.state;inst=await wait3d(S);
  const blank=S.t.indexOf(0),n=S.n,br=Math.floor(blank/n),bc=blank%n,adj=[[br-1,bc],[br+1,bc],[br,bc-1],[br,bc+1]].find(([r,c])=>r>=0&&r<n&&c>=0&&c<n),idx=adj[0]*n+adj[1];
  await checkMotion(inst,"p15");await touch(inst,idx);assert(S.moves===1,"fifteen puzzle 3D touch did not move an adjacent tile");
  persist("p15");out.push({game:"p15",moves:S.moves});

  A.Save.put();A.Stat.put();A.UM13.putProfile();A.DB.flushLocal();
  const persisted={save:!!localStorage.getItem("um11.save"),stat:!!localStorage.getItem("um11.stat"),profile:!!localStorage.getItem("um13.profile"),perGame:saved.slice()};
  assert(persisted.save&&persisted.stat&&persisted.profile&&saved.length===7,"application or per-game progress records were not flushed to local storage");
  return {games:out,persisted};
 });
 const result=await page.evaluate(async()=>{
  const kinds=["chess","checkers","backgammon","solitaire","mines","sea","p15"],out=[];
  for(const kind of kinds){
   const host=document.createElement("div");host.style.cssText="position:fixed;left:8px;top:8px;width:340px;height:340px;z-index:999999;background:#10182e";document.body.appendChild(host);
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
 if(gameplay.games.length!==7)throw new Error("Gameplay acceptance incomplete: "+JSON.stringify(gameplay));
 await page.reload({waitUntil:"domcontentloaded",timeout:60000});
 await page.waitForFunction(()=>window.__UM_DEBUG__&&window.UMBoard3D&&window.UMBoard3D.revision==="160",{timeout:30000});
 const reloaded=await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem("um11.stat")||"{}");const keys=["chess","checkers","backgammon","solitaire","mines","sea","p15"];return{keys,perGame:keys.map(k=>({game:k,hints:s.per&&s.per[k]&&s.per[k].h||0})),allSaved:keys.every(k=>s.per&&s.per[k]&&s.per[k].h>0)};});
 if(!reloaded.allSaved)throw new Error("Per-game progress records did not survive a full page reload: "+JSON.stringify(reloaded));
 const bad=result.filter(x=>!x.canvas||x.width<100||x.height<100);
 if(bad.length)throw new Error("3D scenes failed to render: "+JSON.stringify(bad));
 if(errors.length)throw new Error("Browser errors: "+errors.join(" | "));
 console.log("Three.js r160 gameplay browser smoke passed:",JSON.stringify(gameplay),"; scene render:",result.map(x=>x.kind+" "+x.width+"x"+x.height).join(", "));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
