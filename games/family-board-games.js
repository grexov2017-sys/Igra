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
startReversi:function(){return mountBoardGame("reversi");},startGomoku:function(){return mountBoardGame("gomoku");}
};
});
