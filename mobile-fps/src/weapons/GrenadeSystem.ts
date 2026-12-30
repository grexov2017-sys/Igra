import * as THREE from 'three';
import { ObjectPool } from '../core/ObjectPool';
import { gameEvents } from '../core/EventBus';
import type { Combatant } from '../core/types';
import type { BotDirector } from '../ai/TacticalAI';
interface Grenade { mesh: THREE.Mesh; velocity: THREE.Vector3; fuse: number; flash: boolean; }
export class GrenadeSystem {
  private readonly pool: ObjectPool<Grenade>;
  private readonly active: Grenade[] = [];
  private readonly direction = new THREE.Vector3();
  private readonly origin = new THREE.Vector3();
  constructor(private readonly scene: THREE.Scene) {
    this.pool = new ObjectPool<Grenade>(() => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0x4e5948, metalness: 0.45, roughness: 0.68 })) as THREE.Mesh;
      mesh.visible = false; scene.add(mesh);
      return { mesh, velocity: new THREE.Vector3(), fuse: 0, flash: false };
    }, 6, item => { item.mesh.visible = false; item.velocity.set(0, 0, 0); });
  }
  throw(camera: THREE.Camera, flash = false): boolean {
    if (this.active.length >= 4) return false;
    const item = this.pool.acquire(); item.mesh.visible = true; item.flash = flash; item.fuse = 2.7;
    camera.getWorldPosition(this.origin); camera.getWorldDirection(this.direction);
    item.mesh.position.copy(this.origin).addScaledVector(this.direction, 0.55);
    item.velocity.copy(this.direction).multiplyScalar(15).add(new THREE.Vector3(0, 3.4, 0));
    this.active.push(item); gameEvents.emit('audio:play', { cue: 'grenade-throw', position: this.origin.clone(), volume: 0.55 }); return true;
  }
  update(delta: number, targets: readonly Combatant[], bots: BotDirector): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const item = this.active[i]; item.velocity.y -= 9.81 * delta; item.mesh.position.addScaledVector(item.velocity, delta);
      if (item.mesh.position.y < 0.14) { item.mesh.position.y = 0.14; item.velocity.y = Math.abs(item.velocity.y) * 0.42; item.velocity.x *= 0.72; item.velocity.z *= 0.72; }
      item.mesh.rotation.x += delta * 5; item.mesh.rotation.z += delta * 3; item.fuse -= delta;
      if (item.fuse > 0) continue;
      const position = item.mesh.position.clone(), radius = item.flash ? 13 : 7;
      if (item.flash) bots.flash(position, radius, 3.5);
      else for (const target of targets) {
        const distance = target.root.position.distanceTo(position);
        if (target.alive && distance < radius) target.applyDamage(125 * (1 - distance / radius), 'torso', 'player');
      }
      gameEvents.emit('audio:play', { cue: item.flash ? 'flash-bang' : 'grenade-explosion', position, volume: 1 });
      this.active.splice(i, 1); this.pool.release(item);
    }
  }
  dispose(): void { this.pool.dispose(item => { item.mesh.geometry.dispose(); (item.mesh.material as THREE.Material).dispose(); this.scene.remove(item.mesh); }); this.active.length = 0; }
}
