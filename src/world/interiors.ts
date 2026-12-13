import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PointLight } from 'three';
import { A } from '../core/Coordinates';
import { BAY_SCALE, SFO } from './airports';
import { BERKELEY, FERRY, FREMONT, STANFORD } from './california';
import type { ColliderBox } from './geom';
import type { ZoneId } from './types';

export type InteriorRoom = {
  id: string;
  zone: ZoneId;
  name: string;
  door: { x: number; z: number };
  inside: { x: number; z: number; yaw: number };
  outside: { x: number; z: number; yaw: number };
  root: Group;
  colliders: ColliderBox[];
  pickup?: { weapon: string; x: number; z: number };
};

const wall = new MeshStandardMaterial({ color: 0xe7e1d6, roughness: 0.85 });
const floor = new MeshStandardMaterial({ color: 0xc8bfb2, roughness: 0.75 });
const wood = new MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.7 });
const glass = new MeshStandardMaterial({ color: 0x9ec9d6, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.45 });
const lamp = new MeshStandardMaterial({ color: 0xfff1c9, emissive: 0xffe7b0, emissiveIntensity: 0.8 });
const shelf = new MeshStandardMaterial({ color: 0x5c4636, roughness: 0.8 });
const pink = new MeshStandardMaterial({ color: 0xffc0d8, roughness: 0.5, emissive: 0xff8fb8, emissiveIntensity: 0.25 });
const red = new MeshStandardMaterial({ color: 0xe10600, roughness: 0.45 });

export function buildInteriors(): InteriorRoom[] {
  return [
    hall('clough', 'atlanta', 'Clough Atrium', A.clough.x, A.clough.z + 52, (g) => {
      box(g, glass, 10, 6, 0.2, 0, 4, -5);
      box(g, wood, 3, 0.8, 1.2, -3, 0.5, 1);
      box(g, wood, 3, 0.8, 1.2, 3, 0.5, 1);
    }),
    hall('lewis', 'atlanta', 'Student Center', (A.clough.x + A.library.x) / 2 + 26, (A.clough.z + A.library.z) / 2 + 46, (g) => {
      box(g, wood, 6, 0.8, 1.4, 0, 0.5, 0);
      box(g, glass, 8, 3, 0.15, 0, 2.2, -5);
    }),
    hall('library', 'atlanta', 'Price Gilbert', A.library.x, A.library.z + 36, (g) => {
      for (const x of [-4, 0, 4]) box(g, shelf, 1.2, 3.2, 4, x, 1.6, -2);
      box(g, wood, 3, 0.8, 1.4, 0, 0.5, 3);
    }),
    hall('chem', 'atlanta', 'Chemistry Lab', A.library.x + 78, A.library.z + 8, (g) => {
      box(g, wood, 8, 0.9, 1.6, 0, 0.55, 0);
      box(g, glass, 1.2, 0.8, 0.8, -2, 1.3, 0);
      box(g, glass, 0.6, 1.1, 0.6, 1.5, 1.5, 0);
    }, { weapon: 'flask', x: A.library.x + 78, z: A.library.z + 8 }),
    hall('paloma', 'atlanta', 'Paloma Lobby', A.paloma1.x, A.paloma1.z + 28, (g) => {
      box(g, wood, 2.2, 1, 0.8, -3, 0.6, 1);
      box(g, wood, 2.2, 1, 0.8, 3, 0.6, 1);
    }),
    hall('hmart', 'atlanta', 'H Mart', A.duluth.x - 22, A.duluth.z + 34, (g) => {
      for (const x of [-4, -1.2, 1.6, 4.2]) box(g, shelf, 1.1, 2.4, 6, x, 1.2, -1);
      box(g, red, 6, 0.2, 0.2, 0, 2.6, -5.2);
    }),
    hall('life4cut', 'atlanta', '인생네컷', A.duluth.x + 22, A.duluth.z + 16, (g) => {
      box(g, pink, 3.2, 2.4, 2.2, 0, 1.3, -1);
      box(g, lamp, 1.4, 1.6, 0.1, 0, 1.5, 0.1);
    }),
    hall('atl', 'atlanta', 'ATL Terminal', A.atl.x, A.atl.z + 32, (g) => {
      for (const x of [-5, 0, 5]) box(g, wood, 2.4, 0.5, 1.2, x, 0.4, 1);
      box(g, glass, 12, 3, 0.15, 0, 2.4, -5);
    }),
    hall('pavona', 'sanjose', 'Pavona Lobby', 600 * BAY_SCALE, 930 * BAY_SCALE, (g) => {
      box(g, wood, 4, 0.8, 1.2, 0, 0.5, 0);
    }),
    hall('sjc', 'sanjose', 'SJC Terminal', 10 * BAY_SCALE, 108 * BAY_SCALE, (g) => {
      box(g, glass, 12, 3, 0.15, 0, 2.2, -5);
      box(g, wood, 8, 0.5, 1.2, 0, 0.4, 2);
    }),
    hall('sfo', 'sanjose', 'SFO Terminal', SFO.x, SFO.z + 48 * BAY_SCALE, (g) => {
      box(g, glass, 12, 3.2, 0.15, 0, 2.4, -5);
      box(g, wood, 6, 0.5, 1.2, 0, 0.4, 2);
    }),
    hall('fremont', 'sanjose', 'Tesla Showroom', FREMONT.x, FREMONT.z + 55 * BAY_SCALE, (g) => {
      box(g, red, 8, 1.6, 0.2, 0, 2.2, -5);
      box(g, floor, 4, 0.4, 2, -3, 0.3, 1);
      box(g, floor, 4, 0.4, 2, 3, 0.3, 1);
    }),
    hall('ferry', 'sanjose', 'Ferry Market', FERRY.x, FERRY.z + 62 * BAY_SCALE, (g) => {
      for (const x of [-4, 0, 4]) box(g, wood, 2.2, 1.1, 1.4, x, 0.6, 0);
    }),
    hall('stanford-quad', 'sanjose', 'Stanford Quad', STANFORD.x, STANFORD.z + 70 * BAY_SCALE, (g) => {
      box(g, wood, 5, 0.7, 1.2, 0, 0.45, 1);
    }),
    hall('berkeley', 'sanjose', 'Campanile Court', BERKELEY.x, BERKELEY.z + 55 * BAY_SCALE, (g) => {
      box(g, wood, 4, 0.7, 1, 0, 0.45, 0);
    }),
  ];
}

