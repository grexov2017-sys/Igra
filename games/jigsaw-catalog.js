(function(root){
"use strict";
if(!root||root.UMJigsawCatalog)return;
var API="https://api.openverse.org/v1/images/",TARGET=100,PAGE_SIZE=20,MAX_VARIANTS=3,REQUEST_INTERVAL_MS=3100;
var THEMES=[
{id:"nature",name:"Природа",query:"landscape nature mountains forest lake waterfall",variants:["mountain landscape forest lake waterfall","national park scenic nature landscape","sunrise sunset countryside valley"],icon:"🌄"},
{id:"animals",name:"Животные",query:"wildlife animals mammals birds",variants:["wildlife animals mammals birds photography","wild animals safari fox deer bear","birds mammals reptiles wildlife nature"],icon:"🦊"},
{id:"sea",name:"Море и океан",query:"ocean sea underwater coral reef",variants:["ocean sea coast waves island","underwater coral reef tropical fish","marine life sea turtle dolphin whale"],icon:"🌊"},
{id:"space",name:"Космос",query:"space astronomy nebula planets galaxy",variants:["deep space nebula galaxy stars","planets solar system astronomy","moon earth night sky astrophotography"],icon:"🪐"},
{id:"cities",name:"Города",query:"city skyline architecture streets",variants:["city skyline urban night photography","historic city street square panorama","modern city buildings aerial view"],icon:"🏙️"},
{id:"architecture",name:"Архитектура",query:"architecture castles historic buildings",variants:["historic architecture castle palace","modern architecture building facade","cathedral bridge monument architecture"],icon:"🏛️"},
{id:"travel",name:"Путешествия",query:"travel landmarks scenic places",variants:["travel landmark famous destination","scenic road mountain travel panorama","island village coast travel photography"],icon:"🧭"},
{id:"art",name:"Искусство",query:"fine art painting still life",variants:["classical painting landscape still life","museum public domain fine art painting","artwork illustration still life flowers"],icon:"🎨"},
{id:"transport",name:"Транспорт",query:"classic cars trains aircraft ships",variants:["classic vintage cars automobile","historic trains railway locomotive","aircraft airplane ship transport"],icon:"🚂"},
{id:"plants",name:"Растения и цветы",query:"botanical flowers plants gardens",variants:["botanical flowers garden macro photography","wildflowers plants leaves botanical","orchid rose tulip sunflower flower"],icon:"🌺"}
];
var cache=Object.create(null),inflight=Object.create(null),collected=Object.create(null),globallyClaimed=Object.create(null),collecting=Object.create(null),requestTail=Promise.resolve(),lastRequestAt=0;
var STORAGE_KEY="um.jigsaw.catalog.v3",STORAGE_TTL=30*24*60*60*1000;
function persistCollections(){/* Generated SVG art is deterministic and rebuilt locally; do not copy 1,000 data-URI images into localStorage. */}
function restoreCollections(){
 try{
  if(!root.localStorage)return;var raw=root.localStorage.getItem(STORAGE_KEY);if(!raw)return;
  var saved=JSON.parse(raw);if(!saved||saved.version!==3||!saved.themes||Date.now()-Number(saved.savedAt||0)>STORAGE_TTL){root.localStorage.removeItem(STORAGE_KEY);return;}
  Object.keys(saved.themes).forEach(function(id){
   if(!THEMES.some(function(t){return t.id===id;}))return;var entry=saved.themes[id];if(!entry||!Array.isArray(entry.items)||entry.items.length>TARGET)return;
   var seen=Object.create(null),valid=entry.items.filter(function(item){return item&&typeof item.id==="string"&&item.theme===id&&safeImage(item.imageUrl)&&safeHttps(item.sourceUrl)&&safeHttps(item.licenseUrl)&&["CC0","PDM","BY","BY-SA","MIT"].indexOf(String(item.license).toUpperCase())>=0&&String(item.licenseVersion||"")===licenseVersionFromUrl(String(item.license).toUpperCase(),item.licenseUrl)&&Number(item.width)>=1200&&Number(item.height)>=800;});
   valid=valid.filter(function(item){if(seen[item.id]||globallyClaimed[item.id])return false;seen[item.id]=true;globallyClaimed[item.id]=id;return true;});
   valid.forEach(function(item){item.imageUrl=storageImage(item.imageUrl);item.thumbnailUrl=storageImage(item.thumbnailUrl)||item.imageUrl;});
   valid=valid.filter(function(item){return !!item.imageUrl;});
   if(valid.length)collected[id]={theme:id,name:String(entry.name||theme(id).name),target:TARGET,items:valid,uniqueCount:valid.length,complete:valid.length>=TARGET,queries:Array.isArray(entry.queries)?entry.queries:[],shortfall:Math.max(0,TARGET-valid.length)};
  });
 }catch(e){try{root.localStorage.removeItem(STORAGE_KEY);}catch(ignore){}}
}
restoreCollections();
function theme(id){return THEMES.find(function(x){return x.id===id;})||THEMES[0];}
function safeHttps(value){try{var u=new URL(value);return u.protocol==="https:"?u.href:null;}catch(e){return null;}}
var STORAGE_PUBLIC_BASE="https://imlhbhmnmitryhonbqhl.supabase.co/storage/v1/object/public/game-assets/";
function safeImage(value){
 if(typeof value!=="string")return null;
 if(value.indexOf("data:image/svg+xml;charset=utf-8,")===0&&value.length<50000)return value;
 if(/^assets\/generated-art\/puzzles\/[a-z0-9_-]+\/[0-9]{3}\.svg$/.test(value))return value;
 if(new RegExp("^assets/puzzles/[a-z0-9_-]+/[a-f0-9]{16}\\.webp$").test(value))return value;
 if(value.indexOf(STORAGE_PUBLIC_BASE)!==0)return null;
 var key=value.slice(STORAGE_PUBLIC_BASE.length);
 return new RegExp("^puzzles/[a-z0-9_-]+/[a-f0-9]{16}\\.webp$").test(key)?value:null;
}
function storageImage(value){
 var valid=safeImage(value);if(!valid)return null;
 if(valid.indexOf("data:image/svg+xml;charset=utf-8,")===0)return valid;
 if(valid.indexOf("assets/generated-art/")===0)return valid;
 return valid.indexOf(STORAGE_PUBLIC_BASE)===0?valid:STORAGE_PUBLIC_BASE+valid.slice("assets/".length);
}
function licenseVersionFromUrl(license,url){
 var value=String(url||"").toLowerCase(),pattern=null;
 if(license==="CC0")pattern=/creativecommons\.org\/publicdomain\/zero\/(\d+(?:\.\d+)?)/;
 else if(license==="PDM")pattern=/creativecommons\.org\/publicdomain\/mark\/(\d+(?:\.\d+)?)/;
 else if(license==="BY-SA")pattern=/creativecommons\.org\/licenses\/by-sa\/(\d+(?:\.\d+)?)/;
 else if(license==="BY")pattern=/creativecommons\.org\/licenses\/by\/(\d+(?:\.\d+)?)/;
 var match=pattern&&value.match(pattern);return match?match[1]:"";
}
function normalize(x,t){
 if(!x||!x.id||!x.license||!x.license_url)return null;
 var imageUrl=safeImage(x.url),sourceUrl=safeHttps(x.foreign_landing_url),licenseUrl=safeHttps(x.license_url);
 if(!imageUrl||!sourceUrl||!licenseUrl)return null;
 var license=String(x.license).toLowerCase();if(["cc0","pdm","by","by-sa"].indexOf(license)<0)return null;
 var licenseCode=license.toUpperCase(),licenseVersion=String(x.license_version||"").trim()||licenseVersionFromUrl(licenseCode,licenseUrl);
 if(!licenseVersion||licenseVersion!==licenseVersionFromUrl(licenseCode,licenseUrl))return null;
 var width=Number(x.width)||0,height=Number(x.height)||0;if(width<1200||height<800)return null;
 return{id:String(x.id),theme:t.id,title:String(x.title||"Без названия").slice(0,180),creator:String(x.creator||"Автор не указан").slice(0,120),creatorUrl:safeHttps(x.creator_url)||"",imageUrl:imageUrl,thumbnailUrl:safeImage(x.thumbnail)||imageUrl,sourceUrl:sourceUrl,license:licenseCode,licenseVersion:licenseVersion,licenseUrl:licenseUrl,width:width,height:height,provider:String(x.provider||x.source||"Openverse"),attribution:String(x.attribution||"")};
}
function puzzleAssetPath(themeId,id){var value=String(id||""),a=2166136261,b=2246822519;for(var i=0;i<value.length;i++){var code=value.charCodeAt(i);a=Math.imul(a^code,16777619);b=Math.imul(b^code,3266489917);}function hex(n){return("00000000"+(n>>>0).toString(16)).slice(-8);}return"assets/puzzles/"+themeId+"/"+hex(a)+hex(b)+".webp";}
function generatedPuzzleSvg(themeId,index){
 var seed=2166136261,raw=themeId+":"+index;for(var q=0;q<raw.length;q++)seed=Math.imul(seed^raw.charCodeAt(q),16777619);
 function rnd(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296;}
 var hue=Math.floor(rnd()*360),h2=(hue+70+Math.floor(rnd()*90))%360;
 var a="hsl("+hue+",78%,58%)",b="hsl("+h2+",78%,54%)",deep="hsl("+((hue+195)%360)+",68%,28%)";
 var sx=120+Math.floor(rnd()*960),sy=90+Math.floor(rnd()*210),sr=45+Math.floor(rnd()*80),scene="",stars="";
 for(var z=0;z<30;z++){var xx=Math.floor(rnd()*1200),yy=Math.floor(rnd()*360);stars+='<circle cx="'+xx+'" cy="'+yy+'" r="'+(1+rnd()*2.5).toFixed(1)+'" fill="#fff" opacity="'+(.25+rnd()*.65).toFixed(2)+'"/>';}
 if(themeId==="nature"||themeId==="travel"){
  scene='<circle cx="'+sx+'" cy="'+sy+'" r="'+sr+'" fill="#fff0b0"/><path d="M0 520 L'+(150+rnd()*150)+' 240 L'+(430+rnd()*120)+' 520 L'+(690+rnd()*120)+' 190 L1200 520 V800 H0Z" fill="'+deep+'"/><path d="M0 590 Q260 480 520 590 T1040 580 T1200 590 V800 H0Z" fill="'+b+'"/><path d="M0 680 Q300 620 600 680 T1200 675 V800 H0Z" fill="#087e9d"/>';
  for(z=0;z<12;z++){xx=Math.floor(rnd()*1200);scene+='<path d="M'+xx+' 800 l-22 -100 l44 0Z" fill="#0c513d"/><circle cx="'+xx+'" cy="'+(590+rnd()*150)+'" r="'+(18+rnd()*22)+'" fill="#16885d"/>';}
 }else if(themeId==="animals"){
  var ax=340+Math.floor(rnd()*500),ay=440+Math.floor(rnd()*100),br=110+Math.floor(rnd()*80);
  scene='<circle cx="'+sx+'" cy="'+sy+'" r="'+sr+'" fill="#ffe4a0"/><path d="M0 520 Q300 380 600 520 T1200 510 V800 H0Z" fill="'+deep+'"/><ellipse cx="'+ax+'" cy="'+ay+'" rx="'+br+'" ry="'+(br*.58)+'" fill="'+a+'"/><circle cx="'+(ax+br*.78)+'" cy="'+(ay-br*.28)+'" r="'+(br*.34)+'" fill="'+a+'"/><path d="M'+(ax+br*.6)+' '+(ay-br*.5)+' l-28 -72 l65 45 M'+(ax+br*.9)+' '+(ay-br*.5)+' l42 -68 l10 82" fill="'+a+'" stroke="'+deep+'" stroke-width="12"/><circle cx="'+(ax+br*.95)+'" cy="'+(ay-br*.35)+'" r="8" fill="#14233c"/><path d="M'+(ax-br*.5)+' '+(ay+br*.35)+' l-20 150 M'+(ax+br*.45)+' '+(ay+br*.35)+' l30 150" stroke="'+deep+'" stroke-width="28" stroke-linecap="round"/>';
 }else if(themeId==="sea"){
  scene='<circle cx="'+sx+'" cy="'+sy+'" r="'+sr+'" fill="#fff0b8"/><path d="M0 420 Q160 360 320 420 T640 420 T960 420 T1200 420 V800 H0Z" fill="#0e7490"/><path d="M0 550 Q160 480 320 550 T640 550 T960 550 T1200 550 V800 H0Z" fill="#075985"/><path d="M'+(350+rnd()*180)+' 450 L'+(350+rnd()*180)+' 170 L'+(620+rnd()*140)+' 450Z" fill="#fff4d8"/><path d="M0 720 Q180 660 360 720 T720 720 T1200 720" stroke="#9deaff" stroke-width="10" fill="none"/>';
 }else if(themeId==="space"){
  scene='<circle cx="'+sx+'" cy="'+sy+'" r="'+(sr+24)+'" fill="'+b+'" opacity=".2"/><circle cx="'+sx+'" cy="'+sy+'" r="'+sr+'" fill="url(#p)"/><circle cx="'+sx+'" cy="'+sy+'" r="'+(sr+20)+'" fill="none" stroke="#ffe8b0" stroke-width="13" transform="rotate(-18 '+sx+' '+sy+')"/><circle cx="'+(250+rnd()*700)+'" cy="'+(420+rnd()*230)+'" r="'+(35+rnd()*65)+'" fill="'+a+'"/><path d="M0 670 Q300 440 600 670 T1200 650 V800 H0Z" fill="#30216b" opacity=".7"/>';
 }else if(themeId==="cities"||themeId==="architecture"){
  scene='<circle cx="'+sx+'" cy="'+sy+'" r="'+(sr*.8)+'" fill="#ffd58b"/><path d="M0 560 H1200 V800 H0Z" fill="'+deep+'"';
  var x=0;while(x<1200){var w=55+Math.floor(rnd()*95),hh=145+Math.floor(rnd()*350),y=560-hh;scene+='/><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+hh+'" fill="'+(rnd()>.5?a:b)+'" stroke="#162b55" stroke-width="5"/>';for(var wy=y+24;wy<540;wy+=42)for(var wx=x+12;wx<x+w-9;wx+=27)scene+='<rect x="'+wx+'" y="'+wy+'" width="12" height="18" rx="3" fill="#ffe9a8"/>';if(themeId==="architecture"&&rnd()>.4)scene+='<path d="M'+x+' '+y+' Q'+(x+w/2)+' '+(y-90)+' '+(x+w)+' '+y+'Z" fill="#f3c76c"/>';x+=w+5;}
 }else if(themeId==="transport"){
  var cx=250+Math.floor(rnd()*350),cy=480+Math.floor(rnd()*60);
  scene='<circle cx="'+sx+'" cy="'+sy+'" r="'+(sr*.8)+'" fill="#ffe8a8"/><path d="M0 560 Q300 490 600 560 T1200 550 V800 H0Z" fill="#1d365b"/><path d="M'+cx+' '+cy+' l90 -125 h260 l110 125 v95 H'+cx+'Z" fill="'+a+'" stroke="#0c2343" stroke-width="12"/><path d="M'+(cx+110)+' '+(cy-20)+' l55 -80 h145 l75 80Z" fill="#b9e8ff"/><circle cx="'+(cx+110)+'" cy="'+(cy+95)+'" r="55" fill="#101a30" stroke="#b8d5e8" stroke-width="15"/><circle cx="'+(cx+390)+'" cy="'+(cy+95)+'" r="55" fill="#101a30" stroke="#b8d5e8" stroke-width="15"/>';
 }else if(themeId==="art"){
  scene='<rect x="110" y="80" width="980" height="640" rx="36" fill="#f4d9a6" opacity=".18" stroke="#ffe7bc" stroke-width="16"/><circle cx="'+sx+'" cy="'+(sy+120)+'" r="'+(sr*1.1)+'" fill="'+a+'"/><path d="M0 580 Q300 470 600 580 T1200 570 V800 H0Z" fill="'+deep+'"/><path d="M250 650 Q250 410 380 370 Q520 390 500 650Z" fill="'+b+'"/><path d="M350 390 Q350 270 420 230 Q490 275 470 390Z" fill="#f6c56f"/><path d="M750 650 L820 320 900 650Z" fill="'+a+'"/>';
 }else{
  scene='<circle cx="'+sx+'" cy="'+sy+'" r="'+(sr*.8)+'" fill="#ffe9ad"/><path d="M0 610 Q250 530 500 610 T1000 600 T1200 610 V800 H0Z" fill="'+deep+'"/>';
  for(z=0;z<9;z++){xx=70+z*135+Math.floor(rnd()*40);yy=450+Math.floor(rnd()*160);scene+='<path d="M'+xx+' 800 Q'+(xx-25)+' '+(yy+80)+' '+xx+' '+yy+' Q'+(xx+30)+' '+(yy+80)+' '+xx+' 800Z" fill="'+a+'"/><circle cx="'+xx+'" cy="'+yy+'" r="'+(20+rnd()*25)+'" fill="'+b+'"/><circle cx="'+(xx-22)+'" cy="'+(yy+10)+'" r="17" fill="'+a+'"/><circle cx="'+(xx+22)+'" cy="'+(yy+10)+'" r="17" fill="'+a+'"/>';}
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="'+deep+'"/><stop offset="1" stop-color="'+a+'"/></linearGradient><radialGradient id="p"><stop stop-color="#fff5c4"/><stop offset=".6" stop-color="'+a+'"/><stop offset="1" stop-color="'+deep+'"/></radialGradient><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 .05 0"/></filter></defs><rect width="1200" height="800" fill="url(#sky)"/>'+stars+scene+'<rect width="1200" height="800" filter="url(#grain)" opacity=".14"/><path d="M18 18 H1182 V782 H18Z" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="3"/></svg>';
}
function generatedPuzzleData(themeId,index){return "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(generatedPuzzleSvg(themeId,index));}
function generatedPuzzlePath(themeId,index){return "assets/generated-art/puzzles/"+themeId+"/"+String(index+1).padStart(3,"0")+".svg";}

function normalizeCommons(x,t,index){
 if(!x||!x.id||x.theme!==t.id)return null;
 var standalone=!!(root.document&&root.document.querySelector&&root.document.querySelector('meta[name="um-standalone-build"]'));var imageUrl=standalone?generatedPuzzleData(t.id,index):generatedPuzzlePath(t.id,index),licenseUrl="https://opensource.org/license/mit",sourceUrl="https://github.com/grexov2017-sys/Igra/tree/redesign/portal-foundation/games/generated-art/puzzles";
 return{id:String(x.id),theme:t.id,title:t.name+" · Иллюстрация "+String(index+1).padStart(3,"0"),creator:"Команда проекта «Умный мозг»",creatorUrl:"",imageUrl:imageUrl,thumbnailUrl:imageUrl,originalImageUrl:safeHttps(x.originalImageUrl)||"",sourceCreator:String(x.creator||""),sourceCreatorUrl:safeHttps(x.creatorUrl)||"",sourceAttribution:String(x.attribution||""),sourceLicense:String(x.license||""),sourceLicenseVersion:String(x.licenseVersion||""),sourceLicenseUrl:safeHttps(x.licenseUrl)||"",originalSourceUrl:safeHttps(x.sourceUrl)||"",serverImagePath:generatedPuzzlePath(t.id,index),sourceUrl:sourceUrl,license:"MIT",licenseVersion:"1.0",licenseUrl:licenseUrl,width:1200,height:800,provider:"Умный мозг · процедурная векторная иллюстрация",attribution:"Оригинальная процедурная иллюстрация проекта"};
}
function seedCommonsCollections(){
 var seed=root.UMJigsawCommonsSeed;
 if(!seed||!seed.themes)return;
 THEMES.forEach(function(t){
  var previous=collected[t.id],items=previous&&Array.isArray(previous.items)?previous.items.slice():[],seen=Object.create(null);
  items.forEach(function(item){if(item&&item.id){seen[item.id]=true;globallyClaimed[item.id]=t.id;}});
  (Array.isArray(seed.themes[t.id])?seed.themes[t.id]:[]).forEach(function(raw,index){
   if(items.length>=TARGET)return;
   var item=normalizeCommons(raw,t,index);
   if(!item||seen[item.id]||globallyClaimed[item.id])return;
   seen[item.id]=true;globallyClaimed[item.id]=t.id;items.push(item);
  });
  if(items.length)collected[t.id]={theme:t.id,name:t.name,target:TARGET,items:items,uniqueCount:items.length,complete:items.length>=TARGET,queries:previous&&Array.isArray(previous.queries)?previous.queries:[],shortfall:Math.max(0,TARGET-items.length)};
 });
 persistCollections();
}
seedCommonsCollections();
function waitMs(ms){return new Promise(function(resolve){var timer=root.setTimeout||function(fn){fn();};timer(resolve,ms);});}
function retryDelay(response,attempt){
 var header=response&&response.headers&&response.headers.get?response.headers.get("Retry-After"):null;
 var seconds=Number(header);
 if(Number.isFinite(seconds)&&seconds>0)return Math.min(300000,seconds*1000);
 var date=Date.parse(header||"");
 if(Number.isFinite(date))return Math.min(300000,Math.max(1000,date-Date.now()));
 return Math.min(120000,15000*Math.pow(2,attempt));
}
function fetchWithRetry(url,attempt){
 return root.fetch(url,{headers:{Accept:"application/json"}}).then(function(response){
  if(response.status!==429||attempt>=2)return response;
  return waitMs(retryDelay(response,attempt)).then(function(){lastRequestAt=Date.now();return fetchWithRetry(url,attempt+1);});
 });
}
function scheduledFetch(url){
 var job=requestTail.then(function(){
  var wait=Math.max(0,REQUEST_INTERVAL_MS-(Date.now()-lastRequestAt));
  return wait?waitMs(wait):null;
 }).then(function(){lastRequestAt=Date.now();return fetchWithRetry(url,0);});
 requestTail=job.then(function(){},function(){});
 return job;
}
function search(themeId,page,variant){
 var t=theme(themeId),previous=collected[t.id];
 if(previous&&previous.complete)return Promise.resolve({theme:t.id,query:"server-seed",variant:0,page:1,pageCount:1,resultCount:previous.uniqueCount,items:previous.items.slice(),requested:previous.uniqueCount,target:TARGET});
 return Promise.reject(new Error("Серверный каталог пазлов не загружен полностью. Внешний поиск отключён."));
}
function collectTheme(themeId){
 var t=theme(themeId),previous=collected[t.id];
 if(previous&&previous.complete)return Promise.resolve(previous);
 return Promise.reject(new Error("Серверный каталог «"+t.name+"» не готов: требуется 100 проверенных изображений."));
}
function collectAll(onProgress){
 var results=[],chain=Promise.resolve();
 THEMES.forEach(function(t,index){chain=chain.then(function(){return collectTheme(t.id).then(function(result){results.push(result);if(typeof onProgress==="function")onProgress({index:index+1,total:THEMES.length,theme:t.id,count:result.uniqueCount,complete:result.complete,loaded:results.reduce(function(n,x){return n+x.uniqueCount;},0)});});});});
 return chain.then(function(){return{themes:results,uniqueCount:results.reduce(function(n,x){return n+x.uniqueCount;},0),target:TARGET*THEMES.length,complete:results.every(function(x){return x.complete;})};});
}
function loadedCount(){var ids=Object.create(null);Object.keys(cache).forEach(function(k){cache[k].items.forEach(function(x){ids[x.id]=1;});});Object.keys(collected).forEach(function(k){collected[k].items.forEach(function(x){ids[x.id]=1;});});return Object.keys(ids).length;}
root.UMJigsawCatalog={version:2,themes:THEMES.slice(),targetPerTheme:TARGET,targetTotal:TARGET*THEMES.length,pageSize:PAGE_SIZE,search:search,collectTheme:collectTheme,collectAll:collectAll,getLoaded:function(){return Object.keys(cache).sort().map(function(k){return cache[k];});},getCount:loadedCount,getThemeCount:function(id){return collected[id]?collected[id].uniqueCount:0;},getCollection:function(id){return collected[id]||null;},reset:function(){cache=Object.create(null);inflight=Object.create(null);collected=Object.create(null);globallyClaimed=Object.create(null);collecting=Object.create(null);try{if(root.localStorage)root.localStorage.removeItem(STORAGE_KEY);}catch(e){}seedCommonsCollections();}};
})(typeof window!=="undefined"?window:globalThis);
