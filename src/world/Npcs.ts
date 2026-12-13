import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Object3D,
  Quaternion,
  SphereGeometry,
  Vector3,
  BoxGeometry,
} from 'three';
import { A, ll } from '../core/Coordinates';
import { CAMPUS_SCALE, FEATURE_EXPANDED_WORLD } from './flags';
import { BAY_SCALE, SFO } from './airports';
import { BERKELEY, FERRY, FREMONT, STANFORD } from './california';
import type { ZoneId } from './types';

export type NpcRole = {
  id: string;
  role: string;
  zone: ZoneId;
  x: number;
  z: number;
  lines: string[];
  patrol: { x: number; z: number }[];
  bulk?: number;
};

type Agent = NpcRole & {
  yaw: number;
  phase: number;
  mode: 'walk' | 'talk' | 'flee';
  timer: number;
  vx: number;
  vz: number;
  color: number;
};

const SHIRTS = [0x1c3d66, 0x6e3a32, 0x3d4a38, 0x4a453c, 0x243044, 0x5c4030];

export class Npcs {
  readonly root = new Group();
  private readonly agents: Agent[] = [];
  private readonly body: InstancedMesh;
  private readonly legs: InstancedMesh;
  private readonly head: InstancedMesh;
  private readonly hair: InstancedMesh;
  private readonly arm: InstancedMesh;
  private readonly dummy = new Object3D();
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly s = new Vector3(1, 1, 1);
  private readonly m = new Matrix4();
  private hide = 0;

  constructor() {
    const bodyMat = new MeshLambertMaterial({ color: 0xffffff });
    const legMat = new MeshLambertMaterial({ color: 0x3a4660 });
    const skinMat = new MeshLambertMaterial({ color: 0xc4926a });
    const hairMat = new MeshLambertMaterial({ color: 0x1a120e });
    this.body = this.mesh(new BoxGeometry(0.42, 0.62, 0.24), bodyMat);
    this.legs = this.mesh(new BoxGeometry(0.34, 0.62, 0.2), legMat);
    this.head = this.mesh(new SphereGeometry(0.13, 8, 6), skinMat);
    this.hair = this.mesh(new BoxGeometry(0.22, 0.1, 0.22), hairMat);
    this.arm = this.mesh(new BoxGeometry(0.1, 0.46, 0.1), bodyMat);
    for (const spec of ROSTER) {
      this.agents.push({
        ...spec,
        yaw: 0,
        phase: Math.random() * 6,
        mode: 'walk',
        timer: 0,
        vx: 0,
        vz: 0,
        color: spec.id === 'buzz' ? 0xf0d24a : SHIRTS[this.agents.length % SHIRTS.length],
      });
    }
    this.body.instanceColor;
    for (let i = 0; i < this.agents.length; i++) {
      this.body.setColorAt(i, new Color(this.agents[i].color));
      this.arm.setColorAt(i, new Color(this.agents[i].color));
    }
    if (this.body.instanceColor) this.body.instanceColor.needsUpdate = true;
    if (this.arm.instanceColor) this.arm.instanceColor.needsUpdate = true;
  }

  private mesh(geo: BoxGeometry | SphereGeometry, mat: MeshLambertMaterial): InstancedMesh {
    const mesh = new InstancedMesh(geo, mat, ROSTER.length);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    mesh.count = ROSTER.length;
    this.root.add(mesh);
    return mesh;
  }

  nearest(x: number, z: number, zone: ZoneId): { role: string; dist: number; index: number } | null {
    let best: { role: string; dist: number; index: number } | null = null;
    for (let i = 0; i < this.agents.length; i++) {
      const npc = this.agents[i];
      if (npc.zone !== zone || npc.mode === 'flee') continue;
      const d = Math.hypot(npc.x - x, npc.z - z);
      if (d < 4.4 && (!best || d < best.dist)) best = { role: npc.role, dist: d, index: i };
    }
    return best;
  }

  talk(index: number, px: number, pz: number): string {
    const npc = this.agents[index];
    if (!npc) return '';
    npc.mode = 'talk';
    npc.timer = 3.2;
    npc.yaw = Math.atan2(px - npc.x, pz - npc.z);
    const line = npc.lines[Math.floor(Math.random() * npc.lines.length)];
    return `${npc.role}: ${line}`;
  }

