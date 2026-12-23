"use strict";
const categories=[
 {id:"nature",q:"landscape nature mountains forest filetype:bitmap"},
 {id:"animals",q:"wildlife animals mammals birds filetype:bitmap"},
 {id:"sea",q:"ocean sea underwater coral reef filetype:bitmap"},
 {id:"space",q:"astronomy nebula planets galaxy filetype:bitmap"},
 {id:"cities",q:"city skyline streets panorama filetype:bitmap"},
 {id:"architecture",q:"historic modern architecture buildings filetype:bitmap"},
 {id:"travel",q:"travel landmarks scenic places filetype:bitmap"},
 {id:"art",q:"public domain painting still life art filetype:bitmap"},
 {id:"transport",q:"classic cars trains aircraft ships filetype:bitmap"},
 {id:"plants",q:"botanical flowers plants gardens filetype:bitmap"}
];
const endpoint="https://commons.wikimedia.org/w/api.php"; // Official Wikimedia Commons MediaWiki Action API.
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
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
  Object.entries({action:"query",format:"json",formatversion:"2",generator:"search",gsrsearch:c.q,gsrnamespace:"6",gsrlimit:"20",prop:"imageinfo",iiprop:"url|size|extmetadata",iiurlwidth:"1280",maxlag:"5"}).forEach(([k,v])=>u.searchParams.set(k,v));
  const response=await fetch(u,{headers:{"User-Agent":"IgraPuzzleCatalog/1.0 (https://github.com/grexov2017-sys/Igra; open-source educational game)","Accept":"application/json"}});
  if(!response.ok)throw new Error("Commons API HTTP "+response.status+" for "+c.id);
  const data=await response.json();
  if(data.error)throw new Error("Commons API "+data.error.code+": "+data.error.info);
  const pages=data.query&&data.query.pages||[];
  const valid=pages.map(p=>{
   const info=p.imageinfo&&p.imageinfo[0],m=info&&info.extmetadata||{},lic=license(m);
   return info&&lic&&info.thumburl&&info.descriptionshorturl&&info.width>=1600&&info.height>=1000?{id:String(p.pageid),title:p.title,license:lic,width:info.width,height:info.height}:null;
  }).filter(Boolean);
  report.push({category:c.id,found:pages.length,valid:valid.length,sample:valid.slice(0,2)});
  process.stdout.write(JSON.stringify({step:i+1,total:categories.length,...report[report.length-1],elapsedSeconds:Math.round((Date.now()-started)/1000)})+"\n");
  if(i<categories.length-1)await sleep(1200);
 }
 const total=report.reduce((n,x)=>n+x.valid,0);
 console.log(JSON.stringify({provider:"Wikimedia Commons",categories:report.length,validTotal:total,target:1000,allCategoriesHaveImages:report.every(x=>x.valid>0),report},null,2));
 if(!report.every(x=>x.valid>0))process.exitCode=1;
})().catch(e=>{console.error("Wikimedia Commons API smoke failed:",e.message);process.exitCode=1;});
