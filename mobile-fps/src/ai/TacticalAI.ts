import * as THREE from 'three';
import { GAME_CONFIG } from '../core/constants';
import { gameEvents } from '../core/EventBus';
import type { Combatant, CombatZone, CoverPoint, Team } from '../core/types';
import { NavGraph } from './NavGraph';
type BotState = 'advance' | 'seek-cover' | 'hold' | 'flank' | 'engage' | 'dead';
export class TacticalBot implements Combatant {
  readonly root = new THREE.Group();
  health: number = GAME_CONFIG.maxHealth;
  alive = true;
  private state: BotState = 'advance';
  private target: Combatant | null = null;
  private cover: CoverPoint | null = null;
  private thinkTimer = Math.random();
  private fireTimer = Math.random();
  private strafe = Math.random() > 0.5 ? 1 : -1;
  private stunTimer = 0;
  private readonly raycaster = new THREE.Raycaster();
  private readonly direction = new THREE.Vector3();
  private route: THREE.Vector3[] = [];
  private routeIndex = 0;
  private routeTimer = 0;
  constructor(readonly id: string, readonly team: Team, position: THREE.Vector3, private readonly scene: THREE.Scene, private readonly covers: readonly CoverPoint[], private readonly nav: NavGraph) {
    this.root.position.copy(position);
    const uniform = new THREE.MeshStandardMaterial({ color: team === 'alpha' ? 0x647b6c : 0x856052, roughness: 0.84 });
    const vest = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.55, 4, 8), uniform); vest.position.y = 0.95; vest.castShadow = true; vest.userData.zone = 'torso';
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshStandardMaterial({ color: 0x9a7a65, roughness: 0.92 })); head.position.y = 1.48; head.castShadow = true; head.userData.zone = 'head';
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.3), uniform); legs.position.y = 0.36; legs.userData.zone = 'limb';
    this.root.add(vest, head, legs); this.root.traverse(object => { if (object instanceof THREE.Mesh) object.userData.combatantId = id; }); scene.add(this.root);
  }
  stun(seconds: number): void { this.stunTimer = Math.max(this.stunTimer, seconds); }
  applyDamage(amount: number, zone: CombatZone, source: string): void {
    if (!this.alive) return;
    this.health = Math.max(0, this.health - amount); gameEvents.emit('combat:damage', { targetId: this.id, amount, zone, source });
    if (this.health <= 0) {
      this.alive = false; this.state = 'dead'; this.root.rotation.z = (Math.random() - 0.5) * 1.8; this.root.position.y = -0.42;
      gameEvents.emit('combat:elimination', { targetId: this.id, source }); gameEvents.emit('audio:play', { cue: 'body-fall', position: this.root.position.clone(), volume: 0.7 });
    } else this.state = 'seek-cover';
  }
  private visible(target: Combatant): boolean {
    const start = this.root.position.clone().add(new THREE.Vector3(0, 1.35, 0)), end = target.root.position.clone().add(new THREE.Vector3(0, 1.1, 0));
    this.direction.subVectors(end, start); const distance = this.direction.length(); this.direction.normalize();
    this.raycaster.set(start, this.direction); this.raycaster.far = distance;
    const obstruction = this.raycaster.intersectObjects(this.scene.children, true).find(hit => {
      const owner = hit.object.userData.combatantId as string | undefined;
      return owner !== this.id && owner !== target.id && !hit.object.userData.nonBlocking;
    });
    return !obstruction;
  }
  private chooseTarget(combatants: readonly Combatant[]): Combatant | null {
    return combatants.filter(item => item.alive && item.id !== this.id && (this.team === 'free' || item.team !== this.team))
      .sort((a, b) => this.root.position.distanceToSquared(a.root.position) - this.root.position.distanceToSquared(b.root.position))[0] ?? null;
  }
  private chooseCover(): CoverPoint | null {
    const candidates = this.covers.filter(point => point.position.distanceTo(this.root.position) < 22);
    candidates.sort((a, b) => {
      const score = (point: CoverPoint): number => point.position.distanceTo(this.root.position) + (this.target ? point.position.distanceTo(this.target.root.position) * -0.12 : 0);
      return score(a) - score(b);
    });
    return candidates[0] ?? null;
  }
  update(delta: number, combatants: readonly Combatant[]): void {
    if (!this.alive) return;
    if (this.stunTimer > 0) { this.stunTimer -= delta; return; }
    this.thinkTimer -= delta; this.fireTimer -= delta;
    if (this.thinkTimer <= 0) {
      this.thinkTimer = 0.25 + Math.random() * 0.25; this.target = this.chooseTarget(combatants);
      if (this.health < 48) { this.state = 'seek-cover'; this.cover = this.chooseCover(); }
      else if (this.target && this.visible(this.target)) this.state = 'engage';
      else if (this.target && Math.random() > 0.65) { this.state = 'flank'; this.cover = this.chooseCover(); }
      else { this.state = 'advance'; this.cover = this.chooseCover(); }
    }
    if (!this.target || !this.target.alive) return;
    const targetPos = this.target.root.position.clone(), distance = this.root.position.distanceTo(targetPos);
    if (this.state === 'engage' && distance < 34 && this.visible(this.target)) {
      this.root.lookAt(targetPos.x, this.root.position.y, targetPos.z);
      if (this.fireTimer <= 0) {
        this.fireTimer = 0.32 + Math.random() * 0.38;
        const accuracy = distance < 12 ? 0.7 : 0.35;
        if (Math.random() < accuracy) this.target.applyDamage(8 + Math.random() * 5, Math.random() < 0.12 ? 'head' : 'torso', this.id);
        gameEvents.emit('audio:play', { cue: 'distant-rifle', position: this.root.position.clone(), volume: 0.24 });
      }
    } else {
      let destination = targetPos;
      if ((this.state === 'seek-cover' || this.state === 'flank') && this.cover) {
        destination = this.cover.position.clone();
        if (this.state === 'flank') destination.add(new THREE.Vector3(this.strafe * 5, 0, -this.strafe * 4));
      }
      this.routeTimer -= delta;
      if (this.routeTimer <= 0 || this.routeIndex >= this.route.length || (this.route[this.routeIndex]?.distanceTo(this.root.position) ?? 99) < 1.8) {
        this.route = this.nav.findPath(this.root.position, destination); this.routeIndex = 0; this.routeTimer = .8;
      }
      const waypoint = this.route[this.routeIndex] ?? destination;
      const movement = waypoint.clone().sub(this.root.position); movement.y = 0;
      if (movement.length() < 1.8 && this.routeIndex < this.route.length - 1) { this.routeIndex++; movement.copy(this.route[this.routeIndex]).sub(this.root.position); movement.y = 0; }
      if (movement.length() > 0.7) {
        movement.normalize(); this.root.position.addScaledVector(movement, delta * (this.state === 'flank' ? 3.5 : 2.6)); this.root.lookAt(this.root.position.clone().add(movement));
      } else if (this.state === 'seek-cover') this.state = 'hold';
    }
  }
}
export class BotDirector {
  readonly bots: TacticalBot[] = [];
  readonly covers: CoverPoint[] = [];
  private readonly nav: NavGraph;
  constructor(private readonly scene: THREE.Scene) {
    this.nav = new NavGraph(scene);
    for (const [x, z] of [[-5,-8],[8,-11],[-16,-19],[14,-24],[-3,-31],[22,-17],[-21,-8],[2,-43]] as const) {
      this.covers.push({ position: new THREE.Vector3(x, 0, z), normal: new THREE.Vector3(x > 0 ? -1 : 1, 0, 0), capacity: 2 });
    }
  }
  spawn(team: Team, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = (i / Math.max(1, count)) * Math.PI * 2, side = team === 'alpha' ? -1 : team === 'bravo' ? 1 : 0;
      const position = new THREE.Vector3(Math.cos(angle) * 11 + side * 10, 0, -22 + Math.sin(angle) * 12);
      this.bots.push(new TacticalBot(`bot-${team}-${i}`, team, position, this.scene, this.covers, this.nav));
    }
  }
  flash(position: THREE.Vector3, radius: number, duration: number): void { for (const bot of this.bots) if (bot.alive && bot.root.position.distanceTo(position) <= radius) bot.stun(duration); }
  update(delta: number, player: Combatant): void { const actors: Combatant[] = [player, ...this.bots]; for (const bot of this.bots) bot.update(delta, actors); }
  dispose(): void {
    for (const bot of this.bots) {
      this.scene.remove(bot.root);
      bot.root.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          if (Array.isArray(object.material)) object.material.forEach(entry => entry.dispose());
          else object.material.dispose();
        }
      });
    }
    this.bots.length = 0;
  }
}
