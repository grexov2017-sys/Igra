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
var STORAGE_KEY="um.jigsaw.catalog.v2",STORAGE_TTL=30*24*60*60*1000;
function persistCollections(){
 try{if(!root.localStorage)return;var themes={};Object.keys(collected).forEach(function(id){var c=collected[id];themes[id]={name:c.name,items:c.items,queries:c.queries};});root.localStorage.setItem(STORAGE_KEY,JSON.stringify({version:2,savedAt:Date.now(),themes:themes}));}
 catch(e){/* Storage quota and private-mode errors never block gameplay. */}
}
function restoreCollections(){
 try{
  if(!root.localStorage)return;var raw=root.localStorage.getItem(STORAGE_KEY);if(!raw)return;
  var saved=JSON.parse(raw);if(!saved||saved.version!==2||!saved.themes||Date.now()-Number(saved.savedAt||0)>STORAGE_TTL){root.localStorage.removeItem(STORAGE_KEY);return;}
  Object.keys(saved.themes).forEach(function(id){
   if(!THEMES.some(function(t){return t.id===id;}))return;var entry=saved.themes[id];if(!entry||!Array.isArray(entry.items)||entry.items.length>TARGET)return;
   var seen=Object.create(null),valid=entry.items.filter(function(item){return item&&typeof item.id==="string"&&item.theme===id&&safeImage(item.imageUrl)&&safeHttps(item.sourceUrl)&&safeHttps(item.licenseUrl)&&["CC0","PDM","BY","BY-SA"].indexOf(String(item.license).toUpperCase())>=0&&String(item.licenseVersion||"")===licenseVersionFromUrl(String(item.license).toUpperCase(),item.licenseUrl)&&Number(item.width)>=1200&&Number(item.height)>=800;});
   valid=valid.filter(function(item){if(seen[item.id]||globallyClaimed[item.id])return false;seen[item.id]=true;globallyClaimed[item.id]=id;return true;});
   if(valid.length)collected[id]={theme:id,name:String(entry.name||theme(id).name),target:TARGET,items:valid,uniqueCount:valid.length,complete:valid.length>=TARGET,queries:Array.isArray(entry.queries)?entry.queries:[],shortfall:Math.max(0,TARGET-valid.length)};
  });
 }catch(e){try{root.localStorage.removeItem(STORAGE_KEY);}catch(ignore){}}
}
restoreCollections();
function theme(id){return THEMES.find(function(x){return x.id===id;})||THEMES[0];}
function safeHttps(value){try{var u=new URL(value);return u.protocol==="https:"?u.href:null;}catch(e){return null;}}
function safeImage(value){return typeof value==="string"&&new RegExp("^assets/puzzles/[a-z0-9_-]+/[a-f0-9]{16}\\.webp$").test(value)?value:null;}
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
function normalizeCommons(x,t){
 if(!x||!x.id||x.theme!==t.id)return null;
 var imageUrl=safeImage(x.imageUrl),sourceUrl=safeHttps(x.sourceUrl),licenseUrl=safeHttps(x.licenseUrl);
 if(!imageUrl||!sourceUrl||!licenseUrl)return null;
 var license=String(x.license||"").toUpperCase();
 if(["CC0","PDM","BY","BY-SA"].indexOf(license)<0)return null;
 var licenseVersion=String(x.licenseVersion||"").trim()||licenseVersionFromUrl(license,licenseUrl);
 if(!licenseVersion||licenseVersion!==licenseVersionFromUrl(license,licenseUrl))return null;
 var width=Number(x.width)||0,height=Number(x.height)||0;
 if(width<1200||height<800)return null;
 var creator=String(x.creator||"").trim();if(!creator)return null;
 return{id:String(x.id),theme:t.id,title:String(x.title||"Без названия").slice(0,180),creator:creator.slice(0,180),creatorUrl:safeHttps(x.creatorUrl)||"",imageUrl:imageUrl,thumbnailUrl:safeImage(x.thumbnailUrl)||imageUrl,sourceUrl:sourceUrl,license:license,licenseVersion:licenseVersion,licenseUrl:licenseUrl,width:width,height:height,provider:"Wikimedia Commons",attribution:String(x.attribution||creator)};
}
function seedCommonsCollections(){
 var seed=root.UMJigsawCommonsSeed;
 if(!seed||!seed.themes)return;
 THEMES.forEach(function(t){
  var previous=collected[t.id],items=previous&&Array.isArray(previous.items)?previous.items.slice():[],seen=Object.create(null);
  items.forEach(function(item){if(item&&item.id){seen[item.id]=true;globallyClaimed[item.id]=t.id;}});
  (Array.isArray(seed.themes[t.id])?seed.themes[t.id]:[]).forEach(function(raw){
   if(items.length>=TARGET)return;
   var item=normalizeCommons(raw,t);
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
 var t=theme(themeId),v=Math.max(0,Math.min(MAX_VARIANTS-1,Number(variant)||0)),query=t.variants[v]||t.query,key=t.id+":"+v+":"+page;
 if(cache[key])return Promise.resolve(cache[key]);if(inflight[key])return inflight[key];
 var params=new URLSearchParams({q:query,page:String(page),page_size:String(PAGE_SIZE),license_type:"commercial",size:"large",mature:"false",filter_dead:"true"});
 inflight[key]=scheduledFetch(API+"?"+params.toString()).then(function(response){if(!response.ok)throw new Error(response.status===429?"Каталог временно ограничил запросы. Попробуйте позже.":"Не удалось загрузить каталог изображений ("+response.status+").");return response.json();}).then(function(data){
  var rows=(data.results||[]).map(function(x){return normalize(x,t);}).filter(Boolean),seen=Object.create(null);
  rows=rows.filter(function(x){if(seen[x.id])return false;seen[x.id]=1;return true;});
  var result={theme:t.id,query:query,variant:v,page:page,pageCount:Number(data.page_count)||1,resultCount:Number(data.result_count)||0,items:rows,requested:PAGE_SIZE,target:TARGET};
  cache[key]=result;delete inflight[key];return result;
 }).catch(function(error){delete inflight[key];throw error;});
 return inflight[key];
}
function collectTheme(themeId){
 var t=theme(themeId),previous=collected[t.id];
 if(collecting[t.id])return collecting[t.id];
 if(previous&&previous.complete)return Promise.resolve(previous);
 var unique=Object.create(null),items=[],stats=previous&&Array.isArray(previous.queries)?previous.queries.slice():[],chain=Promise.resolve();
 if(previous&&Array.isArray(previous.items))previous.items.forEach(function(item){if(item&&item.theme===t.id&&typeof item.id==="string"&&!unique[item.id]){unique[item.id]=true;items.push(item);}});
 function add(rows){rows.forEach(function(item){if(items.length<TARGET&&!unique[item.id]&&!globallyClaimed[item.id]){unique[item.id]=true;globallyClaimed[item.id]=t.id;items.push(item);}});}
 function savePartial(){var result={theme:t.id,name:t.name,target:TARGET,items:items.slice(),uniqueCount:items.length,complete:items.length>=TARGET,queries:stats.slice(),shortfall:Math.max(0,TARGET-items.length)};collected[t.id]=result;persistCollections();return result;}
 for(var variant=0;variant<MAX_VARIANTS;variant++)(function(v){
  chain=chain.then(function(){
   if(items.length>=TARGET)return null;
   var firstStat=stats.find(function(x){return x.variant===v&&x.page===1&&Number(x.pageCount)>0;});
   var firstPromise=firstStat?Promise.resolve({pageCount:Number(firstStat.pageCount),resultCount:Number(firstStat.available)||0}):search(t.id,1,v).then(function(first){
    stats.push({variant:v,page:1,pageCount:first.pageCount,available:first.resultCount});
    add(first.items);return first;
   });
   return firstPromise.then(function(first){
    var last=Math.min(Number(first.pageCount)||1,5),pages=Promise.resolve();
    for(var p=2;p<=last;p++)(function(page){
     pages=pages.then(function(){
      if(items.length>=TARGET)return null;
      var saved=stats.find(function(x){return x.variant===v&&x.page===page&&Number(x.pageCount)>0;});
      if(saved)return null;
      return search(t.id,page,v).then(function(result){
       stats.push({variant:v,page:page,pageCount:result.pageCount,available:result.resultCount});add(result.items);
      });
     });
    })(p);
    return pages;
   });
  });
 })(variant);
 var task=chain.then(savePartial).catch(function(error){if(items.length)savePartial();throw error;});
 collecting[t.id]=task.then(function(result){delete collecting[t.id];return result;},function(error){delete collecting[t.id];throw error;});
 return collecting[t.id];
}
function collectAll(onProgress){
 var results=[],chain=Promise.resolve();
 THEMES.forEach(function(t,index){chain=chain.then(function(){return collectTheme(t.id).then(function(result){results.push(result);if(typeof onProgress==="function")onProgress({index:index+1,total:THEMES.length,theme:t.id,count:result.uniqueCount,complete:result.complete,loaded:results.reduce(function(n,x){return n+x.uniqueCount;},0)});});});});
 return chain.then(function(){return{themes:results,uniqueCount:results.reduce(function(n,x){return n+x.uniqueCount;},0),target:TARGET*THEMES.length,complete:results.every(function(x){return x.complete;})};});
}
function loadedCount(){var ids=Object.create(null);Object.keys(cache).forEach(function(k){cache[k].items.forEach(function(x){ids[x.id]=1;});});Object.keys(collected).forEach(function(k){collected[k].items.forEach(function(x){ids[x.id]=1;});});return Object.keys(ids).length;}
root.UMJigsawCatalog={version:2,themes:THEMES.slice(),targetPerTheme:TARGET,targetTotal:TARGET*THEMES.length,pageSize:PAGE_SIZE,search:search,collectTheme:collectTheme,collectAll:collectAll,getLoaded:function(){return Object.keys(cache).sort().map(function(k){return cache[k];});},getCount:loadedCount,getThemeCount:function(id){return collected[id]?collected[id].uniqueCount:0;},getCollection:function(id){return collected[id]||null;},reset:function(){cache=Object.create(null);inflight=Object.create(null);collected=Object.create(null);globallyClaimed=Object.create(null);collecting=Object.create(null);try{if(root.localStorage)root.localStorage.removeItem(STORAGE_KEY);}catch(e){}seedCommonsCollections();}};
})(typeof window!=="undefined"?window:globalThis);
