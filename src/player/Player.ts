import RAPIER from '@dimforge/rapier3d-compat';
import type { Object3D } from 'three';
import { GROUP, pack, type Physics } from '../core/Physics';
import type { LoadedModel } from '../core/AssetLoader';
import type { MaterialLib } from '../core/Materials';
import { dampAngle } from '../core/math';
import { CharacterMesh } from './CharacterMesh';

export class Player {
  readonly mesh: CharacterMesh;
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  private readonly ctrl: RAPIER.KinematicCharacterController;
  private readonly physics: Physics;
  yaw = 0;
  private vy = 0;
  speed = 0;

  constructor(physics: Physics, mats: MaterialLib, model: LoadedModel | null, x: number, z: number) {
    this.physics = physics;
    this.mesh = new CharacterMesh(mats, model);
    this.body = physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, 1.3, z),
    );
    this.collider = physics.world.createCollider(
      RAPIER.ColliderDesc.capsule(0.46, 0.32)
        .setFriction(0.1)
        .setCollisionGroups(pack(GROUP.PLAYER, GROUP.WORLD | GROUP.CAR)),
      this.body,
    );
    this.ctrl = physics.world.createCharacterController(0.05);
    this.ctrl.enableSnapToGround(0.28);
    this.ctrl.enableAutostep(0.22, 0.18, true);
    this.ctrl.setMaxSlopeClimbAngle((48 * Math.PI) / 180);
    this.ctrl.setSlideEnabled(true);
    this.syncMesh();
  }

  get object(): Object3D {
    return this.mesh.root;
  }

  position(): { x: number; y: number; z: number } {
    const p = this.body.translation();
    return { x: p.x, y: p.y, z: p.z };
  }

  teleport(x: number, z: number, yaw?: number): void {
    this.body.setTranslation({ x, y: 1.4, z }, true);
    this.body.setNextKinematicTranslation({ x, y: 1.4, z });
    this.vy = 0;
    if (yaw !== undefined) this.yaw = yaw;
    this.syncMesh();
  }

  setEnabled(on: boolean): void {
    this.collider.setEnabled(on);
    this.mesh.root.visible = on;
  }

  preStep(dt: number, wishX: number, wishZ: number, sprint: boolean, jump = false): void {
    const mag = Math.hypot(wishX, wishZ);
    const target = mag > 0.08 ? (sprint || mag > 0.92 ? 14 : 9.2) : 0;
    this.speed += (target - this.speed) * (1 - Math.exp(-16 * dt));
    if (mag > 0.08) {
      const face = Math.atan2(-wishX, -wishZ);
      this.yaw = dampAngle(this.yaw, face, 12, dt);
    }
    const grounded = this.ctrl.computedGrounded() || this.body.translation().y <= 0.92;
    if (jump && grounded && this.vy <= 0.2) this.vy = 6.6;
    else if (grounded && this.vy <= 0) this.vy = 0;
    else this.vy = Math.max(-18, this.vy - 26 * dt);
    const len = mag > 0.001 ? mag : 1;
    const dx = (wishX / len) * this.speed * dt;
    const dz = (wishZ / len) * this.speed * dt;
    const probe = this.vy !== 0 ? this.vy : -2.2;
    this.ctrl.computeColliderMovement(this.collider, { x: dx, y: probe * dt, z: dz });
    const m = this.ctrl.computedMovement();
    const p = this.body.translation();
    let y = p.y + m.y;
    if (y < 0.78) {
      y = 0.78;
      this.vy = 0;
    }
    this.body.setNextKinematicTranslation({ x: p.x + m.x, y, z: p.z + m.z });
  }

  postStep(): void {
    const p = this.body.translation();
    if (p.y < 0.78) {
      this.body.setTranslation({ x: p.x, y: 0.86, z: p.z }, true);
      this.body.setNextKinematicTranslation({ x: p.x, y: 0.86, z: p.z });
      this.vy = 0;
    }
    this.syncMesh();
  }

  private syncMesh(): void {
    const p = this.body.translation();
    this.mesh.root.position.set(p.x, p.y - 0.78, p.z);
    this.mesh.root.rotation.y = this.yaw;
  }
}
