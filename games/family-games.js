(function(root,factory){
"use strict";
var api=factory();
if(typeof module==="object"&&module.exports)module.exports=api;
if(root)root.FamilyGames=api;
})(typeof window!=="undefined"?window:globalThis,function(){
"use strict";
function createConnectFourState(){
return{version:1,rows:6,cols:7,board:Array.from({length:6},function(){return Array(7).fill(0);}),currentPlayer:1,moves:0,outcome:null};
}
function getLegalMoves(state){
if(!state||state.outcome)return[];
var out=[];for(var c=0;c<state.cols;c++)if(state.board[0][c]===0)out.push(c);return out;
}
function hasFour(board,row,col,player){
var dirs=[[0,1],[1,0],[1,1],[1,-1]];
return dirs.some(function(d){
var n=1;
for(var sign of [-1,1]){
var r=row+d[0]*sign,c=col+d[1]*sign;
while(r>=0&&r<6&&c>=0&&c<7&&board[r][c]===player){n++;r+=d[0]*sign;c+=d[1]*sign;}
}
return n>=4;
});
}
function applyConnectFourMove(state,column,player){
if(!state||state.outcome)throw new Error("Партия уже завершена");
if(player!==state.currentPlayer)throw new Error("Сейчас ход другого игрока");
if(!Number.isInteger(column)||column<0||column>=state.cols||!getLegalMoves(state).includes(column))throw new Error("Недопустимый столбец");
var next={version:1,rows:6,cols:7,board:state.board.map(function(row){return row.slice();}),currentPlayer:state.currentPlayer,moves:state.moves+1,outcome:null};
var row=-1;for(var r=5;r>=0;r--)if(next.board[r][column]===0){row=r;break;}
if(row<0)throw new Error("Столбец заполнен");
next.board[row][column]=player;
if(hasFour(next.board,row,column,player))next.outcome={type:"win",winner:player};
else if(next.moves===42)next.outcome={type:"draw",winner:null};
else next.currentPlayer=player===1?2:1;
return next;
}
function startConnectFour(){
var W=typeof window!=="undefined"?window:null,D=W&&W.document;
if(!W||!D)return false;
var stage=D.getElementById("stage");if(!stage)return false;
var nav=D.getElementById("umPortalNav");if(nav)nav.hidden=true;
D.body.classList.remove("um-portal-on");
var state=createConnectFourState();
function node(tag,cls,text){var n=D.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}
function render(){
stage.innerHTML="";
var root=node("section","um-c4-screen");
var top=node("div","um-c4-top");
var back=node("button","um-c4-back","← Семейный клуб");back.type="button";back.addEventListener("click",function(){if(W.Screens&&W.Screens.family)W.Screens.family();});
top.appendChild(back);top.appendChild(node("span","um-c4-offline","● ЛОКАЛЬНАЯ ИГРА · БЕЗ ИНТЕРНЕТА"));root.appendChild(top);
root.appendChild(node("h1","um-c4-title","Четыре в ряд"));
var status=state.outcome?(state.outcome.type==="draw"?"Ничья! Поле заполнено.":"Победил игрок "+state.outcome.winner+"!"):"Ход игрока "+state.currentPlayer;
root.appendChild(node("p","um-c4-status",status));
var board=node("div","um-c4-board");board.setAttribute("role","group");board.setAttribute("aria-label","Поле игры четыре в ряд");
for(var r=0;r<6;r++)for(var c=0;c<7;c++){
var cell=node("button","um-c4-cell"+(state.board[r][c]?" p"+state.board[r][c]:""));
cell.type="button";cell.setAttribute("aria-label","Строка "+(r+1)+", столбец "+(c+1)+(state.board[r][c]?", игрок "+state.board[r][c]:" пусто"));
cell.disabled=!!state.outcome||state.board[0][c]!==0;
cell.addEventListener("click",function(col){return function(){try{state=applyConnectFourMove(state,col,state.currentPlayer);render();}catch(e){if(W.toast)W.toast(e.message);}};}(c));
board.appendChild(cell);
}
root.appendChild(board);
var actions=node("div","um-c4-actions");
var reset=node("button","um-portal-btn primary","↻ Новая партия");reset.type="button";reset.addEventListener("click",function(){state=createConnectFourState();render();});actions.appendChild(reset);
var help=node("p","um-c4-help","Два игрока ходят по очереди на одном устройстве. Побеждает тот, кто первым соберёт четыре фишки по горизонтали, вертикали или диагонали.");actions.appendChild(help);
root.appendChild(actions);stage.appendChild(root);stage.scrollTop=0;
}
render();return true;
}
return{createConnectFourState:createConnectFourState,getLegalMoves:getLegalMoves,applyConnectFourMove:applyConnectFourMove,startConnectFour:startConnectFour};
});
