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
 var k=CATS.indexOf(cat),v=(index-1)%10,r=[],add=function(x){r.push(x);},e=regionEllipse,p=regionPoly,q=regionRect;
 function star(t,cx,cy,ro,ri,n,phase){var pts=[];for(var i=0;i<n*2;i++){var an=i*Math.PI/n+(phase||0),rad=i%2?ri:ro;pts.push([cx+Math.cos(an)*rad,cy+Math.sin(an)*rad]);}add(p(t,pts));}
 function petals(cx,cy,count,rx,ry,target){for(var i=0;i<count;i++){var an=i*2*Math.PI/count;add(e(target,cx+Math.cos(an)*rx,cy+Math.sin(an)*ry,30,52,an));}}
 function tree(cx,top,wide,target){add(q(target,cx-17,top+wide,cx+17,555));add(p(target,[[cx,top],[cx-wide,top+wide*1.1],[cx+wide,top+wide*1.1]]));add(p(target,[[cx,top+wide*.35],[cx-wide*.8,top+wide*1.55],[cx+wide*.8,top+wide*1.55]]));}
 switch(k){
 case 0:
  if(v===0||v===9){add(e(1,300,355,105,135));add(e(2,300,215,112,100));add(p(3,[[205,190],[220,75],[280,175]]));add(p(3,[[320,175],[380,75],[395,190]]));add(e(4,255,225,17,22));add(e(4,345,225,17,22));add(e(5,300,275,42,26));add(e(6,300,430,60,45));if(v===9){for(var st=0;st<5;st++)add(p(7,[[220+st*35,325],[240+st*35,300],[260+st*35,325],[240+st*35,350]]));}}
  else if(v===1){add(e(1,300,350,112,135));add(e(2,300,220,105,95));add(p(3,[[210,190],[160,80],[280,170]]));add(p(3,[[320,170],[440,80],[390,190]]));add(e(4,255,225,15,20));add(e(4,345,225,15,20));add(p(5,[[260,280],[300,315],[340,280],[300,350]]));add(e(6,300,440,65,35));}
  else if(v===2){add(e(1,300,340,125,150));add(e(2,300,210,115,105));add(e(3,215,145,42,48));add(e(3,385,145,42,48));add(e(4,260,220,25,30));add(e(4,340,220,25,30));add(p(5,[[300,270],[260,315],[300,345],[340,315]]));add(p(6,[[185,330],[90,430],[205,450]]));add(p(6,[[415,330],[510,430],[395,450]]));}
  else if(v===3){add(e(1,300,350,115,140));add(e(2,300,220,110,100));add(e(3,205,155,40,45));add(e(3,395,155,40,45));add(e(4,255,225,28,30));add(e(4,345,225,28,30));add(e(5,300,285,45,28));add(e(6,240,430,48,55));add(e(6,360,430,48,55));}
  else if(v===4){add(e(1,300,370,90,145));add(e(2,300,220,105,90));add(p(3,[[220,190],[195,80],[270,175]]));add(p(3,[[380,190],[405,80],[330,175]]));add(p(4,[[260,160],[220,95],[280,130],[300,55],[320,130],[380,95],[340,160]]));add(e(5,260,220,14,18));add(e(5,340,220,14,18));add(p(6,[[260,320],[220,400],[280,375]]));add(p(6,[[340,320],[380,400],[320,375]]));}
  else if(v===5){add(e(1,300,355,105,135));add(e(2,300,220,110,100));add(p(3,[[210,190],[190,85],[275,175]]));add(p(3,[[325,175],[410,85],[390,190]]));add(p(4,[[200,260],[260,230],[300,270],[340,230],[400,260],[340,305],[260,305]]));add(e(5,260,220,14,18));add(e(5,340,220,14,18));add(e(6,300,430,62,38));}
  else if(v===6){add(e(1,300,360,85,155));add(e(2,300,205,105,90));add(p(3,[[210,195],[230,70],[285,175]]));add(p(3,[[315,175],[370,70],[390,195]]));add(e(4,260,215,14,18));add(e(4,340,215,14,18));add(p(5,[[205,290],[130,350],[210,380]]));add(p(5,[[395,290],[470,350],[390,380]]));add(p(6,[[230,460],[300,500],[370,460]]));}
  else if(v===7){add(e(1,300,300,35,55));for(var wing=0;wing<4;wing++){var side=wing%2?1:-1,top=wing<2?-1:1;add(e(2+wing,300+side*100,300+top*85,85,58,side*.5));}add(q(6,290,330,310,465));add(p(7,[[290,465],[250,535],[295,500]]));add(p(7,[[310,465],[350,535],[305,500]]));}
  else{add(e(1,300,360,105,150));add(e(2,300,210,100,95));add(p(3,[[210,190],[220,75],[280,180]]));add(p(3,[[320,180],[380,75],[390,190]]));add(e(4,260,220,20,28));add(e(4,340,220,20,28));add(p(5,[[250,300],[300,330],[350,300],[300,360]]));add(p(6,[[195,330],[100,405],[205,450]]));add(p(6,[[405,330],[500,405],[395,450]]));}
  break;
 case 1:
  if(v===0||v===1||v===7){var count=v===7?8:v===1?5:6;petals(300,245,count,92,92,3);add(e(4,300,245,40,40));add(q(2,286,285,314,530));add(e(5,230,420,65,25,-.4));add(e(5,370,455,65,25,.4));}
  else if(v===2||v===6||v===9){tree(300,v===9?90:120,v===6?160:135,3);for(var leaf=0;leaf<6;leaf++)add(e(4,210+(leaf%3)*85,210+Math.floor(leaf/3)*85,28,30));}
  else if(v===3){add(p(2,[[35,520],[180,270],[260,380],[390,140],[565,520]]));add(p(3,[[170,520],[315,300],[450,520]]));add(e(4,465,125,45,45));add(p(5,[[265,520],[300,420],[335,520]]));add(e(5,150,185,18,18));add(e(5,500,255,14,14));add(p(6,[[75,520],[115,465],[155,520]]));}
  else if(v===4){add(q(2,270,120,330,540));for(var fall=0;fall<5;fall++)add(p(3,[[275+fall*10,180],[285+fall*10,180],[300+fall*10,500],[290+fall*10,500]]));add(e(4,300,550,150,22));}
  else if(v===5){add(q(2,275,300,325,555));add(e(3,300,220,55,110));for(var arm=0;arm<5;arm++)add(p(4,[[300,390],[250+arm*25,235],[275+arm*25,220],[310,390]]));add(e(5,300,180,30,25));}
  else if(v===8){add(q(2,285,300,315,555));for(var fr=0;fr<7;fr++){var fx=300+(fr%2?1:-1)*(45+fr*15),fy=210+fr*45;add(p(3,[[300,fy],[fx,fy-55],[fx+((fr%2)?-35:35),fy+25]]));}}
  break;
 case 2:
  if(v===0||v===4||v===6||v===7){add(p(2,[[245,470],[245,230],[300,145],[355,230],[355,470]]));add(p(3,[[245,235],[300,95],[355,235]]));add(p(4,[[245,370],[165,465],[245,445]]));add(p(4,[[355,370],[435,465],[355,445]]));add(e(5,300,285,42,42));add(p(6,[[260,470],[300,570],[340,470]]));add(q(7,270,465,330,505));}
  else if(v===1||v===8){add(e(2,300,300,125,125));add(e(3,300,300,85,85));add(p(4,[[175,300],[65,220],[65,380]]));add(p(4,[[425,300],[535,220],[535,380]]));add(e(5,300,300,20,20));add(e(6,420,170,28,28));}
  else if(v===2){add(q(2,260,230,340,370));add(p(3,[[260,230],[170,165],[90,240],[170,315]]));add(p(3,[[340,230],[430,165],[510,240],[430,315]]));add(e(4,300,300,35,35));add(p(5,[[300,370],[245,475],[355,475]]));add(e(6,300,500,55,18));}
  else if(v===3){add(e(2,420,180,45,45));add(p(3,[[390,200],[280,300],[150,410],[60,500],[240,450],[370,330]]));add(p(4,[[390,200],[430,130],[450,215],[520,260],[440,275]]));star(5,110,120,22,9,5);star(5,180,170,16,7,5);}
  else{for(var g=0;g<5;g++)add(e(2,300+Math.cos(g*1.25)*75,300+Math.sin(g*1.25)*75,85-g*11,60-g*7,g*.7));add(e(3,300,300,24,24));for(var sp=0;sp<6;sp++)star(4,75+sp*88,100+(sp%2)*390,14,6,5);}
  break;
 case 3:
  if(v===0||v===5){add(e(2,300,340,100,90));add(e(3,405,245,65,55));add(p(4,[[370,230],[390,130],[425,225]]));add(p(5,[[230,310],[90,190],[150,390],[270,420]]));add(p(5,[[340,310],[510,170],[450,390],[330,420]]));add(e(6,410,230,12,12));add(p(7,[[390,390],[510,470],[430,445]]));}
  else if(v===1){add(e(2,300,300,110,120));add(e(3,300,170,85,70));add(p(4,[[220,170],[235,70],[285,145]]));add(p(4,[[315,145],[365,70],[380,170]]));add(e(5,270,180,12,12));add(e(5,330,180,12,12));add(e(6,300,345,48,48));}
  else if(v===2||v===8){for(var tower=0;tower<3;tower++){var tx=155+tower*145;add(q(2,tx-42,270,tx+42,535));add(p(3,[[tx-55,270],[tx,145],[tx+55,270]]));add(q(4,tx-15,350,tx+15,410));}add(q(5,245,435,355,555));add(p(6,[[120,260],[300,75],[480,260]]));}
  else if(v===3||v===7){add(p(2,[[300,55],[350,235],[500,300],[350,365],[300,545],[250,365],[100,300],[250,235]]));add(p(3,[[300,80],[325,280],[300,500],[275,280]]));add(e(4,300,300,35,35));add(p(5,[[120,300],[300,275],[480,300],[300,325]]));}
  else if(v===4){add(e(2,170,300,70,70));add(q(3,235,285,465,315));add(q(4,260,315,285,380));add(q(4,315,315,340,405));add(e(5,170,300,35,35));add(p(6,[[465,285],[520,250],[520,350],[465,315]]));}
  else if(v===6){add(p(2,[[70,430],[160,330],[250,380],[350,300],[540,430],[470,520],[130,520]]));add(q(3,250,280,350,420));add(p(4,[[250,280],[220,175],[300,225],[380,175],[350,280]]));add(e(5,170,300,35,45));add(e(5,430,340,30,40));}
  else{add(p(2,[[300,70],[410,250],[360,500],[240,500],[190,250]]));add(e(3,300,300,65,65));add(p(4,[[190,250],[95,170],[180,340]]));add(p(4,[[410,250],[505,170],[420,340]]));add(e(5,300,500,70,20));}
  break;
 case 4:
  if(v===0||v===2||v===3||v===5||v===9){add(e(2,285,300,145,90));add(p(3,[[420,300],[545,215],[545,385]]));add(p(4,[[255,245],[300,155],[345,245]]));add(e(5,320,280,18,18));for(var sc=0;sc<3;sc++)add(e(6,245+sc*45,330,10,18));}
  else if(v===1){for(var arm=0;arm<5;arm++){var an=arm*Math.PI*2/5-Math.PI/2;add(p(2,[[300,300],[300+Math.cos(an)*190,300+Math.sin(an)*190],[300+Math.cos(an+.45)*65,300+Math.sin(an+.45)*65]]));}add(e(3,300,300,55,55));}
  else if(v===4||v===6){add(e(2,300,250,115,85));for(var tent=0;tent<8;tent++){var tx=160+tent*40;add(p(3,[[tx,310],[tx-25,410],[tx+15,490],[tx+30,410]]));}add(e(4,250,230,14,14));add(e(4,350,230,14,14));}
  else if(v===7){for(var co=0;co<6;co++){var bx=90+co*80;add(p(2,[[bx,520],[bx+15,390],[bx+35,330],[bx+50,390],[bx+65,520]]));add(e(3,bx+35,330,30,30));}add(e(4,300,555,220,15));}
  else{add(p(2,[[300,120],[470,300],[300,500],[130,300]]));add(e(3,300,300,80,80));add(e(4,300,300,30,30));add(p(5,[[300,500],[245,570],[355,570]]));}
  break;
 case 5:
  if(v===0||v===2||v===7){add(p(2,[[95,380],[145,285],[420,285],[505,380],[485,455],[110,455]]));add(p(3,[[175,305],[235,235],[335,235],[390,305]]));add(e(4,175,455,55,55));add(e(4,410,455,55,55));add(q(5,45,515,555,545));}
  else if(v===1){add(p(2,[[90,430],[300,170],[510,430]]));add(q(3,275,430,325,540));add(p(4,[[90,430],[200,460],[300,430],[400,460],[510,430]]));add(q(5,180,300,420,340));}
  else if(v===3||v===8){add(e(2,300,305,48,205,Math.PI/2));add(p(3,[[270,305],[70,245],[115,340],[270,355]]));add(p(3,[[330,305],[530,245],[485,340],[330,355]]));add(p(4,[[260,170],[300,80],[340,170]]));add(p(5,[[270,480],[220,545],[300,515],[380,545],[330,480]]));}
  else if(v===4){add(e(2,170,300,92,92));add(e(2,430,300,92,92));add(p(3,[[170,300],[260,300],[300,390],[340,300],[430,300]]));add(p(4,[[260,300],[300,210],[340,300]]));add(q(5,285,390,315,480));}
  else if(v===5){add(e(2,300,260,130,155));add(p(3,[[205,330],[395,330],[360,390],[240,390]]));add(q(4,270,390,330,490));add(e(5,300,500,50,12));add(e(6,250,235,18,18));add(e(6,350,235,18,18));}
  else if(v===6){add(q(2,65,270,535,430));for(var car=0;car<3;car++){var cx=145+car*155;add(q(3,cx,205,cx+120,270));add(q(4,cx+15,225,cx+55,255));add(q(4,cx+65,225,cx+105,255));add(e(5,cx+30,440,30,30));add(e(5,cx+95,440,30,30));}}
  else{add(p(2,[[90,385],[145,285],[420,285],[510,385],[490,455],[110,455]]));add(q(3,190,310,390,370));add(e(4,175,455,52,52));add(e(4,425,455,52,52));add(q(5,40,520,560,550));}
  break;
 case 6:
  if(v===0||v===1||v===7){add(e(2,300,360,110,135));add(p(3,[[195,280],[210,145],[300,205],[390,145],[405,280]]));add(e(4,250,325,14,18));add(e(4,350,325,14,18));add(e(5,300,390,42,24));add(e(6,300,500,120,24));}
  else if(v===2){add(p(2,[[300,180],[470,510],[130,510]]));add(p(3,[[130,510],[470,510],[300,330]]));for(var seed=0;seed<7;seed++)add(e(4,165+seed*45,285+(seed%2)*55,8,12));}
  else if(v===3||v===9){add(q(2,170,300,430,500));add(q(3,170,250,430,330));add(p(4,[[170,250],[300,140],[430,250]]));add(q(5,205,355,395,390));for(var spr=0;spr<5;spr++)add(e(6,230+spr*35,225,8,8));}
  else if(v===4){add(p(2,[[300,280],[170,510],[430,510]]));petals(300,220,3,80,55,3);add(e(4,300,120,62,62));}
  else if(v===5){add(p(2,[[300,190],[420,300],[370,500],[230,500],[180,300]]));for(var lf=0;lf<6;lf++)add(p(3,[[300,190],[220+lf*30,65],[320,160]]));}
  else if(v===6){tree(300,100,170,3);for(var autumn=0;autumn<8;autumn++)add(e(4,170+(autumn%4)*85,170+Math.floor(autumn/4)*75,22,25));}
  else if(v===8){add(q(2,285,300,315,555));for(var pine=0;pine<4;pine++)add(p(3,[[300,85+pine*90],[190-pine*15,250+pine*75],[410+pine*15,250+pine*75]]));}
  break;
 case 7:
  if(v===0||v===2||v===7){add(q(2,270,300,330,555));petals(300,250,6,85,85,3);add(e(4,300,250,40,40));add(e(5,230,425,65,25,-.4));add(e(5,370,455,65,25,.4));}
  else if(v===1){add(p(2,[[300,120],[480,300],[300,500],[120,300]]));add(p(3,[[300,160],[420,300],[300,460],[180,300]]));add(e(4,300,300,48,48));}
  else if(v===3){add(p(2,[[35,520],[185,260],[265,380],[390,150],[565,520]]));add(p(3,[[180,520],[315,300],[445,520]]));add(e(4,470,120,45,45));}
  else if(v===4||v===5){add(q(2,170,300,430,500));add(p(3,[[170,300],[300,150],[430,300]]));add(q(4,205,350,395,400));add(p(5,[[250,500],[300,440],[350,500]]));}
  else if(v===6){add(q(2,275,130,325,555));for(var fr=0;fr<6;fr++)add(p(3,[[300,180+fr*55],[170,230+fr*55],[300,255+fr*55]]));}
  else if(v===8){add(q(2,280,260,320,555));for(var pag=0;pag<4;pag++)add(p(3,[[300,100+pag*90],[170-pag*10,260+pag*90],[430+pag*10,260+pag*90]]));}
  else{add(q(2,275,180,325,555));add(p(3,[[300,70],[180,260],[420,260]]));add(p(4,[[300,170],[210,330],[390,330]]));}
  break;
 case 8:
  if(v===0||v===4||v===7){for(var arm=0;arm<8;arm++){var aa=arm*Math.PI/4;add(p(2+arm%4,[[300,300],[300+Math.cos(aa)*230,300+Math.sin(aa)*230],[300+Math.cos(aa+.25)*85,300+Math.sin(aa+.25)*85]]));}star(6,300,300,85,35,8);}
  else if(v===1||v===9){for(var yy=0;yy<5;yy++)for(var xx=0;xx<5;xx++){var cx=90+xx*105,cy=100+yy*100;add(p(2+(xx+yy)%4,[[cx,cy-30],[cx+30,cy],[cx,cy+30],[cx-30,cy]]));}}
  else if(v===2){for(var ring=0;ring<7;ring++)add(e(2+ring%4,300,300,35+ring*25,35+ring*25));}
  else if(v===3){for(var spiral=0;spiral<10;spiral++)add(e(2+spiral%4,300+Math.sin(spiral)*spiral*13,300+Math.cos(spiral)*spiral*13,25+spiral*8,18+spiral*7,spiral*.3));}
  else if(v===5){add(p(2,[[300,70],[530,300],[300,530],[70,300]]));add(p(3,[[300,120],[480,300],[300,480],[120,300]]));add(p(4,[[300,180],[420,300],[300,420],[180,300]]));add(e(5,300,300,45,45));}
  else if(v===6){for(var tile=0;tile<4;tile++)for(var t2=0;t2<4;t2++)add(q(2+(tile+t2)%4,100+tile*100,100+t2*100,180+tile*100,180+t2*100));}
  else{for(var snow=0;snow<6;snow++){var sa=snow*Math.PI/3;add(p(2,[[300,300],[300+Math.cos(sa)*220,300+Math.sin(sa)*220],[300+Math.cos(sa+.2)*65,300+Math.sin(sa+.2)*65]]));}star(6,300,300,55,20,6);}
  break;
 case 9:
  add(e(2,300,185,78+(v%3)*9,85));add(q(3,245,280,355,520));add(p(4,[[245,315],[145-v*3,390],[185,430],[270,365]]));add(p(4,[[355,315],[455+v*3,390],[415,430],[330,365]]));add(q(5,275,520,325,575));add(e(6,300,185,24,24));
  if(v===1||v===4||v===9){add(p(7,[[230,300],[300,230],[370,300],[300,340]]));add(q(8,270,110,330,140));}
  else if(v===2||v===6){add(e(7,300,385,45,45));add(p(8,[[255,125],[300,55],[345,125]]));}
  else if(v===3||v===7){add(p(7,[[300,100],[260,165],[340,165]]));add(q(8,265,350,335,390));}
  else{add(q(7,250,115,350,145));add(e(8,300,390,35,35));}
  break;
 }
 var shift=(v-4.5)*7;
 add(e(8,82+v*3,105,22,22));add(e(9,518-v*3,495,22,22));add(e(7,300,545,24,24));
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
A.ORDER.push("coloring");A.META.coloring={n:"Раскраски",i:"🖍️",d:"100 оригинальных SVG-иллюстраций в 10 тематических коллекциях"};
A.G.coloring={gen:gen,draw:draw,__testMakeArt:function(id,index){return makeArt(CATS.filter(function(c){return c.id===id;})[0]||CATS[0],index);},__testSvgMarkup:svgMarkup,hint:function(S){if(!S.grid)return;for(var y=0;y<N;y++)for(var x=0;x<N;x++)if(S.grid[y][x]&&!S.paint[y][x]){S.selected=S.grid[y][x];draw(S);A.toast("Подсказка: выбран цвет "+S.selected);return;}},stop:function(S){if(S)S.ui=null;},help:"Выбирай тему, открывай картины по порядку и выбирай цвет и закрашивай закрытые области в оригинальном контурном рисунке. Следующая картина открывается только после правильного завершения предыдущей. Прогресс каждой темы сохраняется отдельно."};
})();
