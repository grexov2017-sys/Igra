(function(root){
"use strict";
if(!root||root.UMJigsawCatalog)return;
var API="https://api.openverse.org/v1/images/",TARGET=100,PAGE_SIZE=20,MAX_VARIANTS=3;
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
var cache=Object.create(null),inflight=Object.create(null),collected=Object.create(null),globallyClaimed=Object.create(null);
function theme(id){return THEMES.find(function(x){return x.id===id;})||THEMES[0];}
function safeHttps(value){try{var u=new URL(value);return u.protocol==="https:"?u.href:null;}catch(e){return null;}}
function normalize(x,t){
 if(!x||!x.id||!x.license||!x.license_url)return null;
 var imageUrl=safeHttps(x.url),sourceUrl=safeHttps(x.foreign_landing_url),licenseUrl=safeHttps(x.license_url);
 if(!imageUrl||!sourceUrl||!licenseUrl)return null;
 var license=String(x.license).toLowerCase();if(["cc0","pdm","by","by-sa"].indexOf(license)<0)return null;
 var width=Number(x.width)||0,height=Number(x.height)||0;if(width<1200||height<800)return null;
 return{id:String(x.id),theme:t.id,title:String(x.title||"Без названия").slice(0,180),creator:String(x.creator||"Автор не указан").slice(0,120),creatorUrl:safeHttps(x.creator_url)||"",imageUrl:imageUrl,thumbnailUrl:safeHttps(x.thumbnail)||imageUrl,sourceUrl:sourceUrl,license:license.toUpperCase(),licenseVersion:String(x.license_version||""),licenseUrl:licenseUrl,width:width,height:height,provider:String(x.provider||x.source||"Openverse"),attribution:String(x.attribution||"")};
}
function search(themeId,page,variant){
 var t=theme(themeId),v=Math.max(0,Math.min(MAX_VARIANTS-1,Number(variant)||0)),query=t.variants[v]||t.query,key=t.id+":"+v+":"+page;
 if(cache[key])return Promise.resolve(cache[key]);if(inflight[key])return inflight[key];
 var params=new URLSearchParams({q:query,page:String(page),page_size:String(PAGE_SIZE),license_type:"commercial",size:"large",aspect_ratio:"wide",mature:"false",filter_dead:"true"});
 inflight[key]=root.fetch(API+"?"+params.toString(),{headers:{Accept:"application/json"}}).then(function(response){if(!response.ok)throw new Error(response.status===429?"Каталог временно ограничил запросы. Попробуйте позже.":"Не удалось загрузить каталог изображений ("+response.status+").");return response.json();}).then(function(data){
  var rows=(data.results||[]).map(function(x){return normalize(x,t);}).filter(Boolean),seen=Object.create(null);
  rows=rows.filter(function(x){if(seen[x.id])return false;seen[x.id]=1;return true;});
  var result={theme:t.id,query:query,variant:v,page:page,pageCount:Number(data.page_count)||1,resultCount:Number(data.result_count)||0,items:rows,requested:PAGE_SIZE,target:TARGET};
  cache[key]=result;delete inflight[key];return result;
 }).catch(function(error){delete inflight[key];throw error;});
 return inflight[key];
}
function collectTheme(themeId){
 var t=theme(themeId);if(collected[t.id])return Promise.resolve(collected[t.id]);
 var unique=Object.create(null),items=[],stats=[],chain=Promise.resolve();
 for(var variant=0;variant<MAX_VARIANTS;variant++)(function(v){
  chain=chain.then(function(){
   if(items.length>=TARGET)return null;
   return search(t.id,1,v).then(function(first){
    stats.push({variant:v,page:1,available:first.resultCount});
    function add(rows){rows.forEach(function(item){if(items.length<TARGET&&!unique[item.id]&&!globallyClaimed[item.id]){unique[item.id]=true;globallyClaimed[item.id]=t.id;items.push(item);}});}
    add(first.items);var last=Math.min(first.pageCount,5),pages=Promise.resolve();
    for(var p=2;p<=last&&items.length<TARGET;p++)(function(page){pages=pages.then(function(){return search(t.id,page,v).then(function(result){stats.push({variant:v,page:page,available:result.resultCount});add(result.items);});});})(p);
    return pages;
   });
  });
 })(variant);
 return chain.then(function(){var result={theme:t.id,name:t.name,target:TARGET,items:items,uniqueCount:items.length,complete:items.length>=TARGET,queries:stats,shortfall:Math.max(0,TARGET-items.length)};collected[t.id]=result;return result;});
}
function collectAll(onProgress){
 var results=[],chain=Promise.resolve();
 THEMES.forEach(function(t,index){chain=chain.then(function(){return collectTheme(t.id).then(function(result){results.push(result);if(typeof onProgress==="function")onProgress({index:index+1,total:THEMES.length,theme:t.id,count:result.uniqueCount,complete:result.complete,loaded:results.reduce(function(n,x){return n+x.uniqueCount;},0)});});});});
 return chain.then(function(){return{themes:results,uniqueCount:results.reduce(function(n,x){return n+x.uniqueCount;},0),target:TARGET*THEMES.length,complete:results.every(function(x){return x.complete;})};});
}
function loadedCount(){var ids=Object.create(null);Object.keys(cache).forEach(function(k){cache[k].items.forEach(function(x){ids[x.id]=1;});});return Object.keys(ids).length;}
root.UMJigsawCatalog={version:2,themes:THEMES.slice(),targetPerTheme:TARGET,targetTotal:TARGET*THEMES.length,pageSize:PAGE_SIZE,search:search,collectTheme:collectTheme,collectAll:collectAll,getLoaded:function(){return Object.keys(cache).sort().map(function(k){return cache[k];});},getCount:loadedCount,getThemeCount:function(id){return collected[id]?collected[id].uniqueCount:0;},getCollection:function(id){return collected[id]||null;},reset:function(){cache=Object.create(null);inflight=Object.create(null);collected=Object.create(null);globallyClaimed=Object.create(null);}};
})(typeof window!=="undefined"?window:globalThis);
