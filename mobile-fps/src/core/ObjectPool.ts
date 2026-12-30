export class ObjectPool<T> {
  private readonly free: T[] = [];
  private readonly active = new Set<T>();
  constructor(private readonly factory: () => T, initialSize: number, private readonly reset: (item: T) => void) {
    for (let i = 0; i < initialSize; i++) this.free.push(factory());
  }
  acquire(): T { const item = this.free.pop() ?? this.factory(); this.active.add(item); return item; }
  release(item: T): void { if (!this.active.delete(item)) return; this.reset(item); this.free.push(item); }
  releaseAll(): void { for (const item of [...this.active]) this.release(item); }
  get activeCount(): number { return this.active.size; }
  get activeItems(): readonly T[] { return [...this.active]; }
  dispose(disposeItem?: (item: T) => void): void {
    this.releaseAll();
    if (disposeItem) for (const item of this.free) disposeItem(item);
    this.free.length = 0;
  }
}
