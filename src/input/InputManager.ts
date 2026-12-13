export type FrameInput = {
  moveX: number;
  moveY: number;
  lookX: number;
  lookY: number;
  attackDown: boolean;
  actionDown: boolean;
  interactDown: boolean;
  cycleWeapon: boolean;
  slot: number | null;
  sprint: boolean;
  brake: boolean;
  jump: boolean;
  aim: boolean;
  zoom: number;
};

export class InputManager {
  private keys = new Set<string>();
  private lookX = 0;
  private lookY = 0;
  private attackEdge = false;
  private actionEdge = false;
  private interactEdge = false;
  private cycleEdge = false;
  private slot: number | null = null;
  private zoom = 0;
  private jumpEdge = false;
  private buttons = 0;
  private dragLook = false;
  private pressMoved = false;
  private dpadX = 0;
  private dpadY = 0;
  private lookId = -1;
  private lastPX = 0;
  private lastPY = 0;
  private stickX = 0;
  private stickY = 0;
  private dragging = false;
  private pointerId = -1;
  private coarse: boolean;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.coarse = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900;
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        if (!this.blocked()) this.cycleEdge = true;
        return;
      }
      if (this.blocked()) return;
      this.keys.add(e.code);
      if (e.code === 'KeyE' && !e.repeat) this.actionEdge = true;
      if (e.code === 'KeyQ' && !e.repeat) this.interactEdge = true;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) this.jumpEdge = true;
      }
      if (e.code.startsWith('Digit')) {
        const n = Number(e.code.slice(5));
        if (n >= 1 && n <= 5) this.slot = n;
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      if (this.blocked()) return;
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        this.lookId = e.pointerId;
        this.lastPX = e.clientX;
        this.lastPY = e.clientY;
        return;
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookId) return;
      this.lookX += e.clientX - this.lastPX;
      this.lookY += e.clientY - this.lastPY;
      this.lastPX = e.clientX;
      this.lastPY = e.clientY;
    });
    const endLook = (e: PointerEvent) => {
      if (e.pointerId === this.lookId) this.lookId = -1;
    };
    canvas.addEventListener('pointerup', endLook);
    canvas.addEventListener('pointercancel', endLook);
    canvas.addEventListener('mousedown', (e) => {
      if (this.blocked()) return;
      this.buttons |= 1 << e.button;
      const locked = document.pointerLockElement === canvas;
      if (e.button === 0) {
        this.pressMoved = false;
        if (locked) this.attackEdge = true;
        else {
          this.dragLook = true;
          const lock = canvas.requestPointerLock() as void | Promise<void>;
          void Promise.resolve(lock).catch(() => undefined);
        }
      }
      if (e.button === 2) this.dragLook = !locked;
    });
    window.addEventListener('mouseup', (e) => {
      this.buttons &= ~(1 << e.button);
      if (e.button === 0 && document.pointerLockElement !== canvas && !this.pressMoved && !this.blocked()) this.attackEdge = true;
      if ((this.buttons & 5) === 0) this.dragLook = false;
      if (e.button === 2) this.dragging = false;
    });
    window.addEventListener('mousemove', (e) => {
      if (this.blocked()) return;
      if (Math.abs(e.movementX) + Math.abs(e.movementY) > 0) this.pressMoved = true;
      if (document.pointerLockElement === canvas || this.dragLook || this.dragging) {
        this.lookX += e.movementX;
        this.lookY += e.movementY;
      }
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        this.zoom += Math.sign(e.deltaY);
        e.preventDefault();
      },
      { passive: false },
    );
    document.body.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    this.bindDpad();
    this.bindButton('btn-attack', () => {
      this.attackEdge = true;
    });
    this.bindButton('btn-enter', () => {
      this.actionEdge = true;
    });
    this.bindButton('btn-interact', () => {
      this.interactEdge = true;
    });
    window.addEventListener('resize', () => {
      this.coarse = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900;
      document.body.classList.toggle('coarse', this.coarse);
    });
    document.body.classList.toggle('coarse', this.coarse);
  }

  get touch(): boolean {
    return this.coarse;
  }

  consume(): FrameInput {
    if (this.blocked()) {
      this.lookX = 0;
      this.lookY = 0;
      this.attackEdge = false;
      this.actionEdge = false;
      this.interactEdge = false;
      this.cycleEdge = false;
      this.slot = null;
      this.zoom = 0;
      this.jumpEdge = false;
      return {
        moveX: 0, moveY: 0, lookX: 0, lookY: 0, attackDown: false, actionDown: false,
        interactDown: false, cycleWeapon: false, slot: null, sprint: false, brake: false, jump: false, aim: false, zoom: 0,
      };
    }
    let x = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    let y = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
    if (this.dpadX || this.dpadY) {
      x = this.dpadX;
      y = this.dpadY;
    } else if (this.stickX || this.stickY) {
      x = this.stickX;
      y = this.stickY;
    }
    const frame: FrameInput = {
      moveX: x,
      moveY: y,
      lookX: this.lookX,
      lookY: this.lookY,
      attackDown: this.attackEdge,
      actionDown: this.actionEdge,
      interactDown: this.interactEdge,
      cycleWeapon: this.cycleEdge,
      slot: this.slot,
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || Math.hypot(x, y) > 0.9,
      brake: this.keys.has('Space'),
      jump: this.jumpEdge,
      aim: this.keys.has('KeyF') || (document.pointerLockElement === this.canvas && (this.buttons & 2) !== 0),
      zoom: this.zoom,
    };
    this.lookX = 0;
    this.lookY = 0;
    this.attackEdge = false;
    this.actionEdge = false;
    this.interactEdge = false;
    this.cycleEdge = false;
    this.slot = null;
    this.zoom = 0;
    this.jumpEdge = false;
    return frame;
  }

  private blocked(): boolean {
    const settings = document.getElementById('settings');
    const picker = document.getElementById('picker');
    const campusMap = document.getElementById('campus-map');
    const guide = document.getElementById('controls-guide');
    return !settings?.hidden || !picker?.hidden || !campusMap?.hidden || !guide?.hidden;
  }

  private bindButton(id: string, fn: () => void): void {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      fn();
    });
  }

  private bindDpad(): void {
    const pad = document.getElementById('dpad');
    if (!pad) return;
    pad.querySelectorAll('button').forEach((btn) => {
      const dir = btn.getAttribute('data-dir');
      const value = Number(btn.getAttribute('data-v'));
      const down = (event: Event) => {
        event.preventDefault();
        if (dir === 'x') this.dpadX = value;
        else this.dpadY = value;
      };
      const up = () => {
        if (dir === 'x') this.dpadX = 0;
        else this.dpadY = 0;
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', up);
    });
  }

  private bindStick(): void {
    const stick = document.getElementById('stick');
    const knob = document.getElementById('knob');
    if (!stick || !knob) return;
    const move = (e: PointerEvent) => {
      const rect = stick.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const max = rect.width * 0.36;
      const len = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, Math.hypot(dx, dy) / max);
      this.stickX = (dx / len) * k;
      this.stickY = -(dy / len) * k;
      knob.style.transform = `translate(${(dx / len) * k * max}px, ${(dy / len) * k * max}px)`;
    };
    stick.addEventListener('pointerdown', (e) => {
      this.pointerId = e.pointerId;
      stick.setPointerCapture(e.pointerId);
      move(e);
    });
    stick.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.pointerId) move(e);
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.pointerId) return;
      this.pointerId = -1;
      this.stickX = 0;
      this.stickY = 0;
      knob.style.transform = 'translate(0, 0)';
    };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
  }
}
