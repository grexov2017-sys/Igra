import * as THREE from 'three';
import { createHarborScene } from '../world/harborScene';
import { createRenderer } from '../graphics/renderer';
import { createPhysicsWorld } from '../physics/world';
import { MobileControls } from '../ui/mobileControls';

export class GameEngine {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(72, 1, 0.08, 260);
  private readonly renderer = createRenderer();
  private readonly clock = new THREE.Clock();
  private readonly physicsPromise = createPhysicsWorld();
  private controls!: MobileControls;
  private frame = 0;
  private yaw = 0;
  private pitch = -0.06;
  private disposed = false;

  async start(root: HTMLElement): Promise<void> {
    root.prepend(this.renderer.domElement);
    this.renderer.domElement.className = 'game-canvas';
    this.camera.position.set(0, 1.72, 8);
    this.camera.rotation.order = 'YXZ';
    createHarborScene(this.scene, this.renderer);
    this.controls = new MobileControls(root, (dx, dy) => {
      this.yaw -= dx * 0.0022;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0019, -1.25, 1.1);
    });
    const physics = await this.physicsPromise;
    document.getElementById('loading')?.remove();
    const resize = (): void => {
      const width = root.clientWidth;
      const height = root.clientHeight;
      this.camera.aspect = width / Math.max(1, height);
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height);
    };
    new ResizeObserver(resize).observe(root);
    resize();
    const tick = (): void => {
      if (this.disposed) return;
      this.frame = requestAnimationFrame(tick);
      const delta = Math.min(this.clock.getDelta(), 0.05);
      const move = this.controls.movement;
      const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const velocity = forward.multiplyScalar(move.y).add(right.multiplyScalar(move.x));
      if (velocity.lengthSq() > 1) velocity.normalize();
      this.camera.position.addScaledVector(velocity, delta * (move.y > 0.82 ? 5.2 : 3.1));
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      physics.step(delta);
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.controls?.dispose();
    this.renderer.dispose();
  }
}