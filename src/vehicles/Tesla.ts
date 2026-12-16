import RAPIER from '@dimforge/rapier3d-compat';
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
} from 'three';
import { GROUP, pack, type Physics } from '../core/Physics';
import type { ZoneId, TeslaSpawn } from '../world/types';

type Wheel = { steer: Group; spin: Group; front: boolean };

export class Tesla {
  readonly zone: ZoneId;
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  readonly root = new Group();
  private readonly wheels: Wheel[] = [];
  private readonly ctrl: RAPIER.KinematicCharacterController;
  yaw: number;
  speed = 0;
  private steerAngle = 0;
  private visualPitch = 0;
  private visualRoll = 0;
  private travel = 0;
  private readonly drop: number;
  private readonly wheelBase: number;
  readonly style: 'sedan' | 'cyber' | 'bus';

  constructor(physics: Physics, zone: ZoneId, spawn: TeslaSpawn, custom: Object3D | null) {
    this.zone = zone;
    this.style = spawn.style;
    this.yaw = spawn.yaw;
    const bus = spawn.style === 'bus';
    const y = spawn.y ?? (bus ? 1.45 : 0.85);
    this.drop = bus ? 1.45 : 0.85;
    this.wheelBase = bus ? 6.4 : 2.85;
    this.body = physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x, y, spawn.z).setRotation(yawQuat(spawn.yaw)),
    );
    const hx = bus ? 1.28 : 0.95;
    const hy = bus ? 1.25 : 0.55;
    const hz = bus ? 5.3 : 2.25;
    this.collider = physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(hx, hy, hz)
        .setFriction(0.8)
        .setCollisionGroups(pack(GROUP.CAR, GROUP.WORLD | GROUP.PLAYER | GROUP.PROJ | GROUP.CAR)),
      this.body,
    );
    this.ctrl = physics.world.createCharacterController(0.04);
    this.ctrl.enableSnapToGround(0.55);
    this.ctrl.enableAutostep(0.4, 0.3, true);
    this.ctrl.setMaxSlopeClimbAngle((42 * Math.PI) / 180);
    this.ctrl.setSlideEnabled(true);
    const stock = spawn.style === 'bus' ? buildStinger() : spawn.style === 'cyber' ? buildCyber(spawn.color) : buildSedan(spawn.color);
    this.root.add(custom ?? stock);
    this.collectWheels(this.root);
    this.sync();
  }

  private collectWheels(root: Object3D): void {
    const names: [string, boolean][] = [
      ['WheelFL', true],
      ['WheelFR', true],
      ['WheelRL', false],
      ['WheelRR', false],
    ];
    for (const [name, front] of names) {
      const steer = root.getObjectByName(name);
      const spin = steer?.children[0];
      if (steer && spin) this.wheels.push({ steer: steer as Group, spin: spin as Group, front });
    }
  }

  position(): { x: number; z: number } {
    const p = this.body.translation();
    return { x: p.x, z: p.z };
  }

  place(x: number, z: number): void {
    const y = this.body.translation().y;
    this.body.setTranslation({ x, y, z }, true);
    this.speed = 0;
  }

  preStep(dt: number, throttle: number, steer: number, brake: boolean): void {
    const maxSteer = 0.52 / (1 + Math.abs(this.speed) * 0.012);
    this.steerAngle += (steer * maxSteer - this.steerAngle) * (1 - Math.exp(-8 * dt));
    const accel = throttle >= 0 ? 34 : 22;
    this.speed += throttle * accel * dt;
    if (brake) this.speed += -Math.sign(this.speed || 1) * 48 * dt;
    this.speed *= Math.exp(-0.22 * dt);
    this.speed = Math.max(-16, Math.min(64, this.speed));
    const sign = this.speed < -0.4 ? -1 : 1;
    this.yaw += (this.speed / this.wheelBase) * Math.tan(this.steerAngle * sign) * dt;
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    this.ctrl.computeColliderMovement(this.collider, { x: fx * this.speed * dt, y: -3 * dt, z: fz * this.speed * dt });
    const m = this.ctrl.computedMovement();
    const p = this.body.translation();
    const moved = Math.hypot(m.x, m.z);
    const wanted = Math.abs(this.speed) * dt;
    if (wanted > 0.05 && moved < wanted * 0.35) this.speed *= 0.4;
    this.body.setNextKinematicTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z });
    this.body.setNextKinematicRotation(yawQuat(this.yaw));
    this.travel += moved;
    this.visualPitch += (-throttle * 0.035 - this.visualPitch) * (1 - Math.exp(-4 * dt));
    this.visualRoll += (this.steerAngle * 0.08 - this.visualRoll) * (1 - Math.exp(-4 * dt));
  }

  coast(): void {
    this.body.setNextKinematicTranslation(this.body.translation());
    this.body.setNextKinematicRotation(yawQuat(this.yaw));
  }

  sync(): void {
    const p = this.body.translation();
    this.root.position.set(p.x, p.y - this.drop, p.z);
    this.root.rotation.set(this.visualPitch, this.yaw, this.visualRoll);
    const spin = this.travel / 0.34;
    for (const w of this.wheels) {
      w.spin.rotation.x = spin;
      if (w.front) w.steer.rotation.y = this.steerAngle;
    }
  }
}

function yawQuat(yaw: number): { x: number; y: number; z: number; w: number } {
  return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
}

