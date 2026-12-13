import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  Quaternion,
  Vector3,
  type Material,
} from 'three';
import type { MatId, MaterialLib } from '../core/Materials';

const CHUNK = 150;

type ChunkRec = { mesh: Object3D; x: number; z: number; lod: boolean };

export function trackCull(parent: Object3D, mesh: Object3D, x: number, z: number): void {
  track(parent, mesh, x, z, false);
}

function track(parent: Object3D, mesh: Object3D, x: number, z: number, lod: boolean): void {
  const list = (parent.userData.chunks ??= []) as ChunkRec[];
  list.push({ mesh, x, z, lod });
}

export type GraphicsQuality = 'low' | 'medium' | 'high';

const RANGES: Record<GraphicsQuality, { full: number; far: number }> = {
  low: { full: 240, far: 320 },
  medium: { full: 460, far: 620 },
  high: { full: 780, far: 1100 },
};

export function cullRadius(quality: GraphicsQuality): number {
  return RANGES[quality].full;
}

/** Hide far chunk meshes and swap in a single box silhouette. */
export function cullZone(root: Object3D, x: number, z: number, quality: GraphicsQuality): void {
  const { full, far } = RANGES[quality];
  const full2 = full * full;
  const far2 = far * far;
  for (const child of root.children) {
    const chunks = child.userData.chunks as ChunkRec[] | undefined;
    if (!chunks) continue;
    for (const rec of chunks) {
      const dx = rec.x - x;
      const dz = rec.z - z;
      const d2 = dx * dx + dz * dz;
      rec.mesh.visible = rec.lod ? d2 >= full2 && d2 <= far2 : d2 <= full2;
    }
  }
}

/** Show every chunk. Used for scripted aerial shots that sit outside the play cull radius. */
export function revealZone(root: Object3D): void {
  for (const child of root.children) {
    const chunks = child.userData.chunks as ChunkRec[] | undefined;
    if (!chunks) continue;
    for (const rec of chunks) rec.mesh.visible = true;
  }
}

export type BoxPart = {
  core: boolean;
  mat: MatId;
  w: number;
  h: number;
  d: number;
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
};

export type CylPart = {
  core: boolean;
  mat: MatId;
  rt: number;
  rb: number;
  h: number;
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  seg: number;
};

export type PropKind = 'oakT' | 'oakL' | 'pineT' | 'pineL' | 'palmT' | 'palmL' | 'lampP' | 'lampH' | 'bollard';

export type ColliderBox = {
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  rx: number;
  ry: number;
  rz: number;
  qx?: number;
  qy?: number;
  qz?: number;
  qw?: number;
};

const _q = new Quaternion();
const _e = new Euler();
const _p = new Vector3();
const _n = new Vector3();
const _m = new Matrix4();

