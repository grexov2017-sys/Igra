(function(root){
"use strict";
var THREE_URL="__UM_THREE_MODULE_URL__";
if(THREE_URL==="__UM_THREE_MODULE_URL__")THREE_URL=new URL("../games/vendor/three.module.js",document.currentScript.src).href;
var KINDS=["gems","matches","jigsaw","snake","tetris","block","bubbles","sokoban","maze","celted"],instances=new WeakMap(),textureCache=new Map();
function tex(T,key){
 if(textureCache.has(key))return textureCache.get(key);
 var c=document.createElement("canvas");c.width=c.height=256;var x=c.getContext("2d"),g=x.createLinearGradient(0,0,256,256);
 var stops=key==="wood"?["#32190f","#9a6337","#4a2818"]:key==="felt"?["#062b31","#12634c","#071d2b"]:key==="metal"?["#202b40","#aab8c9","#28364c"]:["#17223a","#566b8e","#11182a"];
 g.addColorStop(0,stops[0]);g.addColorStop(.5,stops[1]);g.addColorStop(1,stops[2]);x.fillStyle=g;x.fillRect(0,0,256,256);
 var seed=key.length*991;for(var i=0;i<1100;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;x.globalAlpha=.04+(seed%100)/900;x.fillStyle="#fff";x.fillRect(seed%256,(seed>>>8)%256,1+(seed%3),1);}
 x.globalAlpha=1;var t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;textureCache.set(key,t);return t;
}
function mat(T,key,color,rough,metal){return new T.MeshStandardMaterial({map:tex(T,key),color:color||0xffffff,roughness:rough==null?.48:rough,metalness:metal||0});}
function rowsOf(a){if(!Array.isArray(a)||!a.length)return null;if(Array.isArray(a[0]))return a;return null;}
function normalize(kind,S){
 if(kind==="maze"&&S&&S.mz)S=S.mz;
 var rows=[],cols=0,items=[],extra={};
 if(!S)return{rows:0,cols:0,items:items};
 if(kind==="gems"){
  var b=S.b||S.board||S.g||S.cells;
  if(Array.isArray(b)&&b.length){if(Array.isArray(b[0]))rows=b.map(r=>r.map(v=>v&&typeof v==="object"?(v.t!=null?v.t:v.type!=null?v.type:v.v):v));else{var n=Number(S.n)||8;cols=n;rows=Array.from({length:Math.ceil(b.length/n)},(_,r)=>b.slice(r*n,(r+1)*n).map(v=>v&&typeof v==="object"?(v.t!=null?v.t:v.type!=null?v.type:v.v):v));}cols=rows[0]?rows[0].length:cols;}
 }else if(kind==="matches"){
  var cs=S.cells||[];rows=[cs.map((v)=>v&&v.on?Object.keys(v.on).length:0)];cols=rows[0].length;extra.moves=S.used||0;cs.forEach((v,i)=>{if(!v||!v.on)return;Object.keys(v.on).forEach(slot=>items.push({x:i,y:0,kind:"matchstick",slot:slot}));});
 }else if(kind==="jigsaw"){
  var ps=S.pieces||[];rows=Array.from({length:Math.max(1,S.n||1)},()=>[]);cols=S.n||1;
  ps.forEach(p=>{items.push({x:Number(p.x)||0,y:Number(p.y)||0,id:p.id,kind:"piece",placed:!!p.placed,rotation:Number(p.rotation)||0});});
 }else if(kind==="snake"){
  var path=S._path||[];rows=Array.from({length:18},()=>Array(18).fill(0));cols=18;
  var hx=Number(S._hx)||0,hy=Number(S._hy)||0;
  path.slice(0,Math.min(path.length,80)).forEach((p,i)=>{var x=Math.max(0,Math.min(17,Math.round((p.x+520)/1040*17))),y=Math.max(0,Math.min(17,Math.round((p.y+520)/1040*17)));rows[y][x]=i===0?2:1;});
  extra.food=(S._foods||[]).map(f=>({x:Math.round((f.x+520)/1040*17),y:Math.round((f.y+520)/1040*17)}));extra.head={x:Math.round((hx+520)/1040*17),y:Math.round((hy+520)/1040*17)};
 }else if(kind==="tetris"){
  rows=rowsOf(S.board)||[];cols=rows[0]?rows[0].length:10;
  if(S.cur&&Array.isArray(S.cur.m)){extra.active=S.cur;S.cur.m.forEach((row,y)=>row.forEach((v,x)=>{if(v)items.push({x:(S.cur.x||0)+x,y:(S.cur.y||0)+y,kind:"piece",placed:false});}));}
 }else if(kind==="block"){
  var g=S.g||[];rows=Array.from({length:10},(_,r)=>g.slice(r*10,r*10+10));cols=10;
  extra.tray=(S.tray||[]).filter(p=>p&&!p.used).map(p=>p.c);
 }else if(kind==="bubbles"){
  rows=rowsOf(S.rows)||[];cols=rows[0]?rows[0].length:9;
  extra.ball=S.ball;
 }else if(kind==="sokoban"){
  rows=rowsOf(S.base)||[];cols=rows[0]?rows[0].length:0;
  (S.boxes||[]).forEach(p=>items.push({x:p[1],y:p[0],kind:"box"}));
  (S.goals||[]).forEach(p=>items.push({x:p[1],y:p[0],kind:"goal"}));
  items.push({x:S.pc||0,y:S.pr||0,kind:"player"});
 }else if(kind==="maze"){
  rows=rowsOf(S.g)||[];cols=rows[0]?rows[0].length:0;
  items.push({x:S.pc||0,y:S.pr||0,kind:"player"},{x:S.ec||0,y:S.er||0,kind:"goal"});
 }else if(kind==="celted"){
  var tiles=S.tiles||[];cols=tiles.length?Math.max(1,Math.ceil(Math.sqrt(tiles.length))):1;rows=Array.from({length:Math.ceil(tiles.length/cols)},()=>[]);
  tiles.forEach((t,i)=>{items.push({x:i%cols,y:Math.floor(i/cols),kind:"hex",mask:t.mask,id:t.id,selected:S.selected===i});});
 }
 if(rows.length&&!cols)cols=rows[0]?rows[0].length:0;
 if(rows.length&&cols){rows.forEach((r,y)=>r.forEach((v,x)=>{if(v==null||v===0||v===" "||v===-1&&kind!=="gems")return;items.push({x:x,y:y,kind:"cell",value:typeof v==="object"?(v.t!=null?v.t:v.type||1):v});}));}
 return{rows:rows.length,cols:cols,grid:rows,items:items,extra:extra};
}
function mount(host,kind){
 return import(THREE_URL).then(function(T){
  if(T.REVISION!=="160")throw new Error("Three.js r160 required");
  var scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,100);camera.position.set(0,Math.max(8,kind==="jigsaw"?12:10),Math.max(8,kind==="jigsaw"?11:10));camera.lookAt(0,0,0);
  var renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.domElement.style.cssText="display:block;width:100%;height:100%;pointer-events:none;touch-action:pan-y";renderer.domElement.setAttribute("aria-hidden","true");host.appendChild(renderer.domElement);
  scene.add(new T.HemisphereLight(0xffe7c5,0x17243b,2.1));var key=new T.DirectionalLight(0xffdba8,3);key.position.set(-5,9,7);key.castShadow=true;key.shadow.mapSize.set(512,512);scene.add(key);
  var rim=new T.PointLight(0x55cfff,24,20);rim.position.set(4,4,-4);scene.add(rim);
  var wood=mat(T,"wood",0xffffff,.52),felt=mat(T,"felt",0xffffff,.86),metal=mat(T,"metal",0xffffff,.28,.62),gems=["#ff5f6d","#4d9dff","#3ddc97","#ffc247","#a78bfa","#22d3ee"].map(c=>new T.MeshPhysicalMaterial({map:tex(T,"metal"),color:c,roughness:.18,metalness:.18,clearcoat:1,clearcoatRoughness:.12}));
  var group=new T.Group();scene.add(group);var raf=0,dead=false,resizeObserver=null,phase=0,lastHash="";
  function clear(){while(group.children.length){var o=group.children[group.children.length-1];group.remove(o);o.traverse&&o.traverse(n=>{if(n.geometry)n.geometry.dispose();});}}
  function add(mesh,x,y,z){mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;}
  function draw(state){
   if(dead)return;clear();var R=Math.max(1,state.rows||8),C=Math.max(1,state.cols||8),sx=Math.min(1.05,9/C),sz=Math.min(1.05,6/R);
   var base=new T.Mesh(new T.BoxGeometry(C*sx+.45,.32,R*sz+.45),wood);base.position.y=-.2;add(base,0,0,0);
   for(var r=0;r<R;r++)for(var c=0;c<C;c++){var v=state.grid&&state.grid[r]?state.grid[r][c]:0,cell=new T.Mesh(new T.BoxGeometry(sx*.94,.08,sz*.94),((r+c)%2)?felt:wood);cell.position.set((c-(C-1)/2)*sx,.02,(r-(R-1)/2)*sz);group.add(cell);
    var empty=kind==="gems"||kind==="bubbles"?(v===null||v===undefined||v===false||v===" "||v===-1):(v===0||v===null||v===undefined||v===false||v===" ");if(!empty){var color=kind==="gems"||kind==="bubbles"?gems[Math.abs(Number(v)||0)%gems.length]:kind==="tetris"||kind==="block"?gems[(Math.abs(Number(v)||1)-1)%gems.length]:metal;
     var geo=kind==="gems"?new T.OctahedronGeometry(.34,1):kind==="bubbles"||kind==="snake"?new T.SphereGeometry(.31,18,14):new T.BoxGeometry(sx*.72,.22,sz*.72);
     var token=new T.Mesh(geo,color);token.position.set(cell.position.x,.2,cell.position.z);add(token,token.position.x,token.position.y,token.position.z);
    }
   }
   (state.items||[]).forEach(it=>{var x=(it.x-(C-1)/2)*sx,z=(it.y-(R-1)/2)*sz,geo,material;
    if(it.kind==="player"){geo=new T.ConeGeometry(.3,.72,6);material=gems[2];}
    else if(it.kind==="goal"){geo=new T.TorusGeometry(.27,.07,8,24);material=gems[3];}
    else if(it.kind==="box"){geo=new T.BoxGeometry(.58,.42,.58);material=wood;}
    else if(it.kind==="piece"){geo=new T.BoxGeometry(.52,.12,.52);material=it.placed?gems[2]:metal;}
    else if(it.kind==="hex"){geo=new T.CylinderGeometry(.42,.42,.15,6);material=gems[Math.abs(Number(it.mask)||0)%gems.length];}
    else if(it.kind==="matchstick"){geo=new T.CylinderGeometry(.045,.045,.58,8);material=metal;}
    else return;
    var m=new T.Mesh(geo,material);if(it.kind==="hex")m.rotation.y=Math.PI/6;if(it.kind==="matchstick"){var slot=it.slot||"a",off={a:[0,-.19],b:[.16,-.09],c:[.16,.09],d:[0,.19],e:[-.16,.09],f:[-.16,-.09],g:[0,0],h:[0,-.13],v:[0,.13],t:[0,-.12],b2:[0,.12],x1:[0,0],x2:[0,0]}[slot]||[0,0];x+=off[0];z+=off[1];if(slot==="a"||slot==="d"||slot==="g"||slot==="h"||slot==="t"||slot==="b2")m.rotation.z=Math.PI/2;else{m.rotation.x=Math.PI/2;if(slot==="x1")m.rotation.z=Math.PI/4;else if(slot==="x2")m.rotation.z=-Math.PI/4;}m.scale.y=.8;}add(m,x,.34,z);
   });
   if(kind==="snake"&&state.extra&&state.extra.food)state.extra.food.forEach(f=>{var m=new T.Mesh(new T.SphereGeometry(.17,12,10),gems[3]);add(m,(f.x-(C-1)/2)*sx,.28,(f.y-(R-1)/2)*sz);});
  }
  function resize(){if(dead)return;var w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.position.y=Math.max(8,Math.max(8,Math.sqrt(w*h)/34));camera.position.z=Math.max(8,Math.max(8,Math.sqrt(w*h)/34));camera.lookAt(0,0,0);camera.updateProjectionMatrix();}
  function frame(){if(dead)return;raf=requestAnimationFrame(frame);phase+=.012;group.rotation.y=Math.sin(phase)*.012;renderer.render(scene,camera);}
  resize();resizeObserver=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;if(resizeObserver)resizeObserver.observe(host);else window.addEventListener("resize",resize);raf=requestAnimationFrame(frame);
  return{setState:function(S){var data=normalize(kind,S);var hash=JSON.stringify(data);if(hash!==lastHash){lastHash=hash;draw(data);}},stats:function(){return{kind:kind,children:group.children.length,textureCount:textureCache.size};},destroy:function(){if(dead)return;dead=true;cancelAnimationFrame(raf);if(resizeObserver)resizeObserver.disconnect();else window.removeEventListener("resize",resize);clear();renderer.dispose();renderer.forceContextLoss();if(renderer.domElement.parentNode)renderer.domElement.removeChild(renderer.domElement);}};
 });
}
function rootFor(kind){
 var stage=document.getElementById("stage");if(!stage)return null;
 if(kind==="celted")return stage.querySelector('[data-game-root="celted"]')||stage.firstElementChild;
 return stage.querySelector('[data-game-root="'+kind+'"]')||stage.querySelector(".card.rise")||stage.firstElementChild;
}
function attach(kind,S){
 if(!S||root.Play&&root.Play.state!==S)return;
 var target=rootFor(kind);if(!target)return;
 var rec=instances.get(S);
 if(rec&&rec.root!==target){rec.destroy();instances.delete(S);rec=null;}
 if(!rec){
  var host=document.createElement("div");host.className="um-party2-3d-stage";host.setAttribute("data-party2-scene",kind);host.setAttribute("aria-label",kind+" live 3D game scene");host.style.cssText="position:relative;width:min(100%,760px);height:clamp(112px,22vh,190px);margin:0 auto 8px;overflow:hidden;border:1px solid #b68b4c66;border-radius:16px;background:radial-gradient(ellipse at 50% 25%,#243c58aa,#07111dcc);box-shadow:inset 0 1px 0 #fff2,0 8px 22px #0005;pointer-events:none";
  target.insertBefore(host,target.firstChild);
  rec={root:target,host:host,instance:null,timer:0,lastUpdate:0,destroy:function(){if(rec.timer)clearInterval(rec.timer);rec.timer=0;if(rec.instance)rec.instance.destroy();if(host.parentNode)host.parentNode.removeChild(host);}};
  instances.set(S,rec);
  mount(host,kind).then(function(instance){if(!host.isConnected||root.Play&&root.Play.state!==S){instance.destroy();return;}rec.instance=instance;rec.lastUpdate=Date.now();instance.setState(S);rec.timer=setInterval(function(){if(root.Play&&root.Play.state!==S){rec.destroy();instances.delete(S);return;}if(Date.now()-rec.lastUpdate>=100){rec.lastUpdate=Date.now();instance.setState(S);}},120);}).catch(function(e){rec.destroy();instances.delete(S);if(root.console)root.console.warn("Party 2 3D fallback",kind,e);});
 }else if(rec.instance&&Date.now()-rec.lastUpdate>=100){rec.lastUpdate=Date.now();rec.instance.setState(S);}
}
function wrap(kind){
 var G=root.G&&root.G[kind];if(!G)return;
 if(typeof G.draw==="function"&&G.draw!==G.__party2ThreeDraw){
  var draw=G.draw,wrappedDraw=function(S){var out=draw.apply(this,arguments);try{attach(kind,S);}catch(e){if(root.console)root.console.warn("Party 2 scene attach",kind,e);}return out;};
  G.__party2ThreeDraw=wrappedDraw;G.draw=wrappedDraw;G.__party2ThreeWrapped=true;
 }
 if(typeof G.sync==="function"&&G.sync!==G.__party2ThreeSync){
  var sync=G.sync,wrappedSync=function(S){var out=sync.apply(this,arguments);try{attach(kind,S);}catch(e){}return out;};
  G.__party2ThreeSync=wrappedSync;G.sync=wrappedSync;
 }
 if(typeof G.stop==="function"&&G.stop!==G.__party2ThreeStop){
  var stop=G.stop,wrappedStop=function(S){if(S){var rec=instances.get(S);if(rec){rec.destroy();instances.delete(S);}}return stop.apply(this,arguments);};
  G.__party2ThreeStop=wrappedStop;G.stop=wrappedStop;
 }
}
function install(){KINDS.forEach(wrap);}
var installAttempts=0,installTimer=setInterval(function(){install();installAttempts++;if(installAttempts>=120)clearInterval(installTimer);},250);
root.UMParty2Three={revision:"160",kinds:KINDS.slice(),normalize:normalize,mount:mount,install:install,inspect:function(S){var r=S&&instances.get(S);return r?{connected:!!r.host.isConnected,canvas:!!(r.host&&r.host.querySelector("canvas")),stats:r.instance&&r.instance.stats?r.instance.stats():null}:null;},textureCache:textureCache};
install();
})(typeof window!=="undefined"?window:globalThis);
