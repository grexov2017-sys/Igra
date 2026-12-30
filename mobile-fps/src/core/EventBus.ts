import type { GameEventMap } from './types';
type Listener<T> = (payload: T) => void;
export class EventBus {
  private readonly listeners = new Map<keyof GameEventMap, Set<Listener<never>>>();
  on<K extends keyof GameEventMap>(event: K, listener: Listener<GameEventMap[K]>): () => void {
    let bucket = this.listeners.get(event);
    if (!bucket) { bucket = new Set(); this.listeners.set(event, bucket); }
    bucket.add(listener as Listener<never>);
    return () => this.off(event, listener);
  }
  off<K extends keyof GameEventMap>(event: K, listener: Listener<GameEventMap[K]>): void {
    const bucket = this.listeners.get(event);
    bucket?.delete(listener as Listener<never>);
    if (bucket?.size === 0) this.listeners.delete(event);
  }
  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const bucket = this.listeners.get(event);
    if (!bucket) return;
    for (const listener of [...bucket]) (listener as Listener<GameEventMap[K]>)(payload);
  }
  clear(): void { this.listeners.clear(); }
}
export const gameEvents = new EventBus();
