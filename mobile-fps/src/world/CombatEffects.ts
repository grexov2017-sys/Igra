import * as THREE from 'three';
import { ObjectPool } from '../core/ObjectPool';
import { gameEvents } from '../core/EventBus';

interface DecalItem { mesh: THREE.Mesh; life: number; }
interface ShardItem { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; }
interface ParticleItem { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; }
export class CombatEffects {
  private readonly decals: ObjectPool<DecalItem>;
  private readonly shards: ObjectPool<ShardItem>;
  private readonly sparks:ObjectPool<ParticleItem>;private readonly smoke:ObjectPool<ParticleItem>;private readonly fireUnsubscribe:()=>void;
  private readonly unsubscribe: () => void;
  constructor(private readonly scene: THREE.Scene) {
    this.decals = new ObjectPool<DecalItem>(() => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), new THREE.MeshBasicMaterial({ color: 0x171719, transparent: true, opacity: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      mesh.visible = false; scene.add(mesh); return { mesh, life: 0 };
    }, 96, item => { item.mesh.visible = false; item.mesh.position.set(0, -100, 0); });
    this.shards = new ObjectPool<ShardItem>(() => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.12), new THREE.MeshPhysicalMaterial({ color: 0x8db4b6, metalness: 0.25, roughness: 0.12, transmission: 0.12 }));
      mesh.visible = false; scene.add(mesh); return { mesh, velocity: new THREE.Vector3(), life: 0 };
    }, 64, item => { item.mesh.visible = false; item.mesh.position.set(0, -100, 0); });
    this.sparks=new ObjectPool<ParticleItem>(()=>{const mesh=new THREE.Mesh(new THREE.SphereGeometry(.025,5,4),new THREE.MeshBasicMaterial({color:0xffc36b}));mesh.visible=false;scene.add(mesh);return {mesh,velocity:new THREE.Vector3(),life:0};},72,item=>{item.mesh.visible=false;item.mesh.position.set(0,-100,0);});this.smoke=new ObjectPool<ParticleItem>(()=>{const mesh=new THREE.Mesh(new THREE.SphereGeometry(.045,6,5),new THREE.MeshBasicMaterial({color:0x9ca5a3,transparent:true,opacity:.22,depthWrite:false}));mesh.visible=false;scene.add(mesh);return {mesh,velocity:new THREE.Vector3(),life:0};},36,item=>{item.mesh.visible=false;item.mesh.position.set(0,-100,0);});this.unsubscribe=gameEvents.on('world:impact',event=>this.impact(event.position,event.normal,event.object));this.fireUnsubscribe=gameEvents.on('weapon:fired',event=>{for(let i=0;i<2;i++){const p=this.smoke.acquire();p.mesh.visible=true;p.life=.35+Math.random()*.25;p.mesh.position.copy(event.position);p.velocity.set((Math.random()-.5)*.4,.35+Math.random()*.35,(Math.random()-.5)*.4);}});
  }
  impact(position: THREE.Vector3, normal: THREE.Vector3, object?: THREE.Object3D): void {
    if(object&&object.userData.penetrationResistance!==undefined){for(let i=0;i<7;i++){const p=this.sparks.acquire();p.mesh.visible=true;p.life=.18+Math.random()*.22;p.mesh.position.copy(position);p.velocity.copy(normal).multiplyScalar(1+Math.random()*2).add(new THREE.Vector3((Math.random()-.5)*3,Math.random()*2,(Math.random()-.5)*3));}}
    if (object?.userData.breakableGlass === true) { this.shatter(position, normal); object.visible = false; object.userData.broken = true; return; }
    const item = this.decals.acquire(); item.mesh.visible = true; item.life = 24;
    item.mesh.position.copy(position).addScaledVector(normal, 0.012);
    item.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().normalize());
    const scale = 0.65 + Math.random() * 0.8; item.mesh.scale.setScalar(scale);
    item.mesh.rotation.z = Math.random() * Math.PI;
  }
  private shatter(position: THREE.Vector3, normal: THREE.Vector3): void {
    const tangent = new THREE.Vector3().crossVectors(normal, Math.abs(normal.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    const bitangent = new THREE.Vector3().crossVectors(normal, tangent).normalize();
    for (let i = 0; i < 20; i++) {
      const shard = this.shards.acquire(); shard.mesh.visible = true; shard.life = 1.5 + Math.random() * 1.4;
      shard.mesh.position.copy(position).addScaledVector(tangent, (Math.random() - 0.5) * 1.4).addScaledVector(bitangent, (Math.random() - 0.5) * 1.2);
      shard.velocity.copy(normal).multiplyScalar(1.2 + Math.random() * 3).addScaledVector(tangent, (Math.random() - 0.5) * 3).addScaledVector(bitangent, (Math.random() - 0.5) * 3);
      shard.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    }
    gameEvents.emit('audio:play', { cue: 'glass-break', position: position.clone(), volume: 0.8 });
  }
  update(delta: number): void {
    for (const item of this.decals.activeItems) { item.life -= delta; if (item.life <= 0) this.decals.release(item); }
    for(const pool of [this.sparks,this.smoke])for(const p of pool.activeItems){p.life-=delta;p.mesh.position.addScaledVector(p.velocity,delta);p.velocity.y+=.35*delta;p.mesh.scale.multiplyScalar(1+delta*1.6);if(p.mesh.material instanceof THREE.MeshBasicMaterial)p.mesh.material.opacity=Math.max(0,p.life/.6)*.25;if(p.life<=0)pool.release(p);}
    for (const shard of this.shards.activeItems) {
      shard.life -= delta; shard.velocity.y -= 9.81 * delta; shard.mesh.position.addScaledVector(shard.velocity, delta);
      shard.mesh.rotation.x += delta * 4; shard.mesh.rotation.y += delta * 2;
      if (shard.mesh.position.y < 0.04) { shard.mesh.position.y = 0.04; shard.velocity.y *= -0.22; shard.velocity.multiplyScalar(0.72); }
      if (shard.life <= 0) this.shards.release(shard);
    }
  }
  dispose(): void {
    this.unsubscribe();this.fireUnsubscribe();
    this.decals.dispose(item => { item.mesh.geometry.dispose(); (item.mesh.material as THREE.Material).dispose(); this.scene.remove(item.mesh); });
    this.shards.dispose(item => { item.mesh.geometry.dispose(); (item.mesh.material as THREE.Material).dispose(); this.scene.remove(item.mesh); });this.sparks.dispose(item=>{item.mesh.geometry.dispose();(item.mesh.material as THREE.Material).dispose();this.scene.remove(item.mesh);});this.smoke.dispose(item=>{item.mesh.geometry.dispose();(item.mesh.material as THREE.Material).dispose();this.scene.remove(item.mesh);});
  }
}
