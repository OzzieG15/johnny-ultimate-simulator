import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { sfx, TRACKS } from './audio.js';
import { ARENAS, createArenaManager } from './arenas.js?v=4';
import { UNITS, WAVES } from './units.js';
import { createBattleManager } from './battle.js';
const status = document.getElementById('status');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 180);
camera.position.set(0, 18, 28);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.5, 0);
controls.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0x475569, 2.4));
const dirLight = new THREE.DirectionalLight(0xffffff, 2.8);
dirLight.position.set(10, 22, 14);
dirLight.castShadow = true;
scene.add(dirLight);
const arenaMgr = createArenaManager(scene);
let spawnTeam = 'blue', blueCount = 0;
const topBar = document.createElement('div');
topBar.style.cssText = 'position:fixed;top:66px;left:12px;display:flex;flex-wrap:wrap;align-items:center;gap:5px;width:95%;z-index:20;';
document.body.appendChild(topBar);
const mkSel = (items, fn, w = '138px') => {
  const s = document.createElement('select');
  s.style.cssText = `padding:6px;border-radius:8px;background:#1e293b;color:#fff;border:1px solid #38bdf8;font-size:12px;max-width:${w}`;
  items.forEach((it, i) => { const o = document.createElement('option'); o.value = i; o.textContent = it.label || it.name; s.appendChild(o); });
  s.onchange = () => fn(Number(s.value));
  topBar.appendChild(s); return s;
};
const topBtn = (txt, bg, fn) => {
  const b = document.createElement('button'); b.textContent = txt;
  b.style.cssText = `padding:6px 9px;border:none;border-radius:8px;background:${bg};color:#fff;font-weight:700;font-size:12px`;
  b.onclick = fn; topBar.appendChild(b); return b;
};
mkSel(ARENAS, (i) => { const a = arenaMgr.setArena(i); sfx.play('laser'); status.textContent = 'Arena: ' + a.name; });
mkSel(TRACKS, (i) => sfx.setTrack(i), '125px');
const mBtn = topBtn('🎵 Music', '#0284c7', () => { mBtn.textContent = sfx.toggleMusic() ? '🎵 Music' : '🎵 Off'; });
const muteBtn = topBtn('🔊 All', '#334155', () => {
  sfx.muted = !sfx.muted;
  if (sfx.muted) sfx.bgm.pause(); else if (!sfx.musicMuted) sfx.bgm.play().catch(() => {});
  muteBtn.textContent = sfx.muted ? '🔇 Muted' : '🔊 All';
});
const modeBtn = topBtn('🏆 Campaign', '#7c3aed', () => {
  battle.state.mode = battle.state.mode === 'campaign' ? 'sandbox' : 'campaign';
  modeBtn.textContent = battle.state.mode === 'campaign' ? '🏆 Campaign' : '🧪 Sandbox';
  teamBtn.style.display = battle.state.mode === 'sandbox' ? 'inline-block' : 'none';
  spawnTeam = 'blue'; teamBtn.textContent = '🔵 Blue';
  refreshUnitList(); updateHud();
});
const teamBtn = topBtn('🔵 Blue', '#2563eb', () => {
  spawnTeam = spawnTeam === 'blue' ? 'red' : 'blue';
  teamBtn.textContent = spawnTeam === 'blue' ? '🔵 Blue' : '🔴 Red';
  teamBtn.style.background = spawnTeam === 'blue' ? '#2563eb' : '#e11d48';
});
teamBtn.style.display = 'none';
const unitSel = mkSel(UNITS.map((u) => ({ label: `${u.name} (${u.cost}🪙)` })), () => {}, '165px');
function refreshUnitList() {
  unitSel.innerHTML = '';
  UNITS.forEach((u, i) => {
    const locked = u.locked && !battle.state.unlockedJohnny && battle.state.mode === 'campaign';
    const o = document.createElement('option'); o.value = i; o.disabled = locked;
    o.textContent = locked ? `🔒 ${u.name} (Beat W15)` : `${u.name} (${u.cost}🪙)`;
    unitSel.appendChild(o);
  });
}
function updateHud() {
  const s = battle.state, w = WAVES[s.wave - 1];
  const reds = battle.fighters.filter((f) => f.team === 'red').length;
  const blues = battle.fighters.filter((f) => f.team === 'blue').length;
  if (s.mode === 'sandbox') status.textContent = `🧪 SANDBOX | 🔵 ${blues} vs 🔴 ${reds} | Lab: HP x${s.hpMult.toFixed(1)} DMG x${s.dmgMult.toFixed(1)}`;
  else status.textContent = `🪙 ${s.coins} | ${w.title} | 🔵 ${blues} vs 🔴 ${reds}${s.unlockedJohnny ? ' | ⭐ Johnny Unlocked!' : ''}`;
}
const battle = createBattleManager(scene, sfx, updateHud);
refreshUnitList();
const bar = document.createElement('div');
bar.style.cssText = 'position:fixed;bottom:14px;left:50%;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:6px;width:96%;z-index:20;';
document.body.appendChild(bar);
const mkBtn = (label, bg, fn) => {
  const b = document.createElement('button'); b.textContent = label;
  b.style.cssText = `padding:9px 11px;border:none;border-radius:10px;background:${bg};color:#fff;font-weight:700;font-size:12px;cursor:pointer`;
  b.onclick = fn; bar.appendChild(b); return b;
};
mkBtn('➕ Deploy Unit', '#0284c7', async () => {
  if (battle.state.running) return;
  const u = UNITS[Number(unitSel.value) || 0];
  if (battle.state.mode === 'campaign' && spawnTeam === 'blue') {
    if (battle.state.coins < u.cost) { status.textContent = `Need ${u.cost}🪙! (You have ${battle.state.coins}🪙)`; sfx.play('hit'); return; }
    battle.state.coins -= u.cost;
  }
  const col = (blueCount % 6) - 2.5, row = Math.floor(blueCount / 6) % 4;
  blueCount++;
  const zPos = spawnTeam === 'blue' ? 12 + row * 2.6 : -12 - row * 2.6;
  await battle.spawn(u.id, spawnTeam, col * 2.7 + (Math.random() - 0.5), zPos);
  sfx.play('laser');
});
mkBtn('⚔️ FIGHT!', '#16a34a', () => {
  if (!battle.startBattle()) status.textContent = 'Deploy at least 1 Blue unit first!';
});
mkBtn('⏭️ Load Wave', '#ea580c', async () => {
  blueCount = 0;
  await battle.loadWave(battle.state.wave);
  sfx.play('boss');
});
mkBtn('❤️ +HP (60🪙)', '#4f46e5', () => {
  if (battle.state.mode === 'campaign' && battle.state.coins < 60) { status.textContent = 'Need 60🪙 for HP Lab!'; return; }
  if (battle.state.mode === 'campaign') battle.state.coins -= 60;
  battle.state.hpMult += 0.2; sfx.play('laser'); updateHud();
});
mkBtn('🗡️ +DMG (60🪙)', '#9333ea', () => {
  if (battle.state.mode === 'campaign' && battle.state.coins < 60) { status.textContent = 'Need 60🪙 for Damage Lab!'; return; }
  if (battle.state.mode === 'campaign') battle.state.coins -= 60;
  battle.state.dmgMult += 0.2; sfx.play('laser'); updateHud();
});
mkBtn('🧹 Clear', '#475569', () => {
  blueCount = 0;
  battle.clearTeam(battle.state.mode === 'campaign' ? 'blue' : null);
});
battle.loadWave(1);
const clock = new THREE.Clock();
(function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  arenaMgr.update(dt);
  battle.update(dt, camera);
  controls.update();
  renderer.render(scene, camera);
})();
