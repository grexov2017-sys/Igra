import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

export interface CharacterHandle {
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  controller: RAPIER.KinematicCharacterController;
}
export interface PhysicsWorld {
  step(delta: number): void;
  registerScene(scene: THREE.Scene): void;
  createCharacter(eyePosition: THREE.Vector3): CharacterHandle;
  moveCharacter(actor: CharacterHandle, displacement: THREE.Vector3): THREE.Vector3;
  isGrounded(actor: CharacterHandle): boolean;
  removeCharacter(actor: CharacterHandle): void;
  dispose(): void;
}
export async function createPhysicsWorld(): Promise<PhysicsWorld> {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / 60;
  const registered = new WeakSet<THREE.Object3D>();
  const registerMesh = (mesh: THREE.Mesh): void => {
    if (registered.has(mesh) || mesh.userData.nonBlocking || mesh.visible === false) return;
    mesh.updateWorldMatrix(true, false);
    const bounds = new THREE.Box3().setFromObject(mesh);
    if (bounds.isEmpty()) return;
    const size = new THREE.Vector3(); bounds.getSize(size);
    if (size.x < 0.12 || size.y < 0.12 || size.z < 0.12 || size.length() > 520) return;
    const center = new THREE.Vector3(); bounds.getCenter(center);
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(center.x, center.y, center.z));
    world.createCollider(RAPIER.ColliderDesc.cuboid(Math.max(0.06, size.x / 2), Math.max(0.06, size.y / 2), Math.max(0.06, size.z / 2)).setFriction(0.82), body);
    registered.add(mesh);
  };
  const makeCharacter = (eyePosition: THREE.Vector3): CharacterHandle => {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(eyePosition.x, eyePosition.y - 0.88, eyePosition.z));
    const collider = world.createCollider(RAPIER.ColliderDesc.capsule(0.48, 0.32).setFriction(0.9).setRestitution(0), body);
    const controller = world.createCharacterController(0.025);
    controller.setSlideEnabled(true);
    controller.enableAutostep(0.48, 0.22, true);
    controller.enableSnapToGround(0.28);
    controller.setApplyImpulsesToDynamicBodies(true);
    return { body, collider, controller };
  };
  return {
    step(delta: number): void { world.timestep = Math.min(Math.max(delta, 1 / 240), 1 / 30); world.step(); },
    registerScene(scene: THREE.Scene): void { scene.traverse(object => { if (object instanceof THREE.Mesh) registerMesh(object); }); },
    createCharacter: makeCharacter,
    moveCharacter(actor: CharacterHandle, displacement: THREE.Vector3): THREE.Vector3 {
      actor.controller.computeColliderMovement(actor.collider, { x: displacement.x, y: displacement.y, z: displacement.z });
      const movement = actor.controller.computedMovement();
      const current = actor.body.translation();
      const next = { x: current.x + movement.x, y: current.y + movement.y, z: current.z + movement.z };
      actor.body.setNextKinematicTranslation(next);
      return new THREE.Vector3(next.x, next.y + 0.88, next.z);
    },
    isGrounded(actor: CharacterHandle): boolean { return actor.controller.computedGrounded(); },
    removeCharacter(actor: CharacterHandle): void { world.removeCharacterController(actor.controller); world.removeRigidBody(actor.body); },
    dispose(): void { world.free(); }
  };
}
