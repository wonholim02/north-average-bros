import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  SphereGeometry,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  TorusGeometry,
} from 'three';
import { A, CORE, inCore, ll } from '../core/Coordinates';
import { fieldTexture, type MaterialLib } from '../core/Materials';
import { rng } from '../core/math';
import { fillCampus } from './campusFill';
import { compactCampusZone } from './compact';
import { GT_LANDMARK_NAMES, area2DeckAt, campanileAt, studentCenterAt } from './gtLandmarks';
import { addCampusPad, addGround, placeJet, placeSign } from './dress';
import { Builder } from './geom';
import { plantLine, scatter, type PropKit } from './props';
import { addRoad, bridgeEW, closestX, flat, flushRoads } from './roads';
import type { Marker, Plot, RoadLine, ZoneBuild } from './types';
import { buildAtlantaRegion } from './atlantaRegion';
import { auditWorld, type RoadAudit } from './roadAudit';
import { FEATURE_ATLANTA_REGION, FEATURE_EXPANDED_WORLD } from './flags';

const GOLD = '#f0d78c';
const NAVY = '#003057';

export let lastRoadAudit: RoadAudit | null = null;

export function buildAtlanta(mats: MaterialLib, props: PropKit): ZoneBuild {
  const b = new Builder(true);
  const roads: RoadLine[] = [];
  const plots: Plot[] = [];
  const markers: Marker[] = [];
  const rand = rng(1985);
  const mark = (x: number, z: number, label: string, color = GOLD) => markers.push({ x, z, label, color });

  if (FEATURE_EXPANDED_WORLD) {
    addGround(b.core, CORE.minX, CORE.minZ, CORE.maxX, CORE.maxZ, mats.grass);
    addGround(b.outer, -2400, -4000, CORE.minX, 4200, mats.grass);
    addGround(b.outer, CORE.maxX, -4000, 4600, 4200, mats.grass);
    addGround(b.outer, CORE.minX, CORE.maxZ, CORE.maxX, 4200, mats.grass);
    addGround(b.outer, CORE.minX, -4000, CORE.maxX, CORE.minZ, mats.grass);
    b.colliders.push({ x: 1100, y: -1, z: 80, hx: 3700, hy: 1, hz: 4300, rx: 0, ry: 0, rz: 0 });
  }

  const hwy = [
    ll(33.85, -84.372),
    ll(33.83, -84.386),
    ll(33.81, -84.392),
    ll(33.8005, -84.3935),
    ll(33.79, -84.3922),
    ll(33.781, -84.3912),
    ll(33.7765, -84.3908),
    ll(33.77115, -84.3908),
    ll(33.765, -84.393),
    ll(33.7553, -84.3982),
    ll(33.735, -84.406),
    ll(33.69, -84.416),
    ll(33.6407, -84.4277),
  ];
  const naZ = ll(33.77115, -84.3948).z;
  const fifthZ = ll(33.77645, -84.3948).z;
  const tenthZ = ll(33.78105, -84.3948).z;
  const hx = (z: number) => closestX(hwy, z);
  if (!FEATURE_EXPANDED_WORLD) {
    const ring = campusRing();
    addCampusPad(b.core, ring, mats.grass);
  }
  if (FEATURE_EXPANDED_WORLD) addRoad(b, flat(hwy, 0.07), { width: 28, kind: 'highway', map: roads });
  if (FEATURE_EXPANDED_WORLD) {
    addRoad(b, bridgeEW(naZ, -1500, 1200, hx(naZ)), { width: 16, kind: 'avenue', map: roads });
    addRoad(b, bridgeEW(fifthZ, -400, 1100, hx(fifthZ)), { width: 14, kind: 'avenue', map: roads });
    addRoad(b, bridgeEW(tenthZ, -1500, 1100, hx(tenthZ)), { width: 14, kind: 'avenue', map: roads });
  }
  if (FEATURE_EXPANDED_WORLD) {
    addRoad(b, flat([ll(33.7702, -84.404), { x: A.paloma1.x + 40, z: A.paloma1.z + 30 }, ll(33.7774, -84.4102)]), {
      width: 12,
      kind: 'avenue',
      map: roads,
    });
  }
  const peach = [ll(33.7589, -84.3879), ll(33.7709, -84.3863), ll(33.7765, -84.3866), ll(33.7812, -84.3852), ll(33.82, -84.372), A.buckhead];
  const i85 = [ll(33.8005, -84.3935), ll(33.83, -84.355), ll(33.88, -84.29), ll(33.93, -84.21), A.duluth];
  if (FEATURE_EXPANDED_WORLD) {
    addRoad(b, flat(peach), { width: 16, kind: 'avenue', map: roads });
    addRoad(b, flat(i85, 0.07), { width: 26, kind: 'highway', map: roads });
    addRoad(b, flat([ll(33.845, -84.34), A.emory]), { width: 12, kind: 'avenue', map: roads });
    addRoad(b, flat([{ x: hx(naZ) - 80, z: naZ + 20 }, { x: hx(naZ) + 6, z: naZ + 150 }]), {
      width: 8,
      kind: 'local',
      map: roads,
      sidewalk: false,
    });
    fillOutside(b, [hwy, i85, peach]);
  }
  techTower(b);
  skiles(b);
  academicComplex(b);
  klaus(b);
  crc(b);
  stadium(b, mats);
  if (FEATURE_EXPANDED_WORLD) {
    techSquare(b);
    spire(b);
    downtown(b);
    buckhead(b);
    emory(b);
    duluth(b);
    airport(b, mats);
  }
  campusDetail(b);
  fillCampus(b, roads, plots, markers, rand);
  if (FEATURE_ATLANTA_REGION) buildAtlantaRegion(b, roads, plots, markers);

  const avoid = [
    { ...A.techTower, r: 34 },
    { ...A.bobbyDodd, r: 80 },
    { ...A.clough, r: 40 },
    { ...A.klaus, r: 50 },
    { ...A.library, r: 36 },
    { ...A.crc, r: 50 },
    { ...A.paloma1, r: 40 },
  ];
  scatter(b, A.techTower.x - 40, A.techTower.z + 18, A.techTower.x - 8, A.techTower.z + 90, 14, 'oak', rand, avoid);
  scatter(b, A.techTower.x + 16, A.techTower.z + 20, A.techTower.x + 48, A.techTower.z + 100, 12, 'oak', rand, avoid);
  scatter(b, A.library.x - 20, A.library.z - 40, A.clough.x + 80, A.clough.z + 30, 28, 'oak', rand, avoid);
  scatter(b, A.crc.x - 40, A.crc.z - 40, A.crc.x + 80, A.crc.z + 50, 16, 'oak', rand, avoid);
  if (FEATURE_EXPANDED_WORLD) {
    scatter(b, A.emory.x - 80, A.emory.z - 80, A.emory.x + 90, A.emory.z + 90, 36, 'oak', rand, []);
    scatter(b, A.paloma1.x - 80, A.paloma1.z - 60, A.paloma1.x + 80, A.paloma2.z + 40, 16, 'oak', rand, avoid);
  }
  plantLine(b, [{ x: -220, z: naZ }, { x: 260, z: naZ }], 32, 16, 'oak', rand);

  placeSign(b.core, 'GEORGIA TECH', A.techTower.x + 36, 2.1, A.techTower.z + 78, 0.5, 6, 1.15, GOLD, NAVY);
  if (FEATURE_EXPANDED_WORLD) {
    placeSign(b.outer, 'I-75 / I-85', hx(naZ) + 18, 5.5, naZ + 40, 0, 7, 1.5, '#fff', '#1d6b3a');
    placeSign(b.outer, 'I-85 NORTH', A.duluth.x - 40, 5.2, A.duluth.z + 30, 0.4, 7, 1.4, '#fff', '#1d6b3a');
  }

  mark(A.techTower.x, A.techTower.z, 'Tech Tower');
  mark(A.bobbyDodd.x, A.bobbyDodd.z, 'Bobby Dodd');
  mark(A.clough.x, A.clough.z, 'CULC');
  mark(A.klaus.x, A.klaus.z, 'Klaus');
  mark(A.library.x, A.library.z, 'Price Gilbert');
  mark(A.crosland.x, A.crosland.z, 'Crosland');
  mark(A.skiles.x, A.skiles.z, 'Skiles');
  mark(A.crc.x, A.crc.z, 'CRC');
  const student = studentCenterAt();
  const area2 = area2DeckAt();
  mark(student.x, student.z, 'Student Center');
  mark(area2.x, area2.z, 'Area 2 Deck');
  mark((A.paloma1.x + A.paloma2.x) / 2, (A.paloma1.z + A.paloma2.z) / 2, 'Paloma West Midtown');
  for (const marker of markers) {
    if (GT_LANDMARK_NAMES.has(marker.label)) marker.priority = true;
  }
  if (FEATURE_EXPANDED_WORLD) {
    mark(A.paloma1.x, A.paloma1.z, 'Paloma');
    mark(A.scheller.x, A.scheller.z, 'Tech Square');
    mark(A.spire.x, A.spire.z, 'Peachtree Spire');
    mark(A.benz.x, A.benz.z, 'Benz Stadium');
    mark(A.centennial.x, A.centennial.z, 'Centennial Park');
    mark(A.westin.x, A.westin.z, 'Peachtree Plaza');
    mark(A.buckhead.x, A.buckhead.z, 'Buckhead');
    mark(A.emory.x, A.emory.z, 'Emory');
    mark(A.duluth.x, A.duluth.z, 'H Mart Duluth');
    mark(A.atl.x, A.atl.z, 'ATL');
  }

  flushRoads();
  b.chunks.finalize(mats, props.geos, props.mats);
  const zone: ZoneBuild = {
    id: 'atlanta',
    root: b.root,
    core: b.core,
    colliders: b.colliders,
    roads,
    plots,
    markers,
    water: [],
    districtAt,
    start: { x: A.techTower.x + 1.2, z: A.techTower.z + 58, yaw: 0 },
    gates: FEATURE_EXPANDED_WORLD ? [{ airport: 'atl', x: A.atl.x - 36, z: A.atl.z + 8, radius: 8 }] : [],
    pickups: [
      { weapon: 'flask', x: A.techTower.x + 14, z: A.techTower.z + 44 },
      { weapon: 'wrench', x: A.clough.x + 8, z: A.clough.z + 24 },
      { weapon: 'blaster', x: A.klaus.x + 10, z: A.klaus.z + 30 },
      { weapon: 'flash', x: A.library.x + 16, z: A.library.z + 12 },
      ...(FEATURE_EXPANDED_WORLD ? [{ weapon: 'flask', x: A.duluth.x + 48, z: A.duluth.z + 8 }] : []),
    ],
    spots: [
      ...(FEATURE_EXPANDED_WORLD
        ? [
            { x: A.duluth.x - 22, z: A.duluth.z + 20, name: 'H Mart', line: 'H Mart Duluth — grocery hall is open. Press Q at the door.' },
            { x: A.duluth.x + 22, z: A.duluth.z + 6, name: 'Life4Cut', line: '인생네컷 — step into the booth and press Q.' },
          ]
        : []),
      { x: A.techTower.x, z: A.techTower.z + 30, name: 'Tech Tower', line: 'Tech Tower — the Hill overlooks Harrison Square.' },
      { x: A.clough.x, z: A.clough.z + 36, name: 'Clough', line: 'Clough Commons — press Q to enter the atrium.' },
      { x: ll(33.7785, -84.3995).x, z: ll(33.7785, -84.3995).z, name: 'Kendeda', line: 'Kendeda — the living building’s timber canopy hangs over Ferst Drive.' },
      { x: ll(33.78055, -84.3927).x, z: ll(33.78055, -84.3927).z, name: 'McCamish', line: 'McCamish Pavilion — the round dome at 10th and Fowler.' },
      { x: ll(33.7737, -84.39005).x, z: ll(33.7737, -84.39005).z, name: 'Brittain', line: 'Brittain Dining Hall — freshman quad, east of Techwood.' },
    ],
    teslas: [
      { x: A.techTower.x + 24, z: A.techTower.z + 72, yaw: -Math.PI / 2, style: 'sedan', color: 0xf4f1ea },
      { x: A.techTower.x + 10, z: A.techTower.z + 78, yaw: -Math.PI / 2, style: 'bus', color: 0xf0d24a },
      { x: A.bobbyDodd.x + 40, z: A.bobbyDodd.z + 16, yaw: Math.PI / 2, style: 'cyber', color: 0xc5c8ce },
      { x: A.crc.x + 24, z: A.crc.z + 28, yaw: 0.4, style: 'sedan', color: 0x1c2430 },
      { x: A.crc.x + 8, z: A.crc.z + 36, yaw: 0.2, style: 'bus', color: 0xf0d24a },
      { x: (A.clough.x + A.library.x) / 2 + 34, z: (A.clough.z + A.library.z) / 2 + 58, yaw: 0.3, style: 'bus', color: 0xf0d24a },
      { x: ll(33.77935, -84.40455).x + 16, z: ll(33.77935, -84.40455).z + 18, yaw: 1.1, style: 'bus', color: 0xf0d24a },
      ...(FEATURE_EXPANDED_WORLD
        ? [
            { x: A.paloma1.x + 18, z: A.paloma1.z + 46, yaw: 0.6, style: 'sedan' as const, color: 0x1c2430 },
            { x: A.scheller.x + 24, z: A.scheller.z + 30, yaw: -1, style: 'sedan' as const, color: 0xb3a369 },
            { x: A.centennial.x + 30, z: A.centennial.z + 20, yaw: 0.2, style: 'sedan' as const, color: 0xf7f7f7 },
            { x: A.buckhead.x + 20, z: A.buckhead.z + 24, yaw: 1, style: 'cyber' as const, color: 0x111111 },
            { x: A.atl.x + 70, z: A.atl.z + 36, yaw: Math.PI, style: 'sedan' as const, color: 0xd0d4dc },
            { x: A.duluth.x - 18, z: A.duluth.z + 36, yaw: 0.2, style: 'sedan' as const, color: 0xf4f4f4 },
            { x: A.duluth.x + 8, z: A.duluth.z + 42, yaw: -0.4, style: 'sedan' as const, color: 0xc0392b },
            { x: A.duluth.x + 34, z: A.duluth.z + 36, yaw: 0.5, style: 'cyber' as const, color: 0xe8eaee },
            { x: A.emory.x - 20, z: A.emory.z + 24, yaw: 0.3, style: 'sedan' as const, color: 0xf4f1ea },
          ]
        : []),
    ],
    tick: (dt) => {
      for (const t of b.tickers) t(dt);
    },
    fog: 0xd5e0ea,
    sun: 0xfff3dd,
  };
  compactCampusZone(zone);
  lastRoadAudit = auditWorld(zone.roads, zone.plots);
  return zone;
}

