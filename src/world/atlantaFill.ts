import {
  BoxGeometry,
  Color,
  ConeGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { placeSign } from './dress';
import { CAMPUS_SCALE, unscaled } from './flags';
import { trackCull } from './geom';
import type { Builder } from './geom';
import { addRoad, flat } from './roads';
import type { RoadLine } from './types';

const S = CAMPUS_SCALE;

type XZ = [number, number];
type Box = { x: number; z: number; w: number; h: number; d: number; yaw: number; y: number; color: Color };
type Sprig = { x: number; z: number; s: number };

const BRICK = new Color('#8d4b3a');
const TAN = new Color('#c4a574');
const CREAM = new Color('#e4d7c4');
const GRAY = new Color('#8e949c');
const ROOF = new Color('#3e3832');
const SHOP = new Color('#a85b45');
const LOT = new Color('#3c4248');
const WARE = new Color('#b2aa9c');
const STEEPLE = new Color('#d9d3c8');

function pose(item: Box): Matrix4 {
  const p = unscaled(item.x, item.z);
  return new Matrix4().compose(
    new Vector3(p.x, item.y, p.z),
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), item.yaw),
    new Vector3(item.w, item.h, item.d),
  );
}

function emitBoxes(b: Builder, items: Box[]): void {
  const cells = new Map<string, Box[]>();
  for (const item of items) {
    const key = `${Math.floor(item.x / 520)},${Math.floor(item.z / 520)}`;
    const list = cells.get(key);
    if (list) list.push(item);
    else cells.set(key, [item]);
  }
  const geo = new BoxGeometry(1, 1, 1);
  const mat = new MeshStandardMaterial({ roughness: 0.86, metalness: 0.02 });
  for (const [key, list] of cells) {
    const mesh = new InstancedMesh(geo, mat, list.length);
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
    list.forEach((item, i) => {
      mesh.setMatrixAt(i, pose(item));
      mesh.setColorAt(i, item.color);
    });
    mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    const [gx, gz] = key.split(',').map(Number);
    const c = unscaled(gx * 520 + 260, gz * 520 + 260);
    trackCull(b.core, mesh, c.x, c.z);
    b.core.add(mesh);
  }
}

function emitTrees(b: Builder, items: Sprig[]): void {
  const cells = new Map<string, Sprig[]>();
  for (const item of items) {
    const key = `${Math.floor(item.x / 520)},${Math.floor(item.z / 520)}`;
    const list = cells.get(key);
    if (list) list.push(item);
    else cells.set(key, [item]);
  }
  const geo = new ConeGeometry(2.6, 9, 5);
  const mat = new MeshStandardMaterial({ color: 0x234628, roughness: 1 });
  for (const [key, list] of cells) {
    const mesh = new InstancedMesh(geo, mat, list.length);
    list.forEach((item, i) => {
      const p = unscaled(item.x, item.z);
      mesh.setMatrixAt(
        i,
        new Matrix4().compose(new Vector3(p.x, 4.2 * item.s, p.z), new Quaternion(), new Vector3(item.s, item.s, item.s)),
      );
    });
    mesh.frustumCulled = false;
    const [gx, gz] = key.split(',').map(Number);
    const c = unscaled(gx * 520 + 260, gz * 520 + 260);
    trackCull(b.core, mesh, c.x, c.z);
    b.core.add(mesh);
  }
}

function street(b: Builder, roads: RoadLine[], pts: XZ[]): void {
  addRoad(
    b,
    flat(pts.map(([x, z]) => unscaled(x, z)), 0.045),
    { width: 7.2 / S, kind: 'street', map: roads, sidewalk: false },
  );
}

function nearSeg(x: number, z: number, a: XZ, b: XZ, pad: number): boolean {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / len2));
  return Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t)) < pad;
}

function lots(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  step: number,
  open: (x: number, z: number) => boolean,
  houses: Box[],
  trees: Sprig[],
  roads: XZ[][],
): void {
  for (let x = x0 + step * 0.45; x < x1; x += step) {
    for (let z = z0 + step * 0.45; z < z1; z += step) {
      const jx = ((Math.floor(x) * 3 + Math.floor(z)) % 9) - 4;
      const jz = ((Math.floor(z) * 5 + Math.floor(x)) % 9) - 4;
      const px = x + jx;
      const pz = z + jz;
      if (!open(px, pz)) continue;
      if (roads.some((line) => line.some((p, i) => i > 0 && nearSeg(px, pz, line[i - 1], line[i], 11)))) continue;
      const n = Math.abs((Math.floor(px) * 13 + Math.floor(pz) * 7) % 11);
      const color = n % 4 === 0 ? TAN : n % 4 === 1 ? CREAM : n % 4 === 2 ? GRAY : BRICK;
      const w = 7 + (n % 3);
      const d = 8 + (n % 4);
      const h = n % 7 === 0 ? 9 : n % 5 === 0 ? 7 : 4.2;
      houses.push({ x: px, z: pz, w, h, d, yaw: n % 2 ? 0 : Math.PI / 2, y: h / 2, color });
      houses.push({ x: px, z: pz, w: w + 0.6, h: 0.7, d: d + 0.6, yaw: n % 2 ? 0 : Math.PI / 2, y: h + 0.3, color: ROOF });
      trees.push({ x: px + 6, z: pz + 5, s: 0.75 + (n % 4) * 0.12 });
      if (n % 3 === 0) trees.push({ x: px - 6, z: pz - 4, s: 0.9 });
    }
  }
}

