import * as THREE from 'three';
import { GAME_CONFIG, WEAPONS } from '../core/constants';
import { ObjectPool } from '../core/ObjectPool';
import { gameEvents } from '../core/EventBus';
import type { Combatant, CombatZone, InputFrame, WeaponDefinition, WeaponId } from '../core/types';
interface Projectile { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; damage: number; penetration: number; gravity: number; source: string; hitIds: Set<number>; }
interface AmmoState { magazine: number; reserve: number; }
export class WeaponSystem {
  readonly viewModel = new THREE.Group();
  private readonly muzzle = new THREE.PointLight(0xff9a53, 0, 7, 2);
  private readonly projectilePool: ObjectPool<Projectile>;
  private readonly projectiles: Projectile[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly direction = new THREE.Vector3();
  private readonly origin = new THREE.Vector3();
  private readonly ammo = new Map<WeaponId, AmmoState>();
  private current: WeaponDefinition = WEAPONS.ar17;
  private cooldown = 0;
  private reloadTime = 0;
  private recoil = 0;
  private bobTime = 0;
  private inspectTime = 0;
  private previousFire = false;
  constructor(private readonly camera: THREE.Camera, private readonly scene: THREE.Scene) {
    for (const weapon of Object.values(WEAPONS)) this.ammo.set(weapon.id, { magazine: weapon.magazine, reserve: weapon.reserve });
    this.projectilePool = new ObjectPool<Projectile>(() => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffc28b }));
      mesh.visible = false; mesh.userData.projectile = true; scene.add(mesh);
      return { mesh, velocity: new THREE.Vector3(), life: 0, damage: 0, penetration: 0, gravity: 9.81, source: 'player', hitIds: new Set<number>() };
    }, GAME_CONFIG.maxProjectiles, item => { item.mesh.visible = false; item.velocity.set(0, 0, 0); item.hitIds.clear(); });
    this.buildViewModel(); this.viewModel.add(this.muzzle); camera.add(this.viewModel); this.viewModel.position.set(0.32, -0.3, -0.62);
  }
  private buildViewModel(): void {
    const metal = new THREE.MeshStandardMaterial({ color: 0x343b40, metalness: 0.88, roughness: 0.28 });
    const polymer = new THREE.MeshStandardMaterial({ color: 0x20272a, metalness: 0.12, roughness: 0.72 });
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.62, 12), metal); barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.25;
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.34), metal);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.34), polymer); stock.position.z = 0.28;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.2, 0.1), polymer); grip.position.set(0, -0.15, 0.08); grip.rotation.x = -0.2;
    const handguard = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.32, 8), polymer); handguard.rotation.x = Math.PI / 2; handguard.position.z = -0.16;
    this.viewModel.add(barrel, receiver, stock, grip, handguard);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.08), metal); sight.position.set(0, 0.1, -0.08); this.viewModel.add(sight);
    this.viewModel.traverse(object => { if (object instanceof THREE.Mesh) { object.castShadow = true; object.frustumCulled = true; } });
  }
  get definition(): WeaponDefinition { return this.current; }
  get ammoState(): Readonly<AmmoState> { return this.ammo.get(this.current.id) as AmmoState; }
  select(id: WeaponId): void {
    this.current = WEAPONS[id]; this.reloadTime = 0; this.viewModel.visible = id !== 'frag' && id !== 'flash';
    this.viewModel.scale.setScalar(id === 'sr50' ? 1.18 : id === 'pistol9' ? 0.78 : id === 'combat-knife' ? 0.82 : 1);
  }
  reload(tactical = true): void {
    if (this.reloadTime > 0) return;
    const state = this.ammo.get(this.current.id);
    if (!state || state.magazine >= this.current.magazine || state.reserve <= 0) return;
    this.reloadTime = this.current.reloadSeconds; gameEvents.emit('weapon:reload', { weapon: this.current.id, tactical });
  }
  inspect(): void { this.inspectTime = 1.1; }
  private hasEnemyInSight(targets: readonly Combatant[]): boolean {
    const enemies = targets.filter(target => target.alive && target.id !== 'player');
    this.camera.getWorldPosition(this.origin); this.camera.getWorldDirection(this.direction);
    this.raycaster.set(this.origin, this.direction); this.raycaster.far = 70;
    const firstHit = this.raycaster.intersectObjects(this.scene.children, true).find(hit =>
      !this.viewModel.getObjectById(hit.object.id) && !hit.object.userData.projectile && hit.object.userData.combatantId !== 'player'
    );
    return Boolean(firstHit && enemies.some(target => target.root.getObjectById(firstHit.object.id) !== undefined));
  }
  private spawnProjectile(direction: THREE.Vector3): void {
    const projectile = this.projectilePool.acquire();
    projectile.mesh.visible = true; projectile.mesh.position.copy(this.origin); projectile.velocity.copy(direction).multiplyScalar(this.current.projectileSpeed);
    projectile.life = GAME_CONFIG.projectileLifetime; projectile.damage = this.current.damage; projectile.penetration = this.current.penetration;
    projectile.gravity = this.current.gravity; projectile.source = 'player'; projectile.hitIds.clear(); this.projectiles.push(projectile);
  }
  private fire(targets: readonly Combatant[]): void {
    const state = this.ammo.get(this.current.id);
    if (!state || state.magazine <= 0 || this.cooldown > 0 || this.reloadTime > 0) return;
    state.magazine--; this.cooldown = this.current.fireInterval; this.recoil = Math.min(0.2, this.recoil + 0.075);
    this.camera.getWorldDirection(this.direction); this.direction.x += (Math.random() - 0.5) * this.current.spread;
    this.direction.y += (Math.random() - 0.5) * this.current.spread; this.direction.normalize(); this.camera.getWorldPosition(this.origin);
    if (this.current.id === 'combat-knife') {
      this.raycaster.set(this.origin, this.direction); this.raycaster.far = 2.2;
      for (const hit of this.raycaster.intersectObjects(targets.map(target => target.root), true)) {
        const target = targets.find(candidate => candidate.root.getObjectById(hit.object.id) !== undefined);
        if (target) { target.applyDamage(this.current.damage, (hit.object.userData.zone as CombatZone | undefined) ?? 'torso', 'player'); break; }
      }
    } else if (this.current.id !== 'frag' && this.current.id !== 'flash') this.spawnProjectile(this.direction);
    gameEvents.emit('weapon:fired', { weapon: this.current.id, position: this.origin.clone() });
    gameEvents.emit('audio:play', { cue: 'rifle-shot', position: this.origin.clone(), volume: 0.72 }); this.muzzle.intensity = 24;
  }
  private updateProjectiles(delta: number, targets: readonly Combatant[]): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const projectile = this.projectiles[i], previous = projectile.mesh.position.clone();
      projectile.velocity.y -= projectile.gravity * delta; projectile.mesh.position.addScaledVector(projectile.velocity, delta); projectile.life -= delta;
      const travel = projectile.mesh.position.distanceTo(previous);
      this.raycaster.set(previous, projectile.velocity.clone().normalize()); this.raycaster.far = travel;
      const hits = this.raycaster.intersectObjects(this.scene.children, true).filter(hit => {
        if (hit.object.userData.projectile || hit.object === projectile.mesh || this.viewModel.getObjectById(hit.object.id)) return false;
        const owner = hit.object.userData.combatantId as string | undefined;
        return owner !== 'player' && !projectile.hitIds.has(hit.object.id);
      });
      let consumed = false;
      for (const hit of hits) {
        projectile.hitIds.add(hit.object.id);
        const target = targets.find(candidate => candidate.root.getObjectById(hit.object.id) !== undefined);
        if (target) {
          const zone = (hit.object.userData.zone as CombatZone | undefined) ?? 'torso';
          target.applyDamage(projectile.damage * (zone === 'head' ? 3.2 : zone === 'limb' ? 0.65 : 1), zone, projectile.source);
          projectile.damage *= 0.72; projectile.penetration -= 0.28;
          if (projectile.penetration <= 0) consumed = true;
        } else {
          const normal = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
          gameEvents.emit('world:impact', { position: hit.point.clone(), normal, object: hit.object });
          projectile.penetration -= Number(hit.object.userData.penetrationResistance ?? 1);
          if (projectile.penetration <= 0) consumed = true;
        }
        if (consumed) break;
      }
      if (projectile.life <= 0 || consumed || projectile.mesh.position.length() > 500) { this.projectiles.splice(i, 1); this.projectilePool.release(projectile); }
    }
  }
  update(delta: number, input: InputFrame, targets: readonly Combatant[], autoFire = false): void {
    this.cooldown = Math.max(0, this.cooldown - delta); if (input.reload) this.reload(true);
    if (this.reloadTime > 0) {
      this.reloadTime -= delta;
      if (this.reloadTime <= 0) {
        const state = this.ammo.get(this.current.id);
        if (state) { const needed = this.current.magazine - state.magazine, loaded = Math.min(needed, state.reserve); state.magazine += loaded; state.reserve -= loaded; }
      }
    }
    const assistedFire = autoFire && input.aim && this.hasEnemyInSight(targets), firing = input.fire || assistedFire;
    if (firing && (this.current.automatic || !this.previousFire || assistedFire)) this.fire(targets);
    this.previousFire = firing; this.updateProjectiles(delta, targets);
    this.bobTime += delta * (Math.abs(input.moveX) + Math.abs(input.moveY)) * 7;
    const aiming = input.aim ? 0.12 : 1, bob = Math.sin(this.bobTime) * 0.009;
    this.viewModel.position.x = THREE.MathUtils.damp(this.viewModel.position.x, 0.32 * aiming + bob, 12, delta);
    this.viewModel.position.y = THREE.MathUtils.damp(this.viewModel.position.y, -0.3 + Math.abs(Math.cos(this.bobTime)) * 0.008 + this.recoil, 14, delta);
    this.viewModel.position.z = THREE.MathUtils.damp(this.viewModel.position.z, -0.62 * aiming, 12, delta);
    this.viewModel.rotation.x = THREE.MathUtils.damp(this.viewModel.rotation.x, -this.recoil * 1.8, 15, delta);
    this.recoil = THREE.MathUtils.damp(this.recoil, 0, 9, delta); this.muzzle.intensity = THREE.MathUtils.damp(this.muzzle.intensity, 0, 22, delta);
    if (this.inspectTime > 0) { this.inspectTime -= delta; this.viewModel.rotation.z = Math.sin(this.inspectTime * 5) * 0.18; }
    else this.viewModel.rotation.z = THREE.MathUtils.damp(this.viewModel.rotation.z, 0, 8, delta);
  }
  dispose(): void {
    this.projectilePool.dispose(item => { item.mesh.geometry.dispose(); (item.mesh.material as THREE.Material).dispose(); this.scene.remove(item.mesh); });
    this.camera.remove(this.viewModel); this.viewModel.traverse(object => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); if (Array.isArray(object.material)) object.material.forEach(material => material.dispose()); else object.material.dispose(); } });
  }
}
