import type { MatId } from '../core/Materials';
import { A, ll } from '../core/Coordinates';
import { CAMPUS_SCALE, unscaled } from './flags';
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
const DEG = Math.PI / 180;

/** OSM footprint in compact metres, height in real metres, no extra bulk. */
function fit(
  b: Builder,
  cx: number,
  cz: number,
  ew: number,
  ns: number,
  h: number,
  mat: MatId,
  yaw = 0,
  solid = true,
): { x: number; z: number } {
  const p = unscaled(cx, cz);
  const w = ew / CAMPUS_SCALE;
  const d = ns / CAMPUS_SCALE;
  b.box(true, mat, w, h, d, p.x, h / 2, p.z, { ry: yaw }, solid);
  if (h >= 5) {
    b.box(true, 'roof', w + 0.5, 0.28, d + 0.5, p.x, h + 0.12, p.z, { ry: yaw });
    b.box(true, 'glass', w * 0.72, h * 0.45, 0.1, p.x, h * 0.42, p.z + (d / 2 + 0.08) * Math.cos(yaw), { ry: yaw });
  }
  return p;
}

function deckC(b: Builder, cx: number, cz: number, ew: number, ns: number, levels: number, yaw = 0): { x: number; z: number } {
  const p = unscaled(cx, cz);
  const w = ew / CAMPUS_SCALE;
  const d = ns / CAMPUS_SCALE;
  const levelH = 3.05;
  const top = levels * levelH;
  for (let i = 0; i < levels; i++) b.box(true, 'concrete', w, 0.26, d, p.x, 0.2 + i * levelH, p.z, { ry: yaw });
  b.colliders.push({ x: p.x, y: top / 2, z: p.z, hx: w / 2, hy: top / 2, hz: d / 2, rx: 0, ry: yaw, rz: 0 });
  return p;
}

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

