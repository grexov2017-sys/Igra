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
const endpoint="https://commons.wikimedia.org/w/api.php";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const headers={"User-Agent":"IgraPuzzleCatalog/1.0 (https://github.com/grexov2017-sys/Igra; open-source educational game)","Accept":"application/json"};
async function requestCommons(url,category){
 for(let attempt=0;attempt<4;attempt++){
  let response,data;
  try{response=await fetch(url,{headers});data=await response.json();}
  catch(e){if(attempt===3)throw e;await sleep(10000*Math.pow(2,attempt));continue;}
  if(response.ok&&!data.error)return data;
  const code=data.error?.code||"HTTP "+response.status;
  const retryable=response.status===429||response.status>=500||["cirrussearch-too-busy-error","maxlag"].includes(code);
  if(!retryable||attempt===3)throw new Error("Commons API "+code+" for "+category+": "+(data.error?.info||response.statusText));
  const retryHeader=Number(response.headers.get("retry-after"))*1000;
  const delay=retryHeader>0?retryHeader:Math.min(60000,10000*Math.pow(2,attempt));
  process.stdout.write(JSON.stringify({category,retry:attempt+1,waitMs:delay,reason:code})+"\n");
  await sleep(delay);
 }
 throw new Error("Commons API retries exhausted for "+category);
}
function plain(v){return String(v?.value||"").replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g," ").trim();}
function license(meta){
 const name=plain(meta.LicenseShortName),url=plain(meta.LicenseUrl),low=(name+" "+url).toLowerCase();
 if(/creativecommons\.org\/licenses\/by-sa\//.test(low)||/cc\s*by-sa/.test(low))return "BY-SA";
 if(/creativecommons\.org\/licenses\/by\//.test(low)||/cc\s*by\b/.test(low))return "BY";
 if(/creativecommons\.org\/(publicdomain\/zero|publicdomain\/mark)/.test(low)||/public domain|cc0/.test(low))return "PDM";
 return "";
}
(async()=>{
 const started=Date.now(),report=[];
 for(let i=0;i<categories.length;i++){
  const c=categories[i],u=new URL(endpoint);
  Object.entries({action:"query",format:"json",formatversion:"2",generator:"categorymembers",gcmtitle:c.category,gcmtype:"file|subcat",gcmlimit:"50",prop:"imageinfo",iiprop:"url|size|mime|extmetadata",iiurlwidth:"1280",maxlag:"5"}).forEach(([k,v])=>u.searchParams.set(k,v));
  const data=await requestCommons(u,c.id);
  const pages=data.query?.pages||[];
  const subcategories=pages.filter(p=>p.ns===14).map(p=>p.title);
  const valid=pages.map(p=>{
   const info=p.imageinfo?.[0],m=info?.extmetadata||{},lic=license(m);
   return info&&String(info.mime||"").startsWith("image/")&&!/svg|gif/.test(String(info.mime||""))&&lic&&info.thumburl&&info.descriptionshorturl&&info.width>=1600&&info.height>=1000?{id:String(p.pageid),title:p.title,license:lic,width:info.width,height:info.height}:null;
  }).filter(Boolean);
  report.push({category:c.id,sourceCategory:c.category,found:pages.length,subcategories:subcategories.length,valid:valid.length,sample:valid.slice(0,2)});
  process.stdout.write(JSON.stringify({step:i+1,total:categories.length,...report[report.length-1],elapsedSeconds:Math.round((Date.now()-started)/1000)})+"\n");
  if(i<categories.length-1)await sleep(1500);
 }
 const total=report.reduce((n,x)=>n+x.valid,0);
 console.log(JSON.stringify({provider:"Wikimedia Commons",categories:report.length,validTotal:total,target:1000,allCategoriesHaveImages:report.every(x=>x.valid>0),report},null,2));
 if(!report.every(x=>x.valid>0))process.exitCode=1;
})().catch(e=>{console.error("Wikimedia Commons API smoke failed:",e.message);process.exitCode=1;});
