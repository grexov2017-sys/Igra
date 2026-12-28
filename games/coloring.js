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
function progress(){var p=read();CATS.forEach(function(c){var n=+p[c.id];p[c.id]=Math.max(1,Math.min(10,isFinite(n)?Math.floor(n):1));});return p;}
function insidePoly(x,y,pts){var inside=false;for(var i=0,j=pts.length-1;i<pts.length;j=i++){var xi=pts[i][0],yi=pts[i][1],xj=pts[j][0],yj=pts[j][1];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi+0.000001)+xi)inside=!inside;}return inside;}
function makeArt(cat,index){var art=W.UMColoringRegions&&W.UMColoringRegions.make(cat.id,index);if(!art||!art.regions.length)throw new Error("SVG without closed regions: "+cat.id+"/"+index);var regions=art.regions,grid=[],map=[],cells=regions.map(function(){return[];});for(var y=0;y<N;y++){var gr=[],mr=[];for(var x=0;x<N;x++){var px=(x+.5)*600/N,py=(y+.5)*600/N,found=-1;for(var q=regions.length-1;q>=0;q--)if(insidePoly(px,py,regions[q].points)){found=q;break;}gr.push(found<0?0:regions[found].target);mr.push(found);if(found>=0)cells[found].push({y:y,x:x});}grid.push(gr);map.push(mr);}return{regions:regions,grid:grid,map:map,cells:cells,source:art.source};}
function picture(cat,index){return makeArt(cat,index).grid;}
function distanceToPolygon(x,y,points){
 var inside=false,min=Infinity;
 for(var i=0,j=points.length-1;i<points.length;j=i++){
  var a=points[i],b=points[j],dx=b[0]-a[0],dy=b[1]-a[1],t=dx||dy?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy))):0;
  var px=a[0]+t*dx,py=a[1]+t*dy,d=(x-px)*(x-px)+(y-py)*(y-py);if(d<min)min=d;
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return(inside?1:-1)*Math.sqrt(min);
}
function polylabel(points){
 var xs=points.map(function(p){return p[0];}),ys=points.map(function(p){return p[1];}),minX=Math.min.apply(null,xs),maxX=Math.max.apply(null,xs),minY=Math.min.apply(null,ys),maxY=Math.max.apply(null,ys);
 var step=Math.max(1,Math.min(maxX-minX,maxY-minY)/12),best={x:(minX+maxX)/2,y:(minY+maxY)/2,d:-Infinity};
 for(var pass=0;pass<5;pass++){
  var bx=best.x,by=best.y,bd=best.d;
  for(var y=Math.max(minY,best.y-step*2);y<=Math.min(maxY,best.y+step*2);y+=step/2)for(var x=Math.max(minX,best.x-step*2);x<=Math.min(maxX,best.x+step*2);x+=step/2){var d=distanceToPolygon(x,y,points);if(d>bd){bd=d;bx=x;by=y;}}
  best={x:bx,y:by,d:bd};step/=2;
 }
 return best;
}
function svgMarkup(art,paint,selected){
 var defs='<defs><pattern id="um-selected-hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="14" height="14" fill="#fff4b8" fill-opacity=".72"/><path d="M0 0V14" stroke="#d18a12" stroke-width="5" stroke-opacity=".72"/></pattern></defs>';
 var shapes=art.regions.map(function(region,i){
  var filled=!!(paint&&art.cells[i].length&&art.cells[i].every(function(cell){return paint[cell.y][cell.x]===region.target;}));
  var d=region.path,fill=filled?PALETTE[region.target]:"#fffdf4",label="";
  if(!filled&&selected===region.target)fill="url(#um-selected-hatch)";
  if(!filled){var p=polylabel(region.points);label='<text x="'+p.x.toFixed(1)+'" y="'+(p.y+9).toFixed(1)+'" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" font-weight="800" fill="#26354a" stroke="#fff" stroke-width="5" paint-order="stroke" pointer-events="none">'+region.target+'</text>';}
  return'<path data-region-shape="'+i+'" d="'+d+'" fill="'+fill+'" stroke="#24334a" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>'+label;
 }).join("");
 return'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">'+defs+'<rect width="600" height="600" rx="24" fill="#fffdf4"/>'+shapes+'<path d="M35 565 H565" stroke="#d7d0c0" stroke-width="4" stroke-linecap="round"/></svg>';
}
function title(cat,index){return cat.base[(index-1)%cat.base.length]+" · "+String(index).padStart(4,"0");}
function gen(){var p=progress();return{cat:CATS[0].id,index:1,page:0,grid:null,paint:null,art:null,selected:1,progress:p,done:false,undo:[],redo:[],zoom:1,ui:null};}
function mountAlbum(S){
var root=A.E("div","card rise");root.style.cssText="width:100%;max-width:760px;margin:0 auto;padding:12px;box-sizing:border-box";
var h=A.E("div","task","Альбом раскрасок");root.appendChild(h);
var sub=A.E("div","note","В каждой теме первая картина открыта. Следующая появляется только после правильного завершения предыдущей.");root.appendChild(sub);
var total=CATS.reduce(function(a,c){return a+S.progress[c.id];},0);
var info=A.E("div","chips");info.innerHTML='<span class="chip acc">🖼️ 10 тем · 100 оригинальных рисунков</span><span class="chip">Открыто: '+total+'</span>';root.appendChild(info);
var cats=A.E("div");cats.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:12px 0";
CATS.forEach(function(c){var b=A.E("button","btn");b.type="button";b.setAttribute("data-coloring-category",c.id);b.style.cssText="min-height:68px;min-width:0;padding:6px;text-align:left;white-space:normal;display:flex;align-items:center;gap:6px;justify-content:flex-start";var thumb=makeArt(c,1),thumbSrc="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svgMarkup(thumb,null));b.innerHTML='<span style="width:40px;height:40px;flex:0 0 40px;border-radius:10px;background:#fffdf4;overflow:hidden;border:1px solid #d5d0c4"><img alt="" src="'+thumbSrc+'" style="width:100%;height:100%;object-fit:contain"></span><span style="min-width:0;flex:1 1 0;overflow-wrap:normal;word-break:normal;font-size:clamp(13px,4vw,16px)"><b>'+c.name+'</b><br><small>'+S.progress[c.id]+'/10 открыто</small></span>';b.onclick=function(){S.cat=c.id;S.index=1;S.page=0;S.grid=null;draw(S);};cats.appendChild(b);});
root.appendChild(cats);
var cat=CATS.filter(function(c){return c.id===S.cat;})[0]||CATS[0],bar=A.E("div","task",cat.icon+" "+cat.name);root.appendChild(bar);
var grid=A.E("div");grid.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px";
var first=S.page*24+1,last=Math.min(10,first+23);for(var i=first;i<=last;i++){(function(n){
var unlocked=n<=S.progress[cat.id],b=A.E("button","btn");b.type="button";b.disabled=!unlocked;b.style.cssText="min-height:76px;white-space:normal;text-align:left;display:flex;gap:8px;align-items:center;opacity:"+(unlocked?"1":".48");
var art=makeArt(cat,n),preview="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svgMarkup(art,null));b.setAttribute("data-coloring-picture",String(n));
b.innerHTML='<span style="width:64px;height:64px;flex:0 0 64px;border-radius:10px;background:#fffdf4;overflow:hidden"><img alt="" src="'+preview+'" style="width:100%;height:100%;object-fit:contain"></span><span style="min-width:0"><b>'+title(cat,n)+'</b><br><small>'+(unlocked?"Открыта":"Сначала заверши предыдущую")+'</small></span>';
b.onclick=function(){if(!unlocked)return;S.index=n;S.art=makeArt(cat,n);S.grid=S.art.grid;S.paint=loadPaint(cat.id,n,S.grid);S.undo=[];S.redo=[];S.done=false;draw(S);};grid.appendChild(b);
})(i);}
root.appendChild(grid);var pager=A.E("div","acts");var prev=A.E("button","btn btn-s");prev.type="button";prev.textContent="← Назад";prev.disabled=S.page===0;prev.onclick=function(){S.page=Math.max(0,S.page-1);draw(S);};var next=A.E("button","btn btn-s");next.type="button";next.textContent="Далее →";next.disabled=last>=10;next.onclick=function(){S.page=Math.min(0,S.page+1);draw(S);};pager.appendChild(prev);pager.appendChild(next);root.appendChild(pager);S.ui={root:root};
}
function drawCanvas(S,root){
var cat=CATS.filter(function(c){return c.id===S.cat;})[0]||CATS[0],art=S.art||makeArt(cat,S.index);S.art=art;
var titleEl=A.E("div","task",cat.name+" · "+title(cat,S.index));root.appendChild(titleEl);
var status=A.E("div","note","Выбери цвет и нажми на закрытую область рисунка. Контуры останутся поверх заливки.");root.appendChild(status);
var pal=A.E("div");pal.setAttribute("data-coloring-palette","true");pal.style.cssText="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px;margin:8px 0;padding:8px;background:#10243a;border:2px solid #d6a84d;border-radius:14px;box-shadow:0 5px 16px #0005";
PALETTE.slice(1).forEach(function(color,i){var number=i+1,total=0,done=0;art.regions.forEach(function(region,k){if(region.target===number){total++;if(art.cells[k].length&&art.cells[k].every(function(cell){return S.paint[cell.y][cell.x]===number;}))done++;}});var b=A.E("button","btn");b.type="button";b.setAttribute("data-coloring-color",String(number));b.setAttribute("aria-label","Цвет "+number+": "+done+" из "+total+" областей");b.style.cssText="position:relative;min-height:58px;padding:5px 3px;border:3px solid "+(S.selected===number?"#fff":"#ffffff55")+";border-radius:11px;background:linear-gradient(145deg,#fff8e6 0%,#d9e3ed 100%);color:#15283c;box-shadow:inset 0 1px 0 #fff,0 2px 5px #0007;font-size:19px;font-weight:900;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px";b.innerHTML='<span style="display:block;width:24px;height:24px;border-radius:50%;background:'+color+';border:2px solid #fff;box-shadow:0 1px 4px #0008"></span><span>'+number+' · '+done+'/'+total+'</span>';b.title=names[number]+": "+done+" из "+total+" областей";b.onclick=function(){S.selected=number;draw(S);};pal.appendChild(b);});
var eraser=A.E("button","btn");eraser.type="button";eraser.setAttribute("data-coloring-color","0");eraser.textContent="⌫ Ластик";eraser.style.cssText="min-height:42px;padding:4px;background:#e9e3d2;color:#26334a;border:2px solid "+(S.selected===0?"#22d3ee":"#ffffff33");eraser.onclick=function(){S.selected=0;draw(S);};pal.appendChild(eraser);root.appendChild(pal);
var scroller=A.E("div");scroller.style.cssText="width:100%;overflow:auto;display:flex;justify-content:center;touch-action:pan-x pan-y pinch-zoom";
var board=A.E("div");board.setAttribute("data-coloring-board","true");board.style.cssText="position:relative;flex:0 0 auto;width:"+Math.round(Math.min(520,Math.max(260,(W.innerWidth||360)-48))*S.zoom)+"px;max-width:none;aspect-ratio:1;margin:8px auto;background:#fffdf4;border:1px solid #d5d0c4;border-radius:16px;box-shadow:0 8px 24px #0005;overflow:hidden";
board.innerHTML=svgMarkup(art,S.paint,S.selected);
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
scroller.setAttribute("data-coloring-pan","true");scroller.setAttribute("aria-label","Поле рисунка — перемещай увеличенный холст касанием");scroller.appendChild(board);root.appendChild(scroller);
var actions=A.E("div","acts");actions.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px";
function action(label,key,fn,disabled){var b=A.E("button","btn btn-s");b.type="button";b.textContent=label;b.setAttribute("data-coloring-action",key);b.disabled=!!disabled;b.style.cssText="min-width:0;white-space:normal";b.onclick=fn;actions.appendChild(b);return b;}
action("← К альбому","back",function(){S.grid=null;S.art=null;draw(S);});
var undo=action("↶ Отменить","undo",function(){var tx=S.undo.pop();if(!tx)return;tx.forEach(function(v){S.paint[v.y][v.x]=v.old;});S.redo.push(tx);savePaint(S);draw(S);},!S.undo.length||S.done);
var redo=action("↷ Повторить","redo",function(){var tx=S.redo.pop();if(!tx)return;tx.forEach(function(v){S.paint[v.y][v.x]=v.value;});S.undo.push(tx);savePaint(S);draw(S);},!S.redo.length||S.done);
action("Залить номер","fill",function(){if(S.done)return;var tx=[];for(var y=0;y<N;y++)for(var x=0;x<N;x++)if(S.grid[y][x]===S.selected&&S.paint[y][x]!==S.selected){tx.push({y:y,x:x,old:S.paint[y][x],value:S.selected});S.paint[y][x]=S.selected;}if(tx.length){S.undo.push(tx);S.redo=[];savePaint(S);draw(S);check(S,S.ui.status);}else A.toast("Клеток с этим номером больше нет");},S.done);
action("− Масштаб","zoom-out",function(){S.zoom=Math.max(.75,Math.round((S.zoom-.1)*10)/10);draw(S);});
action("+ Масштаб","zoom-in",function(){S.zoom=Math.min(2,Math.round((S.zoom+.1)*10)/10);draw(S);});
action("Очистить","reset",function(){if(S.done)return;S.paint=S.grid.map(function(row){return row.map(function(){return 0;});});S.undo=[];S.redo=[];savePaint(S);draw(S);},S.done);
action("Экспорт SVG","export",function(){try{var blob=new Blob([svgMarkup(art,S.paint)],{type:"image/svg+xml"}),url=W.URL.createObjectURL(blob),a=W.document.createElement("a");a.href=url;a.download="umnyi-mozg-"+S.cat+"-"+S.index+".svg";a.click();W.setTimeout(function(){W.URL.revokeObjectURL(url);},1000);}catch(e){A.toast("Не удалось экспортировать рисунок");}});
root.appendChild(actions);
var legend=A.E("div","note","Оригинальный векторный line-art · заливка закрытых областей · контуры остаются поверх цвета · масштабирование, перемещение увеличенного холста касанием и локальное сохранение.");root.appendChild(legend);S.ui={root:root,status:status,undo:undo,redo:redo};
}
function check(S,status){
var ok=true,filled=0,total=0;
for(var y=0;y<N;y++)for(var x=0;x<N;x++){var t=S.grid[y][x];if(!t)continue;total++;if(S.paint[y][x])filled++;if(S.paint[y][x]!==t)ok=false;}
status.textContent="Закрашено "+filled+" из "+total+" клеток · "+(ok?"":"Проверь цвета и номера.");
if(!ok||!total)return;
var p=progress(),cat=CATS.filter(function(c){return c.id===S.cat;})[0],before=p[S.cat];if(S.index>=before&&before<10)p[S.cat]=Math.min(10,before+1);write(p);S.progress=p;S.done=true;
status.textContent="✨ Картина завершена правильно! Следующая раскраска в этой теме открыта.";
try{A.Stat.win("coloring");}catch(e){}
try{A.toast("🎨 "+title(cat,S.index)+" завершена — прогресс сохранён!",2600);}catch(e){}
draw(S);
}
function draw(S){var root=A.E("div");if(!S.grid){mountAlbum(S);A.mount(S.ui.root);return;}root.setAttribute("data-coloring-fullscreen","true");root.style.cssText="position:fixed;inset:0;z-index:10000;display:flex;flex-direction:column;overflow:auto;box-sizing:border-box;padding:env(safe-area-inset-top) 10px env(safe-area-inset-bottom);background:radial-gradient(ellipse at 50% 0%,#284b6a 0%,#10243a 65%,#071523 100%);";drawCanvas(S,root);A.mount(root);if(S.done){var st=root.querySelector(".note");if(st)st.textContent="✨ Картина завершена правильно! Следующая раскраска в этой теме открыта.";}}
A.ORDER.push("coloring");A.META.coloring={n:"Раскраски",i:"🖍️",d:"SVG-иллюстрации с областями в 10 тематических коллекциях"};
A.G.coloring={gen:gen,draw:draw,__testMakeArt:function(id,index){return makeArt(CATS.filter(function(c){return c.id===id;})[0]||CATS[0],index);},__testSvgMarkup:svgMarkup,hint:function(S){if(!S.grid)return;for(var y=0;y<N;y++)for(var x=0;x<N;x++)if(S.grid[y][x]&&!S.paint[y][x]){S.selected=S.grid[y][x];draw(S);A.toast("Подсказка: выбран цвет "+S.selected);return;}},stop:function(S){if(S)S.ui=null;},help:"Выбирай тему, открывай картины по порядку и выбирай цвет и закрашивай закрытые области в оригинальном контурном рисунке. Следующая картина открывается только после правильного завершения предыдущей. Прогресс каждой темы сохраняется отдельно."};
})();