  shock(x: number, z: number, kind: string): string | null {
    let shout: string | null = null;
    for (const npc of this.agents) {
      const dx = npc.x - x;
      const dz = npc.z - z;
      if (dx * dx + dz * dz > 3.4 * 3.4) continue;
      const len = Math.hypot(dx, dz) || 1;
      npc.mode = 'flee';
      npc.timer = 4.2;
      npc.vx = (dx / len) * 5.5;
      npc.vz = (dz / len) * 5.5;
      if (!shout) {
        shout = kind === 'flash'
          ? `${npc.role}: My eyes!`
          : kind === 'frost'
            ? `${npc.role}: That's freezing!`
            : kind === 'flask'
              ? `${npc.role}: Hey, chemicals!`
              : `${npc.role}: Watch it!`;
      }
    }
    return shout;
  }

  traffic(cars: { position(): { x: number; z: number }; speed: number }[]): string | null {
    let shout: string | null = null;
    for (const car of cars) {
      if (Math.abs(car.speed) < 7) continue;
      const at = car.position();
      for (const npc of this.agents) {
        if (npc.mode === 'flee') continue;
        const dx = npc.x - at.x;
        const dz = npc.z - at.z;
        if (dx * dx + dz * dz > 5.2 * 5.2) continue;
        const len = Math.hypot(dx, dz) || 1;
        npc.mode = 'flee';
        npc.timer = 3.4;
        npc.vx = (dx / len) * 6;
        npc.vz = (dz / len) * 6;
        if (!shout) shout = `${npc.role}: Car!`;
      }
    }
    return shout;
  }

  update(dt: number, px: number, pz: number, zone: ZoneId, radius: number): void {
    const r2 = radius * radius;
    let shown = 0;
    for (let i = 0; i < this.agents.length; i++) {
      const npc = this.agents[i];
      const active = npc.zone === zone;
      const dx = npc.x - px;
      const dz = npc.z - pz;
      const near = active && dx * dx + dz * dz < r2;
      if (!near) {
        this.write(i, npc, 0);
        continue;
      }
      shown++;
      npc.phase += dt * (npc.mode === 'flee' ? 14 : 6);
      if (npc.mode === 'talk' || npc.mode === 'flee') {
        npc.timer -= dt;
        if (npc.mode === 'flee') {
          npc.x += npc.vx * dt;
          npc.z += npc.vz * dt;
          npc.yaw = Math.atan2(npc.vx, npc.vz);
          npc.vx *= Math.exp(-0.7 * dt);
          npc.vz *= Math.exp(-0.7 * dt);
        }
        if (npc.timer <= 0) npc.mode = 'walk';
      } else if (npc.patrol.length > 1) {
        const goal = npc.patrol[Math.floor(npc.phase / 2) % npc.patrol.length];
        const gx = goal.x - npc.x;
        const gz = goal.z - npc.z;
        const glen = Math.hypot(gx, gz);
        if (glen < 0.4) npc.phase += 2;
        else {
          npc.x += (gx / glen) * 1.35 * dt;
          npc.z += (gz / glen) * 1.35 * dt;
          npc.yaw = Math.atan2(gx, gz);
        }
      }
      this.write(i, npc, 1);
    }
    this.hide = shown;
    this.body.instanceMatrix.needsUpdate = true;
    this.legs.instanceMatrix.needsUpdate = true;
    this.head.instanceMatrix.needsUpdate = true;
    this.hair.instanceMatrix.needsUpdate = true;
    this.arm.instanceMatrix.needsUpdate = true;
    this.body.visible = shown > 0;
    this.legs.visible = shown > 0;
    this.head.visible = shown > 0;
    this.hair.visible = shown > 0;
    this.arm.visible = shown > 0;
  }

  private write(i: number, npc: Agent, scale: number): void {
    const swing = scale > 0 && npc.mode !== 'talk' ? Math.sin(npc.phase) * 0.45 : 0;
    const bulk = scale * (npc.bulk ?? 1);
    this.put(this.legs, i, npc.x, 0.44 * (npc.bulk ?? 1), npc.z, npc.yaw, bulk, 0);
    this.put(this.body, i, npc.x, 1.0 * (npc.bulk ?? 1), npc.z, npc.yaw, bulk, 0);
    this.put(this.head, i, npc.x, 1.46 * (npc.bulk ?? 1), npc.z, npc.yaw, bulk, 0);
    this.put(this.hair, i, npc.x, 1.58 * (npc.bulk ?? 1), npc.z, npc.yaw, bulk, 0);
    this.put(this.arm, i, npc.x + Math.cos(npc.yaw) * 0.22, 1.12 * (npc.bulk ?? 1), npc.z - Math.sin(npc.yaw) * 0.22, npc.yaw, bulk, swing);
  }

