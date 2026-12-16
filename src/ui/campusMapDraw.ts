import { FEATURE_ATLANTA_REGION, FEATURE_EXPANDED_WORLD } from '../world/flags';
import type { Marker, Plot, RoadLine } from '../world/types';

const SUBTLE = new Set([
  'North Ave Apts',
  'East Campus Dorms',
  'Greek Row',
  'Marcus Nanotech',
  'Architecture',
  'Mason',
  'Wardlaw',
  "O'Keefe",
  'Whitehead',
  'Alumni House',
  'Burge Deck',
  'Habersham',
  'Rich Computer Ctr',
  'Fourth St Apts',
  'Armstrong',
]);

const DISTRICTS = new Set([
  'Georgia Tech',
  'Midtown',
  'Downtown',
  'West Midtown',
  'Buckhead',
  'Duluth',
  'Hartsfield-Jackson ATL',
  'Chattahoochee River',
  'Lake Lanier',
  'Stone Mountain',
  'Peachtree Creek',
  'Yellow River',
]);

const OFF_CAMPUS = new Set([
  'H Mart Duluth',
  'Peachtree Spire',
  'Peachtree Plaza',
  'Benz Stadium',
  'Centennial Park',
  'Buckhead',
  'Emory',
  'ATL',
  'Paloma',
  'Tech Square',
  'Duluth',
  'SkyView',
]);

export type MapCar = { x: number; z: number; yaw?: number };

export type MapView = { cx: number; cz: number; range: number };

