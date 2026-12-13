import { ll } from '../core/Coordinates';
import type { Builder } from './geom';
import { addPath, addRoad, flat } from './roads';
import type { Marker, Plot, RoadLine } from './types';

const ART = 12.4;
const AVE = 9.2;
const ST = 7.0;

type LngLat = [number, number];

/** Smooth campus centerlines. Latitudes are north, longitudes are west. */
const NET: { name: string; width: number; multi?: boolean; pts: LngLat[] }[] = [
  {
    name: '10th',
    width: ART,
    multi: true,
    pts: [
      [33.78108, -84.4083],
      [33.78108, -84.40655],
      [33.78108, -84.40535],
      [33.78108, -84.4005],
      [33.78108, -84.3982],
      [33.78108, -84.39385],
      [33.78108, -84.38868],
    ],
  },
  {
    name: 'North Ave',
    width: ART,
    multi: true,
    pts: [
      [33.77118, -84.40805],
      [33.77116, -84.40455],
      [33.77115, -84.3992],
      [33.77114, -84.39505],
      [33.77116, -84.3922],
      [33.77114, -84.38872],
    ],
  },
  {
    name: 'Northside',
    width: 12.6,
    multi: true,
    pts: [
      [33.77118, -84.40805],
      [33.7732, -84.4085],
      [33.776, -84.40845],
      [33.7786, -84.4079],
      [33.7802, -84.40725],
      [33.78108, -84.40655],
    ],
  },
  {
    name: 'Tech Pkwy',
    width: 12.2,
    multi: true,
    pts: [
      [33.77116, -84.40455],
      [33.77235, -84.4055],
      [33.7735, -84.4065],
      [33.7749, -84.4069],
      [33.7764, -84.40705],
      [33.77785, -84.4072],
      [33.7792, -84.40715],
      [33.78035, -84.4064],
      [33.78108, -84.40535],
    ],
  },
  {
    name: 'Hemphill',
    width: AVE,
    pts: [
      [33.78108, -84.40605],
      [33.78078, -84.4053],
      [33.78072, -84.40395],
      [33.78015, -84.40355],
      [33.77955, -84.40305],
      [33.7789, -84.40265],
      [33.7783, -84.40245],
      [33.77765, -84.40185],
      [33.77692, -84.40015],
    ],
  },
  {
    name: 'Ferst',
    width: AVE,
    pts: [
      [33.77332, -84.40515],
      [33.77346, -84.40355],
      [33.77354, -84.40185],
      [33.7736, -84.40025],
      [33.77366, -84.399],
      [33.77392, -84.40015],
      [33.7742, -84.40105],
      [33.77455, -84.40155],
      [33.7749, -84.40285],
      [33.7754, -84.40305],
      [33.7759, -84.403],
      [33.7764, -84.40285],
      [33.77662, -84.4021],
      [33.77668, -84.40115],
      [33.77692, -84.40015],
      [33.77694, -84.39855],
      [33.77692, -84.39705],
      [33.7768, -84.3957],
      [33.77635, -84.39485],
      [33.77585, -84.394],
      [33.77535, -84.3932],
      [33.77512, -84.39208],
    ],
  },
  {
    name: 'Techwood',
    width: AVE,
    pts: [
      [33.77114, -84.38872],
      [33.7738, -84.38882],
      [33.7764, -84.38892],
      [33.7788, -84.38882],
      [33.78108, -84.38868],
    ],
  },
  {
    name: 'Fowler',
    width: AVE,
    pts: [
      [33.78108, -84.39385],
      [33.7799, -84.3933],
      [33.77875, -84.39305],
      [33.7776, -84.39302],
      [33.7769, -84.39255],
      [33.7763, -84.3922],
      [33.77545, -84.39206],
      [33.77512, -84.39208],
      [33.77435, -84.3921],
      [33.77275, -84.39218],
      [33.77116, -84.3922],
    ],
  },
  {
    name: 'Cherry',
    width: ST,
    pts: [
      [33.77865, -84.39795],
      [33.77692, -84.3979],
      [33.7757, -84.39795],
      [33.7754, -84.3993],
      [33.77455, -84.39925],
      [33.77415, -84.39855],
      [33.77365, -84.3983],
      [33.77315, -84.39805],
      [33.77255, -84.39735],
      [33.77222, -84.39625],
      [33.77185, -84.3954],
      [33.77114, -84.39505],
    ],
  },
  {
    name: 'State',
    width: ST,
    pts: [
      [33.78108, -84.3982],
      [33.7797, -84.39805],
      [33.77835, -84.39795],
      [33.77694, -84.398],
    ],
  },
  {
    name: '4th',
    width: ST,
    pts: [
      [33.77545, -84.39206],
      [33.77568, -84.3907],
      [33.77545, -84.3896],
      [33.77495, -84.3892],
      [33.7744, -84.38898],
      [33.7737, -84.38886],
      [33.7733, -84.38878],
    ],
  },
  {
    name: 'Curran',
    width: ST,
    pts: [
      [33.7752, -84.4069],
      [33.7763, -84.4064],
      [33.7774, -84.4065],
    ],
  },
  {
    name: 'McMillan',
    width: ST,
    pts: [
      [33.77745, -84.4058],
      [33.7782, -84.4053],
      [33.77895, -84.40455],
    ],
  },
  {
    name: '9th',
    width: ST,
    pts: [
      [33.78022, -84.4066],
      [33.78018, -84.4051],
      [33.78014, -84.40355],
    ],
  },
  {
    name: '8th W',
    width: ST,
    pts: [
      [33.77872, -84.4072],
      [33.77874, -84.4056],
      [33.77876, -84.40415],
    ],
  },
  {
    name: 'Turner',
    width: ST,
    pts: [
      [33.77702, -84.4071],
      [33.77705, -84.4058],
      [33.77708, -84.40525],
    ],
  },
  {
    name: '6th W',
    width: ST,
    pts: [
      [33.7762, -84.40705],
      [33.7762, -84.4056],
      [33.7762, -84.4042],
    ],
  },
  {
    name: 'Research',
    width: ST,
    pts: [
      [33.7765, -84.40205],
      [33.77678, -84.4007],
      [33.77702, -84.3996],
    ],
  },
  {
    name: '5th',
    width: ST,
    pts: [
      [33.7755, -84.3969],
      [33.7753, -84.3946],
      [33.77512, -84.39208],
    ],
  },
  {
    name: '6th E',
    width: ST,
    pts: [
      [33.7763, -84.3954],
      [33.7761, -84.3938],
      [33.7759, -84.39245],
    ],
  },
  {
    name: '8th E',
    width: ST,
    pts: [
      [33.77895, -84.3968],
      [33.77878, -84.3947],
      [33.77855, -84.39255],
    ],
  },
];

