import * as THREE from 'three';
import { ObjectPool } from '../core/ObjectPool';
export class HarborInteractions {
  private readonly debris: ObjectPool<THREE.Mesh>;
  private readonly explosiveBarrels: THREE.Mesh[] = [];
  constructor(private readonly scene: THREE.Scene) {
    this.debris = new ObjectPool<THREE.Mesh>(() => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), new THREE.MeshStandardMaterial({ color: 0xb9a18b, roughness: 0.9 })) as THREE.Mesh;
      mesh.visible = false; scene.add(mesh); return mesh;
    }, 36, mesh => { mesh.visible = false; mesh.position.set(0, -100, 0); });
    this.createExplosiveBarrels(); this.createSteamVents();
  }
  private createExplosiveBarrels(): void {
    for (const [x, z] of [[-7,-15],[11,-23],[20,-9]] as const) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.25, 16), new THREE.MeshStandardMaterial({ color: 0x70432f, roughness: 0.58, metalness: 0.7 }));
      barrel.position.set(x, 0.64, z); barrel.castShadow = true; barrel.userData.explosive = true; barrel.userData.health = 100; this.scene.add(barrel); this.explosiveBarrels.push(barrel);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.425, 0.18, 16), new THREE.MeshStandardMaterial({ color: 0xc17b35, metalness: 0.55, roughness: 0.48 }));
      stripe.position.copy(barrel.position); stripe.position.y += 0.24; this.scene.add(stripe);
    }
  }
  private createSteamVents(): void {
    for (let i = 0; i < 4; i++) {
      const vent = new THREE.Group(); vent.position.set(-20 + i * 12, 0, -36 - (i % 2) * 4);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.2, 12), new THREE.MeshStandardMaterial({ color: 0x42494a, metalness: 0.78, roughness: 0.4 }));
      pipe.position.y = 1.1; vent.add(pipe); this.scene.add(vent);
    }
  }
  damageBarrel(barrel: THREE.Mesh, damage: number): boolean {
    if (!barrel.userData.explosive || barrel.userData.health === undefined) return false;
    barrel.userData.health = Number(barrel.userData.health) - damage;
    if (Number(barrel.userData.health) > 0) return false;
    const position = barrel.position.clone(); this.scene.remove(barrel); this.explosiveBarrels.splice(this.explosiveBarrels.indexOf(barrel), 1);
    this.burst(position, 5);
    for (const other of this.explosiveBarrels) if (other.position.distanceTo(position) < 6) this.damageBarrel(other, 100);
    return true;
  }
  burst(position: THREE.Vector3, radius = 4): void {
    for (let i = 0; i < 18; i++) {
      const mesh = this.debris.acquire(); mesh.visible = true; mesh.position.copy(position);
      mesh.userData.velocity = new THREE.Vector3((Math.random() - 0.5) * radius, Math.random() * radius, (Math.random() - 0.5) * radius);
      mesh.userData.life = 0.8 + Math.random() * 0.7;
    }
  }
  update(delta: number): void {
    for (const mesh of this.debris.activeItems) {
      const velocity = mesh.userData.velocity as THREE.Vector3; mesh.position.addScaledVector(velocity, delta); velocity.y -= 9.81 * delta;
      mesh.userData.life = Number(mesh.userData.life) - delta;
      if (Number(mesh.userData.life) <= 0) this.debris.release(mesh);
    }
  }
  dispose(): void {
    this.debris.dispose(mesh => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); this.scene.remove(mesh); });
    for (const barrel of this.explosiveBarrels) { this.scene.remove(barrel); barrel.geometry.dispose(); (barrel.material as THREE.Material).dispose(); }
    this.explosiveBarrels.length = 0;
  }
}
