/// <reference types="vite/client" />
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface AuthProfile {
  playerId: string; nickname: string; avatar: string; level: number; xp: number; provider: 'guest'|'email';
}
export interface IAuthProvider {
  signInGuest(nickname?:string):Promise<AuthProfile>;
  signInWithEmail(email:string,password:string):Promise<AuthProfile>;
  signOut():Promise<void>;
  getProfile():Promise<AuthProfile|null>;
  syncProgress(progress:Record<string,unknown>):Promise<void>;
  loadProgress():Promise<{profile?:AuthProfile;progress:Record<string,unknown>}|null>;
}
const PROFILE_KEY='black_tide_profile',PROGRESS_KEY='black_tide_progress';
const supabaseUrl=import.meta.env.VITE_SUPABASE_URL as string|undefined;
const supabaseKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string|undefined;
const cloudClient:SupabaseClient|null=supabaseUrl&&supabaseKey?createClient(supabaseUrl,supabaseKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}):null;
export class LocalGuestAuthProvider implements IAuthProvider {
  async signInGuest(nickname?:string):Promise<AuthProfile>{
    if(cloudClient){try{const {data:{session}}=await cloudClient.auth.getSession();if(!session){const {error}=await cloudClient.auth.signInAnonymously();if(error)throw error;}}catch(error){console.warn('[Black Tide] cloud guest auth unavailable; local profile remains active',error);}}
    const current=await this.getProfile();
    const profile:AuthProfile={playerId:current?.playerId??`BT-${Math.random().toString(36).slice(2,8).toUpperCase()}`,nickname:(nickname??current?.nickname??'Боец').trim().slice(0,20)||'Боец',avatar:current?.avatar??'BT',level:Math.max(1,current?.level??1),xp:Math.max(0,current?.xp??Number(localStorage.getItem('black_tide_xp')??0)),provider:'guest'};
    localStorage.setItem(PROFILE_KEY,JSON.stringify(profile));return profile;
  }
  async signInWithEmail(email:string,password:string):Promise<AuthProfile>{
    if(!cloudClient)throw new Error('Облачная авторизация не настроена: добавьте VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY.');
    const {error}=await cloudClient.auth.updateUser({email,password});if(error)throw error;
    const profile=await this.getProfile();if(!profile)throw new Error('Профиль бойца не найден.');const updated={...profile,provider:'email' as const};localStorage.setItem(PROFILE_KEY,JSON.stringify(updated));return updated;
  }
  async signOut():Promise<void>{if(cloudClient)await cloudClient.auth.signOut();localStorage.removeItem(PROFILE_KEY);}
  async getProfile():Promise<AuthProfile|null>{try{const value=localStorage.getItem(PROFILE_KEY);if(!value)return null;const profile=JSON.parse(value) as AuthProfile;return profile.playerId&&profile.nickname?profile:null;}catch{return null;}}
  async loadProgress():Promise<{profile?:AuthProfile;progress:Record<string,unknown>}|null>{
    if(!cloudClient)return null;
    try{const {data:{user},error:userError}=await cloudClient.auth.getUser();if(userError||!user)return null;
      const {data,error}=await cloudClient.from('black_tide_progress').select('profile,progress').eq('user_id',user.id).maybeSingle();if(error)throw error;if(!data)return null;
      const profile=data.profile&&typeof data.profile==='object'?data.profile as AuthProfile:undefined;
      const progress=data.progress&&typeof data.progress==='object'?data.progress as Record<string,unknown>:{};
      if(profile)localStorage.setItem(PROFILE_KEY,JSON.stringify(profile));
      return {profile,progress};
    }catch(error){console.warn('[Black Tide] cloud progress restore failed; local save remains active',error);return null;}
  }
  async syncProgress(progress:Record<string,unknown>):Promise<void>{
    const profile=await this.getProfile();const snapshot={...progress,syncedAt:Date.now(),provider:cloudClient?'supabase+local-guest':'local-guest'};
    localStorage.setItem(PROGRESS_KEY,JSON.stringify(snapshot));
    if(!cloudClient)return;
    try{const {data:{user},error:userError}=await cloudClient.auth.getUser();if(userError||!user)return;
      const {error}=await cloudClient.from('black_tide_progress').upsert({user_id:user.id,profile:profile??{},progress:snapshot,updated_at:new Date().toISOString()},{onConflict:'user_id'});
      if(error)throw error;
    }catch(error){console.warn('[Black Tide] cloud progress sync failed; local save is safe',error);}
  }
}
