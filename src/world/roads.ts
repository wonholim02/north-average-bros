import { BufferAttribute, BufferGeometry, CatmullRomCurve3, CircleGeometry, Matrix4, Quaternion, Vector3 } from 'three';
import { inCore } from '../core/Coordinates';
import type { MatId } from '../core/Materials';
import { Builder, compose, makeBox, type ColliderBox } from './geom';
import type { RoadLine } from './types';

export type Pt = { x: number; y: number; z: number };

type RoadKind = 'street' | 'avenue' | 'highway' | 'local' | 'path';

type Spec = {
  b: Builder;
  pts: Pt[];
  width: number;
  kind: RoadKind;
  map?: RoadLine[];
  core: boolean | 'auto';
  sidewalk: boolean;
  multiLane: boolean;
  closed: boolean;
  y: number;
};

const queue: Spec[] = [];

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

export function addPath(
  b: Builder,
  pts: Pt[],
  width = 2.8,
  opt: { map?: RoadLine[]; core?: boolean | 'auto'; closed?: boolean; y?: number } = {},
): void {
  addRoad(b, pts, {
    width,
    kind: 'path',
    map: opt.map,
    core: opt.core,
    sidewalk: false,
    closed: opt.closed,
    y: opt.y,
  });
}

export function addRoad(
  b: Builder,
  pts: Pt[],
  opt: {
    width: number;
    kind: RoadKind;
    map?: RoadLine[];
    core?: boolean | 'auto';
    sidewalk?: boolean;
    multiLane?: boolean;
    closed?: boolean;
    y?: number;
  },
): void {
  if (pts.length < 2) return;
  const elevated = pts.some((p) => p.y > 0.45);
  if (elevated) {
    opt.map?.push({
      pts: pts.map((p) => ({ x: p.x, z: p.z })),
      kind: opt.kind === 'highway' ? 'highway' : 'street',
    });
    slopedSegments(b, pts, opt.width, opt.core ?? 'auto');
    return;
  }
  const multiLane = opt.multiLane ?? false;
  const y =
    opt.y ??
    (opt.kind === 'highway' ? Math.max(...pts.map((p) => p.y)) : opt.kind === 'path' ? 0.022 : multiLane ? 0.03 : 0.028);
  queue.push({
    b,
    pts,
    width: opt.width,
    kind: opt.kind,
    map: opt.map,
    core: opt.core ?? 'auto',
    sidewalk: opt.sidewalk ?? (opt.kind !== 'highway' && opt.kind !== 'path'),
    multiLane,
    closed: opt.closed ?? false,
    y,
  });
}

/** Build every queued ribbon, marking, curb, sidewalk, and intersection pad. */
export function flushRoads(): void {
  const batch = queue.splice(0, queue.length);
  const groups = new Map<Builder, Spec[]>();
  for (const spec of batch) {
    let list = groups.get(spec.b);
    if (!list) {
      list = [];
      groups.set(spec.b, list);
    }
    list.push(spec);
  }
  for (const [b, specs] of groups) buildNetwork(b, specs);
}

type Sampled = {
  spec: Spec;
  pts: Pt[];
  y: number;
  hw: number;
};

type Junction = { x: number; z: number; r: number; mouth: number };

