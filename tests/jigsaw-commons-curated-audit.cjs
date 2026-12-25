"use strict";
const fs=require("node:fs"),path=require("node:path");
const endpoint="https://commons.wikimedia.org/w/api.php";
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const headers={"User-Agent":"IgraPuzzleCatalog/1.0 (https://github.com/grexov2017-sys/Igra; educational game)","Accept":"application/json"};
const themes=[
 {id:"nature",categories:["Featured pictures of nature","Featured pictures of landscapes","Featured pictures of forests","Featured pictures of mountains"]},
 {id:"animals",categories:["Featured pictures of animals","Featured pictures of birds","Featured pictures of mammals","Featured pictures of fish"]},
 {id:"sea",categories:["Featured pictures taken underwater","Featured pictures of coral","Featured pictures of seas","Featured pictures of coasts","Featured pictures of marine life","Featured pictures of fish"]},
 {id:"space",categories:["Featured pictures of astronomy","Featured pictures of aurora","Featured pictures of galaxies","Featured pictures of nebulae","Featured pictures of space posters","Featured pictures of Earth from space","Featured pictures of planets","Featured pictures of spacecraft","Featured pictures of space exploration"]},
 {id:"cities",categories:["Featured pictures of cityscapes","Featured pictures by city","Featured pictures of villages","Featured pictures of towns"]},
 {id:"architecture",categories:["Featured pictures of architecture","Featured pictures of buildings","Featured pictures of castles","Featured pictures of bridges"]},
 {id:"travel",categories:["Featured pictures of islands","Featured pictures of landscapes","Featured pictures of coasts","Featured pictures of national parks","Featured pictures of villages"]},
 {id:"art",categories:["Featured pictures of paintings","Featured pictures of sculptures","Featured pictures of the arts","Featured pictures of still lifes","Featured pictures of art"]},
 {id:"transport",categories:["Featured pictures of transport","Featured pictures of aircraft","Featured pictures of rail transport","Featured pictures of ships","Featured pictures of road transport"]},
 {id:"plants",categories:["Featured pictures of plants","Featured pictures of flowers","Featured pictures of trees","Featured pictures of gardens","Featured pictures of forests"]}
];
async function api(params,attempt=0){
 const url=new URL(endpoint);Object.entries({...params,action:"query",format:"json",formatversion:"2",maxlag:"5"}).forEach(([key,value])=>url.searchParams.set(key,value));
 let response,data;
 try{response=await fetch(url,{headers,signal:AbortSignal.timeout(20000)});data=await response.json();}
 catch(error){if(attempt>=3)throw error;await sleep(2000*2**attempt);return api(params,attempt+1);}
 if(response.ok&&!data.error)return data;
 const code=data.error?.code||"HTTP "+response.status;
 if(attempt>=3||!(response.status===429||response.status>=500||code==="maxlag"))throw new Error(code+": "+(data.error?.info||response.statusText));
 const retry=Number(response.headers.get("retry-after"))*1000;
 await sleep(retry>0?Math.min(retry,30000):2000*2**attempt);return api(params,attempt+1);
}
function plain(value){return String(value?.value||"").replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g," ").trim();}
function license(meta){
 const name=plain(meta.LicenseShortName),url=plain(meta.LicenseUrl),value=(name+" "+url).toLowerCase();
 if(/creativecommons\.org\/licenses\/by-sa\//.test(value)||/cc\s*by-sa/.test(value))return "BY-SA";
 if(/creativecommons\.org\/licenses\/by\//.test(value)||/cc\s*by\b/.test(value))return "BY";
 if(/creativecommons\.org\/publicdomain\/zero/.test(value)||/\bcc0\b/.test(value))return "CC0";
 if(/creativecommons\.org\/publicdomain\/mark/.test(value)||/public domain|\bpdm\b/.test(value))return "PDM";
 return "";
}
async function categoryFiles(title,limit=100){
 const found=new Map();let continuation=null,pages=0;
 do{
  const params={generator:"categorymembers",gcmtitle:"Category:"+title,gcmtype:"file",gcmlimit:"50",prop:"imageinfo",iiprop:"url|size|mime|extmetadata"};
  if(continuation)Object.assign(params,continuation);
  const data=await api(params);
  Object.values(data.query?.pages||{}).forEach(page=>{const info=page.imageinfo?.[0];if(info)found.set(String(page.pageid),{title:page.title,info});});
  continuation=data.continue||null;pages++;if(continuation)await sleep(300);
 }while(continuation&&pages<Math.ceil(limit/50));
 return [...found.values()].slice(0,limit);
}
async function subcategories(title){
 const data=await api({list:"categorymembers",cmtitle:"Category:"+title,cmtype:"subcat",cmlimit:"50"});
 return (data.query?.categorymembers||[]).map(row=>row.title.replace(/^Category:/,"")).slice(0,6);
}
function validate(file){
 const x=file.info,meta=x?.extmetadata||{},lic=license(meta);
 if(!x||!String(x.mime||"").startsWith("image/")||/svg|gif/i.test(x.mime)||!lic)return null;
 if(Number(x.width)<1600||Number(x.height)<1000)return null;
 const imageUrl=x.url||"",sourceUrl=x.descriptionshorturl||"",licenseUrl=plain(meta.LicenseUrl);
 if(!/^https:\/\//.test(imageUrl)||!/^https:\/\//.test(sourceUrl)||!/^https:\/\//.test(licenseUrl))return null;
 const artistHtml=String(meta.Artist?.value||""),creatorUrl=(artistHtml.match(/href=["'](https:\/\/[^"']+)["']/i)||[])[1]||"";
 const creator=plain(meta.Artist)||plain(meta.Credit);if(!creator)return null;
 const title=file.title.replace(/^File:/,"");
 const licenseUrl=plain(meta.LicenseUrl),versionMatch=licenseUrl.match(/creativecommons\.org\/licenses\/(?:by-sa|by)\/(\d+(?:\.\d+)?)/i),licenseVersion=plain(meta.LicenseVersion)||(versionMatch?versionMatch[1]:"");
 return {id:String(file.title),theme:"",title,creator:creator.slice(0,180),creatorUrl,imageUrl,thumbnailUrl:imageUrl,sourceUrl,license:lic,licenseVersion,licenseUrl,width:Number(x.width),height:Number(x.height),provider:"Wikimedia Commons",attribution:plain(meta.Credit)||creator};
}
(async()=>{
 const global=new Set(),results=[],catalog={version:1,provider:"Wikimedia Commons",generatedAt:new Date().toISOString(),target:1000,themes:{}};
 for(let index=0;index<themes.length;index++){
  const theme=themes[index],themeFiles=new Map(),categoryResults=[];
  for(const category of theme.categories){
   if(themeFiles.size>=100)break;
   try{
    const files=await categoryFiles(category,100);let valid=0;
    for(const file of files){
     if(themeFiles.size>=100)break;
     const item=validate(file);if(!item)continue;valid++;
     if(!themeFiles.has(item.id)&&!global.has(item.id)){item.theme=theme.id;item.category=category;themeFiles.set(item.id,item);}
    }
    categoryResults.push({category,files:files.length,valid,themeUnique:themeFiles.size});
    if(themeFiles.size<100){
     const subs=await subcategories(category).catch(()=>[]);
     for(const sub of subs.slice(0,4)){
      if(themeFiles.size>=100)break;
      const child=await categoryFiles(sub,50).catch(()=>[]);
      for(const file of child){
       if(themeFiles.size>=100)break;
       const item=validate(file);if(!item)continue;valid++;
       if(!themeFiles.has(item.id)&&!global.has(item.id)){item.theme=theme.id;item.category=sub;themeFiles.set(item.id,item);}
      }
     }
    }
    await sleep(350);
   }catch(error){categoryResults.push({category,error:error.message});}
  }
  for(const [id,item] of themeFiles){global.add(id);catalog.themes[theme.id]??=[];catalog.themes[theme.id].push(item);}
  const row={theme:theme.id,unique:themeFiles.size,target:100,categories:categoryResults};
  results.push(row);process.stdout.write(JSON.stringify({step:index+1,total:10,...row})+"\n");
 }
 const report={provider:"Wikimedia Commons curated Featured Pictures categories",target:1000,globalUnique:global.size,perTheme:results};
 console.log(JSON.stringify(report,null,2));
 if(global.size!==1000||results.some(row=>row.unique!==100)){
  process.exitCode=1;throw new Error("Catalog must contain exactly 100 globally unique images in each of 10 themes; export withheld.");
 }
 const out=path.join(process.cwd(),"artifacts","jigsaw-commons-catalog.json");
 fs.mkdirSync(path.dirname(out),{recursive:true});const payload={...catalog,report};
 fs.writeFileSync(out,JSON.stringify(payload)+"\n");
 const jsOut=path.join(process.cwd(),"games","jigsaw-commons-catalog.js");
 fs.writeFileSync(jsOut,"(function(root){\"use strict\";root.UMJigsawCommonsSeed="+JSON.stringify(payload)+";})(typeof window!==\"undefined\"?window:globalThis);\n");
 console.log("Validated catalog manifest written to "+out+" and "+jsOut);
})().catch(error=>{console.error("Curated Commons audit failed:",error.message);process.exitCode=1;});
