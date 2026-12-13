import type { MatId } from '../core/Materials';
import { A, ll } from '../core/Coordinates';
import { placeSign } from './dress';
import type { Builder } from './geom';
import { plantLine, scatter, tree } from './props';
import { layCampusRoads } from './campusRoads';
import type { Marker, Plot, RoadLine } from './types';

const GOLD = '#f0d78c';
const NAVY = '#003057';

type Avoid = { x: number; z: number; r: number };

/** Rotate a local offset. +X is east and +Z is south when yaw is 0. */
function rot(x: number, z: number, ox: number, oz: number, yaw: number): { x: number; z: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: x + c * ox + s * oz, z: z - s * ox + c * oz };
}

/**
 * One shared-material mass, a roof cap, and glass plates on the long faces.
 * The glass material already repeats a window grid, so dorms and labs pick up
 * fenestration without a box per window.
 */
const BULK = 1.32;

function mass(b: Builder, x: number, z: number, w: number, d: number, h: number, mat: MatId, yaw = 0, solid = true): void {
  w *= BULK;
  d *= BULK;
  b.box(true, mat, w, h, d, x, h / 2, z, { ry: yaw }, solid);
  b.box(true, 'roof', w + 0.4, 0.26, d + 0.4, x, h + 0.1, z, { ry: yaw });
  if (h < 5) return;
  const glassH = h * 0.62;
  const glassY = h * 0.52;
  if (w >= d) {
    for (const side of [-1, 1]) {
      const p = rot(x, z, 0, side * (d / 2 + 0.1), yaw);
      b.box(true, 'glass', w * 0.84, glassH, 0.08, p.x, glassY, p.z, { ry: yaw });
    }
  } else {
    for (const side of [-1, 1]) {
      const p = rot(x, z, side * (w / 2 + 0.1), 0, yaw);
      b.box(true, 'glass', 0.08, glassH, d * 0.84, p.x, glassY, p.z, { ry: yaw });
    }
  }
}

function block(b: Builder, lat: number, lng: number, w: number, d: number, h: number, mat: MatId, yaw = 0): { x: number; z: number } {
  const p = ll(lat, lng);
  mass(b, p.x, p.z, w, d, h, mat, yaw);
  return p;
}

function wing(b: Builder, x: number, z: number, ox: number, oz: number, w: number, d: number, h: number, mat: MatId, yaw: number): void {
  const p = rot(x, z, ox, oz, yaw);
  mass(b, p.x, p.z, w, d, h, mat, yaw);
}

/** U-shaped brick courtyard. The open side faces south (+Z) before yaw. */
function courtyard(b: Builder, lat: number, lng: number, w: number, d: number, h: number, mat: MatId, yaw = 0): { x: number; z: number } {
  const p = ll(lat, lng);
  const t = 8;
  wing(b, p.x, p.z, 0, -(d - t) / 2, Math.max(8, w - t * 2), t, h, mat, yaw);
  wing(b, p.x, p.z, -(w - t) / 2, 0, t, d, h, mat, yaw);
  wing(b, p.x, p.z, (w - t) / 2, 0, t, d, h, mat, yaw);
  const lawn = rot(p.x, p.z, 0, t * 0.35, yaw);
  b.box(true, 'grass', Math.max(6, w - t * 2 - 2), 0.08, Math.max(6, d - t - 6), lawn.x, 0.08, lawn.z, { ry: yaw });
  b.box(true, 'paver', 2.2, 0.04, Math.max(4, d - t), p.x, 0.1, p.z, { ry: yaw });
  return p;
}