function diamondAt(b: Builder, cx: number, cz: number, ew: number, ns: number, yaw: number): { x: number; z: number } {
  const p = unscaled(cx, cz);
  const w = ew / CAMPUS_SCALE;
  const d = ns / CAMPUS_SCALE;
  const scale = w / 78;
  b.box(true, 'grass', w, 0.08, d, p.x, 0.07, p.z, { ry: yaw });
  const clay = rot(p.x, p.z, 0, -8 * scale, yaw);
  b.box(true, 'terracotta', 24 * scale, 0.05, 24 * scale, clay.x, 0.12, clay.z, { ry: yaw + Math.PI / 4 });
  for (const side of [-1, 1]) {
    const ry = yaw + side * 0.62;
    const at = rot(p.x, p.z, 0, 16 * scale, ry);
    b.box(true, 'lineWhite', 0.16, 0.025, Math.min(d * 0.7, 42 * scale), at.x, 0.16, at.z, { ry });
  }
  const stop = rot(p.x, p.z, 0, -10 * scale, yaw);
  b.box(true, 'metal', 16 * scale, 3.4, 0.2, stop.x, 1.7, stop.z, { ry: yaw }, true);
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
  techGreen(b, markers, avoid);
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
  const eighthA = fit(b, -577, -501, 44.9, 38.6, 12, 'brick');
  const eighthB = fit(b, -526, -501, 30.4, 39.2, 11, 'brickDark');
  fit(b, -555, -486, 44.5, 21.9, 8, 'brick');
  note(avoid, eighthA, 36);
  note(avoid, eighthB, 30);
  mark(markers, eighthA, '8th St Apts');

  const paper = block(b, 33.7804, -84.4045, 28, 16, 8, 'brick');
  note(avoid, paper, 18);
  mark(markers, paper, 'Paper Museum');
  const westVillage = fit(b, -530, -447, 40.9, 28.0, 12, 'brick');
  note(avoid, westVillage, 28);
  mark(markers, westVillage, 'West Village');
  placeSign(b.core, 'WEST VILLAGE', westVillage.x, 6.4, westVillage.z + 28 / CAMPUS_SCALE / 2 + 1, 0, 9, 1.05, GOLD, NAVY);

  const zbar = fit(b, -537, -330, 39.6, 22.0, 14, 'brickDark');
  note(avoid, zbar, 24);
  mark(markers, zbar, 'Zbar Hall');
  placeSign(b.core, 'ZBAR HALL', zbar.x, 8.2, zbar.z + 22 / CAMPUS_SCALE / 2 + 1, 0, 8, 1.05, '#f7f4ee', '#6e322c');

  const centerNorth = fit(b, -407, -511, 42.9, 10.4, 14, 'brick');
  const centerSouth = fit(b, -372, -478, 60.7, 10.4, 14, 'brick');
  note(avoid, centerNorth, 24);
  note(avoid, centerSouth, 32);
  mark(markers, unscaled(-385, -495), 'Center Street Apt');
  placeSign(b.core, 'CENTER STREET', centerNorth.x, 7.2, centerNorth.z + 8, 0, 8, 1, GOLD, NAVY);
  placeSign(b.core, 'CENTER STREET', centerSouth.x, 7.2, centerSouth.z + 8, 0, 8, 1, GOLD, NAVY);

  const gtpd = fit(b, -458, -569, 42.0, 11.4, 8, 'brick');
  b.box(true, 'gold', 3.2, 3.2, 0.2, gtpd.x, 4.2, gtpd.z + 6);
  note(avoid, gtpd, 24);
  mark(markers, gtpd, 'GTPD');
  placeSign(b.core, 'GTPD', gtpd.x, 6.2, gtpd.z + 7.6, 0, 6, 1.15, '#f0d78c', '#003057');

  const curran = deckC(b, -576, -437, 43.1, 48.0, 5);
  note(avoid, curran, 32);
  mark(markers, curran, 'Curran Deck');

  const maulding = fit(b, -576, -296, 32.7, 50.0, 16, 'brick');
  const crecine = fit(b, -470, -498, 52.6, 42.4, 13, 'brickDark', -56 * DEG);
  const freeman = fit(b, -490, -333, 15.0, 22.2, 10, 'brick');
  const nelson = fit(b, -570, -371, 62.2, 54.7, 13, 'brick');
  note(avoid, maulding, 20);
  note(avoid, crecine, 32);
  note(avoid, freeman, 32);
  note(avoid, nelson, 28);
  mark(markers, maulding, 'Maulding');
  mark(markers, crecine, 'Crecine');
  mark(markers, freeman, 'Freeman');
  mark(markers, nelson, 'Nelson-Shell');

  const couch = fit(b, -435, -391, 81.0, 141.0, 0.2, 'grass', 0, false);
  b.box(true, 'lineWhite', 81 / CAMPUS_SCALE * 0.92, 0.02, 0.12, couch.x, 0.22, couch.z);
  b.box(true, 'lineWhite', 0.12, 0.02, 141 / CAMPUS_SCALE * 0.92, couch.x, 0.22, couch.z);
  note(avoid, couch, 80);
  mark(markers, couch, 'Burger Bowl');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    tree(b, 'oak', couch.x + Math.cos(a) * (48 / CAMPUS_SCALE), couch.z + Math.sin(a) * (76 / CAMPUS_SCALE), 1.15, a, true);
  }

  const stamps = fit(b, -478, -284, 114.3, 49.5, 0.16, 'grass', 0, false);
  b.box(true, 'lineWhite', 100 / CAMPUS_SCALE, 0.02, 0.12, stamps.x, 0.2, stamps.z);
  note(avoid, stamps, 70);
  mark(markers, stamps, 'Stamps Field');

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

  const dalney = deckC(b, -304, -496, 47.9, 33.9, 6);
  const northDeck = deckC(b, -196, -499, 54.9, 34.9, 5);
  const crcDeck = deckC(b, -489, -245, 90.4, 28.8, 4);
  note(avoid, crcDeck, 50);
  mark(markers, crcDeck, 'CRC Deck');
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

  const kendeda = fit(b, -253, -412, 20.3, 39.3, 11, 'glass');
  b.box(true, 'terracotta', 20.3 / CAMPUS_SCALE + 4, 0.55, 39.3 / CAMPUS_SCALE + 2, kendeda.x, 11.22, kendeda.z);
  b.box(true, 'gold', 18 / CAMPUS_SCALE, 0.1, 30 / CAMPUS_SCALE, kendeda.x, 11.55, kendeda.z);
  for (const [ox, oz] of [
    [-14, -28],
    [14, -28],
    [-14, 28],
    [14, 28],
    [-14, 0],
    [14, 0],
  ] as const) {
    b.box(true, 'trim', 0.45, 11.3, 0.45, kendeda.x + ox, 5.65, kendeda.z + oz);
  }
  note(avoid, kendeda, 28);
  mark(markers, kendeda, 'Kendeda');
  placeSign(b.core, 'KENDEDA', kendeda.x, 8.2, kendeda.z + 12, 0, 8, 1.15, '#3d2914', '#f3e6cf');

  const crb = block(b, 33.7771, -84.40115, 40, 22, 15, 'concrete');
  const ebb = fit(b, -193, -544, 58.0, 28.6, 20, 'glass');
  const howeyW = fit(b, -207, -324, 36.7, 28.0, 16, 'brick');
  const howey = fit(b, -176, -324, 14.7, 39.0, 16, 'brick');
  const mrdc = fit(b, -305, -295, 68.7, 34.8, 16, 'concrete', 49 * DEG);
  const callaway = fit(b, -351, -336, 25.9, 55.8, 13, 'brick');
  note(avoid, howeyW, 24);
  note(avoid, crb, 24);
  note(avoid, ebb, 26);
  note(avoid, howey, 28);
  note(avoid, mrdc, 22);
  note(avoid, callaway, 20);
  mark(markers, crb, 'Centennial');
  mark(markers, ebb, 'EBB');
  const bio = fit(b, -96, -417, 24.0, 25.3, 0.18, 'grass', 0, false);
  b.box(true, 'paver', 2.2, 0.04, 25.3 / CAMPUS_SCALE * 0.86, bio.x, 0.16, bio.z);
  b.box(true, 'paver', 24 / CAMPUS_SCALE * 0.86, 0.04, 2.2, bio.x, 0.16, bio.z);
  note(avoid, bio, 12);
  mark(markers, bio, 'BioQuad');
  placeSign(b.core, 'BIOTECH QUAD', bio.x, 2.4, bio.z + 9, 0, 8, 1.05, '#f7f4ee', '#1d4a32');
  mark(markers, howey, 'Howey');
  mark(markers, mrdc, 'MRDC');
  mark(markers, callaway, 'Callaway');

  const whitaker = fit(b, -110, -393, 43.2, 17.7, 15, 'brick');
  const mse = block(b, 33.7795, -84.39605, 40, 22, 17, 'glass');
  const ford = fit(b, -64, -416, 37.9, 74.1, 16, 'concrete');
  const ibb = fit(b, -133, -426, 41.8, 56.0, 20, 'brick');
  note(avoid, ibb, 32);
  mark(markers, ibb, 'IBB');
  note(avoid, whitaker, 22);
  note(avoid, mse, 24);
  note(avoid, ford, 24);
  mark(markers, whitaker, 'Whitaker');
  mark(markers, mse, 'MS&E');
  mark(markers, ford, 'Ford ES&T');
  const coc = fit(b, -133, -322, 38.8, 39.2, 16, 'glass');
  b.box(true, 'brick', 38.8 / CAMPUS_SCALE + 0.6, 2.2, 39.2 / CAMPUS_SCALE + 0.6, coc.x, 15.2, coc.z);
  b.box(true, 'gold', 18, 0.35, 0.2, coc.x, 12.4, coc.z + 18);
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

