export interface AuthProfile {
  playerId: string;
  nickname: string;
  avatar: string;
  level: number;
  xp: number;
  provider: 'guest' | 'email';
}
export interface IAuthProvider {
  signInGuest(nickname?: string): Promise<AuthProfile>;
  signInWithEmail(email: string, password: string): Promise<AuthProfile>;
  signOut(): Promise<void>;
  getProfile(): Promise<AuthProfile | null>;
  syncProgress(progress: Record<string, unknown>): Promise<void>;
}
const PROFILE_KEY = 'black_tide_profile';
const PROGRESS_KEY = 'black_tide_progress';
export class LocalGuestAuthProvider implements IAuthProvider {
  async signInGuest(nickname?: string): Promise<AuthProfile> {
    const current = await this.getProfile();
    const profile: AuthProfile = {
      playerId: current?.playerId ?? `BT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      nickname: (nickname ?? current?.nickname ?? 'Боец').trim().slice(0, 20) || 'Боец',
      avatar: current?.avatar ?? 'BT',
      level: Math.max(1, current?.level ?? 1),
      xp: Math.max(0, current?.xp ?? Number(localStorage.getItem('black_tide_xp') ?? 0)),
      provider: 'guest'
    };
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    return profile;
  }
  async signInWithEmail(_email: string, _password: string): Promise<AuthProfile> {
    throw new Error('Подключение аккаунта появится после подключения защищённого сервера авторизации.');
  }
  async signOut(): Promise<void> { localStorage.removeItem(PROFILE_KEY); }
  async getProfile(): Promise<AuthProfile | null> {
    try {
      const value = localStorage.getItem(PROFILE_KEY);
      if (!value) return null;
      const profile = JSON.parse(value) as AuthProfile;
      if (!profile.playerId || !profile.nickname) return null;
      return profile;
    } catch { return null; }
  }
  async syncProgress(progress: Record<string, unknown>): Promise<void> {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ ...progress, syncedAt: Date.now(), provider: 'local-guest' }));
  }
}
