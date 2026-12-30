import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export interface PbrTextureUrls {
  albedo?: string;
  normal?: string;
  roughness?: string;
  ao?: string;
}
export interface EnvironmentUrls { hdri?: string; }
const CACHE_NAME = 'black-tide-pbr-v1';

async function fetchCachedBlob(url: string): Promise<Blob> {
  const request = new Request(url, { mode: 'cors', credentials: 'omit' });
  if ('caches' in globalThis) {
    try {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return await cached.blob();
      const response = await fetch(request, { mode: 'cors', credentials: 'omit' });
      if (!response.ok || response.type === 'opaque') throw new Error(`Texture request failed: ${response.status}`);
      await cache.put(request, response.clone());
      return await response.blob();
    } catch (error) {
      console.warn('[Black Tide] texture cache/network fallback', error);
    }
  }
  const response = await fetch(request, { mode: 'cors', credentials: 'omit' });
  if (!response.ok || response.type === 'opaque') throw new Error(`Texture request failed: ${response.status}`);
  return response.blob();
}

async function textureFromUrl(url: string, color: boolean): Promise<THREE.Texture> {
  const blob = await fetchCachedBlob(url);
  const bitmap = await createImageBitmap(blob);
  const texture = new THREE.Texture(bitmap);
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Replace procedural fallback maps asynchronously; each failed CDN map keeps its local fallback. */
export async function enhancePbrMaterial(
  material: THREE.MeshStandardMaterial,
  urls: PbrTextureUrls
): Promise<void> {
  const entries = [
    ['map', urls.albedo, true],
    ['normalMap', urls.normal, false],
    ['roughnessMap', urls.roughness, false],
    ['aoMap', urls.ao, false]
  ] as const;
  await Promise.all(entries.map(async ([property, url, color]) => {
    if (!url) return;
    try {
      const loaded = await textureFromUrl(url, color);
      const previous = material[property];
      material[property] = loaded as never;
      previous?.dispose();
      material.needsUpdate = true;
    } catch (error) {
      console.warn(`[Black Tide] keeping procedural ${property} map`, error);
    }
  }));
}

/** HDRI is optional. PMREM conversion is performed only after the remote image has loaded. */
export async function enhanceEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  urls: EnvironmentUrls
): Promise<boolean> {
  if (!urls.hdri) return false;
  let objectUrl: string | null = null;
  try {
    const blob = await fetchCachedBlob(urls.hdri);
    objectUrl = URL.createObjectURL(blob);
    const hdr = await new RGBELoader().loadAsync(objectUrl);
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const environment = pmrem.fromEquirectangular(hdr).texture;
    const previous = scene.environment;
    scene.environment = environment;
    previous?.dispose();
    hdr.dispose();
    pmrem.dispose();
    return true;
  } catch (error) {
    console.warn('[Black Tide] HDRI unavailable; procedural sky remains active', error);
    return false;
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