function districtAt(x: number, z: number): string {
  const d = (p: { x: number; z: number }) => Math.hypot(x - p.x, z - p.z);
  if (d(A.atl) < 780) return 'ATL AIRPORT';
  if (d(A.duluth) < 680) return 'DULUTH';
  if (d(A.emory) < 560) return 'DRUID HILLS / EMORY';
  if (d(A.buckhead) < 640) return 'BUCKHEAD';
  if (z > 520 && x > -1000 && x < 1400) return 'DOWNTOWN ATLANTA';
  if (x < -990) return 'WEST MIDTOWN';
  if (x > 440 && z < 120) return 'MIDTOWN';
  if (x > -1000 && x < 460 && z > -1040 && z < 380) return 'GEORGIA TECH';
  return 'ATLANTA';
}

function fillOutside(b: Builder, lines: { x: number; z: number }[][]): void {
  const rand = rng(11);
  for (const pts of lines) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const c = pts[i];
      const dx = c.x - a.x;
      const dz = c.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 24) continue;
      const steps = Math.max(1, Math.floor(len / 32));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const x = a.x + dx * t;
        const z = a.z + dz * t;
        const px = -dz / len;
        const pz = dx / len;
        const yaw = Math.atan2(dx, dz);
        for (const side of [-1, 1]) {
          const bx = x + px * side * 24;
          const bz = z + pz * side * 24;
          if (inCore(bx, bz)) continue;
          const h = 7 + rand() * 12;
          b.box(false, rand() > 0.5 ? 'brick' : 'concrete', 12, h, 10, bx, h / 2, bz, { ry: yaw });
        }
      }
    }
  }
}

