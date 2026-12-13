import { Box3, Group, Object3D, AnimationMixer, type AnimationClip } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type Manifest = {
  wonho?: string | null;
  teslaSedan?: string | null;
  teslaCyber?: string | null;
};

export async function loadManifest(): Promise<Manifest> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}models/manifest.json`);
    if (!res.ok) return {};
    return (await res.json()) as Manifest;
  } catch {
    return {};
  }
}

export type LoadedModel = { root: Object3D; clips: AnimationClip[] };

export async function loadModel(file: string | null | undefined): Promise<LoadedModel | null> {
  if (!file) return null;
  try {
    const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/${file}`);
    const root = gltf.scene;
    fitHeight(root, 1.8);
    return { root, clips: gltf.animations ?? [] };
  } catch {
    return null;
  }
}

export function fitHeight(root: Object3D, height: number): void {
  const box = new Box3().setFromObject(root);
  const h = Math.max(0.001, box.max.y - box.min.y);
  const s = height / h;
  root.scale.setScalar(s);
  root.position.x = -((box.min.x + box.max.x) / 2) * s;
  root.position.z = -((box.min.z + box.max.z) / 2) * s;
  root.position.y = -box.min.y * s;
}

export function mixerFor(root: Object3D, clips: AnimationClip[]): AnimationMixer | null {
  if (!clips.length) return null;
  return new AnimationMixer(root);
}

export function cloneModel(root: Object3D): Object3D {
  return root.clone(true);
}

export { Group };
