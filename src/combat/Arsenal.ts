import {
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  RingGeometry,
  Vector3,
} from 'three';
import type { Chemicals } from './Chemical';
import type { Tesla } from '../vehicles/Tesla';

export type WeaponId = 'fists' | 'flask' | 'wrench' | 'blaster' | 'flash';

export const WEAPON_LIST: { id: WeaponId; name: string; short: string; slot: number; icon: string }[] = [
  { id: 'fists', name: 'Fists', short: 'Fists', slot: 1, icon: '✊' },
  { id: 'flask', name: 'Chemical Flask', short: 'Flask', slot: 2, icon: '🧪' },
  { id: 'wrench', name: 'GT Wrench', short: 'Wrench', slot: 3, icon: '🔧' },
  { id: 'blaster', name: 'Liquid N2', short: 'N2', slot: 4, icon: '❄' },
  { id: 'flash', name: 'Flash Canister', short: 'Flash', slot: 5, icon: '✸' },
];

const GLOW: Record<WeaponId, number> = {
  fists: 0xc9a227,
  flask: 0x7dff4a,
  wrench: 0xf0d78c,
  blaster: 0x8fd6ff,
  flash: 0xffe28a,
};

type Pickup = { id: WeaponId; mesh: Object3D; x: number; z: number; taken: boolean };

export class Arsenal {
  readonly unlocked = new Set<WeaponId>(['fists']);
  equipped: WeaponId = 'fists';
  private readonly pickups: Pickup[] = [];
  private readonly mats = new Map<WeaponId, MeshStandardMaterial>();
  private cooldown = 0;
  private readonly ring: Mesh;
  private ringLife = 0;
  private readonly hand = new Vector3();
  private readonly dir = new Vector3();

