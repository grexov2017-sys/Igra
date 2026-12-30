import { DEFAULT_SETTINGS } from '../core/constants';
import type { GameSettings } from '../core/types';
const STORAGE_KEY = 'black_tide_settings_v1';
export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return { ...structuredClone(DEFAULT_SETTINGS), ...parsed, hud: { ...structuredClone(DEFAULT_SETTINGS.hud), ...parsed.hud } };
  } catch { return structuredClone(DEFAULT_SETTINGS); }
}
export function saveSettings(settings: GameSettings): void { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); }
export class HudLayoutEditor {
  private selected: HTMLElement | null = null;
  private pointerId: number | null = null;
  private readonly down = (event: PointerEvent): void => this.onDown(event);
  private readonly move = (event: PointerEvent): void => this.onMove(event);
  private readonly up = (): void => this.onUp();
  constructor(private readonly root: HTMLElement, private readonly settings: GameSettings) {
    for (const element of root.querySelectorAll<HTMLElement>('[data-hud]')) {
      const saved = settings.hud[element.dataset.hud ?? ''];
      if (saved) { element.style.left = `${saved.x * 100}%`; element.style.top = `${saved.y * 100}%`; element.style.right = 'auto'; element.style.bottom = 'auto'; element.style.transform = 'translate(-50%, -50%)'; }
    }
    root.addEventListener('pointerdown', this.down); root.addEventListener('pointermove', this.move); root.addEventListener('pointerup', this.up); root.addEventListener('pointercancel', this.up);
  }
  setEditing(enabled: boolean): void { this.root.classList.toggle('hud-editing', enabled); }
  private onDown(event: PointerEvent): void {
    if (!this.root.classList.contains('hud-editing')) return;
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-hud]');
    if (!target) return;
    this.selected = target; this.pointerId = event.pointerId; target.setPointerCapture(event.pointerId); event.preventDefault();
  }
  private onMove(event: PointerEvent): void {
    if (!this.selected || this.pointerId !== event.pointerId) return;
    const bounds = this.root.getBoundingClientRect();
    const x = Math.max(0.03, Math.min(0.97, (event.clientX - bounds.left) / bounds.width));
    const y = Math.max(0.03, Math.min(0.97, (event.clientY - bounds.top) / bounds.height));
    this.selected.style.left = `${x * 100}%`; this.selected.style.top = `${y * 100}%`; this.selected.style.right = 'auto'; this.selected.style.bottom = 'auto'; this.selected.style.transform = 'translate(-50%, -50%)';
    const key = this.selected.dataset.hud;
    if (key) this.settings.hud[key] = { ...(this.settings.hud[key] ?? { scale: 1 }), x, y };
  }
  private onUp(): void { if (this.selected) saveSettings(this.settings); this.selected = null; this.pointerId = null; }
  dispose(): void { this.root.removeEventListener('pointerdown', this.down); this.root.removeEventListener('pointermove', this.move); this.root.removeEventListener('pointerup', this.up); this.root.removeEventListener('pointercancel', this.up); }
}
