"use strict";
const THEMES = {
 nature:["nature landscape","forest mountains lake"],animals:["wildlife animals","birds mammals reptiles"],
 sea:["underwater ocean coral reef","marine life fish sea turtle"],space:["space nebula galaxy","astronomy planets moon"],
 cities:["cityscape skyline","historic city street"],architecture:["architecture buildings","historic architecture monument"],
 travel:["islands scenic landscape","mountain lake national park"],art:["fine art painting","public domain painting"],
 transport:["bridges trains aircraft","ships boats railway"],plants:["plants flowers botanical","trees forest garden"]
};
const ALLOWED = new Set(["cc0","pdm","by","by-sa"]);
async function main(){
 const report=[];
 for(const [theme,queries] of Object.entries(THEMES)){
  let usable=0,pages=0,rateLimited=false;
  for(const q of queries){
   const params=new URLSearchParams({q,license:"cc0,pdm,by,by-sa",license_type:"commercial,modification",size:"large",aspect_ratio:"wide",extension:"jpg,jpeg,png,webp",filter_dead:"true",mature:"false",page_size:"10"});
   let response;
   try{response=await fetch("https://api.openverse.org/v1/images/?"+params.toString(),{headers:{"User-Agent":"UmnyMozg-GameAssetMirror/1.0 (https://github.com/grexov2017-sys/Igra)","Accept":"application/json"}});}
   catch(error){process.stderr.write("Openverse preflight network warning for "+theme+": "+error.message+"\\n");continue;}
   if(response.status===429){rateLimited=true;process.stderr.write("Openverse preflight rate-limited for "+theme+"; the mirror will retry with backoff.\\n");break;}
   if(!response.ok){process.stderr.write("Openverse preflight warning for "+theme+": HTTP "+response.status+"\\n");continue;}
   const data=await response.json();pages+=Number(data.page_count||0);
   usable+=(data.results||[]).filter(x=>ALLOWED.has(String(x.license||"").toLowerCase())&&Number(x.width)>=1200&&Number(x.height)>=800&&x.mature!==true&&x.creator&&x.license_version&&String(x.license_url||"").startsWith("https://")&&String(x.foreign_landing_url||"").startsWith("https://")&&String(x.url||"").startsWith("https://")).length;
   if(usable>=1)break;
  }
  report.push({theme,usable,pages,rateLimited});
  process.stdout.write(theme+": "+usable+" attributable high-resolution candidates; "+pages+" pages checked"+(rateLimited?" (rate-limited; deferred to mirror)":"")+"\\n");
  if(!usable&&!rateLimited)throw new Error("No suitable Openverse image found for theme "+theme);
 }
 process.stdout.write("Openverse preflight completed for "+report.length+" themes; rate-limited themes are deferred to the mirror.\\n");
}
main().catch(error=>{console.error(error.message||error);process.exitCode=1;});