function buildNetwork(b: Builder, specs: Spec[]): void {
  const sampled: Sampled[] = [];
  for (const spec of specs) {
    const y = spec.y;
    const curved = sampleSpline(spec.pts, spec.closed, y);
    if (curved.length < 2) continue;
    const mapKind = spec.kind === 'highway' ? 'highway' : spec.kind === 'path' ? 'path' : spec.multiLane ? 'avenue' : 'street';
    spec.map?.push({ pts: curved.map((p) => ({ x: p.x, z: p.z })), kind: mapKind });
    sampled.push({ spec, pts: curved, y, hw: spec.width / 2 });
  }
  const roads = sampled.filter((s) => s.spec.kind !== 'path');
  const junctions = findJunctions(roads);
  for (const road of sampled) {
    const asphalt: MatId = road.spec.kind === 'path' ? 'walkway' : road.spec.multiLane ? 'asphaltHi' : 'asphalt';
    const keep =
      road.spec.kind === 'path'
        ? (p: Pt) => !pathBlocked(p, roads)
        : () => true;
    for (const run of splitRuns(road.pts, keep)) addRibbon(b, run, road.spec.width, asphalt, road.spec.core);
    if (road.spec.kind === 'path' || road.spec.kind === 'highway') {
      if (road.spec.kind === 'highway') {
        addRibbon(b, offsetLine(road.pts, 0, road.y + 0.05), 1.15, 'concrete', road.spec.core);
        paintCenter(b, road, junctions);
        paintEdges(b, road, junctions);
      }
      continue;
    }
    paintCenter(b, road, junctions);
    paintEdges(b, road, junctions);
    if (road.spec.multiLane) paintDashes(b, road, junctions, road.spec.width / 4);
    if (road.spec.sidewalk) {
      layCurbs(b, road, junctions);
      laySidewalks(b, road, junctions);
    }
  }
  for (const j of junctions) {
    const core = inCore(j.x, j.z);
    const raw = new CircleGeometry(j.r, 32);
    raw.rotateX(-Math.PI / 2);
    raw.translate(j.x, 0.032, j.z);
    const geo = raw.index ? raw.toNonIndexed() : raw;
    if (geo !== raw) raw.dispose();
    b.chunks.addGeo(core, 'asphaltPad', geo, j.x, j.z);
    stampCrosswalks(b, roads, j);
  }
}

function sampleSpline(pts: Pt[], closed: boolean, y: number): Pt[] {
  const dense = densify(pts, 14);
  if (dense.length < 2) return [];
  const curve = new CatmullRomCurve3(
    dense.map((p) => new Vector3(p.x, p.y, p.z)),
    closed,
    'centripetal',
    0.5,
  );
  const length = curve.getLength();
  if (length < 1.2) return [];
  const divisions = Math.max(2, Math.ceil(length / 1.45));
  const spaced = curve.getSpacedPoints(divisions).map((v) => ({ x: v.x, y, z: v.z }));
  if (closed) {
    const a = spaced[0];
    const b = spaced[spaced.length - 1];
    if (Math.hypot(a.x - b.x, a.z - b.z) > 0.05) spaced.push({ x: a.x, y, z: a.z });
  }
  return spaced;
}

function densify(pts: Pt[], step: number): Pt[] {
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.round(dist / step));
    for (let s = 1; s <= n; s++) {
      const t = s / n;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  return out;
}

function findJunctions(roads: Sampled[]): Junction[] {
  type Hit = { x: number; z: number; hw: number };
  const hits: Hit[] = [];
  const cell = 14;
  const grid = new Map<string, { x: number; z: number; tx: number; tz: number; id: number; hw: number }[]>();
  const put = (x: number, z: number, tx: number, tz: number, id: number, hw: number) => {
    const k = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
    let list = grid.get(k);
    if (!list) {
      list = [];
      grid.set(k, list);
    }
    list.push({ x, z, tx, tz, id, hw });
  };
  roads.forEach((road, id) => {
    const pts = road.pts;
    const indexes = new Set<number>([0, pts.length - 1]);
    for (let i = 0; i < pts.length; i += 2) indexes.add(i);
    for (const i of indexes) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      let tx = next.x - prev.x;
      let tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      tx /= len;
      tz /= len;
      put(pts[i].x, pts[i].z, tx, tz, id, road.hw);
    }
  });
  const seen = new Set<string>();
  for (const list of grid.values()) {
    for (const a of list) {
      const cx = Math.floor(a.x / cell);
      const cz = Math.floor(a.z / cell);
      for (let ix = -1; ix <= 1; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          const other = grid.get(`${cx + ix},${cz + iz}`);
          if (!other) continue;
          for (const b of other) {
            if (b.id <= a.id) continue;
            const dx = a.x - b.x;
            const dz = a.z - b.z;
            const dist = Math.hypot(dx, dz);
            const limit = (a.hw + b.hw) * 0.46;
            if (dist > limit) continue;
            const parallel = Math.abs(a.tx * b.tx + a.tz * b.tz) > 0.84;
            if (parallel && dist > 2.5) continue;
            const key = `${a.id}:${b.id}:${Math.round((a.x + b.x) / 2)}:${Math.round((a.z + b.z) / 2)}`;
            if (seen.has(key)) continue;
            seen.add(key);
            hits.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, hw: Math.max(a.hw, b.hw) });
          }
        }
      }
    }
  }
  const used = new Array(hits.length).fill(false);
  const out: Junction[] = [];
  for (let i = 0; i < hits.length; i++) {
    if (used[i]) continue;
    const stack = [i];
    used[i] = true;
    let sx = 0;
    let sz = 0;
    let n = 0;
    let hw = 0;
    while (stack.length) {
      const k = stack.pop() as number;
      sx += hits[k].x;
      sz += hits[k].z;
      n++;
      hw = Math.max(hw, hits[k].hw);
      for (let j = 0; j < hits.length; j++) {
        if (used[j]) continue;
        if (Math.hypot(hits[j].x - hits[k].x, hits[j].z - hits[k].z) < 16) {
          used[j] = true;
          stack.push(j);
        }
      }
    }
    const r = Math.max(5.6, hw * 1.38 + 0.6);
    out.push({ x: sx / n, z: sz / n, r, mouth: Math.max(r * 0.84, hw + 1.6) });
  }
  return out;
}

