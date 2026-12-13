import { placeSign } from './dress';
import { CAMPUS_SCALE, unscaled } from './flags';
import type { Builder } from './geom';
import { GT_MISSING_BUILDINGS, type GtMissingBuilding } from './gtMissingBuildingsData';
import { tree } from './props';
import type { Marker, Plot } from './types';
import type { MatId } from '../core/Materials';

const GOLD = '#f0d78c';
const NAVY = '#003057';
const DEG = Math.PI / 180;

/** Glass curtain-wall buildings the campus reads as modern labs, even when OSM style is brick. */
const GLASS_NAMES = ['Bernie Marcus', 'Pettit', 'Architecture West', 'Architecture East', 'Brock Football', 'CREATE-X'];

type Avoid = { x: number; z: number; r: number };

function yawOf(deg: number): number {
  return deg * DEG;
}

function spin(x: number, z: number, ox: number, oz: number, yaw: number): { x: number; z: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: x + c * ox + s * oz, z: z - s * ox + c * oz };
}

function hash(name: string): number {
  let n = 0;
  for (let i = 0; i < name.length; i++) n = (n * 33 + name.charCodeAt(i)) >>> 0;
  return n;
}

function styleOf(b: GtMissingBuilding): GtMissingBuilding['style'] {
  if (GLASS_NAMES.some((part) => b.name.includes(part))) return 'modern_glass';
  return b.style;
}

/** Shift Wardlaw just south of Bobby Dodd's endzone so the meshes do not occupy the same volume. */
function placed(b: GtMissingBuilding): GtMissingBuilding {
  if (b.name !== 'Wardlaw Center') return b;
  const stadiumSouth = -10 + 139.4 / 2;
  const gap = 1.4;
  const north = b.z - b.d / 2;
  if (north >= stadiumSouth + gap) return b;
  return { ...b, z: stadiumSouth + gap + b.d / 2 };
}

function footprint(b: GtMissingBuilding): { w: number; d: number } {
  const trim = b.trimM ?? 0;
  return { w: Math.max(4, b.w - trim), d: Math.max(3.2, b.d - trim) };
}

type Face = { ox: number; oz: number; fw: number; fd: number };

function longFaces(w: number, d: number, yaw: number, x: number, z: number, proud: number): Face[] {
  const alongX = w >= d;
  const span = (alongX ? w : d) * 0.84;
  const thick = 0.16;
  const out = (alongX ? d : w) / 2 + proud;
  const locals: [number, number, number, number][] = alongX
    ? [
        [0, out, span, thick],
        [0, -out, span, thick],
      ]
    : [
        [out, 0, thick, span],
        [-out, 0, thick, span],
      ];
  return locals.map(([ox, oz, fw, fd]) => {
    const p = spin(x, z, ox, oz, yaw);
    return { ox: p.x, oz: p.z, fw, fd };
  });
}

function brickDorm(b: Builder, x: number, z: number, w: number, d: number, h: number, yaw: number): void {
  b.box(true, 'brick', w, h, d, x, h / 2, z, { ry: yaw }, true);
  b.box(true, 'stone', w + 0.5, 0.55, d + 0.5, x, h + 0.15, z, { ry: yaw });
  b.box(true, 'stone', w + 0.2, 0.7, d + 0.2, x, 0.4, z, { ry: yaw });
  const bandH = Math.min(h * 0.62, h - 2.2);
  for (const face of longFaces(w, d, yaw, x, z, 0.12)) {
    b.box(true, 'glass', face.fw, bandH, face.fd, face.ox, h * 0.48, face.oz, { ry: yaw });
  }
  if (Math.max(w, d) > 10) {
    const porch = spin(x, z, 0, d / 2 + 1.1, yaw);
    b.box(true, 'stone', Math.min(w * 0.42, 8), 0.28, 2.2, porch.x, 0.5, porch.z, { ry: yaw });
    for (const side of [-1, 1]) {
      const col = spin(x, z, side * Math.min(w * 0.16, 2.6), d / 2 + 1.3, yaw);
      b.box(true, 'trim', 0.38, 3.1, 0.38, col.x, 1.9, col.z, { ry: yaw });
    }
    for (let s = 0; s < 3; s++) {
      const step = spin(x, z, 0, d / 2 + 2.2 + s * 0.55, yaw);
      b.box(true, 'stone', Math.min(w * 0.36, 6.5) - s * 0.3, 0.16, 0.55, step.x, 0.12 + s * 0.16, step.z, { ry: yaw });
    }
  }
}

