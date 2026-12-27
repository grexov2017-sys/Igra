"use strict";
const {chromium}=require("playwright");
(async()=>{
 const file=process.env.PORTAL_FILE||"Hello World.html";
 const browser=await chromium.launch({headless:true,args:["--enable-webgl","--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"]});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true}),errors=[];
 page.on("pageerror",e=>errors.push(String(e)));
 page.on("requestfailed",r=>{if(/game-party3-3d\.js|three\.module\.js/.test(r.url()))errors.push("Party 3 request failed: "+r.url());});
 await page.route("**/*",route=>{const u=route.request().url();if(u.startsWith("http://127.0.0.1:8765/")||u.startsWith("data:")||u.startsWith("blob:")||u.startsWith("about:"))return route.continue();return route.abort();});
 await page.goto("http://127.0.0.1:8765/"+encodeURIComponent(file),{waitUntil:"domcontentloaded",timeout:60000});
 await page.waitForFunction(()=>window.__UM_PRELOAD__&&window.__UM_PRELOAD__.done&&window.UMParty3Scene&&window.UMParty3Scene.revision==="160-party3",{timeout:45000});
 await page.evaluate(async()=>await window.UMParty3Scene.ready);
 const kinds=["rebus","anagram","riddles","quiz","pattern","wordsearch","wordle","sudoku","cryptogram","g2048","hanoi","bulls","nono","schulte","stroop","cross","chain","react","coloring"];
 let result;try{result=await page.evaluate(async kinds=>{
  const A=window.__UM_DEBUG__,sleep=ms=>new Promise(r=>setTimeout(r,ms)),out=[];
  if(!A||!A.Play||!A.G)throw Error("debug game API unavailable");
  for(const kind of kinds){
   A.Play.startFree(kind);
   for(let i=0;i<100&&(!A.Play.state||(A.Play.stateType||A.Play.type)!==kind);i++)await sleep(50);
   if(!A.Play.state||(A.Play.stateType||A.Play.type)!==kind)throw Error("game did not start: "+kind);
   if(kind==="coloring"){for(let i=0;i<100&&!document.querySelector("#stage [data-coloring-picture]");i++)await sleep(50);const picture=document.querySelector("#stage [data-coloring-picture=\"1\"]");if(!picture)throw Error("Coloring album did not expose its first unlocked picture");picture.click();for(let i=0;i<100&&!document.querySelector("#stage [data-coloring-pan]");i++)await sleep(50);if(!document.querySelector("#stage [data-coloring-pan]"))throw Error("Coloring picture did not open its drawing viewport");}
   const S=A.Play.state;
   for(let i=0;i<100;i++){window.UMParty3Scene.refresh();if(S.__umP3Scene)break;await sleep(50);}
   if(!S.__umP3Scene)throw Error("Party 3 adapter did not attach: "+kind);
   let scene=null,st=null,rect=null,stage=document.getElementById("stage");for(let i=0;i<200;i++){window.UMParty3Scene.refresh();const candidate=S.__umP3Scene,host=candidate&&candidate.host,parent=host&&host.parentElement;if(candidate&&host&&host.isConnected&&parent&&stage&&stage.contains(parent)&&stage.contains(host)){const stats=candidate.stats();if(stats.frames>=2){scene=candidate;st=stats;rect=host.getBoundingClientRect();break;}}await sleep(50);}if(!scene){const candidate=S.__umP3Scene,host=candidate&&candidate.host,parent=host&&host.parentElement,stats=candidate&&candidate.stats();throw Error("Party 3 scene did not stabilize as a live host inside #stage: "+kind+" "+JSON.stringify({stage:!!stage,scene:!!candidate,host:!!host,connected:!!(host&&host.isConnected),parentInStage:!!(stage&&parent&&stage.contains(parent)),hostInStage:!!(stage&&host&&stage.contains(host)),target:parent&&{tag:parent.tagName,id:parent.id,cls:parent.className,rect:(()=>{const r=parent.getBoundingClientRect();return{w:r.width,h:r.height};})()},stats}));}
   const target=scene.host.parentElement,targetRect=target&&target.getBoundingClientRect();if(!stage||!target||!stage.contains(target))throw Error("Party 3 target is not a live element inside #stage: "+kind);if(kind==="coloring"&&!target.matches("[data-coloring-pan]"))throw Error("Coloring 3D scene must be scoped to its drawing viewport, not the full album card: "+(target.className||target.tagName));if(!st.renderer||st.frames<1||st.models<1||st.width<100||st.height<120||rect.width<100||rect.height<120||!targetRect||targetRect.width<100||targetRect.height<120)throw Error("zero-size/undersized Party 3 scene: "+kind+" "+JSON.stringify({stats:st,w:rect.width,h:rect.height,target:targetRect&&{w:targetRect.width,h:targetRect.height}}));
   if(getComputedStyle(scene.canvas).pointerEvents!=="none")throw Error("3D layer blocks touch: "+kind);
   const uiRoot=S.ui&&S.ui.root;if(uiRoot&&uiRoot!==stage){const fragment=document.createDocumentFragment();fragment.appendChild(uiRoot);window.UMParty3Scene.refresh();let recoveredScene=null;for(let i=0;i<80;i++){window.UMParty3Scene.refresh();const candidate=S.__umP3Scene,host=candidate&&candidate.host;if(stage.contains(uiRoot)&&host&&host.isConnected&&stage.contains(host)&&host.parentElement===candidate.host.parentElement){recoveredScene=candidate;break;}await sleep(50);}if(!stage.contains(uiRoot))throw Error("Party 3 failed to restore detached game root after DOM rerender: "+kind);if(!recoveredScene)throw Error("Party 3 scene host was not recovered after DOM rerender: "+kind);scene=recoveredScene;const recovered=scene.host.getBoundingClientRect();if(recovered.width<100||recovered.height<120)throw Error("Party 3 recovered host has invalid dimensions: "+kind+" "+recovered.width+"x"+recovered.height);}
   if(kind==="coloring"&&st.models>80)throw Error("Coloring 3D mobile model budget exceeded: "+st.models);out.push({kind,width:st.width,height:st.height,models:st.models,frames:st.frames,recovered:!!uiRoot});
  }
  return out;
 },kinds);}catch(e){throw new Error(String(e&&e.message||e)+" Browser errors: "+errors.join(" | "));}
 if(result.length!==19)throw Error("Expected 19 Party 3 scenes; got "+result.length);
 if(errors.length)throw Error("Browser errors: "+errors.join(" | "));
 console.log("Party 3 mobile browser smoke passed:",JSON.stringify(result));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
