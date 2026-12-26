"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");

(async()=>{
  const browser=await chromium.launch({headless:true,args:["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-webgl"]});
  const context=await browser.newContext({viewport:{width:320,height:740},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.stack||e.message));
  const origin="http://127.0.0.1:8765";
  await page.route("**/*",route=>{const u=route.request().url();if(u.startsWith(origin+"/"))return route.continue();if(u.includes("three.min.js"))return route.fulfill({path:require.resolve("three/build/three.min.js"),contentType:"application/javascript"});return route.abort();});
  const uiAudit=[];
  async function inspectScreen(label){
    const metrics=await page.evaluate(()=>{
      const stage=document.getElementById("stage"),sr=stage.getBoundingClientRect(),vw=document.documentElement.clientWidth;
      const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.display!=="none"&&s.visibility!=="hidden";};
      const cards=[...stage.querySelectorAll(".card")].filter(visible);
      const offsets=cards.filter(el=>el.getBoundingClientRect().width<sr.width-8).map(el=>Math.abs((el.getBoundingClientRect().left+el.getBoundingClientRect().right)/2-(sr.left+sr.right)/2));
      const buttons=[...stage.querySelectorAll("button")].filter(visible);
      const controls=[...stage.querySelectorAll("button,input,select,textarea")].filter(visible);
      const out=controls.filter(el=>{const r=el.getBoundingClientRect();return r.left< -2||r.right>vw+2;});
      const tiny=buttons.filter(el=>el.offsetHeight<36&&!el.classList.contains("mnc")&&!el.classList.contains("nnc")).map(el=>({text:(el.innerText||el.getAttribute("aria-label")||"").trim().slice(0,32),height:el.offsetHeight,cls:String(el.className||"").slice(0,50)}));
      const gridCellHeights=buttons.filter(el=>el.classList.contains("mnc")||el.classList.contains("nnc")).map(el=>el.offsetHeight);
      const unlabeled=buttons.filter(el=>!(el.innerText||"").trim()&&!el.getAttribute("aria-label")&&!el.title).length;
      const controlButtons=buttons.filter(el=>!el.classList.contains("mnc")&&!el.classList.contains("nnc"));
      return {stageWidth:Math.round(sr.width),cards:cards.length,maxCardCenterOffset:Math.round(Math.max(0,...offsets)),buttons:controlButtons.length,
        minButtonHeight:controlButtons.length?Math.min(...controlButtons.map(el=>el.offsetHeight)):0,
        gridCellMinHeight:gridCellHeights.length?Math.min(...gridCellHeights):0,tiny:tiny.slice(0,8),unlabeled,controlsOutside:out.length,pageWidth:document.documentElement.scrollWidth,viewportWidth:vw};
    });
    uiAudit.push({screen:label,...metrics});
    assert.ok(metrics.stageWidth>250,label+" stage is usable on a phone");
    assert.ok(metrics.maxCardCenterOffset<=12,label+" cards remain horizontally centered: "+JSON.stringify(metrics));
    assert.equal(metrics.controlsOutside,0,label+" has no controls clipped beyond the viewport: "+JSON.stringify(metrics));
    assert.equal(metrics.tiny.length,0,label+" has no undersized visible buttons (<36px): "+JSON.stringify(metrics));
    assert.ok(metrics.gridCellMinHeight===0||metrics.gridCellMinHeight>=24,label+" keeps compact puzzle cells at least 24px tall: "+JSON.stringify(metrics));
    assert.ok(metrics.pageWidth<=metrics.viewportWidth+2,label+" has no horizontal page overflow");
  }
  try{
    await page.goto(origin+"/Hello%20World.html",{waitUntil:"domcontentloaded",timeout:30000});
    await page.waitForFunction(()=>window.__UM_DEBUG__&&window.__UM_DEBUG__.G&&document.getElementById("stage"),null,{timeout:20000});
    const keys=await page.evaluate(()=>Object.keys(window.__UM_DEBUG__.META));
    assert.equal(keys.length,34,"33 core games (including tic-tac-toe) plus the separate coloring album must be registered");
    assert.ok(!keys.some(k=>/durak|poker/i.test(k)),"Durak and Poker remain excluded from the game catalogue");
    assert.ok(keys.includes("coloring"),"coloring album is registered");
    assert.ok(keys.includes("tictactoe"),"tic-tac-toe is registered");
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
      // Hide the seasonal intro layer in every game screenshot so the actual board and controls are audited.
      await page.evaluate(()=>{let style=document.getElementById("ci-hide-preload-splash");if(!style){style=document.createElement("style");style.id="ci-hide-preload-splash";style.textContent="#splash{display:none!important;visibility:hidden!important;pointer-events:none!important}#toast{display:none!important}";document.head.appendChild(style);}});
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
      await inspectScreen("game:"+key);
      if(key==="chess"){
        await page.waitForFunction(()=>{const el=document.querySelector("#stage .chesspro-panel button[data-a=\"friends\"]");return !!el&&el.getBoundingClientRect().height>=42&&el.getBoundingClientRect().width>=42;},null,{timeout:5000});
        const chessControl=await page.locator("#stage .chesspro-panel button[data-a=\"friends\"]").evaluate(el=>({height:el.getBoundingClientRect().height,width:el.getBoundingClientRect().width}));
        assert.ok(chessControl.height>=42,"Chess friends tile has a touch-friendly 42px target: "+JSON.stringify(chessControl));
        const lowerChessNav=page.locator("#stage .chesspro-nav").last();
        if(await lowerChessNav.count()){
          await lowerChessNav.scrollIntoViewIfNeeded();
          const navVisibility=await lowerChessNav.evaluate(el=>{
            const r=el.getBoundingClientRect(),stage=document.getElementById("stage").getBoundingClientRect(),dock=document.getElementById("dock"),d=dock&&getComputedStyle(dock).display!=="none"?dock.getBoundingClientRect():null;
            const visible=Math.min(r.bottom,stage.bottom)-Math.max(r.top,stage.top);
            return {height:r.height,visibleHeight:visible,stageBottom:stage.bottom,dockTop:d&&d.top,scrollTop:document.getElementById("stage").scrollTop,scrollHeight:document.getElementById("stage").scrollHeight};
          });
          assert.ok(navVisibility.height>=24,"Chess navigation controls have a usable height: "+JSON.stringify(navVisibility));
          const navLabels=await lowerChessNav.locator("button").evaluateAll(els=>els.map(el=>({text:(el.innerText||el.textContent||"").trim(),width:el.getBoundingClientRect().width,clientWidth:el.clientWidth,scrollWidth:el.scrollWidth,whiteSpace:getComputedStyle(el).whiteSpace})).filter(x=>x.text));
          assert.ok(navLabels.every(x=>x.scrollWidth<=x.clientWidth+2),"Chess navigation button labels are not clipped on mobile: "+JSON.stringify(navLabels));
          const liveNav=await lowerChessNav.locator('button[data-n="live"]').evaluate(el=>({text:(el.innerText||el.textContent||"").trim(),label:el.getAttribute("aria-label"),title:el.title,width:el.getBoundingClientRect().width}));
          assert.equal(liveNav.text,"▶","Chess live-position control uses a compact icon on mobile: "+JSON.stringify(liveNav));
          assert.ok(liveNav.label&&liveNav.title,"Chess live-position control has an accessible descriptive label: "+JSON.stringify(liveNav));
          assert.ok(navVisibility.visibleHeight>=navVisibility.height-2,"Chess navigation can be fully scrolled into the visible stage above the bottom dock: "+JSON.stringify(navVisibility));
          if(navVisibility.dockTop!==null)assert.ok(navVisibility.stageBottom<=navVisibility.dockTop+2,"Chess stage ends above the bottom dock: "+JSON.stringify(navVisibility));
          await page.evaluate(()=>document.getElementById("stage").scrollTop=0);
        }
        // The welcome layer is optional and may already have been removed by the game lifecycle.
        // Hide it without waiting for a DOM node that is not present in every game.
        await page.evaluate(()=>{let style=document.getElementById("ci-hide-preload-splash");if(!style){style=document.createElement("style");style.id="ci-hide-preload-splash";style.textContent="#splash{display:none!important;visibility:hidden!important;pointer-events:none!important}#toast{display:none!important}";document.head.appendChild(style);}});
        // Exercise the sculpted Three.js knight rather than only the 2D board.
        await page.locator("#stage .chess-mode-btn").filter({hasText:"3D Staunton"}).evaluate(el=>el.click());
        await page.waitForFunction(()=>!!document.querySelector("#stage .chess3d-root canvas")||!!document.querySelector("#stage .chess3d-load .btn"),null,{timeout:15000});
        const knight3d=await page.evaluate(()=>{const root=document.querySelector("#stage .chess3d-root");const canvas=root&&root.querySelector("canvas");const fallback=root&&root.querySelector(".chess3d-load .btn");return {root:!!root,canvas:!!canvas,fallback:!!fallback,width:canvas&&canvas.getBoundingClientRect().width,height:canvas&&canvas.getBoundingClientRect().height};});
        assert.ok(knight3d.root,"Chess 3D renderer mounts");
        assert.ok(knight3d.canvas||knight3d.fallback,"Chess 3D renders or reports fallback: "+JSON.stringify(knight3d));
        if(knight3d.canvas){await page.waitForTimeout(500);const fs=require("node:fs");fs.mkdirSync("artifacts",{recursive:true});await page.screenshot({path:"artifacts/chess-knight-mobile.png",fullPage:false});}
        const chessVisual=await page.evaluate(()=>{
          const stage=document.getElementById("stage");
          const canvas=[...stage.querySelectorAll("canvas")].find(el=>{const r=el.getBoundingClientRect();return r.width>120&&r.height>120;});
          const board=[...stage.querySelectorAll("svg,canvas,[class]")].find(el=>{
            const c=String(el.className&&el.className.baseVal||el.className||"");
            const r=el.getBoundingClientRect();
            return /chess|board/i.test(c)&&r.width>120&&r.height>120;
          });
          return {canvas:!!canvas,board:!!board,stageText:(stage.innerText||"").slice(0,500)};
        });
        assert.ok(chessVisual.canvas||chessVisual.board,"Chess visual board is present before screenshot: "+JSON.stringify(chessVisual));
        const fs=require("node:fs");
        fs.mkdirSync("artifacts",{recursive:true});
        await page.screenshot({path:"artifacts/chess-knight-mobile.png",fullPage:false});
      }
      if(key==="mines"||key==="nono"){
        const boardAudit=await page.evaluate(k=>{
          const selector=k==="mines"?".mn":".nnwrap";
          const root=document.querySelector("#stage "+selector);
          const cells=root?[...root.querySelectorAll(k==="mines"?".mnc":".nnc")]:[];
          const rect=root&&root.getBoundingClientRect();
          return {root:!!root,width:rect&&rect.width,height:rect&&rect.height,
            cellCount:cells.length,minCellWidth:cells.length?Math.min(...cells.map(x=>x.getBoundingClientRect().width)):0,
            minCellHeight:cells.length?Math.min(...cells.map(x=>x.getBoundingClientRect().height)):0,
            maxCellWidth:cells.length?Math.max(...cells.map(x=>x.getBoundingClientRect().width)):0};
        },key);
        assert.ok(boardAudit.root&&boardAudit.cellCount>0,key+" renders its interactive grid: "+JSON.stringify(boardAudit));
        // Capture the board rather than the optional seasonal/welcome layer.
        await page.evaluate(()=>{let style=document.getElementById("ci-hide-preload-splash");if(!style){style=document.createElement("style");style.id="ci-hide-preload-splash";style.textContent="#splash{display:none!important;visibility:hidden!important;pointer-events:none!important}#toast{display:none!important}";document.head.appendChild(style);}});
        await page.waitForTimeout(650);
        const fs=require("node:fs");
        fs.mkdirSync("artifacts",{recursive:true});
        await page.screenshot({path:"artifacts/"+key+"-mobile.png",fullPage:false});
      }
      if(key==="wordsearch"){
        await page.waitForFunction(()=>{const app=document.querySelector("#stage #slovolov-app");return !!app&&app.querySelectorAll(".slv-tile").length>=25;},null,{timeout:5000});
        const slv=await page.locator("#stage #slovolov-app").evaluate(el=>({
          tiles:el.querySelectorAll(".slv-tile").length,
          targets:el.querySelectorAll(".slv-chip").length,
          interim:!!el.querySelector(".slv-interim"),
          width:el.getBoundingClientRect().width
        }));
        assert.ok(slv.tiles>=25,"WordSearch renders a playable letter grid: "+JSON.stringify(slv));
        assert.ok(slv.targets>=3,"WordSearch renders word targets: "+JSON.stringify(slv));
        assert.equal(slv.interim,false,"WordSearch does not show an interim placeholder");
        assert.ok(slv.width>250,"WordSearch uses the mobile game width: "+JSON.stringify(slv));
      }
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+2);
      assert.equal(overflow,false,key+" has no horizontal page overflow");
      // Keep a rendered evidence frame for every registered game, not just selected boards.
      // These captures are reviewed against the approved concept art during visual QA.
      const fs=require("node:fs");
      fs.mkdirSync("artifacts/games-mobile",{recursive:true});
      await page.screenshot({path:"artifacts/games-mobile/"+key+".png",fullPage:false,animations:"disabled",timeout:30000});
    }
    for(const screen of ["menu","games","stats","settings"]){
      await page.evaluate(name=>window.__UM_DEBUG__.Screens[name](),screen);
      await page.waitForTimeout(25);
      await inspectScreen("screen:"+screen);
    }
    await page.evaluate(()=>window.__UM_DEBUG__.Screens.menu());
    await page.locator("#stage button").filter({hasText:"Игровой центр"}).first().click();
    await page.waitForTimeout(20);
    assert.equal((await page.locator("#topSub").innerText()).trim().toLowerCase().toLowerCase(),"игровой центр","menu button opens the game catalogue");
    await page.locator("#stage button").filter({hasText:"← В меню"}).last().click();
    await page.locator("#stage button").filter({hasText:"Статистика"}).first().click();
    await page.waitForTimeout(20);
    assert.equal((await page.locator("#topSub").innerText()).trim().toLowerCase(),"статистика","menu button opens statistics");
    await page.locator("#stage button").filter({hasText:"← В меню"}).last().click();
    await page.locator("#stage button").filter({hasText:"Настройки и темы"}).first().click();
    await page.waitForTimeout(20);
    assert.equal((await page.locator("#topSub").innerText()).trim().toLowerCase(),"настройки","menu button opens settings");
    await page.locator("#stage .seg button").filter({hasText:"Плотное"}).first().click();
    assert.equal(await page.evaluate(()=>window.__UM_DEBUG__.UMX.opt.glass),0,"window density setting responds to touch");
    await page.locator("#stage .seg button").filter({hasText:"Экономный"}).first().click();
    assert.equal(await page.evaluate(()=>window.__UM_DEBUG__.UMX.opt.lite),1,"performance setting responds to touch");
    await page.locator("#stage .seg button").filter({hasText:"Средний"}).first().click();
    assert.equal(await page.evaluate(()=>window.__UM_DEBUG__.Save.d.diff),1,"global difficulty setting responds to touch");
    await page.locator("#stage button").filter({hasText:"Готово"}).first().click();
    await page.waitForTimeout(20);
    assert.equal((await page.locator("#topSub").innerText()).trim().toLowerCase(),"тренажёр мышления","settings completion returns to the main menu");
    await page.evaluate(()=>{
      const A=window.__UM_DEBUG__;
      A.Screens.games();
      A.Play.startFree("sudoku");
    });
    const sudoku=await page.evaluate(()=>{
      const board=document.querySelector("#stage .sd");
      const card=board&&board.closest(".card");
      const cells=board?[...board.querySelectorAll(".sdc")]:[];
      const pad=board&&board.parentElement.querySelector(".pad");
      const b=board&&board.getBoundingClientRect(),c=card&&card.getBoundingClientRect();
      return {boardWidth:b&&b.width,cardWidth:c&&c.width,cellWidth:cells[0]&&cells[0].getBoundingClientRect().width,
        centerOffset:b&&c?Math.abs((b.left+b.right)/2-(c.left+c.right)/2):999,
        padButtonHeight:pad&&pad.querySelector("button")&&pad.querySelector("button").getBoundingClientRect().height,
        pageWidth:document.documentElement.scrollWidth,viewportWidth:document.documentElement.clientWidth};
    });
    assert.ok(sudoku.boardWidth>=250,"Sudoku board uses the 320px phone width: "+JSON.stringify(sudoku));
    assert.ok(sudoku.cellWidth>=27,"Sudoku cells remain readable on a 320px phone: "+JSON.stringify(sudoku));
    assert.ok(sudoku.centerOffset<=3,"Sudoku board is horizontally centered: "+JSON.stringify(sudoku));
    assert.ok(sudoku.padButtonHeight>=40,"Sudoku number keys have touch-friendly height: "+JSON.stringify(sudoku));
    assert.ok(sudoku.pageWidth<=sudoku.viewportWidth+2,"Sudoku does not cause horizontal page overflow");
    await page.evaluate(()=>{
      const A=window.__UM_DEBUG__;
      A.Screens.games();
      A.Play.startFree("coloring");
    });
    const album=await page.evaluate(()=>({
      categories:[...document.querySelectorAll("#stage button")].filter(b=>b.innerText.includes("/1000 открыто")).length,
      lockText:document.getElementById("stage").innerText.includes("Сначала заверши предыдущую")
    }));
    assert.equal(album.categories,10,"coloring album presents ten separate categories");
    assert.ok(album.lockText,"later pictures show sequential lock guidance");
    const albumLayout=await page.evaluate(()=>{
      const root=document.querySelector("#stage .card");
      const categories=[...root.querySelectorAll("button")].filter(b=>/\/1000 открыто/.test(b.innerText));
      const chips=[...root.querySelectorAll(".chips .chip")];
      return {
        categoryCount:categories.length,
        categoryTextOverflow:categories.filter(b=>{const s=b.children[1];return !s||s.scrollWidth>s.clientWidth+2||s.getBoundingClientRect().right>b.getBoundingClientRect().right+2;}).length,
        chipOverflow:chips.filter(c=>c.scrollWidth>c.clientWidth+2).length,
        cardOverflow:categories.filter(b=>b.scrollWidth>b.clientWidth+2).length,
        pageWidth:document.documentElement.scrollWidth,
        viewportWidth:document.documentElement.clientWidth
      };
    });
    assert.equal(albumLayout.categoryCount,10,"all ten coloring categories render their own responsive cards");
    assert.equal(albumLayout.categoryTextOverflow,0,"coloring category names and progress labels fit inside their cards: "+JSON.stringify(albumLayout));
    assert.equal(albumLayout.chipOverflow,0,"coloring album summary chips wrap instead of clipping: "+JSON.stringify(albumLayout));
    assert.equal(albumLayout.cardOverflow,0,"coloring category cards have no internal horizontal overflow: "+JSON.stringify(albumLayout));
    const dimensions=await page.evaluate(()=>({
      viewport:document.documentElement.clientWidth,
      document:document.documentElement.scrollWidth,
      buttons:[...document.querySelectorAll("#stage button")].slice(0,12).map(b=>Math.round(b.getBoundingClientRect().height))
    }));
    assert.ok(dimensions.document<=dimensions.viewport+2,"coloring album has no horizontal page overflow");
    assert.ok(dimensions.buttons.every(h=>h>=38),"coloring category and album controls have touch-friendly height");
    await page.locator("#stage button").filter({hasText:"Животные"}).first().click();
    await page.locator("#stage button").filter({hasText:"Котёнок"}).first().click();
    await page.waitForFunction(()=>{const p=document.querySelector("#stage .color-swatch"),root=p&&p.parentElement.parentElement,c=root&&root.querySelector("canvas");return !!c&&c.width>=400&&c.height>=500;},null,{timeout:10000});
    const coloringCanvas=await page.evaluate(()=>{
      const paletteNode=document.querySelector("#stage .color-swatch");
      const root=paletteNode&&paletteNode.parentElement.parentElement,canvas=root&&root.querySelector("canvas"),rect=canvas&&canvas.getBoundingClientRect();
      if(!canvas)throw new Error("Coloring page canvas was not found beside its palette");
      const note=root.querySelector(".note"),before=note.textContent,palette=[...root.querySelectorAll(".color-swatch")];
      const pixels=canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;
      let dark=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>0&&pixels[i]<100&&pixels[i+1]<100&&pixels[i+2]<100)dark++;
      canvas.dispatchEvent(new MouseEvent("click",{bubbles:true,clientX:rect.left+rect.width*.5,clientY:rect.top+rect.height*.34}));
      return {width:canvas.width,height:canvas.height,dark,filled:note.textContent!==before,status:note.textContent,
        palette:palette.length,backgrounds:palette.map(b=>getComputedStyle(b).backgroundColor),minPaletteHeight:Math.min(...palette.map(b=>b.getBoundingClientRect().height)),
        accessible:palette.every(b=>!!b.getAttribute("aria-label"))};
    });
    assert.ok(coloringCanvas.width>100&&coloringCanvas.height>100,"coloring page renders a full-size line-art canvas: "+JSON.stringify(coloringCanvas));
    assert.ok(coloringCanvas.dark>80,"coloring canvas contains a visible black-outline illustration: "+JSON.stringify(coloringCanvas));
    assert.ok(coloringCanvas.filled,"tapping an enclosed illustration region fills it: "+JSON.stringify(coloringCanvas));
    assert.equal(coloringCanvas.palette,9,"coloring page shows nine color choices");
    assert.equal(new Set(coloringCanvas.backgrounds).size,9,"color swatches render nine distinct real colors: "+JSON.stringify(coloringCanvas));
    assert.ok(coloringCanvas.minPaletteHeight>=50,"color swatches are large enough for touch: "+JSON.stringify(coloringCanvas));
    assert.ok(coloringCanvas.accessible,"every color swatch has an accessible label");
    await page.screenshot({path:"artifacts/coloring-lineart-mobile.png",fullPage:false});
    await page.locator("#stage button").filter({hasText:"Отменить"}).click();
    const afterUndo=await page.locator("#stage .note").last().innerText();
    assert.match(afterUndo,/Закрашено областей: 0 из/,"undo restores the previously unpainted region");
    assert.deepEqual(errors,[],"no uncaught browser errors while launching all games");
    // Repeat the sculpted 3D chess render at a desktop viewport so the model is
    // inspected at a useful scale as well as on the narrow mobile layout.
    await page.setViewportSize({width:1280,height:900});
    await page.evaluate(()=>{
      const A=window.__UM_DEBUG__;
      A.Screens.games();
      A.Play.startFree("chess");
    });
    await page.waitForFunction(()=>!!document.querySelector("#stage .chess-mode-btn"),null,{timeout:10000});
    await page.locator("#stage .chess-mode-btn").filter({hasText:"3D Staunton"}).evaluate(el=>el.click());
    await page.waitForFunction(()=>!!document.querySelector("#stage .chess3d-root canvas")||!!document.querySelector("#stage .chess3d-load .btn"),null,{timeout:20000});
    const desktopChess=await page.evaluate(()=>{
      const root=document.querySelector("#stage .chess3d-root");
      const canvas=root&&root.querySelector("canvas");
      const r=canvas&&canvas.getBoundingClientRect();
      return {root:!!root,canvas:!!canvas,width:r&&r.width,height:r&&r.height,
        stageWidth:document.getElementById("stage").getBoundingClientRect().width,
        pageWidth:document.documentElement.scrollWidth,viewportWidth:document.documentElement.clientWidth};
    });
    assert.ok(desktopChess.root&&desktopChess.canvas,"Desktop chess must render the actual Three.js canvas: "+JSON.stringify(desktopChess));
    assert.ok(desktopChess.width>=400&&desktopChess.height>=400,"Desktop 3D chess canvas has enough area for visual inspection: "+JSON.stringify(desktopChess));
    assert.ok(desktopChess.pageWidth<=desktopChess.viewportWidth+2,"Desktop chess has no horizontal page overflow");
    await page.waitForTimeout(500);
    require("node:fs").mkdirSync("artifacts",{recursive:true});
    await page.screenshot({path:"artifacts/chess-knight-desktop.png",fullPage:false,timeout:60000,animations:"disabled"});
    assert.deepEqual(errors,[],"no uncaught browser errors after desktop 3D chess render");
    require("node:fs").mkdirSync("artifacts",{recursive:true});
    require("node:fs").writeFileSync("artifacts/mobile-ui-audit.json",JSON.stringify({viewport:{width:320,height:740,deviceScaleFactor:2},gameCount:keys.length,gameKeys:keys,screenCount:4,checks:uiAudit},null,2)+"\n");
    const auditReport=JSON.parse(require("node:fs").readFileSync("artifacts/mobile-ui-audit.json","utf8"));
    assert.equal(auditReport.gameCount,keys.length,"mobile audit report records every registered game");
    assert.deepEqual(auditReport.gameKeys,keys,"mobile audit report preserves the complete game key list");
    assert.equal(auditReport.screenCount,4,"mobile audit report covers all four portal screens");
    console.log("Mobile browser smoke passed: "+keys.length+" games and 4 portal screens checked; UI geometry:",JSON.stringify(uiAudit));
  }finally{
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
