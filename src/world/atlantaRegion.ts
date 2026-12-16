import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  ShaderMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { placeSign } from './dress';
import type { MatId } from '../core/Materials';
import { CAMPUS_SCALE, unscaled } from './flags';
import type { Builder } from './geom';
import type { GtLandmark } from './gtLandmarks';
import { tree } from './props';
import { fillDistricts } from './atlantaFill';
import { addRoad, flat } from './roads';
import type { Marker, Plot, RoadLine } from './types';

const S = CAMPUS_SCALE;
const GOLD = '#f0d78c';
const HORIZON = new Color('#d5e0ea');
const GRASS = new Color('#3d5a34');

/** Compact metres. Clockwise, city inside. Control points only; the mesh meanders between them. */
export const RIVER: [number, number][] = [
  [1580, -1680],
  [1380, -1860],
  [1160, -1700],
  [960, -1840],
  [740, -1660],
  [520, -1820],
  [300, -1680],
  [80, -1800],
  [-140, -1640],
  [-360, -1780],
  [-580, -1600],
  [-800, -1720],
  [-1020, -1500],
  [-1180, -1280],
  [-1320, -1040],
  [-1460, -800],
  [-1520, -520],
  [-1580, -220],
  [-1500, 80],
  [-1560, 360],
  [-1460, 640],
  [-1320, 900],
  [-1120, 1180],
  [-900, 1420],
  [-640, 1600],
  [-360, 1740],
  [-80, 1680],
  [200, 1820],
  [480, 1720],
  [760, 1840],
  [1040, 1700],
  [1280, 1560],
  [1500, 1320],
  [1680, 1060],
  [1820, 760],
  [1900, 440],
  [1840, 120],
  [1920, -180],
  [1800, -480],
  [1860, -820],
  [1720, -1120],
  [1760, -1420],
  [1580, -1680],
];
const LAKE = { x: 1380, z: -1960, r: 280 };
const CREEK: [number, number][] = [
  [1180, -280],
  [980, -420],
  [760, -520],
  [520, -640],
  [280, -760],
  [40, -900],
  [-200, -1040],
  [-440, -1160],
  [-680, -1280],
];

type RiverSample = {
  x: number;
  z: number;
  nx: number;
  nz: number;
  tx: number;
  tz: number;
  half: number;
  dist: number;
};

type RiverBridge = {
  name: string;
  x: number;
  z: number;
  nx: number;
  nz: number;
  len: number;
  wid: number;
};

let riverCache: RiverSample[] | null = null;
let bridgeCache: RiverBridge[] | null = null;

function smoothClosed(src: [number, number][], step: number, meander: number): RiverSample[] {
  const ring = src.slice(0, -1);
  const dense: [number, number][] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.round(len / step));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  const arcAt = [0];
  for (let i = 1; i < dense.length; i++) {
    arcAt.push(arcAt[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  }
  const waved = dense.map((p, i) => {
    const prev = dense[(i - 1 + dense.length) % dense.length];
    const next = dense[(i + 1) % dense.length];
    let dx = next[0] - prev[0];
    let dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    const nx = dz / len;
    const nz = -dx / len;
    const arc = arcAt[i];
    const bend =
      Math.sin(arc * 0.018) * meander +
      Math.sin(arc * 0.046 + 0.7) * meander * 0.55 +
      Math.sin(arc * 0.011 + 1.4) * meander * 0.35;
    return [p[0] + nx * bend, p[1] + nz * bend] as [number, number];
  });
  const out: RiverSample[] = [];
  let dist = 0;
  for (let i = 0; i < waved.length; i++) {
    const prev = waved[(i - 1 + waved.length) % waved.length];
    const next = waved[(i + 1) % waved.length];
    let dx = next[0] - prev[0];
    let dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    if (i > 0) dist += Math.hypot(waved[i][0] - waved[i - 1][0], waved[i][1] - waved[i - 1][1]);
    const half = 118 + Math.sin(dist * 0.02 + 0.5) * 36 + Math.sin(dist * 0.049) * 16;
    out.push({
      x: waved[i][0],
      z: waved[i][1],
      nx: dz,
      nz: -dx,
      tx: dx,
      tz: dz,
      half: Math.max(88, half),
      dist,
    });
  }
  return out;
}

function riverSamples(): RiverSample[] {
  if (!riverCache) riverCache = smoothClosed(RIVER, 26, 62);
  return riverCache;
}

function riverBridges(): RiverBridge[] {
  if (bridgeCache) return bridgeCache;
  const pts = riverSamples();
  const want: [string, number, number][] = [
    ['I-75', -1380, -620],
    ['I-285', -1100, -1240],
    ['GA-400', 220, -1720],
    ['I-85', 1080, -1760],
  ];
  bridgeCache = want.map(([name, x, z]) => {
    let best = pts[0];
    let bd = Infinity;
    for (const p of pts) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return { name, x: best.x, z: best.z, nx: best.nx, nz: best.nz, len: best.half * 2 + 120, wid: 18 };
  });
  return bridgeCache;
}

function onBridge(x: number, z: number): boolean {
  for (const bridge of riverBridges()) {
    const dx = x - bridge.x;
    const dz = z - bridge.z;
    const across = dx * bridge.nx + dz * bridge.nz;
    const along = dx * bridge.nz - dz * bridge.nx;
    if (Math.abs(across) < bridge.len * 0.5 && Math.abs(along) < bridge.wid * 0.55) return true;
  }
  return false;
}

function closestBank(x: number, z: number): { d: number; x: number; z: number; nx: number; nz: number; half: number } {
  const pts = riverSamples();
  let best = { d: Infinity, x, z, nx: 0, nz: 1, half: 70 };
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len2));
    const px = a.x + dx * t;
    const pz = a.z + dz * t;
    const dist = Math.hypot(x - px, z - pz);
    if (dist < best.d) {
      best = { d: dist, x: px, z: pz, nx: a.nx, nz: a.nz, half: a.half + (b.half - a.half) * t };
    }
  }
  return best;
}

function insideRing(x: number, z: number): boolean {
  const pts = riverSamples();
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const zi = pts[i].z;
    const xj = pts[j].x;
    const zj = pts[j].z;
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / ((zj - zi) || 1e-6) + xi) c = !c;
  }
  return c;
}

function lakeRadius(angle: number): number {
  return LAKE.r * (0.78 + 0.14 * Math.sin(angle * 3) + 0.08 * Math.sin(angle * 5 + 1.1) + 0.05 * Math.cos(angle * 2));
}

/** Pull a play-space point out of the perimeter river or Lake Lanier. Bridges stay dry. */
export function pullFromRiver(x: number, z: number): { x: number; z: number } | null {
  if (onBridge(x, z)) return null;
  const ldx = x - LAKE.x;
  const ldz = z - LAKE.z;
  const ld = Math.hypot(ldx, ldz);
  const shore = lakeRadius(Math.atan2(ldz, ldx));
  if (ld < shore - 6) {
    const scale = (shore + 10) / (ld || 1);
    return { x: LAKE.x + ldx * scale, z: LAKE.z + ldz * scale };
  }
  const hit = closestBank(x, z);
  if (!insideRing(x, z) || hit.d < hit.half) {
    const dist = hit.half + 14;
    return { x: hit.x + hit.nx * dist, z: hit.z + hit.nz * dist };
  }
  return null;
}

type Kind =
  | 'spire'
  | 'crown'
  | 'glass'
  | 'brick'
  | 'round'
  | 'dome'
  | 'bowl'
  | 'arena'
  | 'park'
  | 'museum'
  | 'house'
  | 'mall'
  | 'varsity'
  | 'theatre'
  | 'coke'
  | 'aqua'
  | 'station'
  | 'hangar'
  | 'quarry'
  | 'bridge'
  | 'ferris';

type Lm = {
  id: string;
  name: string;
  district: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  kind: Kind;
  r?: number;
};