/** Outer silhouette: 10th, Techwood, North Ave, the Northside curve. No Means St / TEP lobe. */
function campusRing(): { x: number; z: number }[] {
  const ring: [number, number][] = [
    [33.7823, -84.4084],
    [33.7823, -84.3882],
    [33.7683, -84.3882],
    [33.7683, -84.3985],
    [33.7698, -84.4048],
    [33.7728, -84.4084],
    [33.7762, -84.4086],
    [33.7798, -84.4086],
  ];
  return ring.map(([lat, lng]) => ll(lat, lng));
}

function campusFence(b: Builder, ring: { x: number; z: number }[]): void {
  for (let e = 0; e < ring.length; e++) {
    const a = ring[e];
    const c = ring[(e + 1) % ring.length];
    const dx = c.x - a.x;
    const dz = c.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const steps = Math.max(1, Math.ceil(len / 8));
    const yaw = Math.atan2(dx, dz);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = a.x + dx * t;
      const z = a.z + dz * t;
      b.box(true, 'brick', 0.45, 1.7, 0.45, x, 0.85, z);
      if (i < steps) {
        const mx = x + dx / steps / 2;
        const mz = z + dz / steps / 2;
        const span = len / steps + 0.2;
        b.box(true, 'metal', 0.06, 0.08, span, mx, 0.95, mz, { ry: yaw });
        b.box(true, 'metal', 0.06, 0.08, span, mx, 1.4, mz, { ry: yaw });
        b.box(true, 'leaf', 0.7, 0.55, span, mx, 0.3, mz, { ry: yaw });
      }
    }
    b.colliders.push({
      x: (a.x + c.x) / 2,
      y: 0.9,
      z: (a.z + c.z) / 2,
      hx: 0.4,
      hy: 0.9,
      hz: len / 2,
      rx: 0,
      ry: yaw,
      rz: 0,
    });
  }
}

function techTower(b: Builder): void {
  const p = A.techTower;
  const x = p.x;
  const z = p.z;
  const stoneMat = new MeshStandardMaterial({ color: 0xe4dccb, roughness: 0.82 });
  const roofMat = new MeshStandardMaterial({ color: 0x2a3340, roughness: 0.92 });
  const goldMat = new MeshStandardMaterial({ color: 0xf0d24a, emissive: 0xf0d24a, emissiveIntensity: 0.85, roughness: 0.35 });
  const lampMat = new MeshStandardMaterial({ color: 0x14161a, roughness: 0.45, metalness: 0.4 });
  const bloomMat = new MeshStandardMaterial({ color: 0xf4f7f2, roughness: 0.7 });
  const flowerMat = new MeshStandardMaterial({ color: 0xe2b423, roughness: 0.6 });

  b.box(true, 'stone', 40.5, 1.35, 40.9, x, 0.68, z, {}, true);
  b.box(true, 'brick', 36, 10.6, 36, x, 1.35 + 5.3, z, {}, true);
  for (const band of [4.15, 7.35, 10.7]) b.box(true, 'stone', 40.5, 0.2, 37, x, band, z);
  b.box(true, 'stone', 40.8, 0.35, 37.4, x, 11.85, z);

  const wing = (side: number) => {
    const cx = x + side * 15.5;
    b.box(true, 'brick', 9.5, 11.2, 36, cx, 1.35 + 5.6, z + 0.4, {}, true);
    b.box(true, 'stone', 9.8, 0.22, 36.4, cx, 7.4, z + 0.4);
    addHipRoof(b.core, roofMat, cx, 12.05, z + 0.2, 11.2, 12, 5.2);
    gableFace(b.core, x + side * 15.5, 12.05, z + 6.3, 8.2, 4.6);
    const face = z + 9.08;
    for (const ox of [-1.6, 1.6]) {
      framed(b, cx + ox, 3.6, face, 0.95, 1.85);
      framed(b, cx + ox, 6.7, face, 0.9, 1.75);
      framed(b, cx + ox, 9.5, face, 0.72, 1.7);
    }
    for (const ax of [-1.6, 1.6]) {
      const arch = new Mesh(new TorusGeometry(0.4, 0.06, 6, 12, Math.PI), new MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.45 }));
      arch.position.set(cx + ax, 10.35, face + 0.12);
      b.core.add(arch);
    }
    for (let i = -1.5; i <= 1.5; i++) framed(b, cx + i * 0.72, 11.35, face, 0.42, 0.62);
  };
  wing(-1);
  wing(1);

  b.box(true, 'brick', 8.2, 28, 8.4, x, 15.2, z + 1.6, {}, true);
  for (const band of [6.6, 10.2, 14.4, 24.6, 28.4]) b.box(true, 'stone', 8.6, 0.22, 8.7, x, band, z + 1.6);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) b.box(true, 'stone', 0.35, 26, 0.35, x + sx * 4.05, 15, z + 1.6 + sz * 4.05);
  }

  const portZ = z + 7.4;
  b.box(true, 'brick', 8.6, 3.6, 2.6, x, 2.15, portZ, {}, true);
  b.box(true, 'brickDark', 2.35, 2.55, 0.7, x - 1.75, 1.55, portZ + 1.05);
  b.box(true, 'brickDark', 2.35, 2.55, 0.7, x + 1.75, 1.55, portZ + 1.05);
  b.box(true, 'stone', 0.42, 3.15, 0.48, x, 1.7, portZ + 1.2);
  for (const ox of [-1.75, 1.75]) {
    const arch = new Mesh(new TorusGeometry(1.12, 0.13, 8, 16, Math.PI), stoneMat);
    arch.position.set(x + ox, 2.85, portZ + 1.35);
    b.core.add(arch);
  }
  b.box(true, 'stone', 9.1, 0.28, 2.9, x, 4.05, portZ);
  b.box(true, 'brickDark', 7.2, 0.16, 0.08, x, 3.82, portZ + 1.5);
  placeSign(b.core, 'EVANS ADMINISTRATION', x, 3.82, portZ + 1.58, 0, 7.1, 0.38, '#f3efe4', '#1c1e22');

  const shaftFace = z + 5.95;
  for (const row of [4.2, 7.2, 10.1]) {
    for (const ox of [-8.2, -5.4, 5.4, 8.2]) framed(b, x + ox, row, z + 8.12, 1.15, 1.9);
  }
  triple(b, x, 7.1, shaftFace);
  triple(b, x, 10.5, shaftFace);
  b.box(true, 'pane', 3.15, 2.35, 0.08, x, 13.15, shaftFace + 0.1);
  for (const ox of [-0.85, 0, 0.85]) b.box(true, 'trim', 0.07, 2.35, 0.1, x + ox, 13.15, shaftFace + 0.16);
  b.box(true, 'trim', 3.4, 0.08, 0.1, x, 12.05, shaftFace + 0.16);
  b.box(true, 'trim', 3.4, 0.08, 0.1, x, 14.25, shaftFace + 0.16);
  b.box(true, 'trim', 0.08, 2.5, 0.1, x - 1.6, 13.15, shaftFace + 0.16);
  b.box(true, 'trim', 0.08, 2.5, 0.1, x + 1.6, 13.15, shaftFace + 0.16);
  const heroArch = new Mesh(new TorusGeometry(1.55, 0.07, 8, 20, Math.PI), new MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.4 }));
  heroArch.position.set(x, 14.3, shaftFace + 0.16);
  b.core.add(heroArch);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.15 + (i / 4) * 0.7);
    b.box(true, 'trim', 0.05, 1.35, 0.06, x + Math.cos(a) * 0.15, 14.55 + Math.sin(a) * 0.55, shaftFace + 0.18, { rz: a - Math.PI / 2 });
  }

  for (const ox of [-1.15, 0, 1.15]) framed(b, x + ox, 26.2, shaftFace, 0.48, 1.25);
  b.box(true, 'stone', 8.8, 0.28, 8.9, x, 27.7, z + 1.6);
  b.box(true, 'stone', 9.1, 0.34, 9.2, x, 29.15, z + 1.6);

  const spireBase = 29.5;
  const spire = new Mesh(new ConeGeometry(5.1, 10.2, 4), roofMat);
  spire.position.set(x, spireBase + 5.1, z + 1.6);
  spire.rotation.y = Math.PI / 4;
  spire.castShadow = true;
  b.core.add(spire);
  const finial = new Mesh(new ConeGeometry(0.16, 0.85, 8), goldMat);
  finial.position.set(x, spireBase + 10.5, z + 1.6);
  b.core.add(finial);
  techLetters(b, x, spireBase + 0.55, z + 1.6);

  b.cyl(true, 'brick', 1.15, 1.45, 24, x + 12, 14, z - 6, {}, 8);
  b.box(true, 'brickDark', 1.6, 0.8, 1.6, x + 12, 26.2, z - 6);

  for (let s = 0; s < 7; s++) b.box(true, 'stone', 9.4, 0.16, 1.15, x, 0.12 + s * 0.16, portZ + 2.3 + s * 1.05, {}, true);
  for (const side of [-1, 1]) {
    const px = x + side * 5.3;
    const pz = portZ + 2.6;
    b.box(true, 'brick', 0.7, 1.15, 7.6, px, 0.58, pz + 3.2, {}, true);
    const pole = new Mesh(new CylinderGeometry(0.07, 0.09, 3.3, 8), lampMat);
    pole.position.set(px, 2.6, pz);
    const head = new Mesh(new BoxGeometry(0.42, 0.28, 0.42), new MeshStandardMaterial({ color: 0xfff1c9, emissive: 0xffe7b0, emissiveIntensity: 0.7 }));
    head.position.set(px, 4.3, pz);
    b.core.add(pole, head);
  }
  b.box(true, 'paver', 16, 0.08, 10, x, 0.08, portZ + 11);
  for (let s = 0; s < 5; s++) b.box(true, 'stone', 12, 0.14, 1.3, x, 0.1 + s * 0.12, portZ + 17 + s * 1.3);
  b.box(true, 'grass', 22, 0.12, 16, x, 0.08, portZ + 28);
  for (const ox of [-7, 7]) {
    const bed = new Mesh(new BoxGeometry(5.5, 0.12, 1.3), flowerMat);
    bed.position.set(x + ox, 0.16, portZ + 24);
    b.core.add(bed);
  }
  for (const [dx, dz] of [[-12, 22], [13, 26], [-16, 34], [15, 38]] as const) dogwood(b.core, bloomMat, x + dx, portZ + dz);

  b.box(true, 'paver', 10, 0.06, 24, x, 0.07, z + 32);
}

