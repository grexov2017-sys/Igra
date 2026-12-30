export interface MovementInput { x: number; y: number; }
export class MobileControls {
  private readonly moveZone: HTMLElement;
  private readonly lookZone: HTMLElement;
  private readonly stick: HTMLElement;
  private readonly active = new Map<number, { zone: 'move' | 'look'; x: number; y: number }>();
  private movementValue: MovementInput = { x: 0, y: 0 };
  private moveOrigin = { x: 0, y: 0 };
  private readonly pointerDown = (event: PointerEvent): void => this.onDown(event);
  private readonly pointerMove = (event: PointerEvent): void => this.onMove(event);
  private readonly pointerUp = (event: PointerEvent): void => this.onUp(event);
  constructor(root: HTMLElement, private readonly onLook: (dx: number, dy: number) => void) {
    this.moveZone = root.querySelector('#move-zone') as HTMLElement; this.lookZone = root.querySelector('#look-zone') as HTMLElement; this.stick = root.querySelector('#stick') as HTMLElement;
    for (const zone of [this.moveZone, this.lookZone]) { zone.addEventListener('pointerdown', this.pointerDown); zone.addEventListener('pointermove', this.pointerMove); zone.addEventListener('pointerup', this.pointerUp); zone.addEventListener('pointercancel', this.pointerUp); }
    document.getElementById('aim')?.addEventListener('pointerdown', () => document.getElementById('hud')?.classList.toggle('aiming'));
  }
  get movement(): MovementInput { return this.movementValue; }
  private onDown(event: PointerEvent): void {
    const zone = event.currentTarget === this.moveZone ? 'move' : 'look';
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.active.set(event.pointerId, { zone, x: event.clientX, y: event.clientY });
    if (zone === 'move') { this.moveOrigin = { x: event.clientX, y: event.clientY }; this.moveZone.classList.add('active'); }
  }
  private onMove(event: PointerEvent): void {
    const pointer = this.active.get(event.pointerId); if (!pointer) return;
    if (pointer.zone === 'look') { this.onLook(event.clientX - pointer.x, event.clientY - pointer.y); pointer.x = event.clientX; pointer.y = event.clientY; return; }
    const dx = event.clientX - this.moveOrigin.x, dy = event.clientY - this.moveOrigin.y, distance = Math.max(1, Math.hypot(dx, dy)), scale = Math.min(1, 48 / distance);
    const x = dx * scale, y = dy * scale;
    this.stick.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    this.movementValue = { x: x / 48, y: -y / 48 };
  }
  private onUp(event: PointerEvent): void {
    const pointer = this.active.get(event.pointerId); if (!pointer) return; this.active.delete(event.pointerId);
    if (pointer.zone === 'move') { this.movementValue = { x: 0, y: 0 }; this.stick.style.transform = 'translate3d(0, 0, 0)'; this.moveZone.classList.remove('active'); }
  }
  dispose(): void {
    for (const zone of [this.moveZone, this.lookZone]) { zone.removeEventListener('pointerdown', this.pointerDown); zone.removeEventListener('pointermove', this.pointerMove); zone.removeEventListener('pointerup', this.pointerUp); zone.removeEventListener('pointercancel', this.pointerUp); }
    this.active.clear();
  }
}