function worldPts(pts: LngLat[]) {
  return flat(pts.map(([lat, lng]) => ll(lat, lng)));
}

export function layCampusRoads(b: Builder, roads: RoadLine[], plots: Plot[], markers: Marker[]): { x: number; z: number }[] {
  const keepout: { x: number; z: number }[] = [];
  for (const road of NET) {
    const pts = worldPts(road.pts);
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

  const paths: LngLat[][] = [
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
    // Atlantic Drive promenade
    [
      [33.77235, -84.39195],
      [33.7732, -84.3918],
      [33.7741, -84.39165],
      [33.7749, -84.3915],
      [33.77555, -84.39135],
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
  const field = (lat: number, lng: number, w: number, d: number, label: string) => {
    const p = ll(lat, lng);
    plots.push({ x: p.x, z: p.z, w, d, kind: 'field', label });
  };
  const bld = (lat: number, lng: number, w: number, d: number, label?: string, round = false) => {
    const p = ll(lat, lng);
    plots.push({ x: p.x, z: p.z, w, d, kind: 'building', label, round });
  };
  field(33.7797, -84.40415, 78, 58, 'Burger Bowl');
  field(33.77395, -84.40535, 96, 62, 'Stamps Field');
  field(33.77402, -84.3967, 72, 40, 'Tech Green');
  field(33.772476, -84.392959, 49, 110, 'Bobby Dodd');
  field(33.77615, -84.3905, 78, 82, 'Baseball Field');
  field(33.77755, -84.3923, 52, 86, 'Griffin Track');
  field(33.77715, -84.3946, 48, 92, 'Practice Field');
  bld(33.77237, -84.3947, 48, 32, 'Tech Tower');
  bld(33.77465, -84.39642, 28, 76, 'CULC');
  bld(33.7744, -84.39578, 42, 30, 'Price Gilbert');
  bld(33.7742, -84.39516, 22, 24, 'Crosland');
  bld(33.77762, -84.3962, 68, 120, 'Klaus');
  bld(33.77553, -84.40396, 84, 110, 'CRC');
  bld(33.7785, -84.3995, 54, 36, 'Kendeda');
  bld(33.78055, -84.39275, 76, 76, 'McCamish', true);
  bld(33.77455, -84.3913, 92, 56, 'Peters Deck');
  bld(33.7784, -84.4062, 70, 46, 'Eighth St Apts');
  bld(33.77735, -84.39845, 70, 34, 'Howey');
  bld(33.77915, -84.39745, 58, 36);
  bld(33.77815, -84.40595, 30, 16, 'Zbar Hall');
  bld(33.7785, -84.40215, 20, 14, 'GTPD');
  bld(33.77855, -84.40435, 26, 14);
  bld(33.77755, -84.4047, 26, 14);
  bld(33.77735, -84.39535, 22, 16, 'CoC');
  bld(33.77885, -84.39655, 22, 18, 'BioQuad');
  bld(33.7736, -84.39625, 48, 48, 'Skiles');
  const green = ll(33.77402, -84.3967);
  markers.push({ x: green.x, z: green.z, label: 'Tech Green', color: '#f0d78c' });
  const eco = ll(33.77815, -84.40155);
  plots.push({ x: eco.x, z: eco.z, w: 78, d: 78, kind: 'field', round: true });
  const harrison = ll(33.77205, -84.39485);
  plots.push({ x: harrison.x, z: harrison.z, w: 36, d: 28, kind: 'field', label: 'Harrison' });
  const couch = ll(33.77915, -84.40335);
  plots.push({ x: couch.x, z: couch.z, w: 34, d: 24, kind: 'field', label: 'Couch Park' });
}
