import * as THREE from 'three';
import { GAME_CONFIG } from '../core/constants';
import { gameEvents } from '../core/EventBus';
import type { Combatant, CombatZone, Team } from '../core/types';
export class PlayerActor implements Combatant {
  readonly root = new THREE.Group();
  health: number = GAME_CONFIG.maxHealth;
  armor = 100;
  alive = true;
  private readonly hitMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0, depthWrite: false });
  constructor(readonly id: string, readonly team: Team, private readonly scene: THREE.Scene) {
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.62, 4, 8), this.hitMaterial); torso.position.y = 0.92; torso.userData.zone = 'torso';
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), this.hitMaterial); head.position.y = 1.48; head.userData.zone = 'head';
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.3), this.hitMaterial); legs.position.y = 0.34; legs.userData.zone = 'limb';
    this.root.add(torso, head, legs); this.root.traverse(object => { object.userData.combatantId = id; }); scene.add(this.root);
  }
  sync(position: THREE.Vector3): void { this.root.position.copy(position); this.root.position.y -= GAME_CONFIG.playerHeight; }
  applyDamage(amount: number, zone: CombatZone, source: string): void {
    if (!this.alive) return;
    const absorbed = Math.min(this.armor, amount * 0.65); this.armor = Math.max(0, this.armor - absorbed);
    const healthDamage = amount - absorbed; this.health = Math.max(0, this.health - healthDamage);
    gameEvents.emit('combat:damage', { targetId: this.id, amount: healthDamage, zone, source });
    if (this.health <= 0) { this.alive = false; gameEvents.emit('combat:elimination', { targetId: this.id, source }); }
  }
  dispose(): void {
    this.scene.remove(this.root);
    this.root.traverse(object => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
    this.hitMaterial.dispose();
  }
}
