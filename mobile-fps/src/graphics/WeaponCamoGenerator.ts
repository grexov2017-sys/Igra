import * as THREE from 'three';

export type WeaponCamoId = 'black' | 'forest' | 'desert' | 'urban' | 'tiger' | 'geometry' | 'carbon' | 'gold' | 'platinum' | 'crystal' | 'neon';
export interface WeaponCamoTextures { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; metalnessMap: THREE.CanvasTexture; }
const cache = new Map<string, WeaponCamoTextures>();
const palettes: Record<WeaponCamoId, string[]> = {
  black: ['#20282b','#303a3e','#465156','#151b1e'],
  forest: ['#303d2d','#59633a','#78804a','#42372b','#20291f'],
  desert: ['#b79a6c','#d0b58a','#8e6e4c','#c68d65','#e0cba5'],
  urban: ['#343b42','#60676d','#858b8e','#242b31','#a1a5a5'],
  tiger: ['#263238','#58656a','#b48a3e','#172126','#d2ad63'],
  geometry: ['#171d22','#34434a','#63727a','#11171b','#8e9ba0'],
  carbon: ['#101417','#222a2e','#39444a','#0b0f12','#59646a'],
  gold: ['#8e651b','#c69b37','#f0d47a','#6e4b14','#dcb64e'],
  platinum: ['#68747b','#aab5ba','#e0e5e7','#4c565d','#c2ccd1'],
  crystal: ['#a8c6d0','#d9edf0','#ffffff','#7099a8','#d2c5e9'],
  neon: ['#111c24','#19363c','#1d8f8b','#c77c36','#1b252e']
};
function seeded(seed: number): () => number { let value = seed >>> 0; return () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296; }; }
function drawPattern(ctx: CanvasRenderingContext2D, skin: WeaponCamoId, size: number, layer: 'albedo'|'roughness'|'metalness'): void {
  const colors = palettes[skin], random = seeded(skin.split('').reduce((n,c)=>n+c.charCodeAt(0),0) + size);
  const gray = (hex: string): string => { const n=parseInt(hex.slice(1),16);const r=(n>>16)&255,g=(n>>8)&255,b=n&255;const v=Math.round(r*.3+g*.59+b*.11);return `rgb(${v},${v},${v})`; };
  ctx.fillStyle = layer==='albedo' ? colors[0] : layer==='roughness' ? '#b8b8b8' : '#303030'; ctx.fillRect(0,0,size,size);
  const fill = (index:number):string => layer==='albedo' ? colors[index%colors.length] : layer==='roughness' ? (skin==='gold'?'#292929':skin==='carbon'?'#626262':skin==='neon'?'#454545':'#bcbcbc') : (skin==='gold'?'#f2f2f2':skin==='platinum'?'#e4e4e4':skin==='tiger'?'#b0b0b0':skin==='neon'?'#c8c8c8':skin==='carbon'?'#888888':'#252525');
  if (skin==='urban') {
    const cell=32; for(let y=0;y<size;y+=cell)for(let x=0;x<size;x+=cell){ctx.fillStyle=fill(Math.floor(random()*colors.length));const inset=random()*12;ctx.fillRect(x+inset,y+inset,cell-inset,cell-inset);}
  } else if (skin==='tiger') {
    for(let i=0;i<38;i++){const y=random()*size, amp=16+random()*34, phase=random()*Math.PI*2;ctx.beginPath();ctx.moveTo(0,y);for(let x=0;x<=size;x+=24)ctx.lineTo(x,y+Math.sin(x/54+phase)*amp);ctx.lineTo(size,y+45);ctx.lineTo(0,y+45);ctx.closePath();ctx.fillStyle=fill(i%3===0?2:i);ctx.fill();}
  } else if (skin==='carbon' || skin==='geometry') {
    const cell=skin==='carbon'?24:64;for(let y=0;y<size;y+=cell)for(let x=0;x<size;x+=cell){ctx.fillStyle=fill((Math.floor(x/cell)+Math.floor(y/cell))%colors.length);if(skin==='carbon'){ctx.fillRect(x,y,cell/2,cell);ctx.fillRect(x+cell/2,y+cell/2,cell/2,cell/2);}else{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+cell,y+cell*.18);ctx.lineTo(x+cell*.76,y+cell);ctx.lineTo(x+cell*.12,y+cell*.82);ctx.closePath();ctx.fill();}}
  } else if (skin==='gold' || skin==='platinum' || skin==='crystal' || skin==='neon') {
    for(let i=0;i<180;i++){const x=random()*size,y=random()*size,r=2+random()*18;ctx.strokeStyle=fill(i%colors.length);ctx.lineWidth=layer==='albedo'?1+random()*3:2;ctx.beginPath();ctx.moveTo(x-r,y-r);ctx.lineTo(x+r,y+r);ctx.moveTo(x+r,y-r);ctx.lineTo(x-r,y+r);ctx.stroke();if(skin==='neon'&&layer==='albedo'){ctx.shadowBlur=12;ctx.shadowColor=i%2?'#24e4d3':'#ffb34e';ctx.stroke();ctx.shadowBlur=0;}}
  } else {
    for(let i=0;i<220;i++){const x=random()*size,y=random()*size,w=30+random()*170,h=16+random()*100;ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+w*.2,y-h,x+w*.8,y-h*.8,x+w,y+h*.2);ctx.bezierCurveTo(x+w*.7,y+h,x+w*.2,y+h*.8,x,y);ctx.closePath();ctx.fillStyle=fill(i);ctx.fill();}
  }
  if(layer==='albedo'&&(skin==='desert'||skin==='forest'||skin==='tiger')){for(let i=0;i<1600;i++){ctx.fillStyle=random()>.5?'#ffffff18':'#00000018';ctx.fillRect(random()*size,random()*size,1+random()*3,1+random()*2);}}
  if(layer==='roughness'&&skin==='gold'){ctx.fillStyle='#252525';for(let i=0;i<1200;i++)ctx.fillRect(random()*size,random()*size,1,1);}
}
function texture(skin: WeaponCamoId, size: number, layer: 'albedo'|'roughness'|'metalness'): THREE.CanvasTexture {
  const canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
  const context=canvas.getContext('2d');if(!context)throw new Error('Canvas 2D context unavailable for weapon camo');
  drawPattern(context,skin,size,layer);
  const result=new THREE.CanvasTexture(canvas);result.wrapS=THREE.RepeatWrapping;result.wrapT=THREE.RepeatWrapping;result.colorSpace=layer==='albedo'?THREE.SRGBColorSpace:THREE.NoColorSpace;result.anisotropy=8;result.needsUpdate=true;return result;
}
export function createWeaponCamoTextures(id: string): WeaponCamoTextures {
  const skin=(palettes[id as WeaponCamoId]?id:'black') as WeaponCamoId;
  const existing=cache.get(skin);if(existing)return existing;
  const result={map:texture(skin,1024,'albedo'),roughnessMap:texture(skin,1024,'roughness'),metalnessMap:texture(skin,1024,'metalness')};cache.set(skin,result);return result;
}
export function createCamoPreviewCanvas(id:string):HTMLCanvasElement {
  const skin=(palettes[id as WeaponCamoId]?id:'black') as WeaponCamoId;const canvas=document.createElement('canvas');canvas.width=256;canvas.height=144;
  const context=canvas.getContext('2d');if(context)drawPattern(context,skin,256,'albedo');return canvas;
}
