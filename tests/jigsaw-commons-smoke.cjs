"use strict";
const categories=[
 {id:"nature",category:"Category:Nature"},
 {id:"animals",category:"Category:Animals"},
 {id:"sea",category:"Category:Sea"},
 {id:"space",category:"Category:Space"},
 {id:"cities",category:"Category:Cities"},
 {id:"architecture",category:"Category:Architecture"},
 {id:"travel",category:"Category:Travel"},
 {id:"art",category:"Category:Art"},
 {id:"transport",category:"Category:Transport"},
 {id:"plants",category:"Category:Plants"}
];
const endpoint="https://commons.wikimedia.org/w/api.php"; // Official Wikimedia Commons MediaWiki Action API.
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function requestCommons(url,category){
 let last;
 for(let attempt=0;attempt<4;attempt++){
  try{
   const response=await fetch(url,{headers:{"User-Agent":"IgraPuzzleCatalog/1.0 (https://github.com/grexov2017-sys/Igra; open-source educational game)","Accept":"application/json"}});
   const data=await response.json();
   if(response.ok&&!data.error)return data;
   const code=data.error&&data.error.code||"HTTP "+response.status,info=data.error&&data.error.info||response.statusText;
   last=new Error("Commons API "+code+": "+info);
   const retryable=response.status===429||response.status>=500||["cirrussearch-too-busy-error","maxlag"].includes(code);
   if(!retryable||attempt===3)throw last;
   const header=Number(response.headers.get("retry-after"))*1000;
   const wait=header>0?header:Math.min(60000,10000*Math.pow(2,attempt));
   process.stdout.write(JSON.stringify({category,retry:attempt+1,waitMs:wait,reason:code})+"\\n");
   await sleep(wait);
  }catch(error){
   if(error===last)throw error;
   last=error;
   if(attempt===3)throw error;
   await sleep(Math.min(60000,10000*Math.pow(2,attempt)));
  }
 }
 throw last||new Error("Commons API unavailable");
}
function plain(v){return String(v&&v.value||"").replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g," ").trim();}
function license(meta){
 const name=plain(meta.LicenseShortName),url=plain(meta.LicenseUrl),low=(name+" "+url).toLowerCase();
 if(/creativecommons\.org\/(licenses\/by-sa|licenses\/by-sa)/.test(low)||/cc\s*by-sa/.test(low))return "BY-SA";
 if(/creativecommons\.org\/licenses\/by\//.test(low)||/cc\s*by\b/.test(low))return "BY";
 if(/creativecommons\.org\/(publicdomain\/zero|publicdomain\/mark)/.test(low)||/public domain|cc0/.test(low))return "PDM";
 return "";
}
(async()=>{
 const started=Date.now(),report=[];
 for(let i=0;i<categories.length;i++){
  const c=categories[i],u=new URL(endpoint);
  Object.entries({action:"query",format:"json",formatversion:"2",generator:"categorymembers",gcmtitle:c.category,gcmtype:"file|subcat",gcmlimit:"50",prop:"imageinfo",iiprop:"url|size|extmetadata",iiurlwidth:"1280",maxlag:"5"}).forEach(([k,v])=>u.searchParams.set(k,v));
  const response=await fetch(u,{headers:{"User-Agent":"IgraPuzzleCatalog/1.0 (https://github.com/grexov2017-sys/Igra; open-source educational game)","Accept":"application/json"}});
  if(!response.ok)throw new Error("Commons API HTTP "+response.status+" for "+c.id);
  const data=await response.json();
  if(data.error)throw new Error("Commons API "+data.error.code+": "+data.error.info);
  const pages=data.query&&data.query.pages||[];\n  const subcategories=pages.filter(p=>p.ns===14).map(p=>p.title);
  const valid=pages.map(p=>{
   const info=p.imageinfo&&p.imageinfo[0],m=info&&info.extmetadata||{},lic=license(m);
   return info&&String(info.mime||"").startsWith("image/")&&!/svg|gif/.test(String(info.mime||""))&&lic&&info.thumburl&&info.descriptionshorturl&&info.width>=1600&&info.height>=1000?{id:String(p.pageid),title:p.title,license:lic,width:info.width,height:info.height}:null;
  }).filter(Boolean);
  report.push({category:c.id,sourceCategory:c.category,found:pages.length,subcategories:subcategories.length,valid:valid.length,sample:valid.slice(0,2)});
  process.stdout.write(JSON.stringify({step:i+1,total:categories.length,...report[report.length-1],elapsedSeconds:Math.round((Date.now()-started)/1000)})+"\n");
  if(i<categories.length-1)await sleep(1200);
 }
 const total=report.reduce((n,x)=>n+x.valid,0);
 console.log(JSON.stringify({provider:"Wikimedia Commons",categories:report.length,validTotal:total,target:1000,allCategoriesHaveImages:report.every(x=>x.valid>0),report},null,2));
 if(!report.every(x=>x.valid>0))process.exitCode=1;
})().catch(e=>{console.error("Wikimedia Commons API smoke failed:",e.message);process.exitCode=1;});
