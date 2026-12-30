import { gameEvents } from '../core/EventBus';
import type { GameMode, Team } from '../core/types';
export interface MatchSnapshot { mode: GameMode; scores: Record<'alpha' | 'bravo', number>; freeScores: Record<string, number>; round: number; timeRemaining: number; bombPlanted: boolean; phase: 'active' | 'planted' | 'ended'; }
export class MatchController {
  private snapshot: MatchSnapshot;
  private readonly unsubscribe: () => void;
  constructor(mode: GameMode = 'team-deathmatch', duration = 600) {
    this.snapshot = { mode, scores: { alpha: 0, bravo: 0 }, freeScores: {}, round: 1, timeRemaining: duration, bombPlanted: false, phase: 'active' };
    this.unsubscribe = gameEvents.on('combat:elimination', event => this.onElimination(event.targetId, event.source));
  }
  private onElimination(targetId: string, source: string): void {
    if (this.snapshot.phase === 'ended') return;
    if (this.snapshot.mode === 'free-for-all') {
      this.snapshot.freeScores[source] = (this.snapshot.freeScores[source] ?? 0) + 1;
      gameEvents.emit('match:score', { team: 'free', score: this.snapshot.freeScores[source] });
      if (this.snapshot.freeScores[source] >= 20) this.end(source === 'player' ? 'alpha' : 'bravo');
      return;
    }
    const team: Team = source === 'player' || source.startsWith('bot-alpha') ? 'alpha' : 'bravo';
    this.snapshot.scores[team]++;
    gameEvents.emit('match:score', { team, score: this.snapshot.scores[team] });
    if (this.snapshot.mode === 'team-deathmatch' && this.snapshot.scores[team] >= 50) this.end(team);
    if (this.snapshot.mode === 'bomb' && targetId.startsWith('bot-bravo') && this.snapshot.scores.alpha >= 5) this.end('alpha');
  }
  plantBomb(): boolean {
    if (this.snapshot.mode !== 'bomb' || this.snapshot.phase !== 'active') return false;
    this.snapshot.bombPlanted = true; this.snapshot.phase = 'planted'; this.snapshot.timeRemaining = 40; return true;
  }
  defuseBomb(): boolean {
    if (this.snapshot.mode !== 'bomb' || this.snapshot.phase !== 'planted') return false;
    this.snapshot.bombPlanted = false; this.end('alpha'); return true;
  }
  update(delta: number): void {
    if (this.snapshot.phase === 'ended') return;
    this.snapshot.timeRemaining = Math.max(0, this.snapshot.timeRemaining - delta);
    if (this.snapshot.timeRemaining === 0) {
      if (this.snapshot.mode === 'bomb' && this.snapshot.bombPlanted) this.end('bravo');
      else { const a = this.snapshot.scores.alpha, b = this.snapshot.scores.bravo; this.end(a === b ? 'draw' : a > b ? 'alpha' : 'bravo'); }
    }
  }
  private end(winner: Team | 'draw'): void { if (this.snapshot.phase === 'ended') return; this.snapshot.phase = 'ended'; gameEvents.emit('match:ended', { winner }); }
  get state(): Readonly<MatchSnapshot> { return { ...this.snapshot, scores: { ...this.snapshot.scores }, freeScores: { ...this.snapshot.freeScores } }; }
  dispose(): void { this.unsubscribe(); }
}
