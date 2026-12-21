(function(){
"use strict";
var W=window,D=document;
if(W.__UM_PORTAL_SHELL__)return;
var A=W.__UM_DEBUG__;
if(!A||!A.Screens||!A.Play||!A.G||!A.META||!A.ORDER)return;
["G","Play","DB","Save","Stat","Ledger","UM13","Screens","Snd","Music","FX","THM","Achiev","toast","mount","E","esc","clamp","News","askName","openAbout"].forEach(function(k){if(A[k]!==undefined)W[k]=A[k];});
W.META=A.META;W.ORDER=A.ORDER;
var S=W.Screens,P=W.Play;
W.__UM_PORTAL_SHELL__=true;
var oldMenu=S.menu,oldGames=S.games;
var nav=null,active="home",filter="Все",query="",returnToMore=false;
var categories=["Все","Логика","Слова","Память","Головоломки","Аркады","Настольные","Карточные"];

var PORTAL_COSMETICS={
avatars:[
{id:"mind",n:"Мыслитель",i:"🧠",c:0,r:"Обычный"},
{id:"fox",n:"Хитрая лиса",i:"🦊",c:45,r:"Обычный"},
{id:"owl",n:"Мудрая сова",i:"🦉",c:70,r:"Обычный"},
{id:"robot",n:"Кибербот",i:"🤖",c:110,r:"Редкий"},
{id:"dragon",n:"Дракон",i:"🐉",c:160,r:"Редкий"},
{id:"astronaut",n:"Космонавт",i:"🧑‍🚀",c:220,r:"Эпический"},
{id:"phoenix",n:"Феникс",i:"🔥",c:320,r:"Легендарный"}],
frames:[
{id:"basic",n:"Стандартная",i:"⬜",c:0,r:"Обычный",css:"linear-gradient(145deg,#64748b,#334155)"},
{id:"cyan",n:"Неоновая",i:"💠",c:55,r:"Обычный",css:"linear-gradient(145deg,#22d3ee,#2563eb)"},
{id:"forest",n:"Изумрудная",i:"💚",c:95,r:"Редкий",css:"linear-gradient(145deg,#4ade80,#166534)"},
{id:"royal",n:"Королевская",i:"👑",c:160,r:"Редкий",css:"linear-gradient(145deg,#facc15,#a16207)"},
{id:"arcane",n:"Мистическая",i:"🔮",c:240,r:"Эпический",css:"linear-gradient(145deg,#c084fc,#6d28d9)"},
{id:"legend",n:"Легендарная",i:"✨",c:360,r:"Легендарный",css:"linear-gradient(145deg,#fb7185,#f59e0b,#a78bfa)"}],
cardBacks:[
{id:"classic",n:"Классическая",i:"🂠",c:0,r:"Обычный",css:"repeating-linear-gradient(45deg,#244d42,#244d42 4px,#d2b16a 4px,#d2b16a 6px)"},
{id:"emerald",n:"Изумрудная",i:"💚",c:75,r:"Обычный",css:"repeating-linear-gradient(45deg,#064e3b,#064e3b 5px,#10b981 5px,#10b981 7px)"},
{id:"sapphire",n:"Сапфировая",i:"💎",c:125,r:"Редкий",css:"repeating-linear-gradient(45deg,#172554,#172554 5px,#2563eb 5px,#2563eb 7px)"},
{id:"royal",n:"Королевская",i:"👑",c:190,r:"Эпический",css:"repeating-linear-gradient(45deg,#451a03,#451a03 5px,#d97706 5px,#d97706 7px)"},
{id:"cosmos",n:"Космос",i:"🌌",c:260,r:"Легендарный",css:"radial-gradient(circle at 30% 25%,#a78bfa,#312e81 45%,#090b22 80%)"}],
tables:[
{id:"felt",n:"Зелёный фетр",i:"🟢",c:0,r:"Обычный",css:"radial-gradient(ellipse,#1c674c,#124b38 58%,#0b3025)"},
{id:"ocean",n:"Синий океан",i:"🌊",c:100,r:"Обычный",css:"radial-gradient(ellipse,#155e75,#164e63 58%,#082f49)"},
{id:"royal",n:"Королевский зал",i:"👑",c:180,r:"Редкий",css:"radial-gradient(ellipse,#713f12,#422006 58%,#1c1007)"},
{id:"amethyst",n:"Аметист",i:"🔮",c:240,r:"Эпический",css:"radial-gradient(ellipse,#6b21a8,#3b0764 58%,#190b2b)"},
{id:"midnight",n:"Полночь",i:"🌙",c:320,r:"Легендарный",css:"radial-gradient(ellipse,#334155,#172033 58%,#080d18)"}],
victories:[
{id:"glow",n:"Мягкое сияние",i:"✨",c:0,r:"Обычный",effect:"glow"},
{id:"confetti",n:"Конфетти",i:"🎉",c:110,r:"Обычный",effect:"confetti"},
{id:"stars",n:"Звёздный дождь",i:"🌟",c:190,r:"Редкий",effect:"stars"},
{id:"gold",n:"Золотые искры",i:"💫",c:270,r:"Эпический",effect:"gold"},
{id:"aurora",n:"Северное сияние",i:"🌌",c:360,r:"Легендарный",effect:"aurora"}]};
var MAFIA_COSMETICS={
pokerRoom:[["poker_room_noir","Noir Executive Lounge","🏙️",1800,"radial-gradient(ellipse at 50% 0%,#4b2630,#17131c 58%,#08090d)"],["poker_room_velvet","Бархатный салон","🥀",3200,"radial-gradient(ellipse at 50% 0%,#713047,#28121f 58%,#09070c)"],["poker_room_onyx","Ониксовый кабинет","♟️",4800,"radial-gradient(ellipse at 50% 0%,#47505c,#171c25 58%,#080b10)"],["poker_room_royal","Золотой приват-клуб","👑",7200,"radial-gradient(ellipse at 50% 0%,#70502a,#241a12 58%,#090806)"],["poker_room_skyline","Пентхаус после полуночи","🌃",9500,"radial-gradient(ellipse at 50% 0%,#273f65,#111b31 58%,#060a14)"]],
pokerTable:[["poker_table_walnut","Орех и латунь","🪵",1400,"radial-gradient(ellipse,#315344,#17372d 58%,#101b19)"],["poker_table_burgundy","Бордовый бархат","🍷",2600,"radial-gradient(ellipse,#762b3c,#421726 58%,#1d0b12)"],["poker_table_obsidian","Чёрный обсидиан","🖤",3900,"radial-gradient(ellipse,#424b50,#1a2025 58%,#080b0e)"],["poker_table_emerald","Императорский изумруд","💚",5600,"radial-gradient(ellipse,#18704e,#08402f 58%,#06251e)"],["poker_table_gold","Золотая коллекция","✨",8200,"radial-gradient(ellipse,#82602b,#493014 58%,#1d1308)"]],
pokerBack:[["poker_back_crest","Герб синдиката","♠️",1200,"repeating-linear-gradient(45deg,#25101a,#25101a 5px,#9c6a43 5px,#9c6a43 7px)"],["poker_back_diamond","Чёрный бриллиант","💎",2400,"repeating-linear-gradient(45deg,#111827,#111827 5px,#64748b 5px,#64748b 7px)"],["poker_back_crown","Корона дона","👑",4200,"repeating-linear-gradient(45deg,#3b1b10,#3b1b10 5px,#d6a64f 5px,#d6a64f 7px)"],["poker_back_royal","Красный королевский","🂠",6800,"repeating-linear-gradient(45deg,#4b1022,#4b1022 5px,#e4bd7a 5px,#e4bd7a 7px)"]],
durakRoom:[["durak_room_tavern","Закрытая комната казино","🚬",1600,"radial-gradient(ellipse at 50% 0%,#57402d,#201911 58%,#0b0908)"],["durak_room_club","Красный приват-клуб","🥃",3000,"radial-gradient(ellipse at 50% 0%,#682d3b,#27131d 58%,#0b080c)"],["durak_room_vault","Подземное хранилище","🔐",4600,"radial-gradient(ellipse at 50% 0%,#46534b,#1a211e 58%,#080d0a)"],["durak_room_palace","Дворец карт","🏛️",7000,"radial-gradient(ellipse at 50% 0%,#80623b,#302315 58%,#0c0906)"],["durak_room_rooftop","Крыша над городом","🌆",9200,"radial-gradient(ellipse at 50% 0%,#304d70,#17263b 58%,#070d17)"]],
durakTable:[["durak_table_felt","Классический фетр","🟢",1300,"radial-gradient(ellipse,#28634a,#12402f 58%,#09251c)"],["durak_table_leather","Кожа коньячного цвета","🟤",2500,"radial-gradient(ellipse,#754b2d,#452719 58%,#1c100a)"],["durak_table_sapphire","Сапфировая гладь","🔷",3800,"radial-gradient(ellipse,#245a85,#153754 58%,#081a2b)"],["durak_table_mahogany","Красное дерево","🪵",5400,"radial-gradient(ellipse,#713a2e,#3b1c19 58%,#170b0a)"],["durak_table_midnight","Полночный оникс","🌑",8000,"radial-gradient(ellipse,#4b4d60,#242638 58%,#0b0c14)"]],
durakBack:[["durak_back_spade","Пиковый туз","♠️",1100,"repeating-linear-gradient(135deg,#102b25,#102b25 5px,#c3a36a 5px,#c3a36a 7px)"],["durak_back_red","Красный козырь","♥️",2300,"repeating-linear-gradient(45deg,#4a1421,#4a1421 5px,#e1a3a3 5px,#e1a3a3 7px)"],["durak_back_gold","Золотая масть","♦️",4100,"repeating-linear-gradient(45deg,#3a260d,#3a260d 5px,#d9ad4b 5px,#d9ad4b 7px)"],["durak_back_legend","Чёрный джокер","🃏",6600,"repeating-linear-gradient(45deg,#11131a,#11131a 5px,#77708f 5px,#77708f 7px)"]]};
Object.keys(MAFIA_COSMETICS).forEach(function(k){MAFIA_COSMETICS[k]=MAFIA_COSMETICS[k].map(function(a){return{id:a[0],n:a[1],i:a[2],c:a[3],r:a[3]>=6500?"Легендарный":a[3]>=2300?"Эпический":"Редкий",css:a[4]};});});

function cosmeticProfile(){
var p=W.UM13&&W.UM13.profile;
if(!p)return null;
if(!p.unl||typeof p.unl!=="object")p.unl={};
if(!p.c||typeof p.c!=="object")p.c={};
return p;
}
function cosmeticList(kind){
var map={avatar:PORTAL_COSMETICS.avatars,frame:PORTAL_COSMETICS.frames,cardBack:PORTAL_COSMETICS.cardBacks,table:PORTAL_COSMETICS.tables,victory:PORTAL_COSMETICS.victories};
return map[kind]||MAFIA_COSMETICS[kind]||[];
}
function cosmeticOwned(kind,id){
var p=cosmeticProfile(),list=cosmeticList(kind);
return !!(list.length&&list[0].id===id&&!MAFIA_COSMETICS[kind])||!!(p&&p.unl["portal:"+kind+":"+id]);
}
function cosmeticSelected(kind){
var p=cosmeticProfile(),list=cosmeticList(kind),fallback=list.length&&!MAFIA_COSMETICS[kind]?list[0].id:"",id=p&&p.unl["portal:selected:"+kind];
var item=list.filter(function(x){return x.id===id;})[0];
return item&&cosmeticOwned(kind,id)?id:fallback;
}
function cosmeticEquip(kind,id){
var p=cosmeticProfile(),list=cosmeticList(kind);
if(!p||!list.some(function(x){return x.id===id;})||!cosmeticOwned(kind,id))return false;
p.unl["portal:selected:"+kind]=id;W.UM13.putProfile();return true;
}
function cosmeticBuy(kind,item){
var p=cosmeticProfile();
if(!p||cosmeticOwned(kind,item.id))return !!p;
if(!W.UMX||typeof W.UMX.spend!=="function"||!W.UMX.spend(item.c,"Портал: "+item.n))return false;
p.unl["portal:"+kind+":"+item.id]=1;
p.c.skins=(+p.c.skins||0)+1;W.UM13.putProfile();return true;
}

var groups={
lights:"Логика",rebus:"Слова",anagram:"Слова",riddles:"Слова",quiz:"Логика",pattern:"Память",matches:"Головоломки",wordsearch:"Слова",wordle:"Слова",sudoku:"Логика",cryptogram:"Слова",g2048:"Аркады",tetris:"Аркады",sea:"Настольные",mines:"Логика",p15:"Головоломки",memory:"Память",hanoi:"Головоломки",bulls:"Логика",nono:"Головоломки",snake:"Аркады",sokoban:"Головоломки",schulte:"Память",stroop:"Память",maze:"Головоломки",cross:"Слова",chain:"Логика",react:"Память",chess:"Настольные",checkers:"Настольные",block:"Головоломки",gems:"Аркады"
};
function el(tag,cls,html){var n=D.createElement(tag);if(cls)n.className=cls;if(html!=null)n.innerHTML=html;return n;}
function esc(v){return String(v==null?"":v).replace(/[&<>"]/g,function(c){return({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]);});}
function card(cls){return el("section","card rise "+(cls||""));}
function button(label,fn,cls){var b=el("button",cls||"um-portal-btn",label);b.type="button";b.addEventListener("click",fn);return b;}
function showNav(which){
active=which;D.body.classList.add("um-portal-on");
if(!nav){nav=el("nav");nav.id="umPortalNav";nav.setAttribute("aria-label","Основная навигация");D.getElementById("app").appendChild(nav);}
nav.innerHTML="";
var items=[["home","⌂","Главная"],["games","▦","Игры"],["shop","✦","Магазин"],["profile","◉","Профиль"],["more","•••","Ещё"]];
items.forEach(function(it){var b=el("button");b.type="button";b.innerHTML="<span>"+it[1]+"</span><span>"+it[2]+"</span>";b.setAttribute("aria-label",it[2]);b.firstChild.setAttribute("aria-hidden","true");if(which===it[0])b.setAttribute("aria-current","page");b.addEventListener("click",function(){returnToMore=false;S[it[0]]();});nav.appendChild(b);});
nav.hidden=!!P.state;
}
function hideNav(){if(nav)nav.hidden=true;D.body.classList.remove("um-portal-on");}
function frame(which){showNav(which);var root=el("div");var stage=D.getElementById("stage");if(stage){stage.innerHTML="";stage.appendChild(root);stage.scrollTop=0;}return root;}
function heading(t,action,fn){var h=el("div","um-section-head");h.appendChild(el("b","",t));if(action)h.appendChild(button(action,fn,""));return h;}
function recentGames(){try{var a=W.DB&&W.DB.get("umPortal.recentGames",[]);return Array.isArray(a)?a.filter(function(k){return !!W.META[k];}).slice(0,5):[];}catch(e){return[];}}
function rememberGame(key){try{if(!W.DB||!W.META[key])return;var a=recentGames().filter(function(k){return k!==key;});a.unshift(key);W.DB.set("umPortal.recentGames",a.slice(0,5));}catch(e){}}
function favoriteGames(){try{var a=W.DB&&W.DB.get("umPortal.favoriteGames",[]);if(!Array.isArray(a))return[];var seen={};return a.filter(function(k){if(!W.META[k]||seen[k])return false;seen[k]=1;return true;});}catch(e){return[];}}
function toggleFavorite(key){if(!W.DB||!W.META[key])return false;var a=favoriteGames(),i=a.indexOf(key);if(i>=0)a.splice(i,1);else a.push(key);W.DB.set("umPortal.favoriteGames",a);return i<0;}
function gameCard(key,onFavoriteChange){var m=W.META[key],wrap=el("div","um-game-wrap"),play=el("button","um-game");play.type="button";play.innerHTML='<span class="gico">'+m.i+'</span><b>'+esc(m.n)+'</b><small>'+esc(m.d)+'</small>';play.setAttribute("aria-label","Открыть игру "+m.n);play.addEventListener("click",function(){launch(key);});wrap.appendChild(play);var active=favoriteGames().indexOf(key)>=0,fav=button(active?"★":"☆",function(){toggleFavorite(key);if(onFavoriteChange)onFavoriteChange();},"um-fav-toggle");fav.type="button";fav.setAttribute("aria-label",(active?"Убрать из избранного ":"Добавить в избранное ")+m.n);fav.setAttribute("aria-pressed",active?"true":"false");wrap.appendChild(fav);return wrap;}
function launch(key){function start(){try{P.startFree(key);rememberGame(key);}catch(e){if(W.toast)W.toast("Не удалось открыть игру");try{S.games();}catch(e2){}}}try{if(W.Music)W.Music.start();if(W.askName)W.askName(start);else start();}catch(e){if(W.toast)W.toast("Не удалось открыть игру");try{S.games();}catch(e2){}}}
function launchLevel(level){function start(){try{P.startLevel(level);}catch(e){if(W.toast)W.toast("Не удалось продолжить марафон");try{S.menu();}catch(e2){}}}try{if(W.Music)W.Music.start();if(W.askName)W.askName(start);else start();}catch(e){if(W.toast)W.toast("Не удалось продолжить марафон");try{S.menu();}catch(e2){}}}
function home(){
if(oldMenu)oldMenu();
var r=frame("home"),save=W.Save&&W.Save.d||{},stat=W.Stat&&W.Stat.d||{},profile=W.UM13&&W.UM13.profile||{};
var hero=card("um-home-hero"),homeAvatar=PORTAL_COSMETICS.avatars.filter(function(x){return x.id===cosmeticSelected("avatar");})[0]||PORTAL_COSMETICS.avatars[0],homeFrame=PORTAL_COSMETICS.frames.filter(function(x){return x.id===cosmeticSelected("frame");})[0]||PORTAL_COSMETICS.frames[0];
hero.innerHTML='<div class="um-profile-row"><div class="um-avatar" aria-hidden="true" style="border:3px solid transparent;background:linear-gradient(#121a30,#121a30) padding-box,'+homeFrame.css+' border-box">'+homeAvatar.i+'</div><div><div class="um-eyebrow">ТВОЯ ЛАБОРАТОРИЯ МЫШЛЕНИЯ</div><div class="um-h1">Привет, '+esc(save.name||"друг")+'!</div><div class="um-muted">'+esc(homeAvatar.n)+' · '+esc(homeFrame.n)+'</div></div></div><div class="um-muted">Тренируй внимание, память и логику. Выбирай игру и двигайся дальше.</div><div class="um-metrics"><div class="um-metric"><b>'+(save.level||1)+'</b><small>УРОВЕНЬ</small></div><div class="um-metric"><b>'+(stat.won||0)+'</b><small>ПОБЕДЫ</small></div><div class="um-metric"><b>'+(profile.coins||0)+' 🪙</b><small>МОНЕТЫ</small></div></div>';
r.appendChild(hero);
r.appendChild(heading("Продолжить"));
r.appendChild(button("▶ Продолжить марафон · уровень "+(save.level||1),function(){launchLevel(save.level||1);},"um-portal-btn primary"));
r.appendChild(heading("Быстрый доступ"));
var actions=el("div","um-actions");
actions.appendChild(button("<i>▦</i>Все игры",function(){S.games();},"um-action"));
actions.appendChild(button("<i>🏆</i>Достижения",function(){if(W.Achiev)W.Achiev.open();},"um-action"));
actions.appendChild(button("<i>📰</i>Новости",function(){if(W.News)W.News.open();},"um-action"));
actions.appendChild(button("<i>📊</i>Статистика",function(){if(S.stats)S.stats();},"um-action"));
r.appendChild(actions);
r.appendChild(heading("Недавно играли"));
var recent=recentGames();
if(recent.length){var recentGrid=el("div","um-game-grid");recent.forEach(function(k){recentGrid.appendChild(gameCard(k,home));});r.appendChild(recentGrid);}
else r.appendChild(el("div","um-empty","Здесь появятся игры, которые ты запускал. Открой любую игру из каталога."));
r.appendChild(heading("Избранное"));var favorites=favoriteGames();if(favorites.length){var favoriteGrid=el("div","um-game-grid");favorites.forEach(function(k){favoriteGrid.appendChild(gameCard(k,home));});r.appendChild(favoriteGrid);}else r.appendChild(el("div","um-empty","Нажми ☆ на карточке игры, чтобы добавить её сюда."));
var daily=card();daily.innerHTML='<div class="chips"><span class="chip acc">📅 На сегодня</span></div><div class="um-muted">Выбери задание, чтобы сразу открыть нужную игру.</div>';
try{var d=W.Achiev.daily(),done=0;d.tasks.forEach(function(x){if(x.cl)done++;});daily.appendChild(el("div","note","Выполнено заданий: "+done+"/"+d.tasks.length));var taskList=el("div","um-daily-list");d.tasks.forEach(function(x){var taskButton=el("button","um-daily-task");taskButton.type="button";var valid=!!W.META[x.t],goal=Math.max(1,Math.floor(+x.goal||1)),got=Math.max(0,Math.min(goal,Math.floor(+x.got||0))),reward=Math.max(0,Math.floor(+x.reward||0)),progress=got+"/"+goal,rewardText=x.cl?"Награда получена +"+reward+" монет":"Награда "+reward+" монет";taskButton.innerHTML='<span class="um-daily-mark" aria-hidden="true">' +(x.cl?"✓":valid?"›":"!")+'</span><span class="um-daily-copy"><b>'+esc(x.name||"Задание")+'</b><small>'+progress+(x.cl?" · Выполнено":valid?" · Нажми, чтобы играть":" · Игра временно недоступна")+" · "+rewardText+"</small></span>";taskButton.setAttribute("aria-label",(x.name||"Задание")+". Прогресс "+progress+". "+rewardText+(x.cl?". Выполнено":valid?". Открыть игру":". Игра временно недоступна"));taskButton.disabled=!!x.cl||!valid;taskButton.addEventListener("click",function(){if(valid&&!x.cl)launch(x.t);});taskList.appendChild(taskButton);});daily.appendChild(taskList);}catch(e){daily.appendChild(el("div","um-muted","Ежедневные задания временно недоступны."));}
r.appendChild(daily);
}
function games(){
if(oldGames)oldGames();
var r=frame("games"),box=card();
box.appendChild(el("div","chips",'<span class="chip acc">Каталог игр</span><span class="chip">'+(W.ORDER.length+2)+' игр</span>'));
var inp=el("input","um-search");inp.type="search";inp.placeholder="Найти игру…";inp.value=query;inp.setAttribute("aria-label","Поиск игр");inp.addEventListener("input",function(){query=inp.value;drawList();});
box.appendChild(inp);var filt=el("div","um-filter");filt.setAttribute("role","group");filt.setAttribute("aria-label","Фильтр игр по категориям");box.appendChild(filt);var resultStatus=el("div","um-muted");resultStatus.setAttribute("role","status");resultStatus.setAttribute("aria-live","polite");resultStatus.style.margin="2px 3px 9px";box.appendChild(resultStatus);var list=el("div","um-game-grid");box.appendChild(list);r.appendChild(box);
function drawList(){filt.innerHTML="";categories.forEach(function(c){var b=button(c,function(){filter=c;drawList();},""+(filter===c?"on":""));b.className=filter===c?"on":"";b.setAttribute("aria-pressed",filter===c?"true":"false");filt.appendChild(b);});list.innerHTML="";var shown=0;
var term=query.trim().toLowerCase();W.ORDER.forEach(function(k){var m=W.META[k];if(!m)return;var hay=(m.n+" "+m.d+" "+k+" "+(groups[k]||"")).toLowerCase();if(term&&hay.indexOf(term)<0)return;if(filter!=="Все"&&groups[k]!==filter)return;
list.appendChild(gameCard(k,drawList));shown++;});
var projects=[{id:"poker",name:"Mafia Poker Club",icon:"♠️",desc:"Техасский холдем · 4 игрока · локальный ИИ",terms:"покер poker mafia карточные холдем"},{id:"durak",name:"Mafia Durak Society",icon:"♦️",desc:"Подкидной дурак · 36 карт · локальный ИИ",terms:"дурак durak mafia карточные подкидной"}];
projects.forEach(function(g){var hay=(g.name+" "+g.desc+" "+g.terms).toLowerCase();if(term&&hay.indexOf(term)<0)return;if(filter!=="Все"&&filter!=="Карточные")return;var b=el("button","um-game");b.type="button";b.innerHTML='<span class="gico">🌟</span><b>'+esc(g.name)+'</b><small>'+esc(g.desc)+' · 3D стол</small>';b.setAttribute("aria-label","Открыть "+g.name+". "+g.desc);b.addEventListener("click",function(){openProject(g.id);});list.appendChild(b);shown++;});
resultStatus.textContent="Показано игр: "+shown+" из "+(W.ORDER.length+2);
if(!list.children.length){var empty=el("div","um-empty","Ничего не найдено. Попробуй другое название или категорию.");empty.setAttribute("role","status");empty.setAttribute("aria-live","polite");list.appendChild(empty);}
}
drawList();
}
function shop(){
var r=frame("shop"),c=card(),tab="Темы";
var cats=["Темы","Шахматные доски","Фигуры","Аватары","Рамки","Рубашки карт","Столы","Победы","Poker · клубы","Poker · столы","Poker · рубашки","Дурак · клубы","Дурак · столы","Дурак · рубашки"];
c.innerHTML='<div class="chips"><span class="chip acc">✦ Магазин</span><span class="chip gold" id="umShopWallet">🪙 '+((W.UMX&&W.UMX.wallet)?W.UMX.wallet():0)+'</span></div><div class="um-h1">Твоя коллекция</div><div class="um-muted">Покупай оформление за игровые монеты. Купленные предметы остаются в локальной коллекции, экипировка не списывает монеты.</div>';
var tabs=el("div","um-filter"),items=el("div","um-game-grid");tabs.setAttribute("role","group");tabs.setAttribute("aria-label","Категории магазина");
c.appendChild(tabs);c.appendChild(items);r.appendChild(c);
function draw(){
var wallet=c.querySelector("#umShopWallet");if(wallet)wallet.textContent="🪙 "+((W.UMX&&W.UMX.wallet)?W.UMX.wallet():0);
tabs.innerHTML="";cats.forEach(function(name){var b=button(name,function(){tab=name;draw();},"");b.className=tab===name?"on":"";b.setAttribute("aria-pressed",tab===name?"true":"false");tabs.appendChild(b);});
items.innerHTML="";
var data=[],kind="";
if(tab==="Темы"&&W.THM){data=W.THM.list.map(function(t){return{id:t.id,n:t.n,i:t.i,c:t.c,owned:W.THM.unlocked(t.id),selected:!!(W.UM13&&W.UM13.profile&&W.UM13.profile.theme===t.id),desc:"Тема интерфейса"};});kind="theme";}
else if(tab==="Шахматные доски"&&W.UMX){data=W.UMX.BOARDS.map(function(t){return{id:t.id,n:t.n,i:"♟️",c:t.c,owned:W.UMX.owns("board",t.id),selected:W.UMX.board().id===t.id,desc:"Оформление шахматной доски"};});kind="board";}
else if(tab==="Фигуры"&&W.UMX){data=W.UMX.SETS.map(function(t){return{id:t.id,n:t.n,i:"♞",c:t.c,owned:(t.id==="staunton"||W.UMX.owns("piece",t.id)),selected:W.UMX.pieceSet().id===t.id,desc:"Комплект шахматных фигур"};});kind="piece";}
else if(tab==="Аватары"){data=PORTAL_COSMETICS.avatars.map(function(t){return{id:t.id,n:t.n,i:t.i,c:t.c,r:t.r,owned:cosmeticOwned("avatar",t.id),selected:cosmeticSelected("avatar")===t.id,desc:"Аватар профиля"};});kind="avatar";}
else if(tab==="Рамки"){data=PORTAL_COSMETICS.frames.map(function(t){return{id:t.id,n:t.n,i:t.i,c:t.c,r:t.r,owned:cosmeticOwned("frame",t.id),selected:cosmeticSelected("frame")===t.id,desc:"Рамка профиля"};});kind="frame";}
else if(tab==="Рубашки карт"){data=PORTAL_COSMETICS.cardBacks.map(function(t){return{id:t.id,n:t.n,i:t.i,c:t.c,r:t.r,owned:cosmeticOwned("cardBack",t.id),selected:cosmeticSelected("cardBack")===t.id,desc:"Рубашка карт в Mafia-проектах"};});kind="cardBack";}
else if(tab==="Столы"){data=PORTAL_COSMETICS.tables.map(function(t){return{id:t.id,n:t.n,i:t.i,c:t.c,r:t.r,owned:cosmeticOwned("table",t.id),selected:cosmeticSelected("table")===t.id,desc:"Оформление игрового стола"};});kind="table";}
else if(tab==="Победы"){data=PORTAL_COSMETICS.victories.map(function(t){return{id:t.id,n:t.n,i:t.i,c:t.c,r:t.r,owned:cosmeticOwned("victory",t.id),selected:cosmeticSelected("victory")===t.id,desc:"Эффект экрана победы"};});kind="victory";}
else if(tab==="Poker · клубы"||tab==="Дурак · клубы"){kind=tab==="Poker · клубы"?"pokerRoom":"durakRoom";data=cosmeticList(kind).map(function(t){return{id:t.id,n:t.n,i:t.i,c:t.c,r:t.r,css:t.css,owned:cosmeticOwned(kind,t.id),selected:cosmeticSelected(kind)===t.id,desc:"Интерьер клуба"};});}
else if(tab==="Poker · столы"||tab==="Дурак · столы"){kind=tab==="Poker · столы"?"pokerTable":"durakTable";data=cosmeticList(kind).map(function(t){return{id:t.id,n:t.n,i:t.i,c:t.c,r:t.r,css:t.css,owned:cosmeticOwned(kind,t.id),selected:cosmeticSelected(kind)===t.id,desc:"Покрытие игрового стола"};});}
else if(tab==="Poker · рубашки"||tab==="Дурак · рубашки"){kind=tab==="Poker · рубашки"?"pokerBack":"durakBack";data=cosmeticList(kind).map(function(t){return{id:t.id,n:t.n,i:t.i,c:t.c,r:t.r,css:t.css,owned:cosmeticOwned(kind,t.id),selected:cosmeticSelected(kind)===t.id,desc:"Рубашка карт"};});}
else{return;}
data.forEach(function(it){
var b=el("button","um-game");b.type="button";
var selectedStatus=kind==="theme"?"Применена":"Экипирована",itemStatus=it.selected?selectedStatus:it.owned?"Открыто":it.c+" игровых монет";
b.setAttribute("aria-label",it.n+". "+it.desc+". "+itemStatus+(it.r?". Редкость: "+it.r:""));b.setAttribute("aria-pressed",it.selected?"true":"false");
b.innerHTML='<span class="gico">'+it.i+'</span><b>'+esc(it.n)+'</b><small>'+esc(it.desc)+' · '+(it.selected?selectedStatus:it.owned?"Открыто":it.c+" 🪙")+(it.r?" · "+it.r:"")+'</small>';
if(it.css)b.style.backgroundImage="linear-gradient(180deg,rgba(8,12,16,.18),rgba(8,12,16,.88)),"+it.css;
if(it.selected)b.style.borderColor="rgba(34,211,238,.75)";else if(it.owned)b.style.borderColor="rgba(61,220,151,.42)";
b.addEventListener("click",function(){
if(kind==="theme"){
if(W.THM.unlocked(it.id)){W.THM.set(it.id);if(W.toast)W.toast("Тема применена");}
else W.THM.set(it.id);
}else if(kind==="board"||kind==="piece"){
if(!W.UMX.owns(kind,it.id)){if(!W.UMX.buy(kind,it.id))return;}
if(kind==="board")W.UMX.opt.skin=it.id;else W.UMX.opt.set=it.id;
W.UMX.putOpt();if(W.toast)W.toast("Предмет экипирован");
}else{
var item=cosmeticList(kind).filter(function(x){return x.id===it.id;})[0];
if(!item||!cosmeticBuy(kind,item))return;
cosmeticEquip(kind,it.id);if(W.toast)W.toast("Предмет экипирован");
}
draw();
});
items.appendChild(b);
});
}
draw();
var note=card();note.appendChild(el("div","um-muted","Монеты и покупки пока хранятся на устройстве. Локальный баланс можно изменить вручную; серверная проверка экономики будет добавлена на backend-этапе."));
r.appendChild(note);
}
function profile(){
var r=frame("profile"),save=W.Save&&W.Save.d||{},p=W.UM13&&W.UM13.profile||{},c=card();
var av=PORTAL_COSMETICS.avatars.filter(function(x){return x.id===cosmeticSelected("avatar");})[0]||PORTAL_COSMETICS.avatars[0],fr=PORTAL_COSMETICS.frames.filter(function(x){return x.id===cosmeticSelected("frame");})[0]||PORTAL_COSMETICS.frames[0];var cb=cosmeticList("cardBack").filter(function(x){return x.id===cosmeticSelected("cardBack");})[0],tb=cosmeticList("table").filter(function(x){return x.id===cosmeticSelected("table");})[0],ve=cosmeticList("victory").filter(function(x){return x.id===cosmeticSelected("victory");})[0];
c.innerHTML='<div class="um-profile-row"><div class="um-avatar" style="border:3px solid transparent;background:linear-gradient(#121a30,#121a30) padding-box,'+fr.css+' border-box">'+av.i+'</div><div><div class="um-eyebrow">ЛОКАЛЬНЫЙ ПРОФИЛЬ</div><div class="um-h1">'+esc(save.name||"Игрок")+'</div><div class="um-muted">'+esc(av.n)+' · '+esc(fr.n)+' · '+esc(cb.n)+' · '+esc(tb.n)+' · '+esc(ve.n)+' · хранится на устройстве</div></div></div><div class="um-metrics"><div class="um-metric"><b>'+(p.xp||0)+'</b><small>ОПЫТ</small></div><div class="um-metric"><b>'+(p.coins||0)+'</b><small>МОНЕТЫ</small></div><div class="um-metric"><b>'+(W.Achiev?W.Achiev.unlockedCount():0)+'</b><small>НАГРАДЫ</small></div></div>';
r.appendChild(c);
var edit=card(),nameLabel=el("label","lbl","Имя игрока");nameLabel.htmlFor="umProfileName";edit.appendChild(nameLabel);var inp=el("input","um-search");inp.id="umProfileName";inp.type="text";inp.maxLength=18;inp.autocomplete="nickname";inp.setAttribute("enterkeyhint","done");inp.value=save.name||"";inp.placeholder="Твой никнейм";edit.appendChild(inp);
function saveName(){var v=inp.value.trim().slice(0,18);if(!v){if(W.toast)W.toast("Введи имя");return;}W.Save.d.name=v;W.Save.put();if(W.toast)W.toast("Имя сохранено на устройстве");profile();}
inp.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();saveName();}});
edit.appendChild(button("Сохранить имя",saveName,"um-portal-btn primary"));
edit.appendChild(button("Достижения и задания",function(){if(W.Achiev)W.Achiev.open();},"um-portal-btn"));r.appendChild(edit);
}
function more(){
var r=frame("more"),c=card();c.innerHTML='<div class="chips"><span class="chip acc">Ещё</span></div><div class="um-h1">Инструменты</div><div class="um-muted">Статистика, настройки, новости и служебные разделы проекта.</div>';
var a=el("div","um-actions");
[["📊","Статистика",function(){returnToMore=true;S.stats();}],["⚙️","Настройки",function(){returnToMore=true;S.settings();}],["📰","Новости",function(){if(W.News)W.News.open();}],["ℹ️","Об игре",function(){if(W.openAbout)W.openAbout();}]].forEach(function(x){a.appendChild(button("<i>"+x[0]+"</i>"+x[1],x[2],"um-action"));});
c.appendChild(a);r.appendChild(c);var extra=card();extra.innerHTML='<div class="chips"><span class="chip acc">Дополнительные игры</span></div><div class="um-h1">Mafia projects</div><div class="um-muted">Отдельные мобильные проекты с локальным ИИ. В Poker используются только виртуальные фишки.</div>';var ex=el("div","um-actions");ex.appendChild(button("<i>♠</i>Mafia Poker Club",function(){openProject("poker");},"um-action"));ex.appendChild(button("<i>♦</i>Mafia Durak Society",function(){openProject("durak");},"um-action"));extra.appendChild(ex);r.appendChild(extra);var legacy=card();legacy.appendChild(button("Вернуться к старому меню",function(){hideNav();oldMenu();},"um-portal-btn"));r.appendChild(legacy);
}
function openProject(kind){
var paths={poker:"projects/mafia-poker-club/index.html",durak:"projects/mafia-durak-society/index.html"};
var layer=D.getElementById("umMafiaLayer"),frameEl=D.getElementById("umMafiaFrame"),tpl=D.getElementById("umMafiaTemplate-"+kind);
if(layer&&frameEl){
var close=D.getElementById("umMafiaClose");
if(close&&!close.__umBound){close.addEventListener("click",closeProject);close.__umBound=true;}
hideNav();frameEl.title=kind==="poker"?"Mafia Poker Club":"Mafia Durak Society";
var isPoker=kind==="poker",roomKind=isPoker?"pokerRoom":"durakRoom",tableKind=isPoker?"pokerTable":"durakTable",backKind=isPoker?"pokerBack":"durakBack";
var back=cosmeticList(backKind).filter(function(x){return x.id===cosmeticSelected(backKind);})[0]||cosmeticList("cardBack").filter(function(x){return x.id===cosmeticSelected("cardBack");})[0];
var table=cosmeticList(tableKind).filter(function(x){return x.id===cosmeticSelected(tableKind);})[0]||cosmeticList("table").filter(function(x){return x.id===cosmeticSelected("table");})[0];
var room=cosmeticList(roomKind).filter(function(x){return x.id===cosmeticSelected(roomKind);})[0];
frameEl.onload=function(){try{var d=frameEl.contentDocument;if(d&&d.documentElement){d.documentElement.style.setProperty("--um-card-back",back?back.css:"");d.documentElement.style.setProperty("--um-table-bg",table?table.css:"");if(room)d.documentElement.style.setProperty("--um-club-bg",room.css);}}catch(e){}};
if(tpl){
var bin=atob((tpl.textContent||tpl.innerHTML||"").replace(/\s+/g,"")),bytes=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);var doc=typeof TextDecoder==="function"?new TextDecoder("utf-8").decode(bytes):decodeURIComponent(escape(bin));
frameEl.removeAttribute("src");frameEl.srcdoc=doc;
}else{frameEl.removeAttribute("srcdoc");frameEl.src=paths[kind]||"about:blank";}
layer.hidden=false;return;
}
if(paths[kind])W.location.href=paths[kind];
}
W.__UMOpenMafiaProject=function(kind){if(kind!=="poker"&&kind!=="durak")return false;openProject(kind);return true;};
function closeProject(){
var layer=D.getElementById("umMafiaLayer"),frameEl=D.getElementById("umMafiaFrame");
if(frameEl){frameEl.onload=null;frameEl.removeAttribute("srcdoc");frameEl.src="about:blank";}
if(layer)layer.hidden=true;
showNav(active);
}
function bindVictoryEffects(){
var ov=D.getElementById("ovWin");if(!ov||!W.MutationObserver)return;
var apply=function(){
var old=ov.querySelector(".um-victory-effect");if(old)old.parentNode.removeChild(old);
if(!ov.classList.contains("on"))return;
var item=cosmeticList("victory").filter(function(x){return x.id===cosmeticSelected("victory");})[0];
if(!item)return;
var node=el("div","um-victory-effect um-victory-"+item.effect);node.setAttribute("aria-hidden","true");ov.insertBefore(node,ov.firstChild);
};
var observer=new W.MutationObserver(apply);observer.observe(ov,{attributes:true,attributeFilter:["class"]});apply();
}
bindVictoryEffects();
S.menu=function(){if(returnToMore&&active==="more"){returnToMore=false;more();return;}returnToMore=false;home();};S.games=games;S.shop=shop;S.profile=profile;S.more=more;
var startFree=P.startFree,startLevel=P.startLevel;
if(!P.__umPortalWrapped){P.startFree=function(){hideNav();return startFree.apply(this,arguments);};P.startLevel=function(){hideNav();return startLevel.apply(this,arguments);};P.__umPortalWrapped=true;}
if(D.readyState==="loading")D.addEventListener("DOMContentLoaded",function(){if(!P.state)home();},{once:true});else if(!P.state)home();
})();