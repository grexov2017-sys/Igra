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
 var root=E("div","card rise"),bar=E("div","chips"),status=E("div","task"),grid=E("div","um-ttt-grid"),actions=E("div","row mt10");
 bar.appendChild(E("span","chip acc","⭕ Крестики-нолики"));bar.appendChild(E("span","chip",S.mode==="local"?"Два игрока":"Против ИИ"));
 root.appendChild(bar);root.appendChild(status);grid.setAttribute("role","group");grid.setAttribute("aria-label","Поле крестики-нолики");
 function finish(){var w=winner(S.board);if(!w)return false;S.done=true;status.textContent=w==="draw"?"🤝 Ничья!":(w==="X"?"❌ Крестики":"⭕ Нолики")+" победили!";if(w!=="draw")Play.win("Победная линия собрана.");else Play.win("Поле заполнено без победной линии.");return true;}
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
})();