export function drawCampusScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  view: MapView,
  state: {
    x: number;
    z: number;
    yaw: number;
    roads: RoadLine[];
    plots: Plot[];
    markers: Marker[];
    cars: MapCar[];
    waypoint?: { x: number; z: number } | null;
  },
  opt: { circular?: boolean; labels: boolean; north?: boolean },
): void {
  const cX = width / 2;
  const cY = height / 2;
  const half = (opt.circular ? Math.min(width, height) / 2 - 8 : Math.min(width, height) / 2 - 28);
  const scale = half / Math.max(40, view.range);
  const project = (x: number, z: number) => ({
    x: cX + (x - view.cx) * scale,
    y: cY + (z - view.cz) * scale,
  });

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  if (opt.circular) {
    ctx.beginPath();
    ctx.arc(cX, cY, Math.min(width, height) / 2 - 4, 0, Math.PI * 2);
    ctx.clip();
  }
  ctx.fillStyle = '#143024';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#1c3a2c';
  for (let gx = -1400; gx <= 800; gx += 80) {
    for (let gz = -1100; gz <= 400; gz += 80) {
      if ((Math.floor(gx / 80) + Math.floor(gz / 80)) % 2 === 0) continue;
      const p = project(gx, gz);
      ctx.fillRect(p.x, p.y, 80 * scale, 80 * scale);
    }
  }

  for (const plot of state.plots) {
    if (plot.kind !== 'water') continue;
    paintWater(ctx, project, scale, plot);
  }
  for (const plot of state.plots) {
    if (plot.kind !== 'field') continue;
    paintPlot(ctx, project, scale, plot, 'rgba(74, 140, 78, 0.9)', 'rgba(214, 232, 196, 0.9)');
  }
  for (const road of state.roads) {
    traceRoad(ctx, road, project, scale);
  }
  for (const plot of state.plots) {
    if (plot.kind === 'field' || plot.kind === 'water') continue;
    paintPlot(ctx, project, scale, plot, plot.round ? '#c5bfb4' : '#d9d3c8', '#5c5348');
  }

  if (opt.labels) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const drawn: { x: number; y: number; w: number }[] = [];
    const overlaps = (x: number, y: number, w: number, size: number) =>
      drawn.some((d) => Math.abs(d.x - x) < (d.w + w) / 2 + 8 && Math.abs(d.y - y) < size + 5);
    const labelOf = (x: number, z: number, text: string, size: number, force: boolean) => {
      const p = project(x, z);
      if (p.x < 8 || p.y < 16 || p.x > width - 8 || p.y > height - 8) return;
      ctx.font = `700 ${size}px "Segoe UI", sans-serif`;
      const w = ctx.measureText(text).width;
      const spots: [number, number][] = [[0, 0]];
      if (force) {
        for (let ring = 1; ring <= 7; ring++) {
          spots.push([0, -ring * 14], [0, ring * 14], [ring * 28, -6], [-ring * 28, -6]);
        }
      }
      let sx = p.x;
      let sy = p.y;
      let placed = false;
      for (const [dx, dy] of spots) {
        if (overlaps(p.x + dx, p.y + dy, w, size)) continue;
        sx = p.x + dx;
        sy = p.y + dy;
        placed = true;
        break;
      }
      if (!placed) return;
      drawn.push({ x: sx, y: sy, w });
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(8, 24, 18, 0.92)';
      ctx.strokeText(text, sx, sy - 4);
      ctx.fillStyle = force ? '#f0d78c' : '#f7f3ea';
      ctx.fillText(text, sx, sy - 4);
    };
    const markers = state.markers.filter((marker) => FEATURE_ATLANTA_REGION || FEATURE_EXPANDED_WORLD || !OFF_CAMPUS.has(marker.label));
    const zoomedIn = view.range < 860;
    for (const marker of markers) {
      if (!DISTRICTS.has(marker.label)) continue;
      labelOf(marker.x, marker.z, marker.label, opt.circular ? 11 : zoomedIn ? 13 : 16, true);
    }
    if (!zoomedIn) {
      /* District names only while the regional map is zoomed out. */
    } else for (const marker of markers) {
      if (DISTRICTS.has(marker.label) || !marker.priority) continue;
      labelOf(marker.x, marker.z, marker.label, opt.circular ? 10 : 12, true);
    }
    if (zoomedIn) for (const marker of markers) {
      if (!SUBTLE.has(marker.label)) continue;
      const p = project(marker.x, marker.z);
      ctx.font = `600 ${opt.circular ? 8 : 10}px "Segoe UI", sans-serif`;
      const w = ctx.measureText(marker.label).width;
      const spots: [number, number][] = [[0, 0], [0, -16], [0, 16], [22, -8], [-22, -8]];
      let placed = false;
      let sx = p.x;
      let sy = p.y;
      for (const [dx, dy] of spots) {
        if (overlaps(p.x + dx, p.y + dy, w, 10)) continue;
        sx = p.x + dx;
        sy = p.y + dy;
        placed = true;
        break;
      }
      if (!placed || sx < 8 || sy < 16 || sx > width - 8 || sy > height - 8) continue;
      drawn.push({ x: sx, y: sy, w });
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(8, 24, 18, 0.88)';
      ctx.strokeText(marker.label, sx, sy - 4);
      ctx.fillStyle = '#e4d3a8';
      ctx.fillText(marker.label, sx, sy - 4);
    }
    if (zoomedIn) {
      for (const plot of state.plots) {
        if (plot.label) labelOf(plot.x, plot.z, plot.label, opt.circular ? 9 : 11, false);
      }
      for (const marker of markers) {
        if (marker.priority || SUBTLE.has(marker.label) || DISTRICTS.has(marker.label)) continue;
        labelOf(marker.x, marker.z, marker.label, opt.circular ? 9 : 11, false);
      }
    }
  }

  for (const car of state.cars) {
    const p = project(car.x, car.z);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(car.yaw ?? 0);
    ctx.fillStyle = '#d7ecff';
    ctx.fillRect(-5, -3, 10, 6);
    ctx.fillStyle = '#7eb6e8';
    ctx.fillRect(-2, -3, 4, 3);
    ctx.restore();
  }

  let waypointOutside = false;
  let waypointAngle = 0;
  if (state.waypoint) {
    const wp = project(state.waypoint.x, state.waypoint.z);
    const dx = wp.x - cX;
    const dy = wp.y - cY;
    const rim = (opt.circular ? Math.min(width, height) / 2 - 16 : Math.min(width, height) / 2 - 36);
    const dist = Math.hypot(dx, dy);
    waypointOutside = dist > rim;
    waypointAngle = Math.atan2(dx, dy);
    if (!waypointOutside) {
      ctx.fillStyle = '#f0d24a';
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, opt.circular ? 4 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#003057';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  const player = project(state.x, state.z);
  ctx.save();
  ctx.translate(player.x, player.y);
  const noseX = -Math.sin(state.yaw);
  const noseZ = -Math.cos(state.yaw);
  ctx.rotate(Math.atan2(noseX, -noseZ));
  ctx.fillStyle = '#f0d78c';
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(7, 8);
  ctx.lineTo(0, 3);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();

  if (state.waypoint && waypointOutside) {
    const rim = Math.min(width, height) / 2 - (opt.circular ? 16 : 36);
    const ax = cX + Math.sin(waypointAngle) * rim;
    const ay = cY + Math.cos(waypointAngle) * rim;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(-waypointAngle);
    ctx.fillStyle = '#f0d24a';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (opt.circular && opt.north) {
    ctx.strokeStyle = 'rgba(240, 215, 140, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cX, cY, Math.min(width, height) / 2 - 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f0d78c';
    ctx.font = '700 14px Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', cX, 18);
  }
}

function traceRoad(
  ctx: CanvasRenderingContext2D,
  road: RoadLine,
  project: (x: number, z: number) => { x: number; y: number },
  scale: number,
): void {
  if (road.pts.length < 2) return;
  ctx.beginPath();
  road.pts.forEach((p, i) => {
    const s = project(p.x, p.z);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  if (road.kind === 'path') {
    ctx.strokeStyle = '#d8d5ce';
    ctx.lineWidth = Math.max(1.6, 3.1 * scale);
  } else if (road.kind === 'avenue') {
    ctx.strokeStyle = '#c5c8ce';
    ctx.lineWidth = Math.max(3.2, 13 * scale);
  } else if (road.kind === 'highway') {
    ctx.strokeStyle = '#e6c15a';
    ctx.lineWidth = Math.max(2.4, 9 * scale);
  } else {
    ctx.strokeStyle = '#aeb4bc';
    ctx.lineWidth = Math.max(2.2, 8 * scale);
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  if (road.kind === 'avenue' || road.kind === 'street') {
    ctx.strokeStyle = '#e8b838';
    ctx.lineWidth = Math.max(1, 1.15 * scale);
    ctx.stroke();
  }
}

function paintWater(
  ctx: CanvasRenderingContext2D,
  project: (x: number, z: number) => { x: number; y: number },
  scale: number,
  plot: Plot,
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#1d6d78';
  ctx.strokeStyle = '#2f8f98';
  if (plot.round) {
    const p = project(plot.x, plot.z);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, (plot.w / 2) * scale, (plot.d / 2) * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const ring = plot.poly;
  if (!ring || ring.length < 2) {
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ring.forEach((v, i) => {
    const q = project(v.x, v.z);
    if (i === 0) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
  });
  ctx.lineWidth = Math.max(2.5, plot.w * scale);
  ctx.stroke();
  ctx.restore();
}

function paintPlot(
  ctx: CanvasRenderingContext2D,
  project: (x: number, z: number) => { x: number; y: number },
  scale: number,
  plot: Plot,
  fill: string,
  stroke: string,
): void {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  if (plot.kind === 'lot') {
    ctx.fillStyle = '#4a525a';
    ctx.strokeStyle = '#d5d8de';
  }
  if (plot.poly && plot.poly.length >= 3) {
    ctx.beginPath();
    plot.poly.forEach((v, i) => {
      const q = project(v.x, v.z);
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }
  const p = project(plot.x, plot.z);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-(plot.yaw ?? 0));
  if (plot.round) {
    ctx.beginPath();
    ctx.ellipse(0, 0, (plot.w / 2) * scale, (plot.d / 2) * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillRect((-plot.w / 2) * scale, (-plot.d / 2) * scale, plot.w * scale, plot.d * scale);
    ctx.strokeRect((-plot.w / 2) * scale, (-plot.d / 2) * scale, plot.w * scale, plot.d * scale);
  }
  ctx.restore();
}

export function frameCampus(roads: RoadLine[], plots: Plot[]): MapView {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const take = (x: number, z: number) => {
    if (Math.abs(x) > 4200 || Math.abs(z) > 4200) return;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  };
  for (const road of roads) {
    if (road.kind === 'highway') continue;
    for (const p of road.pts) take(p.x, p.z);
  }
  for (const plot of plots) {
    take(plot.x, plot.z);
    if (plot.poly) for (const p of plot.poly) take(p.x, p.z);
  }
  if (!Number.isFinite(minX)) return { cx: 0, cz: 0, range: 900 };
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const range = Math.max(maxX - minX, maxZ - minZ) * 0.58;
  return { cx, cz, range };
}
