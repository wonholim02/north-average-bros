import type { Marker, RoadLine, WaterRect } from '../world/types';

export type Prompt = { kind: 'none' } | { kind: 'drive' } | { kind: 'exit' } | { kind: 'board'; text: string };

export class HUD {
  private readonly map: HTMLCanvasElement;
  private readonly mapCtx: CanvasRenderingContext2D;
  private readonly compass: HTMLCanvasElement;
  private readonly compassCtx: CanvasRenderingContext2D;
  private readonly prompt: HTMLElement;
  private readonly speed: HTMLElement;
  private readonly speedNum: HTMLElement;
  private readonly banner: HTMLElement;
  private readonly bannerName: HTMLElement;
  private readonly label: HTMLElement;
  private readonly enterBtn: HTMLElement | null;
  private lastDistrict = '';
  private bannerTimer = 0;

  constructor() {
    this.map = document.getElementById('minimap') as HTMLCanvasElement;
    this.compass = document.getElementById('compass') as HTMLCanvasElement;
    const mapCtx = this.map.getContext('2d');
    const compassCtx = this.compass.getContext('2d');
    if (!mapCtx || !compassCtx) throw new Error('HUD canvas is unavailable');
    this.mapCtx = mapCtx;
    this.compassCtx = compassCtx;
    this.prompt = must('prompt');
    this.speed = must('speed');
    this.speedNum = must('speed-num');
    this.banner = must('banner');
    this.bannerName = must('banner-name');
    this.label = must('minimap-label');
    this.enterBtn = document.getElementById('btn-enter');
  }

  update(state: {
    x: number;
    z: number;
    yaw: number;
    camYaw: number;
    driving: boolean;
    speed: number;
    prompt: Prompt;
    district: string;
    roads: RoadLine[];
    markers: Marker[];
    water: WaterRect[];
    cars: { x: number; z: number }[];
  }): void {
    this.label.textContent = state.district;
    if (state.district !== this.lastDistrict) {
      this.lastDistrict = state.district;
      this.bannerName.textContent = state.district;
      this.banner.classList.add('show');
      window.clearTimeout(this.bannerTimer);
      this.bannerTimer = window.setTimeout(() => this.banner.classList.remove('show'), 2800);
    }
    if (state.prompt.kind === 'none') {
      this.prompt.hidden = true;
    } else {
      this.prompt.hidden = false;
      this.prompt.textContent =
        state.prompt.kind === 'drive'
          ? 'Press E  /  Tap ENTER to drive'
          : state.prompt.kind === 'exit'
            ? 'Press E  /  Tap EXIT to get out'
            : state.prompt.text;
    }
    if (this.enterBtn) {
      this.enterBtn.textContent = state.prompt.kind === 'board' ? 'BOARD' : state.prompt.kind === 'exit' ? 'EXIT' : 'ENTER';
    }
    this.speed.hidden = !state.driving;
    this.speedNum.textContent = String(Math.round(Math.abs(state.speed) * 3.6)).padStart(2, '0');
    this.drawCompass(state.camYaw);
    this.drawMap(state);
  }

  private drawCompass(camYaw: number): void {
    const ctx = this.compassCtx;
    const w = this.compass.width;
    const h = this.compass.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0, 21, 46, 0.55)';
    ctx.fillRect(0, 18, w, 28);
    const heading = -camYaw;
    const labels = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    ctx.font = '700 16px Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      let delta = ang - heading;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      const x = w / 2 + delta * 78;
      if (x < 8 || x > w - 8) continue;
      ctx.fillStyle = labels[i] === 'N' ? '#f0d78c' : '#f4f0e6';
      ctx.fillText(labels[i], x, 32);
    }
    ctx.fillStyle = '#f0d78c';
    ctx.beginPath();
    ctx.moveTo(w / 2, 8);
    ctx.lineTo(w / 2 - 6, 18);
    ctx.lineTo(w / 2 + 6, 18);
    ctx.fill();
  }

  private drawMap(state: {
    x: number;
    z: number;
    yaw: number;
    driving: boolean;
    roads: RoadLine[];
    markers: Marker[];
    water: WaterRect[];
    cars: { x: number; z: number }[];
  }): void {
    const ctx = this.mapCtx;
    const s = this.map.width;
    const c = s / 2;
    const range = state.driving ? 620 : 190;
    ctx.clearRect(0, 0, s, s);
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, c - 4, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#102033';
    ctx.fillRect(0, 0, s, s);
    const project = (x: number, z: number) => ({
      x: c + ((x - state.x) / range) * (c - 10),
      y: c + ((z - state.z) / range) * (c - 10),
    });
    for (const w of state.water) {
      const p = project(w.x - w.w / 2, w.z - w.d / 2);
      const q = project(w.x + w.w / 2, w.z + w.d / 2);
      ctx.fillStyle = 'rgba(58, 140, 180, 0.45)';
      ctx.fillRect(p.x, p.y, q.x - p.x, q.y - p.y);
    }
    for (const road of state.roads) {
      ctx.beginPath();
      road.pts.forEach((p, i) => {
        const sxy = project(p.x, p.z);
        if (i === 0) ctx.moveTo(sxy.x, sxy.y);
        else ctx.lineTo(sxy.x, sxy.y);
      });
      ctx.strokeStyle = road.kind === 'highway' ? '#d7b15a' : '#8d97a3';
      ctx.lineWidth = road.kind === 'highway' ? 4 : 2;
      ctx.stroke();
    }
    ctx.font = '600 11px sans-serif';
    ctx.textAlign = 'center';
    for (const m of state.markers) {
      const p = project(m.x, m.z);
      if (Math.hypot(p.x - c, p.y - c) > c - 8) continue;
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f4f0e6';
      ctx.fillText(m.label, p.x, p.y - 7);
    }
    for (const car of state.cars) {
      const p = project(car.x, car.z);
      ctx.fillStyle = '#7ec8ff';
      ctx.fillRect(p.x - 3, p.y - 2, 6, 4);
    }
    ctx.save();
    ctx.translate(c, c);
    const noseX = -Math.sin(state.yaw);
    const noseZ = -Math.cos(state.yaw);
    ctx.rotate(Math.atan2(noseX, -noseZ));
    ctx.fillStyle = '#f0d78c';
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();
    ctx.strokeStyle = 'rgba(240, 215, 140, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(c, c, c - 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f0d78c';
    ctx.font = '700 14px Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', c, 18);
  }
}

function must(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el;
}
