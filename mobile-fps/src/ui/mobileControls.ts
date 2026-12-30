import type { InputFrame, MovementInput } from '../core/types';
type BooleanInputKey = 'fire' | 'aim' | 'sprint' | 'crouch' | 'jump' | 'reload' | 'grenade';
export class MobileControls {
  private readonly moveZone: HTMLElement;
  private readonly lookZone: HTMLElement;
  private readonly stick: HTMLElement;
  private readonly active = new Map<number, { zone: 'move' | 'look'; x: number; y: number }>();
  private movementValue: MovementInput = { x: 0, y: 0 };
  private moveOrigin = { x: 0, y: 0 };
  private readonly frame: InputFrame = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, fire: false, aim: false, sprint: false, crouch: false, jump: false, reload: false, grenade: false };
  private readonly listeners: Array<{ element: HTMLElement; type: string; handler: EventListener }> = [];
  private readonly pointerDown = (event: PointerEvent): void => this.onDown(event);
  private readonly pointerMove = (event: PointerEvent): void => this.onMove(event);
  private readonly pointerUp = (event: PointerEvent): void => this.onUp(event);
  constructor(root: HTMLElement, private readonly onLook: (dx: number, dy: number) => void) {
    this.moveZone = root.querySelector('#move-zone') as HTMLElement; this.lookZone = root.querySelector('#look-zone') as HTMLElement; this.stick = root.querySelector('#stick') as HTMLElement;
    for (const zone of [this.moveZone, this.lookZone]) { zone.addEventListener('pointerdown', this.pointerDown); zone.addEventListener('pointermove', this.pointerMove); zone.addEventListener('pointerup', this.pointerUp); zone.addEventListener('pointercancel', this.pointerUp); }
    this.bindButton(root, 'fire', 'fire'); this.bindButton(root, 'fire-left', 'fire'); this.bindButton(root, 'aim', 'aim'); this.bindButton(root, 'jump', 'jump');
    this.bindButton(root, 'reload', 'reload'); this.bindButton(root, 'grenade', 'grenade'); this.bindButton(root, 'crouch', 'crouch');
    root.querySelector('#fire')?.addEventListener('contextmenu', event => event.preventDefault());
  }
  private bindButton(root: HTMLElement, id: string, key: BooleanInputKey): void {
    const element = root.querySelector<HTMLElement>(`#${id}`);
    if (!element) return;
    const down = ((event: PointerEvent): void => { event.preventDefault(); element.setPointerCapture(event.pointerId); this.frame[key] = true; element.classList.add('selected'); }) as EventListener;
    const up = (() : void => { this.frame[key] = false; element.classList.remove('selected'); }) as EventListener;
    element.addEventListener('pointerdown', down); element.addEventListener('pointerup', up); element.addEventListener('pointercancel', up); element.addEventListener('lostpointercapture', up);
    this.listeners.push({ element, type: 'pointerdown', handler: down }, { element, type: 'pointerup', handler: up }, { element, type: 'pointercancel', handler: up }, { element, type: 'lostpointercapture', handler: up });
  }
  get movement(): MovementInput { return this.movementValue; }
  get input(): InputFrame { return { ...this.frame, moveX: this.movementValue.x, moveY: this.movementValue.y, sprint: this.movementValue.y > 0.82 }; }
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
    const x = dx * scale, y = dy * scale; this.stick.style.transform = `translate3d(${x}px, ${y}px, 0)`; this.movementValue = { x: x / 48, y: -y / 48 };
  }
  private onUp(event: PointerEvent): void {
    const pointer = this.active.get(event.pointerId); if (!pointer) return; this.active.delete(event.pointerId);
    if (pointer.zone === 'move') { this.movementValue = { x: 0, y: 0 }; this.stick.style.transform = 'translate3d(0, 0, 0)'; this.moveZone.classList.remove('active'); }
  }
  dispose(): void {
    for (const zone of [this.moveZone, this.lookZone]) { zone.removeEventListener('pointerdown', this.pointerDown); zone.removeEventListener('pointermove', this.pointerMove); zone.removeEventListener('pointerup', this.pointerUp); zone.removeEventListener('pointercancel', this.pointerUp); }
    for (const item of this.listeners) item.element.removeEventListener(item.type, item.handler);
    this.active.clear();
  }
}