function wheel(x: number, z: number, front: boolean, radius: number): Group {
  const steer = new Group();
  steer.name = front ? (x < 0 ? 'WheelFL' : 'WheelFR') : x < 0 ? 'WheelRL' : 'WheelRR';
  steer.position.set(x, radius, z);
  const spin = new Group();
  const tire = new Mesh(
    new CylinderGeometry(radius, radius, 0.26, 14).rotateZ(Math.PI / 2),
    new MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 }),
  );
  const rim = new Mesh(
    new CylinderGeometry(radius * 0.62, radius * 0.62, 0.28, 10).rotateZ(Math.PI / 2),
    new MeshStandardMaterial({ color: 0xd9dde3, metalness: 0.85, roughness: 0.25 }),
  );
  spin.add(tire, rim);
  steer.add(spin);
  return steer;
}

function buildSedan(color: number): Group {
  const g = new Group();
  const paint = new MeshPhysicalMaterial({
    color,
    metalness: 0.62,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.1,
  });
  const glass = new MeshStandardMaterial({ color: 0x152028, metalness: 0.9, roughness: 0.06, envMapIntensity: 1.3 });
  const lamp = new MeshStandardMaterial({ color: 0xfff6df, emissive: 0xfff2cc, emissiveIntensity: 1.1 });
  const tail = new MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff1a1a, emissiveIntensity: 0.8 });
  const add = (w: number, h: number, d: number, mat: MeshStandardMaterial | MeshPhysicalMaterial, x: number, y: number, z: number, rx = 0) => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  };
  add(1.86, 0.46, 4.5, paint, 0, 0.58, 0);
  add(1.78, 0.12, 1.5, paint, 0, 0.78, -1.35, -0.08);
  add(1.62, 0.46, 1.7, glass, 0, 1.02, -0.05);
  add(1.5, 0.16, 0.7, glass, 0, 0.95, -1.05, -0.35);
  add(1.45, 0.14, 0.55, glass, 0, 0.98, 0.85, 0.28);
  add(0.38, 0.1, 0.12, lamp, -0.58, 0.58, -2.22);
  add(0.38, 0.1, 0.12, lamp, 0.58, 0.58, -2.22);
  add(1.5, 0.08, 0.08, tail, 0, 0.68, 2.22);
  g.add(wheel(-0.84, -1.42, true, 0.34), wheel(0.84, -1.42, true, 0.34), wheel(-0.84, 1.42, false, 0.34), wheel(0.84, 1.42, false, 0.34));
  return g;
}

function buildStinger(): Group {
  const g = new Group();
  const gold = new MeshPhysicalMaterial({ color: 0xf0d24a, metalness: 0.55, roughness: 0.32, clearcoat: 0.6 });
  const navy = new MeshStandardMaterial({ color: 0x003057, roughness: 0.45, metalness: 0.25 });
  const glass = new MeshStandardMaterial({ color: 0xc5d8e4, metalness: 0.6, roughness: 0.08, transparent: true, opacity: 0.72 });
  const lamp = new MeshStandardMaterial({ color: 0xfff6df, emissive: 0xfff2cc, emissiveIntensity: 0.9 });
  const add = (w: number, h: number, d: number, mat: MeshStandardMaterial | MeshPhysicalMaterial, x: number, y: number, z: number) => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  };
  add(2.45, 1.15, 10.4, gold, 0, 1.35, 0);
  add(2.5, 0.35, 10.5, navy, 0, 1.85, 0);
  add(2.35, 0.7, 7.2, glass, 0, 2.35, -0.2);
  add(2.2, 0.9, 1.5, navy, 0, 1.7, -4.3);
  add(2.2, 0.9, 1.4, navy, 0, 1.7, 4.2);
  add(1.6, 0.16, 0.12, lamp, 0, 1.15, -5.2);
  add(1.5, 0.1, 0.1, lamp, 0, 1.2, 5.2);
  add(2.15, 0.28, 1.6, gold, 0, 2.85, 0);
  g.add(
    wheel(-1.15, -3.4, true, 0.48),
    wheel(1.15, -3.4, true, 0.48),
    wheel(-1.15, 3.3, false, 0.48),
    wheel(1.15, 3.3, false, 0.48),
  );
  return g;
}

function buildCyber(color: number): Group {
  const g = new Group();
  const paint = new MeshPhysicalMaterial({
    color,
    metalness: 0.95,
    roughness: 0.22,
    clearcoat: 0.4,
    clearcoatRoughness: 0.2,
  });
  const glass = new MeshStandardMaterial({ color: 0x101418, metalness: 0.8, roughness: 0.08 });
  const lamp = new MeshStandardMaterial({ color: 0xdfe7ff, emissive: 0xe8eeff, emissiveIntensity: 0.9 });
  const tail = new MeshStandardMaterial({ color: 0xff3355, emissive: 0xff2244, emissiveIntensity: 0.7 });
  const add = (w: number, h: number, d: number, mat: MeshStandardMaterial | MeshPhysicalMaterial, x: number, y: number, z: number, rx = 0) => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    mesh.castShadow = true;
    g.add(mesh);
  };
  add(2.05, 0.7, 5.3, paint, 0, 0.78, 0);
  add(1.9, 0.55, 1.8, glass, 0, 1.15, -0.35, -0.35);
  add(1.6, 0.16, 0.5, lamp, 0, 0.72, -2.62);
  add(1.8, 0.1, 0.12, tail, 0, 0.85, 2.62);
  g.add(wheel(-0.98, -1.7, true, 0.42), wheel(0.98, -1.7, true, 0.42), wheel(-0.98, 1.7, false, 0.42), wheel(0.98, 1.7, false, 0.42));
  return g;
}
