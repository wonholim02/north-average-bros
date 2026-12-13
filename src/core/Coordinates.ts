/** Tech Tower anchor. +X east, +Y up, −Z north. */
export const ORIGIN = { lat: 33.7724, lng: -84.3948 };
export const M_PER_LAT = 111_320;
export const M_PER_LNG = 111_320 * Math.cos((ORIGIN.lat * Math.PI) / 180);

/** Georgia Tech stays at real scale. Everything outside this box is pulled into a short drive. */
export const CORE = { minX: -980, maxX: 820, minZ: -880, maxZ: 460 };
const HORIZON = 680;

export function project(lat: number, lng: number): { x: number; z: number } {
  return {
    x: (lng - ORIGIN.lng) * M_PER_LNG,
    z: -(lat - ORIGIN.lat) * M_PER_LAT,
  };
}

/** Keep the campus accurate and pull the rest of Metro Atlanta into a drivable map. */
export function compress(x: number, z: number): { x: number; z: number } {
  const cx = Math.min(CORE.maxX, Math.max(CORE.minX, x));
  const cz = Math.min(CORE.maxZ, Math.max(CORE.minZ, z));
  const dx = x - cx;
  const dz = z - cz;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.5) return { x, z };
  const cdist = dist / (1 + dist / HORIZON);
  const s = cdist / dist;
  return { x: cx + dx * s, z: cz + dz * s };
}

export function ll(lat: number, lng: number): { x: number; z: number } {
  const p = project(lat, lng);
  return compress(p.x, p.z);
}

export function inCore(x: number, z: number): boolean {
  return x >= CORE.minX && x <= CORE.maxX && z >= CORE.minZ && z <= CORE.maxZ;
}

export const A = {
  techTower: ll(33.77237, -84.394698),
  bobbyDodd: ll(33.772476, -84.392959),
  clough: ll(33.7746495, -84.3964166),
  klaus: ll(33.7771562, -84.3962024),
  library: ll(33.7743977, -84.3957785),
  crosland: ll(33.7741965, -84.3951645),
  skiles: ll(33.7736039, -84.3962536),
  crc: ll(33.7755327, -84.4039597),
  naWest: ll(33.7705826, -84.3918352),
  naEast: ll(33.769484, -84.390944),
  naSouth: ll(33.7694354, -84.391545),
  naNorth: ll(33.7706252, -84.391208),
  paloma1: ll(33.7743649, -84.4066115),
  paloma2: ll(33.7737139, -84.4059064),
  scheller: ll(33.7763254, -84.388065),
  coda: ll(33.7755036, -84.388073),
  schellerTower: ll(33.7772397, -84.388061),
  gtHotel: ll(33.7763585, -84.38933),
  benz: ll(33.75535, -84.40097),
  centennial: ll(33.76035, -84.39285),
  skyview: ll(33.7596, -84.3917),
  westin: ll(33.7589, -84.3879),
  buckhead: ll(33.8465, -84.3625),
  emory: ll(33.7909, -84.3235),
  duluth: ll(33.9565, -84.1445),
  atl: ll(33.6407, -84.4277),
  spire: ll(33.7709, -84.3863),
};
