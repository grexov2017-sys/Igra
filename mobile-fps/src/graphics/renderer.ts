import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function createRenderer(): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false, depth: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.18; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const composer = new EffectComposer(renderer);
  const state: { scene?: THREE.Scene; camera?: THREE.Camera } = {};
  const render = (scene: THREE.Scene, camera: THREE.Camera): void => {
    if (state.scene !== scene || state.camera !== camera) {
      composer.passes.length = 0;
      composer.addPass(new RenderPass(scene, camera));
      const ssao = new SSAOPass(scene, camera, renderer.domElement.width, renderer.domElement.height);
      ssao.kernelRadius = 12; ssao.minDistance = 0.002; ssao.maxDistance = 0.12; composer.addPass(ssao);
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(renderer.domElement.width, renderer.domElement.height), 0.2, 0.35, 0.86));
      composer.addPass(new OutputPass()); state.scene = scene; state.camera = camera;
    }
    composer.setSize(renderer.domElement.clientWidth, renderer.domElement.clientHeight);
    composer.render();
  };
  renderer.render = render as unknown as THREE.WebGLRenderer['render'];
  const originalDispose = renderer.dispose.bind(renderer);
  renderer.dispose = (): void => { composer.dispose(); originalDispose(); renderer.forceContextLoss(); };
  return renderer;
}