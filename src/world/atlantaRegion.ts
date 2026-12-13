import { BoxGeometry, Group, InstancedMesh, Matrix4, MeshStandardMaterial } from 'three';
import { placeSign } from './dress';
import type { MatId } from '../core/Materials';
import { CAMPUS_SCALE, unscaled } from './flags';
import type { Builder } from './geom';
import type { GtLandmark } from './gtLandmarks';
import { tree } from './props';
import { addRoad, flat } from './roads';
import type { Marker, Plot, RoadLine } from './types';

const S = CAMPUS_SCALE;
const GOLD = '#f0d78c';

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
    const span = Math.max(lm.d, 80);
    box(b, 'concrete', x, z, span, lm.w, 0.8, 1.15, true);
    box(b, 'trim', x, z - lm.w / 2, span, 0.45, 1.15, 1.9);
    box(b, 'trim', x, z + lm.w / 2, span, 0.45, 1.15, 1.9);
  } else if (lm.kind === 'ferris') {
    const p = unscaled(x, z);
    b.cyl(true, 'metal', 0.35 / S, 0.35 / S, 26, p.x, 14, p.z, {}, 8, true);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      box(b, i % 2 ? 'gold' : 'brick', x + Math.cos(a) * 12, z + Math.sin(a) * 7, 2.4, 2, 1.8, 14 + Math.sin(a) * 11);
    }
  }
  const face = unscaled(x, z + d / 2 + 1);
  if (lm.name === 'The Varsity') placeSign(b.core, 'THE VARSITY', face.x, h + 3, face.z, 0, 22, 4, '#ffffff', '#c8102e', true);
  if (lm.name === 'World of Coca-Cola' || lm.name === 'Coca-Cola HQ') placeSign(b.core, 'Coca-Cola', face.x, h + 2, face.z, 0, 18, 3.2, '#ffffff', '#e10600', true);
  if (lm.name === 'H Mart Duluth') placeSign(b.core, 'H MART', face.x, h + 2.4, face.z, 0, 16, 3, '#ffffff', '#e10600', true);
  if (lm.name === 'Life4Cut') placeSign(b.core, '인생네컷', face.x, h + 2, face.z, 0, 12, 2.4, '#ff4f93', '#fff6fb', true);
  if (lm.name === 'Fox Theatre') placeSign(b.core, 'FOX', face.x, h * 0.7, face.z, 0, 10, 3, '#1a1208', '#e6c15a', true);
}

function connector(b: Builder): void {
  const x = 348;
  const z0 = -760;
  const z1 = 520;
  const width = 86;
  const mid = (z0 + z1) / 2;
  const len = z1 - z0;
  box(b, 'concrete', x, mid, width + 8, len, 0.35, -2.35);
  box(b, 'asphalt', x, mid, width, len, 0.12, -2.1);
  box(b, 'lineYellow', x, mid, 0.28, len, 0.04, -2.0);
  box(b, 'concrete', x - width / 2 - 1.2, mid, 2.2, len, 2.6, -0.85, true);
  box(b, 'concrete', x + width / 2 + 1.2, mid, 2.2, len, 2.6, -0.85, true);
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
      pose.setPosition(car.x, -1.35, car.z);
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

function highways(b: Builder, roads: RoadLine[]): void {
  const line = (pts: [number, number][], kind: 'highway' | 'avenue' | 'path' = 'highway') => {
    addRoad(
      b,
      flat(pts.map(([x, z]) => unscaled(x, z)), 0.09),
      { width: (kind === 'path' ? 4 : kind === 'avenue' ? 14 : 18) / S, kind, map: roads, sidewalk: kind === 'avenue', multiLane: kind === 'highway' },
    );
  };
  line([
    [348, -900],
    [348, -200],
    [360, 200],
    [200, 700],
    [120, 1200],
  ]);
  line([
    [200, -291],
    [470, -40],
    [700, -80],
    [980, -60],
  ], 'avenue');
  line([
    [160, 71],
    [348, 71],
    [560, 40],
    [700, 160],
  ], 'avenue');
  line([
    [400, -700],
    [360, -1000],
    [340, -1400],
  ]);
  line([
    [760, -40],
    [980, -400],
    [1160, -1100],
  ]);
  line([
    [-200, -640],
    [-480, -800],
  ], 'avenue');
  line([
    [860, 180],
    [900, 320],
    [860, 460],
  ], 'path');
}

/** Compact Metro Atlanta and the immediate GT edge. Campus geometry is left alone. */
export function buildAtlantaRegion(b: Builder, roads: RoadLine[], plots: Plot[], markers: Marker[]): void {
  const pad = new InstancedMesh(new BoxGeometry(4600, 0.08, 4600), new MeshStandardMaterial({ color: 0x3f6a3a, roughness: 0.95 }), 1);
  pad.position.y = -0.06;
  pad.frustumCulled = false;
  pad.receiveShadow = true;
  b.root.add(pad);

  for (const [x, z, rw, rh] of [
    [620, -420, 160, 6],
    [80, 360, 140, 5],
    [-980, -240, 150, 7],
    [40, -860, 130, 5],
    [1400, -600, 180, 8],
  ] as const) {
    const p = unscaled(x, z);
    b.cyl(true, 'grass', rw / S, rw / S, rh, p.x, rh / 2, p.z, {}, 14);
  }

  connector(b);
  traffic(b);
  railAndTrain(b);
  homePark(b);
  for (const lm of LANDMARKS) drawLandmark(b, lm);

  filler(b, 760, -90, 7, 48);
  filler(b, 360, 560, 6, 40);
  filler(b, 380, -1320, 5, 70);
  filler(b, -520, -860, 4, 36);
  filler(b, 1180, -1120, 4, 16);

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

  for (const lm of LANDMARKS) {
    const p = unscaled(lm.x, lm.z);
    markers.push({ x: p.x, z: p.z, label: lm.name, color: GOLD, priority: true });
    plots.push({ x: p.x, z: p.z, w: lm.w / S, d: lm.d / S, kind: lm.kind === 'park' || lm.kind === 'quarry' ? 'field' : 'building' });
  }
  for (const [label, x, z] of [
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

  const fence = 1680;
  for (const [x, z, w, d] of [
    [0, fence, fence * 2, 12],
    [0, -fence, fence * 2, 12],
    [fence, 0, 12, fence * 2],
    [-fence, 0, 12, fence * 2],
  ] as const) {
    const p = unscaled(x, z);
    b.colliders.push({ x: p.x, y: 6, z: p.z, hx: (w / S) / 2, hy: 6, hz: (d / S) / 2, rx: 0, ry: 0, rz: 0 });
  }
}