  constructor(
    private readonly chemicals: Chemicals,
  ) {
    for (const weapon of WEAPON_LIST) {
      this.mats.set(
        weapon.id,
        new MeshStandardMaterial({
          color: GLOW[weapon.id],
          emissive: GLOW[weapon.id],
          emissiveIntensity: 0.85,
          roughness: 0.35,
          metalness: 0.2,
        }),
      );
    }
    this.ring = new Mesh(
      new RingGeometry(0.2, 0.45, 16),
      new MeshStandardMaterial({ color: 0xfff2cc, emissive: 0xfff2cc, emissiveIntensity: 1, side: 2, transparent: true, opacity: 0.8 }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.refreshHud();
    document.getElementById('weapon-slot')?.addEventListener('click', () => this.cycle());
    document.getElementById('weapon-bar')?.addEventListener('click', (event) => {
      const btn = (event.target as HTMLElement).closest('button');
      const id = btn?.dataset.weapon as WeaponId | undefined;
      if (id) this.equip(id);
    });
  }

  attach(scene: Object3D): void {
    scene.add(this.ring);
  }

  addPickup(parent: Object3D, id: WeaponId, x: number, z: number): void {
    const mesh = new Group();
    const gem = new Mesh(new OctahedronGeometry(0.35, 0), this.mats.get(id));
    gem.position.y = 1.1;
    const pad = new Mesh(new BoxGeometry(0.7, 0.08, 0.7), this.mats.get('fists'));
    pad.position.y = 0.2;
    mesh.add(gem, pad);
    mesh.position.set(x, 0, z);
    parent.add(mesh);
    this.pickups.push({ id, mesh, x, z, taken: false });
  }

  update(dt: number, x: number, z: number): WeaponId | null {
    this.cooldown = Math.max(0, this.cooldown - dt);
    let grabbed: WeaponId | null = null;
    for (const pickup of this.pickups) {
      if (pickup.taken) continue;
      pickup.mesh.rotation.y += dt * 1.4;
      const gem = pickup.mesh.children[0];
      if (gem) gem.position.y = 1.1 + Math.sin(performance.now() / 280) * 0.08;
      const dx = pickup.x - x;
      const dz = pickup.z - z;
      if (dx * dx + dz * dz < 2.2 * 2.2) grabbed = this.take(pickup);
    }
    if (this.ringLife > 0) {
      this.ringLife -= dt;
      const s = 1 + (0.45 - this.ringLife) * 6;
      this.ring.scale.setScalar(Math.max(0.2, s));
      const mat = this.ring.material as MeshStandardMaterial;
      mat.opacity = Math.max(0, this.ringLife * 2);
      if (this.ringLife <= 0) this.ring.visible = false;
    }
    return grabbed;
  }

  nearby(x: number, z: number): WeaponId | null {
    let best: WeaponId | null = null;
    let d2 = 3.2 * 3.2;
    for (const pickup of this.pickups) {
      if (pickup.taken) continue;
      const dx = pickup.x - x;
      const dz = pickup.z - z;
      const dist = dx * dx + dz * dz;
      if (dist < d2) {
        d2 = dist;
        best = pickup.id;
      }
    }
    return best;
  }

  collectNear(x: number, z: number): WeaponId | null {
    const id = this.nearby(x, z);
    if (!id) return null;
    const pickup = this.pickups.find((p) => !p.taken && p.id === id);
    return pickup ? this.take(pickup) : null;
  }

  private take(pickup: Pickup): WeaponId {
    pickup.taken = true;
    pickup.mesh.visible = false;
    this.unlocked.add(pickup.id);
    this.equipped = pickup.id;
    this.refreshHud();
    return pickup.id;
  }

  cycle(): void {
    const have = WEAPON_LIST.filter((w) => this.unlocked.has(w.id));
    const i = have.findIndex((w) => w.id === this.equipped);
    this.equipped = have[(i + 1) % have.length].id;
    this.refreshHud();
  }

  selectSlot(slot: number): void {
    const weapon = WEAPON_LIST.find((w) => w.slot === slot);
    if (weapon) this.equip(weapon.id);
  }

  equip(id: WeaponId): void {
    if (!this.unlocked.has(id)) return;
    this.equipped = id;
    this.refreshHud();
  }

  attack(hand: Vector3, yaw: number, cars: Tesla[]): 'melee' | 'shot' | null {
    if (this.cooldown > 0) return null;
    const id = this.equipped;
    this.dir.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    if (id === 'fists' || id === 'wrench') {
      const reach = id === 'wrench' ? 3.4 : 2.15;
      const power = id === 'wrench' ? 7.5 : 3.6;
      this.cooldown = id === 'wrench' ? 0.62 : 0.38;
      this.shock(hand.x + this.dir.x * 0.8, hand.z + this.dir.z * 0.8, id === 'wrench' ? 1.6 : 1);
      for (const car of cars) {
        const p = car.position();
        const dx = p.x - hand.x;
        const dz = p.z - hand.z;
        if (dx * dx + dz * dz > reach * reach) continue;
        if (dx * this.dir.x + dz * this.dir.z < 0.2) continue;
        const body = car.body.translation();
        car.body.setTranslation({ x: body.x + this.dir.x * power * 0.45, y: body.y, z: body.z + this.dir.z * power * 0.45 }, true);
      }
      return 'melee';
    }
    const style = id === 'blaster' ? 'frost' : id === 'flash' ? 'flash' : 'flask';
    this.dir.y = id === 'blaster' ? 0.05 : 0.42;
    this.dir.normalize();
    this.chemicals.throw(hand, this.dir, style);
    this.cooldown = id === 'blaster' ? 0.12 : id === 'flash' ? 0.85 : 0.48;
    return 'shot';
  }

  private shock(x: number, z: number, scale: number): void {
    this.ring.position.set(x, 0.2, z);
    this.ring.scale.setScalar(scale);
    this.ring.visible = true;
    this.ringLife = 0.35;
    (this.ring.material as MeshStandardMaterial).opacity = 0.85;
  }

  label(id: WeaponId = this.equipped): string {
    return WEAPON_LIST.find((w) => w.id === id)?.name ?? id;
  }

  private refreshHud(): void {
    const slot = document.getElementById('weapon-name');
    if (slot) slot.textContent = this.label();
    const bar = document.getElementById('weapon-bar');
    if (!bar) return;
    bar.hidden = false;
    bar.replaceChildren();
    for (const weapon of WEAPON_LIST) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.weapon = weapon.id;
      btn.innerHTML = `<i>${weapon.icon}</i><b>${weapon.slot}</b><span>${weapon.short}</span>`;
      if (!this.unlocked.has(weapon.id)) btn.classList.add('locked');
      if (weapon.id === this.equipped) btn.classList.add('on');
      bar.appendChild(btn);
    }
  }
}
