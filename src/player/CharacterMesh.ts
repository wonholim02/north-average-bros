import { AnimationMixer, Group, Mesh, MeshLambertMaterial, SphereGeometry, CylinderGeometry, Object3D, Vector3, type AnimationAction, type Material } from 'three';
import type { MaterialLib } from '../core/Materials';
import type { LoadedModel } from '../core/AssetLoader';

export class CharacterMesh {
  readonly root = new Group();
  private mixer: AnimationMixer | null = null;
  private actions = new Map<string, AnimationAction>();
  private procedural: Group | null = null;
  private limbs: {
    armL: Group;
    armR: Group;
    legL: Group;
    legR: Group;
    torso: Group;
  } | null = null;
  private hand: Object3D | null = null;
  private throwT = -1;
  private phase = 0;
  private released = false;

  constructor(mats: MaterialLib, model: LoadedModel | null) {
    if (model) {
      const rig = model.root;
      rig.rotation.y = Math.PI;
      this.root.add(rig);
      if (model.clips.length) {
        this.mixer = new AnimationMixer(rig);
        for (const clip of model.clips) {
          this.actions.set(clip.name.toLowerCase(), this.mixer.clipAction(clip));
        }
        this.play('idle');
      }
      this.hand = rig.getObjectByName('RightHand') ?? rig.getObjectByName('mixamorigRightHand') ?? rig;
    } else {
      this.procedural = this.build(mats);
      this.root.add(this.procedural);
    }
  }

  triggerThrow(): void {
    if (this.throwT >= 0) return;
    this.throwT = 0;
    this.released = false;
    this.play('throw');
  }

  update(dt: number, moving: boolean, sprint: boolean): { release: boolean; hand: Vector3 } {
    this.mixer?.update(dt);
    const hand = new Vector3();
    let release = false;
    if (this.throwT >= 0) {
      this.throwT += dt;
      if (!this.released && this.throwT >= 0.22) {
        this.released = true;
        release = true;
      }
      if (this.throwT > 0.55) {
        this.throwT = -1;
        this.play(moving ? (sprint ? 'run' : 'walk') : 'idle');
      }
    } else if (moving) {
      this.play(sprint ? 'run' : 'walk');
    } else {
      this.play('idle');
    }
    if (this.limbs && this.procedural) {
      const speed = sprint ? 12 : 7.5;
      this.phase += dt * (moving ? speed : 2);
      const amp = this.throwT >= 0 ? 0.2 : moving ? (sprint ? 0.9 : 0.55) : 0.04;
      const s = Math.sin(this.phase);
      this.limbs.legL.rotation.x = s * amp;
      this.limbs.legR.rotation.x = -s * amp;
      this.limbs.armL.rotation.x = -s * amp * 0.8;
      if (this.throwT < 0) this.limbs.armR.rotation.x = s * amp * 0.8;
      else {
        const t = this.throwT / 0.55;
        this.limbs.armR.rotation.x = t < 0.4 ? -1.4 * (t / 0.4) : -1.4 + 2.4 * ((t - 0.4) / 0.6);
      }
      this.limbs.torso.rotation.x = moving ? 0.08 : Math.sin(this.phase) * 0.02;
      this.limbs.torso.position.y = 0.9 + Math.sin(this.phase * 2) * (moving ? 0.025 : 0.006);
    }
    (this.hand ?? this.root).getWorldPosition(hand);
    if (!this.hand) hand.y += 1.35;
    return { release, hand };
  }

  private current = '';
  private play(name: string): void {
    if (!this.mixer || this.current === name) return;
    const next = this.actions.get(name) ?? this.actions.get('idle') ?? [...this.actions.values()][0];
    if (!next) return;
    const prev = this.actions.get(this.current);
    next.reset().fadeIn(0.15).play();
    prev?.fadeOut(0.15);
    this.current = name;
  }

  private build(mats: MaterialLib): Group {
    const g = new Group();
    const jeans = new MeshLambertMaterial({ color: 0x3c4c66 });
    const shoes = new MeshLambertMaterial({ color: 0x1a1816 });
    const hang = (r: number, len: number, mat: Material) => {
      const mesh = new Mesh(new CylinderGeometry(r, r * 0.9, len, 8), mat);
      mesh.position.y = -len / 2;
      mesh.castShadow = true;
      return mesh;
    };
    const torso = new Group();
    torso.position.y = 0.9;
    const chest = new Mesh(new CylinderGeometry(0.22, 0.2, 0.5, 10), mats.cloth);
    chest.position.y = 0.28;
    chest.castShadow = true;
    const stripe = new Mesh(new CylinderGeometry(0.225, 0.205, 0.07, 10), mats.gold);
    stripe.position.y = 0.16;
    torso.add(chest, stripe);
    const neck = new Group();
    neck.position.y = 0.54;
    const head = new Mesh(new SphereGeometry(0.15, 12, 10), mats.skin);
    head.position.y = 0.16;
    head.scale.set(1, 1.05, 1);
    head.castShadow = true;
    const hair = new Mesh(new SphereGeometry(0.155, 12, 8), mats.hair);
    hair.scale.set(1.02, 0.62, 1.04);
    hair.position.y = 0.24;
    const eyeL = new Mesh(new SphereGeometry(0.018, 6, 6), mats.hair);
    eyeL.position.set(-0.05, 0.17, -0.13);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.05;
    neck.add(head, hair, eyeL, eyeR);
    torso.add(neck);

    const arm = (side: number, skin: boolean) => {
      const shoulder = new Group();
      shoulder.position.set(side * 0.28, 0.42, 0);
      const upperLen = 0.26;
      shoulder.add(hang(0.055, upperLen, mats.cloth));
      const elbow = new Group();
      elbow.position.y = -upperLen;
      const lowerLen = 0.24;
      elbow.add(hang(0.048, lowerLen, skin ? mats.skin : mats.cloth));
      const hand = new Object3D();
      hand.position.y = -lowerLen;
      elbow.add(hand);
      shoulder.add(elbow);
      return { shoulder, hand };
    };
    const left = arm(-1, false);
    const right = arm(1, true);
    torso.add(left.shoulder, right.shoulder);
    this.hand = right.hand;

    const hip = new Group();
    hip.position.y = 0.9;
    const pelvis = new Mesh(new CylinderGeometry(0.18, 0.19, 0.16, 8), mats.cloth);
    pelvis.position.y = -0.02;
    hip.add(pelvis);
    const leg = (side: number) => {
      const pivot = new Group();
      pivot.position.set(side * 0.1, -0.08, 0);
      const len = 0.72;
      pivot.add(hang(0.075, len, jeans));
      const shoe = new Mesh(new CylinderGeometry(0.075, 0.085, 0.08, 6), shoes);
      shoe.position.y = -len - 0.02;
      pivot.add(shoe);
      return pivot;
    };
    const legL = leg(-1);
    const legR = leg(1);
    hip.add(legL, legR);
    g.add(hip, torso);
    this.limbs = { armL: left.shoulder, armR: right.shoulder, legL, legR, torso };
    return g;
  }
}
