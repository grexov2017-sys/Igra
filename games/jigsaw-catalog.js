(function(root){
"use strict";
if(!root||root.UMJigsawCatalog)return;
var API="https://api.openverse.org/v1/images/",TARGET=100,PAGE_SIZE=20;
var THEMES=[
{id:"nature",name:"Природа",query:"landscape nature mountains forest lake waterfall",icon:"🌄"},
{id:"animals",name:"Животные",query:"wildlife animals mammals birds",icon:"🦊"},
{id:"sea",name:"Море и океан",query:"ocean sea underwater coral reef",icon:"🌊"},
{id:"space",name:"Космос",query:"space astronomy nebula planets galaxy",icon:"🪐"},
{id:"cities",name:"Города",query:"city skyline architecture streets",icon:"🏙️"},
{id:"architecture",name:"Архитектура",query:"architecture castles historic buildings",icon:"🏛️"},
{id:"travel",name:"Путешествия",query:"travel landmarks scenic places",icon:"🧭"},
{id:"art",name:"Искусство",query:"fine art painting still life",icon:"🎨"},
{id:"transport",name:"Транспорт",query:"classic cars trains aircraft ships",icon:"🚂"},
{id:"plants",name:"Растения и цветы",query:"botanical flowers plants gardens",icon:"🌺"}
];
var cache=Object.create(null),inflight=Object.create(null);
function theme(id){return THEMES.find(function(x){return x.id===id;})||THEMES[0];}
function normalize(x,t){
 if(!x||!x.id||!x.url||!x.foreign_landing_url||!x.license||!x.license_url)return null;
 var license=String(x.license).toLowerCase();if(["cc0","pdm","by","by-sa"].indexOf(license)<0)return null;
 var width=Number(x.width)||0,height=Number(x.height)||0;if(width<1200||height<800)return null;
 return{id:String(x.id),theme:t.id,title:String(x.title||"Без названия").slice(0,180),creator:String(x.creator||"Автор не указан").slice(0,120),creatorUrl:x.creator_url||"",imageUrl:x.url,thumbnailUrl:x.thumbnail||x.url,sourceUrl:x.foreign_landing_url,license:license.toUpperCase(),licenseVersion:x.license_version||"",licenseUrl:x.license_url,width:width,height:height,provider:x.provider||x.source||"Openverse",attribution:x.attribution||""};
}
function search(themeId,page){
 var t=theme(themeId),key=t.id+":"+page;if(cache[key])return Promise.resolve(cache[key]);if(inflight[key])return inflight[key];
 var params=new URLSearchParams({q:t.query,page:String(page),page_size:String(PAGE_SIZE),license_type:"commercial",size:"large",aspect_ratio:"wide",mature:"false",filter_dead:"true"});
 inflight[key]=root.fetch(API+"?"+params.toString(),{headers:{Accept:"application/json"}}).then(function(response){if(!response.ok)throw new Error(response.status===429?"Каталог временно ограничил запросы. Попробуйте позже.":"Не удалось загрузить каталог изображений ("+response.status+").");return response.json();}).then(function(data){
 var rows=(data.results||[]).map(function(x){return normalize(x,t);}).filter(Boolean),seen=Object.create(null);rows=rows.filter(function(x){if(seen[x.id])return false;seen[x.id]=1;return true;});
 var result={theme:t.id,page:page,pageCount:Number(data.page_count)||1,resultCount:Number(data.result_count)||0,items:rows,requested:PAGE_SIZE,target:TARGET};cache[key]=result;delete inflight[key];return result;
 }).catch(function(error){delete inflight[key];throw error;});return inflight[key];
}
root.UMJigsawCatalog={version:1,themes:THEMES.slice(),targetPerTheme:TARGET,targetTotal:TARGET*THEMES.length,pageSize:PAGE_SIZE,search:search,theme:theme,getLoaded:function(){return Object.keys(cache).sort().map(function(k){return cache[k];});},getCount:function(){return Object.keys(cache).reduce(function(n,k){return n+cache[k].items.length;},0);},reset:function(){cache=Object.create(null);inflight=Object.create(null);}};
})(typeof window!=="undefined"?window:globalThis);
