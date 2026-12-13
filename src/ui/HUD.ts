import type { Marker, Plot, RoadLine } from '../world/types';
import { drawCampusScene, frameCampus, type MapCar, type MapView } from './campusMapDraw';

export type Prompt =
  | { kind: 'none' }
  | { kind: 'drive'; label: string }
  | { kind: 'exit'; label: string }
  | { kind: 'board'; text: string };

export type MapWaypoint = { x: number; z: number } | null;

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
  private readonly fullMap: HTMLElement;
  private readonly fullCanvas: HTMLCanvasElement;
  private readonly fullCtx: CanvasRenderingContext2D;
  private mapView: MapView = { cx: -360, cz: -420, range: 980 };
  private framed = false;
  private dragging = false;
  private dragX = 0;
  private dragY = 0;
  mapOpen = false;
  onWaypoint: ((point: MapWaypoint) => void) | null = null;
  private pointerMoved = false;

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
    this.fullMap = must('campus-map');
    this.fullCanvas = document.getElementById('campus-map-canvas') as HTMLCanvasElement;
    const fullCtx = this.fullCanvas.getContext('2d');
    if (!fullCtx) throw new Error('Campus map canvas is unavailable');
    this.fullCtx = fullCtx;
    this.bindMap();
  }

  toggleMap(): void {
    if (this.mapOpen) this.closeMap();
    else this.openMap();
  }

  openMap(): void {
    this.mapOpen = true;
    this.fullMap.hidden = false;
    if (document.pointerLockElement) document.exitPointerLock();
  }

  closeMap(): void {
    this.mapOpen = false;
    this.fullMap.hidden = true;
    this.dragging = false;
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
    plots: Plot[];
    markers: Marker[];
    cars: MapCar[];
    waypoint?: MapWaypoint;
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
          ? `[E] Drive ${state.prompt.label}`
          : state.prompt.kind === 'exit'
            ? `[E] Exit ${state.prompt.label}`
            : state.prompt.text;
    }
    if (this.enterBtn) {
      this.enterBtn.textContent = state.prompt.kind === 'board' ? 'BOARD' : state.prompt.kind === 'exit' ? 'EXIT' : 'ENTER';
    }
    this.speed.hidden = !state.driving;
    this.speedNum.textContent = String(Math.round(Math.abs(state.speed) * 3.6)).padStart(2, '0');
    this.drawCompass(state.camYaw);
    this.drawMap(state);
    if (this.mapOpen) this.drawFull(state);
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
    plots: Plot[];
    markers: Marker[];
    cars: MapCar[];
    waypoint?: MapWaypoint;
  }): void {
    const range = state.driving ? 620 : 220;
    drawCampusScene(
      this.mapCtx,
      this.map.width,
      this.map.height,
      { cx: state.x, cz: state.z, range },
      state,
      { circular: true, labels: false, north: true },
    );
  }

  private drawFull(state: {
    x: number;
    z: number;
    yaw: number;
    roads: RoadLine[];
    plots: Plot[];
    markers: Marker[];
    cars: MapCar[];
    waypoint?: MapWaypoint;
  }): void {
    if (!this.framed && state.roads.length) {
      this.mapView = frameCampus(state.roads, state.plots);
      this.framed = true;
    }
    const rect = this.fullCanvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.floor(rect.width * dpr));
    const h = Math.max(240, Math.floor(rect.height * dpr));
    if (this.fullCanvas.width !== w || this.fullCanvas.height !== h) {
      this.fullCanvas.width = w;
      this.fullCanvas.height = h;
    }
    drawCampusScene(this.fullCtx, w, h, this.mapView, state, { labels: true, north: false });
  }

  private bindMap(): void {
    const open = document.getElementById('minimap-open');
    open?.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.openMap();
    });
    document.getElementById('campus-map-close')?.addEventListener('click', () => this.closeMap());
    document.getElementById('campus-map-clear')?.addEventListener('click', () => this.onWaypoint?.(null));
    document.getElementById('controls-close')?.addEventListener('click', () => this.closeGuide());
    this.fullMap.addEventListener('pointerdown', (event) => {
      if (event.target === this.fullMap) this.closeMap();
    });
    this.fullCanvas.addEventListener('pointerdown', (event) => {
      if (event.button === 2) {
        event.preventDefault();
        this.onWaypoint?.(null);
        return;
      }
      this.dragging = true;
      this.pointerMoved = false;
      this.dragX = event.clientX;
      this.dragY = event.clientY;
      this.fullCanvas.setPointerCapture(event.pointerId);
    });
    this.fullCanvas.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      this.onWaypoint?.(null);
    });
    this.fullCanvas.addEventListener('pointermove', (event) => {
      if (!this.dragging) return;
      const rect = this.fullCanvas.getBoundingClientRect();
      const half = Math.min(rect.width, rect.height) / 2 - 28;
      const scale = half / Math.max(40, this.mapView.range);
      const dx = event.clientX - this.dragX;
      const dy = event.clientY - this.dragY;
      if (Math.hypot(dx, dy) > 5) this.pointerMoved = true;
      if (!this.pointerMoved) return;
      this.mapView.cx -= dx / scale;
      this.mapView.cz -= dy / scale;
      this.dragX = event.clientX;
      this.dragY = event.clientY;
    });
    const end = (event: PointerEvent) => {
      if (this.dragging && !this.pointerMoved && event.button === 0) {
        const world = this.eventToWorld(event);
        if (world) this.onWaypoint?.(world);
      }
      this.dragging = false;
    };
    this.fullCanvas.addEventListener('pointerup', end);
    this.fullCanvas.addEventListener('pointercancel', end);
    this.fullCanvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        const factor = event.deltaY > 0 ? 1.12 : 0.89;
        this.mapView.range = Math.max(160, Math.min(2200, this.mapView.range * factor));
      },
      { passive: false },
    );
    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyM' && !event.repeat) {
        const settings = document.getElementById('settings');
        const picker = document.getElementById('picker');
        if (settings && !settings.hidden) return;
        if (picker && !picker.hidden) return;
        event.preventDefault();
        this.toggleMap();
        return;
      }
      if (event.code === 'Escape' && this.mapOpen) {
        event.preventDefault();
        this.closeMap();
        return;
      }
      if (event.code === 'KeyH' && !event.repeat) {
        const settings = document.getElementById('settings');
        const picker = document.getElementById('picker');
        if (settings && !settings.hidden) return;
        if (picker && !picker.hidden) return;
        if (this.mapOpen) return;
        event.preventDefault();
        this.toggleGuide();
      }
      if (event.code === 'Escape') {
        const guide = document.getElementById('controls-guide');
        if (guide && !guide.hidden) {
          event.preventDefault();
          this.closeGuide();
        }
      }
    });
  }

  private toggleGuide(): void {
    const guide = document.getElementById('controls-guide');
    if (!guide) return;
    if (guide.hidden) {
      guide.hidden = false;
      if (document.pointerLockElement) document.exitPointerLock();
    } else this.closeGuide();
  }

  private closeGuide(): void {
    const guide = document.getElementById('controls-guide');
    if (guide) guide.hidden = true;
  }

  private eventToWorld(event: PointerEvent): { x: number; z: number } | null {
    const rect = this.fullCanvas.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return null;
    const px = (event.clientX - rect.left) * (this.fullCanvas.width / rect.width);
    const py = (event.clientY - rect.top) * (this.fullCanvas.height / rect.height);
    const half = Math.min(this.fullCanvas.width, this.fullCanvas.height) / 2 - 28;
    const scale = half / Math.max(40, this.mapView.range);
    return {
      x: this.mapView.cx + (px - this.fullCanvas.width / 2) / scale,
      z: this.mapView.cz + (py - this.fullCanvas.height / 2) / scale,
    };
  }
}

function must(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el;
}