  private put(mesh: InstancedMesh, i: number, x: number, y: number, z: number, yaw: number, scale: number, swing: number): void {
    this.p.set(x, y, z);
    this.q.setFromEuler(this.dummy.rotation.set(swing, yaw, 0));
    this.s.set(scale, scale, scale);
    mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
  }
}

function loop(x: number, z: number, len = 14): { x: number; z: number }[] {
  return [
    { x: x - len, z },
    { x: x + len, z },
    { x: x + len, z: z + 6 },
    { x: x - len, z: z + 6 },
  ];
}

const bay = (x: number, z: number) => ({ x: x * BAY_SCALE, z: z * BAY_SCALE });
const spot = (p: { x: number; z: number }, dx = 0, dz = 0) => ({ x: p.x * BAY_SCALE + dx, z: p.z * BAY_SCALE + dz });

const green = ll(33.77402, -84.3967);
const eco = ll(33.77815, -84.40155);
const west = ll(33.77935, -84.40455);

const RAW: NpcRole[] = [
  { id: 'guide', role: 'GT Tour Guide', zone: 'atlanta', x: A.techTower.x + 3.2, z: A.techTower.z + 54, lines: ['Tech Tower faces North Avenue. The TECH letters sit on the spire, not a clock.', 'You start with fists. The flask is on the lawn, the wrench is by Clough.'], patrol: [] },
  { id: 'student', role: 'GT Student', zone: 'atlanta', x: A.techTower.x - 8, z: A.techTower.z + 34, lines: ['Midterm week. If you see a yellow pickup, that is not a snack.', 'Q talks, E is only for Teslas. Don\'t mix them up on North Ave.'], patrol: loop(A.techTower.x - 6, A.techTower.z + 38, 10) },
  { id: 'green', role: 'Tech Green Regular', zone: 'atlanta', x: (A.clough.x + A.library.x) / 2, z: (A.clough.z + A.library.z) / 2, lines: ['Kessler Campanile is the needle on Tech Green. Clough is the glass wedge.', 'The library reading room is open. Press Q at the door.'], patrol: loop((A.clough.x + A.library.x) / 2 + 6, (A.clough.z + A.library.z) / 2, 12) },
  { id: 'chem', role: 'Chem TA', zone: 'atlanta', x: A.library.x + 78, z: A.library.z + 4, lines: ['Boggs lab has the real flask. Liquid nitrogen is the fast one.', 'Flash canisters white out the quad. Aim away from your own face.'], patrol: [] },
  { id: 'paloma', role: 'Paloma Resident', zone: 'atlanta', x: A.paloma1.x + 6, z: A.paloma1.z + 16, lines: ['800 Marietta. The lobby is just inside the door.', 'West Midtown is a short hop from the CRC if you stay on the avenue.'], patrol: loop(A.paloma1.x, A.paloma1.z + 18, 8) },
  { id: 'hmart', role: 'H Mart Regular', zone: 'atlanta', x: A.duluth.x - 18, z: A.duluth.z + 22, lines: ['Aisle three is the good ramen. The cart corral is not a parking spot.', '인생네컷 is the pink booth next door. Q steps into the photo.'], patrol: loop(A.duluth.x - 10, A.duluth.z + 24, 12) },
  { id: 'life', role: 'Life4Cut Staff', zone: 'atlanta', x: A.duluth.x + 22, z: A.duluth.z + 8, lines: ['Four cuts, one strip. Stand on the mark and press Q.', 'Duluth K-Town is the whole block. The monument sign is south of the lot.'], patrol: [] },
  { id: 'stanford', role: 'Stanford Student', zone: 'sanjose', ...spot(STANFORD, 4, 12), lines: ['Palm Drive runs straight at the Quad. Hoover Tower is the sandstone stack to the east.', 'The Main Quad arches are the photo. Bikes have the right of way. Always.'], patrol: loop(STANFORD.x * BAY_SCALE, STANFORD.z * BAY_SCALE + 10, 8) },
  { id: 'berkeley', role: 'Berkeley Student', zone: 'sanjose', ...spot(BERKELEY, 0, 8), lines: ['Sather Tower is the Campanile. Telegraph is the noisy street south of the quad.', 'The Bay Bridge drops you on this side. The hills behind campus are steeper than they look.'], patrol: loop(BERKELEY.x * BAY_SCALE, BERKELEY.z * BAY_SCALE + 8, 8) },
  { id: 'ferry', role: 'Ferry Vendor', zone: 'sanjose', ...spot(FERRY, 6, 14), lines: ['Market hall is through the colonnade. The clock tower is the landmark from the Embarcadero.', 'Twin Peaks road is west. Don\'t stop on the hairpin.'], patrol: [] },
  { id: 'tesla', role: 'Tesla Engineer', zone: 'sanjose', ...spot(FREMONT, 0, 18), lines: ['Delivery lot is full of cars you can actually drive. E gets you in.', 'The red TESLA sign is the factory. Showroom is the Q door on the south wall.'], patrol: loop(FREMONT.x * BAY_SCALE, FREMONT.z * BAY_SCALE + 16, 10) },
  { id: 'sfo', role: 'SFO Traveler', zone: 'sanjose', ...spot(SFO, -4, 12), lines: ['Gates to Atlanta and San Jose are at the boarding pad. Q opens the board.', 'International Orange is the Golden Gate, north of the city. You can drive it.'], patrol: loop(SFO.x * BAY_SCALE, SFO.z * BAY_SCALE + 10, 8) },
  { id: 'walker1', role: 'North Ave Walker', zone: 'atlanta', x: A.techTower.x + 18, z: A.techTower.z + 40, lines: ['Stinger stop is on the avenue. Crosswalks are the white bars, not a suggestion.', 'Grant Field is east. You can hear the lights from the Hill.'], patrol: loop(A.techTower.x + 16, A.techTower.z + 42, 16) },
  { id: 'walker2', role: 'CULC Student', zone: 'atlanta', x: A.clough.x + 4, z: A.clough.z + 30, lines: ['Clough atrium is the cantilever. Q at the glass door.', 'Wifi is better upstairs. The plaza steps are the sunny seats.'], patrol: loop(A.clough.x, A.clough.z + 28, 8) },
  { id: 'pavona', role: 'Pavona Neighbor', zone: 'sanjose', ...bay(600, 900), lines: ['180 East Jackson. The lobby desk is just inside.', 'Japantown is west. SJC is a straight shot south if you need a flight.'], patrol: loop(600 * BAY_SCALE, 910 * BAY_SCALE, 8) },
  { id: 'buzz', role: 'Buzz', zone: 'atlanta', x: green.x, z: green.z, bulk: 1.45, lines: ['Go Jackets! The gold TECH letters are on the spire — there is no clock.', 'Tech Green is the lawn. The Campanile is the needle. Follow the brick.'], patrol: loop(green.x, green.z, 16) },
  { id: 'eco', role: 'Eco-Commons Walker', zone: 'atlanta', x: eco.x + 6, z: eco.z - 4, lines: ['The boardwalk loops the meadow. Bikes yield to people on the multiuse path.', 'Kendeda is the timber canopy just east of here.'], patrol: loop(eco.x, eco.z, 14) },
  { id: 'west', role: 'West Village Student', zone: 'atlanta', x: west.x, z: west.z + 8, lines: ['Dining hall is the brick block. Eighth Street is the courtyard behind you.', 'The Stinger stops at the curb. E when the gold bus is close.'], patrol: loop(west.x, west.z + 6, 10) },
  { id: 'crcstu', role: 'CRC Regular', zone: 'atlanta', x: A.crc.x + 6, z: A.crc.z + 12, lines: ['Courts are up top at Peters. The CRC doors face Ferst.', 'Sprint is Shift. The hill back to Tech Tower is shorter than it looks.'], patrol: loop(A.crc.x + 4, A.crc.z + 10, 12) },
  { id: 'klausstu', role: 'CoC Student', zone: 'atlanta', x: A.klaus.x + 4, z: A.klaus.z + 20, lines: ['Klaus is the College of Computing. The glass bars are the study lanes.', 'Howey is the brick physics building just west.'], patrol: loop(A.klaus.x, A.klaus.z + 16, 10) },
  { id: 'dodd', role: 'Game Day Fan', zone: 'atlanta', x: A.bobbyDodd.x - 20, z: A.bobbyDodd.z + 30, lines: ['Bobby Dodd faces north-south. Navy end zones, gold TECH at midfield.', 'North Avenue is the south edge. Do not wander across Marietta.'], patrol: loop(A.bobbyDodd.x - 16, A.bobbyDodd.z + 24, 8) },
];

const HIDDEN_WHEN_COMPACT = new Set(['paloma', 'hmart', 'life']);

function campusize(role: NpcRole): NpcRole {
  if (FEATURE_EXPANDED_WORLD || role.zone !== 'atlanta') return role;
  const s = CAMPUS_SCALE;
  return {
    ...role,
    x: role.x * s,
    z: role.z * s,
    patrol: role.patrol.map((p) => ({ x: p.x * s, z: p.z * s })),
  };
}

const ROSTER: NpcRole[] = RAW.filter((role) => FEATURE_EXPANDED_WORLD || !HIDDEN_WHEN_COMPACT.has(role.id)).map(campusize);