function shop(houses: Box[], x: number, z: number, w: number, d: number): void {
  houses.push({ x, z, w, h: 5, d, yaw: 0, y: 2.5, color: SHOP });
  houses.push({ x, z: z + d * 0.55, w: w * 0.7, h: 0.25, d: 6, yaw: 0, y: 4.2, color: GRAY });
  houses.push({ x: x + w * 0.55, z, w: 18, h: 0.12, d: 14, yaw: 0, y: 0.08, color: LOT });
}

/**
 * Neighborhoods, strip retail, warehouses, and a MARTA line in the open grass.
 * Every new street shares a node or lies on an existing segment.
 */
export function fillDistricts(b: Builder, roads: RoadLine[], open: (x: number, z: number) => boolean): void {
  const lines: XZ[][] = [];
  const add = (pts: XZ[]) => {
    lines.push(pts);
    street(b, roads, pts);
  };
  const block = (xs: number[], zs: number[]) => {
    for (const x of xs) add(zs.map((z) => [x, z]));
    for (const z of zs) add(xs.map((x) => [x, z]));
  };

  // West Midtown, Westside, and the Home Park side of the river.
  block([-1120, -980, -840, -720], [-640, -480, -320, -225]);
  add([[-720, -225], [-655, -225]]);

  // Atlantic Station grid, tied to the 17th Street side of the west road.
  block([-640, -540, -420], [-980, -880, -820]);
  add([[-420, -820], [-480, -820]]);

  // Virginia-Highland, Inman Park, Old Fourth Ward. Tied to the BeltLine node.
  block([900, 1040, 1180, 1320], [140, 280, 460]);
  add([[860, 460], [900, 460]]);

  // Brookhaven and Sandy Springs, just inside the north bank.
  block([200, 360, 520, 680], [-1440, -1360, -1200]);
  add([[360, -1200], [360, -1100]]);

  // The gap between the Midtown grid and Downtown.
  add([[430, 180], [430, 430]]);
  add([[560, 180], [560, 430]]);
  add([[700, 180], [700, 430]]);
  add([[930, 180], [930, 430]]);
  add([[440, 430], [930, 430]]);

  // Buford Highway frontage. Cross streets end on the existing diagonal.
  const bufA: XZ = [980, -60];
  const bufB: XZ = [1160, -1100];
  const onBuf = (t: number): XZ => [bufA[0] + (bufB[0] - bufA[0]) * t, bufA[1] + (bufB[1] - bufA[1]) * t];
  const buf1 = onBuf(0.35);
  const buf2 = onBuf(0.68);
  add([buf1, [buf1[0] + 180, buf1[1]]]);
  add([buf2, [buf2[0] + 180, buf2[1]]]);
  add([[buf1[0] + 180, buf1[1]], [buf1[0] + 180, buf2[1]], [buf2[0] + 180, buf2[1]]]);

  // Duluth, tied to the end of the I-85 / Pleasant Hill approach, outside H Mart.
  block([1080, 1280, 1400], [-1240, -1160]);
  add([[1160, -1100], [1280, -1100]]);
  add([[1280, -1100], [1280, -1160]]);

  // College Park and East Point, tied to the freeway south of Downtown and outside the terminal.
  block([-360, -200, -40], [1100, 1240, 1380]);
  add([[-40, 1100], [200, 1100]]);
  add([[200, 1100], [200, 900]]);

  // South of Downtown, east of the connector.
  block([560, 720, 880], [560, 700]);
  add([[440, 700], [560, 700]]);

  // The northwest grid inside the river, tied to Buckhead.
  block([-200, 0, 160], [-1100, -1000, -860]);
  add([[160, -1100], [360, -1100]]);

  const houses: Box[] = [];
  const trees: Sprig[] = [];
  const yard = (x0: number, x1: number, z0: number, z1: number) => lots(x0, x1, z0, z1, 36, open, houses, trees, lines);
  yard(-1120, -700, -640, -200);
  yard(-640, -400, -980, -740);
  yard(900, 1340, 140, 500);
  yard(200, 700, -1440, -1180);
  yard(1040, 1400, -980, -360);
  yard(1080, 1420, -1240, -1140);
  yard(-360, -40, 1100, 1400);
  yard(40, 280, 960, 1080);
  yard(560, 900, 560, 760);
  yard(-200, 180, -1100, -840);
  yard(450, 960, 200, 420);

  shop(houses, -920, -400, 36, 14);
  shop(houses, -520, -900, 42, 16);
  shop(houses, 1100, 240, 48, 16);
  shop(houses, 480, -1280, 40, 16);
  shop(houses, 1180, -560, 54, 16);
  shop(houses, 1240, -1040, 46, 18);
  shop(houses, 40, 1200, 44, 16);

  // Churches and a school in each large neighborhood.
  const civic: [number, number, 'church' | 'school'][] = [
    [-1000, -520, 'church'],
    [1080, 360, 'church'],
    [560, -1360, 'church'],
    [-160, 1240, 'school'],
    [1000, -700, 'school'],
  ];
  for (const [x, z, kind] of civic) {
    if (!open(x, z)) continue;
    if (kind === 'church') {
      houses.push({ x, z, w: 16, h: 7, d: 22, yaw: 0, y: 3.5, color: CREAM });
      houses.push({ x: x + 6, z, w: 3.2, h: 14, d: 3.2, yaw: 0, y: 7, color: STEEPLE });
    } else {
      houses.push({ x, z, w: 28, h: 6, d: 16, yaw: 0, y: 3, color: BRICK });
      houses.push({ x: x + 22, z, w: 24, h: 0.08, d: 16, yaw: 0, y: 0.1, color: new Color('#3f6b3a') });
    }
  }

  // Rail-side warehouses from East Point up toward Downtown.
  for (const [x, z] of [[-40, 1360], [40, 1180], [120, 980], [180, 820]] as XZ[]) {
    if (!open(x, z)) continue;
    houses.push({ x, z, w: 36, h: 8, d: 18, yaw: 0.2, y: 4, color: WARE });
  }

  // MARTA rail: airport, downtown, midtown, buckhead. Ties only, not a drivable road.
  const rail: XZ[] = [[80, 1340], [140, 1100], [200, 860], [260, 620], [320, 360], [348, 40], [380, -280], [360, -700], [360, -1080]];
  for (let i = 0; i < rail.length - 1; i++) {
    const [x0, z0] = rail[i];
    const [x1, z1] = rail[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(1, Math.floor(len / 14));
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      if (!open(x, z) && Math.hypot(x, z) < 260) continue;
      houses.push({ x, z, w: 2.4, h: 0.18, d: 8, yaw, y: 0.16, color: GRAY });
    }
  }
  for (const [x, z] of [[140, 1100], [260, 620], [348, 40], [360, -1080]] as XZ[]) {
    if (!open(x, z)) continue;
    houses.push({ x, z, w: 14, h: 5, d: 8, yaw: 0, y: 2.5, color: new Color('#c45c26') });
  }

  // Power poles along the Buford Highway frontage.
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const x = 1060 + t * 240;
    const z = -380 + t * -500;
    houses.push({ x, z, w: 0.35, h: 8, d: 0.35, yaw: 0, y: 4, color: GRAY });
    houses.push({ x, z, w: 3.2, h: 0.18, d: 0.18, yaw: 0, y: 7.6, color: GRAY });
  }

  // Canopy in the remaining open grass, the city-in-a-forest layer.
  for (let x = -1300; x <= 1500; x += 34) {
    for (let z = -1550; z <= 1600; z += 34) {
      const jx = ((x * 2 + z) % 17) - 8;
      const jz = ((z * 3 + x) % 17) - 8;
      const px = x + jx;
      const pz = z + jz;
      if (!open(px, pz)) continue;
      if (Math.hypot(px, pz) < 380) continue;
      if (lines.some((line) => line.some((p, i) => i > 0 && nearSeg(px, pz, line[i - 1], line[i], 12)))) continue;
      trees.push({ x: px, z: pz, s: 0.8 + ((Math.abs(x + z) % 5) * 0.1) });
    }
  }

  emitBoxes(b, houses);
  emitTrees(b, trees);

  const sign = (text: string, x: number, z: number, fg: string, bg: string) => {
    const p = unscaled(x, z);
    placeSign(b.core, text, p.x, 6.5, p.z, 0, 12, 2.4, fg, bg, true);
  };
  sign('WAFFLE HOUSE', -900, -430, '#ffd24a', '#6b1020');
  sign('CHICK-FIL-A', -500, -930, '#ffffff', '#e10600');
  sign('QUIKTRIP', 1160, -540, '#ffffff', '#c8102e');
  sign('PUBLIX', 1080, 220, '#ffffff', '#3a7d3a');
  sign('KROGER', 460, -1260, '#ffffff', '#0b4f9c');
  sign('BUFORD HWY', 1240, -620, '#ffe08a', '#1c2430');
  sign('DULUTH', 1260, -1020, '#ffffff', '#8d3b2a');
  sign('COLLEGE PARK', 60, 1180, '#f4efe4', '#1d4e89');
  sign('MARTA', 250, 600, '#f4efe4', '#c45c26');
  sign('VIRGINIA-HIGHLAND', 1120, 300, '#f4efe4', '#3d4a34');
  sign('SANDY SPRINGS', 520, -1340, '#f4efe4', '#2a3a4a');
}
