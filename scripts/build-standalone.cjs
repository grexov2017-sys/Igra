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
let portal=read("portal/portal-shell.js");
const openEmbedded='function openEmbeddedMafia(kind){var layer=D.getElementById("umMafiaLayer"),frame=D.getElementById("umMafiaFrame"),tpl=D.getElementById("umMafiaTemplate-"+kind);if(!layer||!frame||!tpl){if(W.toast)W.toast("Отдельный проект пока недоступен.");return;}var bin=atob(tpl.textContent.trim()),bytes=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);frame.srcdoc=new TextDecoder("utf-8").decode(bytes);frame.title=kind==="poker"?"Mafia Poker Club":"Mafia Durak Society";layer.hidden=false;}';
portal=portal.replace("var W=window,D=document;","var W=window,D=document;"+openEmbedded);
portal=portal.replace('W.location.href="projects/mafia-poker-club/index.html";','openEmbeddedMafia("poker");');
portal=portal.replace('W.location.href="projects/mafia-durak-society/index.html";','openEmbeddedMafia("durak");');
if(portal.includes('W.location.href="projects/mafia-poker-club/index.html"')||portal.includes('W.location.href="projects/mafia-durak-society/index.html"'))throw new Error("Mafia project links were not embedded");
portal=portal.replace(/<\/script/gi,"<\\/script");
replaceOne(/<link\b[^>]*href=["']portal\/portal-shell\.css["'][^>]*>/i,
 '<style data-um-bundle="portal-shell.css">\n'+css+'\n</style>',"portal stylesheet");
replaceOne(/<script\b[^>]*src=["']games\/slovolov\.js["'][^>]*>\s*<\/script\s*>/i,
 '<script data-um-bundle="games/slovolov.js">\n'+slovolov+'\n</script>',"Slovolov script");
replaceOne(/<script\b[^>]*src=["']portal\/portal-shell\.js["'][^>]*>\s*<\/script\s*>/i,
 '<script data-um-bundle="portal-shell.js">\n'+portal+'\n</script>',"portal script");
html=html.replace("</head>","<meta name=\"um-standalone-build\" content=\"1\">\n<style id=\"um-mafia-embed-style\">.um-mafia-layer[hidden]{display:none!important}.um-mafia-layer{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;background:#080e0b;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}.um-mafia-close{min-height:48px;padding:8px 14px;border:0;border-bottom:1px solid #e5b85c55;background:#14251c;color:#f7f4e9;font:700 14px system-ui}.um-mafia-frame{display:block;flex:1;width:100%;height:100%;min-height:0;border:0;background:#111}</style>\n</head>");
const layer='<div id="umMafiaLayer" class="um-mafia-layer" hidden><button id="umMafiaClose" class="um-mafia-close" type="button" aria-label="Вернуться в портал">← В портал</button><iframe id="umMafiaFrame" class="um-mafia-frame" title="Дополнительная игра" sandbox="allow-scripts allow-same-origin"></iframe></div>';
const templates='<template id="umMafiaTemplate-poker">'+Buffer.from(poker,"utf8").toString("base64")+'</template><template id="umMafiaTemplate-durak">'+Buffer.from(durak,"utf8").toString("base64")+'</template>';
const closeScript='<script>(function(){var l=document.getElementById("umMafiaLayer"),f=document.getElementById("umMafiaFrame"),b=document.getElementById("umMafiaClose");if(b)b.addEventListener("click",function(){l.hidden=true;f.srcdoc="";});})();</script>';
replaceOne(/<\/body\s*>/i,layer+templates+closeScript+"\n</body>","embedded Mafia projects");
const out=process.argv[2]||"dist/Igra-standalone.html";
const dest=path.resolve(root,out);
fs.mkdirSync(path.dirname(dest),{recursive:true});
fs.writeFileSync(dest,html,"utf8");
console.log("Standalone distribution built: "+path.relative(root,dest)+" ("+Buffer.byteLength(html,"utf8")+" bytes; 32 games + separate Poker + Durak).");