function northAveTower(b: Builder, x: number, z: number, w: number, d: number, h: number, yaw: number): void {
  b.box(true, 'brick', w, h, d, x, h / 2, z, { ry: yaw }, true);
  const pier = spin(x, z, -w * 0.22, 0, yaw);
  b.box(true, 'stucco', w * 0.28, h * 0.92, d + 0.2, pier.x, h * 0.46, pier.z, { ry: yaw });
  b.box(true, 'trim', w + 0.7, 1.1, d + 0.7, x, h + 0.35, z, { ry: yaw });
  const floors = Math.min(8, Math.max(3, Math.round(h / 3.6)));
  for (let f = 1; f < floors; f++) {
    const y = (f / floors) * h * 0.86 + h * 0.08;
    for (const face of longFaces(w, d, yaw, x, z, 0.14)) {
      b.box(true, 'pane', face.fw * 0.92, Math.min(1.35, h * 0.08), face.fd, face.ox, y, face.oz, { ry: yaw });
    }
    if (f % 2 === 0) {
      const shelf = spin(x, z, 0, d / 2 + 0.35, yaw);
      b.box(true, 'concrete', w * 0.55, 0.16, 0.9, shelf.x, y - 0.7, shelf.z, { ry: yaw });
    }
  }
}

function greekHouse(b: Builder, x: number, z: number, w: number, d: number, h: number, yaw: number, name: string): void {
  const mat: MatId = hash(name) % 3 === 0 ? 'stucco' : 'brick';
  b.box(true, mat, w, h, d, x, h / 2, z, { ry: yaw }, true);
  b.box(true, 'trim', w + 0.25, 0.35, d + 0.25, x, 0.25, z, { ry: yaw });
  const front = spin(x, z, 0, d / 2 + 0.08, yaw);
  b.box(true, 'glass', Math.min(w * 0.62, 8), h * 0.42, 0.12, front.x, h * 0.48, front.z, { ry: yaw });
  const porch = spin(x, z, 0, d / 2 + 1.15, yaw);
  b.box(true, 'stone', Math.min(w * 0.7, 9), 0.22, 2.1, porch.x, 0.45, porch.z, { ry: yaw });
  for (const side of [-1, 1]) {
    const col = spin(x, z, side * Math.min(w * 0.24, 2.4), d / 2 + 1.5, yaw);
    b.cyl(true, 'trim', 0.22, 0.26, 2.8, col.x, 1.7, col.z, { ry: yaw }, 8);
  }
  b.box(true, 'terracotta', w + 1.1, 0.45, d + 1.1, x, h + 0.35, z, { ry: yaw });
  b.box(true, 'roof', w * 0.62, 1.15, d * 0.55, x, h + 1.05, z, { ry: yaw });
}

function modernGlass(b: Builder, x: number, z: number, w: number, d: number, h: number, yaw: number): void {
  b.box(true, 'glass', w, h, d, x, h / 2, z, { ry: yaw }, true);
  b.box(true, 'metal', w + 0.4, 0.45, d + 0.4, x, h + 0.15, z, { ry: yaw });
  const pierW = Math.max(0.7, Math.min(w, d) * 0.08);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = spin(x, z, sx * (w / 2 - pierW), sz * (d / 2 - pierW), yaw);
      b.box(true, sx === sz ? 'stone' : 'brick', pierW, h, pierW, p.x, h / 2, p.z, { ry: yaw });
    }
  }
  const pent = spin(x, z, w * 0.12, -d * 0.08, yaw);
  b.box(true, 'metal', w * 0.38, Math.min(3.2, h * 0.18), d * 0.32, pent.x, h + 1.5, pent.z, { ry: yaw });
}

function classicBrick(b: Builder, x: number, z: number, w: number, d: number, h: number, yaw: number): void {
  b.box(true, 'brick', w, h, d, x, h / 2, z, { ry: yaw }, true);
  b.box(true, 'stone', w + 0.45, 0.7, d + 0.45, x, h + 0.2, z, { ry: yaw });
  b.box(true, 'stone', w + 0.15, 0.85, d + 0.15, x, 0.5, z, { ry: yaw });
  const bandH = Math.min(h * 0.55, h - 2.4);
  for (const face of longFaces(w, d, yaw, x, z, 0.1)) {
    b.box(true, 'glass', face.fw, bandH, face.fd, face.ox, h * 0.5, face.oz, { ry: yaw });
  }
}

function concreteDeck(b: Builder, x: number, z: number, w: number, d: number, h: number, yaw: number): void {
  b.box(true, 'concrete', w, h, d, x, h / 2, z, { ry: yaw }, true);
  b.box(true, 'trim', w + 0.4, 0.8, d + 0.4, x, h + 0.2, z, { ry: yaw });
  const slit = spin(x, z, 0, d / 2 + 0.08, yaw);
  b.box(true, 'pane', w * 0.7, h * 0.35, 0.12, slit.x, h * 0.45, slit.z, { ry: yaw });
}

function drawOne(b: Builder, item: GtMissingBuilding): { x: number; z: number; w: number; d: number; yaw: number } {
  const spec = placed(item);
  const p = unscaled(spec.x, spec.z);
  const size = footprint(spec);
  const w = size.w / CAMPUS_SCALE;
  const d = size.d / CAMPUS_SCALE;
  const yaw = yawOf(spec.rotDeg);
  const style = styleOf(spec);
  if (style === 'brick_dorm') brickDorm(b, p.x, p.z, w, d, spec.h, yaw);
  else if (style === 'north_ave_tower') northAveTower(b, p.x, p.z, w, d, spec.h, yaw);
  else if (style === 'greek_house') greekHouse(b, p.x, p.z, w, d, spec.h, yaw, spec.name);
  else if (style === 'modern_glass') modernGlass(b, p.x, p.z, w, d, spec.h, yaw);
  else if (style === 'concrete_deck') concreteDeck(b, p.x, p.z, w, d, spec.h, yaw);
  else classicBrick(b, p.x, p.z, w, d, spec.h, yaw);
  return { x: p.x, z: p.z, w, d, yaw };
}

