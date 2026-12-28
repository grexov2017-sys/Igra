(function(){
"use strict";
var W=window,D=document;
if(W.__UM_PORTAL_SHELL__)return;
var A=W.__UM_DEBUG__;
if(!A||!A.Screens||!A.Play||!A.G||!A.META||!A.ORDER)return;
["G","Play","DB","Save","Stat","Ledger","UM13","Screens","Snd","Music","FX","THM","Achiev","toast","mount","E","esc","clamp","News","askName","openAbout"].forEach(function(k){if(A[k]!==undefined)W[k]=A[k];});
W.META=A.META;W.ORDER=A.ORDER;
var S=W.Screens,P=W.Play;
/* Block browser pinch zoom only while a game owns the immersive viewport. */
function blockGamePinch(e){
 if(!D.body||!D.body.classList.contains("um-game-immersive"))return;
 if(e.type==="touchmove"&&(!e.touches||e.touches.length<2))return;
 if(e.type==="wheel"&&!e.ctrlKey)return;
 if(e.cancelable)e.preventDefault();
}
D.addEventListener("touchmove",blockGamePinch,{capture:true,passive:false});
D.addEventListener("gesturestart",blockGamePinch,{capture:true,passive:false});
D.addEventListener("gesturechange",blockGamePinch,{capture:true,passive:false});
D.addEventListener("wheel",blockGamePinch,{capture:true,passive:false});
if(W.UMAssets&&W.Music&&typeof W.Music.vol==="function"&&!W.Music.__umAssetsMuteHook){var originalMusicVol=W.Music.vol;W.Music.vol=function(){W.UMAssets.setMuted(!!(W.Save&&W.Save.d&&W.Save.d.muted));return originalMusicVol.apply(this,arguments);};W.Music.__umAssetsMuteHook=true;W.UMAssets.setMuted(!!(W.Save&&W.Save.d&&W.Save.d.muted));}
if(W.UMAssets&&typeof P.win==="function"&&!P.__umAssetVictoryHook){var originalWin=P.win;P.win=function(){try{W.UMAssets.playGameVictory(P.type||"default");}catch(_){}return originalWin.apply(this,arguments);};P.__umAssetVictoryHook=true;}
W.__UM_PORTAL_SHELL__=true;
var oldMenu=S.menu,oldGames=S.games;
var nav=null,active="home",filter="Все",query="",returnToMore=false;
W.UMPortalShell=W.UMPortalShell||{};W.UMPortalShell.resetCatalog=function(){query="";filter="Все";};
var categories=["Все","Логика","Слова","Память","Головоломки","Аркады","Настольные"];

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

function cosmeticProfile(){
var p=W.UM13&&W.UM13.profile;
if(!p)return null;
if(!p.unl||typeof p.unl!=="object")p.unl={};
if(!p.c||typeof p.c!=="object")p.c={};
return p;
}
function cosmeticList(kind){
var map={avatar:PORTAL_COSMETICS.avatars,frame:PORTAL_COSMETICS.frames,cardBack:PORTAL_COSMETICS.cardBacks,table:PORTAL_COSMETICS.tables,victory:PORTAL_COSMETICS.victories};
return map[kind]||[];
}
function cosmeticOwned(kind,id){
var p=cosmeticProfile(),list=cosmeticList(kind);
return !!(list.length&&list[0].id===id)||!!(p&&p.unl["portal:"+kind+":"+id]);
}
function cosmeticSelected(kind){
var p=cosmeticProfile(),list=cosmeticList(kind),fallback=list.length?list[0].id:"",id=p&&p.unl["portal:selected:"+kind];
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
tictactoe:"Настольные",lights:"Логика",rebus:"Слова",anagram:"Слова",riddles:"Слова",quiz:"Логика",pattern:"Память",matches:"Головоломки",wordsearch:"Слова",wordle:"Слова",sudoku:"Логика",cryptogram:"Слова",g2048:"Аркады",tetris:"Аркады",sea:"Настольные",mines:"Логика",p15:"Головоломки",memory:"Память",hanoi:"Головоломки",bulls:"Логика",nono:"Головоломки",snake:"Аркады",sokoban:"Головоломки",schulte:"Память",stroop:"Память",maze:"Головоломки",cross:"Слова",chain:"Логика",react:"Память",chess:"Настольные",checkers:"Настольные",block:"Головоломки",gems:"Аркады",backgammon:"Настольные",solitaire:"Настольные",jigsaw:"Головоломки",bubbles:"Аркады",celted:"Головоломки",coloring:"Головоломки",durak:"Настольные"
};
function el(tag,cls,html){var n=D.createElement(tag);if(cls)n.className=cls;if(html!=null)n.innerHTML=html;return n;}
function esc(v){return String(v==null?"":v).replace(/[&<>"]/g,function(c){return({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]);});}
function card(cls){return el("section","card rise "+(cls||""));}
function button(label,fn,cls){var b=el("button",cls||"um-portal-btn",label);b.type="button";b.addEventListener("click",fn);return b;}
function showNav(which){
active=which;D.body.classList.remove("um-game-immersive");D.body.classList.add("um-portal-on");
if(!nav){nav=el("nav");nav.id="umPortalNav";nav.setAttribute("aria-label","Основная навигация");D.getElementById("app").appendChild(nav);}
nav.innerHTML="";
var items=[["home","⌂","Главная"],["family","♟","Семья"],["games","▦","Игры"],["shop","✦","Магазин"],["profile","◉","Профиль"],["more","•••","Ещё"]];
items.forEach(function(it){var b=el("button");b.type="button";b.innerHTML="<span>"+it[1]+"</span><span>"+it[2]+"</span>";b.setAttribute("aria-label",it[2]);b.firstChild.setAttribute("aria-hidden","true");if(which===it[0])b.setAttribute("aria-current","page");b.addEventListener("click",function(){returnToMore=false;S[it[0]]();});nav.appendChild(b);});
nav.hidden=!!P.state;
}
function hideNav(){if(nav)nav.hidden=true;D.body.classList.remove("um-portal-on","um-game-immersive");}
function frame(which){showNav(which);var root=el("div");var stage=D.getElementById("stage");if(stage){stage.innerHTML="";stage.appendChild(root);stage.scrollTop=0;}return root;}
function heading(t,action,fn){var h=el("div","um-section-head");h.appendChild(el("b","",t));if(action)h.appendChild(button(action,fn,""));return h;}
function recentGames(){try{var a=W.DB&&W.DB.get("umPortal.recentGames",[]);return Array.isArray(a)?a.filter(function(k){return !!W.META[k];}).slice(0,5):[];}catch(e){return[];}}
function rememberGame(key){try{if(!W.DB||!W.META[key])return;var a=recentGames().filter(function(k){return k!==key;});a.unshift(key);W.DB.set("umPortal.recentGames",a.slice(0,5));}catch(e){}}
function favoriteGames(){try{var a=W.DB&&W.DB.get("umPortal.favoriteGames",[]);if(!Array.isArray(a))return[];var seen={};return a.filter(function(k){if(!W.META[k]||seen[k])return false;seen[k]=1;return true;});}catch(e){return[];}}
function toggleFavorite(key){if(!W.DB||!W.META[key])return false;var a=favoriteGames(),i=a.indexOf(key);if(i>=0)a.splice(i,1);else a.push(key);W.DB.set("umPortal.favoriteGames",a);return i<0;}
function gameIconSvg(key){var aliases={mines:"minesweeper",p15:"fifteen",g2048:"merge-plus",tetris:"tetrapad",sea:"battleship",anagram:"anagrams",wordsearch:"word-catch",wordle:"five-letters",cryptogram:"crypto",quiz:"riddles",pattern:"patterns",tictactoe:"crossword",lights:"reaction",nono:"nonograms",sokoban:"maze",cross:"crossword",chain:"chains",react:"reaction",block:"block-puzzle",gems:"crystals",celted:"celtic",hanoi:"hanoi-plus",bulls:"bulls-cows"};var art={"durak":"<rect x=\"24\" y=\"12\" width=\"38\" height=\"52\" rx=\"6\" fill=\"url(#ivory)\" stroke=\"#d7b76b\" stroke-width=\"2\"/><rect x=\"37\" y=\"18\" width=\"38\" height=\"52\" rx=\"6\" fill=\"#f8f0d9\" stroke=\"#d7b76b\" stroke-width=\"2\" transform=\"rotate(10 56 44)\"/><path d=\"M56 31c-8-10-19 2 0 19 19-17 8-29 0-19Z\" fill=\"#b63f3f\"/>","chess":"<path d=\"M34 68h34M39 62h24l-4-10H43ZM42 48c0-10 5-15 12-15s12 5 12 15l-5 4H47Z\" fill=\"url(#gold)\" stroke=\"#6b421d\" stroke-width=\"2\"/><path d=\"M54 31V18m-8 7h16m-12-7h8\" stroke=\"#fff0bd\" stroke-width=\"4\" stroke-linecap=\"round\"/>","checkers":"<circle cx=\"42\" cy=\"40\" r=\"20\" fill=\"#9a4f30\" stroke=\"#e9bd73\" stroke-width=\"5\"/><circle cx=\"62\" cy=\"53\" r=\"18\" fill=\"#202c43\" stroke=\"#d8e3f2\" stroke-width=\"5\"/><path d=\"M28 34q14-12 28 0M49 48q13-10 25 0\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\".5\" stroke-width=\"3\"/>","backgammon":"<rect x=\"17\" y=\"13\" width=\"66\" height=\"58\" rx=\"7\" fill=\"#6b3f26\" stroke=\"#e9bd73\" stroke-width=\"4\"/><path d=\"M24 19 40 19 32 48ZM44 19h15l-8 29ZM64 19h14L71 48ZM24 65l16 0-8-29ZM44 65h15l-8-29ZM64 65h14l-7-29Z\" fill=\"#e7b45b\"/><circle cx=\"31\" cy=\"25\" r=\"5\" fill=\"#f8e9c7\"/><circle cx=\"70\" cy=\"59\" r=\"5\" fill=\"#25324a\"/>","solitaire":"<rect x=\"20\" y=\"12\" width=\"36\" height=\"52\" rx=\"5\" fill=\"#f9f1dc\" stroke=\"#d7b76b\" stroke-width=\"2\"/><rect x=\"48\" y=\"20\" width=\"34\" height=\"48\" rx=\"5\" fill=\"#1e4c4a\" stroke=\"#e5c27a\" stroke-width=\"2\"/><path d=\"M38 27c-7-8-15 2 0 15 15-13 7-23 0-15Z\" fill=\"#bd4141\"/><path d=\"M65 34l9 9-9 9-9-9Z\" fill=\"#e6c46f\"/>","minesweeper":"<rect x=\"18\" y=\"14\" width=\"64\" height=\"56\" rx=\"7\" fill=\"#73859a\" stroke=\"#dbe6ef\" stroke-width=\"3\"/><path d=\"M39 23v38M59 23v38M18 42h64\" stroke=\"#dce6ee\" stroke-width=\"3\"/><circle cx=\"49\" cy=\"42\" r=\"12\" fill=\"#1e2734\"/><path d=\"M49 24v-8m0 52v-8M31 42h-8m52 0h-8M36 29l-6-6m38 38-6-6m0-26 6-6m-38 38 6-6\" stroke=\"#f7d27a\" stroke-width=\"4\"/>","battleship":"<path d=\"M15 52h70l-10 15H27Z\" fill=\"#607b92\" stroke=\"#d7e4ec\" stroke-width=\"3\"/><path d=\"M33 51V36h28v15M42 36V26h12v10M47 25l4-12 4 12\" fill=\"#b9c9d4\" stroke=\"#344b60\" stroke-width=\"3\"/><path d=\"M19 72q10-6 20 0t20 0 20 0\" fill=\"none\" stroke=\"#4ed0e6\" stroke-width=\"4\"/>","fifteen":"<rect x=\"16\" y=\"12\" width=\"68\" height=\"68\" rx=\"8\" fill=\"#68452b\" stroke=\"#e5bc70\" stroke-width=\"4\"/><rect x=\"21\" y=\"17\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"27.5\" y=\"27\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">1</text><rect x=\"21\" y=\"32\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"27.5\" y=\"42\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">5</text><rect x=\"21\" y=\"47\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"27.5\" y=\"57\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">9</text><rect x=\"21\" y=\"62\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"27.5\" y=\"72\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">13</text><rect x=\"36\" y=\"17\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"42.5\" y=\"27\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">2</text><rect x=\"36\" y=\"32\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"42.5\" y=\"42\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">6</text><rect x=\"36\" y=\"47\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"42.5\" y=\"57\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">10</text><rect x=\"36\" y=\"62\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"42.5\" y=\"72\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">14</text><rect x=\"51\" y=\"17\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"57.5\" y=\"27\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">3</text><rect x=\"51\" y=\"32\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"57.5\" y=\"42\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">7</text><rect x=\"51\" y=\"47\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"57.5\" y=\"57\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">11</text><rect x=\"51\" y=\"62\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"57.5\" y=\"72\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">15</text><rect x=\"66\" y=\"17\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"72.5\" y=\"27\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">4</text><rect x=\"66\" y=\"32\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"72.5\" y=\"42\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">8</text><rect x=\"66\" y=\"47\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"72.5\" y=\"57\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">12</text><rect x=\"66\" y=\"62\" width=\"13\" height=\"13\" rx=\"2\" fill=\"#f0d59a\" stroke=\"#9c6c36\"/><text x=\"72.5\" y=\"72\" font-size=\"8\" text-anchor=\"middle\" fill=\"#51351f\">16</text>","crystals":"<path d=\"M48 10 70 35 59 72 37 72 26 35Z\" fill=\"url(#gem)\" stroke=\"#e7f6ff\" stroke-width=\"3\"/><path d=\"M48 10 48 72M26 35h44M48 10 26 35 37 72M48 10 70 35 59 72\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\".65\" stroke-width=\"2\"/>","matches":"<g stroke-linecap=\"round\"><path d=\"M28 65 45 26M46 66 64 24M61 67 76 34\" stroke=\"#d7a45c\" stroke-width=\"8\"/><path d=\"m45 26 3-10m16 8 4-10m8 20 4-9\" stroke=\"#ff9b50\" stroke-width=\"7\"/></g>","jigsaw":"<path d=\"M17 25h20c-5-13 13-20 18-8 2 4 0 7-2 8h24v22c13-5 20 13 8 18-4 2-7 0-8-2v20H55c5-13-13-20-18-8-2 4 0 7 2 8H17V57c-13 5-20-13-8-18 4-2 7 0 8 2Z\" fill=\"url(#gem)\" stroke=\"#f6e1aa\" stroke-width=\"3\"/>","snake":"<path d=\"M22 65c-8-19 13-33 27-19s29 5 22-10-23-8-22 4\" fill=\"none\" stroke=\"#72cf79\" stroke-width=\"13\" stroke-linecap=\"round\"/><circle cx=\"51\" cy=\"39\" r=\"3\" fill=\"#162a22\"/><path d=\"m72 32 12-5-5 12\" fill=\"#72cf79\"/>","tetrapad":"<g stroke=\"#f7e1a4\" stroke-width=\"2\"><rect x=\"18\" y=\"16\" width=\"20\" height=\"20\" rx=\"3\" fill=\"#4fc5df\"/><rect x=\"38\" y=\"16\" width=\"20\" height=\"20\" rx=\"3\" fill=\"#4fc5df\"/><rect x=\"58\" y=\"16\" width=\"20\" height=\"20\" rx=\"3\" fill=\"#4fc5df\"/><rect x=\"38\" y=\"36\" width=\"20\" height=\"20\" rx=\"3\" fill=\"#a88ae9\"/><rect x=\"38\" y=\"56\" width=\"20\" height=\"20\" rx=\"3\" fill=\"#a88ae9\"/></g>","block-puzzle":"<g stroke=\"#f4d28a\" stroke-width=\"2\"><path d=\"M18 20h22v22H18Z\" fill=\"#d87955\"/><path d=\"M42 20h22v22H42Z\" fill=\"#55b8d5\"/><path d=\"M66 20h16v22H66Z\" fill=\"#a78bdb\"/><path d=\"M18 44h22v22H18Z\" fill=\"#68b77b\"/><path d=\"M42 44h22v22H42Z\" fill=\"#e1b34f\"/></g>","bubbles":"<circle cx=\"33\" cy=\"51\" r=\"20\" fill=\"#49bde5\" stroke=\"#d6f7ff\" stroke-width=\"3\"/><circle cx=\"58\" cy=\"31\" r=\"18\" fill=\"#b88be9\" stroke=\"#f1ddff\" stroke-width=\"3\"/><circle cx=\"67\" cy=\"59\" r=\"13\" fill=\"#f08e8c\" stroke=\"#ffe0db\" stroke-width=\"3\"/><path d=\"M25 42q5-7 12-6M52 24q5-5 10-3\" stroke=\"#fff\" stroke-width=\"4\" fill=\"none\" stroke-linecap=\"round\"/>","yashedrome":"<path d=\"M17 61 48 15l31 46Z\" fill=\"#c6a05a\" stroke=\"#f6e2ae\" stroke-width=\"3\"/><path d=\"M28 56 48 27l20 29Z\" fill=\"#3b8f91\"/><circle cx=\"48\" cy=\"48\" r=\"8\" fill=\"#f4e3b2\"/>","maze":"<path d=\"M18 18h64v64H18Z M32 18v22h18V30h18v34H44V52H32v30M50 40h18M18 52h14M68 82V68h14\" fill=\"none\" stroke=\"#e6bf70\" stroke-width=\"6\" stroke-linejoin=\"round\"/><circle cx=\"70\" cy=\"70\" r=\"5\" fill=\"#63d7a0\"/>","celtic":"<path d=\"M25 24h48v48H25Z M37 24v12h24v24H37v12M61 24v12H49v24h12v12M25 48h12v12h24V48h12\" fill=\"none\" stroke=\"#6fc8a0\" stroke-width=\"7\" stroke-linejoin=\"round\"/>","rebus":"<path d=\"M18 24h30v30H18ZM55 17h27v27H55Z\" fill=\"#e6bf70\" stroke=\"#f9e8c1\" stroke-width=\"3\"/><path d=\"M25 45 41 29m20 6 8-9 8 9\" stroke=\"#6a4528\" stroke-width=\"4\"/><path d=\"M32 63h34\" stroke=\"#f5e5c4\" stroke-width=\"4\" stroke-linecap=\"round\"/>","anagrams":"<path d=\"M20 23h18v18H20ZM43 23h18v18H43ZM66 23h18v18H66ZM31 48h18v18H31ZM54 48h18v18H54Z\" fill=\"#6fc8df\" stroke=\"#f4e0a9\" stroke-width=\"3\"/><path d=\"m25 32 8 0m15 0h8m-19 25h8m15 0h8\" stroke=\"#21415a\" stroke-width=\"3\"/>","riddles":"<path d=\"M48 12c-18 0-29 12-29 27 0 11 7 17 16 22v8h26v-8c9-5 16-11 16-22 0-15-11-27-29-27Z\" fill=\"url(#gold)\" stroke=\"#fff0c8\" stroke-width=\"3\"/><path d=\"M39 34c0-12 19-13 19 0 0 7-10 8-10 17m0 9v1\" fill=\"none\" stroke=\"#62421d\" stroke-width=\"5\" stroke-linecap=\"round\"/>","mental-math":"<rect x=\"20\" y=\"12\" width=\"56\" height=\"68\" rx=\"8\" fill=\"#243d5a\" stroke=\"#e8c77d\" stroke-width=\"4\"/><rect x=\"27\" y=\"20\" width=\"42\" height=\"15\" rx=\"3\" fill=\"#bde3d5\"/><g fill=\"#e7bd67\"><circle cx=\"34\" cy=\"48\" r=\"4\"/><circle cx=\"48\" cy=\"48\" r=\"4\"/><circle cx=\"62\" cy=\"48\" r=\"4\"/><circle cx=\"34\" cy=\"64\" r=\"4\"/><circle cx=\"48\" cy=\"64\" r=\"4\"/><circle cx=\"62\" cy=\"64\" r=\"4\"/></g>","patterns":"<path d=\"M48 12 59 36 84 39 65 56 70 81 48 68 26 81 31 56 12 39 37 36Z\" fill=\"url(#gem)\" stroke=\"#f7e3b6\" stroke-width=\"3\"/><circle cx=\"48\" cy=\"47\" r=\"8\" fill=\"#fff1bc\"/>","word-catch":"<path d=\"M18 24h60v43H18Z\" rx=\"7\" fill=\"#24445b\" stroke=\"#e9c77b\" stroke-width=\"4\"/><path d=\"m30 37 10 16 10-16 10 16 10-16\" fill=\"none\" stroke=\"#f8e7c4\" stroke-width=\"5\" stroke-linecap=\"round\"/>","five-letters":"<g fill=\"#e9d39b\" stroke=\"#9a743e\" stroke-width=\"2\"><rect x=\"17\" y=\"24\" width=\"15\" height=\"15\" rx=\"3\"/><rect x=\"34\" y=\"24\" width=\"15\" height=\"15\" rx=\"3\"/><rect x=\"51\" y=\"24\" width=\"15\" height=\"15\" rx=\"3\"/><rect x=\"68\" y=\"24\" width=\"15\" height=\"15\" rx=\"3\"/></g><path d=\"M24 30v5m17-5v5m17-5v5m17-5v5\" stroke=\"#654321\" stroke-width=\"3\"/>","sudoku":"<rect x=\"16\" y=\"14\" width=\"68\" height=\"68\" rx=\"5\" fill=\"#e9dfc5\" stroke=\"#a47a40\" stroke-width=\"4\"/><path d=\"M38 14v68M61 14v68M16 37h68M16 60h68\" stroke=\"#4d5c6a\" stroke-width=\"2\"/><path d=\"M27 29h7m17 18h7m17 18h7\" stroke=\"#34506b\" stroke-width=\"4\"/>","crypto":"<path d=\"M26 35V27a22 22 0 0 1 44 0v8\" fill=\"none\" stroke=\"#e8c77a\" stroke-width=\"8\"/><rect x=\"20\" y=\"34\" width=\"56\" height=\"42\" rx=\"6\" fill=\"#35465c\" stroke=\"#d9b66d\" stroke-width=\"4\"/><circle cx=\"48\" cy=\"52\" r=\"6\" fill=\"#f5dfad\"/><path d=\"M48 57v9\" stroke=\"#f5dfad\" stroke-width=\"4\"/>","merge-plus":"<rect x=\"19\" y=\"19\" width=\"28\" height=\"28\" rx=\"6\" fill=\"#6bc8df\" stroke=\"#e9e1b9\" stroke-width=\"3\"/><rect x=\"49\" y=\"49\" width=\"28\" height=\"28\" rx=\"6\" fill=\"#d9a64e\" stroke=\"#fff0c8\" stroke-width=\"3\"/><path d=\"M48 35v26M35 48h26\" stroke=\"#f6e4b7\" stroke-width=\"6\" stroke-linecap=\"round\"/>","hanoi-plus":"<path d=\"M23 70h52M48 18v52\" stroke=\"#e5c47a\" stroke-width=\"6\" stroke-linecap=\"round\"/><path d=\"M27 64h42M33 55h30M39 46h18\" stroke=\"#d88a4e\" stroke-width=\"8\" stroke-linecap=\"round\"/><path d=\"M48 18 42 27h12Z\" fill=\"#f6e1ad\"/>","bulls-cows":"<circle cx=\"34\" cy=\"36\" r=\"13\" fill=\"#c9784e\" stroke=\"#f5d49a\" stroke-width=\"3\"/><circle cx=\"62\" cy=\"36\" r=\"13\" fill=\"#d4dce4\" stroke=\"#f5d49a\" stroke-width=\"3\"/><path d=\"M24 63h48\" stroke=\"#e5c47a\" stroke-width=\"5\" stroke-linecap=\"round\"/><circle cx=\"35\" cy=\"36\" r=\"3\" fill=\"#392a25\"/><circle cx=\"63\" cy=\"36\" r=\"3\" fill=\"#392a25\"/>","nonograms":"<rect x=\"17\" y=\"17\" width=\"64\" height=\"64\" fill=\"#e9dfc5\" stroke=\"#a87d45\" stroke-width=\"4\"/><path d=\"M30 17v64M43 17v64M56 17v64M69 17v64M17 30h64M17 43h64M17 56h64M17 69h64\" stroke=\"#66717a\" stroke-width=\"1.5\"/><path d=\"M30 30h13v13H30ZM56 30h13v13H56ZM43 43h13v13H43ZM30 56h13v13H30ZM69 56h12v13H69Z\" fill=\"#32475a\"/>","schulte":"<rect x=\"16\" y=\"14\" width=\"68\" height=\"68\" rx=\"5\" fill=\"#f0e5c8\" stroke=\"#b48b4b\" stroke-width=\"4\"/><text x=\"27\" y=\"31\" font-size=\"13\" text-anchor=\"middle\" fill=\"#31465c\">1</text><text x=\"48\" y=\"31\" font-size=\"13\" text-anchor=\"middle\" fill=\"#31465c\">2</text><text x=\"69\" y=\"31\" font-size=\"13\" text-anchor=\"middle\" fill=\"#31465c\">3</text><text x=\"27\" y=\"52\" font-size=\"13\" text-anchor=\"middle\" fill=\"#31465c\">4</text><text x=\"48\" y=\"52\" font-size=\"13\" text-anchor=\"middle\" fill=\"#31465c\">5</text><text x=\"69\" y=\"52\" font-size=\"13\" text-anchor=\"middle\" fill=\"#31465c\">6</text><text x=\"27\" y=\"73\" font-size=\"13\" text-anchor=\"middle\" fill=\"#31465c\">7</text><text x=\"48\" y=\"73\" font-size=\"13\" text-anchor=\"middle\" fill=\"#31465c\">8</text><text x=\"69\" y=\"73\" font-size=\"13\" text-anchor=\"middle\" fill=\"#31465c\">9</text>","stroop":"<path d=\"M20 28h56v40H20Z\" rx=\"6\" fill=\"#e8d9b7\" stroke=\"#b18b52\" stroke-width=\"4\"/><path d=\"M30 48h36\" stroke=\"#e34e53\" stroke-width=\"8\" stroke-linecap=\"round\"/><circle cx=\"33\" cy=\"48\" r=\"4\" fill=\"#f3c34e\"/>","crossword":"<rect x=\"16\" y=\"14\" width=\"68\" height=\"68\" fill=\"#f0e4c8\" stroke=\"#a57b43\" stroke-width=\"4\"/><path d=\"M29 14v68M42 14v68M55 14v68M68 14v68M16 27h68M16 40h68M16 53h68M16 66h68\" stroke=\"#65707a\" stroke-width=\"2\"/><path d=\"M29 27h13v13H29ZM55 40h13v13H55ZM42 66h13v16H42Z\" fill=\"#33475a\"/>","chains":"<g fill=\"none\" stroke=\"#e5bd70\" stroke-width=\"8\"><ellipse cx=\"35\" cy=\"48\" rx=\"15\" ry=\"22\" transform=\"rotate(-35 35 48)\"/><ellipse cx=\"60\" cy=\"48\" rx=\"15\" ry=\"22\" transform=\"rotate(35 60 48)\"/></g>","reaction":"<path d=\"M48 12 59 37 85 48 59 59 48 84 37 59 11 48 37 37Z\" fill=\"#f5d36f\" stroke=\"#fff1bf\" stroke-width=\"3\"/><circle cx=\"48\" cy=\"48\" r=\"8\" fill=\"#ef7d55\"/>","coloring":"<path d=\"M48 13c-20 0-34 14-34 32 0 16 12 28 26 28h7c6 0 7-8 2-11-4-3-2-9 4-9h9c13 0 22-9 22-20 0-12-15-20-36-20Z\" fill=\"#f3d9aa\" stroke=\"#b48a4a\" stroke-width=\"4\"/><circle cx=\"31\" cy=\"38\" r=\"5\" fill=\"#e66f67\"/><circle cx=\"46\" cy=\"28\" r=\"5\" fill=\"#6fbf91\"/><circle cx=\"62\" cy=\"34\" r=\"5\" fill=\"#6eb5e0\"/>","memory":"<rect x=\"19\" y=\"16\" width=\"62\" height=\"64\" rx=\"8\" fill=\"#31506a\" stroke=\"#e4c27a\" stroke-width=\"4\"/><path d=\"M34 31h15v15H34ZM53 31h15v15H53ZM34 50h15v15H34ZM53 50h15v15H53Z\" fill=\"#f0d9a5\" stroke=\"#a47b40\" stroke-width=\"2\"/><path d=\"m41 35 3 6 5-6\" stroke=\"#8e563d\" stroke-width=\"2\" fill=\"none\"/>"};var body=art[aliases[key]||key]||'<circle cx="50" cy="48" r="28" fill="url(#gem)" stroke="#f5e2b7" stroke-width="4"/>';return '<svg class="um-game-art" viewBox="0 0 100 96" role="img" aria-label="Иконка игры" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="gold" x2="0" y2="1"><stop stop-color="#fff0b7"/><stop offset=".42" stop-color="#e4b65d"/><stop offset="1" stop-color="#8d5522"/></linearGradient><linearGradient id="ivory" x2="1" y2="1"><stop stop-color="#fff9e8"/><stop offset="1" stop-color="#d8c49b"/></linearGradient><linearGradient id="gem" x2="1" y2="1"><stop stop-color="#baf4ff"/><stop offset=".45" stop-color="#4db4d4"/><stop offset="1" stop-color="#27517d"/></linearGradient><filter id="shadow" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="3"/></filter></defs><ellipse cx="50" cy="83" rx="31" ry="6" fill="#050914" opacity=".35" filter="url(#shadow)"/><g stroke-linejoin="round" stroke-linecap="round">'+body+'</g></svg>';}
function gameCard(key,onFavoriteChange){var m=W.META[key],wrap=el("div","um-game-wrap"),play=el("button","um-game");play.type="button";play.innerHTML='<span class="gico" data-game-icon="'+esc(key)+'">'+gameIconSvg(key)+'</span><b>'+esc(m.n)+'</b><small>'+esc(m.d)+'</small>';play.setAttribute("aria-label","Открыть игру "+m.n);play.addEventListener("click",function(){launch(key);});wrap.appendChild(play);var active=favoriteGames().indexOf(key)>=0,fav=button(active?"★":"☆",function(){toggleFavorite(key);if(onFavoriteChange)onFavoriteChange();},"um-fav-toggle");fav.type="button";fav.setAttribute("aria-label",(active?"Убрать из избранного ":"Добавить в избранное ")+m.n);fav.setAttribute("aria-pressed",active?"true":"false");wrap.appendChild(fav);return wrap;}
function launch(key){function start(){try{P.startFree(key);rememberGame(key);if(W.UMAssets)W.UMAssets.playGameMusic(key);}catch(e){if(W.toast)W.toast("Не удалось открыть игру");try{S.games();}catch(e2){}}}function prepare(){if(W.UMAssets)W.UMAssets.preloadGame(key).then(start,start);else start();}try{if(W.Music)W.Music.start();if(W.askName)W.askName(prepare);else prepare();}catch(e){if(W.toast)W.toast("Не удалось открыть игру");try{S.games();}catch(e2){}}}
function launchLevel(level){function start(){try{P.startLevel(level);}catch(e){if(W.toast)W.toast("Не удалось продолжить тренировочный путь");try{S.menu();}catch(e2){}}}try{if(W.Music)W.Music.start();if(W.askName)W.askName(start);else start();}catch(e){if(W.toast)W.toast("Не удалось продолжить тренировочный путь");try{S.menu();}catch(e2){}}}
function home(){
if(oldMenu)oldMenu();
var r=frame("home"),save=W.Save&&W.Save.d||{},stat=W.Stat&&W.Stat.d||{},profile=W.UM13&&W.UM13.profile||{};
var welcome=card("um-welcome-scene");welcome.innerHTML='<div class="um-winter-sky" aria-hidden="true"><div class="um-winter-moon"></div><div class="um-winter-cabin">🏠</div><div class="um-winter-trees">🌲 🌲 🌲 🌲</div><div class="um-winter-sleigh">🦌 🦌 🛷 🎅 🎁</div><div class="um-winter-snow"></div></div><div class="um-welcome-sign">Умный Мозг <span>— Добро пожаловать!</span></div>';welcome.appendChild(button("Начать игру",function(){S.games();},"um-welcome-start"));r.appendChild(welcome);
var hero=card("um-home-hero"),homeAvatar=PORTAL_COSMETICS.avatars.filter(function(x){return x.id===cosmeticSelected("avatar");})[0]||PORTAL_COSMETICS.avatars[0],homeFrame=PORTAL_COSMETICS.frames.filter(function(x){return x.id===cosmeticSelected("frame");})[0]||PORTAL_COSMETICS.frames[0];
hero.innerHTML='<div class="um-profile-row"><div class="um-avatar" aria-hidden="true" style="border:3px solid transparent;background:linear-gradient(#121a30,#121a30) padding-box,'+homeFrame.css+' border-box">'+homeAvatar.i+'</div><div><div class="um-eyebrow">ТВОЯ ЛАБОРАТОРИЯ МЫШЛЕНИЯ</div><div class="um-h1">Привет, '+esc(save.name||"друг")+'!</div><div class="um-muted">'+esc(homeAvatar.n)+' · '+esc(homeFrame.n)+'</div></div></div><div class="um-muted">Тренируй внимание, память и логику. Выбирай игру и двигайся дальше.</div><div class="um-metrics"><div class="um-metric"><b>'+(save.level||1)+'</b><small>УРОВЕНЬ</small></div><div class="um-metric"><b>'+(stat.won||0)+'</b><small>ПОБЕДЫ</small></div><div class="um-metric"><b class="um-braincoin-balance">'+(profile.coins||0)+' '+(W.BraincoinEngine?W.BraincoinEngine.iconMarkup():"🪙")+'</b><small>МОНЕТЫ</small></div></div>';
r.appendChild(hero);
r.appendChild(heading("Семейный клуб"));
var familyHero=card("um-family-home");familyHero.innerHTML='<div class="um-family-hero-icon">♟🎲🃏</div><div><b>Собирайтесь за одним игровым столом</b><p>Настольные, карточные и командные игры для семьи — дома и на расстоянии.</p></div>';
familyHero.appendChild(button("Открыть семейный клуб →",function(){S.family();},"um-portal-btn primary"));r.appendChild(familyHero);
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
function family(){
if(oldMenu)oldMenu();
var r=frame("family");
var hero=card("um-family-hero");
hero.innerHTML='<div class="um-eyebrow">УМНЫЙ МОЗГ · СЕМЕЙНЫЙ КЛУБ</div><div class="um-h1">Один стол. Вся семья.</div><p class="um-muted">Выбирайте игру, собирайте игроков и проводите время вместе — даже когда вы далеко друг от друга.</p><div class="um-family-modes"><div><b>📴 Без интернета</b><span>Локальные партии на одном устройстве, передача хода и игра против компьютера там, где она поддерживается.</span></div><div><b>🌐 По сети</b><span>Онлайн-комнаты и приглашения — следующий этап разработки. Сейчас сетевые партии не активированы.</span></div></div>';
r.appendChild(hero);
r.appendChild(heading("Играть сейчас · локальные версии"));
var local=[["tictactoe","Крестики-нолики","2 игрока · быстрая партия","⭕"],["sea","Морской бой","2 игрока · скрытые поля","🚢"],["chess","Шахматы","2 игрока · стратегия","♟"],["checkers","Шашки","2 игрока · стратегия","⚫"],["backgammon","Нарды","2 игрока · кости и тактика","🎲"]];
var grid=el("div","um-family-grid");
local.forEach(function(g){var m=W.META[g[0]];if(!m)return;var item=el("article","um-family-game");item.innerHTML='<div class="um-family-game-icon">'+g[3]+'</div><div><b>'+esc(g[1])+'</b><small>'+esc(g[2])+'</small></div>';item.appendChild(button("Открыть игру",function(){launch(g[0]);},"um-portal-btn primary"));grid.appendChild(item);});
r.appendChild(grid);
r.appendChild(heading("Локальные семейные игры · играть сейчас"));
var ready=el("div","um-family-grid");
function readyGame(icon,name,meta,run){var item=el("article","um-family-game");item.innerHTML='<div class="um-family-game-icon">'+icon+'</div><div><b>'+esc(name)+'</b><small>'+esc(meta)+'</small></div>';item.appendChild(button("Играть",run,"um-portal-btn primary"));ready.appendChild(item);}
readyGame("🎯","Четыре в ряд","2 игрока · локально · без интернета",function(){if(W.FamilyGames&&W.FamilyGames.startConnectFour)W.FamilyGames.startConnectFour();else if(W.toast)W.toast("Локальная игра пока не загружена");});
readyGame("⚫","Реверси","2 игрока · захват поля · локально",function(){if(W.FamilyBoardGames&&W.FamilyBoardGames.startReversi)W.FamilyBoardGames.startReversi();else if(W.toast)W.toast("Реверси пока не загружено");});
readyGame("✖","Гомоку","2 игрока · пять в ряд · локально",function(){if(W.FamilyBoardGames&&W.FamilyBoardGames.startGomoku)W.FamilyBoardGames.startGomoku();else if(W.toast)W.toast("Гомоку пока не загружено");});
readyGame("▦","Точки и квадраты","2 игрока · стратегия · локально",function(){if(W.FamilyDotsBoxes&&W.FamilyDotsBoxes.start)W.FamilyDotsBoxes.start();else if(W.toast)W.toast("Игра пока не загружена");});
readyGame("🐍","Змеи и лестницы","2–4 игрока · локально · бросок кубика",function(){if(W.FamilyBoardGames&&W.FamilyBoardGames.startSnakesLadders)W.FamilyBoardGames.startSnakesLadders();else if(W.toast)W.toast("Игра пока не загружена");});
readyGame("🎲","Лудо","2–4 игрока · локально · выбор правил",function(){if(W.FamilyBoardGames&&W.FamilyBoardGames.startLudo)W.FamilyBoardGames.startLudo();else if(W.toast)W.toast("Лудо пока не загружено");});
readyGame("🁫","Домино","2–4 игрока · режимы добора и блока",function(){if(W.FamilyBoardGames&&W.FamilyBoardGames.startDomino)W.FamilyBoardGames.startDomino();else if(W.toast)W.toast("Домино пока не загружено");});
r.appendChild(ready);
var planned=[["🧠","Мемори","2–6 игроков · найди пары"],["🃏","Восьмёрки","2–6 игроков · карточная игра"],["🐟","Рыбалка","2–6 игроков · собери наборы"],["👑","Старая дева","3+ игроков · карточная игра"],["♥","Червы","4 игрока · взятки"],["🔢","Рамми","2–4 игрока · наборы и серии"],["🪵","Манкала","2 игрока · тактика"],["🎭","Шарады","2+ игроков · пантомима"],["💬","Ассоциации","2+ игроков · командная игра"],["❓","Кто я?","2+ игроков · угадай персонажа"],["🧩","Кооперативные загадки","2+ игроков · общая цель"]
];
r.appendChild(heading("Скоро в клубе · в разработке"));
var pg=el("div","um-family-grid planned");
planned.forEach(function(g){var item=el("article","um-family-game planned");item.innerHTML='<div class="um-family-game-icon">'+g[0]+'</div><div><b>'+esc(g[1])+'</b><small>'+esc(g[2])+'</small><em>В разработке</em></div>';pg.appendChild(item);});
r.appendChild(pg);
var note=card("um-family-note");note.innerHTML='<b>Как будет работать игра на расстоянии</b><p>Комнаты по коду или ссылке, приглашения, восстановление партии после обрыва связи и проверка каждого хода сервером. Пока серверная версия не подключена, мы честно показываем только локальные запуски.</p>';r.appendChild(note);
}
function games(skipLegacy){
if(skipLegacy!==true&&oldGames&&P.state)oldGames();
if(!P.state){try{P.lock=false;P._won=false;D.body.classList.remove("fs","um-game-immersive");D.body.setAttribute("data-game","menu");var hud=D.getElementById("hud"),dock=D.getElementById("dock");if(hud)hud.classList.remove("on");if(dock)dock.classList.remove("on");D.querySelectorAll(".ov.on").forEach(function(o){o.classList.remove("on");});if(W.FX&&W.FX.clear)W.FX.clear();if(!D.getElementById("umWinterMenuFx")&&W.UMRealismEngine&&W.UMRealismEngine.mountWinterMenu)W.UMRealismEngine.mountWinterMenu();}catch(e){}}
var catalogKeys=W.ORDER.slice();Object.keys(W.META).forEach(function(k){if(catalogKeys.indexOf(k)<0)catalogKeys.push(k);});
var r=frame("games"),box=card();
var signs=el("div","um-wood-signs");signs.appendChild(button("🎮 Игры",function(){S.games(true);},"um-wood-sign active"));signs.appendChild(button("🏆 Рекорды",function(){if(S.stats)S.stats();},"um-wood-sign"));signs.appendChild(button("⚙️ Настройки",function(){S.more();},"um-wood-sign"));signs.appendChild(button("🛍️ Магазин",function(){S.shop();},"um-wood-sign"));box.appendChild(signs);
box.appendChild(el("div","chips",'<span class="chip acc">Каталог игр</span><span class="chip">'+catalogKeys.length+' игр</span>'));
var inp=el("input","um-search");inp.type="search";inp.placeholder="Найти игру…";inp.value=query;inp.setAttribute("aria-label","Поиск игр");inp.addEventListener("input",function(){query=inp.value;drawList();});
box.appendChild(inp);var filt=el("div","um-filter");filt.setAttribute("role","group");filt.setAttribute("aria-label","Фильтр игр по категориям");box.appendChild(filt);var resultStatus=el("div","um-muted");resultStatus.setAttribute("role","status");resultStatus.setAttribute("aria-live","polite");resultStatus.style.margin="2px 3px 9px";box.appendChild(resultStatus);var list=el("div","um-game-grid");box.appendChild(list);r.appendChild(box);
function drawList(){filt.innerHTML="";categories.forEach(function(c){var b=button(c,function(){filter=c;drawList();},""+(filter===c?"on":""));b.className=filter===c?"on":"";b.setAttribute("aria-pressed",filter===c?"true":"false");filt.appendChild(b);});list.innerHTML="";var shown=0;
var term=query.trim().toLowerCase();catalogKeys.forEach(function(k){var m=W.META[k];if(!m)return;var hay=(m.n+" "+m.d+" "+k+" "+(groups[k]||"")).toLowerCase();if(term&&hay.indexOf(term)<0)return;if(filter!=="Все"&&groups[k]!==filter)return;
list.appendChild(gameCard(k,drawList));shown++;});
resultStatus.textContent="Показано игр: "+shown+" из "+catalogKeys.length;
if(!list.children.length){var empty=el("div","um-empty","Ничего не найдено. Попробуй другое название или категорию.");empty.setAttribute("role","status");empty.setAttribute("aria-live","polite");list.appendChild(empty);}
}
drawList();
}
W.UMPortalShell.openCatalog=function(){
try{P.state=null;P.stateType=null;P.lock=false;P._won=false;}catch(e){}
try{D.body.classList.remove("fs","um-game-immersive");D.body.classList.add("um-portal-on");D.body.setAttribute("data-game","menu");}catch(e){}
try{var stage=D.getElementById("stage");if(stage){stage.setAttribute("data-lock","0");stage.innerHTML="";stage.scrollTop=0;}}catch(e){}
try{var hud=D.getElementById("hud"),dock=D.getElementById("dock");if(hud)hud.classList.remove("on");if(dock)dock.classList.remove("on");D.querySelectorAll(".ov.on").forEach(function(o){o.classList.remove("on");});}catch(e){}
try{if(D.fullscreenElement&&D.exitFullscreen)D.exitFullscreen().catch(function(){});}catch(e){}
try{if(W.FX&&W.FX.clear)W.FX.clear();if(W.Music&&W.Music.forKey)W.Music.forKey("menu");}catch(e){}
W.UMPortalShell.resetCatalog();games(true);
};
function shop(){
var r=frame("shop"),c=card(),tab="Темы";
var cats=["Темы","Шахматные доски","Фигуры","Аватары","Рамки","Победы"];
c.innerHTML='<div class="chips"><span class="chip acc">✦ Магазин</span><span class="chip gold um-braincoin-balance" id="umShopWallet">'+(W.BraincoinEngine?W.BraincoinEngine.iconMarkup():"🪙")+' '+((W.UMX&&W.UMX.wallet)?W.UMX.wallet():0)+'</span></div><div class="um-h1">Твоя коллекция</div><div class="um-muted">Покупай оформление за игровые монеты. Купленные предметы остаются в локальной коллекции, экипировка не списывает монеты.</div>';
var tabs=el("div","um-filter"),items=el("div","um-game-grid");tabs.setAttribute("role","group");tabs.setAttribute("aria-label","Категории магазина");
c.appendChild(tabs);c.appendChild(items);r.appendChild(c);
function draw(){
var wallet=c.querySelector("#umShopWallet");if(wallet)wallet.innerHTML=(W.BraincoinEngine?W.BraincoinEngine.iconMarkup():"🪙")+" "+((W.UMX&&W.UMX.wallet)?W.UMX.wallet():0);
tabs.innerHTML="";cats.forEach(function(name){var b=button(name,function(){tab=name;draw();},"");b.className=tab===name?"on":"";b.setAttribute("aria-pressed",tab===name?"true":"false");tabs.appendChild(b);});
items.innerHTML="";
var data=[],kind="";
if(tab==="Темы"&&W.THM){data=W.THM.list.map(function(t){return{id:t.id,n:t.n,i:t.i,c:t.c,owned:W.THM.unlocked(t.id),selected:!!(W.UM13&&W.UM13.profile&&W.UM13.profile.theme===t.id),desc:"Тема интерфейса"};});kind="theme";}
else if(tab==="Шахматные доски"&&W.UMX){data=W.UMX.BOARDS.map(function(t){return{id:t.id,n:t.n,i:"♟️",c:t.c,owned:W.UMX.owns("board",t.id),selected:W.UMX.board().id===t.id,desc:"Оформление шахматной доски"};});kind="board";}
else if(tab==="Фигуры"&&W.UMX){data=W.UMX.SETS.map(function(t){return{id:t.id,n:t.n,i:"♞",c:t.c,owned:(t.id==="staunton"||W.UMX.owns("piece",t.id)),selected:W.UMX.pieceSet().id===t.id,desc:"Комплект шахматных фигур"};});kind="piece";}
else if(tab==="Аватары"){data=PORTAL_COSMETICS.avatars.map(function(t){return{id:t.id,n:t.n,i:t.i,c:t.c,r:t.r,owned:cosmeticOwned("avatar",t.id),selected:cosmeticSelected("avatar")===t.id,desc:"Аватар профиля"};});kind="avatar";}
else if(tab==="Рамки"){data=PORTAL_COSMETICS.frames.map(function(t){return{id:t.id,n:t.n,i:t.i,c:t.c,r:t.r,owned:cosmeticOwned("frame",t.id),selected:cosmeticSelected("frame")===t.id,desc:"Рамка профиля"};});kind="frame";}
else if(tab==="Победы"){data=PORTAL_COSMETICS.victories.map(function(t){return{id:t.id,n:t.n,i:t.i,c:t.c,r:t.r,owned:cosmeticOwned("victory",t.id),selected:cosmeticSelected("victory")===t.id,desc:"Эффект экрана победы"};});kind="victory";}
else{return;}
data.forEach(function(it){
var b=el("button","um-game");b.type="button";
var selectedStatus=kind==="theme"?"Применена":"Экипирована",itemStatus=it.selected?selectedStatus:it.owned?"Открыто":it.c+" игровых монет";
b.setAttribute("aria-label",it.n+". "+it.desc+". "+itemStatus+(it.r?". Редкость: "+it.r:""));b.setAttribute("aria-pressed",it.selected?"true":"false");
b.innerHTML='<span class="gico">'+it.i+'</span><b>'+esc(it.n)+'</b><small>'+esc(it.desc)+' · '+(it.selected?selectedStatus:it.owned?"Открыто":it.c+' '+(W.BraincoinEngine?W.BraincoinEngine.iconMarkup():"🪙"))+(it.r?" · "+it.r:"")+'</small>';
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
var av=PORTAL_COSMETICS.avatars.filter(function(x){return x.id===cosmeticSelected("avatar");})[0]||PORTAL_COSMETICS.avatars[0],fr=PORTAL_COSMETICS.frames.filter(function(x){return x.id===cosmeticSelected("frame");})[0]||PORTAL_COSMETICS.frames[0],ve=cosmeticList("victory").filter(function(x){return x.id===cosmeticSelected("victory");})[0];
c.innerHTML='<div class="um-profile-row"><div class="um-avatar" style="border:3px solid transparent;background:linear-gradient(#121a30,#121a30) padding-box,'+fr.css+' border-box">'+av.i+'</div><div><div class="um-eyebrow">ЛОКАЛЬНЫЙ ПРОФИЛЬ</div><div class="um-h1">'+esc(save.name||"Игрок")+'</div><div class="um-muted">'+esc(av.n)+' · '+esc(fr.n)+' · '+esc(ve.n)+' · хранится на устройстве</div></div></div><div class="um-metrics"><div class="um-metric"><b>'+(p.xp||0)+'</b><small>ОПЫТ</small></div><div class="um-metric"><b>'+(p.coins||0)+'</b><small>МОНЕТЫ</small></div><div class="um-metric"><b>'+(W.Achiev?W.Achiev.unlockedCount():0)+'</b><small>НАГРАДЫ</small></div></div>';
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
c.appendChild(a);r.appendChild(c);var legacy=card();legacy.appendChild(button("Вернуться к старому меню",function(){hideNav();oldMenu();},"um-portal-btn"));r.appendChild(legacy);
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
S.menu=function(){if(returnToMore&&active==="more"){returnToMore=false;more();return;}returnToMore=false;home();};S.home=home;S.family=family;S.games=games;S.shop=shop;S.profile=profile;S.more=more;
var startFree=P.startFree,startLevel=P.startLevel;
if(!P.__umPortalWrapped){P.startFree=function(){hideNav();var result=startFree.apply(this,arguments);if(P.state)D.body.classList.add("um-game-immersive");return result;};P.startLevel=function(){hideNav();var result=startLevel.apply(this,arguments);if(P.state)D.body.classList.add("um-game-immersive");return result;};P.__umPortalWrapped=true;}
if(D.readyState==="loading")D.addEventListener("DOMContentLoaded",function(){if(!P.state)home();},{once:true});else if(!P.state)home();
})();