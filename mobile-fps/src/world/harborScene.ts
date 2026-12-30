import * as THREE from 'three';
import { createConcreteMaterial } from '../graphics/proceduralPbr';
function addBox(scene: THREE.Scene, material: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number): THREE.Mesh {
  const geometry = new THREE.BoxGeometry(sx, sy, sz); geometry.setAttribute('uv2', geometry.attributes.uv);
  const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
function addStaircase(scene: THREE.Scene, material: THREE.Material, x: number, z: number, count: number, rise: number, run: number): void {
  for (let i = 0; i < count; i++) addBox(scene, material, x, i * rise + rise * 0.5, z - i * run, 2.8, rise, run + 0.08);
}
export function createHarborScene(scene: THREE.Scene, renderer: THREE.WebGLRenderer): void {
  scene.background = new THREE.Color(0x9b6d53); scene.fog = new THREE.FogExp2(0x92705d, 0.012);
  const concrete = createConcreteMaterial();
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x343b3c, roughness: 0.32, metalness: 0.18 });
  const rust = new THREE.MeshStandardMaterial({ color: 0x684638, roughness: 0.78, metalness: 0.62 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x8db4b6, roughness: 0.12, metalness: 0.35, transmission: 0.08, transparent: true, opacity: 0.72 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xb88a42, roughness: 0.76, metalness: 0.28 });
  addBox(scene, asphalt, 0, -0.16, -12, 90, 0.3, 100);
  // West warehouse: lower floor, upper mezzanine and open interior bays.
  addBox(scene, concrete, -13, 3.1, -22, 8, 6.2, 18);
  addBox(scene, asphalt, -13, 0.18, -22, 7.6, 0.18, 17.6);
  addBox(scene, concrete, -13, 3.1, -22, 7.8, 0.28, 17.5);
  addBox(scene, concrete, -13, 5.9, -22, 7.8, 0.28, 17.5);
  addBox(scene, concrete, -16.7, 3.1, -22, 0.3, 5.8, 18);
  addBox(scene, concrete, -9.3, 3.1, -22, 0.3, 5.8, 18);
  addStaircase(scene, yellow, -12.8, -15.5, 12, 0.25, 0.48);
  addBox(scene, rust, -13, 6.25, -14, 8.2, 0.35, 0.6);
  // East loading structure and elevated service deck.
  addBox(scene, concrete, 15, 4.2, -28, 10, 8.4, 22);
  addBox(scene, asphalt, 15, 0.18, -28, 9.6, 0.18, 21.6);
  addBox(scene, concrete, 15, 4.1, -28, 9.6, 0.26, 21.6);
  addBox(scene, concrete, 15, 8.1, -28, 9.6, 0.26, 21.6);
  addBox(scene, concrete, 10.3, 4.2, -28, 0.28, 8, 22);
  addBox(scene, concrete, 19.7, 4.2, -28, 0.28, 8, 22);
  addStaircase(scene, yellow, 14.8, -17, 16, 0.25, 0.45);
  // Glass office frontage, barriers and cargo cover.
  const westGlass = addBox(scene, glass, -13, 3.5, -12.8, 0.08, 2.2, 4.5); westGlass.userData.breakableGlass = true; westGlass.userData.penetrationResistance = 0.08;
  const eastGlass = addBox(scene, glass, 15, 2.8, -16.8, 5.5, 2.3, 0.08); eastGlass.userData.breakableGlass = true; eastGlass.userData.penetrationResistance = 0.08;
  addBox(scene, rust, -2, 1.25, -13, 5, 2.5, 3);
  addBox(scene, rust, 5, 1.25, -19, 5, 2.5, 3);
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
  const pmrem = new THREE.PMREMGenerator(renderer), environmentScene = new THREE.Scene();
  environmentScene.background = new THREE.Color(0x9c806c);
  scene.environment = pmrem.fromScene(environmentScene).texture; pmrem.dispose();
}
