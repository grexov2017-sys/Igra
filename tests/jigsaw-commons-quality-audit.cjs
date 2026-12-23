"use strict";
const endpoint="https://commons.wikimedia.org/w/api.php";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const headers={"User-Agent":"IgraPuzzleCatalog/1.0 (https://github.com/grexov2017-sys/Igra; educational game)","Accept":"application/json"};
const themes=[
 {id:"nature",roots:["Category:Quality images of nature","Category:Featured pictures of nature"]},
 {id:"animals",roots:["Category:Quality images of animals","Category:Featured pictures of animals"]},
 {id:"sea",roots:["Category:Quality images of bodies of water","Category:Featured pictures of natural phenomena"]},
 {id:"space",roots:["Category:Quality images of astronomy","Category:Featured pictures of astronomy","Category:Featured pictures of space exploration"]},
 {id:"cities",roots:["Category:Quality images of places","Category:Featured pictures of places"]},
 {id:"architecture",roots:["Category:Quality images of architecture","Category:Featured pictures of architecture"]},
 {id:"travel",roots:["Category:Quality images of geographical entities","Category:Featured pictures of places"]},
 {id:"art",roots:["Category:Quality images of works of art","Category:Featured pictures of static non-photographic media"]},
 {id:"transport",roots:["Category:Quality images of objects","Category:Featured pictures of objects"]},
 {id:"plants",roots:["Category:Quality images of plant life","Category:Featured pictures of plants"]}
];
async function api(params,attempt=0){
 const url=new URL(endpoint);Object.entries({...params,action:"query",format:"json",formatversion:"2",maxlag:"5"}).forEach(([k,v])=>url.searchParams.set(k,v));
 let response,data;
 try{response=await fetch(url,{headers});data=await response.json();}
 catch(e){if(attempt>=4)throw e;await sleep(3000*Math.pow(2,attempt));return api(params,attempt+1);}
 if(response.ok&&!data.error)return data;
 const code=data.error?.code||"HTTP "+response.status;
 if(attempt>=4||!(response.status===429||response.status>=500||code==="maxlag"||code==="cirrussearch-too-busy-error"))throw new Error(code+": "+(data.error?.info||response.statusText));
 const retry=Number(response.headers.get("retry-after"))*1000;
 await sleep(retry>0?Math.min(retry,60000):3000*Math.pow(2,attempt));
 return api(params,attempt+1);
}
function plain(v){return String(v?.value||"").replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g," ").trim();}
function license(meta){
 const name=plain(meta.LicenseShortName),url=plain(meta.LicenseUrl),s=(name+" "+url).toLowerCase();
 if(/creativecommons\.org\/licenses\/by-sa\//.test(s)||/cc\s*by-sa/.test(s))return "CC-BY-SA";
 if(/creativecommons\.org\/licenses\/by\//.test(s)||/cc\s*by\b/.test(s))return "CC-BY";
 if(/creativecommons\.org\/(publicdomain\/zero|publicdomain\/mark)/.test(s)||/public domain|cc0/.test(s))return "CC0/PDM";
 return "";
}
async function scanCategory(root,seenPages,seenFiles,counts){
 let next=null,pages=0,files=0;
 do{
  const p={generator:"categorymembers",gcmtitle:root,gcmtype:"file|subcat",gcmlimit:"50",prop:"imageinfo",iiprop:"url|size|mime|extmetadata",iiurlwidth:"1600"};
  if(next)Object.assign(p,next);
  const data=await api(p);const rows=data.query?.pages||[];
  for(const page of rows){
   if(page.ns===14){if(!seenPages.has(page.title)){seenPages.add(page.title);counts.subcats++;}continue;}
   if(page.ns!==6||seenFiles.has(page.pageid))continue;
   seenFiles.add(page.pageid);files++;
   const info=page.imageinfo?.[0],meta=info?.extmetadata||{},lic=license(meta);
   if(info&&String(info.mime||"").startsWith("image/")&&!/svg|gif/i.test(String(info.mime||""))&&lic&&info.width>=1600&&info.height>=1000&&/^https:\/\//.test(info.url||"")&&/^https:\/\//.test(info.descriptionshorturl||"")&&/^https:\/\//.test(plain(meta.LicenseUrl))){
    counts.valid++;
    if(counts.samples.length<3)counts.samples.push({title:page.title,width:info.width,height:info.height,license:lic});
   }
  }
  pages+=rows.length;next=data.continue||null;
  if(next)await sleep(350);
 }while(next&&pages<1000);
 return {pages,files};
}
(async()=>{
 const started=Date.now(),globalFiles=new Set(),results=[];
 for(let i=0;i<themes.length;i++){
  const t=themes[i],seenPages=new Set(),seenFiles=new Set(),counts={subcats:0,valid:0,samples:[]},rootStats=[];
  for(const root of t.roots){
   const stat=await scanCategory(root,seenPages,seenFiles,counts).catch(e=>({error:e.message}));
   rootStats.push({root,...stat});await sleep(700);
  }
  const uniqueBefore=globalFiles.size;
  for(const id of seenFiles)globalFiles.add(id);
  const item={theme:t.id,uniqueFiles:seenFiles.size,globallyNew:globalFiles.size-uniqueBefore,valid:counts.valid,subcategories:counts.subcats,roots:rootStats,samples:counts.samples};
  results.push(item);process.stdout.write(JSON.stringify({step:i+1,total:themes.length,...item,elapsedSeconds:Math.round((Date.now()-started)/1000)})+"\n");
 }
 const summary={provider:"Wikimedia Commons Quality/Featured",target:1000,globalUniqueFiles:globalFiles.size,perTheme:results,elapsedSeconds:Math.round((Date.now()-started)/1000)};
 console.log(JSON.stringify(summary,null,2));
 if(results.some(x=>x.valid===0))process.exitCode=1;
})().catch(e=>{console.error("Curated Commons audit failed:",e.message);process.exitCode=1;});