function deck(
  b: Builder,
  lat: number,
  lng: number,
  w: number,
  d: number,
  levels: number,
  yaw = 0,
  roof: 'plain' | 'courts' = 'plain',
): { x: number; z: number } {
  w *= BULK;
  d *= BULK;
  const p = ll(lat, lng);
  const levelH = 3.05;
  const top = levels * levelH;
  for (let i = 0; i < levels; i++) b.box(true, 'concrete', w, 0.24, d, p.x, 0.18 + i * levelH, p.z, { ry: yaw });
  const posts: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ];
  for (const [sx, sz] of posts) {
    const at = rot(p.x, p.z, sx * (w / 2 - 1.4), sz * (d / 2 - 1.4), yaw);
    b.box(true, 'concrete', 0.65, top, 0.65, at.x, top / 2, at.z);
  }
  b.colliders.push({ x: p.x, y: top / 2, z: p.z, hx: w / 2, hy: top / 2, hz: d / 2, rx: 0, ry: yaw, rz: 0 });
  if (roof === 'courts') {
    const tennis = rot(p.x, p.z, -w * 0.22, 0, yaw);
    b.box(true, 'water', w * 0.4, 0.05, d * 0.7, tennis.x, top + 0.08, tennis.z, { ry: yaw });
    b.box(true, 'lineWhite', w * 0.38, 0.02, 0.1, tennis.x, top + 0.12, tennis.z, { ry: yaw });
    b.box(true, 'lineWhite', 0.1, 0.02, d * 0.66, tennis.x, top + 0.12, tennis.z, { ry: yaw });
    const hoop = rot(p.x, p.z, w * 0.22, 0, yaw);
    b.box(true, 'trim', w * 0.34, 0.05, d * 0.4, hoop.x, top + 0.08, hoop.z, { ry: yaw });
    b.box(true, 'lineWhite', w * 0.32, 0.02, 0.1, hoop.x, top + 0.12, hoop.z, { ry: yaw });
    const board = rot(hoop.x, hoop.z, 0, d * 0.16, yaw);
    b.box(true, 'gold', 1.3, 0.7, 0.08, board.x, top + 1.3, board.z, { ry: yaw });
  }
  return p;
}

function linedField(b: Builder, lat: number, lng: number, w: number, d: number, bands: number): { x: number; z: number } {
  const p = ll(lat, lng);
  b.box(true, 'grass', w, 0.1, d, p.x, 0.07, p.z);
  b.box(true, 'lineWhite', w, 0.02, 0.12, p.x, 0.14, p.z - d / 2);
  b.box(true, 'lineWhite', w, 0.02, 0.12, p.x, 0.14, p.z + d / 2);
  b.box(true, 'lineWhite', 0.12, 0.02, d, p.x - w / 2, 0.14, p.z);
  b.box(true, 'lineWhite', 0.12, 0.02, d, p.x + w / 2, 0.14, p.z);
  for (let i = 1; i < bands; i++) {
    const tz = -d / 2 + (d * i) / bands;
    b.box(true, 'lineWhite', w * 0.96, 0.02, 0.1, p.x, 0.14, p.z + tz);
  }
  b.box(true, 'lineWhite', 0.12, 0.02, 8, p.x, 0.15, p.z);
  b.box(true, 'lineWhite', 8, 0.02, 0.12, p.x, 0.15, p.z);
  return p;
}

function oval(b: Builder, x: number, z: number, rx: number, rz: number, width: number, mat: MatId, y: number): void {
  const steps = 22;
  for (let i = 0; i < steps; i++) {
    const a0 = (i / steps) * Math.PI * 2;
    const a1 = ((i + 1) / steps) * Math.PI * 2;
    const x0 = Math.cos(a0) * rx;
    const z0 = Math.sin(a0) * rz;
    const x1 = Math.cos(a1) * rx;
    const z1 = Math.sin(a1) * rz;
    const len = Math.hypot(x1 - x0, z1 - z0);
    b.box(true, mat, width, 0.05, len * 1.2, x + (x0 + x1) / 2, y, z + (z0 + z1) / 2, { ry: Math.atan2(x1 - x0, z1 - z0) });
  }
}

function bleachers(b: Builder, x: number, z: number, len: number, yaw: number, rows = 6): void {
  for (let i = 0; i < rows; i++) {
    const at = rot(x, z, 0, 1.2 + i * 1.2, yaw);
    b.box(true, i % 2 ? 'seat' : 'brickDark', len, 0.4, 1.25, at.x, 0.32 + i * 0.36, at.z, { ry: yaw });
  }
}

