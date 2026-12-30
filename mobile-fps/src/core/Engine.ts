import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LoadingScreen } from '../ui/LoadingScreen';
import type { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { createHarborScene } from '../world/harborScene';
import { createShlyuzMap } from '../maps/ShlyuzMapBuilder';
import { createThemedMap } from '../maps/ThemedMaps';
import { VehicleSystem } from '../vehicles/VehicleSystem';
import { TacticalGpsMap } from '../ui/TacticalGpsMap';
import { GAME_MODES } from '../game/GameModes';
import { MAP_CATALOG } from '../maps/MapCatalog';
import { RadioVoice } from '../audio/RadioVoice';
import { createRenderer, createPostProcessing } from '../graphics/renderer';
import { createPhysicsWorld } from '../physics/world';
import { MobileControls } from '../ui/mobileControls';
import { WeaponSystem } from '../weapons/WeaponSystem';
import { GrenadeSystem } from '../weapons/GrenadeSystem';
import { BotDirector } from '../ai/TacticalAI';
import { PlayerActor } from '../ai/PlayerActor';
import { MatchController } from '../game/MatchController';
import { AudioEngine } from '../audio/AudioEngine';
import { HarborInteractions } from '../world/HarborInteractions';
import { CombatEffects } from '../world/CombatEffects';
import { HudLayoutEditor, loadSettings, saveSettings } from '../ui/HudLayoutEditor';
import { GAME_CONFIG } from './constants';
import { SupabaseRealtimeSession } from '../network/RealtimeSession';
import { gameEvents } from './EventBus';
import { StoreSystem } from '../economy/StoreSystem';
import type { GameMode, GraphicsPreset, WeaponId } from './types';
export class GameEngine {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(72, 1, 0.08, 900);
  private readonly renderer = createRenderer();
  private composer!: EffectComposer;
  private readonly clock = new THREE.Clock();
  private readonly physicsPromise = createPhysicsWorld();
  private controls!: MobileControls;
  private weapons!: WeaponSystem;
  private grenades!: GrenadeSystem;
  private bots!: BotDirector;
  private player!: PlayerActor;
  private match!: MatchController;
  private audio!: AudioEngine;
  private radio!: RadioVoice;
  private readonly selectedMap = MAP_CATALOG.some(item => item.id === new URLSearchParams(window.location.search).get('map')) ? new URLSearchParams(window.location.search).get('map') as string : 'harbor';
  private interactions!: HarborInteractions;
  private effects!: CombatEffects;
  private editor!: HudLayoutEditor;
  private vehicles: VehicleSystem | null = null;
  private gps: TacticalGpsMap | null = null;
  private readonly settings = loadSettings();
  private readonly network = new SupabaseRealtimeSession();
  private readonly remoteActors = new Map<string, THREE.Group>();
  private readonly unsubscribe: Array<() => void> = [];
  private frame = 0;
  private yaw = 0;
  private pitch = -0.06;
  private verticalVelocity = 0;
  private disposed = false;
  private kills = 0;
  private deaths = 0;
  private xp = Number(localStorage.getItem('black_tide_xp') ?? 0);
  private scoreboardOpen = false;
  private readonly recentKills: string[] = [];
  private menuOperative!: THREE.Group;
  private store!: StoreSystem;
  private grenadeWasDown = false;
  private resolutionClock = 0;
  private resolutionFrames = 0;
  private readonly movement = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  async start(root: HTMLElement): Promise<void> {
    const loading = new LoadingScreen(root);
    loading.setProgress(4, 'Компиляция PBR-шейдеров...');
    root.prepend(this.renderer.domElement); this.renderer.domElement.className = 'game-canvas';
    this.camera.position.set(0, GAME_CONFIG.playerHeight, 8); this.camera.rotation.order = 'YXZ'; this.scene.add(this.camera);
    const pmrem = new THREE.PMREMGenerator(this.renderer); pmrem.compileEquirectangularShader(); const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environment = environment; pmrem.dispose();
    loading.setProgress(18, 'Построение 3D-геометрии карты...');
    if (this.selectedMap === 'shlyuz') { const mapData = createShlyuzMap(this.scene); this.camera.position.set(0, GAME_CONFIG.playerHeight, 38); this.camera.lookAt(0, 1.4, -35); void mapData; } else if (this.selectedMap === 'harbor') createHarborScene(this.scene, this.renderer); else createThemedMap(this.scene, this.selectedMap); this.composer = createPostProcessing(this.renderer, this.scene, this.camera);
    this.applyGraphicsPreset();
    loading.setProgress(38, 'Подготовка тактического ИИ...');
    this.controls = new MobileControls(root, (dx, dy) => {
      if (this.vehicles?.driving) { this.vehicles.look(dx, dy); return; }
      this.yaw -= dx * GAME_CONFIG.touchLookSensitivity * this.settings.sensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * GAME_CONFIG.touchLookSensitivity * 0.88 * this.settings.sensitivity, -1.25, 1.1);
    });
    this.weapons = new WeaponSystem(this.camera, this.scene); this.grenades = new GrenadeSystem(this.scene);
    this.createMenuOperative(root);
    this.store = new StoreSystem(root, (weapon, skin, operator) => {
      const allowed: WeaponId[] = ['ar17','sr50','pistol9','combat-knife'];
      if (allowed.includes(weapon as WeaponId)) this.weapons.select(weapon as WeaponId);
      this.weapons.configure({ skin });
      this.setMenuOperative(operator);
      this.refreshMenuWeapon();
    });
    const weaponFill = new THREE.PointLight(0xb8e6ff, 2.2, 4.5); weaponFill.position.set(.35,-.2,-1.1); this.camera.add(weaponFill); const weaponRim = new THREE.PointLight(0xffd49a, 1.2, 3.2); weaponRim.position.set(-.65,.35,-1.5); this.camera.add(weaponRim);
    const mode = this.readMode();
    this.player = new PlayerActor('player', mode === 'free-for-all' ? 'free' : 'alpha', this.scene);
    this.bots = new BotDirector(this.scene);
    if (mode === 'training') { /* Training keeps the arena clear for weapon testing. */ }
    else if (mode === 'free-for-all' || mode === 'gun-game' || mode === 'sniper-only') this.bots.spawn('free', 8);
    else { this.bots.spawn('alpha', 4); this.bots.spawn('bravo', 5); }
    this.match = new MatchController(mode); this.audio = new AudioEngine(); this.radio = new RadioVoice((localStorage.getItem('black_tide_voice') as 'ru-RU'|'en-US'|null) ?? 'ru-RU', localStorage.getItem('black_tide_voice_enabled') !== 'false');
    if (mode === 'sniper-only') this.weapons.select('sr50');
    this.weapons.setDamageMultiplier(mode === 'hardcore' ? 1.8 : 1);
    this.interactions = new HarborInteractions(this.scene); this.effects = new CombatEffects(this.scene); this.editor = new HudLayoutEditor(root, this.settings);
    if (this.selectedMap === 'shlyuz') { this.vehicles = new VehicleSystem(this.scene, this.camera, root); this.vehicles.spawn(); this.gps = new TacticalGpsMap(root, this.scene, () => this.camera.position); }
    this.bindHud(root);
    loading.setProgress(58, 'Инициализация физики Rapier3D...');
    const physics = await this.physicsPromise;
    if (this.disposed) { physics.dispose(); return; }
    physics.registerScene(this.scene);
    const playerCollider = physics.createCharacter(this.camera.position);
    loading.setProgress(92, 'Синхронизация боевого интерфейса...');
    await loading.finish();
    loading.setProgress(100, 'Боевая система готова');
    const resize = (): void => {
      const width = root.clientWidth, height = root.clientHeight;
      this.camera.aspect = width / Math.max(1, height); this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height); this.composer.setSize(width, height);
    };
    const observer = new ResizeObserver(resize); observer.observe(root); this.unsubscribe.push(() => observer.disconnect()); resize();
    const tick = (): void => {
      if (this.disposed) return;
      this.frame = requestAnimationFrame(tick);
      const delta = Math.min(this.clock.getDelta(), GAME_CONFIG.maxDelta), input = this.controls.input;
      this.forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      this.movement.copy(this.forward).multiplyScalar(input.moveY).addScaledVector(this.right, input.moveX);
      if (this.movement.lengthSq() > 1) this.movement.normalize();
      const speed = input.crouch ? GAME_CONFIG.crouchSpeed : input.sprint ? GAME_CONFIG.sprintSpeed : GAME_CONFIG.walkSpeed;
      if (input.jump && physics.isGrounded(playerCollider)) this.verticalVelocity = 5.2;
      this.verticalVelocity -= GAME_CONFIG.gravity * delta;
      const displacement = this.movement.clone().multiplyScalar(delta * speed);
      displacement.y = this.verticalVelocity * delta;
      const driving = this.vehicles?.update(delta, this.camera.position, input.moveX, input.moveY) ?? false;
      if (!driving) this.camera.position.copy(physics.moveCharacter(playerCollider, displacement));
      this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x, -135, 135);
      this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, -145, 125);
      if (physics.isGrounded(playerCollider) && this.verticalVelocity < 0) this.verticalVelocity = 0;
      if (!driving) { this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); this.player.sync(this.camera.position); }
      this.network.publishState({ position: [this.camera.position.x, this.camera.position.y, this.camera.position.z], yaw: this.yaw, pitch: this.pitch, health: this.player.health, weapon: this.weapons.definition.id, animation: this.movement.lengthSq() > 0.02 ? 'move' : input.fire ? 'fire' : 'idle' });
      this.updateRemoteActors();
      const combatants = [this.player, ...this.bots.bots];
      this.bots.update(delta, this.player); this.weapons.update(delta, input, combatants, this.settings.autoFire);
      const previewOpen = root.querySelector('#arsenal-panel')?.classList.contains('visible') ?? false;
      this.menuOperative.visible = root.querySelector('#menu')?.classList.contains('visible') ?? false;
      this.weapons.viewModel.rotation.y = previewOpen ? Math.sin(this.clock.elapsedTime * 0.65) * 0.48 : THREE.MathUtils.damp(this.weapons.viewModel.rotation.y, 0, 7, delta);
      if (input.grenade && !this.grenadeWasDown) this.grenades.throw(this.camera);
      this.grenadeWasDown = input.grenade;
      this.grenades.update(delta, combatants, this.bots); this.match.update(delta); this.interactions.update(delta); this.effects.update(delta); this.animateAtmosphere(delta);
      this.gps?.update(this.bots.bots.filter(bot => bot.alive).map(bot => bot.root.position), [new THREE.Vector3(-35,0,-80), new THREE.Vector3(75,0,95)]);
      physics.step(delta); this.updateHud(root); this.composer.render(); this.updateDynamicResolution(delta);
    };
    tick();
  }
  private createMenuOperative(root: HTMLElement): void {
    this.menuOperative = new THREE.Group();
    this.menuOperative.name = 'menu-operative-preview';
    this.menuOperative.position.set(0, -0.62, -4.25);
    this.menuOperative.scale.setScalar(1.48);
    this.camera.add(this.menuOperative);
    this.setMenuOperative('vector');
    const preview = root.querySelector<HTMLElement>('#operative-preview');
    if (preview) {
      let pointer = -1; let previousX = 0;
      preview.addEventListener('pointerdown', event => { pointer=event.pointerId;previousX=event.clientX;preview.setPointerCapture(pointer); });
      preview.addEventListener('pointermove', event => { if(event.pointerId!==pointer)return;this.menuOperative.rotation.y+=(event.clientX-previousX)*.012;previousX=event.clientX; });
      const stop=(event:PointerEvent):void=>{if(event.pointerId===pointer)pointer=-1;};
      preview.addEventListener('pointerup',stop);preview.addEventListener('pointercancel',stop);
    }
  }
  private setMenuOperative(operatorId:string):void {
    if(!this.menuOperative)return;
    const valid=['vector','ghost','falcon','bastion'].includes(operatorId)?operatorId:'vector';
    this.menuOperative.clear();
    const palette=valid==='ghost'?{uniform:0x172b3c,armor:0x263e50,accent:0x5c8798,helmet:0x101c27}:valid==='falcon'?{uniform:0x9b865e,armor:0xb39c70,accent:0xd1bb8c,helmet:0x6e624d}:valid==='bastion'?{uniform:0x303a40,armor:0x202a30,accent:0xd18a36,helmet:0x171f25}:{uniform:0x46523b,armor:0x27372e,accent:0x75814e,helmet:0x202a26};
    const material=(color:number,roughness=.86):THREE.MeshStandardMaterial=>new THREE.MeshStandardMaterial({color,roughness,metalness:color===palette.accent?.42:.12});
    const uniform=material(palette.uniform),armor=material(palette.armor,.74),accent=material(palette.accent,.56),helmet=material(palette.helmet,.42),dark=material(0x12191d,.94),visor=new THREE.MeshPhysicalMaterial({color:valid==='bastion'?0x202b30:0x152832,metalness:.5,roughness:.16,transparent:true,opacity:.88});
    const part=(geometry:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number):THREE.Mesh=>{const mesh=new THREE.Mesh(geometry,mat);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;this.menuOperative.add(mesh);return mesh;};
    // Full-height tactical silhouette, with distinct armor profiles and headgear.
    part(new THREE.CapsuleGeometry(.29,.64,5,12),armor,0,.36,0);
    part(new THREE.BoxGeometry(.47,.35,.12),uniform,0,.42,.18);
    part(new THREE.BoxGeometry(.31,.43,.13),accent,0,.39,.255);
    for(let i=0;i<4;i++){const pouch=part(new THREE.BoxGeometry(.095,.12,.1),dark,-.17+i*.112,.18,.18);pouch.rotation.z=-.08;}
    for(const side of [-1,1]){
      const leg=part(new THREE.CapsuleGeometry(.12,.62,5,10),uniform,side*.15,-.38,0);leg.rotation.z=side*-.025;
      part(new THREE.BoxGeometry(.17,.13,.29),dark,side*.15,-.78,.035);
      const arm=part(new THREE.CapsuleGeometry(valid==='bastion'?.14:.095,.48,5,10),uniform,side*.32,.37,-.01);arm.rotation.z=side*-.48;
      part(new THREE.BoxGeometry(valid==='bastion'?.29:.19,.2,.22),armor,side*.34,.57,0);
      part(new THREE.BoxGeometry(.15,.12,.15),dark,side*.37,.07,-.12);
      if(valid==='bastion')part(new THREE.BoxGeometry(.28,.22,.28),accent,side*.38,.7,0);
    }
    part(new THREE.SphereGeometry(.18,16,12),valid==='ghost'?dark:uniform,0,1.05,0);
    if(valid==='vector'){
      part(new THREE.SphereGeometry(.235,16,12),helmet,0,1.13,0);
      part(new THREE.BoxGeometry(.34,.09,.19),visor,0,1.08,.18);
      part(new THREE.BoxGeometry(.24,.055,.07),accent,0,.96,.2);
    }else if(valid==='ghost'){
      part(new THREE.SphereGeometry(.205,16,12),dark,0,1.08,.015);
      part(new THREE.BoxGeometry(.36,.09,.08),helmet,0,1.17,-.01);
      for(const side of [-1,1])part(new THREE.SphereGeometry(.055,10,8),visor,side*.105,1.1,.17);
      part(new THREE.CapsuleGeometry(.2,.25,4,8),dark,0,.82,-.09);
      part(new THREE.BoxGeometry(.36,.16,.12),accent,0,.75,-.03);
    }else if(valid==='falcon'){
      part(new THREE.SphereGeometry(.245,16,12),uniform,0,1.12,-.01);
      const hood=part(new THREE.ConeGeometry(.27,.42,12),uniform,0,1.29,-.04);hood.rotation.x=-.15;
      part(new THREE.BoxGeometry(.3,.08,.2),helmet,0,1.1,.15);
      part(new THREE.CylinderGeometry(.035,.035,.15,8),accent,.2,1.24,.02);
      const cloak=part(new THREE.ConeGeometry(.42,.82,10,1,true),uniform,0,.42,-.19);cloak.rotation.x=-Math.PI/2.5;
    }else{
      part(new THREE.SphereGeometry(.235,16,12),helmet,0,1.13,0);
      part(new THREE.BoxGeometry(.38,.16,.12),visor,0,1.1,.18);
      part(new THREE.BoxGeometry(.5,.2,.3),armor,0,.7,-.015);
      part(new THREE.BoxGeometry(.06,.34,.08),accent,0,.42,.23);
      part(new THREE.BoxGeometry(.3,.08,.24),accent,0,1.31,-.02);
    }
    const weapon=this.weapons.createDisplayModel();weapon.name='menu-operative-weapon';weapon.position.set(.03,.31,-.2);weapon.rotation.y=-.12;weapon.scale.setScalar(1.18);this.menuOperative.add(weapon);
  }
  private refreshMenuWeapon(): void {
    const old = this.menuOperative?.getObjectByName('menu-operative-weapon');
    if (old) this.menuOperative.remove(old);
    const weapon = this.weapons.createDisplayModel();
    weapon.name = 'menu-operative-weapon';
    weapon.position.set(.03, .31, -.2);
    weapon.rotation.y = -.12;
    weapon.scale.setScalar(1.18);
    this.menuOperative.add(weapon);
  }
  private pushKillFeed(root: HTMLElement, targetId: string): void {
    const label = targetId.replace(/^bot-/, '').replace(/-/g, ' ').toUpperCase() || 'ПРОТИВНИК';
    this.recentKills.unshift(label);
    this.recentKills.length = Math.min(this.recentKills.length, 3);
    const feed = root.querySelector<HTMLElement>('#kill-feed');
    if (!feed) return;
    feed.replaceChildren();
    for (const name of this.recentKills) {
      const row = document.createElement('div');
      row.className = 'kill-entry';
      row.textContent = `ВЫ  ✕  ${name}`;
      feed.append(row);
    }
  }
  private updateRemoteActors(): void {
    const active = new Set<string>();
    for (const player of this.network.getRemotePlayers()) {
      active.add(player.id);
      let actor = this.remoteActors.get(player.id);
      if (!actor) {
        actor = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(.28, .62, 4, 8), new THREE.MeshStandardMaterial({ color: player.team === 'alpha' ? 0x4c9a78 : 0xa85c4c, roughness: .82 }));
        body.position.y = .92; body.castShadow = true;
        const head = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), new THREE.MeshStandardMaterial({ color: 0x9a7a65, roughness: .9 }));
        head.position.y = 1.48; head.castShadow = true; actor.add(body, head); actor.userData.remoteId = player.id;
        this.scene.add(actor); this.remoteActors.set(player.id, actor);
      }
      actor.position.set(player.position[0], player.position[1] - GAME_CONFIG.playerHeight, player.position[2]);
      actor.rotation.y = player.yaw;
    }
    for (const [id, actor] of this.remoteActors) if (!active.has(id)) { this.scene.remove(actor); actor.traverse(object => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); if (Array.isArray(object.material)) object.material.forEach(m => m.dispose()); else object.material.dispose(); } }); this.remoteActors.delete(id); }
  }
  private animateAtmosphere(delta: number): void {
    const dust = this.scene.getObjectByName('atmospheric-dust') as THREE.Points | null;
    if (!dust) return;
    const positions = dust.geometry.getAttribute('position') as THREE.BufferAttribute;
    const speeds = dust.userData.speeds as Float32Array;
    for (let i = 0; i < positions.count; i++) {
      const y = positions.getY(i) + speeds[i] * delta;
      positions.setY(i, y > 20 ? 0.8 : y);
    }
    positions.needsUpdate = true;
  }
  private readMode(): GameMode {
    const value = new URLSearchParams(window.location.search).get('mode');
    return GAME_MODES.some(item => item.id === value) ? value as GameMode : 'team-deathmatch';
  }
  private applyGraphicsPreset(): void {
    const ratios: Record<GraphicsPreset, number> = { low: 0.82, medium: 1.12, ultra: 1.35 };
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, ratios[this.settings.graphics]));
  }
  private updateDynamicResolution(delta: number): void {
    this.resolutionClock += delta; this.resolutionFrames++;
    if (this.resolutionClock < 2) return;
    const fps = this.resolutionFrames / this.resolutionClock;
    const current = this.renderer.getPixelRatio(), minimum = this.settings.graphics === 'low' ? 0.65 : 0.82;
    const maximum = Math.min(window.devicePixelRatio, this.settings.graphics === 'ultra' ? 1.55 : this.settings.graphics === 'medium' ? 1.25 : 0.95);
    const next = fps < 48 ? Math.max(minimum, current - 0.1) : fps > 58 ? Math.min(maximum, current + 0.05) : current;
    if (Math.abs(next - current) > 0.01) { this.renderer.setPixelRatio(next); this.renderer.setSize(this.renderer.domElement.clientWidth, this.renderer.domElement.clientHeight); this.composer.setSize(this.renderer.domElement.clientWidth, this.renderer.domElement.clientHeight); }
    this.resolutionClock = 0; this.resolutionFrames = 0;
  }
  private addExperience(amount: number): void {
    const oldLevel = Math.max(1, Math.floor(Math.sqrt(Math.max(0, this.xp) / 500)) + 1);
    this.xp += amount; localStorage.setItem('black_tide_xp', String(this.xp));
    const newLevel = Math.max(1, Math.floor(Math.sqrt(Math.max(0, this.xp) / 500)) + 1);
    const rank = document.querySelector<HTMLElement>('#profile-rank'); if (rank) rank.textContent = `РЯДОВОЙ · УР. ${newLevel} · ${this.xp} XP`;
    if (newLevel > oldLevel) this.store?.awardGold(10 * (newLevel - oldLevel));
    this.store?.syncPlayerProgress(newLevel,this.xp);
  }
  private updateScoreboard(root: HTMLElement): void {
    const body = root.querySelector<HTMLElement>('#scoreboard-body');
    if (!body) return;
    const rows = [{ name: 'ВЫ', score: this.kills, kills: this.kills, deaths: this.deaths, player: true },
      ...this.bots.bots.map(bot => ({ name: bot.id.replace('bot-', '').toUpperCase(), score: bot.alive ? Math.round(bot.health / 10) : 0, kills: 0, deaths: bot.alive ? 0 : 1, player: false }))];
    body.innerHTML = rows.map(row => `<div class="score-row${row.player ? ' player' : ''}"><span>${row.name}</span><span>${row.score}</span><span>${row.kills}</span><span>${row.deaths}</span></div>`).join('');
  }
  private drawRadar(root: HTMLElement): void {
    const canvas = root.querySelector<HTMLCanvasElement>('#radar'),ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const size = canvas.width,center = size/2,range = 62,scale = center/range;
    ctx.clearRect(0,0,size,size);ctx.save();ctx.beginPath();ctx.arc(center,center,center-2,0,Math.PI*2);ctx.clip();
    ctx.fillStyle='rgba(8,24,31,.88)';ctx.fillRect(0,0,size,size);
    ctx.strokeStyle='rgba(175,205,202,.22)';ctx.lineWidth=1;
    for(let i=1;i<=3;i++){ctx.beginPath();ctx.arc(center,center,center*i/3,0,Math.PI*2);ctx.stroke();}
    ctx.beginPath();ctx.moveTo(center,0);ctx.lineTo(center,size);ctx.moveTo(0,center);ctx.lineTo(size,center);ctx.stroke();
    const point=(x:number,z:number,color:string,label?:string):void=>{const dx=(x-this.camera.position.x)*scale,dz=(z-this.camera.position.z)*scale;if(Math.hypot(dx,dz)>center-5)return;ctx.fillStyle=color;ctx.beginPath();ctx.arc(center+dx,center+dz,label?4:3,0,Math.PI*2);ctx.fill();if(label){ctx.fillStyle='#fff';ctx.font='bold 9px system-ui';ctx.fillText(label,center+dx+5,center+dz+3);}};
    point(-42,-36,'#e7b46f','A');point(42,-36,'#e7b46f','B');
    for(const bot of this.bots.bots)if(bot.alive)point(bot.root.position.x,bot.root.position.z,bot.team===this.player.team?'#69d6a0':'#ed6b60');
    ctx.save();ctx.translate(center,center);ctx.rotate(-this.yaw);ctx.fillStyle='#f6f2d9';ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(5,6);ctx.lineTo(0,3);ctx.lineTo(-5,6);ctx.closePath();ctx.fill();ctx.restore();ctx.restore();
    const level=Math.floor(this.xp/500)+1,rank=level>=20?'КАПИТАН':level>=10?'СЕРЖАНТ':level>=5?'ЕФРЕЙТОР':'РЯДОВОЙ';
    const rankNode=root.querySelector<HTMLElement>('#rank');if(rankNode)rankNode.textContent=`${rank} · УР. ${level} · ${this.xp} XP`;
    const profileRank=root.querySelector<HTMLElement>('#profile-rank');if(profileRank)profileRank.textContent=`${rank} · УР. ${level} · ${this.xp} XP`;
  }
  private bindHud(root: HTMLElement): void {
    const onlineStatus = root.querySelector<HTMLElement>('#online-status');
    this.unsubscribe.push(this.network.onStatus((online, message) => { if (onlineStatus) { onlineStatus.textContent = message; onlineStatus.dataset.online = String(online); } }));
    root.querySelector<HTMLButtonElement>('#online-match')?.addEventListener('click', () => {
      const button = root.querySelector<HTMLButtonElement>('#online-match');
      if (button) button.disabled = true;
      void this.network.quickMatch().then(room => { if (onlineStatus) onlineStatus.textContent = `ОНЛАЙН · КОМНАТА ${room.code}`; }).catch(error => {
        if (onlineStatus) { onlineStatus.textContent = 'ОФЛАЙН · УМНЫЕ БОТЫ'; onlineStatus.dataset.online = 'false'; }
        console.warn('[Black Tide] online matchmaking unavailable; bots remain active', error);
      }).finally(() => { if (button) button.disabled = false; });
    });
    this.unsubscribe.push(gameEvents.on('weapon:fired', event => this.network.sendEvent('weapon:fired', { weapon: event.weapon, position: event.position.toArray() })));

    root.querySelector<HTMLButtonElement>('#edit-hud')?.addEventListener('click', () => { root.classList.add('deployed'); root.querySelector('#menu')?.classList.remove('visible'); this.editor.setEditing(true); });
    root.querySelector<HTMLButtonElement>('#inspect')?.addEventListener('click', () => this.weapons.inspect());
    root.querySelector<HTMLButtonElement>('#inspect-top')?.addEventListener('click', () => this.weapons.inspect());
    root.querySelector<HTMLButtonElement>('#match-strip')?.addEventListener('click', () => { this.scoreboardOpen = !this.scoreboardOpen; root.querySelector('#scoreboard')?.classList.toggle('visible', this.scoreboardOpen); if (this.scoreboardOpen) this.updateScoreboard(root); });
    root.querySelector<HTMLButtonElement>('#pause-menu')?.addEventListener('click', () => { root.querySelector('#menu')?.classList.toggle('visible'); root.classList.toggle('deployed'); });
    const applyWeaponOptions=():void=>this.weapons.configure({optic:(root.querySelector<HTMLSelectElement>('#optic')?.value??'standard') as 'standard'|'red-dot'|'4x',barrel:(root.querySelector<HTMLSelectElement>('#barrel')?.value??'standard') as 'standard'|'suppressor',skin:(root.querySelector<HTMLSelectElement>('#skin')?.value??'black') as 'black'|'desert'|'urban'|'gold'});for(const selector of ['#optic','#barrel','#skin'])root.querySelector<HTMLSelectElement>(selector)?.addEventListener('change',applyWeaponOptions);
    root.querySelector<HTMLButtonElement>('#flash')?.addEventListener('pointerdown', () => this.grenades.throw(this.camera, true));
    root.querySelector<HTMLElement>('#weapon-next')?.addEventListener('click', () => {
      const order: WeaponId[] = ['ar17', 'pistol9', 'sr50', 'combat-knife'];
      const index = order.indexOf(this.weapons.definition.id); this.weapons.select(order[(index + 1) % order.length]); this.refreshMenuWeapon();
    });
    for (const tab of root.querySelectorAll<HTMLButtonElement>('[data-menu-tab]')) {
      tab.addEventListener('click', () => {
        for (const item of root.querySelectorAll<HTMLButtonElement>('[data-menu-tab]')) item.classList.toggle('active', item === tab);
        const section = tab.dataset.menuTab;
        if (section === 'arsenal') {
          root.querySelector('#menu')?.classList.add('arsenal-open');
          root.querySelector('#arsenal-panel')?.classList.add('visible');
        } else {
          root.querySelector('#arsenal-panel')?.classList.remove('visible');
          root.querySelector('#menu')?.classList.remove('arsenal-open');
          if (section === 'controls') root.querySelector('.menu-panel')?.scrollTo({ top: root.querySelector('.menu-panel')?.scrollHeight ?? 0, behavior: 'smooth' });
          else root.querySelector('.menu-panel')?.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    }
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-voice-lang]')) {
      button.addEventListener('click', () => {
        const select = root.querySelector<HTMLSelectElement>('#voice-language');
        if (!select) return;
        select.value = button.dataset.voiceLang === 'en-US' ? 'en-US' : 'ru-RU';
        select.dispatchEvent(new Event('change', { bubbles: true }));
        for (const item of root.querySelectorAll<HTMLButtonElement>('[data-voice-lang]')) item.classList.toggle('active', item === button);
      });
    }
    root.querySelector<HTMLButtonElement>('#arsenal-open')?.addEventListener('click', () => {
      root.querySelector('#menu')?.classList.add('arsenal-open');
      root.querySelector('#arsenal-panel')?.classList.add('visible');
    });
    root.querySelector<HTMLButtonElement>('#arsenal-close')?.addEventListener('click', () => {
      root.querySelector('#arsenal-panel')?.classList.remove('visible');
      root.querySelector('#menu')?.classList.remove('arsenal-open');
    });
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-weapon]')) {
      button.addEventListener('click', () => {
        const id = button.dataset.weapon as WeaponId | undefined;
        if (!id) return;
        if(this.match.state.mode==='sniper-only'&&id!=='sr50'&&id!=='combat-knife')return;
        this.weapons.select(id); this.refreshMenuWeapon();
        const selected = root.querySelector<HTMLElement>('#arsenal-selected');
        if (selected) selected.textContent = `ВЫБРАНО: ${this.weapons.definition.label}`;
        for (const item of root.querySelectorAll<HTMLButtonElement>('[data-weapon]')) item.classList.toggle('selected', item === button);
      });
    }
    root.querySelector<HTMLSelectElement>('#mode-select')?.addEventListener('change',event=>{const p=new URLSearchParams(location.search);p.set('mode',(event.target as HTMLSelectElement).value);p.set('map',this.selectedMap);location.search=p.toString();});
    root.querySelector<HTMLSelectElement>('#map-select')?.addEventListener('change',event=>{const p=new URLSearchParams(location.search);p.set('map',(event.target as HTMLSelectElement).value);p.set('mode',this.match.state.mode);location.search=p.toString();});
    root.querySelector<HTMLSelectElement>('#voice-language')?.addEventListener('change',event=>{const lang=(event.target as HTMLSelectElement).value==='en-US'?'en-US':'ru-RU';this.radio.setLanguage(lang);localStorage.setItem('black_tide_voice',lang);});
    root.querySelector<HTMLInputElement>('#voice-enabled')?.addEventListener('change',event=>{const enabled=(event.target as HTMLInputElement).checked;this.radio.setEnabled(enabled);localStorage.setItem('black_tide_voice_enabled',String(enabled));});
    root.querySelector<HTMLButtonElement>('#objective')?.addEventListener('click',()=>{if(this.match.state.mode==='domination'){const point=this.match.state.activeObjective;this.match.captureObjective(point,'alpha');return;}if(this.match.state.bombPlanted)this.match.beginDefuse();else this.match.beginPlant();});
    root.querySelector<HTMLButtonElement>('#objective')?.addEventListener('pointerup',()=>this.match.cancelObjective());
    root.querySelector<HTMLButtonElement>('#objective')?.addEventListener('pointerleave',()=>this.match.cancelObjective());
    root.querySelector<HTMLSelectElement>('#graphics')?.addEventListener('change', event => {
      const value = (event.target as HTMLSelectElement).value;
      if (value === 'low' || value === 'medium' || value === 'ultra') { this.settings.graphics = value; this.applyGraphicsPreset(); saveSettings(this.settings); }
    });
    root.querySelector<HTMLInputElement>('#sensitivity')?.addEventListener('input', event => {
      this.settings.sensitivity = Number((event.target as HTMLInputElement).value); saveSettings(this.settings);
    });
    root.querySelector<HTMLInputElement>('#auto-fire')?.addEventListener('change', event => {
      this.settings.autoFire = (event.target as HTMLInputElement).checked; saveSettings(this.settings);
    });
    root.querySelector<HTMLButtonElement>('#deploy')?.addEventListener('click', () => { root.classList.add('deployed'); root.querySelector('#menu')?.classList.remove('visible'); });
    root.querySelector<HTMLButtonElement>('#scoreboard-toggle')?.addEventListener('click', () => {
      this.scoreboardOpen = !this.scoreboardOpen;
      root.querySelector('#scoreboard')?.classList.toggle('visible', this.scoreboardOpen);
      if (this.scoreboardOpen) this.updateScoreboard(root);
    });
    const onScoreKey = (event: KeyboardEvent): void => {
      if (event.code !== 'Tab') return;
      event.preventDefault(); this.scoreboardOpen = !this.scoreboardOpen;
      root.querySelector('#scoreboard')?.classList.toggle('visible', this.scoreboardOpen);
      if (this.scoreboardOpen) this.updateScoreboard(root);
    };
    document.addEventListener('keydown', onScoreKey); this.unsubscribe.push(() => document.removeEventListener('keydown', onScoreKey));
    root.querySelector<HTMLButtonElement>('#respawn')?.addEventListener('click', () => {
      if (this.player.alive) return;
      this.player.health = GAME_CONFIG.maxHealth; this.player.armor = 100; this.player.alive = true;
      this.camera.position.set(0, GAME_CONFIG.playerHeight, 8); root.querySelector('#respawn')?.classList.remove('visible'); root.classList.remove('damaged');
    });
    const modeSelect=root.querySelector<HTMLSelectElement>('#mode-select');if(modeSelect)modeSelect.value=this.match.state.mode;
    const mapSelect=root.querySelector<HTMLSelectElement>('#map-select');if(mapSelect)mapSelect.value=this.selectedMap;
    const voiceSelect=root.querySelector<HTMLSelectElement>('#voice-language');if(voiceSelect)voiceSelect.value=localStorage.getItem('black_tide_voice')??'ru-RU';
    for(const button of root.querySelectorAll<HTMLButtonElement>('[data-voice-lang]'))button.classList.toggle('active',button.dataset.voiceLang===(voiceSelect?.value??'ru-RU'));
    const voiceEnabled=root.querySelector<HTMLInputElement>('#voice-enabled');if(voiceEnabled)voiceEnabled.checked=localStorage.getItem('black_tide_voice_enabled')!=='false';
    const graphics = root.querySelector<HTMLSelectElement>('#graphics'); if (graphics) graphics.value = this.settings.graphics;
    const sensitivity = root.querySelector<HTMLInputElement>('#sensitivity'); if (sensitivity) sensitivity.value = String(this.settings.sensitivity);
    const autoFire = root.querySelector<HTMLInputElement>('#auto-fire'); if (autoFire) autoFire.checked = this.settings.autoFire;
    this.unsubscribe.push(gameEvents.on('combat:damage', event => {
      const health = root.querySelector<HTMLElement>('#health'); if (health) health.textContent = String(Math.ceil(this.player.health));
      const bottomHealth = root.querySelector<HTMLElement>('#health-bottom'); if (bottomHealth) bottomHealth.textContent = String(Math.ceil(this.player.health));
      const armor = root.querySelector<HTMLElement>('#armor-bottom'); if (armor) armor.textContent = String(Math.ceil(this.player.armor));
      if (event.targetId === 'player') root.classList.add('damaged');
    }));
    this.unsubscribe.push(gameEvents.on('weapon:reload', () => this.radio.speak('reloading')));
    this.unsubscribe.push(gameEvents.on('match:bomb',event=>{if(event.state==='planted')this.radio.speak('bomb-planted');if(event.state==='defused')this.radio.speak('bomb-defused');}));
    this.unsubscribe.push(gameEvents.on('combat:elimination', event => {
      const score = root.querySelector<HTMLElement>('#score'); if (score) score.textContent = `${this.match.state.scores.alpha} : ${this.match.state.scores.bravo}`;
      if (event.source === 'player' && event.targetId !== 'player') { this.pushKillFeed(root, event.targetId); this.kills++; this.addExperience(100); this.store.awardCredits(80); this.radio.speak('enemy-down'); if(this.match.state.mode==='gun-game'){const order:WeaponId[]=['ar17','pistol9','sr50','combat-knife'];this.weapons.select(order[Math.min(order.length-1,this.kills%order.length)]); this.refreshMenuWeapon();} }
      if (event.targetId === 'player') { this.deaths++; root.querySelector<HTMLElement>('#respawn')?.classList.add('visible'); }
    }));
    this.unsubscribe.push(gameEvents.on('match:ended', event => { this.radio.speak('round-won');
      if (event.winner === this.player.team) { this.addExperience(250); this.store.awardCredits(300); }
      const result = root.querySelector<HTMLElement>('#result');
      if (result) { result.textContent = event.winner === 'draw' ? 'НИЧЬЯ' : event.winner === 'alpha' ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ'; result.classList.add('visible'); }
    }));
  }
  private updateHud(root: HTMLElement): void {
    const ammo = root.querySelector<HTMLElement>('#ammo');
    const ammoTop = root.querySelector<HTMLElement>('#ammo-top');
    if (ammo || ammoTop) { const state = this.weapons.ammoState; const value = `${state.magazine} / ${state.reserve}`; if (ammo) ammo.textContent = value; if (ammoTop) ammoTop.textContent = value; }
    const timer = root.querySelector<HTMLElement>('#timer');
    if (timer) { const seconds = Math.ceil(this.match.state.timeRemaining); timer.textContent = `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`; }
    const secondsNow = Math.ceil(this.match.state.timeRemaining), clockText = `${Math.floor(secondsNow / 60).toString().padStart(2, '0')}:${(secondsNow % 60).toString().padStart(2, '0')}`;
    const matchClock = root.querySelector<HTMLElement>('#match-clock'); if (matchClock) matchClock.textContent = clockText;
    const blue = root.querySelector<HTMLElement>('#blue-score'), red = root.querySelector<HTMLElement>('#red-score'); if (blue) blue.textContent = String(this.match.state.scores.alpha); if (red) red.textContent = String(this.match.state.scores.bravo);
    const weaponName = root.querySelector<HTMLElement>('#weapon-name'); if (weaponName) weaponName.textContent = this.weapons.definition.label;
    const bottomHealth = root.querySelector<HTMLElement>('#health-bottom'); if (bottomHealth) bottomHealth.textContent = String(this.player.health);
    const armorBottom = root.querySelector<HTMLElement>('#armor-bottom'); if (armorBottom) armorBottom.textContent = String(Math.ceil(this.player.armor));
    const definition=GAME_MODES.find(item=>item.id===this.match.state.mode);const mode=root.querySelector<HTMLElement>('#mode-label');if(mode)mode.textContent=definition?.title.toUpperCase()??'КОМАНДНЫЙ БОЙ';
    const progress=root.querySelector<HTMLElement>('#objective-progress');if(progress){const value=this.match.state.bombPlanted?this.match.state.defuseProgress:this.match.state.plantProgress;progress.style.setProperty('--progress',`${value*100}%`);progress.classList.toggle('visible',value>0);}
    const menuMode=root.querySelector<HTMLElement>('#mode-menu-label');if(menuMode)menuMode.textContent=definition?.title.toUpperCase()??'КОМАНДНЫЙ БОЙ';
    const weapon = root.querySelector<HTMLElement>('#weapon-next'); if (weapon?.firstChild) weapon.firstChild.textContent = this.weapons.definition.label;
    root.classList.toggle('aiming', this.controls.input.aim); root.classList.toggle('damaged', this.player.health < 55); this.drawRadar(root); if (this.scoreboardOpen) this.updateScoreboard(root);
  }
  dispose(): void {
    this.disposed = true; cancelAnimationFrame(this.frame); for (const unsubscribe of this.unsubscribe) unsubscribe();
    void this.network.dispose();
    for (const actor of this.remoteActors.values()) { this.scene.remove(actor); actor.traverse(object => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); if (Array.isArray(object.material)) object.material.forEach(m => m.dispose()); else object.material.dispose(); } }); }
    this.remoteActors.clear();
    this.radio?.dispose(); this.vehicles?.dispose(); this.gps?.dispose(); this.editor?.dispose(); this.controls?.dispose(); this.weapons?.dispose(); this.grenades?.dispose(); this.bots?.dispose();
    this.player?.dispose(); this.match?.dispose(); this.audio?.dispose(); this.interactions?.dispose(); this.effects?.dispose();
    this.composer?.dispose(); this.renderer.dispose(); this.scene.remove(this.camera); void this.physicsPromise.then(physics => physics.dispose());
  }
}