function framed(b: Builder, x: number, y: number, faceZ: number, w: number, h: number): void {
  const glassZ = faceZ + 0.1;
  const frameZ = faceZ + 0.16;
  b.box(true, 'pane', w, h, 0.05, x, y, glassZ);
  b.box(true, 'trim', w + 0.16, 0.07, 0.06, x, y + h / 2, frameZ);
  b.box(true, 'trim', w + 0.16, 0.07, 0.06, x, y - h / 2, frameZ);
  b.box(true, 'trim', 0.07, h, 0.06, x - w / 2, y, frameZ);
  b.box(true, 'trim', 0.07, h, 0.06, x + w / 2, y, frameZ);
  b.box(true, 'trim', 0.045, h * 0.92, 0.05, x, y, frameZ);
}

function triple(b: Builder, x: number, y: number, z: number): void {
  for (const ox of [-1.15, 0, 1.15]) framed(b, x + ox, y, z, 0.78, 1.65);
  b.box(true, 'stone', 4.1, 0.12, 0.16, x, y - 0.95, z + 0.08);
  b.box(true, 'stone', 4.1, 0.12, 0.16, x, y + 0.95, z + 0.08);
}

function gableFace(parent: Group, x: number, y: number, z: number, w: number, h: number): void {
  const geo = new BufferGeometry();
  const pos = new Float32Array([
    -w / 2, 0, 0, w / 2, 0, 0, 0, h, 0,
    w / 2, 0, 0.35, -w / 2, 0, 0.35, 0, h, 0.35,
  ]);
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const mesh = new Mesh(geo, new MeshStandardMaterial({ color: 0x7a4034, roughness: 0.86 }));
  mesh.position.set(x, y, z);
  parent.add(mesh);
}

function dogwood(parent: Group, bloom: MeshStandardMaterial, x: number, z: number): void {
  const bark = new MeshStandardMaterial({ color: 0x5a4636, roughness: 0.9 });
  const leaf = new MeshStandardMaterial({ color: 0x6f9a55, roughness: 0.75 });
  const trunk = new Mesh(new CylinderGeometry(0.07, 0.13, 2.2, 6), bark);
  trunk.position.set(x, 1.1, z);
  parent.add(trunk);
  const puffs: [number, number, number, number, MeshStandardMaterial][] = [
    [0.55, 0.15, 2.45, 0.05, bloom],
    [0.42, -0.45, 2.55, 0.2, leaf],
    [0.48, 0.4, 2.7, -0.15, bloom],
    [0.38, -0.1, 3.05, -0.25, leaf],
    [0.36, 0.25, 2.35, 0.4, bloom],
    [0.32, -0.35, 2.95, 0.35, leaf],
  ];
  for (const [r, dx, y, dz, mat] of puffs) {
    const puff = new Mesh(new SphereGeometry(r, 7, 6), mat);
    puff.position.set(x + dx, y, z + dz);
    parent.add(puff);
  }
}

function techLetters(b: Builder, x: number, y: number, z: number): void {
  const faces: [number, number, number][] = [
    [0, 4.7, 0],
    [0, -4.7, Math.PI],
    [4.7, 0, Math.PI / 2],
    [-4.7, 0, -Math.PI / 2],
  ];
  for (const [fx, fz, ry] of faces) {
    const rightX = Math.cos(ry);
    const rightZ = -Math.sin(ry);
    const outX = Math.sin(ry);
    const outZ = Math.cos(ry);
    const put = (w: number, h: number, ox: number, oy: number) => {
      b.box(true, 'gold', w, h, 0.22, x + fx + rightX * ox + outX * 0.2, y + oy, z + fz + rightZ * ox + outZ * 0.2, { ry });
    };
    put(0.85, 0.16, -1.55, 0.32);
    put(0.16, 0.7, -1.55, -0.08);
    put(0.16, 0.78, -0.7, 0);
    put(0.55, 0.14, -0.48, 0.32);
    put(0.5, 0.14, -0.5, 0);
    put(0.55, 0.14, -0.48, -0.32);
    put(0.16, 0.78, 0.35, 0);
    put(0.55, 0.14, 0.58, 0.32);
    put(0.55, 0.14, 0.58, -0.32);
    put(0.16, 0.78, 1.35, 0);
    put(0.16, 0.78, 1.85, 0);
    put(0.55, 0.14, 1.6, 0);
  }
}

