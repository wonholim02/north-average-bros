import type { Plot, RoadLine } from './types';

export type RoadAudit = {
  roads: number;
  dangling: number;
  gaps: number;
  overlaps: number;
  buildingHits: number;
  notes: string[];
};

type P = { x: number; z: number };

function distPointSeg(px: number, pz: number, a: P, b: P): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / len2));
  return Math.hypot(px - (a.x + dx * t), pz - (a.z + dz * t));
}

function nearestForeign(x: number, z: number, self: number, roads: RoadLine[]): number {
  let best = Infinity;
  roads.forEach((road, i) => {
    if (i === self) return;
    for (let s = 0; s < road.pts.length - 1; s++) {
      best = Math.min(best, distPointSeg(x, z, road.pts[s], road.pts[s + 1]));
    }
  });
  return best;
}

function overlapLength(a0: P, a1: P, b0: P, b1: P): number {
  const ax = a1.x - a0.x;
  const az = a1.z - a0.z;
  const alen = Math.hypot(ax, az) || 1;
  const ux = ax / alen;
  const uz = az / alen;
  const bx = b1.x - b0.x;
  const bz = b1.z - b0.z;
  const blen = Math.hypot(bx, bz) || 1;
  const parallel = Math.abs(ux * (bx / blen) + uz * (bz / blen));
  if (parallel < 0.92) return 0;
  const off = Math.abs((b0.x - a0.x) * -uz + (b0.z - a0.z) * ux);
  if (off > 3.2) return 0;
  const proj = (p: P) => (p.x - a0.x) * ux + (p.z - a0.z) * uz;
  const lo = Math.max(0, Math.min(proj(b0), proj(b1)));
  const hi = Math.min(alen, Math.max(proj(b0), proj(b1)));
  return Math.max(0, hi - lo);
}

function inside(plot: Plot, x: number, z: number): boolean {
  const hx = Math.max(0, plot.w / 2 - 2);
  const hz = Math.max(0, plot.d / 2 - 2);
  const dx = x - plot.x;
  const dz = z - plot.z;
  const c = Math.cos(-(plot.yaw ?? 0));
  const s = Math.sin(-(plot.yaw ?? 0));
  const lx = c * dx - s * dz;
  const lz = s * dx + c * dz;
  return Math.abs(lx) < hx && Math.abs(lz) < hz;
}

/** Walk the play-space road graph. Distances are metres after the campus scale. */
export function auditWorld(roads: RoadLine[], plots: Plot[]): RoadAudit {
  const notes: string[] = [];
  let dangling = 0;
  let gaps = 0;
  let overlaps = 0;
  const drivable = roads.filter((road) => road.kind !== 'path' && road.pts.length >= 2);
  drivable.forEach((road, i) => {
    for (const end of [road.pts[0], road.pts[road.pts.length - 1]]) {
      const d = nearestForeign(end.x, end.z, roads.indexOf(road), roads);
      if (d > 8) {
        dangling++;
        if (notes.length < 8) notes.push(`dangling ${d.toFixed(1)}m at ${end.x.toFixed(0)},${end.z.toFixed(0)}`);
      } else if (d > 0.5) {
        gaps++;
        if (notes.length < 12) notes.push(`gap ${d.toFixed(1)}m at ${end.x.toFixed(0)},${end.z.toFixed(0)}`);
      }
    }
  });
  for (let i = 0; i < drivable.length; i++) {
    for (let j = i + 1; j < drivable.length; j++) {
      const a = drivable[i].pts;
      const b = drivable[j].pts;
      for (let s = 0; s < a.length - 1; s++) {
        for (let t = 0; t < b.length - 1; t++) {
          const len = overlapLength(a[s], a[s + 1], b[t], b[t + 1]);
          if (len > 14) {
            overlaps++;
            if (notes.length < 16) notes.push(`overlap ${len.toFixed(0)}m`);
          }
        }
      }
    }
  }
  const buildings = plots.filter((plot) => plot.kind === 'building' && plot.w < 80 && plot.d < 80 && plot.w > 6 && plot.d > 6);
  const hit = new Set<number>();
  drivable.forEach((road) => {
    if (road.kind === 'path') return;
    for (let s = 0; s < road.pts.length - 1; s++) {
      const a = road.pts[s];
      const b = road.pts[s + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 8));
      for (let k = 1; k < steps; k++) {
        const t = k / steps;
        const x = a.x + (b.x - a.x) * t;
        const z = a.z + (b.z - a.z) * t;
        buildings.forEach((plot, index) => {
          if (!hit.has(index) && inside(plot, x, z)) {
            hit.add(index);
            if (notes.length < 24) notes.push(`road through ${plot.label ?? 'building'} at ${plot.x.toFixed(0)},${plot.z.toFixed(0)} ${plot.w.toFixed(0)}x${plot.d.toFixed(0)}`);
          }
        });
      }
    }
  });
  return {
    roads: drivable.length,
    dangling,
    gaps,
    overlaps,
    buildingHits: hit.size,
    notes,
  };
}
