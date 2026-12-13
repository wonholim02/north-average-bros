import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { ll } from '../core/Coordinates';
import { CAMPUS_SCALE } from './flags';
import type { ColliderBox } from './geom';
import type { Plot, RoadLine } from './types';

const _p = new Vector3();
const _q = new Quaternion();
const _s = new Vector3(1, 1, 1);
const _m = new Matrix4();

type Lot = { name: string; lat: number; lng: number; w: number; d: number; yaw: number };

/** Surface lots from the GT parking map. Search nudges them off buildings and road centerlines. */
const LOTS: Lot[] = [
  { name: 'Area 1', lat: 33.77185, lng: -84.39655, w: 28, d: 16, yaw: 0.15 },
  { name: 'Area 2', lat: 33.77515, lng: -84.39955, w: 26, d: 16, yaw: 0.4 },
  { name: 'Area 3', lat: 33.77415, lng: -84.39985, w: 22, d: 14, yaw: -0.2 },
  { name: 'Area 4', lat: 33.77815, lng: -84.39815, w: 24, d: 15, yaw: 0.6 },
  { name: 'Area 5', lat: 33.77915, lng: -84.40055, w: 22, d: 14, yaw: 0.2 },
  { name: 'CRC Lot', lat: 33.77505, lng: -84.40285, w: 26, d: 16, yaw: -0.35 },
];

const CAR_COLORS = [0xf4f1ea, 0x1c2430, 0xb3a369, 0x8a3030, 0xd0d4dc, 0x243044, 0xc5c8ce, 0x0c2340];

const BENCHES: [number, number][] = [
  [33.77405, -84.39635],
  [33.77385, -84.39705],
  [33.7722, -84.39495],
  [33.77205, -84.39545],
  [33.7782, -84.4019],
  [33.77855, -84.4012],
  [33.77555, -84.3987],
  [33.78055, -84.3934],
  [33.7754, -84.4034],
  [33.77355, -84.39055],
];

function at(lat: number, lng: number): { x: number; z: number } {
  const p = ll(lat, lng);
  return { x: p.x * CAMPUS_SCALE, z: p.z * CAMPUS_SCALE };
}

function put(mesh: InstancedMesh, i: number, x: number, y: number, z: number, yaw = 0, sx = 1, sy = 1, sz = 1): void {
  _p.set(x, y, z);
  _q.setFromAxisAngle(_s.set(0, 1, 0), yaw);
  mesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(sx, sy, sz)));
}

function hitsBox(cols: ColliderBox[], x: number, z: number, hx: number, hz: number): boolean {
  for (const c of cols) {
    const cos = Math.abs(Math.cos(c.ry));
    const sin = Math.abs(Math.sin(c.ry));
    const cHx = c.hx * cos + c.hz * sin;
    const cHz = c.hx * sin + c.hz * cos;
    if (Math.abs(x - c.x) < cHx + hx && Math.abs(z - c.z) < cHz + hz) return true;
  }
  return false;
}

function hitsRoad(roads: RoadLine[], x: number, z: number, reach: number): boolean {
  const r2 = reach * reach;
  for (const road of roads) {
    if (road.kind === 'path') continue;
    for (const p of road.pts) {
      const dx = p.x - x;
      const dz = p.z - z;
      if (dx * dx + dz * dz < r2) return true;
    }
  }
  return false;
}

function seek(
  cols: ColliderBox[],
  roads: RoadLine[],
  x0: number,
  z0: number,
  hx: number,
  hz: number,
): { x: number; z: number } | null {
  const reach = Math.min(hx, hz) * 0.35 + 4.2;
  for (let ring = 0; ring <= 36; ring += 6) {
    const steps = ring === 0 ? 1 : 8;
    for (let s = 0; s < steps; s++) {
      const a = (s / steps) * Math.PI * 2;
      const x = x0 + Math.cos(a) * ring;
      const z = z0 + Math.sin(a) * ring;
      if (hitsBox(cols, x, z, hx, hz)) continue;
      if (hitsRoad(roads, x, z, reach)) continue;
      return { x, z };
    }
  }
  return null;
}