function addHipRoof(parent: Group, mat: MeshStandardMaterial, x: number, y: number, z: number, w: number, d: number, rise: number): void {
  const hw = w / 2;
  const hd = d / 2;
  const rw = hw * 0.34;
  const sw = [-hw, 0, hd];
  const se = [hw, 0, hd];
  const ne = [hw, 0, -hd];
  const nw = [-hw, 0, -hd];
  const re = [rw, rise, 0];
  const wv = [-rw, rise, 0];
  const faces = [
    [sw, se, re, wv],
    [ne, nw, wv, re],
    [se, ne, re],
    [nw, sw, wv],
  ];
  const pos: number[] = [];
  const nrm: number[] = [];
  for (const face of faces) {
    const tri = face.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2];
    for (let i = 0; i < tri.length; i += 3) {
      const a = face[tri[i]];
      const b = face[tri[i + 1]];
      const c = face[tri[i + 2]];
      const ux = b[0] - a[0];
      const uy = b[1] - a[1];
      const uz = b[2] - a[2];
      const vx = c[0] - a[0];
      const vy = c[1] - a[1];
      const vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      if (ny < 0) {
        nx *= -1;
        ny *= -1;
        nz *= -1;
      }
      for (const p of [a, b, c]) {
        pos.push(p[0], p[1], p[2]);
        nrm.push(nx, ny, nz);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(nrm), 3));
  const mesh = new Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

function skiles(b: Builder): void {
  const p = A.skiles;
  const w = 49 / 0.58;
  const d = 33 / 0.58;
  const wing = w * 0.28;
  const bar = d * 0.34;
  b.box(true, 'brick', wing, 16, d, p.x - (w / 2 - wing / 2), 8, p.z, {}, true);
  b.box(true, 'brick', wing, 16, d, p.x + (w / 2 - wing / 2), 8, p.z, {}, true);
  b.box(true, 'brick', w, 16, bar, p.x, 8, p.z - (d / 2 - bar / 2), {}, true);
  b.box(true, 'concrete', w + 1, 0.6, bar + 1, p.x, 16.3, p.z - (d / 2 - bar / 2));
}

function academicComplex(b: Builder): void {
  const c = A.clough;
  const lib = A.library;
  const tower = A.crosland;
  const silver = new MeshStandardMaterial({ color: 0xd7dee6, metalness: 0.7, roughness: 0.28 });
  const cw = 32.5 / 0.58;
  const cd = 60.9 / 0.58;
  b.box(true, 'brick', cw, 22, cd, c.x, 11, c.z, {}, true);
  for (let i = -8; i <= 8; i++) {
    const zz = c.z + i * (cd / 18);
    for (const side of [-1, 1]) {
      const fin = new Mesh(new BoxGeometry(0.4, 16, 1.5), silver);
      fin.position.set(c.x + side * (cw / 2 + 0.3), 10, zz);
      b.core.add(fin);
      b.box(true, 'metal', 0.18, 0.14, 1.3, c.x + side * (cw / 2 + 0.4), 6.2, zz);
    }
  }
  b.box(true, 'pane', cw * 0.78, 14, 0.22, c.x, 8, c.z + cd / 2 - 0.2);
  const canopy = new Mesh(new BoxGeometry(cw + 2, 0.32, 16), silver);
  canopy.position.set(c.x, 20.4, c.z + cd / 2 + 4);
  canopy.castShadow = true;
  b.core.add(canopy);
  b.box(true, 'trim', cw + 0.6, 0.9, cd + 0.6, c.x, 22.4, c.z);
  b.box(true, 'grass', 14, 0.18, 26, c.x, 22.8, c.z - 6);
  b.cyl(true, 'leaf', 1.1, 1.1, 1.5, c.x - 3, 23.8, c.z - 4, {}, 6);
  b.cyl(true, 'leaf', 0.9, 0.9, 1.3, c.x + 4, 23.7, c.z + 2, {}, 6);
  b.box(true, 'brickDark', 10, 0.08, 16, c.x + 3, 23.1, c.z + 14, { rx: -0.18 });
  b.box(true, 'pane', 7, 2.4, 9, c.x - 5, 24, c.z + 12);
  b.box(true, 'concrete', 32, 0.12, 18, c.x, 0.1, c.z + 52);
  b.box(true, 'paver', 24, 0.05, 1.3, c.x, 0.18, c.z + 46);
  for (const side of [-1, 1]) {
    b.cyl(true, 'metal', 0.07, 0.09, 3.3, c.x + side * 9, 1.65, c.z + 54, {}, 6);
    b.box(true, 'emissive', 0.32, 0.16, 0.32, c.x + side * 9, 3.4, c.z + 54);
  }
  for (let i = 0; i < 5; i++) b.box(true, 'metal', 0.08, 0.65, 1.5, c.x - 5 + i * 0.55, 0.38, c.z + 49);
  placeSign(b.core, 'CLOUGH COMMONS', c.x, 10, c.z + cd / 2 + 0.4, 0, 12, 1.05, '#f7f4ee', '#6e322c');

  const lw = 39.5 / 0.58;
  const ld = 19.1 / 0.58;
  b.box(true, 'brick', 6, 16, ld, lib.x - (lw / 2 - 3), 8, lib.z, {}, true);
  b.box(true, 'brick', 6, 16, ld, lib.x + (lw / 2 - 3), 8, lib.z, {}, true);
  b.box(true, 'pane', lw * 0.72, 14, ld * 0.82, lib.x, 8, lib.z);
  for (const y of [4, 8, 12, 16]) b.box(true, 'concrete', lw, 0.4, ld, lib.x, y, lib.z);
  placeSign(b.core, 'PRICE GILBERT', lib.x, 4.2, lib.z + ld / 2 + 0.4, 0, 12, 0.9, '#f7f4ee', '#2a3036');

  const stories = 8;
  const th = stories * 3.5;
  const tw = 22.7 / 0.58;
  const td = 22.8 / 0.58;
  b.box(true, 'brick', tw * 0.22, th, td, tower.x - tw * 0.32, th / 2, tower.z, {}, true);
  b.box(true, 'brick', tw * 0.22, th, td, tower.x + tw * 0.32, th / 2, tower.z, {}, true);
  b.box(true, 'pane', tw * 0.5, th - 1, td * 0.72, tower.x, th / 2, tower.z);
  for (let f = 1; f <= stories; f++) b.box(true, 'trim', tw * 0.9, 0.28, td * 0.9, tower.x, f * 3.5, tower.z);
  b.box(true, 'trim', tw + 1, 0.28, td + 1, tower.x, th + 0.5, tower.z);
  for (let i = -2; i <= 2; i++) b.box(true, 'trim', 0.22, 1.6, td + 1, tower.x + i * (tw / 6), th + 1.5, tower.z);
  placeSign(b.core, 'CROSLAND TOWER', tower.x, 5.2, tower.z + td / 2 + 0.4, 0, 9, 0.85, '#f4efe4', '#6e322c');

  const midX = (lib.x + tower.x) / 2;
  const midZ = (lib.z + tower.z) / 2;
  const span = Math.max(12, Math.hypot(tower.x - lib.x, tower.z - lib.z) - 16);
  const yaw = Math.atan2(tower.x - lib.x, tower.z - lib.z);
  b.box(true, 'pane', 7, 6.2, span, midX, 11.2, midZ, { ry: yaw });
  b.box(true, 'trim', 7.4, 0.28, span + 1, midX, 8.2, midZ, { ry: yaw });
  b.box(true, 'trim', 7.4, 0.28, span + 1, midX, 14.4, midZ, { ry: yaw });
  for (let s = 0; s < 7; s++) b.box(true, 'stone', 10, 0.16, 1.25, midX, 0.12 + s * 0.16, midZ + 6 + s * 1.15, {}, true);
}

function klaus(b: Builder): void {
  const p = A.klaus;
  const w = 46.8 / 0.58;
  const d = 94.2 / 0.58;
  b.box(true, 'brick', w * 0.4, 22, d * 0.78, p.x - w * 0.28, 11, p.z, {}, true);
  b.box(true, 'brick', w * 0.4, 20, d * 0.78, p.x + w * 0.28, 10, p.z, {}, true);
  b.box(true, 'pane', w * 0.18, 16, 22, p.x, 9, p.z, {}, true);
  const arch = new Mesh(new TorusGeometry(7.5, 0.55, 8, 14, Math.PI), new MeshStandardMaterial({ color: 0xc5d6e2, metalness: 0.45, roughness: 0.22 }));
  arch.position.set(p.x, 16.5, p.z);
  b.core.add(arch);
  b.box(true, 'trim', w * 0.42, 0.4, 4, p.x, 18.2, p.z);
  b.box(true, 'sidewalk', w * 0.4, 0.2, d * 0.3, p.x, 0.2, p.z + d * 0.15);
}

function crc(b: Builder): void {
  const p = A.crc;
  const w = 92 / 0.58;
  const d = 65.7 / 0.58;
  b.box(true, 'glass', w, 18, d, p.x, 9, p.z, {}, true);
  b.box(true, 'water', w * 0.34, 0.35, d * 0.42, p.x + w * 0.18, 4.2, p.z);
  b.box(true, 'glass', w * 0.7, 10, 0.24, p.x, 7, p.z + d / 2);
  b.box(true, 'trim', w + 0.8, 0.5, d + 0.8, p.x, 20.3, p.z);
  placeSign(b.core, 'CRC', p.x, 12, p.z + d / 2 + 0.4, 0, 8, 1.5, '#003057', '#f4f0e6');
}

function stadium(b: Builder, mats: MaterialLib): void {
  const s = A.bobbyDodd;
  const sx = 90 / 51.6;
  const sz = 139.4 / 77.7;
  const fieldMat = new MeshStandardMaterial({ map: fieldTexture(), roughness: 0.86 });
  const field = new Mesh(new PlaneGeometry(48.8 * sx, 109.7 * sz), fieldMat);
  field.rotation.x = -Math.PI / 2;
  field.position.set(s.x, 0.12, s.z);
  field.receiveShadow = true;
  b.core.add(field);
  for (const end of [-1, 1]) {
    b.cyl(true, 'gold', 0.07, 0.07, 5.5, s.x - 2.2 * sx, 3.4, s.z + end * 50 * sz, {}, 6);
    b.cyl(true, 'gold', 0.07, 0.07, 5.5, s.x + 2.2 * sx, 3.4, s.z + end * 50 * sz, {}, 6);
    b.cyl(true, 'gold', 0.06, 0.06, 4.6, s.x, 3.1, s.z + end * 50 * sz, { rz: Math.PI / 2 }, 6);
    b.box(true, 'gold', 0.08, 1.2, 0.08, s.x, 0.6, s.z + end * 50 * sz);
  }
  for (const [dx, h, w] of [
    [-27, 1.5, 3.2],
    [-30.4, 2.8, 3.2],
    [-33.8, 4.2, 3.2],
    [-37.2, 5.6, 3.4],
  ] as const) {
    b.box(true, 'brickDark', w * sx, h, 100 * sz, s.x + dx * sx, h / 2, s.z, {}, true);
  }
  for (const [dx, h, w] of [
    [27, 1.5, 3.2],
    [30.4, 2.8, 3.2],
    [33.8, 4.2, 3.2],
  ] as const) {
    b.box(true, 'brickDark', w * sx, h, 100 * sz, s.x + dx * sx, h / 2, s.z, {}, true);
  }
  b.box(true, 'trim', 16 * sx, 0.7, 108 * sz, s.x - 46 * sx, 12.4, s.z);
  for (let i = -8; i <= 8; i++) b.box(true, 'trim', 14 * sx, 0.16, 0.4, s.x - 46 * sx, 11.9, s.z + i * 6 * sz);
  for (let i = -6; i <= 6; i++) {
    const zz = s.z + i * 8 * sz;
    b.box(true, 'cloth', 0.22, 5.4, 0.22, s.x - 50 * sx, 9.4, zz);
    b.box(true, 'cloth', 0.16, 4.8, 0.16, s.x - 46 * sx, 10.2, zz, { rz: 0.7 });
    b.box(true, 'cloth', 0.16, 4.8, 0.16, s.x - 46 * sx, 10.2, zz + 2.2 * sz, { rz: -0.7 });
  }
  for (const oz of [-36, 0, 36]) {
    b.box(true, 'brick', 6 * sx, 18, 8 * sz, s.x - 50 * sx, 9, s.z + oz * sz, {}, true);
    b.box(true, 'cloth', 5.2 * sx, 0.35, 7.2 * sz, s.x - 50 * sx, 6.2, s.z + oz * sz);
    b.box(true, 'cloth', 5.2 * sx, 0.35, 7.2 * sz, s.x - 50 * sx, 10.4, s.z + oz * sz);
    b.box(true, 'glass', 3.2, 6, 0.2, s.x - 53.2 * sx, 8, s.z + oz * sz);
  }
  b.box(true, 'emissive', 4.2, 7, 0.25, s.x - 53.4 * sx, 16, s.z);
  placeSign(b.core, 'CALLAWAY PLAZA', s.x - 54 * sx, 11.2, s.z, Math.PI / 2, 8, 1.1, '#f4efe4', '#0c2340');
  b.box(true, 'trim', 36 * sx, 8, 10 * sz, s.x, 8, s.z + 62 * sz, {}, true);
  b.box(true, 'emissive', 16 * sx, 4.2, 0.3, s.x, 13.5, s.z + 67.2 * sz);
  b.box(true, 'gold', 4 * sx, 4.2, 0.35, s.x - 11 * sx, 13.5, s.z + 67.3 * sz);
  b.box(true, 'gold', 4 * sx, 4.2, 0.35, s.x + 11 * sx, 13.5, s.z + 67.3 * sz);
  placeSign(b.core, 'BOBBY DODD STADIUM', s.x, 10.2, s.z + 67.4 * sz, 0, 18, 1.15, '#0c2340', '#f7f4ee');
  placeSign(b.core, 'HYUNDAI FIELD', s.x, 8.6, s.z + 67.5 * sz, 0, 12, 0.8, '#e6c15a', '#0c2340');
  for (const side of [-1, 1]) {
    b.box(true, 'brickDark', 22 * sx, 4, 8 * sz, s.x - 16 * sx, 2.2, s.z + side * 58 * sz, {}, true);
    b.box(true, 'trim', 18 * sx, 3, 6 * sz, s.x + 18 * sx, 5.5, s.z + side * 58 * sz);
  }
  void mats;
}

function palomaWest(b: Builder): void {
  const a = A.paloma1;
  const c = A.paloma2;
  const midX = (a.x + c.x) / 2;
  const midZ = (a.z + c.z) / 2;
  const yaw1 = (47 * Math.PI) / 180;
  const yaw2 = (-138 * Math.PI) / 180;
  const w1 = 44.8 / 0.58;
  const d1 = 32.8 / 0.58;
  const w2 = 32.4 / 0.58;
  const d2 = 28.3 / 0.58;
  b.box(true, 'brickDark', w1, 18, d1, a.x, 9, a.z, { ry: yaw1 }, true);
  b.box(true, 'stucco', w2, 16, d2, c.x, 8, c.z, { ry: yaw2 }, true);
  b.box(true, 'pane', w1 * 0.7, 4.2, 0.16, a.x, 2.4, a.z, { ry: yaw1 });
  b.box(true, 'pane', w2 * 0.7, 3.6, 0.16, c.x, 2.2, c.z, { ry: yaw2 });
  b.box(true, 'gold', 14, 0.2, 0.2, midX, 3.4, midZ);
  placeSign(b.core, 'PALOMA WEST MIDTOWN', midX, 4.6, midZ + 8, 0, 16, 1.2, '#f0d78c', '#1c1e22');
}

function paloma(b: Builder): void {
  const a = A.paloma1;
  const c = A.paloma2;
  blockApt(b, a.x, a.z, 34, 22, 20);
  blockApt(b, c.x, c.z, 28, 16, 16);
  b.box(false, 'sidewalk', 24, 0.15, 18, (a.x + c.x) / 2, 0.12, (a.z + c.z) / 2);
  placeSign(b.core, 'PALOMA', a.x + 8, 16, a.z + 12, 0.6, 12, 2.2, GOLD, '#1a1d22', true);
}

function blockApt(b: Builder, x: number, z: number, w: number, d: number, h: number): void {
  b.box(true, 'brick', w, h, d, x, h / 2, z, {}, true);
  b.box(true, 'glass', w - 2, 4, d + 0.4, x, 2.2, z);
  b.box(true, 'metal', w + 0.6, 1.2, d + 0.6, x, h + 0.4, z);
  for (let f = 1; f <= 4; f++) b.box(true, 'trim', w * 0.45, 0.16, 1.4, x, f * 3.1, z + d / 2 + 0.4);
}

function techSquare(b: Builder): void {
  glassTower(b, true, A.scheller.x, A.scheller.z, 46, 28, 30);
  glassTower(b, true, A.schellerTower.x, A.schellerTower.z, 26, 26, 78);
  glassTower(b, true, A.coda.x + 8, A.coda.z, 38, 36, 96);
  b.box(true, 'brick', 34, 40, 22, A.gtHotel.x, 20, A.gtHotel.z, {}, true);
  b.box(true, 'glass', 36, 8, 24, A.gtHotel.x, 4, A.gtHotel.z + 2);
  placeSign(b.core, 'TECH SQUARE', A.scheller.x, 6, A.scheller.z + 20, 0, 8, 1.5, NAVY, GOLD);
  placeSign(b.core, 'GT HOTEL', A.gtHotel.x, 8, A.gtHotel.z + 14, 0, 6, 1.3, GOLD, NAVY);
}

function spire(b: Builder): void {
  const p = A.spire;
  b.box(true, 'glass', 32, 170, 32, p.x, 85, p.z, {}, true);
  b.box(true, 'gold', 34, 8, 34, p.x, 168, p.z);
  b.cyl(true, 'metal', 0.3, 6, 48, p.x, 196, p.z, {}, 4);
}

function downtown(b: Builder): void {
  const park = A.centennial;
  b.box(false, 'grass', 90, 0.2, 70, park.x, 0.12, park.z);
  b.cyl(false, 'water', 8, 8, 0.4, park.x, 0.4, park.z, {}, 16);
  b.cyl(false, 'stone', 9, 9, 0.8, park.x, 0.5, park.z, {}, 16);
  ferris(b, A.skyview.x, A.skyview.z);
  const w = A.westin;
  b.cyl(false, 'glass', 14, 16, 150, w.x, 75, w.z, {}, 16, true);
  b.cyl(false, 'metal', 15, 15, 6, w.x, 152, w.z, {}, 16);
  b.box(false, 'gold', 8, 10, 8, w.x, 160, w.z);
  const st = A.benz;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.box(false, 'metal', 18, 16, 28, st.x + Math.cos(a) * 62, 8, st.z + Math.sin(a) * 78, { ry: -a }, true);
    b.box(false, 'trim', 16, 0.4, 34, st.x + Math.cos(a) * 40, 22, st.z + Math.sin(a) * 48, { rx: 0.5, ry: -a });
  }
  b.box(false, 'grass', 48, 0.25, 100, st.x, 0.2, st.z);
  for (let i = -3; i <= 4; i++) {
    for (let j = -1; j <= 3; j++) {
      const x = w.x - 180 + i * 52;
      const z = park.z - 40 + j * 58;
      if (Math.hypot(x - park.x, z - park.z) < 70) continue;
      if (Math.hypot(x - st.x, z - st.z) < 90) continue;
      if (Math.hypot(x - w.x, z - w.z) < 30) continue;
      const h = 28 + ((Math.abs(i * 5 + j * 3) * 17) % 90);
      glassTower(b, false, x, z, 28, 24, h);
    }
  }
}