/** Compact-metre centres. Famous silhouettes, one gold label each. */
const LANDMARKS: Lm[] = [
  { id: 'boa', name: 'Bank of America Plaza', district: 'Midtown', x: 690, z: -40, w: 28, d: 28, h: 168, kind: 'spire', r: 36 },
  { id: 'atlantic-ctr', name: 'One Atlantic Center', district: 'Midtown', x: 630, z: -110, w: 26, d: 26, h: 132, kind: 'crown', r: 32 },
  { id: 'symphony', name: '1180 Peachtree', district: 'Midtown', x: 740, z: -150, w: 24, d: 24, h: 118, kind: 'glass', r: 30 },
  { id: 'promenade', name: 'Promenade II', district: 'Midtown', x: 780, z: -70, w: 26, d: 22, h: 108, kind: 'glass', r: 28 },
  { id: 'ncr', name: 'NCR HQ', district: 'Midtown', x: 560, z: -20, w: 32, d: 22, h: 64, kind: 'glass', r: 26 },
  { id: 'coda', name: 'Coda', district: 'Tech Square', x: 500, z: -55, w: 22, d: 22, h: 78, kind: 'glass', r: 26 },
  { id: 'tech-square', name: 'Tech Square', district: 'Tech Square', x: 470, z: 8, w: 30, d: 20, h: 34, kind: 'glass', r: 24 },
  { id: 'gt-hotel', name: 'GT Hotel', district: 'Tech Square', x: 530, z: 36, w: 26, d: 18, h: 42, kind: 'brick', r: 22 },
  { id: 'fox', name: 'Fox Theatre', district: 'Midtown', x: 660, z: 175, w: 28, d: 22, h: 24, kind: 'theatre', r: 24 },
  { id: 'high', name: 'High Museum', district: 'Midtown', x: 800, z: -190, w: 36, d: 22, h: 18, kind: 'museum', r: 26 },
  { id: 'piedmont', name: 'Piedmont Park', district: 'Midtown', x: 920, z: -80, w: 90, d: 70, h: 0.2, kind: 'park', r: 40 },
  { id: 'clara', name: 'Lake Clara Meer', district: 'Midtown', x: 950, z: -30, w: 28, d: 18, h: 0.3, kind: 'quarry', r: 22 },
  { id: 'garden', name: 'Atlanta Botanical Garden', district: 'Midtown', x: 980, z: -180, w: 36, d: 28, h: 8, kind: 'park', r: 28 },
  { id: 'colony', name: 'Colony Square', district: 'Midtown', x: 720, z: -170, w: 28, d: 24, h: 72, kind: 'glass', r: 26 },
  { id: 'mitchell', name: 'Margaret Mitchell House', district: 'Midtown', x: 640, z: -8, w: 16, d: 12, h: 12, kind: 'house', r: 18 },
  { id: 'varsity', name: 'The Varsity', district: 'Tech Square', x: 262, z: 38, w: 34, d: 22, h: 8, kind: 'varsity', r: 22 },
  { id: 'bridge-5', name: '5th St Bridge', district: 'Tech Square', x: 360, z: -291, w: 16, d: 110, h: 1.2, kind: 'bridge', r: 20 },
  { id: 'bridge-10', name: '10th St Bridge', district: 'Tech Square', x: 360, z: -591, w: 16, d: 110, h: 1.2, kind: 'bridge', r: 20 },
  { id: 'bridge-na', name: 'North Ave Bridge', district: 'Tech Square', x: 360, z: 71, w: 16, d: 110, h: 1.2, kind: 'bridge', r: 20 },
  { id: 'benz', name: 'Mercedes-Benz Stadium', district: 'Downtown', x: 40, z: 470, w: 70, d: 62, h: 28, kind: 'bowl', r: 40 },
  { id: 'statefarm', name: 'State Farm Arena', district: 'Downtown', x: 140, z: 450, w: 48, d: 42, h: 24, kind: 'arena', r: 30 },
  { id: 'cnn', name: 'CNN Center', district: 'Downtown', x: 190, z: 520, w: 40, d: 28, h: 32, kind: 'brick', r: 26 },
  { id: 'centennial', name: 'Centennial Olympic Park', district: 'Downtown', x: 240, z: 430, w: 70, d: 52, h: 0.2, kind: 'park', r: 36 },
  { id: 'skyview', name: 'SkyView', district: 'Downtown', x: 250, z: 490, w: 16, d: 8, h: 32, kind: 'ferris', r: 18 },
  { id: 'aquarium', name: 'Georgia Aquarium', district: 'Downtown', x: 300, z: 400, w: 48, d: 32, h: 18, kind: 'aqua', r: 28 },
  { id: 'coke-world', name: 'World of Coca-Cola', district: 'Downtown', x: 340, z: 415, w: 28, d: 22, h: 16, kind: 'coke', r: 22 },
  { id: 'ncchr', name: 'Center for Civil and Human Rights', district: 'Downtown', x: 270, z: 500, w: 24, d: 18, h: 16, kind: 'museum', r: 20 },
  { id: 'cfb', name: 'College Football Hall of Fame', district: 'Downtown', x: 200, z: 560, w: 30, d: 18, h: 14, kind: 'brick', r: 20 },
  { id: 'westin', name: 'Westin Peachtree Plaza', district: 'Downtown', x: 380, z: 540, w: 22, d: 22, h: 150, kind: 'round', r: 28 },
  { id: 'peachtree-ctr', name: 'Peachtree Center', district: 'Downtown', x: 430, z: 580, w: 26, d: 22, h: 96, kind: 'glass', r: 26 },
  { id: 'truist', name: 'Truist Plaza', district: 'Downtown', x: 470, z: 510, w: 24, d: 24, h: 128, kind: 'spire', r: 28 },
  { id: 'capitol', name: 'Georgia State Capitol', district: 'Downtown', x: 540, z: 620, w: 32, d: 22, h: 28, kind: 'dome', r: 26 },
  { id: 'city-hall', name: 'Atlanta City Hall', district: 'Downtown', x: 560, z: 560, w: 22, d: 18, h: 36, kind: 'brick', r: 20 },
  { id: 'five-points', name: 'Five Points MARTA', district: 'Downtown', x: 360, z: 620, w: 22, d: 16, h: 10, kind: 'station', r: 18 },
  { id: 'underground', name: 'Underground Atlanta', district: 'Downtown', x: 360, z: 670, w: 40, d: 18, h: 12, kind: 'brick', r: 22 },
  { id: 'gsu', name: 'Georgia State University', district: 'Downtown', x: 480, z: 700, w: 36, d: 24, h: 40, kind: 'brick', r: 28 },
  { id: 'coke-hq', name: 'Coca-Cola HQ', district: 'Near GT', x: 248, z: 155, w: 40, d: 26, h: 22, kind: 'coke', r: 26 },
  { id: 'atlantic-stn', name: 'Atlantic Station', district: 'West Midtown', x: -480, z: -820, w: 28, d: 24, h: 88, kind: 'glass', r: 30 },
  { id: 'bridge-17', name: '17th St Bridge', district: 'West Midtown', x: -220, z: -700, w: 16, d: 80, h: 1.2, kind: 'bridge', r: 22 },
  { id: 'westside', name: 'Westside Provisions', district: 'West Midtown', x: -880, z: -160, w: 36, d: 22, h: 14, kind: 'brick', r: 24 },
  { id: 'westside-park', name: 'Westside Park', district: 'West Midtown', x: -1120, z: -20, w: 70, d: 50, h: 0.3, kind: 'quarry', r: 36 },
  { id: 'ponce', name: 'Ponce City Market', district: 'Old Fourth Ward', x: 820, z: 250, w: 48, d: 28, h: 28, kind: 'brick', r: 28 },
  { id: 'beltline', name: 'BeltLine Eastside', district: 'Old Fourth Ward', x: 900, z: 320, w: 8, d: 80, h: 0.2, kind: 'park', r: 24 },
  { id: 'mlk', name: 'MLK National Historical Park', district: 'Old Fourth Ward', x: 740, z: 420, w: 28, d: 20, h: 12, kind: 'house', r: 22 },
  { id: 'lenox', name: 'Lenox Square', district: 'Buckhead', x: 300, z: -1280, w: 70, d: 40, h: 14, kind: 'mall', r: 34 },
  { id: 'phipps', name: 'Phipps Plaza', district: 'Buckhead', x: 430, z: -1330, w: 50, d: 32, h: 14, kind: 'mall', r: 28 },
  { id: 'afc', name: 'Atlanta Financial Center', district: 'Buckhead', x: 250, z: -1210, w: 24, d: 20, h: 90, kind: 'glass', r: 26 },
  { id: 'alliance', name: 'Three Alliance', district: 'Buckhead', x: 360, z: -1400, w: 22, d: 22, h: 110, kind: 'glass', r: 26 },
  { id: 'sovereign', name: 'Sovereign', district: 'Buckhead', x: 500, z: -1360, w: 22, d: 22, h: 120, kind: 'crown', r: 26 },
  { id: 'mansion', name: "Governor's Mansion", district: 'Buckhead', x: 180, z: -1180, w: 22, d: 16, h: 10, kind: 'house', r: 20 },
  { id: 'hmart', name: 'H Mart Duluth', district: 'Duluth', x: 1160, z: -1120, w: 48, d: 32, h: 14, kind: 'mall', r: 28 },
  { id: 'life4cut', name: 'Life4Cut', district: 'Duluth', x: 1230, z: -1090, w: 14, d: 10, h: 8, kind: 'varsity', r: 16 },
  { id: 'gas-south', name: 'Gas South Arena', district: 'Duluth', x: 1080, z: -1000, w: 46, d: 40, h: 22, kind: 'arena', r: 28 },
  { id: 'gwinnett', name: 'Gwinnett Place', district: 'Duluth', x: 1280, z: -1220, w: 55, d: 34, h: 12, kind: 'mall', r: 26 },
  { id: 'atl-term', name: 'ATL Domestic Terminal', district: 'ATL', x: 80, z: 1280, w: 120, d: 28, h: 16, kind: 'station', r: 36 },
  { id: 'atl-tower', name: 'ATL Control Tower', district: 'ATL', x: 180, z: 1240, w: 8, d: 8, h: 78, kind: 'spire', r: 20 },
  { id: 'techops', name: 'Delta TechOps', district: 'ATL', x: 20, z: 1420, w: 70, d: 36, h: 16, kind: 'hangar', r: 28 },
  { id: 'atl-marta', name: 'Airport MARTA', district: 'ATL', x: 80, z: 1210, w: 22, d: 12, h: 8, kind: 'station', r: 16 },
];