export function makeBox(w: number, h: number, d: number, matrix: Matrix4): BufferGeometry {
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  const faces: { n: [number, number, number]; c: number[][] }[] = [
    { n: [0, 0, 1], c: [[-hw, -hh, hd, 0, 0], [hw, -hh, hd, w, 0], [hw, hh, hd, w, h], [-hw, hh, hd, 0, h]] },
    { n: [0, 0, -1], c: [[hw, -hh, -hd, 0, 0], [-hw, -hh, -hd, w, 0], [-hw, hh, -hd, w, h], [hw, hh, -hd, 0, h]] },
    { n: [1, 0, 0], c: [[hw, -hh, hd, 0, 0], [hw, -hh, -hd, d, 0], [hw, hh, -hd, d, h], [hw, hh, hd, 0, h]] },
    { n: [-1, 0, 0], c: [[-hw, -hh, -hd, 0, 0], [-hw, -hh, hd, d, 0], [-hw, hh, hd, d, h], [-hw, hh, -hd, 0, h]] },
    { n: [0, 1, 0], c: [[-hw, hh, -hd, 0, 0], [hw, hh, -hd, w, 0], [hw, hh, hd, w, d], [-hw, hh, hd, 0, d]] },
    { n: [0, -1, 0], c: [[-hw, -hh, hd, 0, 0], [hw, -hh, hd, w, 0], [hw, -hh, -hd, w, d], [-hw, -hh, -hd, 0, d]] },
  ];
  _q.setFromRotationMatrix(matrix);
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  for (const f of faces) {
    const tri = [0, 1, 2, 0, 2, 3];
    for (const idx of tri) {
      const c = f.c[idx];
      _p.set(c[0], c[1], c[2]).applyMatrix4(matrix);
      _n.set(f.n[0], f.n[1], f.n[2]).applyQuaternion(_q);
      pos.push(_p.x, _p.y, _p.z);
      nrm.push(_n.x, _n.y, _n.z);
      uv.push(c[3], c[4]);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  return g;
}

export function compose(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Matrix4 {
  _e.set(rx, ry, rz, 'XYZ');
  _q.setFromEuler(_e);
  _p.set(x, y, z);
  return _m.compose(_p, _q, _p.clone().set(1, 1, 1)).clone();
}

export class ChunkWorld {
  private buckets = new Map<string, BufferGeometry[]>();
  private props = new Map<string, Matrix4[]>();

  constructor(
    readonly core: Group,
    readonly outer: Group,
  ) {}

  addBox(p: BoxPart): void {
    const g = makeBox(p.w, p.h, p.d, compose(p.x, p.y, p.z, p.rx, p.ry, p.rz));
    this.push(p.core, p.mat, g, p.x, p.z);
  }

  addCyl(p: CylPart): void {
    const g = new CylinderGeometry(p.rt, p.rb, p.h, p.seg);
    g.translate(0, 0, 0);
    g.applyMatrix4(compose(p.x, p.y, p.z, p.rx, p.ry, p.rz));
    const flat = g.index ? g.toNonIndexed() : g;
    this.push(p.core, p.mat, flat, p.x, p.z);
  }

  addGeo(core: boolean, mat: MatId, geo: BufferGeometry, x: number, z: number): void {
    this.push(core, mat, geo, x, z);
  }

  addProp(kind: PropKind, matrix: Matrix4, x: number, z: number, core: boolean): void {
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    const key = `${core ? 1 : 0}|${kind}|${cx}|${cz}`;
    let list = this.props.get(key);
    if (!list) {
      list = [];
      this.props.set(key, list);
    }
    list.push(matrix);
  }

  private push(core: boolean, mat: MatId, geo: BufferGeometry, x: number, z: number): void {
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    const key = `${core ? 1 : 0}|${mat}|${cx}|${cz}`;
    let list = this.buckets.get(key);
    if (!list) {
      list = [];
      this.buckets.set(key, list);
    }
    list.push(geo);
  }

  finalize(mats: MaterialLib, propGeos: Partial<Record<PropKind, BufferGeometry>>, propMats: Partial<Record<PropKind, Material>>): void {
    for (const [key, list] of this.buckets) {
      const [coreFlag, matId] = key.split('|');
      const merged = merge(list);
      if (list.length > 1) for (const g of list) g.dispose();
      if (!merged) continue;
      const mesh = new Mesh(merged, mats[matId as MatId]);
      mesh.castShadow = matId !== 'lineYellow' && matId !== 'lineWhite' && matId !== 'water';
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      const parent = coreFlag === '1' ? this.core : this.outer;
      parent.add(mesh);
      merged.computeBoundingBox();
      const box = merged.boundingBox;
      if (box) {
        const cx = (box.min.x + box.max.x) / 2;
        const cy = (box.min.y + box.max.y) / 2;
        const cz = (box.min.z + box.max.z) / 2;
        track(parent, mesh, cx, cz, false);
        void cy;
      }
    }
    for (const [key, matrices] of this.props) {
      const [coreFlag, kind] = key.split('|');
      const geo = propGeos[kind as PropKind];
      const mat = propMats[kind as PropKind];
      if (!geo || !mat || matrices.length === 0) continue;
      const mesh = new InstancedMesh(geo, mat, matrices.length);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      mesh.computeBoundingSphere();
      const parent = coreFlag === '1' ? this.core : this.outer;
      parent.add(mesh);
      const [cx, cz] = key.split('|').slice(2).map(Number);
      track(parent, mesh, cx * CHUNK + CHUNK / 2, cz * CHUNK + CHUNK / 2, false);
    }
    this.buckets.clear();
    this.props.clear();
  }
}

const _cp = new Vector3();
const _cq = new Quaternion();
const _cs = new Vector3();
const _cm = new Matrix4();

/** Pull a built zone toward the origin on XZ. Colliders and chunk centers move with the meshes. */
export function compressZone(root: Object3D, colliders: ColliderBox[], scale: number): void {
  const worldParents = new Set<Object3D>([root, ...root.children]);
  const visit = (obj: Object3D, world: boolean) => {
    if (world && obj !== root) {
      const mesh = obj as Mesh;
      const baked = !!mesh.geometry && mesh.matrixAutoUpdate === false && mesh.position.lengthSq() < 1e-3;
      if ((mesh as InstancedMesh).isInstancedMesh) {
        const inst = mesh as InstancedMesh;
        for (let i = 0; i < inst.count; i++) {
          inst.getMatrixAt(i, _cm);
          _cm.decompose(_cp, _cq, _cs);
          _cp.x *= scale;
          _cp.z *= scale;
          inst.setMatrixAt(i, _cm.compose(_cp, _cq, _cs));
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
      } else if (baked && mesh.geometry) {
        scaleAttr(mesh.geometry, 'xz', scale);
      } else {
        scaleLooseXZ(obj, scale);
      }
    }
    const kidsWorld = worldParents.has(obj);
    for (const child of obj.children) visit(child, kidsWorld);
  };
  visit(root, true);
  for (const child of root.children) {
    const chunks = child.userData.chunks as ChunkRec[] | undefined;
    if (!chunks) continue;
    for (const rec of chunks) {
      rec.x *= scale;
      rec.z *= scale;
    }
  }
  for (const col of colliders) {
    col.x *= scale;
    col.z *= scale;
    col.hx *= scale;
    col.hz *= scale;
  }
}

function scaleAttr(geo: BufferGeometry, mode: 'xz' | 'xy', scale: number): void {
  const pos = geo.getAttribute('position');
  if (!pos) return;
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, pos.getX(i) * scale);
    if (mode === 'xz') pos.setZ(i, pos.getZ(i) * scale);
    else pos.setY(i, pos.getY(i) * scale);
  }
  pos.needsUpdate = true;
  const nrm = geo.getAttribute('normal');
  if (nrm) {
    for (let i = 0; i < nrm.count; i++) {
      const x = nrm.getX(i) / scale;
      const y = mode === 'xz' ? nrm.getY(i) : nrm.getY(i) / scale;
      const z = mode === 'xz' ? nrm.getZ(i) / scale : nrm.getZ(i);
      const len = Math.hypot(x, y, z) || 1;
      nrm.setXYZ(i, x / len, y / len, z / len);
    }
    nrm.needsUpdate = true;
  }
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

const _lv = new Vector3();

/** Scale a positioned mesh on world XZ and keep its height. Parent is untransformed. */
function scaleLooseXZ(obj: Object3D, scale: number): void {
  const mesh = obj as Mesh;
  const geo = mesh.geometry as BufferGeometry | undefined;
  if (!geo || !geo.getAttribute('position')) {
    obj.position.x *= scale;
    obj.position.z *= scale;
    return;
  }
  const pos = geo.getAttribute('position');
  const qInv = obj.quaternion.clone().invert();
  const origin = obj.position;
  const next = _lv.clone().set(origin.x * scale, origin.y, origin.z * scale);
  for (let i = 0; i < pos.count; i++) {
    _lv.fromBufferAttribute(pos, i).applyQuaternion(obj.quaternion).add(origin);
    _lv.x *= scale;
    _lv.z *= scale;
    _lv.sub(next).applyQuaternion(qInv);
    pos.setXYZ(i, _lv.x, _lv.y, _lv.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  obj.position.copy(next);
}

function merge(list: BufferGeometry[]): BufferGeometry | null {
  if (list.length === 0) return null;
  if (list.length === 1) return list[0];
  let verts = 0;
  for (const g of list) verts += g.getAttribute('position').count;
  const pos = new Float32Array(verts * 3);
  const nrm = new Float32Array(verts * 3);
  const uv = new Float32Array(verts * 2);
  let v = 0;
  for (const g of list) {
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
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(pos, 3));
  out.setAttribute('normal', new BufferAttribute(nrm, 3));
  out.setAttribute('uv', new BufferAttribute(uv, 2));
  return out;
}

export class Builder {
  readonly root = new Group();
  readonly core = new Group();
  readonly outer = new Group();
  readonly chunks: ChunkWorld;
  readonly colliders: ColliderBox[] = [];
  readonly tickers: Array<(dt: number) => void> = [];

  constructor(splitCore = true) {
    this.root.add(this.core);
    if (splitCore) this.root.add(this.outer);
    this.chunks = new ChunkWorld(this.core, splitCore ? this.outer : this.core);
  }

  box(core: boolean, mat: MatId, w: number, h: number, d: number, x: number, y: number, z: number, rot: { rx?: number; ry?: number; rz?: number } = {}, solid = false): void {
    if (w < 0.02 || h < 0.02 || d < 0.02) return;
    const rx = rot.rx ?? 0;
    const ry = rot.ry ?? 0;
    const rz = rot.rz ?? 0;
    this.chunks.addBox({ core, mat, w, h, d, x, y, z, rx, ry, rz });
    if (solid) this.colliders.push({ x, y, z, hx: w / 2, hy: h / 2, hz: d / 2, rx, ry, rz });
  }

  cyl(core: boolean, mat: MatId, rt: number, rb: number, h: number, x: number, y: number, z: number, rot: { rx?: number; ry?: number; rz?: number } = {}, seg = 10, solid = false): void {
    const rx = rot.rx ?? 0;
    const ry = rot.ry ?? 0;
    const rz = rot.rz ?? 0;
    this.chunks.addCyl({ core, mat, rt, rb, h, x, y, z, rx, ry, rz, seg });
    if (solid) this.colliders.push({ x, y, z, hx: Math.max(rt, rb), hy: h / 2, hz: Math.max(rt, rb), rx, ry, rz });
  }
}
