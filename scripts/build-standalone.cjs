"use strict";
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
let html=read("Hello World.html");
function replaceOne(re,replacement,label){
 const matches=html.match(re)||[];
 if(matches.length!==1)throw new Error(label+": expected exactly one reference, found "+matches.length);
 html=html.replace(re,replacement);
}
const css=read("portal/portal-shell.css").replace(/<\/style/gi,"<\\/style");
const slovolov=read("games/slovolov.js").replace(/<\/script/gi,"<\\/script");
const poker=read("projects/mafia-poker-club/index.html");
const durak=read("projects/mafia-durak-society/index.html");
const mafiaRenderer=read("projects/mafia-shared/webgl-renderer.js").replace(/<\/script/gi,"<\\/script");
const mafiaDealerRuntime=[
 ["vendor/mafia-three.bundle.js",read("projects/mafia-shared/vendor/mafia-three.bundle.js")],
 ["dealer-rig-loader.js",read("projects/mafia-shared/dealer-rig-loader.js")],
 ["dealer-rig-adapter.js",read("projects/mafia-shared/dealer-rig-adapter.js")],
 ["dealer-sequence.js",read("projects/mafia-shared/dealer-sequence.js")],
 ["dealer-procedural-clips.js",read("projects/mafia-shared/dealer-procedural-clips.js")],
 ["dealer-rig-runtime.js",read("projects/mafia-shared/dealer-rig-runtime.js")],
 ["dealer-rig-scene.js",read("projects/mafia-shared/dealer-rig-scene.js")],
 ["dealer-game-integration.js",read("projects/mafia-shared/dealer-game-integration.js")]
];
const dealerClips=["female-idle.glb","female-talk.glb","female-thoughtful.glb","female-walk.glb"];
const rendererRef=/<script\b[^>]*src=["']\.\.\/mafia-shared\/webgl-renderer\.js["'][^>]*>\s*<\/script\s*>/i;
function inlineMafiaRenderer(doc,label){const hits=doc.match(rendererRef)||[];if(hits.length!==1)throw new Error(label+": expected one shared Mafia renderer reference, found "+hits.length);return doc.replace(rendererRef,()=>'<script data-um-bundle="mafia-webgl-renderer">\n'+mafiaRenderer+'\n</script>');}
const pokerEmbedded=inlineMafiaDealerRuntime(inlineMafiaRenderer(poker,"Poker"),"Poker");
const durakEmbedded=inlineMafiaDealerRuntime(inlineMafiaRenderer(durak,"Durak"),"Durak");
if(/<script\b[^>]*\bsrc=["']engine\.js["']/i.test(poker+durak))throw new Error("Mafia app engine must be inlined before bundling");
function inlineMafiaDealerRuntime(doc,label){
 for(const [file,source] of mafiaDealerRuntime){
  const escaped=file.replace(/\./g,"\\.");
  const re=new RegExp("<script\\b[^>]*src=[\"']\\.\\.\\/mafia-shared\\/"+escaped+"[\"'][^>]*>\\s*<\\/script\\s*>","i");
  const hits=doc.match(re)||[];
  if(hits.length!==1)throw new Error(label+": expected one shared dealer runtime reference for "+file+", found "+hits.length);
  const replacement='<script data-um-bundle="mafia-dealer-'+file.replace(/[^a-z0-9]+/gi,"-")+'">\n'+source.replace(/<\/script/gi,"<\\/script")+'\n</script>';
  doc=doc.replace(re,()=>replacement);
 }
 const model=label==="Poker"?"businesswoman-02.glb":"female-party-01.glb";
 const files=[model].concat(dealerClips),payload={};
 for(const file of files)payload["assets/source-candidates/"+file]=fs.readFileSync(path.join(root,"projects/mafia-shared/assets/source-candidates",file)).toString("base64");
 const payloadScript='<script data-um-bundle="mafia-dealer-assets">window.__UMDealerAssetPayload='+JSON.stringify(payload)+';</script>';
 const head=doc.match(/<head\b[^>]*>/i);
 if(!head)throw new Error(label+": head element missing for dealer asset payload");
 return doc.replace(head[0],head[0]+"\n"+payloadScript);
}
const portal=read("portal/portal-shell.js").replace(/<\/script/gi,"<\\/script");
if(!portal.includes("function openProject(kind)")||!portal.includes("tpl.innerHTML"))throw new Error("Portal embedded-project launcher is incomplete");
replaceOne(/<link\b[^>]*href=["']portal\/portal-shell\.css["'][^>]*>/i,
 '<style data-um-bundle="portal-shell.css">\n'+css+'\n</style>',"portal stylesheet");
replaceOne(/<script\b[^>]*src=["']games\/slovolov\.js["'][^>]*>\s*<\/script\s*>/i,
 '<script data-um-bundle="games/slovolov.js">\n'+slovolov+'\n</script>',"Slovolov script");
replaceOne(/<script\b[^>]*src=["']portal\/portal-shell\.js["'][^>]*>\s*<\/script\s*>/i,
 '<script data-um-bundle="portal-shell.js">\n'+portal+'\n</script>',"portal script");
html=html.replace("</head>","<meta name=\"um-standalone-build\" content=\"1\">\n</head>");
if(!html.includes('id="umMafiaLayer"')||!html.includes('id="umMafiaFrame"'))throw new Error("Main portal must provide the embedded project layer");
const templates='<template id="umMafiaTemplate-poker">'+Buffer.from(pokerEmbedded,"utf8").toString("base64")+'</template><template id="umMafiaTemplate-durak">'+Buffer.from(durakEmbedded,"utf8").toString("base64")+'</template>';
const bodyClose=html.lastIndexOf("</body>");if(bodyClose<0)throw new Error("Main HTML body close missing");html=html.slice(0,bodyClose)+templates+"\n"+html.slice(bodyClose);
const out=process.argv[2]||"dist/Igra-standalone.html";
const dest=path.resolve(root,out);
fs.mkdirSync(path.dirname(dest),{recursive:true});
fs.writeFileSync(dest,html,"utf8");
console.log("Standalone distribution built: "+path.relative(root,dest)+" ("+Buffer.byteLength(html,"utf8")+" bytes; 32 games + separate Poker + Durak).");
