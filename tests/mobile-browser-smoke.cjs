"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");

(async()=>{
  const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.stack||e.message));
  const origin="http://127.0.0.1:8765";
  await page.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  try{
    await page.goto(origin+"/Hello%20World.html",{waitUntil:"domcontentloaded",timeout:30000});
    await page.waitForFunction(()=>window.__UM_DEBUG__&&window.__UM_DEBUG__.G&&document.getElementById("stage"),null,{timeout:20000});
    const keys=await page.evaluate(()=>Object.keys(window.__UM_DEBUG__.META));
    assert.equal(keys.length,33,"32 core games plus coloring album must be registered");
    assert.ok(keys.includes("coloring"),"coloring album is registered");
    for(const key of keys){
      const start=await page.evaluate(k=>{
        const A=window.__UM_DEBUG__;
        A.Screens.games();
        A.Play.startFree(k);
        return {
          type:A.Play.type,
          hasState:!!A.Play.state,
          fullscreen:document.body.classList.contains("fs"),
          fallback:document.getElementById("stage").innerText.includes("Не удалось построить задание")
        };
      },key);
      await page.waitForTimeout(60);
      const view=await page.evaluate(()=>({
        type:window.__UM_DEBUG__.Play.type,
        hasState:!!window.__UM_DEBUG__.Play.state,
        fullscreen:document.body.classList.contains("fs"),
        fallback:document.getElementById("stage").innerText.includes("Не удалось построить задание"),
        stageWidth:document.getElementById("stage").getBoundingClientRect().width
      }));
      assert.equal(start.type,key,key+" sets the requested game type");
      assert.ok(start.hasState&&view.hasState,key+" creates a game state");
      assert.equal(start.fullscreen,false,key+" does not auto-enter fullscreen at launch");
      assert.equal(view.fullscreen,false,key+" remains out of fullscreen after draw");
      assert.equal(start.fallback,false,key+" does not show generator fallback");
      assert.equal(view.fallback,false,key+" does not show a rendering fallback");
      assert.ok(view.stageWidth>250,key+" has a usable mobile stage width");
    }
    await page.evaluate(()=>{
      const A=window.__UM_DEBUG__;
      A.Screens.games();
      A.Play.startFree("coloring");
    });
    const album=await page.evaluate(()=>({
      categories:[...document.querySelectorAll("#stage button")].filter(b=>/Животные|Природа|Космос|Фантазия|Подводный мир|Транспорт|Еда|Города и здания|Узоры|Персонажи/.test(b.innerText)).length,
      lockText:document.getElementById("stage").innerText.includes("Сначала заверши предыдущую")
    }));
    assert.equal(album.categories,10,"coloring album presents ten separate categories");
    assert.ok(album.lockText,"later pictures show sequential lock guidance");
    const dimensions=await page.evaluate(()=>({
      viewport:document.documentElement.clientWidth,
      document:document.documentElement.scrollWidth,
      buttons:[...document.querySelectorAll("#stage button")].slice(0,12).map(b=>Math.round(b.getBoundingClientRect().height))
    }));
    assert.ok(dimensions.document<=dimensions.viewport+2,"coloring album has no horizontal page overflow");
    assert.ok(dimensions.buttons.every(h=>h>=38),"coloring category and album controls have touch-friendly height");
    assert.deepEqual(errors,[],"no uncaught browser errors while launching all games");
    console.log("Mobile browser smoke passed: "+keys.length+" games launched, coloring album categories/locks visible, no automatic fullscreen or uncaught errors.");
  }finally{
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
