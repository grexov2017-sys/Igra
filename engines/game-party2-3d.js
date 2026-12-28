/* Party 2 · предметный 3D/2.5D runtime · Three.js r160 · offline */
(function(root){
"use strict";
var KINDS=["gems","matches","jigsaw","snake","tetris","block","bubbles","sokoban","maze","celted"];
var GEO={a:[4,3,44,4,"h"],b:[54,8,4,36,"v"],c:[54,56,4,36,"v"],d:[4,94,44,4,"h"],e:[0,56,4,36,"v"],f:[0,8,4,36,"v"],g:[4,48,44,4,"h"],h:[50,48,44,4,"h"],v:[48,28,4,44,"v"],t:[9,24,32,4,"h"],b2:[9,72,32,4,"h"],x1:[12,12,76,76,"x",45],x2:[12,12,76,76,"x",-45]};
var TETRO={
 I:[[0,1],[1,1],[2,1],[3,1]],O:[[1,0],[2,0],[1,1],[2,1]],
 T:[[1,0],[0,1],[1,1],[2,1]],S:[[1,0],[2,0],[0,1],[1,1]],
 Z:[[0,0],[1,0],[1,1],[2,1]],J:[[0,0],[0,1],[1,1],[2,1]],L:[[2,0],[0,1],[1,1],[2,1]]
};
var COLORS=["#32d583","#ff5268","#ffc84a","#48b5ff","#a78bfa","#fb923c","#f472b6","#5eead4"];
var THREE_URL=root.UM_THREE_MODULE_URL||"__UM_THREE_MODULE_URL__";
if(THREE_URL==="__UM_THREE_MODULE_URL__"||!THREE_URL){try{THREE_URL=new URL("../games/vendor/three.module.js",document.currentScript.src).href;}catch(e){THREE_URL="games/vendor/three.module.js";}}
var records=new WeakMap(),active=new Set(),THREE_READY=null,installAttempts=0;
function num(v,d){v=Number(v);return Number.isFinite(v)?v:(d||0);}
function arr(v){return Array.isArray(v)?v:[];}
function getBoard(kind,S){
 var gameState=kind==="maze"&&S&&S.mz?S.mz:S,ui=gameState&&gameState.ui;
 if(kind==="gems")return ui&&(ui.stage||ui.board||ui.wrap||ui.root)||document.getElementById("game-crystals-root");
 if(kind==="matches")return ui&&(ui.stage||ui.board||ui.root&&ui.root.querySelector(".mboard"))||document.querySelector("#game-matches-root .mstage");
 if(kind==="jigsaw")return document.querySelector('[data-jigsaw-workspace]')||document.querySelector('[data-jigsaw-board]')&&document.querySelector('[data-jigsaw-board]').parentNode;
 if(kind==="snake")return ui&&(ui.cv&&ui.cv.parentNode||ui.root||ui.wrap)||document.querySelector("#stage .sn-stage")||document.querySelector("#stage .sn-card");
 if(kind==="tetris"){var candidates=[ui&&ui.root,ui&&ui.wrap,ui&&ui.grid,ui&&ui.root&&ui.root.parentElement].filter(function(el){return el&&el.isConnected;});for(var ci=0;ci<candidates.length;ci++){var cr=candidates[ci].getBoundingClientRect();if(cr.width>=100&&cr.height>=180)return candidates[ci];}for(var ai=0;ai<candidates.length;ai++){var ancestor=candidates[ai].parentElement;while(ancestor&&ancestor!==document.body){var ar=ancestor.getBoundingClientRect();if(ar.width>=100&&ar.height>=180)return ancestor;ancestor=ancestor.parentElement;}}return candidates[0]||null;}
 if(kind==="block"){var liveWrap=ui&&ui.wrap&&ui.wrap.isConnected?ui.wrap:null,liveGrid=ui&&ui.grid&&ui.grid.isConnected?ui.grid:null;return liveWrap||liveGrid||document.querySelector("#stage .bp-wrap")||document.querySelector(".bp-wrap");}
 if(kind==="bubbles"){var stage=document.getElementById("stage"),activeBoard=stage&&(stage.querySelector("[data-bubble-board]")||stage.querySelector("[role=application][aria-label*=пузырькового]"));if(activeBoard&&activeBoard.isConnected){activeBoard.setAttribute("data-bubble-board","true");if(S){if(!S.ui)S.ui={};S.ui.board=activeBoard;}return activeBoard;}var stateBoard=ui&&ui.board,rootNode=ui&&ui.root,rootBoard=rootNode&&rootNode.querySelector("[data-bubble-board], [role=application][aria-label*=пузырькового]"),candidate=stateBoard&&stateBoard.nodeType===1?stateBoard:rootBoard;if(stage&&candidate&&candidate.nodeType===1){if(rootNode&&rootNode.nodeType===1&&!stage.contains(rootNode))stage.appendChild(rootNode);if(!stage.contains(candidate)){if(rootNode&&rootNode.nodeType===1&&stage.contains(rootNode))rootNode.appendChild(candidate);else stage.appendChild(candidate);}if(stage.contains(candidate)){candidate.setAttribute("data-bubble-board","true");if(S){if(!S.ui)S.ui={};S.ui.board=candidate;}return candidate;}}return null;}
 if(kind==="maze"){var mazeRoot=document.getElementById("stage"),liveMazeStage=mazeRoot&&mazeRoot.querySelector(".mz2-stage")||document.querySelector("#stage .mz2-stage")||document.querySelector(".mz2-stage");if(liveMazeStage&&liveMazeStage.isConnected){var liveMazeCard=liveMazeStage.closest(".mz2-card");if(ui){ui.stage=liveMazeStage;if(liveMazeCard)ui.root=liveMazeCard;var liveMazeCanvas=liveMazeStage.querySelector("canvas.mz2-cv");if(liveMazeCanvas)ui.cv=liveMazeCanvas;}var liveMazeStyle=window.getComputedStyle(liveMazeStage);if(liveMazeStyle.display!=="none"&&liveMazeStyle.visibility!=="hidden")return liveMazeStage;}var mazeStage=ui&&ui.stage,mazeStyle=mazeStage&&mazeStage.isConnected&&window.getComputedStyle(mazeStage);if(mazeStage&&mazeStage.isConnected&&mazeRoot&&mazeRoot.contains(mazeStage)&&mazeStyle&&mazeStyle.display!=="none"&&mazeStyle.visibility!=="hidden")return mazeStage;}
 if(kind==="sokoban"||kind==="maze"){var stageRoot=document.getElementById("stage"),rootTarget=ui&&ui.root,el=ui&&ui.els&&ui.els[0],starts=[rootTarget,ui&&ui.wrap,ui&&ui.board,ui&&ui.stage,el&&el.parentElement],seen=[],node,cs,nr;for(var si=0;si<starts.length;si++){node=starts[si];while(node&&node!==stageRoot){if(seen.indexOf(node)<0){seen.push(node);if(node.nodeType===1&&node.isConnected&&stageRoot&&stageRoot.contains(node)){cs=window.getComputedStyle(node);nr=node.getBoundingClientRect();if(cs.display!=="none"&&cs.visibility!=="hidden"&&nr.width>=100&&nr.height>=180)return node;}}node=node.parentElement;}}return null;}
 if(kind==="celted"){var celtedStage=document.getElementById("stage"),celtedRoot=S&&S.root,celtedCanvas=S&&S.canvas;if(celtedStage&&celtedRoot&&celtedRoot.nodeType===1&&!celtedRoot.isConnected&&celtedCanvas&&celtedRoot.contains(celtedCanvas))celtedStage.appendChild(celtedRoot);var celtedWrap=celtedCanvas&&celtedCanvas.parentNode;return celtedWrap&&celtedWrap.isConnected&&celtedStage&&celtedStage.contains(celtedWrap)?celtedWrap:null;}
 return null;
}
function hideNodes(kind,S,target){
 if(kind==="snake")return S&&S.ui&&S.ui.cv?[S.ui.cv]:[];
 if(kind==="block"){if(S&&S.ui&&S.ui.wrap&&target===S.ui.wrap)return S.ui.grid&&S.ui.grid.isConnected?[S.ui.grid]:[];return S&&S.ui&&S.ui.grid&&target===S.ui.grid?Array.prototype.slice.call(S.ui.grid.children):[];}
 if(kind==="tetris")return S&&S.ui&&S.ui.grid&&target===S.ui.grid?Array.prototype.slice.call(S.ui.grid.children):S&&S.ui.grid?[S.ui.grid]:[];
 if(kind==="celted"){var nodes=target?Array.prototype.slice.call(target.children).filter(function(n){return !n.hasAttribute("data-um-p2-host");}):[];if(S&&S.canvas&&nodes.indexOf(S.canvas)<0)nodes.push(S.canvas);return nodes;}
 return target?Array.prototype.slice.call(target.children).filter(function(n){return !n.hasAttribute("data-um-p2-host");}):[];
}
function normalize(kind,S){
 if(!S)return null;
 var d={kind:kind,rows:1,cols:1,items:[],extra:{}},i,r,c,v;
 if(kind==="gems"){
  var b=arr(S.b||S.board||S.g||S.cells);d.rows=8;d.cols=8;
  b.forEach(function(cell,i){if(!cell)return;var t=cell.t!=null?cell.t:cell.type;if(t==null||t<0)return;d.items.push({type:cell.stone?"stone":"gem",x:i%8,z:Math.floor(i/8),color:num(t),special:cell.sp||cell.special||"",ice:num(cell.ice),key:!!cell.key,locked:!!cell.locked});});
  d.extra={score:num(S.score),moves:num(S.moves),combo:num(S.combo),keys:num(S.keysGot),state:S.state||"",over:!!S.over,shake:num(S._shake)};
 }else if(kind==="matches"){
  var cells=arr(S.cells);d.rows=1;d.cols=Math.max(1,cells.length);
  cells.forEach(function(cell,i){var on=cell&&cell.on||{};Object.keys(on).forEach(function(slot){if(!on[slot]||!GEO[slot])return;var g=GEO[slot];d.items.push({type:"match",cell:i,slot:slot,x:i+(g[0]+g[2]/2)/100,z:(g[1]+g[3]/2)/100,w:g[2]/100,h:g[3]/100,orientation:g[4],angle:num(g[5])});});});
  d.extra={moves:num(S.moves),used:num(S.used),show:!!S.show,land:!!S._land,equation:S.ui&&S.ui.eq?S.ui.eq.textContent:""};
 }else if(kind==="jigsaw"){
  d.rows=d.cols=Math.max(2,num(S.n,3));d.items=arr(S.pieces).map(function(p){return{type:"piece",id:num(p.id),x:num(p.x),z:num(p.y),rotation:num(p.rotation),group:num(p.group),placed:!!p.placed||Math.abs(num(p.x)-(num(p.id)%Math.max(1,num(S.n,3))))<.08&&Math.abs(num(p.y)-Math.floor(num(p.id)/Math.max(1,num(S.n,3))))<.08};});
  var jimg=typeof document!=="undefined"?document.querySelector("[data-jigsaw-workspace] img"):null;d.extra={n:d.rows,preview:!!S.preview,completed:!!S.completed,imageId:S.image&&S.image.id||"",imageUrl:S.image&&S.image.imageUrl||"",imageReady:!!(jimg&&jimg.complete&&jimg.naturalWidth),pieces:d.items.length};
 }else if(kind==="snake"){
  d.rows=d.cols=11;d.items=[];
  d.extra={head:{x:num(S._hx),y:num(S._hy),angle:num(S._ang)},path:arr(S._path),segments:num(S._segs,18),wave:num(S._wave),phase:num(S._phase),obs:arr(S._obs).map(function(o){return{x:num(o.x),y:num(o.y),r:num(o.r),rot:num(o.rot)};}),foods:arr(S._foods).map(function(o){return{x:num(o.x),y:num(o.y),r:num(o.r),type:o.type||0};}),score:num(S._score),alive:!!S._alive};
 }else if(kind==="tetris"){
  var board=arr(S.board);d.rows=20;d.cols=10;
  d.extra={board:board.slice(2).map(function(row){return arr(row).slice(0,10);}),cur:S.cur?{k:S.cur.k,r:num(S.cur.r),x:num(S.cur.x),y:num(S.cur.y)}:null,score:num(S.score),lines:num(S.lines),level:num(S.level),over:!!S.over,paused:!!S.paused};
 }else if(kind==="block"){
  d.rows=d.cols=10;arr(S.g).forEach(function(v,i){if(v)d.items.push({type:"block",x:i%10,z:Math.floor(i/10),color:num(v)});});
  d.extra={tray:arr(S.tray).map(function(p,i){return{index:i,used:!!(p&&p.used),matrix:arr(p&&p.m).map(function(row){return arr(row).map(Boolean);})};}),selected:num(S.sel,-1),score:num(S.score),lines:num(S.lines),combo:num(S.combo),boom:S._boom||null,drag:S._drag?{r:num(S._drag.r),c:num(S._drag.c),valid:!!S._drag.ok}:null};
 }else if(kind==="bubbles"){
  var rows=arr(S.rows);d.rows=8;d.cols=9;
  rows.forEach(function(row,r){arr(row).forEach(function(color,c){if(color!=null)d.items.push({type:"bubble",r:r,c:c,color:num(color)});});});
  d.extra={ball:num(S.ball),next:num(S.next),angle:num(S.aimAngle,-90),projectile:S._bubbleProjectile?{x:num(S._bubbleProjectile.x),y:num(S._bubbleProjectile.y)}:null,score:num(S.score),shots:num(S.shots),miss:num(S.missStreak)};
 }else if(kind==="sokoban"){
  var base=arr(S.base);d.rows=num(S.rows,base.length);d.cols=num(S.cols,base[0]&&base[0].length||1);
  for(r=0;r<d.rows;r++)for(c=0;c<d.cols;c++){var ch=base[r]&&base[r][c]||"#";if(ch==="#")d.items.push({type:"wall",r:r,c:c});else if(ch===".")d.items.push({type:"goal",r:r,c:c});}
  arr(S.boxes).forEach(function(p){d.items.push({type:"crate",r:num(p[0]),c:num(p[1])});});
  d.items.push({type:"player",r:num(S.pr),c:num(S.pc)});
  d.extra={moves:num(S.moves),pushes:num(S.pushes),solved:!!S.won};
 }else if(kind==="maze"){
  var mazeState=S&&S.mz?S.mz:S,mg=arr(mazeState.g);d.rows=num(mazeState.n,mg.length);d.cols=num(mazeState.n,mg.length);
  for(r=0;r<d.rows;r++)for(c=0;c<d.cols;c++){if(mg[r]&&mg[r][c]===1)d.items.push({type:"wall",r:r,c:c});}
  Object.keys(mazeState.trail||{}).forEach(function(k){var a=k.split(",").map(Number);d.items.push({type:"trail",r:a[0],c:a[1]});});
  d.items.push({type:"exit",r:num(mazeState.er),c:num(mazeState.ec)});d.items.push({type:"player",r:num(mazeState.pr),c:num(mazeState.pc)});
  d.extra={moves:num(mazeState.moves),fog:!!mazeState.fog,visited:Object.keys(mazeState.visited||{}).length,hints:arr(mazeState.hintCells).length};
 }else if(kind==="celted"){
  var hex=arr(S.cells),tiles=arr(S.tiles);d.rows=d.cols=Math.max(3,Math.ceil(Math.sqrt(hex.length)));
  hex.forEach(function(cell,i){var tile=tiles[i]||{};d.items.push({type:"hex",id:num(cell.id,i),q:num(cell.q),r:num(cell.r),mask:num(tile.mask),rotation:num(tile.rotation),selected:S.selected===i,target:!!(S.showGuide&&S.target&&S.target[i])});});
  d.extra={moves:num(S.moves),level:num(S.level),won:!!S.won,hints:num(S.hints),showGuide:!!S.showGuide};
 }
 return d;
}
function stateHash(kind,d){
 if(!d)return "";
 if(kind==="snake")return JSON.stringify({obs:d.extra.obs,foods:d.extra.foods,segments:d.extra.segments,alive:d.extra.alive});
 if(kind==="bubbles")return JSON.stringify({items:d.items,ball:d.extra.ball,next:d.extra.next,shots:d.extra.shots,score:d.extra.score,miss:d.extra.miss});
 if(kind==="jigsaw")return JSON.stringify({pieces:d.items.map(function(p){return[p.id,p.group,p.placed];}),n:d.extra.n,imageId:d.extra.imageId,imageUrl:d.extra.imageUrl,imageReady:d.extra.imageReady,preview:d.extra.preview});
 return JSON.stringify(d);
}
function texture(T,kind,seed){
 var cv=document.createElement("canvas");cv.width=cv.height=256;var x=cv.getContext("2d"),rnd=(function(){var s=(seed||17)>>>0;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296;};})();
 var g=x.createLinearGradient(0,0,256,256);
 if(kind==="wood"){g.addColorStop(0,"#6b472b");g.addColorStop(.45,"#a87543");g.addColorStop(1,"#3e2a20");}
 else if(kind==="felt"){g.addColorStop(0,"#183c45");g.addColorStop(1,"#081d2b");}
 else if(kind==="metal"){g.addColorStop(0,"#e3c88a");g.addColorStop(.5,"#7b6642");g.addColorStop(1,"#302a25");}
 else if(kind==="stone"){g.addColorStop(0,"#8994a1");g.addColorStop(.5,"#4c5868");g.addColorStop(1,"#252f3c");}
 else if(kind==="ice"){g.addColorStop(0,"#e3fbff");g.addColorStop(.5,"#8edcf0");g.addColorStop(1,"#286c9c");}
 else if(kind==="paper"){g.addColorStop(0,"#fff4d8");g.addColorStop(1,"#c9b58e");}
 else if(kind==="water"){g.addColorStop(0,"#55d8ed");g.addColorStop(.5,"#176b9b");g.addColorStop(1,"#071f49");}
 else {g.addColorStop(0,"#e8faff");g.addColorStop(.5,"#50b9ef");g.addColorStop(1,"#142c6c");}
 x.fillStyle=g;x.fillRect(0,0,256,256);
 if(kind==="wood"){for(var i=0;i<100;i++){var y=rnd()*256;x.beginPath();x.moveTo(0,y);x.bezierCurveTo(70,y+(rnd()-.5)*18,170,y+(rnd()-.5)*18,256,y+(rnd()-.5)*10);x.strokeStyle="rgba(25,12,5,"+(0.05+rnd()*.12)+")";x.lineWidth=.5+rnd()*3;x.stroke();}for(var k=0;k<3;k++){x.beginPath();x.ellipse(rnd()*256,rnd()*256,18+rnd()*25,5+rnd()*9,rnd()*3,0,Math.PI*2);x.strokeStyle="#2a170f66";x.lineWidth=3;x.stroke();}}
 else if(kind==="felt"){for(var j=0;j<3200;j++){x.fillStyle=rnd()>.5?"#ffffff0c":"#00000012";x.fillRect(rnd()*256,rnd()*256,1+rnd()*2,1+rnd()*2);}}
 else if(kind==="metal"){for(var m=0;m<300;m++){var yy=rnd()*256;x.fillStyle="rgba(255,255,255,"+(rnd()*.08)+")";x.fillRect(0,yy,256,1);}}
 else if(kind==="stone"){for(var n=0;n<100;n++){x.beginPath();x.moveTo(rnd()*256,rnd()*256);x.lineTo(rnd()*256,rnd()*256);x.strokeStyle="#101b2c33";x.lineWidth=1+rnd()*3;x.stroke();}}
 else if(kind==="ice"){for(var z=0;z<18;z++){x.beginPath();x.moveTo(rnd()*256,rnd()*256);for(var q=0;q<5;q++)x.lineTo(rnd()*256,rnd()*256);x.strokeStyle="#ffffff55";x.lineWidth=1+rnd()*2;x.stroke();}}
 else if(kind==="water"){for(var w=0;w<36;w++){x.beginPath();x.ellipse(rnd()*256,rnd()*256,5+rnd()*50,2+rnd()*8,rnd()*Math.PI,0,Math.PI*2);x.strokeStyle="#b7f5ff22";x.lineWidth=1+rnd()*2;x.stroke();}}
 else {for(var f=0;f<80;f++){x.beginPath();x.moveTo(rnd()*256,rnd()*256);x.lineTo(rnd()*256,rnd()*256);x.strokeStyle="#ffffff33";x.lineWidth=1+rnd()*2;x.stroke();}}
 var t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function mount(host,kind,target){
 var latest=null,api=null,dead=false,ready=import(THREE_URL).then(function(T){if(dead)return null;api=createScene(T,host,kind,target);if(latest)api.setState(latest);if(kind==="block"){var settle=function(){if(dead||!api)return;api.resize();if(latest)api.setState(latest);api.resize();};requestAnimationFrame(settle);requestAnimationFrame(function(){requestAnimationFrame(settle);});}return api;});
 return{host:host,ready:ready,setState:function(S){latest=S;if(api)api.setState(S);},resize:function(){if(api)api.resize();},destroy:function(){dead=true;if(api)api.destroy();},stats:function(){return api?api.stats():{kind:kind,models:0,animated:0,particles:0,renderer:false};},get canvas(){return api&&api.canvas||null;}};
}
function createScene(T,host,kind,target){
 var scene=new T.Scene(),group=new T.Group();scene.add(group);
 var camera=new T.OrthographicCamera(-12,12,12,-12,.1,120);camera.up.set(0,0,-1);camera.position.set(0,36,0);camera.lookAt(0,0,0);
 var renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:"high-performance"});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.shadowMap.enabled=kind!=="block";renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.setClearColor(0x000000,0);renderer.domElement.className="um-p2-3d-canvas";renderer.domElement.style.cssText="position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:2";
 host.appendChild(renderer.domElement);
 scene.add(new T.HemisphereLight(0xc9f3ff,0x263044,1.65));
 var keyLight=new T.DirectionalLight(0xffe6b5,2.4);keyLight.position.set(-5,9,7);keyLight.castShadow=kind!=="block";keyLight.shadow.mapSize.set(1024,1024);scene.add(keyLight);
 var fill=new T.DirectionalLight(0x55caff,1.15);fill.position.set(6,5,-5);scene.add(fill);
 var rim=new T.PointLight(0x7d8cff,1.4,24);rim.position.set(0,5,-7);scene.add(rim);
 var tex={},mats={},ownedMaterials=[],ownedTextures=[],animated=[],particles=[],models=0,frames=0,raf=0,dead=false,lastPoll=0,lastHash="",stateRef=null,dataRef=null,resizeObs=null,prevData=null,snakeMeshes=[],snakeHead=null,bubbleBall=null,bubbleLine=null,lastBubbleAngle=null,jigsawMeshes=[];
 function mat(name,color,rough,metal,extra){if(!tex[name]&&["wood","felt","metal","stone","ice","paper","water","crystal"].indexOf(name)>=0)tex[name]=texture(T,name,17+name.length*13);if(!mats[name])mats[name]=new T.MeshPhysicalMaterial(Object.assign({color:color||0xffffff,map:tex[name]||null,roughness:rough==null ? .42 : rough,metalness:metal==null ? .15 : metal,clearcoat:.65,clearcoatRoughness:.22},extra||{}));return mats[name];}
 var M={
 wood:mat("wood",0xffffff,.48,.12),felt:mat("felt",0xffffff,.86,.02),metal:mat("metal",0xffffff,.28,.8),
 stone:mat("stone",0xffffff,.92,.05),ice:mat("ice",0xbcefff,.14,.12,{transparent:true,opacity:.48,transmission:.16,side:T.DoubleSide}),
 paper:mat("paper",0xffffff,.72,.02),water:mat("water",0x8be9ff,.12,.3,{transparent:true,opacity:.82,transmission:.12}),
 crystal:mat("crystal",0xffffff,.16,.28,{clearcoat:1,clearcoatRoughness:.08,transmission:.08}),
 gold:new T.MeshPhysicalMaterial({color:0xffd36a,metalness:.86,roughness:.2,clearcoat:1}),
 white:new T.MeshPhysicalMaterial({color:0xf8f3e7,roughness:.28,metalness:.08,clearcoat:.85}),
 dark:new T.MeshStandardMaterial({color:0x101c2d,roughness:.72,metalness:.08}),
 glow:new T.MeshBasicMaterial({color:0x65e5ff,transparent:true,opacity:.7}),
 ghost:new T.MeshPhysicalMaterial({color:0x8eeeff,transparent:true,opacity:.24,roughness:.22,metalness:.2,depthWrite:false})
 };
 var palette=[0x36d58b,0xff526d,0xffc94a,0x42b8ff,0xb18cff,0xff914d,0xf472b6,0x54dfd1];
 function colored(color,rough){var m=new T.MeshPhysicalMaterial({color:color,roughness:rough==null ? .25 : rough,metalness:.18,clearcoat:1,clearcoatRoughness:.12});ownedMaterials.push(m);return m;}
 function add(mesh,animate){group.add(mesh);models++;if(animate)animated.push(animate===true?{obj:mesh,base:mesh.position.y,amp:.05,speed:.7,phase:Math.random()*6.28,rot:.3}:animate);return mesh;}
 function box(w,h,d,material,bevel){var geo=new T.BoxGeometry(w,h,d);var mesh=new T.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;}
 function rounded(w,h,d,material,r){var s=new T.Shape();var x=w/2,y=h/2,rr=Math.min(r||.08,w/4,h/4);s.moveTo(-x+rr,-y);s.lineTo(x-rr,-y);s.quadraticCurveTo(x,-y,x,-y+rr);s.lineTo(x,y-rr);s.quadraticCurveTo(x,y,x-rr,y);s.lineTo(-x+rr,y);s.quadraticCurveTo(-x,y,-x,y-rr);s.lineTo(-x,-y+rr);s.quadraticCurveTo(-x,-y,-x+rr,-y);var geo=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.025,bevelThickness:.025});geo.center();var mesh=new T.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;}
 function floor(w,d,material){var m=new T.Mesh(new T.PlaneGeometry(w,d),material);m.rotation.x=-Math.PI/2;m.position.y=-.12;m.receiveShadow=true;add(m);return m;}
 function tile(x,z,material,size){var m=rounded(size,size,.14,material,.045);m.rotation.x=-Math.PI/2;m.position.set(x,.03,z);return add(m,{obj:m,base:.03,amp:.012,speed:.45,phase:(x+z)*.4,rot:0});}
 function gemMesh(color,shape){var geo=shape===1?new T.IcosahedronGeometry(.38,1):shape===2?new T.DodecahedronGeometry(.37,0):new T.OctahedronGeometry(.4,0);var m=new T.Mesh(geo,colored(color,.14));m.castShadow=true;m.receiveShadow=true;return m;}
 function keyModel(){var g=new T.Group(),ring=new T.Mesh(new T.TorusGeometry(.14,.035,8,24),M.gold),shaft=box(.38,.055,.055,M.gold);ring.position.x=-.17;shaft.position.x=.13;g.add(ring,shaft);for(var i=0;i<2;i++){var tooth=box(.07,.1,.055,M.gold);tooth.position.set(.22+i*.08,-.06,0);g.add(tooth);}return g;}
 function crateModel(){var g=new T.Group(),b=box(.78,.68,.78,M.wood);g.add(b);for(var i=0;i<2;i++){var band=box(.82,.09,.82,M.metal);band.position.y=(i?-.22:.22);g.add(band);}var cross1=box(.8,.055,.055,M.gold),cross2=box(.8,.055,.055,M.gold);cross1.rotation.y=Math.PI/4;cross2.rotation.y=-Math.PI/4;cross1.position.y=.36;cross2.position.y=.36;g.add(cross1,cross2);return g;}
 function playerModel(){var g=new T.Group(),body=new T.Mesh(new T.CapsuleGeometry(.19,.42,4,8),colored(0x4ab7f5,.24)),head=new T.Mesh(new T.SphereGeometry(.22,20,16),M.white);body.position.y=.25;head.position.y=.65;g.add(body,head);for(var i=0;i<2;i++){var eye=new T.Mesh(new T.SphereGeometry(.035,10,8),M.dark);eye.position.set(i?-.08:.08,.68,.19);g.add(eye);}return g;}
 function particleBurst(x,y,z,color,count){count=count||14;for(var i=0;i<count;i++){var pm=new T.MeshBasicMaterial({color:color||0x8feaff,transparent:true,opacity:.95});ownedMaterials.push(pm);var m=new T.Mesh(new T.SphereGeometry(.035+Math.random()*.035,7,6),pm);m.position.set(x,y,z);group.add(m);particles.push({mesh:m,vx:(Math.random()-.5)*2,vy:.7+Math.random()*2,vz:(Math.random()-.5)*2,life:.45+Math.random()*.55,max:1});models++;}}
 function clear(){while(group.children.length){var o=group.children[group.children.length-1];group.remove(o);if(o.traverse)o.traverse(function(child){if(child.geometry)child.geometry.dispose();});else if(o.geometry)o.geometry.dispose();}ownedMaterials.forEach(function(m){try{m.dispose();}catch(e){}});ownedTextures.forEach(function(t){try{t.dispose();}catch(e){}});ownedMaterials=[];ownedTextures=[];animated=[];particles=[];snakeMeshes=[];snakeHead=null;bubbleBall=null;bubbleLine=null;lastBubbleAngle=null;jigsawMeshes=[];models=0;}
 function setCamera(data){var w=data.cols||8,h=data.rows||8;if(kind==="tetris"){camera.position.set(0,0,40);camera.up.set(0,1,0);camera.lookAt(0,0,0);}else{var extent=kind==="celted"?12:kind==="block"?14:Math.max(w,h,kind==="jigsaw"?data.extra.n*1.66:0);camera.position.set(0,Math.max(24,extent*2.8),0);camera.up.set(0,0,-1);camera.lookAt(0,0,0);}}
 function drawGems(d){
  var n=8;floor(9.2,9.2,M.felt);for(var r=0;r<n;r++)for(var c=0;c<n;c++)tile(c-3.5,r-3.5,(r+c)%2?M.dark:M.felt,.94);
  d.items.forEach(function(it){var x=it.x-3.5,z=it.z-3.5;if(it.type==="stone"){var rock=new T.Mesh(new T.DodecahedronGeometry(.4,1),M.stone);rock.position.set(x,.28,z);rock.scale.set(1,.75,1);add(rock,true);return;}
   if(it.ice){var shell=new T.Mesh(new T.BoxGeometry(.88,.52,.88),M.ice);shell.position.set(x,.32,z);add(shell);}
   if(it.key){var key=keyModel();key.position.set(x,.48,z);key.rotation.x=Math.PI/2;add(key,true);}
   var gm=gemMesh(palette[it.color%palette.length],it.special?1:it.color%3);gm.position.set(x,.48,z);if(it.special)gm.scale.set(1.16,1.16,1.16);add(gm,{obj:gm,base:.48,amp:.07,speed:1.1,phase:it.x+it.z,rot:.48});
   if(it.special){var ring=new T.Mesh(new T.TorusGeometry(.45,.025,8,32),M.gold);ring.rotation.x=Math.PI/2;ring.position.set(x,.22,z);add(ring);}
  });
  for(var p=0;p<16;p++){var star=new T.Mesh(new T.SphereGeometry(.025,6,6),M.glow);star.position.set((Math.random()-.5)*8,1+Math.random()*1.5,(Math.random()-.5)*8);add(star,{obj:star,base:star.position.y,amp:.15,speed:.8+Math.random(),phase:p,rot:0});}
 }
 function matchStick(x,z,len,orient,angle){
  var g=new T.Group(),body=box(len,.07,.07,M.wood);g.add(body);var head=new T.Mesh(new T.SphereGeometry(.07,10,8),colored(0xe34c46,.28));head.position.x=-len/2+.03;g.add(head);
  if(orient==="v")g.rotation.y=Math.PI/2;else if(orient==="x")g.rotation.y=(angle||45)*Math.PI/180;
  g.position.set(x,.22,z);add(g,{obj:g,base:.22,amp:.018,speed:.8,phase:x+z,rot:.05});return g;
 }
 function drawMatches(d){
  var w=Math.max(2,d.cols)*1.1;floor(w+1,2.2,M.wood);
  for(var i=0;i<d.items.length;i++){var it=d.items[i];var x=(it.x-d.cols/2)*1.08,z=(it.z-.5)*1.05;var len=it.orientation==="h"?Math.max(.18,it.w*.92):Math.max(.18,it.h*.92);matchStick(x,z,len,it.orientation,it.angle);}
  for(var j=0;j<d.cols;j++){var plate=tile((j-(d.cols-1)/2)*1.08,0,M.paper,.98);}
  if(d.extra.moves>0)particleBurst(0,.7,0,0xff9a5c,12);
 }
 function pieceTexture(raw,id,n){
  var cv=document.createElement("canvas");cv.width=cv.height=128;var ctx=cv.getContext("2d"),img=document.querySelector('[data-jigsaw-workspace] img');
  try{if(img&&img.complete&&img.naturalWidth){var sx=(id%n)*img.naturalWidth/n,sy=Math.floor(id/n)*img.naturalHeight/n;ctx.drawImage(img,sx,sy,img.naturalWidth/n,img.naturalHeight/n,0,0,128,128);ctx.getImageData(0,0,1,1);}else throw new Error("no image");}
  catch(e){var hue=(id*47+195)%360;ctx.fillStyle="hsl("+hue+" 48% 42%)";ctx.fillRect(0,0,128,128);ctx.strokeStyle="#ffffff55";ctx.lineWidth=8;for(var i=0;i<8;i++){ctx.beginPath();ctx.moveTo(i*17,0);ctx.lineTo(128-i*11,128);ctx.stroke();}}
  var tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;ownedTextures.push(tex);return tex;
 }
 function jigsawShape(n,id){
  var sx=id%n,sy=Math.floor(id/n),hTop=sy===0?0:((sy*37+sx*19+n)%2?1:-1),hRight=sx===n-1?0:((sy*23+(sx+1)*41+n)%2?1:-1),hBottom=sy===n-1?0:-(( (sy+1)*37+sx*19+n)%2?1:-1),hLeft=sx===0?0:-((sy*23+sx*41+n)%2?1:-1);
  var s=new T.Shape();s.moveTo(-.5,-.5);
  function edge(x1,y1,x2,y2,sign,nx,ny){if(!sign){s.lineTo(x2,y2);return;}var dx=x2-x1,dy=y2-y1;var a={x:x1+dx*.34,y:y1+dy*.34},b={x:x1+dx*.43,y:y1+dy*.43},m={x:(x1+x2)/2,y:(y1+y2)/2},c={x:x1+dx*.57,y:y1+dy*.57},e={x:x1+dx*.66,y:y1+dy*.66},dep=sign*.17;s.lineTo(a.x,a.y);s.bezierCurveTo(a.x+nx*.04,a.y+ny*.04,b.x+nx*dep,b.y+ny*dep,m.x+nx*dep,m.y+ny*dep);s.bezierCurveTo(c.x+nx*dep,c.y+ny*dep,e.x+nx*.04,e.y+ny*.04,e.x,e.y);s.lineTo(x2,y2);}
  edge(-.5,-.5,.5,-.5,hTop,0,-1);edge(.5,-.5,.5,.5,hRight,1,0);edge(.5,.5,-.5,.5,hBottom,0,1);edge(-.5,.5,-.5,-.5,hLeft,-1,0);s.closePath();return s;
 }
 function drawJigsaw(d){
  var n=d.extra.n||3,worldW=n*1.66,worldH=n+1;floor(worldW+1,worldH+1,M.wood);
  var board=rounded(n+.16,n+.16,.18,M.felt,.08);board.rotation.x=-Math.PI/2;board.position.set(-worldW/2+n/2,.02,0);add(board);
  var img=document.querySelector('[data-jigsaw-workspace] img');if(img&&img.complete&&img.naturalWidth){try{var cv=document.createElement("canvas");cv.width=256;cv.height=256;cv.getContext("2d").drawImage(img,0,0,256,256);cv.getContext("2d").getImageData(0,0,1,1);var tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;ownedTextures.push(tx);var ghostMat=new T.MeshBasicMaterial({map:tx,transparent:true,opacity:d.extra.preview ? .5 : .15,side:T.DoubleSide});ownedMaterials.push(ghostMat);var ghost=new T.Mesh(new T.PlaneGeometry(n-.1,n-.1),ghostMat);ghost.rotation.x=-Math.PI/2;ghost.position.set(-worldW/2+n/2,.14,0);add(ghost);}catch(e){}}
  d.items.forEach(function(p){var geo=new T.ExtrudeGeometry(jigsawShape(n,p.id),{depth:.12,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.025,bevelThickness:.025});geo.center();var textureMap=pieceTexture(stateRef,p.id,n),material=new T.MeshPhysicalMaterial({map:textureMap,roughness:.38,metalness:.08,clearcoat:.7,side:T.DoubleSide});ownedMaterials.push(material);var mesh=new T.Mesh(geo,material);mesh.rotation.x=-Math.PI/2;mesh.rotation.y=num(p.rotation)*Math.PI/180;var x=p.x-worldW/2+.5,z=p.z-n/2+.5;mesh.position.set(x,.23+(p.placed ? .03 : 0),z);mesh.castShadow=true;mesh.receiveShadow=true;jigsawMeshes[p.id]=mesh;add(mesh,{obj:mesh,base:mesh.position.y,amp:p.placed ? .01 : .035,speed:.65,phase:p.id*.4,rot:.02});if(p.placed){var glow=new T.Mesh(new T.TorusGeometry(.48,.018,6,24),M.glow);glow.rotation.x=Math.PI/2;glow.position.set(x,.16,z);add(glow);}});
  
 }
 function updateJigsaw(S,d){if(!S||!d||!jigsawMeshes.length)return;var n=Math.max(2,num(S.n,3)),worldW=n*1.66;arr(S.pieces).forEach(function(p){var mesh=jigsawMeshes[num(p.id)];if(!mesh)return;mesh.position.x=num(p.x)-worldW/2+.5;mesh.position.z=num(p.y)-n/2+.5;mesh.position.y=.23+(p.placed ? .03 : 0);mesh.rotation.y=num(p.rotation)*Math.PI/180;});}
 function drawSnake(d){
  floor(11,11,M.felt);for(var i=-5;i<=5;i++){var a=box(10,.012,.012,M.glow);a.position.set(0,.01,i);add(a);var b=box(.012,.012,10,M.glow);b.position.set(i,.01,0);add(b);}
  var n=Math.max(8,num(d.extra.segments,18));var body=[];
  for(var j=0;j<n;j++){var m=new T.Mesh(new T.SphereGeometry(.19,16,12),colored(j===0?0x7bf7a5:0x23a96e,.24));m.scale.y=.82;add(m,{obj:m,base:.2,amp:.035,speed:1.4,phase:j*.32,rot:.2});body.push(m);}
  var head=new T.Group(),sphere=new T.Mesh(new T.SphereGeometry(.24,20,16),colored(0x8dffc0,.18));head.add(sphere);for(var e=0;e<2;e++){var eye=new T.Mesh(new T.SphereGeometry(.055,10,8),M.white);eye.position.set(e?-.12:.12,.07,.16);head.add(eye);var pupil=new T.Mesh(new T.SphereGeometry(.024,8,6),M.dark);pupil.position.set(e?-.12:.12,.07,.205);head.add(pupil);}add(head);snakeMeshes=body;snakeHead=head;
  arr(d.extra.obs).forEach(function(o){var rock=new T.Mesh(new T.DodecahedronGeometry(num(o.r)/100,1),M.stone);rock.position.set(o.x/100,.18,o.y/100);rock.scale.y=.72;add(rock,true);});
  arr(d.extra.foods).forEach(function(o){var fruit=new T.Mesh(new T.IcosahedronGeometry(Math.max(.12,num(o.r)/110),1),colored(0xffbf4f,.18));fruit.position.set(o.x/100,.32,o.y/100);add(fruit,true);});
  updateSnake(stateRef,d);
 }
 function updateSnake(S,d){
  if(!S||!d||!snakeMeshes.length)return;var n=snakeMeshes.length,path=arr(S._path),A=520;
  for(var i=0;i<n;i++){var p=i===0?{x:num(S._hx),y:num(S._hy)}:path[Math.min((i-1)*2,path.length-1)]||{x:0,y:0};var x=num(p.x),z=num(p.y),dx=Math.cos(num(S._ang)),dz=Math.sin(num(S._ang));if(i>0){var next=path[Math.min(i*2,path.length-1)]||p;dx=num(next.x)-x;dz=num(next.y)-z;var len=Math.hypot(dx,dz)||1;dx/=len;dz/=len;}var env=Math.min(1,i/3)*(1-.3*(i/n)),ph=num(S._wave)-i*.09,lat=20*env*Math.sin(ph),r=16*(.4+.6*Math.sqrt(Math.max(0,1-i/n)));var m=snakeMeshes[i];m.position.set((x-dz*lat)/100,.19+14*env*Math.cos(ph)/100,(z+dx*lat)/100);m.scale.setScalar(r/16);m.scale.y*=.82;}
  if(snakeHead){snakeHead.position.copy(snakeMeshes[0].position);snakeHead.rotation.y=-num(S._ang);}
 }
 function tetCells(cur){if(!cur)return[];var src=TETRO[cur.k]||TETRO.T,out=src.map(function(p){var x=p[0],y=p[1];for(var i=0;i<(num(cur.r)%4);i++){var nx=3-y;y=x;x=nx;}return[x+num(cur.x),y+num(cur.y)];});var minX=Math.min.apply(null,out.map(p=>p[0])),minY=Math.min.apply(null,out.map(p=>p[1]));return out.map(p=>[p[0]-minX,p[1]-minY]);}
 function tetCan(board,cur,y){var cells=tetCells(Object.assign({},cur,{y:y}));for(var i=0;i<cells.length;i++){var x=cells[i][0]+num(cur.x),yy=cells[i][1]+y;if(x<0||x>=10||yy>=22||yy>=0&&board[yy]&&board[yy][x])return false;}return true;}
 function drawTetris(d){
  var w=10,h=20;var bg=rounded(10.5,20.5,.35,M.dark,.08);bg.position.set(0,0,-.3);add(bg);
  for(var r=0;r<h;r++)for(var c=0;c<w;c++){var cell=rounded(.9,.9,.16,M.felt,.04);cell.position.set(c-4.5,9.5-r,0);add(cell);}
  var board=d.extra.board||[];for(var y=0;y<20;y++)for(var x=0;x<10;x++){var k=board[y]&&board[y][x];if(k){var cube=rounded(.86,.86,.28,colored(TETRO_COL(k),.2),.07);cube.position.set(x-4.5,9.5-y,.2);add(cube,{obj:cube,base:.2,amp:.015,speed:.6,phase:x+y,rot:0});}}
  var cur=d.extra.cur;if(cur){var gy=num(cur.y);while(tetCan(stateRef&&stateRef.board?stateRef.board:[],cur,gy+1))gy++;var ghostCells=tetCells(Object.assign({},cur,{y:gy}));ghostCells.forEach(function(p){var x=p[0]+num(cur.x),y=p[1]+gy;if(y>=2&&y<22){var m=rounded(.84,.84,.12,M.ghost,.06);m.position.set(x-4.5,9.5-(y-2),.12);add(m);}});var cells=tetCells(cur);cells.forEach(function(p){var x=p[0]+num(cur.x),y=p[1]+num(cur.y);if(y>=2&&y<22){var m=rounded(.86,.86,.3,colored(TETRO_COL(cur.k),.18),.07);m.position.set(x-4.5,9.5-(y-2),.32);add(m,{obj:m,base:.32,amp:.025,speed:1,phase:x+y,rot:.12});}});}
 }
 function TETRO_COL(k){if(typeof k==="number")return palette[k%palette.length];var map={I:0x46d8e8,O:0xffd34d,T:0xb28cff,S:0x55dc8a,Z:0xf16a7d,J:0x4f92ff,L:0xffa45d};return map[k]||0x9cc8e9;}
 function drawBlock(d){
  floor(11.5,13.8,M.wood);for(var r=0;r<10;r++)for(var c=0;c<10;c++)tile(c-4.5,r-4.5,(r+c)%2?M.felt:M.dark,.94);
  d.items.forEach(function(it){var m=rounded(.86,.86,.34,colored(palette[(it.color||1)%palette.length],.24),.07);m.rotation.x=-Math.PI/2;m.position.set(it.x-4.5,.32,it.z-4.5);add(m,{obj:m,base:.32,amp:.018,speed:.6,phase:it.x+it.z,rot:.05});});
  var tray=arr(d.extra.tray);tray.forEach(function(p,i){if(p.used)return;var ox=(i-1)*3.2,oz=6.1;arr(p.matrix).forEach(function(row,r){arr(row).forEach(function(v,c){if(!v)return;var m=rounded(.45,.45,.22,colored(palette[(i+2)%palette.length],.25),.06);m.rotation.x=-Math.PI/2;m.position.set(ox+(c-(row.length-1)/2)*.5,.32,oz+r*.5);add(m,true);});});});
  if(d.extra.drag&&d.extra.drag.valid)particleBurst(0,.45,4.7,0x7fffd0,8);
 }
 function bubbleColor(c){return [0x2ad47d,0xf34f63,0xffcc3d,0x35aaff][num(c)%4];}
 function drawBubbles(d){
  floor(9.5,10.5,M.water);for(var r=0;r<8;r++)for(var c=0;c<9;c++){var x=c*.88-3.52+(r%2?.44:0),z=r*.78-3.2;var base=box(.78,.035,.68,M.dark);base.position.set(x,.02,z);add(base);}
  d.items.forEach(function(it){var x=it.c*.88-3.52+(it.r%2?.44:0),z=it.r*.78-3.2;var bubbleMat=new T.MeshPhysicalMaterial({color:bubbleColor(it.color),roughness:.08,metalness:.05,clearcoat:1,clearcoatRoughness:.04,transmission:.06});ownedMaterials.push(bubbleMat);var b=new T.Mesh(new T.SphereGeometry(.36,20,16),bubbleMat);b.position.set(x,.44,z);add(b,{obj:b,base:.44,amp:.025,speed:1.2,phase:it.r+it.c,rot:.2});}
  );
  var shooter=new T.Group(),barrel=new T.Mesh(new T.CylinderGeometry(.22,.32,.9,18),M.metal);barrel.rotation.x=Math.PI/2;barrel.position.set(0,.5,4.35);shooter.add(barrel);var base=new T.Mesh(new T.CylinderGeometry(.55,.65,.25,24),M.gold);base.position.set(0,.18,4.65);shooter.add(base);add(shooter);
  var ballMat=new T.MeshPhysicalMaterial({color:bubbleColor(d.extra.ball),roughness:.08,clearcoat:1});ownedMaterials.push(ballMat);var ball=new T.Mesh(new T.SphereGeometry(.34,20,16),ballMat);ball.position.set(0,.62,3.95);add(ball,{obj:ball,base:.62,amp:.04,speed:1.5,phase:1,rot:.6});
  var nextMat=new T.MeshPhysicalMaterial({color:bubbleColor(d.extra.next),roughness:.08,clearcoat:1});ownedMaterials.push(nextMat);var next=new T.Mesh(new T.SphereGeometry(.2,16,12),nextMat);next.position.set(2.4,.48,4.45);add(next,true);
  var lineGeo=new T.BufferGeometry().setFromPoints([new T.Vector3(0,.48,3.8),new T.Vector3(0,.48,-4)]);var line=new T.Line(lineGeo,new T.LineDashedMaterial({color:0xc9faff,dashSize:.16,gapSize:.1,transparent:true,opacity:.7}));line.computeLineDistances();add(line);
  bubbleBall=ball;bubbleLine=line;lastBubbleAngle=d.extra.angle;
 }
 function updateBubbles(S,d){if(!S||!d)return;if(bubbleBall&&S._bubbleProjectile){bubbleBall.position.set((num(S._bubbleProjectile.x)-500)/110,.62,(num(S._bubbleProjectile.y)-500)/110);}var angle=num(S.aimAngle,-90);if(bubbleLine&&(lastBubbleAngle==null||Math.abs(angle-lastBubbleAngle)>.1)){var a=angle*Math.PI/180,pts=[new T.Vector3(0,.48,3.8),new T.Vector3(Math.cos(a)*4,.48,3.8+Math.sin(a)*7)],old=bubbleLine.geometry;bubbleLine.geometry=new T.BufferGeometry().setFromPoints(pts);bubbleLine.computeLineDistances();old.dispose();lastBubbleAngle=angle;}}
 function drawSokoban(d){
  var rows=d.rows,cols=d.cols;floor(cols+1,rows+1,M.stone);var map={};d.items.forEach(function(it){map[it.r+","+it.c]=it;});
  for(var r=0;r<rows;r++)for(var c=0;c<cols;c++){var it=map[r+","+c],x=c-(cols-1)/2,z=r-(rows-1)/2;if(it&&it.type==="wall"){var w=rounded(.95,.95,.62,M.stone,.08);w.rotation.x=-Math.PI/2;w.position.set(x,.3,z);add(w);}else{tile(x,z,M.felt,.94);if(it&&it.type==="goal"){var ring=new T.Mesh(new T.TorusGeometry(.28,.055,8,24),M.gold);ring.rotation.x=Math.PI/2;ring.position.set(x,.16,z);add(ring);}}}
  d.items.filter(it=>it.type==="crate").forEach(function(it){var m=crateModel();m.position.set(it.c-(cols-1)/2,.48,it.r-(rows-1)/2);add(m,true);});
  var p=d.items.find(it=>it.type==="player");if(p){var m=playerModel();m.position.set(p.c-(cols-1)/2,0,p.r-(rows-1)/2);add(m,{obj:m,base:0,amp:.04,speed:1.1,phase:0,rot:.18});}
 }
 function drawMaze(d){
  var n=d.rows;floor(n+1,n+1,M.stone);var map={};d.items.forEach(function(it){map[it.r+","+it.c]=it;});
  for(var r=0;r<n;r++)for(var c=0;c<n;c++){var it=map[r+","+c],x=c-(n-1)/2,z=r-(n-1)/2;if(it&&it.type==="wall"){var w=rounded(.94,.94,.52,M.stone,.06);w.rotation.x=-Math.PI/2;w.position.set(x,.24,z);add(w);}else{tile(x,z,M.felt,.92);if(it&&it.type==="trail"){var tr=new T.Mesh(new T.CircleGeometry(.18,16),M.glow);tr.rotation.x=-Math.PI/2;tr.position.set(x,.12,z);add(tr);}}}
  var exit=d.items.find(it=>it.type==="exit");if(exit){var ring=new T.Mesh(new T.TorusGeometry(.34,.06,8,24),M.gold);ring.rotation.x=Math.PI/2;ring.position.set(exit.c-(n-1)/2,.2,exit.r-(n-1)/2);add(ring,true);}
  var p=d.items.find(it=>it.type==="player");if(p){var m=playerModel();m.position.set(p.c-(n-1)/2,0,p.r-(n-1)/2);add(m,{obj:m,base:0,amp:.035,speed:1,phase:0,rot:.16});}
  if(d.extra.fog){var fog=new T.Mesh(new T.PlaneGeometry(n,n),new T.MeshBasicMaterial({color:0x081528,transparent:true,opacity:.25,depthWrite:false}));fog.rotation.x=-Math.PI/2;fog.position.y=.18;add(fog);}
 }
 function celticTexture(mask,rotation){
  var cv=document.createElement("canvas");cv.width=cv.height=128;var c=cv.getContext("2d");c.fillStyle="#0e2d38";c.fillRect(0,0,128,128);c.strokeStyle="#b98c45";c.lineWidth=7;c.lineCap="round";c.lineJoin="round";c.beginPath();c.moveTo(64,7);c.lineTo(116,37);c.lineTo(116,91);c.lineTo(64,121);c.lineTo(12,91);c.lineTo(12,37);c.closePath();c.stroke();c.strokeStyle="#f1d58a";c.lineWidth=4;
  for(var i=0;i<6;i++)if(mask&(1<<i)){var a=(Math.PI/3*i-Math.PI/6)+(rotation||0)*Math.PI/180;c.beginPath();c.moveTo(64,64);c.bezierCurveTo(64+Math.cos(a+.6)*20,64+Math.sin(a+.6)*20,64+Math.cos(a)*44,64+Math.sin(a)*44,64+Math.cos(a)*54,64+Math.sin(a)*54);c.stroke();}
  c.beginPath();c.arc(64,64,22,0,Math.PI*2);c.stroke();var t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;ownedTextures.push(t);return t;
 }
 function drawCelted(d){
  floor(12,12,M.dark);var items=d.items,coords=items.map(it=>({q:it.q,r:it.r})),maxQ=0,maxR=0;coords.forEach(p=>{maxQ=Math.max(maxQ,Math.abs(p.q));maxR=Math.max(maxR,Math.abs(p.r));});
  items.forEach(function(it){var x=(it.q+it.r/2)*.9,z=it.r*.78,geo=new T.CylinderGeometry(.48,.48,.18,6),textureMap=celticTexture(it.mask,it.rotation),material=new T.MeshPhysicalMaterial({map:textureMap,roughness:.38,metalness:.28,clearcoat:1}),m=new T.Mesh(geo,material);ownedMaterials.push(material);m.position.set(x,.14,z);m.rotation.y=num(it.rotation)*Math.PI/180;m.castShadow=true;m.receiveShadow=true;add(m,{obj:m,base:.14,amp:it.selected ? .055 : .015,speed:it.selected?1.5:.45,phase:it.id*.2,rot:.05});var ring=new T.Mesh(new T.TorusGeometry(.42,.018,6,24),it.selected?M.glow:M.gold);ring.rotation.x=Math.PI/2;ring.position.set(x,.25,z);add(ring);if(it.target){var glow=new T.Mesh(new T.TorusGeometry(.28,.025,6,24),M.glow);glow.rotation.x=Math.PI/2;glow.position.set(x,.27,z);add(glow);}});
  for(var p=0;p<20;p++){var star=new T.Mesh(new T.SphereGeometry(.025,6,6),M.glow);star.position.set((Math.random()-.5)*9,.6+Math.random(),(Math.random()-.5)*9);add(star,{obj:star,base:star.position.y,amp:.12,speed:.7+Math.random(),phase:p,rot:0});}
 }
 function draw(d){
  clear();setCamera(d);
  if(kind==="gems")drawGems(d);else if(kind==="matches")drawMatches(d);else if(kind==="jigsaw")drawJigsaw(d);else if(kind==="snake")drawSnake(d);else if(kind==="tetris"){d._rawBoard=d.extra.board||[];drawTetris(d);}else if(kind==="block")drawBlock(d);else if(kind==="bubbles")drawBubbles(d);else if(kind==="sokoban")drawSokoban(d);else if(kind==="maze")drawMaze(d);else if(kind==="celted")drawCelted(d);
  prevData=d;
 }
 function setState(S){
  stateRef=S;if(!S)return;var d=normalize(kind,S),h=stateHash(kind,d);dataRef=d;
  if(h!==lastHash){var old=prevData;lastHash=h;draw(d);if(old&&old.items&&d.items&&d.items.length<old.items.length)particleBurst(0,.65,0,kind==="matches"?0xff6d49:0x77e8ff,18);if(old&&kind==="sokoban"&&JSON.stringify(old.items)!==JSON.stringify(d.items))particleBurst(0,.5,0,0xffd36a,10);if(old&&kind==="jigsaw"&&old.items.filter(function(p){return p.placed;}).length<d.items.filter(function(p){return p.placed;}).length)particleBurst(0,.55,0,0x8ceaff,18);if(old&&kind==="maze"&&old.extra.moves!==d.extra.moves)particleBurst(0,.35,0,0x64e9ff,8);if(old&&kind==="celted"&&old.extra.moves!==d.extra.moves)particleBurst(0,.6,0,0xf3d27a,16);}
 }
 function updateLive(){
  if(kind==="snake"&&dataRef)updateSnake(stateRef,dataRef);
  if(kind==="bubbles"&&dataRef)updateBubbles(stateRef,dataRef);
  if(kind==="jigsaw"&&dataRef)updateJigsaw(stateRef,dataRef);
 }
 function resize(){var rect=host.getBoundingClientRect(),w=Math.floor(rect.width),h=Math.floor(rect.height),parent=host.parentElement,parentRect=parent&&parent.getBoundingClientRect();if(kind==="sokoban"||kind==="maze"){var flowWidth=Math.max(280,Math.floor(parentRect&&parentRect.width||host.clientWidth||window.innerWidth||352)),flowHeight=Math.max(220,Math.min(flowWidth,420));host.style.setProperty("position","relative","important");host.style.setProperty("inset","auto","important");host.style.setProperty("display","block","important");host.style.setProperty("box-sizing","border-box","important");host.style.setProperty("width",flowWidth+"px","important");host.style.setProperty("height",flowHeight+"px","important");host.style.setProperty("min-width","280px","important");host.style.setProperty("min-height","220px","important");host.style.setProperty("max-width","100%","important");host.style.setProperty("flex","0 0 auto","important");host.style.setProperty("align-self","stretch","important");host.style.setProperty("grid-column","1 / -1","important");rect=host.getBoundingClientRect();w=Math.floor(rect.width);h=Math.floor(rect.height);}else if((w<100||h<180)&&parentRect&&parentRect.width>=100&&parentRect.height>=180){host.style.setProperty("position","absolute","important");host.style.setProperty("top","0","important");host.style.setProperty("left","0","important");host.style.setProperty("right","auto","important");host.style.setProperty("bottom","auto","important");host.style.setProperty("width",Math.floor(parentRect.width)+"px","important");host.style.setProperty("height",Math.floor(parentRect.height)+"px","important");host.style.setProperty("min-width","280px","important");host.style.setProperty("min-height","180px","important");rect=host.getBoundingClientRect();w=Math.floor(rect.width);h=Math.floor(rect.height);}if(kind==="block"&&(w<100||h<180)){var side=Math.max(120,Math.min((window.innerWidth||352)-32,320));host.style.setProperty("display","block","important");host.style.setProperty("position","absolute","important");host.style.setProperty("width",side+"px","important");host.style.setProperty("height",side+"px","important");host.style.setProperty("min-width",side+"px","important");host.style.setProperty("min-height",side+"px","important");rect=host.getBoundingClientRect();w=Math.max(side,Math.floor(rect.width));h=Math.max(side,Math.floor(rect.height));}if(w<100||h<180){var fw=Math.max(280,Math.min(window.innerWidth||352,420)),fh=kind==="bubbles"?Math.max(240,Math.min(fw,360)):180;host.style.setProperty("display","block","important");host.style.setProperty("width",fw+"px","important");host.style.setProperty("height",fh+"px","important");host.style.setProperty("min-width",fw+"px","important");host.style.setProperty("min-height",fh+"px","important");rect=host.getBoundingClientRect();w=Math.max(fw,Math.floor(rect.width));h=Math.max(fh,Math.floor(rect.height));}if(w<100||h<180){host.style.setProperty("position","relative","important");host.style.setProperty("inset","auto","important");host.style.setProperty("display","block","important");host.style.setProperty("width","100%","important");host.style.setProperty("height","auto","important");host.style.setProperty("min-width","280px","important");host.style.setProperty("min-height","180px","important");host.style.setProperty("flex","0 0 auto","important");rect=host.getBoundingClientRect();w=Math.floor(rect.width);h=Math.floor(rect.height);if(w<100&&parentRect){w=Math.floor(parentRect.width);host.style.setProperty("width",w+"px","important");}if(h<180){h=180;host.style.setProperty("height",h+"px","important");}}if(w<100||h<180)return;renderer.setSize(w,h,false);var aspect=w/h,fit=kind==="tetris"?12:kind==="celted"?13:kind==="block"?14:Math.max(num((dataRef||{}).cols,8),num((dataRef||{}).rows,8),kind==="jigsaw"?num(dataRef&&dataRef.extra&&dataRef.extra.n,4)*1.66:0)*.62,halfH=Math.max(fit,fit/aspect)*1.12,halfW=halfH*aspect;camera.left=-halfW;camera.right=halfW;camera.top=halfH;camera.bottom=-halfH;setCamera(dataRef||{rows:8,cols:8,extra:{}});camera.updateProjectionMatrix();if(dataRef&&models===0)draw(dataRef);}
 function frame(ts){if(dead)return;raf=requestAnimationFrame(frame);if(!host.isConnected&&stateRef){var liveTarget=null;if(kind==="maze"){var liveGameStage=document.getElementById("stage"),mazeState=stateRef.mz,mazeUI=mazeState&&mazeState.ui,liveCard=mazeUI&&mazeUI.root;if(liveGameStage&&liveCard&&liveCard.nodeType===1&&!liveCard.isConnected){liveGameStage.appendChild(liveCard);}liveTarget=liveGameStage&&liveGameStage.querySelector(".mz2-stage")||document.querySelector("#stage .mz2-stage");if(liveTarget&&mazeUI){mazeUI.stage=liveTarget;var currentCard=liveTarget.closest(".card"),liveCanvas=liveTarget.querySelector("canvas.mz2-cv");if(currentCard)mazeUI.root=currentCard;if(liveCanvas)mazeUI.cv=liveCanvas;}}else{liveTarget=getBoard(kind,stateRef);}if(liveTarget&&liveTarget.isConnected){target=liveTarget;target.appendChild(host);resize();if(dataRef&&models===0)draw(dataRef);}}frames++;if(ts-lastPoll>45&&stateRef){lastPoll=ts;setState(stateRef);}var dt=Math.min(.05,(ts-(frame.last||ts))/1000);frame.last=ts;animated.forEach(function(a){if(!a.obj||!a.obj.parent)return;a.obj.position.y=a.base+Math.sin(ts*.001*a.speed+a.phase)*a.amp;if(a.rot)a.obj.rotation.y+=a.rot*dt;});updateLive();for(var pi=particles.length-1;pi>=0;pi--){var p=particles[pi];p.life-=dt;p.mesh.position.x+=p.vx*dt;p.mesh.position.y+=p.vy*dt;p.mesh.position.z+=p.vz*dt;p.vy-=1.8*dt;p.mesh.material.opacity=Math.max(0,p.life/p.max);if(p.life<=0){group.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();particles.splice(pi,1);models=Math.max(0,models-1);}}renderer.render(scene,camera);}
 raf=requestAnimationFrame(frame);
 if(typeof ResizeObserver!=="undefined"){resizeObs=new ResizeObserver(resize);resizeObs.observe(host);if(host.parentElement)resizeObs.observe(host.parentElement);}else window.addEventListener("resize",resize);
 resize();
 if(renderer.domElement.width>0&&renderer.domElement.height>0){renderer.render(scene,camera);frames++;}
 return{canvas:renderer.domElement,setState:setState,resize:resize,destroy:function(){dead=true;if(raf)cancelAnimationFrame(raf);if(resizeObs)resizeObs.disconnect();else window.removeEventListener("resize",resize);clear();Object.keys(mats).forEach(function(k){try{mats[k].dispose();}catch(e){}});Object.keys(M).forEach(function(k){try{M[k].dispose();}catch(e){}});Object.keys(tex).forEach(function(k){try{tex[k].dispose();}catch(e){}});renderer.dispose();renderer.forceContextLoss();if(renderer.domElement.parentNode)renderer.domElement.parentNode.removeChild(renderer.domElement);},stats:function(){return{kind:kind,models:models,animated:animated.length,particles:particles.length,frames:frames,renderer:!!renderer,width:host.clientWidth,height:host.clientHeight,ancestorChain:kind==="block"?blockAncestorChain(host):undefined};}};
}
function blockHostSize(target){var parent=target&&target.parentElement,targetRect=target&&target.getBoundingClientRect(),parentRect=parent&&parent.getBoundingClientRect(),viewport=Math.max(152,window.innerWidth||352),available=Math.min(viewport-32,parentRect&&parentRect.width>=120?parentRect.width:viewport-32,targetRect&&targetRect.width>=120?targetRect.width:viewport-32);if(!Number.isFinite(available)||available<120)available=Math.min(viewport-32,320);return Math.round(Math.max(120,Math.min(available,520)));}
function blockAncestorChain(node){var out=[];for(var n=node;n&&out.length<14;n=n.parentElement){var r=n.getBoundingClientRect(),s=getComputedStyle(n);out.push({tag:n.tagName,className:String(n.className||"").slice(0,120),display:s.display,visibility:s.visibility,width:Math.round(r.width),height:Math.round(r.height)});if(n.id==="stage")break;}return out;}
function ensureBlockHost(rec,S){var target=rec.target,host=rec.host;if(!target||!target.isConnected)return false;var side=blockHostSize(target),ancestor=target.parentElement,guard=0;while(ancestor&&ancestor!==document.body&&guard++<10){var cs=getComputedStyle(ancestor),ar=ancestor.getBoundingClientRect();if(cs.display==="none")ancestor.style.setProperty("display","block","important");if(cs.visibility==="hidden"||cs.visibility==="collapse")ancestor.style.setProperty("visibility","visible","important");if(ar.width<2){ancestor.style.setProperty("width","100%","important");ancestor.style.setProperty("min-width",side+"px","important");ancestor.style.setProperty("box-sizing","border-box","important");}if(ar.height<2)ancestor.style.setProperty("min-height",side+"px","important");if(ancestor.id==="stage")break;ancestor=ancestor.parentElement;}target.style.setProperty("display","block","important");target.style.setProperty("visibility","visible","important");target.style.setProperty("box-sizing","border-box","important");target.style.setProperty("position","relative","important");target.style.setProperty("width",side+"px","important");target.style.setProperty("height",side+"px","important");target.style.setProperty("min-width",side+"px","important");target.style.setProperty("min-height",side+"px","important");target.style.setProperty("flex","0 0 "+side+"px","important");if(!host.isConnected||host.parentNode!==target){if(rec.hidden)rec.hidden.forEach(function(x){if(x.el&&x.el.style){x.el.style.opacity=x.opacity;x.el.style.visibility=x.visibility;}});rec.hidden=hideNodes("block",S,target).map(function(el){return{el:el,opacity:el.style.opacity,visibility:el.style.visibility};});rec.hidden.forEach(function(x){x.el.style.opacity="0";x.el.style.visibility="visible";});target.appendChild(host);}host.style.setProperty("display","block","important");host.style.setProperty("visibility","visible","important");host.style.setProperty("position","absolute","important");host.style.setProperty("top","0","important");host.style.setProperty("left","0","important");host.style.setProperty("width",side+"px","important");host.style.setProperty("height",side+"px","important");host.style.setProperty("min-width",side+"px","important");host.style.setProperty("min-height",side+"px","important");return true;}
function attach(kind,S){
 if(!S)return null;var target=getBoard(kind,S);if(!target||!target.isConnected)return null;
 var old=records.get(S);if(old&&kind==="block"&&old.target!==target){old.hidden.forEach(function(x){if(x.el&&x.el.style){x.el.style.opacity=x.opacity;x.el.style.visibility=x.visibility;}});if(old.target&&old.target.style&&old.styleSnapshot)Object.keys(old.styleSnapshot).forEach(function(k){var v=old.styleSnapshot[k];if(v.value)old.target.style.setProperty(k,v.value,v.priority);else old.target.style.removeProperty(k);});old.styleSnapshot={};["position","width","height","min-width","min-height","box-sizing","display"].forEach(function(k){old.styleSnapshot[k]={value:target.style.getPropertyValue(k),priority:target.style.getPropertyPriority(k)};});old.target=target;old.hidden=[];if(!target.style.position||target.style.position==="static")target.style.setProperty("position","relative","important");target.style.setProperty("box-sizing","border-box","important");ensureBlockHost(old,S);old.state=S;old.instance.setState(S);old.instance.resize();return old.instance;}if(old&&old.target===target){if(kind==="block"){ensureBlockHost(old,S);}else if(!old.host.isConnected||old.host.parentNode!==target){destroyRecord(S,old);old=null;}else{old.state=S;old.instance.setState(S);old.instance.resize();return old.instance;}}
 if(old)destroyRecord(S,old);
 var styleSnapshot={};["position","width","height","min-width","min-height","box-sizing","display"].forEach(function(k){styleSnapshot[k]={value:target.style.getPropertyValue(k),priority:target.style.getPropertyPriority(k)};});target.style.setProperty("position","relative","important");target.style.setProperty("box-sizing","border-box","important");
 var blockHostSide=kind==="block"?blockHostSize(target):0;if(kind==="block"){target.style.setProperty("box-sizing","border-box","important");target.style.setProperty("position","relative","important");}
 if(kind==="tetris"){target.style.setProperty("width","100%","important");target.style.setProperty("min-width","280px","important");target.style.setProperty("min-height","360px","important");}
 var measured=target.getBoundingClientRect();if(kind!=="block"&&(measured.width<100||measured.height<180)){target.style.setProperty("display","block","important");target.style.setProperty("box-sizing","border-box","important");if(measured.width<100)target.style.setProperty("min-width","280px","important");if(measured.height<180)target.style.setProperty("min-height",kind==="bubbles"?"280px":"180px","important");}
 var host=document.createElement("div");host.className="um-p2-3d-host";host.setAttribute("data-um-p2-host",kind);host.style.cssText=kind==="tetris"?"position:absolute;inset:0;display:block;width:100%;min-width:280px;height:100%;min-height:360px;overflow:hidden;pointer-events:none;z-index:4;border-radius:inherit":kind==="block"?"position:absolute;top:0;left:0;display:block;overflow:hidden;pointer-events:none;z-index:4;border-radius:inherit":"position:absolute;inset:0;display:block;width:100%;min-width:280px;height:100%;min-height:180px;overflow:hidden;pointer-events:none;z-index:4;border-radius:inherit";
 var hidden=hideNodes(kind,S,target),saved=hidden.map(function(el){return{el:el,opacity:el.style.opacity,visibility:el.style.visibility};});saved.forEach(function(x){x.el.style.opacity="0";x.el.style.visibility="visible";});
 target.appendChild(host);host.style.setProperty("display","block","important");host.style.setProperty("box-sizing","border-box","important");if(kind==="sokoban"||kind==="maze"){var initialRect=target.getBoundingClientRect(),initialWidth=Math.max(280,Math.floor(initialRect.width||window.innerWidth||352)),initialHeight=Math.max(220,Math.min(initialWidth,420));host.style.setProperty("position","relative","important");host.style.setProperty("inset","auto","important");host.style.setProperty("width",initialWidth+"px","important");host.style.setProperty("height",initialHeight+"px","important");host.style.setProperty("min-width","280px","important");host.style.setProperty("min-height","220px","important");host.style.setProperty("max-width","100%","important");host.style.setProperty("flex","0 0 auto","important");host.style.setProperty("align-self","stretch","important");host.style.setProperty("grid-column","1 / -1","important");}else{host.style.setProperty("position","absolute","important");host.style.setProperty("top","0","important");host.style.setProperty("left","0","important");host.style.setProperty("width","100%","important");host.style.setProperty("height","100%","important");host.style.setProperty("min-width","280px","important");host.style.setProperty("min-height","180px","important");}var instance=mount(host,kind,target),rec={target:target,styleSnapshot:styleSnapshot,host:host,hidden:saved,instance:instance,state:S};records.set(S,rec);active.add(rec);S.__umP2Scene=instance;if(kind==="block")ensureBlockHost(rec,S);instance.setState(S);if(kind==="block")requestAnimationFrame(function(){requestAnimationFrame(function(){var live=records.get(S);if(live&&live.instance===instance){ensureBlockHost(live,S);instance.resize();requestAnimationFrame(function(){if(records.get(S)===live)instance.resize();});}});});return instance;
}
function attachAfterMount(kind,S,attempt){if(!S||S._over||attempt>12)return;var target=getBoard(kind,S),rec=records.get(S);if(target&&target.isConnected){var instance=attach(kind,S);if(instance){instance.resize();requestAnimationFrame(function(){if(S.__umP2Scene===instance){instance.setState(S);instance.resize();}});}}requestAnimationFrame(function(){attachAfterMount(kind,S,attempt+1);});if((kind==="bubbles"||kind==="sokoban"||kind==="maze"||kind==="tetris"||kind==="block")&&attempt===0){var retry=0;(function settleScene(){if(!S||S._over||retry++>=36)return;var live=root.Play&&root.Play.state===S,board=getBoard(kind,S);if(live&&board&&board.isConnected){var current=attach(kind,S);if(current){current.setState(S);current.resize();requestAnimationFrame(function(){if(S.__umP2Scene===current){current.setState(S);current.resize();}});}}if(retry<36)setTimeout(settleScene,60);})();}}
function destroyRecord(S,rec){try{rec.instance.destroy();}catch(e){}rec.hidden.forEach(function(x){if(x.el&&x.el.style){x.el.style.opacity=x.opacity;x.el.style.visibility=x.visibility;}});if(rec.host&&rec.host.parentNode)rec.host.parentNode.removeChild(rec.host);if(rec.target&&rec.target.style&&rec.styleSnapshot){Object.keys(rec.styleSnapshot).forEach(function(k){var v=rec.styleSnapshot[k];if(v.value)rec.target.style.setProperty(k,v.value,v.priority);else rec.target.style.removeProperty(k);});}active.delete(rec);if(S&&records.get(S)===rec)records.delete(S);if(S&&S.__umP2Scene===rec.instance)try{delete S.__umP2Scene;}catch(e){S.__umP2Scene=null;}}
function wrap(kind){
 var G=root.G&&root.G[kind];if(!G||G.__umP2Wrapped||typeof G.draw!=="function")return false;G.__umP2Wrapped=true;
 var draw=G.draw;G.draw=function(S){var out=draw.apply(this,arguments);try{attach(kind,S);attachAfterMount(kind,S,0);}catch(e){if(root.console)root.console.warn("Party2 scene",kind,e);}return out;};
 if(typeof G.sync==="function"){var sync=G.sync;G.sync=function(S){var out=sync.apply(this,arguments);try{attach(kind,S);}catch(e){}return out;};}
 if(typeof G.stop==="function"){var stop=G.stop;G.stop=function(S){var rec=S&&records.get(S);if(rec)destroyRecord(S,rec);return stop.apply(this,arguments);};}
 return true;
}
function install(){var missing=false;KINDS.forEach(function(k){if(!wrap(k))missing=true;});if(missing&&installAttempts++<300)setTimeout(install,120);}
var layoutObserver=null,layoutQueued=false;
function refresh(){var p=root.Play;if(p&&p.state&&KINDS.indexOf(p.type)>=0){var rec=records.get(p.state),target=getBoard(p.type,p.state);if(p.type==="block"&&rec&&target&&target!==rec.target){attach(p.type,p.state);return;}var instance=attach(p.type,p.state);if(p.type==="block"&&instance){var current=records.get(p.state);if(current)ensureBlockHost(current,p.state);instance.resize();}}}
function queueLayoutRefresh(){if(layoutQueued)return;layoutQueued=true;requestAnimationFrame(function(){layoutQueued=false;refresh();requestAnimationFrame(refresh);});}
function watchLayout(){if(layoutObserver||typeof MutationObserver==="undefined")return;var rootNode=document.body||document.documentElement;if(!rootNode)return;layoutObserver=new MutationObserver(function(){var p=root.Play;if(p&&p.state&&KINDS.indexOf(p.type)>=0)queueLayoutRefresh();});layoutObserver.observe(rootNode,{childList:true,subtree:true});window.addEventListener("resize",queueLayoutRefresh,{passive:true});if(window.visualViewport){window.visualViewport.addEventListener("resize",queueLayoutRefresh,{passive:true});window.visualViewport.addEventListener("scroll",queueLayoutRefresh,{passive:true});}}
function stats(){var out=[];active.forEach(function(r){out.push(r.instance.stats());});return out;}
function sync(kind,S){var instance=attach(kind,S);if(instance){instance.setState(S);instance.resize();requestAnimationFrame(function(){if(S&&S.__umP2Scene===instance){instance.setState(S);instance.resize();}});}return instance;}
 root.UMParty2Scene={revision:"160-party2",kinds:KINDS,normalize:normalize,attach:attach,sync:sync,refresh:refresh,stats:stats,ready:import(THREE_URL).then(function(){install();watchLayout();return true;})};
setTimeout(function(){install();watchLayout();},0);
})(window);
