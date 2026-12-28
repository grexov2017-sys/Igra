"use strict";
const fs=require("node:fs");
const vm=require("node:vm");
const {spawnSync}=require("node:child_process");

function verifyInlineScripts(html,fileLabel) {
  const file=fileLabel||"standalone.html";
  const re=/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  let match,index=0,checked=0,skipped=0;
  while((match=re.exec(html))){
    index++;
    const attrs=match[1]||"",code=match[2]||"";
    if(/\bsrc\s*=/i.test(attrs)){skipped++;continue;}
    const tm=attrs.match(/\btype\s*=\s*["']([^"']+)["']/i);
    const type=tm?tm[1].trim().toLowerCase():"text/javascript";
    if(["text/plain","application/json","application/ld+json","importmap","speculationrules"].includes(type)){skipped++;continue;}
    if(!/^(?:text|application)\/(?:java|ecma)script$/.test(type)&&type!=="module"){skipped++;continue;}
    const im=attrs.match(/\bid=["']([^"']+)/i);
    const label=file+" inline <script> #"+index+(im?" id="+im[1]:"");
    if(type==="module"){
      const result=spawnSync(process.execPath,["--check","--input-type=module"],{input:code,encoding:"utf8"});
      if(result.status!==0)throw new SyntaxError(label+": "+(result.stderr||result.stdout||"module syntax check failed"));
    }else{
      try{new vm.Script(code,{filename:label,displayErrors:true});}
      catch(error){throw new Error(label+": "+error.message+"; attrs="+JSON.stringify(attrs)+"; prefix="+JSON.stringify(code.slice(0,160))+"; codes="+JSON.stringify([...code.slice(0,24)].map(ch=>ch.charCodeAt(0))),{cause:error});}
    }
    checked++;
  }
  if(!checked)throw new Error("No inline JavaScript blocks were syntax-checked in "+file);
  const summary={file,checked,skipped,total:checked+skipped};
  console.log("INLINE_SCRIPT_SYNTAX_OK "+JSON.stringify(summary));
  return summary;
}

module.exports=verifyInlineScripts;
if(require.main===module){
  const file=process.argv[2]||"dist/Igra-standalone.html";
  verifyInlineScripts(fs.readFileSync(file,"utf8"),file);
}
