"use strict";
const THEMES = {
  nature:"nature landscape forest mountains",
  animals:"wildlife animals mammals birds",
  sea:"underwater ocean coral reef marine life",
  space:"space astronomy nebula galaxy planets",
  cities:"cityscape skyline historic city",
  architecture:"architecture buildings landmarks",
  travel:"islands scenic travel landscape",
  art:"fine art painting public domain",
  transport:"bridges trains aircraft ships",
  plants:"plants flowers botanical garden"
};
const ALLOWED = new Set(["cc0","pdm","by","by-sa"]);
async function main(){
  const report=[];
  for(const [theme,q] of Object.entries(THEMES)){
    const params=new URLSearchParams({q,license:"cc0,pdm,by,by-sa",license_type:"commercial,modification",size:"large",aspect_ratio:"wide",extension:"jpg,jpeg,png,webp",filter_dead:"true",mature:"false",page_size:"20"});
    const response=await fetch("https://api.openverse.org/v1/images/?"+params.toString(),{headers:{"User-Agent":"UmnyMozg-GameAssetMirror/1.0 (https://github.com/grexov2017-sys/Igra)","Accept":"application/json"}});
    if(!response.ok)throw new Error("Openverse preflight "+theme+" failed: HTTP "+response.status);
    const data=await response.json();
    const usable=(data.results||[]).filter(x=>ALLOWED.has(String(x.license||"").toLowerCase())&&Number(x.width)>=1200&&Number(x.height)>=800&&x.mature!==true&&x.creator&&x.license_version&&x.license_url&&x.foreign_landing_url&&String(x.url||"").startsWith("https://"));
    report.push({theme,usable:usable.length,pageCount:data.page_count||0});
    process.stdout.write(theme+": "+usable.length+" usable candidates on first page; "+(data.page_count||0)+" pages\\n");
    if(!usable.length)throw new Error("Openverse returned no sufficiently large, attributable commercial-use images for theme "+theme);
  }
  process.stdout.write("Openverse preflight passed for "+report.length+" themes\\n");
}
main().catch(error=>{console.error(error.message||error);process.exitCode=1;});