function nearJunction(p: Pt, junctions: Junction[], pad: number): boolean {
  for (const j of junctions) {
    const dx = p.x - j.x;
    const dz = p.z - j.z;
    if (dx * dx + dz * dz < (j.mouth + pad) * (j.mouth + pad)) return true;
  }
  return false;
}

function pathBlocked(p: Pt, roads: Sampled[]): boolean {
  for (const road of roads) {
    const reach = road.hw + 0.45;
    const reach2 = reach * reach;
    const step = Math.max(1, Math.floor(road.pts.length / 80));
    for (let i = 0; i < road.pts.length; i += step) {
      const q = road.pts[i];
      const dx = p.x - q.x;
      const dz = p.z - q.z;
      if (dx * dx + dz * dz < reach2) return true;
    }
  }
  return false;
}

function splitRuns(pts: Pt[], keep: (p: Pt, i: number) => boolean): Pt[][] {
  const out: Pt[][] = [];
  let cur: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    if (keep(pts[i], i)) cur.push(pts[i]);
    else if (cur.length) {
      if (cur.length >= 2) out.push(cur);
      cur = [];
    }
  }
  if (cur.length >= 2) out.push(cur);
  return out;
}

function paintCenter(b: Builder, road: Sampled, junctions: Junction[]): void {
  const keep = (p: Pt) => !nearJunction(p, junctions, 0.4);
  for (const run of splitRuns(road.pts, keep)) {
    addRibbon(b, offsetLine(run, 0.16, 0.035), 0.12, 'lineYellow', road.spec.core);
    addRibbon(b, offsetLine(run, -0.16, 0.035), 0.12, 'lineYellow', road.spec.core);
  }
}

function paintEdges(b: Builder, road: Sampled, junctions: Junction[]): void {
  const edge = road.hw - 0.42;
  const keep = (p: Pt) => !nearJunction(p, junctions, 0.2);
  for (const run of splitRuns(road.pts, keep)) {
    addRibbon(b, offsetLine(run, edge, 0.035), 0.14, 'lineWhite', road.spec.core);
    addRibbon(b, offsetLine(run, -edge, 0.035), 0.14, 'lineWhite', road.spec.core);
  }
}

function paintDashes(b: Builder, road: Sampled, junctions: Junction[], offset: number): void {
  for (const side of [offset, -offset]) {
    const line = offsetLine(road.pts, side, 0.035);
    emitDashes(b, line, 0.13, 'lineWhite', road.spec.core, (p) => !nearJunction(p, junctions, 0.6));
  }
}

function layCurbs(b: Builder, road: Sampled, junctions: Junction[]): void {
  const keep = (p: Pt) => !nearJunction(p, junctions, 0);
  const top = road.y + 0.12;
  for (const run of splitRuns(road.pts, keep)) {
    for (const side of [1, -1]) {
      const inner = road.hw + 0.06;
      const outer = inner + 0.22;
      addRibbon(b, offsetLine(run, side * (inner + outer) / 2, top), outer - inner, 'concrete', road.spec.core);
      addWall(b, offsetLine(run, side * inner, road.y + 0.02), road.y + 0.02, top, 'concrete', road.spec.core);
    }
  }
}

