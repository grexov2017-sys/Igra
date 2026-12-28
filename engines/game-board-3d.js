(function(root){
"use strict";
var THREE_URL="__UM_THREE_MODULE_URL__";
if(THREE_URL==="__UM_THREE_MODULE_URL__")THREE_URL=new URL("../games/vendor/three.module.js",document.currentScript.src).href;
root.UM_THREE_MODULE_URL=THREE_URL;
var kinds=["chess","checkers","backgammon","solitaire","mines","sea","p15"];
var TEXT_2D_GAMES=["cross","wordle","cryptogram","sudoku","nono","wordsearch","anagram","rebus","riddles","bulls","quiz","schulte","stroop"];
var textureCache=new Map();
function canvasTexture(T,kind){
 if(textureCache.has(kind))return textureCache.get(kind);
 var c=document.createElement("canvas");c.width=c.height=512;
 var x=c.getContext("2d"),g=x.createLinearGradient(0,0,512,512);
 var stops=kind==="wood"?["#4a2818","#9a6337","#32190f"]:kind==="felt"?["#073f35","#12634c","#052a27"]:kind==="ivory"?["#fff0c8","#c9ad78","#f9e6bd"]:kind==="metal"?["#344253","#b8c5d2","#202a38"]:kind==="water"?["#082c54","#147ba2","#061c3c"]:["#171d37","#343c62","#111629"];
 g.addColorStop(0,stops[0]);g.addColorStop(.5,stops[1]);g.addColorStop(1,stops[2]);x.fillStyle=g;x.fillRect(0,0,512,512);
 var seed=kind.split("").reduce((a,ch)=>Math.imul(a^ch.charCodeAt(0),16777619)>>>0,2166136261),rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 if(kind==="wood"){for(var i=0;i<180;i++){x.globalAlpha=.05+rnd()*.12;x.strokeStyle=rnd()>.5?"#f5c58b":"#160b07";x.lineWidth=.5+rnd()*2;x.beginPath();var y=rnd()*512;x.moveTo(0,y);for(var xx=0;xx<=512;xx+=24)x.lineTo(xx,y+Math.sin(xx*.024+i)*3+(rnd()-.5)*2);x.stroke();}}
 else if(kind==="felt"){x.globalAlpha=.12;x.fillStyle="#d8f6df";for(var j=0;j<3200;j++)x.fillRect(rnd()*512,rnd()*512,1,1);}
 else if(kind==="metal"||kind==="ivory"){for(var k=0;k<36;k++){x.globalAlpha=.12;x.fillStyle="#fff";x.beginPath();x.arc(rnd()*512,rnd()*512,1+rnd()*3,0,Math.PI*2);x.fill();}}
 else if(kind==="water"){x.globalAlpha=.2;x.strokeStyle="#b4f1ff";for(var q=0;q<42;q++){var yy=rnd()*512;x.beginPath();x.moveTo(0,yy);for(var z=0;z<512;z+=16)x.lineTo(z,yy+Math.sin(z*.04+q)*4);x.stroke();}}
 x.globalAlpha=1;
 var tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;textureCache.set(kind,tex);return tex;
}

function labelTexture(T,key,text,foreground,background){
 var cacheKey="label:"+key;if(textureCache.has(cacheKey))return textureCache.get(cacheKey);
 var cv=document.createElement("canvas");cv.width=256;cv.height=320;var x=cv.getContext("2d");
 var grad=x.createLinearGradient(0,0,256,320);grad.addColorStop(0,background||"#fff3d8");grad.addColorStop(1,"#d7c39f");
 x.fillStyle=grad;x.fillRect(0,0,256,320);x.strokeStyle="#b18b58";x.lineWidth=8;x.strokeRect(8,8,240,304);
 x.fillStyle=foreground||"#1e293b";x.textAlign="center";x.textBaseline="middle";x.font="900 112px Georgia,serif";x.fillText(String(text),128,158);
 var tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;textureCache.set(cacheKey,tex);return tex;
}
function bgPosition(i){var col=i>=12?23-i:i,half=col<6?0:1,slot=col%6;return{x:half?5.1-slot*.78:-5.1+slot*.78,z:i<12?-2.35:2.35};}
function makeMaterial(T,kind,color,roughness,metalness){
 return new T.MeshStandardMaterial({color:color||0xffffff,map:canvasTexture(T,kind),roughness:roughness==null?0.58:roughness,metalness:metalness||0});
}
function piece(T,type,side,mats){
 var g=new T.Group(),light=side!=="dark",m=light?mats.ivory:mats.metal,base=new T.Mesh(new T.CylinderGeometry(.31,.36,.13,32),m);base.position.y=.08;base.castShadow=true;g.add(base);
 if(type==="pawn"||type==="checker"){var stem=new T.Mesh(new T.CylinderGeometry(.12,.2,.34,24),m);stem.position.y=.3;g.add(stem);var head=new T.Mesh(new T.SphereGeometry(.16,24,16),m);head.position.y=.53;g.add(head);}
 else if(type==="king"||type==="queen"){var stem2=new T.Mesh(new T.CylinderGeometry(.13,.25,.58,28),m);stem2.position.y=.42;g.add(stem2);var orb=new T.Mesh(new T.SphereGeometry(.2,24,16),m);orb.position.y=.78;g.add(orb);if(type==="king"){var cross=new T.Mesh(new T.BoxGeometry(.09,.4,.09),m);cross.position.y=1.02;g.add(cross);var bar=new T.Mesh(new T.BoxGeometry(.27,.08,.08),m);bar.position.y=1.08;g.add(bar);}else{var crown=new T.Mesh(new T.ConeGeometry(.25,.3,8),m);crown.position.y=.98;g.add(crown);}}
 else {var stem3=new T.Mesh(new T.CylinderGeometry(.16,.27,.5,28),m);stem3.position.y=.36;g.add(stem3);var top=new T.Mesh(new T.SphereGeometry(.22,24,16),m);top.position.y=.68;g.add(top);}
 g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return g;
}
function createScene(T,host,kind,onCell,options){
 options=options||{};
 var gridRows=options.rows||((kind==="chess"||kind==="checkers")?8:kind==="sea"?10:kind==="p15"?4:kind==="solitaire"?13:8);
 var gridCols=options.cols||((kind==="solitaire")?7:gridRows);
 var scene=new T.Scene();scene.background=null;
 var camera=new T.OrthographicCamera(-10,10,10,-10,.1,100);camera.up.set(0,0,-1);camera.position.set(0,32,0);camera.lookAt(0,0,0);
 var renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:"high-performance"});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.domElement.className="um-board3d-canvas";renderer.domElement.style.cssText="display:block;width:100%;height:100%;touch-action:none;outline:none";
 host.appendChild(renderer.domElement);
 scene.add(new T.HemisphereLight(0xffe6c6,0x1b2537,2.1));
 var keyLight=new T.DirectionalLight(0xffe1b4,3.2);keyLight.position.set(-5,9,7);keyLight.castShadow=true;keyLight.shadow.mapSize.set(1024,1024);scene.add(keyLight);
 var rim=new T.PointLight(0x55c9ff,36,24);rim.position.set(5,5,-5);scene.add(rim);
 var mats={wood:makeMaterial(T,"wood",0xffffff,.56),felt:makeMaterial(T,"felt",0xffffff,.88),ivory:makeMaterial(T,"ivory",0xffffff,.28),metal:makeMaterial(T,"metal",0xffffff,.25,.65),water:makeMaterial(T,"water",0xffffff,.24,.25)};
 var rootGroup=new T.Group();scene.add(rootGroup);var cells=[],objects=[],animated=[],markMeshes=[],markState={sel:[],last:[],hint:[],targets:[]},ray=new T.Raycaster(),pointer=new T.Vector2(),disposed=false,raf=0,ro=null,frameCount=0;
 function disposeTree(obj){if(!obj)return;obj.traverse&&obj.traverse(n=>{if(n.geometry)n.geometry.dispose();});}
 function clear(){while(rootGroup.children.length){var o=rootGroup.children[0];rootGroup.remove(o);disposeTree(o);}cells=[];objects=[];animated=[];markMeshes=[];}
 function clearDynamic(){objects.forEach(o=>{rootGroup.remove(o);disposeTree(o);});objects=[];animated=[];clearMarks();}
 function addCell(index,x,z,w,d,mat){var m=new T.Mesh(new T.BoxGeometry(w,.12,d),mat);m.position.set(x,0,z);m.userData.cell=index;m.receiveShadow=true;m.castShadow=true;rootGroup.add(m);cells.push(m);return m;}
 function addBoard(w,d,mat){var b=new T.Mesh(new T.BoxGeometry(w,.24,d),mat);b.position.y=-.18;b.receiveShadow=true;b.castShadow=true;rootGroup.add(b);}
 function makeGrid(rows,cols,size,kindName){
  var cell=size,offsetX=-(cols-1)*cell/2,offsetZ=-(rows-1)*cell/2;
  for(var r=0;r<rows;r++)for(var c=0;c<cols;c++){var index=r*cols+c,mat=(r+c)%2?mats.wood:mats.ivory;if(kindName==="mines")mat=(r+c)%2?mats.metal:mats.wood;if(kindName==="sea")mat=mats.water;addCell(index,offsetX+c*cell,offsetZ+r*cell,cell*.96,cell*.96,mat);}
 }
 function build(){
  clear();
  if(kind==="chess"||kind==="checkers"){addBoard(8.7,8.7,mats.wood);makeGrid(8,8,1,kind);}
  else if(kind==="mines"){addBoard(gridCols+.4,gridRows+.4,mats.wood);makeGrid(gridRows,gridCols,1,kind);}
  else if(kind==="sea"){addBoard(10.5,10.5,mats.wood);makeGrid(10,10,1,kind);}
  else if(kind==="p15"){addBoard(gridCols*1.1+.3,gridRows*1.1+.3,mats.wood);makeGrid(gridRows,gridCols,1.05,kind);}
  else if(kind==="backgammon"){
   addBoard(12,7,mats.wood);
   for(var i=0;i<24;i++){var pos=bgPosition(i),shape=new T.Shape();shape.moveTo(-.42,0);shape.lineTo(.42,0);shape.lineTo(0,2.45);shape.closePath();var geo=new T.ShapeGeometry(shape);geo.rotateX(i<12?Math.PI/2:-Math.PI/2);var tri=new T.Mesh(geo,i%2?mats.ivory:mats.metal);tri.material.side=T.DoubleSide;tri.position.set(pos.x,.02,pos.z);tri.castShadow=true;rootGroup.add(tri);var hitGeo=new T.BoxGeometry(.70,.08,2.30),hitMat=new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});var hitArea=new T.Mesh(hitGeo,hitMat);hitArea.position.set(pos.x,.12,i<12?-1.20:1.20);hitArea.userData.cell=i;rootGroup.add(hitArea);cells.push(hitArea);}
  }else if(kind==="solitaire"){
   addBoard(6.6,10.4,mats.felt);
   var cell=.75,ox=-3*cell,oz=-6*cell;
   for(var p=0;p<13;p++)for(var c2=0;c2<7;c2++){var x2=ox+c2*cell,z2=oz+p*cell,slotMesh=new T.Mesh(new T.BoxGeometry(.68,.07,.86),mats.metal);slotMesh.position.set(x2,.02,z2);rootGroup.add(slotMesh);slotMesh.userData.cell=p*7+c2;cells.push(slotMesh);}
  }
 }
 function paintMarks(){
  markMeshes.forEach(o=>{rootGroup.remove(o);disposeTree(o);});markMeshes=[];
  function ring(index,color,y){
   var rows=gridRows,cols=gridCols,x,z;
   if(kind==="backgammon"){var pos=bgPosition(index);x=pos.x;z=pos.z;}
   else if(kind==="solitaire"){x=(index%7-3)*.75;z=(Math.floor(index/7)-6)*.75;}
   else{x=index%cols-(cols-1)/2;z=Math.floor(index/cols)-(rows-1)/2;}
   var mesh=new T.Mesh(new T.RingGeometry(.28,.39,28),new T.MeshBasicMaterial({color:color,transparent:true,opacity:.85,side:T.DoubleSide,depthWrite:false}));
   mesh.rotation.x=-Math.PI/2;mesh.position.set(x,.15+(y||0),z);rootGroup.add(mesh);markMeshes.push(mesh);
  }
  markState.last.forEach(i=>ring(i,0xe8b34b,0));
  markState.sel.forEach(i=>ring(i,0xffd76a,.02));
  markState.targets.forEach(i=>ring(i,0x39df9a,.04));
  markState.hint.forEach(i=>ring(i,0x55c9ff,.06));
 }
 function clearMarks(){markState={sel:[],last:[],hint:[],targets:[]};paintMarks();}
 function mark(list,cls){markState[cls==="sel"?"sel":cls==="last"?"last":"hint"]=(list||[]).slice();paintMarks();}
 function dots(list){markState.targets=(list||[]).slice();paintMarks();}
 function update(state){
  state=state||{};
  var nextRows=(kind==="mines"||kind==="p15")?(state.n||gridRows):gridRows;
  var nextCols=(kind==="mines"||kind==="p15")?(state.n||gridCols):gridCols;
  if(nextRows!==gridRows||nextCols!==gridCols){gridRows=nextRows;gridCols=nextCols;build();}
  clearDynamic();
  function put(obj,x,z,index,y){obj.position.set(x,y == null ? 0.18 : y,z);obj.userData.cell=index;rootGroup.add(obj);objects.push(obj);animated.push({obj:obj,phase:Math.random()*6.28,base:y == null ? 0.18 : y});}
  if(kind==="chess"||kind==="checkers"){
   (state.pieces||[]).forEach(function(p){var sq=p.square!=null?p.square:(p.row*8+p.col),x=(p.col!=null?p.col:sq%8)-3.5,z=(p.row!=null?p.row:Math.floor(sq/8))-3.5;var type=kind==="checkers"?(p.king?"king":"checker"):p.type||"pawn";put(piece(T,type,p.side||p.color,mats),x,z,sq,.16);});
  }else if(kind==="backgammon"){
   (state.points||[]).forEach(function(n,i){var pos=bgPosition(i);for(var k=0;k<Math.abs(n);k++){var chip=new T.Mesh(new T.CylinderGeometry(.34,.34,.15,32),n>0?mats.ivory:mats.metal);put(chip,pos.x,pos.z+(i<12?1:-1)*k*.23,i,.14+k*.15);}});
  }else if(kind==="mines"){
   (state.cells||[]).forEach(function(c,i){if(!c.open&&!c.flag)return;var obj=new T.Group(),body=c.mine?new T.Mesh(new T.SphereGeometry(.24,18,14),mats.metal):c.flag?new T.Mesh(new T.ConeGeometry(.22,.48,3),mats.ivory):new T.Mesh(new T.BoxGeometry(.52,.12,.52),mats.ivory);obj.add(body);if(c.open&&!c.mine&&c.number){var tex=labelTexture(T,"mine-"+c.number,String(c.number),["#2563eb","#16a34a","#dc2626","#7c3aed","#b45309","#0891b2","#334155","#111827"][Math.min(7,c.number-1)],"#f5ecd8");var face=new T.Mesh(new T.PlaneGeometry(.48,.48),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));face.rotation.x=-Math.PI/2;face.position.y=.075;obj.add(face);}put(obj,i%gridCols-(gridCols-1)/2,Math.floor(i/gridCols)-(gridRows-1)/2,i,.2);});
  }else if(kind==="sea"){
   (state.ships||[]).forEach(function(s){var hull=new T.Mesh(new T.BoxGeometry(s.length||2,.28,.62),mats.wood);hull.rotation.y=s.rotation||0;put(hull,s.x||0,s.z||0,s.index||0,.25);});
   (state.shots||[]).forEach(function(s){var idx=typeof s==="number"?s:s.index,hit=typeof s==="number"?false:!!s.hit;var marker=new T.Mesh(new T.SphereGeometry(hit ? 0.2 : 0.12,14,10),hit?mats.ivory:mats.metal);put(marker,idx%10-4.5,Math.floor(idx/10)-4.5,idx,.24);});
  }else if(kind==="p15"){
   (state.tiles||[]).forEach(function(v,i){if(!v)return;var tile=new T.Group(),body=new T.Mesh(new T.BoxGeometry(.9,.28,.9),mats.ivory);tile.add(body);var badge=new T.Mesh(new T.PlaneGeometry(.72,.72),new T.MeshBasicMaterial({map:labelTexture(T,"p15-"+v,String(v),"#233047","#f5e8ca"),side:T.DoubleSide}));badge.rotation.x=-Math.PI/2;badge.position.y=.15;tile.add(badge);put(tile,i%gridCols-(gridCols-1)/2,Math.floor(i/gridCols)-(gridRows-1)/2,i,.24);});
  }else if(kind==="solitaire"){
   (state.cards||[]).forEach(function(c,i){var card=new T.Group(),body=new T.Mesh(new T.BoxGeometry(.64,.08,.82),c.face?mats.ivory:mats.metal);card.add(body);var key=c.face?"card-"+c.suit+"-"+c.value:"card-back",label=c.face?String(c.value)+(c.suit||""):"✦",fg=c.suit==="♥"||c.suit==="♦"?"#c3263c":"#17243a",bg=c.face?"#fff4dd":"#173e65",tex=labelTexture(T,key,label,fg,bg),face=new T.Mesh(new T.PlaneGeometry(.58,.76),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));face.rotation.x=-Math.PI/2;face.position.y=.045;card.add(face);var x=c.x!=null?c.x:(c.col-3)*.75,z=c.z!=null?c.z:(c.row-6)*.75;put(card,x,z,c.cell==null?i:c.cell,.18+(c.stack||0)*.025);});
  }
  if(kind==="sea")cells.forEach(function(obj,i){animated.push({obj:obj,phase:i*.31,base:obj.position.y});});
  paintMarks();
 }
 function resize(){if(disposed)return;var w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight),aspect=w/h,extentX=kind==="backgammon"?6:kind==="solitaire"?3.3:kind==="sea"?5.25:kind==="mines"?gridCols/2+.2:kind==="p15"?gridCols*.55+.2:gridCols/2+.35,extentZ=kind==="backgammon"?3.5:kind==="solitaire"?5.2:kind==="sea"?5.25:kind==="mines"?gridRows/2+.2:kind==="p15"?gridRows*.55+.2:gridRows/2+.35,halfH=Math.max(extentZ,extentX/aspect)*1.12,halfW=halfH*aspect;renderer.setSize(w,h,false);camera.left=-halfW;camera.right=halfW;camera.top=halfH;camera.bottom=-halfH;camera.position.set(0,32,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0);camera.updateProjectionMatrix();}
 function pick(e){camera.updateMatrixWorld(true);var r=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-r.left)/r.width)*2-1;pointer.y=-((e.clientY-r.top)/r.height)*2+1;ray.setFromCamera(pointer,camera);var hit=ray.intersectObjects(cells,false)[0];if(hit&&onCell)onCell(hit.object.userData.cell,e);}
 var frameError=null;
 function scheduleFrame(){if(disposed||document.hidden||raf)return;raf=root.requestAnimationFrame(frame);}
 function frame(t){raf=0;if(disposed||document.hidden)return;scheduleFrame();frameCount++;try{var sec=t*.001;animated.forEach(function(a){a.obj.position.y=a.base+Math.sin(sec*1.6+a.phase)*.025;a.obj.rotation.y=Math.sin(sec*.5+a.phase)*.025;});renderer.render(scene,camera);frameError=null;}catch(error){frameError=String(error&&error.stack||error);}}
 function restartFrameLoop(){if(raf)root.cancelAnimationFrame(raf);raf=0;if(!disposed&&!document.hidden)frame(root.performance&&root.performance.now?root.performance.now():Date.now());}
 function onVisibilityChange(){if(document.hidden){if(raf)root.cancelAnimationFrame(raf);raf=0;}else{restartFrameLoop();}}
 function onPageShow(){restartFrameLoop();}
 build();resize();renderer.domElement.addEventListener("pointerup",pick);ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;if(ro)ro.observe(host);else window.addEventListener("resize",resize);document.addEventListener("visibilitychange",onVisibilityChange);root.addEventListener("pageshow",onPageShow);scheduleFrame();
 return{kind:kind,setState:update,resize:resize,clearMarks:clearMarks,mark:mark,dots:dots,stats:function(){return{kind:kind,cellCount:cells.length,objectCount:objects.length,animatedCount:animated.length,textureCount:textureCache.size};},motionSample:function(){var a=animated[0];return a?{y:a.obj.position.y,rotation:a.obj.rotation.y,frame:frameCount,frameError:frameError,hidden:document.hidden,disposed:disposed,canvasConnected:renderer.domElement.isConnected,hostConnected:host.isConnected,animated:animated.length}:null;},hitCellAt:function(x,y){camera.updateMatrixWorld(true);var r=renderer.domElement.getBoundingClientRect();pointer.x=((x-r.left)/r.width)*2-1;pointer.y=-((y-r.top)/r.height)*2+1;ray.setFromCamera(pointer,camera);var hits=ray.intersectObjects(cells,false);return hits.length?hits[0].object.userData.cell:null;},projectCell:function(index){var cell=cells[index];if(!cell)throw new Error("3D cell is unavailable: "+kind+" #"+index);scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);var p3=cell.getWorldPosition(new T.Vector3());if(kind!=="backgammon")p3.y+=.061;p3.project(camera);var r=renderer.domElement.getBoundingClientRect();return{x:r.left+(p3.x+1)*r.width/2,y:r.top+(1-p3.y)*r.height/2};},destroy:function(){if(disposed)return;disposed=true;if(raf)root.cancelAnimationFrame(raf);raf=0;document.removeEventListener("visibilitychange",onVisibilityChange);root.removeEventListener("pageshow",onPageShow);renderer.domElement.removeEventListener("pointerup",pick);if(ro)ro.disconnect();else window.removeEventListener("resize",resize);clear();renderer.dispose();renderer.forceContextLoss();if(renderer.domElement.parentNode)renderer.domElement.parentNode.removeChild(renderer.domElement);}};
}
function mount(host,kind,onCell,options){
 if(!host||kinds.indexOf(kind)<0)throw new Error("Unsupported 3D board kind: "+kind);
 return import(THREE_URL).then(function(T){if(!T||T.REVISION!=="160")throw new Error("Three.js r160 is required");return createScene(T,host,kind,onCell,options);});
}
function makeOverlay(kind,S,board,state,onCell,options){
 if(TEXT_2D_GAMES.indexOf(kind)>=0)return null;
 if(!board||!board.isConnected)return null;
 var old=S.__um3dOverlay;
 if(old&&(old.board!==board||!old.host.isConnected)){old.destroy();old=null;}
 if(!old){
  board.style.position="relative";
  var host=document.createElement("div");host.className="um-board3d-overlay";host.style.cssText="position:absolute;inset:0;z-index:8;width:100%;height:100%;min-height:180px;overflow:hidden;border-radius:inherit;background:rgba(5,12,25,.08)";
  var saved=[];
  Array.from(board.children).forEach(el=>{if(el!==host){saved.push([el,el.style.visibility]);el.style.visibility="hidden";}});
  board.appendChild(host);
  old={kind:kind,board:board,host:host,instance:null,pending:state,dead:false,saved:saved,destroy:function(){if(old.dead)return;old.dead=true;if(old.instance)old.instance.destroy();old.saved.forEach(([el,v])=>{if(el&&el.style)el.style.visibility=v;});if(old.host.parentNode)old.host.parentNode.removeChild(old.host);if(S.__um3dOverlay===old)delete S.__um3dOverlay;}};
  S.__um3dOverlay=old;
  mount(host,kind,function(index){if(!old.dead&&root.Play&&root.Play.state===S)onCell(index);},options).then(function(instance){if(old.dead||!host.isConnected){instance.destroy();return;}old.instance=instance;instance.setState(old.pending);}).catch(function(err){if(!old.dead){old.destroy();if(root.console)console.warn("3D board fallback",kind,err);}});
 }else{old.pending=state;if(old.instance)old.instance.setState(state);}
 return old;
}
function wrapDraw(kind,findBoard,mapState,onCell,options){
 var G=root.G&&root.G[kind];if(!G||typeof G.draw!=="function"||G.__um3dWrapped)return;
 G.__um3dWrapped=true;var draw=G.draw,stop=G.stop;
 G.draw=function(S){var out=draw.apply(this,arguments);try{var board=findBoard(S);if(board)makeOverlay(kind,S,board,mapState(S),idx=>onCell(S,idx),typeof options==="function"?options(S):options||{});}catch(e){if(root.console)console.warn("3D adapter",kind,e);}return out;};
 G.stop=function(S){if(S&&S.__um3dOverlay)S.__um3dOverlay.destroy();if(stop)return stop.apply(this,arguments);};
}
function wrapSync(kind,findBoard,mapState,onCell,options){
 var G=root.G&&root.G[kind];if(!G||typeof G.sync!=="function"||G.__um3dSyncWrapped)return;
 G.__um3dSyncWrapped=true;var sync=G.sync;
 G.sync=function(S){var out=sync.apply(this,arguments);try{var board=findBoard(S);if(board)makeOverlay(kind,S,board,mapState(S),idx=>onCell(S,idx),typeof options==="function"?options(S):options||{});}catch(e){if(root.console)root.console.warn("3D sync adapter",kind,e);}return out;};
}
function installAdapters(){
 wrapDraw("backgammon",S=>document.querySelector("#stage .um-bg-board"),S=>({points:S.p||[]}),function(S,i){var b=document.querySelector('#stage .um-bg-board [data-point-index="'+i+'"]');if(b)b.click();});
 wrapDraw("mines",S=>document.querySelector("#stage .mn"),S=>({n:S.n,cells:(S.g||[]).flat().map(c=>({open:!!c.o,flag:!!c.f,mine:!!c.m&&!!c.o,number:c.n}))}),function(S,i){var r=Math.floor(i/S.n),c=i%S.n;if(S.flagMode)root.G.mines.flag(S,r,c);else root.G.mines.open(S,r,c);},S=>({rows:S.n,cols:S.n}));
 wrapDraw("p15",S=>document.querySelector("#stage .p15"),S=>({n:S.n,tiles:S.t||[]}),function(S,i){root.G.p15.move(S,i);},S=>({rows:S.n,cols:S.n}));
 var seaBoard=function(S){return S.ui&&(S.phase==="setup"?S.ui.my&&S.ui.my.grid:S.ui.en&&S.ui.en.grid);};
 var seaState=function(S){var side=S.phase==="setup"?S.my:S.en,ships=[];if(S.phase==="setup")(side.ships||[]).forEach(function(sh,i){var cells=sh.cells||[],r=0,c=0;cells.forEach(p=>{r+=p[0];c+=p[1];});if(cells.length){r/=cells.length;c/=cells.length;}ships.push({index:i,length:sh.size,x:c-4.5,z:r-4.5,rotation:sh.hor?0:Math.PI/2});});var shots=[];for(var r=0;r<10;r++)for(var c=0;c<10;c++){var v=side.shots&&side.shots[r]?side.shots[r][c]:0;if(v)shots.push({index:r*10+c,hit:v===2});}return{ships:ships,shots:shots};};
 var seaCell=function(S,i){root.G.sea.tap(S,S.phase==="setup"?"my":"en",Math.floor(i/10),i%10);};
 wrapDraw("sea",seaBoard,seaState,seaCell,{rows:10,cols:10});
 wrapSync("sea",seaBoard,seaState,seaCell,{rows:10,cols:10});
 wrapDraw("solitaire",S=>{var b=document.querySelector("#stage [data-sol-col]");return b&&b.parentNode&&b.parentNode.parentNode;},S=>{
  var cards=[];(S.cols||[]).forEach((col,c)=>col.forEach((card,row)=>cards.push({col:c,row:row,stack:row,face:!!card.up,suit:["♠","♥","♣","♦"][card.s],value:card.v===1?"A":card.v===11?"J":card.v===12?"Q":card.v===13?"K":String(card.v),cell:row*7+c})));
  return{cards:cards};
 },function(S,i){var col=i%7,row=Math.floor(i/7),b=document.querySelector('#stage [data-sol-col="'+col+'"][data-sol-idx="'+row+'"]');if(b)b.click();},{rows:13,cols:7});
 wrapDraw("checkers",S=>S.ui&&S.ui.board&&S.ui.board.root&&S.ui.board.root.querySelector(".b2-board"),S=>{
  var pieces=[];for(var i=0;i<64;i++){var v=S.pos.b[i];if(v)pieces.push({square:i,side:v>0?"light":"dark",king:Math.abs(v)===2});}
  return{pieces:pieces};
 },function(S,i){root.G.checkers.tap(S,i);},{rows:8,cols:8});
}
root.UMBoard3D={revision:"160",kinds:kinds.slice(),mount:mount,textureCache:textureCache,makeOverlay:makeOverlay,installAdapters:installAdapters};
installAdapters();
})(typeof window!=="undefined"?window:globalThis);