function quadDress(b: Builder): void {
  const spineX = 188 / CAMPUS_SCALE;
  const z0 = -168 / CAMPUS_SCALE;
  const z1 = 58 / CAMPUS_SCALE;
  b.box(true, 'walkway', 2.8 / CAMPUS_SCALE, 0.06, z1 - z0, spineX, 0.08, (z0 + z1) / 2);
  for (const z of [-140, -110, -70, -20, 20, 48]) {
    const at = z / CAMPUS_SCALE;
    b.box(true, 'walkway', 36 / CAMPUS_SCALE, 0.06, 2.4 / CAMPUS_SCALE, 186 / CAMPUS_SCALE, 0.09, at);
  }
  for (let i = 0; i < 14; i++) {
    const z = (-160 + i * 15) / CAMPUS_SCALE;
    tree(b, i % 4 === 0 ? 'pine' : 'oak', (i % 2 === 0 ? 178 : 198) / CAMPUS_SCALE, z, 1.15, i, true);
  }

  const courtX = 178 / CAMPUS_SCALE;
  const courtZ0 = 100 / CAMPUS_SCALE;
  const courtZ1 = 185 / CAMPUS_SCALE;
  b.box(true, 'walkway', 2.6 / CAMPUS_SCALE, 0.06, courtZ1 - courtZ0, courtX, 0.08, (courtZ0 + courtZ1) / 2);
  b.box(true, 'walkway', 42 / CAMPUS_SCALE, 0.06, 2.4 / CAMPUS_SCALE, 182 / CAMPUS_SCALE, 0.09, 150 / CAMPUS_SCALE);
  b.box(true, 'paver', 16 / CAMPUS_SCALE, 0.05, 12 / CAMPUS_SCALE, 176 / CAMPUS_SCALE, 0.1, 148 / CAMPUS_SCALE);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    tree(b, 'oak', 176 / CAMPUS_SCALE + Math.cos(a) * (14 / CAMPUS_SCALE), 150 / CAMPUS_SCALE + Math.sin(a) * (10 / CAMPUS_SCALE), 1.1, a, true);
  }
}

const SUBTLE: { label: string; x: number; z: number }[] = [
  { label: 'North Ave Apts', x: 183, z: 155 },
  { label: 'East Campus Dorms', x: 180, z: -82 },
  { label: 'Greek Row', x: 97, z: -245 },
  { label: 'Marcus Nanotech', x: -199.4, z: -414.1 },
  { label: 'Architecture', x: -50, z: -235 },
  { label: 'Mason', x: -209.3, z: -273.3 },
  { label: 'Wardlaw', x: 105.4, z: 68.7 },
  { label: "O'Keefe", x: 139.2, z: -411.4 },
  { label: 'Whitehead', x: -445.9, z: -157.9 },
];

/** Build every measured missing building, its map footprint, and the east-campus walks. */
export function buildMissingBuildings(b: Builder, plots: Plot[], markers: Marker[], avoid: Avoid[]): void {
  for (const item of GT_MISSING_BUILDINGS) {
    const drawn = drawOne(b, item);
    plots.push({ x: drawn.x, z: drawn.z, w: drawn.w, d: drawn.d, yaw: drawn.yaw, kind: 'building' });
    avoid.push({ x: drawn.x, z: drawn.z, r: Math.hypot(drawn.w, drawn.d) * 0.5 + 1.5 });
  }
  quadDress(b);

  const north = GT_MISSING_BUILDINGS.find((item) => item.name === 'North Avenue Apartments North');
  const dining = GT_MISSING_BUILDINGS.find((item) => item.name === 'North Avenue Dining Hall');
  if (north) {
    const p = unscaled(north.x, north.z);
    const face = spin(p.x, p.z, 0, north.d / CAMPUS_SCALE / 2 + 0.4, 0);
    placeSign(b.core, 'NORTH AVE APTS', face.x, 8.5, face.z, 0, 14, 1.3, GOLD, NAVY);
  }
  if (dining) {
    const p = unscaled(dining.x, dining.z);
    const face = spin(p.x, p.z, 0, dining.d / CAMPUS_SCALE / 2 + 0.4, 0);
    placeSign(b.core, 'NORTH AVE DINING', face.x, 4.6, face.z, 0, 12, 1.15, '#f7f4ee', '#6e322c');
  }
  for (const label of SUBTLE) {
    const p = unscaled(label.x, label.z);
    markers.push({ x: p.x, z: p.z, label: label.label, color: '#e7d7b0' });
  }
}
