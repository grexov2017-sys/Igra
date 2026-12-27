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
 const gameplay=await page.evaluate(async()=>{
  const A=window.__UM_DEBUG__,out=[],sleep=ms=>new Promise(r=>setTimeout(r,ms));
  function assert(ok,msg){if(!ok)throw new Error(msg);}
  async function wait3d(S){for(let i=0;i<100&&!S.__um3dOverlay?.instance;i++)await sleep(50);assert(S.__um3dOverlay?.instance,"3D overlay did not mount for "+A.Play.type);return S.__um3dOverlay.instance;}
  function touch(instance,index){const p=instance.projectCell(index),canvas=instance&&instance.kind&&document.querySelector("#stage canvas.um-board3d-canvas");assert(canvas,"3D canvas missing");const hit=instance.hitCellAt(p.x,p.y);assert(hit===index,"projected touch target missed: "+JSON.stringify({kind:instance.kind,index,hit,point:p,rect:(()=>{const r=canvas.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};})()}));canvas.dispatchEvent(new PointerEvent("pointerup",{bubbles:true,clientX:p.x,clientY:p.y,pointerId:7,pointerType:"touch"}));}
  A.DB.set("um16.chess3d",1);A.Play.startFree("chess");await sleep(1200);
  let S=A.Play.state;assert(A.Play.type==="chess"&&S.ui.board,"chess scene not initialized");
  assert(document.querySelector("#stage .chess-board-host canvas"),"chess 3D board canvas missing");
  const e4=A.CH.findUci(S.pos,"e2e4");assert(e4!=null,"e2-e4 legal move missing");A.G.chess.tap(S,52);A.G.chess.tap(S,36);await sleep(900);
  assert(S.hist.length>=1,"chess move did not reach game state");out.push({game:"chess",move:S.hist.length,canvas:true});
  A.Play.startFree("checkers");await sleep(250);S=A.Play.state;let inst=await wait3d(S);
  const ck=A.CK.legal(S.pos)[0];assert(ck,"checkers has no legal opening move");touch(inst,ck.from);await sleep(80);touch(inst,ck.to);await sleep(180);
  assert(S.hist.length>=1,"checkers touch did not apply a legal move");out.push({game:"checkers",move:S.hist.length,touch:true});
  A.Play.startFree("backgammon");await sleep(250);S=A.Play.state;inst=await wait3d(S);
  const roll=Array.from(document.querySelectorAll("#stage button")).find(b=>b.textContent.includes("Бросить кости"));assert(roll,"backgammon dice control missing");for(let tries=0;tries<8&&!S.dice.length;tries++){roll.click();await sleep(80);}assert(S.dice.length>0,"backgammon dice did not roll");
  if(S.turn!==1){S.turn=1;S.opening=false;}inst=await wait3d(S);let from=S.p.findIndex(v=>v*S.turn>0);assert(from>=0,"backgammon current side has no checker");touch(inst,from);await sleep(100);
  assert(S.sel&&S.sel.from==="point","backgammon touch did not select a checker");out.push({game:"backgammon",dice:S.dice.length,selected:S.sel.idx});
  A.Play.startFree("solitaire");await sleep(250);S=A.Play.state;inst=await wait3d(S);
  touch(inst,0);await sleep(100);assert(S.sel&&S.sel.from==="col","solitaire touch did not select a face-up tableau card");out.push({game:"solitaire",selected:S.sel.idx});
  A.Play.startFree("mines");await sleep(250);S=A.Play.state;inst=await wait3d(S);
  touch(inst,0);await sleep(120);assert(S.placed&&S.opened>0,"mines first touch did not open a safe cell");assert(!S.g[0][0].m,"mines first 3x3 must be safe");out.push({game:"mines",opened:S.opened});
  A.Play.startFree("sea");await sleep(250);S=A.Play.state;A.G.sea.hint(S);A.G.sea.begin(S);await sleep(250);S=A.Play.state;inst=await wait3d(S);
  assert(S.phase==="battle","sea battle did not enter battle phase");touch(inst,0);await sleep(100);assert(S.shots>=1,"sea touch did not fire at opponent grid");out.push({game:"sea",shots:S.shots});
  A.Play.startFree("p15");await sleep(250);S=A.Play.state;inst=await wait3d(S);
  const blank=S.t.indexOf(0),n=S.n,br=Math.floor(blank/n),bc=blank%n,adj=[[br-1,bc],[br+1,bc],[br,bc-1],[br,bc+1]].find(([r,c])=>r>=0&&r<n&&c>=0&&c<n),idx=adj[0]*n+adj[1];
  touch(inst,idx);await sleep(100);assert(S.moves===1,"fifteen puzzle touch did not move an adjacent tile");out.push({game:"p15",moves:S.moves});
  A.Save.put();A.Stat.put();A.UM13.putProfile();A.DB.flushLocal();
  const persisted={save:!!localStorage.getItem("um11.save"),stat:!!localStorage.getItem("um11.stat"),profile:!!localStorage.getItem("um13.profile")};
  assert(persisted.save&&persisted.stat&&persisted.profile,"application progress records were not flushed to local storage");
  return {games:out,persisted};
 });
 if(gameplay.games.length!==7)throw new Error("Gameplay acceptance incomplete: "+JSON.stringify(gameplay));
 const bad=result.filter(x=>!x.canvas||x.width<100||x.height<100);
 if(bad.length)throw new Error("3D scenes failed to render: "+JSON.stringify(bad));
 if(errors.length)throw new Error("Browser errors: "+errors.join(" | "));
 console.log("Three.js r160 gameplay browser smoke passed:",JSON.stringify(gameplay),"; scene render:",result.map(x=>x.kind+" "+x.width+"x"+x.height).join(", "));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
