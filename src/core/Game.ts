import {
  ACESFilmicToneMapping,
  Clock,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  DoubleSide,
} from 'three';
import { inCore } from './Coordinates';
import { createMaterials, setAnisotropy, type MaterialLib } from './Materials';
import { installSky } from './Sky';
import { AudioBus } from './Audio';
import { loadManifest, loadModel, type LoadedModel } from './AssetLoader';
import { Physics } from './Physics';
import { Player } from '../player/Player';
import { Tesla } from '../vehicles/Tesla';
import { Chemicals } from '../combat/Chemical';
import { Arsenal, type WeaponId } from '../combat/Arsenal';
import { InputManager } from '../input/InputManager';
import { HUD, type Prompt } from '../ui/HUD';
import { CampusActivities } from '../gameplay/campusActivities';
import { scaleCampusInterior } from '../world/compact';
import { buildAtlanta } from '../world/atlanta';
import { buildCalifornia } from '../world/california';
import { pullFromRiver } from '../world/atlantaRegion';
import { lastRoadAudit } from '../world/atlanta';
import { FEATURE_ATLANTA_REGION, FEATURE_BAY_AREA, FEATURE_EXPANDED_WORLD } from '../world/flags';
import { createProps } from '../world/props';
import { PhotorealisticTilesLayer } from '../world/PhotorealisticTilesLayer';
import { buildInteriors, type InteriorRoom } from '../world/interiors';
import { cullRadius, cullZone, revealZone, type GraphicsQuality } from '../world/geom';
import { Npcs } from '../world/Npcs';
import { AIRPORTS, otherAirports } from '../world/airports';
import type { AirportId, ZoneBuild, ZoneId } from '../world/types';
import { clamp, dampAngle, nose } from './math';

type ZoneRuntime = {
  build: ZoneBuild;
  cars: Tesla[];
  colliders: { setEnabled(on: boolean): void }[];
};

