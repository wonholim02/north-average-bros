import {
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { A, ll } from '../core/Coordinates';
import { CAMPUS_SCALE, FEATURE_EXPANDED_WORLD } from '../world/flags';

export type Waypoint = { x: number; z: number };

type Landmark = { id: string; name: string; x: number; z: number; r: number };
type Coin = { x: number; z: number; mesh: Mesh; taken: boolean };
type MissionDef = { id: string; name: string; limit: number; reward: number; stops: { x: number; z: number }[] };

const S = () => (FEATURE_EXPANDED_WORLD ? 1 : CAMPUS_SCALE);

function gp(lat: number, lng: number): { x: number; z: number } {
  const p = ll(lat, lng);
  const s = S();
  return { x: p.x * s, z: p.z * s };
}

function scaled(x: number, z: number): { x: number; z: number } {
  const s = S();
  return { x: x * s, z: z * s };
}

function landmarks(): Landmark[] {
  const camp = scaled((A.clough.x + A.library.x) / 2 + 18, (A.clough.z + A.library.z) / 2 + 50);
  const list: [string, string, { x: number; z: number }, number][] = [
    ['tower', 'Tech Tower', scaled(A.techTower.x, A.techTower.z), 46],
    ['dodd', 'Bobby Dodd', scaled(A.bobbyDodd.x, A.bobbyDodd.z), 55],
    ['culc', 'CULC', scaled(A.clough.x, A.clough.z), 36],
    ['campanile', 'Campanile', camp, 28],
    ['klaus', 'Klaus', scaled(A.klaus.x, A.klaus.z), 48],
    ['crc', 'CRC', scaled(A.crc.x, A.crc.z), 42],
    ['west', 'West Village', gp(33.77935, -84.40455), 30],
    ['mccamish', 'McCamish', gp(33.78055, -84.39275), 34],
    ['eco', 'Eco-Commons', gp(33.77815, -84.40155), 32],
    ['kendeda', 'Kendeda', gp(33.7785, -84.3995), 28],
    ['library', 'Price Gilbert', scaled(A.library.x, A.library.z), 30],
    ['skiles', 'Skiles', scaled(A.skiles.x, A.skiles.z), 28],
  ];
  return list.map(([id, name, p, r]) => ({ id, name, x: p.x, z: p.z, r }));
}

function coinSpots(): { x: number; z: number }[] {
  return [
    gp(33.77215, -84.3949),
    gp(33.77402, -84.3967),
    gp(33.7754, -84.3986),
    gp(33.77815, -84.40155),
    gp(33.7785, -84.3995),
    gp(33.78055, -84.39275),
    gp(33.7755, -84.4035),
    gp(33.77935, -84.4042),
    gp(33.7737, -84.3902),
    gp(33.7769, -84.3964),
    gp(33.7749, -84.3988),
    gp(33.7717, -84.3946),
  ];
}

export class CampusActivities {
  readonly root = new Group();
  buzz = 0;
  readonly found = new Set<string>();
  waypoint: Waypoint | null = null;
  private readonly marks: Landmark[];
  private readonly coins: Coin[];
  private readonly missions: MissionDef[];
  private missionI = 0;
  private active: { def: MissionDef; index: number; left: number } | null = null;
  private readonly beacon: Group;
  private readonly rings: Mesh[] = [];
  private time = 0;
  readonly total: number;
  readonly kiosk: { x: number; z: number };

  constructor() {
    this.marks = landmarks();
    this.total = this.marks.length;
    this.kiosk = gp(33.7729, -84.39565);
    const gold = new MeshStandardMaterial({
      color: 0xf0d24a,
      emissive: 0xf0d24a,
      emissiveIntensity: 0.95,
      metalness: 0.45,
      roughness: 0.28,
    });
    const coinGeo = new OctahedronGeometry(0.42, 0);
    this.coins = coinSpots().map((p) => {
      const mesh = new Mesh(coinGeo, gold);
      mesh.position.set(p.x, 1.15, p.z);
      this.root.add(mesh);
      return { ...p, mesh, taken: false };
    });
    this.missions = [
      {
        id: 'sprint',
        name: 'Campus Sprint',
        limit: 75,
        reward: 150,
        stops: [gp(33.7724, -84.3947), gp(33.77402, -84.3967), gp(33.77762, -84.3962), gp(33.77553, -84.40396)],
      },
      {
        id: 'stinger',
        name: 'Stinger Delivery',
        limit: 85,
        reward: 200,
        stops: [gp(33.7752, -84.3987), gp(33.77935, -84.40455), gp(33.7714, -84.3949), gp(33.77553, -84.40396)],
      },
      {
        id: 'tour',
        name: 'Landmark Tour',
        limit: 100,
        reward: 180,
        stops: [scaled(A.techTower.x, A.techTower.z), scaled(A.bobbyDodd.x, A.bobbyDodd.z), gp(33.78055, -84.39275), gp(33.7785, -84.3995)],
      },
    ];
    const navy = new MeshStandardMaterial({ color: 0x003057, roughness: 0.5, metalness: 0.2 });
    const booth = new Mesh(new CylinderGeometry(1.1, 1.2, 2.4, 8), navy);
    booth.position.set(this.kiosk.x, 1.2, this.kiosk.z);
    const cap = new Mesh(new CylinderGeometry(1.35, 1.35, 0.12, 8), gold);
    cap.position.set(this.kiosk.x, 2.45, this.kiosk.z);
    this.root.add(booth, cap);
    this.beacon = new Group();
    const beam = new Mesh(new CylinderGeometry(0.28, 0.28, 16, 8), gold);
    beam.position.y = 8;
    const orb = new Mesh(new SphereGeometry(0.7, 12, 10), gold);
    orb.position.y = 16.4;
    this.beacon.add(beam, orb);
    this.beacon.visible = false;
    this.root.add(this.beacon);
    const ringMat = new MeshStandardMaterial({
      color: 0xf0d24a,
      emissive: 0xf0d24a,
      emissiveIntensity: 0.8,
      roughness: 0.35,
    });
    for (let i = 0; i < 4; i++) {
      const ring = new Mesh(new TorusGeometry(1.6, 0.08, 8, 20), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.visible = false;
      this.rings.push(ring);
      this.root.add(ring);
    }
  }

  setWaypoint(p: Waypoint | null): string {
    this.waypoint = p;
    this.beacon.visible = !!p;
    if (p) this.beacon.position.set(p.x, 0, p.z);
    return p ? 'Waypoint set' : 'Waypoint cleared';
  }

  prompt(x: number, z: number): string | null {
    if (Math.hypot(x - this.kiosk.x, z - this.kiosk.z) > 3.6) return null;
    if (this.active) return `${this.active.def.name} · ${Math.ceil(this.active.left)}s · checkpoint ${this.active.index + 1}/${this.active.def.stops.length}`;
    const next = this.missions[this.missionI % this.missions.length];
    return `[Q] Start ${next.name}`;
  }

  interact(x: number, z: number): string | null {
    if (Math.hypot(x - this.kiosk.x, z - this.kiosk.z) > 3.6) return null;
    if (this.active) {
      this.active = null;
      for (const ring of this.rings) ring.visible = false;
      return 'Mission cleared';
    }
    const def = this.missions[this.missionI % this.missions.length];
    this.missionI += 1;
    this.active = { def, index: 0, left: def.limit };
    this.syncRings();
    return `${def.name} started · ${def.stops.length} checkpoints`;
  }

  update(dt: number, x: number, z: number): string[] {
    this.time += dt;
    const toasts: string[] = [];
    for (const coin of this.coins) {
      if (coin.taken) continue;
      coin.mesh.position.y = 1.15 + Math.sin(this.time * 3 + coin.x) * 0.22;
      coin.mesh.rotation.y += dt * 1.6;
      if (Math.hypot(coin.x - x, coin.z - z) < 1.7) {
        coin.taken = true;
        coin.mesh.visible = false;
        this.buzz += 25;
        toasts.push(`Buzz Token +25 · ${this.buzz} Buzz Points`);
      }
    }
    for (const mark of this.marks) {
      if (this.found.has(mark.id)) continue;
      if (Math.hypot(mark.x - x, mark.z - z) > mark.r) continue;
      this.found.add(mark.id);
      this.buzz += 40;
      toasts.push(`Discovered: ${mark.name} (${this.found.size}/${this.total})`);
    }
    if (this.active) {
      this.active.left -= dt;
      const stop = this.active.def.stops[this.active.index];
      if (Math.hypot(stop.x - x, stop.z - z) < 4) {
        this.active.index += 1;
        if (this.active.index >= this.active.def.stops.length) {
          this.buzz += this.active.def.reward;
          toasts.push(`${this.active.def.name} complete · +${this.active.def.reward} Buzz Points`);
          this.active = null;
        }
      } else if (this.active.left <= 0) {
        toasts.push(`${this.active.def.name} · time's up`);
        this.active = null;
      }
      this.syncRings();
    }
    if (this.waypoint) {
      this.beacon.position.y = Math.sin(this.time * 2) * 0.25;
      this.beacon.rotation.y += dt * 0.6;
    }
    return toasts;
  }

  missionLabel(): string | null {
    if (!this.active) return null;
    const n = this.active.index + 1;
    const total = this.active.def.stops.length;
    return `${this.active.def.name}  ${n}/${total}  ${Math.ceil(this.active.left)}s`;
  }

  private syncRings(): void {
    for (let i = 0; i < this.rings.length; i++) {
      const ring = this.rings[i];
      const stop = this.active?.def.stops[i];
      const on = !!this.active && !!stop && i >= (this.active?.index ?? 0);
      ring.visible = on;
      if (stop) ring.position.set(stop.x, 0.4 + Math.sin(this.time * 4 + i) * 0.08, stop.z);
    }
  }
}
