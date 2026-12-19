export const TRACKS = [
  { file: 'Bgm1.mp3', name: '🎸 Metal Titan Clash' },
  { file: 'Bgm2.mp3', name: '🥁 War Drums of the Colosseum' },
  { file: 'Bgm3.mp3', name: '👑 Colossal Boss March' },
  { file: 'Bgm4.mp3', name: '🏟️ Stadium Titan Brawl' },
  { file: 'Bgm5.mp3', name: '🏆 Heroic Empire Finale' },
  { file: 'Bgm6.mp3', name: '⚡ Cyber Overload' },
  { file: 'Bgm7.mp3', name: '🌌 Neon Galactic Pursuit' },
  { file: 'Bgm8.mp3', name: '🔥 Final Boss Apocalypse' },
  { file: 'Bgm9.mp3', name: '🚀 Hyper Guitar Overdrive' }
];
const DIRECT = {
  johnnyEntrance: './Johnny Entrance.mp3',
  atomic: './Johnny Atomic.mp3',
  stomp: './Johnny Stomp.mp3'
};
const SLICES = {
  victory: [0.0, 4.0],
  hit: [5.0, 0.45],
  laser: [7.4, 2.2],
  boss: [23.0, 3.2],
  rocket: [43.0, 3.0]
};
class SoundFX {
  constructor() {
    this.ctx = null;
    this.packBuf = null;
    this.muted = false;
    this.musicMuted = false;
    this.lastHit = 0;
    this.trackIdx = 0;
    this.bgm = new Audio();
    this.bgm.loop = true;
    this.bgm.volume = 0.38;
    this.cache = {};
    Object.entries(DIRECT).forEach(([k, src]) => { this.cache[k] = new Audio(src); });
  }
  async initPack() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    if (!this.packBuf) {
      const res = await fetch('./Battle Pack.ogg');
      this.packBuf = await this.ctx.decodeAudioData(await res.arrayBuffer());
    }
  }
  duck() {
    if (!this.bgm || this.musicMuted) return;
    this.bgm.volume = 0.12;
    clearTimeout(this.duckTimer);
    this.duckTimer = setTimeout(() => { if (!this.musicMuted) this.bgm.volume = 0.38; }, 2200);
  }
  setTrack(idx) {
    this.trackIdx = idx;
    this.bgm.src = './' + TRACKS[idx].file;
    if (!this.muted && !this.musicMuted) this.bgm.play().catch(() => {});
  }
  toggleMusic() {
    this.musicMuted = !this.musicMuted;
    if (this.musicMuted) this.bgm.pause();
    else if (!this.muted) {
      if (!this.bgm.src) this.bgm.src = './' + TRACKS[this.trackIdx].file;
      this.bgm.play().catch(() => {});
    }
    return !this.musicMuted;
  }
  async play(kind) {
    if (this.muted) return;
    if (!this.bgm.src && !this.musicMuted) this.setTrack(this.trackIdx);
    if (DIRECT[kind]) {
      this.duck();
      const a = this.cache[kind].cloneNode();
      a.volume = 0.95;
      a.play().catch(() => {});
      return;
    }
    if (!SLICES[kind]) return;
    if (kind === 'hit') {
      const now = performance.now();
      if (now - this.lastHit < 160) return;
      this.lastHit = now;
    }
    await this.initPack();
    const [offset, dur] = SLICES[kind];
    const src = this.ctx.createBufferSource();
    src.buffer = this.packBuf;
    src.connect(this.ctx.destination);
    src.start(0, offset, dur);
  }
}
export const sfx = new SoundFX();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) sfx.bgm.pause();
  else if (!sfx.muted && !sfx.musicMuted && sfx.bgm.src) sfx.bgm.play().catch(() => {});
});
window.addEventListener('pagehide', () => sfx.bgm.pause());
