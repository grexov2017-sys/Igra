import type { Team } from '../core/types';
export type ExtendedGameMode = 'team-deathmatch'|'bomb'|'free-for-all'|'domination'|'gun-game'|'sniper-only'|'hardcore'|'training';
export interface ModeDefinition { id:ExtendedGameMode; title:string; scoreLimit:number; durationSeconds:number; teams:boolean; respawn:boolean; weaponFilter:'all'|'sniper-knife'|'progression'|'sandbox'; hud:'full'|'minimal'|'training'; }
export const GAME_MODES:readonly ModeDefinition[]=[
{id:'team-deathmatch',title:'Командный бой 5v5',scoreLimit:50,durationSeconds:600,teams:true,respawn:true,weaponFilter:'all',hud:'full'},
{id:'bomb',title:'Закладка бомбы',scoreLimit:5,durationSeconds:120,teams:true,respawn:false,weaponFilter:'all',hud:'full'},
{id:'free-for-all',title:'Каждый сам за себя',scoreLimit:20,durationSeconds:600,teams:false,respawn:true,weaponFilter:'all',hud:'full'},
{id:'domination',title:'Захват точек',scoreLimit:200,durationSeconds:600,teams:true,respawn:true,weaponFilter:'all',hud:'full'},
{id:'gun-game',title:'Гонка вооружений',scoreLimit:18,durationSeconds:600,teams:false,respawn:true,weaponFilter:'progression',hud:'full'},
{id:'sniper-only',title:'Снайперская дуэль',scoreLimit:20,durationSeconds:600,teams:false,respawn:true,weaponFilter:'sniper-knife',hud:'full'},
{id:'hardcore',title:'Хардкор',scoreLimit:50,durationSeconds:600,teams:true,respawn:true,weaponFilter:'all',hud:'minimal'},
{id:'training',title:'Тренировочный полигон',scoreLimit:0,durationSeconds:0,teams:false,respawn:true,weaponFilter:'sandbox',hud:'training'}
] as const;
export interface ModeRuntimeState {mode:ExtendedGameMode;scores:Record<'alpha'|'bravo',number>;personalScores:Record<string,number>;captures:Record<'A'|'B'|'C',Team|null>;weaponTier:Record<string,number>;winner:Team|'draw'|string|null;}
export function createModeState(mode:ExtendedGameMode):ModeRuntimeState{return{mode,scores:{alpha:0,bravo:0},personalScores:{},captures:{A:null,B:null,C:null},weaponTier:{},winner:null};}
export function recordElimination(s:ModeRuntimeState,killer:string,team:Team):void{if(s.winner||s.mode==='training')return;if(s.mode==='free-for-all'||s.mode==='gun-game'||s.mode==='sniper-only'){s.personalScores[killer]=(s.personalScores[killer]??0)+1;if(s.mode==='gun-game')s.weaponTier[killer]=Math.min(18,(s.weaponTier[killer]??0)+1);if(s.personalScores[killer]>=(GAME_MODES.find(m=>m.id===s.mode)?.scoreLimit??20))s.winner=killer;return;}if(team==='alpha'||team==='bravo'){s.scores[team]++;if(s.scores[team]>=(GAME_MODES.find(m=>m.id===s.mode)?.scoreLimit??50))s.winner=team;}}
export function captureObjective(s:ModeRuntimeState,p:'A'|'B'|'C',team:Team):void{if(s.mode==='domination'&&(team==='alpha'||team==='bravo'))s.captures[p]=team;}
export function tickDomination(s:ModeRuntimeState,dt:number):void{if(s.mode!=='domination'||s.winner)return;for(const owner of Object.values(s.captures)){if(owner==='alpha'||owner==='bravo')s.scores[owner]+=dt;}if(s.scores.alpha>=200)s.winner='alpha';if(s.scores.bravo>=200)s.winner='bravo';}
export function canSelectWeapon(mode:ExtendedGameMode,weapon:string):boolean{return mode!=='sniper-only'||weapon==='sr50'||weapon==='combat-knife';}
