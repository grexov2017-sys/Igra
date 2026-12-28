"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:"no-preference"});
 const page=await context.newPage(),pageErrors=[],consoleWarnings=[];
 const touch=await context.newCDPSession(page);
 await touch.send("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:1});
 async function touchDraw(rect,points){
  await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:rect.x+points[0][0],y:rect.y+points[0][1],id:1}]});
  for(const point of points.slice(1))await touch.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:rect.x+point[0],y:rect.y+point[1],id:1}]});
  await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 }
 async function waitForVisualIdle(timeout=7000,stableMs=450){
  await page.waitForFunction((stable)=>{
   const idle=()=>{
    const splash=document.getElementById("splash");
    if(splash&&getComputedStyle(splash).visibility!=="hidden")return false;
    const toast=document.getElementById("toast");
    if(toast&&toast.classList.contains("on"))return false;
    const fx=document.getElementById("fx");
    if(fx&&fx.width&&fx.height){
     const ctx=fx.getContext("2d");
     if(ctx){try{const pixels=ctx.getImageData(0,0,fx.width,fx.height).data,stepX=Math.max(1,Math.floor(fx.width/48)),stepY=Math.max(1,Math.floor(fx.height/48));for(let y=0;y<fx.height;y+=stepY)for(let x=0;x<fx.width;x+=stepX)if(pixels[(y*fx.width+x)*4+3]>16)return false;}catch(e){}}
    }
    return true;
   };
   return new Promise(resolve=>{
    let since=0;
    const check=()=>{
     if(!idle())since=0;
     else if(!since)since=performance.now();
     if(since&&performance.now()-since>=stable)resolve(true);
     else requestAnimationFrame(check);
    };
    check();
   });
  },stableMs,{timeout});
 }
 page.on("pageerror",e=>pageErrors.push(e.stack||e.message));
 page.on("console",m=>{if(m.type()==="warning"||m.type()==="error")consoleWarnings.push(m.type()+": "+m.text());});
 const origin="http://127.0.0.1:8765",entry=process.env.PORTAL_FILE||"Hello World.html";
 const screenshotSet=entry.includes("standalone")?"standalone":"multi";
 const screenshotDir=process.env.PORTAL_SCREENSHOT_DIR||"/tmp/portal-game-visual-review";
 fs.mkdirSync(screenshotDir,{recursive:true});
 const entryUrl=origin+"/"+entry.split("/").map(encodeURIComponent).join("/");
 await page.route("**/*",route=>{const url=new URL(route.request().url());if(url.protocol==="data:"||url.protocol==="blob:"||url.origin===origin||url.origin==="https://imlhbhmnmitryhonbqhl.supabase.co")return route.continue();return route.abort();});
 try{
  await page.goto(entryUrl,{waitUntil:"domcontentloaded",timeout:30000});
  await page.waitForFunction(()=>window.__UM_PRELOAD__&&(window.__UM_PRELOAD__.done||window.__UM_PRELOAD__.error),null,{timeout:35000});
  const preloadState=await page.evaluate(()=>({done:window.__UM_PRELOAD__&&window.__UM_PRELOAD__.done,error:window.__UM_PRELOAD__&&window.__UM_PRELOAD__.error,label:window.__UM_PRELOAD__&&window.__UM_PRELOAD__.label,pct:window.__UM_PRELOAD__&&window.__UM_PRELOAD__.pct,coreReady:window.__UM_PRELOAD__&&window.__UM_PRELOAD__.coreReady,assets:!!window.UMAssets,jigsaw:!!window.UMJigsawCatalog,slovolov:!!window.GameSlovolov}));
  assert.ok(preloadState.done,"mandatory startup gate failed: "+JSON.stringify(preloadState));
  const inboxUrls=await page.evaluate(()=>CFG.INBOX_URLS.slice());
  assert.deepEqual(inboxUrls,[],"private support inbox must not be downloaded to anonymous clients");
  await page.waitForFunction(()=>window.__UM_PORTAL_SHELL__&&document.querySelector("#umPortalNav"),null,{timeout:20000});
  await page.waitForFunction(()=>window.BraincoinEngine&&typeof window.BraincoinEngine.iconMarkup==="function",null,{timeout:5000});
  await waitForVisualIdle(20000);
  assert.equal(await page.locator("#um-global-friends").count(),1,"global Friends button is present in the portal header");
  await page.locator("#um-global-friends").click();
  await page.locator(".chesspro-ov").waitFor({state:"visible",timeout:7000});
  await page.locator(".chesspro-ov [data-r=x]").click();
  assert.deepEqual(pageErrors,[],"portal boot and Friends modal have no uncaught errors");
  assert.equal(await page.locator("#umPortalNav button").count(),6,"six portal destinations including Family Club");
  assert.equal(await page.evaluate(()=>Object.keys(META).length),40,"38 core games, Durak 3D and coloring are registered");
  async function nav(name){await page.locator("#umPortalNav button").filter({hasText:name}).click();}
  await nav("Игры");
  const search=page.locator('#stage input[aria-label="Поиск игр"]');
  await search.waitFor();
  assert.equal(await page.locator("#stage .um-game").count(),40,"catalogue contains 38 core games, Durak 3D and coloring");
  const cardMetrics=await page.locator("#stage .um-game").first().evaluate(x=>({height:x.getBoundingClientRect().height,icon:getComputedStyle(x.querySelector(".gico")).fontSize}));
  assert.ok(cardMetrics.height>=138,"game cards use the larger mobile layout");
  assert.ok(parseFloat(cardMetrics.icon)>=30,"game card icons are enlarged");
  assert.doesNotMatch(await page.locator("#stage").innerText(),/Mafia Poker Club|Mafia Durak Society|Poker · клубы|Дурак · клубы/,"Poker and the legacy Mafia Durak project are absent from active catalogue");
  await search.fill("Судоку");
  await page.waitForFunction(()=>document.querySelectorAll("#stage .um-game").length===1);
  assert.match(await page.locator("#stage [role=status]").first().innerText(),/1 из 40/);
  await search.fill("");
  await page.waitForFunction(()=>document.querySelectorAll("#stage .um-game").length===40);
  const favorite=page.locator("#stage .um-game-wrap").first().locator(".um-fav-toggle");
  await favorite.click();assert.equal(await favorite.getAttribute("aria-pressed"),"true");
  await page.waitForFunction(()=>{try{const a=JSON.parse(localStorage.getItem("umPortal.favoriteGames")||"[]");return Array.isArray(a)&&a.length>0;}catch(e){return false;}},null,{timeout:3000});
  const favoriteStored=await page.evaluate(()=>({db:DB.get("umPortal.favoriteGames",[]),local:localStorage.getItem("umPortal.favoriteGames"),ok:DB.ok}));
  assert.ok(favoriteStored.db.length>0,"favorite is written to the local DB before reload: "+JSON.stringify(favoriteStored));
  await nav("Магазин");
  await page.evaluate(()=>{window.UM13.profile.coins=1000;window.UM13.putProfile();});
  await page.waitForSelector("#stage #umShopWallet img.um-braincoin-inline",{timeout:3000});
  assert.equal(await page.locator("#stage #umShopWallet img.um-braincoin-inline").count(),1,"shop wallet renders the original gold Braincoin artwork");
  const shopTabs=await page.locator("#stage .um-filter button").allTextContents();
  assert.deepEqual(shopTabs,["Темы","Шахматные доски","Фигуры","Аватары","Рамки","Победы"],"only active cosmetic categories are listed");
  for(const category of shopTabs){
   await page.locator("#stage .um-filter button").filter({hasText:category}).click();
   assert.ok(await page.locator("#stage .um-game").count()>0,"shop category has items: "+category);
  }
  const shopText=await page.locator("#stage").innerText();
  assert.doesNotMatch(shopText,/Poker ·|Дурак ·|Рубашки карт|Столы/,"card-project cosmetics are not offered");
  await page.locator("#stage .um-filter button").filter({hasText:"Победы"}).click();
  assert.equal(await page.locator("#stage .um-game").count(),5,"victory cosmetics remain available");
  await page.locator("#stage .um-game").nth(1).click();
  await page.waitForFunction(()=>window.UM13.profile.unl["portal:victory:confetti"]===1);
  await page.waitForFunction(()=>{try{const p=JSON.parse(localStorage.getItem("um13.profile")||"null");return !!(p&&p.unl&&p.unl["portal:victory:confetti"]===1);}catch(e){return false;}},null,{timeout:5000});
  assert.equal(await page.evaluate(()=>window.UM13.profile.coins),890,"victory cosmetic spends its exact virtual price once");
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("um13.profile")||"{}").unl["portal:victory:confetti"]),1,"victory cosmetic ownership is flushed to local storage before reload");
  await nav("Ещё");
  assert.doesNotMatch(await page.locator("#stage").innerText(),/Mafia Poker Club|Mafia Durak Society/,"removed games are absent from More");
  await nav("Профиль");
  const name=page.locator("#umProfileName");await name.fill("Browser Smoke");await name.press("Enter");
  await page.waitForFunction(()=>document.querySelector("#stage .um-h1")?.innerText==="Browser Smoke");
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.__UM_PORTAL_SHELL__&&document.getElementById("umPortalNav"),null,{timeout:20000});
  await page.waitForFunction(()=>{const p=window.__UM_PRELOAD__,s=document.getElementById("splash"),a=document.getElementById("app");return !!(p&&p.done&&!p.error&&(!s||s.classList.contains("off")||getComputedStyle(s).visibility==="hidden")&&(!a||!a.hasAttribute("inert")));},null,{timeout:35000});
  await waitForVisualIdle(20000);
  await nav("Профиль");
  await page.waitForSelector("#stage #umProfileName",{timeout:5000});
  const profileText=await page.locator("#stage").innerText();
  assert.match(profileText,/Browser Smoke.*Конфетти/s,"profile name and victory cosmetic survive reload");
  assert.doesNotMatch(profileText,/Рубашки карт|Столы|Poker|Durak/,"removed card-game cosmetics are absent from the active profile");
  await nav("Игры");
  await page.setViewportSize({width:320,height:720});
  const keys=await page.evaluate(()=>ORDER.slice());
  assert.equal(keys.length,39,"38 core games plus the coloring album are launched");
  await page.evaluate(()=>DB.del("um17.story"));
  const failures=[];
  await page.evaluate(()=>{Save.d.name="Browser Smoke";Save.put();});
  await page.evaluate(()=>{const tracker={created:[],cleared:[],created500:[],cleared500:[]},nativeSet=window.setInterval.bind(window),nativeClear=window.clearInterval.bind(window),NativeWS=window.WebSocket,wsTracker={created:0};window.__portalIntervalTracker=tracker;window.setInterval=function(fn,ms){const id=nativeSet(fn,ms);if(Number(ms)===200)tracker.created.push(id);if(Number(ms)===500)tracker.created500.push(id);return id;};window.clearInterval=function(id){if(tracker.created.indexOf(id)>=0)tracker.cleared.push(id);if(tracker.created500.indexOf(id)>=0)tracker.cleared500.push(id);return nativeClear(id);};function TrackedWS(url,protocols){wsTracker.created++;return protocols===undefined?new NativeWS(url):new NativeWS(url,protocols);}TrackedWS.prototype=NativeWS.prototype;Object.setPrototypeOf(TrackedWS,NativeWS);window.WebSocket=TrackedWS;window.__cpWsTracker=wsTracker;});
  for(const key of keys){
   try{
    await page.evaluate(()=>Screens.games());
    await page.evaluate("window.__smokeGameKey = "+JSON.stringify(key));
    const gameName=await page.evaluate(()=>META[window.__smokeGameKey]?.n||window.__smokeGameKey);
    const launched=await page.evaluate(()=>{const key=window.__smokeGameKey,name=META[key]?.n||key,buttons=Array.from(document.querySelectorAll("#stage .um-game"));const b=buttons.find(x=>x.getAttribute("aria-label")==="Открыть игру "+name);if(!b)return false;b.click();return true;});
    if(!launched)failures.push(key+": catalogue launch button is missing");
    await page.waitForFunction(()=>Play.type===window.__smokeGameKey&&!!Play.state,{timeout:6000});
    const story=await page.evaluate(()=>!!document.getElementById("umStoryIntro"));
    if(story){const skip=page.locator("#umStoryIntro button").last();if(await skip.count())await skip.click();}
    const start=await page.evaluate(()=>({type:Play.type,stateType:Play.stateType,hasState:!!Play.state,fullscreen:document.body.classList.contains("fs")}));
    if(key==="solitaire"){
     const deal=await page.evaluate(()=>{const d=G.solitaire.gen(),all=[...d.stock,...d.cols.flat(),...d.waste,...d.found.flat()],ids=new Set(all.map(c=>c.s+":"+c.v));return{columns:d.cols.length,columnSizes:d.cols.map(c=>c.length),faceUp:d.cols.flat().filter(c=>c.up).length,stock:d.stock.length,waste:d.waste.length,foundations:d.found.length,cards:all.length,unique:ids.size,faceUpPerColumn:d.cols.every(c=>c.filter(x=>x.up).length===1&&c[c.length-1].up)};});
     if(deal.columns!==7||deal.columnSizes.some((n,i)=>n!==i+1)||deal.faceUp!==7||deal.stock!==24||deal.waste!==0||deal.foundations!==4||deal.cards!==52||deal.unique!==52||!deal.faceUpPerColumn)failures.push("solitaire deal invariants failed: "+JSON.stringify(deal));
    }
    if(key==="backgammon"){
     const rules=await page.evaluate(()=>window.UMBackgammonRules&&window.UMBackgammonRules.selfTest());
     if(!rules||!rules.passed)failures.push("backgammon move-search rules self-test failed: "+JSON.stringify(rules));
     const geometry=await page.evaluate(()=>{const g=window.UMRealismEngine.backgammonGeometry(680,360);return{count:g.length,mirrorX:g.every((p,i)=>Math.abs(p.x+g[Math.floor(i/12)*12+11-(i%12)].x-680)<1e-8),mirrorY:g.slice(0,12).every((p,i)=>Math.abs(p.base+g[i+12].base-360)<1e-8&&Math.abs(p.tip+g[i+12].tip-360)<1e-8)};});
     if(geometry.count!==24||!geometry.mirrorX||!geometry.mirrorY)failures.push("backgammon 24-point symmetry failed: "+JSON.stringify(geometry));
    }
    if(key==="solitaire"||key==="backgammon"){
     const tabletop=await page.evaluate(()=>{const kind=Play.type,root=document.querySelector('#stage [data-game-root="'+kind+'"]'),intro=root&&root.querySelector(":scope > .task:nth-child(2)"),board=document.querySelector('#stage [data-game-root="'+kind+'"] [data-sol-col]')?.closest("div")?.parentElement||document.querySelector('#stage [data-game-root="'+kind+'"] [data-bg-board]'),canvas=board&&board.querySelector(":scope > .um-tabletop-canvas"),r=board&&board.getBoundingClientRect();let variation=0;if(canvas&&canvas.width&&canvas.height){const x=canvas.getContext("2d"),p=x.getImageData(0,0,canvas.width,canvas.height).data;for(let i=0;i<Math.min(p.length,40000);i+=97)if(p[i]||p[i+1]||p[i+2])variation++;}return{kind,introHidden:!intro||getComputedStyle(intro).display==="none",tag:board&&board.getAttribute("data-um-renderer"),engine:board&&board.getAttribute("data-um-tabletop-engine"),canvas:!!canvas,canvasPosition:canvas&&getComputedStyle(canvas).position,width:canvas&&canvas.width,height:canvas&&canvas.height,boardWidth:r&&r.width,boardHeight:r&&r.height,variation};});
     if(!tabletop.introHidden||!tabletop.canvas||tabletop.canvasPosition!=="absolute"||tabletop.engine!=="1.0.0"||tabletop.tag!==key||!tabletop.width||!tabletop.height||tabletop.width*tabletop.height>3840*2160||tabletop.variation<10||(key==="backgammon"&&tabletop.boardHeight>Math.max(900,tabletop.boardWidth*3.2)))failures.push(key+": 4K adaptive tabletop texture renderer did not mount/render correctly or expanded the board layout: "+JSON.stringify(tabletop));
    }
    if(key===keys[0]){
     const pinch=await page.evaluate(()=>{
      const body=document.body,stage=document.getElementById("stage");
      const multi=new Event("touchmove",{cancelable:true});Object.defineProperty(multi,"touches",{value:[{},{}]});document.dispatchEvent(multi);
      const single=new Event("touchmove",{cancelable:true});Object.defineProperty(single,"touches",{value:[{}]});document.dispatchEvent(single);
      const gesture=new Event("gesturestart",{cancelable:true});document.dispatchEvent(gesture);
      return{immersive:body.classList.contains("um-game-immersive"),bodyTouch:getComputedStyle(body).touchAction,appTouch:getComputedStyle(document.getElementById("app")).touchAction,stageTouch:getComputedStyle(stage).touchAction,multiBlocked:multi.defaultPrevented,singleAllowed:!single.defaultPrevented,gestureBlocked:gesture.defaultPrevented};
     });
     if(!pinch.immersive||pinch.bodyTouch!=="pan-x pan-y"||pinch.appTouch!=="pan-x pan-y"||pinch.stageTouch!=="pan-x pan-y"||!pinch.multiBlocked||!pinch.singleAllowed||!pinch.gestureBlocked)failures.push("pinch zoom guard failed or single-finger interaction was blocked: "+JSON.stringify(pinch));
    }
    await page.waitForTimeout(100);
    /* Keep Snake alive while the generic visual-idle probe inspects overlays; an unattended snake correctly reaches the wall and ends its round. */
    if(key==="snake")await page.evaluate(()=>G.snake.pause(Play.state));
    if(key==="chess")await page.waitForFunction(()=>window.__portalIntervalTracker?.created.length>0,null,{timeout:5000});
    try{await waitForVisualIdle(7000);}catch(e){failures.push(key+": splash/toast/FX overlay did not clear before visual capture: "+e.message);}
    /* Snake stays paused until its focused lifecycle assertions; this prevents the visual-idle checks from consuming the round. */
    const rendered=await page.evaluate(()=>{
     const k=window.__smokeGameKey,stage=document.getElementById("stage"),spec=window.GAME_LOCKS&&GAME_LOCKS[k],tokens=spec?.classes||[];
     const special={rebus:"#game-rebus-root",riddles:"#game-riddles-root",gems:"#game-crystals-root",coloring:".card.rise"};
     const ownNodes=Array.from(stage.querySelectorAll("*")).filter(el=>el.getAttribute("data-game-root")===k||(special[k]&&el.matches(special[k]))||tokens.some(token=>String(el.className).indexOf(token)>=0));
     const ownUi=k==="coloring"?!!stage.querySelector(special.coloring):ownNodes.length>0;
     const visibleOwnUi=ownNodes.some(el=>{const r=el.getBoundingClientRect(),cs=getComputedStyle(el);return r.width>0&&r.height>0&&cs.display!=="none"&&cs.visibility!=="hidden"&&Number(cs.opacity)>0;});
     const visibleCanvases=Array.from(stage.querySelectorAll("canvas")).filter(el=>{const r=el.getBoundingClientRect(),cs=getComputedStyle(el);return r.width>0&&r.height>0&&cs.display!=="none"&&cs.visibility!=="hidden"&&Number(cs.opacity)>0;}).map(el=>({width:el.width,height:el.height,cssWidth:Math.round(el.getBoundingClientRect().width),cssHeight:Math.round(el.getBoundingClientRect().height)}));
     return{
      type:Play.type,stateType:Play.stateType,hasState:!!Play.state,ownUi,visibleOwnUi,visibleCanvases,
      fallback:stage.innerText.includes("Не удалось построить задание"),
      navHidden:!document.getElementById("umPortalNav")||document.getElementById("umPortalNav").hidden,immersive:document.body.classList.contains("um-game-immersive"),touchAction:getComputedStyle(document.body).touchAction,
      fullscreen:document.body.classList.contains("fs"),
      overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
      stageWidth:stage.getBoundingClientRect().width,stageText:stage.innerText.slice(0,160),stageClasses:Array.from(stage.querySelectorAll("[class]")).slice(0,18).map(el=>String(el.className))
     };
    });
    if(key==="jigsaw")await page.waitForFunction(()=>{const p=document.querySelector('#stage [data-game-root="jigsaw"] [data-piece-id]');return!!p&&p.getBoundingClientRect().width>1;});
    await page.screenshot({path:path.join(screenshotDir,screenshotSet+"-"+key+".png")});
    if(!start.hasState||start.type!==key||start.stateType!==key)failures.push(key+": game state failed to start "+JSON.stringify(start));
    if(!rendered.hasState||rendered.type!==key||rendered.stateType!==key)failures.push(key+": game state lost after render");
    if(!rendered.ownUi)failures.push(key+": game-specific UI marker is missing from #stage; text="+rendered.stageText+"; classes="+rendered.stageClasses.join("|"));
    if(!rendered.visibleOwnUi)failures.push(key+": game-specific visual root is hidden or has zero rendered size; visible canvases="+JSON.stringify(rendered.visibleCanvases));
    if(rendered.visibleCanvases.some(c=>c.width<1||c.height<1||c.cssWidth<1||c.cssHeight<1))failures.push(key+": visible canvas has invalid backing-store or CSS dimensions: "+JSON.stringify(rendered.visibleCanvases));
    if(rendered.fallback)failures.push(key+": fallback error shown");
    if(!rendered.navHidden)failures.push(key+": portal navigation visible during play");
     if(!rendered.immersive||rendered.touchAction!=="pan-x pan-y")failures.push(key+": immersive mode or pinch-zoom prevention is missing: "+JSON.stringify({immersive:rendered.immersive,touchAction:rendered.touchAction}));
    if(start.fullscreen||rendered.fullscreen)failures.push(key+": fullscreen activated without user action");
    if(rendered.overflow>1)failures.push(key+": horizontal overflow "+rendered.overflow+"px at 320px");
    if(rendered.stageWidth<280)failures.push(key+": game stage is unexpectedly narrow");
    if(key==="tictactoe"){
     const rules=await page.evaluate(()=>({
      row:UMTicTacToeRules.winner(["X","X","X",null,"O",null,null,null,null]),
      draw:UMTicTacToeRules.winner(["X","O","X","X","O","O","O","X","X"]),
      block:UMTicTacToeRules.bestMove(["X","X",null,"O",null,null,null,null,null],"O")
     }));
     if(rules.row!=="X"||rules.draw!=="draw"||rules.block!==2)failures.push("tictactoe: win/draw detection or AI threat blocking failed: "+JSON.stringify(rules));
     await page.locator("#stage .um-ttt-cell").nth(0).click();
     const aiMove=await page.evaluate(()=>({board:Play.state?.board?.slice(),mode:Play.state?.mode}));
     if(aiMove.mode!=="ai"||aiMove.board?.[0]!=="X"||aiMove.board.filter(x=>x==="O").length!==1)failures.push("tictactoe: human move did not trigger exactly one AI reply: "+JSON.stringify(aiMove));
     else{
      await page.locator('#stage [data-game-root="tictactoe"] button').filter({hasText:"Играть вдвоём"}).click();
      await page.locator("#stage .um-ttt-cell").nth(0).click();
      await page.locator("#stage .um-ttt-cell").nth(1).click();
      const local=await page.evaluate(()=>({board:Play.state?.board?.slice(),mode:Play.state?.mode}));
      if(local.mode!=="local"||local.board?.[0]!=="X"||local.board?.[1]!=="O"||local.board.filter(Boolean).length!==2)failures.push("tictactoe: local two-player turns did not alternate correctly: "+JSON.stringify(local));
     }
    }
    if(key==="backgammon"){
     const bgVisual=await page.evaluate(()=>{const s=Play.state,inst=s&&s.__um3dOverlay&&s.__um3dOverlay.instance,canvas=document.querySelector('#stage canvas.um-board3d-canvas'),r=canvas&&canvas.getBoundingClientRect(),stats=inst&&inst.stats?inst.stats():null;return{kind:inst&&inst.kind,stats,canvas:!!canvas,width:r&&r.width,height:r&&r.height};});
     if(bgVisual.kind!=="backgammon"||!bgVisual.canvas||bgVisual.stats?.cellCount!==24||bgVisual.stats?.objectCount<1||bgVisual.width<100||bgVisual.height<80)failures.push("backgammon: live 3D board must expose 24 playable points and checker models: "+JSON.stringify(bgVisual));
     const viewportBefore=await page.evaluate(()=>({width:innerWidth,height:innerHeight}));
     await page.setViewportSize({width:320,height:720});
     const compactBoard=await page.evaluate(()=>{const canvas=document.querySelector('#stage canvas.um-board3d-canvas'),r=canvas&&canvas.getBoundingClientRect();return{width:r&&r.width,height:r&&r.height,pageWidth:document.documentElement.scrollWidth,viewportWidth:document.documentElement.clientWidth};});
     if(!compactBoard.width||compactBoard.width>320||compactBoard.height<80||compactBoard.pageWidth>compactBoard.viewportWidth+1)failures.push("backgammon: 3D board canvas must fit the 320px mobile viewport: "+JSON.stringify(compactBoard));
     await page.setViewportSize(viewportBefore);
     const diceButton=page.locator('#stage [data-game-root="backgammon"] button').filter({hasText:"Бросить кости"});
     const tiedOpening=await page.evaluate(()=>{const old=Math.random;let values=[0.5,0.5];Math.random=function(){return values.length?values.shift():old();};const button=Array.from(document.querySelectorAll('#stage [data-game-root="backgammon"] button')).find(b=>b.textContent.includes("Бросить кости"));button.click();Math.random=old;return{opening:Play.state?.opening,dice:Play.state?.dice?.slice(),roll:Play.state?.openingRoll?.slice()};});
     if(!tiedOpening.opening||tiedOpening.dice.length!==0||tiedOpening.roll?.[0]!==tiedOpening.roll?.[1])failures.push("backgammon: equal opening dice must trigger a reroll: "+JSON.stringify(tiedOpening));
     const openingResult=await page.evaluate(()=>{const old=Math.random;let values=[0.99,0];Math.random=function(){return values.length?values.shift():old();};const button=Array.from(document.querySelectorAll('#stage [data-game-root="backgammon"] button')).find(b=>b.textContent.includes("Бросить кости"));button.click();Math.random=old;return{opening:Play.state?.opening,turn:Play.state?.turn,roll:Play.state?.openingRoll?.slice(),dice:Play.state?.dice?.slice()};});
     const rolled=openingResult.dice||[];
     if(rolled.length!==2||rolled[0]===rolled[1]||openingResult.opening!==false||openingResult.turn!==1)failures.push("backgammon: higher opening die must choose the first player and both opening dice must be used: "+JSON.stringify({rolled,openingResult}));
     if(rolled.length!==2&&rolled.length!==4)failures.push("backgammon: dice roll must produce two dice or four matching doubles: "+JSON.stringify(rolled));
     const rules=await page.evaluate(()=>UMBackgammonRules&&UMBackgammonRules.selfTest());
     if(!rules||!rules.passed)failures.push("backgammon: deterministic move-search checks failed: "+JSON.stringify(rules));
     await page.evaluate(()=>{const s=Play.state;s.mode="local";s.dice=[1];s.turn=1;G.backgammon.draw(s);});
     const points=page.locator('#stage [data-game-root="backgammon"] button[data-point-index]');
     const before=await page.evaluate(()=>({moves:Play.state?.moves,p:Play.state?.p?.slice(),dice:Play.state?.dice?.slice()}));
     await page.locator('#stage [data-game-root="backgammon"] button[data-point-index="0"]').first().evaluate(el=>el.click());await page.locator('#stage [data-game-root="backgammon"] button[data-point-index="1"]').first().evaluate(el=>el.click());
     const after=await page.evaluate(()=>({moves:Play.state?.moves,p:Play.state?.p?.slice(),dice:Play.state?.dice?.slice(),turn:Play.state?.turn}));
     if(after.moves!==before.moves+1||after.p?.[0]!==before.p[0]-1||after.p?.[1]!==before.p[1]+1||after.dice?.length!==0||after.turn!==-1)failures.push("backgammon: legal one-point move must consume exactly one die and pass to the local player: "+JSON.stringify({before,after}));
      await page.evaluate(()=>{const s=Play.state;if(s&&s.turn===-1)s.dice=[1];});
      await page.locator('#stage [data-game-root="backgammon"] button').filter({hasText:"👥 2 игрока"}).click();
      await page.waitForFunction(()=>Play.state?.moves>=2&&Play.state?.turn===1,{timeout:6000}).catch(()=>{});
      const aiReply=await page.evaluate(()=>({moves:Play.state?.moves,turn:Play.state?.turn,mode:Play.state?.mode,dice:Play.state?.dice?.slice(),warning:Play.state?.aiValidationWarning||"",log:Play.state?.log||"",type:Play.type,stateType:Play.stateType}));
      if(aiReply.moves<2||aiReply.turn!==1)failures.push("backgammon: AI did not complete its deterministic one-die reply: "+JSON.stringify(aiReply));
     await page.evaluate(()=>{const s=Play.state;s.mode="local";s.turn=1;s.p=Array(24).fill(0);s.p[23]=1;s.bar={1:0,"-1":0};s.off={1:14,"-1":0};s.dice=[1,6];s.sel=null;s.over=false;window.__bgForcedState=s;G.backgammon.draw(s);});
     await page.locator('#stage [data-game-root="backgammon"] button[data-point-index="23"]').evaluate(el=>el.click());
     await page.locator('#stage [data-game-root="backgammon"] button').filter({hasText:"Снять шашку"}).click();
     const forcedBearOff=await page.evaluate(()=>({off:window.__bgForcedState.off[1],moves:window.__bgForcedState.moves}));
     if(forcedBearOff.off!==15)failures.push("backgammon: when only one die can be used, the higher die must be enforced for bearing off: "+JSON.stringify(forcedBearOff));
    }
    if(key==="solitaire"){
     const before=await page.evaluate(()=>({stock:Play.state?.stock?.length,waste:Play.state?.waste?.length}));
     await page.locator('#stage [data-game-root="solitaire"] button').filter({hasText:"Колода"}).click();
     const dealt=await page.evaluate(()=>({stock:Play.state?.stock?.length,waste:Play.state?.waste?.length,faceUp:!!Play.state?.waste?.[Play.state.waste.length-1]?.up}));
     if(dealt.stock!==before.stock-1||dealt.waste!==before.waste+1||!dealt.faceUp)failures.push("solitaire: stock draw did not move one face-up card to waste: "+JSON.stringify({before,dealt}));
     await page.locator('#stage [data-game-root="solitaire"] button').filter({hasText:"Сброс"}).click();
     const selected=await page.evaluate(()=>({from:Play.state?.sel?.from,idx:Play.state?.sel?.idx,waste:Play.state?.waste?.length}));
     if(selected.from!=="waste"||selected.idx!==selected.waste-1)failures.push("solitaire: waste top card could not be selected: "+JSON.stringify(selected));
     await page.locator('#stage [data-game-root="solitaire"] button').filter({hasText:"Новая раздача"}).click();
     const reset=await page.evaluate(()=>({stock:Play.state?.stock?.length,waste:Play.state?.waste?.length,cols:Play.state?.cols?.length,moves:Play.state?.moves}));
     if(reset.stock!==24||reset.waste!==0||reset.cols!==7||reset.moves!==0)failures.push("solitaire: new deal did not reset a complete seven-column Klondike layout: "+JSON.stringify(reset));
      await page.evaluate(()=>{const s=Play.state;s.cols=[[{s:1,v:5,up:true}],[{s:0,v:6,up:true}],[],[],[],[],[]];s.stock=[];s.waste=[];s.found=[[],[],[],[]];s.sel=null;s.moves=0;s.score=0;G.solitaire.draw(s);});
      await page.locator('[data-game-root="solitaire"] [data-sol-col="0"][data-sol-idx="0"]').evaluate(el=>el.click());
      await page.locator('[data-game-root="solitaire"] [data-sol-col="1"][data-sol-idx="0"]').evaluate(el=>el.click());
      const legalMove=await page.evaluate(()=>({first:Play.state?.cols?.[0]?.length,second:Play.state?.cols?.[1]?.map(x=>x.v+":"+x.s),moves:Play.state?.moves}));
      if(legalMove.first!==0||JSON.stringify(legalMove.second)!==JSON.stringify(["6:0","5:1"])||legalMove.moves!==1)failures.push("solitaire: alternating-color descending tableau move was rejected: "+JSON.stringify(legalMove));
      await page.evaluate(()=>{const s=Play.state;s.cols=[[],[],[],[],[],[],[]];s.waste=[{s:0,v:1,up:true}];s.stock=[];s.found=[[],[],[],[]];s.sel=null;s.moves=0;G.solitaire.draw(s);});
      await page.locator('[data-game-root="solitaire"] button').filter({hasText:"Сброс"}).click();
      await page.locator('[data-game-root="solitaire"] button').filter({hasText:"Дом ♠"}).click();
      const foundation=await page.evaluate(()=>({waste:Play.state?.waste?.length,spades:Play.state?.found?.[0]?.map(x=>x.v),moves:Play.state?.moves}));
      if(foundation.waste!==0||JSON.stringify(foundation.spades)!==JSON.stringify([1])||foundation.moves!==1)failures.push("solitaire: Ace did not move from waste to its suit foundation: "+JSON.stringify(foundation));
    }
     if(key==="jigsaw"){
      await page.waitForFunction(()=>{const root=document.querySelector('#stage [data-game-root="jigsaw"]'),img=root?.querySelector('[data-jigsaw-board] > img'),status=root?.querySelector('[role="status"]');return!!(img&&img.complete&&img.naturalWidth>0)||!!(status&&status.textContent.includes("Фото ещё не загружено"));},null,{timeout:12000});
      const availability=await page.evaluate(()=>{const root=document.querySelector('#stage [data-game-root="jigsaw"]'),img=root?.querySelector('[data-jigsaw-board] > img'),status=root?.querySelector('[role="status"]'),pieces=Array.from(root?.querySelectorAll('button[data-piece-id]')||[]);return{loaded:!!img&&img.complete&&img.naturalWidth>0,source:!!img&&(img.getAttribute("src")?.startsWith("https://imlhbhmnmitryhonbqhl.supabase.co/storage/v1/object/public/game-assets/puzzles/")||img.getAttribute("src")?.startsWith("assets/generated-art/puzzles/")||img.getAttribute("src")?.startsWith("data:image/svg+xml;charset=utf-8,")),image:img?.naturalWidth||0,status:status?.textContent||"",enabled:pieces.filter(x=>!x.disabled).length,pieces:pieces.length,model:Play.state?.pieces?.length,n:Play.state?.n};});
      if(!availability.loaded){
       if(!availability.status.includes("Фото ещё не загружено")||availability.enabled!==0||availability.pieces!==availability.model)failures.push("jigsaw: unavailable server photo must lock all fragments without fake artwork: "+JSON.stringify(availability));
      }else{
       if(!availability.source||availability.image<1||availability.pieces!==availability.n*availability.n)failures.push("jigsaw: generated or server image did not preserve a playable puzzle: "+JSON.stringify(availability));
       const before=await page.evaluate(()=>({moves:Play.state?.moves,n:Play.state?.n,pieces:Play.state?.pieces?.map(x=>({id:x.id,x:x.x,y:x.y,group:x.group,placed:x.placed})),rules:!!window.UMJigsawRules}));
       const pieces=page.locator('#stage [data-game-root="jigsaw"] button[data-piece-id]');
       const texture=await pieces.evaluateAll(els=>{const svgs=els.map(el=>el.querySelector("svg")),images=svgs.map(el=>el&&el.querySelector("image")),clips=svgs.map(el=>el&&el.querySelector("clipPath path"));if(svgs.some(x=>!x)||images.some(x=>!x)||clips.some(x=>!x))return{ok:false,reason:"missing shaped SVG image or clip path",pieces:els.length};const href=images[0].getAttribute("href"),sameSource=images.every(x=>x.getAttribute("href")===href),offsets=new Set(images.map(x=>x.getAttribute("x")+":"+x.getAttribute("y"))).size===els.length,shaped=clips.every(x=>x.getAttribute("d").includes("C")&&x.getAttribute("d").endsWith("Z"));return{ok:sameSource&&offsets&&shaped,count:images.length,sameSource,offsets,shaped};});
       if(!texture.ok||!before.rules||before.pieces?.length!==before.n*before.n)failures.push("jigsaw: shaped image fragments, drag rules or complete piece model missing: "+JSON.stringify({texture,before}));
       const board=page.locator('#stage [data-game-root="jigsaw"] [data-jigsaw-board]');
       const first=before.pieces&&before.pieces[0];
       if(first){const piece=page.locator('#stage [data-game-root="jigsaw"] [data-piece-id="'+first.id+'"]'),box=await piece.boundingBox(),boardBox=await board.boundingBox(),cell=boardBox.width/before.n;await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(boardBox.x+(first.x+.5)*cell,boardBox.y+(first.y+.5)*cell,{steps:5});await page.mouse.up();}
       const after=await page.evaluate(()=>({moves:Play.state?.moves,pieces:Play.state?.pieces?.length}));
       if(after.pieces!==before.pieces?.length)failures.push("jigsaw: drag changed the number of puzzle pieces");
      }
     }
    if(key==="bubbles"){
     const bubbleRoot='#stage [data-game-root="bubbles"]';
     await page.evaluate(()=>{
      const s=Play.state;s.rows=Array.from({length:8},()=>Array(9).fill(null));for(let r=0;r<8;r++)s.rows[r][4]=2;
      s.ball=0;s.next=1;s.score=0;s.shots=0;s.missStreak=0;s.over=false;s.won=false;G.bubbles.draw(s);
     });
     const board=page.locator(bubbleRoot+' [data-bubble-board]');
     if(await board.count()!==1)failures.push("bubbles: interactive aiming board is missing");
     const aimMeta=await board.evaluate(el=>({touch:getComputedStyle(el).touchAction,trajectory:!!el.querySelector('[data-bubble-trajectory]'),cannon:!!el.querySelector('[data-bubble-cannon]'),cells:el.querySelectorAll('[data-bubble-cell]').length}));
     await page.evaluate(()=>{Play.state.rows[0][5]=2;G.bubbles.draw(Play.state);});
     const bubbleGeometry=await board.evaluate(el=>{const r=el.getBoundingClientRect(),a=el.querySelector('[data-bubble-cell="0:4"]').getBoundingClientRect(),b=el.querySelector('[data-bubble-cell="0:5"]').getBoundingClientRect(),c=el.querySelector('[data-bubble-cell="1:4"]').getBoundingClientRect();return{boardWidth:r.width,boardHeight:r.height,circleDelta:Math.abs(a.width-a.height),horizontal:Math.abs((b.left+b.width/2)-(a.left+a.width/2)),vertical:Math.abs((c.top+c.height/2)-(a.top+a.height/2))};});
     if(Math.abs(bubbleGeometry.boardWidth-bubbleGeometry.boardHeight)>2||bubbleGeometry.circleDelta>2||Math.abs(bubbleGeometry.vertical/bubbleGeometry.horizontal-0.87)>0.06)failures.push("bubbles: board and bubbles must keep circular hex-grid geometry: "+JSON.stringify(bubbleGeometry));
     await page.evaluate(()=>{Play.state.rows[0][5]=null;G.bubbles.draw(Play.state);});
     if(aimMeta.touch!=="none"||!aimMeta.trajectory||!aimMeta.cannon||aimMeta.cells!==8)failures.push("bubbles: board aim, trajectory, or bubble layout missing: "+JSON.stringify(aimMeta));
     await board.evaluate(el=>{const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height*.2;el.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,pointerId:1,clientX:x,clientY:y}));el.dispatchEvent(new PointerEvent("pointerup",{bubbles:true,pointerId:1,clientX:x,clientY:y}));});
     const projectile=board.locator("[data-bubble-projectile]");
     await projectile.waitFor({state:"visible",timeout:1000});
     const flightStart=await projectile.evaluate(el=>parseFloat(el.style.top));
     /* Capture the first advancing animation frame; a fixed 60ms delay can miss a fast projectile after it has already hit. */
     let flightSample={count:0,top:null};
     try{const sample=await page.waitForFunction(start=>{const el=document.querySelector('#stage [data-game-root="bubbles"] [data-bubble-projectile]');if(!el)return false;const top=parseFloat(el.style.top);return top<start-0.05?{count:1,top}:false;},flightStart,{timeout:500});flightSample=await sample.jsonValue();}catch(e){}
     if(flightSample.count!==1)failures.push("bubbles: animated projectile did not remain visible during its initial flight sample: "+JSON.stringify({flightStart,flightSample}));
     if(!(flightSample.top<flightStart-0.05))failures.push("bubbles: projectile position did not advance during the initial animation frames: "+JSON.stringify({flightStart,flightSample}));
     await page.waitForFunction(()=>Play.state?.shots===1,null,{timeout:6000});
     const blocked=await page.evaluate(()=>({shots:Play.state?.shots,filled:Play.state?.rows?.flat().filter(v=>v!=null).length,column:Play.state?.rows?.map(row=>row[4])}));
     if(blocked.shots!==1||blocked.filled!==9||blocked.column?.filter(v=>v===2).length!==8)failures.push("bubbles: a straight shot did not attach beside the occupied cluster: "+JSON.stringify(blocked));
     await page.evaluate(()=>{
      const s=Play.state;s.rows=Array.from({length:8},()=>Array(9).fill(null));s.rows[0][4]=0;s.rows[0][5]=0;s.rows[4][0]=2;
      s.ball=0;s.next=1;s.score=0;s.shots=0;s.missStreak=0;s.over=false;s.won=false;G.bubbles.draw(s);
     });
     await page.evaluate(()=>Play.state._bubbleShootAngle(-90));
     const popped=await page.evaluate(()=>({shots:Play.state?.shots,score:Play.state?.score,over:Play.state?.over,won:Play.state?.won,left:Play.state?.rows?.flat().filter(v=>v!=null).length,impact:document.querySelectorAll("[data-bubble-impact]").length,falling:document.querySelectorAll("[data-bubble-fall]").length}));
     if(popped.shots!==1||popped.score!==35||!popped.over||!popped.won||popped.left!==0)failures.push("bubbles: a deterministic three-color match did not clear the group and drop a disconnected island: "+JSON.stringify(popped));
     if(popped.impact!==1||popped.falling!==1)failures.push("bubbles: impact and detached-cluster fall effects were not rendered: "+JSON.stringify(popped));
     await page.evaluate(()=>{
      const s=Play.state;s.rows=Array.from({length:8},()=>Array(9).fill(null));s.rows[0][0]=2;
      s.ball=0;s.next=1;s.score=0;s.shots=0;s.missStreak=0;s.ceilingDrops=0;s.over=false;s.won=false;G.bubbles.draw(s);window.__bubbleRandom=Math.random;Math.random=()=>0.5;
     });
     for(const angle of [-145,-125,-105,-75,-55])await page.evaluate(a=>Play.state._bubbleShootAngle(a),angle);
     const ceiling=await page.evaluate(()=>{Math.random=window.__bubbleRandom;delete window.__bubbleRandom;return{shots:Play.state?.shots,missStreak:Play.state?.missStreak,ceilingDrops:Play.state?.ceilingDrops,over:Play.state?.over,rows:Play.state?.rows?.length};});
     if(ceiling.shots!==5||ceiling.ceilingDrops!==1||ceiling.missStreak!==0||ceiling.over||ceiling.rows!==8)failures.push("bubbles: five misses did not shift the ceiling down safely: "+JSON.stringify(ceiling));
     await page.evaluate(()=>{const s=Play.state;G.bubbles.draw(s);const b=document.querySelector('#stage [data-game-root="bubbles"] [data-bubble-board]'),r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height*.2;b.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,pointerId:2,clientX:x,clientY:y}));b.dispatchEvent(new PointerEvent("pointerup",{bubbles:true,pointerId:2,clientX:x,clientY:y}));window.__bubbleLifecycleState=s;});
     await page.waitForFunction(()=>window.__bubbleLifecycleState?._bubbleAnimation?.running===true,null,{timeout:3000});
     await page.evaluate(()=>G.bubbles.stop(window.__bubbleLifecycleState));
     const stopped=await page.evaluate(()=>({animation:!!window.__bubbleLifecycleState?._bubbleAnimation,projectile:!!window.__bubbleLifecycleState?._bubbleProjectile,effectTimer:window.__bubbleLifecycleState?._bubbleEffectsTimer}));
     if(stopped.animation||stopped.projectile||stopped.effectTimer)failures.push("bubbles: active projectile/animation resources were not released on stop: "+JSON.stringify(stopped));
     await page.evaluate(()=>G.bubbles.draw(Play.state));
    }
    if(key==="anagram"){
      const before=await page.evaluate(()=>({filled:Play.state?.rows?.[Play.state.act]?.slots?.filter(Boolean).length||0}));
      const letter=page.locator("#game-anagram-root .an-key:not(.is-used)").first();
      if(await letter.count()!==1)failures.push("anagram: letter bank is missing");
      else{
       await letter.click();
       await page.waitForFunction(n=>Play.state&&Play.state.rows[Play.state.act].slots.filter(Boolean).length===n+1,before.filled,{timeout:4000});
       const after=await page.evaluate(()=>({filled:Play.state?.rows?.[Play.state.act]?.slots?.filter(Boolean).length||0}));
       if(after.filled!==before.filled+1)failures.push("anagram: tapping a bank letter did not fill one answer cell: "+JSON.stringify({before,after}));
      }
     }
     if(key==="cryptogram"){
      const letter=await page.evaluate(()=>{const s=Play.state,ch=s?.inv?Object.keys(s.inv).find(x=>!s.done[x]):null;return ch?{ch,answer:s.inv[ch]}:{error:"no unresolved cipher letter"};});
      if(letter.error)failures.push("cryptogram: "+letter.error);
      else{
       const input=page.locator('#stage .cgi[aria-label="Буква для шифра '+letter.ch+'"]').first();
       await input.fill(letter.answer);
       await page.waitForFunction(ch=>!!Play.state?.done?.[ch],letter.ch,{timeout:3000});
       const entered=await page.evaluate(ch=>({done:!!Play.state?.done?.[ch],value:document.querySelector('#stage .cgi[aria-label="Буква для шифра '+ch+'"]')?.value}),letter.ch);
       if(!entered.done||entered.value!==letter.answer)failures.push("cryptogram: correct cipher letter was not accepted through the input: "+JSON.stringify({letter,entered}));
      }
     }
     if(key==="sea"){
      const before=await page.evaluate(()=>({phase:Play.state?.phase,ships:Play.state?.my?.ships?.length||0,cells:document.querySelectorAll("#stage .sea-grid .sea-cell").length}));
      if(before.phase!=="setup"||before.cells!==100)failures.push("sea: initial fleet placement board is missing: "+JSON.stringify(before));
      else{
       const seaTouch=await page.evaluate(()=>{const S=Play.state,inst=S&&S.__um3dOverlay&&S.__um3dOverlay.instance,canvas=document.querySelector("#stage canvas.um-board3d-canvas");if(!inst||inst.kind!=="sea"||!canvas)return{missing:true};const p=inst.projectCell(44),hit=inst.hitCellAt(p.x,p.y);canvas.dispatchEvent(new PointerEvent("pointerup",{bubbles:true,clientX:p.x,clientY:p.y,pointerId:11,pointerType:"touch"}));return{kind:inst.kind,hit,point:p};});
       if(seaTouch.missing||seaTouch.hit!==44)failures.push("sea: 3D touch did not hit the selected fleet-placement cell: "+JSON.stringify(seaTouch));
       await page.waitForFunction(()=>!!Play.state?.place,null,{timeout:3000});
       const seaConfirm=await page.evaluate(()=>{const S=Play.state,inst=S&&S.__um3dOverlay&&S.__um3dOverlay.instance,canvas=document.querySelector("#stage canvas.um-board3d-canvas");if(!inst||!canvas)return{missing:true};const p=inst.projectCell(44),hit=inst.hitCellAt(p.x,p.y);canvas.dispatchEvent(new PointerEvent("pointerup",{bubbles:true,clientX:p.x,clientY:p.y,pointerId:12,pointerType:"touch"}));return{kind:inst.kind,hit,point:p};});
       if(seaConfirm.missing||seaConfirm.hit!==44)failures.push("sea: second 3D touch did not confirm the fleet placement: "+JSON.stringify(seaConfirm));
       await page.waitForFunction(n=>Play.state?.my?.ships?.length===n+1,before.ships,{timeout:3000});
       const after=await page.evaluate(()=>({ships:Play.state?.my?.ships?.length||0,phase:Play.state?.phase}));
       if(after.ships!==before.ships+1||after.phase!=="setup")failures.push("sea: tapping an empty board cell did not place the selected ship: "+JSON.stringify({before,after}));
       else{
        const shipCell=await page.evaluate(()=>{const s=Play.state,cell=s.my.ships[0]?.cells?.[0];return cell?{index:cell[0]*10+cell[1],ships:s.my.ships.length,grid:s.my.grid.map(r=>r.slice())}:null;});
        const ownCell=shipCell&&page.locator("#stage .sea-side .sea-cell").nth(shipCell.index);
        const ownBox=ownCell&&await ownCell.boundingBox();
        if(!ownBox)failures.push("sea: could not locate a placed ship for pointercancel regression");
        else{
         const x=ownBox.x+ownBox.width/2,y=ownBox.y+ownBox.height/2;
         await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+4,y+4);
         await page.locator("#stage .sea-side .sea-grid").dispatchEvent("pointercancel",{pointerId:1,pointerType:"mouse",clientX:x+4,clientY:y+4});
         await page.mouse.up();await page.waitForTimeout(40);
         const cancelled=await page.evaluate(()=>({ships:Play.state?.my?.ships?.length,grid:Play.state?.my?.grid?.map(r=>r.slice()),down:Play.state?._pdown,phase:Play.state?.phase}));
         if(cancelled.ships!==shipCell.ships||JSON.stringify(cancelled.grid)!==JSON.stringify(shipCell.grid)||cancelled.down||cancelled.phase!=="setup")failures.push("sea: setup pointercancel changed or removed a placed ship: "+JSON.stringify(cancelled));
        }
        await page.locator("#stage .sea-ctrl button").first().click();
        await page.waitForFunction(()=>Play.state?.my?.ships?.length===10,null,{timeout:3000});
        await page.locator("#stage .sea-ctrl button").filter({hasText:"В бой"}).click();
        await page.waitForFunction(()=>Play.state?.phase==="battle"&&Play.state?.turn==="me",null,{timeout:3000});
        const enemyBox=await page.locator("#stage .sea-side .sea-cell").first().boundingBox();
        if(!enemyBox)failures.push("sea: enemy target cell is missing after battle start");
        else{
         const x=enemyBox.x+enemyBox.width/2,y=enemyBox.y+enemyBox.height/2;
         const shots=await page.evaluate(()=>Play.state?.shots||0);
         await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+4,y+4);
         await page.locator("#stage .sea-side .sea-grid").first().dispatchEvent("pointercancel",{pointerId:1,pointerType:"mouse",clientX:x+4,clientY:y+4});
         await page.mouse.up();await page.waitForTimeout(40);
         const cancelled=await page.evaluate(()=>({shots:Play.state?.shots||0,aiming:Play.state?.aiming,phase:Play.state?.phase,turn:Play.state?.turn}));
         if(cancelled.shots!==shots||cancelled.aiming||cancelled.phase!=="battle"||cancelled.turn!=="me")failures.push("sea: enemy pointercancel fired a shot or left the aiming state active: "+JSON.stringify({shots,cancelled}));
        }
       }
      }
     }
     if(key==="block"){
      const placement=await page.evaluate(()=>{
       const s=Play.state;if(!s)return{error:"block state missing"};
       const fits=(m,r,c)=>{for(let y=0;y<m.length;y++)for(let x=0;x<m[y].length;x++)if(m[y][x]&&(r+y<0||r+y>=10||c+x<0||c+x>=10||s.g[(r+y)*10+c+x]))return false;return true;};
       for(let ti=0;ti<s.tray.length;ti++){const p=s.tray[ti];if(!p||p.used)continue;
        for(let r=0;r<=10-p.m.length;r++)for(let c=0;c<=10-p.m[0].length;c++)if(fits(p.m,r,c))
         return{ti,r,c,h:p.m.length,w:p.m[0].length,score:s.score,filled:s.g.filter(Boolean).length};}
       return{error:"no legal initial tray placement"};});
      if(placement.error)failures.push("block: "+placement.error);
      else{
       await page.locator("#stage .bp-tray .bp-slot").nth(placement.ti).click();
       const center=(placement.r+Math.floor(placement.h/2))*10+placement.c+Math.floor(placement.w/2);
       await page.locator("#stage .bp .bp-cell").nth(center).click();
       await page.waitForFunction(p=>Play.state&&Play.state.score>p.score&&Play.state.g.filter(Boolean).length>p.filled,placement,{timeout:3000});
       const after=await page.evaluate(()=>({score:Play.state?.score,filled:Play.state?.g?.filter(Boolean).length}));
       if(after.score<=placement.score||after.filled<=placement.filled)failures.push("block: selected tray piece did not occupy board cells: "+JSON.stringify({placement,after}));
       const keyboard=await page.evaluate(()=>{const s=Play.state;if(!s)return null;const n=s.cur??0,r=(n/10)|0,c=n%10;let move=null;for(const [dr,dc,key] of [[0,1,"ArrowRight"],[1,0,"ArrowDown"],[0,-1,"ArrowLeft"],[-1,0,"ArrowUp"]]){const nr=r+dr,nc=c+dc;if(nr>=0&&nr<10&&nc>=0&&nc<10){move={from:n,to:nr*10+nc,key};break;}}const tray=s.tray.findIndex(p=>p&&!p.used);return move?{...move,tray}:null;});
       if(!keyboard)failures.push("block: no adjacent cursor cell or unused tray piece for keyboard test");
       else{
        await page.keyboard.press(keyboard.key);
        const moved=await page.evaluate(()=>Play.state?.cur);
        if(moved!==keyboard.to)failures.push("block: arrow key did not move the board cursor: "+JSON.stringify({keyboard,moved}));
        await page.keyboard.press(String(keyboard.tray+1));
        const selected=await page.evaluate(()=>Play.state?.sel);
        if(selected!==keyboard.tray)failures.push("block: number key did not select the available tray piece: "+JSON.stringify({keyboard,selected}));
        await page.keyboard.press("Escape");
        const cleared=await page.evaluate(()=>Play.state?.sel);
        if(cleared!==-1)failures.push("block: Escape did not clear the selected tray piece: "+JSON.stringify({keyboard,cleared}));
       }
      }
     }
     if(key==="wordsearch"){
      const target=await page.evaluate(()=>{
       const s=Play.state,p=s?.slv?.placed?.[0];
       return p?{word:p.word,size:s.slv.size,cells:p.cells,found:Object.keys(s._slvFound||{}).length}:{error:"first placed word is missing from the generated campaign"};
      });
      if(target.error)failures.push("wordsearch: "+target.error);
      else{
       const points=[];
       for(const [r,c] of target.cells){
        const cell=page.locator('#stage .slv-cell[data-r="'+r+'"][data-c="'+c+'"]');
        const rect=await cell.boundingBox();
        if(!rect){points.length=0;break;}
        points.push({x:rect.x+rect.width/2,y:rect.y+rect.height/2});
       }
       if(points.length!==target.cells.length)failures.push("wordsearch: a generated answer path has no visible touch cells");
       else{
        await touchDraw({x:0,y:0},points.map(point=>[point.x,point.y]));
        await page.waitForFunction(w=>!!Play.state?._slvFound?.[w],target.word,{timeout:3000});
        const found=await page.evaluate(w=>({saved:!!Play.state?._slvFound?.[w],done:document.querySelectorAll("#stage .slv-word.done").length,status:document.querySelector("#stage .slv-status")?.textContent||""}),target.word);
        if(!found.saved||found.done!==1)failures.push("wordsearch: pointer swipe did not find the generated word: "+JSON.stringify({target,found}));
       }
      }
      const controls=await page.evaluate(()=>Array.from(document.querySelectorAll("#stage .slv-actions button")).map(b=>{const r=b.getBoundingClientRect();return{text:b.textContent.trim(),x:r.x,y:r.y,w:r.width,h:r.height};}));
      const hintRect=controls.find(x=>x.text.includes("Подсказка")),resetRect=controls.find(x=>x.text.includes("Заново"));
      if(!hintRect||!resetRect)failures.push("wordsearch: hint/reset controls are missing: "+JSON.stringify(controls));
      else if(hintRect.x+hintRect.w>resetRect.x+1&&resetRect.x+resetRect.w>hintRect.x+1&&hintRect.y+hintRect.h>resetRect.y+1&&resetRect.y+resetRect.h>hintRect.y+1)failures.push("wordsearch: hint and reset touch targets overlap: "+JSON.stringify(controls));
      const reset=page.locator("#stage .slv-actions button").filter({hasText:"Заново"});
      await reset.click();
      await page.waitForFunction(()=>Play.state&&Object.keys(Play.state._slvFound||{}).length===0,{timeout:3000});
      const restored=await page.evaluate(()=>({found:Object.keys(Play.state?._slvFound||{}).length,done:document.querySelectorAll("#stage .slv-word.done").length,status:document.querySelector("#stage .slv-status")?.textContent||""}));
      if(restored.found!==0||restored.done!==0)failures.push("wordsearch: reset did not clear the found-word progress: "+JSON.stringify(restored));
      await page.locator("#stage .slv-actions button").filter({hasText:"Подсказка"}).click();
      await page.waitForFunction(()=>document.querySelectorAll("#stage .slv-cell.hint").length>0&&/Подсказка:/.test(document.querySelector("#stage .slv-status")?.textContent||""),{timeout:2000});
      const hinted=await page.evaluate(()=>({cells:document.querySelectorAll("#stage .slv-cell.hint").length,status:document.querySelector("#stage .slv-status")?.textContent||""}));
      if(hinted.cells<1||!hinted.status.includes("Подсказка"))failures.push("wordsearch: hint did not highlight the first letter of an unfound word: "+JSON.stringify(hinted));
     }
          if(key==="sudoku"){
     const sudokuUi=await page.evaluate(()=>{const g=document.querySelector("#stage .sd"),p=g?.parentElement,c=g?.closest(".card"),cell=g?.querySelector(".sdc"),r=cell?.getBoundingClientRect();return{cells:document.querySelectorAll("#stage .sd .sdc").length,width:g?.getBoundingClientRect().width||0,computed:g?getComputedStyle(g).width:"",inline:g?.style.width||"",parent:p?.getBoundingClientRect().width||0,card:c?.getBoundingClientRect().width||0,cardInline:c?.getAttribute("style")||"",stage:document.querySelector("#stage")?.clientWidth||0,cellWidth:r?.width||0,cellHeight:r?.height||0,zoom:getComputedStyle(document.body).zoom,transform:g?getComputedStyle(g).transform:""};});
     if(sudokuUi.cells!==81)failures.push("sudoku: expected an 81-cell board");
     if(sudokuUi.width<sudokuUi.stage*.78)failures.push("sudoku: board does not use enough of the available screen width (metrics="+JSON.stringify(sudokuUi)+")");
     if(Math.abs(sudokuUi.cellWidth-sudokuUi.cellHeight)>2)failures.push("sudoku: cells are not square (metrics="+JSON.stringify(sudokuUi)+")");
    }
    if(key==="sudoku"){
     const puzzle=await page.evaluate(()=>{
      const s=Play.state;if(!s)return{error:"sudoku state missing"};
      for(let r=0;r<9;r++)for(let c=0;c<9;c++)if(!s.fixed[r][c])return{r,c,answer:s.solution[r][c],before:s.grid[r][c],moves:s.hist.length};
      return{error:"no editable sudoku cell"};
     });
     if(puzzle.error)failures.push("sudoku: "+puzzle.error);
     else{
      await page.locator('#stage .sd .sdc').nth(puzzle.r*9+puzzle.c).click();
      await page.locator('#stage .pad button').filter({hasText:String(puzzle.answer)}).click();
      const entered=await page.evaluate(p=>({value:Play.state?.grid?.[p.r]?.[p.c],history:Play.state?.hist?.length}),puzzle);
      if(entered.value!==puzzle.answer||entered.history!==puzzle.moves+1)failures.push("sudoku: keypad entry did not write the selected cell: "+JSON.stringify({puzzle,entered}));
      else{
       const undo=page.locator('#stage .acts button').filter({hasText:"Отменить"});
       if(!(await undo.isEnabled()))failures.push("sudoku: undo did not become available after digit entry");
       else await undo.click();
       const restored=await page.evaluate(p=>({value:Play.state?.grid?.[p.r]?.[p.c],history:Play.state?.hist?.length}),puzzle);
       if(restored.value!==puzzle.before||restored.history!==puzzle.moves)failures.push("sudoku: undo did not restore the blank cell: "+JSON.stringify({puzzle,restored}));
       const keyboardCell=await page.evaluate(()=>{const s=Play.state;if(!s)return null;for(let r=0;r<9;r++)for(let c=0;c<8;c++)if(!s.fixed[r][c])for(let cc=c+1;cc<9;cc++)if(!s.fixed[r][cc])return{from:{r,c},to:{r,c:cc},answer:s.solution[r][cc],before:s.grid[r][cc],history:s.hist.length};return null;});
       if(!keyboardCell)failures.push("sudoku: no adjacent editable cells for keyboard navigation test");
       else{
        await page.locator("#stage .sd .sdc").nth(keyboardCell.from.r*9+keyboardCell.from.c).click();
        await page.keyboard.press("ArrowRight");
        const selected=await page.evaluate(()=>Play.state?.sel);
        if(selected?.r!==keyboardCell.to.r||selected?.c!==keyboardCell.to.c)failures.push("sudoku: ArrowRight did not select the next editable cell: "+JSON.stringify({keyboardCell,selected}));
        else{
         await page.keyboard.press(String(keyboardCell.answer));
         const keyboardEntered=await page.evaluate(p=>({value:Play.state?.grid?.[p.to.r]?.[p.to.c],history:Play.state?.hist?.length}),keyboardCell);
         if(keyboardEntered.value!==keyboardCell.answer||keyboardEntered.history!==keyboardCell.history+1)failures.push("sudoku: number key did not enter the selected cell: "+JSON.stringify({keyboardCell,keyboardEntered}));
         else{
          await page.keyboard.press("z");
          const keyboardRestored=await page.evaluate(p=>({value:Play.state?.grid?.[p.to.r]?.[p.to.c],history:Play.state?.hist?.length}),keyboardCell);
          if(keyboardRestored.value!==keyboardCell.before||keyboardRestored.history!==keyboardCell.history)failures.push("sudoku: keyboard Undo did not restore the blank cell: "+JSON.stringify({keyboardCell,keyboardRestored}));
         }
        }
       }
      }
     }
    }
    if(key==="cross"){
     const crossUi=await page.evaluate(()=>{const g=document.querySelector("#stage .cw"),black=document.querySelector("#stage .cwc.black"),open=document.querySelector("#stage .cwc:not(.black)");return{width:g?.getBoundingClientRect().width||0,stage:document.querySelector("#stage")?.clientWidth||0,black:!!black,open:!!open,blackColor:black?getComputedStyle(black).backgroundColor:"",openColor:open?getComputedStyle(open).backgroundColor:""};});
     if(crossUi.width<crossUi.stage*.72)failures.push("crossword: grid is too small for the available screen");
     if(!crossUi.black||!crossUi.open||crossUi.blackColor===crossUi.openColor)failures.push("crossword: blocked and writable cells are not visually distinct");

     const cell=await page.evaluate(()=>{const s=Play.state;if(!s)return{error:"crossword state missing"};for(let r=0;r<s.rows;r++)for(let c=0;c<s.cols;c++)if(s.grid[r][c]!==null&&!s.user[r][c])return{r,c,answer:s.grid[r][c]};return{error:"no empty writable crossword cell"};});
     if(cell.error)failures.push("crossword: "+cell.error);
     else{
      const selector='#stage .cw .cwc:not(.black) input[aria-label="Клетка '+(cell.r+1)+','+(cell.c+1)+'"]';
      await page.locator(selector).click();
      await page.locator(selector).fill(cell.answer);
      await page.waitForFunction(p=>Play.state?.user?.[p.r]?.[p.c]===p.answer,cell,{timeout:2000});
      const entered=await page.evaluate(p=>({value:Play.state?.user?.[p.r]?.[p.c],shown:document.querySelector('#stage .cw input[aria-label="Клетка '+(p.r+1)+','+(p.c+1)+'"]')?.value}),cell);
      if(entered.value!==cell.answer||entered.shown!==cell.answer)failures.push("crossword: letter entry did not update game state and UI: "+JSON.stringify({cell,entered}));
      else{
       await page.locator('#stage .acts button').filter({hasText:"Проверить"}).click();
       const toast=await page.locator("#toast").innerText().catch(()=>"");
       if(!toast.includes("Ошибок нет"))failures.push("crossword: correct entered letter was not accepted by the check action: "+toast);
      }
     }
    }
    if(key==="chess"){
     const more=page.locator('#stage .chesspro-tile[data-a="more"]');
     if(await more.count()!==1)failures.push("chess: ChessPro settings control is missing");
     else{
      await more.click();
      await page.locator('.chesspro-ov .chesspro-chip[data-lv="0"]').click();
     }
     const before=await page.evaluate(()=>({board:Array.from(Play.state.pos.b),hist:Play.state.hist.length,level:Play.state.level}));
     if(before.level!==0)failures.push("chess: selecting the beginner AI level did not update game state: "+JSON.stringify(before));
     else{
      await page.locator('#stage .b2-sq[data-sq="52"]').evaluate(el=>el.click());
      const selected=await page.evaluate(()=>({sel:Play.state?.sel,targets:Play.state?.targets?.map(m=>{const t=(m>>7)&127;return(t>>4)*8+(t&7);})||[],dots:document.querySelectorAll('#stage .b2-sq[data-sq="36"] .b2-dot').length}));
      if(selected.sel!==100||!selected.targets.includes(36)||selected.dots<1)failures.push("chess: selecting the e2 pawn did not expose the legal e4 destination: "+JSON.stringify(selected));
      else{
       await page.locator('#stage .b2-sq[data-sq="36"]').evaluate(el=>el.click());
       const playerMove=await page.evaluate(()=>({hist:Play.state?.hist?.length,thinking:Play.state?.thinking}));
       if(playerMove.hist!==1||!playerMove.thinking)failures.push("chess: e2-e4 did not start the AI reply: "+JSON.stringify(playerMove));
       else{
        await page.waitForFunction(()=>Play.state&&Play.state.hist.length>=2&&!Play.state.thinking,{timeout:30000});
        const afterAI=await page.evaluate(()=>({hist:Play.state?.hist?.length,undo:Play.state?._cp?.undo?.length,thinking:Play.state?.thinking}));
        if(afterAI.hist<2||afterAI.thinking||afterAI.undo!==2)failures.push("chess: AI did not complete its reply or preserve both pair-undo snapshots: "+JSON.stringify(afterAI));
        else{
         await page.locator('#stage .chesspro-tile[data-a="undo"]').click();
         const restored=await page.evaluate(()=>({hist:Play.state?.hist?.length,undo:Play.state?._cp?.undo?.length,board:Array.from(Play.state.pos.b),e2:!!document.querySelector('#stage .b2-sq[data-sq="52"] .b2-pc svg'),e4:!!document.querySelector('#stage .b2-sq[data-sq="36"] .b2-pc svg')}));
         if(restored.hist!==0||restored.undo!==0||JSON.stringify(restored.board)!==JSON.stringify(before.board)||!restored.e2||restored.e4)failures.push("chess: undo did not restore the initial board after the AI reply: "+JSON.stringify(restored));
        }
       }
      }
     }
    }
    if(key==="checkers"){
     await page.locator("#stage .seg button").first().click();
     const before=await page.evaluate(()=>{const s=Play.state,legal=CheckersCore.legal(s.pos);return{board:Array.from(s.pos.b),hist:s.hist.length,move:legal.length?{from:legal[0].from,to:legal[0].to}:null,thinking:s.thinking};});
     if(!before.move)failures.push("checkers: initial position has no legal white move");
     else{
      await page.locator('#stage .b2-sq[data-sq="'+before.move.from+'"]').evaluate(el=>el.click());
      const selected=await page.evaluate(()=>({sel:Play.state?.sel,targets:Play.state?.targets?.map(m=>m.to)||[]}));
      if(selected.sel!==before.move.from||!selected.targets.includes(before.move.to))failures.push("checkers: selecting a piece did not expose its legal destination: "+JSON.stringify({before,selected}));
      else{
       await page.locator('#stage .b2-sq[data-sq="'+before.move.to+'"]').evaluate(el=>el.click());
       const playerMove=await page.evaluate(()=>({hist:Play.state?.hist?.length,thinking:Play.state?.thinking}));
       if(playerMove.hist!==1||!playerMove.thinking)failures.push("checkers: legal player move did not start the AI reply: "+JSON.stringify(playerMove));
       else{
        await page.waitForFunction(()=>Play.state&&Play.state.hist.length>=2&&!Play.state.thinking,{timeout:30000});
        const afterAI=await page.evaluate(()=>({hist:Play.state?.hist?.length,thinking:Play.state?.thinking}));
        if(afterAI.hist<2||afterAI.thinking)failures.push("checkers: AI did not complete its reply: "+JSON.stringify(afterAI));
        else{
         await page.locator("#stage .acts button").filter({hasText:"↩️ Ход"}).click();
         const restored=await page.evaluate(()=>({hist:Play.state?.hist?.length,board:Array.from(Play.state.pos.b)}));
         if(restored.hist!==0||JSON.stringify(restored.board)!==JSON.stringify(before.board))failures.push("checkers: undo did not restore the initial board after the AI reply");
        }
       }
      }
     }
    }
    if(key==="tetris"){
     const tetrisUi=await page.evaluate(()=>({labels:Array.from(document.querySelectorAll("#stage .tz-ctl button")).map(b=>b.innerText),align:getComputedStyle(document.querySelector("#stage .tz-b")).alignItems,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth}));
     for(const label of ["Влево","Поворот","Вправо","Уронить"])if(!tetrisUi.labels.some(x=>x.includes(label)))failures.push("tetris: missing touch label "+label);
     if(tetrisUi.align!=="center")failures.push("tetris: board is not vertically centered");
     if(tetrisUi.overflow>1)failures.push("tetris: control layout overflows mobile viewport");
     const initialX=await page.evaluate(()=>Play.state?.cur?.x);
     if(typeof initialX!=="number")failures.push("tetris: active piece is missing before touch movement");
     else{
      await page.locator('#stage .tz-ctl button[aria-label="Влево"]').click();
      let movedX=await page.evaluate(()=>Play.state?.cur?.x);
      if(movedX===initialX){
       await page.locator('#stage .tz-ctl button[aria-label="Вправо"]').click();
       movedX=await page.evaluate(()=>Play.state?.cur?.x);
       if(movedX===initialX)failures.push("tetris: neither horizontal touch control moved the active piece");
       else await page.locator('#stage .tz-ctl button[aria-label="Влево"]').click();
      }else await page.locator('#stage .tz-ctl button[aria-label="Вправо"]').click();
      const restoredX=await page.evaluate(()=>Play.state?.cur?.x);
      if(restoredX!==initialX)failures.push("tetris: opposite touch control did not restore the piece column");
      const keyboardX=await page.evaluate(()=>Play.state?.cur?.x);
      const key=keyboardX>0?"ArrowLeft":"ArrowRight",opposite=keyboardX>0?"ArrowRight":"ArrowLeft",expected=keyboardX>0?keyboardX-1:keyboardX+1;
      await page.keyboard.press(key);
      await page.waitForFunction(x=>Play.state?.cur?.x===x,expected,{timeout:1800});
      await page.keyboard.press(opposite);
      await page.waitForFunction(x=>Play.state?.cur?.x===x,keyboardX,{timeout:1800});
      const keyboardRestored=await page.evaluate(()=>Play.state?.cur?.x);
      if(keyboardRestored!==keyboardX)failures.push("tetris: keyboard arrow controls did not restore the active piece column");
     }
    }
    if(key==="g2048"){
     const before=await page.evaluate(()=>({grid:JSON.stringify(Play.state?.grid),moves:Play.state?.moves}));
     let moved=false;
     for(const label of ["Ход ◀","Ход ▲","Ход ▶","Ход ▼"]){
      await page.locator("#stage button[aria-label=\""+label+"\"]").click();
      const moves=await page.evaluate(()=>Play.state?.moves);
      if(moves>before.moves){moved=true;break;}
     }
     if(!moved)failures.push("2048: no direction button produced a legal tile move");
     else{
      const undo=page.locator("#stage .acts button").filter({hasText:"Отменить ход"});
      if(!(await undo.isEnabled()))failures.push("2048: undo did not become available after a move");
      else await undo.click();
      const restored=await page.evaluate(()=>({moves:Play.state?.moves,grid:JSON.stringify(Play.state?.grid)}));
      if(restored.moves!==before.moves||restored.grid!==before.grid)failures.push("2048: undo did not restore the original board: "+JSON.stringify(restored));
     }
     let keyboardMoved=false;
     for(const keyName of ["ArrowLeft","ArrowUp","ArrowRight","ArrowDown"]){
      await page.keyboard.press(keyName);
      if(await page.evaluate(()=>Play.state?.moves)>before.moves){keyboardMoved=true;break;}
     }
     if(!keyboardMoved)failures.push("2048: no arrow key produced a legal tile move");
     else{
      await page.locator("#stage .acts button").filter({hasText:"Отменить ход"}).click();
      const keyboardRestored=await page.evaluate(()=>({moves:Play.state?.moves,grid:JSON.stringify(Play.state?.grid)}));
      if(keyboardRestored.moves!==before.moves||keyboardRestored.grid!==before.grid)failures.push("2048: keyboard move undo did not restore the original board: "+JSON.stringify(keyboardRestored));
     }
    }
    if(key==="mines"){
     await page.locator('#stage button[aria-label="Клетка 1,1"]').evaluate(el=>el.click());
     const first=await page.evaluate(()=>({placed:Play.state?.placed,opened:Play.state?.opened,over:Play.state?.over,safe:!!Play.state&&!Play.state.g[0][0].m&&Play.state.g[0][0].o}));
     if(!first.placed||first.opened<1||first.over||!first.safe)failures.push("mines: first-click safety or safe-cell opening failed: "+JSON.stringify(first));
     const mine=await page.evaluate(()=>{
      const s=Play.state;if(!s)return null;
      for(let r=0;r<s.n;r++)for(let c=0;c<s.n;c++)if(s.g[r][c].m&&!s.g[r][c].o&&!s.g[r][c].f)return{r,c};
      return null;
     });
     if(!mine)failures.push("mines: no unrevealed mine cell is available for flag interaction");
     else{
      await page.locator("#stage .acts button").first().click();
      await page.locator('#stage button[aria-label="Клетка '+(mine.r+1)+','+(mine.c+1)+'"]').evaluate(el=>el.click());
      const flagged=await page.evaluate(p=>({flags:Play.state?.flags,marked:!!Play.state?.g[p.r]?.[p.c]?.f}),mine);
      if(flagged.flags!==1||!flagged.marked)failures.push("mines: flag mode did not mark the selected mine: "+JSON.stringify(flagged));
     }
     const keyboard=await page.evaluate(()=>{const s=Play.state;if(!s)return null;const n=s.n,r=(s.cur/n)|0,c=s.cur%n;for(const [dr,dc,key] of [[0,1,"ArrowRight"],[1,0,"ArrowDown"],[0,-1,"ArrowLeft"],[-1,0,"ArrowUp"]]){const nr=r+dr,nc=c+dc;if(nr>=0&&nr<n&&nc>=0&&nc<n)return{from:s.cur,to:nr*n+nc,key};}return null;});
     if(!keyboard)failures.push("mines: no adjacent cell available for keyboard cursor test");
     else{
      await page.keyboard.press(keyboard.key);
      const selected=await page.evaluate(()=>Play.state?.cur);
      if(selected!==keyboard.to)failures.push("mines: arrow key did not move the cursor: "+JSON.stringify({keyboard,selected}));
     }
    }
    if(key==="memory"){
     await page.waitForFunction(()=>Play.type!=="memory"||Play.state?.peek===false,null,{timeout:5000});
     const pair=await page.evaluate(()=>{
      const s=Play.state;if(!s||s.peek)return{error:"memory preview has not ended"};
      for(let i=0;i<s.cards.length;i++)for(let j=i+1;j<s.cards.length;j++)if(s.cards[i].e===s.cards[j].e&&!s.cards[i].d&&!s.cards[j].d)return{first:i,second:j,found:s.found,moves:s.moves};
      return{error:"no unmatched pair exists"};
     });
     if(pair.error)failures.push("memory: "+pair.error);
     else{
      await page.locator('#stage button[aria-label="Карточка '+(pair.first+1)+'"]').click();
      await page.locator('#stage button[aria-label="Карточка '+(pair.second+1)+'"]').click();
      const after=await page.evaluate(()=>({found:Play.state?.found,moves:Play.state?.moves,first:Play.state?.cards?.find(c=>c.d===true)?.d}));
      if(after.found!==pair.found+1||after.moves!==pair.moves+1)failures.push("memory: matching pair did not resolve through card taps: "+JSON.stringify({pair,after}));
     }
    }
    if(key==="wordle"){
     const dictionarySelector='#stage .wl-card .acts button[title="Словарь игры"]';
     const dictionaryCount=await page.locator(dictionarySelector).count();
     if(dictionaryCount!==1)failures.push("wordle: dictionary adapters must mount exactly one shared button, found "+dictionaryCount);
     else{
      await page.locator(dictionarySelector).first().evaluate(button=>button.remove());
      try{await page.waitForFunction(()=>document.querySelectorAll('#stage .wl-card .acts button[title="Словарь игры"]').length===1,null,{timeout:1500});}
      catch(e){failures.push("wordle: MutationObserver did not restore exactly one dictionary button after DOM removal: "+String(e));}
      const restored=await page.locator(dictionarySelector).count();
      if(restored!==1)failures.push("wordle: dictionary button observer restored an incorrect number of controls: "+restored);
     }
     const target=await page.evaluate(()=>Play.state?.target||"");
     if(!/^[А-Я]{5}$/.test(target))failures.push("wordle: generated target is not a five-letter Russian word: "+target);
     else{
      for(const ch of target){
       await page.locator("#stage .wlk button.wlkey").filter({hasText:new RegExp("^"+ch+"$")}).click();
      }
      await page.locator("#stage .wlk button.wlkey").filter({hasText:"Ввод"}).click();
      await page.waitForFunction(()=>Play.state?.won===true,{timeout:5000});
      const won=await page.evaluate(()=>({won:Play.state?.won,row:Play.state?.row,guess:Play.state?.rows?.[0]?.join("")}));
      if(!won.won||won.guess!==target||won.row!==1)failures.push("wordle: correct target submission did not win through on-screen keyboard: "+JSON.stringify(won));
     }
    }
    if(key==="bulls"){
     await page.waitForFunction(()=>Play.stateType==="bulls"&&!Play.lock&&!Play._won&&Play.state?.cur?.length===Play.state?.len,null,{timeout:5000});
     const secret=await page.evaluate(()=>Play.state?.secret||"");
     if(!/^[0-9]{3,5}$/.test(secret))failures.push("bulls: generated secret code is invalid: "+secret);
     else{
      for(let i=0;i<secret.length;i++){
       const input=page.locator('#stage .blg input[aria-label="Цифра '+(i+1)+'"]');
       await input.click();
       await input.pressSequentially(secret[i]);
      }
      const entered=await page.evaluate(()=>({cur:Play.state?.cur?.join(""),lock:Play.lock,active:Play.stateType}));
      if(entered.cur!==secret)failures.push("bulls: on-screen digit inputs did not update the active game state: "+JSON.stringify({secret,entered}));
      else{
       await page.locator("#stage .acts button").filter({hasText:"Проверить"}).last().click();
       await page.waitForFunction(()=>Play.state?.tries===1||Play.state?.over===true,null,{timeout:3000});
       const won=await page.evaluate(()=>({over:Play.state?.over,tries:Play.state?.tries,rows:Play.state?.rows?.length,guess:Play.state?.rows?.[0]?.g,len:Play.state?.len,lock:Play.lock}));
       if(!won.over||won.tries!==1||won.rows!==1||won.guess!==secret)failures.push("bulls: correct code did not complete the round after one UI submission: "+JSON.stringify(won));
      }
     }
    }
    if(key==="maze"){
     const move=await page.evaluate(()=>{const s=Play.state?.mz;if(!s)return{error:"maze state missing"};for(const [dr,dc,key] of [[-1,0,"ArrowUp"],[1,0,"ArrowDown"],[0,-1,"ArrowLeft"],[0,1,"ArrowRight"]]){const nr=s.pr+dr,nc=s.pc+dc;if(nr>=0&&nr<s.n&&nc>=0&&nc<s.n&&s.g[nr][nc]===0)return{key,moves:s.moves,pr:s.pr,pc:s.pc};}return{error:"no legal adjacent floor cell"};});
     if(move.error)failures.push("maze: "+move.error);
     else{
      await page.keyboard.press(move.key);
      const after=await page.evaluate(()=>({moves:Play.state?.mz?.moves,pr:Play.state?.mz?.pr,pc:Play.state?.mz?.pc}));
      if(after.moves!==move.moves+1||(after.pr===move.pr&&after.pc===move.pc))failures.push("maze: legal arrow-key move did not advance the player: "+JSON.stringify({move,after}));
     }
    }
    if(key==="stroop"){
     const before=await page.evaluate(()=>{const s=Play.state?.st;if(!s)return{idx:undefined,ok:undefined,err:undefined};/* Keep the smoke tap deterministic: earlier catalog/game checks can outlive a short Stroop round timer. */s.per=Math.max(s.per||0,60000);s.t0=Date.now();return{idx:s.idx,ok:s.okc,err:s.err};});
     const options=page.locator("#stage .st-o");
     if(await options.count()!==4)failures.push("stroop: expected four visible answer buttons");
     else{
      await options.first().click();
      await page.waitForFunction(p=>{const s=Play.state?.st;return s&&(s.idx>p.idx||s.over===true);},before,{timeout:3000});
      const after=await page.evaluate(()=>({idx:Play.state?.st?.idx,ok:Play.state?.st?.okc,err:Play.state?.st?.err}));
      if(after.idx!==before.idx+1||after.ok+after.err!==before.ok+before.err+1)failures.push("stroop: visible answer tap did not resolve exactly one round: "+JSON.stringify({before,after}));
      const keyboardBefore=await page.evaluate(()=>({idx:Play.state?.st?.idx,ok:Play.state?.st?.okc,err:Play.state?.st?.err}));
      await page.keyboard.press("1");
      await page.waitForFunction(p=>{const s=Play.state?.st;return s&&(s.idx===p.idx+1||s.over===true);},keyboardBefore,{timeout:3000});
      const keyboardAfter=await page.evaluate(()=>({idx:Play.state?.st?.idx,ok:Play.state?.st?.okc,err:Play.state?.st?.err}));
      if(keyboardAfter.idx!==keyboardBefore.idx+1||keyboardAfter.ok+keyboardAfter.err!==keyboardBefore.ok+keyboardBefore.err+1)failures.push("stroop: numeric keyboard answer did not resolve exactly one round: "+JSON.stringify({keyboardBefore,keyboardAfter}));
     }
    }
    if(key==="hanoi"){
     const move=await page.evaluate(()=>{
      const s=Play.state?.hn;if(!s)return{error:"hanoi state missing"};
      for(let f=0;f<s.pegs;f++)for(let t=0;t<s.pegs;t++){
       if(f===t||!s.rods[f].length)continue;
       const disk=s.rods[f][s.rods[f].length-1],top=s.rods[t].length?s.rods[t][s.rods[t].length-1]:Infinity;
       if((s.rule!=="cyclic"||t===(f+1)%s.pegs)&&top>disk)return{from:f,to:t,moves:s.moves,rods:s.rods.map(r=>r.slice())};
      }
      return{error:"no legal disk move exists"};
     });
     if(move.error)failures.push("hanoi: "+move.error);
     else{
      await page.keyboard.press(String(move.from+1));await page.keyboard.press(String(move.to+1));
      const after=await page.evaluate(()=>({moves:Play.state?.hn?.moves,rods:Play.state?.hn?.rods?.map(r=>r.slice())}));
      if(after.moves!==move.moves+1||JSON.stringify(after.rods)===JSON.stringify(move.rods))failures.push("hanoi: legal peg-key sequence did not move the disk: "+JSON.stringify({move,after}));
      else{
       await page.locator("#stage .hn-b").filter({hasText:"Отмена"}).click();
       const restored=await page.evaluate(()=>({moves:Play.state?.hn?.moves,rods:Play.state?.hn?.rods?.map(r=>r.slice())}));
       if(restored.moves!==move.moves||JSON.stringify(restored.rods)!==JSON.stringify(move.rods))failures.push("hanoi: undo did not restore the rod state: "+JSON.stringify({move,restored}));
      }
     }
    }
    if(key==="snake"){
     /* Resume immediately before the focused test, then toggle synchronously so RAF cannot reach the wall between Playwright round-trips. */
     const cycle=await page.evaluate(()=>{
      G.snake.resume(Play.state);
      const s=Play.state?.sn,button=document.querySelector("#stage .sn-b");
      const initial={paused:s?.paused,over:s?.over};
      if(!s||!button)return{initial,missingButton:true};
      button.click();
      const paused={paused:s.paused,raf:s.raf||0};
      button.click();
      const resumed={paused:s.paused,over:s.over,raf:s.raf||0};
      button.click();
      const last=s.turns.length?s.turns[s.turns.length-1]:s.dir;
      let keyboard=null;
      for(const [dr,dc,key] of [[0,1,"ArrowRight"],[1,0,"ArrowDown"],[0,-1,"ArrowLeft"],[-1,0,"ArrowUp"]]){
       if(!(dr===-last[0]&&dc===-last[1])&&!(dr===last[0]&&dc===last[1])){keyboard={dr,dc,key,turns:s.turns.length,paused:s.paused,raf:s.raf||0};break;}
      }
      return{initial,paused,resumed,keyboard};
     });
     if(cycle.initial.over||cycle.initial.paused)failures.push("snake: expected a live unpaused game before pause test: "+JSON.stringify(cycle.initial));
     if(cycle.missingButton||!cycle.paused?.paused||cycle.paused.raf!==0)failures.push("snake: pause button must pause the game and cancel its RAF: "+JSON.stringify(cycle));
     if(cycle.resumed?.paused||cycle.resumed?.over||cycle.resumed?.raf===0)failures.push("snake: second pause-button tap did not resume play and restart RAF: "+JSON.stringify(cycle.resumed));
     const keyboard=cycle.keyboard;
     if(!keyboard||!keyboard.paused||keyboard.raf!==0)failures.push("snake: could not prepare a paused keyboard direction test with RAF stopped: "+JSON.stringify(keyboard));
     else{
      await page.keyboard.press(keyboard.key);
      const queued=await page.evaluate(()=>({turns:Play.state?.sn?.turns?.map(d=>d.slice()),paused:Play.state?.sn?.paused}));
      if(!queued.paused||queued.turns?.length!==keyboard.turns+1||queued.turns?.[queued.turns.length-1]?.[0]!==keyboard.dr||queued.turns?.[queued.turns.length-1]?.[1]!==keyboard.dc)failures.push("snake: arrow key did not queue the requested turn while paused: "+JSON.stringify({keyboard,queued}));
     }
     await page.locator("#stage .sn-b").nth(1).click({timeout:3000});
     await page.waitForFunction(()=>Play.state?.sn&&!Play.state.sn.paused&&!Play.state.sn.over&&Play.state.sn.turns.length===0&&Play.state.sn.raf!==0,null,{timeout:3000});
     const ready=await page.evaluate(()=>({started:Play.state?.sn?.started,over:Play.state?.sn?.over,tickN:Play.state?.sn?.tickN}));
     if(ready.started!==false||ready.over)failures.push("snake: a fresh round must wait for the first direction input instead of losing while unattended: "+JSON.stringify(ready));
     await page.keyboard.press("ArrowDown");
     await page.waitForFunction(()=>Play.state?.sn?.started===true&&Play.state.sn.tickN>0,null,{timeout:2500});
     /* Freeze the verified round during the remaining visual/viewport checks; it must not legitimately hit a wall before the lifecycle probe. */
     await page.evaluate(()=>G.snake.pause(Play.state));
    }
    if(key==="sokoban"){
     const move=await page.evaluate(()=>{
      const s=Play.state;if(!s)return{error:"sokoban state missing"};
      for(const [dr,dc,key] of [[-1,0,"ArrowUp"],[1,0,"ArrowDown"],[0,-1,"ArrowLeft"],[0,1,"ArrowRight"]]){
       const r=s.pr+dr,c=s.pc+dc;
       if(r<0||r>=s.rows||c<0||c>=s.cols||s.base[r][c]==="#")continue;
       const box=s.boxes.find(b=>b[0]===r&&b[1]===c);
       if(box){
        const br=r+dr,bc=c+dc;
        if(br<0||br>=s.rows||bc<0||bc>=s.cols||s.base[br][bc]==="#"||s.boxes.some(b=>b[0]===br&&b[1]===bc))continue;
       }
       return{key,moves:s.moves,pr:s.pr,pc:s.pc,boxes:s.boxes.map(b=>b.slice()),push:!!box};
      }
      return{error:"no legal move (walk or push) exists"};
     });
     if(move.error)failures.push("sokoban: "+move.error);
     else{
      await page.keyboard.press(move.key);
      const after=await page.evaluate(()=>({moves:Play.state?.moves,pr:Play.state?.pr,pc:Play.state?.pc}));
      if(after.moves!==move.moves+1||after.pr===move.pr&&after.pc===move.pc)failures.push("sokoban: legal walking key did not move the player: "+JSON.stringify({move,after}));
      else{
       await page.locator("#stage .acts button").filter({hasText:"Отменить ход"}).click();
       const restored=await page.evaluate(()=>({moves:Play.state?.moves,pr:Play.state?.pr,pc:Play.state?.pc,boxes:Play.state?.boxes?.map(b=>b.slice())}));
       if(restored.moves!==move.moves||restored.pr!==move.pr||restored.pc!==move.pc||JSON.stringify(restored.boxes)!==JSON.stringify(move.boxes))failures.push("sokoban: undo did not restore the player and box state: "+JSON.stringify({move,restored}));
      }
     }
    }
    if(key==="schulte"){
     const target=await page.evaluate(()=>{const s=Play.state;return s?{want:s.seq[s.idx],idx:s.idx,err:s.err,index:s.nums.indexOf(s.seq[s.idx])}:{error:"schulte state missing"};});
     if(target.error||target.index<0)failures.push("schulte: next target is not present in the rendered table");
     else{
      await page.locator("#stage .schc").nth(target.index).click();
      const after=await page.evaluate(()=>({idx:Play.state?.idx,err:Play.state?.err,done:Object.keys(Play.state?.done||{}).length}));
      if(after.idx!==target.idx+1||after.err!==target.err||after.done!==1)failures.push("schulte: correct number tap did not advance exactly one step: "+JSON.stringify({target,after}));
     }
    }
    if(key==="lights"){
     const before=await page.evaluate(()=>({g:Play.state?.g?.slice(),moves:Play.state?.moves}));
     if(!before.g)failures.push("lights: initial board state missing");
     else{
      await page.locator("#stage .grid .cell").first().click();
      const after=await page.evaluate(()=>({g:Play.state?.g?.slice(),moves:Play.state?.moves}));
      if(after.moves!==before.moves+1||JSON.stringify(after.g)===JSON.stringify(before.g))failures.push("lights: UI cell press did not toggle the board: "+JSON.stringify({before,after}));
      else{
       await page.locator("#stage .acts button").filter({hasText:"Отменить"}).click();
       const restored=await page.evaluate(()=>({g:Play.state?.g?.slice(),moves:Play.state?.moves}));
       if(restored.moves!==before.moves||JSON.stringify(restored.g)!==JSON.stringify(before.g))failures.push("lights: undo did not restore the board: "+JSON.stringify({before,restored}));
      }
      const keyboard=await page.evaluate(()=>{const s=Play.state;if(!s)return null;const n=s.n,r=(s.cursor/n)|0,c=s.cursor%n;for(const [dr,dc,key] of [[0,1,"ArrowRight"],[1,0,"ArrowDown"],[0,-1,"ArrowLeft"],[-1,0,"ArrowUp"]]){const nr=r+dr,nc=c+dc;if(nr>=0&&nr<n&&nc>=0&&nc<n)return{from:s.cursor,to:nr*n+nc,key,board:s.g.slice(),moves:s.moves};}return null;});
      if(!keyboard)failures.push("lights: no adjacent cell available for keyboard cursor test");
      else{
       await page.keyboard.press(keyboard.key);
       const selected=await page.evaluate(()=>Play.state?.cursor);
       if(selected!==keyboard.to)failures.push("lights: arrow key did not move the keyboard cursor: "+JSON.stringify({keyboard,selected}));
       else{
        await page.keyboard.press("Enter");
        const toggled=await page.evaluate(()=>({g:Play.state?.g?.slice(),moves:Play.state?.moves}));
        if(toggled.moves!==keyboard.moves+1||JSON.stringify(toggled.g)===JSON.stringify(keyboard.board))failures.push("lights: Enter did not toggle the selected cell: "+JSON.stringify({keyboard,toggled}));
        else{
         await page.keyboard.press("u");
         const keyboardUndo=await page.evaluate(()=>({g:Play.state?.g?.slice(),moves:Play.state?.moves}));
         if(keyboardUndo.moves!==keyboard.moves||JSON.stringify(keyboardUndo.g)!==JSON.stringify(keyboard.board))failures.push("lights: keyboard undo did not restore the board: "+JSON.stringify({keyboard,keyboardUndo}));
        }
       }
      }
     }
    }
    if(key==="quiz"){
     const q=await page.evaluate(()=>{const s=Play.state;return s?.cur?{round:s.round,score:s.score,option:s.cur.opts.indexOf(s.cur.ans),answer:s.cur.ans}:null;});
     if(!q||q.option<0)failures.push("quiz: first round has no correct answer among the options: "+JSON.stringify(q));
     else{
      await page.locator("#stage .opts .opt").nth(q.option).click();
      await page.waitForFunction(r=>Play.state&&Play.state.round===r+1&&Play.state.cur&&!Play.state.busy,q.round,{timeout:3000});
      const after=await page.evaluate(()=>({round:Play.state?.round,score:Play.state?.score}));
      if(after.round!==q.round+1||after.score!==q.score+1)failures.push("quiz: selecting the correct visible answer did not advance score: "+JSON.stringify({q,after}));
      const q2=await page.evaluate(()=>{const s=Play.state;return s?.cur?{round:s.round,score:s.score,option:s.cur.opts.indexOf(s.cur.ans)}:null;});
      if(!q2||q2.option<0)failures.push("quiz: second round has no correct answer for keyboard input: "+JSON.stringify(q2));
      else{
       await page.keyboard.press(String(q2.option+1));
       await page.waitForFunction(p=>Play.state&&(Play.state.round===p.round+1||Play.state.over),q2,{timeout:3000});
       const keyboardAfter=await page.evaluate(()=>({round:Play.state?.round,score:Play.state?.score}));
       if(keyboardAfter.round!==q2.round+1||keyboardAfter.score!==q2.score+1)failures.push("quiz: numeric keyboard answer did not advance score: "+JSON.stringify({q2,keyboardAfter}));
      }
     }
    }
    if(key==="pattern"){
     await page.waitForFunction(()=>Play.state&&Play.state.showing===false,{timeout:5000});
     const p=await page.evaluate(()=>({target:Play.state?.target?.slice(),seq:Play.state?.seq,user:Play.state?.user?.length||0}));
     if(!p.target?.length)failures.push("pattern: memory pattern did not generate target cells");
     else{
      const order=p.seq?p.target:p.target.slice();
      for(const idx of order)await page.locator("#stage .pat").nth(idx).click();
      await page.locator("#ovWin").waitFor({state:"visible",timeout:3000});
     }
    }
    if(key==="p15"){
     const move=await page.evaluate(()=>{const s=Play.state;if(!s)return{error:"puzzle state missing"};const b=s.t.indexOf(0),r=(b/s.n)|0,c=b%s.n;for(const [dr,dc] of [[-1,0],[1,0],[0,-1],[0,1]]){const nr=r+dr,nc=c+dc;if(nr>=0&&nr<s.n&&nc>=0&&nc<s.n)return{idx:nr*s.n+nc,t:s.t.slice(),moves:s.moves};}return{error:"no adjacent tile"};});
     if(move.error)failures.push("p15: "+move.error);
     else{
      await page.locator("#stage .p15t").nth(move.idx).evaluate(el=>el.click());
      const after=await page.evaluate(()=>({t:Play.state?.t?.slice(),moves:Play.state?.moves}));
      if(after.moves!==move.moves+1||JSON.stringify(after.t)===JSON.stringify(move.t))failures.push("p15: legal adjacent tile tap did not move the tile: "+JSON.stringify({move,after}));
      else{
       await page.locator("#stage .acts button").filter({hasText:"Отменить"}).click();
       const restored=await page.evaluate(()=>({t:Play.state?.t?.slice(),moves:Play.state?.moves}));
       if(restored.moves!==move.moves||JSON.stringify(restored.t)!==JSON.stringify(move.t))failures.push("p15: undo did not restore the initial board: "+JSON.stringify({move,restored}));
      }
     }
    }
    if(key==="nono"){
     const before=await page.evaluate(()=>({n:Play.state?.n,grid:Play.state?.grid?.map(r=>r.slice()),hist:Play.state?.hist?.length}));
     if(!before.n||!before.grid)failures.push("nono: initial puzzle grid missing");
     else{
      await page.locator("#stage .nnc").first().click();
      const after=await page.evaluate(()=>({grid:Play.state?.grid?.map(r=>r.slice()),hist:Play.state?.hist?.length}));
      if(after.hist!==before.hist+1||after.grid[0][0]===before.grid[0][0])failures.push("nono: cell tap did not change the puzzle state: "+JSON.stringify({before,after}));
      else{
       await page.locator("#stage .acts button").filter({hasText:"Отменить"}).click();
       const restored=await page.evaluate(()=>({grid:Play.state?.grid?.map(r=>r.slice()),hist:Play.state?.hist?.length}));
       if(restored.hist!==before.hist||JSON.stringify(restored.grid)!==JSON.stringify(before.grid))failures.push("nono: undo did not restore the grid: "+JSON.stringify({before,restored}));
      }
      const keyboard=await page.evaluate(()=>{const s=Play.state;if(!s)return null;const n=s.n,r=(s.cur/n)|0,c=s.cur%n;for(const [dr,dc,key] of [[0,1,"ArrowRight"],[1,0,"ArrowDown"],[0,-1,"ArrowLeft"],[-1,0,"ArrowUp"]]){const nr=r+dr,nc=c+dc;if(nr>=0&&nr<n&&nc>=0&&nc<n)return{from:s.cur,to:nr*n+nc,key,grid:s.grid.map(row=>row.slice()),hist:s.hist.length};}return null;});
      if(!keyboard)failures.push("nono: no adjacent cell available for keyboard cursor test");
      else{
       await page.keyboard.press(keyboard.key);
       const selected=await page.evaluate(()=>Play.state?.cur);
       if(selected!==keyboard.to)failures.push("nono: arrow key did not move the cursor: "+JSON.stringify({keyboard,selected}));
       else{
        await page.keyboard.press("Space");
        const entered=await page.evaluate(()=>({grid:Play.state?.grid?.map(row=>row.slice()),hist:Play.state?.hist?.length}));
        if(entered.hist!==keyboard.hist+1||JSON.stringify(entered.grid)===JSON.stringify(keyboard.grid))failures.push("nono: Space did not change the selected cell: "+JSON.stringify({keyboard,entered}));
        else{
         await page.keyboard.press("z");
         const keyboardUndo=await page.evaluate(()=>({grid:Play.state?.grid?.map(row=>row.slice()),hist:Play.state?.hist?.length}));
         if(keyboardUndo.hist!==keyboard.hist||JSON.stringify(keyboardUndo.grid)!==JSON.stringify(keyboard.grid))failures.push("nono: keyboard Undo did not restore the grid: "+JSON.stringify({keyboard,keyboardUndo}));
        }
       }
      }
     }
    }
    if(key==="react"){
     const before=await page.evaluate(()=>({phase:Play.state?.phase,times:Play.state?.times?.length,idx:Play.state?.idx}));
     if(before.phase!=="idle")failures.push("react: expected the initial idle reaction state: "+JSON.stringify(before));
     else{
      await page.locator("#stage .rcpad").click();
      await page.waitForFunction(()=>Play.state?.phase==="go",{timeout:12000});
      await page.locator("#stage .rcpad").click();
      const after=await page.evaluate(()=>({phase:Play.state?.phase,times:Play.state?.times?.length,idx:Play.state?.idx}));
      if(after.times!==before.times+1||after.phase!=="idle")failures.push("react: green-signal tap did not record a reaction: "+JSON.stringify({before,after}));
     }
    }
    if(key==="chain"){
     const before=await page.evaluate(()=>({lives:Play.state?.lives,tries:Play.state?.tries,ans:Play.state?.ans}));
     if(before.lives==null||before.tries==null)failures.push("chain: initial chain state is missing");
     else{
      await page.locator('#stage input[aria-label="Итог цепочки"]').fill(String(Number(before.ans)+1));
      await page.locator("#stage .chn-in button").click();
      const after=await page.evaluate(()=>({lives:Play.state?.lives,tries:Play.state?.tries,input:Play.state?.input}));
      if(after.lives!==before.lives-1||after.tries!==before.tries+1||after.input!=="")failures.push("chain: wrong submitted total did not consume one life and clear the input: "+JSON.stringify({before,after}));
     }
    }
    if(key==="rebus"){
     const before=await page.locator("#game-rebus-root .rb2-slot.is-fill").count();
     const keyButton=page.locator("#game-rebus-root .rb2-key:not(.is-used)").first();
     if(await keyButton.count()!==1)failures.push("rebus: visible Rebus letter bank is missing");
     else{
      await keyButton.click();
      await page.waitForFunction(n=>document.querySelectorAll("#game-rebus-root .rb2-slot.is-fill").length===n+1,before,{timeout:3000});
      const after=await page.locator("#game-rebus-root .rb2-slot.is-fill").count();
      if(after!==before+1)failures.push("rebus: tapping a letter did not fill exactly one answer slot");
     }
    }
    if(key==="riddles"){
     const before=await page.locator("#game-riddles-root .rg-slot").evaluateAll(es=>es.filter(e=>e.textContent.trim()).length);
     const keyButton=page.locator("#game-riddles-root .rg-key:not(.is-used)").first();
     if(await keyButton.count()!==1)failures.push("riddles: visible answer-letter bank is missing");
     else{
      await keyButton.click();
      await page.waitForFunction(n=>Array.from(document.querySelectorAll("#game-riddles-root .rg-slot")).filter(e=>e.textContent.trim()).length===n+1,before,{timeout:3000});
      const after=await page.locator("#game-riddles-root .rg-slot").evaluateAll(es=>es.filter(e=>e.textContent.trim()).length);
      if(after!==before+1)failures.push("riddles: tapping a letter did not fill exactly one answer slot");
     }
    }
    if(key==="gems"){
     const before=await page.evaluate(()=>({moves:Play.state?.moves,score:Play.state?.score}));
     await page.locator("#game-crystals-root .cr-boost .cr-b").first().click();
     const hint=await page.evaluate(()=>({pair:Play.state?.hint?.pair||Play.state?.hint,px:Play.state?.ui?.px,n:Play.state?.cfg?.n||Math.round(Math.sqrt(Play.state?.b?.length||64))}));
     const canvas=page.locator("#game-crystals-root .cr-cv");
     const rect=await canvas.boundingBox();
     if(!hint.pair||hint.pair.length!==2||!rect||!hint.px)failures.push("gems: hint did not expose a valid canvas swap: "+JSON.stringify(hint));
     else{
      const a=hint.pair[0],b=hint.pair[1],px=hint.px;
      const n=hint.n,x1=rect.x+(a%n+.5)*px,y1=rect.y+(((a/n)|0)+.5)*px;
      const x2=rect.x+(b%n+.5)*px,y2=rect.y+(((b/n)|0)+.5)*px;
      await page.mouse.click(x1,y1);await page.mouse.click(x2,y2);
      await page.waitForFunction(p=>Play.state&&Play.state.moves<p.moves&&!Play.state.busy,before,{timeout:5000});
      const after=await page.evaluate(()=>({moves:Play.state?.moves,score:Play.state?.score}));
      if(after.moves!==before.moves-1||after.score<=before.score)failures.push("gems: hinted canvas swipe did not resolve and score: "+JSON.stringify({before,after,hint}));
     }
    }
    if(key==="matches"){
     const move=await page.evaluate(()=>{
      Play.mode="level";Play.type="matches";Play.level=41;Play.set(G.matches.gen({level:41}));
      const s=Play.state;
      if(!s||!s.mtFix||!Array.isArray(s.sol)||!s.sol.length||s.limit<2)return{error:"multi-move matchstick state or solution is missing"};
      const m=s.sol[0];
      function slot(p){const row=document.querySelectorAll("#stage .mchar")[p[0]],cell=s.cells[p[0]],index=cell.slots.indexOf(p[1]);return row&&index>=0?row.children[index]:null;}
      const from=slot(m.f),to=slot(m.t);
      if(!from||!to)return{error:"solution source/destination slot is not rendered"};
      from.click();
      const selected=!!s.sel&&s.sel[0]===m.f[0]&&s.sel[1]===m.f[1];
      to.click();
      return{error:"",selected,used:s.used,solved:s.solved,current:s.cells.map(c=>c.slots.map(k=>c.on[k]?k:"").join("")).join("|"),start:s.start};
     });
     if(move.error||!move.selected||move.used!==1)failures.push("matches: legal solution move did not execute: "+JSON.stringify(move));
     const undo=page.locator("#stage .acts button").filter({hasText:"Отменить ход"});
     if(!(await undo.isEnabled()))failures.push("matches: undo must become available after a legal move");
     else await undo.click();
     const restored=await page.evaluate(()=>{const sig=cs=>cs.map(c=>c.slots.filter(k=>c.on[k]).sort().join("," )).join("|");return{used:Play.state?.used,restored:!!Play.state&&sig(Play.state.cells)===sig(Play.state.startCells)};});
     if(restored.used!==0||!restored.restored)failures.push("matches: undo did not restore the initial board: "+JSON.stringify(restored));
     await page.locator("#stage .acts button").filter({hasText:"Сброс"}).click();
     if(await page.evaluate(()=>Play.state?.used)!==0)failures.push("matches: reset did not return the move counter to zero");
     await page.locator("#stage .acts button").filter({hasText:"Подсказка"}).click();
     await page.waitForFunction(()=>Play.state?.hintBusy&&Play.state?.show,null,{timeout:3000});
     const firstHint=await page.evaluate(()=>{
      const st=Play.state,m=st.sol[0],rows=document.querySelectorAll("#stage .mchar");
      const from=rows[m.f[0]]?.children[st.hintPreview[m.f[0]].slots.indexOf(m.f[1])];
      const to=rows[m.t[0]]?.children[st.hintPreview[m.t[0]].slots.indexOf(m.t[1])];
      return{step:st.show&&st.show.f[0]===m.f[0]&&st.show.f[1]===m.f[1]&&st.show.t[0]===m.t[0]&&st.show.t[1]===m.t[1],
       source:!!from&&from.style.border.includes("dashed"),destination:!!to&&to.style.outline.includes("dashed")};
     });
     if(!firstHint.step||!firstHint.source||!firstHint.destination)failures.push("matches: first hint must highlight both the source stick and destination slot: "+JSON.stringify(firstHint));
     await page.waitForFunction(()=>{const s=Play.state,m=s?.sol?.[1];return!!(m&&s.show&&s.show.f[0]===m.f[0]&&s.show.f[1]===m.f[1]&&s.show.t[0]===m.t[0]&&s.show.t[1]===m.t[1]);},null,{timeout:4000});
     const secondHint=await page.evaluate(()=>{
      const st=Play.state,m=st.sol[1],rows=document.querySelectorAll("#stage .mchar");
      const from=rows[m.f[0]]?.children[st.hintPreview[m.f[0]].slots.indexOf(m.f[1])];
      const to=rows[m.t[0]]?.children[st.hintPreview[m.t[0]].slots.indexOf(m.t[1])];
      return{step:st.show&&st.show.f[0]===m.f[0]&&st.show.f[1]===m.f[1]&&st.show.t[0]===m.t[0]&&st.show.t[1]===m.t[1],
       source:!!from&&from.style.border.includes("dashed"),destination:!!to&&to.style.outline.includes("dashed")};
     });
     if(!secondHint.step||!secondHint.source||!secondHint.destination)failures.push("matches: second solution hint must also highlight both endpoints: "+JSON.stringify(secondHint));
     await page.waitForFunction(()=>!Play.state?.hintBusy,null,{timeout:4000});
     const afterHints=await page.evaluate(()=>({used:Play.state?.used,preview:Play.state?.hintPreview,solved:Play.state?.solved}));
     if(afterHints.used!==0||afterHints.preview!==null||afterHints.solved)failures.push("matches: viewing all hints must not change the live puzzle: "+JSON.stringify(afterHints));
     await page.evaluate(()=>{Play._won=false;Play.lock=false;Play.lose("Ходы закончились","Проверка экрана поражения");});
     await page.waitForFunction(()=>document.getElementById("ovWin")?.classList.contains("on"),null,{timeout:3000});
     const defeat=await page.evaluate(()=>({title:document.getElementById("winT")?.innerText,theme:document.querySelector("#ovWin .sheet")?.classList.contains("mx-lose"),again:document.getElementById("winAgain")?.innerText,next:getComputedStyle(document.getElementById("winNext")).display}));
     if(!/ПОРАЖЕНИЕ/.test(defeat.title)||!defeat.theme||!/Повторить/.test(defeat.again)||defeat.next!=="none")failures.push("matches: branded defeat screen or retry action is missing: "+JSON.stringify(defeat));
     await page.locator("#winAgain").click();
     await page.waitForFunction(()=>!document.getElementById("ovWin")?.classList.contains("on")&&Play.type==="matches"&&!!Play.state,null,{timeout:4000});
     const victory=await page.evaluate(()=>{
      const st=Play.state;
      for(const m of st.sol){
       const rowF=document.querySelectorAll("#stage .mchar")[m.f[0]],rowT=document.querySelectorAll("#stage .mchar")[m.t[0]];
       const from=rowF?.children[st.cells[m.f[0]].slots.indexOf(m.f[1])],to=rowT?.children[st.cells[m.t[0]].slots.indexOf(m.t[1])];
       if(!from||!to)return{error:"solution endpoint is not rendered",solved:false};
       from.click();to.click();
      }
      return{error:"",solved:st.solved,used:st.used,limit:st.limit};
     });
     if(victory.error||!victory.solved||victory.used!==victory.limit)failures.push("matches: full verified solution did not win: "+JSON.stringify(victory));
     await page.waitForFunction(()=>document.getElementById("ovWin")?.classList.contains("on"),null,{timeout:3000});
     const winScreen=await page.evaluate(()=>({title:document.getElementById("winT")?.innerText,subtitle:document.getElementById("winS")?.innerText,theme:document.querySelector("#ovWin .sheet")?.classList.contains("mx-win"),art:!!document.querySelector("#ovWin .mx-result-art"),next:getComputedStyle(document.getElementById("winNext")).display}));
     if(!/ПОБЕДА/.test(winScreen.title)||!/ПОЗДРАВЛЯЕМ/.test(winScreen.subtitle)||!winScreen.theme||!winScreen.art||winScreen.next==="none")failures.push("matches: branded victory artwork, copy or next-level action is missing: "+JSON.stringify(winScreen));
     await page.locator("#winNext").click();
     await page.waitForFunction(()=>!document.getElementById("ovWin")?.classList.contains("on")&&Play.type==="matches"&&Play.state?.lv===42,null,{timeout:4000});
    }
    if(key==="coloring"){
     const originalViewport=page.viewportSize();
     for(const width of [320,390]){
      await page.setViewportSize({width,height:844});
      const categoryLayout=await page.evaluate(()=>{const cards=Array.from(document.querySelectorAll("#stage button[data-coloring-category]"));const grid=cards[0]?.parentElement;const columns=grid?getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length:0;const labels=cards.map(button=>{const label=button.querySelector("span:nth-child(2) b"),text=button.querySelector("span:nth-child(2)"),b=button.getBoundingClientRect(),t=text.getBoundingClientRect();return{name:label?.textContent,left:t.left,right:t.right,cardLeft:b.left,cardRight:b.right,scrollWidth:text.scrollWidth,clientWidth:text.clientWidth,overflowWrap:getComputedStyle(text).overflowWrap};});return{columns,labels,thumbnails:cards.filter(b=>!!b.querySelector("img")).length};});
      const categoryLabels=categoryLayout.labels;
      if(categoryLayout.columns!==(width===320?1:2)||categoryLabels.length!==10||categoryLayout.thumbnails!==10||categoryLabels.some(x=>x.left<x.cardLeft+2||x.right>x.cardRight-2||x.scrollWidth>x.clientWidth+1||x.overflowWrap!=="normal"))failures.push("coloring: category labels must fit without mid-word wrapping in the responsive grid at "+width+"px: "+JSON.stringify(categoryLayout));
     }
     if(originalViewport)await page.setViewportSize(originalViewport);
     await page.locator("#stage button").filter({hasText:"Природа"}).click();
     const lockState=await page.evaluate(()=>Array.from(document.querySelectorAll("#stage button")).filter(b=>/Открыта|Сначала заверши/.test(b.innerText)).slice(0,2).map(b=>({text:b.innerText,disabled:b.disabled})));
     if(lockState.length!==2||lockState[0].disabled||!lockState[1].disabled)failures.push("coloring: only the first image should be available before completion");
     await page.locator("#stage button").filter({hasText:"Ромашка · 0001"}).click();
     const albumBoard=await page.evaluate(()=>({regions:document.querySelectorAll("#stage button[data-coloring-region]").length,paths:document.querySelectorAll("#stage [data-coloring-board] path[data-region-shape]").length,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,tools:document.getElementById("stage").innerText}));
     if(albumBoard.regions<6||albumBoard.paths<6)failures.push("coloring: expected multiple closed SVG regions and accessible touch targets: "+JSON.stringify(albumBoard));
     if(albumBoard.overflow>1)failures.push("coloring: vector board overflows narrow viewport by "+albumBoard.overflow+"px");
     if(!/Отменить/.test(albumBoard.tools)||!/Залить номер/.test(albumBoard.tools)||!/Очистить/.test(albumBoard.tools))failures.push("coloring: undo/fill/clear controls are missing");
     const interaction=await page.evaluate(()=>{
      const region=Array.from(document.querySelectorAll("#stage button[data-coloring-region]"))[0];
      if(!region)return{error:"no accessible SVG region",undo:false,painted:false,restored:false};
      const id=region.getAttribute("data-coloring-region"),label=region.getAttribute("aria-label"),color=(label.match(/цвет (\d+)/)||[])[1];
      const shape=()=>document.querySelector('#stage [data-coloring-board] path[data-region-shape="'+id+'"]');
      const before=shape()?.getAttribute("fill");
      const palette=document.querySelector('#stage button[data-coloring-color="'+color+'"]');
      if(!palette)return{error:"palette color missing",undo:false,painted:false,restored:false};
      palette.click();
      const target=document.querySelector('#stage button[data-coloring-region="'+id+'"]');
      if(!target)return{error:"region disappeared after palette selection",undo:false,painted:false,restored:false};
      target.click();
      const after=shape()?.getAttribute("fill"),painted=!!after&&after!==before;
      const undo=document.querySelector('#stage button[data-coloring-action="undo"]'),undoEnabled=!!undo&&!undo.disabled;
      if(undoEnabled)undo.click();
      const restored=shape()?.getAttribute("fill")===before;
      return{error:"",undo:undoEnabled,painted,restored};
     });
     if(interaction.error||!interaction.undo||!interaction.painted||!interaction.restored)failures.push("coloring: SVG region fill/undo interaction failed: "+JSON.stringify(interaction));
    }
    // Every game must survive viewport rotation/resizing and a background/foreground cycle.
    for(const viewport of [{width:320,height:568},{width:360,height:800},{width:390,height:844},{width:430,height:932},{width:844,height:320},{width:320,height:720}]){
     await page.setViewportSize(viewport);
     const responsiveGame=await page.evaluate(()=>({
      type:Play.type,hasState:!!Play.state,
      viewport:document.documentElement.clientWidth,
      document:document.documentElement.scrollWidth,
      stage:document.getElementById("stage")?.clientWidth||0,
      stageScroll:document.getElementById("stage")?.scrollWidth||0,
      navHidden:!!document.getElementById("umPortalNav")?.hidden
     }));
     if(responsiveGame.type!==key||!responsiveGame.hasState)failures.push(key+": game state was lost during viewport change "+JSON.stringify({viewport,responsiveGame}));
     if(responsiveGame.document>responsiveGame.viewport+1)failures.push(key+": horizontal overflow after viewport change "+JSON.stringify({viewport,responsiveGame}));
     if(responsiveGame.stage<260||responsiveGame.stage>responsiveGame.viewport+1)failures.push(key+": stage width is invalid after viewport change "+JSON.stringify({viewport,responsiveGame}));
     if(!responsiveGame.navHidden)failures.push(key+": portal navigation became visible during active game after viewport change");
    }
    const visibility=await page.evaluate(()=>{
     const originalHidden=Object.getOwnPropertyDescriptor(document,"hidden");
     const originalState=Object.getOwnPropertyDescriptor(document,"visibilityState");
     let simulatedHidden=false;
     Object.defineProperty(document,"hidden",{configurable:true,get:()=>simulatedHidden});
     Object.defineProperty(document,"visibilityState",{configurable:true,get:()=>simulatedHidden?"hidden":"visible"});
     const timerFields={chain:"cdT",sudoku:"tmr",maze:"tmr",schulte:"tmr",mines:"tmr",nono:"tmr",cross:"tmr",stroop:"timer",chess:"tmr",checkers:"tmr"};
     const timerField=timerFields[Play.type]||null;
     const timerValue=()=>timerField?(Play.state?.[timerField]||0):null;
     const cpTracker=window.__portalIntervalTracker,cpClockBefore=Play.type==="chess"&&cpTracker?cpTracker.created[cpTracker.created.length-1]||null:null;
     const slTracker=window.__portalIntervalTracker,slClockBefore=Play.type==="wordsearch"&&slTracker?slTracker.created500[slTracker.created500.length-1]||null:null;
     if(Play.type==="snake")G.snake.resume(Play.state);
     const before={type:Play.type,hasState:!!Play.state,raf:Play.type==="tetris"?(Play.state?.raf||0):Play.type==="snake"?(Play.state?.sn?.raf||0):null,paused:Play.type==="snake"?!!Play.state?.sn?.paused:null,timer:timerValue(),seaWaterLive:Play.type==="sea"&&document.body.classList.contains("sea-water-live")};
     simulatedHidden=true;
     document.dispatchEvent(new Event("visibilitychange"));
     const background={type:Play.type,hasState:!!Play.state,raf:Play.type==="tetris"?(Play.state?.raf||0):Play.type==="snake"?(Play.state?.sn?.raf||0):null,paused:Play.type==="tetris"?!!Play.state?.paused:Play.type==="snake"?!!Play.state?.sn?.paused:null,timer:timerValue(),seaWaterLive:Play.type==="sea"&&document.body.classList.contains("sea-water-live")};
     const cpClockBackgroundStopped=cpClockBefore==null?null:cpTracker.cleared.indexOf(cpClockBefore)>=0;
     const slClockBackgroundStopped=slClockBefore==null?null:slTracker.cleared500.indexOf(slClockBefore)>=0;
     simulatedHidden=false;
     document.dispatchEvent(new Event("visibilitychange"));
     const foreground={type:Play.type,hasState:!!Play.state,raf:Play.type==="tetris"?(Play.state?.raf||0):Play.type==="snake"?(Play.state?.sn?.raf||0):null,paused:Play.type==="tetris"?!!Play.state?.paused:Play.type==="snake"?!!Play.state?.sn?.paused:null,navHidden:!!document.getElementById("umPortalNav")?.hidden,timer:timerValue(),seaWaterLive:Play.type==="sea"&&document.body.classList.contains("sea-water-live")};
     const cpClockAfter=Play.type==="chess"&&cpTracker?cpTracker.created[cpTracker.created.length-1]||null:null;
     const slClockAfter=Play.type==="wordsearch"&&slTracker?slTracker.created500[slTracker.created500.length-1]||null:null;
     let resumed=null;
     if(Play.type==="tetris"){
      const btn=Play.state?.ui?.ov?.querySelector("button");
      const hadContinue=!!btn;
      if(btn)btn.click();
      resumed={hadContinue,paused:!!Play.state?.paused,overlay:!!Play.state?.ui?.ov?.classList.contains("on")};
     }else if(Play.type==="snake"){
      const btn=document.querySelector("#stage .sn-b");
      const hadContinue=!!btn&&/Продолжить/.test(btn.textContent);
      if(btn)btn.click();
      resumed={hadContinue,paused:!!Play.state?.sn?.paused,raf:Play.state?.sn?.raf||0};
     }
     if(originalHidden)Object.defineProperty(document,"hidden",originalHidden);else delete document.hidden;
     if(originalState)Object.defineProperty(document,"visibilityState",originalState);else delete document.visibilityState;
     return{before,background,foreground,resumed,chessProClock:{before:cpClockBefore,backgroundStopped:cpClockBackgroundStopped,after:cpClockAfter},slovolovClock:{before:slClockBefore,backgroundStopped:slClockBackgroundStopped,after:slClockAfter}};
    });
    if(visibility.background.type!==key||!visibility.background.hasState)failures.push(key+": document hidden transition lost active game state "+JSON.stringify(visibility));
    if(visibility.before.timer!==null&&visibility.before.timer!==0&&visibility.background.timer!==0)failures.push(key+": timed game kept its interval alive in background "+JSON.stringify(visibility));
    if(key==="sudoku"&&visibility.background.timer!==0)failures.push("sudoku: background transition did not release its elapsed-time interval "+JSON.stringify(visibility));
    if(visibility.foreground.type!==key||!visibility.foreground.hasState||!visibility.foreground.navHidden)failures.push(key+": document visible transition lost or exposed active game "+JSON.stringify(visibility));
    if(visibility.before.timer!==null&&visibility.before.timer!==0&&(visibility.background.timer!==0||!visibility.foreground.timer||visibility.foreground.timer===visibility.before.timer))failures.push(key+": active game timer did not pause and restart across background/foreground "+JSON.stringify(visibility));
    if(key==="snake"&&visibility.before.raf===0)failures.push("snake: animation loop was not active before background transition "+JSON.stringify(visibility));
    if(key==="snake"&&(visibility.background.raf!==0||visibility.background.paused!==true))failures.push("snake: background transition must pause the game and cancel its RAF "+JSON.stringify(visibility));
    if(key==="snake"&&(visibility.foreground.raf!==0||visibility.foreground.paused!==true))failures.push("snake: returning to foreground must keep the game safely paused until Continue "+JSON.stringify(visibility));
    if(key==="snake"&&(!visibility.resumed?.hadContinue||visibility.resumed.paused||visibility.resumed.raf===0))failures.push("snake: Continue did not resume the game and restart one RAF loop "+JSON.stringify(visibility));
    if(key==="sea"&&visibility.before.seaWaterLive&&visibility.background.seaWaterLive)failures.push("sea: water renderer remained live after document was hidden "+JSON.stringify(visibility));
    if(key==="sea"&&visibility.before.seaWaterLive)await page.waitForFunction(()=>document.body.classList.contains("sea-water-live"),null,{timeout:1500});
    if(key==="tetris"&&visibility.background.raf!==0)failures.push("tetris: animation frame was not suspended while document was hidden "+JSON.stringify(visibility));
    if(key==="tetris"&&visibility.background.paused!==true)failures.push("tetris: background transition did not pause the game "+JSON.stringify(visibility));
    if(key==="tetris"&&visibility.foreground.raf===0)failures.push("tetris: animation frame did not resume when document became visible "+JSON.stringify(visibility));
    if(key==="tetris"&&visibility.foreground.paused!==true)failures.push("tetris: game should remain safely paused until the player resumes "+JSON.stringify(visibility));
    if(key==="tetris"&&(!visibility.resumed?.hadContinue||visibility.resumed.paused||visibility.resumed.overlay))failures.push("tetris: visible Continue control did not resume play after returning from background "+JSON.stringify(visibility));
    const lifecycle=await page.evaluate(()=>{
     const before={type:Play.type,hasState:!!Play.state};
     window.dispatchEvent(new Event("blur"));
     window.dispatchEvent(new Event("focus"));
     return{before,after:{type:Play.type,hasState:!!Play.state,navHidden:!!document.getElementById("umPortalNav")?.hidden}};
    });
    if(lifecycle.after.type!==key||!lifecycle.after.hasState||!lifecycle.after.navHidden)failures.push(key+": window blur/focus cycle lost or exposed the active game "+JSON.stringify(lifecycle));
    const exit=await page.evaluate(()=>{
     const b=document.getElementById("btnHome"),s=Play.state,type=Play.stateType||Play.type;
     if(!b)return{missing:true,state:Play.state,stateType:Play.stateType,nav:false,handles:[],cleared:[]};
     const fields={chain:["timer","_h2","cdT"],sudoku:["tmr"],maze:["tmr"],schulte:["tmr"],mines:["tmr"],nono:["tmr"],cross:["tmr"],stroop:["timer"],chess:["tmr"],checkers:["tmr"]};
     const handles=(fields[type]||[]).map(k=>s&&s[k]).filter(Boolean),cleared=[],nativeClear=window.clearInterval,cpTracker=window.__portalIntervalTracker,cpClockHandle=type==="chess"&&cpTracker?cpTracker.created[cpTracker.created.length-1]||null:null,slTracker=window.__portalIntervalTracker,slClockHandle=type==="wordsearch"&&slTracker?slTracker.created500[slTracker.created500.length-1]||null:null;
     window.clearInterval=function(id){if(handles.indexOf(id)>=0)cleared.push(id);return nativeClear.call(window,id);};
     try{b.click();}finally{window.clearInterval=nativeClear;}
     return{missing:false,state:Play.state,stateType:Play.stateType,nav:!!document.getElementById("umPortalNav")&&!document.getElementById("umPortalNav").hidden,handles,cleared,cpClockHandle,cpClockCleared:cpClockHandle==null?null:cpTracker.cleared.indexOf(cpClockHandle)>=0,slClockHandle,slClockCleared:slClockHandle==null?null:slTracker.cleared500.indexOf(slClockHandle)>=0};
    });
    if(exit.missing)failures.push(key+": in-game catalogue button is missing");
    if(exit.state!==null||exit.stateType!==null)failures.push(key+": main-menu button did not clean game state");
    if(!exit.nav)failures.push(key+": navigation not restored");
    if(exit.handles.some(h=>!exit.cleared.includes(h)))failures.push(key+": game exit did not clear all owned interval handles "+JSON.stringify(exit));
    if(key==="chess"&&visibility.chessProClock.before!=null&&(!visibility.chessProClock.backgroundStopped||!visibility.chessProClock.after||visibility.chessProClock.after===visibility.chessProClock.before||!exit.cpClockCleared))failures.push("chess: ChessPro clock interval did not pause, resume and clean up "+JSON.stringify({visibility:visibility.chessProClock,exit}));
    if(key==="chess"){
     const baseline=await page.evaluate(()=>window.__cpWsTracker?.created||0);
     await page.evaluate(()=>Screens.games());
     const launchedAgain=await page.evaluate(()=>{const name=META.chess?.n||"Шахматы",b=Array.from(document.querySelectorAll("#stage .um-game")).find(x=>x.getAttribute("aria-label")==="Открыть игру "+name);if(!b)return false;b.click();return true;});
     if(!launchedAgain)failures.push("chess: catalogue launch button missing on re-entry");
     else{
      await page.waitForFunction(()=>Play.type==="chess"&&!!Play.state&&!!Play.state._cp,{timeout:6000});
      await page.waitForFunction(n=>window.__cpWsTracker&&window.__cpWsTracker.created>n,baseline,{timeout:5000}).catch(()=>{});
      const reentry=await page.evaluate(()=>({created:window.__cpWsTracker?.created||0,type:Play.type,hasState:!!Play.state}));
      if(reentry.created<=baseline)failures.push("chess: ChessPro Realtime did not reconnect after exiting and re-entering the game "+JSON.stringify({baseline,reentry}));
      const home=await page.evaluate(()=>{const b=document.getElementById("btnHome");if(!b)return false;b.click();return true;});
      if(!home)failures.push("chess: home button missing after Realtime re-entry check");
      else await page.waitForFunction(()=>Play.state===null&&Play.stateType===null,{timeout:3000});
     }
    }
    if(key==="wordsearch"&&visibility.slovolovClock.before!=null&&(!visibility.slovolovClock.backgroundStopped||!visibility.slovolovClock.after||visibility.slovolovClock.after===visibility.slovolovClock.before||!exit.slClockCleared))failures.push("wordsearch: SlovoLov gameplay clock did not pause, resume and clean up "+JSON.stringify({visibility:visibility.slovolovClock,exit}));
    if(key==="sea"&&visibility.before.seaWaterLive&&await page.evaluate(()=>document.body.classList.contains("sea-water-live")))failures.push("sea: water renderer remained active after leaving Sea Battle");
   }catch(e){failures.push(key+": "+e.message);try{await page.evaluate(()=>Screens.games());}catch(_){}}
  }
  assert.deepEqual(failures,[],"all 38 core games plus coloring start, render, fit 320px viewport, stay out of fullscreen and clean up");
  assert.deepEqual(pageErrors,[],"no uncaught runtime errors across the 39 game launch/exit flows");
  // Repeated entry/exit and focus changes catch stale handlers and game loops that survive navigation.
  await page.evaluate(()=>Screens.games());
  for(let cycle=0;cycle<3;cycle++){
   const opened=await page.evaluate(()=>{
    const b=Array.from(document.querySelectorAll("#stage .um-game")).find(x=>x.getAttribute("aria-label")==="Открыть игру TeТраПад");
    if(!b)return false;b.click();return true;
   });
   assert.ok(opened,"Tetris is available for lifecycle cycle "+cycle);
   await page.waitForFunction(()=>Play.type==="tetris"&&!!Play.state,{timeout:5000});
   const beforeFocus=await page.evaluate(()=>({type:Play.type,state:!!Play.state,navHidden:document.getElementById("umPortalNav").hidden}));
   await page.evaluate(()=>{window.dispatchEvent(new Event("blur"));window.dispatchEvent(new Event("focus"));});
   await page.waitForTimeout(120);
   const afterFocus=await page.evaluate(()=>({type:Play.type,state:!!Play.state,navHidden:document.getElementById("umPortalNav").hidden}));
   assert.deepEqual(afterFocus,beforeFocus,"focus changes do not destroy or duplicate the active game session");
   const telemetryPointerEvents=await page.locator("#stage .ct-stat").first().evaluate(el=>getComputedStyle(el).pointerEvents).catch(()=>"none");
   assert.equal(telemetryPointerEvents,"none","read-only game telemetry cannot block portal header controls");
   await page.locator("#btnHome").click();
   await page.waitForFunction(()=>Play.state===null&&Play.stateType===null&&!document.getElementById("umPortalNav").hidden,{timeout:3000});
  }
  await nav("Главная");
  const homeState=await page.evaluate(()=>{
   const grids=Array.from(document.querySelectorAll("#stage .um-game-grid"));
   const tasks=Array.from(document.querySelectorAll("#stage .um-daily-list .um-daily-task"));
   return{home:!!document.querySelector("#stage .um-home-hero"),recent:grids[0]?.querySelectorAll(".um-game").length||0,favorites:grids[1]?.querySelectorAll(".um-game").length||0,daily:tasks.length,enabledDaily:tasks.filter(b=>!b.disabled).length,dbFavorites:DB.get("umPortal.favoriteGames",[]),localFavorites:localStorage.getItem("umPortal.favoriteGames"),dbOk:DB.ok,sections:document.getElementById("stage")?.innerText||""};
  });
  assert.ok(homeState.home,"Главная tab opens the redesigned home screen: "+JSON.stringify(homeState));
  assert.ok(homeState.recent>0,"home shows recently played games after actual launches");
  assert.ok(homeState.favorites>0,"home shows the saved favorite after reload: "+JSON.stringify(homeState));
  assert.ok(homeState.daily>0&&homeState.enabledDaily>0,"home shows actionable daily tasks");
  const recentButton=page.locator("#stage .um-game-grid").first().locator(".um-game").first();
  const recentLabel=await recentButton.getAttribute("aria-label");
  const recentName=(recentLabel||"").replace("Открыть игру ","");
  const recentKey=await page.evaluate(n=>Object.keys(META).find(k=>META[k].n===n),recentName);
  assert.ok(recentKey,"recent game card maps to a registered game");
  await recentButton.click();
  await page.waitForFunction(k=>Play.type===k&&!!Play.state,recentKey,{timeout:5000});
  await page.locator("#btnHome").click();
  await page.waitForFunction(()=>Play.state===null&&!document.getElementById("umPortalNav")?.hidden,{timeout:3000});
  await nav("Главная");
  const dailyTarget=await page.evaluate(()=>{
   const d=window.Achiev?.daily?.();if(!d)return{error:"daily achievement service is unavailable"};
   const i=d.tasks.findIndex(x=>!x.cl&&x.t&&META[x.t]);return i>=0?{i,key:d.tasks[i].t,name:d.tasks[i].name}:{error:"no actionable daily game task"};
  });
  assert.ok(!dailyTarget.error,"daily task is available: "+dailyTarget.error);
  await page.locator("#stage .um-daily-list .um-daily-task").nth(dailyTarget.i).click();
  await page.waitForFunction(k=>Play.type===k&&!!Play.state,dailyTarget.key,{timeout:5000});
  await page.locator("#btnHome").click();
  await page.waitForFunction(()=>Play.state===null&&!document.getElementById("umPortalNav")?.hidden,{timeout:3000});
  // Complete a real level through visible board taps and prove the unlocked level survives a reload.
  const progressSetup=await page.evaluate(()=>{
   const level=Array.from({length:ORDER.length},(_,i)=>i+1).find(n=>levelPlan(n).t==="lights");
   if(!level)return{error:"no Lights level found in the first campaign block"};
   Save.d.level=level;Save.put();Play.startLevel(level);return{level};
  });
  assert.ok(!progressSetup.error,"a deterministic Lights campaign level is available: "+progressSetup.error);
  await page.waitForFunction(()=>Play.type==="lights"&&!!Play.state,{timeout:5000});
  const lightSolution=await page.evaluate(()=>Play.state?.sol?.map((v,i)=>v?i:-1).filter(i=>i>=0)||[]);
  assert.ok(lightSolution.length>0,"Lights campaign exposes a non-empty minimum solution");
  for(const cell of lightSolution)await page.locator("#stage .grid .cell").nth(cell).click();
  await page.waitForFunction(level=>Save.d.level===level+1&&document.getElementById("ovWin")?.classList.contains("on"),progressSetup.level,{timeout:5000});
  await page.waitForFunction(level=>{try{return JSON.parse(localStorage.getItem("um11.save")||"{}").level===level+1;}catch(e){return false;}},progressSetup.level,{timeout:3000});
  await page.locator("#winNext").click();
  await page.waitForFunction(level=>Play.mode==="level"&&Play.level===level+1&&Play.type===levelPlan(level+1).t&&!!Play.state,progressSetup.level,{timeout:5000});
  const celtedHitTest=await page.locator("#stage .um-celted").evaluateAll(nodes=>nodes.map(root=>({root:getComputedStyle(root).pointerEvents,canvas:getComputedStyle(root.querySelector("canvas")).pointerEvents,buttons:[...root.querySelectorAll("button")].map(el=>getComputedStyle(el).pointerEvents)})));
  assert.ok(celtedHitTest.every(x=>x.root==="none"&&x.canvas==="auto"&&x.buttons.every(v=>v==="auto")),"Celted full-screen shell must pass through portal-header clicks while preserving board and button interaction: "+JSON.stringify(celtedHitTest));
  await page.locator("#btnHome").click();
  await page.waitForFunction(()=>Play.state===null&&!document.getElementById("umPortalNav")?.hidden,{timeout:3000});
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForFunction(level=>window.Save&&Save.d.level===level+1,progressSetup.level,{timeout:5000});
  assert.equal(await page.evaluate(()=>Save.d.level),progressSetup.level+1,"winning a campaign level persists the next unlocked level after reload");
  await nav("Главная");
  const familyCta=page.locator("#stage button").filter({hasText:"Открыть семейный клуб"});
  assert.equal(await familyCta.count(),1,"home dashboard presents the Family Club as its primary action");
  await familyCta.click();
  await page.waitForFunction(()=>document.querySelector("#stage .um-family-hero")!==null,{timeout:3000});
  assert.match(await page.locator("#stage").innerText(),/Один стол\. Вся семья\./,"Family Club opens from the home dashboard");
  // Reversi: legal opening move flips the enclosed disc; board remains square on mobile.
  await nav("Семья");
  const reversiCard=page.locator("#stage .um-family-game").filter({hasText:"Реверси"});
  assert.equal(await reversiCard.count(),1,"Reversi is available in Family Club");
  await reversiCard.locator("button").click();
  await page.waitForSelector("#stage .um-fbg-board.rev");
  assert.equal(await page.locator("#stage .um-fbg-board.rev .um-fbg-cell").count(),64,"Reversi renders an 8x8 board");
  const revGeometry=await page.locator("#stage .um-fbg-board.rev").evaluate(e=>{const r=e.getBoundingClientRect();return{w:r.width,h:r.height};});
  assert.ok(Math.abs(revGeometry.w-revGeometry.h)<3,"Reversi board preserves square geometry");
  const revCells=page.locator("#stage .um-fbg-board.rev .um-fbg-cell");
  await revCells.nth(20).click();
  assert.ok((await revCells.nth(20).getAttribute("class")).includes("p1"),"Reversi legal move places player one disc");
  assert.ok((await revCells.nth(28).getAttribute("class")).includes("p1"),"Reversi legal move flips the enclosed opponent disc");
  await page.locator("#stage .um-fbg-back").click();
  await page.waitForSelector("#stage .um-family-hero");
  // Gomoku: legal stone placement and a 15x15 square board.
  const gomokuCard=page.locator("#stage .um-family-game").filter({hasText:"Гомоку"});
  assert.equal(await gomokuCard.count(),1,"Gomoku is available in Family Club");
  await gomokuCard.locator("button").click();
  await page.waitForSelector("#stage .um-fbg-board.gom");
  const gomCells=page.locator("#stage .um-fbg-board.gom .um-fbg-cell");
  assert.equal(await gomCells.count(),225,"Gomoku renders a 15x15 board");
  const gomGeometry=await page.locator("#stage .um-fbg-board.gom").evaluate(e=>{const r=e.getBoundingClientRect();return{w:r.width,h:r.height};});
  assert.ok(Math.abs(gomGeometry.w-gomGeometry.h)<3,"Gomoku board preserves square geometry");
  await gomCells.nth(112).click();
  assert.ok((await gomCells.nth(112).getAttribute("class")).includes("p1"),"Gomoku accepts a legal stone placement");
  await page.locator("#stage .um-fbg-back").click();
  await page.waitForSelector("#stage .um-family-hero");
  // Dots and Boxes: square 4x4 box grid and legal edge interaction.
  const dotsCard=page.locator("#stage .um-family-game").filter({hasText:"Точки и квадраты"});
  assert.equal(await dotsCard.count(),1,"Dots and Boxes is available in Family Club");
  await dotsCard.locator("button").click();
  await page.waitForSelector("#stage .um-dots-board");
  const dotsBoard=page.locator("#stage .um-dots-board");
  assert.equal(await dotsBoard.locator(".um-dots-dot").count(),25,"4x4 board has 25 dots");
  assert.equal(await dotsBoard.locator(".um-dots-edge").count(),40,"4x4 board has 40 edges");
  const dotsGeometry=await dotsBoard.evaluate(e=>{const r=e.getBoundingClientRect();return{w:r.width,h:r.height};});
  assert.ok(Math.abs(dotsGeometry.w-dotsGeometry.h)<3,"Dots and Boxes board preserves square geometry");
  const dotRects=await dotsBoard.locator(".um-dots-dot").evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height};}));
  assert.equal(dotRects.length,25,"all 25 dot centres are present");
  const xs=[...new Set(dotRects.map(p=>Math.round(p.x*10)/10))].sort((a,b)=>a-b);
  const ys=[...new Set(dotRects.map(p=>Math.round(p.y*10)/10))].sort((a,b)=>a-b);
  assert.equal(xs.length,5,"five evenly spaced columns of dots");
  assert.equal(ys.length,5,"five evenly spaced rows of dots");
  const dx=xs.slice(1).map((x,i)=>x-xs[i]),dy=ys.slice(1).map((y,i)=>y-ys[i]);
  assert.ok(dx.every(x=>Math.abs(x-dx[0])<1.5),"horizontal dot spacing is symmetric");
  assert.ok(dy.every(y=>Math.abs(y-dy[0])<1.5),"vertical dot spacing is symmetric");
  assert.ok(Math.abs(dx[0]-dy[0])<1.5,"horizontal and vertical grid pitch match");
  await dotsBoard.locator(".um-dots-edge.horizontal").first().click();
  assert.ok((await dotsBoard.locator(".um-dots-edge.horizontal").first().getAttribute("class")).includes("p1"),"edge belongs to player one after a legal move");
  await page.locator("#stage .um-fbg-back").click();
  await page.waitForSelector("#stage .um-family-hero");
  // Snakes and Ladders: four-player local setup, square 100-cell board and real dice action.
  const snakesCard=page.locator("#stage .um-family-game").filter({hasText:"Змеи и лестницы"});
  assert.equal(await snakesCard.count(),1,"Snakes and Ladders is available as a local family game");
  await snakesCard.locator("button").click();
  await page.waitForSelector("#stage .um-snakes-board");
  const snakesBoard=page.locator("#stage .um-snakes-board");
  assert.equal(await snakesBoard.locator(".um-snakes-cell").count(),100,"Snakes and Ladders renders all 100 squares");
  const snakesGeometry=await snakesBoard.evaluate(e=>{const r=e.getBoundingClientRect();return{w:r.width,h:r.height};});
  assert.ok(Math.abs(snakesGeometry.w-snakesGeometry.h)<3,"Snakes and Ladders board preserves square geometry");
  await page.locator("#stage .um-snakes-settings select").selectOption("4");
  await page.evaluate(()=>{window.__familySmokeRandom=Math.random;Math.random=()=>0;});
  await page.locator("#stage button").filter({hasText:"Бросить кубик"}).click();
  await page.evaluate(()=>{Math.random=window.__familySmokeRandom;delete window.__familySmokeRandom;});
  assert.match(await page.locator("#stage .um-fbg-turn").innerText(),/Ход игрока 2/,"Snakes and Ladders advances to the next player after a roll");
  assert.equal(await snakesBoard.locator('.um-snakes-cell[data-square="1"] .um-snakes-token').count(),1,"a legal dice roll moves the first player onto square one");
  await page.locator("#stage .um-fbg-back").click();
  await page.waitForSelector("#stage .um-family-hero");
  await nav("Главная");
  await nav("Семья");
  // Ludo: playable 2–4 player board, exact local launch and a deterministic legal token release.
  const ludoCard=page.locator("#stage .um-family-game").filter({hasText:"Лудо"});
  assert.equal(await ludoCard.count(),1,"Ludo is available as a playable family game");
  await ludoCard.locator("button").click();
  await page.waitForSelector("#stage .um-ludo-board");
  const ludoBoard=page.locator("#stage .um-ludo-board");
  assert.equal(await ludoBoard.locator(".um-ludo-cell").count(),225,"Ludo renders a 15x15 board");
  assert.equal(await ludoBoard.locator(".um-ludo-token").count(),8,"two-player Ludo starts with eight tokens");
  const ludoGeometry=await ludoBoard.evaluate(e=>{const r=e.getBoundingClientRect();return{w:r.width,h:r.height};});
  assert.ok(Math.abs(ludoGeometry.w-ludoGeometry.h)<3,"Ludo board preserves square geometry");
  await page.locator("#stage .um-ludo-settings select").first().selectOption("4");
  assert.equal(await ludoBoard.locator(".um-ludo-token").count(),16,"four-player Ludo renders all sixteen tokens");
  await page.evaluate(()=>{window.__familySmokeRandom=Math.random;Math.random=()=>0.999999;});
  await page.locator("#stage button").filter({hasText:"Бросить кубик"}).click();
  await page.evaluate(()=>{Math.random=window.__familySmokeRandom;delete window.__familySmokeRandom;});
  assert.equal(await page.locator("#stage .um-ludo-token.legal").count(),4,"a six exposes all four base tokens as legal choices");
  await page.locator("#stage .um-ludo-token.legal").first().click();
  assert.equal(await page.locator('#stage .um-ludo-token[aria-label*="позиция 1"]').count(),1,"a legal six releases exactly one token onto the ring");
  assert.match(await page.locator("#stage .um-fbg-turn").innerText(),/Ход: Голубые/,"a six grants the active player another turn");
  await page.locator("#stage .um-fbg-back").click();
  await page.waitForSelector("#stage .um-family-hero");
  // Domino: opening double, double-ended placement and both Draw/Block modes.
  const dominoCard=page.locator("#stage .um-family-game").filter({hasText:"Домино"});
  assert.equal(await dominoCard.count(),1,"Domino is available as a playable family game");
  await dominoCard.locator("button").click();
  await page.waitForSelector("#stage .um-domino-chain-wrap");
  await page.locator("#stage button").filter({hasText:"Выложить начальную костяшку"}).click();
  assert.equal(await page.locator("#stage .um-domino-chain .um-domino-tile").count(),1,"Domino places the selected opening tile");
  const playableDomino=page.locator("#stage .um-domino-hand-tile.playable").first();
  assert.ok(await page.locator("#stage .um-domino-hand-tile.playable").count()>0,"Domino enables a matching tile in the next player's hand");
  await playableDomino.click();
  const sideChoice=page.locator("#stage .um-domino-side-choice button");
  assert.equal(await sideChoice.count(),2,"a tile matching both chain ends offers a side choice");
  await sideChoice.first().click();
  assert.equal(await page.locator("#stage .um-domino-chain .um-domino-tile").count(),2,"Domino places the chosen tile at one end");
  await page.locator("#stage .um-fbg-back").click();
  await page.waitForSelector("#stage .um-family-hero");
  await dominoCard.locator("button").click();
  await page.waitForSelector("#stage .um-domino-chain-wrap");
  await page.locator("#stage .um-domino-settings select").nth(1).selectOption("block");
  assert.match(await page.locator("#stage .um-domino-stock").innerText(),/В запасе: 0/,"Block mode closes the draw pile");
  await page.locator("#stage button").filter({hasText:"Выложить начальную костяшку"}).click();
  assert.equal(await page.locator("#stage .um-domino-chain .um-domino-tile").count(),1,"Block mode starts with the opening tile");
  assert.match(await page.locator("#stage .um-domino-stock").innerText(),/В запасе: 0/,"Block mode does not offer a draw pile");
  await page.locator("#stage .um-fbg-back").click();
  await page.waitForSelector("#stage .um-family-hero");
  // Dedicated Nonogram campaign: catalog resume, stable retry, solve, unlock, and next level.
  await page.evaluate(()=>DB.del("um18.nono.campaign.v1"));
  await nav("Игры");
  const nonoName=await page.evaluate(()=>META.nono?.n||"Нонограммы");
  const nonoCard=page.locator("#stage .um-game").filter({hasText:nonoName});
  assert.equal(await nonoCard.count(),1,"Nonogram has one launch card in the active catalogue");
  await nonoCard.click();
  await page.waitForFunction(()=>Play.type==="nono"&&Play.mode==="nono"&&Play.level===1&&!!Play.state,{timeout:5000});
  const firstNono=await page.evaluate(()=>JSON.stringify(Play.state.pic));
  await page.locator("#btnAgain").click();
  await page.waitForFunction(()=>Play.type==="nono"&&Play.mode==="nono"&&Play.level===1&&!!Play.state,{timeout:3000});
  assert.equal(await page.evaluate(()=>JSON.stringify(Play.state.pic)),firstNono,"Nonogram retry restarts the same numbered puzzle");
  const nonoSolution=await page.evaluate(()=>Play.state.pic.flatMap((row,r)=>row.map((v,c)=>v?{r:r+1,c:c+1}:null).filter(Boolean)));
  assert.ok(nonoSolution.length>0,"level 1 Nonogram exposes filled cells to solve");
  for(const cell of nonoSolution)await page.locator('#stage button[aria-label="Клетка '+cell.r+','+cell.c+'"]').click();
  await page.waitForFunction(()=>document.getElementById("ovWin")?.classList.contains("on")&&DB.get("um18.nono.campaign.v1",0)===2,{timeout:7000});
  assert.equal((await page.locator("#winNext").innerText()).trim(),"Следующий уровень →","Nonogram victory offers the next numbered level");
  await page.locator("#winNext").click();
  await page.waitForFunction(()=>Play.type==="nono"&&Play.mode==="nono"&&Play.level===2&&!!Play.state,{timeout:5000});
  assert.equal(await page.evaluate(()=>DB.get("um18.nono.campaign.v1",0)),2,"winning level 1 persists level 2 as the resume point");
  const secondNono=await page.evaluate(()=>JSON.stringify(Play.state.pic));
  await page.locator("#btnAgain").click();
  await page.waitForFunction(()=>Play.type==="nono"&&Play.mode==="nono"&&Play.level===2&&!!Play.state,{timeout:3000});
  assert.equal(await page.evaluate(()=>JSON.stringify(Play.state.pic)),secondNono,"level 2 retry does not generate a random replacement");
  await page.locator("#btnHome").click();
  await page.waitForFunction(()=>Play.state===null&&!document.getElementById("umPortalNav")?.hidden,{timeout:3000});
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.__UM_PORTAL_SHELL__&&window.DB,{timeout:10000});
  assert.equal(await page.evaluate(()=>DB.get("um18.nono.campaign.v1",0)),2,"Nonogram campaign resume point survives a full reload");
  await nav("Игры");
  await page.locator("#stage .um-game").filter({hasText:nonoName}).click();
  await page.waitForFunction(()=>Play.type==="nono"&&Play.mode==="nono"&&Play.level===2&&!!Play.state,{timeout:5000});
  await page.locator("#btnHome").click();
  await page.waitForFunction(()=>Play.state===null&&!document.getElementById("umPortalNav")?.hidden,{timeout:3000});
  await page.goto(entryUrl,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.UM13&&typeof window.UM13.pack==="function");
  const backup=await page.evaluate(()=>{
   const U=UM13,code=U.pack(),decoded=U.unpack(code),parts=U.parts(code),reassembled=parts.slice().reverse().reduce((result,part)=>{const next=U.takePart(part);return next||result;},null);
   let corruptRejected=false;try{U.unpack(code.slice(0,-1)+(code.endsWith("0")?"1":"0"));}catch(e){corruptRejected=/контрольная сумма/.test(e.message);}
   return{prefix:code.slice(0,4),parts:parts.length,profileSame:JSON.stringify(decoded.profile)===JSON.stringify(U.profile),saveSame:JSON.stringify(decoded.save)===JSON.stringify(Save.d),statSame:JSON.stringify(decoded.stat)===JSON.stringify(Stat.d),ledgerSame:JSON.stringify(decoded.ledger)===JSON.stringify(Ledger.d),reassembled:!!reassembled&&JSON.stringify(reassembled.profile)===JSON.stringify(decoded.profile)&&JSON.stringify(reassembled.save)===JSON.stringify(decoded.save),corruptRejected};
  });
  assert.equal(backup.prefix,"UM2.","export format remains compatible");
  assert.ok(backup.parts>=1,"UM2 backup is split into transportable parts");
  assert.ok(backup.profileSame&&backup.saveSame&&backup.statSame&&backup.ledgerSame,"UM2 round-trip preserves profile, save, statistics and ledger: "+JSON.stringify(backup));
  assert.ok(backup.reassembled,"UM2 parts reassemble correctly even when received out of order: "+JSON.stringify(backup));
  assert.ok(backup.corruptRejected,"UM2 rejects a modified payload checksum");
  // Responsive acceptance: revisit every primary portal section at narrow, common and landscape viewports.
  const responsive=[];
  for(const viewport of [{width:320,height:720},{width:360,height:800},{width:390,height:844},{width:430,height:932},{width:844,height:390}]){
   await page.setViewportSize(viewport);
   for(const section of ["Главная","Игры","Магазин","Профиль","Ещё"]){
    await nav(section);
    await page.waitForTimeout(40);
    const metrics=await page.evaluate(()=>({
     viewport:document.documentElement.clientWidth,
     document:document.documentElement.scrollWidth,
     stage:document.getElementById("stage")?.clientWidth||0,
     stageScroll:document.getElementById("stage")?.scrollWidth||0,
     nav:document.getElementById("umPortalNav")?.getBoundingClientRect().width||0
    }));
    responsive.push({viewport,section,...metrics});
    assert.ok(metrics.document<=metrics.viewport+1,"horizontal page overflow at "+viewport.width+"x"+viewport.height+" on "+section+": "+JSON.stringify(metrics));
    assert.ok(metrics.stage<=metrics.viewport+1,"portal stage exceeds viewport at "+viewport.width+"x"+viewport.height+" on "+section+": "+JSON.stringify(metrics));
    assert.ok(metrics.nav===0||metrics.nav<=metrics.viewport+1,"portal navigation exceeds viewport at "+viewport.width+"x"+viewport.height+" on "+section+": "+JSON.stringify(metrics));
   }
  }
  console.log("Responsive portal viewport sweep: "+JSON.stringify(responsive));
  console.log("Portal browser smoke: 38 core games + coloring album; 320px layout; launch/render/exit; favorites, shop, daily tasks, profile, UM2 full round-trip, multipart and checksum validation.");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
