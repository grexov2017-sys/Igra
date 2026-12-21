"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 const page=await context.newPage(),pageErrors=[],failedRequests=[];
 page.on("requestfailed",r=>failedRequests.push(r.url()+": "+r.failure()?.errorText));
 await page.addInitScript(()=>{window.addEventListener("error",e=>console.error("WINDOW_ERROR",e.message,e.filename,e.lineno,e.colno,e.error&&e.error.stack));let seed=0x1a2b3c4d;Math.random=function(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};});
 page.on("pageerror",e=>pageErrors.push(e.stack||e.message));

 const origin="http://127.0.0.1:8765";
 const entry=process.env.PORTAL_FILE||"Hello World.html";
 const standalone=entry.includes("Igra-standalone.html");
 const entryUrl=origin+"/"+entry.split("/").map(encodeURIComponent).join("/");
 await page.route("**/*",route=>{
  const u=new URL(route.request().url());
  if(u.origin===origin)return route.continue();
  return route.abort();
 });
 try{
  await page.goto(entryUrl,{waitUntil:"domcontentloaded",timeout:30000});
  await page.waitForFunction(()=>window.__UM_PORTAL_SHELL__&&document.querySelector("#umPortalNav"),null,{timeout:20000}).catch(async e=>{console.error("BOOT_DIAGNOSTICS",JSON.stringify({title:await page.title(),url:page.url(),body:(await page.locator("body").innerText().catch(()=>"" )).slice(0,2000),pageErrors,failedRequests:failedRequests.slice(0,8),blockedExternalRequests:failedRequests.length}));throw e;});
  await page.waitForTimeout(150);
  assert.deepEqual(pageErrors,[],"no uncaught runtime errors during portal bootstrap");
  const lifecycleSource=await page.evaluate(()=>document.documentElement.innerHTML);
  // Keep the delayed-IDB startup timing contract covered in both portal and standalone smoke.
  assert.ok(lifecycleSource.includes("wait(6500,finish)"),"IndexedDB restore wait outlasts the six-second open guard");
  assert.ok(lifecycleSource.includes("wait(7000,function(){once(0);})"),"portal bootstrap fallback cannot race a delayed IndexedDB open");
  const boot=await page.evaluate(()=>({
   app:!!document.getElementById("app"),stage:!!document.getElementById("stage"),
   nav:[...document.querySelectorAll("#umPortalNav button")].map(x=>x.innerText.trim()),
   meta:Object.keys(META||{}).length,order:(ORDER||[]).length,
   portal:document.body.classList.contains("um-portal-on"),debug:!!window.__UM_DEBUG__,slovolov:!!window.GameSlovolov
  }));
  assert.ok(boot.app&&boot.stage&&boot.portal&&boot.debug&&boot.slovolov,"portal shell and game modules mounted");
  assert.deepEqual(boot.nav.map(x=>x.replace(/\s+/g," ").trim()).filter(Boolean).length,5,"five bottom navigation destinations");
  assert.equal(boot.meta,32);assert.equal(boot.order,32);
  async function nav(label){await page.locator("#umPortalNav button").filter({hasText:label}).click();}
  await nav("Игры");
  const search=page.locator('#stage input[aria-label="Поиск игр"]');
  await search.waitFor();
  assert.equal(await page.locator("#stage .um-game").count(),34,"all 34 catalogue cards visible");
  const filterMetrics=await page.locator("#stage .um-filter button").first().evaluate(el=>({min:getComputedStyle(el).minHeight,font:getComputedStyle(document.querySelector("#stage .um-search")).fontSize}));
  assert.ok(parseFloat(filterMetrics.min)>=44,"category filters meet 44px touch target");
  assert.ok(parseFloat(filterMetrics.font)>=16,"search text avoids mobile auto-zoom");
  const fav=page.locator("#stage .um-game-wrap").first().locator(".um-fav-toggle");
  await fav.click();assert.equal(await fav.getAttribute("aria-pressed"),"true");
  await fav.click();assert.equal(await fav.getAttribute("aria-pressed"),"false");
  await search.fill("Судоку");
  await page.waitForFunction(()=>document.querySelectorAll("#stage .um-game").length===1);
  assert.match(await page.locator("#stage [role=status]").first().innerText(),/1 из 34/);
  await search.fill("");
  await page.waitForFunction(()=>document.querySelectorAll("#stage .um-game").length===34);
  await nav("Магазин");
  await page.locator('#stage [aria-label="Категории магазина"]').waitFor();
  await page.evaluate(()=>{window.UM13.profile.coins=1000;window.UM13.putProfile();});
  await page.locator("#stage .um-filter button").filter({hasText:"Рубашки карт"}).click();
  assert.equal(await page.locator("#stage .um-game").count(),5,"card back catalog is active");
  await page.locator("#stage .um-game").nth(1).click();
  await page.waitForFunction(()=>window.UM13.profile.unl["portal:cardBack:emerald"]===1);
  assert.equal(await page.locator("#stage .um-game").nth(1).getAttribute("aria-pressed"),"true");
  await page.getByRole("button",{name:"Столы",exact:true}).click();
  assert.equal(await page.locator("#stage .um-game").count(),5,"table catalog is active");
  await page.locator("#stage .um-game").nth(1).click();
  await page.waitForFunction(()=>window.UM13.profile.unl["portal:table:ocean"]===1);
  await page.locator("#stage .um-filter button").filter({hasText:"Победы"}).click();
  assert.equal(await page.locator("#stage .um-game").count(),5,"victory effects catalog is active");
  await page.locator("#stage .um-game").nth(1).click();
  await page.waitForFunction(()=>window.UM13.profile.unl["portal:victory:confetti"]===1);
  assert.equal(await page.evaluate(()=>window.UM13.profile.coins),715,"cosmetic purchases deduct virtual coins exactly once");
  await page.evaluate(()=>{window.UM13.profile.coins=0;window.UM13.putProfile();});
  await page.locator("#stage .um-filter button").filter({hasText:"Рубашки карт"}).click();
  await page.locator("#stage .um-game").nth(2).click();
  assert.equal(await page.evaluate(()=>!!window.UM13.profile.unl["portal:cardBack:sapphire"]),false,"insufficient balance cannot unlock a cosmetic");
  assert.equal(await page.evaluate(()=>window.UM13.profile.coins),0,"failed purchase leaves wallet unchanged");
  await nav("Профиль");
  assert.match(await page.locator("#stage").innerText(),/Изумрудная.*Синий океан.*Конфетти/s,"profile reflects equipped card back, table and victory effect");
  const name=page.locator("#umProfileName");await name.fill("Browser Smoke");await name.press("Enter");
  await page.waitForFunction(()=>document.querySelector("#stage .um-h1")?.innerText==="Browser Smoke");
  const standalone=entry.startsWith("dist/");
  await nav("Игры");
  const persistentFavorite=page.locator("#stage .um-game-wrap").first().locator(".um-fav-toggle");
  await persistentFavorite.click();
  assert.equal(await persistentFavorite.getAttribute("aria-pressed"),"true","favorite is enabled before reload");
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.__UM_PORTAL_SHELL__&&document.getElementById("umPortalNav"),null,{timeout:20000});
  await nav("Игры");
  assert.equal(await page.locator("#stage .um-game-wrap").first().locator(".um-fav-toggle").getAttribute("aria-pressed"),"true","favorite survives page reload");
  await nav("Профиль");
  assert.match(await page.locator("#stage").innerText(),/Browser Smoke.*Изумрудная.*Синий океан.*Конфетти/s,"nickname and equipped cosmetics survive page reload");
  await nav("Игры");
  assert.match(await page.locator("#stage").innerText(),/34 игр/,"unified catalog includes 32 main games and both card projects");
  await page.locator("#stage .um-filter button").filter({hasText:"Карточные"}).click();
  assert.equal(await page.locator("#stage .um-game-grid .um-game").count(),2,"Card games category contains Poker and Durak");
  assert.match(await page.locator("#stage").innerText(),/Mafia Poker Club.*Mafia Durak Society/s);
  await nav("Магазин");
  await page.evaluate(()=>{window.UM13.profile.coins=50000;window.UM13.putProfile();});
  await page.getByRole("button",{name:"Poker · клубы",exact:true}).click();
  assert.equal(await page.locator("#stage .um-game").count(),5,"Poker has its own premium club catalog");
  await page.locator("#stage .um-game").first().click();
  await page.waitForFunction(()=>window.UM13.profile.unl["portal:pokerRoom:poker_room_noir"]===1);
  await page.getByRole("button",{name:"Poker · столы",exact:true}).click();
  await page.locator("#stage .um-game").first().click();
  await page.waitForFunction(()=>window.UM13.profile.unl["portal:pokerTable:poker_table_walnut"]===1);
  await page.getByRole("button",{name:"Poker · рубашки",exact:true}).click();
  await page.locator("#stage .um-game").first().click();
  await page.waitForFunction(()=>window.UM13.profile.unl["portal:pokerBack:poker_back_crest"]===1);
  await page.getByRole("button",{name:"Дурак · клубы",exact:true}).click();
  assert.equal(await page.locator("#stage .um-game").count(),5,"Durak has its own premium club catalog");
  await page.locator("#stage .um-game").first().click();
  await page.waitForFunction(()=>window.UM13.profile.unl["portal:durakRoom:durak_room_tavern"]===1);
  await page.getByRole("button",{name:"Дурак · столы",exact:true}).click();
  await page.locator("#stage .um-game").first().click();
  await page.waitForFunction(()=>window.UM13.profile.unl["portal:durakTable:durak_table_felt"]===1);
  await page.getByRole("button",{name:"Дурак · рубашки",exact:true}).click();
  await page.locator("#stage .um-game").first().click();
  await page.waitForFunction(()=>window.UM13.profile.unl["portal:durakBack:durak_back_spade"]===1);
  assert.equal(await page.evaluate(()=>window.UM13.profile.coins),41600,"Mafia shop purchases deduct the exact virtual price");
  await nav("Игры");
  await page.locator("#stage .um-filter button").filter({hasText:"Карточные"}).click();
  await page.locator("#stage .um-game").filter({hasText:"Mafia Poker Club"}).click();
  await page.waitForFunction(()=>{const l=document.getElementById("umMafiaLayer"),f=document.getElementById("umMafiaFrame");return l&&!l.hidden&&f&&f.contentDocument&&f.contentDocument.getElementById("topSeats");},null,{timeout:10000});
  const catalogPoker=page.frameLocator("#umMafiaFrame");
  await catalogPoker.locator("#myCards .card").first().waitFor();
  await catalogPoker.locator("#storyCurtain").waitFor({state:"visible"});
  assert.match(await catalogPoker.locator("#storyTitle").innerText(),/Последняя раздача в клубе «Мрамор»/,"Poker opens its unique cinematic prologue");
  await catalogPoker.getByRole("button",{name:"Начать фильм"}).click();
  assert.equal(await catalogPoker.locator("#storyCurtain").isHidden(),true,"Poker intro can be started and dismissed");
  await catalogPoker.locator("body").evaluate(()=>window.MafiaStory.afterGame());
  assert.match(await catalogPoker.locator("#storyCopy").innerText(),/жетон с чужой гравировкой/,"Poker first completed hand reveals a new story clue");
  await catalogPoker.getByRole("button",{name:"Поддержать Веру и сохранить улику"}).click();
  assert.equal(await catalogPoker.locator("body").evaluate(()=>JSON.parse(localStorage.getItem("mafia-poker-story-v1")).choice),"vera","Poker role choice persists locally");
  await catalogPoker.locator("body").evaluate(()=>{window.MafiaStory.afterGame();window.MafiaStory.afterGame();});
  assert.match(await catalogPoker.locator("#storyCopy").innerText(),/потайной ячейке/,"Poker second chapter follows the Vera branch");
  await catalogPoker.getByRole("button",{name:"Спуститься в архив"}).click();
  await catalogPoker.locator("body").evaluate(()=>{window.MafiaStory.afterGame();window.MafiaStory.afterGame();});
  assert.match(await catalogPoker.locator("#storyKicker").innerText(),/ФИНАЛ СЕЗОНА/,"Poker unlocks its season finale after further play");
  await catalogPoker.getByRole("button",{name:"Опубликовать Чёрную книгу"}).click();
  assert.equal(await catalogPoker.locator("body").evaluate(()=>JSON.parse(localStorage.getItem("mafia-poker-story-v1")).finaleChoice),"publish","Poker finale choice persists locally");

  assert.ok(await catalogPoker.locator(".table").evaluate(x=>getComputedStyle(x).transform!=="none"),"Poker table receives 3D transform styling");
  await catalogPoker.locator(".player-hand-stage .live-hand").waitFor();
  assert.equal(await catalogPoker.locator(".player-hand-stage .live-hand").count(),1,"Poker player cards are held by an animated illustrated hand");
  assert.match(await catalogPoker.locator("body").evaluate(x=>getComputedStyle(x).backgroundImage),/radial-gradient/,"Poker renders the private-club ambient room");
  const pokerTheme=await catalogPoker.locator("html").evaluate(x=>{const s=getComputedStyle(x);return{room:s.getPropertyValue("--um-club-bg").trim(),table:s.getPropertyValue("--um-table-bg").trim(),back:s.getPropertyValue("--um-card-back").trim()};});
  assert.ok(pokerTheme.room&&pokerTheme.table&&pokerTheme.back,"Poker applies the purchased club, felt and card-back themes inside the iframe");
  assert.match(await catalogPoker.locator(".table").evaluate(x=>getComputedStyle(x).backgroundImage),/radial-gradient/,"Poker felt renders the selected table skin");
  assert.match(await catalogPoker.locator(".player-hand-stage .live-hand").evaluate(x=>getComputedStyle(x).animationName),/handBreath/,"Poker hand has a subtle idle animation");
  await catalogPoker.locator("#checkCall:not(:disabled)").waitFor({timeout:10000});
  await catalogPoker.locator("#checkCall").click();
  assert.ok(await catalogPoker.locator("#playerHandStage.hand-action").count()===1,"Poker player hand reaches forward during a move");


  await page.locator("#umMafiaClose").click();
  await page.waitForFunction(()=>document.getElementById("umMafiaLayer").hidden);
  await nav("Игры");
  await page.locator("#stage .um-filter button").filter({hasText:"Карточные"}).click();
  await page.locator("#stage .um-game").filter({hasText:"Mafia Durak Society"}).click();
  await page.waitForFunction(()=>{const l=document.getElementById("umMafiaLayer"),f=document.getElementById("umMafiaFrame");return l&&!l.hidden&&f&&f.contentDocument&&f.contentDocument.getElementById("opponent");},null,{timeout:10000});
  const catalogDurak=page.frameLocator("#umMafiaFrame");
  await catalogDurak.locator("#hand .card").first().waitFor();
  await catalogDurak.locator("#storyCurtain").waitFor({state:"visible"});
  assert.match(await catalogDurak.locator("#storyTitle").innerText(),/Дурак не тот, кто проиграл/,"Durak opens its own cinematic prologue");
  await catalogDurak.getByRole("button",{name:"Пропустить вступление"}).click();
  assert.equal(await catalogDurak.locator("#storyCurtain").isHidden(),true,"Durak intro can be skipped");
  await catalogDurak.locator("body").evaluate(()=>window.MafiaStory.afterGame());
  assert.match(await catalogDurak.locator("#storyCopy").innerText(),/подменено/,"Durak first completed game reveals its own mystery");
  await catalogDurak.getByRole("button",{name:"Сказать правду всему обществу"}).click();
  assert.equal(await catalogDurak.locator("body").evaluate(()=>JSON.parse(localStorage.getItem("mafia-durak-story-v1")).choice),"truth","Durak role choice persists independently");
  await catalogDurak.locator("body").evaluate(()=>{window.MafiaStory.afterGame();window.MafiaStory.afterGame();});
  assert.match(await catalogDurak.locator("#storyCopy").innerText(),/Общество раскалывается/,"Durak second chapter follows the truth branch");
  await catalogDurak.getByRole("button",{name:"Пойти по следу"}).click();
  await catalogDurak.locator("body").evaluate(()=>{window.MafiaStory.afterGame();window.MafiaStory.afterGame();});
  assert.match(await catalogDurak.locator("#storyKicker").innerText(),/ФИНАЛ СЕЗОНА/,"Durak unlocks its season finale after further play");
  await catalogDurak.getByRole("button",{name:"Назвать настоящего предателя"}).click();
  assert.equal(await catalogDurak.locator("body").evaluate(()=>JSON.parse(localStorage.getItem("mafia-durak-story-v1")).finaleChoice),"truth","Durak finale choice persists locally");

  assert.ok(await catalogDurak.locator(".field").evaluate(x=>getComputedStyle(x).transform!=="none"),"Durak table receives 3D transform styling");
  await catalogDurak.locator(".hand-stage .live-hand").waitFor();
  assert.equal(await catalogDurak.locator(".hand-stage .live-hand").count(),1,"Durak cards are held by an animated illustrated hand");
  assert.match(await catalogDurak.locator("body").evaluate(x=>getComputedStyle(x).backgroundImage),/radial-gradient/,"Durak renders the private-club ambient room");
  const durakTheme=await catalogDurak.locator("html").evaluate(x=>{const s=getComputedStyle(x);return{room:s.getPropertyValue("--um-club-bg").trim(),table:s.getPropertyValue("--um-table-bg").trim(),back:s.getPropertyValue("--um-card-back").trim()};});
  assert.ok(durakTheme.room&&durakTheme.table&&durakTheme.back,"Durak applies the purchased club, field and card-back themes inside the iframe");
  assert.match(await catalogDurak.locator(".field").evaluate(x=>getComputedStyle(x).backgroundImage),/radial-gradient/,"Durak field renders the selected table skin");
  await catalogDurak.locator("#primary:not(:disabled)").waitFor({timeout:10000});
  await catalogDurak.locator("#hand .card").first().click();
  assert.ok(await catalogDurak.locator("#hand .card.selected").count()===1,"Durak hand cards can be selected over the hand illustration");
  await catalogDurak.locator("#primary").click();
  assert.ok(await catalogDurak.locator("#playerHandStage.hand-action").count()===1,"Durak player hand reaches forward to play a card");


  await page.locator("#umMafiaClose").click();
  await page.waitForFunction(()=>document.getElementById("umMafiaLayer").hidden);

  await nav("Ещё");
  assert.match(await page.locator("#stage").innerText(),/Инструменты/);
  const pokerLink=page.locator("#stage .um-actions button").filter({hasText:"Mafia Poker Club"});
  assert.equal(await pokerLink.count(),1,"Poker project link in More");
  await pokerLink.click();
  await page.waitForFunction(()=>{const l=document.getElementById("umMafiaLayer"),f=document.getElementById("umMafiaFrame");return l&&!l.hidden&&f&&f.contentDocument&&f.contentDocument.getElementById("topSeats");},null,{timeout:10000});
  if(standalone)assert.ok(await page.locator("#umMafiaFrame").evaluate(x=>!!x.srcdoc),"standalone embeds Poker HTML in srcdoc");
  else assert.match(await page.locator("#umMafiaFrame").getAttribute("src"),/projects\/mafia-poker-club\/index\.html/);
  const poker=page.frameLocator("#umMafiaFrame");
  await poker.locator("#myCards .card").first().waitFor();
  assert.equal(await poker.locator("#myCards .card").count(),2,"Poker deals two private cards");
  await poker.locator(".player-hand-stage .live-hand").waitFor();
  assert.equal(await poker.locator("#playerHandStage").count(),1,"Poker player hand scene is bundled in standalone HTML");

  const pokerAction=poker.locator("#checkCall");
  for(let i=0;i<100;i++){if(!(await pokerAction.isDisabled()))break;await page.waitForTimeout(100);}
  assert.equal(await pokerAction.isDisabled(),false,"Poker waits for the human turn");
  await pokerAction.click();await page.waitForTimeout(650);
  assert.ok(await poker.locator("#stack").innerText().then(x=>x.includes("Твои фишки")),"Poker player action works");
  assert.ok(await poker.locator("html").evaluate(x=>!!x.style.getPropertyValue("--um-card-back")),"selected card back is applied");
  assert.ok(await poker.locator("html").evaluate(x=>!!x.style.getPropertyValue("--um-table-bg")),"selected table theme is applied");
  await page.locator("#umMafiaClose").click();
  await page.waitForFunction(()=>document.getElementById("umMafiaLayer").hidden);
  assert.equal(await page.locator("#umPortalNav").isVisible(),true,"portal navigation restored after Poker closes");

  await nav("Ещё");
  const durakLink=page.locator("#stage .um-actions button").filter({hasText:"Mafia Durak Society"});
  assert.equal(await durakLink.count(),1,"Durak project link in More");
  await durakLink.click();
  await page.waitForFunction(()=>{const l=document.getElementById("umMafiaLayer"),f=document.getElementById("umMafiaFrame");return l&&!l.hidden&&f&&f.contentDocument&&f.contentDocument.getElementById("opponent");},null,{timeout:10000});
  if(standalone)assert.ok(await page.locator("#umMafiaFrame").getAttribute("srcdoc"),"standalone embeds Durak HTML in srcdoc");
  else assert.match(await page.locator("#umMafiaFrame").getAttribute("src"),/projects\/mafia-durak-society\/index\.html/);
  const durak=page.frameLocator("#umMafiaFrame");
  await durak.locator("#hand .card").first().waitFor();
  assert.equal(await durak.locator("#hand .card").count(),6,"Durak deals six cards");
  await durak.locator(".hand-stage .live-hand").waitFor();
  assert.equal(await durak.locator("#playerHandStage").count(),1,"Durak player hand scene is bundled in standalone HTML");

  await durak.locator("#new").click();
  assert.equal(await durak.locator("#hand .card").count(),6,"Durak starts a fresh six-card hand");
  assert.ok(await durak.locator("html").evaluate(x=>!!x.style.getPropertyValue("--um-card-back")),"selected card back is applied to Durak");
  assert.ok(await durak.locator("html").evaluate(x=>!!x.style.getPropertyValue("--um-table-bg")),"selected table theme is applied to Durak");
  await page.locator("#umMafiaClose").click();
  await page.waitForFunction(()=>document.getElementById("umMafiaLayer").hidden);
  assert.equal(await page.locator("#umPortalNav").isVisible(),true,"portal navigation restored after Durak closes");
  await page.evaluate(()=>{const x=document.getElementById("ovWin");if(x)x.classList.add("on");});
  await page.waitForSelector("#ovWin .um-victory-effect");
  assert.ok(await page.locator("#ovWin .um-victory-effect").getAttribute("class").then(x=>x.includes("um-victory-")),"equipped victory effect is rendered");
  await page.evaluate(()=>{const x=document.getElementById("ovWin");if(x)x.classList.remove("on");});
  await page.setViewportSize({width:320,height:720});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  assert.ok(overflow<=1,"320px viewport has no horizontal page overflow: "+overflow);
  await page.setViewportSize({width:390,height:844});
  await nav("Игры");
  const keys=await page.evaluate(()=>Object.keys(META));
  assert.equal(keys.length,32);
  const failures=[];
  await page.evaluate(()=>DB.del("um17.story"));
  for(const key of keys){
   try{
    const start=await page.evaluate(k=>{
     Screens.games();
     Play.startFree(k);
     const storyIntro=!!document.getElementById("umStoryIntro");
     const storyTitle=storyIntro?document.getElementById("umStoryIntro").innerText:"";
     if(storyIntro){const skip=document.querySelector("#umStoryIntro button:last-child");if(skip)skip.click();}
     const desc=Object.getOwnPropertyDescriptor(G,"matches");
     let genProbe=null;
     if(k==="matches")try{const probe=G.matches.gen({level:1});genProbe={mtFix:probe&&probe.mtFix,legacy:probe&&probe.mt,start:probe&&probe.start,keys:probe?Object.keys(probe).slice(0,12):[]};}catch(e){genProbe={error:e&&e.stack?e.stack:String(e)};}
     const matchesInfo=k==="matches"?{
      mtFix:Play.state&&Play.state.mtFix,
      legacy:Play.state&&Play.state.mt,
      gen:!!(G.matches&&G.matches.gen),
      genSource:G.matches&&G.matches.gen?String(G.matches.gen).slice(0,180):null,
      getter:!!(desc&&desc.get),
      debugPlay:!!(window.__UM_DEBUG__&&window.__UM_DEBUG__.Play),
      genProbe
     }:null;
     return{type:Play.type,stateType:Play.stateType,hasState:!!Play.state,storyIntro,storyTitle,matchesInfo};
    },key);
    await page.waitForTimeout(80);
    const rendered=await page.evaluate(k=>({
     type:Play.type,stateType:Play.stateType,hasState:!!Play.state,
     fallback:document.getElementById("stage").innerText.includes("Не удалось построить задание"),
     stageText:document.getElementById("stage").innerText.slice(0,120),
     navHidden:!document.getElementById("umPortalNav")||document.getElementById("umPortalNav").hidden,
     fullscreen:document.body.classList.contains("fs"),
     matchesReady:k!=="matches"||!!(Play.state&&Play.state.mtFix===1&&document.querySelector("#stage .mstage .mboard .mchar")),
     matchesInfo:k==="matches"?{mtFix:Play.state&&Play.state.mtFix,legacy:Play.state&&Play.state.mt,hasBoard:!!document.querySelector("#stage .mstage .mboard .mchar"),stage:document.getElementById("stage").innerText.slice(0,180)}:null,
     seaBoard:k!=="sea"||document.querySelectorAll("#stage .sea-grid").length>=1
    }),key);
    if(!start.hasState||start.type!==key||start.stateType!==key)failures.push(key+": state did not start "+JSON.stringify(start.matchesInfo||start));
    if(!start.storyIntro||!start.storyTitle.includes("НОКТЮРН"))failures.push(key+": unique first-launch cinematic intro missing");
    if(!rendered.hasState||rendered.type!==key||rendered.stateType!==key)failures.push(key+": state lost after draw "+JSON.stringify(rendered.matchesInfo||rendered));
    if(rendered.fallback)failures.push(key+": draw fallback shown ("+rendered.stageText+")");
    if(!rendered.navHidden)failures.push(key+": bottom navigation visible during game");
    if(rendered.fullscreen)failures.push(key+": unexpectedly entered fullscreen without player action");
    if(!rendered.matchesReady)failures.push("matches: actual matchstick board module did not mount "+JSON.stringify(rendered.matchesInfo));
    if(key==="matches"&&(!start.matchesInfo||!start.matchesInfo.genProbe||start.matchesInfo.genProbe.mtFix!==1))failures.push("matches: direct generator probe failed "+JSON.stringify(start.matchesInfo));
    if(!rendered.seaBoard)failures.push("sea: board grid did not render");
    const exit=await page.evaluate(()=>{Screens.games();var n=document.getElementById("umPortalNav");return{state:Play.state,stateType:Play.stateType,navVisible:!!n&&!n.hidden};});
    if(exit.state!==null||exit.stateType!==null)failures.push(key+": state not cleaned on exit");
    if(!exit.navVisible)failures.push(key+": navigation not restored on exit");
   }catch(e){failures.push(key+": "+e.message);try{await page.evaluate(()=>Screens.games());}catch(_){}}
  }
  const matchesCampaign=await page.evaluate(()=>{
   const previous=Play.mode;let st=null;
   try{Play.mode="level";st=Play.make("matches",10,0);}
   finally{Play.mode=previous;}
   return{mtFix:st&&st.mtFix,level:st&&st.lv};
  });
  assert.deepEqual(matchesCampaign,{mtFix:1,level:10},"Matches must honor the selected campaign level");
  assert.deepEqual(failures,[],"all 32 games must start, render and clean up");
  assert.deepEqual(pageErrors,[],"no uncaught browser runtime errors in the 32-game portal");

  if(!standalone){
  await page.goto(origin+"/projects/mafia-poker-club/index.html",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.MafiaPokerCore&&document.querySelector("#myCards .card"),null,{timeout:10000});
  assert.equal(await page.locator("#myCards .card").count(),2,"Poker deals two private cards");
  assert.ok(await page.locator("#pot").innerText().then(x=>x.includes("Банк")),"Poker pot is rendered");
  await page.waitForFunction(()=>!document.getElementById("checkCall").disabled,null,{timeout:10000});
  await page.locator("#checkCall").click();
  await page.waitForTimeout(650);
  assert.ok(await page.locator("#stack").innerText().then(x=>x.includes("Твои фишки")),"Poker stack remains visible after a player action");

  await page.goto(origin+"/projects/mafia-durak-society/index.html",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.MafiaDurakCore&&document.querySelector("#hand .card"),null,{timeout:10000});
  assert.equal(await page.locator("#hand .card").count(),6,"Durak deals six cards");
  await page.locator("#new").click();
  assert.equal(await page.locator("#hand .card").count(),6,"Durak starts a fresh six-card hand");
  await page.setViewportSize({width:320,height:720});
  const mafiaOverflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  assert.ok(mafiaOverflow<=1,"Mafia standalone games fit a 320px viewport: "+mafiaOverflow);
  }
  await page.goto(entryUrl,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.UM13&&window.UM13.profile&&typeof window.UM13.pack==="function");
  const backup=await page.evaluate(()=>{
   const U=window.UM13;
   DB.set("um17.story",{seen:{lights:1,sea:1},wins:{lights:4,sea:2},choices:{lights:"truth"}});
   const code=U.pack(),decoded=U.unpack(code),parts=U.parts(code);
   let restored=null;
   for(const part of parts.slice().reverse()){const value=U.takePart(part);if(value)restored=value;}
   const roundTrip=!!restored&&restored.profile&&restored.profile.pid===decoded.profile.pid;
   let checksumRejected=false;try{U.unpack(code.slice(0,-1)+(code.endsWith("a")?"b":"a"));}catch(e){checksumRejected=/контрольная сумма/.test(e.message);}
   U.profile.coins=100;U.profile.theme="local-theme";U.profile.daily={k:"local-day"};U.profile.flash={local:{v:1}};U.profile.pid="LOCAL-PROFILE";U.putProfile();
   const payload={profile:{coins:250,xp:77,c:{skins:3},unl:{"backup-smoke-cosmetic":1},theme:"remote-theme",daily:{k:"remote-day"},flash:{remote:{v:1}},pid:"REMOTE-PROFILE"},save:{level:17},story:{seen:{rebus:1},wins:{lights:6},choices:{sea:"mercy"}}};
   U.apply(payload);const once={coins:U.profile.coins,xp:U.profile.xp,skins:U.profile.c.skins,level:Save.d.level,theme:U.profile.theme,daily:U.profile.daily,flash:U.profile.flash,pid:U.profile.pid};
   U.apply(payload);const twice={coins:U.profile.coins,xp:U.profile.xp,skins:U.profile.c.skins,level:Save.d.level,theme:U.profile.theme,daily:U.profile.daily,flash:U.profile.flash,pid:U.profile.pid};
   const packedProfileFields=["theme","daily","flash","pid"].every(k=>Object.prototype.hasOwnProperty.call(decoded.profile,k));
   const wipeSource=DB.wipeGame.toString(),openSource=DB.openIDB.toString();
   const delayedOpenWipeGuard=wipeSource.includes("_wipePending")&&wipeSource.includes("_wipeFinish")&&openSource.includes("self._wipePending")&&openSource.includes('transaction(["kv","imgs"]');
   return {codeLength:code.length,parts:parts.length,roundTrip,checksumRejected,packedProfileFields,delayedOpenWipeGuard,story:DB.get("um17.story",{}),decodedStory:decoded.story,once,twice};
  });
  assert.ok(backup.codeLength>0&&backup.parts>0,"UM2 backup is generated and split into parts");
  assert.equal(backup.roundTrip,true,"UM2 multipart restore works when parts arrive in reverse order");
  assert.equal(backup.checksumRejected,true,"corrupted UM2 backup is rejected by checksum");
  assert.equal(backup.packedProfileFields,true,"UM2 serializes theme/daily/flash/pid in the profile snapshot");
  assert.equal(backup.delayedOpenWipeGuard,true,"full reset waits for a pending IndexedDB open and clears both stores before reload");
  assert.ok(backup.decodedStory&&backup.decodedStory.seen.lights===1,"UM2 export contains story flags");
  assert.ok(backup.story.seen.rebus===1&&backup.story.wins.lights===6&&backup.story.choices.sea==="mercy","UM2 import merges seen scenes, max win progress and choices");
  assert.deepEqual(backup.twice,backup.once,"applying the same UM2 payload twice is idempotent");
  assert.equal(backup.twice.coins,250,"backup coins are merged by maximum, not added repeatedly");
  assert.equal(backup.twice.level,17,"campaign progress is restored");
  assert.equal(backup.twice.theme,"local-theme","import keeps the receiving device theme");
  assert.deepEqual(backup.twice.daily,{k:"local-day"},"import keeps receiving-device daily state");
  assert.deepEqual(backup.twice.flash,{local:{v:1},remote:{v:1}},"import merges incoming flash entries without replacing receiving-device entries");
  assert.equal(backup.twice.pid,"LOCAL-PROFILE","import keeps the receiving profile identity");
  assert.deepEqual(pageErrors,[],"no uncaught browser runtime errors in portal, Poker or Durak");

  console.log("Mobile browser smoke passed: portal navigation and 32 game start/render/exit cycles, plus Poker and Durak standalone UI and actions at 390px/320px widths.");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
