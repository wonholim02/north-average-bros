import type { Object3D } from 'three';
import { CAMPUS_SCALE, FEATURE_EXPANDED_WORLD } from './flags';
import { compressZone } from './geom';
import { dressCompactCampus } from './campusDress';
import type { InteriorRoom } from './interiors';
import type { ZoneBuild } from './types';

export function worldScale(): number {
  return FEATURE_EXPANDED_WORLD ? 1 : CAMPUS_SCALE;
}

/** Shrink the built campus on XZ, then dress it with life-size lots and street furniture. */
export function compactCampusZone(zone: ZoneBuild): void {
  if (FEATURE_EXPANDED_WORLD) return;
  compressZone(zone.root, zone.colliders, CAMPUS_SCALE);
  const s = CAMPUS_SCALE;
  const pt = (p: { x: number; z: number }) => {
    p.x *= s;
    p.z *= s;
  };
  for (const road of zone.roads) for (const p of road.pts) pt(p);
  for (const plot of zone.plots) {
    pt(plot);
    plot.w *= s;
    plot.d *= s;
    if (plot.poly) for (const p of plot.poly) pt(p);
  }
  for (const marker of zone.markers) pt(marker);
  for (const water of zone.water) {
    pt(water);
    water.w *= s;
    water.d *= s;
  }
  pt(zone.start);
  for (const car of zone.teslas) pt(car);
  for (const pickup of zone.pickups) pt(pickup);
  for (const spot of zone.spots) pt(spot);
  for (const gate of zone.gates) pt(gate);
  dressCompactCampus(zone.core, zone.colliders, zone.roads, zone.plots);
}

/** Slide a furnished room onto the compacted campus without rebuilding it. */
export function scaleCampusInterior(room: InteriorRoom): void {
  if (FEATURE_EXPANDED_WORLD || room.zone !== 'atlanta') return;
  const s = CAMPUS_SCALE;
  room.door.x *= s;
  room.door.z *= s;
  room.inside.x *= s;
  room.inside.z *= s;
  room.outside.x *= s;
  room.outside.z *= s;
  if (room.pickup) {
    room.pickup.x *= s;
    room.pickup.z *= s;
  }
  for (const col of room.colliders) {
    col.x *= s;
    col.z *= s;
  }
  const visit = (obj: Object3D) => {
    obj.position.x *= s;
    obj.position.z *= s;
    for (const child of obj.children) visit(child);
  };
  visit(room.root);
}
