import * as THREE from 'three';
import { ObjectPool } from '../core/ObjectPool';
import { gameEvents } from '../core/EventBus';

interface DecalItem { mesh: THREE.Mesh; life: number; }
interface ShardItem { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; }
export class CombatEffects {
  private readonly decals: ObjectPool<DecalItem>;
  private readonly shards: ObjectPool<ShardItem>;
  private readonly unsubscribe: () => void;
  constructor(private readonly scene: THREE.Scene) {
    this.decals = new ObjectPool<DecalItem>(() => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), new THREE.MeshBasicMaterial({ color: 0x171719, transparent: true, opacity: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      mesh.visible = false; scene.add(mesh); return { mesh, life: 0 };
    }, 96, item => { item.mesh.visible = false; item.mesh.position.set(0, -100, 0); });
    this.shards = new ObjectPool<ShardItem>(() => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.12), new THREE.MeshPhysicalMaterial({ color: 0x8db4b6, metalness: 0.25, roughness: 0.12, transmission: 0.12 }));
      mesh.visible = false; scene.add(mesh); return { mesh, velocity: new THREE.Vector3(), life: 0 };
    }, 64, item => { item.mesh.visible = false; item.mesh.position.set(0, -100, 0); });
    this.unsubscribe = gameEvents.on('world:impact', event => this.impact(event.position, event.normal, event.object));
  }
  impact(position: THREE.Vector3, normal: THREE.Vector3, object?: THREE.Object3D): void {
    if (object?.userData.breakableGlass === true) { this.shatter(position, normal); object.visible = false; object.userData.broken = true; return; }
    const item = this.decals.acquire(); item.mesh.visible = true; item.life = 24;
    item.mesh.position.copy(position).addScaledVector(normal, 0.012);
    item.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().normalize());
    const scale = 0.65 + Math.random() * 0.8; item.mesh.scale.setScalar(scale);
    item.mesh.rotation.z = Math.random() * Math.PI;
  }
  private shatter(position: THREE.Vector3, normal: THREE.Vector3): void {
    const tangent = new THREE.Vector3().crossVectors(normal, Math.abs(normal.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    const bitangent = new THREE.Vector3().crossVectors(normal, tangent).normalize();
    for (let i = 0; i < 20; i++) {
      const shard = this.shards.acquire(); shard.mesh.visible = true; shard.life = 1.5 + Math.random() * 1.4;
      shard.mesh.position.copy(position).addScaledVector(tangent, (Math.random() - 0.5) * 1.4).addScaledVector(bitangent, (Math.random() - 0.5) * 1.2);
      shard.velocity.copy(normal).multiplyScalar(1.2 + Math.random() * 3).addScaledVector(tangent, (Math.random() - 0.5) * 3).addScaledVector(bitangent, (Math.random() - 0.5) * 3);
      shard.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    }
    gameEvents.emit('audio:play', { cue: 'glass-break', position: position.clone(), volume: 0.8 });
  }
  update(delta: number): void {
    for (const item of this.decals.activeItems) { item.life -= delta; if (item.life <= 0) this.decals.release(item); }
    for (const shard of this.shards.activeItems) {
      shard.life -= delta; shard.velocity.y -= 9.81 * delta; shard.mesh.position.addScaledVector(shard.velocity, delta);
      shard.mesh.rotation.x += delta * 4; shard.mesh.rotation.y += delta * 2;
      if (shard.mesh.position.y < 0.04) { shard.mesh.position.y = 0.04; shard.velocity.y *= -0.22; shard.velocity.multiplyScalar(0.72); }
      if (shard.life <= 0) this.shards.release(shard);
    }
  }
  dispose(): void {
    this.unsubscribe();
    this.decals.dispose(item => { item.mesh.geometry.dispose(); (item.mesh.material as THREE.Material).dispose(); this.scene.remove(item.mesh); });
    this.shards.dispose(item => { item.mesh.geometry.dispose(); (item.mesh.material as THREE.Material).dispose(); this.scene.remove(item.mesh); });
  }
}
