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
var KEY="umColoring.album.v1",N=12,PALETTE=["#f7f0dc","#ef5350","#ffb74d","#fdd835","#66bb6a","#26c6da","#4285f4","#ab47bc","#8d6e63","#37474f"];
var names=["Слоновая кость","Коралловый","Янтарный","Солнечный","Изумрудный","Бирюзовый","Синий","Фиолетовый","Каштановый","Графитовый"];
function read(){try{var x=A.DB.get(KEY,{});return x&&typeof x==="object"?x:{};}catch(e){return{};}}
function write(x){try{A.DB.set(KEY,x);}catch(e){}}
function progress(){var p=read();CATS.forEach(function(c){var n=+p[c.id];p[c.id]=Math.max(1,Math.min(1000,isFinite(n)?Math.floor(n):1));});return p;}
function rng(seed){var x=seed>>>0;return function(){x=(x+0x6d2b79f5)|0;var t=Math.imul(x^x>>>15,1|x);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}
function seed(cat,index){var s=2166136261;var z=cat+"|"+index;for(var i=0;i<z.length;i++){s^=z.charCodeAt(i);s=Math.imul(s,16777619);}return s>>>0;}
function picture(cat,index){
var r=rng(seed(cat.id,index)),g=[],cx=5.5,cy=5.5,kind=CATS.indexOf(cat);
for(var y=0;y<N;y++){var row=[];for(var x=0;x<N;x++){
var dx=Math.abs(x-cx),dy=Math.abs(y-cy),v=0;
var wave=Math.sin((x+index%7)*(.55+kind*.03))*Math.cos((y+index%11)*(.42+kind*.02));
var ellipse=(dx*dx/(15+r()*8)+dy*dy/(13+r()*10));
if(kind===0||kind===4||kind===9){if(ellipse<1.1&&wave>-.72)v=1+Math.floor(r()*5);if(y<3&&dx>3&&dx<5&&r()>.25)v=2+Math.floor(r()*3);}
else if(kind===1||kind===8){if(ellipse<1.15&&wave>-.3)v=1+Math.floor(r()*6);if((dx<1.2||dy<1.2)&&r()>.18)v=3+Math.floor(r()*4);}
else if(kind===2||kind===3){if(ellipse<1.25&&wave>-.8)v=1+Math.floor(r()*7);if((x+y+index)%5===0&&ellipse<1.4)v=6;}
else if(kind===5||kind===6||kind===7){if(ellipse<1.15&&wave>-.55)v=1+Math.floor(r()*6);if(y>8&&x>2&&x<9&&r()>.35)v=3+Math.floor(r()*4);}
if((x===0||y===0||x===N-1||y===N-1)&&r()>.5)v=0;
row.push(v);
}g.push(row);}
for(var y2=0;y2<N;y2++)for(var x2=0;x2<Math.ceil(N/2);x2++)g[y2][N-1-x2]=g[y2][x2];
return g;
}
function title(cat,index){return cat.base[(index-1)%cat.base.length]+" · "+String(index).padStart(4,"0");}
function gen(){var p=progress();return{cat:CATS[0].id,index:1,page:0,grid:null,paint:null,selected:1,progress:p,done:false,ui:null};}
function mountAlbum(S){
var root=A.E("div","card rise");root.style.cssText="width:100%;max-width:760px;margin:0 auto;padding:12px;box-sizing:border-box";
var h=A.E("div","task","Альбом раскрасок");root.appendChild(h);
var sub=A.E("div","note","В каждой теме первая картина открыта. Следующая появляется только после правильного завершения предыдущей.");root.appendChild(sub);
var total=CATS.reduce(function(a,c){return a+S.progress[c.id]-1;},0);
var info=A.E("div","chips");info.innerHTML='<span class="chip acc">🖼️ 10 тем · 10 000 картин в генераторе</span><span class="chip">Открыто: '+total+'</span>';root.appendChild(info);
var cats=A.E("div");cats.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0";
CATS.forEach(function(c){var b=A.E("button","btn");b.type="button";b.style.cssText="min-height:64px;text-align:left;white-space:normal;display:flex;align-items:center;gap:8px;justify-content:flex-start";b.innerHTML='<span style="font-size:25px">'+c.icon+'</span><span><b>'+c.name+'</b><br><small>'+S.progress[c.id]+'/1000 открыто</small></span>';b.onclick=function(){S.cat=c.id;S.index=1;S.page=0;S.grid=null;draw(S);};cats.appendChild(b);});
root.appendChild(cats);
var cat=CATS.filter(function(c){return c.id===S.cat;})[0]||CATS[0],bar=A.E("div","task",cat.icon+" "+cat.name);root.appendChild(bar);
var grid=A.E("div");grid.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px";
var first=S.page*24+1,last=Math.min(1000,first+23);for(var i=first;i<=last;i++){(function(n){
var unlocked=n<=S.progress[cat.id],b=A.E("button","btn");b.type="button";b.disabled=!unlocked;b.style.cssText="min-height:76px;white-space:normal;text-align:left;display:flex;gap:8px;align-items:center;opacity:"+(unlocked?"1":".48");
var thumb=picture(cat,n),preview=thumb.map(function(row){return row.map(function(v){return v?String(v):"0";}).join("");}).join("/");
b.innerHTML='<span style="font-size:26px">'+(unlocked?"🎨":"🔒")+'</span><span><b>'+title(cat,n)+'</b><br><small>'+(unlocked?"Открыта":"Сначала заверши предыдущую")+'</small></span>';
b.onclick=function(){if(!unlocked)return;S.index=n;S.grid=picture(cat,n);S.paint=S.grid.map(function(row){return row.map(function(){return 0;});});S.done=false;draw(S);};grid.appendChild(b);
})(i);}
root.appendChild(grid);var pager=A.E("div","acts");var prev=A.E("button","btn btn-s");prev.type="button";prev.textContent="← Назад";prev.disabled=S.page===0;prev.onclick=function(){S.page=Math.max(0,S.page-1);draw(S);};var next=A.E("button","btn btn-s");next.type="button";next.textContent="Далее →";next.disabled=last>=1000;next.onclick=function(){S.page=Math.min(41,S.page+1);draw(S);};pager.appendChild(prev);pager.appendChild(next);root.appendChild(pager);S.ui={root:root};
}
function drawCanvas(S,root){
var cat=CATS.filter(function(c){return c.id===S.cat;})[0]||CATS[0],titleEl=A.E("div","task",cat.name+" · "+title(cat,S.index));root.appendChild(titleEl);
var status=A.E("div","note","Выбери цвет в палитре, затем закрась клетки с соответствующим номером. Нужно правильно заполнить все клетки.");root.appendChild(status);
var pal=A.E("div");pal.style.cssText="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin:8px 0";
PALETTE.slice(1).forEach(function(color,i){var b=A.E("button","btn");b.type="button";b.style.cssText="min-height:42px;padding:4px;border:2px solid "+(S.selected===i+1?"#fff":"#ffffff33")+";background:"+color+";color:#111";b.textContent=String(i+1);b.title=names[i+1];b.onclick=function(){S.selected=i+1;draw(S);};pal.appendChild(b);});root.appendChild(pal);
var board=A.E("div");board.style.cssText="display:grid;grid-template-columns:repeat("+N+",minmax(0,1fr));gap:2px;width:min(100%,520px);aspect-ratio:1;margin:8px auto;background:#293044;padding:3px;border-radius:12px;box-sizing:border-box";
for(var y=0;y<N;y++)for(var x=0;x<N;x++){(function(y,x){
var target=S.grid[y][x],paint=S.paint[y][x],b=A.E("button");b.type="button";b.setAttribute("aria-label","Строка "+(y+1)+", столбец "+(x+1)+", номер "+target);b.style.cssText="min-width:0;min-height:0;padding:0;border:0;border-radius:3px;font-size:clamp(8px,2.4vw,14px);font-weight:900;background:"+(paint?PALETTE[paint]:"#e9e3d2")+";color:#202638";
b.textContent=paint?"":String(target||"");b.disabled=!!S.done;
b.onclick=function(){if(!target)return;S.paint[y][x]=S.selected;b.style.background=PALETTE[S.selected];b.textContent="";if(S.paint[y][x]!==target)b.style.outline="2px solid #ef5350";else b.style.outline="none";check(S,status);};
board.appendChild(b);
})(y,x);}
root.appendChild(board);
var actions=A.E("div","acts");var back=A.E("button","btn btn-s");back.type="button";back.textContent="← К альбому";back.onclick=function(){S.grid=null;draw(S);};var reset=A.E("button","btn btn-s");reset.type="button";reset.textContent="Очистить";reset.onclick=function(){S.paint=S.grid.map(function(row){return row.map(function(){return 0;});});draw(S);};actions.appendChild(back);actions.appendChild(reset);root.appendChild(actions);
var legend=A.E("div","note","Цвета палитры соответствуют номерам 1–9. Пустые клетки остаются фоном.");root.appendChild(legend);S.ui={root:root,status:status};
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