function hall(
  id: string,
  zone: ZoneId,
  name: string,
  x: number,
  z: number,
  furnish: (g: Group) => void,
  pickup?: { weapon: string; x: number; z: number },
): InteriorRoom {
  const w = 14;
  const d = 12;
  const h = 5;
  const g = new Group();
  const cols: ColliderBox[] = [];
  const add = (mat: MeshStandardMaterial, ww: number, hh: number, dd: number, px: number, py: number, pz: number, solid = false) => {
    const mesh = new Mesh(new BoxGeometry(ww, hh, dd), mat);
    mesh.position.set(x + px, py, z + pz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    if (solid) cols.push({ x: x + px, y: py, z: z + pz, hx: ww / 2, hy: hh / 2, hz: dd / 2, rx: 0, ry: 0, rz: 0 });
  };
  add(floor, w, 0.12, d, 0, 0.06, 0);
  add(wall, w, h, 0.25, 0, h / 2, -d / 2, true);
  add(wall, 0.25, h, d, -w / 2, h / 2, 0, true);
  add(wall, 0.25, h, d, w / 2, h / 2, 0, true);
  add(wall, 4, h, 0.25, -5, h / 2, d / 2, true);
  add(wall, 4, h, 0.25, 5, h / 2, d / 2, true);
  add(floor, w, 0.15, d, 0, h, 0);
  add(lamp, 2.2, 0.12, 0.8, 0, h - 0.2, 0);
  const light = new PointLight(0xfff1d2, 8, 16);
  light.position.set(x, 3.6, z);
  g.add(light);
  furnish(g);
  g.visible = false;
  return {
    id,
    zone,
    name,
    door: { x, z: z + d / 2 + 1.5 },
    inside: { x, z, yaw: Math.PI },
    outside: { x, z: z + d / 2 + 5, yaw: 0 },
    root: g,
    colliders: cols,
    pickup,
  };
}

function box(g: Group, mat: MeshStandardMaterial, w: number, h: number, d: number, x: number, y: number, z: number): void {
  const origin = g.children[0]?.position;
  const ox = origin ? origin.x : 0;
  const oz = origin ? origin.z : 0;
  const mesh = new Mesh(new BoxGeometry(w, h, d), mat);
  mesh.position.set(ox + x, y, oz + z);
  mesh.castShadow = true;
  g.add(mesh);
}
