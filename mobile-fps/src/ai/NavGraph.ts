import * as THREE from 'three';

interface Cell { x: number; z: number; key: string; }
interface QueueNode { cell: Cell; score: number; }

/** Compact 4-way A* grid. World collision geometry is rasterized once at startup. */
export class NavGraph {
  private readonly blocked = new Set<string>();
  private readonly minX: number;
  private readonly minZ: number;
  private readonly width: number;
  private readonly height: number;
  constructor(
    scene: THREE.Scene,
    bounds = { minX: -145, maxX: 145, minZ: -150, maxZ: 125 },
    readonly cellSize = 4
  ) {
    this.minX = bounds.minX; this.minZ = bounds.minZ;
    this.width = Math.ceil((bounds.maxX - bounds.minX) / cellSize);
    this.height = Math.ceil((bounds.maxZ - bounds.minZ) / cellSize);
    const box = new THREE.Box3();
    scene.traverse(object => {
      if (!(object instanceof THREE.Mesh) || object.userData.nonBlocking || object.userData.combatantId) return;
      object.updateWorldMatrix(true, false);
      box.setFromObject(object);
      if (box.isEmpty() || box.max.y - box.min.y < 1.15) return;
      if (box.max.x - box.min.x > 90 || box.max.z - box.min.z > 90) return;
      const min = this.toCell(new THREE.Vector3(box.min.x, 0, box.min.z));
      const max = this.toCell(new THREE.Vector3(box.max.x, 0, box.max.z));
      for (let x = Math.max(0, min.x); x <= Math.min(this.width - 1, max.x); x++) {
        for (let z = Math.max(0, min.z); z <= Math.min(this.height - 1, max.z); z++) this.blocked.add(this.key(x, z));
      }
    });
  }
  private key(x: number, z: number): string { return `${x},${z}`; }
  private toCell(point: THREE.Vector3): Cell {
    const x = Math.floor((point.x - this.minX) / this.cellSize);
    const z = Math.floor((point.z - this.minZ) / this.cellSize);
    return { x, z, key: this.key(x, z) };
  }
  private toWorld(cell: Cell): THREE.Vector3 {
    return new THREE.Vector3(this.minX + (cell.x + .5) * this.cellSize, 0, this.minZ + (cell.z + .5) * this.cellSize);
  }
  private valid(cell: Cell): boolean {
    return cell.x >= 0 && cell.z >= 0 && cell.x < this.width && cell.z < this.height && !this.blocked.has(cell.key);
  }
  findPath(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
    const start = this.toCell(from), goal = this.toCell(to);
    if (!this.valid(start) || !this.valid(goal)) return [to.clone()];
    const open: QueueNode[] = [{ cell: start, score: 0 }];
    const cameFrom = new Map<string, string>();
    const g = new Map<string, number>([[start.key, 0]]);
    const cells = new Map<string, Cell>([[start.key, start]]);
    const heuristic = (a: Cell, b: Cell): number => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
    const directions = [[1,0],[-1,0],[0,1],[0,-1]] as const;
    let found = false, iterations = 0;
    while (open.length && iterations++ < 1800) {
      open.sort((a,b) => a.score - b.score);
      const current = open.shift()!.cell;
      if (current.key === goal.key) { found = true; break; }
      for (const [dx,dz] of directions) {
        const next: Cell = { x: current.x + dx, z: current.z + dz, key: this.key(current.x + dx, current.z + dz) };
        if (!this.valid(next)) continue;
        const tentative = (g.get(current.key) ?? Infinity) + 1;
        if (tentative >= (g.get(next.key) ?? Infinity)) continue;
        cameFrom.set(next.key, current.key); g.set(next.key, tentative); cells.set(next.key, next);
        open.push({ cell: next, score: tentative + heuristic(next, goal) });
      }
    }
    if (!found) return [to.clone()];
    const path: THREE.Vector3[] = [];
    let cursor = goal.key;
    while (cursor !== start.key) {
      const cell = cells.get(cursor);
      if (cell) path.push(this.toWorld(cell));
      const parent = cameFrom.get(cursor);
      if (!parent) break;
      cursor = parent;
    }
    path.reverse();
    path.push(to.clone());
    return path;
  }
}
