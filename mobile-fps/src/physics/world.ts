import RAPIER from '@dimforge/rapier3d-compat';
export interface PhysicsWorld { step(delta: number): void; }
export async function createPhysicsWorld(): Promise<PhysicsWorld> {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const floor = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.12, 0));
  world.createCollider(RAPIER.ColliderDesc.cuboid(80, 0.12, 80), floor);
  const actor = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 1.8, 8).lockRotations());
  world.createCollider(RAPIER.ColliderDesc.capsule(0.78, 0.32).setFriction(0.8), actor);
  return { step(delta: number): void { world.timestep = Math.min(delta, 1 / 30); world.step(); } };
}