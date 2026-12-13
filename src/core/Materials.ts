import {
  CanvasTexture,
  Color,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from 'three';

export type MatId =
  | 'brick'
  | 'brickDark'
  | 'concrete'
  | 'stone'
  | 'glass'
  | 'pane'
  | 'roof'
  | 'gold'
  | 'marble'
  | 'terracotta'
  | 'metal'
  | 'steel'
  | 'grass'
  | 'asphalt'
  | 'sidewalk'
  | 'seat'
  | 'water'
  | 'trim'
  | 'emissive'
  | 'lineYellow'
  | 'lineWhite'
  | 'crosswalk'
  | 'asphaltHi'
  | 'asphaltPad'
  | 'walkway'
  | 'paver'
  | 'stucco'
  | 'bark'
  | 'leaf'
  | 'palm'
  | 'skin'
  | 'cloth'
  | 'hair';

export type MaterialLib = Record<MatId, MeshStandardMaterial | MeshPhysicalMaterial>;

const textures: Texture[] = [];

function canvasTex(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void, tileMeters = 4): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is unavailable');
  draw(ctx, size);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(1 / tileMeters, 1 / tileMeters);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  textures.push(tex);
  return tex;
}

function grain(ctx: CanvasRenderingContext2D, s: number, amount: number): void {
  const img = ctx.getImageData(0, 0, s, s);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

function brickTexture(dark: boolean): CanvasTexture {
  return canvasTex(256, (ctx, s) => {
    const base = dark ? '#5c342c' : '#7a4034';
    const alt = dark ? '#4a2b26' : '#8d5344';
    const mortar = '#b7aa9a';
    ctx.fillStyle = mortar;
    ctx.fillRect(0, 0, s, s);
    const bw = s / 8;
    const bh = s / 16;
    for (let row = 0; row < 16; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let col = -1; col < 9; col++) {
        ctx.fillStyle = (row + col) % 5 === 0 ? alt : base;
        ctx.fillRect(col * bw + off + 1, row * bh + 1, bw - 2, bh - 2);
      }
    }
    grain(ctx, s, 18);
  }, 2.4);
}

function windowTexture(): { map: CanvasTexture; glow: CanvasTexture } {
  const draw = (glow: boolean) =>
    canvasTex(
      256,
      (ctx, s) => {
        ctx.fillStyle = glow ? '#000' : '#16303d';
        ctx.fillRect(0, 0, s, s);
        const cols = 4;
        const rows = 6;
        const gw = s / cols;
        const gh = s / rows;
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < cols; x++) {
            const lit = ((x * 3 + y * 7) % 5) === 0;
            if (glow) {
              ctx.fillStyle = lit ? '#ffd9a0' : '#000';
              ctx.fillRect(x * gw + 6, y * gh + 6, gw - 12, gh - 12);
            } else {
              ctx.fillStyle = lit ? '#d7e6ef' : '#0e242f';
              ctx.fillRect(x * gw + 5, y * gh + 5, gw - 10, gh - 10);
              ctx.strokeStyle = '#9fb4c0';
              ctx.lineWidth = 3;
              ctx.strokeRect(x * gw + 5, y * gh + 5, gw - 10, gh - 10);
            }
          }
        }
      },
      4,
    );
  return { map: draw(false), glow: draw(true) };
}