export function atlantaLandmarkPoints(): GtLandmark[] {
  return LANDMARKS.map((lm) => {
    const p = unscaled(lm.x, lm.z);
    return { id: lm.id, name: lm.name, x: p.x, z: p.z, r: lm.r ?? 24 };
  });
}

function box(b: Builder, mat: MatId, x: number, z: number, w: number, d: number, h: number, y?: number, solid = false): void {
  const p = unscaled(x, z);
  b.box(true, mat, w / S, h, d / S, p.x, y ?? h / 2, p.z, {}, solid);
}

function drawLandmark(b: Builder, lm: Lm): void {
  const { x, z, w, d, h } = lm;
  if (lm.name.includes('Control Tower')) {
    const p = unscaled(x, z);
    b.cyl(true, 'concrete', 1.1 / S, 2.4 / S, h * 0.82, p.x, h * 0.4, p.z, {}, 8, true);
    box(b, 'glass', x, z, 7, 7, 5, h * 0.9, true);
    return;
  }
  if (lm.kind === 'spire') {
    box(b, 'glass', x, z, w, d, h * 0.78, undefined, true);
    box(b, 'steel', x, z, w * 0.45, d * 0.45, h * 0.16, h * 0.86);
    box(b, 'metal', x, z, 1.4, 1.4, h * 0.22, h * 0.97);
  } else if (lm.kind === 'crown') {
    box(b, 'stone', x, z, w, d, h * 0.55, undefined, true);
    box(b, 'glass', x, z, w * 0.72, d * 0.72, h * 0.28, h * 0.69);
    box(b, 'trim', x, z, w * 0.4, d * 0.4, h * 0.14, h * 0.9);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(b, 'stone', x + sx * w * 0.32, z + sz * d * 0.32, 2.2, 2.2, h * 0.12, h * 0.7);
  } else if (lm.kind === 'glass') {
    box(b, 'glass', x, z, w, d, h, undefined, true);
    box(b, 'metal', x, z, w + 1, d + 1, 1.2, h + 0.4);
  } else if (lm.kind === 'round') {
    const p = unscaled(x, z);
    b.cyl(true, 'glass', (w / 2) / S, (w / 2) / S, h, p.x, h / 2, p.z, {}, 16, true);
    b.cyl(true, 'metal', (w / 2 + 0.4) / S, (w / 2 + 0.4) / S, 2, p.x, h + 0.6, p.z, {}, 16);
  } else if (lm.kind === 'dome') {
    box(b, 'stone', x, z, w, d, h * 0.7, undefined, true);
    const p = unscaled(x, z);
    b.cyl(true, 'gold', (Math.min(w, d) * 0.28) / S, (Math.min(w, d) * 0.34) / S, h * 0.38, p.x, h * 0.85, p.z, {}, 14);
  } else if (lm.kind === 'bowl') {
    box(b, 'concrete', x, z, w, d, 8, 4, true);
    box(b, 'grass', x, z, w * 0.55, d * 0.62, 0.2, 0.3);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = x + Math.cos(a) * w * 0.22;
      const pz = z + Math.sin(a) * d * 0.22;
      const p = unscaled(px, pz);
      b.box(true, 'metal', 8 / S, 0.35, (d * 0.34) / S, p.x, 16, p.z, { ry: -a, rx: 0.35 });
    }
  } else if (lm.kind === 'arena') {
    const p = unscaled(x, z);
    b.cyl(true, 'brick', (w / 2) / S, (w / 2) / S, h, p.x, h / 2, p.z, {}, 18, true);
    b.cyl(true, 'metal', (w / 2 + 0.6) / S, (w * 0.36) / S, 3, p.x, h + 1, p.z, {}, 16);
  } else if (lm.kind === 'park') {
    box(b, 'grass', x, z, w, d, 0.12, 0.08);
    if (lm.name.includes('Garden')) {
      box(b, 'glass', x, z, 16, 10, 7, 3.5, true);
      box(b, 'leaf', x + 8, z + 6, 6, 6, 3, 1.6);
    }
    if (lm.name.includes('Centennial')) {
      const p = unscaled(x, z);
      for (let i = 0; i < 5; i++) b.cyl(true, 'gold', (1.6 + i) / S, (1.6 + i) / S, 0.4, p.x + i * 3, 0.55, p.z, {}, 12);
    }
  } else if (lm.kind === 'quarry') {
    const p = unscaled(x, z);
    b.cyl(true, 'water', (w / 2) / S, (w / 2) / S, 0.25, p.x, 0.2, p.z, {}, 18);
    box(b, 'grass', x, z, w + 16, d + 12, 0.1, 0.06);
  } else if (lm.kind === 'museum') {
    box(b, 'stone', x, z, w, d, h, undefined, true);
    box(b, 'stone', x + w * 0.2, z, w * 0.35, d * 0.8, h + 4, (h + 4) / 2);
    box(b, 'glass', x, z + d / 2, w * 0.7, 0.2, h * 0.45, h * 0.4);
  } else if (lm.kind === 'house') {
    box(b, 'brick', x, z, w, d, h * 0.75, undefined, true);
    box(b, 'roof', x, z, w + 1.4, d + 1.4, h * 0.28, h * 0.86);
    box(b, 'trim', x, z + d / 2, w * 0.4, 1.2, 2.4, 1.4);
  } else if (lm.kind === 'mall') {
    box(b, 'stone', x, z, w, d, h, undefined, true);
    box(b, 'glass', x, z + d / 2, w * 0.45, 0.2, h * 0.45, h * 0.4);
    box(b, 'trim', x, z, w + 1, d + 1, 0.6, h + 0.2);
  } else if (lm.kind === 'varsity') {
    box(b, 'brick', x, z, w, d, h, undefined, true);
    box(b, lm.name.includes('Life') ? 'gold' : 'brickDark', x, z + d / 2, w * 0.7, 0.4, 2.4, h + 1.2);
  } else if (lm.kind === 'theatre') {
    box(b, 'brick', x, z, w, d, h, undefined, true);
    box(b, 'gold', x, z + d / 2, w * 0.8, 0.5, 3.2, h * 0.72);
    box(b, 'trim', x, z, w * 0.3, d * 0.5, h + 6, (h + 6) / 2);
  } else if (lm.kind === 'coke') {
    box(b, 'brick', x, z, w, d, h, undefined, true);
    box(b, 'glass', x, z + d / 2, w * 0.55, 0.2, h * 0.4, h * 0.45);
  } else if (lm.kind === 'aqua') {
    box(b, 'glass', x, z, w, d, h, undefined, true);
    box(b, 'water', x, z + d / 2, w * 0.7, 0.3, h * 0.5, h * 0.4);
  } else if (lm.kind === 'station') {
    box(b, 'concrete', x, z, w, d, h, undefined, true);
    box(b, 'metal', x, z, w + 4, d * 0.5, 0.4, h + 0.3);
    box(b, 'glass', x, z + d / 2, w * 0.6, 0.2, h * 0.4, h * 0.4);
  } else if (lm.kind === 'hangar') {
    box(b, 'metal', x, z, w, d, h, undefined, true);
    box(b, 'glass', x, z + d / 2, w * 0.4, 0.2, h * 0.5, h * 0.45);
  } else if (lm.kind === 'bridge') {
    /* The crossing is the road graph itself. A separate deck was a floating slab. */
  } else if (lm.kind === 'ferris') {
    const p = unscaled(x, z);
    b.cyl(true, 'metal', 0.35 / S, 0.35 / S, 26, p.x, 14, p.z, {}, 8, true);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      box(b, i % 2 ? 'gold' : 'brick', x + Math.cos(a) * 12, z + Math.sin(a) * 7, 2.4, 2, 1.8, 14 + Math.sin(a) * 11);
    }
  }
  flourish(b, lm);
  const face = unscaled(x, z + d / 2 + 1);
  if (lm.name === 'The Varsity') {
    placeSign(b.core, 'THE VARSITY', face.x, h + 3, face.z, 0, 22, 4, '#ffffff', '#c8102e', true);
    placeSign(b.core, "WHAT'LL YA HAVE", face.x, h + 7.4, face.z, 0, 18, 2.1, '#c8102e', '#ffffff', true);
  }
  if (lm.name === 'World of Coca-Cola' || lm.name === 'Coca-Cola HQ') placeSign(b.core, 'Coca-Cola', face.x, h + 2, face.z, 0, 18, 3.2, '#ffffff', '#e10600', true);
  if (lm.name === 'H Mart Duluth') placeSign(b.core, 'H MART', face.x, h + 2.4, face.z, 0, 16, 3, '#ffffff', '#e10600', true);
  if (lm.name === 'Life4Cut') placeSign(b.core, '인생네컷', face.x, h + 2, face.z, 0, 12, 2.4, '#ff4f93', '#fff6fb', true);
  if (lm.name === 'Fox Theatre') placeSign(b.core, 'FOX', face.x, h * 0.7, face.z, 0, 10, 3, '#1a1208', '#e6c15a', true);
}

