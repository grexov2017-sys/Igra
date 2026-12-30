import * as THREE from 'three';
export interface PbrMaps { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; metalnessMap: THREE.CanvasTexture; aoMap: THREE.CanvasTexture; }
function noise(x: number, y: number, seed: number): number { const v = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return v - Math.floor(v); }
function makeTexture(canvas: HTMLCanvasElement, colorMap = false): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping; texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = colorMap ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = 4;
  return texture;
}
export function generateConcretePbr(size = 512, seed = 17): PbrMaps {
  const canvases = Array.from({ length: 5 }, () => { const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size; return canvas; });
  const contexts = canvases.map(canvas => canvas.getContext('2d', { willReadFrequently: true }));
  if (contexts.some(context => !context)) throw new Error('Canvas 2D context is unavailable');
  const [albedo, normal, roughness, metalness, ao] = contexts as CanvasRenderingContext2D[];
  const base = albedo.createImageData(size, size), height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, broad = noise(x >> 4, y >> 4, seed), grain = noise(x, y, seed + 9), pits = noise(x >> 2, y >> 2, seed + 31);
    const stain = Math.max(0, broad - 0.64) * 0.45;
    height[i] = grain * 0.55 + pits * 0.3 + broad * 0.15;
    const shade = Math.round(104 + broad * 30 + grain * 15 - stain * 65), p = i * 4;
    base.data[p] = shade; base.data[p + 1] = Math.max(0, shade - 5); base.data[p + 2] = Math.max(0, shade - 10); base.data[p + 3] = 255;
  }
  albedo.putImageData(base, 0, 0);
  const n = normal.createImageData(size, size), r = roughness.createImageData(size, size), m = metalness.createImageData(size, size), a = ao.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, p = i * 4;
    const dx = (height[y * size + Math.max(0, x - 1)] - height[y * size + Math.min(size - 1, x + 1)]) * 3.2;
    const dy = (height[Math.max(0, y - 1) * size + x] - height[Math.min(size - 1, y + 1) * size + x]) * 3.2;
    const length = Math.hypot(dx, dy, 1);
    n.data[p] = (dx / length * 0.5 + 0.5) * 255; n.data[p + 1] = (dy / length * 0.5 + 0.5) * 255; n.data[p + 2] = (1 / length * 0.5 + 0.5) * 255; n.data[p + 3] = 255;
    const rv = 168 + noise(x, y, seed + 51) * 82; r.data[p] = rv; r.data[p + 1] = rv; r.data[p + 2] = rv; r.data[p + 3] = 255;
    const mv = 8 + noise(x >> 3, y >> 3, seed + 3) * 10; m.data[p] = mv; m.data[p + 1] = mv; m.data[p + 2] = mv; m.data[p + 3] = 255;
    const av = 205 + height[i] * 45; a.data[p] = av; a.data[p + 1] = av; a.data[p + 2] = av; a.data[p + 3] = 255;
  }
  normal.putImageData(n, 0, 0); roughness.putImageData(r, 0, 0); metalness.putImageData(m, 0, 0); ao.putImageData(a, 0, 0);
  return { map: makeTexture(canvases[0], true), normalMap: makeTexture(canvases[1]), roughnessMap: makeTexture(canvases[2]), metalnessMap: makeTexture(canvases[3]), aoMap: makeTexture(canvases[4]) };
}
export function createConcreteMaterial(): THREE.MeshStandardMaterial {
  const maps = generateConcretePbr();
  for (const map of Object.values(maps)) map.repeat.set(4, 4);
  return new THREE.MeshStandardMaterial({ color: 0xb8b8b2, ...maps, roughness: 0.94, metalness: 0.08 });
}