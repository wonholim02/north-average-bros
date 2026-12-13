import { BoxGeometry, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';
import { clockTexture, type MaterialLib } from '../core/Materials';
import { BAY_SCALE, SFO, scaleBayAnchors } from './airports';
import { rng } from '../core/math';
import { addGround, placeJet, placeSign } from './dress';
import { Builder, compressZone } from './geom';
import { plantLine, scatter, type PropKit } from './props';
import { addRoad, flat, flushRoads, type Pt } from './roads';
import type { Marker, RoadLine, WaterRect, ZoneBuild } from './types';

export const FERRY = { x: 250, z: -2320 };
const PEAKS = { x: -360, z: -1960 };
const SUTRO = { x: -470, z: -2140 };
export const STANFORD = { x: -340, z: -280 };
export const BERKELEY = { x: 1320, z: -2460 };
export const FREMONT = { x: 1240, z: -480 };

/** Compact Bay Area: San Jose in the south, US-101 north along the bay, San Francisco at the top. */
export function buildCalifornia(mats: MaterialLib, props: PropKit): ZoneBuild {
  const b = new Builder(true);
  const roads: RoadLine[] = [];
  const markers: Marker[] = [];
  const rand = rng(408);
  const mark = (x: number, z: number, label: string) => markers.push({ x, z, label, color: '#f0d78c' });

  addGround(b.core, -800, -3450, 1750, 1450, mats.grass);
  b.colliders.push({ x: 475, y: -1, z: -1000, hx: 1320, hy: 1, hz: 2500, rx: 0, ry: 0, rz: 0 });

  const water = new Mesh(new PlaneGeometry(780, 2500), mats.water);
  water.rotation.x = -Math.PI / 2;
  water.position.set(640, 0.02, -1250);
  water.receiveShadow = true;
  b.core.add(water);
  const waterRects: WaterRect[] = [{ x: 640, z: -1250, w: 780, d: 2500 }];

  const pkwy = flat([
    { x: 0, z: 150 },
    { x: 80, z: 360 },
    { x: 220, z: 620 },
    { x: 300, z: 820 },
  ]);
  addRoad(b, pkwy, { width: 14, kind: 'avenue', map: roads, core: true });
  addRoad(b, flat([{ x: 300, z: 480 }, { x: 300, z: 1040 }]), { width: 14, kind: 'avenue', map: roads, core: true });
  addRoad(b, flat([{ x: 160, z: 860 }, { x: 760, z: 900 }]), { width: 12, kind: 'street', map: roads, core: true });

  const hwy = flat(
    [
      { x: 40, z: 220 },
      { x: 16, z: -180 },
      { x: 0, z: -720 },
      { x: -8, z: -1280 },
      { x: 24, z: -1780 },
      { x: 70, z: -2140 },
    ],
    0.08,
  );
  addRoad(b, hwy, { width: 26, kind: 'highway', map: roads, core: true });
  addRoad(b, flat([{ x: 70, z: -2140 }, { x: 180, z: -2280 }, { x: 250, z: -2320 }, { x: -80, z: -2520 }]), {
    width: 14,
    kind: 'avenue',
    map: roads,
    core: true,
  });
  addRoad(b, flat([{ x: 0, z: -350 }, { x: STANFORD.x + 20, z: STANFORD.z }]), {
    width: 12,
    kind: 'avenue',
    map: roads,
    core: true,
  });
  addRoad(
    b,
    [
      { x: 20, y: 0.08, z: -960 },
      { x: SFO.x - 40, y: 0.08, z: SFO.z + 20 },
    ],
    { width: 12, kind: 'street', map: roads, core: true },
  );
  addRoad(
    b,
    [
      { x: 250, y: 0.08, z: -2310 },
      { x: 340, y: 0.4, z: -2310 },
      { x: 450, y: 14, z: -2312 },
      { x: 960, y: 14, z: -2340 },
      { x: 1080, y: 0.4, z: -2380 },
      { x: BERKELEY.x - 40, y: 0.08, z: BERKELEY.z + 30 },
    ],
    { width: 16, kind: 'highway', map: roads, core: true, sidewalk: false },
  );
  addRoad(
    b,
    [
      { x: -80, y: 0.08, z: -2520 },
      { x: -140, y: 1, z: -2600 },
      { x: -230, y: 18, z: -2700 },
      { x: -420, y: 18, z: -2860 },
      { x: -500, y: 1.2, z: -2960 },
      { x: -560, y: 0.3, z: -3060 },
    ],
    { width: 16, kind: 'highway', map: roads, core: true, sidewalk: false },
  );
  addRoad(
    b,
    flat([
      { x: BERKELEY.x, z: BERKELEY.z + 40 },
      { x: 1220, z: -1600 },
      { x: FREMONT.x - 30, z: FREMONT.z },
      { x: 1160, z: 80 },
      { x: 860, z: 520 },
      { x: 400, z: 780 },
    ]),
    { width: 22, kind: 'highway', map: roads, core: true, sidewalk: false },
  );

  sjc(b, mats);
  sfoAirport(b, mats);
  sanJose(b);
  stanford(b);
  campuses(b);
  ferry(b);
  skyline(b);
  twinPeaks(b, roads);
  berkeley(b);
  fremont(b);
  bridgeDressing(b);

  plantLine(b, pkwy, 26, 12, 'palm', rand, true);
  plantLine(b, [{ x: 160, z: 860 }, { x: 760, z: 900 }], 22, 10, 'palm', rand, true);
  plantLine(b, hwy, 34, 20, 'palm', rand, true);
  plantLine(b, [{ x: 180, z: -2500 }, { x: 180, z: -2100 }], 24, 11, 'palm', rand, true);
  plantLine(b, [{ x: 0, z: -350 }, { x: STANFORD.x, z: STANFORD.z }], 16, 8, 'palm', rand, true);
  scatter(b, BERKELEY.x - 80, BERKELEY.z - 40, BERKELEY.x + 80, BERKELEY.z + 80, 22, 'oak', rand, [], true);
  scatter(b, -200, 200, 120, 700, 18, 'palm', rand, [], true);
  scatter(b, -520, -2200, -180, -1760, 14, 'oak', rand, [], true);

  placeSign(b.core, 'US-101', 36, 5.4, -400, Math.PI, 6, 1.4, '#fff', '#1d6b3a');
  placeSign(b.core, 'TWIN PEAKS', PEAKS.x + 8, 50, PEAKS.z + 6, 0.8, 7, 1.3, '#f0d78c', '#003057');

  mark(0, 40, 'SJC');
  mark(SFO.x, SFO.z, 'SFO');
  mark(560, 880, 'Pavona');
  mark(420, 800, 'Japantown');
  mark(STANFORD.x, STANFORD.z, 'Stanford');
  mark(FERRY.x, FERRY.z, 'Ferry Building');
  mark(PEAKS.x, PEAKS.z, 'Twin Peaks');
  mark(SUTRO.x, SUTRO.z, 'Sutro Tower');
  mark(-360, -2780, 'Golden Gate');
  mark(20, -2420, 'Salesforce');
  mark(BERKELEY.x, BERKELEY.z, 'Berkeley');
  mark(FREMONT.x, FREMONT.z, 'Tesla Factory');

  flushRoads();
  b.chunks.finalize(mats, props.geos, props.mats);
  compressZone(b.root, b.colliders, BAY_SCALE);
  const sc = <T extends { x: number; z: number }>(p: T): T => {
    p.x *= BAY_SCALE;
    p.z *= BAY_SCALE;
    return p;
  };
  for (const road of roads) for (const p of road.pts) sc(p);
  for (const marker of markers) sc(marker);
  for (const water of waterRects) {
    sc(water);
    water.w *= BAY_SCALE;
    water.d *= BAY_SCALE;
  }
  sc(FERRY);
  sc(STANFORD);
  sc(BERKELEY);
  sc(FREMONT);
  scaleBayAnchors();

  return {
    id: 'sanjose',
    root: b.root,
    core: b.core,
    colliders: b.colliders,
    roads,
    plots: [],
    markers,
    water: waterRects,
    districtAt,
    start: { x: 34 * BAY_SCALE, z: 128 * BAY_SCALE, yaw: Math.PI },
    gates: [
      { airport: 'sjc', x: -28 * BAY_SCALE, z: 78 * BAY_SCALE, radius: 8 },
      { airport: 'sfo', x: SFO.x - 20 * BAY_SCALE, z: SFO.z + 8 * BAY_SCALE, radius: 8 },
    ],
    pickups: [
      { weapon: 'wrench', x: STANFORD.x + 6 * BAY_SCALE, z: STANFORD.z + 20 * BAY_SCALE },
      { weapon: 'blaster', x: FERRY.x + 12 * BAY_SCALE, z: FERRY.z + 30 * BAY_SCALE },
      { weapon: 'flash', x: SFO.x + 10 * BAY_SCALE, z: SFO.z + 24 * BAY_SCALE },
    ],
    spots: [
      { x: FERRY.x, z: FERRY.z + 40 * BAY_SCALE, name: 'Ferry Building', line: 'Ferry Building — press Q for the market hall.' },
      { x: STANFORD.x, z: STANFORD.z + 40 * BAY_SCALE, name: 'Stanford', line: 'Stanford Main Quad — Hoover Tower is to the east.' },
      { x: FREMONT.x, z: FREMONT.z + 40 * BAY_SCALE, name: 'Tesla Factory', line: 'Tesla Fremont — press Q to enter the showroom.' },
      { x: 600 * BAY_SCALE, z: 900 * BAY_SCALE, name: 'Pavona', line: 'Pavona Apartments — press Q for the lobby.' },
    ],
    teslas: [
      { x: 52 * BAY_SCALE, z: 136 * BAY_SCALE, yaw: Math.PI / 2, style: 'sedan', color: 0xf7f7f7 },
      { x: SFO.x - 8 * BAY_SCALE, z: SFO.z + 55 * BAY_SCALE, yaw: Math.PI / 2, style: 'sedan', color: 0xf2f2f2 },
      { x: 600 * BAY_SCALE, z: 940 * BAY_SCALE, yaw: -0.4, style: 'sedan', color: 0xe6c15a },
      { x: FERRY.x + 16 * BAY_SCALE, z: FERRY.z + 48 * BAY_SCALE, yaw: Math.PI, style: 'cyber', color: 0xd5d8de },
      { x: FREMONT.x - 20 * BAY_SCALE, z: FREMONT.z + 48 * BAY_SCALE, yaw: 0.3, style: 'sedan', color: 0xffffff },
      { x: FREMONT.x + 8 * BAY_SCALE, z: FREMONT.z + 52 * BAY_SCALE, yaw: -0.2, style: 'sedan', color: 0xe10600 },
      { x: FREMONT.x + 36 * BAY_SCALE, z: FREMONT.z + 48 * BAY_SCALE, yaw: 0.6, style: 'cyber', color: 0xd8dbe0 },
      { x: FREMONT.x + 64 * BAY_SCALE, z: FREMONT.z + 44 * BAY_SCALE, yaw: 0.1, style: 'sedan', color: 0x1a1a1a },
    ],
    tick: (dt) => {
      for (const t of b.tickers) t(dt);
    },
    fog: 0xd7ebf6,
    sun: 0xfff6e4,
  };
}

function districtAt(x: number, z: number): string {
  const s = BAY_SCALE;
  if (Math.hypot(x - SFO.x, z - SFO.z) < 220 * s) return 'SFO AIRPORT';
  if (z > -90 * s && z < 320 * s && x > -220 * s && x < 220 * s) return 'SJC AIRPORT';
  if (Math.hypot(x - STANFORD.x, z - STANFORD.z) < 220 * s) return 'STANFORD';
  if (Math.hypot(x - FREMONT.x, z - FREMONT.z) < 260 * s) return 'FREMONT / TESLA FACTORY';
  if (x > 1080 * s && z < -2000 * s) return 'BERKELEY';
  if (z < -2550 * s || (x < -180 * s && z < -2480 * s)) return 'GOLDEN GATE';
  if (x < -70 * s && z < -1720 * s && z > -2450 * s) return 'TWIN PEAKS';
  if (z < -2050 * s && x < 700 * s) return 'FERRY BUILDING';
  if (x > 1000 * s) return 'FREMONT / TESLA FACTORY';
  if (z <= 280 * s && z >= -2000 * s && x < 400 * s) return 'US-101 BAYSHORE';
  return 'SAN JOSE / PAVONA';
}

function sjc(b: Builder, mats: MaterialLib): void {
  b.box(true, 'asphalt', 820, 0.1, 42, 40, 0.08, -30);
  b.box(true, 'lineWhite', 760, 0.04, 0.5, 40, 0.14, -30);
  b.box(true, 'concrete', 90, 12, 22, 10, 6, 70, {}, true);
  b.box(true, 'glass', 70, 7, 6, 10, 7, 82);
  b.cyl(true, 'concrete', 3.2, 4.5, 36, 70, 18, 48, {}, 8, true);
  b.cyl(true, 'glass', 6, 6, 3.2, 70, 38, 48, {}, 8);
  placeJet(b.core, mats, -32, 58, -Math.PI / 2);
  placeSign(b.core, 'SJC', -8, 11, 86, 0, 8, 2.2, '#003057', '#f0d78c', true);
  b.box(true, 'gold', 7, 0.08, 4.2, -28, 0.16, 78);
  placeSign(b.core, 'BOARD', -28, 2.4, 92, Math.PI, 4.2, 1, '#003057', '#f0d78c');
}

function sanJose(b: Builder): void {
  for (let i = 0; i < 6; i++) {
    const h = 28 + (i % 3) * 16;
    b.box(true, 'glass', 22, h, 18, 250 + (i % 3) * 36, h / 2, 620 + Math.floor(i / 3) * 40, {}, true);
  }
  const shops = [
    ['NORI RAMEN', 360],
    ['MOCHI CAFE', 410],
    ['SAKURA MARKET', 470],
  ] as const;
  for (const [name, x] of shops) {
    b.box(true, 'stucco', 28, 7, 14, x, 3.5, 790, {}, true);
    b.box(true, 'glass', 16, 2.6, 0.3, x, 2.4, 797);
    placeSign(b.core, name, x, 8, 798, 0, 9, 1.4, '#ff5a3c', '#1a120c', true);
  }
  torii(b, 330, 800);
  pavona(b);
  placeSign(b.core, 'N 1ST ST', 312, 3.3, 700, Math.PI / 2, 5, 1.1, '#fff', '#16324a');
  placeSign(b.core, 'E JACKSON', 520, 3.3, 930, 0, 6, 1.1, '#fff', '#16324a');
}

function pavona(b: Builder): void {
  const x = 600;
  const z = 880;
  b.box(true, 'stucco', 36, 18, 16, x - 16, 9, z, {}, true);
  b.box(true, 'brick', 22, 22, 16, x + 16, 11, z + 4, {}, true);
  b.box(true, 'glass', 34, 4, 0.4, x - 16, 3, z + 8.3);
  for (let f = 1; f <= 5; f++) {
    b.box(true, 'trim', 20, 0.16, 1.5, x - 16, f * 3, z + 8.6);
    b.box(true, 'glass', 10, 2.2, 0.2, x + 16, f * 3.4, z + 12.3);
  }
  b.box(true, 'sidewalk', 28, 0.16, 20, x, 0.14, z + 22);
  b.box(true, 'asphalt', 8, 0.08, 24, x + 8, 0.1, z + 28);
  placeSign(b.core, 'PAVONA', x - 4, 16.5, z + 10, 0, 12, 2.1, '#f0d78c', '#6a3a2a', true);
  for (const [px, pz] of [
    [-24, 18],
    [8, 26],
    [28, 16],
    [-8, 30],
  ] as const) {
    b.cyl(true, 'bark', 0.16, 0.22, 6, x + px, 3, z + pz, {}, 5);
    b.cyl(true, 'palm', 1.4, 0.2, 1.2, x + px, 6.4, z + pz, {}, 6);
  }
}

function torii(b: Builder, x: number, z: number): void {
  const red = 'terracotta' as const;
  b.box(true, red, 0.5, 5, 0.5, x - 3.2, 2.5, z);
  b.box(true, red, 0.5, 5, 0.5, x + 3.2, 2.5, z);
  b.box(true, red, 8, 0.45, 0.7, x, 4.6, z);
  b.box(true, red, 9, 0.28, 0.9, x, 5.2, z);
}

function campuses(b: Builder): void {
  const spots = [
    { x: -180, z: -360, w: 50, d: 22, h: 10 },
    { x: -220, z: -780, w: 64, d: 26, h: 12 },
    { x: -150, z: -1180, w: 40, d: 30, h: 16 },
  ];
  for (const s of spots) {
    b.box(true, 'glass', s.w, s.h, s.d, s.x, s.h / 2, s.z, {}, true);
    b.box(true, 'metal', s.w + 1, 0.6, s.d + 1, s.x, s.h + 0.3, s.z);
  }
}

function ferry(b: Builder): void {
  const f = FERRY;
  b.box(true, 'stone', 18, 15, 78, f.x, 7.5, f.z, {}, true);
  b.box(true, 'terracotta', 20, 1.4, 80, f.x, 15.6, f.z);
  for (let i = -6; i <= 6; i++) {
    b.box(true, 'brickDark', 1.4, 7, 3.4, f.x + 9.2, 4.6, f.z + i * 5.6);
    b.box(true, 'stone', 1.15, 13, 1.15, f.x + 9.6, 6.5, f.z + i * 5.6);
  }
  b.box(true, 'stone', 9, 34, 9, f.x, 32, f.z, {}, true);
  b.cyl(true, 'roof', 0.3, 6.2, 8, f.x, 53, f.z, {}, 4);
  const clocks = clockTexture();
  const clockMat = new MeshStandardMaterial({ map: clocks, roughness: 0.45 });
  for (const [ox, oz, ry] of [
    [0, 5.1, 0],
    [0, -5.1, Math.PI],
    [5.1, 0, Math.PI / 2],
    [-5.1, 0, -Math.PI / 2],
  ] as const) {
    const clock = new Mesh(new PlaneGeometry(3.4, 3.4), clockMat);
    clock.position.set(f.x + ox, 42, f.z + oz);
    clock.rotation.y = ry;
    b.core.add(clock);
  }
  b.box(true, 'sidewalk', 36, 0.45, 16, f.x + 30, 0.55, f.z, {}, true);
  b.box(true, 'concrete', 8, 0.4, 10, f.x + 52, 0.4, f.z);
  placeSign(b.core, 'FERRY BUILDING', f.x - 2, 12, f.z + 42, 0, 12, 1.7, '#3a342c', '#f4efe4');
}

function skyline(b: Builder): void {
  b.cyl(true, 'trim', 0.4, 16, 96, -10, 48, -2440, {}, 4, true);
  b.box(true, 'glass', 28, 120, 26, 70, 60, -2380, {}, true);
  b.cyl(true, 'glass', 10, 14, 18, 70, 128, -2380, {}, 12);
  b.box(true, 'glass', 22, 70, 20, 130, 35, -2280, {}, true);
  b.box(true, 'concrete', 26, 48, 22, -70, 24, -2320, {}, true);
  b.box(true, 'glass', 18, 40, 16, 160, 20, -2480, {}, true);
}

function twinPeaks(b: Builder, roads: RoadLine[]): void {
  b.cyl(true, 'grass', 3, 72, 50, PEAKS.x, 22, PEAKS.z, {}, 12);
  b.cyl(true, 'grass', 2, 48, 38, PEAKS.x + 86, 16, PEAKS.z + 30, {}, 10);
  const road = spiral(PEAKS.x, PEAKS.z);
  const approach: Pt[] = [
    { x: 20, y: 0.08, z: -1880 },
    { x: -80, y: 0.08, z: -1920 },
    { x: -180, y: 0.2, z: -1960 },
    road[0],
  ];
  addRoad(b, approach.concat(road), { width: 8, kind: 'local', map: roads, core: true, sidewalk: false });
  const top = road[road.length - 1];
  b.box(true, 'asphalt', 16, 0.45, 16, top.x, top.y, top.z, {}, true);
  b.box(true, 'metal', 8, 0.8, 0.3, top.x, top.y + 0.8, top.z + 6);

  const orange = new MeshStandardMaterial({ color: 0xc4451c, roughness: 0.5 });
  const white = new MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.45 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const x0 = SUTRO.x + Math.cos(a) * 10;
    const z0 = SUTRO.z + Math.sin(a) * 10;
    const leg = new Mesh(new BoxGeometry(0.7, 42, 0.7), i === 1 ? white : orange);
    leg.position.set((x0 + SUTRO.x) / 2, 20, (z0 + SUTRO.z) / 2);
    leg.lookAt(SUTRO.x, 40, SUTRO.z);
    leg.rotateX(Math.PI / 2);
    b.core.add(leg);
  }
  const mast = new Mesh(new BoxGeometry(1.1, 18, 1.1), white);
  mast.position.set(SUTRO.x, 46, SUTRO.z);
  b.core.add(mast);
  for (const y of [14, 26]) {
    const band = new Mesh(new BoxGeometry(18, 0.4, 18), orange);
    band.position.set(SUTRO.x, y, SUTRO.z);
    b.core.add(band);
  }
}

