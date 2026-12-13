import { BoxGeometry, BufferAttribute, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Shape, ShapeGeometry, type Material } from 'three';
import type { MaterialLib } from '../core/Materials';
import { textTexture } from '../core/Materials';
import { trackCull } from './geom';

export function addGround(
  parent: Group,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  mat: Material,
): void {
  const w = Math.abs(x1 - x0);
  const d = Math.abs(z1 - z0);
  if (w < 2 || d < 2) return;
  const g = new PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / 4), uv.getY(i) * (d / 4));
  (uv as BufferAttribute).needsUpdate = true;
  const mesh = new Mesh(g, mat);
  mesh.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  mesh.receiveShadow = true;
  parent.add(mesh);
}

/** Grass pad in world XZ. The ring is not closed; the first point is not repeated. */
export function addCampusPad(parent: Group, pts: { x: number; z: number }[], source: Material): void {
  if (pts.length < 3) return;
  const shape = new Shape();
  shape.moveTo(pts[0].x, -pts[0].z);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i].x, -pts[i].z);
  const geo = new ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 8, pos.getZ(i) / 8);
  uv.needsUpdate = true;
  const mat = (source as MeshStandardMaterial).clone();
  mat.side = DoubleSide;
  const mesh = new Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  parent.add(mesh);
}

export function placeSign(
  parent: Group,
  text: string,
  x: number,
  y: number,
  z: number,
  ry: number,
  w: number,
  h: number,
  fg: string,
  bg: string,
  emissive = false,
): void {
  const map = textTexture(text, fg, bg, 512, 160);
  const mat = new MeshStandardMaterial({
    map,
    color: 0xffffff,
    roughness: 0.45,
    metalness: 0.05,
    emissive: emissive ? 0xffffff : 0x000000,
    emissiveMap: emissive ? map : null,
    emissiveIntensity: emissive ? 0.9 : 0,
  });
  const board = new Mesh(new PlaneGeometry(w, h), mat);
  board.position.set(x, y, z);
  board.rotation.y = ry;
  parent.add(board);
  trackCull(parent, board, x, z);
  const poleH = Math.max(0.4, y - h / 2);
  const pole = new Mesh(new BoxGeometry(0.14, poleH, 0.14), new MeshStandardMaterial({ color: 0x24282e, roughness: 0.7 }));
  pole.position.set(x, poleH / 2, z);
  parent.add(pole);
  trackCull(parent, pole, x, z);
}

export function placeJet(parent: Group, mats: MaterialLib, x: number, z: number, yaw: number): void {
  const g = new Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const add = (w: number, h: number, d: number, mat: Material, px: number, py: number, pz: number) => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), mat);
    mesh.position.set(px, py, pz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  };
  add(3.6, 3.3, 34, mats.trim, 0, 3.2, 0);
  add(2.2, 2, 6, mats.trim, 0, 3.05, -19);
  add(28, 0.32, 5.2, mats.steel, 0, 3, -2);
  add(11, 0.28, 3.4, mats.steel, 0, 3.3, 14);
  add(0.32, 4.4, 4.2, mats.trim, 0, 5.5, 14.5);
  add(1.5, 1.5, 5.5, mats.metal, -6.2, 2.2, -3);
  add(1.5, 1.5, 5.5, mats.metal, 6.2, 2.2, -3);
  add(0.18, 1.7, 1.05, mats.gold, -1.9, 3.15, -4);
  parent.add(g);
  trackCull(parent, g, x, z);
}
