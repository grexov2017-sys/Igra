
/* UM_ASSET_BOOTSTRAP_BEGIN */
/* Load local asset manager before portal shell in the multi-file build. */
(function(){if(window.UMAssets)return;var tag='<script src="games/resource-manager.js"><\/script>';if(document.readyState==="loading")document.write(tag);})();
/* UM_ASSET_BOOTSTRAP_END */
/* === ORIGINAL GAME ADDITIONS === */
/* УМНЫЙ МОЗГ · Крестики-нолики · original game module */
(function(){
"use strict";
var LINES=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function winner(b){for(var i=0;i<LINES.length;i++){var l=LINES[i],v=b[l[0]];if(v&&v===b[l[1]]&&v===b[l[2]])return v;}return b.every(Boolean)?"draw":null;}
function moves(b){var a=[];for(var i=0;i<9;i++)if(!b[i])a.push(i);return a;}
function solve(b,turn,ai,depth,alpha,beta){
 var w=winner(b);if(w===ai)return 10-depth;if(w&&w!=="draw")return depth-10;if(w==="draw")return 0;
 var best=turn===ai?-Infinity:Infinity,ms=moves(b);
 for(var i=0;i<ms.length;i++){var p=ms[i];b[p]=turn;var v=solve(b,turn==="X"?"O":"X",ai,depth+1,alpha,beta);b[p]=null;
 if(turn===ai){best=Math.max(best,v);alpha=Math.max(alpha,best);}else{best=Math.min(best,v);beta=Math.min(beta,best);}if(beta<=alpha)break;}
 return best;
}
function bestMove(b,ai){var ms=moves(b),best=-Infinity,choice=ms[0];for(var i=0;i<ms.length;i++){var p=ms[i];b[p]=ai;var v=solve(b,ai==="X"?"O":"X",ai,0,-Infinity,Infinity);b[p]=null;if(v>best){best=v;choice=p;}}return choice;}
function mountGame(S){
 var root=E("div","card rise"),bar=E("div","chips"),status=E("div","task"),grid=E("div","um-ttt-grid"),actions=E("div","row mt10");root.setAttribute("data-game-root","tictactoe");
 bar.appendChild(E("span","chip acc","⭕ Крестики-нолики"));bar.appendChild(E("span","chip",S.mode==="local"?"Два игрока":"Против ИИ"));
 root.appendChild(bar);root.appendChild(status);grid.setAttribute("role","group");grid.setAttribute("aria-label","Поле крестики-нолики");
 function finish(){var w=winner(S.board);if(!w)return false;S.done=true;status.textContent=w==="draw"?"🤝 Ничья!":(w==="X"?"❌ Крестики":"⭕ Нолики")+" победили!";if(w==="draw"){Play.win("Поле заполнено без победной линии — ничья.");}else if(S.mode==="ai"&&w==="O"){Play.lose("Победил компьютер","ИИ собрал линию раньше тебя. Попробуй ещё раз!");}else{Play.win("Победная линия собрана.");}return true;}
 function paint(){grid.innerHTML="";for(var i=0;i<9;i++){(function(p){var b=E("button","um-ttt-cell",S.board[p]||" ");b.type="button";b.disabled=!!S.board[p]||S.done||S.turn!=="X"&&S.mode==="ai";b.setAttribute("aria-label","Клетка "+(p+1)+(S.board[p]?", "+S.board[p]:" пустая"));b.onclick=function(){if(S.done||S.board[p]||(S.mode==="ai"&&S.turn!=="X"))return;S.board[p]=S.turn;S.turn=S.turn==="X"?"O":"X";if(!finish()&&S.mode==="ai"){var m=bestMove(S.board,"O");if(m!=null)S.board[m]="O";S.turn="X";finish();}paint();};grid.appendChild(b);})(i);}
 status.textContent=S.done?status.textContent:(S.mode==="ai"?(S.turn==="X"?"Твой ход · ❌":"Ход компьютера · ⭕"):"Ход игрока "+(S.turn==="X"?"1 · ❌":"2 · ⭕"));
 mode.textContent=S.mode==="ai"?"👥 Играть вдвоём":"🤖 Играть против ИИ";mode.setAttribute("aria-pressed",S.mode==="local"?"true":"false");mode.setAttribute("aria-label",S.mode==="ai"?"Переключить на игру вдвоём":"Переключить на игру против ИИ");
 }
 var reset=E("button","btn btn-gold","↻ Новая партия");reset.type="button";reset.onclick=function(){Play.restart();};
 var mode=E("button","btn","👥 Играть вдвоём");mode.type="button";mode.setAttribute("aria-pressed","false");mode.onclick=function(){S.mode=S.mode==="ai"?"local":"ai";S.board=Array(9).fill(null);S.turn="X";S.done=false;paint();};
 actions.appendChild(reset);actions.appendChild(mode);root.appendChild(grid);root.appendChild(actions);
 var style=E("style");style.textContent=".um-ttt-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;max-width:390px;margin:14px auto}.um-ttt-cell{aspect-ratio:1;border:2px solid #9de8ff;border-radius:18px;background:linear-gradient(145deg,#2c85c7,#104477);color:#fff;font-size:clamp(38px,12vw,68px);font-weight:900;text-shadow:0 3px 8px #001c46;box-shadow:0 5px 0 #062b59,inset 0 2px 0 #ffffff66;touch-action:manipulation}.um-ttt-cell:disabled{opacity:1}.um-ttt-cell:not(:empty){color:#ffe16a}@media(max-width:420px){.um-ttt-grid{gap:7px}.um-ttt-cell{border-radius:14px}}";
 root.appendChild(style);paint();mount(root);
}
window.UMTicTacToeRules={winner:winner,moves:moves,bestMove:bestMove};
G.tictactoe={gen:function(){return{board:Array(9).fill(null),turn:"X",mode:"ai",done:false};},draw:mountGame,hint:function(S){var p=bestMove(S.board,S.turn);if(p!=null)toast("Подсказка: попробуй клетку "+(p+1));},help:"Крестики-нолики: собери три знака подряд по горизонтали, вертикали или диагонали. Играй против ИИ или вдвоём на одном устройстве."};

/* === ДОБАВЛЕННЫЕ ИГРЫ ИЗ ПОЛЬЗОВАТЕЛЬСКОГО РЕФЕРЕНСА === */
(function(){
/* Compact the non-interactive rules blurb on narrow screens so the tabletop and its controls get more first-screen space. The full rules remain available from the game's Help action. */
if(typeof document!=="undefined"&&document.createElement&&(document.head||document.documentElement)){
var tabletopMobileStyle=document.createElement("style");
tabletopMobileStyle.id="um-tabletop-mobile-layout-v1";
tabletopMobileStyle.textContent="@media(max-width:600px){#stage [data-game-root=\"backgammon\"]>.task:nth-child(2),#stage [data-game-root=\"solitaire\"]>.task:nth-child(2){display:none!important}#stage [data-game-root=\"backgammon\"],#stage [data-game-root=\"solitaire\"]{padding:10px!important}#stage [data-game-root=\"backgammon\"]>.chips,#stage [data-game-root=\"solitaire\"]>.chips{margin-bottom:6px;gap:5px}#stage [data-game-root=\"backgammon\"]>.um-bg-board{margin:8px auto!important;padding:5px!important}#stage [data-game-root=\"backgammon\"]>.um-bg-board>div{min-height:clamp(54px,15vw,84px)!important}}";
(document.head||document.documentElement).appendChild(tabletopMobileStyle);
}
function gameCard(title,desc){var c=panel(desc,title),keys={"🎲 Нарды":"backgammon","🂡 Пасьянс «Косынка»":"solitaire","🧩 Собери картинку":"jigsaw","🫧 Шарики":"bubbles"};c.setAttribute("data-game-root",keys[title]||"extra");c.style.maxWidth="680px";c.style.margin="0 auto";return c;}
function gameBtn(label,fn,cls){var b=E("button",cls||"btn btn-sm",label);b.type="button";b.onclick=fn;return b;}
function finishNew(key,msg){try{Play.win(msg||"Партия завершена.");}catch(e){toast("Отлично!");}}
function finishBackgammon(S,winnerTurn){
 if(!S||S._bgFinished)return false;
 if(winnerTurn!==1&&winnerTurn!==-1)return false;
 var white=0,blue=0;
 if(!Array.isArray(S.p)||S.p.length!==24||!S.bar||!S.off)return false;
 for(var i=0;i<24;i++){white+=Math.max(0,S.p[i]||0);blue+=Math.max(0,-(S.p[i]||0));}
 white+=Math.max(0,S.bar[1]||0)+Math.max(0,S.off[1]||0);
 blue+=Math.max(0,S.bar[-1]||0)+Math.max(0,S.off[-1]||0);
 if(white!==15||blue!==15||S.off[winnerTurn]!==15){
  S.aiValidationWarning="Результат нард не прошёл проверку состава шашек; награда не начислена.";
  S.log="⚠️ "+S.aiValidationWarning;
  return false;
 }
 S._bgFinished=true;S.over=true;S.winner=winnerTurn===1?"white":"blue";
 var net=(S.mode==="online"&&window.NetPlay&&NetPlay.inMatch())?NetPlay.state():null;
 var playerWon=net?(net.side==="host"?winnerTurn===1:winnerTurn===-1):(S.mode==="ai"?winnerTurn===1:winnerTurn===1);
 var eligible=S.mode==="ai"||!!net;
 if(eligible){
  var partyKey=net?("online:"+net.room.id+":"+(net.nonce||0)):("ai:"+(S.roundId||""));
  var paid=DB.get("um.backgammon.rewarded.v1",{});
  if(!paid||typeof paid!=="object"||Array.isArray(paid))paid={};
  if(!paid[partyKey]){
   paid[partyKey]=Date.now();
   DB.set("um.backgammon.rewarded.v1",paid);
   var credited=false;
   try{credited=UMX.add(playerWon?18:8,"Нарды · "+(playerWon?"победа":"участие")+" · "+(net?"онлайн":"ИИ"))>0;}catch(e){}
   if(!credited){delete paid[partyKey];DB.set("um.backgammon.rewarded.v1",paid);}
   if(credited){
    var keys=Object.keys(paid);
    if(keys.length>500){keys.sort(function(x,y){return paid[x]-paid[y];});for(var z=0;z<keys.length-400;z++)delete paid[keys[z]];DB.set("um.backgammon.rewarded.v1",paid);}
   }
  }
 }
 if(S.mode==="ai"){try{if(window.SmartBrainAI)window.SmartBrainAI.observe("backgammon",playerWon?"win":"loss");}catch(e2){}}
 if(net||S.mode==="ai"){
  if(playerWon){FX.confetti(180);finishNew("backgammon","🏆 Вы выиграли партию в нарды!");}
  else{Play.lose("Партия в нарды завершена","Победил соперник. За участие начислена награда.");}
 }else{
  finishNew("backgammon","🏆 "+(winnerTurn===1?"Белые":"Синие")+" выиграли партию!");
 }
 return true;
}
/* Нарды: полноценная игровая доска с ходами по кубикам, взятием и сменой стороны. */
G.backgammon={
gen:function(){var p=Array(24).fill(0);[[0,2],[11,5],[16,3],[18,5]].forEach(function(a){p[a[0]]=a[1];});[[23,-2],[12,-5],[7,-3],[5,-5]].forEach(function(a){p[a[0]]=a[1];});return{p:p,turn:1,dice:[],bar:{1:0,"-1":0},off:{1:0,"-1":0},sel:null,moves:0,roundId:"bg:"+Date.now()+":"+Math.floor(Math.random()*1e9),mode:"ai",aiLevel:"normal",opening:true,openingRoll:null,log:"Начальный бросок: каждый игрок бросает по одной кости. Побеждает больший результат."};},
completeOnline:function(S,result){return finishBackgammon(S,result==="host"?1:-1);},
draw:function(S){
 var c=gameCard("🎲 Нарды","Цель — провести все 15 шашек в свой дом и вывести их с доски. Закрытый пункт соперника недоступен.");
 var bar=E("div","chips");bar.appendChild(E("span","chip gold",S.opening?"Начальный бросок":"Ход: "+(S.turn===1?"Белые":"Синие")));bar.appendChild(E("span","chip","Кости: "+(S.dice.length?S.dice.join(" · "):"—")));bar.appendChild(E("span","chip","На баре: "+S.bar[S.turn]));bar.appendChild(E("span","chip","Снято: "+S.off[S.turn]+"/15"));c.appendChild(bar);c.appendChild(E("div","task",S.log));
 var board=E("div");board.className="um-bg-board";
 board.setAttribute("data-bg-board","true");board.style.cssText="display:grid;grid-template-rows:1fr 1fr;gap:0;max-width:680px;margin:14px auto;padding:8px;border:3px solid #8a6746;border-radius:18px;background:linear-gradient(135deg,#4b3027,#76513a 48%,#3b2930);box-shadow:0 12px 28px #0008,inset 0 0 0 2px #d5ad78;overflow:hidden";
 var top=E("div");top.style.cssText="display:grid;grid-template-columns:repeat(6,minmax(0,1fr)) clamp(12px,3vw,24px) repeat(6,minmax(0,1fr));gap:3px;min-height:clamp(68px,18vw,132px);padding-bottom:5px;border-bottom:5px solid #241b28";
 var bottom=E("div");bottom.style.cssText="display:grid;grid-template-columns:repeat(6,minmax(0,1fr)) clamp(12px,3vw,24px) repeat(6,minmax(0,1fr));gap:3px;min-height:clamp(68px,18vw,132px);padding-top:5px";
 function point(i,row){
  var v=S.p[i],selected=S.sel&&S.sel.from==="point"&&S.sel.idx===i;
  var b=gameBtn("",function(){
   if(!netTurn()){toast("⏳ Сейчас ход соперника");return;}
   if(!S.dice.length){toast("Сначала брось кости");return;}
   if(S.bar[S.turn]>0){if(S.sel&&S.sel.from==="bar")return moveTo(i);toast("Сначала выбери шашку с бара");return;}
   if(!S.sel){if(v*S.turn>0){S.sel={from:"point",idx:i};G.backgammon.draw(S);}else toast("Выбери свою шашку");return;}
   if(S.sel.from==="point"&&S.sel.idx===i){S.sel=null;G.backgammon.draw(S);return;}
   if(v*S.turn>0){var src=S.sel.from==="bar"?null:S.sel.idx,dist=src===null?(S.turn===1?i+1:24-i):Math.abs(i-src),directionOk=src===null||i===src+S.turn*dist;if(directionOk&&S.dice.indexOf(dist)>=0&&S.p[i]*S.turn>=-1){moveTo(i);return;}S.sel={from:"point",idx:i};G.backgammon.draw(S);return;}
   moveTo(i);
  },"btn btn-sm");
  b.setAttribute("data-point-index",String(i));
  b.setAttribute("aria-label","Пункт "+(i+1)+", "+(v?Math.abs(v)+" шашек":"пусто"));
  b.style.cssText="position:relative;display:flex;flex-direction:"+(row==="top"?"column":"column-reverse")+";align-items:center;justify-content:flex-start;gap:2px;min-width:0;min-height:clamp(68px,18vw,132px);padding:4px 1px;border:1px solid "+(selected?"#ffe16a":"#c89b68")+";border-radius:3px;background:"+(selected?"linear-gradient(180deg,#ffc24766,#22d3ee44)":(i%2?"linear-gradient(180deg,#9b6250,#6d3e39)":"linear-gradient(180deg,#e1bc83,#9b704d)"))+";color:#f5eddf;box-shadow:"+(selected?"0 0 0 2px #22d3ee,0 0 12px #22d3ee88":"inset 0 0 7px #160d14aa")+";touch-action:manipulation;overflow:hidden";
  var tri=E("div");tri.style.cssText="position:absolute;"+(row==="top"?"top:0":"bottom:0")+";left:0;right:0;height:72%;background:"+(i%2?"#273b68":"#b58a55")+";clip-path:"+(row==="top"?"polygon(0 0,100% 0,50% 100%)":"polygon(50% 0,100% 100%,0 100%)")+";opacity:.94;pointer-events:none";
  b.appendChild(tri);
  var stack=E("div");stack.style.cssText="position:relative;z-index:1;display:flex;flex-direction:"+(row==="top"?"column":"column-reverse")+";align-items:center;gap:2px;width:100%;pointer-events:none";
  var count=Math.min(Math.abs(v),5);
  for(var q=0;q<count;q++){var checker=E("span");checker.style.cssText="display:block;width:clamp(11px,2.4vw,18px);height:clamp(11px,2.4vw,18px);border-radius:50%;border:2px solid "+(v>0?"#fff1c8":"#8fc5f4")+";background:"+(v>0?"radial-gradient(circle at 32% 26%,#fff,#f4e5c4 48%,#9f8052)":"radial-gradient(circle at 32% 26%,#e8f5ff,#719bc5 52%,#203d66)")+";box-shadow:0 2px 3px #0009,inset 0 -2px 3px #0004";stack.appendChild(checker);}
  if(Math.abs(v)>5){var extra=E("span");extra.textContent="+"+(Math.abs(v)-5);extra.style.cssText="position:relative;z-index:2;font-size:10px;font-weight:900;color:#fff;background:#10182e;border-radius:8px;padding:0 4px";stack.appendChild(extra);}
  b.appendChild(stack);
  var num=E("span");num.textContent=String(i+1);num.style.cssText="position:absolute;z-index:2;"+(row==="top"?"bottom:2px":"top:2px")+";left:0;right:0;font-size:10px;font-weight:900;color:#fff;text-shadow:0 1px 3px #000;text-align:center;pointer-events:none";b.appendChild(num);
  (row==="top"?top:bottom).appendChild(b);
 }
 function barCell(label,side){var cell=E("div");cell.setAttribute("data-bg-center-bar","true");cell.setAttribute("aria-label",label);cell.style.cssText="display:flex;align-items:center;justify-content:center;min-width:0;padding:4px 1px;box-sizing:border-box;overflow:hidden;background:linear-gradient(180deg,#211927,#10182e 52%,#211927);border-left:2px solid #d5ad78;border-right:2px solid #d5ad78;color:#f5eddf;font-size:clamp(8px,1.1vw,10px);font-weight:900;line-height:1.15;text-align:center;writing-mode:vertical-rl;text-shadow:0 1px 3px #000";cell.textContent=side;return cell;}
 for(var ti=23;ti>=12;ti--){point(ti,"top");if(ti===18)top.appendChild(barCell("Бар белых: "+S.bar[1],"♙ "+S.bar[1]));}
 for(var bi=0;bi<12;bi++){point(bi,"bottom");if(bi===5)bottom.appendChild(barCell("Бар синих: "+S.bar[-1],"♟ "+S.bar[-1]));}
 board.appendChild(top);board.appendChild(bottom);
 var offTrays=E("div","chips");offTrays.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;max-width:680px;margin:8px auto";
 var whiteTray=E("div","chip","♙ Лоток белых · "+S.off[1]+"/15"),blueTray=E("div","chip","♟ Лоток синих · "+S.off[-1]+"/15");
 whiteTray.style.cssText="justify-content:center;min-width:0;padding:9px 6px;border:1px solid #d5ad78;background:linear-gradient(145deg,#293b55,#111c31);color:#f5eddf";
 blueTray.style.cssText="justify-content:center;min-width:0;padding:9px 6px;border:1px solid #8fc5f4;background:linear-gradient(145deg,#203b63,#10182e);color:#d8ecff";
 offTrays.appendChild(whiteTray);offTrays.appendChild(blueTray);
 var boardNote=E("div","task","Светлые и синие шашки · верхняя и нижняя половины доски · центральный разделитель");
 boardNote.style.cssText="text-align:center;font-size:11px;opacity:.75;margin:-5px 0 8px";
 function netTurn(){if(S.mode!=="online"||!window.NetPlay||!NetPlay.inMatch())return true;var n=NetPlay.state();return S.turn===(n.side==="host"?1:-1);}
 function netSave(){if(S.mode==="online"&&window.NetPlay&&NetPlay.inMatch())NetPlay.sendBackgammon(S);}
 function finishTurn(){S.turn*=-1;S.dice=[];S.sel=null;if(S.mode==="ai"&&S.turn===-1){S.log="🤖 Компьютер обдумывает ход…";S._bgAiTimer=setTimeout(function(){S._bgAiTimer=0;if(Play.state===S&&Play.type==="backgammon")backgammonAiTurn();},180);}else S.log="Ход завершён. Теперь "+(S.turn===1?"белые":"синие")+". Брось кости.";netSave();}
 function backgammonAiMoves(){
  var out=[],allHome=true;
  if(S.bar[-1]>0){
   S.dice.forEach(function(d){var to=24-d;if(to>=0&&to<24&&S.p[to]<=1)out.push({from:null,to:to,die:d,off:false});});
   return out;
  }
  for(var z=0;z<24;z++)if(S.p[z]<0&&(z>5))allHome=false;
  if(S.off[-1]+S.p.reduce(function(a,v){return a+Math.max(0,-v);},0)!==15)allHome=false;
  S.dice.forEach(function(d){
   for(var from=0;from<24;from++)if(S.p[from]<0){
    var to=from-d;
    if(to>=0&&to<24&&S.p[to]<=1)out.push({from:from,to:to,die:d,off:false});
    if(allHome&&from<=5){
     var dist=from+1,farther=false;
     if(backgammonHasFartherChecker(S,-1,from))farther=true;
     if(d===dist||(d>dist&&!farther))out.push({from:from,to:null,die:d,off:true});
    }
   }
  });
  return out;
 }
 function evaluateBackgammonPosition(pos){
  /* Положительная оценка выгодна синему ИИ (-1), отрицательная — белому. */
  var score=0,bluePips=pos.bar[-1]*25,whitePips=pos.bar[1]*25;
  var blueBlots=0,whiteBlots=0,blueHomePoints=0,whiteHomePoints=0;
  var blueAnchors=0,bluePrime=0,whitePrime=0,bestBluePrime=0,bestWhitePrime=0;
  for(var i=0;i<24;i++){
   var v=pos.p[i];
   if(v<0){
    bluePips+=(-v)*(i+1);
    if(v===-1)blueBlots++;
    if(v<=-2){
     if(i<=5)blueHomePoints++;
     if(i>=18)blueAnchors++;
     bluePrime++;bestBluePrime=Math.max(bestBluePrime,bluePrime);
    }else bluePrime=0;
    whitePrime=0;
   }else if(v>0){
    whitePips+=v*(24-i);
    if(v===1)whiteBlots++;
    if(v>=2){
     if(i>=18)whiteHomePoints++;
     whitePrime++;bestWhitePrime=Math.max(bestWhitePrime,whitePrime);
    }else whitePrime=0;
    bluePrime=0;
   }else{bluePrime=0;whitePrime=0;}
  }
  score-=bluePips*0.14;
  score+=whitePips*0.10;
  score+=pos.off[-1]*11+pos.bar[1]*5.5;
  score-=blueBlots*2.35;
  score+=whiteBlots*1.65;
  score+=blueHomePoints*1.45+blueAnchors*0.8;
  score-=whiteHomePoints*1.2;
  score+=Math.max(0,bestBluePrime-1)*1.35;
  score-=Math.max(0,bestWhitePrime-1)*1.0;
  /* Учитываем реальную дальность удара обоих цветов по одиночной шашке. */
  for(var p=0;p<24;p++){
   if(pos.p[p]===-1){
    for(var d=1;d<=6;d++){var whiteFrom=p-d;if(whiteFrom>=0&&pos.p[whiteFrom]>0){score-=2.2;break;}}
   }else if(pos.p[p]===1){
    for(var d2=1;d2<=6;d2++){var blueFrom=p+d2;if(blueFrom<24&&pos.p[blueFrom]<0){score+=2.0;break;}}
   }
  }
  return score;
 }
 function ensureBackgammonAdapter(){
  var A=window.SmartBrainAI;
  if(!A||A.hasAdapter("backgammon"))return;
  A.register("backgammon",{
   legalMoves:function(state){return state.moves;},
   applyMove:function(state,move){
    var pos=state.position,next={p:pos.p.slice(),bar:{1:pos.bar[1],"-1":pos.bar[-1]},off:{1:pos.off[1],"-1":pos.off[-1]}};
    if(move.from===null)next.bar[-1]--;else next.p[move.from]++;
    if(move.off)next.off[-1]++;
    else{if(next.p[move.to]===1){next.bar[1]++;next.p[move.to]=0;}next.p[move.to]--;}
    return next;
   },
   sameMove:function(a,b){return !!a&&!!b&&a.from===b.from&&a.to===b.to&&a.die===b.die&&a.off===b.off;},
   chooseMove:function(state,legal,context){
    /* Сначала сохраняем первый ход оптимальной полной последовательности.
       Ошибка уровня сложности допускается только если альтернативный ход
       всё ещё позволяет использовать максимальное число выпавших костей. */
    var chosen=state.candidate;
    if(!chosen||!context.mistake||Math.random()>=context.mistake)return chosen;
    var dice=(state.dice||[]).slice(),maxUsed=state.maxUsed|0,alternatives=[];
    legal.forEach(function(move){
     if(this.sameMove(move,chosen))return;
     if(maxUsed===1&&dice.length===2&&dice[0]!==dice[1]&&move.die!==Math.max(dice[0],dice[1]))return;
     var rest=dice.slice(),at=rest.indexOf(move.die);
     if(at<0)return;
     rest.splice(at,1);
     var next=this.applyMove(state,move);
     var tail=backgammonTurnSearch(next,rest);
     if(1+tail.used===maxUsed)alternatives.push(move);
    },this);
    return alternatives.length?alternatives[Math.floor(Math.random()*alternatives.length)]:chosen;
   },
   explain:function(state,move,context){
    if(move.off)return "Выведение шашки из домашней зоны.";
    if(move.from===null)return "Возврат шашки с бара на свободный пункт.";
    if(state.position.p[move.to]===1)return "Взятие одиночной шашки соперника.";
    return "Выбран допустимый ход с учётом позиции и оставшихся костей.";
   }
  });
 }
 function backgammonHasFartherChecker(pos,turn,from){
  /* Higher-numbered home points are farther from bearing off:
     white moves toward 24 (indices decrease in point number),
     blue moves toward 1 (indices increase in point number). */
  if(turn===1){for(var q=0;q<from;q++)if(pos.p[q]>0)return true;}
  else{for(var q=from+1;q<24;q++)if(pos.p[q]<0)return true;}
  return false;
 }
 function backgammonTurnSearch(position,dice){
  var best={used:-1,score:-Infinity,moves:[],legalFirstMoves:[]},initialDice=dice.slice();
  function legal(pos,rolls){
   var out=[],allHome=true;
   if(pos.bar[-1]>0){
    rolls.forEach(function(d){var to=24-d;if(to>=0&&to<24&&pos.p[to]<=1)out.push({from:null,to:to,die:d,off:false});});
    return out;
   }
   for(var z=0;z<24;z++)if(pos.p[z]<0&&z>5)allHome=false;
   if(pos.off[-1]+pos.p.reduce(function(a,v){return a+Math.max(0,-v);},0)!==15)allHome=false;
   rolls.forEach(function(d){
    for(var from=0;from<24;from++)if(pos.p[from]<0){
     var to=from-d;
     if(to>=0&&to<24&&pos.p[to]<=1)out.push({from:from,to:to,die:d,off:false});
     if(allHome&&from<=5){
      var dist=from+1,farther=false;
      if(backgammonHasFartherChecker(pos,-1,from))farther=true;
      if(d===dist||(d>dist&&!farther))out.push({from:from,to:null,die:d,off:true});
     }
    }
   });
   return out;
  }
  function apply(pos,m){
   var next={p:pos.p.slice(),bar:{1:pos.bar[1],"-1":pos.bar[-1]},off:{1:pos.off[1],"-1":pos.off[-1]}};
   if(m.from===null)next.bar[-1]--;else next.p[m.from]++;
   if(m.off)next.off[-1]++;
   else{if(next.p[m.to]===1){next.bar[1]++;next.p[m.to]=0;}next.p[m.to]--;}
   return next;
  }
  function walk(pos,rolls,path){
   var moves=legal(pos,rolls);
   if(!moves.length||!rolls.length){
    var used=path.length,score=evaluateBackgammonPosition(pos);
    if(used>best.used)best={used:used,score:score,moves:path.slice(),legalFirstMoves:path.length?[path[0]]:[]};
    else if(used===best.used){
     if(path.length){var first=path[0],known=best.legalFirstMoves.some(function(m){return m.from===first.from&&m.to===first.to&&m.die===first.die&&m.off===first.off;});if(!known)best.legalFirstMoves.push(first);}
     if(score>best.score){best.score=score;best.moves=path.slice();}
    }
    return;
   }
   var seen={};
   moves.forEach(function(m){
    var key=String(m.from)+":"+String(m.to)+":"+m.die+":"+m.off;
    if(seen[key])return;seen[key]=1;
    var at=rolls.indexOf(m.die);if(at<0)return;
    var rest=rolls.slice();rest.splice(at,1);
    walk(apply(pos,m),rest,path.concat([m]));
   });
  }
  walk(position,initialDice,[]);
  if(best.used===1&&initialDice.length===2&&initialDice[0]!==initialDice[1]){
   var high=Math.max(initialDice[0],initialDice[1]);
   var highMoves=legal(position,initialDice).filter(function(m){return m.die===high;});
   if(highMoves.length){
    var highBest={used:-1,score:-Infinity,moves:[]};
    highMoves.forEach(function(m){
     var rest=initialDice.slice(),at=rest.indexOf(m.die);rest.splice(at,1);
     var branch={used:-1,score:-Infinity,moves:[]},saved=best;
     best=branch;walk(apply(position,m),rest,[m]);
     if(best.used>highBest.used||(best.used===highBest.used&&best.score>highBest.score))highBest=best;
     best=saved;
    });
    highBest.legalFirstMoves=highMoves.slice();
    best=highBest;
   }
  }
  return best;
 }
 function backgammonLegalTurnMoves(state){
  if(!state||!Array.isArray(state.dice)||!state.dice.length)return[];
  var position;
  if(state.turn===-1)position={p:state.p.slice(),bar:{1:state.bar[1],"-1":state.bar[-1]},off:{1:state.off[1],"-1":state.off[-1]}};
  else if(state.turn===1){
   var mirrored=Array(24).fill(0);
   for(var i=0;i<24;i++)mirrored[23-i]=-state.p[i];
   position={p:mirrored,bar:{1:state.bar[-1],"-1":state.bar[1]},off:{1:state.off[-1],"-1":state.off[1]}};
  }else return[];
  var plan=backgammonTurnSearch(position,state.dice.slice()),moves=plan.legalFirstMoves||[];
  if(state.turn===1)return moves.map(function(m){return{from:m.from===null?null:23-m.from,to:m.to===null?null:23-m.to,die:m.die,off:!!m.off};});
  return moves.map(function(m){return{from:m.from,to:m.to,die:m.die,off:!!m.off};});
 }
 function backgammonSelfTest(){
  var checks={openingUsesBothDice:false,barEntryHasPriority:false,blotCanBeHit:false,higherDieIsUsedWhenOnlyOneMove:false,doublesUseFour:false,closedPointBlocks:false,exactBearOff:false,oversizeBearOffDirections:false,oversizeBearingOffUsesHighestPoint:false,humanMustUseMaximumDice:false,humanMustUseHigherDie:false};
  try{
   var opening=backgammonTurnSearch({p:(function(){var p=Array(24).fill(0);[[0,2],[11,5],[16,3],[18,5]].forEach(function(a){p[a[0]]=a[1];});[[23,-2],[12,-5],[7,-3],[5,-5]].forEach(function(a){p[a[0]]=a[1];});return p;})(),bar:{1:0,"-1":0},off:{1:0,"-1":0}},[1,2]);
   checks.openingUsesBothDice=!!(opening&&opening.used===2&&opening.moves.length===2);
   var barPos={p:Array(24).fill(0),bar:{1:0,"-1":1},off:{1:0,"-1":0}};
   barPos.p[0]=-14;barPos.p[23]=2;barPos.p[22]=1;
   var barPlan=backgammonTurnSearch(barPos,[1,2]);
   checks.barEntryHasPriority=!!(barPlan.moves.length&&barPlan.moves[0].from===null&&barPlan.moves[0].to===22);
   var hitPos={p:Array(24).fill(0),bar:{1:0,"-1":0},off:{1:0,"-1":14}};
   hitPos.p[5]=-1;hitPos.p[3]=1;hitPos.p[23]=14;
   var hitPlan=backgammonTurnSearch(hitPos,[2]);
   checks.blotCanBeHit=!!(hitPlan.moves.length&&hitPlan.moves[0].from===5&&hitPlan.moves[0].to===3);
   var highPos={p:Array(24).fill(0),bar:{1:0,"-1":0},off:{1:0,"-1":14}};
   highPos.p[0]=-1;highPos.p[23]=15;
   var highPlan=backgammonTurnSearch(highPos,[1,6]);
   checks.higherDieIsUsedWhenOnlyOneMove=!!(highPlan.used===1&&highPlan.moves.length&&highPlan.moves[0].die===6&&highPlan.legalFirstMoves.every(function(m){return m.die===6;}));
   var doublesPos={p:Array(24).fill(0),bar:{1:0,"-1":0},off:{1:0,"-1":14}};
   doublesPos.p[4]=-1;
   var doublesPlan=backgammonTurnSearch(doublesPos,[1,1,1,1]);
   checks.doublesUseFour=!!(doublesPlan.used===4&&doublesPlan.moves.length===4&&doublesPlan.moves.every(function(m){return m.die===1;}));
   var blockedPos={p:Array(24).fill(0),bar:{1:0,"-1":0},off:{1:0,"-1":14}};
   blockedPos.p[10]=-1;blockedPos.p[9]=2;
   var blockedPlan=backgammonTurnSearch(blockedPos,[1]);
   checks.closedPointBlocks=!!(blockedPlan.used===0&&blockedPlan.moves.length===0);
   var exactPos={p:Array(24).fill(0),bar:{1:0,"-1":0},off:{1:0,"-1":14}};
   exactPos.p[0]=-1;
   var exactPlan=backgammonTurnSearch(exactPos,[1]);
   checks.exactBearOff=!!(exactPlan.used===1&&exactPlan.moves[0].off&&exactPlan.moves[0].from===0);
   var plus={p:Array(24).fill(0)},minus={p:Array(24).fill(0)};
   plus.p[20]=1;minus.p[3]=-1;
   var plusClear=!backgammonHasFartherChecker(plus,1,20),minusClear=!backgammonHasFartherChecker(minus,-1,3);
   plus.p[18]=1;minus.p[5]=-1;
   checks.oversizeBearOffDirections=plusClear&&minusClear&&backgammonHasFartherChecker(plus,1,20)&&backgammonHasFartherChecker(minus,-1,3);
   var oversizePos={p:Array(24).fill(0),bar:{1:0,"-1":0},off:{1:0,"-1":14}};
   oversizePos.p[2]=-1;
   var oversizePlan=backgammonTurnSearch(oversizePos,[4]);
   var blockedOversize={p:Array(24).fill(0),bar:{1:0,"-1":0},off:{1:0,"-1":13}};
   blockedOversize.p[2]=-1;blockedOversize.p[4]=-1;
   var blockedOversizePlan=backgammonTurnSearch(blockedOversize,[4]);
   checks.oversizeBearingOffUsesHighestPoint=!!(oversizePlan.moves.some(function(m){return m.from===2&&m.off;})&&!blockedOversizePlan.moves.some(function(m){return m.from===2&&m.off;}));
   var whiteState={p:Array(24).fill(0),bar:{1:0,"-1":0},off:{1:14,"-1":0},turn:1,dice:[1,6]};
   whiteState.p[23]=1;
   var whiteLegal=backgammonLegalTurnMoves(whiteState);
   checks.humanMustUseHigherDie=whiteLegal.length>0&&whiteLegal.every(function(m){return m.die===6;});
   var whiteTwo={p:Array(24).fill(0),bar:{1:0,"-1":0},off:{1:0,"-1":0},turn:1,dice:[1,2]};
   whiteTwo.p[0]=1;whiteTwo.p[11]=5;whiteTwo.p[16]=3;whiteTwo.p[18]=5;
   whiteTwo.p[23]=-2;whiteTwo.p[12]=-5;whiteTwo.p[7]=-3;whiteTwo.p[5]=-5;
   var whiteTwoMoves=backgammonLegalTurnMoves(whiteTwo);
   checks.humanMustUseMaximumDice=whiteTwoMoves.length>0&&backgammonTurnSearch({p:whiteTwo.p.map(function(v){return v===0?0:-v;}).reverse(),bar:{1:whiteTwo.bar[-1],"-1":whiteTwo.bar[1]},off:{1:whiteTwo.off[-1],"-1":whiteTwo.off[1]}},whiteTwo.dice).used===2;
  }catch(error){checks.error=String(error&&error.message||error);}
  checks.passed=checks.openingUsesBothDice&&checks.barEntryHasPriority&&checks.blotCanBeHit&&checks.higherDieIsUsedWhenOnlyOneMove&&checks.doublesUseFour&&checks.closedPointBlocks&&checks.exactBearOff&&checks.oversizeBearOffDirections&&checks.oversizeBearingOffUsesHighestPoint&&checks.humanMustUseMaximumDice&&checks.humanMustUseHigherDie;
  checks.scope="backgammon move-search rules only; browser matches and Android acceptance are still required";
  return checks;
 }
 window.UMBackgammonRules={turnSearch:backgammonTurnSearch,legalTurnMoves:backgammonLegalTurnMoves,evaluate:evaluateBackgammonPosition,hasFartherChecker:backgammonHasFartherChecker,selfTest:backgammonSelfTest};
 function backgammonAiTurn(){
  if(Play.state!==S||Play.type!=="backgammon"||S.mode!=="ai"||S.turn!==-1)return;
  if(!S.dice.length){S.dice=[1+Math.floor(Math.random()*6),1+Math.floor(Math.random()*6)];if(S.dice[0]===S.dice[1])S.dice=[S.dice[0],S.dice[0],S.dice[0],S.dice[0]];}
  ensureBackgammonAdapter();
  var aiLevel=S.aiLevel||"normal";
  if(window.SmartBrainAI)aiLevel=window.SmartBrainAI.resolveLevel("backgammon",aiLevel,true);
  S.aiLevelResolved=aiLevel;
  var used=0,guard=0,aiValidationErrors=0;
  /* Пересчитываем полный план после каждого перемещения: так ИИ не продолжает устаревшую ветку,
     если выбранный и проверенный ход изменил позицию. Каждый шаг проходит через общий Hub. */
  while(S.dice.length&&guard++<4){
   var start={p:S.p.slice(),bar:{1:S.bar[1],"-1":S.bar[-1]},off:{1:S.off[1],"-1":S.off[-1]}};
   var plan=backgammonTurnSearch(start,S.dice.slice());
   if(!plan.moves.length)break;
   var candidate=plan.moves[0],legal=backgammonAiMoves(),chosen=candidate;
   if(window.SmartBrainAI){
    var checked=window.SmartBrainAI.recommend("backgammon",{
     position:start,moves:legal,candidate:candidate,dice:S.dice.slice(),maxUsed:plan.used
    },{level:aiLevel,adaptive:false});
    if(checked.ok&&checked.move)chosen=checked.move;
    else{aiValidationErrors++;break;}
   }
   var di=S.dice.indexOf(chosen.die);
   if(di<0||legal.every(function(m){return m.from!==chosen.from||m.to!==chosen.to||m.die!==chosen.die||m.off!==chosen.off;})){
    aiValidationErrors++;break;
   }
   S.dice.splice(di,1);
   if(chosen.from===null)S.bar[-1]--;else S.p[chosen.from]++;
   if(chosen.off)S.off[-1]++;
   else{if(S.p[chosen.to]===1){S.bar[1]++;S.p[chosen.to]=0;}S.p[chosen.to]--;}
   S.moves++;used++;
  }
  if(aiValidationErrors){S.aiValidationWarning="Проверка хода ИИ обнаружила некорректный кандидат; ход остановлен безопасно.";S.log="⚠️ "+S.aiValidationWarning;}
  S.aiReason="Выбрана последовательность, использующая максимально возможное число костей; при выборе одной кости соблюдается правило старшей.";
  if(S.off[-1]>=15){S.dice=[];finishBackgammon(S,-1);return;}
  S.log="🤖 Компьютер выполнил "+used+" допустимых ход(а). "+(S.dice.length?"Неиспользованные кости: "+S.dice.join(" · ")+".":"Все кости использованы.");
  if(!S.dice.length||!hasMove())finishTurn();
  G.backgammon.draw(S);
 }
 function hasMove(){return backgammonLegalTurnMoves(S).length>0;}
 function consume(d){var k=S.dice.indexOf(d);if(k>=0)S.dice.splice(k,1);if(!S.dice.length||!hasMove())finishTurn();}
 function moveTo(to){if(!netTurn()){toast("⏳ Сейчас ход соперника");return;}if(!S.sel)return;var from=S.sel.from==="bar"?null:S.sel.idx,allowed=backgammonLegalTurnMoves(S),move=allowed.find(function(m){return m.from===from&&m.to===to&&!m.off;});if(!move){toast("Этот ход не входит в допустимую последовательность броска");return;}if(S.p[to]*S.turn<-1){toast("Пункт закрыт двумя или более шашками соперника");return;}if(from===null){S.bar[S.turn]--;}else S.p[from]-=S.turn;if(S.p[to]*S.turn===-1){S.bar[-S.turn]++;S.p[to]=0;}S.p[to]+=S.turn;S.moves++;S.sel=null;S.log="Ход выполнен. Используй оставшуюся кость или заверши ход.";consume(move.die);netSave();G.backgammon.draw(S);}
 c.appendChild(board);c.appendChild(offTrays);c.appendChild(boardNote);
 var controls=E("div","acts");
 var aiLevels=["beginner","easy","normal","hard","expert"],aiNames={beginner:"Начальный",easy:"Лёгкий",normal:"Средний",hard:"Сложный",expert:"Эксперт"};
 controls.appendChild(gameBtn("🧠 Сложность ИИ: "+(aiNames[S.aiLevel]||"Средний"),function(){var ix=aiLevels.indexOf(S.aiLevel);S.aiLevel=aiLevels[(ix+1)%aiLevels.length];G.backgammon.draw(S);},"btn btn-sm"));
 controls.appendChild(gameBtn("🎲 Бросить кости",function(){if(!netTurn()){toast("⏳ Сейчас ход соперника");return;}if(S.dice.length){toast("Сначала используй доступные кости");return;}var a=1+Math.floor(Math.random()*6),b=1+Math.floor(Math.random()*6);if(S.opening){S.openingRoll=[a,b];if(a===b){S.dice=[];S.log="Начальный бросок равный ("+a+" и "+b+"). Бросьте по одной кости ещё раз.";netSave();G.backgammon.draw(S);return;}S.turn=a>b?1:-1;S.dice=[a,b];S.opening=false;S.log=(S.turn===1?"Белые":"Синие")+" начинают: "+a+" против "+b+". Используй обе кости.";if(!hasMove()){S.log="Нет допустимых ходов — очередь переходит сопернику.";finishTurn();}else{netSave();if(S.mode==="ai"&&S.turn===-1&&!S._bgAiTimer)S._bgAiTimer=setTimeout(function(){S._bgAiTimer=0;if(Play.state===S&&Play.type==="backgammon")backgammonAiTurn();},180);}}else{S.dice=[a,b];if(a===b)S.dice=[a,a,a,a];S.log="Выпало "+S.dice.join(" и ")+". Выбери шашку и пункт назначения.";if(!hasMove()){S.log="Нет допустимых ходов — очередь переходит сопернику.";finishTurn();}else netSave();}G.backgammon.draw(S);},"btn btn-sm btn-gold"));
 controls.appendChild(gameBtn("Вернуть с бара",function(){if(!netTurn()){toast("⏳ Сейчас ход соперника");return;}if(!S.bar[S.turn]){toast("На баре нет твоих шашек");return;}if(!S.dice.length){toast("Сначала брось кости");return;}S.sel={from:"bar"};G.backgammon.draw(S);}));
 controls.appendChild(gameBtn("Снять шашку",function(){if(!netTurn()){toast("⏳ Сейчас ход соперника");return;}if(!S.sel||S.sel.from!=="point"){toast("Сначала выбери шашку в домашней зоне");return;}var from=S.sel.idx,home=S.turn===1?from>=18:from<=5,allHome=true;for(var z=0;z<24;z++)if(S.p[z]*S.turn>0&&(S.turn===1?z<18:z>5)){allHome=false;break;}if(!home||!allHome){toast("Снимать можно только когда все шашки находятся в домашней зоне");return;}if(S.bar[S.turn]){toast("Сначала верни шашки с бара");return;}var bearingMove=backgammonLegalTurnMoves(S).find(function(m){return m.from===from&&m.off;});if(!bearingMove){toast("Снятие не входит в допустимую последовательность броска");return;}var die=bearingMove.die;S.p[from]-=S.turn;S.off[S.turn]++;S.sel=null;S.moves++;var k2=S.dice.indexOf(die);S.dice.splice(k2,1);S.log="Шашка выведена. Осталось снять "+(15-S.off[S.turn])+".";if(S.off[S.turn]===15){S.over=true;S.dice=[];finishBackgammon(S,S.turn);}else if(!S.dice.length||!hasMove())finishTurn();netSave();G.backgammon.draw(S);}));
 controls.appendChild(gameBtn(S.mode==="online"?"🌐 Онлайн · режим закреплён":S.mode==="ai"?"🤖 ИИ: включён":"👥 2 игрока",function(){if(S.mode==="online"){toast("🌐 В онлайн-партии режим нельзя менять");return;}S.mode=S.mode==="ai"?"local":"ai";S.log=S.mode==="ai"?"Режим против ИИ. Ты играешь белыми.":"Режим для двух игроков включён.";if(S.mode==="ai"&&S.turn===-1)S._bgAiTimer=setTimeout(function(){S._bgAiTimer=0;if(Play.state===S&&Play.type==="backgammon")backgammonAiTurn();},180);G.backgammon.draw(S);}));
 controls.appendChild(gameBtn("↩ Снять выбор",function(){S.sel=null;G.backgammon.draw(S);}));
 controls.appendChild(gameBtn("🔄 Новая партия",function(){Play.restart();}));
 c.appendChild(controls);c.appendChild(E("div","note","Направление белых: от 1 к 24; синих: от 24 к 1. Одиночную шашку соперника можно побить — она отправится на бар. Сначала возвращаются шашки с бара, затем разрешено выведение из домашней зоны."));
 mount(c);if(window.UMRealismEngine&&window.UMRealismEngine.decorateBackgammon)window.UMRealismEngine.decorateBackgammon(c,board);
},
stop:function(S){if(S&&S._bgAiTimer){clearTimeout(S._bgAiTimer);S._bgAiTimer=0;}},
help:"Нарды: бросай две кости, перемещай шашки, бей одиночные шашки соперника, возвращай их с бара и выведи все 15 шашек из дома."
};
G.solitaire={
gen:function(){
 var deck=[];for(var su=0;su<4;su++)for(var v=1;v<=13;v++)deck.push({s:su,v:v,up:false});
 for(var i=deck.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=deck[i];deck[i]=deck[j];deck[j]=t;}
 var cols=[];for(var c=0;c<7;c++){cols[c]=deck.splice(0,c+1);cols[c][cols[c].length-1].up=true;}
 return{cols:cols,stock:deck,waste:[],found:[[],[],[],[]],sel:null,moves:0,score:0,won:false};
},
draw:function(S){
 var c=gameCard("🂡 Пасьянс «Косынка»","Собери четыре масти от туза до короля. В столбцах чередуй цвета и раскладывай карты по убыванию.");
 var suits=["♠","♥","♣","♦"],red=function(x){return x.s===1||x.s===3;},face=function(x){return x.v===1?"A":x.v===11?"J":x.v===12?"Q":x.v===13?"K":String(x.v);};
 var info=E("div","chips");info.appendChild(E("span","chip gold","Ходы: "+S.moves));info.appendChild(E("span","chip","Очки: "+S.score));c.appendChild(info);
 var top=E("div");top.style.cssText="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px;margin:10px 0";
 function pile(label,card,fn,kind){var b=gameBtn(label+(card?"\n"+face(card)+suits[card.s]:"\n—"),fn,"btn btn-sm");b.style.cssText="min-width:0;min-height:76px;padding:4px 2px;white-space:pre-line;font-size:13px;background:"+(card?"#fff":"#23466d")+";color:"+(card&&red(card)?"#d32f45":card?"#17243a":"#fff")+";border:2px solid "+(kind==="selected"?"#ffd54f":"#8bb9e7");top.appendChild(b);}
 pile("Колода · "+S.stock.length,null,function(){if(S.stock.length){var x=S.stock.pop();x.up=true;S.waste.push(x);S.sel=null;}else if(S.waste.length){S.stock=S.waste.reverse().map(function(x){x.up=false;return x;});S.waste=[];S.sel=null;}else toast("Колода пуста");G.solitaire.draw(S);});
 pile("Сброс",S.waste[S.waste.length-1],function(){if(!S.waste.length)return;S.sel={from:"waste",idx:S.waste.length-1};G.solitaire.draw(S);});
 S.found.forEach(function(a,k){pile("Дом "+suits[k],a[a.length-1],function(){if(!S.sel){if(!a.length){toast("Сначала выбери карту");return;}S.sel={from:"found",suit:k,idx:a.length-1};G.solitaire.draw(S);return;}if(S.sel.from==="found"){toast("Из дома переноси карту обратно в столбец");return;}var card=S.sel.from==="waste"?S.waste[S.sel.idx]:S.cols[S.sel.col][S.sel.idx],prev=a[a.length-1];if(S.sel.from==="col"&&S.sel.idx!==S.cols[S.sel.col].length-1){toast("На фундамент можно перенести только одну верхнюю карту");return;}if(!card||card.s!==k||(!prev&&card.v!==1)||(prev&&card.v!==prev.v+1)){toast("Нужна следующая карта той же масти");return;}if(S.sel.from==="waste")S.waste.pop();else{S.cols[S.sel.col].pop();var reveal=S.cols[S.sel.col][S.cols[S.sel.col].length-1];if(reveal&&!reveal.up){reveal.up=true;S.score+=5;}}a.push(card);S.sel=null;S.moves++;S.score+=10;if(S.found.every(function(f){return f.length===13;})){S.won=true;FX.confetti(160);finishNew("solitaire","Пасьянс собран!");}G.solitaire.draw(S);});});
 c.appendChild(top);
 var board=E("div");board.style.cssText="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;align-items:start;margin:8px 0";
 function take(src){if(src.from==="waste")return[S.waste[S.sel.idx]];if(src.from==="found")return[S.found[src.suit][S.sel.idx]];return S.cols[S.sel.col].slice(S.sel.idx);}
 function removeSelected(){if(S.sel.from==="waste")S.waste.splice(S.sel.idx,1);else if(S.sel.from==="found")S.found[S.sel.suit].pop();else{S.cols[S.sel.col].splice(S.sel.idx);var rest=S.cols[S.sel.col],last=rest[rest.length-1];if(last&&!last.up){last.up=true;S.score+=5;}}}
 function tryMove(dest){if(!S.sel)return false;var moving=take(S.sel),first=moving[0],target=S.cols[dest],last=target[target.length-1];if(S.sel.from==="col"&&S.sel.col===dest){S.sel=null;return true;}if(!first||!first.up)return false;if(!target.length&&first.v!==13)return false;if(last&&(!last.up||last.v!==first.v+1||red(last)===red(first)))return false;removeSelected();Array.prototype.push.apply(target,moving);S.sel=null;S.moves++;S.score+=5;return true;}
 S.cols.forEach(function(col,ci){var stack=E("div");stack.style.cssText="min-width:0;min-height:230px;border:1px dashed #7da7d2;border-radius:8px;padding:3px;background:#102d4b22;display:flex;flex-direction:column;gap:4px";
 if(!col.length){var empty=gameBtn("K",function(){if(tryMove(ci))G.solitaire.draw(S);else toast("В пустой столбец можно положить только короля");},"btn btn-sm");empty.style.cssText="min-height:44px;padding:2px;font-size:12px";stack.appendChild(empty);}
 col.forEach(function(card,idx){var b=gameBtn(card.up?face(card)+suits[card.s]:"▣",function(){if(S.sel){if(tryMove(ci)){G.solitaire.draw(S);return;}}if(!card.up){if(idx===col.length-1){card.up=true;S.score+=5;S.moves++;G.solitaire.draw(S);}else toast("Открой верхнюю карту столбца");return;}S.sel={from:"col",col:ci,idx:idx};G.solitaire.draw(S);},"btn btn-sm");var selected=S.sel&&S.sel.from==="col"&&S.sel.col===ci&&idx>=S.sel.idx;b.dataset.solCol=String(ci);b.dataset.solIdx=String(idx);if(card.up){var suit=suits[card.s],ink=red(card)?"#d32f45":"#17243a";b.innerHTML='<span style="position:absolute;left:5px;top:3px;display:flex;flex-direction:column;align-items:center;font-size:clamp(10px,2.7vw,15px);line-height:1;font-weight:1000;color:'+ink+'">'+face(card)+'<span>'+suit+'</span></span><span aria-hidden="true" style="font-size:clamp(21px,6vw,32px);font-weight:900;color:'+ink+'">'+suit+'</span><span aria-hidden="true" style="position:absolute;right:5px;bottom:3px;display:flex;flex-direction:column;align-items:center;transform:rotate(180deg);font-size:clamp(10px,2.7vw,15px);line-height:1;font-weight:1000;color:'+ink+'">'+face(card)+'<span>'+suit+'</span></span>';b.style.position="relative";}else{b.innerHTML='<span aria-hidden="true" style="position:absolute;inset:4px;border:1px solid #d5e8ff;border-radius:4px;background:repeating-linear-gradient(45deg,#244e7a 0 4px,#396b9b 4px 7px);box-shadow:inset 0 0 0 2px #173a62;display:grid;place-items:center;color:#fff;font-size:20px">✦</span>';b.style.position="relative";}b.style.cssText="box-sizing:border-box;width:100%;min-width:0;min-height:clamp(48px,12vw,66px);padding:4px 1px;font-size:clamp(12px,3.2vw,17px);line-height:1.05;font-weight:1000;border-radius:8px;background:"+(card.up?"linear-gradient(145deg,#fff,#eaf1fa)":"linear-gradient(145deg,#4d82b5,#24486e)")+";color:"+(card.up?(red(card)?"#d32f45":"#17243a"):"#fff")+";border:2px solid "+(selected?"#ffd54f":"#9abce0")+";box-shadow:"+(selected?"0 0 0 2px #ffd54f88,0 4px 10px #0005":"0 2px 5px #0004")+";touch-action:manipulation;white-space:nowrap;";stack.appendChild(b);});
 board.appendChild(stack);});
 board.style.touchAction="pan-y";board.onpointerdown=function(e){var src=e.target.closest&&e.target.closest("[data-sol-col]");if(!src)return;var col=+src.dataset.solCol,idx=+src.dataset.solIdx,card=S.cols[col]&&S.cols[col][idx];if(!card||!card.up)return;S.__dragStart={col:col,idx:idx,x:e.clientX,y:e.clientY,time:Date.now()};};board.onpointerup=function(e){var start=S.__dragStart;if(!start)return;S.__dragStart=null;var dx=e.clientX-start.x,dy=e.clientY-start.y;if(Math.abs(dx)+Math.abs(dy)<18)return;var under=document.elementFromPoint(e.clientX,e.clientY),dest=under&&under.closest&&under.closest("[data-sol-col]");if(!dest)return;var targetCol=+dest.dataset.solCol;if(targetCol===start.col)return;S.sel={from:"col",col:start.col,idx:start.idx};if(tryMove(targetCol)){e.preventDefault();e.stopPropagation();G.solitaire.draw(S);}else{S.sel=null;toast("Эту последовательность нельзя сюда положить");}};
 c.appendChild(board);
 var actions=E("div","acts");actions.appendChild(gameBtn("↩ Снять выбор",function(){S.sel=null;G.solitaire.draw(S);}));actions.appendChild(gameBtn("🔄 Новая раздача",function(){Play.restart();}));c.appendChild(actions);
 c.appendChild(E("div","note","Нажми на любую открытую карту, чтобы выбрать её вместе с нижней последовательностью. Перенос разрешён на карту другого цвета на единицу старше; в пустой столбец — только король. Колода раздаёт по одной карте."));
 mount(c);if(window.UMRealismEngine&&window.UMRealismEngine.decorateSolitaire)window.UMRealismEngine.decorateSolitaire(c,board);
},
help:"Пасьянс Косынка: перемещай последовательности карт по убыванию с чередованием цветов, открывай закрытые карты и собирай четыре масти от туза до короля."
};
// Keep catalog progress/settings backward-compatible across standalone rebuilds.
function jigsawRead(key,fallback){try{return DB.get(key,fallback);}catch(e){return fallback;}}
function jigsawWrite(key,value){try{DB.set(key,value);return true;}catch(e){return false;}}
function jigsawSettings(){var x=jigsawRead("um.jigsaw.settings.v1",{});return{size:[3,4,5,6,8,10].indexOf(Number(x.size))>=0?Number(x.size):null,theme:x.theme||"nature",rotation:!!x.rotation,sound:x.sound!==false,hints:x.hints!==false,edgesOnly:!!x.edgesOnly};}
function jigsawProgress(){var p=jigsawRead("um.jigsaw.progress.v1",{});return p&&typeof p==="object"&&!Array.isArray(p)?p:{};}
function jigsawThemeProgress(theme){var p=jigsawProgress(),x=p[theme];if(!x||typeof x!=="object")x={unlocked:1,completed:{},order:[]};if(!x.completed||typeof x.completed!=="object")x.completed={};if(!Array.isArray(x.order))x.order=[];x.order=x.order.filter(function(id,i,a){return typeof id==="string"&&a.indexOf(id)===i;}).slice(0,100);x.unlocked=Math.max(1,Math.min(100,Number(x.unlocked)||1));return x;}
function jigsawStableCatalogItems(theme,items){var p=jigsawThemeProgress(theme),byId=Object.create(null),order=p.order.slice();(items||[]).forEach(function(item){if(item&&typeof item.id==="string")byId[item.id]=item;});(items||[]).forEach(function(item){if(item&&typeof item.id==="string"&&order.indexOf(item.id)<0&&order.length<100)order.push(item.id);});p.order=order;var all=jigsawProgress();all[theme]=p;jigsawWrite("um.jigsaw.progress.v1",all);return order.map(function(id){return byId[id]||null;});}
function jigsawCompleteCatalogItem(theme,itemId){var p=jigsawThemeProgress(theme),index=p.order.indexOf(itemId);if(index<0)return p;p.completed[itemId]=true;p.unlocked=Math.min(100,Math.max(p.unlocked,index+2));var all=jigsawProgress();all[theme]=p;jigsawWrite("um.jigsaw.progress.v1",all);return p;}
function jigsawShuffle(n){var a=Array.from({length:n*n},function(_,i){return i;});for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t;}if(a.every(function(v,i){return v===i;})){var t=a[0];a[0]=a[1];a[1]=t;}return a;}
function jigsawCreatePieces(n,order,rotation){var a=Array.isArray(order)&&order.length===n*n?order.slice():jigsawShuffle(n);return a.map(function(id,k){return{id:id,x:n*1.033333+.05+(k%n)*.6,y:Math.floor(k/n)*.6,group:id,placed:false,rotation:rotation?Math.floor(Math.random()*4)*90:0};});}
function jigsawCopyPieces(pieces){return(pieces||[]).map(function(p){return{id:p.id,x:p.x,y:p.y,group:p.group,placed:!!p.placed,rotation:Number(p.rotation)||0};});}
function jigsawRemember(S,snapshot){if(!Array.isArray(S.history))S.history=[];S.history.push(jigsawCopyPieces(snapshot||S.pieces));if(S.history.length>100)S.history.shift();S.redo=[];}
function jigsawGroupIds(S,id){var p=S.pieces.find(function(x){return x.id===id;});if(!p)return[];return S.pieces.filter(function(x){return x.group===p.group;}).map(function(x){return x.id;});}
function jigsawMoveGroup(S,id,dx,dy){var ids=jigsawGroupIds(S,id);ids.forEach(function(k){var p=S.pieces.find(function(x){return x.id===k;});p.x+=dx;p.y+=dy;p.placed=false;});return ids;}
function jigsawMergePlaced(S){var changed=true;while(changed){changed=false;for(var i=0;i<S.pieces.length;i++){var a=S.pieces[i];if(!a.placed)continue;for(var j=i+1;j<S.pieces.length;j++){var b=S.pieces[j];if(!b.placed||a.group===b.group)continue;var ax=a.id%S.n,ay=Math.floor(a.id/S.n),bx=b.id%S.n,by=Math.floor(b.id/S.n);if(Math.abs(ax-bx)+Math.abs(ay-by)===1){var old=b.group;S.pieces.forEach(function(p){if(p.group===old)p.group=a.group;});changed=true;}}}}}
function jigsawSnap(S,id,tolerance){var p=S.pieces.find(function(x){return x.id===id;});if(!p)return false;var tx=id%S.n,ty=Math.floor(id/S.n),dx=tx-p.x,dy=ty-p.y;if(Math.hypot(dx,dy)>(tolerance||.62))return false;var ids=jigsawGroupIds(S,id),members=S.pieces.filter(function(x){return ids.indexOf(x.id)>=0;});for(var i=0;i<members.length;i++){var m=members[i],mx=m.id%S.n,my=Math.floor(m.id/S.n);if(Math.hypot(m.x+dx-mx,m.y+dy-my)>(tolerance||.62)||m.rotation%360!==0)return false;}members.forEach(function(m){m.x=m.id%S.n;m.y=Math.floor(m.id/S.n);m.placed=true;});jigsawMergePlaced(S);return true;}
function jigsawHint(S,id){var p=S.pieces.find(function(x){return x.id===id;});if(!p)return false;jigsawRemember(S);var ids=jigsawGroupIds(S,id);S.pieces.filter(function(x){return ids.indexOf(x.id)>=0;}).forEach(function(m){m.x=m.id%S.n;m.y=Math.floor(m.id/S.n);m.rotation=0;m.placed=true;});jigsawMergePlaced(S);return true;}
function jigsawSolved(S){return!!(S.pieces&&S.pieces.length===S.n*S.n&&S.pieces.every(function(p){return p.placed&&p.rotation%360===0&&Math.abs(p.x-p.id%S.n)<.001&&Math.abs(p.y-Math.floor(p.id/S.n))<.001;}));}
function jigsawCatalogStatus(progress,result,total,missingIndex){var p=progress||{unlocked:1,completed:{}},r=result||{uniqueCount:0,complete:false};return "Категория: "+p.unlocked+" открыто · "+Object.keys(p.completed||{}).length+" пройдено · найдено "+(Number(r.uniqueCount)||0)+" из 100. Уникальных картинок в коллекции: "+(Number(total)||0)+" из 1 000. "+(r.complete?"Коллекция категории заполнена.":"Нужны дополнительные результаты для достижения 100; доступно "+(Number(r.uniqueCount)||0)+".")+(missingIndex>=0?" Следующая картинка в очереди временно недоступна. Её место сохранено, уровни не пропускаются; попробуй загрузить категорию позже.":"");}
window.UMJigsawRules={createPieces:jigsawCreatePieces,copyPieces:jigsawCopyPieces,groupIds:jigsawGroupIds,moveGroup:jigsawMoveGroup,snap:jigsawSnap,hint:jigsawHint,remember:jigsawRemember,mergePlaced:jigsawMergePlaced,isSolved:jigsawSolved,themeProgress:jigsawThemeProgress,stableCatalogItems:jigsawStableCatalogItems,completeCatalogItem:jigsawCompleteCatalogItem,catalogStatus:jigsawCatalogStatus};
G.jigsaw={
gen:function(ctx){var set=jigsawSettings(),n=set.size||((ctx.level||1)<20?3:(ctx.level||1)<100?4:5),a=jigsawShuffle(n);return{scene:(Math.max(1,ctx.level||1)-1)%5,n:n,a:a,pieces:null,moves:0,sel:-1,drag:null,preview:false,image:null,imageIndex:-1,catalogTheme:set.theme,catalogPage:1,rotation:set.rotation,sound:set.sound,hints:set.hints,edgesOnly:set.edgesOnly,history:[],redo:[],hintsUsed:0,completed:false};},
draw:function(S){
 var catalog=window.UMJigsawCatalog,settings=jigsawSettings(),c=gameCard("🧩 Собери картинку","Перетаскивай детали на поле. Правильно соединённые соседние фрагменты объединяются и двигаются вместе.");
 if(window.UMAssets&&window.UMAssets.cacheGeneratedArt&&!S._artCacheStarted){S._artCacheStarted=true;window.UMAssets.cacheGeneratedArt("puzzles");}
 c.setAttribute("data-game-root","jigsaw");
 if(!S.pieces||S.pieces.length!==S.n*S.n)S.pieces=jigsawCreatePieces(S.n,S.a,S.rotation);
 var uri="",imageReady=false;
 var workspace=E("div"),board=E("div"),tray=E("div"),pieceLayer=E("div"),cell=1,boardPx=1,moveLabel=E("span","chip","Перемещений: "+S.moves),groupLabel=E("span","chip","Групп: "+new Set(S.pieces.map(function(p){return p.group;})).size);
 workspace.setAttribute("data-jigsaw-workspace","true");workspace.style.cssText="position:relative;width:min(100%,460px);aspect-ratio:5/3;margin:14px auto 10px;touch-action:pan-y;user-select:none";
 board.setAttribute("data-jigsaw-board","true");board.style.cssText="position:absolute;left:0;top:0;width:60%;height:100%;aspect-ratio:1;border:2px solid #22d3ee;border-radius:12px;overflow:hidden;background:linear-gradient(145deg,#10182e,#172344);box-shadow:0 8px 22px #0008";
 var ghost=E("img");ghost.alt="";ghost.setAttribute("aria-hidden","true");ghost.style.cssText="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:"+(S.preview?".55":".18")+";pointer-events:none";var emptyState=E("div","note","Иллюстрация ещё не загружена");emptyState.setAttribute("data-jigsaw-empty-state","true");emptyState.setAttribute("role","status");emptyState.setAttribute("aria-live","polite");emptyState.style.cssText="position:absolute;inset:0;z-index:3;display:flex;align-items:center;justify-content:center;padding:14px;text-align:center;color:#93a1c9;font-weight:800;line-height:1.35;pointer-events:none";var catalogStatus=null;
 function setPuzzleImage(item){
  S.image=item||null;imageReady=false;emptyState.style.display="flex";
  if(!item){uri="";ghost.removeAttribute("src");emptyState.textContent="Иллюстрация ещё не загружена. Уровень пока недоступен.";showCredits(null);paintPieces();return;}
  uri=item.imageUrl;
  var probe=new Image();
  probe.onload=function(){if(S.image!==item)return;imageReady=true;ghost.src=uri;emptyState.style.display="none";paintPieces();};
  probe.onerror=function(){if(S.image!==item)return;S.image=null;S.imageIndex=-1;uri="";ghost.removeAttribute("src");emptyState.style.display="flex";emptyState.textContent="Иллюстрация ещё не загружена. Уровень пока недоступен.";showCredits(null);if(catalogStatus)catalogStatus.textContent="Иллюстрация ещё не загружена в игровой сервер. Этот уровень пока недоступен.";paintPieces();};
  probe.src=uri;
 }
board.appendChild(ghost);
 var boardGrid=E("div");boardGrid.style.cssText="position:absolute;inset:0;background-image:linear-gradient(#22d3ee33 1px,transparent 1px),linear-gradient(90deg,#22d3ee33 1px,transparent 1px);background-size:"+100/S.n+"% "+100/S.n+"%;pointer-events:none";board.appendChild(boardGrid);board.appendChild(emptyState);
 tray.setAttribute("data-jigsaw-tray","true");tray.style.cssText="position:absolute;left:62%;top:0;width:38%;height:100%;border:1px dashed #53658e;border-radius:12px;background:radial-gradient(#26345e 1px,transparent 1px),linear-gradient(145deg,#10182e,#0a1021);background-size:12px 12px,auto";
 pieceLayer.style.cssText="position:absolute;inset:0;pointer-events:none;overflow:visible";
 workspace.appendChild(board);workspace.appendChild(tray);workspace.appendChild(pieceLayer);
 function edgeH(r,col){if(r===0||r===S.n)return 0;return((r*37+col*19+S.n)%2)?1:-1;}
 function edgeV(r,col){if(col===0||col===S.n)return 0;return((r*23+col*41+S.n)%2)?1:-1;}
 function segment(x1,y1,x2,y2,sign,nx,ny){if(!sign)return"L "+x2+" "+y2;var dx=x2-x1,dy=y2-y1;function p(t){return{x:x1+dx*t,y:y1+dy*t};}var a=p(.35),b=p(.42),m=p(.5),d=p(.58),e=p(.65),depth=sign*18;return"L "+a.x+" "+a.y+" C "+(a.x+nx*3)+" "+(a.y+ny*3)+" "+(b.x+nx*depth)+" "+(b.y+ny*depth)+" "+(m.x+nx*depth)+" "+(m.y+ny*depth)+" C "+(d.x+nx*depth)+" "+(d.y+ny*depth)+" "+(e.x+nx*3)+" "+(e.y+ny*3)+" "+e.x+" "+e.y+" L "+x2+" "+y2;}
 function piecePath(r,col){var d="M 0 0";d+=segment(0,0,100,0,edgeH(r,col),0,-1);d+=segment(100,0,100,100,edgeV(r,col+1),1,0);d+=segment(100,100,0,100,-edgeH(r+1,col),0,1);d+=segment(0,100,0,0,-edgeV(r,col),-1,0);return d+" Z";}
 function metrics(){var rect=workspace.getBoundingClientRect();boardPx=rect.width*.6;cell=boardPx/S.n;}
 function applyPositions(){metrics();S.pieces.forEach(function(p){var el=pieceLayer.querySelector('[data-piece-id="'+p.id+'"]');if(el){el.style.left=(p.x*cell)+"px";el.style.top=(p.y*cell)+"px";el.style.width=(cell*(p.placed?1:.6))+"px";el.style.height=(cell*(p.placed?1:.6))+"px";el.style.transform="rotate("+p.rotation+"deg)";el.style.zIndex=String(S.sel===p.id?80:10+p.id);el.style.borderColor=p.placed?"#3ddc97":(S.sel===p.id?"#22d3ee":"#c7d7f4");var edge=Math.floor(p.id/S.n)===0||Math.floor(p.id/S.n)===S.n-1||p.id%S.n===0||p.id%S.n===S.n-1;el.style.opacity=S.edgesOnly&&!edge?".12":"1";el.style.pointerEvents=S.edgesOnly&&!edge?"none":"auto";}});groupLabel.textContent="Групп: "+new Set(S.pieces.map(function(p){return p.group;})).size;}
 function solved(){return jigsawSolved(S);}
 function finishIfSolved(){if(!imageReady||!S.image)return;if(solved()&&!S.completed){S.completed=true;var item=S.image,theme=S.catalogTheme||"nature";if(item){jigsawCompleteCatalogItem(theme,item.id);loadCatalog();}if(S.sound)try{Snd.ok();}catch(e){}FX.confetti(150);finishNew("jigsaw","Картинка собрана за "+S.moves+" перемещений! Следующая картинка в категории открыта.");}}
 function paintPieces(){
  pieceLayer.innerHTML="";
  S.pieces.forEach(function(p){var sx=p.id%S.n,sy=Math.floor(p.id/S.n),d=piecePath(sy,sx),clip="jig-"+S.n+"-"+S.index+"-"+p.id;
   var b=E("button");b.type="button";b.disabled=!imageReady;b.setAttribute("data-piece-id",String(p.id));b.setAttribute("data-piece-group",String(p.group));b.setAttribute("aria-label","Фрагмент "+(p.id+1)+(p.placed?", установлен":""));b.style.cssText="position:absolute;left:0;top:0;width:"+100/S.n+"%;height:"+100/S.n+"%;min-width:0;min-height:0;padding:0;border:2px solid "+(p.placed?"#3ddc97":"#c7d7f4")+";border-radius:3px;background:transparent;overflow:visible;pointer-events:auto;touch-action:none;cursor:grab;filter:drop-shadow(0 3px 4px #03050c99)";
   var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 140 140" style="position:absolute;left:-20%;top:-20%;width:140%;height:140%;overflow:visible;pointer-events:none"><defs><clipPath id="'+clip+'"><path d="'+d+'"/></clipPath></defs>'+(imageReady?'<image href="'+uri+'" x="'+(-sx*100)+'" y="'+(-sy*100)+'" width="'+(S.n*100)+'" height="'+(S.n*100)+'" preserveAspectRatio="none" clip-path="url(#'+clip+')"/>':'')+'<path d="'+d+'" fill="none" stroke="'+(p.placed?"#3ddc97":"#eaf0ff")+'" stroke-width="2.5" stroke-linejoin="round"/></svg>';
   b.innerHTML=svg;
   b.addEventListener("pointerdown",function(ev){if(S.drag)return;metrics();S.sel=p.id;S.drag={id:p.id,pointerId:ev.pointerId,lastX:ev.clientX,lastY:ev.clientY,moved:false,before:jigsawCopyPieces(S.pieces)};try{b.setPointerCapture(ev.pointerId);}catch(e){}ev.preventDefault();applyPositions();});
   b.addEventListener("pointermove",function(ev){if(!S.drag||S.drag.id!==p.id||S.drag.pointerId!==ev.pointerId)return;var dx=(ev.clientX-S.drag.lastX)/cell,dy=(ev.clientY-S.drag.lastY)/cell;if(Math.abs(dx)+Math.abs(dy)>.002){S.drag.moved=true;jigsawMoveGroup(S,p.id,dx,dy);S.drag.lastX=ev.clientX;S.drag.lastY=ev.clientY;applyPositions();}});
   function endDrag(ev){if(!S.drag||S.drag.id!==p.id||S.drag.pointerId!==ev.pointerId)return;var drag=S.drag,moved=drag.moved;S.drag=null;if(moved){jigsawRemember(S,drag.before);S.moves++;jigsawSnap(S,p.id,.72);moveLabel.textContent="Перемещений: "+S.moves;paintPieces();applyPositions();finishIfSolved();}else{S.sel=p.id;applyPositions();}}
   b.addEventListener("pointerup",endDrag);b.addEventListener("pointercancel",endDrag);
   b.addEventListener("click",function(){if(!S.drag)S.sel=p.id;applyPositions();});
   pieceLayer.appendChild(b);
  });
  applyPositions();
 }
 function rebuild(){metrics();paintPieces();}
 c.appendChild(workspace);rebuild();
 var info=E("div","chips");info.appendChild(E("span","chip gold","Деталей: "+S.n*S.n));info.appendChild(moveLabel);info.appendChild(groupLabel);c.appendChild(info);
 var settingsBox=E("div"),settingsTitle=E("div","note","НАСТРОЙКИ ПАЗЛА · сложность, поворот, подсказки и звук");settingsBox.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0;padding:10px;border:1px solid #26345e;border-radius:14px;background:#0a1021";settingsBox.appendChild(settingsTitle);
 var sizeSelect=E("select");sizeSelect.style.cssText="grid-column:span 2;min-height:42px;padding:8px;border:1px solid #34466e;border-radius:9px;background:#10182e;color:#eaf0ff;font:inherit";[3,4,5,6,8,10].forEach(function(n){var o=E("option");o.value=String(n);o.textContent=n+" × "+n+" · "+n*n+" деталей";sizeSelect.appendChild(o);});sizeSelect.value=String(S.n);sizeSelect.onchange=function(){S.n=Number(sizeSelect.value);S.a=jigsawShuffle(S.n);S.pieces=jigsawCreatePieces(S.n,S.a,S.rotation);S.moves=0;S.completed=false;S.history=[];S.redo=[];jigsawWrite("um.jigsaw.settings.v1",{size:S.n,theme:S.catalogTheme,rotation:S.rotation,sound:S.sound,hints:S.hints,edgesOnly:S.edgesOnly});boardGrid.style.backgroundSize=(100/S.n)+"% "+(100/S.n)+"%";info.children[0].textContent="Деталей: "+S.n*S.n;moveLabel.textContent="Перемещений: 0";paintPieces();};
 var rotationBtn=gameBtn(S.rotation?"↻ Поворот включён":"↻ Поворот выключен",function(){S.rotation=!S.rotation;rotationBtn.textContent=S.rotation?"↻ Поворот включён":"↻ Поворот выключен";jigsawWrite("um.jigsaw.settings.v1",{size:S.n,theme:S.catalogTheme,rotation:S.rotation,sound:S.sound,hints:S.hints,edgesOnly:S.edgesOnly});S.pieces=jigsawCreatePieces(S.n,S.a,S.rotation);S.moves=0;S.history=[];S.redo=[];moveLabel.textContent="Перемещений: 0";paintPieces();});
 var soundBtn=gameBtn(S.sound?"🔊 Звук включён":"🔇 Звук выключен",function(){S.sound=!S.sound;jigsawWrite("um.jigsaw.settings.v1",{size:S.n,theme:S.catalogTheme,rotation:S.rotation,sound:S.sound,hints:S.hints,edgesOnly:S.edgesOnly});soundBtn.textContent=S.sound?"🔊 Звук включён":"🔇 Звук выключен";});
 var hintsBtn=gameBtn(S.hints?"💡 Подсказки включены":"💡 Подсказки выключены",function(){S.hints=!S.hints;jigsawWrite("um.jigsaw.settings.v1",{size:S.n,theme:S.catalogTheme,rotation:S.rotation,sound:S.sound,hints:S.hints,edgesOnly:S.edgesOnly});hintsBtn.textContent=S.hints?"💡 Подсказки включены":"💡 Подсказки выключены";});
 var edgeBtn=gameBtn(S.edgesOnly?"🧩 Показать все":"🧩 Только края",function(){S.edgesOnly=!S.edgesOnly;jigsawWrite("um.jigsaw.settings.v1",{size:S.n,theme:S.catalogTheme,rotation:S.rotation,sound:S.sound,hints:S.hints,edgesOnly:S.edgesOnly});edgeBtn.textContent=S.edgesOnly?"🧩 Показать все":"🧩 Только края";applyPositions();});
 settingsBox.appendChild(sizeSelect);settingsBox.appendChild(rotationBtn);settingsBox.appendChild(soundBtn);settingsBox.appendChild(hintsBtn);settingsBox.appendChild(edgeBtn);c.appendChild(settingsBox);
 var actions=E("div","acts");actions.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px";
 actions.appendChild(gameBtn("↻ Повернуть выбранную",function(){if(!S.rotation||S.sel<0)return;var p=S.pieces.find(function(x){return x.id===S.sel;});if(p&&!p.placed){jigsawRemember(S);p.rotation=(p.rotation+90)%360;applyPositions();}}));
 actions.appendChild(gameBtn("↶ Отменить",function(){if(!S.history||!S.history.length)return;S.redo.push(jigsawCopyPieces(S.pieces));S.pieces=S.history.pop();S.moves++;moveLabel.textContent="Перемещений: "+S.moves;paintPieces();}));
 actions.appendChild(gameBtn("↷ Повторить",function(){if(!S.redo||!S.redo.length)return;S.history.push(jigsawCopyPieces(S.pieces));S.pieces=S.redo.pop();S.moves++;moveLabel.textContent="Перемещений: "+S.moves;paintPieces();finishIfSolved();}));
 actions.appendChild(gameBtn("💡 Поставить подсказкой",function(){if(!S.hints||S.sel<0){toast("Выбери фрагмент для подсказки");return;}if(jigsawHint(S,S.sel)){S.hintsUsed++;S.moves++;moveLabel.textContent="Перемещений: "+S.moves;paintPieces();finishIfSolved();}}));
 actions.appendChild(gameBtn(S.preview?"🙈 Скрыть образец":"👁️ Образец",function(){S.preview=!S.preview;ghost.style.opacity=S.preview?".55":".18";}));
 actions.appendChild(gameBtn("🔀 Перемешать",function(){S.a=jigsawShuffle(S.n);S.pieces=jigsawCreatePieces(S.n,S.a,S.rotation);S.moves=0;S.completed=false;S.history=[];S.redo=[];moveLabel.textContent="Перемещений: 0";paintPieces();}));
 actions.appendChild(gameBtn("↩ Сбросить уровень",function(){S.pieces=jigsawCreatePieces(S.n,S.a,S.rotation);S.moves=0;S.completed=false;S.history=[];S.redo=[];moveLabel.textContent="Перемещений: 0";paintPieces();}));
 actions.appendChild(gameBtn("🔄 Новая партия",function(){Play.restart();}));
 Array.from(actions.children).forEach(function(x){x.style.minWidth="0";x.style.whiteSpace="normal";});c.appendChild(actions);
 var catalogBox=E("div"),catalogHead=E("div"),themeSelect=E("select"),catalogStatus=E("div","note","Коллекция содержит 1 000 оригинальных иллюстраций: 100 изображений в каждой из 10 категорий. Все изображения создаются локально и доступны без внешней загрузки.");var gallery=E("div");
 catalogBox.style.cssText="margin:14px 0;padding:12px;border:1px solid #26345e;border-radius:16px;background:linear-gradient(145deg,#10182e,#0a1021)";catalogHead.style.cssText="display:flex;gap:8px;align-items:center;flex-wrap:wrap";
 themeSelect.style.cssText="flex:1 1 160px;min-width:0;min-height:44px;padding:8px;border:1px solid #34466e;border-radius:10px;background:#10182e;color:#eaf0ff;font:inherit";
 if(catalog&&catalog.themes)catalog.themes.forEach(function(t){var o=E("option"),pr=jigsawThemeProgress(t.id);o.value=t.id;o.textContent=t.icon+" "+t.name+" · "+pr.unlocked+"/100";themeSelect.appendChild(o);});
 themeSelect.value=S.catalogTheme||"nature";themeSelect.onchange=function(){S.catalogTheme=themeSelect.value;S.image=null;S.imageIndex=-1;setPuzzleImage(null);jigsawWrite("um.jigsaw.settings.v1",{size:S.n,theme:S.catalogTheme,rotation:S.rotation,sound:S.sound,hints:S.hints,edgesOnly:S.edgesOnly});loadCatalog();};
 var allImagesBtn=gameBtn("✨ Проверить 1 000",function(){if(!catalog||typeof catalog.collectAll!=="function")return;allImagesBtn.disabled=true;catalogStatus.textContent="Загружаю 10 категорий последовательно…";catalog.collectAll(function(progress){catalogStatus.textContent="Категория "+progress.index+"/10 · "+progress.theme+" · "+progress.count+"/100 · всего "+progress.loaded+"/1 000";}).then(function(result){allImagesBtn.disabled=false;catalogStatus.textContent="Готово: "+result.uniqueCount+" уникальных иллюстраций. "+(result.complete?"Все 10 категорий заполнены.":"В некоторых категориях не хватает изображений.");loadCatalog();}).catch(function(error){allImagesBtn.disabled=false;catalogStatus.textContent=error.message+" Можно продолжить загрузку выбранной категории отдельно.";});});
 catalogHead.appendChild(themeSelect);catalogHead.appendChild(allImagesBtn);catalogBox.appendChild(catalogHead);catalogStatus.setAttribute("role","status");catalogStatus.setAttribute("aria-live","polite");catalogStatus.style.margin="8px 0";catalogBox.appendChild(catalogStatus);
 var credits=E("div");credits.style.cssText="display:flex;gap:12px;flex-wrap:wrap;margin:6px 0 10px;font-size:11px";catalogBox.appendChild(credits);
 function showCredits(item){credits.innerHTML="";if(!item)return;var author=E("span");author.textContent="Автор: "+(item.creator||"не указан");credits.appendChild(author);if(item.creatorUrl){var profile=E("a");profile.href=item.creatorUrl;profile.target="_blank";profile.rel="noopener noreferrer";profile.textContent="Профиль автора";profile.style.cssText="color:#22d3ee;text-decoration:underline";credits.appendChild(profile);} [{label:"Источник",url:item.sourceUrl},{label:"Лицензия "+item.license,url:item.licenseUrl}].forEach(function(link){if(!link.url)return;var a=E("a");a.href=link.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=link.label;a.style.cssText="color:#22d3ee;text-decoration:underline";credits.appendChild(a);});}
 gallery.style.cssText="display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px";catalogBox.appendChild(gallery);c.appendChild(catalogBox);
 function activatePuzzleWorkspace(item){
  if(!item)return;
  c.setAttribute("data-jigsaw-fullscreen","true");
  c.style.cssText="position:fixed!important;inset:0!important;z-index:10020!important;width:100vw!important;height:100dvh!important;max-width:none!important;margin:0!important;padding:calc(env(safe-area-inset-top) + 8px) 8px calc(env(safe-area-inset-bottom) + 8px)!important;box-sizing:border-box!important;overflow:hidden!important;border:0!important;border-radius:0!important;display:flex!important;flex-direction:column!important;background:radial-gradient(ellipse at 50% 0%,#284b6a,#10243a 70%,#071523)!important;";
  workspace.style.cssText="position:relative;flex:1 1 auto;min-height:0;width:100%;max-width:none;aspect-ratio:auto;margin:6px auto;touch-action:none;user-select:none;overflow:hidden";
  board.style.cssText="position:absolute;left:0;top:0;width:min(78vw,calc(100dvh - 150px));height:min(78vw,calc(100dvh - 150px));max-width:100%;max-height:100%;aspect-ratio:1;border:2px solid #d6a84d;border-radius:10px;overflow:hidden;background:linear-gradient(145deg,#fff3d4,#d8c29a);box-shadow:0 8px 22px #0008";
  tray.style.cssText="position:absolute;left:calc(min(78vw,100dvh - 150px) + 10px);right:0;top:0;bottom:0;width:auto;height:auto;min-width:0;border:1px solid #d6a84d;border-radius:12px;background:radial-gradient(#d5b77c 1px,transparent 1px),linear-gradient(145deg,#6b4828,#3c281c);background-size:12px 12px,auto;overflow:auto";
  pieceLayer.style.cssText="position:absolute;inset:0;pointer-events:none;overflow:visible";
  settingsBox.style.display="none";actions.style.display="none";catalogBox.style.display="none";
  var bar=E("div");bar.setAttribute("data-jigsaw-topbar","true");bar.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:8px;flex:0 0 auto;min-height:42px;color:#fff;font-weight:800";
  var back=gameBtn("← Альбом",function(){S.image=null;S.imageIndex=-1;S.completed=false;c.removeAttribute("data-jigsaw-fullscreen");draw(S);});
  back.style.cssText="min-height:40px;padding:7px 12px;background:linear-gradient(145deg,#9d342a,#5c1715);border:2px solid #e8bd62;color:#fff;border-radius:10px";
  var heading=E("span");heading.textContent=item.title+" · "+S.n*S.n+" деталей";heading.style.cssText="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
  bar.appendChild(back);bar.appendChild(heading);c.insertBefore(bar,c.firstChild);
  var compact=E("div","chips");compact.setAttribute("data-jigsaw-compact-status","true");compact.style.cssText="flex:0 0 auto;margin:2px 0;color:#fff";
  compact.appendChild(moveLabel);compact.appendChild(groupLabel);c.insertBefore(compact,workspace);
  info.style.display="none";
  rebuild();
 }
 function loadCatalog(){
  if(!catalog||typeof catalog.collectTheme!=="function"){catalogStatus.textContent="Каталог иллюстраций недоступен. Проверь подключение к игровому серверу; без реального изображения сборка не запускается.";return;}
  catalogStatus.textContent="Подготавливаю локальную коллекцию из 1 000 оригинальных иллюстраций…";gallery.innerHTML="";
  catalog.collectTheme(S.catalogTheme||"nature").then(function(result){
   if(Play.state!==S||(Play.stateType||Play.type)!=="jigsaw")return;
   var missingSequenceIndex=-1,activeTheme=S.catalogTheme||"nature",progress=jigsawThemeProgress(activeTheme),items=jigsawStableCatalogItems(activeTheme,result.items||[]);
   if(S.image&&S.imageIndex<0)S.imageIndex=progress.order.indexOf(S.image.id);
   var next=-1,missing=-1;for(var ni=0;ni<progress.unlocked;ni++){var candidate=items[ni];if(!candidate){missing=ni;break;}if(!progress.completed[candidate.id]){next=ni;break;}}if(missing>=0)missingSequenceIndex=missing;
   if(!S.image&&next>=0){S.imageIndex=next;S.pieces=jigsawCreatePieces(S.n,S.a,S.rotation);setPuzzleImage(items[next]);paintPieces();}
   showCredits(S.image);
   items.forEach(function(item,slotIndex){if(!item)return;var index=progress.order.indexOf(item.id),unlocked=index>=0&&index<progress.unlocked,card=E("button"),thumb=E("img"),caption=E("span"),credit=E("span");
    card.type="button";card.disabled=!unlocked;card.setAttribute("data-jigsaw-image-index",String(index));card.style.cssText="min-width:0;display:flex;flex-direction:column;gap:5px;padding:6px;border:1px solid "+(S.image&&S.image.id===item.id?"#22d3ee":"#26345e")+";border-radius:10px;background:#0a1021;color:#eaf0ff;text-align:left;overflow:hidden;opacity:"+(unlocked?1:.58);
    thumb.src=item.thumbnailUrl;thumb.alt=item.title;thumb.loading="lazy";thumb.onerror=function(){thumb.style.visibility="hidden";};thumb.style.cssText="width:100%;height:76px;object-fit:cover;border-radius:6px;background:#16203c";
    caption.textContent=(unlocked?"":"🔒 ")+item.title;caption.style.cssText="font-size:11px;font-weight:700;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden";
    credit.textContent=item.creator+" · "+item.license;credit.style.cssText="font-size:10px;color:#93a1c9;overflow-wrap:anywhere";
    card.appendChild(thumb);card.appendChild(caption);card.appendChild(credit);
    card.addEventListener("click",function(){if(!unlocked)return;S.imageIndex=index;S.a=jigsawShuffle(S.n);S.pieces=jigsawCreatePieces(S.n,S.a,S.rotation);S.moves=0;S.completed=false;S.history=[];S.redo=[];setPuzzleImage(item);showCredits(item);moveLabel.textContent="Перемещений: 0";paintPieces();activatePuzzleWorkspace(item);Array.from(gallery.children).forEach(function(x){x.style.borderColor="#26345e";});card.style.borderColor="#22d3ee";catalogStatus.textContent="Выбрано: "+item.title+" · "+item.creator+" · "+item.license+" · "+item.width+"×"+item.height;});
    gallery.appendChild(card);
   });
   progress=jigsawThemeProgress(activeTheme);var total=typeof catalog.getUniqueCount==="function"?catalog.getUniqueCount():catalog.getCount(),open=Math.min(progress.unlocked,items.length);
   catalogStatus.textContent=jigsawCatalogStatus(progress,result,total,missingSequenceIndex);
  }).catch(function(error){if(Play.state!==S||(Play.stateType||Play.type)!=="jigsaw")return;catalogStatus.textContent=error.message+" Иллюстрации ещё не собраны в игровой пакет. Сборка уровней пока отключена.";});
 }
 loadCatalog();
 mount(c);
 if(S._jigsawResize&&window.removeEventListener)window.removeEventListener("resize",S._jigsawResize);
 S._jigsawResize=function(){if(Play.state===S&&(Play.stateType||Play.type)==="jigsaw")rebuild();};
 if(window.addEventListener)window.addEventListener("resize",S._jigsawResize);
 (window.requestAnimationFrame||function(fn){return setTimeout(fn,16);})(function(){if(Play.state===S&&(Play.stateType||Play.type)==="jigsaw")rebuild();});
},
stop:function(S){if(S&&S._jigsawResize&&window.removeEventListener)window.removeEventListener("resize",S._jigsawResize);if(S)S._jigsawResize=null;},
help:"Пазлы: выбери одну из 10 тематик. В каждой категории открыта первая картинка; следующая открывается после сборки текущей. Перетаскивай детали на поле, соединяй соседние фрагменты в группы и перемещай их вместе. Настраивай сложность, поворот, подсказки и звук."
};
/* Аркада «Шарики» */
G.bubbles={
gen:function(){
 var rows=[];for(var r=0;r<8;r++){rows[r]=[];for(var c=0;c<9;c++)rows[r][c]=r<5?Math.floor(Math.random()*4):null;}
 return{rows:rows,ball:Math.floor(Math.random()*4),next:Math.floor(Math.random()*4),score:0,shots:0,missStreak:0,over:false,won:false,aimAngle:-90,ceilingDrops:0};
},
draw:function(S){
 var c=gameCard("🫧 Шарики","Наводи прицел на поле и отпускай, чтобы выстрелить. Соединяй от трёх пузырьков одного цвета; непривязанные группы падают.");
 var colors=["#24d26b","#f44355","#ffc928","#31a7ff"],labels=["зелёный","красный","жёлтый","синий"],emoji=["🟢","🔴","🟡","🔵"];
 var info=E("div","chips");info.appendChild(E("span","chip gold","Очки: "+S.score));info.appendChild(E("span","chip","Выстрелы: "+S.shots));info.appendChild(E("span","chip","До опускания: "+(5-S.missStreak)));info.appendChild(E("span","chip","Следующий: "+labels[S.next]+" "+emoji[S.next]));c.appendChild(info);
 var board=E("div");if(!S.ui)S.ui={};S.ui.root=c;S.ui.board=board;board.setAttribute("data-bubble-board","true");board.setAttribute("role","application");board.setAttribute("aria-label","Поле пузырькового шутера: перемещай указатель для прицеливания, отпусти для выстрела");
 board.style.cssText="position:relative;isolation:isolate;touch-action:none;user-select:none;box-sizing:border-box;width:min(100%,360px);aspect-ratio:1;height:auto;max-height:360px;margin:14px auto 8px;padding:0;border:1px solid #5d8bb8;border-radius:20px;background:radial-gradient(ellipse at 50% 0%,#244c75 0%,#102b49 58%,#081a30 100%);box-shadow:inset 0 0 24px #020b18,0 8px 22px #0005;overflow:hidden";
 function neighbors(r,col){var odd=r%2?1:0;return[[r,col-1],[r,col+1],[r-1,col-1+odd],[r-1,col+odd],[r+1,col-1+odd],[r+1,col+odd]];}
 function groupAt(r,col,color){var stack=[[r,col]],seen={},out=[];while(stack.length){var p=stack.pop(),key=p[0]+":"+p[1];if(seen[key])continue;seen[key]=1;if(p[0]<0||p[0]>=8||p[1]<0||p[1]>=9||S.rows[p[0]][p[1]]!==color)continue;out.push(p);neighbors(p[0],p[1]).forEach(function(n){stack.push(n);});}return out;}
 function cell(r,col){return{x:72+col*100+(r%2?50:0),y:63+r*87};}
 function validSlot(r,col){if(r<0||r>=8||col<0||col>=9||S.rows[r][col]!=null)return false;if(r===0)return true;return neighbors(r,col).some(function(n){return n[0]>=0&&n[0]<8&&n[1]>=0&&n[1]<9&&S.rows[n[0]][n[1]]!=null;});}
 function nearestSlot(x,y){var best=null,bestD=Infinity;for(var r=0;r<8;r++)for(var col=0;col<9;col++)if(validSlot(r,col)){var p=cell(r,col),d=(p.x-x)*(p.x-x)+(p.y-y)*(p.y-y);if(d<bestD){bestD=d;best={r:r,c:col};}}if(!best){for(var rr=0;rr<8;rr++)for(var cc=0;cc<9;cc++)if(S.rows[rr][cc]==null){var q=cell(rr,cc),dd=(q.x-x)*(q.x-x)+(q.y-y)*(q.y-y);if(dd<bestD){bestD=dd;best={r:rr,c:cc};}}}return best;}
 function trace(angle){
  var rad=angle*Math.PI/180,dx=Math.cos(rad),dy=Math.sin(rad),x=500,y=920,path=[{x:x,y:y}],slot=null;
  for(var step=0;step<500;step++){
   x+=dx*4;y+=dy*4;
   if(x<46){x=46;dx=Math.abs(dx);}else if(x>954){x=954;dx=-Math.abs(dx);}
   if(step%4===0)path.push({x:x,y:y});
   if(y<45){slot=nearestSlot(x,45);break;}
   var hit=false;
   for(var r=0;r<8&&!hit;r++)for(var col=0;col<9;col++)if(S.rows[r][col]!=null){var p=cell(r,col),dist=(p.x-x)*(p.x-x)+(p.y-y)*(p.y-y);if(dist<94*94){slot=nearestSlot(x,y);hit=true;break;}}
   if(hit)break;
  }
  if(!slot)slot=nearestSlot(x,y);
  if(slot){var target=cell(slot.r,slot.c);path.push({x:target.x,y:target.y});}
  return{slot:slot,path:path};
 }
 function dropFloating(){var keep={},stack=[],fallen=[];for(var x=0;x<9;x++)if(S.rows[0][x]!=null)stack.push([0,x]);while(stack.length){var p=stack.pop(),key=p[0]+":"+p[1];if(keep[key])continue;keep[key]=1;neighbors(p[0],p[1]).forEach(function(n){if(n[0]>=0&&n[0]<8&&n[1]>=0&&n[1]<9&&S.rows[n[0]][n[1]]!=null)stack.push(n);});}var dropped=0;for(var y=0;y<8;y++)for(var xx=0;xx<9;xx++)if(S.rows[y][xx]!=null&&!keep[y+":"+xx]){fallen.push({r:y,c:xx,color:S.rows[y][xx]});S.rows[y][xx]=null;dropped++;}S._bubbleDropped=fallen;S.score+=dropped*5;return dropped;}
 function countLeft(){var n=0,low=-1;for(var r=0;r<8;r++)for(var x=0;x<9;x++)if(S.rows[r][x]!=null){n++;low=Math.max(low,r);}return{n:n,low:low};}
 function applyShot(slot,impact){
  if(S._bubbleEffectsTimer){clearTimeout(S._bubbleEffectsTimer);S._bubbleEffectsTimer=0;}
  S._bubbleImpact=impact||cell(slot.r,slot.c);S._bubbleDropped=[];
  S.rows[slot.r][slot.c]=S.ball;S.shots++;
  var group=groupAt(slot.r,slot.c,S.ball),popped=0;
  if(group.length>=3){group.forEach(function(p){S.rows[p[0]][p[1]]=null;});popped=group.length;S.score+=popped*10;S.missStreak=0;dropFloating();Snd.ok();FX.confetti(24);}
  else{S.missStreak++;Snd.place();}
  S.ball=S.next;S.next=Math.floor(Math.random()*4);
  if(S.missStreak>=5){
   var overflow=S.rows[7].some(function(v){return v!=null;});
   S.rows.pop();var newRow=[];for(var z=0;z<9;z++)newRow.push(Math.floor(Math.random()*4));S.rows.unshift(newRow);S.missStreak=0;S.ceilingDrops=(S.ceilingDrops||0)+1;
   if(overflow){S.over=true;S.won=false;Play.lose("Пузырьки добрались до нижней линии","Поле переполнено. Попробуй другую тактику.");}
  }
  var left=countLeft();
  if(!left.n&&!S.over){S.over=true;S.won=true;FX.confetti(150);finishNew("bubbles","Все пузырьки лопнули! Очки: "+S.score);}
  else if(left.low>=7&&!S.over){S.over=true;S.won=false;Play.lose("Поле переполнено","Пузырьки дошли до нижней линии.");}
  G.bubbles.draw(S);
  S._bubbleEffectsTimer=setTimeout(function(){S._bubbleEffectsTimer=0;S._bubbleImpact=null;S._bubbleDropped=[];},520);
 }
 function shoot(angle,instant){
  if(S.over||S._bubbleAnimation)return false;
  angle=Math.max(-150,Math.min(-30,+angle||-90));
  var preview=trace(angle),previewSlot=preview.slot;if(!previewSlot){toast("Нет свободного места для пузырька");return false;}
  var reduceMotion=!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  if(instant||!window.UMAnimationEngine||typeof window.UMAnimationEngine.frameLoop!=="function"||reduceMotion){applyShot(previewSlot,cell(previewSlot.r,previewSlot.c));return true;}
  var projectile=E("div");projectile.setAttribute("data-bubble-projectile","true");
  projectile.style.cssText="position:absolute;z-index:6;left:50%;top:92%;width:9.4%;height:9.4%;transform:translate(-50%,-50%);border-radius:50%;border:2px solid #d8f3ff;background:radial-gradient(circle at 29% 22%,#fff 0 8%, "+colors[S.ball]+" 32%, "+colors[S.ball]+" 65%,#102b49 100%);box-shadow:inset -3px -4px 6px #001c3d88,0 2px 8px #0009;pointer-events:none";
  board.appendChild(projectile);S._bubbleProjectile=projectile;
  var x=500,y=920,rad=angle*Math.PI/180,speed=.38,vx=Math.cos(rad)*speed,vy=Math.sin(rad)*speed,elapsed=0,lastTime=null,pendingImpact=null;
  function removeProjectile(){S._bubbleAnimation=null;if(projectile.parentNode)projectile.parentNode.removeChild(projectile);S._bubbleProjectile=null;}
  function tick(frame){
   if(Play.state!==S||(Play.stateType||Play.type)!=="bubbles"){removeProjectile();return false;}
   /* frameLoop guarantees delta; older engine builds may expose only time. Never let a missing time field turn motion into NaN. */
   var rawDelta=frame&&Number(frame.delta),now=frame&&Number(frame.time),dt;
   if(Number.isFinite(rawDelta)&&rawDelta>0)dt=rawDelta;
   else if(Number.isFinite(now)&&lastTime!==null)dt=now-lastTime;
   else dt=16.67;
   dt=Math.max(1,Math.min(32,dt));
   if(Number.isFinite(now))lastTime=now;
   elapsed+=dt;
   var steps=Math.max(1,Math.ceil(Math.hypot(vx,vy)*dt/12)),impact=null,slot=null;
   if(pendingImpact){x=pendingImpact.x;y=pendingImpact.y;impact=pendingImpact;slot=pendingImpact.slot;}
   else{
    for(var step=0;step<steps;step++){
     x+=vx*dt/steps;y+=vy*dt/steps;
     if(x<46){x=46;vx=Math.abs(vx);}else if(x>954){x=954;vx=-Math.abs(vx);}
     if(y<=45){impact={x:x,y:45};slot=nearestSlot(x,45);break;}
     var hit=false;
     for(var r=0;r<8&&!hit;r++)for(var col=0;col<9;col++)if(S.rows[r][col]!=null){var p=cell(r,col),dist=(p.x-x)*(p.x-x)+(p.y-y)*(p.y-y);if(dist<94*94){impact={x:x,y:y};slot=nearestSlot(x,y);hit=true;break;}}
     if(hit)break;
    }
    if(impact)pendingImpact={x:impact.x,y:impact.y,slot:slot};
   }
   projectile.style.left=(x/10)+"%";projectile.style.top=(y/10)+"%";
   /* Keep the moving bubble visible for a short impact beat; the initial frame must not erase the projectile before touch feedback can be rendered. */
   if(pendingImpact&&elapsed<180)return true;
   if(pendingImpact){x=pendingImpact.x;y=pendingImpact.y;slot=pendingImpact.slot;impact={x:x,y:y};}
   if(impact||elapsed>2400||y<0){if(!slot)slot=nearestSlot(x,y);removeProjectile();if(slot)applyShot(slot,impact||cell(slot.r,slot.c));else toast("Нет свободного места для пузырька");return false;}
   return true;
  }
  S._bubbleAnimation=window.UMAnimationEngine.frameLoop(tick,{onError:function(){removeProjectile();}});return true;
 }
 S._bubbleShootAngle=function(angle){return shoot(angle,true);};
 var field=E("div");field.style.cssText="position:absolute;inset:0;pointer-events:none";
 for(var r=0;r<8;r++)for(var col=0;col<9;col++){
  var v=S.rows[r][col];if(v==null)continue;
  var bubble=E("div");bubble.setAttribute("data-bubble-cell",r+":"+col);bubble.setAttribute("aria-label",labels[v]+" пузырёк");
  bubble.style.cssText="position:absolute;left:"+(2.5+col*10+(r%2?5:0))+"%;top:"+(1.6+ r*8.7)+"%;width:9.4%;height:9.4%;box-sizing:border-box;border-radius:50%;border:2px solid #d8f3ff;background:radial-gradient(circle at 29% 22%,#fff 0%,#fff 8%, "+colors[v]+" 32%, "+colors[v]+" 65%,#102b49 100%);box-shadow:inset -3px -4px 6px #001c3d88,0 2px 5px #0008";
  field.appendChild(bubble);
 }
 board.appendChild(field);
 var fxStyle=E("style");fxStyle.textContent="@keyframes umBubbleImpact{0%{opacity:.95;transform:translate(-50%,-50%) scale(.25)}100%{opacity:0;transform:translate(-50%,-50%) scale(1.75)}}@keyframes umBubbleFall{0%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(110px) scale(.72)}}@media(prefers-reduced-motion:reduce){[data-bubble-impact],[data-bubble-fall]{animation:none!important;opacity:.45}}";board.appendChild(fxStyle);
 if(S._bubbleImpact){var impactFx=E("div");impactFx.setAttribute("data-bubble-impact","true");impactFx.style.cssText="position:absolute;z-index:7;left:"+(S._bubbleImpact.x/10)+"%;top:"+(S._bubbleImpact.y/10)+"%;width:9.4%;height:9.4%;box-sizing:border-box;border:3px solid #baf7ff;border-radius:50%;box-shadow:0 0 16px #22d3ee;pointer-events:none;animation:umBubbleImpact 280ms ease-out forwards";board.appendChild(impactFx);}
 (S._bubbleDropped||[]).forEach(function(item){var fall=E("div");fall.setAttribute("data-bubble-fall",item.r+":"+item.c);fall.style.cssText="position:absolute;z-index:6;left:"+(2.5+item.c*10+(item.r%2?5:0))+"%;top:"+(1.6+item.r*8.7)+"%;width:9.4%;height:9.4%;box-sizing:border-box;border:2px solid #d8f3ff;border-radius:50%;background:radial-gradient(circle at 29% 22%,#fff 0 8%, "+colors[item.color]+" 32%, "+colors[item.color]+" 65%,#102b49 100%);box-shadow:inset -3px -4px 6px #001c3d88,0 2px 5px #0008;pointer-events:none;animation:umBubbleFall 440ms ease-in forwards";board.appendChild(fall);});
 var trajectory=E("div");trajectory.setAttribute("data-bubble-trajectory","true");trajectory.style.cssText="position:absolute;z-index:3;left:50%;bottom:8%;width:42%;height:3px;transform-origin:0 50%;transform:rotate("+(S.aimAngle||-90)+"deg);background:repeating-linear-gradient(90deg,#c7f5ff 0 5px,transparent 5px 12px);filter:drop-shadow(0 0 4px #22d3ee);pointer-events:none";
 board.appendChild(trajectory);
 var barrel=E("div");barrel.setAttribute("data-bubble-cannon","true");barrel.style.cssText="position:absolute;z-index:3;left:50%;top:75%;width:7%;height:17%;transform-origin:50% 88%;transform:translateX(-50%) rotate("+(S.aimAngle+90)+"deg);border:2px solid #c8e7ff;border-radius:16px;background:linear-gradient(90deg,#203e61,#9bc7e8 45%,#29486b);box-shadow:inset 0 0 8px #fff8,0 3px 8px #0009;pointer-events:none";board.appendChild(barrel);var cannon=E("div");cannon.style.cssText="position:absolute;z-index:4;left:50%;bottom:2%;transform:translateX(-50%);width:12%;aspect-ratio:1;border-radius:50%;display:grid;place-items:center;font-size:clamp(22px,7vw,34px);background:radial-gradient(circle at 30% 22%,#fff 0 8%, "+colors[S.ball]+" 35%,#102b49 100%);border:2px solid #d8f3ff;box-shadow:inset -4px -5px 8px #001c3d88,0 3px 8px #0008;pointer-events:none";cannon.textContent=emoji[S.ball];board.appendChild(cannon);
 function aim(clientX,clientY){var rect=board.getBoundingClientRect(),ox=rect.width/2,oy=rect.height*.92,dx=clientX-rect.left-ox,dy=clientY-rect.top-oy;if(dy>=-8)dy=-8;var angle=Math.atan2(dy,dx)*180/Math.PI;S.aimAngle=Math.max(-150,Math.min(-30,angle));trajectory.style.transform="rotate("+S.aimAngle+"deg)";barrel.style.transform="translateX(-50%) rotate("+(S.aimAngle+90)+"deg)";}
 board.addEventListener("pointermove",function(e){if(!S.over)aim(e.clientX,e.clientY);});
 board.addEventListener("pointerdown",function(e){if(S.over)return;e.preventDefault();aim(e.clientX,e.clientY);S._bubblePointerDown=true;if(board.setPointerCapture&&e.pointerId!=null)try{board.setPointerCapture(e.pointerId);}catch(err){}});
 board.addEventListener("pointerup",function(e){if(!S._bubblePointerDown||S.over)return;S._bubblePointerDown=false;aim(e.clientX,e.clientY);shoot(S.aimAngle,false);});
 board.addEventListener("pointercancel",function(){S._bubblePointerDown=false;});
 board.setAttribute("tabindex","0");
 board.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();shoot(S.aimAngle||-90);}else if(e.key==="ArrowLeft"){S.aimAngle=Math.max(-150,(S.aimAngle||-90)-5);trajectory.style.transform="rotate("+S.aimAngle+"deg)";barrel.style.transform="translateX(-50%) rotate("+(S.aimAngle+90)+"deg)";}else if(e.key==="ArrowRight"){S.aimAngle=Math.min(-30,(S.aimAngle||-90)+5);trajectory.style.transform="rotate("+S.aimAngle+"deg)";barrel.style.transform="translateX(-50%) rotate("+(S.aimAngle+90)+"deg)";}});
 c.appendChild(board);
 
 var actions=E("div","acts");actions.appendChild(gameBtn("🎯 Выстрелить прямо",function(){shoot(-90);},"btn btn-sm btn-gold"));actions.appendChild(gameBtn("🔄 Новая игра",function(){Play.restart();},"btn btn-sm"));c.appendChild(actions);
 c.appendChild(E("div","note","Перемещай указатель или палец, чтобы навести пунктирную траекторию. Отпусти, чтобы выстрелить. Столкновение определяет место прилипания, стены отражают траекторию, группы из трёх и более лопаются, отдельные группы падают."));
 mount(c);
 /* Rebind against the actual live #stage node: the shared screen host can be stale during redraws. */
 var liveStage=document.getElementById("stage");
 if(liveStage&&!liveStage.contains(c))liveStage.appendChild(c);
 var liveBoard=c.querySelector("[data-bubble-board]")||(liveStage&&liveStage.querySelector("[role=application][aria-label*=пузырькового]"));
 if(!liveBoard){board.setAttribute("data-bubble-board","true");if(!c.contains(board))c.appendChild(board);liveBoard=board;}
 if(liveBoard){liveBoard.setAttribute("data-bubble-board","true");if(!c.contains(liveBoard)&&!liveStage.contains(liveBoard))c.appendChild(liveBoard);S.ui.root=c;S.ui.board=liveBoard;var p2=window.UMParty2Scene;if(p2&&typeof p2.sync==="function")p2.sync("bubbles",S);}
},
stop:function(S){if(!S)return;S._bubblePointerDown=false;if(S._bubbleAnimation)S._bubbleAnimation.stop();if(S._bubbleEffectsTimer)clearTimeout(S._bubbleEffectsTimer);S._bubbleEffectsTimer=0;S._bubbleAnimation=null;if(S._bubbleProjectile&&S._bubbleProjectile.parentNode)S._bubbleProjectile.parentNode.removeChild(S._bubbleProjectile);S._bubbleProjectile=null;S._bubbleImpact=null;S._bubbleDropped=[];},
help:"Шарики: целься и стреляй по траектории, отражай пузырьки от стен, собирай группы от трёх и освобождай поле."
}


/* Дурак 3D — изолированный Three.js-клиент, встраиваемый в общий игровой каталог. */
G.durak={
 gen:function(){return{_durakRoot:null,_durakFrame:null,_durakStyle:null,_durakMessage:null,_durakExit:null,_durakClosed:false};},
 draw:function(S){
  if(!S)return;
  var root=E("div","um-durak-host");root.setAttribute("data-game-root","durak");
  root.style.cssText="position:fixed;inset:0;z-index:5;width:100vw;height:100dvh;min-height:100vh;overflow:hidden;background:#07111f;";
  var frame=document.createElement("iframe");
  frame.setAttribute("title","Дурак 3D — Умный мозг");frame.setAttribute("allow","autoplay; fullscreen; gamepad; pointer-lock");
  frame.setAttribute("referrerpolicy","strict-origin-when-cross-origin");frame.setAttribute("loading","eager");
  frame.style.cssText="position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#07111f;touch-action:pan-x pan-y;";
  var style=document.createElement("style");
  style.textContent='body[data-game="durak"] #top,body[data-game="durak"] #hud,body[data-game="durak"] #dock,body[data-game="durak"] #fsBar{display:none!important}body[data-game="durak"] #app{width:100vw!important;max-width:none!important;margin:0!important;min-height:100dvh!important}body[data-game="durak"] #stage{position:fixed!important;inset:0!important;width:100vw!important;height:100dvh!important;max-height:100dvh!important;min-height:100dvh!important;margin:0!important;padding:0!important;overflow:hidden!important;touch-action:pan-x pan-y!important}body[data-game="durak"] .um-durak-host{position:fixed!important;inset:0!important;width:100vw!important;height:100dvh!important;min-height:100dvh!important;overflow:hidden!important}body>.um-durak-back{position:fixed;z-index:2147483647;left:12px;top:calc(62px + env(safe-area-inset-top));min-height:46px;padding:0 16px;border:1px solid rgba(255,225,150,.9);border-radius:12px;background:linear-gradient(180deg,#fff0c1,#d9b451);color:#15233a;font:900 14px system-ui;box-shadow:0 6px 20px #0008;touch-action:manipulation;pointer-events:auto;isolation:isolate;cursor:pointer}body[data-game="durak"] .um-durak-back:focus-visible{outline:3px solid #53c9ff;outline-offset:3px}';
  document.head.appendChild(style);S._durakRoot=root;S._durakFrame=frame;S._durakStyle=style;S._durakClosed=false;
  function exit(){if(S._durakClosed)return;S._durakClosed=true;if(Play&&Play.state===S){Play.state=null;Play.stateType=null;Play.lock=false;Play._won=false;}try{document.body.classList.remove("um-game-immersive");document.body.classList.add("um-portal-on");var nav=document.getElementById("umPortalNav");if(nav)nav.hidden=false;}catch(e){}try{if(window.UMPortalShell&&typeof window.UMPortalShell.openCatalog==="function")window.UMPortalShell.openCatalog();else{if(window.UMPortalShell&&typeof window.UMPortalShell.resetCatalog==="function")window.UMPortalShell.resetCatalog();if(Screens&&Screens.games)Screens.games();}}catch(e){try{if(Screens&&Screens.games)Screens.games();else Screens.menu();}catch(_){}}try{G.durak.stop(S);}catch(e){}}
  S._durakExit=exit;S._durakMessage=function(e){if(e&&e.source===frame.contentWindow&&e.data&&e.data.type==="um-durak-exit")exit();};
  window.addEventListener("message",S._durakMessage);
  var back=E("button","um-durak-back","← В каталог");back.type="button";back.setAttribute("aria-label","Закрыть Дурак 3D и вернуться в каталог");back.addEventListener("click",function(){if(S._durakExitPending)return;S._durakExitPending=true;exit();});
  /* Keep the exit control outside the app/iframe stacking contexts: the WebGL canvas, deal effects and global overlays must never intercept it. */
  S._durakExitButton=back;document.body.appendChild(back);
  root.appendChild(frame);
  if(typeof window.UMDurakHTML==="string"&&window.UMDurakHTML.length>1000){var embeddedHtml=window.UMDurakHTML;var threeUrl=new URL("games/vendor/three.module.js",document.baseURI||window.location.href).href;embeddedHtml=embeddedHtml.replace("./vendor/three.module.js",threeUrl);frame.srcdoc=embeddedHtml;}else frame.src="games/durak-vip.html?embedded=1";
  mount(root);
 },
 stop:function(S){if(!S||S._durakCleanupScheduled)return;S._durakCleanupScheduled=true;if(S._durakMessage)try{window.removeEventListener("message",S._durakMessage);}catch(e){}var child=null,engine=null,world=null,renderer=null;try{child=S._durakFrame&&S._durakFrame.contentWindow;engine=child&&child.UMDurakEngine;world=engine&&engine.world;renderer=world&&world.r;}catch(e){}if(S._durakFrame){try{S._durakFrame.style.display="none";S._durakFrame.setAttribute("aria-hidden","true");S._durakFrame.inert=true;if(S._durakFrame.parentNode)S._durakFrame.parentNode.removeChild(S._durakFrame);}catch(e){}}var exitButton=S._durakExitButton;try{if(exitButton){exitButton.setAttribute("aria-disabled","true");}}catch(e){}try{if(S._durakRoot&&S._durakRoot.parentNode)S._durakRoot.parentNode.removeChild(S._durakRoot);}catch(e){}var exitStyle=S._durakStyle;S._durakFrame=null;S._durakExitButton=null;S._durakStyle=null;S._durakRoot=null;S._durakMessage=null;S._durakExit=null;try{window.setTimeout(function(){try{if(exitButton&&exitButton.parentNode)exitButton.parentNode.removeChild(exitButton);}catch(e){}try{if(exitStyle&&exitStyle.parentNode)exitStyle.parentNode.removeChild(exitStyle);}catch(e){}try{if(engine&&engine.game&&engine.game.abort)engine.game.abort();}catch(e){}try{if(world&&world.stopShowcase)world.stopShowcase();}catch(e){}try{if(renderer)renderer.setAnimationLoop(null);}catch(e){}try{if(renderer)renderer.dispose();}catch(e){}try{if(renderer)renderer.forceContextLoss();}catch(e){}try{if(window.UMRealismEngine&&window.UMRealismEngine.stopWinterGameStage)window.UMRealismEngine.stopWinterGameStage();}catch(e){}},120);}catch(e){}},
 help:"Дурак 3D: подкидной и переводной режимы, колоды 24/36/52, игра против ботов, таймеры, оформление стола и карт. Встроенный онлайн отключён до серверной проверки."
};

/* === CELTED: УЗОРЫ ИЗ ШЕСТИГРАННИКОВ · самостоятельная реализация === */
G.celted={
 gen:function(){var l=1;try{l=Math.max(1,Math.min(3000,Number(DB.get("um.celted.level",1))||1));}catch(e){}return{level:l,selected:-1,moves:0,history:[],hints:3,showGuide:false,won:false,tiles:[],target:[],cells:[],canvas:null,raf:0,root:null,style:null,resize:null,drag:-1,started:Date.now(),sound:true};},
 draw:function(S){
  if(!S)return;
  var root=E("div","um-celted"),style=E("style");root.setAttribute("data-game-root","celted");
  style.textContent=".um-celted{position:fixed;inset:0;z-index:30;width:100vw;height:100dvh;min-height:100vh;overflow:hidden;background:radial-gradient(ellipse at 50% 34%,#24384b 0,#111d2b 48%,#070d17 100%);color:#eaf7ff;font-family:system-ui,sans-serif;display:flex;flex-direction:column;touch-action:pan-y;pointer-events:none}.um-celted *{box-sizing:border-box}.um-celted .ct-top{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:calc(env(safe-area-inset-top) + 9px) 12px 8px;background:linear-gradient(180deg,#1d2c3def,#101a29d9);border-bottom:1px solid #6ccfff35;box-shadow:0 6px 24px #0007;pointer-events:none}.um-celted .ct-brand{font-size:clamp(18px,4vw,25px);font-weight:900;letter-spacing:.13em;color:#d9f4ff;text-shadow:0 0 15px #21bfff8a}.um-celted .ct-sub{font:600 10px system-ui;letter-spacing:.16em;color:#7eb9d5}.um-celted .ct-stat{font:700 12px system-ui;color:#d8f2ff;text-align:right}.um-celted .ct-boardwrap{flex:1;min-height:0;display:grid;place-items:center;padding:5px 8px;position:relative}.um-celted canvas:not(.um-p2-3d-canvas){display:block;width:100%;height:100%;max-width:100%;touch-action:none;filter:drop-shadow(0 16px 28px #0008);pointer-events:auto}.um-celted .um-p2-3d-canvas{pointer-events:none}.um-celted button{pointer-events:auto}.um-celted .ct-controls{display:flex;flex-wrap:wrap;justify-content:center;gap:7px;padding:8px 10px calc(env(safe-area-inset-bottom) + 9px);background:linear-gradient(0deg,#080f1bee,#142437e8);border-top:1px solid #69c9f533}.um-celted button{border:1px solid #5ebee77a;border-radius:12px;padding:10px 13px;min-height:42px;background:linear-gradient(180deg,#354e64,#182c40);color:#eaf8ff;font:700 13px system-ui;box-shadow:inset 0 1px #ffffff30,0 4px 10px #0006;touch-action:manipulation}.um-celted button.primary{background:linear-gradient(180deg,#28b8f4,#0873ad);border-color:#9be7ff;color:#031b2c;text-shadow:0 1px #fff7}.um-celted button:disabled{opacity:.42}.um-celted .ct-foot{font:11px system-ui;color:#8daec3;text-align:center;padding:0 12px 5px}@media(min-width:850px){.um-celted .ct-controls{gap:12px}.um-celted button{min-width:112px}}";
  root.appendChild(style);var top=E("div","ct-top"),brand=E("div"),stats=E("div","ct-stat"),wrap=E("div","ct-boardwrap"),canvas=document.createElement("canvas"),controls=E("div","ct-controls"),foot=E("div","ct-foot");
  brand.innerHTML='<div class="ct-brand">КЕЛЬТСКИЕ УЗОРЫ · УМНЫЙ МОЗГ</div><div class="ct-sub">HEX WEAVE ENGINE · УРОВНИ 1—3000</div>';top.appendChild(brand);top.appendChild(stats);wrap.appendChild(canvas);root.appendChild(top);root.appendChild(wrap);root.appendChild(controls);root.appendChild(foot);
  S.root=root;S.canvas=canvas;S.ctx=canvas.getContext("2d",{alpha:false});S.style=style;
  function rng(seed){var x=seed>>>0;return function(){x=(x+0x6D2B79F5)|0;var t=Math.imul(x^x>>>15,1|x);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}
  function makeLevel(level){
   var rad=level<31?1:level<161?2:level<501?3:level<1201?4:level<2201?5:5,cells=[],map={};
   for(var q=-rad;q<=rad;q++)for(var r=-rad;r<=rad;r++)if(Math.abs(q+r)<=rad){var id=cells.length;cells.push({q:q,r:r,id:id});map[q+","+r]=id;}
   var rnd=rng(level*7919+0xCE17ED),adj=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]],tree=Array(cells.length).fill(0),seen={0:1},stack=[0];
   while(stack.length){var cur=stack[stack.length-1],opts=[];for(var d=0;d<6;d++){var c=cells[cur],ni=map[(c.q+adj[d][0])+","+(c.r+adj[d][1])];if(ni!==undefined&&!seen[ni])opts.push({i:ni,d:d});}if(!opts.length){stack.pop();continue;}var pick=opts[Math.floor(rnd()*opts.length)];seen[pick.i]=1;stack.push(pick.i);tree[cur]|=1<<pick.d;tree[pick.i]|=1<<((pick.d+3)%6);}
   var braid=level<20?0:Math.min(.28,level/3000*.28);for(var a=0;a<cells.length;a++)for(var d2=0;d2<3;d2++){var cc=cells[a],nb=map[(cc.q+adj[d2][0])+","+(cc.r+adj[d2][1])];if(nb!==undefined&&rnd()<braid){tree[a]|=1<<d2;tree[nb]|=1<<((d2+3)%6);}}
   var target=cells.map(function(c,i){return{id:i,q:c.q,r:c.r,mask:tree[i],variant:Math.floor(rnd()*4),tone:Math.floor(rnd()*5)};}),tiles=target.map(function(t){return Object.assign({},t);}),steps=level<20?Math.min(4,level+1):Math.min(cells.length*5,Math.round(5+level*.085));
   for(var s=0;s<steps;s++){var i=Math.floor(rnd()*tiles.length),j=Math.floor(rnd()*tiles.length);if(i===j)j=(j+1)%tiles.length;var tmp=tiles[i];tiles[i]=tiles[j];tiles[j]=tmp;}for(var rt=0;rt<tiles.length;rt++){var turns=level<8?0:Math.floor(rnd()*(1+Math.min(5,Math.floor(level/120))));for(var rr=0;rr<turns;rr++)tiles[rt].mask=((tiles[rt].mask<<1)&63)|(tiles[rt].mask>>5);}if(level>=20){for(var force=0;force<tiles.length;force++){var fi=(force+level)%tiles.length,fm=tiles[fi].mask,fr=((fm<<1)&63)|(fm>>5);if(fr!==fm){tiles[fi].mask=fr;break;}}}if(tiles.every(function(t,i){return t.id===i&&t.mask===target[i].mask;})){var tmp2=tiles[0];tiles[0]=tiles[1];tiles[1]=tmp2;}
   return{cells:cells,target:target,tiles:tiles,radius:rad};
  }
  window.UMCeltedRules={levelCount:3000,generate:makeLevel};
  var CT_THEMES=[
   {name:"Лава",bg:["#341b20","#170e18"],metal:["#80605a","#46313a","#201c28"],line:["#ff6a22","#ffb02e","#ff3d16","#ffd36a"],effect:"lava"},
   {name:"Океан",bg:["#123d55","#071827"],metal:["#557f91","#2c5269","#142c40"],line:["#16c9f4","#45e6d1","#168cff","#b5f7ff"],effect:"water"},
   {name:"Лёд",bg:["#28465e","#101d35"],metal:["#a5d9ec","#5b8da9","#263d5a"],line:["#d8fbff","#70dfff","#83aaff","#ffffff"],effect:"ice"},
   {name:"Лес",bg:["#183b32","#091b1a"],metal:["#6b9271","#355b4c","#172e2a"],line:["#7be36e","#35c98d","#c0ed72","#e2ffad"],effect:"moss"},
   {name:"Кристалл",bg:["#392b59","#15142b"],metal:["#9a8bc5","#514776","#252342"],line:["#c58cff","#7e9dff","#f08cff","#b8f5ff"],effect:"crystal"},
   {name:"Золото",bg:["#4a351b","#1b1520"],metal:["#e8c879","#9b7438","#49331d"],line:["#fff0a6","#f7c64b","#e79b28","#fff9d8"],effect:"gold"},
   {name:"Северное сияние",bg:["#12343b","#10162b"],metal:["#629b9b","#385e70","#1a3043"],line:["#47f0c4","#3bc9ff","#a18cff","#d0fff1"],effect:"aurora"},
   {name:"Аметист",bg:["#38234f","#17142c"],metal:["#9c75ad","#5d4778","#29233e"],line:["#d18bff","#9b78ff","#f2a6e8","#b8c5ff"],effect:"crystal"},
   {name:"Рубин",bg:["#4a1d32","#1b1020"],metal:["#a65b72","#663247","#301b2b"],line:["#ff477e","#ff8b67","#d92d55","#ffd0b5"],effect:"lava"},
   {name:"Жемчуг",bg:["#39404b","#171d2a"],metal:["#d6d5d0","#818b9b","#394253"],line:["#fff1d6","#b7e9ff","#f3c9e8","#ffffff"],effect:"pearl"},
   {name:"Космос",bg:["#201d4b","#090f25"],metal:["#767db0","#3e4779","#1b2548"],line:["#5c9dff","#c17dff","#42d9ff","#f1a5ff"],effect:"stars"},
   {name:"Янтарь",bg:["#49301b","#1c1420"],metal:["#c38b4c","#80552e","#39271d"],line:["#ffcf65","#ff963b","#ffe7a0","#e66b25"],effect:"gold"}
  ];
  function ctTheme(level){return CT_THEMES[(Math.imul(level,37)+Math.floor(level/7))%CT_THEMES.length];}

  function loadLevel(level){if(S._modal&&S._modal.parentNode)S._modal.parentNode.removeChild(S._modal);S._modal=null;var x=makeLevel(level);S.level=level;S.cells=x.cells;S.target=x.target;S.tiles=x.tiles;S.radius=x.radius;S.selected=-1;S.moves=0;S.history=[];S.hints=level<15?5:3;S.showGuide=false;S.won=false;S.started=Date.now();save();draw();}
  function save(){try{DB.set("um.celted.level",S.level);DB.set("um.celted.best",Math.max(Number(DB.get("um.celted.best",0))||0,S.level-1));}catch(e){}}
  function solved(){return S.tiles.every(function(t,i){return t.id===i&&t.mask===S.target[i].mask;});}
  function showVictory(){
   if(S._modal||!S.won)return;
   try{Stat.win("celted");}catch(e){}
   try{Snd.win();FX.confetti(140);}catch(e){}
   var modal=E("div","ct-modal"),panel=E("div","ct-panel"),title=E("h2","","✨ Узор восстановлен!"),copy=E("p","","Уровень "+S.level+" пройден за "+S.moves+" ходов. Все связи собраны без разрывов.");
   var actions=E("div","ct-actions"),next=E("button","primary","Следующий уровень →"),again=E("button","","Повторить"),catalog=E("button","","← В каталог");
   next.type=again.type=catalog.type="button";
   next.onclick=function(){if(S.level>=3000){copy.textContent="Ты прошёл все 3000 уровней. Кампания завершена!";next.disabled=true;return;}if(modal.parentNode)modal.parentNode.removeChild(modal);S._modal=null;loadLevel(S.level+1);};
   again.onclick=function(){if(modal.parentNode)modal.parentNode.removeChild(modal);S._modal=null;loadLevel(S.level);};
   catalog.onclick=function(){G.celted.stop(S);if(Play.state===S){Play.state=null;Play.type=null;Play.lock=false;}try{Screens.games();}catch(e){Screens.menu();}};
   actions.appendChild(next);actions.appendChild(again);actions.appendChild(catalog);panel.appendChild(title);panel.appendChild(copy);panel.appendChild(actions);modal.appendChild(panel);root.appendChild(modal);S._modal=modal;
  }
  function rotateTile(i,dir){if(S.won||i<0||i>=S.tiles.length)return;S.history.push({tiles:S.tiles.map(function(t){return Object.assign({},t);})});var m=S.tiles[i].mask,steps=(dir||1)>0?1:5;for(var k=0;k<steps;k++)m=((m<<1)&63)|(m>>5);S.tiles[i].mask=m;S.moves++;S.selected=i;if(solved()){S.won=true;try{DB.set("um.celted.level",Math.min(3000,S.level+1));}catch(e){}draw();setTimeout(showVictory,180);}else draw();}
  function swap(a,b){if(S.won||a===b||a<0||b<0||a>=S.tiles.length||b>=S.tiles.length)return;S.history.push({tiles:S.tiles.map(function(t){return Object.assign({},t);})});var t=S.tiles[a];S.tiles[a]=S.tiles[b];S.tiles[b]=t;S.moves++;S.selected=-1;if(solved()){S.won=true;var nextLevel=Math.min(3000,S.level+1);try{DB.set("um.celted.level",nextLevel);}catch(e){}try{if(window.UMX)UMX.add(5+Math.floor(S.level/100),"Кельтский узор · уровень "+S.level);}catch(e){}draw();setTimeout(showVictory,180);}else draw();}
  function tilePoints(){var w=canvas.width,h=canvas.height,cx=w/2,cy=h/2,rad=Math.min(w/(5.2*S.radius+2.2),h/(3.0*S.radius+2.2))*.94,step=rad*1.72,pts=[];S.cells.forEach(function(c){pts.push({x:cx+step*(c.q+c.r/2),y:cy+step*(Math.sqrt(3)/2*c.r),r:rad});});return pts;}
  function hexPath(ctx,x,y,r){ctx.beginPath();for(var i=0;i<6;i++){var a=Math.PI/3*i-Math.PI/6,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;if(!i)ctx.moveTo(px,py);else ctx.lineTo(px,py);}ctx.closePath();}
  function draw(){
   if(!S.ctx)return;var rect=wrap.getBoundingClientRect(),dpr=Math.min(2.5,window.devicePixelRatio||1),w=Math.max(320,Math.floor(rect.width*dpr)),h=Math.max(320,Math.floor(rect.height*dpr));if(canvas.width!==w||canvas.height!==h) {canvas.width=w;canvas.height=h;}
   var c=S.ctx,theme=ctTheme(S.level);c.setTransform(1,0,0,1,0,0);c.fillStyle=theme.bg[1];c.fillRect(0,0,w,h);var bg=c.createRadialGradient(w*.5,h*.48,Math.min(w,h)*.08,w*.5,h*.48,Math.max(w,h)*.7);bg.addColorStop(0,theme.bg[0]);bg.addColorStop(.58,theme.bg[1]);bg.addColorStop(1,"#070b14");c.fillStyle=bg;c.fillRect(0,0,w,h);
   for(var k=0;k<110;k++){var star=(k*7919+S.level*31)%997/997,pulse=.5+.5*Math.sin((S.sparkPhase||0)/820+k*1.7);c.globalAlpha=.16+star*.22+pulse*.18;c.fillStyle=theme.line[k%theme.line.length];c.beginPath();c.arc((k*137%w),(k*251%h),.45*dpr+star*dpr+pulse*.7*dpr,0,Math.PI*2);c.fill();c.globalAlpha=1;}
   var pts=tilePoints();S.cells.forEach(function(cell,i){var p=pts[i],t=S.tiles[i];c.save();c.translate(p.x,p.y);c.shadowColor="#000";c.shadowBlur=14*dpr;c.shadowOffsetY=7*dpr;hexPath(c,0,0,p.r*.98);var metal=c.createLinearGradient(-p.r,-p.r,p.r,p.r);metal.addColorStop(0,theme.metal[0]);metal.addColorStop(.48,theme.metal[1]);metal.addColorStop(1,theme.metal[2]);c.fillStyle=metal;c.fill();c.shadowBlur=0;c.shadowOffsetY=0;c.lineWidth=2.2*dpr;c.strokeStyle=S.selected===i?"#57d9ff":"#91a7bb";c.stroke();hexPath(c,0,0,p.r*.84);c.fillStyle="rgba(8,15,25,.48)";c.fill();c.strokeStyle="rgba(255,255,255,.10)";c.lineWidth=1*dpr;c.stroke();var mask=t.mask,edge=p.r*.63,neon=theme.line[t.tone%theme.line.length];c.lineCap="round";c.lineJoin="round";
    for(var d=0;d<6;d++)if(mask&(1<<d)){var a=Math.PI/3*d-Math.PI/6,ex=Math.cos(a)*edge,ey=Math.sin(a)*edge;c.beginPath();c.moveTo(0,0);c.lineTo(ex*.72,ey*.72);c.lineTo(ex,ey);c.strokeStyle="#03101b";c.lineWidth=p.r*.20;c.shadowColor="#000";c.shadowBlur=3*dpr;c.stroke();c.beginPath();c.moveTo(0,0);c.lineTo(ex*.72,ey*.72);c.lineTo(ex,ey);c.strokeStyle=neon;c.lineWidth=p.r*.115;c.shadowColor=neon;c.shadowBlur=9*dpr;c.stroke();c.shadowBlur=0;var flow=((S.sparkPhase||0)/1050+i*.193+d*.277)%1,fx=ex*flow,fy=ey*flow;c.beginPath();c.arc(fx,fy,p.r*(theme.effect==="lava"?.075:.055),0,Math.PI*2);c.fillStyle=theme.effect==="lava"?"#fff0b0":theme.effect==="ice"?"#ffffff":theme.effect==="water"?"#d6fbff":theme.effect==="moss"?"#d9ff9d":neon;c.shadowColor=neon;c.shadowBlur=10*dpr;c.fill();c.shadowBlur=0;c.beginPath();c.arc(ex,ey,p.r*.065,0,Math.PI*2);c.fillStyle="#d6f8ff";c.fill();}
    if(t.variant===1){c.beginPath();c.arc(0,0,p.r*.28,0,Math.PI*2);c.strokeStyle=neon;c.lineWidth=1.5*dpr;c.stroke();}else if(t.variant===2){c.beginPath();c.moveTo(0,-p.r*.3);c.lineTo(p.r*.3,0);c.lineTo(0,p.r*.3);c.lineTo(-p.r*.3,0);c.closePath();c.strokeStyle=neon;c.lineWidth=1.6*dpr;c.stroke();}else if(t.variant===3){for(var vd=0;vd<3;vd++){var va=vd*Math.PI*2/3;c.beginPath();c.arc(Math.cos(va)*p.r*.25,Math.sin(va)*p.r*.25,p.r*.045,0,Math.PI*2);c.fillStyle=neon;c.fill();}}/* Уникальная внутренняя фактура материала — без внешних картинок и сетевых зависимостей. */
    c.save();c.globalAlpha=.72;c.lineWidth=Math.max(1,dpr);
    if(theme.effect==="water"){for(var wr=0;wr<3;wr++){c.beginPath();c.ellipse(0,0,p.r*(.18+wr*.13),p.r*(.08+wr*.055),Math.sin(S.level+wr)*.3,0,Math.PI*2);c.strokeStyle=theme.line[wr%theme.line.length];c.stroke();}}
    else if(theme.effect==="ice"){for(var ic=0;ic<6;ic++){var ia=ic*Math.PI/3;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(ia)*p.r*.36,Math.sin(ia)*p.r*.36);c.lineTo(Math.cos(ia+.22)*p.r*.47,Math.sin(ia+.22)*p.r*.47);c.strokeStyle="#d8fbff";c.stroke();}}
    else if(theme.effect==="lava"){for(var lv=0;lv<4;lv++){var la=lv*Math.PI/2+.4;c.beginPath();c.moveTo(Math.cos(la)*p.r*.12,Math.sin(la)*p.r*.12);c.lineTo(Math.cos(la+.35)*p.r*.28,Math.sin(la+.35)*p.r*.28);c.lineTo(Math.cos(la+.18)*p.r*.43,Math.sin(la+.18)*p.r*.43);c.strokeStyle=theme.line[lv%theme.line.length];c.lineWidth=p.r*.035;c.stroke();}}
    else if(theme.effect==="moss"){for(var mo=0;mo<9;mo++){var ma=mo*2.399,rr=p.r*(.18+(mo%3)*.07);c.beginPath();c.arc(Math.cos(ma)*rr,Math.sin(ma)*rr,p.r*.035,0,Math.PI*2);c.fillStyle=theme.line[mo%theme.line.length];c.fill();}}
    else if(theme.effect==="crystal"){for(var cr=0;cr<6;cr++){var ca=cr*Math.PI/3;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(ca)*p.r*.42,Math.sin(ca)*p.r*.42);c.strokeStyle=theme.line[cr%theme.line.length];c.stroke();}}
    else if(theme.effect==="gold"||theme.effect==="pearl"){c.beginPath();c.arc(0,0,p.r*.29,0,Math.PI*2);c.strokeStyle=theme.line[0];c.lineWidth=p.r*.035;c.stroke();c.beginPath();c.arc(0,0,p.r*.38,Math.PI*.1,Math.PI*.85);c.strokeStyle="#fff4c2";c.stroke();}
    else if(theme.effect==="aurora"||theme.effect==="stars"){for(var st=0;st<7;st++){var sa=st*2.4,sr=p.r*(.2+(st%3)*.08);c.beginPath();c.arc(Math.cos(sa)*sr,Math.sin(sa)*sr,p.r*.025,0,Math.PI*2);c.fillStyle=theme.line[st%theme.line.length];c.fill();}}
    c.restore();c.beginPath();c.arc(0,0,p.r*.11,0,Math.PI*2);c.fillStyle="#071421";c.fill();c.strokeStyle=theme.line[0];c.lineWidth=1.5*dpr;c.stroke();if(S.showGuide){c.globalAlpha=.16;var gt=S.target[i];for(var gd=0;gd<6;gd++)if(gt.mask&(1<<gd)){var ga=Math.PI/3*gd-Math.PI/6;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(ga)*edge,Math.sin(ga)*edge);c.strokeStyle="#f5d477";c.lineWidth=p.r*.19;c.stroke();}}
    if(S.selected===i){c.globalAlpha=1;c.beginPath();c.arc(0,0,p.r*.92,0,Math.PI*2);c.strokeStyle="#b4f4ff";c.lineWidth=3*dpr;c.shadowColor="#19c9ff";c.shadowBlur=18*dpr;c.stroke();}c.restore();});
   stats.textContent="УРОВЕНЬ "+S.level+" / 3000  ·  "+theme.name.toUpperCase()+"  ·  ХОДЫ "+S.moves+"  ·  "+S.cells.length+" ПЛИТОК";foot.textContent=(S.selected<0?"Выбери плитку, затем вторую — поменяй их местами.":"Плитка выбрана · выбери вторую плитку для обмена")+"  ·  подсказок: "+S.hints;
  }
  function indexAt(x,y){var r=canvas.getBoundingClientRect(),sx=canvas.width/r.width,sy=canvas.height/r.height,px=(x-r.left)*sx,py=(y-r.top)*sy,pts=tilePoints(),best=-1,dist=Infinity;pts.forEach(function(p,i){var d=Math.hypot(px-p.x,py-p.y);if(d<p.r*1.03&&d<dist){best=i;dist=d;}});return best;}
  canvas.addEventListener("pointerup",function(e){e.preventDefault();if(S.won)return;var i=indexAt(e.clientX,e.clientY);if(i<0)return;if(S.selected<0){S.selected=i;draw();}else if(S.selected===i){S.selected=-1;draw();}else swap(S.selected,i);});
  function btn(label,fn,cls){var b=E("button",cls||"",label);b.type="button";b.onclick=fn;controls.appendChild(b);return b;}
  btn("↶ Отменить",function(){if(!S.history.length)return;var h=S.history.pop();S.tiles=h.tiles.map(function(t){return Object.assign({},t);});S.moves=Math.max(0,S.moves-1);S.won=false;draw();});
  btn("💡 Подсказка",function(){if(!S.hints){toast("Подсказки закончились");return;}var i=S.tiles.findIndex(function(t,j){return t.id!==j||t.mask!==S.target[j].mask;});if(i<0)return;S.hints--;var j=S.tiles.findIndex(function(t){return t.id===i;});if(j>=0&&j!==i)swap(i,j);else if(j===i)rotateTile(i,1);});
  btn("⟳ Повернуть",function(){if(S.selected<0){toast("Сначала выбери шестигранник.");return;}rotateTile(S.selected,1);});btn("◉ Эталон",function(){S.showGuide=!S.showGuide;draw();});btn("↻ Сначала",function(){loadLevel(S.level);});btn("⛶ На весь экран",function(){try{if(root.requestFullscreen)root.requestFullscreen();}catch(e){}});
  btn("← В каталог",function(){G.celted.stop(S);if(Play.state===S){Play.state=null;Play.type=null;Play.lock=false;}try{Screens.games();}catch(e){Screens.menu();}});
  btn("Следующий уровень →",function(){if(!S.won){toast("Сначала восстанови текущий узор.");return;}if(!S.won){toast("Сначала восстанови текущий узор.");return;}if(S.level>=3000){toast("Вы прошли все 3000 уровней!");return;}loadLevel(S.level+1);},"primary");
  var resize=function(){draw();};window.addEventListener("resize",resize);S.resize=resize;S._newLevel=loadLevel;root.addEventListener("contextmenu",function(e){e.preventDefault();});mount(root);loadLevel(S.level);function animate(ts){if(!S.root)return;if(ts-(S._lastFrame||0)>85){S.sparkPhase=ts;draw();S._lastFrame=ts;}S.raf=requestAnimationFrame(animate);}S.raf=requestAnimationFrame(animate);
 },
 stop:function(S){if(!S)return;if(S.resize)window.removeEventListener("resize",S.resize);if(S.raf)cancelAnimationFrame(S.raf);if(S.root&&S.root.parentNode)S.root.parentNode.removeChild(S.root);S.root=null;S.canvas=null;},
 help:"Кельтские узоры: меняй шестигранные плитки местами и поворачивай их на 60°, чтобы восстановить непрерывную схему. Каждая кампания имеет собственный материал и палитру: лава, океан, лёд, лес, кристалл, золото, сияние, аметист, рубин, жемчуг, космос и янтарь. 3000 постепенно усложняющихся уровней."
};


})();
})();
