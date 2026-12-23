"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const page=await context.newPage(),pageErrors=[];
 page.on("pageerror",e=>pageErrors.push(e.stack||e.message));
 const origin="http://127.0.0.1:8765",entry=process.env.PORTAL_FILE||"Hello World.html";
 const entryUrl=origin+"/"+entry.split("/").map(encodeURIComponent).join("/");
 await page.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 try{
  await page.goto(entryUrl,{waitUntil:"domcontentloaded",timeout:30000});
  await page.waitForFunction(()=>window.__UM_PORTAL_SHELL__&&document.querySelector("#umPortalNav"),null,{timeout:20000});
  assert.deepEqual(pageErrors,[],"portal boot has no uncaught errors");
  assert.equal(await page.locator("#umPortalNav button").count(),5,"five portal destinations");
  assert.equal(await page.evaluate(()=>Object.keys(META).length),33,"32 core games plus the coloring album are registered");
  async function nav(name){await page.locator("#umPortalNav button").filter({hasText:name}).click();}
  await nav("Игры");
  const search=page.locator('#stage input[aria-label="Поиск игр"]');
  await search.waitFor();
  assert.equal(await page.locator("#stage .um-game").count(),33,"catalogue contains 32 core games plus the coloring album");
  const cardMetrics=await page.locator("#stage .um-game").first().evaluate(x=>({height:x.getBoundingClientRect().height,icon:getComputedStyle(x.querySelector(".gico")).fontSize}));
  assert.ok(cardMetrics.height>=138,"game cards use the larger mobile layout");
  assert.ok(parseFloat(cardMetrics.icon)>=30,"game card icons are enlarged");
  assert.doesNotMatch(await page.locator("#stage").innerText(),/Mafia Poker Club|Mafia Durak Society|Poker · клубы|Дурак · клубы/,"Poker and Durak are absent from active catalogue");
  await search.fill("Судоку");
  await page.waitForFunction(()=>document.querySelectorAll("#stage .um-game").length===1);
  assert.match(await page.locator("#stage [role=status]").first().innerText(),/1 из 33/);
  await search.fill("");
  await page.waitForFunction(()=>document.querySelectorAll("#stage .um-game").length===33);
  const favorite=page.locator("#stage .um-game-wrap").first().locator(".um-fav-toggle");
  await favorite.click();assert.equal(await favorite.getAttribute("aria-pressed"),"true");
  await favorite.click();assert.equal(await favorite.getAttribute("aria-pressed"),"false");
  await nav("Магазин");
  await page.evaluate(()=>{window.UM13.profile.coins=1000;window.UM13.putProfile();});
  const shopText=await page.locator("#stage").innerText();
  assert.doesNotMatch(shopText,/Poker ·|Дурак ·|Рубашки карт|Столы/,"card-project cosmetics are not offered");
  await page.locator("#stage .um-filter button").filter({hasText:"Победы"}).click();
  assert.equal(await page.locator("#stage .um-game").count(),5,"victory cosmetics remain available");
  await page.locator("#stage .um-game").nth(1).click();
  await page.waitForFunction(()=>window.UM13.profile.unl["portal:victory:confetti"]===1);
  assert.equal(await page.evaluate(()=>window.UM13.profile.coins),890,"victory cosmetic spends its exact virtual price once");
  await nav("Ещё");
  assert.doesNotMatch(await page.locator("#stage").innerText(),/Mafia Poker Club|Mafia Durak Society/,"removed games are absent from More");
  await nav("Профиль");
  const name=page.locator("#umProfileName");await name.fill("Browser Smoke");await name.press("Enter");
  await page.waitForFunction(()=>document.querySelector("#stage .um-h1")?.innerText==="Browser Smoke");
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.__UM_PORTAL_SHELL__&&document.getElementById("umPortalNav"),null,{timeout:20000});
  await nav("Профиль");
  assert.match(await page.locator("#stage").innerText(),/Browser Smoke.*Конфетти/s,"profile name and victory cosmetic survive reload");
  await nav("Игры");
  await page.setViewportSize({width:320,height:720});
  const keys=await page.evaluate(()=>ORDER.slice());
  assert.equal(keys.length,33);
  await page.evaluate(()=>DB.del("um17.story"));
  const failures=[];
  for(const key of keys){
   try{
    const start=await page.evaluate(k=>{
     Screens.games();Play.startFree(k);
     const story=!!document.getElementById("umStoryIntro");
     if(story){const skip=document.querySelector("#umStoryIntro button:last-child");if(skip)skip.click();}
     return{type:Play.type,stateType:Play.stateType,hasState:!!Play.state,fullscreen:document.body.classList.contains("fs")};
    },key);
    await page.waitForTimeout(80);
    const rendered=await page.evaluate(()=>({
     type:Play.type,stateType:Play.stateType,hasState:!!Play.state,
     fallback:document.getElementById("stage").innerText.includes("Не удалось построить задание"),
     navHidden:!document.getElementById("umPortalNav")||document.getElementById("umPortalNav").hidden,
     fullscreen:document.body.classList.contains("fs"),
     overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
     stageWidth:document.getElementById("stage").getBoundingClientRect().width
    }));
    if(!start.hasState||start.type!==key||start.stateType!==key)failures.push(key+": game state failed to start "+JSON.stringify(start));
    if(!rendered.hasState||rendered.type!==key||rendered.stateType!==key)failures.push(key+": game state lost after render");
    if(rendered.fallback)failures.push(key+": fallback error shown");
    if(!rendered.navHidden)failures.push(key+": portal navigation visible during play");
    if(start.fullscreen||rendered.fullscreen)failures.push(key+": fullscreen activated without user action");
    if(rendered.overflow>1)failures.push(key+": horizontal overflow "+rendered.overflow+"px at 320px");
    if(rendered.stageWidth<280)failures.push(key+": game stage is unexpectedly narrow");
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
      const input=page.locator('#stage .cw .cwc:not(.black) input[aria-label="Клетка '+(cell.r+1)+','+(cell.c+1)+'"]');
      await input.fill(cell.answer);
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
      await page.locator('#stage .b2-sq[data-sq="52"]').click();
      const selected=await page.evaluate(()=>({sel:Play.state?.sel,targets:Play.state?.targets?.map(m=>{const t=(m>>7)&127;return(t>>4)*8+(t&7);})||[],dots:document.querySelectorAll('#stage .b2-sq[data-sq="36"] .b2-dot').length}));
      if(selected.sel!==100||!selected.targets.includes(36)||selected.dots<1)failures.push("chess: selecting the e2 pawn did not expose the legal e4 destination: "+JSON.stringify(selected));
      else{
       await page.locator('#stage .b2-sq[data-sq="36"]').click();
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
      await page.locator('#stage .b2-sq[data-sq="'+before.move.from+'"]').click();
      const selected=await page.evaluate(()=>({sel:Play.state?.sel,targets:Play.state?.targets?.map(m=>m.to)||[]}));
      if(selected.sel!==before.move.from||!selected.targets.includes(before.move.to))failures.push("checkers: selecting a piece did not expose its legal destination: "+JSON.stringify({before,selected}));
      else{
       await page.locator('#stage .b2-sq[data-sq="'+before.move.to+'"]').click();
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
    }
    if(key==="mines"){
     await page.locator('#stage button[aria-label="Клетка 1,1"]').click();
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
      await page.locator('#stage button[aria-label="Клетка '+(mine.r+1)+','+(mine.c+1)+'"]').click();
      const flagged=await page.evaluate(p=>({flags:Play.state?.flags,marked:!!Play.state?.g[p.r]?.[p.c]?.f}),mine);
      if(flagged.flags!==1||!flagged.marked)failures.push("mines: flag mode did not mark the selected mine: "+JSON.stringify(flagged));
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
     const secret=await page.evaluate(()=>Play.state?.secret||"");
     if(!/^[0-9]{3,5}$/.test(secret))failures.push("bulls: generated secret code is invalid: "+secret);
     else{
      for(let i=0;i<secret.length;i++)await page.locator('#stage input[aria-label="Цифра '+(i+1)+'"]').fill(secret[i]);
      await page.locator("#stage .acts button").filter({hasText:"Проверить"}).click();
      const won=await page.evaluate(()=>({over:Play.state?.over,tries:Play.state?.tries,rows:Play.state?.rows?.length,guess:Play.state?.rows?.[0]?.g,len:Play.state?.len}));
      if(!won.over||won.tries!==1||won.rows!==1||won.guess!==secret)failures.push("bulls: correct code did not complete the round after one UI submission: "+JSON.stringify(won));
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
     const before=await page.evaluate(()=>({idx:Play.state?.st?.idx,ok:Play.state?.st?.okc,err:Play.state?.st?.err}));
     const options=page.locator("#stage .st-o");
     if(await options.count()!==4)failures.push("stroop: expected four visible answer buttons");
     else{
      await options.first().click();
      await page.waitForFunction(p=>{const s=Play.state?.st;return s&&(s.idx>p.idx||s.over===true);},before,{timeout:3000});
      const after=await page.evaluate(()=>({idx:Play.state?.st?.idx,ok:Play.state?.st?.okc,err:Play.state?.st?.err}));
      if(after.idx!==before.idx+1||after.ok+after.err!==before.ok+before.err+1)failures.push("stroop: visible answer tap did not resolve exactly one round: "+JSON.stringify({before,after}));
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
     const initial=await page.evaluate(()=>({paused:Play.state?.sn?.paused,over:Play.state?.sn?.over}));
     if(initial.over||initial.paused)failures.push("snake: expected a live unpaused game before pause test: "+JSON.stringify(initial));
     else{
      await page.locator("#stage .sn-b").first().click();
      const paused=await page.evaluate(()=>({paused:Play.state?.sn?.paused}));
      if(!paused.paused)failures.push("snake: pause button did not pause the game: "+JSON.stringify(paused));
      else{
       await page.locator("#stage .sn-b").first().click();
       const resumed=await page.evaluate(()=>({paused:Play.state?.sn?.paused,over:Play.state?.sn?.over}));
       if(resumed.paused||resumed.over)failures.push("snake: second pause-button tap did not resume play: "+JSON.stringify(resumed));
      }
     }
    }
    if(key==="sokoban"){
     const move=await page.evaluate(()=>{
      const s=Play.state;if(!s)return{error:"sokoban state missing"};
      for(const [dr,dc,key] of [[-1,0,"ArrowUp"],[1,0,"ArrowDown"],[0,-1,"ArrowLeft"],[0,1,"ArrowRight"]]){
       const r=s.pr+dr,c=s.pc+dc;
       if(r>=0&&r<s.rows&&c>=0&&c<s.cols&&s.base[r][c]!=="#"&&!s.boxes.some(b=>b[0]===r&&b[1]===c))return{key,moves:s.moves,pr:s.pr,pc:s.pc,boxes:s.boxes.map(b=>b.slice())};
      }
      return{error:"no legal walking move exists"};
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
     }
    }
    if(key==="anagram"){
     const bank=page.locator("#stage .ana .bank");
     if(await bank.count()<4)failures.push("anagram: visible letter bank is missing or incomplete");
     else{
      await bank.first().click();
      const filled=await page.locator("#stage .slot").first().innerText();
      if(!filled.trim())failures.push("anagram: tapping a visible letter did not fill the next answer slot");
     }
    }
    if(key==="riddles"){
     const input=page.locator("#stage input");
     await input.fill("НЕВОЗМОЖНОЕОТВЕТСТВИЕ");
     await page.locator("#stage .acts button").filter({hasText:"Ответить"}).click();
     await page.waitForFunction(()=>document.querySelector("#stage .chip")?.textContent.includes("Попытка 2"),{timeout:3000});
     if(!(await page.locator("#stage .chip").innerText()).includes("Попытка 2"))failures.push("riddles: submitting an incorrect answer did not consume exactly one attempt");
    }
    if(key==="quiz"){
     const q=await page.evaluate(()=>{const s=Play.state;return s?.cur?{round:s.round,score:s.score,option:s.cur.opts.indexOf(s.cur.ans),answer:s.cur.ans}:null;});
     if(!q||q.option<0)failures.push("quiz: first round has no correct answer among the options: "+JSON.stringify(q));
     else{
      await page.locator("#stage .opts .opt").nth(q.option).click();
      const after=await page.evaluate(()=>({round:Play.state?.round,score:Play.state?.score}));
      if(after.round!==q.round+1||after.score!==q.score+1)failures.push("quiz: selecting the correct visible answer did not advance score: "+JSON.stringify({q,after}));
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
      await page.locator("#stage .p15t").nth(move.idx).click();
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
     }
    }
    if(key==="cryptogram"){
     const letter=await page.evaluate(()=>{const s=Play.state;const ch=s?.uniq?.find(x=>!s.done[x]);return ch?{ch,plain:s.inv[ch],used:s.used,done:Object.keys(s.done).length}:null;});
     if(!letter)failures.push("cryptogram: no unresolved encoded letter was generated");
     else{
      const input=page.locator('#stage input.cgi[data-ch="'+letter.ch+'"]').first();
      await input.fill(letter.plain);
      const after=await page.evaluate(ch=>({done:!!Play.state?.done?.[ch],used:Play.state?.used,plain:Play.state?.inv?.[ch]}),letter.ch);
      if(!after.done||Object.keys(await page.evaluate(ch=>Play.state?.done||{},letter.ch)).length!==letter.done+1||after.plain!==letter.plain)failures.push("cryptogram: correct letter input was not accepted: "+JSON.stringify({letter,after}));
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
    if(key==="sea"){
     const before=await page.evaluate(()=>({phase:Play.state?.phase,ships:Play.state?.my?.ships?.length}));
     if(before.phase!=="setup")failures.push("sea: expected fleet setup phase: "+JSON.stringify(before));
     else{
      await page.locator("#stage .sea-ctrl button").filter({hasText:"Авто-флот"}).click();
      const placed=await page.evaluate(()=>({ships:Play.state?.my?.ships?.length,cells:Play.state?.my?.ships?.reduce((n,s)=>n+(s.cells?.length||0),0)}));
      if(placed.ships!==10||placed.cells!==20)failures.push("sea: automatic fleet placement did not place all 10 ships / 20 cells: "+JSON.stringify(placed));
      else{
       await page.locator("#stage .sea-ctrl button").filter({hasText:"В бой"}).click();
       const battle=await page.evaluate(()=>({phase:Play.state?.phase,turn:Play.state?.turn}));
       if(battle.phase!=="battle"||battle.turn!=="me")failures.push("sea: battle did not start after a complete fleet setup: "+JSON.stringify(battle));
      }
     }
    }
    if(key==="block"){
     const placement=await page.evaluate(()=>{
      const s=Play.state;if(!s||!s.tray||!s.g)return{error:"block puzzle state missing"};
      const ti=s.tray.findIndex(p=>p&&!p.used);if(ti<0)return{error:"no unused tray piece"};
      const p=s.tray[ti],m=p.m,added=m.reduce((n,row)=>n+row.filter(Boolean).length,0);
      for(let r=0;r<=10-m.length;r++)for(let c=0;c<=10-m[0].length;c++){
       let ok=true;for(let y=0;y<m.length;y++)for(let x=0;x<m[0].length;x++)if(m[y][x]&&s.g[(r+y)*10+c+x])ok=false;
       if(ok)return{ti,r,c,cur:s.cur,centerRow:r+((m.length/2)|0),centerCol:c+((m[0].length/2)|0),filled:s.g.filter(Boolean).length,score:s.score,added};
      }
      return{error:"no legal placement found for the first unused piece"};
     });
     if(placement.error)failures.push("block: "+placement.error);
     else{
      await page.keyboard.press(String(placement.ti+1));
      let row=(placement.cur/10)|0,col=placement.cur%10;
      const targetRow=placement.centerRow,targetCol=placement.centerCol;
      while(row>targetRow){await page.keyboard.press("ArrowUp");row--;}
      while(row<targetRow){await page.keyboard.press("ArrowDown");row++;}
      while(col>targetCol){await page.keyboard.press("ArrowLeft");col--;}
      while(col<targetCol){await page.keyboard.press("ArrowRight");col++;}
      await page.keyboard.press("Enter");
      await page.waitForFunction(p=>Play.state?.tray?.[p.ti]?.used===true,placement,{timeout:3000});
      const after=await page.evaluate(()=>({filled:Play.state?.g?.filter(Boolean).length,used:Play.state?.tray?.map(x=>!!x.used),score:Play.state?.score}));
      if(after.filled!==placement.filled+placement.added||!after.used[placement.ti]||after.score<=placement.score)failures.push("block: valid keyboard placement did not fill the board and score: "+JSON.stringify({placement,after}));
     }
    }
    if(key==="gems"){
     const swap=await page.evaluate(()=>{
      const s=Play.state;if(!s||!s.b)return{error:"gems board state missing"};
      const n=s.N||8,movable=i=>!!(s.b[i]&&s.b[i].t>=0&&!s.stone[i]&&!s.vine[i]&&!s.ice[i]);
      const hasRun=()=>{for(let r=0;r<n;r++)for(let c=0;c<n;c++){const i=r*n+c,t=s.b[i]?.t;if(t==null)continue;if(c<n-2&&s.b[i+1]?.t===t&&s.b[i+2]?.t===t)return true;if(r<n-2&&s.b[i+n]?.t===t&&s.b[i+2*n]?.t===t)return true;}return false;};
      for(let i=0;i<n*n;i++){if(!movable(i))continue;for(const j of [i%n<n-1?i+1:-1,i+n<n*n?i+n:-1]){if(j<0||!movable(j))continue;const a=s.b[i];s.b[i]=s.b[j];s.b[j]=a;const ok=hasRun()||s.b[i]?.sp==="p"||s.b[j]?.sp==="p";const b=s.b[i];s.b[i]=s.b[j];s.b[j]=b;if(ok&&s.ui?.map?.[i]&&s.ui?.map?.[j]){const x=s.ui.map[i].getBoundingClientRect(),y=s.ui.map[j].getBoundingClientRect();return{a:i,b:j,x1:x.left+x.width/2,y1:x.top+x.height/2,x2:y.left+y.width/2,y2:y.top+y.height/2,moves:s.moves,score:s.score};}}}
      return{error:"no legal adjacent gem swap exists"};
     });
     if(swap.error)failures.push("gems: "+swap.error);
     else{
      await page.mouse.move(swap.x1,swap.y1);await page.mouse.down();await page.mouse.move(swap.x2,swap.y2,{steps:5});await page.mouse.up();
      await page.waitForFunction(p=>Play.state&&Play.state.moves<p.moves&&!Play.state.busy,swap,{timeout:5000});
      const after=await page.evaluate(()=>({moves:Play.state?.moves,score:Play.state?.score}));
      if(after.moves!==swap.moves-1||after.score<=swap.score)failures.push("gems: valid pointer swipe did not resolve a match and score: "+JSON.stringify({swap,after}));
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
    }
    if(key==="coloring"){
     await page.locator("#stage button").filter({hasText:"Природа"}).click();
     const lockState=await page.evaluate(()=>Array.from(document.querySelectorAll("#stage button")).filter(b=>/Открыта|Сначала заверши/.test(b.innerText)).slice(0,2).map(b=>({text:b.innerText,disabled:b.disabled})));
     if(lockState.length!==2||lockState[0].disabled||!lockState[1].disabled)failures.push("coloring: only the first image should be available before completion");
     await page.locator("#stage button").filter({hasText:"Ромашка · 0001"}).click();
     const albumBoard=await page.evaluate(()=>({cells:document.querySelectorAll("#stage button[aria-label^=\"Строка\"]").length,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,tools:document.getElementById("stage").innerText}));
     if(albumBoard.cells!==144)failures.push("coloring: expected 144 touch cells, got "+albumBoard.cells);
     if(albumBoard.overflow>1)failures.push("coloring: album board overflows narrow viewport by "+albumBoard.overflow+"px");
     if(!/Отменить/.test(albumBoard.tools)||!/Залить номер/.test(albumBoard.tools)||!/Очистить/.test(albumBoard.tools))failures.push("coloring: undo/fill/clear controls are missing");
     const interaction=await page.evaluate(()=>{
      const cell=Array.from(document.querySelectorAll('#stage button[aria-label^="Строка"]')).find(b=>/номер [1-9]$/.test(b.getAttribute("aria-label")||""));
      if(!cell)return{error:"no numbered cell",undo:false,painted:false,restored:false};
      const label=cell.getAttribute("aria-label"),num=(label.match(/номер ([1-9])$/)||[])[1];
      const palette=Array.from(document.querySelectorAll("#stage button[title]")).find(b=>b.textContent.trim()===num);
      if(!palette)return{error:"palette button missing",undo:false,painted:false,restored:false};
      palette.click();
      const target=Array.from(document.querySelectorAll("#stage button[aria-label]")).find(b=>b.getAttribute("aria-label")===label);
      if(!target)return{error:"cell disappeared after palette selection",undo:false,painted:false,restored:false};
      target.click();
      const painted=target.textContent==="";
      const undo=Array.from(document.querySelectorAll("#stage button")).find(b=>b.textContent.includes("Отменить"));
      const undoEnabled=!!undo&&!undo.disabled;
      if(undoEnabled)undo.click();
      const restored=Array.from(document.querySelectorAll("#stage button[aria-label]")).some(b=>b.getAttribute("aria-label")===label&&b.textContent===num);
      return{error:"",undo:undoEnabled,painted,restored};
     });
     if(interaction.error||!interaction.undo||!interaction.painted||!interaction.restored)failures.push("coloring: touch paint/undo interaction failed: "+JSON.stringify(interaction));
    }
    const exit=await page.evaluate(()=>{const b=document.getElementById("btnHome");if(!b)return{missing:true,state:Play.state,stateType:Play.stateType,nav:false};b.click();return{missing:false,state:Play.state,stateType:Play.stateType,nav:!!document.getElementById("umPortalNav")&&!document.getElementById("umPortalNav").hidden};});
    if(exit.missing)failures.push(key+": in-game catalogue button is missing");
    if(exit.state!==null||exit.stateType!==null)failures.push(key+": main-menu button did not clean game state");
    if(!exit.nav)failures.push(key+": navigation not restored");
   }catch(e){failures.push(key+": "+e.message);try{await page.evaluate(()=>Screens.games());}catch(_){}}
  }
  assert.deepEqual(failures,[],"all 32 core games plus coloring start, render, fit 320px viewport, stay out of fullscreen and clean up");
  assert.deepEqual(pageErrors,[],"no uncaught runtime errors across the 33 game launch/exit flows");
  await page.goto(entryUrl,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.UM13&&typeof window.UM13.pack==="function");
  const backup=await page.evaluate(()=>{const U=UM13,code=U.pack(),decoded=U.unpack(code);return{prefix:code.slice(0,4),same:!!decoded&&decoded.profile.pid===U.profile.pid};});
  assert.equal(backup.prefix,"UM2.","export format remains compatible");
  assert.equal(backup.same,true,"UM2 export/import round-trip preserves profile identity");
  console.log("Portal browser smoke: 32 core games + coloring album; 320px layout; launch/render/exit; fullscreen opt-in; profile and UM2 persistence.");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
