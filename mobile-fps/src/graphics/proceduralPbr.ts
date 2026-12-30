import * as THREE from 'three';
export interface PbrMaps { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; metalnessMap: THREE.CanvasTexture; aoMap: THREE.CanvasTexture; }
function hash(x:number,y:number,seed:number):number{const v=Math.sin(x*127.1+y*311.7+seed*74.7)*43758.5453;return v-Math.floor(v);}
function texture(canvas:HTMLCanvasElement,color=false):THREE.CanvasTexture{const t=new THREE.CanvasTexture(canvas);t.wrapS=THREE.RepeatWrapping;t.wrapT=THREE.RepeatWrapping;t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;return t;}
function createMaps(size:number,seed:number,kind:'concrete'|'container'|'brick'|'wood'):PbrMaps{
 const canvases=Array.from({length:5},()=>{const c=document.createElement('canvas');c.width=size;c.height=size;return c;});
 const contexts=canvases.map(c=>c.getContext('2d',{willReadFrequently:true}));
 if(contexts.some(c=>!c))throw new Error('Canvas 2D context is unavailable');
 const [albedo,normal,roughness,metalness,ao]=contexts as CanvasRenderingContext2D[];
 const base=albedo.createImageData(size,size),height=new Float32Array(size*size);
 const palette=kind==='container'?[67,91,83]:kind==='brick'?[126,66,48]:kind==='wood'?[112,79,48]:[92,99,99];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,p=i*4,grain=hash(x,y,seed),broad=hash(x>>4,y>>4,seed+7),fine=hash(x>>2,y>>2,seed+19);
  let relief=grain*.45+broad*.3+fine*.25,crack=0,paint=1;
  if(kind==='container'){const rib=(x%48<5)?0.3:0;relief+=rib;crack=hash(x>>5,y>>4,seed+21)>.985?.55:0;paint=hash(x>>3,y>>3,seed+29)>.9?.72:1;}
  if(kind==='brick'){const mortar=(y%56<5||x%112<5)?-.38:0;relief+=mortar;paint=hash(x>>4,y>>4,seed+5)>.96?.7:1;}
  if(kind==='wood'){const grainLine=Math.sin(x*.075+hash(x>>3,y>>3,seed)*2)*.08;relief+=grainLine;crack=(y%160<4)?-.25:0;}
  if(kind==='concrete'&&hash(x>>3,y>>3,seed+31)>.997)crack=-.5;
  height[i]=relief+crack;
  const rust=kind==='container'&&hash(x>>4,y>>4,seed+41)>.92?-.24:0;
  for(let k=0;k<3;k++)base.data[p+k]=Math.max(0,Math.min(255,(palette[k]+(grain-.5)*34+(broad-.5)*25+crack*45+rust*90)*paint));
  base.data[p+3]=255;
 }
 albedo.putImageData(base,0,0);
 const n=normal.createImageData(size,size),r=roughness.createImageData(size,size),m=metalness.createImageData(size,size),a=ao.createImageData(size,size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,p=i*4,dx=height[y*size+Math.max(0,x-1)]-height[y*size+Math.min(size-1,x+1)],dy=height[Math.max(0,y-1)*size+x]-height[Math.min(size-1,y+1)*size+x],len=Math.hypot(dx*3.4,dy*3.4,1);
  n.data[p]=255*(.5+dx*3.4/len*.5);n.data[p+1]=255*(.5+dy*3.4/len*.5);n.data[p+2]=255*(.5+.5/len);n.data[p+3]=255;
  const wet=kind==='concrete'&&hash(x>>5,y>>5,seed+81)>.96?35:0,rv=(kind==='container'?105:kind==='wood'?195:215)+hash(x,y,seed+61)*35-wet;
  r.data[p]=rv;r.data[p+1]=rv;r.data[p+2]=rv;r.data[p+3]=255;
  const mv=kind==='container'?145+hash(x,y,seed+71)*70:kind==='wood'?8:kind==='brick'?5:10;
  m.data[p]=mv;m.data[p+1]=mv;m.data[p+2]=mv;m.data[p+3]=255;
  const av=195+Math.min(1,Math.abs(height[i]))*55;a.data[p]=av;a.data[p+1]=av;a.data[p+2]=av;a.data[p+3]=255;
 }
 normal.putImageData(n,0,0);roughness.putImageData(r,0,0);metalness.putImageData(m,0,0);ao.putImageData(a,0,0);
 return{map:texture(canvases[0],true),normalMap:texture(canvases[1]),roughnessMap:texture(canvases[2]),metalnessMap:texture(canvases[3]),aoMap:texture(canvases[4])};
}
export function generateConcretePbr(size=1024,seed=17):PbrMaps{return createMaps(size,seed,'concrete');}
export function generateContainerPbr(size=1024,seed=43):PbrMaps{return createMaps(size,seed,'container');}
export function generateBrickPbr(size=1024,seed=71):PbrMaps{return createMaps(size,seed,'brick');}
export function generateWoodPbr(size=1024,seed=97):PbrMaps{return createMaps(size,seed,'wood');}
export function createConcreteMaterial():THREE.MeshStandardMaterial{const maps=generateConcretePbr();for(const map of Object.values(maps))map.repeat.set(5,5);return new THREE.MeshStandardMaterial({...maps,color:0xffffff,roughness:.92,metalness:.05});}
export function createContainerMaterial():THREE.MeshStandardMaterial{const maps=generateContainerPbr();for(const map of Object.values(maps))map.repeat.set(2,2);return new THREE.MeshStandardMaterial({...maps,color:0xffffff,roughness:.62,metalness:.68});}
