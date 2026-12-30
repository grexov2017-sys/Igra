import { gameEvents } from '../core/EventBus';
export class AudioEngine {
  private context: AudioContext | null = null;
  private readonly unsubscribe: () => void;
  private readonly active = new Set<OscillatorNode>();
  constructor() {
    this.unsubscribe = gameEvents.on('audio:play', event => this.play(event.cue, event.volume ?? 0.5));
    const unlock = (): void => { if (!this.context) this.context = new AudioContext(); if (this.context.state === 'suspended') void this.context.resume(); };
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
  }
  private play(cue: string, volume: number): void {
    if (!this.context || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator(), gain = this.context.createGain();
    const noise = this.context.createBufferSource(), buffer = this.context.createBuffer(1, Math.floor(this.context.sampleRate * 0.12), this.context.sampleRate);
    const data = buffer.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    const shot = cue.includes('rifle') || cue.includes('shot');
    oscillator.type = shot ? 'sawtooth' : 'triangle';
    oscillator.frequency.setValueAtTime(shot ? 105 : cue === 'body-fall' ? 72 : 480, now);
    oscillator.frequency.exponentialRampToValueAtTime(shot ? 38 : 180, now + 0.1);
    gain.gain.setValueAtTime(Math.max(0.001, volume * (shot ? 0.24 : 0.12)), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (shot ? 0.13 : 0.22));
    oscillator.connect(gain); noise.connect(gain); gain.connect(this.context.destination);
    oscillator.start(now); noise.start(now); oscillator.stop(now + 0.23); noise.stop(now + 0.12);
    this.active.add(oscillator); oscillator.onended = () => { this.active.delete(oscillator); oscillator.disconnect(); noise.disconnect(); gain.disconnect(); };
  }
  dispose(): void {
    this.unsubscribe();
    for (const node of this.active) { try { node.stop(); } catch { /* already stopped */ } node.disconnect(); }
    this.active.clear(); void this.context?.close(); this.context = null;
  }
}
