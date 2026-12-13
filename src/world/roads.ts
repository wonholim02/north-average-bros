import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector3 } from 'three';
import { inCore } from '../core/Coordinates';
import { Builder, compose, makeBox, type ColliderBox } from './geom';
import type { MatId } from '../core/Materials';
import type { RoadLine } from './types';

export type Pt = { x: number; y: number; z: number };

export function flat(pts: { x: number; z: number }[], y = 0.06): Pt[] {
  return pts.map((p) => ({ x: p.x, y, z: p.z }));
}

export function closestX(pts: { x: number; z: number }[], z: number): number {
  let best = pts[0];
  let bd = Infinity;
  for (const p of pts) {
    const d = Math.abs(p.z - z);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best?.x ?? 0;
}

export function bridgeEW(z: number, x0: number, x1: number, hx: number): Pt[] {
  const deck = 7.1;
  const ramp = 58;
  const half = 24;
  const lo = Math.min(x0, x1);
  const hi = Math.max(x0, x1);
  return [
    { x: lo, y: 0.06, z },
    { x: hx - half - ramp, y: 0.06, z },
    { x: hx - half, y: deck, z },
    { x: hx + half, y: deck, z },
    { x: hx + half + ramp, y: 0.06, z },
    { x: hi, y: 0.06, z },
  ];
}

function ribbonGeometry(pts: Pt[], width: number): BufferGeometry | null {
  if (pts.length < 2) return null;
  const hw = width / 2;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  let dist = 0;
  const left: number[] = [];
  const right: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let dx = next.x - prev.x;
    let dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const sx = -dz;
    const sz = dx;
    left.push(p.x - sx * hw, p.y, p.z - sz * hw);
    right.push(p.x + sx * hw, p.y, p.z + sz * hw);
    if (i > 0) dist += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    positions.push(p.x - sx * hw, p.y, p.z - sz * hw, p.x + sx * hw, p.y, p.z + sz * hw);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, dist, width, dist);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  const idx: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  g.setIndex(idx);
  void left;
  void right;
  const flatGeo = g.toNonIndexed();
  g.dispose();
  return flatGeo;
}

function slices(pts: Pt[], maxLen: number): Pt[][] {
  const out: Pt[][] = [];
  let cur: Pt[] = [pts[0]];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    cur.push(pts[i]);
    acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    if (acc >= maxLen && i < pts.length - 1) {
      out.push(cur);
      cur = [pts[i]];
      acc = 0;
    }
  }
  if (cur.length >= 2) out.push(cur);
  return out;
}

function addRibbon(b: Builder, pts: Pt[], width: number, mat: MatId, coreMode: boolean | 'auto'): void {
  for (const slice of slices(pts, 140)) {
    const geo = ribbonGeometry(slice, width);
    if (!geo) continue;
    const mid = slice[Math.floor(slice.length / 2)];
    const core = coreMode === 'auto' ? inCore(mid.x, mid.z) : coreMode;
    b.chunks.addGeo(core, mat, geo, mid.x, mid.z);
  }
}

function offsetPts(pts: Pt[], off: number, lift: number): Pt[] {
  return pts.map((p, i) => {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let dx = next.x - prev.x;
    let dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    return { x: p.x + -dz * off, y: p.y + lift, z: p.z + dx * off };
  });
}

const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();
const _q = new Quaternion();
const _m = new Matrix4();
const _up = new Vector3(0, 1, 0);

function slopedSegments(b: Builder, pts: Pt[], width: number, coreMode: boolean | 'auto'): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const c = pts[i + 1];
    const dx = c.x - a.x;
    const dy = c.y - a.y;
    const dz = c.z - a.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.4) continue;
    _z.set(dx, dy, dz).multiplyScalar(1 / dist);
    _x.crossVectors(_z, _up);
    if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0);
    _x.normalize();
    _y.crossVectors(_x, _z).normalize();
    const hy = 0.32;
    const len = dist * 1.12;
    const mx = (a.x + c.x) / 2 - _y.x * hy;
    const my = (a.y + c.y) / 2 - _y.y * hy;
    const mz = (a.z + c.z) / 2 - _y.z * hy;
    _m.makeBasis(_x, _y, _z);
    _m.setPosition(mx, my, mz);
    const geo = makeBox(width, hy * 2, len, _m.clone());
    const core = coreMode === 'auto' ? inCore(mx, mz) : coreMode;
    b.chunks.addGeo(core, 'asphalt', geo, mx, mz);
    const line = makeBox(0.16, 0.08, len * 0.92, _m.clone().setPosition(mx + _y.x * 0.36, my + _y.y * 0.36, mz + _y.z * 0.36));
    b.chunks.addGeo(core, 'lineYellow', line, mx, mz);
    if (Math.max(a.y, c.y) > 0.75) {
      _q.setFromRotationMatrix(_m);
      const col: ColliderBox = {
        x: mx,
        y: my,
        z: mz,
        hx: width / 2,
        hy,
        hz: len / 2,
        rx: 0,
        ry: 0,
        rz: 0,
        qx: _q.x,
        qy: _q.y,
        qz: _q.z,
        qw: _q.w,
      };
      b.colliders.push(col);
    }
  }
}

