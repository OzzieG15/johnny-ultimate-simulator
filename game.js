import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
(async () => {
const t = '?v=' + Date.now();
const [ audioMod, arenaMod, unitsMod, wpnMod, battleMod, labMod, pvpMod ] = await Promise.all([
  import('./audio.js' + t), import('./arenas.js' + t), import('./units.js' + t),
  import('./weapons.js' + t), import('./battle.js' + t), import('./bosslab.js' + t), import('./pvp.js' + t)
]);
const { sfx } = audioMod, trackList = audioMod.TRACKS || [];
const arenaList = arenaMod.arenas || arenaMod.ARENAS || arenaMod.default || [];
const { createArenaManager } = arenaMod, { UNITS, WAVES } = unitsMod, { WEAPONS } = wpnMod;
const { createBattleManager } = battleMod, { createBossLab, ARMORS } = labMod, { createPvpManager } = pvpMod;
const status = document.getElementById('status'), scene = new THREE.Scene();
const coinPill = document.createElement('span'); coinPill.style.cssText = 'float:right;background:#0f172a;color:#facc15;padding:2px 8px;border-radius:8px;border:1px solid #facc15;font-size:12px;';
document.querySelector('#hud strong').appendChild(coinPill);
const overlay = document.createElement('div');
overlay.style.cssText = 'position:fixed;top:20%;left:14px;right:14px;background:rgba(15,23,42,0.95);border:2px solid #facc15;border-radius:16px;padding:16px;text-align:center;color:#facc15;font-weight:900;font-size:18px;z-index:30;display:none;box-shadow:0 0 20px rgba(250,204,21,0.5);';
document.body.appendChild(overlay);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 300);
camera.position.set(0, 7.5, 12.6);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true; renderer.domElement.style.touchAction = 'none';
document.body.style.overscrollBehavior = 'none'; document.body.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.8, -1.5); controls.enableDamping = true;
controls.minDistance = 3.5; controls.maxDistance = 42; controls.maxPolarAngle = Math.PI * 0.48;
const getSquadBounds = (myTeam) => {
  const squad = battle.fighters.filter((f) => f.team === myTeam);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, maxSc = 1.2;
  for (const f of squad) {
    const p = f.mesh.position, pad = f.sc * 0.95;
    if (p.x - pad < minX) minX = p.x - pad;
    if (p.x + pad > maxX) maxX = p.x + pad;
    if (p.z - pad < minZ) minZ = p.z - pad;
    if (p.z + pad > maxZ) maxZ = p.z + pad;
    maxSc = Math.max(maxSc, f.sc);
  }
  return { squad, minX, maxX, minZ, maxZ, maxSc };
};
const triggerSquadSwoop = (onDone = null) => {
  const myTeam = ((appMode === 'pvp' && (pvp.getRole() || spawnTeam === 'red')) || (appMode === 'sandbox' && spawnTeam === 'red')) ? 'red' : 'blue';
  const b = getSquadBounds(myTeam);
  if (!b.squad.length) { if (onDone) onDone(); return; }
  swoopCx = Math.max(-6, Math.min(6, (b.minX + b.maxX) * 0.5));
  swoopCz = myTeam === 'red' ? Math.max(-13, Math.min(-2, (b.minZ + b.maxZ) * 0.5)) : Math.max(2, Math.min(13, (b.minZ + b.maxZ) * 0.5));
  const spread = Math.max(4.5, b.maxX - b.minX, b.maxZ - b.minZ);
  swoopR = Math.max(7.2, Math.min(15.5, spread * 0.85 + b.maxSc * 1.4));
  swoopH = Math.max(4.2, 3.4 + b.maxSc * 0.85);
  swoopEndAngle = myTeam === 'red' ? Math.PI : 0;
  swoopLeft = Math.PI * 2; onSwoopDone = onDone; manualCamTimer = 0;
};
const resetCam = (forcedRed = null) => {
  swoopLeft = 0; onSwoopDone = null;
  const myTeam = forcedRed !== null ? (forcedRed ? 'red' : 'blue') : ((appMode === 'pvp' && (pvp.getRole() || spawnTeam === 'red')) || (appMode === 'sandbox' && spawnTeam === 'red') ? 'red' : 'blue');
  const dir = myTeam === 'red' ? -1 : 1, b = getSquadBounds(myTeam);
  let cx = 0, backZ = 9.0 * dir, maxSc = 1.3, widthX = 9.5;
  if (b.squad.length) {
    cx = Math.max(-6, Math.min(6, (b.minX + b.maxX) * 0.5));
    backZ = myTeam === 'red' ? b.minZ : b.maxZ;
    widthX = Math.max(5.0, b.maxX - b.minX); maxSc = b.maxSc;
  }
  const portraitScale = innerWidth < innerHeight ? 1.34 : 0.95;
  const setback = Math.max(12.6, Math.min(19.0, (widthX * 0.72 + maxSc * 1.45) * portraitScale));
  controls.enableDamping = false;
  controls.target.set(cx, 0.7 + maxSc * 0.25, -0.8 * dir);
  camera.position.set(cx, 6.2 + setback * 0.18 + maxSc * 0.35, backZ + setback * dir);
  controls.update(); controls.enableDamping = true;
};
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
  if (!battle.state.running && swoopLeft <= 0 && appMode !== 'lab') resetCam();
});
let audioUnlocked = false;
const unlockAudio = () => {
  if (audioUnlocked) return;
  audioUnlocked = true;
  if (sfx.ctx && sfx.ctx.state === 'suspended') sfx.ctx.resume().catch(() => {});
  sfx.play('click');
  if (!sfx.muted && !sfx.musicMuted && sfx.bgm && sfx.bgm.paused) sfx.bgm.play().catch(() => {});
};
window.addEventListener('pointerdown', unlockAudio, { passive: true });
let manualCamTimer = 0, shakeTime = 0, shakeMag = 0, arenaPicked = false, bossCycle = 0, refundMode = false;
let swoopLeft = 0, swoopCx = 0, swoopCz = 9, swoopR = 9, swoopH = 5, swoopEndAngle = 0, onSwoopDone = null, squadSwooped = false;
const shake = (mag = 0.24, dur = 0.25) => { shakeMag = Math.max(shakeMag, mag); shakeTime = Math.max(shakeTime, dur); };
scene.add(new THREE.HemisphereLight(0xffffff, 0x475569, 2.4));
const dirLight = new THREE.DirectionalLight(0xffffff, 2.0);
dirLight.position.set(10, 22, 14); dirLight.castShadow = true; scene.add(dirLight);
let battleBar = document.createElement('div');
const arenaMgr = createArenaManager(scene, battleBar);
const dropZone = new THREE.Group();
const dropFill = new THREE.Mesh(new THREE.PlaneGeometry(20, 12.0), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.13, side: THREE.DoubleSide }));
dropFill.rotation.x = -Math.PI / 2; dropFill.position.set(0, 0.04, 9.5); dropZone.add(dropFill);
const borderPts = [new THREE.Vector3(-10, 0.08, 3.5), new THREE.Vector3(10, 0.08, 3.5), new THREE.Vector3(10, 0.08, 15.5), new THREE.Vector3(-10, 0.08, 15.5), new THREE.Vector3(-10, 0.08, 3.5)];
dropZone.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(borderPts), new THREE.LineBasicMaterial({ color: 0x38bdf8 })));
[6.5, 9.5, 12.5].forEach((rz) => {
  dropZone.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-10, 0.07, rz), new THREE.Vector3(10, 0.07, rz)]), new THREE.LineBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.42 })));
});
const foePts = [new THREE.Vector3(-10, 0.07, -3.5), new THREE.Vector3(10, 0.07, -3.5), new THREE.Vector3(10, 0.07, -15.5), new THREE.Vector3(-10, 0.07, -15.5), new THREE.Vector3(-10, 0.07, -3.5)];
dropZone.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(foePts), new THREE.LineBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.45 })));
scene.add(dropZone);
let appMode = 'campaign', spawnTeam = 'blue', pvpCoins = 600, pvpDraft = [];
const topBar = document.createElement('div');
topBar.style.cssText = 'position:fixed;top:64px;left:10px;right:10px;display:flex;align-items:center;gap:5px;z-index:20;';
document.body.appendChild(topBar);
const mkBtn = (parent, txt, bg, fn, flex = '1') => {
  const b = document.createElement('button'); b.textContent = txt;
  b.style.cssText = `flex:${flex};min-width:0;padding:8px 5px;border:none;border-radius:8px;background:${bg};color:#fff;font-weight:800;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;`;
  b.onclick = fn; parent.appendChild(b); return b;
};
const mkSel = (parent, items, fn, flex = '1', bg = '#1e293b', border = '#38bdf8') => {
  const s = document.createElement('select');
  s.style.cssText = `flex:${flex};min-width:0;padding:8px 4px;border-radius:8px;background:${bg};color:#fff;border:1px solid ${border};font-weight:700;font-size:12px;`;
  (items || []).forEach((it, i) => { const o = document.createElement('option'); o.value = i; o.textContent = it.label || it.name; s.appendChild(o); });
  s.onchange = () => fn(Number(s.value)); parent.appendChild(s); return s;
};
const pvp = createPvpManager((msg) => status.textContent = msg, async (role, myList, foeList) => {
  battle.clearTeam(); swoopLeft = 0; onSwoopDone = null; manualCamTimer = 0; arenaSel.style.display = 'none';
  for (const item of myList) await battle.spawn(item.u, role, item.x, item.z, null, item.w);
  for (const item of foeList) await battle.spawn(item.u, role === 'blue' ? 'red' : 'blue', item.x, item.z, null, item.w);
  battle.startBattle(); shake(0.24, 0.25);
});
const fmtTime = (sec) => sec ? `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, '0')}s` : '—';
function showRecord() {
  const s = battle.state;
  overlay.innerHTML = `<div style="color:#fff;font-size:13px;line-height:1.7;margin:8px 0;">🏆 Championships Won: <b>${s.champs}</b><br>⚡ Fastest Campaign Clear: <b>${fmtTime(s.bestTime)}</b><br>🔥 Best 1vAll Survival Wave: <b>Wave ${s.bestSurv}</b><br>💰 Highest Coin Bank: <b>$${s.bestCoins}</b></div>`;
  const ok = mkBtn(overlay, s.champion ? '🎉 Start New Prestige Run!' : 'Close', s.champion ? '#16a34a' : '#0284c7', async () => { overlay.style.display = 'none'; if (s.champion) await prestigeReset(); });
  ok.style.padding = '9px 18px'; overlay.style.display = 'block';
}
async function prestigeReset() {
  waveUpgrades = 0; squadSwooped = false; battle.clearTeam(); battle.state.wave = 1; battle.state.coins = 100; battle.state.waveStartCoins = 100;
  battle.state.waveStartSquad = []; battle.state.hpMult = 1.0; battle.state.dmgMult = 1.0; battle.state.champion = false; battle.state.finisher = null;
  saveGame(battle.state); refreshUnitList(); await battle.loadWave(1, false, false); resetCam(false);
}
const modeList = [ { id: 'campaign', label: '🏆 Campaign' }, { id: 'survival', label: '🔥 1vAll Survival' }, { id: 'pvp', label: '📡 2-Device PvP' }, { id: 'sandbox', label: '🧪 Sandbox' }, { id: 'lab', label: '🧬 Johnny Lab' } ];
const modeSel = mkSel(topBar, modeList, async (idx) => {
  pvp.close(); appMode = modeList[idx].id; waveUpgrades = 0; refundMode = false; squadSwooped = false; updateRefundBtn();
  battle.state.running = false; battle.state.waveLost = false; battle.state.champion = false; battle.state.finisher = null;
  swoopLeft = 0; onSwoopDone = null; manualCamTimer = 0; overlay.style.display = 'none';
  teamBtn.style.display = appMode === 'sandbox' ? 'block' : 'none'; bossBtn.style.display = appMode === 'sandbox' ? 'block' : 'none';
  pvpBar.style.display = appMode === 'pvp' ? 'flex' : 'none';
  unitSel.style.display = appMode === 'lab' ? 'none' : 'block';
  pickRow.style.display = appMode === 'lab' ? 'none' : 'flex'; battleBar.style.display = appMode === 'lab' ? 'none' : 'flex';
  labBar.style.display = appMode === 'lab' ? 'flex' : 'none'; bossLab.setVisible(appMode === 'lab');
  if (appMode === 'lab') { battle.clearTeam(); dropZone.visible = false; arenaSel.style.display = arenaList.length ? 'block' : 'none'; camera.position.set(0, 6, 11); status.textContent = '🧬 Customize Johnny & Test Ultimates!'; }
  else if (appMode === 'survival') { dropZone.visible = false; arenaSel.style.display = 'none'; refreshUnitList(); await battle.startSurvival(true); }
  else if (appMode === 'pvp') { battle.clearTeam(); pvpCoins = 600; pvpDraft = []; spawnTeam = 'blue'; dropZone.rotation.y = 0; resetCam(false); refreshUnitList(); arenaSel.style.display = 'none'; status.textContent = '📡 Tap Host (Blue) or Enter Code (Red)!'; }
  else if (appMode === 'sandbox') { battle.clearTeam(); resetCam(); refreshUnitList(); updateHud(); status.textContent = '🧪 Sandbox: Tap Floor or Spawn Bosses!'; }
  else { battle.state.wave = 1; dropZone.rotation.y = 0; refreshUnitList(); await battle.loadWave(battle.state.wave); resetCam(false); }
}, '1.45', '#0f172a', '#facc15');
const arenaSel = mkSel(topBar, arenaList.map((a) => ({ label: '🏟️ ' + (a.name || 'Arena') })), (i) => { arenaMgr.setArena(i); sfx.play('laser'); arenaPicked = true; updateHud(); status.textContent = `🏟️ Arena: ${(arenaList[i] && arenaList[i].name) || 'Selected'}`; }, '1');
if (!arenaList.length) arenaSel.style.display = 'none';
const unlockSkinBtn = mkBtn(topBar, '🦖 Unlock Skins $45', '#0ea5e9', () => {
  const skinCost = 45;
  if (battle.state.coins < skinCost) { status.textContent = `Need $${skinCost} to unlock Godzilla Skins!`; sfx.play('hit'); return; }
  battle.state.coins -= skinCost; battle.state.skinUnlocked = true;
  const firstColor = (ARMORS || []).find((a) => a.hex && a.hex !== 0x0f0f0f) || (ARMORS || [])[0];
  if (firstColor) { battle.applyJohnnySkin(firstColor.hex); const idx = ARMORS.indexOf(firstColor); if (idx >= 0) skinSel.value = idx; }
  saveGame(battle.state); sfx.play('victory'); shake(0.18, 0.2); updateHud();
  status.textContent = '🦖 Godzilla Skins Unlocked! Pick any color anytime for free!';
}, '1.05');
const skinSel = mkSel(topBar, (ARMORS || []).map((a) => ({ label: `🎨 ${a.name}` })), (i) => {
  const picked = ARMORS[i] || ARMORS[0]; battle.applyJohnnySkin(picked.hex); saveGame(battle.state); sfx.play('laser'); updateHud();
  status.textContent = `🦖 Skin Color: ${picked.name}`;
}, '1.05', '#0f172a', '#38bdf8');
skinSel.style.display = 'none';
const teamBtn = mkBtn(topBar, '🔵 Blue', '#2563eb', () => { spawnTeam = spawnTeam === 'blue' ? 'red' : 'blue'; teamBtn.textContent = spawnTeam === 'blue' ? '🔵 Blue' : '🔴 Red'; teamBtn.style.background = spawnTeam === 'blue' ? '#2563eb' : '#e11d48'; resetCam(); });
teamBtn.style.display = 'none';
const bossBtn = mkBtn(topBar, '👑 Boss', '#be123c', async () => { const list = ['johnny', 'blue_demon', 'yeti_alpha', 'colossal']; const id = list[bossCycle++ % list.length]; await battle.spawn(id, 'red', 0, -9, 3.2); status.textContent = '👑 Final Boss Spawned!'; });
bossBtn.style.display = 'none';
const gearBtn = mkBtn(topBar, '⚙️', '#334155', () => { drawer.style.display = drawer.style.display === 'none' ? 'flex' : 'none'; }, '0 0 36px');
const pvpBar = document.createElement('div'); pvpBar.style.cssText = 'position:fixed;top:106px;left:10px;right:10px;display:none;gap:5px;z-index:20;';
document.body.appendChild(pvpBar);
mkBtn(pvpBar, '📡 Host', '#2563eb', async () => { spawnTeam = 'blue'; pvpCoins = 600; pvpDraft = []; battle.clearTeam(); dropZone.rotation.y = 0; resetCam(false); updateHud(); await pvp.host(); });
const codeIn = document.createElement('input'); codeIn.placeholder = '4-Digit Code'; codeIn.maxLength = 4; codeIn.inputMode = 'numeric';
codeIn.style.cssText = 'width:92px;padding:7px;border-radius:8px;border:1px solid #38bdf8;background:#0f172a;color:#fff;font-weight:800;text-align:center;font-size:12px;';
pvpBar.appendChild(codeIn);
mkBtn(pvpBar, '🔗 Join (Red)', '#e11d48', async () => { if (await pvp.joinRoom(codeIn.value)) { spawnTeam = 'red'; pvpCoins = 600; pvpDraft = []; battle.clearTeam(); dropZone.rotation.y = Math.PI; resetCam(true); updateHud(); } });
const stopBtn = mkBtn(document.body, '🛑 Stop', '#dc2626', async () => { battle.state.running = false; battle.state.waveLost = false; battle.state.finisher = null; swoopLeft = 0; onSwoopDone = null; if (appMode === 'survival') await battle.startSurvival(true); if (appMode === 'campaign') await battle.loadWave(battle.state.wave, false, true); resetCam(); });
stopBtn.style.cssText = 'position:fixed;bottom:14px;right:14px;padding:8px 14px;border:none;border-radius:10px;background:#dc2626;color:#fff;font-weight:800;font-size:13px;z-index:20;display:none;';
const drawer = document.createElement('div');
drawer.style.cssText = 'position:fixed;top:106px;left:10px;right:10px;display:none;flex-wrap:wrap;gap:6px;background:rgba(15,23,42,0.95);padding:10px;border-radius:12px;border:1px solid #38bdf8;z-index:25;';
document.body.appendChild(drawer);
const savedTrack = Math.max(0, Math.min((trackList.length || 1) - 1, Number(localStorage.getItem('johnnyTrack') || 0)));
if (trackList.length) { sfx.trackIdx = savedTrack; sfx.bgm.src = './' + trackList[savedTrack].file; }
const trackSel = mkSel(drawer, trackList.length ? trackList.map((tr, idx) => ({ label: `🎶 ${idx + 1}. ${tr.name}` })) : [{ label: '🎶 Default Song' }], (i) => {
  localStorage.setItem('johnnyTrack', String(i)); sfx.muted = false; sfx.musicMuted = false;
  muteBtn.textContent = '🎵 Music On'; muteSfxBtn.textContent = '🔊 Sound On'; sfx.setTrack(i);
  if (trackList[i]) status.textContent = `🎶 Playing: ${trackList[i].name}`;
}, '1 1 100%', '#0f172a', '#facc15');
trackSel.value = String(savedTrack);
const muteBtn = mkBtn(drawer, '🎵 Music On', '#0284c7', () => { muteBtn.textContent = sfx.toggleMusic() ? '🔇 Music Off' : '🎵 Music On'; }, '1 1 44%');
const muteSfxBtn = mkBtn(drawer, '🔊 Sound On', '#475569', () => { sfx.muted = !sfx.muted; if (sfx.muted) sfx.bgm.pause(); else if (!sfx.musicMuted) sfx.bgm.play().catch(() => {}); muteSfxBtn.textContent = sfx.muted ? '🔇 Muted' : '🔊 Sound On'; }, '1 1 44%');
mkBtn(drawer, '🏆 Records', '#d97706', () => { drawer.style.display = 'none'; showRecord(); }, '1 1 44%');
mkBtn(drawer, '🗑️ Reset Save', '#dc2626', () => { localStorage.removeItem('johnnySimSave'); location.reload(); }, '1 1 44%');
const dock = document.createElement('div');
dock.style.cssText = 'position:fixed;bottom:10px;left:10px;right:10px;display:flex;flex-direction:column;gap:6px;z-index:20;';
document.body.appendChild(dock);
const pickRow = document.createElement('div'); pickRow.style.cssText = 'display:flex;gap:5px;'; dock.appendChild(pickRow);
const unitSel = mkSel(pickRow, [], async () => {
  const uIdx = Number(unitSel.value);
  if (uIdx >= 0 && UNITS[uIdx] && appMode === 'survival') {
    battle.state.survivalUnit = UNITS[uIdx].id; await battle.startSurvival(true);
    const blue = battle.fighters.find((f) => f.team === 'blue');
    if (blue && blue.id !== UNITS[uIdx].id) { battle.clearTeam('blue'); await battle.spawn(UNITS[uIdx].id, 'blue', 0, 2, null, battle.state.survivalWpn || 'none'); }
  }
  refreshPickers(false);
});
const wpnSel = mkSel(pickRow, [], async () => {
  const wIdx = Number(wpnSel.value);
  if (wIdx >= 0 && WEAPONS[wIdx]) {
    battle.state.survivalWpn = WEAPONS[wIdx].id;
    if (appMode === 'survival') {
      await battle.startSurvival(true);
      const uIdx = Number(unitSel.value), blue = battle.fighters.find((f) => f.team === 'blue');
      if (uIdx >= 0 && UNITS[uIdx] && blue && blue.id !== UNITS[uIdx].id) { battle.clearTeam('blue'); await battle.spawn(UNITS[uIdx].id, 'blue', 0, 2, null, WEAPONS[wIdx].id); }
    }
  }
  refreshPickers(true);
});
const getAvailableCoins = () => appMode === 'campaign' ? battle.state.coins : appMode === 'pvp' ? pvpCoins : Infinity;
function getUnitCost(f) {
  const u = UNITS.find((x) => x.id === f.id), w = WEAPONS.find((x) => x.id === f.wId);
  const calc = (u ? u.cost : 0) + (w ? w.cost : 0);
  return calc > 0 ? calc : (f.cost || 0);
}
function saveGame(s) {
  localStorage.setItem('johnnySimSave', JSON.stringify({ wave: s.wave, coins: s.coins, waveStartCoins: s.waveStartCoins, waveStartSquad: s.waveStartSquad, hpMult: s.hpMult, dmgMult: s.dmgMult, unlockedJohnny: s.unlockedJohnny, skinUnlocked: s.skinUnlocked, johnnyColor: s.johnnyColor, johnnyMount: s.johnnyMount, champs: s.champs, bestSurv: s.bestSurv, bestCoins: s.bestCoins, bestTime: s.bestTime, runStart: s.runStart }));
}
function renderUnitOpts(coins, limited, coinPrefix, prevU, extraCost) {
  unitSel.innerHTML = '';
  const hdr = document.createElement('option'); hdr.value = '-1'; hdr.disabled = true; hdr.style.color = '#facc15'; hdr.textContent = `${coinPrefix} — Pick Monster`;
  unitSel.appendChild(hdr);
  let firstOk = -1;
  UNITS.forEach((u, i) => {
    const locked = appMode === 'campaign' && ((u.minWave || 1) > battle.state.wave || (u.locked && !battle.state.unlockedJohnny));
    if (locked && (u.minWave || 1) > battle.state.wave + 2) return;
    const cantAfford = limited && (u.cost + extraCost) > coins;
    const o = document.createElement('option'); o.value = i; o.disabled = locked || cantAfford;
    if (o.disabled) o.style.color = '#64748b';
    o.textContent = locked ? `🔒 ${u.name} (Wave ${u.minWave})` : cantAfford ? `🚫 $${u.cost} ${u.name}` : appMode === 'survival' ? u.name : `$${u.cost} ${u.name}`;
    unitSel.appendChild(o);
    if (!o.disabled && firstOk === -1) firstOk = i;
  });
  const keep = Array.from(unitSel.options).find((o) => Number(o.value) === prevU && !o.disabled);
  unitSel.value = keep ? String(prevU) : firstOk !== -1 ? String(firstOk) : '-1';
}
function renderWpnOpts(coins, limited, coinPrefix, prevW, extraCost) {
  wpnSel.innerHTML = '';
  const hdr = document.createElement('option'); hdr.value = '-1'; hdr.disabled = true; hdr.style.color = '#facc15'; hdr.textContent = `${coinPrefix} — Pick Weapon`;
  wpnSel.appendChild(hdr);
  let firstOk = -1;
  WEAPONS.forEach((w, i) => {
    const cantAfford = limited && appMode !== 'survival' && (w.cost + extraCost) > coins;
    const o = document.createElement('option'); o.value = i; o.disabled = cantAfford;
    if (o.disabled) o.style.color = '#64748b';
    o.textContent = cantAfford ? `🚫 $${w.cost} ${w.name}` : appMode === 'survival' ? w.name : `$${w.cost} ${w.name}`;
    wpnSel.appendChild(o);
    if (!o.disabled && firstOk === -1) firstOk = i;
  });
  const keep = Array.from(wpnSel.options).find((o) => Number(o.value) === prevW && !o.disabled);
  wpnSel.value = keep ? String(prevW) : firstOk !== -1 ? String(firstOk) : '-1';
}
function refreshPickers(preferWeapon = false) {
  const coins = getAvailableCoins(), limited = Number.isFinite(coins), coinPrefix = limited ? `🪙 Coins: $${coins}` : '🪙 Coins: ∞';
  const prevU = Number(unitSel.value), prevW = Number(wpnSel.value);
  const minUCost = UNITS.reduce((m, u) => (appMode === 'campaign' && ((u.minWave || 1) > battle.state.wave || (u.locked && !battle.state.unlockedJohnny))) ? m : Math.min(m, u.cost), Infinity);
  if (preferWeapon) {
    renderWpnOpts(coins, limited, coinPrefix, prevW, limited ? minUCost : 0);
    const wCost = (limited && appMode !== 'survival' && Number(wpnSel.value) >= 0) ? WEAPONS[Number(wpnSel.value)].cost : 0;
    renderUnitOpts(coins, limited, coinPrefix, prevU, wCost);
  } else {
    renderUnitOpts(coins, limited, coinPrefix, prevU, 0);
    const uCost = (limited && appMode !== 'survival' && Number(unitSel.value) >= 0) ? UNITS[Number(unitSel.value)].cost : 0;
    renderWpnOpts(coins, limited, coinPrefix, prevW, uCost);
  }
}
function refreshUnitList() { refreshPickers(false); }
const getPwrCost = () => 60 + waveUpgrades * 50;
function updateHud() {
  const s = battle.state, w = WAVES[s.wave - 1] || WAVES[0], reds = battle.fighters.filter((f) => f.team === 'red').length, blues = battle.fighters.filter((f) => f.team === 'blue').length;
  coinPill.style.display = appMode === 'campaign' || appMode === 'pvp' ? 'inline-block' : 'none';
  coinPill.textContent = appMode === 'campaign' ? `🪙 $${s.coins}` : appMode === 'pvp' ? `🪙 $${pvpCoins}` : `🪙 $${s.coins}`;
  topBar.style.display = s.running ? 'none' : 'flex';
  dock.style.display = (s.running && appMode !== 'survival') ? 'none' : 'flex';
  pickRow.style.display = appMode === 'lab' ? 'none' : 'flex';
  stopBtn.style.display = s.running ? 'block' : 'none';
  pvpBar.style.display = (!s.running && appMode === 'pvp') ? 'flex' : 'none';
  if (s.running && appMode !== 'survival') { drawer.style.display = 'none'; overlay.style.display = 'none'; }
  modeSel.style.display = s.running ? 'none' : 'block';
  unitSel.style.display = appMode === 'lab' ? 'none' : 'block';
  dropZone.visible = !s.running && (appMode === 'campaign' || appMode === 'pvp');
  arenaSel.style.display = (!s.running && !arenaPicked && appMode !== 'survival' && arenaList.length) ? 'block' : 'none';
  const canPickFreeSkin = appMode === 'sandbox' || (appMode === 'campaign' && s.skinUnlocked);
  unlockSkinBtn.style.display = (!s.running && appMode === 'campaign' && !s.skinUnlocked) ? 'block' : 'none';
  skinSel.style.display = (!s.running && canPickFreeSkin) ? 'block' : 'none';
  const showChamp = s.champion && !s.running && appMode === 'campaign';
  const showRefund = !s.running && !showChamp && (appMode === 'campaign' || appMode === 'pvp' || appMode === 'sandbox');
  refundBtn.style.display = showRefund ? 'block' : 'none';
  if (!showRefund && refundMode) { refundMode = false; updateRefundBtn(); }
  pwrBtn.style.display = (!s.running && appMode === 'campaign' && !showChamp) ? 'block' : 'none';
  autoBtn.style.display = (!s.running && appMode !== 'survival') ? 'block' : 'none';
  fightBtn.style.display = (!s.running && appMode !== 'survival' && !showChamp) ? 'block' : 'none';
  nxtBtn.style.display = (!s.running && (s.waveWon || s.waveLost || showChamp) && appMode === 'campaign') ? 'block' : 'none';
  pwrBtn.textContent = waveUpgrades >= 2 ? '⚡ Maxed' : `⚡ +$${getPwrCost()}`;
  nxtBtn.textContent = showChamp ? '🏆 New Prestige' : s.waveWon ? '⏭️ Next Wave' : '🔄 Retry Wave';
  if (!s.running && appMode === 'campaign') saveGame(s);
  if (showChamp) { shake(0.3, 1.0); showRecord(); status.textContent = `🏆 CHAMPION #${s.champs}! Tap New Prestige!`; }
  else if (appMode === 'pvp' && !s.running && (blues > 0 || reds > 0)) status.textContent = blues > reds ? '🔵 BLUE TEAM WINS! Tap Reset!' : '🔴 RED TEAM WINS! Tap Reset!';
  else if (appMode === 'survival') status.textContent = `🔥 1vALL SURVIVAL — Wave ${s.survWave} | Left: ${reds}`;
  else if (appMode === 'sandbox') status.textContent = refundMode ? '↩️ SEND HOME MODE — Tap any unit to remove' : `🔵 ${blues} vs 🔴 ${reds} — Tap any row to drop`;
  else if (s.waveWon) status.textContent = `🎉 VICTORY! (${blues} Left Standing) Tap Next Wave!`;
  else if (s.waveLost) status.textContent = `💥 DEFEATED! (${reds} Enemies Left) Tap Retry Wave!`;
  else if (appMode === 'campaign') status.textContent = refundMode ? `↩️ SEND HOME MODE — Tap a blue unit to refund ($${s.coins})` : `⚔️ ${w.title} — Tap any of 4 rows (🔵${blues} vs 🔴${reds})`;
  refreshPickers(false);
}
const battle = createBattleManager(scene, sfx, updateHud, arenaMgr.obstacles);
let savedData = {};
try { savedData = JSON.parse(localStorage.getItem('johnnySimSave') || '{}'); Object.assign(battle.state, savedData); } catch {}
battle.state.running = false;
if (battle.state.champion) battle.state.champion = false;
const savedSkinIdx = (ARMORS || []).findIndex((a) => a.hex === battle.state.johnnyColor);
if (savedSkinIdx >= 0) skinSel.value = savedSkinIdx;
refreshUnitList();
function refundUnit(f) {
  if (!f || battle.state.running) return false;
  const idx = battle.fighters.indexOf(f); if (idx === -1) return false;
  const back = getUnitCost(f); scene.remove(f.mesh); battle.fighters.splice(idx, 1);
  swoopLeft = 0; onSwoopDone = null; squadSwooped = false;
  if (appMode === 'campaign' && f.team === 'blue') { battle.state.coins += back; battle.state.waveStartSquad = battle.snapshotBlues(); }
  else if (appMode === 'pvp') { pvpCoins += back; const di = pvpDraft.findIndex((d) => Math.hypot(d.x - f.mesh.position.x, d.z - f.mesh.position.z) < 0.8); if (di !== -1) pvpDraft.splice(di, 1); }
  sfx.play('hit'); updateHud();
  status.textContent = (appMode === 'campaign' || appMode === 'pvp') ? `↩️ Sent ${f.name} home (+$${back})!` : `↩️ Sent ${f.name} home!`;
  return true;
}
function findOpenSpot(team, tapX, tapZ, minSpace) {
  const isFree = (px, pz) => !battle.fighters.some((f) => f.team === team && Math.hypot(f.mesh.position.x - px, f.mesh.position.z - pz) < minSpace);
  if (isFree(tapX, tapZ)) return { x: tapX, z: tapZ };
  const zMin = team === 'red' ? -15.0 : 3.8, zMax = team === 'red' ? -3.8 : 15.0;
  for (let ring = 1; ring <= 14; ring++) {
    const r = ring * (minSpace * 0.65);
    for (let step = 0; step < 12; step++) {
      const ang = (step / 12) * Math.PI * 2;
      const cx = Math.max(-9.5, Math.min(9.5, tapX + Math.cos(ang) * r));
      const cz = Math.max(zMin, Math.min(zMax, tapZ + Math.sin(ang) * r));
      if (isFree(cx, cz)) return { x: cx, z: cz };
    }
  }
  return { x: tapX, z: tapZ };
}
async function deployAt(x, z) {
  if (battle.state.running || appMode === 'lab' || appMode === 'survival') return;
  const uIdx = Number(unitSel.value), wIdx = Number(wpnSel.value);
  if (uIdx < 0 || !UNITS[uIdx]) { status.textContent = '🪙 Not enough coins to deploy!'; sfx.play('hit'); return; }
  const u = UNITS[uIdx], w = (wIdx >= 0 && WEAPONS[wIdx]) ? WEAPONS[wIdx] : WEAPONS[0], totalCost = u.cost + w.cost;
  const team = appMode === 'campaign' ? 'blue' : appMode === 'pvp' ? (pvp.getRole() || spawnTeam) : spawnTeam;
  if (appMode === 'campaign') {
    x = Math.max(-9.5, Math.min(9.5, x)); z = Math.max(3.8, Math.min(15.0, z));
    if (battle.state.coins < totalCost) { status.textContent = `Need $${totalCost}! (Have $${battle.state.coins})`; sfx.play('hit'); return; }
  } else if (appMode === 'pvp') {
    x = Math.max(-9.5, Math.min(9.5, x));
    if (team === 'blue') z = Math.max(3.8, Math.min(15.0, z));
    if (team === 'red') z = Math.max(-15.0, Math.min(-3.8, z));
    if (pvpCoins < totalCost) { status.textContent = `Need $${totalCost}! (Have $${pvpCoins})`; sfx.play('hit'); return; }
  }
  const minSpace = Math.max(0.95, Math.min(1.65, (u.size || 1.4) * 0.85));
  const spot = findOpenSpot(team, x, z, minSpace);
  x = spot.x; z = spot.z;
  if (appMode === 'campaign') battle.state.coins -= totalCost;
  else if (appMode === 'pvp') { pvpCoins -= totalCost; pvpDraft.push({ u: u.id, w: w.id, x, z }); }
  await battle.spawn(u.id, team, x, z, null, w.id);
  sfx.play('laser'); updateHud();
  const fundsLeft = appMode === 'campaign' ? battle.state.coins : appMode === 'pvp' ? pvpCoins : Infinity;
  const minUnitCost = Math.min(...UNITS.map((item) => item.cost));
  if (Number.isFinite(fundsLeft) && fundsLeft < minUnitCost && !squadSwooped) {
    squadSwooped = true; triggerSquadSwoop(() => resetCam(team === 'red'));
  }
}
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let downXY = [0, 0], isDown = false, wasDragged = false;
renderer.domElement.addEventListener('pointerdown', (e) => { downXY = [e.clientX, e.clientY]; isDown = true; wasDragged = false; });
renderer.domElement.addEventListener('pointermove', (e) => { if (isDown && Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) > 16) { wasDragged = true; manualCamTimer = 4.0; swoopLeft = 0; onSwoopDone = null; } });
renderer.domElement.addEventListener('pointercancel', () => { isDown = false; wasDragged = false; });
renderer.domElement.addEventListener('pointerup', (e) => {
  const dragged = wasDragged || Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) > 16;
  isDown = false; wasDragged = false;
  if (dragged || battle.state.running || appMode === 'lab' || appMode === 'survival') return;
  ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hit = new THREE.Vector3(), hasGroundHit = ray.ray.intersectPlane(plane, hit) && hit.length() < 40;
  if (refundMode) {
    const myTeam = appMode === 'campaign' ? 'blue' : appMode === 'pvp' ? (pvp.getRole() || spawnTeam) : null;
    const candidates = battle.fighters.filter((f) => !myTeam || f.team === myTeam);
    let best = null, bestScore = Infinity; const bodyPt = new THREE.Vector3();
    for (const f of candidates) {
      const pos = f.mesh.position, h = 1.9 * f.sc, r = Math.max(0.8, 1.0 * f.sc);
      for (const yOff of [0.25 * h, 0.6 * h, 0.95 * h]) {
        bodyPt.set(pos.x, pos.y + yOff, pos.z); const rayDist = ray.ray.distanceToPoint(bodyPt);
        if (rayDist < r * 0.85 && rayDist < bestScore) { bestScore = rayDist; best = f; }
      }
      if (hasGroundHit) { const groundDist = Math.hypot(pos.x - hit.x, pos.z - hit.z); if (groundDist < r && groundDist < bestScore) { bestScore = groundDist; best = f; } }
    }
    if (best && refundUnit(best)) return;
    status.textContent = '↩️ Tap closer to a unit to send them home!'; sfx.play('hit'); return;
  }
  if (hasGroundHit) deployAt(hit.x, hit.z);
});
battleBar.style.cssText = 'display:flex;gap:5px;'; dock.appendChild(battleBar);
const refundBtn = mkBtn(battleBar, '↩️ Send Home', '#475569', () => { refundMode = !refundMode; updateRefundBtn(); updateHud(); });
function updateRefundBtn() { refundBtn.textContent = refundMode ? '✅ Place Mode' : '↩️ Send Home'; refundBtn.style.background = refundMode ? '#dc2626' : '#475569'; }
const autoBtn = mkBtn(battleBar, '⚡ Auto-Place', '#0284c7', async () => {
  refundMode = false; updateRefundBtn();
  const isRed = (appMode === 'sandbox' && spawnTeam === 'red') || (appMode === 'pvp' && (pvp.getRole() || spawnTeam) === 'red');
  const team = isRed ? 'red' : 'blue', uIdx = Number(unitSel.value), wIdx = Number(wpnSel.value);
  if (uIdx < 0 || !UNITS[uIdx]) { status.textContent = '🪙 Not enough coins to Auto-Place!'; sfx.play('hit'); return; }
  const u = UNITS[uIdx], w = (wIdx >= 0 && WEAPONS[wIdx]) ? WEAPONS[wIdx] : WEAPONS[0], totalCost = u.cost + w.cost;
  if (appMode === 'campaign' && battle.state.coins < totalCost) { status.textContent = `Need $${totalCost}! (Have $${battle.state.coins})`; sfx.play('hit'); return; }
  if (appMode === 'pvp' && pvpCoins < totalCost) { status.textContent = `Need $${totalCost}! (Have $${pvpCoins})`; sfx.play('hit'); return; }
  const existing = battle.fighters.filter((f) => f.team === team), total = existing.length + 1;
  const avgSc = (existing.reduce((a, b) => a + b.sc, 0) / existing.length || Math.max(1.0, (u.size || 1.4) * 0.65));
  existing.forEach((f, i) => { const slot = battle.getFormSlot(i, total, isRed, avgSc); f.spawnX = slot.x; f.spawnZ = slot.z; f.mesh.position.set(slot.x, 0, slot.z); });
  const slot = battle.getFormSlot(total - 1, total, isRed, avgSc); await deployAt(slot.x, slot.z);
});
const fightBtn = mkBtn(battleBar, '⚔️ FIGHT!', '#16a34a', () => {
  refundMode = false; updateRefundBtn();
  if (appMode === 'pvp') { if (!pvpDraft.length) { status.textContent = 'Place at least 1 unit first!'; return; } pvp.setReady(pvpDraft); return; }
  if (!battle.fighters.some((f) => f.team === 'blue') || !battle.fighters.some((f) => f.team === 'red')) { status.textContent = 'Tap Blue Zone or Place 1 unit first!'; return; }
  const launchCombat = () => { if (battle.startBattle()) { manualCamTimer = 0; arenaSel.style.display = 'none'; shake(0.22, 0.25); } };
  if (!squadSwooped) { squadSwooped = true; triggerSquadSwoop(launchCombat); }
  else { swoopLeft = 0; onSwoopDone = null; launchCombat(); }
});
let waveUpgrades = 0;
const pwrBtn = mkBtn(battleBar, '+60 ⚔️', '#9333ea', () => {
  if (appMode === 'pvp') { status.textContent = 'Use your 600🪙 to draft units in PvP!'; return; }
  if (waveUpgrades >= 2) { status.textContent = 'Max 2 power-ups per wave!'; return; }
  const cost = getPwrCost();
  if (appMode === 'campaign' && battle.state.coins < cost) { status.textContent = `Need $${cost} for +Power!`; return; }
  if (appMode === 'campaign') battle.state.coins -= cost;
  waveUpgrades++; battle.state.hpMult += 0.24; battle.state.dmgMult += 0.22;
  for (const f of battle.fighters) {
    if (f.team === 'blue') {
      f.setLvl = (f.setLvl || 1) + 2;
      f.maxHp = Math.round(f.maxHp * 1.25); f.hp = f.maxHp; f.dmg = Math.round(f.dmg * 1.25);
      f.hpFill.scale.x = 1; f.hpFill.position.x = 0;
      const baseScale = f.baseSc || f.baseScale || f.sc || 1.0;
      f.baseSc = baseScale;
      f.sc = Math.min(baseScale * 1.9, baseScale * (1 + (f.setLvl - 1) * 0.06));
      f.mesh.scale.setScalar(f.sc);
    }
  }
  sfx.play('victory'); shake(0.2, 0.25); updateHud();
  status.textContent = `⚡ Squad Powered Up! (${2 - waveUpgrades} upgrades left this wave)`;
});
const nxtBtn = mkBtn(battleBar, '🔄 Reset', '#ea580c', async () => {
  refundMode = false; updateRefundBtn(); squadSwooped = false;
  battle.state.running = false; battle.state.finisher = null; overlay.style.display = 'none'; waveUpgrades = 0;
  if (appMode === 'pvp') { battle.clearTeam(); pvpCoins = 600; pvpDraft = []; resetCam(pvp.getRole() || spawnTeam === 'red'); updateHud(); return; }
  if (appMode === 'campaign' && battle.state.champion) { await prestigeReset(); return; }
  const won = battle.state.waveWon, restore = !won && appMode === 'campaign';
  if (won) battle.state.wave = Math.min(WAVES.length, battle.state.wave + 1);
  if (!won && !restore) battle.clearTeam();
  refreshUnitList(); await battle.loadWave(battle.state.wave, won, restore); resetCam();
});
const labBar = document.createElement('div'); labBar.style.cssText = 'display:none;flex-wrap:wrap;gap:6px;'; dock.appendChild(labBar);
mkBtn(labBar, '🦖 Godzilla Skin', '#0ea5e9', () => { const label = bossLab.cycleArmor(); const idx = (ARMORS || []).findIndex((a) => a.name === label); if (idx >= 0) skinSel.value = idx; saveGame(battle.state); status.textContent = `${label} (Active in Battle!)`; });
mkBtn(labBar, '🦖 Mount', '#d97706', () => { battle.state.johnnyMount = (battle.state.johnnyMount + 1) % 3; saveGame(battle.state); status.textContent = bossLab.cycleMount(); });
mkBtn(labBar, '☢️ Atomic', '#1d4ed8', () => { bossLab.triggerUltimate('atomic'); shake(0.25, 0.3); });
mkBtn(labBar, '☄️ Meteor', '#ea580c', () => { bossLab.triggerUltimate('meteor'); shake(0.28, 0.35); });
mkBtn(labBar, '🦶 Stomp', '#16a34a', () => { bossLab.triggerUltimate('stomp'); shake(0.32, 0.3); });
mkBtn(labBar, '💥 Omega', '#9333ea', () => { bossLab.triggerUltimate('omega'); shake(0.25, 0.3); });
const bossLab = createBossLab(scene, sfx);
const clock = new THREE.Clock(), camGoal = new THREE.Vector3(), posGoal = new THREE.Vector3();
(function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const showSurvivors = !battle.state.running && (battle.state.waveWon || battle.state.waveLost || (appMode === 'pvp' && battle.fighters.length > 0 && !(battle.fighters.some((f) => f.team === 'blue') && battle.fighters.some((f) => f.team === 'red'))));
  if (!battle.state.running && swoopLeft > 0) {
    swoopLeft = Math.max(0, swoopLeft - dt * 3.1);
    const angle = swoopEndAngle + swoopLeft;
    controls.target.set(swoopCx, 1.2, swoopCz);
    camera.position.set(swoopCx + Math.sin(angle) * swoopR, swoopH, swoopCz + Math.cos(angle) * swoopR);
    if (swoopLeft <= 0 && onSwoopDone) { const cb = onSwoopDone; onSwoopDone = null; cb(); }
  } else if (manualCamTimer > 0) { manualCamTimer -= dt; }
  else if (battle.state.finisher && appMode !== 'lab') {
    const fin = battle.state.finisher, myTeam = (appMode === 'pvp' && (pvp.getRole() || spawnTeam === 'red')) ? 'red' : 'blue', dir = myTeam === 'red' ? -1 : 1, zoomDist = Math.max(4.5, fin.sc * 3.6);
    camGoal.set(fin.x, fin.y, fin.z); posGoal.set(fin.x, fin.y + 3.2 + fin.sc * 0.45, fin.z + zoomDist * dir);
    controls.target.lerp(camGoal, dt * 4.5); camera.position.lerp(posGoal, dt * 3.8);
  } else if ((battle.state.running || showSurvivors) && battle.fighters.length && appMode !== 'lab') {
    const myTeam = (appMode === 'pvp' && (pvp.getRole() || spawnTeam === 'red')) ? 'red' : 'blue', dir = myTeam === 'red' ? -1 : 1;
    const mySquad = battle.fighters.filter((f) => f.team === myTeam), foes = battle.fighters.filter((f) => f.team !== myTeam), primary = mySquad.length ? mySquad : battle.fighters;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, backZ = -Infinity * dir, maxSc = 1.1;
    for (const f of battle.fighters) { if (f.spectTimer && f.isJohnny && f.spectTimer > 0.35) shake(0.22, 0.22); }
    for (const f of primary) {
      const p = f.mesh.position, pad = 0.95 * f.sc;
      if (p.x - pad < minX) minX = p.x - pad;
      if (p.x + pad > maxX) maxX = p.x + pad;
      if (p.z - pad < minZ) minZ = p.z - pad;
      if (p.z + pad > maxZ) maxZ = p.z + pad;
      backZ = myTeam === 'red' ? Math.min(backZ, p.z - pad) : Math.max(backZ, p.z + pad);
      maxSc = Math.max(maxSc, f.sc);
    }
    let foeCenterX = (minX + maxX) * 0.5;
    if (foes.length && battle.state.running) { let fSumX = 0; for (const e of foes) fSumX += e.mesh.position.x; foeCenterX = fSumX / foes.length; }
    const rawCx = ((minX + maxX) * 0.5) * 0.72 + foeCenterX * 0.28;
    const cx = Math.abs(rawCx - controls.target.x) > 0.35 ? Math.max(-10, Math.min(10, rawCx)) : controls.target.x;
    const cz = Math.max(-12, Math.min(12, (minZ + maxZ) * 0.5));
    const spreadX = Math.max(3.6, maxX - minX), spreadZ = Math.max(2.5, maxZ - minZ), portraitScale = innerWidth < innerHeight ? 1.30 : 0.92;
    const rawSetback = (spreadX * 0.68 + spreadZ * 0.28 + maxSc * 1.45) * portraitScale;
    const minSetback = showSurvivors ? 8.8 + maxSc * 1.4 : (primary.length <= 2 ? 9.8 + maxSc * 1.4 : 11.2 + maxSc * 1.5);
    const setback = Math.max(minSetback, Math.min(18.0, rawSetback)), camY = Math.max(5.2, 4.4 + setback * 0.18 + maxSc * 0.38);
    camGoal.set(cx, 1.0 + maxSc * 0.25, cz - 2.4 * dir); posGoal.set(cx, camY, backZ + setback * dir);
    controls.target.lerp(camGoal, dt * 3.0); camera.position.lerp(posGoal, dt * 2.8);
  }
  arenaMgr.update(dt); battle.update(dt, camera); bossLab.update(dt, clock.elapsedTime); controls.update();
  if (shakeTime > 0) { shakeTime -= dt; camera.position.x += (Math.random() - 0.5) * shakeMag; camera.position.y += (Math.random() - 0.5) * shakeMag; }
  renderer.render(scene, camera);
})();
const initSquad = (savedData.squad && savedData.squad.length) ? savedData.squad : (savedData.waveStartSquad || []);
for (let i = 0; i < initSquad.length; i++) {
  const b = initSquad[i], slot = battle.getFormSlot(i, initSquad.length, false, 1.0);
  await battle.spawn(b.id, 'blue', slot.x, slot.z, null, b.wId || 'none');
}
if (!battle.fighters.some((f) => f.team === 'blue') && (battle.state.coins || 0) < 15) {
  battle.state.coins = Math.max(battle.state.waveStartCoins || 0, 120 + battle.state.wave * 60);
}
await battle.loadWave(battle.state.wave);
resetCam(false);
})();
