import { ll } from '../core/Coordinates';
import { CAMPUS_SCALE } from './flags';
import type { Builder } from './geom';
import { addPath, addRoad, flat } from './roads';
import type { Marker, Plot, RoadLine } from './types';

const ART = 12.4;
const AVE = 9.2;
const ST = 7.0;

/** Compact metres (already ll * 0.58). Shared tuples are the intersection nodes. */
type XZ = [number, number];

const N10_NS: XZ = [-678, -591];
const N10_CU: XZ = [-606, -590];
const N10_HE: XZ = [-504, -590];
const N10_CE: XZ = [-421, -589];
const N10_DA: XZ = [-274, -588];
const N10_ST: XZ = [-233, -588];
const N10_AT: XZ = [-157, -588];
const N10_FO: XZ = [66, -588];
const N10_TW: XZ = [153, -591];
const NS_TP: XZ = [-679, -468];
const NS_MA: XZ = [-655, -225];
const NS_NA: XZ = [-527, 149];
const CU_9: XZ = [-605, -526];
const CU_8: XZ = [-607, -465];
const CU_TU: XZ = [-607, -407];
const HEM_N: XZ = [-509, -600];
const M9: XZ = [-502, -527];
const H9: XZ = [-457, -527];
const C9: XZ = [-425, -527];
const M8: XZ = [-503, -468];
const H8: XZ = [-414, -471];
const MTU: XZ = [-504, -405];
const M6: XZ = [-503, -315];
const F6: XZ = [-408, -315];
const FHE: XZ = [-347, -387];
const FST: XZ = [-235, -379];
const DST: XZ = [-236, -463];
const FAT: XZ = [-161, -378];
const FCH: XZ = [-52, -338];
const F5: XZ = [63, -292];
const FREG: XZ = [-416, -125];
const RTP: XZ = [-429, -94];
const FTPS: XZ = [-342, -84];
const TFL: XZ = [-346, -65];
const TPS: XZ = [-236, -43];
const STNA: XZ = [-225, 76];
const FCHS: XZ = [-38, 1];
const CHNA: XZ = [-38, 69];
const CHBD: XZ = [-36, -98];
const BDF: XZ = [57, -98];
const BDB: XZ = [104, -97];
const TWBD: XZ = [151, -97];
const FONA: XZ = [58, 70];
const TPNA: XZ = [-72, 68];
const TWNA: XZ = [147, 71];
const TW4S: XZ = [152, -177];
const TW4N: XZ = [151, -195];
const TW5: XZ = [145, -291];
const TW6: XZ = [146, -371];
const FO8: XZ = [65, -465];
const FO6: XZ = [63, -373];
const FO4E: XZ = [62, -228];
const FO4W: XZ = [27, -225];
const B4: XZ = [80, -224];

type RoadDef = { name: string; width: number; multi?: boolean; pts: XZ[] };