export function addRoad(
  b: Builder,
  pts: Pt[],
  opt: {
    width: number;
    kind: 'street' | 'avenue' | 'highway' | 'local';
    map?: RoadLine[];
    core?: boolean | 'auto';
    sidewalk?: boolean;
  },
): void {
  if (pts.length < 2) return;
  const core = opt.core ?? 'auto';
  opt.map?.push({
    pts: pts.map((p) => ({ x: p.x, z: p.z })),
    kind: opt.kind === 'highway' ? 'highway' : 'street',
  });
  const elevated = pts.some((p) => p.y > 0.45);
  if (elevated) {
    slopedSegments(b, pts, opt.width, core);
    return;
  }
  addRibbon(b, pts, opt.width, 'asphalt', core);
  addRibbon(b, offsetPts(pts, 0.18, 0.03), 0.12, 'lineYellow', core);
  addRibbon(b, offsetPts(pts, -0.18, 0.03), 0.12, 'lineYellow', core);
  const edge = opt.width / 2 - 0.35;
  addRibbon(b, offsetPts(pts, edge, 0.025), 0.14, 'lineWhite', core);
  addRibbon(b, offsetPts(pts, -edge, 0.025), 0.14, 'lineWhite', core);
  if (opt.kind === 'highway') {
    addRibbon(b, offsetPts(pts, 0, 0.12), 1.15, 'concrete', core);
  }
  const sidewalk = opt.sidewalk ?? opt.kind !== 'highway';
  if (sidewalk) {
    const curb = opt.width / 2 + 0.28;
    addRibbon(b, offsetPts(pts, curb, 0.08), 0.42, 'concrete', core);
    addRibbon(b, offsetPts(pts, -curb, 0.08), 0.42, 'concrete', core);
    const off = opt.width / 2 + 1.9;
    const walk = opt.kind === 'local' ? 'paver' : 'sidewalk';
    addRibbon(b, offsetPts(pts, off, 0.16), 2.5, walk, core);
    addRibbon(b, offsetPts(pts, -off, 0.16), 2.5, walk, core);
  }
  if (opt.kind === 'street' || opt.kind === 'avenue') crosswalks(b, pts, opt.width, core);
}

function crosswalks(b: Builder, pts: Pt[], width: number, core: boolean | 'auto'): void {
  let acc = 80;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const c = pts[i];
    const dx = c.x - a.x;
    const dz = c.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 1) continue;
    const yaw = Math.atan2(dx, dz);
    let t = 0;
    while (t < len) {
      const step = Math.min(8, len - t);
      acc += step;
      t += step;
      if (acc < 72) continue;
      acc = 0;
      const x = a.x + (dx / len) * t;
      const z = a.z + (dz / len) * t;
      for (let s = -3; s <= 3; s++) {
        const ox = (-dz / len) * s * 0.85;
        const oz = (dx / len) * s * 0.85;
        const useCore = core === 'auto' ? inCore(x, z) : core;
        b.chunks.addGeo(useCore, 'lineWhite', makeBox(0.42, 0.04, width * 0.72, compose(x + ox, 0.14, z + oz, 0, yaw, 0)), x, z);
      }
      const useCore = core === 'auto' ? inCore(x, z) : core;
      b.chunks.addGeo(useCore, 'lineWhite', makeBox(width * 0.7, 0.04, 0.35, compose(x, 0.14, z, 0, yaw, 0)), x, z);
    }
  }
}
