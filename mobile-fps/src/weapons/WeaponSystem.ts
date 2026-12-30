import * as THREE from 'three';
import { GAME_CONFIG, WEAPONS } from '../core/constants';
import { ObjectPool } from '../core/ObjectPool';
import { gameEvents } from '../core/EventBus';
import { createWeaponCamoTextures } from '../graphics/WeaponCamoGenerator';
import type { Combatant, CombatZone, InputFrame, WeaponDefinition, WeaponId } from '../core/types';
interface Projectile { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; damage: number; penetration: number; gravity: number; source: string; hitIds: Set<number>; }
interface AmmoState { magazine: number; reserve: number; }
interface DroppedMagazine { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; }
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
  private readonly modelRoot = new THREE.Group();
  private magazineMesh: THREE.Mesh | null = null;
  private reloadDuration = 0;
  private previousFire = false;
  private magazineDetached = false;
  private readonly droppedMagazines: DroppedMagazine[] = [];
  private damageMultiplier = 1;
  private readonly baseFov: number;
  private optic: 'standard'|'red-dot'|'4x'='standard';
  private barrel: 'standard'|'suppressor'='standard';
  private skin = 'black';
  configure(options:{optic?:'standard'|'red-dot'|'4x';barrel?:'standard'|'suppressor';skin?:string}):void{if(options.optic)this.optic=options.optic;if(options.barrel)this.barrel=options.barrel;if(options.skin)this.skin=options.skin;this.buildViewModel();}
  setDamageMultiplier(value:number):void{this.damageMultiplier=THREE.MathUtils.clamp(value,.1,4);}

  constructor(private readonly camera: THREE.Camera, private readonly scene: THREE.Scene) {
    this.baseFov = camera instanceof THREE.PerspectiveCamera ? camera.fov : 72;
    for (const weapon of Object.values(WEAPONS)) this.ammo.set(weapon.id, { magazine: weapon.magazine, reserve: weapon.reserve });
    this.projectilePool = new ObjectPool<Projectile>(() => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffc28b }));
      mesh.visible = false; mesh.userData.projectile = true; scene.add(mesh);
      return { mesh, velocity: new THREE.Vector3(), life: 0, damage: 0, penetration: 0, gravity: 9.81, source: 'player', hitIds: new Set<number>() };
    }, GAME_CONFIG.maxProjectiles, item => { item.mesh.visible = false; item.velocity.set(0, 0, 0); item.hitIds.clear(); });
    this.buildViewModel(); this.viewModel.add(this.modelRoot, this.muzzle); camera.add(this.viewModel); this.viewModel.position.set(0.32, -0.3, -0.62);
  }
  private buildViewModel(): void {
    this.modelRoot.traverse(object => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        if (Array.isArray(object.material)) object.material.forEach(material => material.dispose());
        else object.material.dispose();
      }
    });
    this.modelRoot.clear(); this.magazineMesh = null;
    const camo=createWeaponCamoTextures(this.skin);
    const premium=this.skin==='gold'||this.skin==='platinum'||this.skin==='crystal'||this.skin==='neon';
    const metal = new THREE.MeshStandardMaterial({ color: 0xffffff, map:camo.map, roughnessMap:camo.roughnessMap, metalnessMap:camo.metalnessMap, metalness:this.skin==='gold'?.95:premium?.82:.42, roughness:this.skin==='gold'?.16:this.skin==='carbon'?.2:.58, envMapIntensity:1.35 });
    const edge = new THREE.MeshStandardMaterial({ color: 0x8e9aaf, metalness: 0.72, roughness: 0.22, envMapIntensity: 1.5 });
    const polymer = new THREE.MeshStandardMaterial({ color: 0x171f22, metalness: 0.12, roughness: 0.7 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x111719, roughness: 0.96 });
    const lens = new THREE.MeshPhysicalMaterial({ color: 0x8bc4d5, metalness: 0.35, roughness: 0.08, transmission: 0.18, transparent: true, opacity: 0.82 });
    const red = new THREE.MeshBasicMaterial({ color: 0xff3434 });
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, group = this.modelRoot): THREE.Mesh => {
      const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); return mesh;
    };
    const rail = (x: number, y: number, z: number, length: number): void => {
      add(new THREE.BoxGeometry(.045, .045, length), edge, x, y, z);
      for (let i = 0; i < Math.floor(length / .055); i++) add(new THREE.BoxGeometry(.06, .018, .025), metal, x, y + .027, z - length / 2 + i * .055);
    };
    if (this.current.id === 'ar17' || this.current.id === 'sr50') {
      const sniper = this.current.id === 'sr50', barrelLength = sniper ? .9 : .58;
      add(new THREE.BoxGeometry(.2, .17, sniper ? .52 : .35), metal, 0, 0, .02);
      add(new THREE.CylinderGeometry(.035, .043, barrelLength, 16), edge, 0, .01, -barrelLength / 2 - .18).rotation.x = Math.PI / 2;
      add(new THREE.CylinderGeometry(.052,.052,this.barrel==='suppressor'?.34:.13,16),metal,0,.01,-barrelLength-(this.barrel==='suppressor'?.3:.2)).rotation.x = Math.PI / 2;
      add(new THREE.BoxGeometry(.14, .14, .36), polymer, 0, -.01, .31);
      add(new THREE.BoxGeometry(.11, .22, .13), rubber, 0, -.16, .12);
      this.magazineMesh = add(new THREE.BoxGeometry(.13, .27, .16), polymer, 0, -.2, -.02); this.magazineMesh.rotation.x = -.12;
      add(new THREE.BoxGeometry(.24, .12, .3), polymer, 0, -.02, -.36);
      rail(0, .11, -.12, .74);
      add(new THREE.BoxGeometry(.22, .055, .12), metal, 0, .17, -.22);
      if (sniper || this.optic==='4x') {
        add(new THREE.CylinderGeometry(.09, .09, .34, 20), metal, 0, .27, -.23).rotation.x = Math.PI / 2;
        add(new THREE.CylinderGeometry(.073, .073, .018, 20), lens, 0, .27, -.405).rotation.x = Math.PI / 2;
        add(new THREE.CylinderGeometry(.073, .073, .018, 20), lens, 0, .27, -.055).rotation.x = Math.PI / 2;
        add(new THREE.BoxGeometry(.28, .04, .08), metal, 0, .14, -.23);
        add(new THREE.BoxGeometry(.025, .02, .08), red, 0, .32, -.23);
      } else {
        add(new THREE.BoxGeometry(.16, .11, .13), metal, 0, .2, -.18);
        add(new THREE.BoxGeometry(.09, .065, .07), lens, 0, .25, -.18);
        add(new THREE.SphereGeometry(.018, 8, 8), red, 0, .25, -.18);
        add(new THREE.CylinderGeometry(.055, .055, .12, 12), metal, 0, -.12, -.37).rotation.x = Math.PI / 2;
      }
    } else if (this.current.id === 'pistol9') {
      add(new THREE.BoxGeometry(.16, .13, .4), metal, 0, .04, -.04);
      add(new THREE.BoxGeometry(.12, .1, .24), edge, 0, .11, -.06);
      add(new THREE.CylinderGeometry(.025, .025, .23, 12), metal, 0, .04, -.35).rotation.x = Math.PI / 2;
      add(new THREE.BoxGeometry(.11, .25, .15), rubber, 0, -.13, .12);
      this.magazineMesh = add(new THREE.BoxGeometry(.1, .24, .12), metal, 0, -.19, .12);
      add(new THREE.BoxGeometry(.025, .035, .08), edge, 0, .12, -.18);
      add(new THREE.BoxGeometry(.025, .035, .08), edge, 0, .12, .12);
    } else if (this.current.id === 'combat-knife') {
      add(new THREE.BoxGeometry(.09, .08, .22), rubber, 0, -.02, .16);
      add(new THREE.BoxGeometry(.22, .035, .07), edge, 0, .03, .02);
      const blade = new THREE.Shape(); blade.moveTo(-.055, 0); blade.lineTo(.055, 0); blade.lineTo(.035, .48); blade.lineTo(0, .57); blade.lineTo(-.045, .48); blade.closePath();
      const bladeMesh = add(new THREE.ShapeGeometry(blade), edge, 0, .05, -.02); bladeMesh.rotation.x = Math.PI / 2;
    } else {
      add(new THREE.CylinderGeometry(.09, .09, .28, 16), metal, 0, 0, .02);
      for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(.09, .012, 6, 16), edge, 0, -.1 + i * .05, .02).rotation.x = Math.PI / 2;
      add(new THREE.BoxGeometry(.13, .04, .22), edge, 0, .17, .02);
      add(new THREE.CylinderGeometry(.018, .018, .16, 8), edge, .11, .16, .12);
      add(new THREE.TorusGeometry(.045, .008, 6, 12), edge, .11, .26, .12);
    }
    // Sleeves and padded tactical gloves frame the weapon from the first-person camera.
    const sleeve = new THREE.MeshStandardMaterial({ color: 0x4c5546, roughness: .96 });
    const glove = new THREE.MeshStandardMaterial({ color: 0x202925, roughness: .92 });
    for (const side of [-1, 1]) {
      const arm = add(new THREE.CapsuleGeometry(.085, .34, 4, 8), sleeve, side * .24, -.3, -.12);
      arm.rotation.z = side * -.72;
      const palm = add(new THREE.BoxGeometry(.16, .105, .17), glove, side * .15, -.17, -.34);
      palm.rotation.z = side * -.18;
      add(new THREE.BoxGeometry(.055, .07, .13), rubber, side * .15, -.12, -.4);
    }
    this.modelRoot.traverse(object => { if (object instanceof THREE.Mesh) object.frustumCulled = true; });
  }
  get definition(): WeaponDefinition { return this.current; }
  createDisplayModel(): THREE.Group { return this.modelRoot.clone(true); }
  get ammoState(): Readonly<AmmoState> { return this.ammo.get(this.current.id) as AmmoState; }
  select(id: WeaponId): void {
    this.current = WEAPONS[id]; this.reloadTime = 0; this.viewModel.visible = true; this.buildViewModel();
    this.viewModel.scale.setScalar(id === 'sr50' ? 1.18 : id === 'pistol9' ? 0.78 : id === 'combat-knife' ? 0.82 : 1);
  }
  reload(tactical = true): void {
    if (this.reloadTime > 0) return;
    const state = this.ammo.get(this.current.id);
    if (!state || state.magazine >= this.current.magazine || state.reserve <= 0) return;
    this.reloadTime = this.current.reloadSeconds; this.reloadDuration = this.current.reloadSeconds; this.magazineDetached = false; gameEvents.emit('weapon:reload', { weapon: this.current.id, tactical });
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
    projectile.life = GAME_CONFIG.projectileLifetime; projectile.damage = this.current.damage * this.damageMultiplier; projectile.penetration = this.current.penetration;
    projectile.gravity = this.current.gravity; projectile.source = 'player'; projectile.hitIds.clear(); this.projectiles.push(projectile);
  }
  private fire(targets: readonly Combatant[]): void {
    const state = this.ammo.get(this.current.id);
    if (!state || state.magazine <= 0 || this.cooldown > 0 || this.reloadTime > 0) return;
    state.magazine--; this.cooldown = this.current.fireInterval; this.recoil=Math.min(.2,this.recoil+(this.barrel==='suppressor'?.052:.075));
    this.camera.getWorldDirection(this.direction); this.direction.x += (Math.random()-.5)*this.current.spread*(this.barrel==='suppressor'?.82:1);
    this.direction.y += (Math.random() - 0.5) * this.current.spread; this.direction.normalize(); this.camera.getWorldPosition(this.origin);
    if (this.current.id === 'combat-knife') {
      this.raycaster.set(this.origin, this.direction); this.raycaster.far = 2.2;
      for (const hit of this.raycaster.intersectObjects(targets.map(target => target.root), true)) {
        const target = targets.find(candidate => candidate.root.getObjectById(hit.object.id) !== undefined);
        if (target) { target.applyDamage(this.current.damage, (hit.object.userData.zone as CombatZone | undefined) ?? 'torso', 'player'); break; }
      }
    } else if (this.current.id !== 'frag' && this.current.id !== 'flash') this.spawnProjectile(this.direction);
    gameEvents.emit('weapon:fired', { weapon: this.current.id, position: this.origin.clone() });
    gameEvents.emit('audio:play', { cue:this.barrel==='suppressor'?'suppressed-shot':'rifle-shot',position:this.origin.clone(),volume:this.barrel==='suppressor'?.28:.72 }); this.muzzle.intensity = 24;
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
    if(this.camera instanceof THREE.PerspectiveCamera){const targetFov=input.aim&&this.optic==='4x'?22:input.aim?52:this.baseFov;this.camera.fov=THREE.MathUtils.damp(this.camera.fov,targetFov,10,delta);this.camera.updateProjectionMatrix();}
    if (this.reloadTime > 0) {
      const phase = this.reloadTime / Math.max(.01, this.reloadDuration);
      this.viewModel.rotation.z = Math.sin((1 - phase) * Math.PI) * .22;
      this.viewModel.position.y = -.3 - Math.sin((1 - phase) * Math.PI) * .12;
      if(this.magazineMesh&&phase<.72&&!this.magazineDetached){const dropped=this.magazineMesh.clone();dropped.geometry=this.magazineMesh.geometry.clone();dropped.material=(this.magazineMesh.material as THREE.Material).clone();this.magazineMesh.getWorldPosition(dropped.position);this.magazineMesh.getWorldQuaternion(dropped.quaternion);this.scene.add(dropped);const velocity=this.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(-.65).add(new THREE.Vector3((Math.random()-.5)*.8,-1.7,(Math.random()-.5)*.8));this.droppedMagazines.push({mesh:dropped,velocity,life:4});this.magazineDetached=true;}
      if (this.magazineMesh) this.magazineMesh.visible = !this.magazineDetached;
    } else if (this.magazineMesh) {this.magazineMesh.visible = true;this.magazineDetached=false;}
    for(let i=this.droppedMagazines.length-1;i>=0;i--){const item=this.droppedMagazines[i];item.life-=delta;item.velocity.y-=9.81*delta;item.mesh.position.addScaledVector(item.velocity,delta);item.mesh.rotation.x+=delta*4;item.mesh.rotation.z+=delta*2;if(item.mesh.position.y<.08){item.mesh.position.y=.08;item.velocity.y=Math.abs(item.velocity.y)*.18;item.velocity.x*=.72;item.velocity.z*=.72;}if(item.life<=0){this.scene.remove(item.mesh);item.mesh.geometry.dispose();(item.mesh.material as THREE.Material).dispose();this.droppedMagazines.splice(i,1);}}
    const assistedFire = autoFire && input.aim && this.hasEnemyInSight(targets), firing = input.fire || assistedFire;
    if (firing && (this.current.automatic || !this.previousFire || assistedFire)) this.fire(targets);
    this.previousFire = firing; this.updateProjectiles(delta, targets);
    this.bobTime += delta * (Math.abs(input.moveX) + Math.abs(input.moveY)) * 7;
    const aiming = input.aim ? 0.12 : 1, bob = Math.sin(this.bobTime) * 0.009;
    this.viewModel.position.x = THREE.MathUtils.damp(this.viewModel.position.x, 0.32 * aiming + bob, 12, delta);
    this.viewModel.position.y = THREE.MathUtils.damp(this.viewModel.position.y, -0.3 + Math.abs(Math.cos(this.bobTime)) * 0.008 + this.recoil + (this.reloadTime > 0 ? -0.1 : 0), 14, delta);
    this.viewModel.position.z = THREE.MathUtils.damp(this.viewModel.position.z, -0.62 * aiming, 12, delta);
    this.viewModel.rotation.x = THREE.MathUtils.damp(this.viewModel.rotation.x, -this.recoil * 1.8, 15, delta);
    this.recoil = THREE.MathUtils.damp(this.recoil, 0, 9, delta); this.muzzle.intensity = THREE.MathUtils.damp(this.muzzle.intensity, 0, 22, delta);
    if (this.inspectTime > 0) { this.inspectTime -= delta; this.viewModel.rotation.z = Math.sin(this.inspectTime * 5) * 0.18; }
    else this.viewModel.rotation.z = THREE.MathUtils.damp(this.viewModel.rotation.z, 0, 8, delta);
  }
  dispose(): void {
    if(this.camera instanceof THREE.PerspectiveCamera){this.camera.fov=this.baseFov;this.camera.updateProjectionMatrix();}
    for(const item of this.droppedMagazines){this.scene.remove(item.mesh);item.mesh.geometry.dispose();(item.mesh.material as THREE.Material).dispose();}this.droppedMagazines.length=0;
    this.projectilePool.dispose(item => { item.mesh.geometry.dispose(); (item.mesh.material as THREE.Material).dispose(); this.scene.remove(item.mesh); });
    this.camera.remove(this.viewModel); this.viewModel.traverse(object => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); if (Array.isArray(object.material)) object.material.forEach(material => material.dispose()); else object.material.dispose(); } });
  }
}
