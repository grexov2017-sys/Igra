"use strict";
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const escapeScript=s=>s.replace(/<\/script/gi,"<\\/script");
function replaceRequired(source,pattern,replacement,label){
 const out=source.replace(pattern,replacement);
 if(out===source)throw new Error("Could not inline "+label);
 return out;
}
function inlineProject(name){
 const base="projects/"+name+"/";
 let html=read(base+"index.html");
 const engine=escapeScript(read(base+"engine.js"));
 html=replaceRequired(html,/<script\b[^>]*src=["']engine\.js["'][^>]*>\s*<\/script>/i,
  "<script>\n"+engine+"\n</script>",name+" engine");
 if(/<script\b[^>]*\bsrc=/i.test(html))throw new Error(name+" still has an external script dependency");
 if(/<link\b[^>]*\bhref=["'](?!data:)/i.test(html))throw new Error(name+" still has an external stylesheet dependency");
 return html;
}
let html=read("Hello World.html");
const portalCss=read("portal/portal-shell.css");
const portalJs=escapeScript(read("portal/portal-shell.js"));
const wordsearchJs=escapeScript(read("games/slovolov.js"));
html=replaceRequired(html,/<link\b(?=[^>]*href=["']portal\/portal-shell\.css["'])[^>]*>/i,
 "<style id=\"um-portal-shell-inline\">\n"+portalCss+"\n</style>","portal CSS");
html=replaceRequired(html,/<script\b(?=[^>]*src=["']games\/slovolov\.js["'])[^>]*>\s*<\/script>/i,
 "<script>\n"+wordsearchJs+"\n</script>","Wordsearch engine");
html=replaceRequired(html,/<script\b(?=[^>]*src=["']portal\/portal-shell\.js["'])[^>]*>\s*<\/script>/i,
 "<script>\n"+portalJs+"\n</script>","portal shell");
const poker=Buffer.from(inlineProject("mafia-poker-club"),"utf8").toString("base64");
const durak=Buffer.from(inlineProject("mafia-durak-society"),"utf8").toString("base64");
const embedded="<div id=\"umMafiaLayer\" class=\"um-mafia-layer\" hidden>"+
"<button id=\"umMafiaClose\" class=\"um-mafia-close\" type=\"button\" aria-label=\"Закрыть дополнительную игру\">Закрыть ✕</button>"+
"<iframe id=\"umMafiaFrame\" class=\"um-mafia-frame\" title=\"Дополнительная игра\" sandbox=\"allow-scripts allow-same-origin\"></iframe></div>"+
"<script type=\"application/octet-stream\" id=\"umMafiaTemplate-poker\">"+poker+"</script>"+
"<script type=\"application/octet-stream\" id=\"umMafiaTemplate-durak\">"+durak+"</script>";
const bodyClose=html.lastIndexOf("</body>");if(bodyClose<0)throw new Error("Main HTML body close missing");html=html.slice(0,bodyClose)+embedded+"\n"+html.slice(bodyClose);
const externalScripts=[...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map(m=>m[1]);
const localLinks=[...html.matchAll(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi)].map(m=>m[1]).filter(x=>!/^https?:|^data:/i.test(x));
if(externalScripts.length)throw new Error("Standalone HTML has external script references: "+externalScripts.join(", "));
if(localLinks.length)throw new Error("Standalone HTML has local stylesheet dependencies: "+localLinks.join(", "));
if(!html.includes("umMafiaTemplate-poker")||!html.includes("umMafiaTemplate-durak"))throw new Error("Mafia project templates missing");
const out=path.join(root,"dist","Igra-standalone.html");
fs.mkdirSync(path.dirname(out),{recursive:true});
fs.writeFileSync(out,html,"utf8");
console.log("Built "+path.relative(root,out)+" ("+Buffer.byteLength(html,"utf8")+" bytes); 32 portal games plus embedded Mafia Poker Club and Mafia Durak Society; no required neighboring CSS/JS files.");
