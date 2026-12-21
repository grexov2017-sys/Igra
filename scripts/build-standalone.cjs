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
let portal=read("portal/portal-shell.js");
portal=portal.replace('W.location.href="projects/mafia-poker-club/index.html";','if(W.toast)W.toast("Mafia Poker Club будет включён после отдельной приёмки.");');
portal=portal.replace('W.location.href="projects/mafia-durak-society/index.html";','if(W.toast)W.toast("Mafia Durak Society будет включён после отдельной приёмки.");');
if(portal.includes('W.location.href="projects/mafia-poker-club/index.html"')||portal.includes('W.location.href="projects/mafia-durak-society/index.html"'))throw new Error("separate-project local links were not converted to offline notices");
portal=portal.replace(/<\/script/gi,"<\\/script");
replaceOne(/<link\b[^>]*href=["']portal\/portal-shell\.css["'][^>]*>/i,
 '<style data-um-bundle="portal-shell.css">\n'+css+'\n</style>',"portal stylesheet");
replaceOne(/<script\b[^>]*src=["']games\/slovolov\.js["'][^>]*>\s*<\/script\s*>/i,
 '<script data-um-bundle="games/slovolov.js">\n'+slovolov+'\n</script>',"Slovolov script");
replaceOne(/<script\b[^>]*src=["']portal\/portal-shell\.js["'][^>]*>\s*<\/script\s*>/i,
 '<script data-um-bundle="portal-shell.js">\n'+portal+'\n</script>',"portal script");
html=html.replace("</head>","<meta name=\"um-standalone-build\" content=\"candidate\">\n</head>");
const out=process.argv[2]||"dist/Igra-standalone-candidate.html";
const dest=path.resolve(root,out);
fs.mkdirSync(path.dirname(dest),{recursive:true});
fs.writeFileSync(dest,html,"utf8");
console.log("Standalone candidate built: "+path.relative(root,dest)+" ("+Buffer.byteLength(html,"utf8")+" bytes)");