function diamond(b: Builder, lat: number, lng: number, scale: number, yaw: number): { x: number; z: number } {
  const p = ll(lat, lng);
  b.box(true, 'grass', 78 * scale, 0.08, 82 * scale, p.x, 0.07, p.z, { ry: yaw });
  const clay = rot(p.x, p.z, 0, -8 * scale, yaw);
  b.box(true, 'terracotta', 24 * scale, 0.05, 24 * scale, clay.x, 0.12, clay.z, { ry: yaw + Math.PI / 4 });
  for (const side of [-1, 1]) {
    const ry = yaw + side * 0.62;
    const at = rot(p.x, p.z, 0, 16 * scale, ry);
    b.box(true, 'lineWhite', 0.16, 0.025, 42 * scale, at.x, 0.16, at.z, { ry });
  }
  for (const [ox, oz] of [
    [0, -2],
    [-9, 8],
    [9, 8],
    [0, 16],
  ] as const) {
    const base = rot(p.x, p.z, ox * scale, oz * scale, yaw);
    b.box(true, 'trim', 0.7 * scale, 0.08, 0.7 * scale, base.x, 0.18, base.z);
  }
  const stop = rot(p.x, p.z, 0, -10 * scale, yaw);
  b.box(true, 'metal', 16 * scale, 3.4, 0.2, stop.x, 1.7, stop.z, { ry: yaw }, true);
  for (const side of [-1, 1]) {
    const dug = rot(p.x, p.z, side * 16 * scale, -2 * scale, yaw);
    b.box(true, 'brickDark', 10 * scale, 2.4, 3.2 * scale, dug.x, 1.2, dug.z, { ry: yaw }, true);
  }
  const stand = rot(p.x, p.z, -22 * scale, 4 * scale, yaw);
  bleachers(b, stand.x, stand.z, 28 * scale, yaw + Math.PI / 2, 5);
  return p;
}

function tennisRow(b: Builder, lat: number, lng: number, count: number, along: 'x' | 'z'): { x: number; z: number } {
  const p = ll(lat, lng);
  for (let i = 0; i < count; i++) {
    const shift = (i - (count - 1) / 2) * 14;
    const x = p.x + (along === 'x' ? shift : 0);
    const z = p.z + (along === 'z' ? shift : 0);
    const yaw = along === 'x' ? 0 : Math.PI / 2;
    b.box(true, 'water', 11, 0.06, 22, x, 0.1, z, { ry: yaw });
    b.box(true, 'lineWhite', 10.4, 0.02, 0.1, x, 0.15, z, { ry: yaw });
    b.box(true, 'lineWhite', 0.1, 0.02, 21, x, 0.15, z, { ry: yaw });
    b.box(true, 'trim', 0.1, 0.9, 11, x, 0.55, z, { ry: yaw });
  }
  return p;
}

function mark(markers: Marker[], p: { x: number; z: number }, label: string): void {
  markers.push({ x: p.x, z: p.z, label, color: GOLD });
}

function note(avoid: Avoid[], p: { x: number; z: number }, r: number): void {
  avoid.push({ x: p.x, z: p.z, r });
}

export function fillCampus(b: Builder, roads: RoadLine[], plots: Plot[], markers: Marker[], rand: () => number): { x: number; z: number }[] {
  const avoid: Avoid[] = [
    { ...A.techTower, r: 40 },
    { ...A.bobbyDodd, r: 86 },
    { ...A.clough, r: 46 },
    { ...A.klaus, r: 64 },
    { ...A.library, r: 28 },
    { ...A.crosland, r: 18 },
    { ...A.skiles, r: 32 },
    { ...A.crc, r: 58 },
  ];

  const keepout = layCampusRoads(b, roads, plots, markers);
  const signAt = (lat: number, lng: number) => ll(lat, lng);
  const pkwy = signAt(33.7735, -84.40615);
  const hem = signAt(33.7793, -84.40235);
  const ferst = signAt(33.7767, -84.3974);
  const state = signAt(33.7789, -84.3977);
  const fowler = signAt(33.7749, -84.39175);
  const tenth = signAt(33.78082, -84.3972);
  placeSign(b.core, 'TECH PKWY', pkwy.x, 3.2, pkwy.z, Math.PI / 2, 6, 1.1, GOLD, NAVY);
  placeSign(b.core, 'HEMPHILL', hem.x, 3.2, hem.z, 0.7, 6, 1.1, '#f7f4ee', '#2a3036');
  placeSign(b.core, 'FERST DR', ferst.x, 3.2, ferst.z, 0.15, 6, 1.1, GOLD, NAVY);
  placeSign(b.core, 'STATE ST', state.x, 3.2, state.z, Math.PI / 2, 5.5, 1.05, '#f7f4ee', '#2a3036');
  placeSign(b.core, 'FOWLER ST', fowler.x, 3.2, fowler.z, Math.PI / 2, 6, 1.1, GOLD, NAVY);
  placeSign(b.core, '10TH ST', tenth.x, 3.2, tenth.z, 0, 5.5, 1.05, '#f7f4ee', '#1d6b3a');

  westCampus(b, markers, avoid);
  northCentral(b, markers, avoid, rand);
  northEast(b, markers, avoid);
  southEast(b, markers, avoid);
  academicCore(b, markers, avoid);

  scatter(b, -1100, -860, -900, -620, 18, 'oak', rand, avoid);
  scatter(b, -780, -860, -520, -620, 22, 'oak', rand, avoid);
  scatter(b, -200, -980, 80, -760, 16, 'oak', rand, avoid);
  scatter(b, 250, -220, 520, -40, 14, 'oak', rand, avoid);
  scatter(b, -360, -220, -140, -40, 12, 'oak', rand, avoid);
  plantLine(b, [ll(33.77116, -84.406), ll(33.77116, -84.392)], 30, 14, 'oak', rand);
  plantLine(b, [ll(33.78108, -84.406), ll(33.78108, -84.39)], 32, -14, 'lamp', rand);
  plantLine(b, [ll(33.7735, -84.4065), ll(33.7788, -84.4071)], 34, 12, 'lamp', rand);
  canopy(b, -1080, -980, 540, 90, 24, avoid, rand, keepout);
  return keepout;
}

