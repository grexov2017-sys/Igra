(function(root,factory){
"use strict";var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.FamilyDotsBoxes=api;
})(typeof window!=="undefined"?window:globalThis,function(){
"use strict";
function createState(size){if(size==null)size=4;if(!Number.isInteger(size)||size<2||size>6)throw new Error("Размер поля должен быть от 2 до 6");return{version:1,kind:"dots-boxes",size:size,h:Array.from({length:size+1},function(){return Array(size).fill(0);}),v:Array.from({length:size},function(){return Array(size+1).fill(0);}),owners:Array.from({length:size},function(){return Array(size).fill(0);}),currentPlayer:1,moves:0,scores:{1:0,2:0},outcome:null};}
function edgeCount(s){var n=0;s.h.forEach(function(r){r.forEach(function(x){if(x)n++;});});s.v.forEach(function(r){r.forEach(function(x){if(x)n++;});});return n;}
function legalMoves(s){if(!s||s.outcome)return[];var out=[];for(var r=0;r<=s.size;r++)for(var c=0;c<s.size;c++)if(!s.h[r][c])out.push({type:"h",row:r,col:c});for(var y=0;y<s.size;y++)for(var x=0;x<=s.size;x++)if(!s.v[y][x])out.push({type:"v",row:y,col:x});return out;}
function boxComplete(s,r,c){return !!(s.h[r][c]&&s.h[r+1][c]&&s.v[r][c]&&s.v[r][c+1]);}
function applyMove(s,move,player){
if(!s||s.outcome)throw new Error("Партия уже завершена");
if(player!==1&&player!==2)throw new Error("Неизвестный игрок");
if(player!==s.currentPlayer)throw new Error("Сейчас ход другого игрока");
if(!move||!["h","v"].includes(move.type)||!Number.isInteger(move.row)||!Number.isInteger(move.col))throw new Error("Некорректное ребро");
var r=move.row,c=move.col,limit=move.type==="h"?(r>=0&&r<=s.size&&c>=0&&c<s.size):(r>=0&&r<s.size&&c>=0&&c<=s.size);
if(!limit)throw new Error("Ребро вне поля");
var edges=move.type==="h"?s.h:s.v;if(edges[r][c])throw new Error("Это ребро уже занято");
var h=s.h.map(function(row){return row.slice();}),v=s.v.map(function(row){return row.slice();}),owners=s.owners.map(function(row){return row.slice();});
if(move.type==="h")h[r][c]=player;else v[r][c]=player;
var next={version:1,kind:"dots-boxes",size:s.size,h:h,v:v,owners:owners,currentPlayer:player,moves:s.moves+1,scores:{1:s.scores[1],2:s.scores[2]},outcome:null},claimed=[];
var candidates=move.type==="h"?[[r-1,c],[r,c]]:[[r,c-1],[r,c]];
candidates.forEach(function(p){var br=p[0],bc=p[1];if(br>=0&&br<s.size&&bc>=0&&bc<s.size&&!owners[br][bc]&&boxComplete(next,br,bc)){owners[br][bc]=player;claimed.push([br,bc]);}});
next.scores[player]+=claimed.length;
var total=2*s.size*(s.size+1);
if(next.moves===total){next.outcome={type:"finished",scores:{1:next.scores[1],2:next.scores[2]},winner:next.scores[1]===next.scores[2]?null:next.scores[1]>next.scores[2]?1:2};}
else if(!claimed.length)next.currentPlayer=player===1?2:1;
return next;
}
function start(){
var W=typeof window!=="undefined"?window:null,D=W&&W.document;if(!W||!D)return false;var stage=D.getElementById("stage");if(!stage)return false;
var s=createState(4),nav=D.getElementById("umPortalNav");if(nav)nav.hidden=true;D.body.classList.remove("um-portal-on");
function el(tag,cls,txt){var e=D.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
function render(){
stage.innerHTML="";var root=el("section","um-dots-screen"),top=el("div","um-dots-top"),back=el("button","um-fbg-back","← Семейный клуб");back.type="button";back.addEventListener("click",function(){if(W.Screens&&W.Screens.family)W.Screens.family();});top.appendChild(back);top.appendChild(el("span","um-fbg-status","● ЛОКАЛЬНО · БЕЗ ИНТЕРНЕТА"));root.appendChild(top);
root.appendChild(el("h1","um-fbg-title","Точки и квадраты"));
var status=s.outcome?(s.outcome.winner?"Победил игрок "+s.outcome.winner+"!":"Ничья!"):"Ход игрока "+s.currentPlayer+(s.moves?" · "+s.moves+" / "+(2*s.size*(s.size+1))+" рёбер":"");
root.appendChild(el("p","um-fbg-turn",status));
var score=el("div","um-fbg-scores");score.appendChild(el("b","p1","Игрок 1 · "+s.scores[1]));score.appendChild(el("b","p2","Игрок 2 · "+s.scores[2]));root.appendChild(score);
var board=el("div","um-dots-board");board.style.setProperty("--dots-n",2*s.size+1);
for(var y=0;y<2*s.size+1;y++)for(var x=0;x<2*s.size+1;x++){
var item;
if(y%2===0&&x%2===0)item=el("span","um-dots-dot");
else if(y%2===0){var hr=y/2,hc=(x-1)/2,hp=s.h[hr][hc];item=el("button","um-dots-edge horizontal"+(hp?" p"+hp:""));item.type="button";item.disabled=!!s.outcome||!!hp;item.setAttribute("aria-label","Горизонтальное ребро "+(hr+1)+", "+(hc+1));item.addEventListener("click",function(r0,c0){return function(){try{s=applyMove(s,{type:"h",row:r0,col:c0},s.currentPlayer);render();}catch(e){if(W.toast)W.toast(e.message);}};}(hr,hc));}
else if(x%2===0){var vr=(y-1)/2,vc=x/2,vp=s.v[vr][vc];item=el("button","um-dots-edge vertical"+(vp?" p"+vp:""));item.type="button";item.disabled=!!s.outcome||!!vp;item.setAttribute("aria-label","Вертикальное ребро "+(vr+1)+", "+(vc+1));item.addEventListener("click",function(r0,c0){return function(){try{s=applyMove(s,{type:"v",row:r0,col:c0},s.currentPlayer);render();}catch(e){if(W.toast)W.toast(e.message);}};}(vr,vc));}
else{var br=(y-1)/2,bc=(x-1)/2,owner=s.owners[br][bc];item=el("span","um-dots-box"+(owner?" p"+owner:""));}
board.appendChild(item);
}
root.appendChild(board);
var reset=el("button","um-portal-btn primary","↻ Новая партия");reset.type="button";reset.addEventListener("click",function(){s=createState(4);render();});var actions=el("div","um-fbg-actions");actions.appendChild(reset);root.appendChild(actions);
root.appendChild(el("p","um-fbg-help","Соединяйте соседние точки. Замкнув четвёртую сторону квадрата, получите очко и дополнительный ход. Побеждает игрок, закрывший больше квадратов."));
stage.appendChild(root);stage.scrollTop=0;
}
render();return true;
}
return{createState:createState,legalMoves:legalMoves,applyMove:applyMove,boxComplete:boxComplete,edgeCount:edgeCount,start:start};
});