/** Signature crowns, domes, and signs layered on the massing so each landmark reads from the street. */
function flourish(b: Builder, lm: Lm): void {
  const { x, z, w, d, h, name } = lm;
  const q = unscaled(x, z);
  if (name === 'Bank of America Plaza') {
    for (let i = 0; i < 6; i++) box(b, 'gold', x, z, 9 - i * 1.15, 9 - i * 1.15, 3.6, h * 0.82 + i * 5.4);
    box(b, 'gold', x, z, 1.4, 1.4, 16, h + 8);
  } else if (name === 'One Atlantic Center' || name === 'Sovereign') {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        box(b, 'roof', x + sx * w * 0.3, z + sz * d * 0.3, 3.4, 3.4, h * 0.18, h * 0.72);
        box(b, 'gold', x + sx * w * 0.3, z + sz * d * 0.3, 1.1, 1.1, h * 0.08, h * 0.86);
      }
    }
  } else if (name === '1180 Peachtree') {
    box(b, 'glass', x + 6, z - 2, w * 0.42, d * 0.55, h * 0.62, h * 0.38);
    box(b, 'metal', x, z, 1.3, 1.3, h * 0.22, h * 0.96);
    box(b, 'gold', x, z, 2.4, 2.4, 1.2, h * 1.08);
  } else if (name === 'Promenade II') {
    b.cyl(true, 'glass', (w * 0.46) / S, 0.8 / S, h * 0.18, q.x, h * 0.96, q.z, {}, 4);
  } else if (name === 'Westin Peachtree Plaza') {
    b.cyl(true, 'metal', (w * 0.62) / S, (w * 0.62) / S, 2.4, q.x, h * 0.97, q.z, {}, 20);
    b.cyl(true, 'glass', (w * 0.32) / S, (w * 0.32) / S, 7, q.x, h + 4.2, q.z, {}, 16);
  } else if (name === 'Truist Plaza') {
    for (let i = 0; i < 5; i++) {
      box(b, 'metal', x, z, w * (0.62 - i * 0.1), 1.4, 2.2, h * 0.86 + i * 3.6);
      box(b, 'metal', x, z, 1.4, d * (0.62 - i * 0.1), 2.2, h * 0.86 + i * 3.6);
    }
  } else if (name === 'Mercedes-Benz Stadium') {
    b.cyl(true, 'gold', 14 / S, 14 / S, 0.7, q.x, 17.2, q.z, {}, 18);
  } else if (name === 'Fox Theatre') {
    b.cyl(true, 'gold', 5.2 / S, 6.4 / S, 8, q.x - 7, h + 3, q.z, {}, 12);
    b.cyl(true, 'gold', 3.4 / S, 4.2 / S, 6, q.x + 7, h + 2, q.z + 2, {}, 12);
    b.cyl(true, 'brick', 0.8 / S, 1.05 / S, h + 10, q.x - 12, (h + 10) / 2, q.z, {}, 6, true);
    b.cyl(true, 'brick', 0.7 / S, 0.9 / S, h + 7, q.x + 12, (h + 7) / 2, q.z, {}, 6, true);
  } else if (name === 'Ponce City Market') {
    b.cyl(true, 'metal', 2.4 / S, 2.4 / S, 9, q.x + 10, h + 4.5, q.z - 4, {}, 8);
    b.cyl(true, 'brickDark', 3.2 / S, 3.2 / S, 1.2, q.x + 10, h + 9.2, q.z - 4, {}, 8);
    placeSign(b.core, 'PONCE', q.x, h + 3.2, q.z + d / S / 2, 0, 16, 2.6, '#f4efe4', '#6e322c', true);
  } else if (name === 'Georgia Aquarium') {
    for (let i = 0; i < 5; i++) box(b, 'water', x - 16 + i * 8, z, 12, d * 0.72, 2.4, h * 0.72 + Math.sin(i * 1.3) * 2.4);
  } else if (name === 'World of Coca-Cola' || name === 'Coca-Cola HQ') {
    b.cyl(true, 'brick', 2.4 / S, 3.6 / S, 11, q.x + 4, h + 5, q.z, {}, 10);
    b.cyl(true, 'brickDark', 1.1 / S, 1.1 / S, 3.2, q.x + 4, h + 12, q.z, {}, 8);
  } else if (name === 'Georgia State Capitol') {
    for (let i = -4; i <= 4; i++) box(b, 'stone', x + i * 3.1, z + d * 0.38, 1.15, 1.15, h * 0.62, h * 0.34);
  } else if (name === 'High Museum') {
    for (const [sx, extra] of [[-10, 2], [0, 6], [10, 0]] as const) box(b, 'stone', x + sx, z, 8, d * 0.75, h + extra + 3, (h + extra + 3) / 2);
  } else if (name === 'Lenox Square' || name === 'Phipps Plaza' || name === 'Gwinnett Place') {
    box(b, 'glass', x, z, w * 0.28, d * 0.42, h + 6, (h + 6) / 2);
    box(b, 'trim', x, z, w + 2, d + 2, 0.5, h + 0.4);
  } else if (name === 'ATL Domestic Terminal') {
    box(b, 'glass', x, z, w * 0.42, 18, h + 4, (h + 4) / 2);
    box(b, 'metal', x, z + 6, w * 0.92, 26, 0.7, h + 1.4);
  } else if (name === 'SkyView') {
    b.cyl(true, 'metal', 16 / S, 16 / S, 0.45, q.x, 27, q.z, { rx: Math.PI / 2 }, 18);
    b.cyl(true, 'gold', 1.2 / S, 1.6 / S, 4, q.x, 2, q.z, {}, 8, true);
  } else if (name === 'State Farm Arena' || name === 'Gas South Arena') {
    b.cyl(true, 'glass', (w * 0.22) / S, (w * 0.22) / S, 4, q.x, h + 3, q.z, {}, 12);
  }
}