const ROAD_X = [-1130, -824, -361, -106, 241, 301];
const ROAD_Z = [-954, -451, 139, -178];

function canopy(
  b: Builder,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  step: number,
  avoid: Avoid[],
  rand: () => number,
  keepout: { x: number; z: number }[] = [],
): void {
  for (let x = x0; x <= x1; x += step) {
    for (let z = z0; z <= z1; z += step) {
      const px = x + (rand() - 0.5) * step * 0.55;
      const pz = z + (rand() - 0.5) * step * 0.55;
      if (ROAD_X.some((vx) => Math.abs(px - vx) < 10)) continue;
      if (ROAD_Z.some((hz) => Math.abs(pz - hz) < 10)) continue;
      if (keepout.some((k) => (px - k.x) * (px - k.x) + (pz - k.z) * (pz - k.z) < 144)) continue;
      let blocked = false;
      for (const a of avoid) {
        const dx = px - a.x;
        const dz = pz - a.z;
        const reach = a.r + 3;
        if (dx * dx + dz * dz < reach * reach) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      tree(b, rand() > 0.82 ? 'pine' : 'oak', px, pz, 1.15 + rand() * 0.55, rand() * 6, true);
    }
  }
}

function westCampus(b: Builder, markers: Marker[], avoid: Avoid[]): void {
  const eighthA = courtyard(b, 33.7784, -84.4062, 52, 34, 12, 'brick');
  const eighthB = courtyard(b, 33.77905, -84.40545, 46, 32, 11, 'brickDark', 0.15);
  note(avoid, eighthA, 30);
  note(avoid, eighthB, 28);
  mark(markers, eighthA, '8th St Apts');

  const paper = block(b, 33.7804, -84.4045, 28, 16, 8, 'brick');
  note(avoid, paper, 18);
  mark(markers, paper, 'Paper Museum');
  const westVillage = block(b, 33.77937, -84.404917, 36, 22, 10, 'brick');
  b.box(true, 'glass', 24, 3.2, 0.12, westVillage.x, 3.2, westVillage.z + 11.2);
  note(avoid, westVillage, 24);
  mark(markers, westVillage, 'West Village');
  placeSign(b.core, 'WEST VILLAGE', westVillage.x, 6.4, westVillage.z + 12, 0, 9, 1.05, GOLD, NAVY);

  const zbar = block(b, 33.777558, -84.404843, 30, 16, 12, 'brickDark');
  b.box(true, 'pane', 22, 6, 0.1, zbar.x, 5.2, zbar.z + 8.4);
  note(avoid, zbar, 18);
  mark(markers, zbar, 'Zbar Hall');
  placeSign(b.core, 'ZBAR HALL', zbar.x, 8.2, zbar.z + 9, 0, 8, 1.05, '#f7f4ee', '#6e322c');

  const centerNorth = block(b, 33.780361, -84.402495, 26, 14, 11, 'brick');
  const centerSouth = block(b, 33.77985, -84.401862, 26, 14, 11, 'brick');
  note(avoid, centerNorth, 16);
  note(avoid, centerSouth, 16);
  mark(markers, { x: (centerNorth.x + centerSouth.x) / 2, z: (centerNorth.z + centerSouth.z) / 2 }, 'Center Street Apt');
  placeSign(b.core, 'CENTER STREET', centerNorth.x, 7.2, centerNorth.z + 8, 0, 8, 1, GOLD, NAVY);
  placeSign(b.core, 'CENTER STREET', centerSouth.x, 7.2, centerSouth.z + 8, 0, 8, 1, GOLD, NAVY);

  const gtpd = block(b, 33.781228, -84.403315, 20, 14, 8, 'brick');
  b.box(true, 'trim', 20.4, 1.1, 14.4, gtpd.x, 8.4, gtpd.z);
  b.box(true, 'gold', 3.2, 3.2, 0.2, gtpd.x, 4.2, gtpd.z + 7.2);
  note(avoid, gtpd, 14);
  mark(markers, gtpd, 'GTPD');
  placeSign(b.core, 'GTPD', gtpd.x, 6.2, gtpd.z + 7.6, 0, 6, 1.15, '#f0d78c', '#003057');

  const curran = deck(b, 33.77655, -84.4057, 46, 32, 5);
  note(avoid, curran, 26);
  mark(markers, curran, 'Curran Deck');

  const halls: [number, number, number, number, number, MatId, string][] = [
    [33.7779, -84.40415, 34, 14, 12, 'brick', 'Folk'],
    [33.77695, -84.40385, 30, 14, 11, 'brick', 'Maulding'],
    [33.77615, -84.40365, 28, 13, 11, 'brickDark', 'Armstrong'],
    [33.77655, -84.40515, 26, 14, 10, 'brick', 'Freeman'],
    [33.7758, -84.40535, 32, 15, 13, 'brickDark', 'Crecine'],
  ];
  for (const [lat, lng, w, d, h, mat, label] of halls) {
    const p = block(b, lat, lng, w, d, h, mat);
    note(avoid, p, Math.max(w, d) * 0.55);
    mark(markers, p, label);
  }
  const nelson = courtyard(b, 33.7774, -84.40485, 40, 28, 11, 'brick', 0.2);
  note(avoid, nelson, 24);
  mark(markers, nelson, 'Nelson-Shell');

  const couch = linedField(b, 33.778394, -84.402942, 78, 58, 4);
  note(avoid, couch, 52);
  mark(markers, couch, 'Burger Bowl');
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    tree(b, 'oak', couch.x + Math.cos(a) * 46, couch.z + Math.sin(a) * 36, 1.15, a, true);
  }

  const stamps = linedField(b, 33.77395, -84.40535, 96, 62, 5);
  note(avoid, stamps, 62);
  mark(markers, stamps, 'Stamps Field');
  const pit = rot(stamps.x, stamps.z, 58, 8, 0);
  b.box(true, 'stucco', 18, 0.12, 10, pit.x, 0.1, pit.z);
  b.box(true, 'trim', 0.08, 1.1, 9, pit.x, 0.7, pit.z);
  b.box(true, 'lineWhite', 16, 0.02, 0.1, pit.x, 0.18, pit.z);

  const whitehead = block(b, 33.77465, -84.40255, 42, 22, 12, 'marble');
  b.box(true, 'glass', 36, 6, 0.12, whitehead.x, 5, whitehead.z + 11.2);
  note(avoid, whitehead, 24);
  mark(markers, whitehead, 'Whitehead');
  placeSign(b.core, 'WHITEHEAD', whitehead.x, 8, whitehead.z + 12, 0, 8, 1.1, NAVY, '#f7f4ee');
}