/** OSM compact centerlines. Every endpoint is a shared node. */
const NET: RoadDef[] = [
  { name: '10th', width: ART, multi: true, pts: [N10_NS, N10_CU, N10_HE, N10_CE, N10_DA, N10_ST, N10_AT, N10_FO, N10_TW] },
  { name: 'Northside', width: ART, multi: true, pts: [N10_NS, NS_TP, [-669, -432], [-659, -412], [-615, -354], [-606, -320], [-606, -313], [-606, -305], [-618, -269], [-628, -254], NS_MA] },
  { name: 'Tech Pkwy', width: ART, multi: true, pts: [NS_TP, [-680, -438], [-672, -387], [-656, -342], [-633, -301], [-618, -281], [-468, -123], RTP, [-388, -75], TFL, TPS, [-156, -27], [-129, -15], [-97, 17], TPNA] },
  { name: 'North Ave', width: ART, multi: true, pts: [NS_NA, [-405, 147], [-368, 142], [-339, 133], [-246, 83], STNA, [-182, 67], TPNA, CHNA, FONA, TWNA] },
  { name: 'Techwood', width: AVE, pts: [TWNA, TWBD, TW4S, TW4N, TW5, TW6, [146, -450], [147, -465], [150, -520], N10_TW] },
  { name: 'Ferst N', width: AVE, pts: [F6, [-402, -338], [-393, -352], FHE, [-330, -392], [-308, -393], FST, FAT, [-93, -374], [-64, -356], FCH, [-33, -304], [-18, -294], F5] },
  { name: 'Ferst W', width: AVE, pts: [F6, [-413, -240], [-416, -186], FREG, [-399, -111], [-377, -96], FTPS] },
  { name: 'Ferst S', width: AVE, pts: [FTPS, [-263, -69], [-243, -65], [-192, -55], [-167, -49], [-143, -36], [-93, 1], FCHS] },
  { name: 'Regents', width: ST, pts: [FREG, RTP] },
  { name: 'Ferst Link', width: ST, pts: [FTPS, TFL] },
  { name: 'Hemphill', width: AVE, pts: [N10_HE, H9, H8, FHE] },
  { name: 'State N', width: ST, pts: [N10_ST, [-233, -524], DST, FST] },
  { name: 'State S', width: ST, pts: [TPS, STNA] },
  { name: 'Atlantic', width: ST, pts: [N10_AT, [-159, -528], FAT, [-161, -346], [-161, -182]] },
  { name: 'Cherry N', width: ST, pts: [FCH, [-42, -345], [-34, -362], [-33, -420], [-35, -465]] },
  { name: 'Cherry walk', width: 3.4, pts: [FCH, [-36, -294], [-36, -263], [-37, -233], [-37, -200], [-36, -152], CHBD] },
  { name: 'Cherry S', width: ST, pts: [CHBD, FCHS, CHNA] },
  { name: 'Fowler', width: AVE, pts: [N10_FO, FO8, FO6, F5, FO4E] },
  { name: 'Fowler S', width: ST, pts: [FO4W, [35, -193], [54, -116], BDF] },
  { name: 'Dalney', width: ST, pts: [N10_DA, [-274, -467], [-270, -464], DST] },
  { name: 'Center', width: ST, pts: [N10_CE, C9] },
  { name: 'Curran', width: ST, pts: [N10_CU, CU_9, CU_8, CU_TU] },
  { name: 'McMillan', width: ST, pts: [M9, M8, MTU, M6] },
  { name: '9th', width: ST, pts: [CU_9, M9, H9, C9] },
  { name: '8th W', width: ST, pts: [CU_8, M8, [-422, -468], H8] },
  { name: 'Turner', width: ST, pts: [CU_TU, MTU] },
  { name: '6th W', width: ST, pts: [[-606, -313], M6, F6] },
  { name: '5th', width: ST, pts: [F5, TW5] },
  { name: '6th E', width: ST, pts: [FO6, TW6] },
  { name: '8th E', width: ST, pts: [[-35, -465], FO8, [97, -465], [147, -465]] },
  { name: '4th', width: ST, pts: [[-161, -182], [-70, -181], [-50, -185], FO4W, FO4E, B4, [110, -211], [134, -188], TW4N] },
  { name: 'Brittain Dr', width: ST, pts: [B4, [90, -181], [92, -142], BDB] },
  { name: 'Bobby Dodd Way', width: ST, pts: [CHBD, BDF, BDB, TWBD] },
  { name: 'Northside S', width: ART, multi: true, pts: [NS_MA, [-620, -80], [-580, 40], NS_NA] },
];

function worldPts(pts: XZ[]) {
  return flat(pts.map(([x, z]) => ({ x: x / CAMPUS_SCALE, z: z / CAMPUS_SCALE })));
}

/** Samples along each chord so the spline stays on the OpenStreetMap line. */
function chain(pts: XZ[], step = 28): XZ[] {
  const out: XZ[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dz = pts[i][1] - pts[i - 1][1];
    const dist = Math.hypot(dx, dz);
    const n = Math.max(1, Math.ceil(dist / step));
    for (let s = 1; s <= n; s++) {
      const t = s / n;
      out.push([pts[i - 1][0] + dx * t, pts[i - 1][1] + dz * t]);
    }
  }
  return out;
}

