import type * as THREE from 'three';
export type Team = 'alpha' | 'bravo' | 'free';
export type GameMode = 'team-deathmatch' | 'free-for-all' | 'bomb' | 'domination' | 'gun-game' | 'sniper-only' | 'hardcore' | 'training';
export type WeaponId = 'ar17' | 'pistol9' | 'sr50' | 'combat-knife' | 'frag' | 'flash';
export type GraphicsPreset = 'low' | 'medium' | 'ultra';
export type CombatZone = 'head' | 'torso' | 'limb';
export interface MovementInput { x: number; y: number; }
export interface Combatant {
  readonly id: string;
  readonly team: Team;
  readonly root: THREE.Group;
  readonly health: number;
  readonly alive: boolean;
  applyDamage(amount: number, zone: CombatZone, source: string): void;
}
export interface WeaponDefinition {
  readonly id: WeaponId;
  readonly label: string;
  readonly damage: number;
  readonly fireInterval: number;
  readonly magazine: number;
  readonly reserve: number;
  readonly reloadSeconds: number;
  readonly projectileSpeed: number;
  readonly gravity: number;
  readonly penetration: number;
  readonly spread: number;
  readonly automatic: boolean;
}
export interface InputFrame {
  moveX: number;
  moveY: number;
  lookX: number;
  lookY: number;
  fire: boolean;
  aim: boolean;
  sprint: boolean;
  crouch: boolean;
  jump: boolean;
  reload: boolean;
  grenade: boolean;
}
export interface CoverPoint { readonly position: THREE.Vector3; readonly normal: THREE.Vector3; readonly capacity: number; }
export interface GameSettings {
  graphics: GraphicsPreset;
  sensitivity: number;
  autoFire: boolean;
  hud: Record<string, { x: number; y: number; scale: number }>;
}
export type GameEventMap = {
  'weapon:fired': { weapon: WeaponId; position: THREE.Vector3 };
  'weapon:reload': { weapon: WeaponId; tactical: boolean };
  'combat:damage': { targetId: string; amount: number; zone: CombatZone; source: string };
  'combat:elimination': { targetId: string; source: string };
  'match:score': { team: Team; score: number };
  'match:ended': { winner: Team | 'draw' };
  'match:bomb': { state: 'planted' | 'defused' | 'exploded'; seconds: number };
  'match:round': { round: number; winner: Team | 'draw' };
  'audio:play': { cue: string; position?: THREE.Vector3; volume?: number };
  'hud:changed': { element: string; x: number; y: number };
  'world:impact': { position: THREE.Vector3; normal: THREE.Vector3; object?: THREE.Object3D };
};