function ferris(b: Builder, x: number, z: number): void {
  const root = new Group();
  root.position.set(x, 0, z);
  const spin = new Group();
  spin.position.y = 30;
  const rim = new Mesh(new TorusGeometry(24, 0.45, 8, 28), new MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.8, roughness: 0.3 }));
  rim.rotation.y = Math.PI / 2;
  spin.add(rim);
  const cabs: Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spoke = new Mesh(new BoxGeometry(0.35, 48, 0.35), new MeshStandardMaterial({ color: 0x8a9098, metalness: 0.6, roughness: 0.35 }));
    spoke.rotation.x = a;
    spin.add(spoke);
    const cab = new Mesh(new BoxGeometry(2.4, 1.8, 2.2), new MeshStandardMaterial({ color: i % 2 ? 0xe6c15a : 0x003057 }));
    cab.position.set(0, Math.cos(a) * 24, Math.sin(a) * 24);
    cab.rotation.y = Math.PI / 2;
    spin.add(cab);
    cabs.push(cab);
  }
  root.add(spin);
  const legMat = new MeshStandardMaterial({ color: 0x33383f, metalness: 0.6, roughness: 0.4 });
  for (const s of [-1, 1]) {
    const leg = new Mesh(new PlaneGeometry(1.2, 34), legMat);
    leg.position.set(0, 16, s * 10);
    leg.rotation.x = s * 0.25;
    root.add(leg);
  }
  b.outer.add(root);
  b.tickers.push((dt) => {
    spin.rotation.x += dt * 0.22;
    for (const c of cabs) c.rotation.x = -spin.rotation.x;
  });
}