export function layCampusRoads(b: Builder, roads: RoadLine[], plots: Plot[], markers: Marker[]): { x: number; z: number }[] {
  const keepout: { x: number; z: number }[] = [];
  for (const road of NET) {
    const pts = worldPts(chain(road.pts));
    addRoad(b, pts, {
      width: road.width,
      kind: road.multi ? 'avenue' : 'street',
      multiLane: road.multi,
      map: roads,
      sidewalk: true,
    });
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const c = pts[i];
      const n = Math.max(1, Math.round(Math.hypot(c.x - a.x, c.z - a.z) / 8));
      for (let s = 0; s <= n; s++) {
        const t = s / n;
        keepout.push({ x: a.x + (c.x - a.x) * t, z: a.z + (c.z - a.z) * t });
      }
    }
  }
  layWalks(b, roads, keepout);
  layPlots(plots, markers);
  return keepout;
}

function layWalks(b: Builder, roads: RoadLine[], keepout: { x: number; z: number }[]): void {
  const eco = ll(33.77815, -84.40155);
  const ring: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ring.push({ x: eco.x + Math.cos(a) * 18, y: 0.1, z: eco.z + Math.sin(a) * 18 });
  }
  addPath(b, ring, 2.8, { closed: true, map: roads, y: 0.1 });

  const cl = ll(33.7746495, -84.3964166);
  const lib = ll(33.7743977, -84.3957785);
  const camp = { x: (cl.x + lib.x) / 2 + 18, z: (cl.z + lib.z) / 2 + 50 };
  const plaza: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    plaza.push({ x: camp.x + Math.cos(a) * 9.5, y: 0.024, z: camp.z + Math.sin(a) * 9.5 });
  }
  addPath(b, plaza, 2.6, { closed: true, map: roads, y: 0.024 });

  const paths: [number, number][][] = [
    // Tech Walkway — North Ave hill up to Tech Green
    [
      [33.77145, -84.39515],
      [33.77205, -84.39535],
      [33.7727, -84.39555],
      [33.7734, -84.3959],
      [33.77405, -84.39645],
    ],
    // Skiles Walkway
    [
      [33.77345, -84.39735],
      [33.77362, -84.39655],
      [33.7739, -84.39595],
      [33.77415, -84.39535],
    ],
    // Tech Green criss-cross
    [
      [33.77428, -84.39715],
      [33.77405, -84.3967],
      [33.77382, -84.3962],
      [33.7737, -84.3957],
    ],
    [
      [33.77372, -84.39705],
      [33.77395, -84.39655],
      [33.7742, -84.39605],
      [33.77435, -84.39555],
    ],
    // Eco-Commons multiuse path
    [
      [33.77735, -84.40255],
      [33.7777, -84.40185],
      [33.77815, -84.40135],
      [33.7787, -84.40115],
      [33.77905, -84.4017],
      [33.77875, -84.40245],
      [33.7782, -84.40285],
      [33.7777, -84.4027],
    ],
    // Harrison Square
    [
      [33.77255, -84.39515],
      [33.77215, -84.3947],
      [33.7718, -84.39435],
    ],
    [
      [33.77245, -84.39435],
      [33.77205, -84.39485],
      [33.7717, -84.39525],
    ],
    // Biotech quad courtyard
    [
      [33.77885, -84.39785],
      [33.77915, -84.39745],
      [33.7794, -84.39705],
    ],
    [
      [33.7794, -84.3979],
      [33.77915, -84.39745],
      [33.7789, -84.39705],
    ],
    // President's House garden loop is the eco ring; dorm links:
    [
      [33.77355, -84.3909],
      [33.77355, -84.39035],
      [33.7732, -84.3899],
    ],
    [
      [33.7745, -84.3904],
      [33.7742, -84.3899],
      [33.7737, -84.38955],
    ],
  ];
  for (const pts of paths) {
    addPath(b, worldPts(pts), 2.9, { map: roads, y: 0.022 });
    for (const p of worldPts(pts)) keepout.push(p);
  }
}