function carGeometry(): BufferGeometry {
  const body = new BoxGeometry(1.78, 0.48, 4.35);
  body.translate(0, 0.55, 0);
  return body;
}

function cabinGeometry(): BufferGeometry {
  const cabin = new BoxGeometry(1.55, 0.42, 1.7);
  cabin.translate(0, 0.95, -0.15);
  return cabin;
}

/**
 * Life-size lots, parked cars, benches, and bins dropped onto the already
 * compacted campus. Instanced so the extra dressing stays one draw each.
 */
export function dressCompactCampus(parent: Group, colliders: ColliderBox[], roads: RoadLine[], plots: Plot[]): void {
  const stalls: { x: number; z: number; yaw: number }[] = [];
  const cars: { x: number; z: number; yaw: number; color: number }[] = [];
  const poles: { x: number; z: number }[] = [];

  LOTS.forEach((lot, index) => {
    const origin = at(lot.lat, lot.lng);
    const spot = seek(colliders, roads, origin.x, origin.z, lot.w / 2, lot.d / 2);
    if (!spot) return;
    const pad = new BoxGeometry(lot.w, 0.06, lot.d);
    const mesh = new InstancedMesh(pad, new MeshStandardMaterial({ color: 0x3a4148, roughness: 0.92 }), 1);
    put(mesh, 0, spot.x, 0.05, spot.z, lot.yaw);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    parent.add(mesh);
    const curbMat = new MeshStandardMaterial({ color: 0xc8c2b6, roughness: 0.8 });
    const curb = new InstancedMesh(new BoxGeometry(lot.w + 0.4, 0.12, 0.18), curbMat, 2);
    const along = lot.d / 2;
    for (const side of [-1, 1]) {
      const ox = Math.sin(lot.yaw) * along * side;
      const oz = Math.cos(lot.yaw) * along * side;
      put(curb, side === -1 ? 0 : 1, spot.x + ox, 0.1, spot.z + oz, lot.yaw);
    }
    curb.instanceMatrix.needsUpdate = true;
    curb.frustumCulled = false;
    parent.add(curb);
    const cols = Math.max(3, Math.floor(lot.w / 2.7));
    const rows = Math.max(1, Math.floor(lot.d / 5.4));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lx = -lot.w / 2 + 1.4 + c * 2.7;
        const lz = -lot.d / 2 + 2.6 + r * 5.2;
        const x = spot.x + Math.cos(lot.yaw) * lx + Math.sin(lot.yaw) * lz;
        const z = spot.z - Math.sin(lot.yaw) * lx + Math.cos(lot.yaw) * lz;
        stalls.push({ x, z, yaw: lot.yaw });
        if ((c + r + index) % 5 !== 0) {
          cars.push({ x, z, yaw: lot.yaw + (c % 2 ? Math.PI : 0), color: CAR_COLORS[(c + r + index) % CAR_COLORS.length] });
        }
      }
    }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const x = spot.x + Math.cos(lot.yaw) * sx * (lot.w / 2 - 0.8) + Math.sin(lot.yaw) * sz * (lot.d / 2 - 0.8);
      const z = spot.z - Math.sin(lot.yaw) * sx * (lot.w / 2 - 0.8) + Math.cos(lot.yaw) * sz * (lot.d / 2 - 0.8);
      poles.push({ x, z });
    }
    plots.push({ x: spot.x, z: spot.z, w: lot.w, d: lot.d, yaw: lot.yaw, kind: 'lot', label: lot.name });
  });

  if (stalls.length) {
    const line = new InstancedMesh(
      new BoxGeometry(0.08, 0.02, 4.6),
      new MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.6 }),
      stalls.length,
    );
    stalls.forEach((s, i) => put(line, i, s.x, 0.09, s.z, s.yaw));
    line.instanceMatrix.needsUpdate = true;
    line.frustumCulled = false;
    parent.add(line);
  }

  if (cars.length) {
    const paint = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.45 });
    const glass = new MeshStandardMaterial({ color: 0x1a242c, roughness: 0.08, metalness: 0.7 });
    const bodies = new InstancedMesh(carGeometry(), paint, cars.length);
    const cabins = new InstancedMesh(cabinGeometry(), glass, cars.length);
    cars.forEach((car, i) => {
      put(bodies, i, car.x, 0, car.z, car.yaw);
      put(cabins, i, car.x, 0, car.z, car.yaw);
      bodies.setColorAt(i, new Color(car.color));
    });
    bodies.instanceMatrix.needsUpdate = true;
    cabins.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    bodies.castShadow = true;
    bodies.frustumCulled = false;
    cabins.frustumCulled = false;
    parent.add(bodies, cabins);
  }

  if (poles.length) {
    const pole = new InstancedMesh(
      new CylinderGeometry(0.08, 0.1, 6.2, 6),
      new MeshStandardMaterial({ color: 0x2a3038, metalness: 0.5, roughness: 0.4 }),
      poles.length,
    );
    const head = new InstancedMesh(
      new BoxGeometry(0.55, 0.12, 0.28),
      new MeshStandardMaterial({ color: 0xfff1c9, emissive: 0xffe7b0, emissiveIntensity: 0.7 }),
      poles.length,
    );
    poles.forEach((p, i) => {
      put(pole, i, p.x, 3.1, p.z);
      put(head, i, p.x, 6.2, p.z);
    });
    pole.instanceMatrix.needsUpdate = true;
    head.instanceMatrix.needsUpdate = true;
    pole.frustumCulled = false;
    head.frustumCulled = false;
    parent.add(pole, head);
  }

  const benchSpots = BENCHES.map(([lat, lng]) => at(lat, lng)).filter((p) => !hitsBox(colliders, p.x, p.z, 1.2, 0.6));
  if (benchSpots.length) {
    const wood = new MeshStandardMaterial({ color: 0x6e4a32, roughness: 0.8 });
    const metal = new MeshStandardMaterial({ color: 0x2c3238, metalness: 0.4, roughness: 0.45 });
    const seat = new InstancedMesh(new BoxGeometry(1.6, 0.08, 0.46), wood, benchSpots.length);
    const back = new InstancedMesh(new BoxGeometry(1.6, 0.42, 0.08), wood, benchSpots.length);
    const leg = new InstancedMesh(new BoxGeometry(0.08, 0.42, 0.4), metal, benchSpots.length);
    benchSpots.forEach((p, i) => {
      put(seat, i, p.x, 0.46, p.z);
      put(back, i, p.x, 0.7, p.z - 0.2);
      put(leg, i, p.x, 0.22, p.z);
    });
    for (const mesh of [seat, back, leg]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      parent.add(mesh);
    }
  }

  const binSpots = BENCHES.filter((_, i) => i % 2 === 0).map(([lat, lng]) => at(lat, lng + 0.00012)).filter((p) => !hitsBox(colliders, p.x, p.z, 0.4, 0.4));
  if (binSpots.length) {
    const bin = new InstancedMesh(
      new CylinderGeometry(0.28, 0.24, 0.85, 8),
      new MeshStandardMaterial({ color: 0x1c3a4a, roughness: 0.55, metalness: 0.2 }),
      binSpots.length,
    );
    const rack = new InstancedMesh(
      new BoxGeometry(1.3, 0.45, 0.08),
      new MeshStandardMaterial({ color: 0x24282e, metalness: 0.6, roughness: 0.4 }),
      binSpots.length,
    );
    binSpots.forEach((p, i) => {
      put(bin, i, p.x, 0.42, p.z);
      put(rack, i, p.x + 1.6, 0.4, p.z, 0.4);
    });
    bin.instanceMatrix.needsUpdate = true;
    rack.instanceMatrix.needsUpdate = true;
    bin.frustumCulled = false;
    rack.frustumCulled = false;
    parent.add(bin, rack);
  }
}