function buckhead(b: Builder): void {
  const p = A.buckhead;
  const heights = [70, 120, 90, 150, 80, 110, 64];
  heights.forEach((h, i) => {
    const a = (i / heights.length) * Math.PI * 2;
    glassTower(b, false, p.x + Math.cos(a) * 48, p.z + Math.sin(a) * 40, 22, 20, h);
  });
  b.box(false, 'stone', 70, 14, 40, p.x, 7, p.z + 70, {}, true);
  placeSign(b.outer, 'LENOX PLAZA', p.x, 12, p.z + 92, 0, 12, 1.8, NAVY, GOLD);
  addRoad(
    b,
    flat([
      { x: p.x - 80, z: p.z },
      { x: p.x + 80, z: p.z },
    ]),
    { width: 18, kind: 'avenue' },
  );
}

function emory(b: Builder): void {
  const p = A.emory;
  const spots = [
    [0, -34],
    [0, 34],
    [-40, 0],
    [40, 0],
  ];
  for (const [ox, oz] of spots) {
    b.box(false, 'marble', 28, 14, 16, p.x + ox, 7, p.z + oz, {}, true);
    b.box(false, 'terracotta', 30, 3, 18, p.x + ox, 16, p.z + oz);
  }
  b.cyl(false, 'marble', 8, 8, 10, p.x, 5, p.z, {}, 12, true);
  b.cyl(false, 'terracotta', 0.5, 9, 6, p.x, 13, p.z, {}, 12);
  b.box(false, 'grass', 36, 0.2, 24, p.x, 0.15, p.z);
  placeSign(b.outer, 'EMORY QUAD', p.x + 22, 3.4, p.z + 22, 0.8, 7, 1.3, '#6b2b22', '#f7f4ee');
}

function duluth(b: Builder): void {
  const p = A.duluth;
  b.box(false, 'asphalt', 130, 0.12, 70, p.x + 10, 0.08, p.z + 28);
  for (let i = -2; i <= 2; i++) {
    b.box(false, 'metal', 1.1, 0.9, 0.7, p.x - 30 + i * 2.2, 0.5, p.z + 18);
  }
  b.box(false, 'trim', 52, 16, 36, p.x - 22, 8, p.z - 6, {}, true);
  b.box(false, 'glass', 36, 6, 1.2, p.x - 22, 4, p.z + 12.4);
  b.box(false, 'metal', 40, 0.4, 8, p.x - 22, 7.2, p.z + 16);
  placeSign(b.outer, 'H MART', p.x - 22, 14.2, p.z + 13, 0, 16, 3.2, '#ffffff', '#e10600', true);
  placeSign(b.outer, 'DULUTH', p.x - 22, 10.6, p.z + 13.2, 0, 8, 1.3, '#e10600', '#ffffff');
  placeSign(b.outer, 'H MART', p.x - 8, 17.4, p.z - 6, Math.PI / 2, 10, 2.2, '#ffffff', '#e10600', true);

  const pink = new MeshStandardMaterial({ color: 0xffb7d5, roughness: 0.55, emissive: 0xff8fb8, emissiveIntensity: 0.18 });
  const booth = new Mesh(new BoxGeometry(16, 8, 12), pink);
  booth.position.set(p.x + 22, 4, p.z - 4);
  booth.castShadow = true;
  b.outer.add(booth);
  b.colliders.push({ x: p.x + 22, y: 4, z: p.z - 4, hx: 8, hy: 4, hz: 6, rx: 0, ry: 0, rz: 0 });
  b.box(false, 'glass', 10, 4.2, 0.3, p.x + 22, 3.2, p.z + 2.2);
  b.box(false, 'emissive', 7, 2.4, 0.2, p.x + 22, 3.4, p.z + 2.35);
  placeSign(b.outer, '인생네컷 · LIFE4CUT', p.x + 22, 9.4, p.z + 2.4, 0, 14, 1.8, '#ff4f93', '#fff6fb', true);

  const shops = [
    ['K-BAKERY', 40, '#ffd24a'],
    ['K-BBQ', 58, '#ff4d2e'],
    ['BOBA & CAFE', 76, '#7d5cff'],
    ['KFC', 94, '#ff7a18'],
    ['NORAEBANG', 112, '#3ddc97'],
  ] as const;
  for (const [name, ox, col] of shops) {
    b.box(false, 'concrete', 16, 7, 12, p.x + ox, 3.5, p.z - 2, {}, true);
    b.box(false, 'glass', 10, 2.8, 0.25, p.x + ox, 2.6, p.z + 4.1);
    placeSign(b.outer, name, p.x + ox, 7.6, p.z + 4.3, 0, 9, 1.35, col, '#16141c', true);
  }
  placeSign(b.outer, 'DULUTH K-TOWN', p.x + 20, 4.2, p.z + 48, 0, 14, 2, GOLD, NAVY, true);
  addRoad(b, flat([{ x: p.x - 80, z: p.z + 36 }, { x: p.x + 140, z: p.z + 36 }]), { width: 16, kind: 'avenue' });
}

