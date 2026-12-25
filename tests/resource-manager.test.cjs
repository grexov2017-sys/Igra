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
 games:{chess:{images:["assets/images/games/board.svg"],audio:["assets/audio/music/gameplay/chess-loop.mp3"],music:"menu",victory:"default"}},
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
 location:{protocol:"https:"},
 AbortController,
 setTimeout,clearTimeout,
 Image:FakeImage,Audio:FakeAudio,
 matchMedia:()=>({matches:false}),
 fetch:async()=>({ok:true,json:async()=>manifest})
};
const source=fs.readFileSync("games/resource-manager.js","utf8");
vm.runInNewContext(source,{window,document:{},Promise,Object,Array,Number,Math,String});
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
 assert.equal(loaded.length,4,"per-game image, sound, music and victory resources preload");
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
 assert.ok(played.every(a=>a.paused),"mute stops victory and short sound effects too");
 assert.equal(await assets.playMusic("missing"),false,"missing optional audio is harmless");
 const fileWindow={location:{protocol:"file:"},setTimeout,clearTimeout,Image:FakeImage,Audio:FakeAudio,matchMedia:()=>({matches:false})};
 vm.runInNewContext(fs.readFileSync("games/resource-manager.js","utf8"),{window:fileWindow,document:{},Promise,Object,Array,Number,Math,String});
 await fileWindow.UMAssets.loadManifest();
 assert.equal(fileWindow.UMAssets.imageUrl("waterCaustics"),null,"offline fallback does not advertise an absent water texture");
 assert.equal(fileWindow.UMAssets.status().musicCount,0,"offline fallback does not advertise absent MP3 files");
 console.log("Resource manager: local path allowlist, lazy preload, offline manifest, per-game music, victory, SFX and mute OK");
})().catch(error=>{console.error(error);process.exitCode=1;});
