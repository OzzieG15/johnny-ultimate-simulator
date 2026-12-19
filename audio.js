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
  tone(freq, endFreq, dur, type = 'sawtooth', vol = 0.25) {
    if (this.muted) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);    osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 20), now + dur);
    gain.gain.setValueAtTime(vol, now);    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }
  play(kind) {
    if (this.muted) return;
    if (kind === 'johnnyEntrance') {
      this.tone(110, 28, 0.85, 'sine', 0.48);
      setTimeout(() => {
        this.tone(220, 440, 0.75, 'sawtooth', 0.22);
        this.tone(330, 660, 0.75, 'triangle', 0.2);
      }, 280);
    } else if (kind === 'bossSpawn') {
      this.tone(95, 36, 0.7, 'sawtooth', 0.32);
    } else if (kind === 'victory') {
      [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, f * 1.02, 0.28, 'triangle', 0.22), i * 130));
    } else if (kind === 'click') {
      this.tone(620, 380, 0.06, 'sine', 0.14);
    } else if (kind === 'atomic') {
      this.tone(90, 260, 0.5, 'sawtooth', 0.3);
      setTimeout(() => this.tone(240, 65, 0.9, 'sawtooth', 0.35), 400);
    } else if (kind === 'stomp') {
      this.tone(130, 32, 0.55, 'sine', 0.45);
    } else if (kind === 'laser') {
      this.tone(880, 180, 0.35, 'square', 0.2);
    } else if (kind === 'rocket') {
      this.tone(320, 95, 0.3, 'triangle', 0.25);
    } else if (kind === 'hit') {
      const t = performance.now();
      if (t - this.lastHit < 140) return;
      this.lastHit = t;
      this.tone(180, 75, 0.1, 'triangle', 0.14);
    }
  }
}
export const sfx = new SoundFX();
