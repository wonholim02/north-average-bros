export class AudioBus {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private engine: { osc: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | null = null;

  unlock(): void {
    const ctx = this.ensure();
    if (ctx.state === 'suspended') void ctx.resume();
  }

  throwWhoosh(): void {
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  }

  splash(): void {
    const ctx = this.ensure();
    if (!this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    src.stop(ctx.currentTime + 0.24);
  }

  setEngine(speed: number, on: boolean): void {
    const ctx = this.ensure();
    if (!on) {
      this.engine?.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
      return;
    }
    if (!this.engine) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.value = 240;
      gain.gain.value = 0.0001;
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start();
      this.engine = { osc, gain, filter };
    }
    const spd = Math.abs(speed);
    this.engine.osc.frequency.setTargetAtTime(38 + spd * 2.4, ctx.currentTime, 0.08);
    this.engine.filter.frequency.setTargetAtTime(180 + spd * 18, ctx.currentTime, 0.08);
    this.engine.gain.gain.setTargetAtTime(Math.min(0.045, 0.008 + spd * 0.0007), ctx.currentTime, 0.08);
  }

  private ensure(): AudioContext {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
      const count = Math.floor(this.ctx.sampleRate * 0.3);
      const buffer = this.ctx.createBuffer(1, count, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < count; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buffer;
    }
    return this.ctx;
  }
}