function spiral(cx: number, cz: number): Pt[] {
  const pts: Pt[] = [];
  const n = 42;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const ang = t * Math.PI * 2 * 1.05 - 0.6;
    const rad = 64 - t * 46;
    pts.push({
      x: cx + Math.cos(ang) * rad,
      y: 1.5 + t * 44,
      z: cz + Math.sin(ang) * rad,
    });
  }
  return pts;
}

function sfoAirport(b: Builder, mats: MaterialLib): void {
  const p = SFO;
  b.box(true, 'asphalt', 48, 0.1, 520, p.x + 70, 0.08, p.z);
  b.box(true, 'asphalt', 48, 0.1, 480, p.x + 140, 0.08, p.z + 20);
  b.box(true, 'lineWhite', 0.5, 0.04, 460, p.x + 70, 0.14, p.z);
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.22;
    b.box(true, 'glass', 28, 14, 22, p.x + Math.sin(a) * 8, 7, p.z + i * 24, { ry: a }, i === 0);
  }
  b.box(true, 'concrete', 70, 8, 18, p.x, 4, p.z, {}, true);
  b.cyl(true, 'trim', 3, 5, 28, p.x + 36, 14, p.z - 30, {}, 12);
  b.cyl(true, 'glass', 9, 7, 6, p.x + 36, 31, p.z - 30, {}, 12, true);
  b.cyl(true, 'metal', 11, 9, 2, p.x + 36, 35, p.z - 30, {}, 12);
  placeJet(b.core, mats, p.x - 24, p.z + 16, Math.PI / 2);
  placeSign(b.core, 'SFO', p.x - 6, 12, p.z + 16, Math.PI, 9, 2.4, '#003057', '#f0d78c', true);
  b.box(true, 'gold', 7, 0.08, 4, p.x - 20, 0.16, p.z + 8);
  placeSign(b.core, 'BOARD', p.x - 20, 2.4, p.z + 18, Math.PI, 4.2, 1, '#003057', '#f0d78c');
}

