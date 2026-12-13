import {
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  Vector3,
  type Material,
} from 'three';
import type { MatId, MaterialLib } from '../core/Materials';
import { inCore } from '../core/Coordinates';
import { Builder, type PropKind } from './geom';

export type PropKit = {
  geos: Partial<Record<PropKind, BufferGeometry>>;
  mats: Partial<Record<PropKind, Material>>;
};

function bake(g: BufferGeometry, m?: Matrix4): BufferGeometry {
  if (m) g.applyMatrix4(m);
  const flat = g.index ? g.toNonIndexed() : g;
  if (flat !== g) g.dispose();
  return flat;
}

function concat(parts: BufferGeometry[]): BufferGeometry {
  let count = 0;
  for (const g of parts) count += g.getAttribute('position').count;
  const pos = new Float32Array(count * 3);
  const nrm = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  let v = 0;
  for (const g of parts) {
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const u = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++) {
      pos[(v + i) * 3] = p.getX(i);
      pos[(v + i) * 3 + 1] = p.getY(i);
      pos[(v + i) * 3 + 2] = p.getZ(i);
      nrm[(v + i) * 3] = n.getX(i);
      nrm[(v + i) * 3 + 1] = n.getY(i);
      nrm[(v + i) * 3 + 2] = n.getZ(i);
      if (u) {
        uv[(v + i) * 2] = u.getX(i);
        uv[(v + i) * 2 + 1] = u.getY(i);
      }
    }
    v += p.count;
    g.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(pos, 3));
  out.setAttribute('normal', new BufferAttribute(nrm, 3));
  out.setAttribute('uv', new BufferAttribute(uv, 2));
  return out;
}

export function createProps(mats: MaterialLib): PropKit {
  const trunk = bake(new CylinderGeometry(0.11, 0.26, 2.6, 6).translate(0, 1.3, 0) as CylinderGeometry);
  const puff = (r: number, x: number, y: number, z: number) => {
    const g = new IcosahedronGeometry(r, 1);
    g.translate(x, y, z);
    return bake(g);
  };
  const canopy = concat([
    puff(1.15, 0, 3.35, 0),
    puff(0.85, 0.7, 3.7, 0.25),
    puff(0.8, -0.65, 3.55, -0.2),
    puff(0.7, 0.15, 4.35, -0.15),
    puff(0.55, -0.2, 4.15, 0.45),
  ]);
  const pineTrunk = bake(new CylinderGeometry(0.12, 0.2, 3.2, 5).translate(0, 1.6, 0) as CylinderGeometry);
  const pineLeaf = concat([
    bake(new ConeGeometry(1.35, 2.3, 7).translate(0, 3.3, 0) as ConeGeometry),
    bake(new ConeGeometry(1.05, 2, 7).translate(0, 4.7, 0) as ConeGeometry),
  ]);
  const palmTrunk = bake(new CylinderGeometry(0.16, 0.24, 7.2, 6).translate(0, 3.6, 0) as CylinderGeometry);
  const fronds: BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const cone = new ConeGeometry(0.28, 2.6, 4);
    cone.translate(0, 1.3, 0);
    const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), a).multiply(
      new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2.4),
    );
    const m = new Matrix4().compose(new Vector3(Math.cos(a) * 0.2, 7.1, Math.sin(a) * 0.2), q, new Vector3(1, 1, 1));
    fronds.push(bake(cone, m));
  }
  const palmLeaf = concat(fronds);
  const pole = bake(new CylinderGeometry(0.07, 0.09, 5.2, 6).translate(0, 2.6, 0) as CylinderGeometry);
  const head = new CylinderGeometry(0.28, 0.34, 0.16, 8);
  head.translate(0, 5.25, 0);
  const lampHead = bake(head);
  const bollard = bake(new CylinderGeometry(0.1, 0.14, 0.85, 6).translate(0, 0.42, 0) as CylinderGeometry);

  return {
    geos: {
      oakT: trunk,
      oakL: canopy,
      pineT: pineTrunk,
      pineL: pineLeaf,
      palmT: palmTrunk,
      palmL: palmLeaf,
      lampP: pole,
      lampH: lampHead,
      bollard,
    },
    mats: {
      oakT: mats.bark,
      oakL: mats.leaf,
      pineT: mats.bark,
      pineL: mats.leaf,
      palmT: mats.bark,
      palmL: mats.palm,
      lampP: mats.metal,
      lampH: mats.emissive,
      bollard: mats.metal,
    },
  };
}

const _m = new Matrix4();
const _q = new Quaternion();
const _p = new Vector3();
const _s = new Vector3();

function put(b: Builder, kind: PropKind, x: number, y: number, z: number, s: number, ry: number, core: boolean): void {
  _p.set(x, y, z);
  _q.setFromAxisAngle(new Vector3(0, 1, 0), ry);
  _s.set(s, s, s);
  b.chunks.addProp(kind, _m.compose(_p, _q, _s).clone(), x, z, core);
}

export function tree(
  b: Builder,
  kind: 'oak' | 'pine' | 'palm',
  x: number,
  z: number,
  scale: number,
  ry: number,
  core: boolean,
): void {
  const y = 0;
  if (kind === 'oak') {
    put(b, 'oakT', x, y, z, scale, ry, core);
    put(b, 'oakL', x, y, z, scale, ry, core);
  } else if (kind === 'pine') {
    put(b, 'pineT', x, y, z, scale, ry, core);
    put(b, 'pineL', x, y, z, scale, ry, core);
  } else {
    put(b, 'palmT', x, y, z, scale, ry, core);
    put(b, 'palmL', x, y, z, scale, ry, core);
  }
}

export function scatter(
  b: Builder,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  count: number,
  kind: 'oak' | 'pine' | 'palm',
  rand: () => number,
  avoid: { x: number; z: number; r: number }[],
  forceCore?: boolean,
): void {
  for (let i = 0; i < count; i++) {
    const x = x0 + rand() * (x1 - x0);
    const z = z0 + rand() * (z1 - z0);
    let blocked = false;
    for (const a of avoid) {
      const dx = x - a.x;
      const dz = z - a.z;
      if (dx * dx + dz * dz < a.r * a.r) blocked = true;
    }
    if (blocked) continue;
    tree(b, kind, x, z, 0.75 + rand() * 0.7, rand() * Math.PI * 2, forceCore ?? inCore(x, z));
  }
}

export function plantLine(
  b: Builder,
  pts: { x: number; z: number }[],
  spacing: number,
  offset: number,
  kind: 'oak' | 'pine' | 'palm' | 'lamp',
  rand: () => number,
  forceCore?: boolean,
): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const c = pts[i + 1];
    const dx = c.x - a.x;
    const dz = c.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 1) continue;
    const fx = dx / len;
    const fz = dz / len;
    const sx = -fz;
    const sz = fx;
    for (let d = spacing * 0.5; d < len; d += spacing) {
      const x = a.x + fx * d + sx * offset;
      const z = a.z + fz * d + sz * offset;
      const core = forceCore ?? inCore(x, z);
      if (kind === 'lamp') {
        put(b, 'lampP', x, 0, z, 1, Math.atan2(fx, fz), core);
        put(b, 'lampH', x, 0, z, 1, 0, core);
      } else {
        tree(b, kind, x, z, 0.85 + rand() * 0.4, rand() * 6, core);
      }
    }
  }
}