function northCentral(b: Builder, markers: Marker[], avoid: Avoid[], rand: () => number): void {
  const gtriA = block(b, 33.78072, -84.4015, 48, 22, 16, 'concrete');
  const gtriB = block(b, 33.78058, -84.3995, 36, 20, 14, 'brick');
  note(avoid, gtriA, 28);
  note(avoid, gtriB, 22);
  mark(markers, gtriA, 'GTRI');

  const dalney = deck(b, 33.7804, -84.40245, 52, 34, 6);
  const northDeck = deck(b, 33.77965, -84.40035, 48, 36, 5);
  note(avoid, dalney, 30);
  note(avoid, northDeck, 28);
  mark(markers, dalney, 'Dalney W22');
  mark(markers, northDeck, 'North Deck W23');

  const eco = ll(33.77815, -84.40155);
  b.cyl(true, 'grass', 28, 28, 0.06, eco.x, 0.03, eco.z, {}, 22);
  b.cyl(true, 'stone', 4.2, 4.2, 0.5, eco.x, 0.35, eco.z, {}, 12);
  b.cyl(true, 'water', 2.4, 2.4, 0.2, eco.x, 0.55, eco.z, {}, 12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.box(true, 'trim', 2.4, 0.08, 0.9, eco.x + Math.cos(a) * 3.2, 0.2, eco.z + Math.sin(a) * 3.2, { ry: a });
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    tree(b, 'oak', eco.x + Math.cos(a) * 34, eco.z + Math.sin(a) * 34, 1.05 + (i % 3) * 0.12, a, true);
  }
  note(avoid, eco, 36);
  mark(markers, eco, 'Eco-Commons');

  const kendeda = ll(33.7785, -84.3995);
  mass(b, kendeda.x, kendeda.z, 34, 20, 11, 'glass');
  b.box(true, 'terracotta', 52, 0.55, 34, kendeda.x, 11.22, kendeda.z);
  b.box(true, 'gold', 46, 0.1, 28, kendeda.x, 11.55, kendeda.z);
  for (const [ox, oz] of [
    [-22, -14],
    [22, -14],
    [-22, 14],
    [22, 14],
    [-22, 0],
    [22, 0],
  ] as const) {
    b.box(true, 'trim', 0.45, 11.3, 0.45, kendeda.x + ox, 5.65, kendeda.z + oz);
  }
  note(avoid, kendeda, 28);
  mark(markers, kendeda, 'Kendeda');
  placeSign(b.core, 'KENDEDA', kendeda.x, 8.2, kendeda.z + 12, 0, 8, 1.15, '#3d2914', '#f3e6cf');

  const crb = block(b, 33.7771, -84.40115, 40, 22, 15, 'concrete');
  const ebb = block(b, 33.77915, -84.39745, 44, 26, 18, 'glass');
  const howey = block(b, 33.77735, -84.39845, 52, 24, 16, 'brick');
  const mrdc = block(b, 33.7765, -84.40015, 36, 22, 14, 'concrete');
  const callaway = block(b, 33.7761, -84.39925, 32, 20, 13, 'brick');
  note(avoid, crb, 24);
  note(avoid, ebb, 26);
  note(avoid, howey, 28);
  note(avoid, mrdc, 22);
  note(avoid, callaway, 20);
  mark(markers, crb, 'Centennial');
  mark(markers, ebb, 'EBB');
  const bio = ll(33.778874, -84.396626);
  b.box(true, 'paver', 18, 0.06, 16, bio.x, 0.08, bio.z);
  b.box(true, 'grass', 10, 0.05, 8, bio.x, 0.1, bio.z);
  note(avoid, bio, 12);
  mark(markers, bio, 'BioQuad');
  placeSign(b.core, 'BIOTECH QUAD', bio.x, 2.4, bio.z + 9, 0, 8, 1.05, '#f7f4ee', '#1d4a32');
  mark(markers, howey, 'Howey');
  mark(markers, mrdc, 'MRDC');
  mark(markers, callaway, 'Callaway');

  const whitaker = block(b, 33.7787, -84.39705, 34, 20, 15, 'brick');
  const mse = block(b, 33.7795, -84.39605, 40, 22, 17, 'glass');
  const ford = block(b, 33.77855, -84.39525, 38, 22, 16, 'concrete');
  note(avoid, whitaker, 22);
  note(avoid, mse, 24);
  note(avoid, ford, 24);
  mark(markers, whitaker, 'Whitaker');
  mark(markers, mse, 'MS&E');
  mark(markers, ford, 'Ford ES&T');
  const coc = block(b, 33.777449, -84.397353, 22, 16, 16, 'glass');
  b.box(true, 'brick', 22.4, 2.2, 16.4, coc.x, 15.2, coc.z);
  b.box(true, 'gold', 14, 0.35, 0.2, coc.x, 12.4, coc.z + 8.3);
  note(avoid, coc, 16);
  mark(markers, coc, 'CoC');
  placeSign(b.core, 'COLLEGE OF COMPUTING', coc.x, 9.4, coc.z + 8.6, 0, 12, 1.05, '#f0d78c', '#003057');

  const house = ll(33.7802, -84.39495);
  mass(b, house.x, house.z, 16, 12, 7, 'marble');
  b.box(true, 'roof', 18, 2.2, 14, house.x, 8.2, house.z);
  note(avoid, house, 16);
  mark(markers, house, "President's House");
  scatter(b, house.x - 34, house.z - 30, house.x + 36, house.z + 28, 18, 'oak', rand, [{ ...house, r: 14 }, ...avoid]);
}