function stanford(b: Builder): void {
  const p = STANFORD;
  const wings = [
    [0, -28],
    [0, 28],
    [-32, 0],
    [32, 0],
  ] as const;
  for (const [ox, oz] of wings) {
    b.box(true, 'stone', 36, 12, 14, p.x + ox, 6, p.z + oz, {}, true);
    b.box(true, 'terracotta', 38, 2.4, 16, p.x + ox, 13.2, p.z + oz);
    b.box(true, 'brickDark', 4, 6, 0.4, p.x + ox, 4, p.z + oz + (oz >= 0 ? 7.2 : -7.2));
  }
  b.box(true, 'stone', 16, 16, 10, p.x, 8, p.z - 46, {}, true);
  b.box(true, 'terracotta', 18, 3, 12, p.x, 18, p.z - 46);
  b.cyl(true, 'gold', 3, 3, 0.4, p.x, 14, p.z - 40, {}, 12);
  b.cyl(true, 'stucco', 5.2, 6, 36, p.x + 48, 18, p.z + 8, {}, 12, true);
  b.cyl(true, 'terracotta', 6.2, 6.4, 1.4, p.x + 48, 36.6, p.z + 8, {}, 12);
  b.cyl(true, 'terracotta', 0.3, 6, 6.2, p.x + 48, 40.2, p.z + 8, {}, 12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.box(true, 'brickDark', 1.2, 2.8, 0.35, p.x + 48 + Math.cos(a) * 5.4, 30, p.z + 8 + Math.sin(a) * 5.4, { ry: -a });
  }
  b.box(true, 'grass', 40, 0.15, 28, p.x, 0.12, p.z);
  placeSign(b.core, 'STANFORD', p.x, 4.2, p.z + 52, 0, 10, 1.6, '#8c3b24', '#f6efe4');
  placeSign(b.core, 'PALM DRIVE', p.x + 80, 3.2, p.z + 8, Math.PI / 2, 7, 1.2, '#f6efe4', '#6b3a28');
}

