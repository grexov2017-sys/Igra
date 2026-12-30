import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';

export interface FpsRoom {
  id: string;
  code: string;
  status: string;
  capacity: number;
  host_id: string | null;
  state: Record<string, unknown> | null;
}
export interface NetworkPlayerState {
  id: string;
  name: string;
  team: 'alpha' | 'bravo';
  position: [number, number, number];
  yaw: number;
  pitch: number;
  health: number;
  weapon: string;
  animation: 'idle' | 'move' | 'fire' | 'reload';
  sentAt: number;
}
interface PresencePlayer { peerId: string; name: string; team: 'alpha' | 'bravo'; joinedAt: number; }
interface NetworkConfig { url?: string; publishableKey?: string; nickname?: string; }
declare global { interface Window { __BLACK_TIDE_CONFIG__?: NetworkConfig; } }

const DEFAULT_URL = 'https://imlhbhmnmitryhonbqhl.supabase.co';
const DEFAULT_KEY = 'sb_publishable_-4FXIAd8SY_3Ru_AIQlstA_rjy_fPsz';
const now = (): number => Date.now();
const randomId = (): string => globalThis.crypto?.randomUUID?.() ?? `peer-${Math.random().toString(36).slice(2)}-${now()}`;

export class SupabaseRealtimeSession {
  private client: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  private lobby: RealtimeChannel | null = null;
  private peerId = randomId();
  private nickname: string;
  private room: FpsRoom | null = null;
  private team: 'alpha' | 'bravo' = 'alpha';
  private connected = false;
  private lastStateSent = 0;
  private readonly remote = new Map<string, { previous: NetworkPlayerState; current: NetworkPlayerState }>();
  private readonly listeners = new Set<(online: boolean, message: string) => void>();
  private readonly eventListeners = new Set<(event: string, payload: Record<string, unknown>) => void>();

  constructor() {
    const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
    const config = window.__BLACK_TIDE_CONFIG__ ?? {};
    this.nickname = (config.nickname || localStorage.getItem('black_tide_nickname') || 'ОПЕРАТИВНИК').slice(0, 20);
    const url = config.url || env.VITE_SUPABASE_URL || DEFAULT_URL;
    const key = config.publishableKey || env.VITE_SUPABASE_PUBLISHABLE_KEY || DEFAULT_KEY;
    if (url && key) this.client = createClient(url, key, { realtime: { params: { eventsPerSecond: 20 } }, auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  }
  onStatus(listener: (online: boolean, message: string) => void): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  onEvent(listener: (event: string, payload: Record<string, unknown>) => void): () => void { this.eventListeners.add(listener); return () => this.eventListeners.delete(listener); }
  private status(online: boolean, message: string): void { this.connected = online; for (const listener of this.listeners) listener(online, message); }
  get isConnected(): boolean { return this.connected; }
  get currentRoom(): FpsRoom | null { return this.room; }
  get currentTeam(): 'alpha' | 'bravo' { return this.team; }
  get playerId(): string { return this.peerId; }

  async quickMatch(): Promise<FpsRoom> {
    if (!this.client) throw new Error('Supabase is not configured');
    this.status(false, 'ПОИСК СЕРВЕРА…');
    const { data: rooms, error: listError } = await this.client.from('rooms')
      .select('id,code,status,capacity,host_id,state')
      .eq('game_type', 'black-tide-fps').eq('status', 'waiting')
      .order('created_at', { ascending: true }).limit(12);
    if (listError) throw listError;
    let selected = (rooms as FpsRoom[] | null)?.find(room => room.capacity >= 2 && room.capacity <= 10) ?? null;
    if (!selected) {
      const code = Math.random().toString(36).slice(2, 8).toUpperCase();
      const { data, error } = await this.client.from('rooms').insert({
        code, game_type: 'black-tide-fps', status: 'waiting', capacity: 10,
        host_id: this.peerId, state: { protocol: 1, mode: 'bomb', createdBy: this.nickname }
      }).select('id,code,status,capacity,host_id,state').single();
      if (error) throw error;
      selected = data as FpsRoom;
    }
    this.room = selected;
    await this.joinRoom(selected);
    return selected;
  }

  private async joinRoom(room: FpsRoom): Promise<void> {
    if (!this.client) throw new Error('Supabase is not configured');
    if (this.channel) await this.client.removeChannel(this.channel);
    this.remote.clear();
    const topic = `fps-room-${room.id}`;
    const channel = this.client.channel(topic, { config: { presence: { key: this.peerId }, broadcast: { ack: false, self: false } } });
    this.channel = channel;
    channel.on('presence', { event: 'sync' }, () => this.syncPresence());
    channel.on('broadcast', { event: 'player_state' }, ({ payload }) => this.receivePlayer(payload as NetworkPlayerState));
    channel.on('broadcast', { event: 'game_event' }, ({ payload }) => {
      const event = payload as { event?: string; data?: Record<string, unknown> };
      if (event.event) for (const listener of this.eventListeners) listener(event.event, event.data ?? {});
    });
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Realtime connection timed out')), 12000);
      channel.subscribe(async status => {
        if (status === 'SUBSCRIBED') {
          window.clearTimeout(timeout);
          const presence: PresencePlayer = { peerId: this.peerId, name: this.nickname, team: 'alpha', joinedAt: now() };
          await channel.track(presence);
          this.syncPresence();
          this.status(true, `ОНЛАЙН · КОМНАТА ${room.code}`);
          resolve();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          window.clearTimeout(timeout);
          reject(new Error(`Realtime channel: ${status}`));
        }
      });
    });
  }