function northEast(b: Builder, markers: Marker[], avoid: Avoid[]): void {
  const track = ll(33.77755, -84.3923);
  b.box(true, 'grass', 52, 0.08, 86, track.x, 0.06, track.z);
  oval(b, track.x, track.z, 28, 46, 7.2, 'stucco', 0.12);
  oval(b, track.x, track.z, 24.5, 41.5, 2.4, 'water', 0.16);
  b.box(true, 'lineWhite', 0.12, 0.02, 70, track.x, 0.18, track.z);
  note(avoid, track, 56);
  mark(markers, track, 'Griffin Track');

  const brock = ll(33.7778, -84.3936);
  b.cyl(true, 'trim', 16, 16, 74, brock.x, 16, brock.z, { rx: Math.PI / 2 }, 16, true);
  b.box(true, 'glass', 8, 4, 0.2, brock.x + 8, 3, brock.z + 30);
  note(avoid, brock, 40);
  mark(markers, brock, 'Brock Facility');
  const practice = linedField(b, 33.77715, -84.3946, 48, 92, 8);
  note(avoid, practice, 58);
  mark(markers, practice, 'Practice Field');

  const chandler = diamond(b, 33.77765, -84.394614, 1, 0.4);
  note(avoid, chandler, 46);
  mark(markers, chandler, 'Baseball Field');
  placeSign(b.core, 'RUSS CHANDLER', chandler.x, 4.2, chandler.z + 36, 0.4, 9, 1.15, NAVY, GOLD);

  const byers = block(b, 33.77685, -84.39175, 36, 22, 10, 'trim');
  note(avoid, byers, 22);
  mark(markers, byers, 'Byers Tennis');
  const courts = tennisRow(b, 33.77705, -84.3902, 4, 'z');
  note(avoid, courts, 30);

  const mewborn = diamond(b, 33.7789, -84.3911, 0.72, -0.3);
  note(avoid, mewborn, 34);
  mark(markers, mewborn, 'Mewborn Field');

  const mcc = ll(33.780686, -84.392788);
  b.cyl(true, 'concrete', 38, 38, 0.2, mcc.x, 0.12, mcc.z, {}, 20);
  b.cyl(true, 'steel', 30, 32, 14, mcc.x, 7.1, mcc.z, {}, 20, true);
  b.cyl(true, 'trim', 24, 30, 6, mcc.x, 16.2, mcc.z, {}, 16);
  b.cyl(true, 'steel', 12, 22, 4.5, mcc.x, 20.8, mcc.z, {}, 14);
  b.cyl(true, 'gold', 1.2, 3.2, 2.4, mcc.x, 24, mcc.z, {}, 8);
  note(avoid, mcc, 36);
  mark(markers, mcc, 'McCamish');
  placeSign(b.core, 'McCAMISH', mcc.x, 6, mcc.z + 34, 0, 9, 1.3, NAVY, '#f4f7fb');

  const okeefe = block(b, 33.7754, -84.3916, 32, 20, 12, 'brick');
  const language = block(b, 33.77505, -84.3901, 26, 16, 10, 'stucco');
  note(avoid, okeefe, 20);
  note(avoid, language, 16);
  mark(markers, okeefe, "O'Keefe");
  mark(markers, language, 'Language Inst.');

  for (let i = 0; i < 7; i++) {
    const lat = 33.77215 + i * 0.00032;
    const house = block(b, lat, -84.39035, 14, 12, 8 + (i % 3), i % 2 ? 'brick' : 'stucco', 0.08);
    note(avoid, house, 12);
  }
  mark(markers, ll(33.7732, -84.39035), 'Greek Row');
}

