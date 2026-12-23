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
var cats=A.E("div");cats.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:12px 0";
CATS.forEach(function(c){var b=A.E("button","btn");b.type="button";b.setAttribute("data-coloring-category",c.id);b.style.cssText="min-height:64px;min-width:0;padding:8px;text-align:left;white-space:normal;display:flex;align-items:center;gap:6px;justify-content:flex-start";b.innerHTML='<span style="font-size:25px;flex:0 0 25px">'+c.icon+'</span><span style="min-width:0;flex:1 1 0;overflow-wrap:normal;word-break:normal;font-size:clamp(13px,4vw,16px)"><b>'+c.name+'</b><br><small>'+S.progress[c.id]+'/1000 открыто</small></span>';b.onclick=function(){S.cat=c.id;S.index=1;S.page=0;S.grid=null;draw(S);};cats.appendChild(b);});
root.appendChild(cats);
var cat=CATS.filter(function(c){return c.id===S.cat;})[0]||CATS[0],bar=A.E("div","task",cat.icon+" "+cat.name);root.appendChild(bar);
var grid=A.E("div");grid.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px";
var first=S.page*24+1,last=Math.min(1000,first+23);for(var i=first;i<=last;i++){(function(n){
var unlocked=n<=S.progress[cat.id],b=A.E("button","btn");b.type="button";b.disabled=!unlocked;b.style.cssText="min-height:76px;white-space:normal;text-align:left;display:flex;gap:8px;align-items:center;opacity:"+(unlocked?"1":".48");
var thumb=picture(cat,n),preview=thumb.map(function(row){return row.map(function(v){return v?String(v):"0";}).join("");}).join("/");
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
function draw(S){var root=A.E("div");if(!S.grid){mountAlbum(S);A.mount(S.ui.root);return;}drawCanvas(S,root);A.mount(root);if(S.done){var st=root.querySelector(".note");if(st)st.textContent="✨ Картина завершена правильно! Следующая раскраска в этой теме открыта.";}}
A.ORDER.push("coloring");A.META.coloring={n:"Раскраски по номерам",i:"🖍️",d:"Альбом из 10 тематических коллекций"};
A.G.coloring={gen:gen,draw:draw,hint:function(S){if(!S.grid)return;for(var y=0;y<N;y++)for(var x=0;x<N;x++)if(S.grid[y][x]&&!S.paint[y][x]){S.selected=S.grid[y][x];draw(S);A.toast("Подсказка: выбран номер "+S.selected);return;}},stop:function(S){if(S)S.ui=null;},help:"Выбирай тему, открывай картины по порядку и закрашивай клетки цветом с соответствующим номером. Следующая картина открывается только после правильного завершения предыдущей. Прогресс каждой темы сохраняется отдельно."};
})();
