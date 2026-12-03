/**
 * All game audio is synthesised at runtime with the Web Audio API — original by construction,
 * no licensing concerns and zero download weight.
 */
export type Sfx =
  | 'click'
  | 'join'
  | 'lock'
  | 'tick'
  | 'count'
  | 'go'
  | 'reveal'
  | 'correct'
  | 'wrong'
  | 'match'
  | 'trophy'
  | 'pop';

const NOTE = (semitonesFromA4: number) => 440 * Math.pow(2, semitonesFromA4 / 12);
// A minor lounge progression: Am – F – C – G (roots as semitones from A4, shifted down)
const PROGRESSION = [
  [0, 3, 7], // Am
  [-4, 0, 3], // F
  [3, 7, 10], // C
  [-2, 2, 5], // G
];

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxGain!: GainNode;
  private musicGain!: GainNode;
  private sfxOn = true;
  private musicOn = false;
  private musicTimer: number | null = null;
  private nextNoteTime = 0;
  private step = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.ensure();
        void this.ctx?.resume();
        if (this.musicOn) this.startMusic();
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock);
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) void this.ctx.suspend();
        else void this.ctx.resume();
      });
    }
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.35;
    this.sfxGain.connect(this.master);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.07;
    this.musicGain.connect(this.master);
    return this.ctx;
  }

  setSfx(on: boolean) {
    this.sfxOn = on;
  }

  setMusic(on: boolean) {
    this.musicOn = on;
    if (on) this.startMusic();
    else this.stopMusic();
  }

  private tone(freq: number, start: number, dur: number, opts: { type?: OscillatorType; gain?: number; to?: number; dest?: AudioNode } = {}) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, start + dur);
    const peak = opts.gain ?? 0.5;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.015, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(opts.dest ?? this.sfxGain);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private noise(start: number, dur: number, from: number, to: number, gain = 0.25) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(start);
  }

  play(name: Sfx) {
    if (!this.sfxOn) return;
    const ctx = this.ensure();
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.005;
    switch (name) {
      case 'click':
        this.tone(880, t, 0.05, { type: 'triangle', gain: 0.25 });
        break;
      case 'pop':
        this.tone(520, t, 0.09, { type: 'sine', gain: 0.35, to: 980 });
        break;
      case 'join':
        this.tone(523.25, t, 0.12, { type: 'triangle' });
        this.tone(783.99, t + 0.1, 0.2, { type: 'triangle' });
        break;
      case 'lock':
        this.tone(240, t, 0.16, { type: 'triangle', gain: 0.6, to: 110 });
        this.tone(1320, t, 0.04, { type: 'square', gain: 0.08 });
        break;
      case 'tick':
        this.tone(1100, t, 0.03, { type: 'square', gain: 0.06 });
        break;
      case 'count':
        this.tone(660, t, 0.14, { type: 'sine', gain: 0.45 });
        break;
      case 'go':
        this.tone(990, t, 0.28, { type: 'sine', gain: 0.5 });
        break;
      case 'reveal':
        this.noise(t, 0.5, 400, 4000, 0.3);
        [0, 4, 7].forEach((s, i) => this.tone(NOTE(s + 3), t + 0.2 + i * 0.03, 0.6, { type: 'triangle', gain: 0.25 }));
        break;
      case 'correct':
        [0, 4, 7, 12].forEach((s, i) => this.tone(NOTE(s + 3), t + i * 0.07, 0.22, { type: 'triangle', gain: 0.4 }));
        break;
      case 'wrong':
        this.tone(NOTE(-2), t, 0.18, { type: 'sawtooth', gain: 0.12 });
        this.tone(NOTE(-6), t + 0.16, 0.3, { type: 'sawtooth', gain: 0.12 });
        break;
      case 'match':
        for (let i = 0; i < 6; i++) this.tone(NOTE(12 + ((i * 5) % 12)), t + i * 0.05, 0.15, { type: 'sine', gain: 0.22 });
        break;
      case 'trophy':
        [0, 4, 7].forEach((s, i) => this.tone(NOTE(s + 3), t + i * 0.12, 0.25, { type: 'triangle', gain: 0.45 }));
        [12, 16, 19].forEach((s) => this.tone(NOTE(s + 3), t + 0.4, 0.9, { type: 'triangle', gain: 0.25 }));
        break;
    }
  }

  // ───────────── background music: a gentle generative lounge loop ─────────────

  private startMusic() {
    const ctx = this.ensure();
    if (!ctx || this.musicTimer !== null || ctx.state !== 'running') return;
    this.nextNoteTime = ctx.currentTime + 0.1;
    this.step = 0;
    this.musicTimer = window.setInterval(() => this.schedule(), 120);
  }

  private stopMusic() {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    const eighth = 60 / 96 / 2;
    while (this.nextNoteTime < ctx.currentTime + 0.35) {
      const bar = Math.floor(this.step / 8) % PROGRESSION.length;
      const chord = PROGRESSION[bar]!;
      const pos = this.step % 8;
      const t = this.nextNoteTime;
      if (pos === 0) {
        // soft pad
        chord.forEach((s) => this.tone(NOTE(s - 12), t, eighth * 8, { type: 'sine', gain: 0.18, dest: this.musicGain }));
        this.tone(NOTE(chord[0]! - 24), t, eighth * 3, { type: 'triangle', gain: 0.5, dest: this.musicGain });
      }
      if (pos === 4) this.tone(NOTE(chord[0]! - 24), t, eighth * 3, { type: 'triangle', gain: 0.35, dest: this.musicGain });
      // arpeggio
      const arp = chord[[0, 1, 2, 1, 0, 2, 1, 2][pos]!]!;
      this.tone(NOTE(arp + (pos > 3 ? 12 : 0)), t, eighth * 0.9, { type: 'triangle', gain: 0.22, dest: this.musicGain });
      this.nextNoteTime += eighth;
      this.step++;
    }
  }
}

export const audio = new AudioEngine();

export function haptic(pattern: number | number[] = 12) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported */
  }
}