export class Game {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera: PerspectiveCamera;
  private readonly clock = new Clock();
  private readonly audio = new AudioBus();
  private readonly input: InputManager;
  private readonly hud: HUD;
  private chemicals!: Chemicals;
  private followSky: (x: number, y: number, z: number) => void = () => {};
  private readonly tiles: PhotorealisticTilesLayer;
  private readonly ray = new Raycaster();
  private physics!: Physics;
  private player!: Player;
  private zones: ZoneRuntime[] = [];
  private zoneId: ZoneId = 'atlanta';
  private driven: Tesla | null = null;
  private camYaw = 0;
  private pitch = 0.42;
  private dist = 5.4;
  private camPos = new Vector3();
  private look = new Vector3();
  private camDesired = new Vector3();
  private camHead = new Vector3();
  private scripted = false;
  private ready = false;
  private flight: { t: number; started: number; dest: ZoneId; arrive: { x: number; z: number; yaw: number } } | null = null;
  private pickerFrom: AirportId | null = null;
  private arsenal!: Arsenal;
  private quality: GraphicsQuality = 'high';
  private note = '';
  private noteT = 0;
  private insideId: string | null = null;
  private interiors: { room: InteriorRoom; cols: { setEnabled(on: boolean): void }[] }[] = [];
  private npcs = new Npcs();
  private activities: CampusActivities | null = null;
  private toastTimer = 0;
  private readonly sun: DirectionalLight;
  private readonly fog: Fog;
  private readonly mobile: boolean;
  private wonho: LoadedModel | null = null;
  private sedan: LoadedModel | null = null;
  private cyber: LoadedModel | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onProgress: (n: number, text: string) => void,
  ) {
    this.mobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.mobile ? 1.5 : 2));
    this.camera = new PerspectiveCamera(62, 1, 0.15, 8000);
    this.fog = new Fog(0xd5e0ea, 160, 2100);
    this.scene.fog = this.fog;
    this.scene.background = new Color(0xd5e0ea);
    this.sun = new DirectionalLight(0xfff3dd, 3.4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(this.mobile ? 1024 : 2048, this.mobile ? 1024 : 2048);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 180;
    this.sun.shadow.camera.left = -55;
    this.sun.shadow.camera.right = 55;
    this.sun.shadow.camera.top = 55;
    this.sun.shadow.camera.bottom = -55;
    this.sun.shadow.bias = -0.00025;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);
    this.scene.add(this.npcs.root);
    const hemi = new HemisphereLight(0xc5ddff, 0x6d7a55, 0.85);
    this.scene.add(hemi);
    this.input = new InputManager(canvas);
    this.hud = new HUD();
    this.hud.onWaypoint = (point) => {
      const note = this.activities?.setWaypoint(point);
      if (note) this.say(note);
    };
    this.tiles = new PhotorealisticTilesLayer(this.scene);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  async start(): Promise<void> {
    this.onProgress(0.08, 'Waking the physics…');
    this.physics = await Physics.create();
    this.physics.addPermanentGround();
    this.chemicals = new Chemicals(this.physics, this.scene);
    this.onProgress(0.18, 'Mixing paint and brick…');
    const mats = createMaterials();
    for (const id of ['asphalt', 'sidewalk', 'lineYellow', 'lineWhite', 'water'] as const) mats[id].side = DoubleSide;
    setAnisotropy(mats, this.renderer.capabilities.getMaxAnisotropy());
    const props = createProps(mats);
    const manifest = await loadManifest();
    this.wonho = await loadModel(manifest.wonho);
    this.sedan = await loadModel(manifest.teslaSedan);
    this.cyber = await loadModel(manifest.teslaCyber);
    this.onProgress(0.4, 'Raising Georgia Tech…');
    await frame();
    const atlanta = buildAtlanta(mats, props);
    this.onProgress(0.68, FEATURE_EXPANDED_WORLD ? 'Crossing the bay to San Francisco…' : 'Setting the campus fence…');
    await frame();
    const california = FEATURE_EXPANDED_WORLD && FEATURE_BAY_AREA ? buildCalifornia(mats, props) : null;
    this.onProgress(0.84, 'Parking the Teslas…');
    this.zones = [this.bootZone(atlanta), ...(california ? [this.bootZone(california)] : [])];
    this.arsenal = new Arsenal(this.chemicals);
    this.arsenal.attach(this.scene);
    for (const zone of this.zones) {
      for (const pickup of zone.build.pickups) this.arsenal.addPickup(zone.build.root, pickup.weapon as WeaponId, pickup.x, pickup.z);
    }
    const outerRooms = new Set(['paloma', 'hmart', 'life4cut', 'atl', 'pavona', 'sjc', 'sfo', 'fremont', 'ferry', 'stanford-quad', 'berkeley']);
    for (const room of buildInteriors()) {
      if (!FEATURE_EXPANDED_WORLD && outerRooms.has(room.id)) continue;
      if (!FEATURE_EXPANDED_WORLD) scaleCampusInterior(room);
      const zone = this.zones.find((item) => item.build.id === room.zone);
      zone?.build.root.add(room.root);
      const cols = this.physics.addStatic(room.colliders);
      for (const col of cols) col.setEnabled(false);
      if (room.pickup) this.arsenal.addPickup(room.root, room.pickup.weapon as WeaponId, room.pickup.x, room.pickup.z);
      this.interiors.push({ room, cols });
    }
    this.activities = new CampusActivities();
    this.scene.add(this.activities.root);
    this.player = new Player(this.physics, mats, this.wonho, atlanta.start.x, atlanta.start.z);
    this.player.yaw = atlanta.start.yaw;
    this.scene.add(this.player.object);
    for (const zone of this.zones) this.scene.add(zone.build.root);
    this.applyZone('atlanta', false);
    this.followSky = installSky(this.scene, this.renderer).follow;
    this.snapCamera();
    this.bindSettings();
    this.bindPicker();
    const saved = localStorage.getItem('nab-quality');
    this.applyQuality(saved === 'low' || saved === 'medium' || saved === 'high' ? saved : this.mobile ? 'medium' : 'high');
    this.onProgress(1, 'North Ave is open.');
    await frame();
    document.body.classList.add('playing');
    const loading = document.getElementById('loading');
    if (loading) {
      loading.style.transition = 'opacity .45s ease';
      loading.style.opacity = '0';
      window.setTimeout(() => {
        loading.hidden = true;
      }, 480);
    }
    window.setTimeout(() => document.getElementById('hint')?.classList.add('hide'), 9000);
    this.ready = true;
    this.publish();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  private bootZone(build: ZoneBuild): ZoneRuntime {
    const colliders = this.physics.addStatic(build.colliders);
    const cars = build.teslas.map((spawn) => {
      const custom = spawn.style === 'cyber' ? this.cyber?.root : spawn.style === 'sedan' ? this.sedan?.root : null;
      const car = new Tesla(this.physics, build.id, spawn, custom ? custom.clone(true) : null);
      build.root.add(car.root);
      return car;
    });
    return { build, cars, colliders };
  }

  private applyZone(id: ZoneId, teleport: { x: number; z: number; yaw: number } | false): void {
    this.zoneId = id;
    for (const zone of this.zones) {
      const on = zone.build.id === id;
      zone.build.root.visible = on;
      for (const col of zone.colliders) col.setEnabled(on);
      for (const car of zone.cars) {
        car.body.setEnabled(on);
        car.collider.setEnabled(on);
      }
    }
    const zone = this.active;
    this.fog.color.set(zone.build.fog);
    this.fitFog();
    this.scene.background = new Color(zone.build.fog);
    this.sun.color.set(zone.build.sun);
    if (teleport) {
      this.driven = null;
      this.player.setEnabled(true);
      this.player.teleport(teleport.x, teleport.z, teleport.yaw);
      this.camYaw = teleport.yaw;
      this.snapCamera();
    }
  }

  private get active(): ZoneRuntime {
    const zone = this.zones.find((z) => z.build.id === this.zoneId);
    if (!zone) throw new Error('Zone missing');
    return zone;
  }

  private lastError = '';

  private frame(): void {
    try {
      this.frameInner();
    } catch (err) {
      this.lastError = err instanceof Error ? `${err.message}\n${err.stack ?? ''}` : String(err);
      console.error(err);
      this.publish();
    }
  }

  private frameInner(): void {
    if (!this.ready) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const input = this.input.consume();
    if (input.moveX || input.moveY || input.lookX || input.lookY) {
      if (this.scripted) {
        this.scripted = false;
        this.fitFog();
      }
    }
    if (input.attackDown || input.actionDown || input.interactDown || input.moveY) this.audio.unlock();

    if (this.flight) {
      this.flight.t = (performance.now() - this.flight.started) / 1000;
      if (this.flight.t >= 2.6) {
        const flight = this.flight;
        this.flight = null;
        const overlay = document.getElementById('flight');
        if (overlay) overlay.hidden = true;
        this.applyZone(flight.dest, flight.arrive);
        this.chemicals.clear();
      }
      this.render(dt);
      this.publish();
      return;
    }

    const zone = this.active;
    const pos = this.driven ? this.driven.position() : this.player.position();
    let pad: ZoneBuild['gates'][number] | null = null;
    let padDist = Infinity;
    if (!this.driven && !this.pickerFrom) {
      for (const gate of zone.build.gates) {
        const d = Math.hypot(pos.x - gate.x, pos.z - gate.z);
        if (d < gate.radius && d < padDist) {
          pad = gate;
          padDist = d;
        }
      }
    }
    let near: Tesla | null = null;
    let nearD = Infinity;
    if (!this.driven && !pad) {
      for (const car of zone.cars) {
        const c = car.position();
        const d = Math.hypot(c.x - pos.x, c.z - pos.z);
        const reach = car.style === 'bus' ? 7.4 : 4.8;
        if (d < reach && d < nearD) {
          near = car;
          nearD = d;
        }
      }
    }
    const hereNow = pos;
    const door = this.insideId ? null : this.nearDoor(hereNow.x, hereNow.z);
    const npc = this.driven || this.insideId ? null : this.npcs.nearest(hereNow.x, hereNow.z, this.zoneId);
    if (input.actionDown && !this.pickerFrom && !this.insideId) {
      if (this.driven) this.exitCar();
      else if (near) this.enterCar(near);
    }
    if (input.interactDown && !this.pickerFrom) {
      if (this.insideId) {
        const room = this.interiors.find((item) => item.room.id === this.insideId);
        if (room) {
          this.insideId = null;
          this.player.teleport(room.room.outside.x, room.room.outside.z, room.room.outside.yaw);
          this.camYaw = room.room.outside.yaw;
        }
      } else if (npc && npc.dist < 4.1 && !pad && !door) this.say(this.npcs.talk(npc.index, hereNow.x, hereNow.z));
      else if (pad) this.openPicker(pad.airport);
      else if (door) {
        this.insideId = door.room.id;
        this.player.teleport(door.room.inside.x, door.room.inside.z, door.room.inside.yaw);
        this.camYaw = door.room.inside.yaw;
      } else if (this.activities && Math.hypot(hereNow.x - this.activities.kiosk.x, hereNow.z - this.activities.kiosk.z) < 3.6) {
        const started = this.activities.interact(hereNow.x, hereNow.z);
        if (started) this.say(started);
      } else if (!this.arsenal.collectNear(hereNow.x, hereNow.z)) {
        const spot = zone.build.spots.find((item) => Math.hypot(item.x - hereNow.x, item.z - hereNow.z) < 12);
        if (spot) {
          this.note = spot.line;
          this.noteT = 2.4;
        }
      }
    }
    if (input.cycleWeapon) this.arsenal.cycle();
    if (input.slot) this.arsenal.selectSlot(input.slot);
    this.noteT = Math.max(0, this.noteT - dt);

    const wish = this.wish(input.moveX, input.moveY);
    if (this.driven) {
      this.driven.preStep(dt, input.moveY, -input.moveX, input.brake || input.moveY < 0 && this.driven.speed > 2);
      for (const car of zone.cars) if (car !== this.driven) car.coast();
    } else {
      this.player.preStep(dt, wish.x, wish.z, input.sprint, input.jump);
      for (const car of zone.cars) car.coast();
    }
    const anim = this.player.mesh.update(dt, !this.driven && Math.hypot(wish.x, wish.z) > 0.1, input.sprint);
    if (input.attackDown && !this.driven) {
      const kind = this.arsenal.attack(anim.hand, this.camYaw, zone.cars);
      if (kind) {
        this.player.mesh.triggerThrow();
        if (kind === 'shot') this.audio.throwWhoosh();
        else {
          this.audio.splash();
          const aim = nose(this.camYaw);
          const shout = this.npcs.shock(anim.hand.x + aim.x * 1.2, anim.hand.z + aim.z * 1.2, 'melee');
          if (shout) this.say(shout);
        }
      }
    }
    const grabbed = this.driven ? null : this.arsenal.update(dt, hereNow.x, hereNow.z);
    if (grabbed) {
      this.note = `Picked up ${this.arsenal.label(grabbed)}`;
      this.noteT = 1.8;
    }
    this.physics.step();
    if (this.chemicals.consumeCollisions()) this.audio.splash();
    this.player.postStep();
    for (const car of zone.cars) car.sync();
    this.chemicals.update(dt);
    for (const hit of this.chemicals.drainImpacts()) {
      const shout = this.npcs.shock(hit.x, hit.z, hit.style);
      if (shout) this.say(shout);
    }
    const traffic = this.npcs.traffic(zone.cars);
    if (traffic) this.say(traffic);
    this.npcs.update(dt, hereNow.x, hereNow.z, this.zoneId, cullRadius(this.quality));
    zone.build.tick(dt);

    const camLim = this.driven ? { min: 7.2, max: 16 } : { min: 3.4, max: 10 };
    if (input.zoom) this.dist = clamp(this.dist + input.zoom * 0.45, camLim.min, camLim.max);
    this.dist = clamp(this.dist, camLim.min, camLim.max);
    const sprinting = !this.driven && this.player.speed > 11;
    const aiming = input.aim && !this.driven;
    const targetFov = aiming ? 48 : sprinting ? 70 : this.driven ? 66 : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-8 * dt));
      this.camera.updateProjectionMatrix();
    }
    const reticle = document.getElementById('reticle');
    if (reticle) reticle.hidden = !aiming;
    if (input.lookX || input.lookY) {
      this.camYaw -= input.lookX * 0.0023;
      this.pitch = clamp(this.pitch + input.lookY * 0.0018, 0.12, 1.2);
    } else if (this.driven) {
      this.camYaw = dampAngle(this.camYaw, this.driven.yaw, 2.4, dt);
    }
    this.audio.setEngine(this.driven ? this.driven.speed : 0, !!this.driven);
    this.render(dt);
    const here = this.driven ? this.driven.position() : this.player.position();
    if (this.activities) {
      for (const toast of this.activities.update(dt, here.x, here.z)) this.say(toast);
      const buzz = document.getElementById('buzz-points');
      if (buzz) buzz.textContent = String(this.activities.buzz);
      const mission = document.getElementById('mission-hud');
      const missionText = this.activities.missionLabel();
      if (mission) {
        mission.hidden = !missionText;
        if (missionText) mission.textContent = missionText;
      }
      const wpHud = document.getElementById('waypoint-hud');
      const wp = this.activities.waypoint;
      if (wpHud) {
        wpHud.hidden = !wp;
        if (wp) {
          const dist = Math.hypot(wp.x - here.x, wp.z - here.z);
          const num = wpHud.querySelector('b');
          if (num) num.textContent = `${Math.round(dist)} m`;
        }
      }
    }
    const pickup = !this.driven && !this.insideId ? this.arsenal.nearby(here.x, here.z) : null;
    const vehicleName = this.driven?.style === 'bus' ? 'Stinger Bus' : 'Tesla';
    const nearName = near?.style === 'bus' ? 'Stinger Bus' : 'Tesla';
    const kioskLine = !this.driven && !this.insideId && this.activities ? this.activities.prompt(here.x, here.z) : null;
    const prompt: Prompt = this.noteT > 0
      ? { kind: 'board', text: this.note }
      : this.insideId
        ? { kind: 'board', text: 'Press Q / Tap Q to exit' }
        : door
          ? { kind: 'board', text: `Press Q / Tap Q to enter ${door.room.name}` }
          : npc
            ? { kind: 'board', text: `Press Q / Tap Q to talk · ${npc.role}` }
            : pad
            ? { kind: 'board', text: 'Press Q / Tap Q — Choose a flight' }
            : pickup
              ? { kind: 'board', text: `Press Q / Tap Q to pick up ${this.arsenal.label(pickup)}` }
              : this.driven
              ? { kind: 'exit', label: vehicleName }
              : near
                ? { kind: 'drive', label: nearName }
                : kioskLine
                  ? { kind: 'board', text: kioskLine }
                  : { kind: 'none' };
    this.hud.update({
      x: here.x,
      z: here.z,
      yaw: this.driven ? this.driven.yaw : this.player.yaw,
      camYaw: this.camYaw,
      driving: !!this.driven,
      speed: this.driven ? this.driven.speed : this.player.speed,
      prompt,
      district: zone.build.districtAt(here.x, here.z),
      roads: zone.build.roads,
      plots: zone.build.plots,
      markers: zone.build.markers,
      cars: zone.cars.map((c) => {
        const p = c.position();
        return { x: p.x, z: p.z, yaw: c.yaw };
      }),
      waypoint: this.activities?.waypoint ?? null,
    });
    this.publish();
  }

  private openPicker(from: AirportId): void {
    const picker = document.getElementById('picker');
    const title = document.getElementById('picker-from');
    const options = document.getElementById('picker-options');
    if (!picker || !options) return;
    this.pickerFrom = from;
    if (title) title.textContent = AIRPORTS[from].code;
    options.replaceChildren();
    for (const dest of otherAirports(from)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.airport = dest.id;
      btn.innerHTML = `<b>${dest.code}</b><span>${dest.title}</span>`;
      options.appendChild(btn);
    }
    picker.hidden = false;
  }

  private closePicker(): void {
    this.pickerFrom = null;
    const picker = document.getElementById('picker');
    if (picker) picker.hidden = true;
  }

  private chooseDestination(id: AirportId): void {
    if (!this.pickerFrom || id === this.pickerFrom) return;
    const from = this.pickerFrom;
    this.closePicker();
    this.startFlight(from, id);
  }

  private startFlight(from: AirportId, to: AirportId): void {
    if (this.driven) this.exitCar();
    const origin = AIRPORTS[from];
    const dest = AIRPORTS[to];
    const fromEl = document.getElementById('flight-from');
    const toEl = document.getElementById('flight-to');
    const city = document.getElementById('flight-city');
    if (fromEl) fromEl.textContent = origin.code;
    if (toEl) toEl.textContent = dest.code;
    if (city) city.textContent = dest.title;
    const overlay = document.getElementById('flight');
    if (overlay) overlay.hidden = false;
    this.flight = { t: 0, started: performance.now(), dest: dest.zone, arrive: dest.arrive };
  }

  private bindPicker(): void {
    const picker = document.getElementById('picker');
    const options = document.getElementById('picker-options');
    document.getElementById('picker-cancel')?.addEventListener('click', () => this.closePicker());
    options?.addEventListener('click', (event) => {
      const btn = (event.target as HTMLElement).closest('button');
      const id = btn?.dataset.airport as AirportId | undefined;
      if (id && id in AIRPORTS) this.chooseDestination(id);
    });
    window.addEventListener('keydown', (event) => {
      if (!this.pickerFrom || picker?.hidden) return;
      const choices = otherAirports(this.pickerFrom);
      if (event.code === 'Digit1' || event.code === 'Numpad1') this.chooseDestination(choices[0].id);
      if ((event.code === 'Digit2' || event.code === 'Numpad2') && choices[1]) this.chooseDestination(choices[1].id);
      if (event.code === 'Escape') this.closePicker();
    });
  }

  private enterCar(car: Tesla): void {
    this.driven = car;
    this.player.setEnabled(false);
    this.dist = 9.2;
  }

  private exitCar(): void {
    const car = this.driven;
    if (!car) return;
    const p = car.position();
    const fx = -Math.sin(car.yaw);
    const fz = -Math.cos(car.yaw);
    this.player.setEnabled(true);
    this.player.teleport(p.x - fz * 2.3, p.z + fx * 2.3, car.yaw);
    this.driven = null;
    this.dist = 5.4;
  }

  private wish(moveX: number, moveY: number): { x: number; z: number } {
    const dir = nose(this.camYaw);
    const rx = -dir.z;
    const rz = dir.x;
    return { x: dir.x * moveY + rx * moveX, z: dir.z * moveY + rz * moveX };
  }

  private render(dt: number): void {
    if (FEATURE_ATLANTA_REGION && this.zoneId === 'atlanta' && this.ready) {
      const wet = this.driven ? this.driven.position() : this.player.position();
      const bank = pullFromRiver(wet.x, wet.z);
      if (bank) {
        if (this.driven) this.driven.place(bank.x, bank.z);
        else this.player.teleport(bank.x, bank.z);
        this.note = 'The current is too strong to cross';
        this.noteT = Math.max(this.noteT, 0.9);
      }
    }
    const focus = this.focus();
    this.sun.position.set(focus.x - 48, focus.y + 82, focus.z + 36);
    this.sun.target.position.set(focus.x, focus.y, focus.z);
    this.sun.target.updateMatrixWorld();
    if (!this.scripted) this.followCamera(dt, focus);
    this.followSky(this.camera.position.x, this.camera.position.y, this.camera.position.z);
    const here = this.driven ? this.driven.position() : this.player.position();
    const atlanta = this.zones.find((z) => z.build.id === 'atlanta');
    const tilesOn = this.zoneId === 'atlanta' && inCore(here.x, here.z);
    this.tiles.update(this.camera, this.renderer, tilesOn);
    if (atlanta) atlanta.build.core.visible = !(tilesOn && this.tiles.covering);
    if (this.scripted) {
      this.fog.near = FEATURE_ATLANTA_REGION ? 900 : 2800;
      this.fog.far = FEATURE_ATLANTA_REGION ? 2800 : 8000;
      revealZone(this.active.build.root);
    } else {
      cullZone(this.active.build.root, here.x, here.z, this.quality);
    }
    this.updateInteriors(here.x, here.z);
    this.renderer.render(this.scene, this.camera);
  }

  private focus(): Vector3 {
    if (this.driven) {
      const p = this.driven['body'].translation();
      return new Vector3(p.x, p.y, p.z);
    }
    const p = this.player.position();
    return new Vector3(p.x, p.y, p.z);
  }

  private followCamera(dt: number, _focus: Vector3): void {
    const k = 1 - Math.exp(-8 * dt);
    this.placeCamera(this.camPos.lengthSq() < 1 ? 1 : k);
  }

  private snapCamera(): void {
    this.placeCamera(1);
  }

  /** Third-person only: 4.5–6 m behind Wonho, about 2.4 m above his feet, over the right shoulder. */
  private placeCamera(blend: number): void {
    const foot = !this.driven;
    if (foot) this.player.object.visible = true;
    const min = foot ? 3.4 : 7.2;
    this.dist = clamp(this.dist, min, foot ? 10 : 16);
    const anchor = foot ? this.player.object.position : this.driven!.root.position;
    const yaw = this.camYaw;
    const backX = Math.sin(yaw);
    const backZ = Math.cos(yaw);
    const sideX = Math.cos(yaw);
    const sideZ = -Math.sin(yaw);
    const shoulder = foot ? 0.78 : 0.2;
    this.camDesired.set(
      anchor.x + backX * this.dist + sideX * shoulder,
      anchor.y + (foot ? 2.45 : 2.15),
      anchor.z + backZ * this.dist + sideZ * shoulder,
    );
    const aim = nose(yaw);
    const lead = foot ? 0.85 : 3.6;
    this.look.set(
      anchor.x + aim.x * lead + sideX * 0.15,
      anchor.y + (foot ? 3.6 : 0.95),
      anchor.z + aim.z * lead + sideZ * 0.15,
    );
    this.camHead.set(anchor.x, anchor.y + (foot ? 1.35 : 1.1), anchor.z);
    this.camDesired.sub(this.camHead);
    const len = this.camDesired.length() || 1;
    this.camDesired.multiplyScalar(1 / len);
    this.ray.set(this.camHead, this.camDesired);
    this.ray.far = len;
    const hits = this.ray.intersectObject(this.active.build.root, true);
    const hit = hits.find((h) => h.distance > 0.8);
    const pull = hit ? Math.max(min, Math.min(len, hit.distance - 0.35)) : len;
    this.camDesired.copy(this.camHead).addScaledVector(this.ray.ray.direction, pull);
    this.camPos.lerp(this.camDesired, blend);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  private resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private bindSettings(): void {
    const modal = document.getElementById('settings');
    const open = document.getElementById('btn-settings');
    const close = document.getElementById('settings-close');
    const form = document.getElementById('settings-card') as HTMLFormElement | null;
    const toggle = document.getElementById('tiles-toggle') as HTMLInputElement | null;
    const keyInput = document.getElementById('tiles-key') as HTMLInputElement | null;
    const status = document.getElementById('tiles-status');
    const params = new URLSearchParams(location.search);
    const stored = localStorage.getItem('nab-maps-key') || import.meta.env.VITE_GOOGLE_MAPS_API_KEY || params.get('key') || '';
    const enabled = (localStorage.getItem('nab-tiles') === '1' || params.get('tiles') === '1') && !!stored;
    if (keyInput) keyInput.value = stored;
    if (toggle) toggle.checked = enabled;
    if (enabled) void this.tiles.setEnabled(stored, this.mobile).then(() => status && (status.textContent = this.tiles.status));
    open?.addEventListener('click', () => {
      if (modal) modal.hidden = false;
      if (status) status.textContent = this.tiles.status;
    });
    close?.addEventListener('click', () => {
      if (modal) modal.hidden = true;
    });
    const gfx = document.getElementById('gfx-quality');
    gfx?.addEventListener('change', () => {
      const value = (gfx as HTMLSelectElement).value;
      if (value === 'low' || value === 'medium' || value === 'high') this.applyQuality(value);
    });
    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const key = keyInput?.value.trim() ?? '';
      const on = !!toggle?.checked && key.length > 0;
      localStorage.setItem('nab-maps-key', key);
      localStorage.setItem('nab-tiles', on ? '1' : '0');
      void this.tiles.setEnabled(on ? key : '', this.mobile).then(() => {
        if (status) status.textContent = on ? this.tiles.status : 'Offline stylized Atlanta.';
      });
      if (modal) modal.hidden = true;
    });
  }

  private nearDoor(x: number, z: number): { room: InteriorRoom } | null {
    let best: { room: InteriorRoom } | null = null;
    let dist = 4.2;
    for (const item of this.interiors) {
      if (item.room.zone !== this.zoneId) continue;
      const d = Math.hypot(item.room.door.x - x, item.room.door.z - z);
      if (d < dist) {
        dist = d;
        best = item;
      }
    }
    return best;
  }

  private updateInteriors(x: number, z: number): void {
    for (const item of this.interiors) {
      const inside = this.insideId === item.room.id;
      const near = Math.hypot(item.room.door.x - x, item.room.door.z - z) < 46;
      const show = item.room.zone === this.zoneId && (inside || near);
      item.room.root.visible = show;
      for (const col of item.cols) col.setEnabled(show);
    }
  }

  private applyQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const dprCap = quality === 'low' ? 1 : quality === 'medium' ? (this.mobile ? 1.25 : 1.5) : Math.min(window.devicePixelRatio || 1, this.mobile ? 1.5 : 2);
    this.renderer.setPixelRatio(dprCap);
    const shadow = quality === 'low' ? 512 : quality === 'medium' ? 1024 : this.mobile ? 1024 : 2048;
    this.sun.shadow.mapSize.set(shadow, shadow);
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose();
      this.sun.shadow.map = null;
    }
    const select = document.getElementById('gfx-quality') as HTMLSelectElement | null;
    if (select) select.value = quality;
    localStorage.setItem('nab-quality', quality);
    this.fitFog();
    this.resize();
  }

  private fitFog(): void {
    const far = FEATURE_ATLANTA_REGION
      ? this.quality === 'low'
        ? 480
        : this.quality === 'medium'
          ? 900
          : 1700
      : this.quality === 'low'
        ? 190
        : this.quality === 'medium'
          ? 330
          : 500;
    this.fog.near = far * 0.4;
    this.fog.far = far;
  }

  private say(text: string): void {
    const el = document.getElementById('toast');
    if (!el) return;
    const split = text.indexOf(':');
    el.innerHTML = split > 0 ? `<b>${text.slice(0, split)}</b> ${text.slice(split + 1).trim()}` : text;
    el.hidden = false;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      el.hidden = true;
    }, 3200);
  }

  private nearestAirport(): AirportId {
    const pos = this.player.position();
    let best: AirportId = 'sjc';
    let dist = Infinity;
    for (const gate of this.active.build.gates) {
      const d = Math.hypot(pos.x - gate.x, pos.z - gate.z);
      if (d < dist) {
        dist = d;
        best = gate.airport;
      }
    }
    return best;
  }

  private publish(): void {
    const api = {
      ready: this.ready,
      zone: this.zoneId,
      pos: () => (this.driven ? { ...this.driven.position(), y: 0 } : this.player.position()),
      teleport: (x: number, z: number, yaw?: number) => {
        if (this.driven) this.exitCar();
        this.player.teleport(x, z, yaw);
        if (yaw !== undefined) this.camYaw = yaw;
        this.snapCamera();
      },
      shot: (px: number, py: number, pz: number, lx: number, ly: number, lz: number) => {
        this.scripted = true;
        this.camera.position.set(px, py, pz);
        this.camera.lookAt(lx, ly, lz);
        this.camPos.copy(this.camera.position);
        this.look.set(lx, ly, lz);
      },
      weapon: () => this.arsenal.equipped,
      view: () => ({
        cam: { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z },
        player: { x: this.player.object.position.x, y: this.player.object.position.y, z: this.player.object.position.z },
        visible: this.player.object.visible,
        dist: this.dist,
      }),
      stats: () => ({ calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles }),
      audit: () => lastRoadAudit,
      doors: () => this.interiors.map((item) => ({ id: item.room.id, name: item.room.name, zone: item.room.zone, door: item.room.door, inside: item.room.inside })),
      pads: () => this.zones.flatMap((zone) => zone.build.gates.map((gate) => ({ ...gate, zone: zone.build.id }))),
      markers: () => this.zones.flatMap((zone) => zone.build.markers.map((marker) => ({ ...marker, zone: zone.build.id }))),
      flyTo: (code: string) => {
        const dest = (Object.keys(AIRPORTS) as AirportId[]).find((id) => AIRPORTS[id].code === code.toUpperCase());
        if (!dest) return;
        const from = this.zoneId === 'atlanta' ? 'atl' : this.nearestAirport();
        if (from !== dest) this.startFlight(from, dest);
      },
      flightT: this.flight?.t ?? null,
      error: this.lastError,
      waypoint: () => this.activities?.waypoint ?? null,
      buzz: () => this.activities?.buzz ?? 0,
      discovered: () => (this.activities ? [...this.activities.found] : []),
      landmarkTotal: () => this.activities?.total ?? 0,
      cars: () => this.active.cars.map((car) => ({ ...car.position(), style: car.style, yaw: car.yaw })),
      driving: () => !!this.driven,
      plots: () => this.active.build.plots.map((plot) => ({ ...plot })),
      guideOpen: () => document.getElementById('controls-guide')?.hidden === false,
      mapOpen: () => this.hud.mapOpen,
    };
    (window as unknown as { __NAB: typeof api }).__NAB = api;
  }
}

function frame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}