function laySidewalks(b: Builder, road: Sampled, junctions: Junction[]): void {
  const keep = (p: Pt) => !nearJunction(p, junctions, 0);
  const walk = road.spec.width >= 11 ? 2.6 : 2.3;
  const off = road.hw + 0.42 + walk / 2;
  const y = road.y + 0.06;
  for (const run of splitRuns(road.pts, keep)) {
    addRibbon(b, offsetLine(run, off, y), walk, 'sidewalk', road.spec.core);
    addRibbon(b, offsetLine(run, -off, y), walk, 'sidewalk', road.spec.core);
  }
}

function stampCrosswalks(b: Builder, roads: Sampled[], j: Junction): void {
  for (const road of roads) {
    if (!enters(road, j)) continue;
    for (const at of approachPoints(road, j)) {
      const yaw = Math.atan2(at.tx, at.tz);
      const core = road.spec.core === 'auto' ? inCore(at.x, at.z) : road.spec.core;
      for (let i = -4; i <= 4; i++) {
        const x = at.x + at.tx * i * 0.92;
        const z = at.z + at.tz * i * 0.92;
        const geo = makeBox(road.spec.width * 0.9, 0.012, 0.46, compose(x, 0.036, z, 0, yaw, 0));
        b.chunks.addGeo(core, 'crosswalk', geo, x, z);
      }
    }
  }
}

function enters(road: Sampled, j: Junction): boolean {
  const r2 = j.r * j.r * 0.72;
  for (let i = 0; i < road.pts.length; i += 3) {
    const p = road.pts[i];
    const dx = p.x - j.x;
    const dz = p.z - j.z;
    if (dx * dx + dz * dz < r2) return true;
  }
  return false;
}

function approachPoints(road: Sampled, j: Junction): { x: number; z: number; tx: number; tz: number }[] {
  const pts = road.pts;
  let closest = 0;
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - j.x, pts[i].z - j.z);
    if (d < best) {
      best = d;
      closest = i;
    }
  }
  const target = j.r + 2.1;
  const out: { x: number; z: number; tx: number; tz: number }[] = [];
  const seek = (dir: number) => {
    for (let i = closest; i >= 0 && i < pts.length; i += dir) {
      const d = Math.hypot(pts[i].x - j.x, pts[i].z - j.z);
      if (d < target) continue;
      const prev = pts[Math.max(0, Math.min(pts.length - 1, i - dir))];
      let tx = pts[i].x - prev.x;
      let tz = pts[i].z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      tx /= len;
      tz /= len;
      const vx = pts[i].x - j.x;
      const vz = pts[i].z - j.z;
      if (tx * vx + tz * vz < 0) {
        tx = -tx;
        tz = -tz;
      }
      out.push({ x: pts[i].x, z: pts[i].z, tx, tz });
      return;
    }
  };
  seek(1);
  seek(-1);
  return out;
}

function offsetLine(pts: Pt[], off: number, y: number): Pt[] {
  return pts.map((p, i) => {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let dx = next.x - prev.x;
    let dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    return { x: p.x - dz * off, y, z: p.z + dx * off };
  });
}

function addRibbon(b: Builder, pts: Pt[], width: number, mat: MatId, coreMode: boolean | 'auto'): void {
  for (const slice of slices(pts, 130)) {
    const geo = ribbonGeometry(slice, width);
    if (!geo) continue;
    const mid = slice[Math.floor(slice.length / 2)];
    const core = coreMode === 'auto' ? inCore(mid.x, mid.z) : coreMode;
    b.chunks.addGeo(core, mat, geo, mid.x, mid.z);
  }
}

function addWall(b: Builder, pts: Pt[], y0: number, y1: number, mat: MatId, coreMode: boolean | 'auto'): void {
  for (const slice of slices(pts, 130)) {
    const geo = wallGeometry(slice, y0, y1);
    if (!geo) continue;
    const mid = slice[Math.floor(slice.length / 2)];
    const core = coreMode === 'auto' ? inCore(mid.x, mid.z) : coreMode;
    b.chunks.addGeo(core, mat, geo, mid.x, mid.z);
  }
}

