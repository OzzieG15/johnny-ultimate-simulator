class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastHit = 0;
  }
  unlock() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  noise(dur, fStart, fEnd, vol = 0.45, delay = 0) {
    if (this.muted) return;
    this.unlock();
    const sr = this.ctx.sampleRate, len = Math.floor(sr * dur);
    const buf = this.ctx.createBuffer(1, len, sr), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    const t = this.ctx.currentTime + delay;
   flt.frequency.setValueAtTime(fStart, t);    flt.frequency.exponentialRampToValueAtTime(Math.max(fEnd, 40), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.15);    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(this.ctx.destination);
    src.start(t); src.stop(t + dur);
  }
  tone(f1, f2, dur, type = 'sawtooth', vol = 0.25, delay = 0) {
    if (this.muted) return;
    this.unlock();
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, t);    osc.frequency.exponentialRampToValueAtTime(Math.max(f2, 20), t + dur);
    g.gain.setValueAtTime(vol, t);    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur);
  }
  play(kind) {
    if (this.muted) return;
    if (kind === 'johnnyEntrance') {
      this.noise(1.1, 320, 60, 0.55, 0);
      this.tone(95, 28, 1.1, 'sine', 0.6, 0);
      [110, 165, 220].forEach(f => this.tone(f, f * 1.5, 1.1, 'sawtooth', 0.14, 0.25));
    } else if (kind === 'atomic') {
      this.tone(55, 290, 0.65, 'sawtooth', 0.28, 0);
      this.noise(0.65, 180, 1400, 0.35, 0);
      this.noise(1.25, 1600, 140, 0.65, 0.55);
      this.tone(90, 34, 1.2, 'sine', 0.55, 0.55);
    } else if (kind === 'stomp' || kind === 'bossSpawn') {
      this.noise(0.75, 260, 45, 0.6, 0);
      this.tone(110, 26, 0.75, 'sine', 0.6, 0);
    } else if (kind === 'laser') {
      this.tone(1100, 140, 0.4, 'sawtooth', 0.22, 0);
      this.noise(0.35, 2400, 300, 0.25, 0);
    } else if (kind === 'rocket') {
      this.noise(0.55, 900, 120, 0.45, 0);
      this.tone(140, 40, 0.45, 'sine', 0.4, 0.15);
    } else if (kind === 'victory') {
      [261, 329, 392, 523].forEach((f, i) => this.tone(f, f, 0.45, 'triangle', 0.22, i * 0.12));
    } else if (kind === 'click') {
      this.tone(520, 320, 0.05, 'sine', 0.14, 0);
    } else if (kind === 'hit') {
      const now = performance.now();
      if (now - this.lastHit < 140) return;
      this.lastHit = now;
      this.noise(0.12, 420, 90, 0.22, 0);
    }
  }
}
export const sfx = new SoundFX();
