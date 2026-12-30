import * as THREE from 'three';
import { createConcreteMaterial } from '../graphics/proceduralPbr';
function addBox(scene: THREE.Scene, material: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number): void {
  const geometry = new THREE.BoxGeometry(sx, sy, sz);
  geometry.setAttribute('uv2', geometry.attributes.uv);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
}
export function createHarborScene(scene: THREE.Scene, renderer: THREE.WebGLRenderer): void {
  scene.background = new THREE.Color(0x9b6d53); scene.fog = new THREE.FogExp2(0x92705d, 0.012);
  const concrete = createConcreteMaterial();
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x343b3c, roughness: 0.32, metalness: 0.18 });
  const rust = new THREE.MeshStandardMaterial({ color: 0x684638, roughness: 0.78, metalness: 0.62 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x8db4b6, roughness: 0.12, metalness: 0.35, transmission: 0.08 });
  addBox(scene, asphalt, 0, -0.16, -12, 90, 0.3, 100);
  addBox(scene, concrete, -13, 3.1, -22, 8, 6.2, 18);
  addBox(scene, concrete, 15, 4.2, -28, 10, 8.4, 22);
  addBox(scene, rust, -2, 1.25, -13, 5, 2.5, 3);
  addBox(scene, rust, 5, 1.25, -19, 5, 2.5, 3);
  addBox(scene, glass, -13, 3.5, -12.8, 0.08, 2.2, 4.5);
  addBox(scene, concrete, -5, 0.7, -5, 3.2, 1.4, 1.1);
  addBox(scene, concrete, 10, 0.8, -8, 3.8, 1.6, 1.2);
  for (let i = 0; i < 7; i++) {
    const x = -18 + i * 6, z = -24 - (i % 2) * 12;
    const lamp = new THREE.PointLight(0xffa66d, 18, 18, 2); lamp.position.set(x, 5.2, z); scene.add(lamp);
    addBox(scene, rust, x, 5.8, z, 0.12, 1.2, 0.12);
  }
  const sun = new THREE.DirectionalLight(0xffc18a, 3.1);
  sun.position.set(-28, 38, 22); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -38; sun.shadow.camera.right = 38; sun.shadow.camera.top = 38; sun.shadow.camera.bottom = -38; sun.shadow.bias = -0.00015; scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x9fbad0, 0x302a27, 1.5));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environmentScene = new THREE.Scene();
  environmentScene.background = new THREE.Color(0x9c806c);
  const environment = pmrem.fromScene(environmentScene);
  scene.environment = environment.texture;
  pmrem.dispose();
}