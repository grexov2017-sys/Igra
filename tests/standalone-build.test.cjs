"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {execFileSync}=require("node:child_process");
const root=path.resolve(__dirname,"..");
const out=path.join(root,"dist","Igra-standalone.html");
execFileSync(process.execPath,[path.join(root,"scripts","build-standalone.cjs"),"dist/Igra-standalone.html"],{stdio:"inherit"});
const html=fs.readFileSync(out,"utf8");
const bytes=Buffer.byteLength(html,"utf8");
assert.ok(bytes>2_300_000,"standalone bundle contains the full portal and game runtime");
for(const asset of ["portal-shell.css","games/slovolov.js","portal-shell.js"])assert.ok(html.includes('data-um-bundle="'+asset+'"'),"embedded asset: "+asset);
assert.ok(!/<script\b[^>]*\bsrc=["'](?:portal|games)\//i.test(html),"no required local script files remain");
assert.ok(!/<link\b[^>]*\bhref=["']portal\//i.test(html),"no required local stylesheet remains");
assert.ok(html.includes('content="1"'));
const layerIndex=html.lastIndexOf('<div id="umMafiaLayer"'),bodyClose=html.lastIndexOf("</body>");
assert.ok(layerIndex>0&&layerIndex<bodyClose,"embedded project layer is inside the real document body");
assert.equal((html.match(/id="umMafiaLayer"/g)||[]).length,1,"one embedded project layer");
assert.ok(html.includes('id="umMafiaFrame"'));
assert.ok(html.includes("function openProject(kind)"),"standalone uses the portal embedded-project launcher");
assert.ok(html.includes('openProject("poker")')&&html.includes('openProject("durak")'));
assert.ok(html.includes("PORTAL_COSMETICS.cardBacks")&&html.includes("PORTAL_COSMETICS.tables")&&html.includes("PORTAL_COSMETICS.victories"),"all shop cosmetic catalogs are bundled");
assert.ok(html.includes("function bindVictoryEffects")&&html.includes("um-victory-confetti"),"victory effects are bundled");
assert.ok(html.includes("--um-card-back")&&html.includes("--um-table-bg"),"Mafia card and table themes are bundled");
const order=html.match(/var ORDER=\[([^\]]+)\]/);
assert.ok(order,"32-game catalogue order exists");
assert.equal((order[1].match(/"/g)||[]).length/2,32,"all 32 catalogue games included");
function embedded(id,title,globalName){
 const re=new RegExp('<template id="'+id+'">([A-Za-z0-9+/=]+)<\/template>');
 const m=html.match(re);assert.ok(m,"embedded "+title+" template exists");
 const doc=Buffer.from(m[1],"base64").toString("utf8");
 assert.ok(doc.includes("<title>"+title+"</title>"),title+" document is UTF-8 intact");
 assert.ok(doc.includes(globalName),title+" engine is embedded");
 assert.ok(!/<script\b[^>]*\bsrc=["']engine\.js["']/i.test(doc),title+" has no neighboring engine.js dependency");
 const tags=[...doc.matchAll(/<(?:script|link|img|audio|video|source|iframe)\b[^>]*>/gi)];
 const local=[];
 for(const tag of tags)for(const a of tag[0].matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)){
  if(!/^(?:https?:|data:|blob:|#|mailto:|tel:|javascript:|\/\/)/i.test(a[1]))local.push(a[1]);
 }
 assert.deepEqual(local,[],title+" has no required neighboring files");
 return Buffer.byteLength(doc,"utf8");
}
const pokerBytes=embedded("umMafiaTemplate-poker","Mafia Poker Club","MafiaPokerCore");
const durakBytes=embedded("umMafiaTemplate-durak","Mafia Durak Society","MafiaDurakCore");
const pokerTemplateMatch=html.match(/<template id="umMafiaTemplate-poker">([A-Za-z0-9+/=]+)<\/template>/);
assert.ok(pokerTemplateMatch,"Poker template must be present in standalone");
const pokerTemplate=Buffer.from(pokerTemplateMatch[1],"base64").toString("utf8");
assert.ok(pokerTemplate.includes('data-um-bundle="mafia-webgl-renderer"'),"standalone embeds shared WebGL renderer in Poker");
for(const runtime of ["mafia-dealer-vendor-mafia-three-bundle-js","mafia-dealer-dealer-rig-loader-js","mafia-dealer-dealer-rig-adapter-js","mafia-dealer-dealer-sequence-js","mafia-dealer-dealer-procedural-clips-js","mafia-dealer-dealer-rig-runtime-js","mafia-dealer-dealer-rig-scene-js","mafia-dealer-dealer-game-integration-js"])assert.ok(pokerTemplate.includes('data-um-bundle="'+runtime+'"'),"Poker embeds "+runtime);
assert.ok(pokerTemplate.includes("window.__UMDealerAssetPayload"),"Poker embeds local GLB byte payloads");
for(const asset of ["businesswoman-02.glb","female-idle.glb","female-talk.glb","female-thoughtful.glb","female-walk.glb"])assert.ok(pokerTemplate.includes(asset),"Poker embeds its model and animation files");
assert.ok(pokerTemplate.includes("URL.createObjectURL"),"Poker maps embedded GLB bytes to local blob URLs");

assert.ok(pokerTemplate.includes("webglcontextlost")&&pokerTemplate.includes("visibilitychange"),"Poker renderer handles context loss and visibility lifecycle");
assert.ok(pokerTemplate.includes("post(s,sb,10);post(s,bb,20);s.currentBet=s.players[bb].bet;"),"standalone embeds the short-big-blind preflop price fix");
assert.ok(!pokerTemplate.includes('s.street="preflop";s.currentBet=20;s.minRaise=20'),"standalone must not retain the fixed 20-chip preflop call price");
assert.ok(pokerTemplate.includes("const epoch=gameEpoch;aiTimer=setTimeout(()=>{\nif(epoch!==gameEpoch)return;"),"standalone prevents stale Poker AI callbacks after reset");
assert.ok(pokerTemplate.includes("function newHand(){\ngameEpoch++;if(aiTimer){clearTimeout(aiTimer);aiTimer=0;}busy=false;"),"standalone cancels Poker AI timer on new hand");
assert.ok(pokerTemplate.includes("function reset(){gameEpoch++;if(aiTimer){clearTimeout(aiTimer);aiTimer=0;}busy=false;"),"standalone cancels Poker AI timer on reset");
assert.ok(pokerTemplate.includes("gameEpoch=0,aiTimer=0,handTimer=0;"),"standalone initializes independent Poker AI and hand animation timers");
assert.ok(pokerTemplate.includes("if(handTimer){clearTimeout(handTimer);handTimer=0;}"),"standalone replaces stale Poker hand animation timeouts");
assert.ok(pokerTemplate.includes('handTimer=setTimeout(()=>{stage.classList.remove("hand-action");handTimer=0;},680);'),"standalone clears the current Poker hand animation timeout");
const durakTemplateMatch=html.match(/<template id="umMafiaTemplate-durak">([A-Za-z0-9+/=]+)<\/template>/);
assert.ok(durakTemplateMatch,"Durak template must be present in standalone");
const durakTemplate=Buffer.from(durakTemplateMatch[1],"base64").toString("utf8");
assert.ok(durakTemplate.includes('data-um-bundle="mafia-webgl-renderer"'),"standalone embeds shared WebGL renderer in Durak");
for(const runtime of ["mafia-dealer-vendor-mafia-three-bundle-js","mafia-dealer-dealer-rig-loader-js","mafia-dealer-dealer-rig-adapter-js","mafia-dealer-dealer-sequence-js","mafia-dealer-dealer-procedural-clips-js","mafia-dealer-dealer-rig-runtime-js","mafia-dealer-dealer-rig-scene-js","mafia-dealer-dealer-game-integration-js"])assert.ok(durakTemplate.includes('data-um-bundle="'+runtime+'"'),"Durak embeds "+runtime);
assert.ok(durakTemplate.includes("window.__UMDealerAssetPayload"),"Durak embeds local GLB byte payloads");
for(const asset of ["female-party-01.glb","female-idle.glb","female-talk.glb","female-thoughtful.glb","female-walk.glb"])assert.ok(durakTemplate.includes(asset),"Durak embeds its model and animation files");
assert.ok(durakTemplate.includes("URL.createObjectURL"),"Durak maps embedded GLB bytes to local blob URLs");

assert.ok(durakTemplate.includes("gameEpoch=0,aiTimer=0,handTimer=0;"),"standalone initializes independent Durak AI and hand animation timers");
assert.ok(durakTemplate.includes("gameEpoch++;if(aiTimer){clearTimeout(aiTimer);aiTimer=0;}"),"standalone embeds Durak AI timer cancellation on restart");
assert.ok(durakTemplate.includes("const epoch=gameEpoch;aiTimer=setTimeout(()=>{\nif(epoch!==gameEpoch)return;"),"standalone prevents stale AI callbacks from acting in a new game");
assert.ok(durakTemplate.includes("if(handTimer){clearTimeout(handTimer);handTimer=0;}"),"standalone replaces stale Durak hand animation timeouts");
assert.ok(durakTemplate.includes('handTimer=setTimeout(()=>{stage.classList.remove("hand-action");handTimer=0;},680);'),"standalone clears the current Durak hand animation timeout");
assert.equal((pokerTemplate.match(/handTimer=setTimeout\(/g)||[]).length,1,"standalone Poker has one owned hand-animation timeout");
assert.equal((durakTemplate.match(/handTimer=setTimeout\(/g)||[]).length,1,"standalone Durak has one owned hand-animation timeout");
const tags=[...html.matchAll(/<(?:script|link|img|audio|video|source|iframe)\b[^>]*>/gi)];
const local=[];
for(const m of tags)for(const a of m[0].matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)){
 const u=a[1];if(!/^(?:https?:|data:|blob:|#|mailto:|tel:|javascript:|\/\/)/i.test(u))local.push(u);
}
assert.deepEqual(local,[],"no neighboring local files required by bundled portal");
console.log("Standalone build test: "+bytes+" bytes; 32 portal games; Mafia Poker ("+pokerBytes+" bytes) and Durak ("+durakBytes+" bytes) embedded; no required neighboring files.");
