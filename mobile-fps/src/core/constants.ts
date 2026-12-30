import type { GameSettings, WeaponDefinition, WeaponId } from './types';
export const GAME_CONFIG = Object.freeze({
  title: 'BLACK TIDE: EXTRACTION',
  maxDelta: 1 / 20,
  targetFrameRate: 60,
  playerHeight: 1.72,
  walkSpeed: 3.2,
  sprintSpeed: 5.4,
  crouchSpeed: 1.65,
  gravity: 9.81,
  maxHealth: 100,
  teamSize: 5,
  botCount: 9,
  projectileLifetime: 2.4,
  maxProjectiles: 96,
  maxEffects: 72,
  touchLookSensitivity: 0.0022
});
export const WEAPONS: Readonly<Record<WeaponId, WeaponDefinition>> = Object.freeze({
  ar17: { id: 'ar17', label: 'AR-17', damage: 29, fireInterval: 0.095, magazine: 30, reserve: 120, reloadSeconds: 2.15, projectileSpeed: 760, gravity: 9.81, penetration: 0.72, spread: 0.012, automatic: true },
  pistol9: { id: 'pistol9', label: 'PX-9', damage: 34, fireInterval: 0.22, magazine: 15, reserve: 90, reloadSeconds: 1.55, projectileSpeed: 420, gravity: 9.81, penetration: 0.25, spread: 0.018, automatic: false },
  sr50: { id: 'sr50', label: 'SR-50', damage: 92, fireInterval: 1.15, magazine: 5, reserve: 30, reloadSeconds: 2.8, projectileSpeed: 920, gravity: 9.81, penetration: 1.8, spread: 0.002, automatic: false },
  'combat-knife': { id: 'combat-knife', label: 'M9 FIELD', damage: 78, fireInterval: 0.55, magazine: 1, reserve: 0, reloadSeconds: 0.4, projectileSpeed: 0, gravity: 0, penetration: 0, spread: 0, automatic: false },
  frag: { id: 'frag', label: 'M67 FRAG', damage: 110, fireInterval: 0.8, magazine: 1, reserve: 2, reloadSeconds: 0, projectileSpeed: 18, gravity: 9.81, penetration: 0, spread: 0, automatic: false },
  flash: { id: 'flash', label: 'M84 FLASH', damage: 0, fireInterval: 0.8, magazine: 1, reserve: 2, reloadSeconds: 0, projectileSpeed: 18, gravity: 9.81, penetration: 0, spread: 0, automatic: false }
});
export const DEFAULT_SETTINGS: GameSettings = {
  graphics: 'medium', sensitivity: 1, autoFire: false,
  hud: { fire: { x: 0.88, y: 0.77, scale: 1 }, aim: { x: 0.78, y: 0.66, scale: 1 }, jump: { x: 0.9, y: 0.58, scale: 0.82 }, reload: { x: 0.72, y: 0.83, scale: 0.8 }, grenade: { x: 0.82, y: 0.88, scale: 0.8 } }
};
