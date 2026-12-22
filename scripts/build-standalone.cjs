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
const css=read("portal/portal-shell.css").replace(/<\\/style/gi,"<\\\\/style");
const slovolov=read("games/slovolov.js").replace(/<\\/script/gi,"<\\\\/script");
const portal=read("portal/portal-shell.js").replace(/<\\/script/gi,"<\\\\/script");
replaceOne(/<link\\b[^>]*href=["']portal\\/portal-shell\\.css["'][^>]*>/i,
 '<style data-um-bundle="portal-shell.css">\\n'+css+'\\n</style>',"portal stylesheet");
replaceOne(/<script\\b[^>]*src=["']games\\/slovolov\\.js["'][^>]*>\\s*<\\/script\\s*>/i,
 '<script data-um-bundle="games/slovolov.js">\\n'+slovolov+'\\n</script>',"Slovolov script");
replaceOne(/<script\\b[^>]*src=["']portal\\/portal-shell\\.js["'][^>]*>\\s*<\\/script\\s*>/i,
 '<script data-um-bundle="portal-shell.js">\\n'+portal+'\\n</script>',"portal script");
html=html.replace("</head>","<meta name=\\"um-standalone-build\\" content=\\"1\\">\\n</head>");
if(html.includes("umMafiaLayer")||html.includes("umMafiaFrame"))throw new Error("Removed card-game iframe must not be present");
if(html.includes("Mafia Poker Club")||html.includes("Mafia Durak Society"))throw new Error("Card-game projects must not be embedded");
const out=process.argv[2]||"dist/Igra-standalone.html";
const dest=path.resolve(root,out);
fs.mkdirSync(path.dirname(dest),{recursive:true});
fs.writeFileSync(dest,html,"utf8");
console.log("Standalone distribution built: "+path.relative(root,dest)+" ("+Buffer.byteLength(html,"utf8")+" bytes; 32 portal games; no Poker/Durak).");
