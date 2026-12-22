(function(){
"use strict";
var W=window,A=W.__UM_DEBUG__;
if(!A||!A.G||!A.Play||A.G.coloring)return;
var CATS=[
{id:"animals",name:"Животные",icon:"🐾",base:["Котёнок","Лисёнок","Сова","Панда","Олень","Енот","Лошадь","Бабочка","Пингвин","Тигр"]},
{id:"nature",name:"Природа",icon:"🌿",base:["Ромашка","Тюльпаны","Дуб","Горы","Водопад","Кактус","Осенний лес","Лотос","Папоротник","Сосна"]},
{id:"space",name:"Космос",icon:"🚀",base:["Ракета","Планета","Спутник","Комета","Космонавт","Галактика","Лунная база","Звёздный корабль","Сатурн","Туманность"]},
{id:"fantasy",name:"Фантазия",icon:"🦄",base:["Дракон","Единорог","Замок","Феникс","Волшебный ключ","Грифон","Русалка","Кристалл","Летающий остров","Магический лес"]},
{id:"sea",name:"Подводный мир",icon:"🐠",base:["Рыбка-клоун","Морская звезда","Черепаха","Дельфин","Осьминог","Кит","Медуза","Коралл","Ракушка","Морской конёк"]},
{id:"transport",name:"Транспорт",icon:"🚗",base:["Автомобиль","Парусник","Поезд","Самолёт","Велосипед","Вертолёт","Воздушный шар","Трамвай","Ракетоплан","Подводная лодка"]},
{id:"food",name:"Еда",icon:"🍓",base:["Клубника","Яблоко","Арбуз","Кекс","Мороженое","Ананас","Пицца","Груша","Вишня","Торт"]},
{id:"city",name:"Города и здания",icon:"🏛️",base:["Маяк","Башня","Домик","Мост","Фонтан","Дворец","Мельница","Музей","Пагода","Небоскрёб"]},
{id:"patterns",name:"Узоры",icon:"🧿",base:["Мандала","Мозаика","Розетка","Спираль","Звёздный узор","Витраж","Орнамент","Снежинка","Калейдоскоп","Геометрия"]},
{id:"people",name:"Персонажи",icon:"🧑‍🚀",base:["Путешественник","Музыкант","Изобретатель","Садовник","Пилот","Художник","Исследователь","Повар","Рыцарь","Астронавт"]}
];
var KEY="umColoring.album.v1",PAINT_KEY="umColoring.paint.v1",N=12,PALETTE=["#f7f0dc","#ef5350","#ffb74d","#fdd835","#66bb6a","#26c6da","#4285f4","#ab47bc","#8d6e63","#37474f"];
var names=["Слоновая кость","Коралловый","Янтарный","Солнечный","Изумрудный","Бирюзовый","Синий","Фиолетовый","Каштановый","Графитовый"];
function read(){try{var x=A.DB.get(KEY,{});return x&&typeof x==="object"?x:{};}catch(e){return{};}}
function write(x){try{A.DB.set(KEY,x);if(A.DB.flushLocal)A.DB.flushLocal();}catch(e){}}
function paints(){try{var x=A.DB.get(PAINT_KEY,{});return x&&typeof x==="object"?x:{};}catch(e){return{};}}
function savePaint(S){try{var all=paints();all[S.cat+":"+S.index]=S.paint.map(function(row){return row.slice();});A.DB.set(PAINT_KEY,all);if(A.DB.flushLocal)A.DB.flushLocal();}catch(e){}}
function loadPaint(cat,index,grid){var saved=paints()[cat+":"+index];if(Array.isArray(saved)&&saved.length===N&&saved.every(function(row){return Array.isArray(row)&&row.length===N;}))return saved.map(function(row){return row.map(function(v){return Math.max(0,Math.min(9,Math.floor(+v||0)));});});return grid.map(function(row){return row.map(function(){return 0;});});}
function progress(){var p=read();CATS.forEach(function(c){var n=+p[c.id];p[c.id]=Math.max(1,Math.min(1000,isFinite(n)?Math.floor(n):1));});return p;}
function rng(seed){var x=seed>>>0;return function(){x=(x+0x6d2b79f5)|0;var t=Math.imul(x^x>>>15,1|x);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}
function seed(cat,index){var s=2166136261;var z=cat+"|"+index;for(var i=0;i<z.length;i++){s^=z.charCodeAt(i);s=Math.imul(s,16777619);}return s>>>0;}
function picture(cat,index){
var r=rng(seed(cat.id,index)),g=[],kind=CATS.indexOf(cat),variant=(index-1)%10;
function ell(x,y,cx,cy,rx,ry){var dx=(x-cx)/rx,dy=(y-cy)/ry;return dx*dx+dy*dy<=1;}
function rect(x,y,l,t,rr,b){return x>=l&&x<=rr&&y>=t&&y<=b;}
function tri(x,y,a,b,c,d,e,f){var den=(d-f)*(a-e)+(e-c)*(b-f);if(!den)return false;var u=((d-f)*(x-e)+(e-c)*(y-f))/den,v=((f-b)*(x-e)+(a-e)*(y-f))/den,w=1-u-v;return u>=0&&v>=0&&w>=0;}
for(var yy=0;yy<N;yy++){var row=[];for(var xx=0;xx<N;xx++){
var x=(xx-5.5)/5.5,y=(yy-5.5)/5.5,v=0,body=false,detail=false,accent=false;
switch(kind){
case 0:
if(variant%3===0){body=ell(x,y,-.05,.12,.62,.48)||ell(x,y,.43,-.28,.34,.34)||tri(x,y,.2,-.48,.28,-.92,.48,-.5)||tri(x,y,.48,-.5,.65,-.88,.72,-.3);detail=ell(x,y,.48,-.32,.05,.06)||ell(x,y,.28,-.32,.04,.05);accent=ell(x,y,-.58,.18,.18,.12);}
else if(variant%3===1){body=ell(x,y,0,.05,.38,.55)||tri(x,y,-.35,-.3,-.05,-.88,.1,-.28)||tri(x,y,.05,-.28,.4,-.78,.35,-.18);detail=ell(x,y,-.12,-.1,.05,.06)||ell(x,y,.16,-.1,.05,.06);accent=rect(x,y,-.1,.45,.12,.9);}
else{body=ell(x,y,-.05,.05,.68,.38)||tri(x,y,.55,.02,.95,-.35,.9,.4);detail=ell(x,y,-.48,-.05,.05,.06);accent=tri(x,y,-.1,-.05,.18,-.55,.3,.1);}
break;
case 1:
if(variant%3===0){var a=Math.atan2(y,x),d=Math.sqrt(x*x+y*y);body=d<.24||d<.72&&Math.cos(a*6)>-.1;detail=rect(x,y,-.07,.15,.07,.95);accent=ell(x,y,-.45,.42,.3,.12)||ell(x,y,.42,.42,.3,.12);}
else if(variant%3===1){body=ell(x,y,0,-.2,.72,.62)||ell(x,y,-.35,-.55,.34,.3)||ell(x,y,.34,-.5,.32,.32);detail=rect(x,y,-.16,.35,.16,.95);accent=ell(x,y,-.48,-.25,.25,.18)||ell(x,y,.46,-.25,.24,.18);}
else{body=y>.25+Math.abs(x)*.55;detail=Math.abs(y-(.78-Math.abs(x)*.9))<.09&&body;accent=ell(x,y,.55,.65,.22,.12);}
break;
case 2:
if(variant%3===0){body=rect(x,y,-.28,-.35,.28,.62)||tri(x,y,-.28,-.35,0,-.95,.28,-.35)||tri(x,y,-.28,.35,-.68,.78,-.2,.58)||tri(x,y,.28,.35,.68,.78,.2,.58);detail=ell(x,y,0,-.05,.14,.14);accent=rect(x,y,-.09,.45,.09,.9);}
else if(variant%3===1){var d2=Math.sqrt(x*x+y*y);body=d2<.58;detail=Math.abs(y-(.18*Math.sin(x*5)))<.07&&d2<.7;accent=d2>.58&&d2<.82&&Math.abs(y)<.22;}
else{var star=Math.abs(x)+Math.abs(y)*.72<.86&&Math.abs(x)+Math.abs(y)*.72>.16;body=star&&Math.abs(x-y)<1.15;detail=ell(x,y,0,0,.14,.14);accent=ell(x,y,.65,-.55,.12,.12)||ell(x,y,-.65,.55,.1,.1);}
break;
case 3:
if(variant%3===0){body=rect(x,y,-.58,-.12,.58,.8)||rect(x,y,-.8,-.52,-.38,.8)||rect(x,y,.38,-.52,.8,.8);detail=rect(x,y,-.12,.25,.12,.8);accent=rect(x,y,-.68,-.82,-.5,-.5)||rect(x,y,.5,-.82,.68,-.5);}
else if(variant%3===1){body=ell(x,y,-.05,.12,.62,.34)||ell(x,y,.45,-.28,.3,.28)||tri(x,y,.2,-.4,.15,-.9,.45,-.42);detail=ell(x,y,.52,-.3,.05,.05);accent=tri(x,y,-.05,-.02,-.7,-.72,.05,.4);}
else{body=Math.abs(x)*.72+Math.abs(y)<.7;detail=Math.abs(x)<.1&&Math.abs(y)<.65;accent=ell(x,y,0,0,.22,.22);}
break;
case 4:
if(variant%3===0){body=ell(x,y,-.08,0,.64,.38)||tri(x,y,.48,0,.95,-.38,.95,.38);detail=ell(x,y,-.48,-.06,.05,.06);accent=tri(x,y,-.1,-.02,.15,-.52,.25,.25);}
else if(variant%3===1){body=ell(x,y,0,-.02,.48,.48)||ell(x,y,-.42,-.45,.2,.18)||ell(x,y,.42,-.45,.2,.18);detail=ell(x,y,-.15,-.08,.05,.05)||ell(x,y,.15,-.08,.05,.05);accent=rect(x,y,-.1,.35,.1,.95)||ell(x,y,-.65,.55,.22,.12)||ell(x,y,.65,.55,.22,.12);}
else{var dd=Math.sqrt(x*x+y*y);body=dd<.42||dd<.8&&Math.abs(Math.sin(Math.atan2(y,x)*4))<.22;detail=ell(x,y,0,0,.18,.18);accent=dd>.5&&dd<.72;}
break;
case 5:
if(variant%3===0){body=rect(x,y,-.72,-.22,.72,.38)||rect(x,y,-.4,-.52,.4,-.2);detail=ell(x,y,-.45,.42,.2,.2)||ell(x,y,.45,.42,.2,.2);accent=rect(x,y,-.3,-.44,.3,-.27);}
else if(variant%3===1){body=rect(x,y,-.82,-.12,.82,.12)||tri(x,y,-.1,-.12,-.95,-.55,.2,-.12)||tri(x,y,.1,-.12,.95,-.55,.1,.08);detail=rect(x,y,-.12,-.7,.12,.7);accent=ell(x,y,0,-.68,.16,.16);}
else{body=tri(x,y,-.78,.05,.78,.05,0,.65)||rect(x,y,-.62,.05,.62,.25);detail=rect(x,y,-.08,-.65,.08,.08);accent=ell(x,y,0,-.55,.18,.18);}
break;
case 6:
if(variant%3===0){body=ell(x,y,0,.08,.52,.62);detail=ell(x,y,-.16,-.05,.05,.05)||ell(x,y,.16,-.05,.05,.05);accent=tri(x,y,-.08,-.52,.08,-.52,0,-.85);}
else if(variant%3===1){body=tri(x,y,-.62,.6,.62,.6,0,-.72)||rect(x,y,-.62,.45,.62,.72);detail=rect(x,y,-.1,.05,.1,.22);accent=ell(x,y,0,-.42,.12,.12);}
else{body=ell(x,y,0,.12,.7,.5);detail=ell(x,y,-.25,.05,.07,.07)||ell(x,y,.25,.05,.07,.07);accent=tri(x,y,-.15,-.38,0,-.8,.18,-.35);}
break;
case 7:
if(variant%3===0){body=rect(x,y,-.72,-.2,-.2,.85)||rect(x,y,-.12,-.62,.5,.85)||rect(x,y,.58,-.38,.82,.85);detail=(Math.abs(x*10%3)<.35&&Math.abs(y*10%3)<.35&&body);accent=rect(x,y,-.1,.35,.12,.85);}
else if(variant%3===1){body=rect(x,y,-.22,-.3,.22,.85)||tri(x,y,-.22,-.3,0,-.9,.22,-.3);detail=rect(x,y,-.09,.35,.09,.55);accent=ell(x,y,0,-.1,.11,.11);}
else{body=rect(x,y,-.7,.1,.7,.32)||rect(x,y,-.55,-.4,-.35,.1)||rect(x,y,.35,-.4,.55,.1);detail=rect(x,y,-.12,-.35,.12,.1);accent=ell(x,y,0,-.55,.18,.18);}
break;
case 8:
var rad=Math.sqrt(x*x+y*y),ang=Math.atan2(y,x);body=rad<.88&&rad>.22;detail=rad<.2||rad>.7&&Math.abs(Math.sin(ang*8))>.5;accent=rad>.38&&rad<.58&&Math.abs(Math.cos(ang*6))>.35;
break;
case 9:
body=ell(x,y,0,-.42,.32,.34)||rect(x,y,-.42,-.05,.42,.62)||tri(x,y,-.42,.02,-.82,.55,-.3,.48)||tri(x,y,.42,.02,.82,.55,.3,.48);detail=ell(x,y,-.12,-.45,.04,.05)||ell(x,y,.12,-.45,.04,.05);accent=rect(x,y,-.18,.58,-.04,.95)||rect(x,y,.04,.58,.18,.95);
break;
}
if(body||detail||accent){var part=detail?7:accent?3:1;v=part+Math.floor(r()*3);if(v>9)v=9;}
row.push(v);
}g.push(row);}
return g;
}
function title(cat,index){return cat.base[(index-1)%cat.base.length]+" · "+String(index).padStart(4,"0");}
function gen(){var p=progress();return{cat:CATS[0].id,index:1,page:0,grid:null,paint:null,selected:1,progress:p,done:false,undo:[],zoom:1,ui:null};}
function mountAlbum(S){
var root=A.E("div","card rise");root.style.cssText="width:100%;max-width:760px;margin:0 auto;padding:12px;box-sizing:border-box";
var h=A.E("div","task","Альбом раскрасок");root.appendChild(h);
var sub=A.E("div","note","В каждой теме первая картина открыта. Следующая появляется только после правильного завершения предыдущей.");root.appendChild(sub);
var total=CATS.reduce(function(a,c){return a+S.progress[c.id];},0);
var info=A.E("div","chips");info.innerHTML='<span class="chip acc">🖼️ 10 тем · 10 000 картин в генераторе</span><span class="chip">Открыто: '+total+'</span>';root.appendChild(info);
var cats=A.E("div");cats.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0";
CATS.forEach(function(c){var b=A.E("button","btn");b.type="button";b.style.cssText="min-height:64px;text-align:left;white-space:normal;display:flex;align-items:center;gap:8px;justify-content:flex-start";b.innerHTML='<span style="font-size:25px">'+c.icon+'</span><span><b>'+c.name+'</b><br><small>'+S.progress[c.id]+'/1000 открыто</small></span>';b.onclick=function(){S.cat=c.id;S.index=1;S.page=0;S.grid=null;draw(S);};cats.appendChild(b);});
root.appendChild(cats);
var cat=CATS.filter(function(c){return c.id===S.cat;})[0]||CATS[0],bar=A.E("div","task",cat.icon+" "+cat.name);root.appendChild(bar);
var grid=A.E("div");grid.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px";
var first=S.page*24+1,last=Math.min(1000,first+23);for(var i=first;i<=last;i++){(function(n){
var unlocked=n<=S.progress[cat.id],b=A.E("button","btn");b.type="button";b.disabled=!unlocked;b.style.cssText="min-height:76px;white-space:normal;text-align:left;display:flex;gap:8px;align-items:center;opacity:"+(unlocked?"1":".48");
b.innerHTML='<span style="font-size:26px">'+(unlocked?"🎨":"🔒")+'</span><span><b>'+title(cat,n)+'</b><br><small>'+(unlocked?"Открыта":"Сначала заверши предыдущую")+'</small></span>';
b.onclick=function(){if(!unlocked)return;S.index=n;S.grid=picture(cat,n);S.paint=loadPaint(cat.id,n,S.grid);S.undo=[];S.done=false;draw(S);};grid.appendChild(b);
})(i);}
root.appendChild(grid);var pager=A.E("div","acts");var prev=A.E("button","btn btn-s");prev.type="button";prev.textContent="← Назад";prev.disabled=S.page===0;prev.onclick=function(){S.page=Math.max(0,S.page-1);draw(S);};var next=A.E("button","btn btn-s");next.type="button";next.textContent="Далее →";next.disabled=last>=1000;next.onclick=function(){S.page=Math.min(41,S.page+1);draw(S);};pager.appendChild(prev);pager.appendChild(next);root.appendChild(pager);S.ui={root:root};
}
function drawCanvas(S,root){
var cat=CATS.filter(function(c){return c.id===S.cat;})[0]||CATS[0],titleEl=A.E("div","task",cat.name+" · "+title(cat,S.index));root.appendChild(titleEl);
var status=A.E("div","note","Выбери цвет в палитре, затем закрась клетки с соответствующим номером. Нужно правильно заполнить все клетки.");root.appendChild(status);
var pal=A.E("div");pal.style.cssText="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin:8px 0";
PALETTE.slice(1).forEach(function(color,i){var b=A.E("button","btn");b.type="button";b.style.cssText="min-height:42px;padding:4px;border:2px solid "+(S.selected===i+1?"#fff":"#ffffff33")+";background:"+color+";color:#111";b.textContent=String(i+1);b.title=names[i+1];b.onclick=function(){S.selected=i+1;draw(S);};pal.appendChild(b);});root.appendChild(pal);
var scroller=A.E("div");scroller.style.cssText="width:100%;overflow-x:auto;display:flex;justify-content:flex-start";var board=A.E("div");board.style.cssText="display:grid;grid-template-columns:repeat("+N+",minmax(0,1fr));gap:2px;width:"+Math.round(Math.min(520,Math.max(260,W.innerWidth-48))*S.zoom)+"px;max-width:none;flex:0 0 auto;aspect-ratio:1;margin:8px auto;background:#293044;padding:3px;border-radius:12px;box-sizing:border-box";
for(var y=0;y<N;y++)for(var x=0;x<N;x++){(function(y,x){
var target=S.grid[y][x],paint=S.paint[y][x],b=A.E("button");b.type="button";b.setAttribute("aria-label","Строка "+(y+1)+", столбец "+(x+1)+", номер "+target);b.style.cssText="min-width:0;min-height:0;padding:0;border:0;border-radius:3px;font-size:clamp(8px,2.4vw,14px);font-weight:900;background:"+(paint?PALETTE[paint]:"#e9e3d2")+";color:#202638";
b.textContent=paint?"":String(target||"");b.disabled=!!S.done;
b.onclick=function(){if(!target||S.done||S.paint[y][x]===S.selected)return;S.undo.push({y:y,x:x,old:S.paint[y][x]});if(S.undo.length>250)S.undo.shift();S.paint[y][x]=S.selected;savePaint(S);if(S.ui&&S.ui.undo)S.ui.undo.disabled=false;b.style.background=PALETTE[S.selected];b.textContent="";if(S.paint[y][x]!==target)b.style.outline="2px solid #ef5350";else b.style.outline="none";check(S,status);};
board.appendChild(b);
})(y,x);}
scroller.appendChild(board);root.appendChild(scroller);
var actions=A.E("div","acts");var back=A.E("button","btn btn-s");back.type="button";back.textContent="← К альбому";back.onclick=function(){S.grid=null;draw(S);};var undo=A.E("button","btn btn-s");undo.type="button";undo.textContent="↶ Отменить";undo.disabled=!S.undo.length||S.done;undo.onclick=function(){if(S.done)return;var last=S.undo.pop();if(!last)return;S.paint[last.y][last.x]=last.old;savePaint(S);draw(S);};var fill=A.E("button","btn btn-s");fill.type="button";fill.textContent="Залить номер";fill.disabled=S.done;fill.onclick=function(){if(S.done)return;var changed=0;for(var yy=0;yy<N;yy++)for(var xx=0;xx<N;xx++)if(S.grid[yy][xx]===S.selected&&S.paint[yy][xx]!==S.selected){S.undo.push({y:yy,x:xx,old:S.paint[yy][xx]});S.paint[yy][xx]=S.selected;changed++;}if(changed){savePaint(S);draw(S);check(S,S.ui.status);}else A.toast("Клеток с этим номером больше нет");};var zoomOut=A.E("button","btn btn-s","−");zoomOut.type="button";zoomOut.onclick=function(){S.zoom=Math.max(.75,Math.round((S.zoom-.1)*10)/10);draw(S);};var zoomIn=A.E("button","btn btn-s","+");zoomIn.type="button";zoomIn.onclick=function(){S.zoom=Math.min(1.35,Math.round((S.zoom+.1)*10)/10);draw(S);};var reset=A.E("button","btn btn-s");reset.type="button";reset.textContent="Очистить";reset.disabled=S.done;reset.onclick=function(){if(S.done)return;S.paint=S.grid.map(function(row){return row.map(function(){return 0;});});S.undo=[];savePaint(S);draw(S);};actions.appendChild(back);actions.appendChild(undo);actions.appendChild(fill);actions.appendChild(zoomOut);actions.appendChild(zoomIn);actions.appendChild(reset);root.appendChild(actions);
var legend=A.E("div","note","Цвета палитры соответствуют номерам 1–9. Пустые клетки остаются фоном.");root.appendChild(legend);S.ui={root:root,status:status,undo:undo};
}
function check(S,status){
var ok=true,filled=0,total=0;
for(var y=0;y<N;y++)for(var x=0;x<N;x++){var t=S.grid[y][x];if(!t)continue;total++;if(S.paint[y][x])filled++;if(S.paint[y][x]!==t)ok=false;}
status.textContent="Закрашено "+filled+" из "+total+" клеток · "+(ok?"":"Проверь цвета и номера.");
if(!ok||!total)return;
var p=progress(),cat=CATS.filter(function(c){return c.id===S.cat;})[0],before=p[S.cat];if(S.index>=before&&before<1000)p[S.cat]=Math.min(1000,before+1);write(p);S.progress=p;S.done=true;
status.textContent="✨ Картина завершена правильно! Следующая раскраска в этой теме открыта.";
try{A.Stat.win("coloring");}catch(e){}
try{A.toast("🎨 "+title(cat,S.index)+" завершена — прогресс сохранён!",2600);}catch(e){}
draw(S);
}
var LINE_ART_SVG="<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 384 576\"><rect width=\"100%\" height=\"100%\" fill=\"white\"/><path d=\"M176 550 L212 565 L238 561 L209 535ZM202 559 L218 548 L236 557ZM221 546 L200 558 L177 551 L199 536ZM5 72 L0 139 L9 118ZM375 0 L366 15 L326 0 L357 21 L305 12 L273 36 L316 48 L338 26 L366 20 L328 49 L321 98 L365 65 L359 35 L369 20 L383 43 L372 12 L383 31ZM333 69 L323 94 L322 77ZM341 56 L323 76 L324 64ZM358 37 L364 63 L325 92 L342 60 L345 74 L351 47 L357 68ZM356 37 L325 61 L336 43ZM334 24 L306 16 L320 26 L289 24 L303 28 L282 33 L308 29 L300 42 L323 27 L317 42 L333 26 L316 46 L277 34 L310 13ZM329 2 L364 17 L345 17ZM153 0 L134 39 L143 26 L177 17 L58 101 L5 223 L10 305 L2 339 L14 295 L6 258 L19 292 L33 247 L38 262 L10 335 L23 346 L60 346 L48 370 L49 350 L30 368 L5 351 L19 384 L0 387 L22 414 L4 416 L16 438 L5 443 L18 459 L3 466 L19 479 L4 519 L31 513 L10 531 L7 571 L70 546 L75 573 L112 545 L132 565 L172 571 L166 544 L147 526 L197 530 L239 513 L258 517 L260 532 L228 528 L254 569 L277 571 L307 541 L283 571 L308 547 L313 558 L292 571 L314 559 L333 569 L380 568 L362 528 L377 505 L340 525 L360 495 L374 492 L356 508 L380 490 L366 490 L380 459 L346 485 L343 474 L337 486 L321 477 L356 463 L370 437 L375 446 L383 414 L372 387 L379 389 L383 336 L375 380 L368 347 L383 329 L366 349 L362 342 L381 301 L361 311 L381 285 L368 286 L376 259 L383 261 L372 248 L375 262 L358 278 L360 244 L343 262 L344 250 L313 265 L312 252 L291 256 L326 228 L351 234 L362 221 L383 230 L370 229 L362 214 L351 232 L347 219 L332 233 L331 222 L307 228 L337 196 L383 203 L372 189 L373 199 L363 188 L362 203 L351 191 L340 200 L320 190 L354 166 L383 179 L375 166 L383 163 L370 158 L363 172 L355 161 L349 169 L329 162 L352 140 L366 140 L383 159 L368 140 L378 135 L356 87 L333 136 L341 146 L327 165 L316 132 L301 180 L282 165 L289 105 L261 42 L210 84 L196 111 L169 104 L171 116 L155 115 L161 125 L152 130 L110 109 L63 107 L64 165 L81 200 L114 227 L109 259 L123 259 L119 267 L174 275 L99 381 L88 344 L129 329 L132 308 L101 278 L53 275 L36 246 L67 265 L70 250 L99 256 L93 239 L73 230 L83 209 L32 231 L59 205 L49 198 L58 183 L31 199 L61 101 L102 68 L108 88 L135 102 L132 72 L113 60 L144 44 L155 65 L194 81 L189 43 L164 31 L184 15 L205 38 L250 33 L223 3 L199 0 L174 16 L183 0ZM155 548 L169 568 L156 565 L153 550 L167 564ZM352 550 L375 562 L354 548 L373 548 L378 565 L361 565ZM337 545 L360 565 L346 567ZM236 543 L255 545 L264 554 L250 555 L270 562 L248 561ZM311 540 L323 541 L330 564 L324 542 L334 543 L345 566 L320 562ZM92 539 L105 549 L91 563ZM117 538 L128 540 L131 558 L129 540 L138 538 L145 561 L143 541 L156 565 L126 559ZM304 540 L291 546 L296 535ZM30 535 L8 553 L12 539ZM35 532 L34 558 L11 567ZM294 531 L280 561 L279 546ZM251 531 L273 546 L276 569ZM92 531 L74 555 L83 551 L77 566 L89 544 L90 562 L75 570 L73 542ZM230 530 L248 530 L257 544 L235 532 L250 542 L236 543ZM326 539 L353 527 L374 547 L339 542 L362 534ZM137 527 L159 538 L140 538ZM102 522 L115 531 L110 544 L94 537ZM44 522 L51 545 L36 558ZM42 523 L10 539 L19 522ZM112 524 L136 529 L125 538ZM299 521 L312 518 L319 533 L301 537ZM279 515 L300 518 L283 531ZM68 512 L72 538 L55 556 L46 521 L58 521 L62 544 L55 516ZM77 519 L92 511 L102 521 L84 530ZM256 509 L274 521 L278 546ZM140 509 L166 526 L153 510 L180 526 L171 513 L191 523 L167 510 L182 509 L195 526 L160 529ZM375 508 L364 525 L347 524ZM311 516 L323 507 L336 513 L328 525ZM138 509 L134 521 L116 514ZM185 506 L216 502 L236 515 L197 522ZM68 504 L84 509 L75 514ZM275 504 L289 497 L298 507 L280 512ZM21 495 L9 509 L23 497 L20 510 L6 516 L8 499ZM142 505 L162 494 L185 509 L153 507 L168 500ZM152 495 L140 507 L132 502ZM93 494 L105 502 L101 514 L86 505ZM329 498 L309 505 L317 494ZM46 506 L54 493 L69 509ZM40 496 L33 510 L19 511 L28 493ZM112 490 L125 496 L115 511 L105 499ZM308 489 L300 506 L291 494ZM330 483 L342 507 L333 528ZM106 483 L228 497 L323 479 L329 493 L295 487 L274 501 L274 518 L255 506 L271 501 L238 512 L146 492 L128 503ZM342 478 L343 514 L335 489ZM32 479 L31 489 L13 488ZM65 477 L79 488 L68 501 L56 493ZM40 474 L58 479 L52 492 L35 489ZM69 471 L86 465 L93 474 L83 485ZM54 469 L68 471 L60 477ZM376 461 L354 498 L372 467 L357 486 L358 471ZM5 466 L21 461 L29 466 L11 467 L33 475ZM137 479 L168 459 L190 462 L198 475 L189 489 L182 468 L183 490 L173 489 L169 472 L170 489ZM31 464 L44 457 L54 466 L37 474ZM81 450 L86 460 L69 468 L68 453ZM190 445 L193 461 L183 456ZM61 444 L66 456 L55 465 L46 450ZM7 442 L39 454 L16 446 L35 456 L28 463ZM110 429 L108 447 L120 441 L110 456 L139 457 L122 475 L95 480 L98 469 L116 472 L104 465 L131 458 L101 466 L112 448 L88 463ZM81 430 L100 447 L85 433 L89 451ZM290 428 L282 461 L306 450 L284 476 L269 457ZM33 428 L47 442 L43 455ZM38 423 L51 424 L47 438ZM7 417 L39 426 L31 432 L12 420 L37 449ZM95 409 L97 432 L80 427 L78 436 L73 421ZM55 411 L69 410 L78 447 L49 443ZM171 402 L188 441 L180 456 L161 459 L176 428ZM288 386 L283 410 L306 391 L300 408 L326 401 L307 423 L338 422 L322 431 L340 438 L325 449 L339 450 L311 478 L284 478 L304 468 L288 473 L308 447 L286 454 L293 426 L272 445 L274 416 L268 460 L259 454 L265 411ZM3 386 L29 396 L27 404 L10 391 L26 415ZM29 414 L38 390 L62 375 L33 394 L53 370 L80 382 L94 402ZM63 378 L57 386 L66 390ZM144 369 L139 374 L167 383 L152 381 L177 404 L160 396 L174 428 L165 418 L166 447 L163 439 L158 457 L136 467 L142 453 L123 451 L132 438 L120 450 L122 438 L113 440 L106 421 L101 438 L98 412 L117 377ZM342 362 L358 357 L370 372ZM271 352 L261 461 L251 465 L270 463 L281 480 L274 487 L268 471 L269 489 L258 475 L259 488 L248 490 L228 449 L232 396ZM47 352 L33 382 L32 366ZM7 352 L26 365 L30 394 L9 371ZM317 348 L315 357 L348 355 L338 364 L374 385 L359 379 L380 408 L374 404 L377 437 L357 415 L372 433 L366 449 L360 439 L359 456 L330 472 L321 466 L343 439 L325 429 L344 425 L310 419 L330 400 L304 404 L307 389 L286 404 L291 384 L268 400 L271 381 L292 366 L290 373 L313 367 L306 379 L346 383 L309 377 L317 366 L295 368 L303 362 L283 369ZM329 388 L364 407 L350 404 L372 424 L356 395ZM18 340 L35 333 L59 336 L25 339 L60 342ZM301 339 L345 334 L325 336 L342 338 L332 345 L355 340 L369 362 L350 347 L357 356 L319 354 L329 341ZM69 329 L84 330 L94 396 L58 367ZM128 326 L87 339 L112 330 L87 333 L107 319 L118 322 L102 329ZM302 307 L331 313 L347 331 L313 313 L351 334 L316 323ZM378 304 L360 342 L375 310 L358 340 L357 325ZM165 304 L168 326 L174 319 L181 342 L185 335 L214 366 L216 383 L208 373 L230 462 L215 463 L238 471 L236 493 L230 475 L230 494 L220 493 L216 477 L216 494 L199 486 L164 342 L160 358 L157 343 L169 382 L131 368 L96 402 L108 368ZM374 287 L353 334 L353 303ZM301 284 L334 311 L318 307ZM315 273 L334 290 L342 318ZM131 312 L129 324 L83 316 L16 340 L12 333 L28 298 L41 288 L38 300 L48 301 L51 291 L40 287 L70 272 L87 274 L87 286 L98 279ZM62 303 L66 313 L81 308 L73 298ZM62 305 L73 299 L80 307ZM94 292 L97 303 L113 302ZM94 295 L102 290 L112 301ZM56 284 L73 287 L68 279ZM203 271 L229 273 L246 290 L251 314 L243 306 L241 336 L233 322 L236 343 L211 315 L209 296 L201 315 L197 309 L201 285 L190 288ZM374 266 L347 324 L346 294ZM39 263 L51 276 L28 295ZM255 257 L269 266 L256 267 L277 271 L268 273 L286 294 L262 282 L286 316 L270 303 L280 336 L268 319 L269 352 L265 341 L259 359 L257 345 L253 366 L241 380 L241 369 L222 405 L221 359 L222 369 L197 337 L193 347 L186 322 L180 337 L179 309 L168 320 L178 288 L161 304 L170 288 L160 289 L200 271 L188 291 L197 290 L202 318 L206 306 L236 350 L252 307 L231 274ZM358 248 L342 302 L341 273ZM59 236 L83 234 L97 253 L76 252 L64 238 L91 248ZM33 235 L65 258 L38 234 L58 237 L69 262 L46 255ZM25 218 L31 247 L17 277 L12 250ZM82 211 L67 232 L53 232 L74 215 L50 231 L64 212ZM48 212 L31 224 L37 209ZM185 199 L198 223 L176 232 L190 221ZM16 197 L10 261 L4 233ZM176 195 L163 208 L167 235 L155 213ZM313 200 L301 204 L307 210 L295 215 L294 229 L235 270 L148 273 L113 257 L144 236 L200 228 L288 189ZM255 222 L234 241 L237 222 L225 220 L216 230 L230 237 L227 245 L194 246 L233 262ZM215 252 L240 249 L231 261ZM322 169 L329 179 L318 191 L329 200 L306 225 L315 233 L289 254 L302 261 L286 270 L341 258 L340 295 L315 270 L315 288 L294 279 L314 305 L300 308 L323 328 L296 342 L322 344 L294 354 L272 377 L279 315 L288 320 L276 290 L290 294 L258 255 L299 230 L306 204 L316 203 L302 180ZM241 171 L265 178 L265 201 L256 203 L258 186ZM328 164 L336 166 L331 178ZM316 140 L328 168 L304 169 L317 157 L309 154ZM43 132 L28 220 L19 224 L18 197ZM88 128 L112 131 L138 156 L124 165 L131 168 L119 192 L96 178 L113 172 L92 163 L112 159 L89 147 L108 146ZM70 112 L108 128 L85 127 L99 144 L88 148 L103 159 L89 161 L105 173 L95 179 L119 193 L118 212 L98 204 L77 175ZM62 116 L69 106 L124 116 L154 136 L151 149 L163 147 L158 161 L177 155 L192 169 L180 156 L195 161 L187 142 L209 163 L205 131 L207 156 L202 139 L183 131 L199 144 L180 140 L191 158 L160 158 L169 144 L154 145 L164 136 L156 130 L176 127 L158 118 L186 124 L171 107 L198 129 L188 107 L217 138 L216 125 L233 123 L265 140 L284 173 L309 186 L269 199 L274 169 L245 164 L231 181 L237 213 L200 227 L189 198 L167 191 L141 215 L163 235 L108 252 L132 195 L121 220 L127 192 L119 196 L132 177 L124 178 L149 152 L88 113 L66 113 L73 171 L94 204 L119 216 L108 222 L71 177ZM175 173 L159 171 L145 191ZM225 157 L256 151 L238 143ZM356 95 L376 136 L358 142 L335 136ZM104 65 L110 79 L117 72 L118 89 L119 74 L131 93 L127 83 L134 86 L133 98 L109 86ZM258 50 L282 112 L274 153 L264 134 L268 105 L257 110 L262 94 L254 96 L254 76 L247 81 L251 69 L240 91 L254 80 L245 106 L260 96 L250 116 L267 109 L257 126 L268 126 L259 133 L266 138 L227 121 L233 83ZM257 45 L287 107 L280 163 L283 105 L260 49 L231 81 L225 121 L215 125 L200 111 L210 88ZM149 43 L165 40 L170 66 L170 44 L192 74 L157 64ZM160 36 L176 35 L189 48ZM204 17 L229 32 L221 19 L247 30 L217 37ZM186 15 L201 15 L216 36 L200 34ZM188 12 L223 5 L245 27 L216 17 L224 12 L202 14 L215 7ZM180 2 L164 20 L144 24 L165 9 L148 17 L154 7ZM143 0 L138 10 L127 0 L134 19 L108 10 L110 1 L70 18 L72 0 L66 21 L58 0 L54 8 L16 4 L20 19 L8 0 L1 40 L19 120 L0 174 L19 124 L19 93 L29 122 L0 203 L23 159 L48 48 L58 48 L49 90 L79 61 L90 34 L84 66 L123 44ZM5 49 L22 73 L35 57 L23 92ZM45 45 L31 114 L26 92ZM127 37 L92 58 L99 37ZM16 26 L17 58 L23 44 L30 53 L19 29 L34 43 L23 70 L9 52ZM76 19 L88 35 L59 72ZM125 18 L135 20 L131 30ZM77 18 L125 34 L96 35ZM97 16 L112 12 L125 23ZM39 11 L55 11 L66 26ZM21 8 L37 12 L35 34 L38 13 L57 42 L56 30 L68 43 L52 24 L66 27 L70 46 L36 39ZM109 3 L106 13 L77 15Z\" fill=\"black\" fill-rule=\"evenodd\"/></svg>";
function drawLineArt(S,root){
  var cat=CATS.filter(function(c){return c.id===S.cat;})[0]||CATS[0];
  var head=A.E("div","task",cat.name+" · "+title(cat,S.index));root.appendChild(head);
  var status=A.E("div","note","Нажимай на замкнутые участки рисунка, чтобы закрашивать их целиком.");root.appendChild(status);
  var palette=A.E("div");palette.style.cssText="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px;margin:10px 0";
  var colors=["#ef5350","#ffb74d","#fdd835","#66bb6a","#26c6da","#4285f4","#ab47bc","#8d6e63","#37474f"];
  S.lineColor=S.lineColor||0;
  colors.forEach(function(color,i){var b=A.E("button","btn");b.type="button";b.textContent=String(i+1);b.style.cssText="min-height:42px;background:"+color+";color:#fff;border:3px solid "+(S.lineColor===i?"#fff":"transparent");b.onclick=function(){S.lineColor=i;draw(S);};palette.appendChild(b);});
  root.appendChild(palette);
  var frame=A.E("div");frame.style.cssText="width:100%;max-width:520px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;touch-action:manipulation";
  var canvas=A.E("canvas");canvas.style.cssText="display:block;width:100%;height:auto;max-height:68vh;object-fit:contain;touch-action:manipulation";
  frame.appendChild(canvas);root.appendChild(frame);
  var actions=A.E("div","acts");var back=A.E("button","btn btn-s");back.type="button";back.textContent="← К альбому";back.onclick=function(){S.grid=null;S.lineArt=null;draw(S);};
  var undo=A.E("button","btn btn-s");undo.type="button";undo.textContent="↶ Отменить";undo.disabled=true;
  var reset=A.E("button","btn btn-s");reset.type="button";reset.textContent="Очистить";actions.appendChild(back);actions.appendChild(undo);actions.appendChild(reset);root.appendChild(actions);
  var ctx=canvas.getContext("2d",{willReadFrequently:true}),img=new Image(),model=null,paint={},history=[];
  var saved=paints()["line:"+S.cat+":"+S.index]||{};
  function persist(){var all=paints();all["line:"+S.cat+":"+S.index]=paint;A.DB.set(PAINT_KEY,all);if(A.DB.flushLocal)A.DB.flushLocal();}
  function makeRegions(){
    var image=ctx.getImageData(0,0,canvas.width,canvas.height),d=image.data,w=canvas.width,h=canvas.height,n=w*h;
    var labels=new Int32Array(n),queue=new Int32Array(n),regions=[{excluded:true,area:0}],id=0,big=0,bigArea=0;
    for(var s=0;s<n;s++){if(labels[s])continue;var p=s*4,lum=(d[p]*299+d[p+1]*587+d[p+2]*114)/1000;if(lum<205){labels[s]=-1;continue;}
      id++;var qh=0,qt=0;queue[qt++]=s;labels[s]=id;
      while(qh<qt){var at=queue[qh++],x=at%w,y=(at/w)|0,nb=[];if(x)nb.push(at-1);if(x+1<w)nb.push(at+1);if(y)nb.push(at-w);if(y+1<h)nb.push(at+w);
        for(var j=0;j<nb.length;j++){var ni=nb[j];if(labels[ni])continue;var z=ni*4,L=(d[z]*299+d[z+1]*587+d[z+2]*114)/1000;if(L>=205){labels[ni]=id;queue[qt++]=ni;}else labels[ni]=-1;}
      }
      regions[id]={area:qt,excluded:qt<8};if(qt>bigArea){bigArea=qt;big=id;}
    }
    if(big)regions[big].excluded=true;
    model={w:w,h:h,labels:labels,regions:regions};
    Object.keys(saved).forEach(function(k){paint[k]=saved[k];});
    render();
  }
  function render(){if(!model)return;var data=ctx.getImageData(0,0,canvas.width,canvas.height),d=data.data;for(var i=0;i<model.labels.length;i++){var rid=model.labels[i],c=paint[rid];if(rid>0&&c&&!model.regions[rid].excluded){var p=i*4;d[p]=c[0];d[p+1]=c[1];d[p+2]=c[2];d[p+3]=255;}}ctx.putImageData(data,0,0);}
  function check(){var total=0,done=0;for(var i=1;i<model.regions.length;i++){var r=model.regions[i];if(r&&!r.excluded){total++;if(paint[i])done++;}}
    status.textContent="Закрашено областей: "+done+" из "+total;
    if(total&&done===total&&!S.done){var prog=progress(),before=prog[S.cat];if(S.index>=before&&before<1000)prog[S.cat]=before+1;write(prog);S.progress=prog;S.done=true;status.textContent="✨ Картина завершена! Следующая раскраска открыта.";try{A.Stat.win("coloring");}catch(e){}try{A.toast("🎨 Картина завершена!",2200);}catch(e){}undo.disabled=true;reset.disabled=true;}
  }
  img.onload=function(){canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;ctx.drawImage(img,0,0);makeRegions();check();};
  img.onerror=function(){status.textContent="Не удалось загрузить контурный рисунок.";};
  img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(LINE_ART_SVG);
  canvas.addEventListener("click",function(ev){if(!model||S.done)return;var r=canvas.getBoundingClientRect(),x=Math.floor((ev.clientX-r.left)*canvas.width/r.width),y=Math.floor((ev.clientY-r.top)*canvas.height/r.height),rid=model.labels[y*model.w+x],region=model.regions[rid];if(rid<=0||!region||region.excluded){A.toast("Выбери замкнутую область рисунка");return;}if(paint[rid])return;history.push(rid);paint[rid]=colors[S.lineColor].match(/\w\w/g).map(function(v){return parseInt(v,16);});persist();render();undo.disabled=!history.length;check();});
  undo.onclick=function(){if(!history.length||S.done)return;delete paint[history.pop()];persist();ctx.drawImage(img,0,0);render();undo.disabled=!history.length;check();};
  reset.onclick=function(){if(S.done)return;paint={};history=[];persist();ctx.drawImage(img,0,0);render();undo.disabled=true;check();};
  S.ui={root:root,status:status,undo:undo};
}
function draw(S){
  var root=A.E("div");
  if(!S.grid){mountAlbum(S);A.mount(S.ui.root);return;}
  if(S.cat==="animals"&&S.index===1){drawLineArt(S,root);A.mount(root);return;}
  drawCanvas(S,root);A.mount(root);
  if(S.done){var st=root.querySelector(".note");if(st)st.textContent="✨ Картина завершена правильно! Следующая раскраска в этой теме открыта.";}
}
A.ORDER.push("coloring");A.META.coloring={n:"Раскраски по номерам",i:"🖍️",d:"Альбом из 10 тематических коллекций"};
A.G.coloring={gen:gen,draw:draw,hint:function(S){if(!S.grid||S.done)return;for(var y=0;y<N;y++)for(var x=0;x<N;x++)if(S.grid[y][x]&&S.paint[y][x]!==S.grid[y][x]){S.selected=S.grid[y][x];draw(S);A.toast("Подсказка: выбери цвет №"+S.selected+" для незавершённых клеток");return;}},stop:function(S){if(S)S.ui=null;},help:"Выбирай тему, открывай картины по порядку и закрашивай клетки цветом с соответствующим номером. Следующая картина открывается только после правильного завершения предыдущей. Прогресс каждой темы сохраняется отдельно."};
})();
