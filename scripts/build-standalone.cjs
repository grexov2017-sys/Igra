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
if(/<script\b[^>]*\bsrc=["']engine\.js["']/i.test(poker+durak))throw new Error("Mafia app engine must be inlined before bundling");
const portal=read("portal/portal-shell.js").replace(/<\/script/gi,"<\\/script");
if(!portal.includes("function openProject(kind)")||!portal.includes("tpl.innerHTML"))throw new Error("Portal embedded-project launcher is incomplete");
replaceOne(/<link\b[^>]*href=["']portal\/portal-shell\.css["'][^>]*>/i,
 '<style data-um-bundle="portal-shell.css">\n'+css+'\n</style>',"portal stylesheet");
replaceOne(/<script\b[^>]*src=["']games\/slovolov\.js["'][^>]*>\s*<\/script\s*>/i,
 '<script data-um-bundle="games/slovolov.js">\n'+slovolov+'\n</script>',"Slovolov script");
replaceOne(/<script\b[^>]*src=["']portal\/portal-shell\.js["'][^>]*>\s*<\/script\s*>/i,
 '<script data-um-bundle="portal-shell.js">\n'+portal+'\n</script>',"portal script");
html=html.replace("</head>","<meta name=\"um-standalone-build\" content=\"1\">\n</head>");
const layer='<div id="umMafiaLayer" class="um-mafia-layer" hidden><button id="umMafiaClose" class="um-mafia-close" type="button" aria-label="Вернуться в портал">← В портал</button><iframe id="umMafiaFrame" class="um-mafia-frame" title="Дополнительная игра" sandbox="allow-scripts allow-same-origin"></iframe></div>';
const templates='<template id="umMafiaTemplate-poker">'+Buffer.from(poker,"utf8").toString("base64")+'</template><template id="umMafiaTemplate-durak">'+Buffer.from(durak,"utf8").toString("base64")+'</template>';
const bodyClose=html.lastIndexOf("</body>");if(bodyClose<0)throw new Error("Main HTML body close missing");html=html.slice(0,bodyClose)+layer+templates+"\n"+html.slice(bodyClose);
const out=process.argv[2]||"dist/Igra-standalone.html";
const dest=path.resolve(root,out);
fs.mkdirSync(path.dirname(dest),{recursive:true});
fs.writeFileSync(dest,html,"utf8");
console.log("Standalone distribution built: "+path.relative(root,dest)+" ("+Buffer.byteLength(html,"utf8")+" bytes; 32 games + separate Poker + Durak).");
