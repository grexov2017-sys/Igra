"use strict";
const endpoint="https://commons.wikimedia.org/w/api.php";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const headers={"User-Agent":"IgraPuzzleCatalog/1.0 (https://github.com/grexov2017-sys/Igra; educational game)","Accept":"application/json"};
const themes=[
 {id:"nature",terms:["landscapes","forests","mountains","waterfalls"]},
 {id:"animals",terms:["birds","mammals","wildlife","insects"]},
 {id:"sea",terms:["oceans","seas","coral reefs","marine life"]},
 {id:"space",terms:["astronomy","galaxies","nebulae","space exploration"]},
 {id:"cities",terms:["cityscapes","urban landscapes","town squares","city skylines"]},
 {id:"architecture",terms:["historic buildings","modern architecture","castles","bridges"]},
 {id:"travel",terms:["national parks","landmarks","islands","travel destinations"]},
 {id:"art",terms:["paintings","sculpture","mosaics","works of art"]},
 {id:"transport",terms:["aircraft","trains","ships","cars"]},
 {id:"plants",terms:["flowers","trees","botanical gardens","succulents"]}
];
async function api(params,attempt=0){
 const url=new URL(endpoint);Object.entries({...params,action:"query",format:"json",formatversion:"2",maxlag:"5"}).forEach(([k,v])=>url.searchParams.set(k,v));
 let response,data;
 try{response=await fetch(url,{headers});data=await response.json();}
 catch(e){if(attempt>=4)throw e;await sleep(2500*2**attempt);return api(params,attempt+1);}
 if(response.ok&&!data.error)return data;
 const code=data.error?.code||"HTTP "+response.status;
 if(attempt>=4||!(response.status===429||response.status>=500||code==="maxlag"))throw new Error(code+": "+(data.error?.info||response.statusText));
 const retry=Number(response.headers.get("retry-after"))*1000;
 await sleep(retry>0?Math.min(retry,60000):2500*2**attempt);return api(params,attempt+1);
}
function plain(v){return String(v?.value||"").replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g," ").trim();}
function license(meta){
 const name=plain(meta.LicenseShortName),url=plain(meta.LicenseUrl),s=(name+" "+url).toLowerCase();
 if(/creativecommons\.org\/licenses\/by-sa\//.test(s)||/cc\s*by-sa/.test(s))return "CC-BY-SA";
 if(/creativecommons\.org\/licenses\/by\//.test(s)||/cc\s*by\b/.test(s))return "CC-BY";
 if(/creativecommons\.org\/(publicdomain\/zero|publicdomain\/mark)/.test(s)||/public domain|cc0/.test(s))return "CC0/PDM";
 return "";
}
async function categories(term){
 const d=await api({list:"search",srsearch:term,srnamespace:"14",srlimit:"30"});
 const rows=d.query?.search||[];
 const normalized=term.toLowerCase().replace(/s$/,"");
 return rows.map(x=>x.title).filter(title=>{
  const t=title.toLowerCase();
  return t.includes(normalized)||t.includes("quality images")||t.includes("featured pictures");
 }).slice(0,12);
}
async function inspectCategory(title,files,stats,depth=0){
 if(stats.categories.has(title)||depth>1)return;
 stats.categories.add(title);
 let cont=null,seen=0;
 do{
  const p={list:"categorymembers",cmtitle:title,cmtype:depth===0?"file|subcat":"file",cmlimit:"50",prop:"imageinfo",iiprop:"url|size|mime|extmetadata"};
  if(cont)Object.assign(p,cont);
  const d=await api(p);
  for(const page of d.query?.categorymembers||[]){
   if(page.ns===14&&depth===0){stats.subcats++;await inspectCategory(page.title,files,stats,1);continue;}
   if(page.ns!==6||files.has(page.pageid))continue;
   files.set(page.pageid,{title:page.title,info:page.imageinfo?.[0]});
  }
  seen+=(d.query?.categorymembers||[]).length;cont=d.continue||null;
  if(cont)await sleep(250);
 }while(cont&&seen<500);
}
(async()=>{
 const global=new Set(),results=[];
 for(let i=0;i<themes.length;i++){
  const t=themes[i],files=new Map(),stats={categories:new Set(),subcats:0},terms=[];
  for(const term of t.terms){
   const found=await categories(term).catch(e=>{terms.push({term,error:e.message});return [];});
   for(const c of found.slice(0,6)){terms.push({term,category:c});await inspectCategory(c,files,stats).catch(e=>terms.push({term,category:c,error:e.message}));}
   await sleep(350);
  }
  let valid=0;
  for(const [id,file] of files){
   global.add(String(id));
   const x=file.info,m=x?.extmetadata||{},lic=license(m);
   if(x&&String(x.mime||"").startsWith("image/")&&!/svg|gif/i.test(x.mime)&&lic&&x.width>=1600&&x.height>=1000&&/^https:\/\//.test(x.url||"")&&/^https:\/\//.test(x.descriptionshorturl||"")&&/^https:\/\//.test(plain(m.LicenseUrl)))valid++;
  }
  const row={theme:t.id,categories:stats.categories.size,files:files.size,valid,subcategories:stats.subcats,searches:terms};
  results.push(row);process.stdout.write(JSON.stringify({step:i+1,total:10,...row})+"\n");
 }
 const report={provider:"Wikimedia Commons targeted category search",target:1000,globalUniqueFiles:global.size,perTheme:results};
 console.log(JSON.stringify(report,null,2));
 if(results.some(x=>x.valid===0))process.exitCode=1;
})().catch(e=>{console.error("Targeted Commons audit failed:",e.message);process.exitCode=1;});