function airport(b: Builder, mats: MaterialLib): void {
  const p = A.atl;
  b.box(false, 'asphalt', 980, 0.1, 46, p.x, 0.08, p.z - 150);
  b.box(false, 'asphalt', 860, 0.1, 46, p.x + 40, 0.08, p.z + 170);
  b.box(false, 'lineWhite', 900, 0.04, 0.6, p.x, 0.14, p.z - 150);
  b.box(false, 'concrete', 160, 14, 28, p.x, 7, p.z, {}, true);
  b.box(false, 'glass', 120, 8, 8, p.x, 8, p.z + 16);
  b.cyl(false, 'concrete', 4, 6, 48, p.x + 50, 24, p.z + 24, {}, 8, true);
  b.cyl(false, 'glass', 7, 7, 4, p.x + 50, 50, p.z + 24, {}, 8);
  placeJet(b.outer, mats, p.x - 34, p.z + 18, -Math.PI / 2);
  placeSign(b.outer, 'ATL', p.x - 20, 12, p.z + 20, 0, 8, 2.4, NAVY, GOLD, true);
  b.box(false, 'gold', 6, 0.08, 4, p.x - 36, 0.15, p.z + 8);
}

function studentCenter(b: Builder, x: number, z: number): void {
  const camp = campanileAt();
  const charcoal = new MeshStandardMaterial({ color: 0x3a4046, roughness: 0.48, metalness: 0.62 });
  const soffit = new MeshStandardMaterial({ color: 0xffe0ad, emissive: 0xffd18a, emissiveIntensity: 0.55 });
  const W = 54.4 / 0.58;
  const D = 53.9 / 0.58;
  b.box(true, 'concrete', W + 6, 0.18, D + 4, x, 0.12, z);
  b.box(true, 'paver', W * 0.7, 0.05, 1.6, x, 0.22, z);
  b.box(true, 'paver', 1.6, 0.05, D * 0.55, x, 0.22, z);
  for (let s = 0; s < 4; s++) b.box(true, 'concrete', 16 - s * 1.2, 0.2, 1.3, x + 8, 0.22 + s * 0.18, z + 14 + s * 1.15);
  b.box(true, 'brickDark', 4.4, 0.32, 4.4, camp.x, 0.28, camp.z);
  b.box(true, 'brickDark', 3.3, 0.28, 3.3, camp.x, 0.55, camp.z);
  b.cyl(true, 'steel', 0.95, 1.25, 7, camp.x, 4.1, camp.z, {}, 8, true);
  b.cyl(true, 'steel', 0.42, 0.9, 11, camp.x, 12.4, camp.z, {}, 8);
  b.cyl(true, 'steel', 0.08, 0.38, 10, camp.x, 22.2, camp.z, {}, 6);
  b.cyl(true, 'gold', 0.04, 0.08, 1.6, camp.x, 27.6, camp.z, {}, 6);
  b.box(true, 'brick', W, 13, D, x, 6.5, z, {}, true);
  b.box(true, 'pane', 22, 16, 14, x + 6, 8, z - 2);
  b.box(true, 'concrete', W + 1.2, 0.4, D + 1.2, x, 13.2, z);
  b.box(true, 'pane', W * 0.62, 2.8, 0.16, x, 2.1, z + D / 2);
  b.box(true, 'pane', W * 0.5, 1.15, 0.12, x, 6.2, z + D / 2);
  b.box(true, 'pane', W * 0.5, 1.15, 0.12, x, 10.4, z + D / 2);
  placeSign(b.core, 'JOHN LEWIS STUDENT CENTER', x, 3.5, z + D / 2 + 0.4, 0, 16, 0.7, '#f7f4ee', '#6e322c');
  const west = new Mesh(new BoxGeometry(W * 0.28, 12, D * 0.42), charcoal);
  west.position.set(x - W * 0.22, 6.2, z);
  west.castShadow = true;
  b.core.add(west);
  b.colliders.push({ x: x - W * 0.22, y: 6.2, z, hx: (W * 0.28) / 2, hy: 6, hz: (D * 0.42) / 2, rx: 0, ry: 0, rz: 0 });
  for (let i = -5; i <= 5; i++) {
    const rib = new Mesh(new BoxGeometry(0.16, 11.2, 0.28), charcoal);
    rib.position.set(x - 18 + i * 1.35, 6.4, z + 8.15);
    b.core.add(rib);
  }
  b.box(true, 'pane', 12, 7.5, 0.16, x - 18, 6.2, z + 8.3);
  b.box(true, 'pane', 10, 3.2, 0.14, x - 22, 1.8, z + 6.5);
  const glow = new Mesh(new BoxGeometry(9, 0.18, 7), soffit);
  glow.position.set(x - 22, 5.15, z + 5);
  b.core.add(glow);
  for (let s = 0; s < 6; s++) b.box(true, 'concrete', 2.4, 0.16, 0.7, x - 20, 0.25 + s * 0.42, z + 3.2 + s * 0.55);
  b.box(true, 'trim', 0.08, 1.1, 4.5, x - 18.6, 3.6, z + 4.5);
  for (const [lx, lz] of [
    [x - 2, z + 16],
    [x + 12, z + 16],
    [x + 20, z + 6],
  ] as const) {
    b.cyl(true, 'metal', 0.06, 0.08, 3.4, lx, 1.7, lz, {}, 6);
    b.box(true, 'emissive', 0.32, 0.18, 0.32, lx, 3.5, lz);
  }
}

function area2Deck(b: Builder, x: number, z: number): void {
  const w = 69.7 / 0.58;
  const d = 64.8 / 0.58;
  const levels = 5;
  const levelH = 3.05;
  const top = levels * levelH;
  for (let i = 0; i < levels; i++) b.box(true, 'concrete', w, 0.28, d, x, 0.22 + i * levelH, z);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
    [0, -1],
    [0, 1],
  ] as const) {
    b.box(true, 'concrete', 0.7, top, 0.7, x + sx * (w / 2 - 1.3), top / 2, z + sz * (d / 2 - 1.3));
  }
  b.colliders.push({ x, y: top / 2, z, hx: w / 2, hy: top / 2, hz: d / 2, rx: 0, ry: 0, rz: 0 });
  for (let i = -4; i <= 4; i++) b.box(true, 'lineWhite', 0.1, 0.03, d * 0.86, x + i * 3.1, 0.16, z);
  placeSign(b.core, 'AREA 2  ·  W02', x, 4.4, z + d / 2 + 0.3, 0, 10, 1.15, '#f0d78c', '#003057');
}

function campusDetail(b: Builder): void {
  const hill = A.techTower;
  b.box(true, 'grass', 26, 0.16, 8, hill.x, 0.1, hill.z + 28);
  b.box(true, 'grass', 20, 0.18, 6, hill.x, 0.22, hill.z + 22);
  b.box(true, 'stone', 14, 0.14, 5, hill.x, 0.32, hill.z + 18);
  const sc = studentCenterAt();
  studentCenter(b, sc.x, sc.z);
  area2Deck(b, area2DeckAt().x, area2DeckAt().z);
  palomaWest(b);
  placeSign(b.core, '5TH ST BRIDGE', 360, 9, ll(33.77645, -84.3948).z, Math.PI / 2, 8, 1.3, '#fff', '#1d6b3a');
  placeSign(b.core, 'STINGER', A.techTower.x + 28, 3.1, ll(33.77115, -84.3948).z - 8, 0, 5, 1.1, '#f0d78c', '#003057');
  placeSign(b.core, 'GRANT FIELD', A.bobbyDodd.x, 3.2, A.bobbyDodd.z + 78, 0, 8, 1.3, '#003057', '#e6c15a');
  for (let i = 0; i < 6; i++) {
    b.box(true, 'trim', 1.4, 0.45, 0.45, A.techTower.x - 16, 0.5, A.techTower.z + 40 + i * 6);
    b.box(true, 'metal', 1.2, 0.5, 0.15, A.techTower.x + 22, 0.4, A.techTower.z + 38 + i * 5);
  }
  b.box(true, 'concrete', 40, 1.2, 16, A.clough.x, 22.6, A.clough.z);
}

function glassTower(b: Builder, core: boolean, x: number, z: number, w: number, d: number, h: number): void {
  b.box(core, 'concrete', w + 2, 4, d + 2, x, 2, z);
  b.box(core, 'glass', w, Math.max(6, h - 4), d, x, 4 + Math.max(6, h - 4) / 2, z, {}, true);
  b.box(core, 'metal', w + 0.7, 2, d + 0.7, x, h + 0.8, z);
}