function techGreen(b: Builder, markers: Marker[], avoid: Avoid[]): void {
  const p = unscaled(-136, -146);
  const w = 44.5 / CAMPUS_SCALE;
  const d = 67 / CAMPUS_SCALE;
  b.box(true, 'grass', w, 0.14, d, p.x, 0.08, p.z);
  b.box(true, 'paver', 2.6, 0.05, d * 0.9, p.x, 0.16, p.z);
  b.box(true, 'paver', w * 0.9, 0.05, 2.6, p.x, 0.16, p.z);
  const diag = Math.hypot(w, d) * 0.62;
  b.box(true, 'paver', 2.2, 0.05, diag, p.x, 0.17, p.z, { ry: Math.atan2(w, d) });
  b.box(true, 'paver', 2.2, 0.05, diag, p.x, 0.17, p.z, { ry: -Math.atan2(w, d) });
  note(avoid, p, 40);
  void markers;
}

function northEast(b: Builder, markers: Marker[], avoid: Avoid[]): void {
  const track = unscaled(2, -474);
  const ew = 102.6 / CAMPUS_SCALE;
  const ns = 54.4 / CAMPUS_SCALE;
  b.box(true, 'grass', ew, 0.08, ns, track.x, 0.06, track.z);
  oval(b, track.x, track.z, ew * 0.42, ns * 0.34, 7.2, 'stucco', 0.12);
  oval(b, track.x, track.z, ew * 0.34, ns * 0.24, 2.4, 'water', 0.16);
  b.box(true, 'lineWhite', ew * 0.62, 0.02, 0.12, track.x, 0.18, track.z);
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

  const chandler = diamondAt(b, 7, -340, 85.2, 79.0, 0.4);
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

  const mcc = unscaled(109, -530);
  b.cyl(true, 'concrete', 58, 60, 0.2, mcc.x, 0.12, mcc.z, {}, 20);
  b.cyl(true, 'steel', 46, 50, 14, mcc.x, 7.1, mcc.z, {}, 20, true);
  b.cyl(true, 'trim', 36, 46, 6, mcc.x, 16.2, mcc.z, {}, 16);
  b.cyl(true, 'steel', 18, 34, 4.5, mcc.x, 20.8, mcc.z, {}, 14);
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
  const peters = deckC(b, 67, -164, 107, 31.5, 5, -105 * DEG);
  note(avoid, peters, 38);
  mark(markers, peters, 'Peters Deck');
  placeSign(b.core, 'PETERS DECK', peters.x, 12, peters.z + 24, 0.1, 8, 1.15, NAVY, GOLD);

  const towers = fit(b, 204, -67, 18.5, 45.9, 28, 'brick');
  const glenn = fit(b, 171, -66, 18.8, 48.4, 13, 'brick');
  const harrison = fit(b, 203, -23, 19.0, 28.9, 11, 'brickDark');
  const howell = fit(b, 205, 18, 19.1, 26.1, 12, 'brick');
  const smith = fit(b, 190, 46, 45.9, 26.2, 13, 'brick');
  const brittain = fit(b, 188, -3, 20.0, 26.6, 9, 'brick');
  b.box(true, 'grass', 36, 0.08, 28, brittain.x, 0.06, brittain.z);
  b.box(true, 'paver', 3, 0.04, 22, brittain.x, 0.1, brittain.z);
  for (const p of [towers, glenn, harrison, howell, smith, brittain]) note(avoid, p, 22);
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
    [33.77465, -84.3981, 26, 16, 11, 'concrete', 'Smithgall'],
    [33.77535, -84.4022, 40, 22, 13, 'brick', 'Groseclose'],
    [33.77515, -84.4017, 22, 14, 10, 'brickDark', 'ISyE Annex'],
  ];
  for (const [lat, lng, w, d, h, mat, label] of halls) {
    const p = block(b, lat, lng, w, d, h, mat);
    note(avoid, p, Math.max(w, d) * 0.55);
    mark(markers, p, label);
  }

  const boggs = fit(b, -265, -199, 32.3, 65.7, 16, 'brick');
  const ferst = fit(b, -237, -174, 23.9, 41.6, 12, 'brick');
  const exhibit = fit(b, -367, -142, 45.6, 31.3, 10, 'trim');
  const ic = fit(b, -347, -195, 28.6, 38.4, 16, 'concrete');
  const leer = fit(b, -127, -220, 37.0, 54.6, 16, 'brick');
  const woodN = fit(b, -629, -449, 29.9, 26.3, 16, 'brick');
  const woodS = fit(b, -629, -417, 32.3, 26.1, 16, 'brickDark');
  note(avoid, boggs, 36);
  note(avoid, ferst, 24);
  note(avoid, exhibit, 26);
  note(avoid, ic, 24);
  note(avoid, leer, 30);
  note(avoid, woodN, 20);
  note(avoid, woodS, 20);
  mark(markers, boggs, 'Boggs');
  mark(markers, ferst, 'Ferst Center');
  mark(markers, exhibit, 'Exhibition Hall');
  mark(markers, ic, 'Instructional Center');
  mark(markers, leer, 'Van Leer');
  mark(markers, woodN, 'Woodruff');

  const whistle = ll(33.77455, -84.3938);
  mass(b, whistle.x, whistle.z, 14, 12, 8, 'brick');
  b.cyl(true, 'metal', 0.55, 0.7, 14, whistle.x + 4, 7, whistle.z - 2, {}, 8, true);
  b.cyl(true, 'gold', 0.15, 0.35, 1.2, whistle.x + 4, 14.6, whistle.z - 2, {}, 6);
  note(avoid, whistle, 12);
  mark(markers, whistle, 'Holland Whistle');

  placeSign(b.core, 'INSTRUCTIONAL CENTER', ic.x, 7.2, ic.z + 20, 0, 12, 1.05, '#f7f4ee', '#2a3036');
  placeSign(b.core, 'EXHIBITION HALL', exhibit.x, 6.2, exhibit.z + 16, 0, 10, 1.05, GOLD, NAVY);
  placeSign(b.core, 'VAN LEER', leer.x, 8, leer.z + 28, 0, 8, 1.1, '#f4efe4', '#6e322c');
  placeSign(b.core, 'SKILES', A.skiles.x, 8, A.skiles.z + 30, 0, 6, 1.1, '#f4efe4', '#6e322c');
  placeSign(b.core, 'FERST CENTER', ferst.x, 7, ferst.z + 22, 0, 8, 1.1, GOLD, NAVY);
}
