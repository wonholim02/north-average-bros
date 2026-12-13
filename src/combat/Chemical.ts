import RAPIER from '@dimforge/rapier3d-compat';
import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  Mesh,
  Object3D,
  MeshStandardMaterial,
  Points,
  PointsMaterial,
  SphereGeometry,
  CylinderGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { GROUP, pack, type Physics } from '../core/Physics';

export type ShotStyle = 'flask' | 'frost' | 'flash';

type Shot = { body: RAPIER.RigidBody; mesh: Group; handle: number; life: number; style: ShotStyle };

export class Chemicals {
  private readonly shots: Shot[] = [];
  private readonly points: Points;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly parts: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; cr: number; cg: number; cb: number }[] = [];
  private readonly handles = new Set<number>();
  private readonly impacts: { x: number; z: number; style: ShotStyle }[] = [];
  private readonly flaskMat = new MeshStandardMaterial({
    color: 0x9cff6a,
    emissive: 0x7dff4a,
    emissiveIntensity: 0.8,
    transparent: true,
    opacity: 0.85,
    roughness: 0.15,
  });
  private readonly frostMat = new MeshStandardMaterial({
    color: 0xd8fbff,
    emissive: 0x9aecff,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  private readonly flashMat = new MeshStandardMaterial({
    color: 0xfff2c4,
    emissive: 0xffe28a,
    emissiveIntensity: 1,
    roughness: 0.3,
  });
  private readonly corkMat = new MeshStandardMaterial({ color: 0x6b4423, roughness: 0.8 });

  constructor(
    private readonly physics: Physics,
    private readonly scene: Object3D,
  ) {
    this.positions = new Float32Array(80 * 3);
    this.colors = new Float32Array(80 * 3);
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    const map = new CanvasTexture(dot());
    map.colorSpace = SRGBColorSpace;
    this.points = new Points(
      geo,
      new PointsMaterial({ size: 0.35, map, transparent: true, depthWrite: false, vertexColors: true, opacity: 0.9 }),
    );
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  throw(origin: Vector3, dir: Vector3, style: ShotStyle = 'flask'): void {
    const speed = style === 'frost' ? 34 : style === 'flash' ? 16 : 22;
    const lift = style === 'frost' ? 0.08 : style === 'flash' ? 0.35 : 0.42;
    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(origin.x, origin.y, origin.z)
        .setLinvel(dir.x * speed, dir.y * speed + lift * 8, dir.z * speed)
        .setCcdEnabled(true)
        .setCanSleep(false),
    );
    const col = this.physics.world.createCollider(
      RAPIER.ColliderDesc.ball(style === 'frost' ? 0.08 : 0.12)
        .setDensity(0.6)
        .setRestitution(0.2)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
        .setCollisionGroups(pack(GROUP.PROJ, GROUP.WORLD | GROUP.CAR)),
      body,
    );
    const mat = style === 'frost' ? this.frostMat : style === 'flash' ? this.flashMat : this.flaskMat;
    const mesh = new Group();
    const glass = new Mesh(style === 'frost' ? new SphereGeometry(0.08, 8, 6) : new CylinderGeometry(0.07, 0.09, 0.22, 8), mat);
    if (style !== 'frost') {
      const cork = new Mesh(new SphereGeometry(0.06, 8, 6), this.corkMat);
      cork.position.y = 0.14;
      mesh.add(cork);
    }
    mesh.add(glass);
    this.scene.add(mesh);
    this.handles.add(col.handle);
    this.shots.push({ body, mesh, handle: col.handle, life: style === 'frost' ? 1.4 : 4, style });
  }

  consumeCollisions(): number {
    let hits = 0;
    this.physics.queue.drainCollisionEvents((a, b, started) => {
      if (!started) return;
      const shot = this.shots.find((s) => s.handle === a || s.handle === b);
      if (!shot) return;
      const p = shot.body.translation();
      this.impacts.push({ x: p.x, z: p.z, style: shot.style });
      this.burst(p.x, p.y, p.z, shot.style);
      this.remove(shot);
      hits++;
    });
    return hits;
  }

  update(dt: number): void {
    for (const shot of [...this.shots]) {
      shot.life -= dt;
      const p = shot.body.translation();
      shot.mesh.position.set(p.x, p.y, p.z);
      const r = shot.body.rotation();
      shot.mesh.quaternion.set(r.x, r.y, r.z, r.w);
      if (shot.life <= 0 || p.y < -4) {
        this.burst(p.x, Math.max(0.2, p.y), p.z, shot.style);
        this.remove(shot);
      }
    }
    for (const part of this.parts) {
      part.life -= dt;
      part.vy -= 8 * dt;
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.z += part.vz * dt;
    }
    let n = 0;
    for (const part of this.parts) {
      if (part.life <= 0 || n >= 80) continue;
      this.positions[n * 3] = part.x;
      this.positions[n * 3 + 1] = part.y;
      this.positions[n * 3 + 2] = part.z;
      const k = Math.max(part.life, 0);
      this.colors[n * 3] = part.cr * k;
      this.colors[n * 3 + 1] = part.cg * k;
      this.colors[n * 3 + 2] = part.cb * k;
      n++;
    }
    for (let i = this.parts.length - 1; i >= 0; i--) if (this.parts[i].life <= 0) this.parts.splice(i, 1);
    const attr = this.points.geometry.getAttribute('position') as Float32BufferAttribute;
    const col = this.points.geometry.getAttribute('color') as Float32BufferAttribute;
    attr.needsUpdate = true;
    col.needsUpdate = true;
    this.points.geometry.setDrawRange(0, n);
    this.points.visible = n > 0;
  }

  drainImpacts(): { x: number; z: number; style: ShotStyle }[] {
    const hits = this.impacts.slice();
    this.impacts.length = 0;
    return hits;
  }

  clear(): void {
    for (const shot of [...this.shots]) this.remove(shot);
  }

  private burst(x: number, y: number, z: number, style: ShotStyle): void {
    const tint = style === 'frost' ? [0.7, 0.95, 1] : style === 'flash' ? [1, 0.95, 0.7] : [0.7, 1, 0.35];
    const count = style === 'flash' ? 28 : 16;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 2 + Math.random() * (style === 'flash' ? 7 : 5);
      this.parts.push({
        x,
        y,
        z,
        vx: Math.cos(a) * s,
        vy: 2 + Math.random() * 4,
        vz: Math.sin(a) * s,
        life: 0.4 + Math.random() * 0.3,
        cr: tint[0],
        cg: tint[1],
        cb: tint[2],
      });
    }
    if (style === 'flash') {
      const fx = document.getElementById('fx-flash');
      fx?.classList.add('on');
      window.setTimeout(() => fx?.classList.remove('on'), 280);
    }
  }

  private remove(shot: Shot): void {
    const i = this.shots.indexOf(shot);
    if (i < 0) return;
    this.shots.splice(i, 1);
    this.handles.delete(shot.handle);
    this.physics.world.removeRigidBody(shot.body);
    shot.mesh.removeFromParent();
  }
}

function dot(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (!g) return c;
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return c;
}