function connector(_b: Builder): void {
  /* The Downtown Connector is a real highway in the road graph, not a sunken slab. */
}

function traffic(b: Builder): void {
  const mesh = new InstancedMesh(new BoxGeometry(1.8, 1.35, 4.4), new MeshStandardMaterial({ color: 0xd7dde6, roughness: 0.45, metalness: 0.35 }), 18);
  mesh.frustumCulled = false;
  b.root.add(mesh);
  const lanes = [-18, -10, -3, 6, 13, 20];
  const cars = Array.from({ length: 18 }, (_, i) => ({
    x: 348 + lanes[i % lanes.length],
    z: -700 + ((i * 97) % 1100),
    v: (i % 2 === 0 ? 1 : -1) * (18 + (i % 5) * 3),
  }));
  const pose = new Matrix4();
  b.tickers.push((dt) => {
    cars.forEach((car, i) => {
      car.z += car.v * dt;
      if (car.z > 480) car.z = -740;
      if (car.z < -740) car.z = 480;
      pose.makeRotationY(car.v > 0 ? 0 : Math.PI);
      pose.setPosition(car.x, 0.7, car.z);
      mesh.setMatrixAt(i, pose);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
}

function railAndTrain(b: Builder): void {
  box(b, 'concrete', -820, 0, 18, 980, 1.1, 0.55);
  box(b, 'grass', -836, 0, 10, 980, 2.4, 1.4);
  box(b, 'metal', -820, -3, 0.18, 960, 0.16, 1.2);
  box(b, 'metal', -820, 3, 0.18, 960, 0.16, 1.2);
  const train = new Group();
  b.root.add(train);
  const paint = new MeshStandardMaterial({ color: 0x8a3b2a, roughness: 0.6 });
  for (let i = 0; i < 5; i++) {
    const car = new InstancedMesh(new BoxGeometry(3.2, 3.4, 14), paint, 1);
    car.position.set(-820, 3.2, -200 + i * 16);
    car.count = 1;
    train.add(car);
  }
  let shift = 0;
  b.tickers.push((dt) => {
    shift += dt * 8;
    train.position.z = shift;
    if (shift > 500) shift = -500;
  });
}

function homePark(b: Builder): void {
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 4; j++) {
      const x = -160 + i * 70;
      const z = -760 - j * 36;
      box(b, (i + j) % 2 ? 'brick' : 'stucco', x, z, 12, 9, 6, undefined, true);
      box(b, 'roof', x, z, 13.4, 10.4, 1.6, 6.6);
    }
  }
}

function filler(b: Builder, cx: number, cz: number, n: number, h0: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    const x = cx + Math.cos(a) * (38 + (i % 3) * 10);
    const z = cz + Math.sin(a) * (28 + (i % 2) * 12);
    if (LANDMARKS.some((lm) => Math.hypot(lm.x - x, lm.z - z) < 34)) continue;
    const h = h0 + ((i * 17) % 36);
    box(b, i % 2 ? 'glass' : 'stone', x, z, 16, 14, h, undefined, true);
  }
}

function canopy(b: Builder, pts: [number, number, 'oak' | 'pine'][]): void {
  for (const [x, z, kind] of pts) {
    const p = unscaled(x, z);
    tree(b, kind, p.x, p.z, 1.15, x * 0.01, true);
  }
}

const FREEWAYS: [number, number][][] = [
  [[348, -900], [348, -591], [348, -291], [348, 71], [348, 520], [200, 900], [120, 1280]],
  [[153, -591], [348, -591], [400, -700], [360, -1100], [300, -1280], [430, -1330]],
  [[348, -900], [400, -700]],
];

/** Shared compact nodes. Every endpoint is also a point on another road. */
const NET: [number, number][][] = [
  [[348, -900], [348, -591], [348, -291], [348, 71], [348, 520], [200, 900], [120, 1280]],
  [[120, 1280], [80, 1360], [200, 1360], [200, 900]],
  [[145, -291], [348, -291], [560, -80], [700, -80], [980, -60], [1160, -1100]],
  [[147, 71], [348, 71], [560, 40], [700, 160], [820, 250]],
  [[153, -591], [348, -591], [400, -700], [360, -1100], [300, -1280], [430, -1330], [800, -1400], [1160, -1100]],
  [[348, -900], [400, -700]],
  [[-655, -225], [-480, -820], [-200, -1000], [360, -1100]],
  [[820, 250], [900, 320], [860, 460], [700, 160]],
  [[430, -240], [430, 180]],
  [[560, -240], [560, 180]],
  [[700, -240], [700, 180]],
  [[840, -240], [840, 180]],
  [[930, -240], [930, 180]],
  [[430, -240], [930, -240]],
  [[430, -80], [560, -80]],
  [[700, -80], [930, -80]],
  [[430, 40], [930, 40]],
  [[430, 180], [930, 180]],
  [[80, 430], [440, 430]],
  [[80, 520], [200, 520]],
  [[348, 520], [440, 520]],
  [[80, 610], [440, 610]],
  [[80, 700], [440, 700]],
  [[80, 430], [80, 700]],
  [[200, 430], [200, 900]],
  [[320, 430], [320, 700]],
  [[440, 430], [440, 700]],
  [[200, 520], [348, 520]],
];

function highways(b: Builder, roads: RoadLine[]): void {
  const line = (pts: [number, number][], kind: 'highway' | 'avenue' | 'path') => {
    addRoad(
      b,
      flat(pts.map(([x, z]) => unscaled(x, z)), 0.09),
      {
        width: (kind === 'path' ? 4 : kind === 'avenue' ? 12 : 22) / S,
        kind,
        map: roads,
        sidewalk: kind === 'avenue',
        multiLane: kind === 'highway',
      },
    );
  };
  const kinds: ('highway' | 'avenue' | 'path')[] = [
    'highway', 'avenue', 'avenue', 'avenue', 'highway', 'highway', 'avenue', 'path',
  ];
  NET.forEach((pts, i) => line(pts, kinds[i] ?? 'avenue'));
}

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** One disc of ground. Near campus it matches the grass; far out it rises into hills and fades to the sky. */
function addHorizonGround(b: Builder): void {
  const rings = 28;
  const segs = 64;
  const maxR = 3200;
  const positions: number[] = [];
  const colors: number[] = [];
  const stride = segs + 1;
  for (let i = 0; i <= rings; i++) {
    const r = (i / rings) * maxR;
    const fade = smooth(2300, 3150, r);
    const hillAmp = smooth(1100, 1600, r) * (1 - smooth(1900, 2400, r));
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const hill = hillAmp * 4.5 * Math.sin(a * 3 + i * 0.6);
      const y = -0.04 + hill;
      positions.push((Math.cos(a) * r) / S, y, (Math.sin(a) * r) / S);
      const c = GRASS.clone().lerp(HORIZON, fade * 0.28);
      colors.push(c.r, c.g, c.b);
    }
  }
  const indices: number[] = [];
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * stride + j;
      const d = a + stride;
      indices.push(a, a + 1, d, d, a + 1, d + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new Mesh(geo, new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: DoubleSide }));
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  b.core.add(mesh);
}

