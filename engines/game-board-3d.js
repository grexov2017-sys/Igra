(function(root){
"use strict";
var THREE_URL="__UM_THREE_MODULE_URL__";root.UM_THREE_MODULE_URL=THREE_URL;
var kinds=["chess","checkers","backgammon","solitaire","mines","sea","p15"];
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
function makeMaterial(T,kind,color,roughness,metalness){
 return new T.MeshStandardMaterial({color:color||0xffffff,map:canvasTexture(T,kind),roughness:roughness==null?.58:roughness,metalness:metalness||0});
}
function roundedBox(T,w,h,d,r,mat){
 var group=new T.Group(),mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return group;
}
function piece(T,type,side,mats){
 var g=new T.Group(),light=side!=="dark",m=light?mats.ivory:mats.metal,base=new T.Mesh(new T.CylinderGeometry(.31,.36,.13,32),m);base.position.y=.08;base.castShadow=true;g.add(base);
 if(type==="pawn"||type==="checker"){var stem=new T.Mesh(new T.CylinderGeometry(.12,.2,.34,24),m);stem.position.y=.3;g.add(stem);var head=new T.Mesh(new T.SphereGeometry(.16,24,16),m);head.position.y=.53;g.add(head);}
 else if(type==="king"||type==="queen"){var stem=new T.Mesh(new T.CylinderGeometry(.13,.25,.58,28),m);stem.position.y=.42;g.add(stem);var orb=new T.Mesh(new T.SphereGeometry(.2,24,16),m);orb.position.y=.78;g.add(orb);if(type==="king"){var cross=new T.Mesh(new T.BoxGeometry(.09,.4,.09),m);cross.position.y=1.02;g.add(cross);var bar=new T.Mesh(new T.BoxGeometry(.27,.08,.08),m);bar.position.y=1.08;g.add(bar);}else{var crown=new T.Mesh(new T.ConeGeometry(.25,.3,8),m);crown.position.y=.98;g.add(crown);}}
 else {var stem=new T.Mesh(new T.CylinderGeometry(.16,.27,.5,28),m);stem.position.y=.36;g.add(stem);var top=new T.Mesh(new T.SphereGeometry(.22,24,16),m);top.position.y=.68;g.add(top);}
 g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return g;
}
function createScene(T,host,kind,onCell){
 var scene=new T.Scene();scene.background=null;
 var camera=new T.PerspectiveCamera(36,1,.1,100);camera.position.set(0,kind==="sea"?10:kind==="solitaire"?11:9,kind==="sea"?10:kind==="solitaire"?9:8);camera.lookAt(0,0,0);
 var renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:"high-performance"});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.domElement.className="um-board3d-canvas";renderer.domElement.style.cssText="display:block;width:100%;height:100%;touch-action:none;outline:none";
 host.appendChild(renderer.domElement);
 scene.add(new T.HemisphereLight(0xffe6c6,0x1b2537,2.1));
 var key=new T.DirectionalLight(0xffe1b4,3.2);key.position.set(-5,9,7);key.castShadow=true;key.shadow.mapSize.set(1024,1024);scene.add(key);
 var rim=new T.PointLight(0x55c9ff,36,24);rim.position.set(5,5,-5);scene.add(rim);
 var mats={wood:makeMaterial(T,"wood",0xffffff,.56),felt:makeMaterial(T,"felt",0xffffff,.88),ivory:makeMaterial(T,"ivory",0xffffff,.28),metal:makeMaterial(T,"metal",0xffffff,.25,.65),water:makeMaterial(T,"water",0xffffff,.24,.25)};
 var root=new T.Group();scene.add(root);var cells=[],objects=[],animated=[],ray=new T.Raycaster(),pointer=new T.Vector2(),disposed=false,raf=0,down=null;
 function clear(){while(root.children.length){var o=root.children[0];root.remove(o);o.traverse&&o.traverse(n=>{if(n.geometry)n.geometry.dispose();});}cells=[];objects=[];animated=[];}
 function addCell(index,x,z,w,d,mat){var m=new T.Mesh(new T.BoxGeometry(w,.12,d),mat);m.position.set(x,0,z);m.userData.cell=index;m.receiveShadow=true;m.castShadow=true;root.add(m);cells.push(m);return m;}
 function addBoard(w,d,mat){var b=new T.Mesh(new T.BoxGeometry(w,.24,d),mat);b.position.y=-.18;b.receiveShadow=true;b.castShadow=true;root.add(b);}
 function makeGrid(rows,cols,size,kindName){
  var cell=size,offsetX=-(cols-1)*cell/2,offsetZ=-(rows-1)*cell/2;
  for(var r=0;r<rows;r++)for(var c=0;c<cols;c++){var index=r*cols+c,mat=(r+c)%2?mats.wood:mats.ivory;if(kindName==="mines")mat=(r+c)%2?mats.metal:mats.wood;if(kindName==="sea")mat=mats.water;addCell(index,offsetX+c*cell,offsetZ+r*cell,cell*.96,cell*.96,mat);}
 }
 function build(){
  clear();
  if(kind==="chess"||kind==="checkers"){addBoard(8.7,8.7,mats.wood);makeGrid(8,8,1,kind);}
  else if(kind==="mines"){addBoard(8.4,8.4,mats.wood);makeGrid(8,8,1,kind);}
  else if(kind==="sea"){addBoard(10.5,10.5,mats.wood);makeGrid(10,10,1,kind);}
  else if(kind==="p15"){addBoard(4.5,4.5,mats.wood);makeGrid(4,4,1.05,kind);}
  else if(kind==="backgammon"){
   addBoard(12,7,mats.wood);
   for(var i=0;i<24;i++){var side=i<12?1:-1,col=i%12,half=col<6?0:1,slot=col%6,x=(half?1:-1)*(1.2+slot*.78),z=side*2.35;var tri=new T.Mesh(new T.ConeGeometry(.42,2.6,3),i%2?mats.ivory:mats.metal);tri.rotation.x=Math.PI;tri.position.set(x,.04,z);tri.castShadow=true;root.add(tri);cells.push(tri);tri.userData.cell=i;}
  } else if(kind==="solitaire"){
   addBoard(8,10,mats.felt);
   for(var p=0;p<7;p++)for(var c2=0;c2<7;c2++){var x2=(c2-3)*1.05,z2=(p-3)*1.25;var slot=new T.Mesh(new T.BoxGeometry(.9,.08,1.2),mats.metal);slot.position.set(x2,.02,z2);root.add(slot);slot.userData.cell=p*7+c2;cells.push(slot);}
  }
 }
 function update(state){
  state=state||{};objects.forEach(o=>root.remove(o));objects=[];animated=[];
  function put(obj,x,z,index,y){obj.position.set(x,y||.18,z);obj.userData.cell=index;root.add(obj);objects.push(obj);animated.push({obj:obj,phase:Math.random()*6.28,base:y||.18});}
  if(kind==="chess"||kind==="checkers"){
   var list=state.pieces||[];
   list.forEach(function(p){var x=(p.col!=null?p.col:p.square%8)-3.5,z=(p.row!=null?p.row:Math.floor(p.square/8))-3.5;var type=kind==="checkers"?(p.king?"king":"checker"):p.type||"pawn";put(piece(T,type,p.side||p.color,mats),x,z,p.square,.16);});
  }else if(kind==="backgammon"){
   (state.points||[]).forEach(function(n,i){var side=i<12?1:-1,col=i%12,half=col<6?0:1,slot=col%6,x=(half?1:-1)*(1.2+slot*.78),z=side*2.35;for(var k=0;k<Math.abs(n);k++){var chip=new T.Mesh(new T.CylinderGeometry(.34,.34,.15,32),n>0?mats.ivory:mats.metal);put(chip,x,z+(n>0?1:-1)*k*.23,i,.14+k*.15);}});
  }else if(kind==="mines"){
   (state.cells||[]).forEach(function(c,i){if(!c.open&&!c.flag)return;var obj=c.mine?new T.Mesh(new T.SphereGeometry(.24,18,14),mats.metal):new T.Mesh(new T.BoxGeometry(.52,.12,.52),mats.ivory);put(obj,i%8-3.5,Math.floor(i/8)-3.5,i,.2);});
  }else if(kind==="sea"){
   (state.ships||[]).forEach(function(s){var hull=new T.Mesh(new T.BoxGeometry(s.length||2,.28,.62),mats.wood);hull.rotation.y=s.rotation||0;put(hull,s.x||0,s.z||0,s.index||0,.25);});
   (state.shots||[]).forEach(function(i){var hit=new T.Mesh(new T.SphereGeometry(.13,12,10),mats.metal);put(hit,i%10-4.5,Math.floor(i/10)-4.5,i,.24);});
  }else if(kind==="p15"){
   (state.tiles||[]).forEach(function(v,i){if(!v)return;var tile=new T.Group(),body=new T.Mesh(new T.BoxGeometry(.9,.28,.9),mats.ivory);tile.add(body);var badge=new T.Mesh(new T.CylinderGeometry(.25,.25,.04,24),mats.metal);badge.position.y=.17;tile.add(badge);put(tile,i%4-1.5,Math.floor(i/4)-1.5,i,.24);});
  }else if(kind==="solitaire"){
   (state.cards||[]).forEach(function(c,i){var card=new T.Group(),body=new T.Mesh(new T.BoxGeometry(.78,.08,1.05),c.face?mats.ivory:mats.metal);card.add(body);put(card,c.x!=null?c.x:(i%7-3)*1.05,c.z!=null?c.z:(Math.floor(i/7)-3)*1.25,i,.18+(c.stack||0)*.035);});
  }
 }
 function resize(){if(disposed)return;var w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();camera.position.y=kind==="mines"||kind==="sea"||kind==="p15"?Math.max(7,w/55):kind==="solitaire"?11:9;camera.lookAt(0,0,0);}
 function pick(e){var r=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-r.left)/r.width)*2-1;pointer.y=-((e.clientY-r.top)/r.height)*2+1;ray.setFromCamera(pointer,camera);var hit=ray.intersectObjects(cells,false)[0];if(hit&&onCell)onCell(hit.object.userData.cell,e);}
 function frame(t){if(disposed)return;raf=requestAnimationFrame(frame);var sec=t*.001;animated.forEach(function(a){a.obj.position.y=a.base+Math.sin(sec*1.6+a.phase)*.025;a.obj.rotation.y=Math.sin(sec*.5+a.phase)*.025;});renderer.render(scene,camera);}
 build();resize();renderer.domElement.addEventListener("pointerup",pick);var ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;if(ro)ro.observe(host);else window.addEventListener("resize",resize);raf=requestAnimationFrame(frame);
 return{kind:kind,setState:update,resize:resize,destroy:function(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);renderer.domElement.removeEventListener("pointerup",pick);if(ro)ro.disconnect();else window.removeEventListener("resize",resize);clear();mats.wood.map.dispose();mats.felt.map.dispose();mats.ivory.map.dispose();mats.metal.map.dispose();mats.water.map.dispose();renderer.dispose();renderer.forceContextLoss();if(renderer.domElement.parentNode)renderer.domElement.parentNode.removeChild(renderer.domElement);}};
}
function mount(host,kind,onCell){
 if(!host||kinds.indexOf(kind)<0)throw new Error("Unsupported 3D board kind: "+kind);
 return import(THREE_URL).then(function(T){if(!T||T.REVISION!=="160")throw new Error("Three.js r160 is required");return createScene(T,host,kind,onCell);});
}
root.UMBoard3D={revision:"160",kinds:kinds.slice(),mount:mount,textureCache:textureCache};
})(typeof window!=="undefined"?window:globalThis);
