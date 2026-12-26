"use strict";
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const crypto=require("node:crypto");
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
function extractFunction(source,name){
 const marker="function "+name+"(";
 const start=source.indexOf(marker);
 if(start<0)throw new Error("Missing generator: "+name);
 const open=source.indexOf("{",start);
 let depth=0,quote="",escape=false,line=false,block=false;
 for(let i=open;i<source.length;i++){
  const c=source[i],n=source[i+1];
  if(line){if(c==="\n")line=false;continue;}
  if(block){if(c==="*"&&n==="/"){block=false;i++;}continue;}
  if(quote){if(escape){escape=false;continue;}if(c==="\\"){escape=true;continue;}if(c===quote)quote="";continue;}
  if(c==="/"&&n==="/"){line=true;i++;continue;}
  if(c==="/"&&n==="*"){block=true;i++;continue;}
  if(c===String.fromCharCode(39)||c===String.fromCharCode(34)||c===String.fromCharCode(96)){quote=c;continue;}
  if(c==="{")depth++;
  else if(c==="}"&&--depth===0)return source.slice(start,i+1);
 }
 throw new Error("Unbalanced generator: "+name);
}
function loadFunction(source,name){
 const sandbox={};
 vm.runInNewContext(extractFunction(source,name)+"\nglobalThis.__render="+name+";",sandbox);
 return sandbox.__render;
}
function writeAsset(relative,content){
 const file=path.join(root,relative);
 fs.mkdirSync(path.dirname(file),{recursive:true});
 fs.writeFileSync(file,content,"utf8");
 return crypto.createHash("sha256").update(content).digest("hex");
}
const puzzleSource=read("games/jigsaw-catalog.js");
const patternSource=read("Hello World.html");
const puzzleSvg=loadFunction(puzzleSource,"generatedPuzzleSvg");
const patternSvg=loadFunction(patternSource,"patternObjectSvg");
const themes=["nature","animals","sea","space","cities","architecture","travel","art","transport","plants"];
const patternTypes=["crown","compass","diamond","watch","butterfly","knight","car","camera","ship","lantern","balloon","coffee","sunflower","gift","owl","shell","guitar","rocket","telescope","key","trophy"];
const manifest={version:1,generatedAt:new Date().toISOString(),license:"MIT",licenseUrl:"https://opensource.org/license/mit",creator:"Умный мозг — оригинальные процедурные SVG-иллюстрации",puzzles:{count:0,themes:{}},patterns:{count:0,types:{}}};
for(const theme of themes){
 manifest.puzzles.themes[theme]=[];
 for(let level=0;level<100;level++){
  const svg=puzzleSvg(theme,level);
  if(!svg.startsWith("<svg")||!svg.includes('viewBox="0 0 1200 800"'))throw new Error("Invalid puzzle SVG "+theme+"/"+level);
  const rel="assets/generated-art/puzzles/"+theme+"/"+String(level+1).padStart(3,"0")+".svg";
  const hash=writeAsset(rel,svg);
  manifest.puzzles.themes[theme].push({level:level+1,path:rel,sha256:hash});
  manifest.puzzles.count++;
 }
}
for(const type of patternTypes){
 const raw=patternSvg(type,0);
 const svg=raw.replace("<svg viewBox","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"160\" height=\"160\" viewBox");
 if(!svg.startsWith("<svg")||!svg.includes("viewBox=\"0 0 80 80\""))throw new Error("Invalid pattern SVG "+type);
 const rel="assets/generated-art/patterns/"+type+".svg";
 const hash=writeAsset(rel,svg);
 manifest.patterns.types[type]={path:rel,sha256:hash};
 manifest.patterns.count++;
}
writeAsset("assets/generated-art/manifest.json",JSON.stringify(manifest,null,2)+"\n");
if(manifest.puzzles.count!==1000||manifest.patterns.count!==21)throw new Error("Generated art counts are wrong");
console.log("Generated server-hosted artwork: "+manifest.puzzles.count+" puzzle SVGs + "+manifest.patterns.count+" reusable pattern SVG templates; manifest SHA-256 tracked.");
