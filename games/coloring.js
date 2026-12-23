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
function regionPoly(target,points){
 var d="M "+points.map(function(p){return p[0]+" "+p[1];}).join(" L ")+" Z";
 return{target:target,points:points,path:d};
}
function regionEllipse(target,cx,cy,rx,ry,phase){
 var pts=[];for(var i=0;i<32;i++){var a=2*Math.PI*i/32+(phase||0);pts.push([cx+Math.cos(a)*rx,cy+Math.sin(a)*ry]);}
 return regionPoly(target,pts);
}
function regionRect(target,x1,y1,x2,y2){return regionPoly(target,[[x1,y1],[x2,y1],[x2,y2],[x1,y2]]);}
function regionsFor(cat,index){
 var k=CATS.indexOf(cat),r=[],add=function(x){r.push(x);},e=regionEllipse,p=regionPoly,q=regionRect;
 switch(k){
 case 0:
  add(e(2,300,390,118,150));add(e(1,300,225,128,108));add(p(3,[[190,180],[220,62],[278,176]]));add(p(4,[[322,176],[380,62],[410,180]]));add(p(5,[[392,420],[500,365],[535,420],[455,500]]));add(e(6,300,420,70,88));add(e(7,300,282,62,38));add(e(8,250,232,18,22));add(e(9,350,232,18,22));break;
 case 1:
  add(q(3,286,285,314,535));add(e(2,205,405,105,48,-.35));add(e(2,395,365,105,48,.35));
  for(var f=0;f<6;f++){var a=f*Math.PI/3;add(e(4,300+Math.cos(a)*90,230+Math.sin(a)*90,48,74,a));}
  add(e(5,300,230,48,48));add(e(6,300,555,100,24));break;
 case 2:
  add(p(1,[[245,470],[245,230],[300,145],[355,230],[355,470]]));add(p(2,[[245,235],[300,95],[355,235]]));add(p(3,[[245,370],[165,465],[245,445]]));add(p(3,[[355,370],[435,465],[355,445]]));add(e(4,300,285,42,42));add(p(5,[[260,470],[300,570],[340,470]]));add(e(6,465,170,75,75));add(p(7,[[390,155],[530,125],[425,185]]));add(e(8,105,125,18,18));add(e(9,500,350,15,15));break;
 case 3:
  add(q(2,190,265,410,515));add(q(3,92,345,210,515));add(q(3,390,345,508,515));add(p(4,[[175,270],[150,185],[235,270]]));add(p(4,[[365,270],[450,185],[425,270]]));add(p(4,[[75,350],[150,265],[225,350]]));add(p(4,[[375,350],[450,265],[525,350]]));add(p(5,[[255,515],[255,390],[345,390],[345,515]]));add(q(6,220,315,265,375));add(q(6,335,315,380,375));add(q(7,290,130,310,195));break;
 case 4:
  add(e(1,300,300,160,95));add(p(2,[[435,300],[545,210],[545,390]]));add(p(3,[[275,240],[330,130],[360,255]]));add(e(4,380,275,18,18));add(e(5,105,125,24,24));add(e(5,175,185,16,16));add(e(5,480,135,20,20));add(p(6,[[90,500],[130,390],[155,500],[185,390],[205,500]]));break;
 case 5:
  add(p(1,[[95,380],[145,285],[420,285],[505,380],[485,455],[110,455]]));add(p(2,[[175,305],[235,235],[335,235],[390,305]]));add(e(3,175,455,55,55));add(e(3,410,455,55,55));add(e(4,120,380,22,18));add(e(4,470,380,22,18));add(q(5,45,515,555,545));break;
 case 6:
  add(e(1,300,345,145,175));add(p(2,[[190,215],[230,125],[285,190],[340,115],[390,215],[300,250]]));add(e(3,235,310,12,18));add(e(3,300,285,12,18));add(e(3,360,330,12,18));add(e(3,260,395,12,18));add(e(3,345,410,12,18));add(e(4,300,500,185,35));break;
 case 7:
  add(p(1,[[220,520],[250,235],[350,235],[380,520]]));add(p(2,[[220,235],[300,105],[380,235]]));add(q(3,270,285,330,355));add(q(3,270,385,330,455));add(p(4,[[220,235],[90,300],[220,300]]));add(p(4,[[380,235],[510,300],[380,300]]));add(p(5,[[60,555],[150,520],[240,555],[330,520],[420,555],[540,520],[600,560]]));break;
 case 8:
  add(e(1,300,300,58,58));for(var m=0;m<8;m++){var aa=m*Math.PI/4;add(e(2,300+Math.cos(aa)*115,300+Math.sin(aa)*115,42,78,aa));}
  add(e(3,300,300,205,205));add(e(4,300,300,250,250));add(p(5,[[300,65],[335,100],[300,135],[265,100]]));add(p(5,[[300,465],[335,500],[300,535],[265,500]]));break;
 case 9:
  add(p(1,[[205,330],[245,285],[355,285],[395,330],[380,510],[220,510]]));add(e(2,300,195,118,118));add(e(3,300,205,78,68));add(e(4,155,365,48,48));add(e(4,445,365,48,48));add(p(5,[[225,505],[285,505],[275,575],[205,575]]));add(p(5,[[315,505],[375,505],[395,575],[325,575]]));add(q(6,260,350,340,425));break;
 }
 var shift=(((index-1)%5)-2)*3;
 r.forEach(function(region){region.points=region.points.map(function(pt){return[pt[0]+shift,pt[1]];});region.path="M "+region.points.map(function(pt){return pt[0]+" "+pt[1];}).join(" L ")+" Z";});
 return r;
}
function insidePoly(x,y,pts){
 var inside=false;for(var i=0,j=pts.length-1;i<pts.length;j=i++){var xi=pts[i][0],yi=pts[i][1],xj=pts[j][0],yj=pts[j][1];var cross=((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi+0.000001)+xi);if(cross)inside=!inside;}return inside;
}
function makeArt(cat,index){
 var regions=regionsFor(cat,index),grid=[],map=[],cells=regions.map(function(){return[];});
 for(var y=0;y<N;y++){var gr=[],mr=[];for(var x=0;x<N;x++){var px=(x+.5)*600/N,py=(y+.5)*600/N,found=-1;for(var z=regions.length-1;z>=0;z--)if(insidePoly(px,py,regions[z].points)){found=z;break;}gr.push(found<0?0:regions[found].target);mr.push(found);if(found>=0)cells[found].push({y:y,x:x});}grid.push(gr);map.push(mr);}
 return{regions:regions,grid:grid,map:map,cells:cells};
}
function picture(cat,index){return makeArt(cat,index).grid;}
function svgMarkup(art,paint){
 var shapes=art.regions.map(function(region,i){var filled=!!(paint&&art.cells[i].length&&art.cells[i].every(function(cell){return paint[cell.y][cell.x]===region.target;}));return'<path data-region-shape="'+i+'" d="'+region.path+'" fill="'+(filled?PALETTE[region.target]:"#fffdf4")+'" stroke="#24334a" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>';}).join("");
 return'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600"><rect width="600" height="600" rx="24" fill="#fffdf4"/>'+shapes+'<path d="M35 565 H565" stroke="#d7d0c0" stroke-width="4" stroke-linecap="round"/></svg>';
}
function title(cat,index){return cat.base[(index-1)%cat.base.length]+" · "+String(index).padStart(4,"0");}
function gen(){var p=progress();return{cat:CATS[0].id,index:1,page:0,grid:null,paint:null,art:null,selected:1,progress:p,done:false,undo:[],redo:[],zoom:1,ui:null};}
function mountAlbum(S){
var root=A.E("div","card rise");root.style.cssText="width:100%;max-width:760px;margin:0 auto;padding:12px;box-sizing:border-box";
var h=A.E("div","task","Альбом раскрасок");root.appendChild(h);
var sub=A.E("div","note","В каждой теме первая картина открыта. Следующая появляется только после правильного завершения предыдущей.");root.appendChild(sub);
var total=CATS.reduce(function(a,c){return a+S.progress[c.id];},0);
var info=A.E("div","chips");info.innerHTML='<span class="chip acc">🖼️ 10 тем · 10 000 картин в генераторе</span><span class="chip">Открыто: '+total+'</span>';root.appendChild(info);
var cats=A.E("div");cats.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:12px 0";
CATS.forEach(function(c){var b=A.E("button","btn");b.type="button";b.setAttribute("data-coloring-category",c.id);b.style.cssText="min-height:84px;min-width:0;padding:8px;text-align:left;white-space:normal;display:flex;align-items:center;gap:10px;justify-content:flex-start";var thumb=makeArt(c,1),thumbSrc="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svgMarkup(thumb,null));b.innerHTML='<span style="width:64px;height:64px;flex:0 0 64px;border-radius:12px;background:#fffdf4;overflow:hidden;border:1px solid #d5d0c4"><img alt="" src="'+thumbSrc+'" style="width:100%;height:100%;object-fit:contain"></span><span style="min-width:0;flex:1 1 0;overflow-wrap:normal;word-break:normal;font-size:clamp(13px,4vw,16px)"><b>'+c.name+'</b><br><small>'+S.progress[c.id]+'/1000 открыто</small></span>';b.onclick=function(){S.cat=c.id;S.index=1;S.page=0;S.grid=null;draw(S);};cats.appendChild(b);});
root.appendChild(cats);
var cat=CATS.filter(function(c){return c.id===S.cat;})[0]||CATS[0],bar=A.E("div","task",cat.icon+" "+cat.name);root.appendChild(bar);
var grid=A.E("div");grid.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px";
var first=S.page*24+1,last=Math.min(1000,first+23);for(var i=first;i<=last;i++){(function(n){
var unlocked=n<=S.progress[cat.id],b=A.E("button","btn");b.type="button";b.disabled=!unlocked;b.style.cssText="min-height:76px;white-space:normal;text-align:left;display:flex;gap:8px;align-items:center;opacity:"+(unlocked?"1":".48");
var art=makeArt(cat,n),preview="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svgMarkup(art,null));
b.innerHTML='<span style="width:64px;height:64px;flex:0 0 64px;border-radius:10px;background:#fffdf4;overflow:hidden"><img alt="" src="'+preview+'" style="width:100%;height:100%;object-fit:contain"></span><span style="min-width:0"><b>'+title(cat,n)+'</b><br><small>'+(unlocked?"Открыта":"Сначала заверши предыдущую")+'</small></span>';
b.onclick=function(){if(!unlocked)return;S.index=n;S.art=makeArt(cat,n);S.grid=S.art.grid;S.paint=loadPaint(cat.id,n,S.grid);S.undo=[];S.redo=[];S.done=false;draw(S);};grid.appendChild(b);
})(i);}
root.appendChild(grid);var pager=A.E("div","acts");var prev=A.E("button","btn btn-s");prev.type="button";prev.textContent="← Назад";prev.disabled=S.page===0;prev.onclick=function(){S.page=Math.max(0,S.page-1);draw(S);};var next=A.E("button","btn btn-s");next.type="button";next.textContent="Далее →";next.disabled=last>=1000;next.onclick=function(){S.page=Math.min(41,S.page+1);draw(S);};pager.appendChild(prev);pager.appendChild(next);root.appendChild(pager);S.ui={root:root};
}
function drawCanvas(S,root){
var cat=CATS.filter(function(c){return c.id===S.cat;})[0]||CATS[0],art=S.art||makeArt(cat,S.index);S.art=art;
var titleEl=A.E("div","task",cat.name+" · "+title(cat,S.index));root.appendChild(titleEl);
var status=A.E("div","note","Выбери цвет и нажми на закрытую область рисунка. Контуры останутся поверх заливки.");root.appendChild(status);
var pal=A.E("div");pal.style.cssText="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin:8px 0";
PALETTE.slice(1).forEach(function(color,i){var b=A.E("button","btn");b.type="button";b.setAttribute("data-coloring-color",String(i+1));b.style.cssText="min-height:42px;padding:4px;border:2px solid "+(S.selected===i+1?"#fff":"#ffffff33")+";background:"+color+";color:#111";b.textContent=String(i+1);b.title=names[i+1];b.onclick=function(){S.selected=i+1;draw(S);};pal.appendChild(b);});
var eraser=A.E("button","btn");eraser.type="button";eraser.setAttribute("data-coloring-color","0");eraser.textContent="⌫ Ластик";eraser.style.cssText="min-height:42px;padding:4px;background:#e9e3d2;color:#26334a;border:2px solid "+(S.selected===0?"#22d3ee":"#ffffff33");eraser.onclick=function(){S.selected=0;draw(S);};pal.appendChild(eraser);root.appendChild(pal);
var scroller=A.E("div");scroller.style.cssText="width:100%;overflow:auto;display:flex;justify-content:center;touch-action:pan-x pan-y";
var board=A.E("div");board.setAttribute("data-coloring-board","true");board.style.cssText="position:relative;flex:0 0 auto;width:"+Math.round(Math.min(520,Math.max(260,(W.innerWidth||360)-48))*S.zoom)+"px;max-width:none;aspect-ratio:1;margin:8px auto;background:#fffdf4;border:1px solid #d5d0c4;border-radius:16px;box-shadow:0 8px 24px #0005;overflow:hidden";
board.innerHTML=svgMarkup(art,S.paint);
function paintRegion(index){
 var region=art.regions[index],cells=art.cells[index],value=S.selected,changes=[];
 cells.forEach(function(cell){var old=S.paint[cell.y][cell.x];if(old!==value){changes.push({y:cell.y,x:cell.x,old:old,value:value});S.paint[cell.y][cell.x]=value;}});
 if(!changes.length)return;S.undo.push(changes);S.redo=[];savePaint(S);draw(S);check(S,S.ui.status);
}
art.regions.forEach(function(region,i){
 var cells=art.cells[i];if(!cells.length)return;
 var xs=region.points.map(function(p){return p[0];}),ys=region.points.map(function(p){return p[1];}),minX=Math.min.apply(null,xs),maxX=Math.max.apply(null,xs),minY=Math.min.apply(null,ys),maxY=Math.max.apply(null,ys);
 var b=A.E("button","color-region-hit");b.type="button";b.setAttribute("data-coloring-region",String(i));b.setAttribute("aria-label","Область "+(i+1)+", цвет "+region.target);
 var clip=region.points.map(function(p){return((p[0]-minX)/(maxX-minX)*100).toFixed(2)+"% "+((p[1]-minY)/(maxY-minY)*100).toFixed(2)+"%";}).join(",");
 b.style.cssText="position:absolute;left:"+(minX/6)+"%;top:"+(minY/6)+"%;width:"+((maxX-minX)/6)+"%;height:"+((maxY-minY)/6)+"%;padding:0;border:0;border-radius:0;background:transparent;clip-path:polygon("+clip+");touch-action:manipulation;cursor:pointer";
 b.onclick=function(){paintRegion(i);};board.appendChild(b);
});
scroller.appendChild(board);root.appendChild(scroller);
var actions=A.E("div","acts");actions.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px";
function action(label,key,fn,disabled){var b=A.E("button","btn btn-s");b.type="button";b.textContent=label;b.setAttribute("data-coloring-action",key);b.disabled=!!disabled;b.style.cssText="min-width:0;white-space:normal";b.onclick=fn;actions.appendChild(b);return b;}
action("← К альбому","back",function(){S.grid=null;S.art=null;draw(S);});
var undo=action("↶ Отменить","undo",function(){var tx=S.undo.pop();if(!tx)return;tx.forEach(function(v){S.paint[v.y][v.x]=v.old;});S.redo.push(tx);savePaint(S);draw(S);},!S.undo.length||S.done);
var redo=action("↷ Повторить","redo",function(){var tx=S.redo.pop();if(!tx)return;tx.forEach(function(v){S.paint[v.y][v.x]=v.value;});S.undo.push(tx);savePaint(S);draw(S);},!S.redo.length||S.done);
action("Залить номер","fill",function(){if(S.done)return;var tx=[];for(var y=0;y<N;y++)for(var x=0;x<N;x++)if(S.grid[y][x]===S.selected&&S.paint[y][x]!==S.selected){tx.push({y:y,x:x,old:S.paint[y][x],value:S.selected});S.paint[y][x]=S.selected;}if(tx.length){S.undo.push(tx);S.redo=[];savePaint(S);draw(S);check(S,S.ui.status);}else A.toast("Клеток с этим номером больше нет");},S.done);
action("− Масштаб","zoom-out",function(){S.zoom=Math.max(.75,Math.round((S.zoom-.1)*10)/10);draw(S);});
action("+ Масштаб","zoom-in",function(){S.zoom=Math.min(1.35,Math.round((S.zoom+.1)*10)/10);draw(S);});
action("Очистить","reset",function(){if(S.done)return;S.paint=S.grid.map(function(row){return row.map(function(){return 0;});});S.undo=[];S.redo=[];savePaint(S);draw(S);},S.done);
action("Экспорт SVG","export",function(){try{var blob=new Blob([svgMarkup(art,S.paint)],{type:"image/svg+xml"}),url=W.URL.createObjectURL(blob),a=W.document.createElement("a");a.href=url;a.download="umnyi-mozg-"+S.cat+"-"+S.index+".svg";a.click();W.setTimeout(function(){W.URL.revokeObjectURL(url);},1000);}catch(e){A.toast("Не удалось экспортировать рисунок");}});
root.appendChild(actions);
var legend=A.E("div","note","Оригинальный векторный line-art · заливка закрытых областей · контуры остаются поверх цвета · масштабирование и локальное сохранение.");root.appendChild(legend);S.ui={root:root,status:status,undo:undo,redo:redo};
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
A.ORDER.push("coloring");A.META.coloring={n:"Раскраски",i:"🖍️",d:"Оригинальный SVG-альбом из 10 тематических коллекций"};
A.G.coloring={gen:gen,draw:draw,hint:function(S){if(!S.grid)return;for(var y=0;y<N;y++)for(var x=0;x<N;x++)if(S.grid[y][x]&&!S.paint[y][x]){S.selected=S.grid[y][x];draw(S);A.toast("Подсказка: выбран цвет "+S.selected);return;}},stop:function(S){if(S)S.ui=null;},help:"Выбирай тему, открывай картины по порядку и выбирай цвет и закрашивай закрытые области в оригинальном контурном рисунке. Следующая картина открывается только после правильного завершения предыдущей. Прогресс каждой темы сохраняется отдельно."};
})();