function southEast(b: Builder, markers: Marker[], avoid: Avoid[]): void {
  const peters = deck(b, 33.77455, -84.3913, 70, 42, 5, 0.08, 'courts');
  note(avoid, peters, 38);
  mark(markers, peters, 'Peters Deck');
  placeSign(b.core, 'PETERS DECK', peters.x, 12, peters.z + 24, 0.1, 8, 1.15, NAVY, GOLD);

  const towers = block(b, 33.7745, -84.3899, 22, 18, 32, 'brick');
  const towersB = block(b, 33.7745, -84.38955, 18, 16, 28, 'brickDark');
  const glenn = courtyard(b, 33.77355, -84.39075, 36, 24, 12, 'brick');
  const harrison = courtyard(b, 33.7731, -84.3895, 34, 22, 11, 'brickDark', 0.1);
  const howell = block(b, 33.7742, -84.3894, 30, 14, 12, 'brick');
  const smith = courtyard(b, 33.77295, -84.3902, 32, 22, 11, 'brick');
  const brittain = block(b, 33.772446, -84.39126, 28, 20, 8, 'brick');
  b.box(true, 'grass', 36, 0.08, 28, brittain.x, 0.06, brittain.z);
  b.box(true, 'paver', 3, 0.04, 22, brittain.x, 0.1, brittain.z);
  for (const p of [towers, towersB, glenn, harrison, howell, smith, brittain]) note(avoid, p, 16);
  mark(markers, towers, 'Towers');
  mark(markers, glenn, 'Glenn');
  mark(markers, harrison, 'Harrison');
  mark(markers, howell, 'Howell');
  mark(markers, smith, 'Smith');
  mark(markers, brittain, 'Brittain');
  placeSign(b.core, 'BRITTAIN', brittain.x, 5.2, brittain.z + 12, 0, 7, 1.05, GOLD, '#6e322c');
}

