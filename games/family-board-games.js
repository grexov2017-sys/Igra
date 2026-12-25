(function(root,factory){
"use strict";
var api=factory();
if(typeof module==="object"&&module.exports)module.exports=api;
if(root)root.FamilyBoardGames=api;
})(typeof window!=="undefined"?window:globalThis,function(){
"use strict";
function copyBoard(b){return b.map(function(r){return r.slice();});}
function reversiInitial(){
var b=Array.from({length:8},function(){return Array(8).fill(0);});
b[3][3]=1;b[3][4]=2;b[4][3]=2;b[4][4]=1;
return{version:1,kind:"reversi",size:8,board:b,currentPlayer:1,moves:0,passes:0,outcome:null};
}
var DIRS=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
function reversiFlips(s,row,col,player){
if(!s||s.outcome||!Number.isInteger(row)||!Number.isInteger(col)||row<0||col<0||row>=8||col>=8||s.board[row][col]!==0)return[];
var other=player===1?2:1,all=[];
DIRS.forEach(function(d){var r=row+d[0],c=col+d[1],line=[];
while(r>=0&&r<8&&c>=0&&c<8&&s.board[r][c]===other){line.push([r,c]);r+=d[0];c+=d[1];}
if(line.length&&r>=0&&r<8&&c>=0&&c<8&&s.board[r][c]===player)all=all.concat(line);
});
return all;
}
function reversiLegalMoves(s,player){
if(!s||s.outcome)return[];
var p=player||s.currentPlayer,out=[];
for(var r=0;r<8;r++)for(var c=0;c<8;c++)if(reversiFlips(s,r,c,p).length)out.push([r,c]);
return out;
}
function reversiScore(b){if(b&&b.board)b=b.board;var one=0,two=0;b.forEach(function(row){row.forEach(function(v){if(v===1)one++;else if(v===2)two++;});});return{1:one,2:two};}
function applyReversiMove(s,row,col,player){
if(!s||s.outcome)throw new Error("Партия уже завершена");
if(player!==s.currentPlayer)throw new Error("Сейчас ход другого игрока");
var flips=reversiFlips(s,row,col,player);if(!flips.length)throw new Error("Недопустимый ход: фишка не перевернёт соперника");
var b=copyBoard(s.board);b[row][col]=player;flips.forEach(function(p){b[p[0]][p[1]]=player;});
var next={version:1,kind:"reversi",size:8,board:b,currentPlayer:player===1?2:1,moves:s.moves+1,passes:0,outcome:null};
var legal=reversiLegalMoves(next,next.currentPlayer);
if(!legal.length){next.passes=1;if(!reversiLegalMoves(next,player).length){var score=reversiScore(b);next.outcome={type:"finished",score:score,winner:score[1]===score[2]?null:score[1]>score[2]?1:2};}else next.currentPlayer=player;}
return next;
}
function gomokuInitial(size){
size=size||15;if(!Number.isInteger(size)||size<9||size>19||size%2===0)throw new Error("Размер поля должен быть нечётным от 9 до 19");
return{version:1,kind:"gomoku",size:size,board:Array.from({length:size},function(){return Array(size).fill(0);}),currentPlayer:1,moves:0,outcome:null};
}
function gomokuWinner(b,row,col,p){
var n=b.length,dirs=[[0,1],[1,0],[1,1],[1,-1]];
return dirs.some(function(d){var count=1;for(var sign of [-1,1]){var r=row+d[0]*sign,c=col+d[1]*sign;while(r>=0&&r<n&&c>=0&&c<n&&b[r][c]===p){count++;r+=d[0]*sign;c+=d[1]*sign;}}return count>=5;});
}
function applyGomokuMove(s,row,col,player){
if(!s||s.outcome)throw new Error("Партия уже завершена");
if(player!==s.currentPlayer)throw new Error("Сейчас ход другого игрока");
var n=s.size;if(!Number.isInteger(row)||!Number.isInteger(col)||row<0||col<0||row>=n||col>=n||s.board[row][col]!==0)throw new Error("Недопустимая клетка");
var b=copyBoard(s.board);b[row][col]=player;var moves=s.moves+1,w=gomokuWinner(b,row,col,player);
return{version:1,kind:"gomoku",size:n,board:b,currentPlayer:player===1?2:1,moves:moves,outcome:w?{type:"win",winner:player}:moves===n*n?{type:"draw",winner:null}:null};
}
var SNAKES_LADDERS={2:38,7:14,8:31,15:26,21:42,28:84,36:44,51:67,71:91,78:98,87:94,16:6,46:25,49:11,62:19,64:60,74:53,89:68,92:88,95:75,99:80};
function snakesInitial(playerCount){
playerCount=playerCount||2;if(!Number.isInteger(playerCount)||playerCount<2||playerCount>4)throw new Error("В игре должно быть от 2 до 4 игроков");
return{version:1,kind:"snakes-ladders",target:100,playerCount:playerCount,positions:Array(playerCount).fill(0),currentPlayer:0,turns:0,lastRoll:null,lastMove:null,outcome:null};
}
function applySnakesRoll(s,roll){
if(!s||s.outcome)throw new Error("Партия уже завершена");
if(!Number.isInteger(roll)||roll<1||roll>6)throw new Error("Кубик должен показать от 1 до 6");
var p=s.currentPlayer,from=s.positions[p],attempt=from+roll,to=attempt>100?from:attempt,jump=null;
if(attempt<=100&&SNAKES_LADDERS[to]){jump={from:to,to:SNAKES_LADDERS[to],type:SNAKES_LADDERS[to]>to?"ladder":"snake"};to=jump.to;}
var positions=s.positions.slice();positions[p]=to;
var outcome=to===100?{type:"win",winner:p}:null;
return{version:1,kind:"snakes-ladders",target:100,playerCount:s.playerCount,positions:positions,currentPlayer:outcome?p:(p+1)%s.playerCount,turns:s.turns+1,lastRoll:roll,lastMove:{player:p,from:from,roll:roll,attempt:attempt,to:to,jump:jump},outcome:outcome};
}


var LUDO_STARTS=[0,13,26,39],LUDO_SAFE=[0,8,13,21,26,34,39,47];
function ludoInitial(playerCount,options){
playerCount=playerCount||2;if(!Number.isInteger(playerCount)||playerCount<2||playerCount>4)throw new Error("В Лудо играют от 2 до 4 человек");
options=options||{};
return{version:1,kind:"ludo",playerCount:playerCount,starts:LUDO_STARTS.slice(0,playerCount),safeSquares:LUDO_SAFE.slice(),tokens:Array.from({length:playerCount},function(){return[-1,-1,-1,-1];}),currentPlayer:0,pendingRoll:null,bonusOnSix:options.bonusOnSix!==false,bonusOnCapture:options.bonusOnCapture!==false,turns:0,lastMove:null,outcome:null};
}
function ludoSquare(player,progress){
if(!Number.isInteger(player)||player<0||player>=4||!Number.isInteger(progress)||progress<0||progress>51)return null;
return(LUDO_STARTS[player]+progress)%52;
}
function ludoLegalMoves(state,roll){
if(!state||state.outcome)return[];
var n=roll==null?state.pendingRoll:roll;if(!Number.isInteger(n)||n<1||n>6)return[];
var p=state.currentPlayer,out=[];
state.tokens[p].forEach(function(progress,index){
if(progress===-1){if(n===6)out.push(index);}
else if(progress+n<=57)out.push(index);
});
return out;
}
function applyLudoRoll(state,roll){
if(!state||state.outcome)throw new Error("Партия уже завершена");
if(state.pendingRoll!==null)throw new Error("Сначала переместите выбранную фишку");
if(!Number.isInteger(roll)||roll<1||roll>6)throw new Error("Кубик должен показать от 1 до 6");
var legal=ludoLegalMoves(state,roll),player=state.currentPlayer;
if(!legal.length){
var keep=roll===6&&state.bonusOnSix;
return{version:1,kind:"ludo",playerCount:state.playerCount,starts:state.starts.slice(),safeSquares:state.safeSquares.slice(),tokens:state.tokens.map(function(a){return a.slice();}),currentPlayer:keep?player:(player+1)%state.playerCount,pendingRoll:null,bonusOnSix:state.bonusOnSix,bonusOnCapture:state.bonusOnCapture,turns:state.turns+1,lastMove:{player:player,roll:roll,skipped:true},outcome:null};
}
return{version:1,kind:"ludo",playerCount:state.playerCount,starts:state.starts.slice(),safeSquares:state.safeSquares.slice(),tokens:state.tokens.map(function(a){return a.slice();}),currentPlayer:player,pendingRoll:roll,bonusOnSix:state.bonusOnSix,bonusOnCapture:state.bonusOnCapture,turns:state.turns,lastMove:state.lastMove,outcome:null};
}
function applyLudoMove(state,tokenIndex,player){
if(!state||state.outcome)throw new Error("Партия уже завершена");
if(player!==state.currentPlayer)throw new Error("Сейчас ход другого игрока");
if(state.pendingRoll===null)throw new Error("Сначала бросьте кубик");
if(!Number.isInteger(tokenIndex)||ludoLegalMoves(state).indexOf(tokenIndex)<0)throw new Error("Эта фишка не может сделать такой ход");
var roll=state.pendingRoll,tokens=state.tokens.map(function(a){return a.slice();}),from=tokens[player][tokenIndex],to=from===-1?0:from+roll,captured=[];
tokens[player][tokenIndex]=to;
var square=to<=51?ludoSquare(player,to):null,safe=square!==null&&state.safeSquares.indexOf(square)>=0;
if(square!==null&&!safe){
for(var p=0;p<state.playerCount;p++)if(p!==player)for(var k=0;k<4;k++){
var other=tokens[p][k];
if(other>=0&&other<=51&&ludoSquare(p,other)===square){tokens[p][k]=-1;captured.push({player:p,token:k});}
}
}
var won=tokens[player].every(function(v){return v===57;}),bonus=(roll===6&&state.bonusOnSix)||(captured.length>0&&state.bonusOnCapture);
return{version:1,kind:"ludo",playerCount:state.playerCount,starts:state.starts.slice(),safeSquares:state.safeSquares.slice(),tokens:tokens,currentPlayer:won?player:bonus?player:(player+1)%state.playerCount,pendingRoll:null,bonusOnSix:state.bonusOnSix,bonusOnCapture:state.bonusOnCapture,turns:state.turns+1,lastMove:{player:player,token:tokenIndex,from:from,to:to,roll:roll,square:square,safe:safe,captured:captured},outcome:won?{type:"win",winner:player}:null};
}

function dominoSet(){
var tiles=[];for(var a=0;a<=6;a++)for(var b=a;b<=6;b++)tiles.push({id:a+"-"+b,a:a,b:b});
return tiles;
}
function dominoPips(tile){return tile.a+tile.b;}
function createDominoState(playerCount,deckOrder){
playerCount=playerCount||2;if(!Number.isInteger(playerCount)||playerCount<2||playerCount>4)throw new Error("В домино играют от 2 до 4 человек");
var canonical=dominoSet(),deck=(deckOrder||canonical).map(function(t){return{id:t.id,a:t.a,b:t.b};});
if(deck.length!==28||new Set(deck.map(function(t){return t.id;})).size!==28||deck.some(function(t){return !canonical.some(function(c){return c.id===t.id&&c.a===t.a&&c.b===t.b;});}))throw new Error("Колода должна содержать полный набор домино от 0–0 до 6–6");
var handSize=playerCount===2?7:5,hands=Array.from({length:playerCount},function(){return[];});
for(var i=0;i<handSize*playerCount;i++)hands[i%playerCount].push(deck[i]);
var drawPile=deck.slice(handSize*playerCount),opening=null,openingPlayer=0;
hands.forEach(function(hand,p){hand.forEach(function(t){if(t.a===t.b&&(!opening||t.a>opening.a)){opening=t;openingPlayer=p;}});});
if(!opening){hands.forEach(function(hand,p){hand.forEach(function(t){if(!opening||dominoPips(t)>dominoPips(opening)){opening=t;openingPlayer=p;}});});}
return{version:1,kind:"domino",playerCount:playerCount,hands:hands,drawPile:drawPile,chain:[],currentPlayer:openingPlayer,openingTileId:opening.id,passes:0,turns:0,outcome:null};
}
function dominoLegalMoves(state,player){
if(!state||state.outcome||!state.chain.length)return[];
var p=player==null?state.currentPlayer:player;if(!Number.isInteger(p)||p<0||p>=state.playerCount)return[];
var left=state.chain[0].a,right=state.chain[state.chain.length-1].b,out=[];
state.hands[p].forEach(function(t){if(t.a===left||t.b===left)out.push({tileId:t.id,side:"left"});if(t.a===right||t.b===right)out.push({tileId:t.id,side:"right"});});
return out;
}
function dominoOutcome(hands,playerCount){
var totals=hands.map(function(h){return h.reduce(function(n,t){return n+dominoPips(t);},0);}),best=Math.min.apply(null,totals),winners=[];
totals.forEach(function(n,p){if(n===best)winners.push(p);});
return{type:winners.length===1?"win":"draw",winner:winners.length===1?winners[0]:null,pips:totals};
}
function applyDominoOpening(state,tileId,player){
if(!state||state.outcome||state.chain.length)throw new Error("Начальная костяшка уже выставлена");
if(player!==state.currentPlayer)throw new Error("Сейчас ход другого игрока");
if(tileId!==state.openingTileId)throw new Error("Первым выставляется старший дубль или старшая костяшка");
var hand=state.hands[player],idx=hand.findIndex(function(t){return t.id===tileId;});if(idx<0)throw new Error("Костяшка отсутствует в руке");
var hands=state.hands.map(function(h){return h.slice();});var tile=hands[player].splice(idx,1)[0];
return{version:1,kind:"domino",playerCount:state.playerCount,hands:hands,drawPile:state.drawPile.slice(),chain:[tile],currentPlayer:(player+1)%state.playerCount,openingTileId:state.openingTileId,passes:0,turns:1,outcome:hands[player].length===0?{type:"win",winner:player,pips:hands.map(function(h){return h.reduce(function(n,t){return n+dominoPips(t);},0);})}:null};
}
function applyDominoPlace(state,tileId,side,player){
if(!state||state.outcome)throw new Error("Партия уже завершена");
if(player!==state.currentPlayer)throw new Error("Сейчас ход другого игрока");
if(side!=="left"&&side!=="right")throw new Error("Сторона должна быть left или right");
var legal=dominoLegalMoves(state,player);if(!legal.some(function(m){return m.tileId===tileId&&m.side===side;}))throw new Error("Костяшка не подходит к выбранному краю");
var hands=state.hands.map(function(h){return h.slice();}),idx=hands[player].findIndex(function(t){return t.id===tileId;}),tile=hands[player].splice(idx,1)[0],chain=state.chain.map(function(t){return{id:t.id,a:t.a,b:t.b};});
if(side==="left"){if(tile.b===chain[0].a)chain.unshift(tile);else chain.unshift({id:tile.id,a:tile.b,b:tile.a});}
else{if(tile.a===chain[chain.length-1].b)chain.push(tile);else chain.push({id:tile.id,a:tile.b,b:tile.a});}
var outcome=hands[player].length===0?{type:"win",winner:player,pips:hands.map(function(h){return h.reduce(function(n,t){return n+dominoPips(t);},0);})}:null;
return{version:1,kind:"domino",playerCount:state.playerCount,hands:hands,drawPile:state.drawPile.slice(),chain:chain,currentPlayer:outcome?player:(player+1)%state.playerCount,openingTileId:state.openingTileId,passes:0,turns:state.turns+1,outcome:outcome};
}
function applyDominoDraw(state,player){
if(!state||state.outcome)throw new Error("Партия уже завершена");
if(player!==state.currentPlayer)throw new Error("Сейчас ход другого игрока");
if(!state.chain.length)throw new Error("Сначала выставьте начальную костяшку");
if(dominoLegalMoves(state,player).length)throw new Error("Сначала используйте подходящую костяшку");
if(!state.drawPile.length)throw new Error("Костяшек для добора больше нет — можно пропустить ход");
var hands=state.hands.map(function(h){return h.slice();}),drawPile=state.drawPile.slice(),tile=drawPile.shift();hands[player].push(tile);
return{version:1,kind:"domino",playerCount:state.playerCount,hands:hands,drawPile:drawPile,chain:state.chain.map(function(t){return{id:t.id,a:t.a,b:t.b};}),currentPlayer:player,openingTileId:state.openingTileId,passes:0,turns:state.turns, outcome:null};
}
function applyDominoPass(state,player){
if(!state||state.outcome)throw new Error("Партия уже завершена");
if(player!==state.currentPlayer)throw new Error("Сейчас ход другого игрока");
if(!state.chain.length||state.drawPile.length||dominoLegalMoves(state,player).length)throw new Error("Пропускать ход пока нельзя");
var passes=state.passes+1,outcome=passes>=state.playerCount?dominoOutcome(state.hands,state.playerCount):null;
return{version:1,kind:"domino",playerCount:state.playerCount,hands:state.hands.map(function(h){return h.slice();}),drawPile:[],chain:state.chain.map(function(t){return{id:t.id,a:t.a,b:t.b};}),currentPlayer:outcome?player:(player+1)%state.playerCount,openingTileId:state.openingTileId,passes:passes,turns:state.turns+1,outcome:outcome};
}


var LUDO_PATH=[[6,0],[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0]];
var LUDO_HOME=[[[7,1],[7,2],[7,3],[7,4],[7,5]],[[1,7],[2,7],[3,7],[4,7],[5,7]],[[7,13],[7,12],[7,11],[7,10],[7,9]],[[13,7],[12,7],[11,7],[10,7],[9,7]]];
var LUDO_BASE=[[[1,1],[1,4],[4,1],[4,4]],[[1,10],[1,13],[4,10],[4,13]],[[10,10],[10,13],[13,10],[13,13]],[[10,1],[10,4],[13,1],[13,4]]];
var LUDO_COLORS=["#22d3ee","#f59e0b","#a78bfa","#4ade80"],LUDO_NAMES=["Голубые","Золотые","Фиолетовые","Зелёные"];
function ludoCoord(player,progress,token){
if(progress<0)return LUDO_BASE[player][token];
if(progress>=57)return[7,7];
if(progress>=52)return LUDO_HOME[player][Math.min(5,progress-52)];
return LUDO_PATH[(LUDO_STARTS[player]+progress)%52];
}

function mountDomino(){
var W=typeof window!=="undefined"?window:null,D=W&&W.document;if(!W||!D)return false;
var stage=D.getElementById("stage");if(!stage)return false;
var nav=D.getElementById("umPortalNav");if(nav)nav.hidden=true;D.body.classList.remove("um-portal-on");
var playerCount=2,mode="draw",state=createDominoState(playerCount),selectedTileId=null;
function reset(){state=createDominoState(playerCount);if(mode==="block")state.drawPile=[];selectedTileId=null;}
function node(tag,cls,txt){var e=D.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
function render(){
stage.innerHTML="";
var root=node("section","um-family-board-screen um-domino-screen");
var top=node("div","um-fbg-top"),back=node("button","um-fbg-back","← Семейный клуб");back.type="button";back.addEventListener("click",function(){if(W.Screens&&W.Screens.family)W.Screens.family();});top.appendChild(back);top.appendChild(node("span","um-fbg-status","● ЛОКАЛЬНО · 2–4 ИГРОКА"));root.appendChild(top);
root.appendChild(node("h1","um-fbg-title","Домино"));
var status=state.outcome?(state.outcome.type==="draw"?"🤝 Ничья по очкам!":"🏆 Победил игрок "+(state.outcome.winner+1)+"!"):(state.chain.length?"Ход игрока "+(state.currentPlayer+1):"Начинает игрок "+(state.currentPlayer+1));
root.appendChild(node("p","um-fbg-turn",status));
var settings=node("div","um-domino-settings");
var playersLabel=node("label","","Игроков: "),players=node("select","");
for(var n=2;n<=4;n++){var po=node("option","",String(n));po.value=String(n);if(n===playerCount)po.selected=true;players.appendChild(po);}
players.disabled=state.turns>0;players.addEventListener("change",function(){playerCount=Number(players.value);reset();render();});playersLabel.appendChild(players);settings.appendChild(playersLabel);
var modeLabel=node("label","","Правила: "),modeSelect=node("select","");
[["draw","Добор"],["block","Блок"].forEach?null:null].filter(Boolean);
var modeOptions=[["draw","Добор"],["block","Блок"]];
modeOptions.forEach(function(v){var o=node("option","",v[1]);o.value=v[0];if(mode===v[0])o.selected=true;modeSelect.appendChild(o);});
modeSelect.disabled=state.turns>0;modeSelect.addEventListener("change",function(){mode=modeSelect.value;reset();render();});modeLabel.appendChild(modeSelect);settings.appendChild(modeLabel);root.appendChild(settings);
var scores=node("div","um-domino-scores");
for(var p=0;p<state.playerCount;p++){var score=node("div","um-domino-score"+(p===state.currentPlayer&&!state.outcome?" active":""));score.appendChild(node("b","","Игрок "+(p+1)));score.appendChild(node("small","",state.hands[p].length+" костяшек"));if(state.outcome&&state.outcome.pips)score.appendChild(node("small",""," · "+state.outcome.pips[p]+" очков"));scores.appendChild(score);}
root.appendChild(scores);
var chainBox=node("div","um-domino-chain-wrap");chainBox.setAttribute("aria-label","Цепочка домино");
if(!state.chain.length){chainBox.appendChild(node("p","um-fbg-help","Цепочка пока пуста. Первым выставляется старший дубль или старшая костяшка."));}
else{var chain=node("div","um-domino-chain");state.chain.forEach(function(t){var tile=node("div","um-domino-tile");tile.appendChild(node("span","",String(t.a)));tile.appendChild(node("i","",""));tile.appendChild(node("span","",String(t.b)));chain.appendChild(tile);});chainBox.appendChild(chain);var ends=node("div","um-domino-ends");ends.appendChild(node("span","","Левый край: "+state.chain[0].a));ends.appendChild(node("span","","Правый край: "+state.chain[state.chain.length-1].b));chainBox.appendChild(ends);}
root.appendChild(chainBox);
var handBox=node("div","um-domino-hand-wrap");
handBox.appendChild(node("h2","um-domino-subtitle",state.outcome?"Партия завершена":"Рука игрока "+(state.currentPlayer+1)));
var hand=node("div","um-domino-hand");
var currentHand=state.hands[state.currentPlayer],legal=state.chain.length?dominoLegalMoves(state,state.currentPlayer):[];
currentHand.forEach(function(t){
var playable=state.chain.length?legal.some(function(m){return m.tileId===t.id;}):t.id===state.openingTileId;
var tile=node("button","um-domino-hand-tile"+(playable?" playable":"")+(selectedTileId===t.id?" selected":""),t.a+" | "+t.b);tile.type="button";tile.disabled=!!state.outcome||!playable;tile.setAttribute("aria-label","Костяшка "+t.a+" и "+t.b+(playable?", можно сыграть":""));
tile.addEventListener("click",function(){if(!state.chain.length){try{state=applyDominoOpening(state,t.id,state.currentPlayer);selectedTileId=null;render();}catch(e){if(W.toast)W.toast(e.message);}return;}var moves=legal.filter(function(m){return m.tileId===t.id;});if(moves.length===1){try{state=applyDominoPlace(state,t.id,moves[0].side,state.currentPlayer);selectedTileId=null;render();}catch(e){if(W.toast)W.toast(e.message);}}else{selectedTileId=selectedTileId===t.id?null:t.id;render();}});
hand.appendChild(tile);
});
if(!currentHand.length)hand.appendChild(node("p","um-fbg-help","В руке нет костяшек."));
handBox.appendChild(hand);
if(selectedTileId){var moves=legal.filter(function(m){return m.tileId===selectedTileId;}),choose=node("div","um-domino-side-choice");choose.appendChild(node("span","","Куда поставить?"));moves.forEach(function(m){var b=node("button","um-portal-btn primary",m.side==="left"?"← Слева":"Справа →");b.type="button";b.addEventListener("click",function(){try{state=applyDominoPlace(state,selectedTileId,m.side,state.currentPlayer);selectedTileId=null;render();}catch(e){if(W.toast)W.toast(e.message);}});choose.appendChild(b);});handBox.appendChild(choose);}
root.appendChild(handBox);
var actions=node("div","um-fbg-actions");
if(!state.outcome&&!state.chain.length){var open=node("button","um-portal-btn primary","Выложить начальную костяшку · "+state.openingTileId);open.type="button";open.addEventListener("click",function(){try{state=applyDominoOpening(state,state.openingTileId,state.currentPlayer);render();}catch(e){if(W.toast)W.toast(e.message);}});actions.appendChild(open);}
else if(!state.outcome&&!legal.length){
if(mode==="draw"&&state.drawPile.length){var draw=node("button","um-portal-btn primary","Взять костяшку · осталось "+state.drawPile.length);draw.type="button";draw.addEventListener("click",function(){try{state=applyDominoDraw(state,state.currentPlayer);selectedTileId=null;render();}catch(e){if(W.toast)W.toast(e.message);}});actions.appendChild(draw);}
else{var pass=node("button","um-portal-btn primary","Пропустить ход");pass.type="button";pass.addEventListener("click",function(){try{state=applyDominoPass(state,state.currentPlayer);selectedTileId=null;render();}catch(e){if(W.toast)W.toast(e.message);}});actions.appendChild(pass);}
}
var restart=node("button","um-portal-btn","↻ Новая партия");restart.type="button";restart.addEventListener("click",function(){reset();render();});actions.appendChild(restart);root.appendChild(actions);
var help=state.outcome?"Победитель определяется по пустой руке; если партия заблокирована — выигрывает игрок с наименьшей суммой очков.":!state.chain.length?"Найдите подсвеченную начальную костяшку и выставьте её.":legal.length?"Выберите подходящую костяшку. Если она подходит к обоим краям, выберите сторону.":mode==="draw"&&state.drawPile.length?"Подходящих костяшек нет — берите из запаса, пока не появится ход.":"Подходящих костяшек нет, запас пуст — пропустите ход.";
root.appendChild(node("p","um-fbg-help",help));
var counts=node("p","um-domino-stock","В запасе: "+state.drawPile.length+" · Ход сделан: "+state.turns);root.appendChild(counts);
stage.appendChild(root);stage.scrollTop=0;
}
render();return true;
}

function mountLudo(){
var W=typeof window!=="undefined"?window:null,D=W&&W.document;if(!W||!D)return false;
var stage=D.getElementById("stage");if(!stage)return false;
var nav=D.getElementById("umPortalNav");if(nav)nav.hidden=true;D.body.classList.remove("um-portal-on");
var state=ludoInitial(2),playerCount=2,bonusSix=true,bonusCapture=true;
function node(tag,cls,txt){var e=D.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
function render(){
stage.innerHTML="";
var root=node("section","um-family-board-screen um-ludo-screen");
var top=node("div","um-fbg-top"),back=node("button","um-fbg-back","← Семейный клуб");back.type="button";back.addEventListener("click",function(){if(W.Screens&&W.Screens.family)W.Screens.family();});top.appendChild(back);top.appendChild(node("span","um-fbg-status","● ЛОКАЛЬНО · 2–4 ИГРОКА"));root.appendChild(top);
root.appendChild(node("h1","um-fbg-title","Лудо"));
var status=state.outcome?"🏆 Победили "+LUDO_NAMES[state.outcome.winner]+"!": "Ход: "+LUDO_NAMES[state.currentPlayer]+(state.pendingRoll!==null?" · выпало "+state.pendingRoll:" · бросьте кубик");
root.appendChild(node("p","um-fbg-turn",status));
var controls=node("div","um-ludo-settings");
var countLabel=node("label","","Игроков: "),count=node("select","");
for(var n=2;n<=4;n++){var opt=node("option","",String(n));opt.value=String(n);if(n===playerCount)opt.selected=true;count.appendChild(opt);}
count.disabled=state.turns>0;count.addEventListener("change",function(){playerCount=Number(count.value);state=ludoInitial(playerCount,{bonusOnSix:bonusSix,bonusOnCapture:bonusCapture});render();});countLabel.appendChild(count);controls.appendChild(countLabel);
var six=node("label","um-ludo-check"),sixInput=node("input","");sixInput.type="checkbox";sixInput.checked=bonusSix;sixInput.disabled=state.turns>0;sixInput.addEventListener("change",function(){bonusSix=sixInput.checked;state=ludoInitial(playerCount,{bonusOnSix:bonusSix,bonusOnCapture:bonusCapture});render();});six.appendChild(sixInput);six.appendChild(node("span","","Бонус за 6"));controls.appendChild(six);
var capture=node("label","um-ludo-check"),captureInput=node("input","");captureInput.type="checkbox";captureInput.checked=bonusCapture;captureInput.disabled=state.turns>0;captureInput.addEventListener("change",function(){bonusCapture=captureInput.checked;state=ludoInitial(playerCount,{bonusOnSix:bonusSix,bonusOnCapture:bonusCapture});render();});capture.appendChild(captureInput);capture.appendChild(node("span","","Бонус за выбивание"));controls.appendChild(capture);root.appendChild(controls);
var board=node("div","um-ludo-board");board.setAttribute("role","grid");board.setAttribute("aria-label","Поле Лудо с четырьмя базами и центральным финишем");
var cells=[];
for(var rr=0;rr<15;rr++)for(var cc=0;cc<15;cc++){
var cell=node("div","um-ludo-cell");cell.setAttribute("role","gridcell");
if(rr<6&&cc<6)cell.classList.add("base","base-0");
else if(rr<6&&cc>8)cell.classList.add("base","base-1");
else if(rr>8&&cc>8)cell.classList.add("base","base-2");
else if(rr>8&&cc<6)cell.classList.add("base","base-3");
if(rr===7&&cc===7)cell.classList.add("finish");
if(LUDO_PATH.some(function(p){return p[0]===rr&&p[1]===cc;}))cell.classList.add("track");
for(var hp=0;hp<4;hp++)if(LUDO_HOME[hp].some(function(p){return p[0]===rr&&p[1]===cc;}))cell.classList.add("home-lane","home-"+hp);
if(LUDO_SAFE.some(function(idx){var p=LUDO_PATH[idx];return p[0]===rr&&p[1]===cc;}))cell.classList.add("safe");
cells.push(cell);board.appendChild(cell);
}
function cellAt(coord){return cells[coord[0]*15+coord[1]];}
for(var p=0;p<playerCount;p++)for(var k=0;k<4;k++){
var progress=state.tokens[p][k],coord=ludoCoord(p,progress,k),legal=p===state.currentPlayer&&state.pendingRoll!==null&&ludoLegalMoves(state).indexOf(k)>=0;
var token=node("button","um-ludo-token p"+p+(legal?" legal":"")+(progress===57?" finished":""),String(k+1));token.type="button";token.style.setProperty("--token-color",LUDO_COLORS[p]);token.setAttribute("aria-label",LUDO_NAMES[p]+", фишка "+(k+1)+(progress<0?", в базе":", позиция "+(progress+1))+(legal?", доступный ход":""));
token.disabled=!legal||!!state.outcome;
token.addEventListener("click",function(player,index){return function(){try{state=applyLudoMove(state,index,player);render();}catch(e){if(W.toast)W.toast(e.message);}};}(p,k));
cellAt(coord).appendChild(token);
}
root.appendChild(board);
var actions=node("div","um-fbg-actions"),roll=node("button","um-portal-btn primary","🎲 Бросить кубик");roll.type="button";roll.disabled=!!state.outcome||state.pendingRoll!==null;roll.addEventListener("click",function(){try{state=applyLudoRoll(state,1+Math.floor(Math.random()*6));render();}catch(e){if(W.toast)W.toast(e.message);}});actions.appendChild(roll);
var reset=node("button","um-portal-btn","↻ Новая партия");reset.type="button";reset.addEventListener("click",function(){state=ludoInitial(playerCount,{bonusOnSix:bonusSix,bonusOnCapture:bonusCapture});render();});actions.appendChild(reset);root.appendChild(actions);
var hint=state.outcome?"Партия завершена. Начните новую, чтобы сыграть ещё раз.":state.pendingRoll!==null?(ludoLegalMoves(state).length?"Выберите подсвеченную фишку.":"Нет доступного хода — очередь перейдёт автоматически."):"Выведите фишку из базы шестёркой. На безопасных клетках соперник не может вас выбить. Для финиша нужно точное число.";
root.appendChild(node("p","um-fbg-help",hint));
var legend=node("div","um-ludo-legend");for(var q=0;q<playerCount;q++){var li=node("span","");li.style.setProperty("--token-color",LUDO_COLORS[q]);li.textContent=LUDO_NAMES[q];legend.appendChild(li);}root.appendChild(legend);
stage.appendChild(root);stage.scrollTop=0;
}
render();return true;
}

function mountSnakesLadders(){
var W=typeof window!=="undefined"?window:null,D=W&&W.document;if(!W||!D)return false;
var stage=D.getElementById("stage");if(!stage)return false;var nav=D.getElementById("umPortalNav");if(nav)nav.hidden=true;D.body.classList.remove("um-portal-on");
var state=snakesInitial(2),colors=["#22d3ee","#f59e0b","#a78bfa","#4ade80"];
function node(tag,cls,txt){var e=D.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
function render(){
stage.innerHTML="";var root=node("section","um-family-board-screen um-snakes-screen");
var top=node("div","um-fbg-top"),back=node("button","um-fbg-back","← Семейный клуб");back.type="button";back.addEventListener("click",function(){if(W.Screens&&W.Screens.family)W.Screens.family();});top.appendChild(back);top.appendChild(node("span","um-fbg-status","● ЛОКАЛЬНО · 2–4 ИГРОКА"));root.appendChild(top);
root.appendChild(node("h1","um-fbg-title","Змеи и лестницы"));
var status=state.outcome?"🏆 Победил игрок "+(state.outcome.winner+1)+"!": "Ход игрока "+(state.currentPlayer+1)+(state.lastRoll?" · выпало "+state.lastRoll:" · брось кубик");root.appendChild(node("p","um-fbg-turn",status));
var settings=node("label","um-snakes-settings","Игроков: "),select=node("select","");for(var n=2;n<=4;n++){var opt=node("option","",String(n));opt.value=String(n);if(n===state.playerCount)opt.selected=true;select.appendChild(opt);}select.disabled=state.turns>0;select.addEventListener("change",function(){state=snakesInitial(Number(select.value));render();});settings.appendChild(select);root.appendChild(settings);
var board=node("div","um-snakes-board");board.setAttribute("role","grid");board.setAttribute("aria-label","Игровое поле от 1 до 100");
for(var row=0;row<10;row++)for(var col=0;col<10;col++){
var num=row%2===0?100-row*10-col:91-row*10+col,cell=node("div","um-snakes-cell"+(SNAKES_LADDERS[num]?(SNAKES_LADDERS[num]>num?" ladder":" snake"):""));cell.setAttribute("role","gridcell");cell.setAttribute("data-square",String(num));cell.appendChild(node("span","um-snakes-number",String(num)));
var tokens=node("span","um-snakes-tokens");state.positions.forEach(function(pos,p){if(pos===num)tokens.appendChild(node("i","um-snakes-token",""+(p+1)));});cell.appendChild(tokens);
if(SNAKES_LADDERS[num])cell.appendChild(node("small","um-snakes-jump",SNAKES_LADDERS[num]>num?"↗ "+SNAKES_LADDERS[num]:"↘ "+SNAKES_LADDERS[num]));board.appendChild(cell);
}
root.appendChild(board);
var actions=node("div","um-fbg-actions"),roll=node("button","um-portal-btn primary","🎲 Бросить кубик");roll.type="button";roll.disabled=!!state.outcome;roll.addEventListener("click",function(){try{state=applySnakesRoll(state,1+Math.floor(Math.random()*6));render();}catch(e){if(W.toast)W.toast(e.message);}});actions.appendChild(roll);
var reset=node("button","um-portal-btn","↻ Новая партия");reset.type="button";reset.addEventListener("click",function(){state=snakesInitial(state.playerCount);render();});actions.appendChild(reset);root.appendChild(actions);
var help=state.lastMove?"Игрок "+(state.lastMove.player+1)+": "+state.lastMove.from+" + "+state.lastMove.roll+" → "+state.lastMove.to+(state.lastMove.jump?(state.lastMove.jump.type==="ladder"?" · лестница вверх":" · змея вниз"):"")+".":"Двигайтесь от 1 к 100. Лестницы поднимают, змеи возвращают назад. Для победы нужно попасть ровно на клетку 100.";
root.appendChild(node("p","um-fbg-help",help));stage.appendChild(root);stage.scrollTop=0;
}
render();return true;
}
function mountBoardGame(kind){
var W=typeof window!=="undefined"?window:null,D=W&&W.document;if(!W||!D)return false;
var stage=D.getElementById("stage");if(!stage)return false;
var reversi=kind==="reversi",state=reversi?reversiInitial():gomokuInitial(15);
var nav=D.getElementById("umPortalNav");if(nav)nav.hidden=true;D.body.classList.remove("um-portal-on");
function node(tag,cls,txt){var e=D.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
function back(){if(W.Screens&&W.Screens.family)W.Screens.family();}
function render(){
stage.innerHTML="";var root=node("section","um-family-board-screen "+(reversi?"um-reversi":"um-gomoku"));
var top=node("div","um-fbg-top"),bk=node("button","um-fbg-back","← Семейный клуб");bk.type="button";bk.addEventListener("click",back);top.appendChild(bk);top.appendChild(node("span","um-fbg-status",reversi?"● ЛОКАЛЬНО · 8×8":"● ЛОКАЛЬНО · FREESTYLE · 15×15"));root.appendChild(top);
root.appendChild(node("h1","um-fbg-title",reversi?"Реверси":"Гомоку"));
var status=state.outcome?(state.outcome.type==="draw"?"Ничья! Поле заполнено.":reversi?(state.outcome.winner?"Победил игрок "+state.outcome.winner+"!":"Ничья по количеству фишек!"):"Победил игрок "+state.outcome.winner+"!"):(reversi&&state.passes?"Игрок "+(state.currentPlayer===1?2:1)+" пропускает ход · ход игрока "+state.currentPlayer:"Ход игрока "+state.currentPlayer);
root.appendChild(node("p","um-fbg-turn",status));
if(reversi){var sc=reversiScore(state.board),scores=node("div","um-fbg-scores");scores.appendChild(node("b","p1","Игрок 1 · "+sc[1]));scores.appendChild(node("b","p2","Игрок 2 · "+sc[2]));root.appendChild(scores);}
var board=node("div","um-fbg-board "+(reversi?"rev":"gom"));board.style.setProperty("--board-size",state.size);var legal=reversi?reversiLegalMoves(state):[];
for(var r=0;r<state.size;r++)for(var c=0;c<state.size;c++){
var v=state.board[r][c],isLegal=reversi&&legal.some(function(p){return p[0]===r&&p[1]===c;}),cell=node("button","um-fbg-cell"+(v?" p"+v:"")+(isLegal?" legal":""));
cell.type="button";cell.setAttribute("aria-label","Строка "+(r+1)+", столбец "+(c+1)+(v?", игрок "+v:" пусто"));cell.disabled=!!state.outcome||!!v|| (reversi&&!isLegal);
if(reversi)cell.addEventListener("click",function(row,col){return function(){try{state=applyReversiMove(state,row,col,state.currentPlayer);render();}catch(e){if(W.toast)W.toast(e.message);}};}(r,c));
else cell.addEventListener("click",function(row,col){return function(){try{state=applyGomokuMove(state,row,col,state.currentPlayer);render();}catch(e){if(W.toast)W.toast(e.message);}};}(r,c));
board.appendChild(cell);
}
root.appendChild(board);
var actions=node("div","um-fbg-actions"),reset=node("button","um-portal-btn primary","↻ Новая партия");reset.type="button";reset.addEventListener("click",function(){state=reversi?reversiInitial():gomokuInitial(15);render();});actions.appendChild(reset);
root.appendChild(actions);
root.appendChild(node("p","um-fbg-help",reversi?"Ставьте фишку так, чтобы заключить одну или несколько фишек соперника между своими. Если ходов нет, очередь автоматически переходит.":"Два игрока по очереди ставят камни на пересечения сетки. Побеждает тот, кто первым соберёт пять или более камней подряд."));
stage.appendChild(root);stage.scrollTop=0;
}
render();return true;
}
return{
reversiInitial:reversiInitial,reversiFlips:reversiFlips,reversiLegalMoves:reversiLegalMoves,applyReversiMove:applyReversiMove,reversiScore:reversiScore,
gomokuInitial:gomokuInitial,applyGomokuMove:applyGomokuMove,gomokuWinner:gomokuWinner,
snakesInitial:snakesInitial,applySnakesRoll:applySnakesRoll,
ludoInitial:ludoInitial,ludoSquare:ludoSquare,ludoLegalMoves:ludoLegalMoves,applyLudoRoll:applyLudoRoll,applyLudoMove:applyLudoMove,
createDominoState:createDominoState,dominoLegalMoves:dominoLegalMoves,applyDominoOpening:applyDominoOpening,applyDominoPlace:applyDominoPlace,applyDominoDraw:applyDominoDraw,applyDominoPass:applyDominoPass,
startReversi:function(){return mountBoardGame("reversi");},startGomoku:function(){return mountBoardGame("gomoku");},
startSnakesLadders:mountSnakesLadders,startLudo:mountLudo,startDomino:mountDomino
};
});