export function createMaterials(): MaterialLib {
  const brick = brickTexture(false);
  const brickDark = brickTexture(true);
  const windows = windowTexture();
  const concrete = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#b7b4ae';
    ctx.fillRect(0, 0, s, s);
    grain(ctx, s, 28);
  }, 3);
  const stone = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#d9d2c5';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#b3aa9b';
    ctx.lineWidth = 3;
    for (let y = 0; y < 6; y++) ctx.strokeRect(4, y * (s / 6) + 2, s - 8, s / 6 - 4);
    grain(ctx, s, 14);
  }, 2);
  const asphalt = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#2d3138';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1400; i++) {
      const g = 58 + Math.random() * 46;
      ctx.fillStyle = `rgba(${g},${g - 6},${g - 10},0.45)`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 1.4, 1.4);
    }
    ctx.fillStyle = 'rgba(18,16,14,0.28)';
    for (let i = 0; i < 22; i++) ctx.fillRect(Math.random() * s, Math.random() * s, 36, 2.5);
    grain(ctx, s, 26);
  }, 4);
  const walkwayTex = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#d8d5ce';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(168,164,156,0.65)';
    ctx.lineWidth = 3;
    const n = 4;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) ctx.strokeRect(x * (s / n) + 4, y * (s / n) + 4, s / n - 8, s / n - 8);
    grain(ctx, s, 10);
  }, 2.2);
  const paverTex = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#8a5a42';
    ctx.fillRect(0, 0, s, s);
    const bw = s / 8;
    const bh = s / 16;
    for (let row = 0; row < 16; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let col = -1; col < 9; col++) {
        ctx.fillStyle = (row + col) % 3 === 0 ? '#a56b45' : '#6e4634';
        ctx.fillRect(col * bw + off + 1, row * bh + 1, bw - 2, bh - 2);
      }
    }
  }, 1.4);
  const sidewalk = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#d4d0c8';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#a8a49c';
    ctx.lineWidth = 4;
    const n = 4;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) ctx.strokeRect(x * (s / n) + 3, y * (s / n) + 3, s / n - 6, s / n - 6);
    grain(ctx, s, 12);
  }, 2);
  const grass = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#3d5a34';
    ctx.fillRect(0, 0, s, s);
    grain(ctx, s, 40);
    ctx.fillStyle = '#2f6a32';
    for (let i = 0; i < 80; i++) ctx.fillRect(Math.random() * s, Math.random() * s, 2, 6);
  }, 3);
  const roof = canvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#2c2824';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#3a342e';
    for (let y = 0; y < s; y += 8) ctx.fillRect(0, y, s, 4);
  }, 1.5);
  const terracotta = canvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#a6462e';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#8d3824';
    for (let y = 0; y < 8; y++) {
      const off = y % 2 ? 16 : 0;
      for (let x = -1; x < 5; x++) ctx.fillRect(x * 32 + off, y * 16, 30, 14);
    }
  }, 1.6);
  const marble = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#f3f1ec';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(180,180,176,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 40);
    ctx.bezierCurveTo(80, 20, 140, 90, 256, 60);
    ctx.moveTo(20, 0);
    ctx.bezierCurveTo(40, 80, 90, 140, 70, 256);
    ctx.stroke();
    grain(ctx, s, 8);
  }, 3);
  const stucco = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#e6d3b4';
    ctx.fillRect(0, 0, s, s);
    grain(ctx, s, 22);
  }, 3);

  const glass = new MeshStandardMaterial({
    color: 0x9bb8c9,
    map: windows.map,
    emissive: 0xffe1bf,
    emissiveMap: windows.glow,
    emissiveIntensity: 0.55,
    metalness: 0.82,
    roughness: 0.08,
    envMapIntensity: 1.25,
  });

  const std = (
    color: number,
    rough: number,
    metal: number,
    map?: Texture,
    extra: Partial<MeshStandardMaterial> = {},
  ) =>
    new MeshStandardMaterial({
      color,
      roughness: rough,
      metalness: metal,
      map: map ?? null,
      envMapIntensity: 0.6,
      ...extra,
    });

  return {
    brick: std(0xffffff, 0.86, 0.02, brick),
    brickDark: std(0xffffff, 0.88, 0.02, brickDark),
    concrete: std(0xffffff, 0.9, 0.04, concrete),
    stone: std(0xffffff, 0.78, 0.05, stone),
    glass,
    pane: new MeshStandardMaterial({ color: 0x1a2636, metalness: 0.55, roughness: 0.18, envMapIntensity: 0.8 }),
    roof: std(0xffffff, 0.92, 0.02, roof),
    gold: std(0xe6c15a, 0.32, 0.78),
    marble: std(0xffffff, 0.35, 0.08, marble),
    terracotta: std(0xffffff, 0.78, 0.02, terracotta),
    metal: std(0x8d939c, 0.38, 0.85),
    steel: std(0xc5c8ce, 0.22, 0.95),
    grass: std(0xffffff, 0.95, 0, grass),
    asphalt: std(0xffffff, 0.94, 0.04, asphalt, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    asphaltHi: std(0xffffff, 0.93, 0.05, asphalt, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    asphaltPad: std(0xffffff, 0.95, 0.04, asphalt, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }),
    sidewalk: std(0xffffff, 0.88, 0.02, sidewalk, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    walkway: std(0xffffff, 0.9, 0.02, walkwayTex, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    seat: std(0xd4a017, 0.7, 0.05),
    water: std(0x3a7ca5, 0.12, 0.2),
    trim: std(0xf4f0e6, 0.55, 0.08),
    emissive: std(0xfff2cc, 1, 0, undefined, { emissive: new Color(0xfff2cc), emissiveIntensity: 1.5 }),
    lineYellow: std(0xe8b838, 0.62, 0.02, undefined, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }),
    lineWhite: std(0xf4f4f2, 0.6, 0.02, undefined, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }),
    crosswalk: std(0xf7f7f5, 0.55, 0.02, undefined, { polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -12 }),
    paver: std(0xffffff, 0.9, 0.02, paverTex),
    stucco: std(0xffffff, 0.9, 0.02, stucco),
    bark: std(0x5a4636, 0.95, 0),
    leaf: std(0x1c4a2c, 0.9, 0),
    palm: std(0x1f8a45, 0.8, 0),
    skin: std(0xd9a07a, 0.7, 0.02),
    cloth: std(0x003057, 0.8, 0.04),
    hair: std(0x1a120e, 0.7, 0.05),
  };
}

