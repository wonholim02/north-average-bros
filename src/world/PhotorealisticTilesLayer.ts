import { Matrix4, Raycaster, Vector3, type Camera, type Scene, type WebGLRenderer } from 'three';
import { ORIGIN } from '../core/Coordinates';

type Tiles = {
  group: { matrix: Matrix4; matrixAutoUpdate: boolean; visible: boolean; updateMatrixWorld: (force?: boolean) => void };
  errorTarget: number;
  setCamera: (camera: Camera) => void;
  setResolutionFromRenderer: (camera: Camera, renderer: WebGLRenderer) => void;
  update: () => void;
  dispose: () => void;
  addEventListener: (name: string, cb: (event: { error?: Error }) => void) => void;
  getAttributions?: (target?: { type: string; value: string }[]) => { type: string; value: string }[];
};

/**
 * Optional Google Photorealistic 3D Tiles, anchored to Tech Tower.
 * With no API key this stays dormant and never touches the network.
 */
export class PhotorealisticTilesLayer {
  private tiles: Tiles | null = null;
  private key = '';
  private models = 0;
  private aligned = false;
  private failed = false;
  private credit: HTMLElement;
  status = 'Offline stylized Atlanta.';
  readonly ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 900);

  constructor(private readonly scene: Scene) {
    this.credit = document.createElement('div');
    this.credit.id = 'tiles-credit';
    document.body.appendChild(this.credit);
  }

  get covering(): boolean {
    return !!this.tiles && this.models > 1 && this.aligned && !this.failed;
  }

  async setEnabled(key: string, mobile: boolean): Promise<void> {
    if (key === this.key && (key ? !!this.tiles : !this.tiles)) return;
    this.disposeTiles();
    this.key = key;
    if (!key) {
      this.status = 'Offline stylized Atlanta.';
      return;
    }
    try {
      const threeMod = await import('3d-tiles-renderer/three');
      const plugins = await import('3d-tiles-renderer/plugins');
      const tiles = new threeMod.TilesRenderer() as unknown as Tiles;
      tiles.errorTarget = mobile ? 28 : 16;
      const auth = new plugins.GoogleCloudAuthPlugin({ apiToken: key, autoRefreshToken: true, useRecommendedSettings: true });
      const gltf = new plugins.GLTFExtensionsPlugin({});
      (tiles as unknown as { registerPlugin: (p: object) => void }).registerPlugin(auth);
      (tiles as unknown as { registerPlugin: (p: object) => void }).registerPlugin(gltf);
      const lat = (ORIGIN.lat * Math.PI) / 180;
      const lon = (ORIGIN.lng * Math.PI) / 180;
      const enu = new Matrix4();
      threeMod.WGS84_ELLIPSOID.getEastNorthUpFrame(lat, lon, 295, enu);
      const axis = new Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);
      tiles.group.matrix.copy(axis).multiply(enu.clone().invert());
      tiles.group.matrixAutoUpdate = false;
      tiles.group.updateMatrixWorld(true);
      tiles.addEventListener('load-model', () => {
        this.models += 1;
      });
      tiles.addEventListener('load-error', () => {
        this.failed = true;
        this.status = 'Tiles failed to load. Stylized campus stays on.';
      });
      this.tiles = tiles;
      this.scene.add(tiles.group as unknown as import('three').Object3D);
      this.status = 'Streaming Photorealistic 3D Tiles…';
    } catch (err) {
      this.failed = true;
      this.status = err instanceof Error ? err.message : 'Tiles unavailable.';
      this.disposeTiles();
    }
  }

  update(camera: Camera, renderer: WebGLRenderer, active: boolean): void {
    const tiles = this.tiles;
    if (!tiles) {
      this.credit.textContent = '';
      return;
    }
    const group = tiles.group as unknown as import('three').Object3D;
    group.visible = active && !this.failed;
    if (!active || this.failed) return;
    try {
      tiles.setCamera(camera);
      tiles.setResolutionFromRenderer(camera, renderer);
      tiles.update();
      if (!this.aligned && this.models > 1) this.align(group);
      const notes = tiles.getAttributions?.() ?? [];
      const text = notes.map((n) => n.value).filter(Boolean).join(' · ');
      this.credit.textContent = text || 'Photorealistic 3D Tiles © Google';
      if (this.aligned) this.status = 'Photorealistic tiles on. Core campus visuals step aside.';
    } catch {
      this.failed = true;
      group.visible = false;
      this.status = 'Tiles stopped. Stylized campus stays on.';
    }
  }

  private align(group: import('three').Object3D): void {
    this.ray.set(new Vector3(0, 500, 0), new Vector3(0, -1, 0));
    const hits = this.ray.intersectObject(group, true);
    if (!hits.length) return;
    const shift = new Matrix4().makeTranslation(0, -hits[0].point.y, 0);
    (group as unknown as { matrix: Matrix4 }).matrix.premultiply(shift);
    group.updateMatrixWorld(true);
    this.aligned = true;
  }

  private disposeTiles(): void {
    if (!this.tiles) return;
    this.scene.remove(this.tiles.group as unknown as import('three').Object3D);
    try {
      this.tiles.dispose();
    } catch {
      /* already gone */
    }
    this.tiles = null;
    this.models = 0;
    this.aligned = false;
    this.failed = false;
    this.credit.textContent = '';
  }
}
