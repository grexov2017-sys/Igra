(function(){
"use strict";
var W=window,D=document,A=null,API=W.GameSlovolov||(W.GameSlovolov={}),CORE={};
var BANK=Array.from(new Set(("АБРИКОС АВТОБУС АГЕНТСТВО АДРЕС АЗБУКА АКВАРИУМ АККОРД АЛГОРИТМ АЛМАЗ АЛЬБОМ АНАНАС АНГЕЛ АНТЕННА АПЕЛЬСИН АРБУЗ АРЕНА АРХИВ АТЛАС АТМОСФЕРА АТТРАКЦИОН АУДИТОРИЯ БАБОЧКА БАГАЖ БАЛКОН БАНАН БАРАБАН БАРХАТ БАТАРЕЯ БАШНЯ БЕГЕМОТ БЕЗОПАСНОСТЬ БЕЛКА БЕРЕГ БИБЛИОТЕКА БИЛЕТ БИНОКЛЬ БИОЛОГИЯ БИРЮЗА БЛАГОРОДСТВО БЛОКНОТ БОБЕР БОГАТСТВО БОЛОТО БОТАНИКА БУКВА БУКЕТ БУЛАВКА БУМАГА БУТЕРБРОД БУФЕТ ВАГОН ВАЗА ВАЛЕНКИ ВАРЕНЬЕ ВАСИЛЕК ВЕЛОСИПЕД ВЕНТИЛЯТОР ВЕРЕВКА ВЕРТОЛЕТ ВЕСЕЛЬЕ ВЕТЕР ВЕЧЕР ВИНОГРАД ВИТРИНА ВКУС ВЛАДЕЛЕЦ ВОДОПАД ВОЗДУХ ВОКЗАЛ ВОЛНА ВОРОБЕЙ ВОРОТА ВОСКРЕСЕНЬЕ ВОСТОК ВРАЧ ВРЕМЯ ВЫСОТА ГАЗЕТА ГАЛАКТИКА ГАРАЖ ГАРМОНИЯ ГВОЗДИКА ГЕНЕРАТОР ГЕОГРАФИЯ ГИГАНТ ГИППОПОТАМ ГИРЛЯНДА ГИТАРА ГЛАДИОЛУС ГЛАЗ ГЛИНА ГЛОБУС ГЛУБИНА ГНЕЗДО ГОВОР ГОЛОВОЛОМКА ГОЛУБЬ ГОРА ГОРОД ГОРОШЕК ГОСТИНАЯ ГОСТЬ ГРАВИТАЦИЯ ГРАДУС ГРАФИКА ГРИБ ГРОЗА ГРУША ГРУЗОВИК ГУБКА ДВЕРЬ ДВИГАТЕЛЬ ДВОРЕЦ ДЕВОЧКА ДЕЖУРНЫЙ ДЕКОРАЦИЯ ДЕЛЬФИН ДЕРЕВО ДЕСЕРТ ДЕТАЛЬ ДИВАН ДИКТОФОН ДИПЛОМ ДИРЕКТОР ДИСК ДИСТАНЦИЯ ДОБРО ДОКТОР ДОКУМЕНТ ДОМИК ДОРОГА ДОСКА ДРУЖБА ДУБЛЬ ДУХОВКА ДЫМ ЕДИНИЦА ЕЖЕВИКА ЕНОТ ЖАВОРОНОК ЖЕЛАНИЕ ЖЕЛЕЗО ЖЕМЧУГ ЖИВОПИСЬ ЖИВОТНОЕ ЖИРАФ ЖУРНАЛ ЗАБАВА ЗАВТРАК ЗАГАДКА ЗАДАЧА ЗАКАТ ЗАКОН ЗАМЕТКА ЗАПАС ЗАПИСКА ЗАРЯ ЗВЕЗДА ЗВОНОК ЗДАНИЕ ЗДОРОВЬЕ ЗЕМЛЯ ЗЕРКАЛО ЗИМОВКА ЗОЛОТО ЗОНТИК ЗООПАРК ИГРУШКА ИДЕЯ ИЗВЕСТИЕ ИЗУМРУД ИКОНА ИЛЛЮСТРАЦИЯ ИМПУЛЬС ИНДЕКС ИНЖЕНЕР ИНСТРУМЕНТ ИНТЕРЕС ИСТОРИЯ КАБИНЕТ КАБЛУК КАВЕРЗА КАДР КАЗАК КАЛЕНДАРЬ КАЛИТКА КАЛЬКУЛЯТОР КАМЕНЬ КАМЕРА КАНИКУЛЫ КАПИТАН КАРАНДАШ КАРЕТА КАРМАН КАРТА КАРТИНА КАРТОФЕЛЬ КАССЕТА КАТАЛОГ КАЧЕСТВО КВАДРАТ КВАРТИРА КЕДР КЕПКА КЕРАМИКА КИНО КИРПИЧ КИСТОЧКА КЛАВИША КЛАДОВАЯ КЛАССИКА КЛЕТКА КЛИМАТ КЛУБНИКА КНИГА КНОПКА КОАЛА КОБРА КОВЕР КОЖА КОЛЕСО КОЛИБРИ КОЛЛЕКЦИЯ КОЛОКОЛ КОЛЬЦО КОМАНДА КОМЕТА КОМНАТА КОМПАС КОМПОЗИЦИЯ КОМПЬЮТЕР КОНВЕРТ КОНДИТЕР КОНСТРУКТОР КОНТИНЕНТ КОНТРАСТ КОНФЕТА КОНЦЕРТ КОРАБЛЬ КОРЗИНА КОРИДОР КОРОБКА КОРОЛЬ КОРОНА КОСМОНАВТ КОСМОС КОСТЕР КОСТЮМ КОТЕНОК КОФЕ КОШЕЛЕК КОШКА КРАСОТА КРАСКА КРЕПЛЕНИЕ КРЕСЛО КРИСТАЛЛ КРОКОДИЛ КРУЖКА КРУЖЕВО КРУЖОК КРЫЛО КРЫША КУБИК КУЗНЕЦ КУКЛА КУЛЬТУРА КУМИР КУПОЛ КУРОРТ КУСТ КУХНЯ ЛАБИРИНТ ЛАВАНДА ЛАДОНЬ ЛАМПА ЛАНДШАФТ ЛАПША ЛАСТОЧКА ЛЕБЕДЬ ЛЕГЕНДА ЛЕДНИК ЛЕЙКА ЛЕНТА ЛЕСНИК ЛЕСТНИЦА ЛЕТЧИК ЛИВЕНЬ ЛИМОН ЛИНИЯ ЛИСТОК ЛИТЕРАТУРА ЛИФТ ЛИЦО ЛОДКА ЛОКОМОТИВ ЛОПАТА ЛОШАДЬ ЛУНА ЛУЧШИЙ ЛЫЖНИК ЛЮСТРА МАГАЗИН МАГНИТ МАКАРОНЫ МАКЕТ МАЛИНА МАЛЫШ МАНДАРИН МАНЕЖ МАРШРУТ МАСКА МАСТЕР МАТЕРИАЛ МАТЕМАТИКА МАЯК МЕДАЛЬ МЕДВЕДЬ МЕЛОДИЯ МЕЛЬНИЦА МЕРА МЕТЕОР МЕТЛА МЕХАНИЗМ МЕЧТА МИКРОСКОП МИНУТА МИРАЖ МИРНЫЙ МИШЕНЬ МОДЕЛЬ МОЛОКО МОЛОТОК МОЛНИЯ МОНЕТА МОРОЗ МОРОЖЕНОЕ МОСТ МОТОР МУЗЕЙ МУЗЫКА МУРАВЕЙ МУРАВЕЙНИК МУСКУЛ МЫШЛЕНИЕ МЯЧ НАБОР НАВИГАЦИЯ НАГРАДА НАДЕЖДА НАКЛЕЙКА НАПИТОК НАРОД НАРЯД НАСЕКОМОЕ НАСТРОЕНИЕ НАУКА НАХОДКА НЕБО НЕВАЛЯШКА НЕДЕЛЯ НЕЗАБУДКА НЕПТУН НИТКА НОЖНИЦЫ НОСОРОГ НОТА НОЧЬ ОБЛАКО ОБОИ ОБРАЗ ОБРАТНО ОВАЛ ОВОЩИ ОГОНЕК ОДЕЖДА ОЗЕРО ОКЕАН ОКНО ОКРУЖНОСТЬ ОЛЕНЬ ОРАНЖЕРЕЯ ОРБИТА ОРЕХ ОРКЕСТР ОРУЖИЕ ОСТРОВ ОТВЕТ ОТКРЫТКА ОТРАЖЕНИЕ ОФИС ОЧКИ ПАВИЛЬОН ПАЗЛ ПАЛАТКА ПАЛЕЦ ПАЛИТРА ПАМЯТНИК ПАМЯТЬ ПАНОРАМА ПАПКА ПАРАШЮТ ПАРК ПАРОВОЗ ПАРУС ПАСТА ПАУЗА ПАУК ПЕЙЗАЖ ПЕНАЛ ПЕНА ПЕРЕУЛОК ПЕРЕХОД ПЕРЕЦ ПЕРИМЕТР ПЕРО ПЕСОК ПЕТУХ ПЕЧАТЬ ПЕЧЕНЬЕ ПЕЩЕРА ПИАНИНО ПИРАМИДА ПИРОГ ПИРОЖОК ПИРАТ ПИСТОЛЕТ ПЛАНЕТА ПЛАСТИЛИН ПЛАТЬЕ ПЛАЩ ПЛИТА ПЛОВЕЦ ПЛОЩАДЬ ПЛЮШ ПОВАР ПОДАРОК ПОДВАЛ ПОДСНЕЖНИК ПОЕЗД ПОЖАР ПОЗДРАВЛЕНИЕ ПОЗИЦИЯ ПОКУПКА ПОЛЕТ ПОЛИЦИЯ ПОЛКОВНИК ПОЛОВИНА ПОЛОТЕНЦЕ ПОЛЯНА ПОМЕЩЕНИЕ ПОМОЩНИК ПОНИ ПОПУГАЙ ПОРОГ ПОРТРЕТ ПОСУДА ПОТОЛОК ПОЧТА ПРАВИЛО ПРАЗДНИК ПРЕДМЕТ ПРЕМИЯ ПРИБОР ПРИВЕТ ПРИКЛЮЧЕНИЕ ПРИМЕР ПРИРОДА ПРИСТАНЬ ПРИЧИНА ПРОГРАММА ПРОГУЛКА ПРОЕКТ ПРОЗРАЧНОСТЬ ПРОФЕССИЯ ПРОХЛАДА ПРОЦЕСС ПРУЖИНА ПРЯНИК ПТИЦА ПУГОВИЦА ПУЛЬТ ПУТЕШЕСТВИЕ ПУТЬ ПЫЛЕСОС ПЯТНИЦА РАДАР РАДИО РАДОСТЬ РАКЕТА РАКОВИНА РАМА РАМОЧКА РАСПИСАНИЕ РАСТЕНИЕ РАСЧЕТ РАССВЕТ РЕБЕНОК РЕБУС РЕКА РЕКОРД РЕЛЬСЫ РЕМЕСЛО РЕМОНТ РЕПЕТИЦИЯ РЕПКА РЕСТОРАН РЕШЕНИЕ РИСУНОК РИТМ РОБОТ РОДИНА РОМАШКА РОСА РОСТОК РОЯЛЬ РУБИН РУКА РУКАВИЦА РУЧЕЙ РЫБАК РЫБКА РЫНОК РЫСЬ РЮКЗАК САД САМОЛЕТ САПОГ САХАР СВЕЧА СВИСТОК СВЯЗЬ СЕВЕР СЕКРЕТ СЕМЬЯ СЕРДЦЕ СЕРЕБРО СЕТКА СИГНАЛ СИРЕНЬ СИСТЕМА СКАЗКА СКАЛА СКАНЕР СКВОЗНЯК СКЕЛЕТ СКИПЕТР СКЛАД СКОРОСТЬ СКРИПКА СКУЛЬПТУРА СЛОВАРЬ СЛОВО СЛОН СМЕНА СМЕХ СНЕГ СНЕЖИНКА СОБАКА СОБРАНИЕ СОВА СОКОЛ СОЛНЦЕ СОЛЬ СОНАТА СОРОКА СОСТАВ СОСЕД СОСНА СОСТОЯНИЕ СПАСИБО СПЕКТАКЛЬ СПИЧКА СПОРТ СПРАВЕДЛИВОСТЬ СПУТНИК СРЕДА СТАДИОН СТАКАН СТАНЦИЯ СТАРТ СТАТУЯ СТЕКЛО СТЕНА СТИХОТВОРЕНИЕ СТОЛ СТОЛИЦА СТОРОНА СТРАНА СТРАУС СТРОИТЕЛЬ СТРОКА СТРУНА СТУПЕНЬ СУББОТА СУВЕНИР СУДОКУ СУМКА СУНДУК СУПЕРМАРКЕТ СУХОФРУКТ СЧАСТЬЕ СЫР ТАБЛЕТКА ТАБЛИЦА ТАЙНА ТАКСИ ТАЛАНТ ТАНЕЦ ТАРЕЛКА ТЕАТР ТЕЛЕВИЗОР ТЕЛЕГРАММА ТЕЛЕСКОП ТЕЛЕФОН ТЕМПЕРАТУРА ТЕННИС ТЕПЛО ТЕРМОС ТЕРРИТОРИЯ ТЕТРАДЬ ТЕХНИКА ТИГР ТИШИНА ТОВАР ТОВАРИЩ ТОПОЛЬ ТОЧКА ТРАМВАЙ ТРАВА ТРАДИЦИЯ ТРАКТОР ТРАМПЛИН ТРАНСПОРТ ТРЕУГОЛЬНИК ТРОПИНКА ТРУБА ТРУД ТУМАН ТУННЕЛЬ ТУРИЗМ ТУЧА ТЫКВА УЛИЦА УЛЫБКА УМЕНИЕ УРАГАН УРОЖАЙ УЧЕБНИК УЧЕНИК ФАБРИКА ФАКЕЛ ФАНТАЗИЯ ФАРТУК ФАУНА ФЕЙЕРВЕРК ФИАЛКА ФИГУРА ФИЛЬМ ФИЛЬТР ФИНИШ ФИОЛЕТ ФЛАГ ФОНАРЬ ФОНТАН ФОРМА ФОТОГРАФИЯ ФРАЗА ФРУКТ ФУТБОЛ ХАЛАТ ХАРАКТЕР ХВОСТ ХИМИЯ ХЛЕБ ХОББИ ХОЛОД ХОРОВОД ХРУСТАЛЬ ЦВЕТОК ЦЕЛЬ ЦЕПОЧКА ЦИРК ЦИФРА ЧАЙ ЧАСЫ ЧАШКА ЧЕЛОВЕК ЧЕМОДАН ЧЕРЕПАХА ЧЕРНИКА ЧЕРТЕЖ ЧЕСНОК ЧИСЛО ЧИСТОТА ЧУДО ШАПКА ШАРФ ШАХМАТЫ ШЕСТЕРЕНКА ШКОЛА ШЛЯПА ШОКОЛАД ШТОРМ ШУМ ЩЕНОК ЭКВАТОР ЭКЗАМЕН ЭКРАН ЭЛЕКТРИЧЕСТВО ЭЛЕМЕНТ ЭНЕРГИЯ ЭНЦИКЛОПЕДИЯ ЭСКИМО ЭСТАФЕТА ЮБИЛЕЙ ЮЛА ЮМОР ЮНОСТЬ ЯБЛОКО ЯГОДА ЯГУАР ЯКОРЬ ЯЩЕРИЦА").split(/\s+/)));
var ALPH="АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ";
function hash(s){var h=2166136261>>>0;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rng(seed){var x=seed>>>0;return function(n){x=(Math.imul(x,1664525)+1013904223)>>>0;return n?x%n:x/4294967296;};}
function makePath(size,r,c,len,R,kind,dr,dc){
var cells=[[r,c]],seen={};seen[r+","+c]=1;
var turnAt=kind==="straight"?Infinity:1+R(Math.max(1,len-2)),turnSign=R(2)?1:-1,nextTurn=turnAt;
for(var i=1;i<len;i++){
if(kind==="turn"&&i===turnAt){var old=dr;dr=turnSign===1?-dc:dc;dc=turnSign===1?old:-old;}
else if(kind==="zigzag"&&i===nextTurn){var old2=dr;dr=turnSign===1?-dc:dc;dc=turnSign===1?old2:-old2;turnSign=-turnSign;nextTurn+=2+R(2);}
r+=dr;c+=dc;var key=r+","+c;
if(r<0||r>=size||c<0||c>=size||seen[key])return null;
seen[key]=1;cells.push([r,c]);
}
return cells;
}
function makeLevel(level){
level=Math.max(1,Math.min(3000,Math.floor(+level||1)));
var size=Math.min(14,10+Math.floor((level-1)/750)),count=Math.min(10,6+Math.floor((level-1)/450));
var R=rng(hash("slovolov-v2|"+level)),dirs=[[0,1],[1,0],[1,1],[1,-1],[-1,0],[0,-1],[-1,-1],[-1,1]];
var pool=BANK.filter(function(w){return w.length>=4&&w.length<=size;});
var bag=pool.slice(),words=[],grid=[],placed=[],i,r,c,d,ok,word,attempt,chosen=[];
for(r=0;r<size;r++)grid[r]=[];
for(i=bag.length-1;i>0;i--){var j=R(i+1),tmp=bag[i];bag[i]=bag[j];bag[j]=tmp;}
function place(word,kind,randomOnly){
function tryAt(rr,cc,dir){
var cells=makePath(size,rr,cc,word.length,R,kind,dir[0],dir[1]);
if(!cells)return false;
for(var k=0;k<cells.length;k++){var old=grid[cells[k][0]][cells[k][1]];if(old&&old!==word[k])return false;}
for(k=0;k<cells.length;k++)grid[cells[k][0]][cells[k][1]]=word[k];
placed.push({word:word,r:cells[0][0],c:cells[0][1],dr:cells[1][0]-cells[0][0],dc:cells[1][1]-cells[0][1],kind:kind,cells:cells});
words.push(word);return true;
}
if(randomOnly){
for(var attempt=0;attempt<1200;attempt++){var dir=dirs[R(dirs.length)];if(tryAt(R(size),R(size),dir))return true;}
}else{
for(var di=0;di<dirs.length;di++)for(var rr=0;rr<size;rr++)for(var cc=0;cc<size;cc++)if(tryAt(rr,cc,dirs[di]))return true;
}
return false;
}
for(i=0;i<bag.length&&words.length<count;i++){
word=bag[i];var mode=level<180?"straight":(words.length%3===0?"turn":words.length%3===1?"zigzag":"straight");
ok=place(word,mode,true);
if(!ok&&mode!=="straight")ok=place(word,"straight",true);
}
if(words.length<count){
for(i=0;i<bag.length&&words.length<count;i++){
word=bag[i];if(words.indexOf(word)>=0)continue;
ok=place(word,"straight",false);
}
}
for(r=0;r<size;r++)for(c=0;c<size;c++)if(!grid[r][c])grid[r][c]=ALPH.charAt(R(ALPH.length));
return{level:level,size:size,words:words,grid:grid,placed:placed,seed:hash("slovolov-v2|"+level)};
}
function lineCells(size,r0,c0,r1,c1){
var dr=r1-r0,dc=c1-c0,len=Math.max(Math.abs(dr),Math.abs(dc));
if(!len)return[[r0,c0]];
if(!(dr===0||dc===0||Math.abs(dr)===Math.abs(dc)))return[];
dr=dr===0?0:dr/Math.abs(dr);dc=dc===0?0:dc/Math.abs(dc);
var out=[];for(var i=0;i<=len;i++){var r=r0+dr*i,c=c0+dc*i;if(r<0||r>=size||c<0||c>=size)return[];out.push([r,c]);}return out;
}
function matchWord(level,cells){
if(!Array.isArray(cells)||!cells.length)return null;
var s=cells.map(function(p){return level.grid[p[0]][p[1]];}).join("");
for(var i=0;i<level.words.length;i++){var w=level.words[i];if(w===s||w===s.split("").reverse().join(""))return w;}
return null;
}
CORE.makeLevel=makeLevel;CORE.makePath=makePath;CORE.lineCells=lineCells;CORE.matchWord=matchWord;CORE.bankCount=BANK.length;
W.GameSlovolovCore=CORE;
var S=null,ROOT=null,GRID=null,FOUND={},SELECT=null,SELECT_PATH=[],HINT_TIMER=0,STYLE=null,LISTENERS=[],INSTALL_TRIES=0;
function el(tag,cls,txt){var n=D.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n;}
function listen(target,name,fn,opts){target.addEventListener(name,fn,opts||false);LISTENERS.push([target,name,fn,opts||false]);}
function clearListeners(){for(var i=0;i<LISTENERS.length;i++)LISTENERS[i][0].removeEventListener(LISTENERS[i][1],LISTENERS[i][2],LISTENERS[i][3]);LISTENERS=[];}
function toast(msg){try{if(A&&A.toast)A.toast(msg,1800);}catch(e){}}
function active(){return !!(S&&A&&A.Play&&A.Play.state===S&&(A.Play.stateType||A.Play.type)==="wordsearch");}
function addStyle(){
if(STYLE&&STYLE.parentNode)return;
STYLE=el("style");STYLE.id="slv-runtime-style";
STYLE.textContent=".slv-game{max-width:760px;margin:0 auto;padding:10px 12px 24px;color:var(--text,#f7f7fb)}.slv-top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.slv-pill{border:1px solid var(--line,rgba(255,255,255,.14));background:var(--card,rgba(255,255,255,.06));border-radius:999px;padding:7px 11px;font-size:12px;font-weight:800}.slv-title{font-size:clamp(20px,5vw,28px);font-weight:950;margin:12px 0 4px}.slv-sub{color:var(--muted,#aab1c3);font-size:13px;margin:0 0 12px}.slv-progress{height:7px;background:rgba(255,255,255,.1);border-radius:9px;overflow:hidden;margin:10px 0}.slv-progress i{display:block;height:100%;background:linear-gradient(90deg,#35d6a0,#58b6ff);width:0;transition:width .18s}.slv-board-wrap{border:1px solid var(--line,rgba(255,255,255,.13));background:var(--card,rgba(255,255,255,.045));border-radius:18px;padding:8px;overflow:hidden}.slv-grid{display:grid;grid-template-columns:repeat(var(--slv-size),minmax(0,1fr));gap:3px;max-width:560px;margin:0 auto;touch-action:none;user-select:none;-webkit-user-select:none}.slv-cell{min-width:0;aspect-ratio:1;border:1px solid rgba(255,255,255,.09);border-radius:7px;background:rgba(255,255,255,.045);color:var(--text,#fff);font-size:clamp(12px,3.8vw,20px);font-weight:900;padding:0;display:grid;place-items:center;line-height:1}.slv-cell.sel{background:rgba(88,182,255,.35);border-color:#58b6ff}.slv-cell.found{background:rgba(53,214,160,.25);border-color:#35d6a0;color:#a8ffe0}.slv-cell.hint{background:rgba(255,194,71,.34);border-color:#ffc247}.slv-words{display:flex;gap:7px;flex-wrap:wrap;margin:12px 0}.slv-word{padding:7px 10px;border-radius:999px;background:rgba(255,255,255,.07);border:1px solid var(--line,rgba(255,255,255,.12));font-size:12px;font-weight:800}.slv-word.done{text-decoration:line-through;color:#70e3b5;border-color:#35d6a0}.slv-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px}.slv-btn{min-height:46px;border-radius:13px;border:1px solid var(--line,rgba(255,255,255,.16));background:rgba(255,255,255,.08);color:inherit;font-weight:850;font-size:13px;padding:8px 6px}.slv-btn.primary{background:linear-gradient(135deg,#ffc247,#ff9d42);color:#241706;border:0}.slv-status{min-height:22px;text-align:center;color:var(--muted,#aab1c3);font-size:13px;margin-top:8px}.slv-help{font-size:12px;color:var(--muted,#aab1c3);text-align:center;margin-top:9px;line-height:1.45}@media(max-width:380px){.slv-game{padding:8px 7px}.slv-board-wrap{padding:5px}.slv-grid{gap:2px}.slv-cell{border-radius:5px}.slv-actions{gap:5px}.slv-btn{font-size:12px}}";
STYLE.textContent += ".slv-game{width:100%;max-width:none;height:100%;min-height:0;box-sizing:border-box;padding:4px 5px 8px;display:flex;flex-direction:column;gap:4px}.slv-title{font-size:clamp(18px,4.8vw,23px);margin:2px 0}.slv-sub,.slv-help{display:none!important}.slv-progress{margin:4px 0}.slv-board-wrap{width:100%;box-sizing:border-box;padding:3px;flex:0 0 auto}.slv-grid{width:100%;max-width:none;gap:2px}.slv-cell{font-size:clamp(15px,calc(92vw / var(--slv-size)),26px);border-radius:4px}.slv-words{margin:5px 0;gap:5px}.slv-word{padding:5px 7px;font-size:11px}.slv-actions{margin-top:5px;gap:6px}.slv-btn{min-height:44px}";
D.head.appendChild(STYLE);
}
function getCell(target){if(!target)return null;var n=target.closest?target.closest("[data-r][data-c]"):null;return n&&GRID&&GRID.contains(n)?n:null;}
function selectionCells(end){
if(!SELECT||!end)return[];
var r=+end.dataset.r,c=+end.dataset.c,last=SELECT_PATH[SELECT_PATH.length-1];
if(!last){last=[+SELECT.dataset.r,+SELECT.dataset.c];SELECT_PATH=[last];}
if(last[0]===r&&last[1]===c)return SELECT_PATH.slice();
if(SELECT_PATH.length>1){var prev=SELECT_PATH[SELECT_PATH.length-2];if(prev[0]===r&&prev[1]===c){SELECT_PATH.pop();return SELECT_PATH.slice();}}
var segment=lineCells(S.slv.size,last[0],last[1],r,c);
if(segment.length>1)for(var i=1;i<segment.length;i++){var p=segment[i],tail=SELECT_PATH[SELECT_PATH.length-1];if(tail[0]!==p[0]||tail[1]!==p[1])SELECT_PATH.push(p);}
return SELECT_PATH.slice();
}
function paintSelection(cells,cls){
if(!GRID)return;GRID.querySelectorAll(".slv-cell.sel,.slv-cell.hint").forEach(function(n){n.classList.remove("sel","hint");});
for(var i=0;i<cells.length;i++){var n=GRID.querySelector('[data-r="'+cells[i][0]+'"][data-c="'+cells[i][1]+'"]');if(n)n.classList.add(cls||"sel");}
}
function update(){
if(!ROOT||!S||!S.slv)return;
var total=S.slv.words.length,done=Object.keys(FOUND).length;
var p=ROOT.querySelector(".slv-progress i");if(p)p.style.width=(done/total*100)+"%";
var stat=ROOT.querySelector(".slv-count");if(stat)stat.textContent=done+" / "+total+" слов";
ROOT.querySelectorAll(".slv-word").forEach(function(n){n.classList.toggle("done",!!FOUND[n.dataset.word]);});
GRID.querySelectorAll(".slv-cell").forEach(function(n){n.classList.toggle("found",!!(S._slvFoundCells&&S._slvFoundCells[n.dataset.r+","+n.dataset.c]));});
}
function finish(){
if(!active()||S._slvDone)return;S._slvDone=true;
toast("Все слова найдены!");
try{A.Play.win("🔎 СловоЛов · уровень "+S.level+" пройден · найдено "+S.slv.words.length+" слов");}catch(e){S._slvDone=false;}
}
function submitSelection(end){
if(!SELECT||!end)return;
var cells=selectionCells(end);paintSelection([]);
var word=cells.length?matchWord(S.slv,cells):null;
if(word&&!FOUND[word]){
FOUND[word]=1;S._slvFoundCells=S._slvFoundCells||{};
cells.forEach(function(p){S._slvFoundCells[p[0]+","+p[1]]=1;});
var status=ROOT.querySelector(".slv-status");if(status)status.textContent="Найдено: "+word+" ✓";
update();if(Object.keys(FOUND).length===S.slv.words.length)finish();
}else{
var status2=ROOT.querySelector(".slv-status");if(status2)status2.textContent=word?"Это слово уже найдено":"Не совпало — попробуй ещё";
}
SELECT=null;SELECT_PATH=[];
}
function render(st){
S=st;if(!S.slv)S.slv=makeLevel(S.level||1);
if(!S._slvFoundCells)S._slvFoundCells={};
FOUND=S._slvFound||{};S._slvFound=FOUND;
addStyle();clearListeners();
var stage=D.getElementById("stage");if(!stage)return;
ROOT=el("section","slv-game");ROOT.setAttribute("aria-label","Игра СловоЛов");
var top=el("div","slv-top");top.appendChild(el("span","slv-pill","🔎 Уровень "+S.level+" / 3000"));
var count=el("span","slv-pill slv-count","");top.appendChild(count);ROOT.appendChild(top);
ROOT.appendChild(el("h2","slv-title","Найди спрятанные слова"));
ROOT.appendChild(el("p","slv-sub","Проведи пальцем от первой буквы до последней. Слова спрятаны по горизонтали, вертикали и диагонали."));
var bar=el("div","slv-progress");bar.appendChild(el("i"));ROOT.appendChild(bar);
var wrap=el("div","slv-board-wrap");GRID=el("div","slv-grid");GRID.style.setProperty("--slv-size",S.slv.size);
for(var r=0;r<S.slv.size;r++)for(var c=0;c<S.slv.size;c++){
var cell=el("button","slv-cell",S.slv.grid[r][c]);cell.type="button";cell.dataset.r=r;cell.dataset.c=c;cell.setAttribute("aria-label","Строка "+(r+1)+", столбец "+(c+1)+", буква "+S.slv.grid[r][c]);GRID.appendChild(cell);}
wrap.appendChild(GRID);ROOT.appendChild(wrap);
var words=el("div","slv-words");S.slv.words.forEach(function(w){var n=el("span","slv-word",w);n.dataset.word=w;words.appendChild(n);});ROOT.appendChild(words);
var actions=el("div","slv-actions");
var hint=el("button","slv-btn primary","💡 Подсказка");hint.type="button";
var reset=el("button","slv-btn","↻ Заново");reset.type="button";
var help=el("button","slv-btn","❔ Правила");help.type="button";
actions.appendChild(hint);actions.appendChild(reset);actions.appendChild(help);ROOT.appendChild(actions);
var status=el("div","slv-status","Найди все слова, чтобы пройти уровень.");ROOT.appendChild(status);
ROOT.appendChild(el("div","slv-help","Можно выделять слова в обоих направлениях. Подсказка подсветит начало одного из оставшихся слов."));
stage.innerHTML="";stage.appendChild(ROOT);
function down(e){var cell=getCell(e.target);if(!cell||!active())return;e.preventDefault();SELECT=cell;SELECT_PATH=[[+cell.dataset.r,+cell.dataset.c]];paintSelection(SELECT_PATH);}
function move(e){if(!SELECT)return;var target=D.elementFromPoint?D.elementFromPoint(e.clientX,e.clientY):e.target;var cell=getCell(target);if(cell)paintSelection(selectionCells(cell));}
function up(e){if(!SELECT)return;var target=D.elementFromPoint?D.elementFromPoint(e.clientX,e.clientY):e.target;var cell=getCell(target);if(cell)submitSelection(cell);else{paintSelection([]);SELECT=null;SELECT_PATH=[];}}
listen(GRID,"pointerdown",down);listen(D,"pointermove",move);listen(D,"pointerup",up);listen(D,"pointercancel",function(){paintSelection([]);SELECT=null;SELECT_PATH=[];});
listen(hint,"click",function(){API.hint();});
listen(reset,"click",function(){if(!active())return;S.slv=makeLevel(S.level||1);S._slvFound={};S._slvFoundCells={};FOUND=S._slvFound;render(S);});
listen(help,"click",function(){status.textContent="Проводи пальцем по соседним буквам: прямо, по диагонали, с поворотами на 90° или зигзагом. Обратное направление тоже засчитывается."});
update();
}
function init(st){if(!st)return;render(st);}
function destroy(){clearListeners();if(HINT_TIMER)clearTimeout(HINT_TIMER);HINT_TIMER=0;SELECT=null;SELECT_PATH=[];if(ROOT&&ROOT.parentNode)ROOT.parentNode.removeChild(ROOT);ROOT=null;GRID=null;S=null;}
function hint(){
if(!active()||!ROOT)return;
var word=null;for(var i=0;i<S.slv.words.length;i++)if(!FOUND[S.slv.words[i]]){word=S.slv.words[i];break;}
if(!word)return;
var p=null;for(i=0;i<S.slv.placed.length;i++)if(S.slv.placed[i].word===word){p=S.slv.placed[i];break;}
if(!p)return;
var cells=p.cells||[];
paintSelection(cells,"hint");var status=ROOT.querySelector(".slv-status");if(status)status.textContent="Подсказка: слово начинается в подсвеченной клетке.";
if(HINT_TIMER)clearTimeout(HINT_TIMER);HINT_TIMER=setTimeout(function(){paintSelection([]);HINT_TIMER=0;},1800);
}
function reflow(){if(ROOT&&GRID){GRID.style.setProperty("--slv-size",S.slv.size);}}
function key(st,e){if(!e)return false;var k=e.key;if(k==="h"||k==="H"||k==="р"||k==="Р"){hint();return true;}if(k==="r"||k==="R"||k==="к"||k==="К"){if(ROOT){var b=ROOT.querySelector(".slv-btn:not(.primary)");if(b)b.click();}return true;}return false;}
API.init=init;API.destroy=destroy;API.hint=hint;API.reflow=reflow;API.key=key;
function install(){A=W.__UM_DEBUG__;return !!(A&&A.G&&A.Play&&A.G.wordsearch);}
function poll(){if(install())return;if(INSTALL_TRIES++<300&&typeof D!=="undefined"&&D&&W.setTimeout)setTimeout(poll,120);}
if(D&&D.head)poll();
})();