function academicCore(b: Builder, markers: Marker[], avoid: Avoid[]): void {
  const halls: [number, number, number, number, number, MatId, string][] = [
    [33.77315, -84.39545, 28, 16, 12, 'brick', 'Weber'],
    [33.77385, -84.39415, 32, 18, 13, 'brick', 'Old CE'],
    [33.77285, -84.3969, 26, 16, 12, 'brickDark', 'Stephen C. Hall'],
    [33.77495, -84.39505, 24, 16, 11, 'concrete', 'Daniel Lab'],
    [33.77405, -84.3973, 30, 16, 12, 'brick', 'French'],
    [33.77345, -84.3978, 28, 16, 13, 'brick', 'Caddell'],
    [33.7722, -84.39745, 34, 18, 14, 'brickDark', 'Bunger-Henry'],
    [33.7757, -84.3944, 36, 20, 15, 'brick', 'Boggs'],
    [33.77495, -84.3988, 40, 24, 12, 'brick', 'Ferst Center'],
    [33.77465, -84.3981, 26, 16, 11, 'concrete', 'Smithgall'],
    [33.774599, -84.401638, 32, 18, 10, 'trim', 'Exhibition Hall'],
    [33.775436, -84.401228, 48, 26, 14, 'concrete', 'Instructional Center'],
    [33.77535, -84.4022, 40, 22, 13, 'brick', 'Groseclose'],
    [33.77515, -84.4017, 22, 14, 10, 'brickDark', 'ISyE Annex'],
  ];
  for (const [lat, lng, w, d, h, mat, label] of halls) {
    const p = block(b, lat, lng, w, d, h, mat);
    note(avoid, p, Math.max(w, d) * 0.55);
    mark(markers, p, label);
  }

  const whistle = ll(33.77455, -84.3938);
  mass(b, whistle.x, whistle.z, 14, 12, 8, 'brick');
  b.cyl(true, 'metal', 0.55, 0.7, 14, whistle.x + 4, 7, whistle.z - 2, {}, 8, true);
  b.cyl(true, 'gold', 0.15, 0.35, 1.2, whistle.x + 4, 14.6, whistle.z - 2, {}, 6);
  note(avoid, whistle, 12);
  mark(markers, whistle, 'Holland Whistle');

  const icSign = ll(33.775436, -84.401228);
  placeSign(b.core, 'INSTRUCTIONAL CENTER', icSign.x, 7.2, icSign.z + 16, 0, 12, 1.05, '#f7f4ee', '#2a3036');
  const exhibit = ll(33.774599, -84.401638);
  placeSign(b.core, 'EXHIBITION HALL', exhibit.x, 6.2, exhibit.z + 12, 0, 10, 1.05, GOLD, NAVY);
  placeSign(b.core, 'SKILES', A.skiles.x, 8, A.skiles.z + 24, 0, 6, 1.1, '#f4efe4', '#6e322c');
  placeSign(b.core, 'FERST CENTER', ll(33.77495, -84.3988).x, 7, ll(33.77495, -84.3988).z + 14, 0, 8, 1.1, GOLD, NAVY);
}