function stamp(mesh: InstancedMesh, i: number, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0, color?: Color): void {
  const p = unscaled(x, z);
  const m = new Matrix4();
  m.compose(new Vector3(p.x, y, p.z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw), new Vector3(w, h, d));
  mesh.setMatrixAt(i, m);
  if (color && mesh.instanceColor) mesh.setColorAt(i, color);
}

function inWater(x: number, z: number): boolean {
  const ldx = x - LAKE.x;
  const ldz = z - LAKE.z;
  if (Math.hypot(ldx, ldz) < lakeRadius(Math.atan2(ldz, ldx)) + 16) return true;
  const hit = closestBank(x, z);
  return hit.d < hit.half + 22;
}

function blocked(x: number, z: number): boolean {
  if (x > -720 && x < 400 && z > -680 && z < 290 && x < 300) return true;
  if (inWater(x, z)) return true;
  return LANDMARKS.some((lm) => Math.hypot(lm.x - x, lm.z - z) < Math.max(lm.w, lm.d) * 0.65 + 8);
}

function pushVert(pos: number[], uv: number[], col: number[] | null, x: number, y: number, z: number, u: number, v: number, color?: [number, number, number]): void {
  pos.push(x / S, y, z / S);
  uv.push(u, v);
  if (col && color) col.push(color[0], color[1], color[2]);
}

function addStrip(pos: number[], uv: number[], idx: number[], col: number[] | null, rows: { x: number; y: number; z: number; u: number; v: number; c?: [number, number, number] }[][]): void {
  const base = pos.length / 3;
  const cols = rows[0].length;
  rows.forEach((row) => {
    for (const vert of row) pushVert(pos, uv, col, vert.x, vert.y, vert.z, vert.u, vert.v, vert.c);
  });
  for (let i = 0; i < rows.length - 1; i++) {
    for (let k = 0; k < cols - 1; k++) {
      const a = base + i * cols + k;
      idx.push(a, a + cols, a + 1, a + cols, a + cols + 1, a + 1);
    }
  }
}

function waterMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    side: DoubleSide,
    depthWrite: true,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      varying vec3 vNormal;
      void main() {
        vUv = uv;
        vec3 p = position;
        float wave = sin(uv.x * 1.6 + uv.y * 2.2) * 0.08 + sin(uv.x * 0.7 - uv.y * 1.1) * 0.05;
        p.y += wave;
        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform float time;
      varying vec2 vUv;
      varying vec3 vWorld;
      varying vec3 vNormal;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - clamp(dot(viewDir, normalize(vNormal)), 0.0, 1.0), 2.4);
        float rip = sin(vUv.x * 1.8 - time * 0.22) * sin(vUv.y * 1.3 + time * 0.13);
        rip = rip * 0.5 + 0.5;
        vec3 deep = vec3(0.12, 0.36, 0.32);
        vec3 mid = vec3(0.28, 0.58, 0.48);
        vec3 sky = vec3(0.78, 0.88, 0.92);
        vec3 col = mix(deep, mid, 0.42 + rip * 0.4);
        col = mix(col, sky, fres * 0.7);
        float spec = pow(clamp(rip * fres, 0.0, 1.0), 6.0);
        col += vec3(0.9, 0.95, 0.92) * spec * 0.55;
        float shore = smoothstep(0.40, 0.5, abs(vUv.y - 0.5));
        col = mix(col, vec3(0.86, 0.91, 0.86), shore * 0.8);
        gl_FragColor = vec4(col, 0.96);
      }
    `,
  });
}

function channelRibbon(pos: number[], uv: number[], idx: number[], samples: { x: number; z: number; nx: number; nz: number; half: number; dist: number }[], closed: boolean): void {
  const rows: { x: number; y: number; z: number; u: number; v: number }[][] = [];
  const last = closed ? samples.length : samples.length;
  for (let i = 0; i < last; i++) {
    const p = samples[i % samples.length];
    const sides = [-0.92, 0, 0.92];
    rows.push(sides.map((side, k) => ({
      x: p.x + p.nx * p.half * side,
      y: side === 0 ? 0.16 : 0.28,
      z: p.z + p.nz * p.half * side,
      u: p.dist / 80,
      v: k / 2,
    })));
  }
  if (closed) rows.push(rows[0].map((v) => ({ ...v })));
  addStrip(pos, uv, idx, null, rows);
}

const MUD: [number, number, number] = [0.22, 0.16, 0.09];
const SAND: [number, number, number] = [0.34, 0.27, 0.16];
const BANK: [number, number, number] = [0.16, 0.24, 0.11];

function bankRibbon(pos: number[], uv: number[], idx: number[], col: number[], samples: RiverSample[], sign: number): void {
  const rows: { x: number; y: number; z: number; u: number; v: number; c: [number, number, number] }[][] = [];
  const n = samples.length;
  const reach = sign > 0 ? [4, 28, 62, 110] : [4, 22, 46, 72];
  for (let i = 0; i <= n; i++) {
    const p = samples[i % n];
    const roll = Math.sin(p.dist * 0.03 + sign) * 0.45;
    rows.push(reach.map((extra, k) => ({
      x: p.x + p.nx * sign * (p.half + extra),
      y: [0.22, 0.7, 1.35, 2.1 + Math.sin(p.dist * 0.02) * 0.7][k] + roll * (extra / 90),
      z: p.z + p.nz * sign * (p.half + extra),
      u: p.dist / 40,
      v: k / 3,
      c: [MUD, SAND, BANK, BANK][k],
    })));
  }
  addStrip(pos, uv, idx, col, rows);
}

function openChannel(src: [number, number][]): RiverSample[] {
  const dense: [number, number][] = [];
  for (let i = 0; i < src.length - 1; i++) {
    const a = src[i];
    const b = src[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.round(len / 18));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  dense.push(src[src.length - 1]);
  const out: RiverSample[] = [];
  let dist = 0;
  for (let i = 0; i < dense.length; i++) {
    const prev = dense[Math.max(0, i - 1)];
    const next = dense[Math.min(dense.length - 1, i + 1)];
    let dx = next[0] - prev[0];
    let dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    if (i > 0) dist += Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]);
    const nx = dz;
    const nz = -dx;
    const bend = Math.sin(dist * 0.04) * 14;
    out.push({
      x: dense[i][0] + nx * bend,
      z: dense[i][1] + nz * bend,
      nx,
      nz,
      tx: dx,
      tz: dz,
      half: 14 + Math.sin(dist * 0.07) * 4,
      dist,
    });
  }
  return out;
}

function lakeFan(pos: number[], uv: number[], idx: number[]): void {
  const base = pos.length / 3;
  const segs = 48;
  pos.push(LAKE.x / S, 0.2, LAKE.z / S);
  uv.push(0, 0.5);
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const r = lakeRadius(a);
    pos.push((LAKE.x + Math.cos(a) * r) / S, 0.24, (LAKE.z + Math.sin(a) * r) / S);
    uv.push(i / 6, 0.5);
  }
  for (let i = 0; i < segs; i++) idx.push(base, base + 1 + i, base + 2 + i);
}

function dressRiverBanks(b: Builder): void {
  const samples = riverSamples();
  const pines: { x: number; z: number; s: number; pine: boolean }[] = [];
  const rocks: { x: number; z: number; s: number }[] = [];
  samples.forEach((p, i) => {
    if (onBridge(p.x, p.z)) return;
    for (const sign of [-1, 1]) {
      for (let row = 0; row < 6; row++) {
        const extra = 8 + row * 11 + ((i * 3 + row) % 5);
        const sway = Math.sin(p.dist * 0.2 + row) * 5;
        pines.push({
          x: p.x + p.nx * sign * (p.half + extra) + p.tx * sway,
          z: p.z + p.nz * sign * (p.half + extra) + p.tz * sway,
          s: row === 0 ? 0.32 + (i % 3) * 0.06 : 0.7 + ((i + row) % 5) * 0.16,
          pine: row === 0 ? false : (i + row) % 3 !== 0,
        });
      }
    }
    if (i % 3 === 0) {
      const shoal = (i % 2 ? 1 : -1) * p.half * 0.55;
      rocks.push({ x: p.x + p.nx * shoal, z: p.z + p.nz * shoal, s: 1.4 + (i % 5) * 0.35 });
      rocks.push({ x: p.x + p.nx * (p.half + 4), z: p.z + p.nz * (p.half + 4), s: 1.1 + (i % 4) * 0.4 });
    }
  });
  const hardwood = pines.filter((t) => !t.pine);
  const conifer = pines.filter((t) => t.pine);
  const pineMesh = new InstancedMesh(new ConeGeometry(2.4, 13, 6), new MeshStandardMaterial({ color: 0x1d3a24, roughness: 1 }), Math.max(1, conifer.length));
  conifer.forEach((t, i) => stamp(pineMesh, i, t.x, 6.2 * t.s, t.z, t.s, t.s, t.s));
  pineMesh.frustumCulled = false;
  b.core.add(pineMesh);
  const oakMesh = new InstancedMesh(new SphereGeometry(3.1, 6, 5), new MeshStandardMaterial({ color: 0x2c4a28, roughness: 1 }), Math.max(1, hardwood.length));
  hardwood.forEach((t, i) => stamp(oakMesh, i, t.x, 4.2 * t.s, t.z, t.s * 1.15, t.s * 0.7, t.s * 1.15));
  oakMesh.frustumCulled = false;
  b.core.add(oakMesh);
  const rockMesh = new InstancedMesh(new SphereGeometry(1, 5, 4), new MeshStandardMaterial({ color: 0x6e675c, roughness: 0.95, flatShading: true }), Math.max(1, rocks.length));
  rocks.forEach((r, i) => stamp(rockMesh, i, r.x, 0.45 * r.s, r.z, r.s, r.s * 0.45, r.s * 0.8));
  rockMesh.frustumCulled = false;
  b.core.add(rockMesh);

  for (const bridge of riverBridges()) {
    const yaw = Math.atan2(bridge.nx, bridge.nz);
    const center = unscaled(bridge.x, bridge.z);
    b.box(true, 'concrete', bridge.wid / S, 0.85, bridge.len / S, center.x, 5.6, center.z, { ry: yaw });
    b.box(true, 'trim', 0.45 / S, 1.05, bridge.len / S, center.x + bridge.nz * (bridge.wid / 2) / S, 6.3, center.z - bridge.nx * (bridge.wid / 2) / S, { ry: yaw });
    b.box(true, 'trim', 0.45 / S, 1.05, bridge.len / S, center.x - bridge.nz * (bridge.wid / 2) / S, 6.3, center.z + bridge.nx * (bridge.wid / 2) / S, { ry: yaw });
    for (const pier of [-0.28, 0, 0.28]) {
      const px = bridge.x + bridge.nx * bridge.len * pier;
      const pz = bridge.z + bridge.nz * bridge.len * pier;
      const at = unscaled(px, pz);
      b.cyl(true, 'concrete', 2.4 / S, 3.1 / S, 5.6, at.x, 2.8, at.z, {}, 7);
    }
    for (const end of [-1, 1]) {
      const bx = bridge.x + bridge.nx * end * (bridge.len * 0.48);
      const bz = bridge.z + bridge.nz * end * (bridge.len * 0.48);
      const at = unscaled(bx, bz);
      b.box(true, 'concrete', (bridge.wid + 2) / S, 1.5, 1.4 / S, at.x, 0.8, at.z, { ry: yaw }, true);
    }
    const signAt = unscaled(bridge.x - bridge.nx * (bridge.len * 0.5 + 18), bridge.z - bridge.nz * (bridge.len * 0.5 + 18));
    placeSign(b.core, bridge.name, signAt.x, 3.2, signAt.z, yaw, 10, 2.2, '#14301f', '#e7e2d4');
  }

  for (let i = 0; i < 3; i++) {
    const a = 0.4 + i * 1.7;
    const r = lakeRadius(a) * 0.96;
    const sx = LAKE.x + Math.cos(a) * r;
    const sz = LAKE.z + Math.sin(a) * r;
    const inward = Math.atan2(-Math.sin(a), -Math.cos(a));
    box(b, 'roof', sx, sz, 3.2, 16, 0.35, 0.45);
    box(b, i % 2 ? 'trim' : 'brickDark', sx - Math.cos(a) * 10, sz - Math.sin(a) * 10, 2.4, 6.5, 0.7, 0.5);
    void inward;
  }
}

function buildWater(b: Builder): ShaderMaterial {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const bankPos: number[] = [];
  const bankUv: number[] = [];
  const bankIdx: number[] = [];
  const bankCol: number[] = [];
  const samples = riverSamples();
  channelRibbon(pos, uv, idx, samples, true);
  const creek = openChannel(CREEK);
  channelRibbon(pos, uv, idx, creek, false);
  bankRibbon(bankPos, bankUv, bankIdx, bankCol, samples, -1);
  bankRibbon(bankPos, bankUv, bankIdx, bankCol, samples, 1);
  lakeFan(pos, uv, idx);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = waterMaterial();
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  b.core.add(mesh);
  const banks = new BufferGeometry();
  banks.setAttribute('position', new Float32BufferAttribute(bankPos, 3));
  banks.setAttribute('uv', new Float32BufferAttribute(bankUv, 2));
  banks.setAttribute('color', new Float32BufferAttribute(bankCol, 3));
  banks.setIndex(bankIdx);
  banks.computeVertexNormals();
  const bankMesh = new Mesh(banks, new MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, side: DoubleSide }));
  bankMesh.frustumCulled = false;
  bankMesh.receiveShadow = true;
  bankMesh.matrixAutoUpdate = false;
  bankMesh.updateMatrix();
  b.core.add(bankMesh);
  dressRiverBanks(b);
  b.tickers.push((dt) => {
    mat.uniforms.time.value += dt;
  });
  return mat;
}

function cityFabric(b: Builder): void {
  type Cell = { x: number; z: number; w: number; h: number; d: number; yaw: number; color: Color };
  const blocks: Cell[] = [];
  const push = (x: number, z: number, w: number, h: number, d: number, yaw: number, color: Color) => {
    if (blocked(x, z)) return;
    blocks.push({ x, z, w, h, d, yaw, color });
  };
  const brick = new Color('#8d5344');
  const stone = new Color('#d7d2c8');
  const glass = new Color('#8aa4b5');
  const ns = [430, 500, 570, 640, 710, 780, 850, 930];
  const ew = [-240, -170, -100, -30, 40, 110, 180];
  for (let ix = 0; ix < ns.length - 1; ix++) {
    for (let iz = 0; iz < ew.length - 1; iz++) {
      const x = (ns[ix] + ns[ix + 1]) / 2;
      const z = (ew[iz] + ew[iz + 1]) / 2;
      const tall = (ix + iz) % 4 === 0;
      const h = tall ? 28 + ((ix * 5 + iz * 7) % 40) : 9 + ((ix * 3 + iz) % 10);
      const color = tall ? glass : (ix + iz) % 2 ? brick : stone;
      push(x, z, 22, h, 16, 0, color);
      if ((ix + iz) % 5 === 0) push(x + 8, z - 6, 28, 8, 18, 0, stone);
    }
  }
  for (let i = 0; i < 8; i++) push(240 + (i % 4) * 42, -1160 - Math.floor(i / 4) * 38, 16, 11 + (i % 4) * 3, 12, 0, i % 2 ? brick : stone);
  for (let i = 0; i < 6; i++) push(1088 + (i % 3) * 38, -1020 - Math.floor(i / 3) * 36, 18, 12 + (i % 3) * 2, 14, 0, brick);
  for (let x = 40; x <= 520; x += 48) {
    for (let z = 430; z <= 740; z += 42) {
      const h = (x + z) % 90 < 30 ? 36 + (x % 24) : 12 + (z % 14);
      push(x, z, 20, h, 16, 0, h > 30 ? glass : brick);
    }
  }
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ roughness: 0.82, metalness: 0.04 }), Math.max(1, blocks.length));
  mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(blocks.length * 3), 3);
  blocks.forEach((cell, i) => {
    stamp(mesh, i, cell.x, cell.h / 2, cell.z, cell.w, cell.h, cell.d, cell.yaw, cell.color);
  });
  mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  b.core.add(mesh);

  const trees: { x: number; z: number; s: number }[] = [];
  for (const x of [448, 580, 720, 860]) for (let z = -210; z <= 160; z += 28) trees.push({ x, z, s: 0.85 });
  const treeMesh = new InstancedMesh(new ConeGeometry(3.2, 11, 6), new MeshStandardMaterial({ color: 0x234628, roughness: 1 }), trees.length);
  trees.forEach((tr, i) => stamp(treeMesh, i, tr.x, 5.5 * tr.s, tr.z, tr.s, tr.s, tr.s));
  treeMesh.frustumCulled = false;
  b.core.add(treeMesh);

  const bars: { x: number; z: number; yaw: number }[] = [];
  for (const route of FREEWAYS) {
    for (let i = 0; i < route.length - 1; i++) {
      const [x0, z0] = route[i];
      const [x1, z1] = route[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      const steps = Math.max(1, Math.floor(len / 18));
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const x = x0 + (x1 - x0) * t;
        const z = z0 + (z1 - z0) * t;
        bars.push({ x, z, yaw });
      }
    }
  }
  const barrier = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color: 0xc5c8ce, roughness: 0.7 }), bars.length * 2);
  bars.forEach((bar, i) => {
    const ox = Math.cos(bar.yaw) * 24;
    const oz = -Math.sin(bar.yaw) * 24;
    stamp(barrier, i * 2, bar.x + ox, 0.45, bar.z + oz, 0.5, 0.9, 16, bar.yaw);
    stamp(barrier, i * 2 + 1, bar.x - ox, 0.45, bar.z - oz, 0.5, 0.9, 16, bar.yaw);
  });
  barrier.frustumCulled = false;
  b.core.add(barrier);
}

/** Compact Metro Atlanta and the immediate GT edge. Campus geometry is left alone. */
export function buildAtlantaRegion(b: Builder, roads: RoadLine[], plots: Plot[], markers: Marker[]): void {
  addHorizonGround(b);
  buildWater(b);
  cityFabric(b);

  connector(b);
  traffic(b);
  railAndTrain(b);
  homePark(b);
  for (const lm of LANDMARKS) drawLandmark(b, lm);

  box(b, 'asphalt', 80, 1360, 420, 28, 0.08, 0.05);
  box(b, 'lineWhite', 80, 1360, 400, 0.4, 0.03, 0.1);
  box(b, 'asphalt', 150, 1480, 360, 22, 0.08, 0.05);
  for (const [ox, oz] of [
    [-40, 1320],
    [40, 1320],
    [0, 1400],
    [90, 1320],
    [-90, 1400],
  ] as const) {
    box(b, 'concrete', 80 + ox, oz, 36, 8, 6, 3, true);
  }

  const trees: [number, number, 'oak' | 'pine'][] = [];
  for (let i = 0; i < 18; i++) trees.push([-860, -400 + i * 46, i % 3 ? 'oak' : 'pine']);
  for (let i = 0; i < 14; i++) trees.push([-140 + i * 22, -700, 'oak']);
  for (let i = 0; i < 12; i++) trees.push([900, -200 + i * 16, i % 2 ? 'oak' : 'pine']);
  for (let i = 0; i < 10; i++) trees.push([200 + i * 18, 300, 'oak']);
  for (let i = 0; i < 8; i++) trees.push([1160, -1200 + i * 18, 'pine']);
  canopy(b, trees);

  highways(b, roads);
  fillDistricts(b, roads, (x, z) => !blocked(x, z));

  for (const lm of LANDMARKS) {
    const p = unscaled(lm.x, lm.z);
    markers.push({ x: p.x, z: p.z, label: lm.name, color: GOLD, priority: true });
    plots.push({ x: p.x, z: p.z, w: lm.w / S, d: lm.d / S, kind: lm.kind === 'park' || lm.kind === 'quarry' ? 'field' : 'building' });
  }
  const worldRing = (pts: [number, number][]) => pts.map(([x, z]) => {
    const p = unscaled(x, z);
    return { x: p.x, z: p.z };
  });
  plots.push({
    x: 0,
    z: 0,
    w: 140 / S,
    d: 20,
    kind: 'water',
    poly: worldRing(riverSamples().filter((_, i) => i % 3 === 0).map((p) => [p.x, p.z] as [number, number])),
  });
  plots.push({ x: 0, z: 0, w: 44 / S, d: 16, kind: 'water', poly: worldRing(CREEK) });
  const lake = unscaled(LAKE.x, LAKE.z);
  plots.push({ x: lake.x, z: lake.z, w: (LAKE.r * 2) / S, d: (LAKE.r * 2) / S, kind: 'water', round: true });
  const stone = unscaled(1580, 40);
  const domeGeo = new SphereGeometry(170, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.46);
  const domePos = domeGeo.attributes.position;
  for (let i = 0; i < domePos.count; i++) {
    const x = domePos.getX(i);
    const y = domePos.getY(i);
    const z = domePos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const n = Math.sin(x * 0.05) * Math.cos(z * 0.04) * 10 + Math.sin(x * 0.16 + z * 0.11) * 5;
    domePos.setXYZ(i, x + (x / len) * n, y + (y / len) * n * 0.35, z + (z / len) * n);
  }
  domeGeo.computeVertexNormals();
  const dome = new Mesh(domeGeo, new MeshStandardMaterial({ color: 0x6a6662, roughness: 0.98, metalness: 0.04, flatShading: true }));
  dome.scale.set(1.7, 0.62, 1.35);
  dome.position.set(stone.x, 2, stone.z);
  dome.castShadow = true;
  b.core.add(dome);
  markers.push({ x: stone.x, z: stone.z, label: 'Stone Mountain', color: GOLD, priority: true });
  for (const [label, x, z] of [
    ['Chattahoochee River', -900, -400],
    ['Lake Lanier', LAKE.x, LAKE.z],
    ['Peachtree Creek', 280, -640],
    ['Yellow River', 1760, -200],
  ] as const) {
    const p = unscaled(x, z);
    markers.push({ x: p.x, z: p.z, label, color: '#7ec8d4', priority: true });
  }
  for (const [label, x, z] of [
    ['Georgia Tech', -40, -160],
    ['Midtown', 800, -100],
    ['Downtown', 320, 560],
    ['West Midtown', -900, -200],
    ['Buckhead', 360, -1260],
    ['Duluth', 1180, -1060],
    ['Hartsfield-Jackson ATL', 140, 1320],
  ] as const) {
    const p = unscaled(x, z);
    markers.push({ x: p.x, z: p.z, label, color: GOLD, priority: true });
  }

}
