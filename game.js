import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const t = '?t=' + Date.now();
const [{ sfx, TRACKS }, { ARENAS, createArenaManager }, { UNITS, WAVES }, { WEAPONS }, { createBattleManager }, { createBossLab }] = await Promise.all([
  import('./audio.js' + t), import('./arenas.js' + t), import('./units.js' + t),
  import('./weapons.js' + t), import('./battle.js' + t), import('./bosslab.js' + t)
]);
const status = document.getElementById('status');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 180);
camera.position.set(0, 20, 30);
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
const bossLab = createBossLab(scene, sfx);
const dropZone = new THREE.Mesh(new THREE.RingGeometry(1.5, 36, 48, 1, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.16, side: THREE.DoubleSide }));
dropZone.rotation.x = -Math.PI / 2; dropZone.position.y = 0.05; scene.add(dropZone);
let appMode = 'campaign', spawnTeam = 'blue', blueCount = 0;
const topBar = document.createElement('div');
topBar.style.cssText = 'position:fixed;top:66px;left:12px;display:flex;flex-wrap:wrap;align-items:center;gap:5px;width:95%;z-index:20;';
document.body.appendChild(topBar);
const mkSel = (items, fn, w = '130px') => {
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
mkSel(ARENAS, (i) => { const a = arenaMgr.setArena(i); sfx.play('laser'); status.textContent = 'Arena: ' + a.name; }, '125px');
mkSel(TRACKS, (i) => sfx.setTrack(i), '115px');
const mBtn = topBtn('🎵 Music', '#0284c7', () => { mBtn.textContent = sfx.toggleMusic() ? '🎵 Music' : '🎵 Off'; });
const muteBtn = topBtn('🔊 All', '#334155', () => {
  sfx.muted = !sfx.muted;
  if (sfx.muted) sfx.bgm.pause(); else if (!sfx.musicMuted) sfx.bgm.play().catch(() => {});
  muteBtn.textContent = sfx.muted ? '🔇 Muted' : '🔊 All';
});
const modeBtn = topBtn('🏆 Campaign', '#7c3aed', () => {
  appMode = appMode === 'campaign' ? 'sandbox' : appMode === 'sandbox' ? 'lab' : 'campaign';
  modeBtn.textContent = appMode === 'campaign' ? '🏆 Campaign' : appMode === 'sandbox' ? '🧪 Sandbox' : '🦖 Boss Lab';
  battle.state.mode = appMode === 'sandbox' ? 'sandbox' : 'campaign';
  teamBtn.style.display = appMode === 'sandbox' ? 'inline-block' : 'none';
  unitSel.style.display = appMode === 'lab' ? 'none' : 'inline-block';
  wpnSel.style.display = appMode === 'lab' ? 'none' : 'inline-block';
  battleBar.style.display = appMode === 'lab' ? 'none' : 'flex';
  labBar.style.display = appMode === 'lab' ? 'flex' : 'none';
  bossLab.setVisible(appMode === 'lab');
  if (appMode === 'lab') { battle.clearTeam(); dropZone.visible = false; status.textContent = '🦖 Johnny Unleashed Boss Lab!'; }
  else { refreshUnitList(); battle.loadWave(battle.state.wave); }
});
const teamBtn = topBtn('🔵 Blue', '#2563eb', () => {
  spawnTeam = spawnTeam === 'blue' ? 'red' : 'blue';
  teamBtn.textContent = spawnTeam === 'blue' ? '🔵 Blue' : '🔴 Red';
  teamBtn.style.background = spawnTeam === 'blue' ? '#2563eb' : '#e11d48';
});
teamBtn.style.display = 'none';
const unitSel = mkSel(UNITS.map((u) => ({ label: `${u.name} (${u.cost}🪙)` })), () => {}, '148px');
const wpnSel = mkSel(WEAPONS.map((w) => ({ label: w.cost ? `${w.name} (+${w.cost}🪙)` : w.name })), () => {}, '142px');
function refreshUnitList() {
  unitSel.innerHTML = '';
  UNITS.forEach((u, i) => {
    const locked = u.locked && !battle.state.unlockedJohnny && appMode === 'campaign';
    const o = document.createElement('option'); o.value = i; o.disabled = locked;
    o.textContent = locked ? `🔒 ${u.name} (W15)` : `${u.name} (${u.cost}🪙)`;
    unitSel.appendChild(o);
  });
}
function updateHud() {
  if (appMode === 'lab') return;
  const s = battle.state, w = WAVES[s.wave - 1];
  const reds = battle.fighters.filter((f) => f.team === 'red').length;
  const blues = battle.fighters.filter((f) => f.team === 'blue').length;
  dropZone.visible = !s.running && appMode === 'campaign';
  if (appMode === 'sandbox') status.textContent = `🧪 Tap floor to place | 🔵 ${blues} vs 🔴 ${reds} | Lab HP x${s.hpMult.toFixed(1)}`;
  else if (!s.running && reds === 0 && blues > 0) status.textContent = `🎉 VICTORY! Coins: ${s.coins}🪙 — Tap Next Wave!`;
  else status.textContent = `🪙 ${s.coins} | ${w.title} | 🔵 ${blues} vs 🔴 ${reds} — Tap Blue Zone!`;
}
const battle = createBattleManager(scene, sfx, updateHud);
refreshUnitList();
async function deployAt(x, z) {
  if (battle.state.running || appMode === 'lab') return;
  const u = UNITS[Number(unitSel.value) || 0], w = WEAPONS[Number(wpnSel.value) || 0];
  const totalCost = u.cost + w.cost;
  if (appMode === 'campaign') {
    if (z < 1) z = 10 + Math.random() * 8;
    if (battle.state.coins < totalCost) { status.textContent = `Need ${totalCost}🪙! (Have ${battle.state.coins}🪙)`; sfx.play('hit'); return; }
    battle.state.coins -= totalCost;
  }
  await battle.spawn(u.id, appMode === 'campaign' ? 'blue' : spawnTeam, x, z, null, w.id);
  sfx.play('laser');
}
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let downXY = [0, 0];
renderer.domElement.addEventListener('pointerdown', (e) => { downXY = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) > 8) return;
  ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hit = new THREE.Vector3();
  if (ray.ray.intersectPlane(plane, hit) && hit.length() < 37) deployAt(hit.x, hit.z);
});
const makeBar = () => {
  const b = document.createElement('div');
  b.style.cssText = 'position:fixed;bottom:14px;left:50%;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:6px;width:96%;z-index:20;';
  document.body.appendChild(b); return b;
};
const battleBar = makeBar(), labBar = makeBar(); labBar.style.display = 'none';
const mkBtn = (parent, label, bg, fn) => {
  const b = document.createElement('button'); b.textContent = label;
  b.style.cssText = `padding:9px 11px;border:none;border-radius:10px;background:${bg};color:#fff;font-weight:700;font-size:12px;cursor:pointer`;
  b.onclick = fn; parent.appendChild(b); return b;
};
mkBtn(battleBar, '➕ Deploy', '#0284c7', () => {
  const col = (blueCount % 6) - 2.5, row = Math.floor(blueCount / 6) % 4; blueCount++;
  deployAt(col * 2.7, (appMode === 'sandbox' && spawnTeam === 'red') ? -12 - row * 2.6 : 12 + row * 2.6);
});
mkBtn(battleBar, '⚔️ FIGHT!', '#16a34a', () => { if (!battle.startBattle()) status.textContent = 'Tap Blue Zone or Deploy 1 unit first!'; });
mkBtn(battleBar, '⏭️ Next Wave', '#ea580c', async () => { blueCount = 0; await battle.loadWave(battle.state.wave); sfx.play('boss'); });
mkBtn(battleBar, '❤️ +HP (60🪙)', '#4f46e5', () => {
  if (appMode === 'campaign' && battle.state.coins < 60) { status.textContent = 'Need 60🪙 for HP Lab!'; return; }
  if (appMode === 'campaign') battle.state.coins -= 60; battle.state.hpMult += 0.2; sfx.play('laser'); updateHud();
});
mkBtn(battleBar, '🗡️ +DMG (60🪙)', '#9333ea', () => {
  if (appMode === 'campaign' && battle.state.coins < 60) { status.textContent = 'Need 60🪙 for DMG Lab!'; return; }
  if (appMode === 'campaign') battle.state.coins -= 60; battle.state.dmgMult += 0.2; sfx.play('laser'); updateHud();
});
mkBtn(battleBar, '🧹 Clear', '#475569', () => { blueCount = 0; battle.clearTeam(appMode === 'campaign' ? 'blue' : null); });
mkBtn(labBar, '🎨 Armor', '#0ea5e9', () => status.textContent = bossLab.cycleArmor());
mkBtn(labBar, '🎒 Back-Mount', '#8b5cf6', () => status.textContent = bossLab.cycleMount());
mkBtn(labBar, '🔥 Atomic Breath', '#2563eb', () => bossLab.triggerUltimate('atomic'));
mkBtn(labBar, '☄️ Meteor Strike', '#ea580c', () => bossLab.triggerUltimate('meteor'));
mkBtn(labBar, '💥 Stomp', '#7c3aed', () => bossLab.triggerUltimate('stomp'));
mkBtn(labBar, '⚡ Omega Beam', '#4f46e5', () => bossLab.triggerUltimate('omega'));
battle.loadWave(1);
const clock = new THREE.Clock();
(function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  arenaMgr.update(dt);
  battle.update(dt, camera);
  bossLab.update(dt, clock.elapsedTime);
  controls.update();
  renderer.render(scene, camera);
})();