  private syncPresence(): void {
    if (!this.channel) return;
    const state = this.channel.presenceState<PresencePlayer>();
    const players = Object.values(state).flat().filter(player => player.peerId !== this.peerId);
    const alpha = Object.values(state).flat().filter(player => player.team === 'alpha').length;
    const bravo = Object.values(state).flat().filter(player => player.team === 'bravo').length;
    this.team = alpha <= bravo ? 'alpha' : 'bravo';
    void this.channel.track({ peerId: this.peerId, name: this.nickname, team: this.team, joinedAt: now() } satisfies PresencePlayer);
    const active = players.length + 1;
    this.status(true, `ОНЛАЙН · ${active}/10 · ${this.room?.code ?? ''}`);
  }

  private receivePlayer(state: NetworkPlayerState): void {
    if (!state || state.id === this.peerId || !Array.isArray(state.position)) return;
    const previous = this.remote.get(state.id)?.current ?? state;
    this.remote.set(state.id, { previous, current: { ...state, sentAt: now() } });
  }
  getRemotePlayers(): NetworkPlayerState[] {
    const t = now();
    return [...this.remote.values()].map(({ previous, current }) => {
      const blend = Math.min(1, Math.max(0, (t - current.sentAt + 90) / 110));
      return { ...current, position: [
        previous.position[0] + (current.position[0] - previous.position[0]) * blend,
        previous.position[1] + (current.position[1] - previous.position[1]) * blend,
        previous.position[2] + (current.position[2] - previous.position[2]) * blend
      ] };
    });
  }
  publishState(state: Omit<NetworkPlayerState, 'id' | 'name' | 'team' | 'sentAt'>): void {
    if (!this.channel || !this.connected || now() - this.lastStateSent < 90) return;
    this.lastStateSent = now();
    const payload: NetworkPlayerState = { ...state, id: this.peerId, name: this.nickname, team: this.team, sentAt: now() };
    void this.channel.send({ type: 'broadcast', event: 'player_state', payload }).catch(() => this.status(false, 'СВЯЗЬ ПОТЕРЯНА · БОТЫ АКТИВНЫ'));
  }
  sendEvent(event: string, data: Record<string, unknown>): void {
    if (!this.channel || !this.connected) return;
    void this.channel.send({ type: 'broadcast', event: 'game_event', payload: { event, data, from: this.peerId, at: now() } }).catch(() => this.status(false, 'СВЯЗЬ ПОТЕРЯНА · БОТЫ АКТИВНЫ'));
  }
  async dispose(): Promise<void> {
    this.status(false, 'ОФЛАЙН · УМНЫЕ БОТЫ');
    if (this.client && this.channel) await this.client.removeChannel(this.channel);
    if (this.client && this.lobby) await this.client.removeChannel(this.lobby);
    this.channel = null; this.lobby = null; this.remote.clear(); this.room = null;
  }
}