function berkeley(b: Builder): void {
  const p = BERKELEY;
  b.box(true, 'stone', 8, 52, 8, p.x, 26, p.z, {}, true);
  b.cyl(true, 'stone', 0.3, 5.5, 10, p.x, 57, p.z, {}, 4);
  const clocks = clockTexture();
  const clockMat = new MeshStandardMaterial({ map: clocks, roughness: 0.4 });
  for (const [ox, oz, ry] of [
    [0, 4.4, 0],
    [0, -4.4, Math.PI],
    [4.4, 0, Math.PI / 2],
    [-4.4, 0, -Math.PI / 2],
  ] as const) {
    const clock = new Mesh(new PlaneGeometry(2.6, 2.6), clockMat);
    clock.position.set(p.x + ox, 40, p.z + oz);
    clock.rotation.y = ry;
    b.core.add(clock);
  }
  for (const [ox, oz] of [
    [-28, -16],
    [28, -16],
    [-28, 22],
    [28, 22],
  ] as const) {
    b.box(true, 'stone', 22, 12, 14, p.x + ox, 6, p.z + oz, {}, true);
    b.box(true, 'terracotta', 24, 2, 16, p.x + ox, 13, p.z + oz);
  }
  b.box(true, 'grass', 36, 0.15, 24, p.x, 0.12, p.z + 4);
  b.box(true, 'terracotta', 0.6, 6, 0.6, p.x - 8, 3, p.z + 36);
  b.box(true, 'terracotta', 0.6, 6, 0.6, p.x + 8, 3, p.z + 36);
  b.box(true, 'gold', 18, 0.5, 1.1, p.x, 6.2, p.z + 36);
  placeSign(b.core, 'TELEGRAPH AVE', p.x + 36, 3.4, p.z + 48, 0.4, 8, 1.3, '#f4efe4', '#5c2a22');
  placeSign(b.core, 'UC BERKELEY', p.x - 20, 3.6, p.z - 34, Math.PI, 8, 1.4, '#f0d78c', '#003057');
  b.cyl(true, 'grass', 10, 100, 80, p.x + 220, 34, p.z - 40, {}, 8);
  b.cyl(true, 'grass', 8, 78, 64, p.x + 160, 26, p.z + 80, {}, 8);
  addRoad(b, flat([{ x: p.x - 10, z: p.z + 70 }, { x: p.x + 80, z: p.z + 90 }]), {
    width: 10,
    kind: 'street',
    core: true,
  });
}