export function setAnisotropy(lib: MaterialLib, max: number): void {
  for (const tex of textures) tex.anisotropy = max;
  for (const mat of Object.values(lib)) {
    mat.needsUpdate = true;
  }
}

export function textTexture(text: string, fg: string, bg: string, w = 512, h = 128): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is unavailable');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = Math.floor(h * 0.52);
  do {
    ctx.font = `700 ${size}px Impact, "WenQuanYi Micro Hei", "Noto Sans CJK KR", sans-serif`;
    size -= 2;
  } while (ctx.measureText(text).width > w - 36 && size > 16);
  ctx.fillText(text, w / 2, h / 2 + 2);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function fieldTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is unavailable');
  const ez = Math.floor(1024 * (10 / 120));
  for (let y = 0; y < 1024; y += 16) {
    ctx.fillStyle = y < ez || y > 1024 - ez ? '#0c2340' : y % 32 < 16 ? '#1f7a3a' : '#176332';
    ctx.fillRect(0, y, 512, 16);
  }
  ctx.fillStyle = '#e6c15a';
  ctx.font = '700 54px Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GT', 256, 512);
  ctx.strokeStyle = '#e6c15a';
  ctx.lineWidth = 4;
  ctx.strokeText('GEORGIA TECH', 256, ez * 0.62);
  ctx.strokeText('GEORGIA TECH', 256, 1024 - ez * 0.28);
  ctx.strokeStyle = '#f4f7f2';
  ctx.lineWidth = 3;
  const yards = 12;
  for (let i = 0; i <= yards; i++) {
    const y = ez + ((1024 - ez * 2) * i) / yards;
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(496, y);
    ctx.stroke();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function clockTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is unavailable');
  ctx.fillStyle = '#f7f4ee';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c2430';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96);
    ctx.lineTo(128 + Math.sin(a) * 110, 128 - Math.cos(a) * 110);
    ctx.stroke();
  }
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + Math.sin(-Math.PI / 3) * 58, 128 - Math.cos(-Math.PI / 3) * 58);
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + Math.sin(Math.PI / 2.2) * 78, 128 - Math.cos(Math.PI / 2.2) * 78);
  ctx.stroke();
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