function layPlots(plots: Plot[], markers: Marker[]): void {
  const pin = (x: number, z: number) => ({ x: x / CAMPUS_SCALE, z: z / CAMPUS_SCALE });
  const field = (lat: number, lng: number, w: number, d: number, label: string) => {
    const p = ll(lat, lng);
    plots.push({ x: p.x, z: p.z, w, d, kind: 'field', label });
  };
  const fieldC = (x: number, z: number, w: number, d: number, label: string) => {
    const p = pin(x, z);
    plots.push({ x: p.x, z: p.z, w, d, kind: 'field', label });
  };
  const bld = (lat: number, lng: number, w: number, d: number, label?: string, round = false) => {
    const p = ll(lat, lng);
    plots.push({ x: p.x, z: p.z, w, d, kind: 'building', label, round });
  };
  const bldC = (x: number, z: number, w: number, d: number, label?: string, round = false, yaw = 0) => {
    const p = pin(x, z);
    plots.push({ x: p.x, z: p.z, w, d, yaw, kind: 'building', label, round });
  };
  const u = (n: number) => n / CAMPUS_SCALE;
  const deg = Math.PI / 180;
  fieldC(-435, -391, u(81), u(141), 'Burger Bowl');
  fieldC(-478, -284, u(114.3), u(49.5), 'Stamps Field');
  fieldC(-136, -146, u(44.5), u(67), 'Tech Green');
  fieldC(99, -10, u(90), u(139.4), 'Bobby Dodd');
  fieldC(7, -340, u(85.2), u(79), 'Baseball Field');
  fieldC(2, -474, u(102.6), u(54.4), 'Griffin Track');
  field(33.77715, -84.3946, 48, 92, 'Practice Field');
  bldC(7, -7, u(23.5), u(23.7), 'Tech Tower');
  bldC(-85, -146, u(32.5), u(60.9), 'CULC');
  bldC(-49, -127, u(39.5), u(19.1), 'Price Gilbert');
  bldC(-20, -116, u(22.7), u(22.8), 'Crosland');
  bldC(-76, -308, u(46.8), u(94.2), 'Klaus');
  bldC(-491, -202, u(92), u(65.7), 'CRC');
  bldC(-253, -412, u(20.3), u(39.3), 'Kendeda');
  bldC(109, -530, u(65.6), u(68.3), 'McCamish', true);
  bldC(67, -164, u(107), u(31.5), 'Peters Deck', false, -105 * deg);
  bldC(-577, -501, u(44.9), u(38.6), 'Eighth St Apts');
  bldC(-526, -501, u(30.4), u(39.2));
  bldC(-198, -324, u(57.2), u(39), 'Howey');
  bldC(-193, -544, u(58), u(28.6), 'EBB');
  bldC(-537, -330, u(39.6), u(22), 'Zbar Hall');
  bldC(-458, -569, u(42), u(11.4), 'GTPD');
  bldC(-407, -511, u(42.9), u(10.4));
  bldC(-372, -478, u(60.7), u(10.4));
  bldC(-133, -322, u(38.8), u(39.2), 'CoC');
  bldC(-96, -417, u(24), u(25.3), 'BioQuad');
  bldC(-78, -78, u(49), u(33), 'Skiles');
  bldC(-633, -123, u(44.8), u(32.8), undefined, false, 47 * deg);
  bldC(-597, -94, u(32.4), u(28.3), 'Paloma West Midtown', false, -138 * deg);
  bldC(-310, -116, u(69.7), u(64.8), 'Area 2 Deck');
  bldC(-201, -107, u(54.4), u(53.9), 'Student Center');
  bldC(-347, -195, u(28.6), u(38.4), 'Instructional Center');
  bldC(-367, -142, u(45.6), u(31.3), 'Exhibition Hall');
  bldC(-127, -220, u(37), u(54.6), 'Van Leer');
  bldC(-305, -295, u(68.7), u(34.8), 'MRDC', false, 49 * deg);
  bldC(-576, -437, u(43.1), u(48), 'Curran Deck');
  bldC(-530, -447, u(40.9), u(28), 'West Village');
  bldC(188, -3, u(20), u(26.6), 'Brittain');
  const green = pin(-136, -146);
  markers.push({ x: green.x, z: green.z, label: 'Tech Green', color: '#f0d78c' });
  const eco = ll(33.77815, -84.40155);
  plots.push({ x: eco.x, z: eco.z, w: 78, d: 78, kind: 'field', round: true });
  const harrison = ll(33.77205, -84.39485);
  plots.push({ x: harrison.x, z: harrison.z, w: 36, d: 28, kind: 'field', label: 'Harrison' });
  const couch = ll(33.77915, -84.40335);
  plots.push({ x: couch.x, z: couch.z, w: 34, d: 24, kind: 'field', label: 'Couch Park' });
}