function fremont(b: Builder): void {
  const p = FREMONT;
  b.box(true, 'asphalt', 140, 0.1, 70, p.x + 10, 0.08, p.z + 36);
  b.box(true, 'trim', 110, 16, 48, p.x, 8, p.z, {}, true);
  b.box(true, 'trim', 40, 8, 30, p.x + 20, 20, p.z - 4);
  for (let i = -4; i <= 4; i++) {
    b.box(true, 'brickDark', 8, 6, 0.5, p.x + i * 11, 4, p.z + 24.3);
  }
  placeSign(b.core, 'TESLA', p.x, 14.5, p.z + 25, 0, 22, 3.4, '#ffffff', '#e10600', true);
  placeSign(b.core, 'TESLA', p.x + 10, 22, p.z - 4, Math.PI / 2, 12, 2.2, '#ffffff', '#e10600', true);
  placeSign(b.core, 'FREMONT FACTORY', p.x, 3.6, p.z + 62, 0, 12, 1.5, '#e10600', '#ffffff');
}

function bridgeDressing(b: Builder): void {
  const orange = new MeshStandardMaterial({ color: 0xc4451c, roughness: 0.45, metalness: 0.2 });
  const steel = new MeshStandardMaterial({ color: 0xd5dbe3, metalness: 0.72, roughness: 0.28 });
  suspension(b, 470, -2312, 940, -2336, 14, 32, steel);
  artDecoTower(b, 500, -2312, 36, steel);
  artDecoTower(b, 860, -2332, 34, steel);
  suspension(b, -250, -2720, -400, -2840, 18, 36, orange);
  artDecoTower(b, -250, -2720, 42, orange);
  artDecoTower(b, -400, -2840, 42, orange);
  b.box(true, 'sidewalk', 22, 0.3, 16, -560, 0.5, -3060);
  placeSign(b.core, 'MARIN HEADLANDS', -560, 3.2, -3048, 0.6, 8, 1.3, '#f4efe4', '#c4451c');
  placeSign(b.core, 'BAY BRIDGE', 300, 4, -2294, Math.PI / 2, 7, 1.3, '#102033', '#d5dbe3');
  placeSign(b.core, 'GOLDEN GATE', -120, 4.2, -2560, 0.8, 8, 1.4, '#fff', '#c4451c');
}

function artDecoTower(b: Builder, x: number, z: number, h: number, mat: MeshStandardMaterial): void {
  const shaft = new Mesh(new BoxGeometry(4.2, h, 7), mat);
  shaft.position.set(x, h / 2 + 2, z);
  shaft.castShadow = true;
  const crown = new Mesh(new BoxGeometry(7, 2.2, 10), mat);
  crown.position.set(x, h - 1, z);
  const cap = new Mesh(new BoxGeometry(3, 4, 3), mat);
  cap.position.set(x, h + 3, z);
  b.core.add(shaft, crown, cap);
}

function suspension(
  b: Builder,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  deckY: number,
  rise: number,
  mat: MeshStandardMaterial,
): void {
  const n = 9;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const sag = 1 - Math.sin(t * Math.PI);
    const h = 3 + rise * sag;
    const line = new Mesh(new BoxGeometry(0.25, h, 0.25), mat);
    line.position.set(x0 + (x1 - x0) * t, deckY + h / 2, z0 + (z1 - z0) * t);
    b.core.add(line);
  }
}

