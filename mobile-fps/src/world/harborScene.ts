import * as THREE from 'three';
import { createConcreteMaterial, createContainerMaterial, generateBrickPbr, generateWoodPbr } from '../graphics/proceduralPbr';
import { enhancePbrMaterial, enhanceEnvironment } from '../graphics/HybridAssetLoader';
function box(scene:THREE.Scene,material:THREE.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number):THREE.Mesh{
 const g=new THREE.BoxGeometry(sx,sy,sz);g.setAttribute('uv2',g.attributes.uv);const m=new THREE.Mesh(g,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m;
}
function stairs(scene:THREE.Scene,material:THREE.Material,x:number,z:number,count:number,rise:number,run:number):void{
 for(let i=0;i<count;i++)box(scene,material,x,i*rise+rise*.5,z-i*run,2.6,rise,run+.08);
}
function skyMaterial():THREE.ShaderMaterial{
 return new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{sunDirection:{value:new THREE.Vector3(-.42,.58,.68).normalize()},time:{value:0}},vertexShader:`varying vec3 vDirection;void main(){vDirection=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,fragmentShader:`varying vec3 vDirection;uniform vec3 sunDirection;uniform float time;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 float clouds(vec2 p){float n=0.0,a=.55;for(int i=0;i<5;i++){n+=noise(p)*a;p=p*2.03+vec2(13.1,7.7);a*=.5;}return n;}
 void main(){vec3 d=normalize(vDirection);float h=max(d.y,0.0);vec3 horizon=vec3(.78,.84,.86),zenith=vec3(.12,.39,.68);vec3 sky=mix(horizon,zenith,pow(h,.62));float sun=pow(max(dot(d,normalize(sunDirection)),0.0),850.0);float halo=pow(max(dot(d,normalize(sunDirection)),0.0),18.0);sky+=vec3(1.0,.76,.5)*(sun*5.0+halo*.32);vec2 uv=d.xz/(max(.18,d.y)+.35);float c=clouds(uv*2.1+vec2(time*.001,0.0));float cloud=smoothstep(.53,.73,c)*smoothstep(-.05,.25,d.y);sky=mix(sky,vec3(.91,.93,.94),cloud*.82);gl_FragColor=vec4(sky,1.0);}`});
}
function addCrane(scene:THREE.Scene,x:number,z:number,metal:THREE.Material,yellow:THREE.Material):void{
 const tower=box(scene,metal,x,15,z,1.1,30,1.1);tower.userData.nonBlocking=true;
 for(let i=0;i<9;i++){const brace=box(scene,yellow,x,3+i*3,z,1.4,.16,1.4);brace.userData.nonBlocking=true;}
 const boom=box(scene,yellow,x+17,30,z,34,.7,.8);boom.userData.nonBlocking=true;
 const back=box(scene,metal,x-6,29,z,12,.55,.65);back.userData.nonBlocking=true;
 const counter=box(scene,metal,x-10,27,z,4,4,4);counter.userData.nonBlocking=true;
 for(let i=0;i<5;i++){const cable=box(scene,metal,x+6+i*5,25,z,.08,9,.08);cable.userData.nonBlocking=true;}
}
export function createHarborScene(scene:THREE.Scene,renderer:THREE.WebGLRenderer):void{
 scene.fog=new THREE.FogExp2(0x9eb7c5,.0018);
 const sky=new THREE.Mesh(new THREE.SphereGeometry(680,48,32),skyMaterial());sky.name='procedural-atmosphere';sky.userData.nonBlocking=true;scene.add(sky);
 const concrete=createConcreteMaterial(),container=createContainerMaterial();
 const brickMaps=generateBrickPbr(1024,113),woodMaps=generateWoodPbr(1024,227);
 const brick=new THREE.MeshStandardMaterial({...brickMaps,color:0xffffff,roughness:.88}),wood=new THREE.MeshStandardMaterial({...woodMaps,color:0xffffff,roughness:.86});
 const asphalt=new THREE.MeshStandardMaterial({color:0x343b3c,roughness:.9,metalness:.08});
 const env=(import.meta as ImportMeta & {env?:Record<string,string|undefined>}).env ?? {};
 void enhancePbrMaterial(asphalt,{albedo:env.VITE_ASPHALT_ALBEDO_URL || 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/terrain/grasslight-big.jpg',normal:env.VITE_ASPHALT_NORMAL_URL,roughness:env.VITE_ASPHALT_ROUGHNESS_URL,ao:env.VITE_ASPHALT_AO_URL});
 void enhanceEnvironment(renderer,scene,{hdri:env.VITE_ENVIRONMENT_HDR_URL || 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/equirectangular/venice_sunset_1k.hdr'});
 const darkMetal=new THREE.MeshStandardMaterial({color:0x29383c,roughness:.48,metalness:.82});
 const safety=new THREE.MeshStandardMaterial({color:0xb68b45,roughness:.65,metalness:.42});
 const glass=new THREE.MeshPhysicalMaterial({color:0x8dbac4,roughness:.1,metalness:.15,transmission:.22,transparent:true,opacity:.76,envMapIntensity:1.5});
 box(scene,asphalt,0,-.18,-16,300,.35,300);
 const puddleMat=new THREE.MeshStandardMaterial({color:0x71858a,metalness:.25,roughness:.06,envMapIntensity:1.8,transparent:true,opacity:.78,depthWrite:false});for(let i=0;i<18;i++){const puddle=new THREE.Mesh(new THREE.CircleGeometry(1,32),puddleMat);puddle.rotation.x=-Math.PI/2;puddle.scale.set(1.2+(i%4)*.7,.45+(i%3)*.28,1);puddle.position.set(-118+(i*37)%235,.006,-118+(i*53)%220);puddle.userData.nonBlocking=true;scene.add(puddle);}const shaftMat=new THREE.MeshBasicMaterial({color:0xffdca2,transparent:true,opacity:.075,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});for(let i=0;i<9;i++){const shaft=new THREE.Mesh(new THREE.PlaneGeometry(7,28),shaftMat);shaft.position.set(-74+i*18,10,-35+(i%3)*30);shaft.rotation.y=-.32;shaft.userData.nonBlocking=true;scene.add(shaft);}
 // Broad industrial apron, service lanes, painted lane separators.
 for(let lane=-2;lane<=2;lane++){const mark=box(scene,new THREE.MeshStandardMaterial({color:0xd9c69a,roughness:.82}),lane*18,.012,-16, .22,.025,250);mark.userData.nonBlocking=true;}
 // Main warehouse shells with open loading bays and elevated interior walkways.
 for(const [x,z,w,d] of [[-55,-38,30,54],[55,-48,34,60],[-88,28,30,42],[88,30,32,44]] as const){
  box(scene,brick,x,7,z-d/2,w,14,.7);
  box(scene,darkMetal,x,13.8,z,w+1,.5,d+1);
  box(scene,concrete,x-w/2,4,z,.7,8,d);
  box(scene,concrete,x+w/2,4,z,.7,8,d);
  const bayWidth=6,wallWidth=(w-bayWidth*3)/4;
  for(let segment=0;segment<4;segment++)box(scene,brick,x-w/2+wallWidth/2+segment*(wallWidth+bayWidth),7,z+d/2,wallWidth,14,.7);
  for(let bay=0;bay<3;bay++)box(scene,concrete,x-w/2+wallWidth+bayWidth/2+bay*(wallWidth+bayWidth),10.5,z+d/2,bayWidth,7,.7);
  box(scene,asphalt,x,.18,z,w-1,.35,d-1);
  box(scene,concrete,x,4.2,z,w-2,.35,d-2);
  box(scene,darkMetal,x,8,z,w-2,.25,d-2);
  stairs(scene,safety,x-w/2+3,z+d/2-5,16,.25,.48);
  for(let bay=0;bay<3;bay++){const gx=x-w/2+5+bay*(w-10)/2;box(scene,darkMetal,gx,2.5,z+d/2+.1,.16,5,.25);const lintel=box(scene,darkMetal,gx,5.2,z+d/2+.1,5,.35,.3);lintel.userData.nonBlocking=true;}
  const pane=box(scene,glass,x+w/2-.08,9,z-d/2+8,.1,3,7);pane.userData.breakableGlass=true;pane.userData.penetrationResistance=.08;
 }
 // Corrugated cargo rows: repeated rib geometry is instanced to reduce draw calls.
 const ribGeo=new THREE.BoxGeometry(.12,2.8,.12),ribMat=new THREE.MeshStandardMaterial({color:0x9b7660,metalness:.68,roughness:.56});
 const ribs=new THREE.InstancedMesh(ribGeo,ribMat,168),dummy=new THREE.Object3D();let ribIndex=0;
 for(let row=0;row<6;row++)for(let n=0;n<28;n++){dummy.position.set(-112+n*8,1.55,55+row*7);dummy.scale.set(1,1,1);dummy.updateMatrix();ribs.setMatrixAt(ribIndex++,dummy.matrix);}
 ribs.count=ribIndex;ribs.instanceMatrix.needsUpdate=true;ribs.userData.nonBlocking=true;scene.add(ribs);
 for(let row=0;row<3;row++)for(let n=0;n<7;n++){
  const x=-104+n*30,z=57+row*9;
  box(scene,container,x,1.45,z,12,2.9,6);
  for(let k=0;k<10;k++){const rib=box(scene,darkMetal,x-5.3+k*1.18,1.45,z+3.06,.08,2.75,.12);rib.userData.nonBlocking=true;}
  box(scene,darkMetal,x,1.45,z-3.08,11.8,2.75,.1);
 }
 // Wood pallet stacks, sandbag firing positions and concrete jersey barriers.
 for(let i=0;i<16;i++){const x=-38+(i%8)*11,z=16+Math.floor(i/8)*8;box(scene,wood,x,.14,z,2.4,.25,1.5);for(let layer=0;layer<2;layer++)box(scene,wood,x, .35+layer*.25,z,2.2,.18,1.35);}
 const sand=new THREE.MeshStandardMaterial({color:0x9a896c,roughness:1});
 for(let i=0;i<18;i++){const x=-8+(i%9)*2,z=20+Math.floor(i/9)*1.2;const bag=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.55,3,8),sand);bag.rotation.z=Math.PI/2;bag.position.set(x,.36,z);bag.castShadow=true;scene.add(bag);}
 for(let i=0;i<20;i++)box(scene,concrete,-128+i*13,.65,104,4,1.3,1.1);
 // Distant port gantry cranes and lighting masts.
 addCrane(scene,-112,-112,darkMetal,safety);addCrane(scene,104,-120,darkMetal,safety);
 for(let i=0;i<12;i++){const x=-125+i*23,z=-85-(i%3)*15;const pole=box(scene,darkMetal,x,7,z,.18,14,.18);pole.userData.nonBlocking=true;const lamp=new THREE.PointLight(0xffd5a0,22,25,2);lamp.position.set(x,13.8,z);scene.add(lamp);}
 // Roadside vegetation and low perimeter walls.
 const trunk=new THREE.MeshStandardMaterial({color:0x554536,roughness:1}),leaf=new THREE.MeshStandardMaterial({color:0x355d43,roughness:1});
 for(let i=0;i<34;i++){const x=-137+i*8.3,z=116+(i%3)*2;const t=new THREE.Mesh(new THREE.CylinderGeometry(.13,.2,2.8,7),trunk);t.position.set(x,1.4,z);scene.add(t);const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.45,1),leaf);crown.position.set(x,3.4,z);crown.scale.set(1.1,1.4,.9);crown.castShadow=true;scene.add(crown);}
 box(scene,concrete,0,1.4,132,280,2.8,.8);box(scene,concrete,-140,1.4,-5,.8,2.8,270);box(scene,concrete,140,1.4,-5,.8,2.8,270);
 // Foreground service vehicles: body, cab glazing, wheels, bumpers and lamps.
 const vehicleBody=new THREE.MeshStandardMaterial({color:0x485451,metalness:.48,roughness:.55}),rubber=new THREE.MeshStandardMaterial({color:0x111719,roughness:.98});
 for(const [x,z] of [[-25,8],[30,12],[-72,22],[74,20]] as const){
  box(scene,vehicleBody,x,.9,z,5.4,1.45,2.5);box(scene,vehicleBody,x-1.25,1.9,z,2.6,1.1,2.35);
  box(scene,glass,x-1.25,1.95,z,2.45,.82,2.2);
  for(const dx of [-1.8,1.8])for(const dz of [-1.12,1.12]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.52,.52,.28,16),rubber);wheel.rotation.x=Math.PI/2;wheel.position.set(x+dx,.53,z+dz);wheel.castShadow=true;scene.add(wheel);}
  for(const dz of [-.78,.78]){const head=new THREE.Mesh(new THREE.BoxGeometry(.12,.22,.35),new THREE.MeshStandardMaterial({color:0xf4d9a1,emissive:0x6a4b20}));head.position.set(x-2.74,1.02,z+dz);scene.add(head);}
 }
 // Steam and drifting atmospheric dust are low-cost additive point clouds.
 const dustGeo=new THREE.BufferGeometry(),dustCount=420,dustPositions=new Float32Array(dustCount*3),dustSpeeds=new Float32Array(dustCount);
 for(let i=0;i<dustCount;i++){dustPositions[i*3]=(Math.random()-.5)*230;dustPositions[i*3+1]=1+Math.random()*18;dustPositions[i*3+2]=-125+Math.random()*245;dustSpeeds[i]=.15+Math.random()*.55;}
 dustGeo.setAttribute('position',new THREE.BufferAttribute(dustPositions,3));const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xd7d1bd,size:.13,transparent:true,opacity:.3,depthWrite:false}));dust.name='atmospheric-dust';dust.userData.speeds=dustSpeeds;dust.userData.animateDust=true;dust.userData.nonBlocking=true;scene.add(dust);
 const sun=new THREE.DirectionalLight(0xffe0b7,3.4);sun.position.set(-65,95,65);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-155;sun.shadow.camera.right=155;sun.shadow.camera.top=155;sun.shadow.camera.bottom=-155;sun.shadow.bias=-.00012;scene.add(sun);
 scene.add(new THREE.HemisphereLight(0xa9d6f5,0x51483c,1.8));
 const pmrem=new THREE.PMREMGenerator(renderer),envScene=new THREE.Scene();envScene.background=new THREE.Color(0x8fb8d5);envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100,32,20),skyMaterial()));envScene.add(new THREE.HemisphereLight(0xc5e3ff,0x695442,2.2));const envSun=new THREE.DirectionalLight(0xffdfb5,3);envSun.position.set(-1,2,1);envScene.add(envSun);scene.environment=pmrem.fromScene(envScene,0.04).texture;pmrem.dispose();
}