function ribbonGeometry(pts: Pt[], width: number): BufferGeometry | null {
  if (pts.length < 2 || width < 0.04) return null;
  const hw = width / 2;
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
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
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = left[i * 3];
    const ay = left[i * 3 + 1];
    const az = left[i * 3 + 2];
    const bx = right[i * 3];
    const by = right[i * 3 + 1];
    const bz = right[i * 3 + 2];
    const cx = left[(i + 1) * 3];
    const cy = left[(i + 1) * 3 + 1];
    const cz = left[(i + 1) * 3 + 2];
    const dx = right[(i + 1) * 3];
    const dy = right[(i + 1) * 3 + 1];
    const dz = right[(i + 1) * 3 + 2];
    const v0 = distAt(pts, i);
    const v1 = distAt(pts, i + 1);
    pushTri(pos, nrm, uv, ax, ay, az, cx, cy, cz, bx, by, bz, 0, v0, 0, v1, width, v0);
    pushTri(pos, nrm, uv, bx, by, bz, cx, cy, cz, dx, dy, dz, width, v0, 0, v1, width, v1);
    void v0;
  }
  if (pos.length < 9) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  return g;
}

function distAt(pts: Pt[], index: number): number {
  let d = 0;
  for (let i = 1; i <= index; i++) d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  return d;
}

function wallGeometry(pts: Pt[], y0: number, y1: number): BufferGeometry | null {
  if (pts.length < 2) return null;
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const c = pts[i + 1];
    let dx = c.x - a.x;
    let dz = c.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const nx = -dz;
    const nz = dx;
    const ax = a.x;
    const az = a.z;
    const cx = c.x;
    const cz = c.z;
    const h = y1 - y0;
    pushTri(pos, nrm, uv, ax, y0, az, cx, y0, cz, ax, y1, az, 0, 0, len, 0, 0, h, nx, 0, nz);
    pushTri(pos, nrm, uv, ax, y1, az, cx, y0, cz, cx, y1, cz, 0, h, len, 0, len, h, nx, 0, nz);
    pushTri(pos, nrm, uv, ax, y0, az, ax, y1, az, cx, y0, cz, 0, 0, 0, h, len, 0, -nx, 0, -nz);
    pushTri(pos, nrm, uv, ax, y1, az, cx, y1, cz, cx, y0, cz, 0, h, len, h, len, 0, -nx, 0, -nz);
  }
  if (pos.length < 9) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  return g;
}

function pushTri(
  pos: number[],
  nrm: number[],
  uv: number[],
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
  u2: number,
  v2: number,
  nx = 0,
  ny = 1,
  nz = 0,
): void {
  pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  nrm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  uv.push(u0, v0, u1, v1, u2, v2);
}

function emitDashes(
  b: Builder,
  pts: Pt[],
  width: number,
  mat: MatId,
  coreMode: boolean | 'auto',
  keep: (p: Pt) => boolean,
): void {
  const dash = 3;
  const gap = 4.4;
  let travel = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const c = pts[i];
    const seg = Math.hypot(c.x - a.x, c.z - a.z);
    if (seg < 0.05) continue;
    let walked = 0;
    while (walked < seg - 0.02) {
      const phase = (travel + walked) % (dash + gap);
      const room = phase < dash ? dash - phase : dash + gap - phase;
      const step = Math.min(room, seg - walked);
      if (phase < dash && step > 0.25) {
        const t0 = walked / seg;
        const t1 = (walked + step) / seg;
        const p0 = { x: a.x + (c.x - a.x) * t0, y: a.y, z: a.z + (c.z - a.z) * t0 };
        const p1 = { x: a.x + (c.x - a.x) * t1, y: a.y, z: a.z + (c.z - a.z) * t1 };
        const mid = { x: (p0.x + p1.x) / 2, y: p0.y, z: (p0.z + p1.z) / 2 };
        if (keep(mid)) addRibbon(b, [p0, p1], width, mat, coreMode);
      }
      walked += step;
    }
    travel += seg;
  }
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
