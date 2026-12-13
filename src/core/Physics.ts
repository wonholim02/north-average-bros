import RAPIER from '@dimforge/rapier3d-compat';
import { Euler, Quaternion } from 'three';
import type { ColliderBox } from '../world/geom';

export const GROUP = {
  PLAYER: 0x0001,
  WORLD: 0x0002,
  CAR: 0x0004,
  PROJ: 0x0008,
} as const;

export function pack(member: number, filter: number): number {
  return ((filter & 0xffff) << 16) | (member & 0xffff);
}

export class Physics {
  readonly world: RAPIER.World;
  readonly queue: RAPIER.EventQueue;

  private constructor() {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.queue = new RAPIER.EventQueue(true);
  }

  static async create(): Promise<Physics> {
    await RAPIER.init();
    return new Physics();
  }

  step(): void {
    this.world.step(this.queue);
  }

  /** Thick slab from y = -2 to y = 0. Stays active in every zone. */
  addPermanentGround(): void {
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(12000, 1, 12000)
        .setTranslation(0, -1, 0)
        .setFriction(1)
        .setCollisionGroups(pack(GROUP.WORLD, 0xffff)),
    );
  }

  addStatic(boxes: ColliderBox[]): RAPIER.Collider[] {
    const out: RAPIER.Collider[] = [];
    const euler = new Euler();
    const quat = new Quaternion();
    for (const c of boxes) {
      let rot: { x: number; y: number; z: number; w: number };
      if (c.qw !== undefined && c.qx !== undefined && c.qy !== undefined && c.qz !== undefined) {
        rot = { x: c.qx, y: c.qy, z: c.qz, w: c.qw };
      } else {
        euler.set(c.rx, c.ry, c.rz, 'XYZ');
        quat.setFromEuler(euler);
        rot = { x: quat.x, y: quat.y, z: quat.z, w: quat.w };
      }
      const desc = RAPIER.ColliderDesc.cuboid(c.hx, c.hy, c.hz)
        .setTranslation(c.x, c.y, c.z)
        .setRotation(rot)
        .setFriction(0.9)
        .setCollisionGroups(pack(GROUP.WORLD, 0xffff));
      out.push(this.world.createCollider(desc));
    }
    return out;
  }
}

export { RAPIER };
