"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const manifest={
 version:1,buildId:"um-assets-manifest-v1",
 images:{board:{path:"assets/images/games/board.svg"},unsafe:{path:"https://invalid.example/image.png"},traversal:{path:"assets/images/../../outside.png"}},
 audio:{
  music:{menu:{path:"assets/audio/music/menu/theme.mp3"}},
  victory:{default:{path:"assets/audio/music/victory/win.mp3"}},
  sfx:{click:{path:"assets/audio/sfx/click.mp3"}}
 },
 games:{chess:{images:[{path:"assets/images/games/board.svg",required:true}],audio:["assets/audio/music/gameplay/chess-loop.mp3"],music:"menu",victory:"default",requiredFiles:["vendor/three.module.js"]}},
 licenses:[]
};
const played=[];
class FakeImage {set src(value){this._src=value;setTimeout(()=>this.onload&&this.onload(),0);}get src(){return this._src;}}
class FakeAudio {
 constructor(src){this.src=src||"";this.preload="";this.loop=false;this.volume=1;this.currentTime=0;this.paused=true;played.push(this);}
 play(){this.paused=false;return Promise.resolve();}
 pause(){this.paused=true;}
 addEventListener(name,fn){if(name==="ended")this.onended=fn;}
 finish(){this.paused=true;if(this.onended)this.onended();}
}
const window={
 location:{protocol:"https:",origin:"https://game.example",href:"https://game.example/index.html"},
 URL,AbortController,
 setTimeout,clearTimeout,
 Image:FakeImage,Audio:FakeAudio,
 matchMedia:()=>({matches:false}),
 fetch:async(url)=>String(url).endsWith("manifest.json")?({ok:true,json:async()=>manifest}):({ok:true,arrayBuffer:async()=>new ArrayBuffer(128)})
};
const source=fs.readFileSync("games/resource-manager.js","utf8");
vm.runInNewContext(source,{window,document:{baseURI:"https://game.example/"},Promise,Object,Array,Number,Math,String,URL});
(async()=>{
 const assets=window.UMAssets;
 assert.ok(assets,"asset manager is exposed");
 const earlyMusic=assets.playGameMusic("chess");
 const earlyVictory=assets.playGameVictory("chess");
 await assets.loadManifest();
 assert.equal(await earlyMusic,true,"game music waits for an asynchronously loading manifest");
 assert.equal(await earlyVictory,true,"game victory waits for an asynchronously loading manifest");
 assets.setMuted(true);assets.setMuted(false);played.length=0;
 assert.equal(assets.status().manifestVersion,1);
 assert.equal(assets.imageUrl("board"),"assets/images/games/board.svg");
 assert.equal(assets.imageUrl("unsafe"),null,"external image URLs are rejected");
 assert.equal(assets.imageUrl("traversal"),null,"path traversal is rejected");
 const loaded=await assets.preloadGame("chess");
 assert.equal(loaded.length,5,"per-game image, sound, music, victory and required server files preload");
 assert.equal(assets.status().imageCount,3,"manifest reports all three image entries, including rejected paths");
 assert.equal(await assets.playGameMusic("chess"),true,"per-game background music starts");
 assert.equal(await assets.playGameVictory("chess"),true,"victory audio starts");
 assert.equal(await assets.playSfx("click"),true,"short sound effects start");
 assert.equal(played.filter(a=>!a.paused).length,3);
 assert.equal(assets.status().activeSounds,2,"victory and SFX are tracked until completion");
 played.find(a=>a.src==="assets/audio/music/victory/win.mp3"&&!a.paused).finish();
 assert.equal(assets.status().activeSounds,1,"completed sound is removed from active tracking");
 assets.setMuted(true);
 assert.equal(await assets.playMusic("menu"),false,"mute blocks playback");
 assert.equal(assets.status().activeMusic,false,"mute stops background music");
 assert.equal(assets.status().activeSounds,0,"mute clears active sound tracking");
 const testPuzzleSeed={target:1000,themes:{}};
 ["nature","animals","sea","space","cities","architecture","travel","art","transport","plants"].forEach(theme=>{testPuzzleSeed.themes[theme]=[{imageUrl:"assets/puzzles/"+theme+"/0123456789abcdef.webp"}];});
 const failureManifest={version:1,images:{},audio:{music:{},victory:{},sfx:{}},games:{jigsaw:{requiredFiles:["vendor/missing.js"]}}};
 const failureWindow={
  location:{protocol:"https:",origin:"https://game.example",href:"https://game.example/index.html"},
  AbortController,setTimeout,clearTimeout,Image:FakeImage,Audio:FakeAudio,URL,UMJigsawCommonsSeed:testPuzzleSeed,
  fetch:async(url)=>String(url).endsWith("manifest.json")?({ok:true,json:async()=>failureManifest}):({ok:false,status:404})
 };
 vm.runInNewContext(source,{window:failureWindow,document:{baseURI:"https://game.example/"},Promise,Object,Array,Number,Math,String,URL});
 await assert.rejects(failureWindow.UMAssets.preloadGame("jigsaw"),/Required game file unavailable/,"missing required server file blocks game readiness");
 class MissingSpecificImage extends FakeImage { set src(value){this._src=value;setTimeout(()=>value.endsWith("required-fail.webp")?this.onerror&&this.onerror():this.onload&&this.onload(),0);} }
 const imageManifest={version:1,images:{},audio:{music:{},victory:{},sfx:{}},games:{jigsaw:{images:[{path:"assets/puzzles/nature/required-fail.webp",required:true}]}}};
 const imageWindow={
  location:{protocol:"https:",origin:"https://game.example",href:"https://game.example/index.html"},
  AbortController,setTimeout,clearTimeout,Image:MissingSpecificImage,Audio:FakeAudio,URL,UMJigsawCommonsSeed:testPuzzleSeed,
  fetch:async(url)=>({ok:true,json:async()=>imageManifest})
 };
 vm.runInNewContext(source,{window:imageWindow,document:{baseURI:"https://game.example/"},Promise,Object,Array,Number,Math,String,URL});
 await assert.rejects(imageWindow.UMAssets.preloadGame("jigsaw"),/Required game image failed/,"missing required puzzle image blocks game readiness");

 assert.ok(played.every(a=>a.paused),"mute stops victory and short sound effects too");
 assert.equal(await assets.playMusic("missing"),false,"missing optional audio is harmless");
 const puzzleSeed={target:1000,themes:{}};
 ["nature","animals","sea","space","cities","architecture","travel","art","transport","plants"].forEach((theme,i)=>{puzzleSeed.themes[theme]=[{imageUrl:"assets/puzzles/"+theme+"/0123456789abcdef.webp"}];});
 const puzzleImages=[];
 class TrackingImage extends FakeImage {set src(value){this._src=value;puzzleImages.push(value);setTimeout(()=>this.onload&&this.onload(),0);}get src(){return this._src;}}
 const puzzleWindow={location:{protocol:"https:",origin:"https://game.example",href:"https://game.example/index.html"},URL,AbortController,setTimeout,clearTimeout,Image:TrackingImage,Audio:FakeAudio,UMJigsawCommonsSeed:puzzleSeed,
  fetch:async(url)=>String(url).endsWith("manifest.json")?({ok:true,json:async()=>({version:1,images:{},audio:{music:{},victory:{},sfx:{}},games:{}})}):({ok:true,arrayBuffer:async()=>new ArrayBuffer(128)})};
 vm.runInNewContext(source,{window:puzzleWindow,document:{baseURI:"https://game.example/"},Promise,Object,Array,Number,Math,String,URL});
 const requiredPuzzleImages=await puzzleWindow.UMAssets.preloadGame("jigsaw");
 assert.equal(requiredPuzzleImages.length,10,"all ten initially unlocked category images are required before launch");
 assert.equal(puzzleImages.length,10,"preloader actually loads one image from each of the ten puzzle themes");
 assert.ok(puzzleImages.every(path=>path.startsWith("assets/puzzles/")),"puzzle image requests stay on the project server");
 const incompletePuzzleWindow={location:{protocol:"https:",origin:"https://game.example",href:"https://game.example/index.html"},URL,AbortController,setTimeout,clearTimeout,Image:FakeImage,Audio:FakeAudio,UMJigsawCommonsSeed:{target:1000,themes:{nature:puzzleSeed.themes.nature}},
  fetch:async(url)=>String(url).endsWith("manifest.json")?({ok:true,json:async()=>({version:1,images:{},audio:{music:{},victory:{},sfx:{}},games:{}})}):({ok:true,arrayBuffer:async()=>new ArrayBuffer(128)})};
 vm.runInNewContext(source,{window:incompletePuzzleWindow,document:{baseURI:"https://game.example/"},Promise,Object,Array,Number,Math,String,URL});
 await assert.rejects(incompletePuzzleWindow.UMAssets.preloadGame("jigsaw"),/complete 1,000-image server catalog/,"incomplete puzzle catalog blocks launch");

 const fileWindow={location:{protocol:"file:"},setTimeout,clearTimeout,Image:FakeImage,Audio:FakeAudio,matchMedia:()=>({matches:false})};
 vm.runInNewContext(fs.readFileSync("games/resource-manager.js","utf8"),{window:fileWindow,document:{},Promise,Object,Array,Number,Math,String});
 await fileWindow.UMAssets.loadManifest();
 const standaloneManifest={version:1,buildId:"standalone-test",images:{},audio:{music:{},victory:{},sfx:{}},games:{}};
 const standaloneSource=source.replace("var manifest = FALLBACK,","var manifest = "+JSON.stringify(standaloneManifest)+",");
 let standaloneFetches=0;
 const standaloneWindow={location:{protocol:"https:",origin:"https://game.example",href:"https://game.example/dist.html"},URL,
  setTimeout,clearTimeout,Image:FakeImage,Audio:FakeAudio,matchMedia:()=>({matches:false}),
  fetch:async()=>{standaloneFetches++;throw new Error("standalone must not fetch a neighboring manifest");}};
 vm.runInNewContext(standaloneSource,{window:standaloneWindow,document:{baseURI:"https://game.example/",querySelector:selector=>selector==='meta[name="um-standalone-build"]'?{}:null},Promise,Object,Array,Number,Math,String,URL});
 await standaloneWindow.UMAssets.loadManifest();
 assert.equal(standaloneFetches,0,"standalone build uses its embedded manifest without neighboring files");
 assert.equal(standaloneWindow.UMAssets.status().manifestVersion,1);

 assert.equal(fileWindow.UMAssets.imageUrl("waterCaustics"),null,"offline fallback does not advertise an absent water texture");
 assert.equal(fileWindow.UMAssets.status().musicCount,0,"offline fallback does not advertise absent MP3 files");
 console.log("Resource manager: local path allowlist, lazy preload, offline manifest, per-game music, victory, SFX and mute OK");
})().catch(error=>{console.error(error);process.exitCode=1;});
