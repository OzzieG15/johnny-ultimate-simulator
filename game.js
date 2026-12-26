import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
(async () => {
if (new URLSearchParams(location.search).get('reset') === '1') {
  localStorage.removeItem('johnnySimSave');
  history.replaceState(null, '', location.pathname);
}
const t = '?v=' + Date.now();
const [ audioMod, arenaMod, unitsMod, wpnMod, battleMod, labMod, pvpMod ] = await Promise.all([
  import('./audio.js' + t), import('./arenas.js' + t), import('./units.js' + t),
  import('./weapons.js' + t), import('./battle.js' + t), import('./bosslab.js' + t), import('./pvp.js' + t)
]);
const { sfx } = audioMod, trackList = audioMod.TRACKS || [];
const arenaList = arenaMod.ARENAS || arenaMod.arenas || arenaMod.default || [];
const { createArenaManager } = arenaMod, { UNITS } = unitsMod, { WEAPONS } = wpnMod;
const { createBattleManager } = battleMod, { createBossLab, ARMORS } = labMod, { createPvpManager } = pvpMod;
const status = document.getElementById('status'), scene = new THREE.Scene();
status.style.cssText += ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block;';
const hudTitle = document.querySelector('#hud strong');
const coinPill = document.createElement('span'); coinPill.style.cssText = 'float:right;background:#0f172a;color:#facc15;padding:2px 8px;border-radius:8px;border:1px solid #facc15;font-size:12px;font-weight:900;';
const bestPill = document.createElement('span'); bestPill.style.cssText = 'float:right;margin-right:5px;background:#0f172a;color:#38bdf8;padding:2px 7px;border-radius:8px;border:1px solid #38bdf8;font-size:12px;font-weight:900;';
hudTitle.appendChild(coinPill); hudTitle.appendChild(bestPill);
const overlay = document.createElement('div');
overlay.style.cssText = 'position:fixed;top:20%;left:14px;right:14px;background:rgba(15,23,42,0.95);border:2px solid #facc15;border-radius:16px;padding:16px;text-align:center;color:#facc15;font-weight:900;font-size:18px;z-index:50;display:none;box-shadow:0 0 20px rgba(250,204,21,0.5);';
document.body.appendChild(overlay);
let titleTaps = 0, lastTitleTap = 0;
hudTitle.addEventListener('click', () => {
  const now = Date.now();
  titleTaps = (now - lastTitleTap < 450) ? titleTaps + 1 : 1;
  lastTitleTap = now;
  if (titleTaps >= 7) {
    titleTaps = 0;
    overlay.innerHTML = `<div style="color:#fff;font-size:14px;line-height:1.8;margin-bottom:12px;">Reset all stats, coins, skins &amp; wave progress to a brand-new slate?</div><div style="display:flex;gap:8px;justify-content:center;"></div>`;
    const row = overlay.lastChild;
    mkBtn(row, 'Yes, Wipe All', '#dc2626', () => { localStorage.removeItem('johnnySimSave'); location.reload(); });
    mkBtn(row, 'Cancel', '#475569', () => { overlay.style.display = 'none'; });
    overlay.style.display = 'block';
  }
});
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.5, 300);
camera.position.set(0, 17, 25);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true; renderer.domElement.style.touchAction = 'none';
document.body.style.touchAction = 'none'; document.body.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.9, 1.5); controls.enableDamping = true;
controls.minDistance = 7; controls.maxDistance = 45; controls.maxPolarAngle = Math.PI * 0.485;
const clampCamInside = (v) => { v.x = Math.max(-21.5, Math.min(21.5, v.x)); v.y = Math.max(4.4, Math.min(28.5, v.y)); v.z = Math.max(-24.5, Math.min(24.5, v.z)); return v; };
const getMyTeam = (forcedRed = null) => forcedRed !== null ? (forcedRed ? 'red' : 'blue') : ((appMode === 'pvp' && pvp.getRole() === 'client') ? 'red' : ((appMode === 'sandbox' && spawnTeam === 'red') ? 'red' : 'blue'));
const computeFrustumPose = (list, yawAngle, pitchAngle, padMult, minDist, maxDist) => {
  const aspect = Math.max(0.45, innerWidth / Math.max(1, innerHeight));
  const fovRad = THREE.MathUtils.degToRad(camera.fov);
  const tanV = Math.tan(fovRad * 0.5), tanH = tanV * aspect;
  const sinY = Math.sin(yawAngle), cosY = Math.cos(yawAngle), sinP = Math.sin(pitchAngle), cosP = Math.cos(pitchAngle);
  const fwdX = -sinY * cosP, fwdY = -sinP, fwdZ = -cosY * cosP;
  const rightX = cosY, rightZ = -sinY;
  const upX = -sinY * sinP, upY = cosP, upZ = -cosY * sinP;
  let minR = Infinity, maxR = -Infinity, minU = Infinity, maxU = -Infinity, minF = Infinity, maxF = -Infinity, maxSc = 0.7;
  for (const pt of list) {
    const rad = pt.r || 1.0;
    const pr = pt.x * rightX + pt.z * rightZ;
    const pu = pt.x * upX + pt.y * upY + pt.z * upZ;
    const pf = pt.x * fwdX + pt.y * fwdY + pt.z * fwdZ;
    if (pr - rad < minR) minR = pr - rad; if (pr + rad > maxR) maxR = pr + rad;
    if (pu - rad < minU) minU = pu - rad; if (pu + rad > maxU) maxU = pu + rad;
    if (pf - rad < minF) minF = pf - rad; if (pf + rad > maxF) maxF = pf + rad;
    if ((pt.sc || 0) > maxSc) maxSc = pt.sc;
  }
  const cR = (minR + maxR) * 0.5, cU = (minU + maxU) * 0.5, cF = (minF + maxF) * 0.5;
  const cx = cR * rightX + cU * upX + cF * fwdX;
  const cy = Math.max(0.6 + maxSc * 0.28, cU * upY + cF * fwdY);
  const cz = cR * rightZ + cU * upZ + cF * fwdZ;
  const halfW = Math.max(2.6, (maxR - minR) * 0.5 * padMult);
  const halfH = Math.max(2.6, (maxU - minU) * 0.5 * padMult);
  const depthHalf = Math.max(1.4, (maxF - minF) * 0.5);
  const dist = Math.max(minDist, Math.min(maxDist, Math.max(halfW / tanH, halfH / tanV) + depthHalf * 0.72));
  return { cx, cy, cz, px: cx - fwdX * dist, py: Math.max(4.5, cy - fwdY * dist), pz: cz - fwdZ * dist, maxSc };
};
const triggerSquadSwoop = (onDone = null) => {
  const myTeam = getMyTeam();
  const squad = battle.fighters.filter((f) => f.team === myTeam);
  if (!squad.length) { if (onDone) onDone(); return; }
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, maxSc = 0.65;
  for (const f of squad) { const p = f.mesh.position, pad = f.sc; minX = Math.min(minX, p.x - pad); maxX = Math.max(maxX, p.x + pad); minZ = Math.min(minZ, p.z - pad); maxZ = Math.max(maxZ, p.z + pad); maxSc = Math.max(maxSc, f.sc); }
  swoopCx = Math.max(-5, Math.min(5, (minX + maxX) * 0.5));
  swoopCz = myTeam === 'red' ? Math.max(-10, Math.min(-8, (minZ + maxZ) * 0.5)) : Math.max(6, Math.min(10, (minZ + maxZ) * 0.5));
  swoopR = Math.max(4.4, Math.min(8.0, Math.max(maxX - minX, maxZ - minZ) * 0.56));
  swoopH = Math.max(4.0, 3.2 + maxSc * 0.8); swoopEndAngle = (myTeam === 'red' ? Math.PI : 0) + 0.08; swoopLeft = Math.PI * 1.55; onSwoopDone = onDone; manualCamTimer = 0;
};
const resetCam = (forcedRed = null) => {
  swoopLeft = 0; onSwoopDone = null;
  const myTeam = getMyTeam(forcedRed), dir = myTeam === 'red' ? -1 : 1;
  const myUnits = battle.fighters.filter((f) => f.team === myTeam);
  const pts = myUnits.map((f) => ({ x: f.mesh.position.x, y: f.sc * 0.95, z: f.mesh.position.z, r: Math.max(1.2, f.sc * 1.25), sc: f.sc }));
  if (pts.length) pts.push({ x: 0, y: 0.8, z: 2.5 * dir, r: 2.0, sc: 0.9 });
  else pts.push({ x: -4.2, y: 0.8, z: 15.8 * dir, r: 2.2, sc: 0.9 }, { x: 4.2, y: 0.8, z: 15.8 * dir, r: 2.2, sc: 0.9 }, { x: 0, y: 0.8, z: -6.0 * dir, r: 2.0, sc: 0.9 });
  const baseYaw = (myTeam === 'red' ? Math.PI : 0) + 0.52;
  const pitch = innerWidth > innerHeight ? 0.54 : 0.46;
  const pose = computeFrustumPose(pts, baseYaw, pitch, pts.length > 1 ? 1.22 : 1.35, 9.5, 34.0);
  controls.enableDamping = false; controls.target.set(pose.cx, pose.cy, pose.cz);
  clampCamInside(camera.position.set(pose.px, pose.py, pose.pz));
  controls.update(); controls.enableDamping = true;
};
window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); if (!battle.state.running && swoopLeft <= 0 && appMode !== 'lab') resetCam(); });
let audioUnlocked = false;
window.addEventListener('pointerdown', () => {
  if (!audioUnlocked) { audioUnlocked = true;
    if (sfx.ctx && sfx.ctx.state === 'suspended') sfx.ctx.resume().catch(() => {});
    sfx.play('click'); if (!sfx.muted && !sfx.musicMuted && sfx.bgm && sfx.bgm.paused) sfx.bgm.play().catch(() => {}); }
}, { passive: true });
let manualCamTimer = 0, shakeTime = 0, shakeMag = 0, arenaPicked = false, bossCycle = 0, refundMode = false, combatCamClock = 0;
let swoopLeft = 0, swoopCx = 0, swoopCz = 5, swoopR = 7.5, swoopH = 6.3, swoopEndAngle = 0, onSwoopDone = null, squadSwooped = false;
const shake = (mag = 0.24, dur = 0.25) => { shakeMag = Math.max(shakeMag, mag); shakeTime = Math.max(shakeTime, dur); };
scene.add(new THREE.HemisphereLight(0xffffff, 0x475569, 2.4));
const dirLight = new THREE.DirectionalLight(0xffffff, 2.0); dirLight.position.set(10, 22, 14); dirLight.castShadow = true; scene.add(dirLight);
const dock = document.createElement('div');
const arenaMgr = createArenaManager(scene, dock);
const dropZone = new THREE.Group();
[9.6, 11.4, 13.2, 15.0].forEach((rz, idx) => {
  const band = new THREE.Mesh(new THREE.PlaneGeometry(23.2, 1.7), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: idx % 2 === 0 ? 0.16 : 0.08, side: THREE.DoubleSide }));
  band.rotation.x = -Math.PI / 2; band.position.set(0, 0.04, rz); dropZone.add(band);
});
const borderPts = [new THREE.Vector3(-11.6, 0.06, 8.7), new THREE.Vector3(11.6, 0.06, 8.7), new THREE.Vector3(11.6, 0.06, 16.0), new THREE.Vector3(-11.6, 0.06, 16.0), new THREE.Vector3(-11.6, 0.06, 8.7)];
dropZone.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(borderPts), new THREE.LineBasicMaterial({ color: 0x38bdf8 })));
const foePts = [new THREE.Vector3(-11.6, 0.07, -8.7), new THREE.Vector3(11.6, 0.07, -8.7), new THREE.Vector3(11.6, 0.07, -16.0), new THREE.Vector3(-11.6, 0.07, -16.0), new THREE.Vector3(-11.6, 0.07, -8.7)];
dropZone.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(foePts), new THREE.LineBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.45 })));
scene.add(dropZone);
let appMode = 'campaign', spawnTeam = 'blue', pvpCoins = 600, pvpDraft = [];
const topBar = document.createElement('div'); topBar.style.cssText = 'position:fixed;top:64px;left:10px;right:10px;display:flex;align-items:center;gap:5px;z-index:20;';
document.body.appendChild(topBar);
const mkBtn = (parent, txt, bg, fn, flex = '1') => { const b = document.createElement('button'); b.textContent = txt; b.style.cssText = `flex:${flex};min-width:0;padding:8px 5px;border:none;border-radius:8px;background:${bg};color:#fff;font-weight:800;font-size:12px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:auto;`; b.onclick = fn; parent.appendChild(b); return b; };
const mkSel = (parent, items, fn, flex = '1', bg = '#1e293b', border = '#38bdf8') => { const s = document.createElement('select'); s.style.cssText = `flex:${flex};min-width:0;padding:8px 4px;border-radius:8px;background:${bg};color:#fff;border:1px solid ${border};font-weight:700;font-size:12px;`; items.forEach(([v, l], i) => { const o = document.createElement('option'); o.value = i; o.textContent = l; s.appendChild(o); }); s.onchange = () => fn(Number(s.value)); parent.appendChild(s); return s; };
const pvp = createPvpManager((msg) => status.textContent = msg, async (role, myList, foeList) => {
  appMode = 'pvp'; battle.clearTeam(); swoopLeft = 0; onSwoopDone = null; manualCamTimer = 0; combatCamClock = 0; arenaSel.style.display = 'none';
  for (const item of myList) await battle.spawn(item.u, role, item.x, item.z, null, item.w);
  for (const item of foeList) await battle.spawn(item.u, role === 'blue' ? 'red' : 'blue', item.x, item.z, null, item.w);
  battle.startBattle(); shake(0.24, 0.25);
});
const fmtTime = (sec) => sec ? `${Math.floor(sec / 60)}m${String(sec % 60).padStart(2, '0')}s` : '-';
function showRecords() {
  const s = battle.state, topWave = Math.max(s.bestWave || 1, s.wave || 1);
  overlay.innerHTML = `<div style="color:#fff;font-size:13px;line-height:1.75;margin:8px 0;">🏆 Championships Won: <b>${s.champs}</b><br>🔥 Best Endless Wave: <b>Wave ${topWave}</b><br>⚡ Fastest Campaign Clear: <b>${fmtTime(s.bestTime)}</b><br>💀 Best 1vAll Survival: <b>Wave ${s.bestSurv}</b><br>💰 Highest Coin Bank: <b>$${s.bestCoins}</b></div>`;
  mkBtn(overlay, 'Close', '#0284c7', () => { overlay.style.display = 'none'; }).style.padding = '9px 18px';
  overlay.style.display = 'block';
}
async function prestigeReset() {
  waveUpgrades = 0; squadSwooped = false; battle.clearTeam(); battle.state.wave = 1; battle.state.coins = 200; battle.state.waveStartCoins = 200;
  battle.state.waveStartSquad = []; battle.state.hpMult = 1.0; battle.state.dmgMult = 1.0; battle.state.champion = false; battle.state.waveWon = false; battle.state.waveLost = false;
  saveGame(battle.state); refreshUnitList(); await battle.loadWave(1, false, false); resetCam(false);
}
const modeList = [['campaign', '🏆 Campaign'], ['survival', '💀 1vAll Survival'], ['pvp', '📡 2-Device PvP'], ['sandbox', '🧪 Sandbox'], ['lab', '🧬 Johnny Lab']];
const modeSel = mkSel(topBar, modeList, async (idx) => {
  pvp.close(); appMode = modeList[idx][0]; battle.state.mode = appMode; waveUpgrades = 0; refundMode = false; squadSwooped = false;
  battle.state.running = false; battle.state.waveLost = false; battle.state.champion = false; battle.state.finisher = null; swoopLeft = 0; onSwoopDone = null; manualCamTimer = 0; combatCamClock = 0; overlay.style.display = 'none';
  teamBtn.style.display = appMode === 'sandbox' ? 'block' : 'none'; bossBtn.style.display = appMode === 'sandbox' ? 'block' : 'none';
  pvpBar.style.display = appMode === 'pvp' ? 'flex' : 'none'; unitSel.style.display = appMode === 'lab' ? 'none' : 'block'; pickRow.style.display = appMode === 'lab' ? 'none' : 'flex'; battleBar.style.display = appMode === 'lab' ? 'none' : 'flex';
  labBar.style.display = appMode === 'lab' ? 'flex' : 'none'; bossLab.setVisible(appMode === 'lab');
  if (appMode === 'lab') { battle.clearTeam(); dropZone.visible = false; arenaSel.style.display = arenaList.length ? 'block' : 'none'; camera.position.set(0, 6, 11); status.textContent = '🧬 Customize Johnny & Test Ultimates!'; }
  else if (appMode === 'survival') { dropZone.visible = false; arenaSel.style.display = 'none'; refreshUnitList(); await battle.startSurvival(true); resetCam(false); }
  else if (appMode === 'pvp') { battle.clearTeam(); pvpCoins = 600; pvpDraft = []; spawnTeam = 'blue'; dropZone.rotation.y = 0; resetCam(false); refreshUnitList(); arenaSel.style.display = 'none'; status.textContent = '📡 Tap Host (Blue) or Enter Code (Red)!'; }
  else if (appMode === 'sandbox') { battle.clearTeam(); resetCam(); refreshUnitList(); status.textContent = '🧪 Sandbox: Tap Floor or Spawn Bosses!'; }
  else { dropZone.rotation.y = 0; refreshUnitList(); await battle.loadWave(battle.state.wave, false); resetCam(false); }
});
const arenaSel = mkSel(topBar, arenaList.map((a) => [a.name || 'Arena', a.name || 'Arena']), (i) => { arenaMgr.setArena(i); sfx.play('laser'); arenaPicked = true; updateHud(); status.textContent = `Arena: ${arenaList[i] && arenaList[i].name || 'Selected'}`; }, '1.15');
if (!arenaList.length) arenaSel.style.display = 'none';
const unlockSkinBtn = mkBtn(topBar, 'Unlock Skins $45', '#d97706', () => {
  if (battle.state.coins < 45) { status.textContent = 'Need $45 to unlock Godzilla Skins!'; sfx.play('hit'); return; }
  battle.state.coins -= 45; battle.state.skinUnlocked = true;
  const firstColor = (ARMORS || []).find((a) => a.hex && a.hex !== 0x0f0f0f) || (ARMORS && ARMORS[1]);
  if (firstColor) { battle.applyJohnnySkin(firstColor.hex); const idx = ARMORS.indexOf(firstColor); if (idx >= 0) skinSel.value = idx; }
  saveGame(battle.state); sfx.play('victory'); shake(0.18, 0.2); updateHud(); status.textContent = 'Godzilla Skins Unlocked (+8% HP/DMG)!';
}, '1.1');
const skinSel = mkSel(topBar, (ARMORS || []).map((a) => [a.name, a.name]), (i) => { const picked = ARMORS[i] || ARMORS[0]; battle.applyJohnnySkin(picked.hex); saveGame(battle.state); sfx.play('laser'); updateHud(); status.textContent = `Skin: ${picked.name}`; }, '1.15', '#0f172a', '#38bdf8');
skinSel.style.display = 'none';
const teamBtn = mkBtn(topBar, '🔵 Blue', '#2563eb', () => { spawnTeam = spawnTeam === 'blue' ? 'red' : 'blue'; teamBtn.textContent = spawnTeam === 'blue' ? '🔵 Blue' : '🔴 Red'; teamBtn.style.background = spawnTeam === 'blue' ? '#2563eb' : '#e11d48'; resetCam(); });
teamBtn.style.display = 'none';
const bossBtn = mkBtn(topBar, '👑 Boss', '#be123c', async () => { const list = ['supreme_johnny', 'johnny', 'blue_demon', 'yeti_alpha', 'mush_king', 'dragon_evo', 'demon_alt', 'trex']; await battle.spawn(list[bossCycle++ % list.length], 'red', 0, -13); status.textContent = '👑 Final Boss Spawned!'; });
bossBtn.style.display = 'none';
const gearBtn = mkBtn(topBar, '⚙️', '#334155', () => { drawer.style.display = drawer.style.display === 'none' ? 'flex' : 'none'; }, '0 0 36px');
const pvpBar = document.createElement('div'); pvpBar.style.cssText = 'position:fixed;top:110px;left:10px;right:10px;display:none;gap:5px;z-index:20;'; document.body.appendChild(pvpBar);
mkBtn(pvpBar, '📡 Host', '#2563eb', async () => { spawnTeam = 'blue'; pvpCoins = 600; pvpDraft = []; battle.clearTeam(); dropZone.rotation.y = 0; resetCam(false); updateHud(); await pvp.host(); });
const codeIn = document.createElement('input'); codeIn.placeholder = '4-Digit Code'; codeIn.maxLength = 4; codeIn.inputMode = 'numeric'; codeIn.style.cssText = 'width:94px;padding:7px;border-radius:8px;border:1px solid #38bdf8;background:#0f172a;color:#fff;font-weight:800;text-align:center;font-size:12px;'; pvpBar.appendChild(codeIn);
mkBtn(pvpBar, '🔗 Join (Red)', '#e11d48', async () => { if (await pvp.joinRoom(codeIn.value)) { spawnTeam = 'red'; pvpCoins = 600; pvpDraft = []; battle.clearTeam(); dropZone.rotation.y = Math.PI; resetCam(true); updateHud(); } });
const stopBtn = mkBtn(document.body, '🛑 Stop', '#dc2626', async () => { battle.state.running = false; battle.state.waveLost = false; battle.state.finisher = null; swoopLeft = 0; onSwoopDone = null; manualCamTimer = 0; combatCamClock = 0; if (appMode === 'survival') await battle.startSurvival(true); if (appMode === 'campaign') await battle.loadWave(battle.state.wave, false, true); resetCam(); });
stopBtn.style.cssText = 'position:fixed;bottom:14px;right:14px;padding:8px 14px;border:none;border-radius:10px;background:#dc2626;color:#fff;font-weight:800;font-size:13px;z-index:20;display:none;';
const drawer = document.createElement('div'); drawer.style.cssText = 'position:fixed;top:110px;left:10px;right:10px;display:none;flex-wrap:wrap;gap:6px;background:rgba(15,23,42,0.95);padding:10px;border-radius:12px;border:1px solid #38bdf8;z-index:25;'; document.body.appendChild(drawer);
const savedTrack = Math.max(0, Math.min(trackList.length - 1, Number(localStorage.getItem('johnnyTrack') || 0)));
if (trackList[savedTrack]) sfx.setTrack(savedTrack);
const trackSel = mkSel(drawer, trackList.length ? trackList.map((tr, idx) => [`${idx + 1}. ${tr.name}`, `${idx + 1}. ${tr.name}`]) : [['1. Default Song', '1. Default Song']], (i) => { localStorage.setItem('johnnyTrack', String(i)); sfx.muted = false; sfx.musicMuted = false; muteBtn.textContent = '🔊 Sound On'; muteSfxBtn.textContent = '🎵 Sound On'; if (trackList[i]) { sfx.setTrack(i); status.textContent = `Playing: ${trackList[i].name}`; } }, '1 1 100%', '#0f172a', '#facc15');
trackSel.value = String(savedTrack);
const muteBtn = mkBtn(drawer, '🎵 Music On', '#0284c7', () => { muteBtn.textContent = sfx.toggleMusic() ? '🔇 Music Off' : '🎵 Music On'; }, '1 1 44%');
const muteSfxBtn = mkBtn(drawer, '🔊 Sound On', '#475569', () => { sfx.muted = !sfx.muted; if (sfx.muted) sfx.bgm.pause(); else if (!sfx.musicMuted) sfx.bgm.play().catch(() => {}); muteSfxBtn.textContent = sfx.muted ? '🔇 Muted' : '🔊 Sound On'; }, '1 1 44%');
mkBtn(drawer, '🏆 Records', '#d97706', () => { drawer.style.display = 'none'; showRecords(); }, '1 1 44%');
mkBtn(drawer, '🔄 Wave 1', '#dc2626', async () => { drawer.style.display = 'none'; await prestigeReset(); }, '1 1 44%');
dock.style.cssText = 'position:fixed;bottom:10px;left:10px;right:10px;display:flex;flex-direction:column;gap:6px;z-index:20;';
document.body.appendChild(dock);
const pickRow = document.createElement('div'); pickRow.style.cssText = 'display:flex;gap:5px;'; dock.appendChild(pickRow);
const unitSel = mkSel(pickRow, [], async () => {
  const uidx = Number(unitSel.value);
  if (uidx >= 0 && UNITS[uidx] && appMode === 'survival') {
    battle.state.survivalUnit = UNITS[uidx].id; await battle.startSurvival(true);
    const blue = battle.fighters.find((f) => f.team === 'blue');
    if (blue && blue.id !== UNITS[uidx].id) { battle.clearTeam('blue'); await battle.spawn(UNITS[uidx].id, 'blue', 0, 6, null, battle.state.survivalWpn || 'none'); }
    refreshPickers(false);
  }
});
const wpnSel = mkSel(pickRow, [], async () => {
  const widx = Number(wpnSel.value);
  if (widx >= 0 && WEAPONS[widx]) {
    battle.state.survivalWpn = WEAPONS[widx].id;
    if (appMode === 'survival') {
      await battle.startSurvival(true);
      const uidx = Number(unitSel.value), blue = battle.fighters.find((f) => f.team === 'blue');
      if (uidx >= 0 && UNITS[uidx] && blue && blue.id !== UNITS[uidx].id) { battle.clearTeam('blue'); await battle.spawn(UNITS[uidx].id, 'blue', 0, 6, null, WEAPONS[widx].id); }
    }
    refreshPickers(true);
  }
});
const getAvailableCoins = () => appMode === 'campaign' ? battle.state.coins : appMode === 'pvp' ? pvpCoins : Infinity;
const getUnitCost = (f) => { const u = UNITS.find((x) => x.id === f.id), w = WEAPONS.find((x) => x.id === f.wid); return (u ? u.cost : 0) + (w ? w.cost : 0); };
const saveGame = (s) => {
  s.bestWave = Math.max(s.bestWave || 1, s.wave || 1);
  localStorage.setItem('johnnySimSave', JSON.stringify({ wave: s.wave, bestWave: s.bestWave, coins: s.coins, waveStartCoins: s.waveStartCoins, waveStartSquad: s.waveStartSquad, hpMult: s.hpMult, dmgMult: s.dmgMult, unlockedJohnny: s.unlockedJohnny, skinUnlocked: s.skinUnlocked, johnnyColor: s.johnnyColor, johnnyMount: s.johnnyMount, champs: s.champs, bestSurv: s.bestSurv, bestCoins: s.bestCoins, bestTime: s.bestTime, runStart: s.runStart }));
};
function renderUnitOpts(coins, limited, prevU, extraCost) {
  unitSel.innerHTML = '';
  const hdr = document.createElement('option'); hdr.value = '-1'; hdr.disabled = true; hdr.style.color = '#facc15';
  hdr.textContent = limited ? `Balance: $${coins} • Monster` : 'Monster'; unitSel.appendChild(hdr);
  let firstOk = -1;
  UNITS.forEach((u, i) => {
    const locked = appMode === 'campaign' && ((u.minWave || 1) > battle.state.wave || (u.locked && !battle.state.unlockedJohnny));
    if (locked && (u.minWave || 1) > battle.state.wave + 2) return;
    const cantAfford = limited && (u.cost + extraCost) > coins, o = document.createElement('option');
    o.value = i; o.disabled = locked || cantAfford; o.style.color = o.disabled ? '#64748b' : '#fff';
    o.textContent = locked ? `🔒 $${u.cost} ${u.name} (W${u.minWave})` : limited ? `$${u.cost} ${u.name}` : u.name;
    unitSel.appendChild(o); if (!o.disabled && firstOk === -1) firstOk = i;
  });
  const keep = Array.from(unitSel.options).find((o) => Number(o.value) === prevU && !o.disabled);
  unitSel.value = keep ? String(prevU) : firstOk >= 0 ? String(firstOk) : '-1';
}
function renderWpnOpts(coins, limited, prevW, extraCost) {
  wpnSel.innerHTML = '';
  const hdr = document.createElement('option'); hdr.value = '-1'; hdr.disabled = true; hdr.style.color = '#facc15';
  hdr.textContent = limited ? `Balance: $${coins} • Weapon` : 'Weapon'; wpnSel.appendChild(hdr);
  let firstOk = -1;
  WEAPONS.forEach((w, i) => {
    const cantAfford = limited && appMode !== 'survival' && (w.cost + extraCost) > coins, o = document.createElement('option');
    o.value = i; o.disabled = cantAfford; o.style.color = o.disabled ? '#64748b' : '#fff';
    o.textContent = (limited && appMode !== 'survival') ? `$${w.cost} ${w.name}` : w.name;
    wpnSel.appendChild(o); if (!o.disabled && firstOk === -1) firstOk = i;
  });
  const keep = Array.from(wpnSel.options).find((o) => Number(o.value) === prevW && !o.disabled);
  wpnSel.value = keep ? String(prevW) : firstOk >= 0 ? String(firstOk) : '-1';
}
function refreshPickers(preferWeapon = false) {
  const coins = getAvailableCoins(), limited = Number.isFinite(coins);
  const prevU = Number(unitSel.value), prevW = Number(wpnSel.value);
  const minUCost = UNITS.reduce((m, u) => (appMode === 'campaign' && ((u.minWave || 1) > battle.state.wave || (u.locked && !battle.state.unlockedJohnny))) ? m : Math.min(m, u.cost), Infinity);
  if (preferWeapon) { renderWpnOpts(coins, limited, prevW, limited ? minUCost : 0); renderUnitOpts(coins, limited, prevU, (limited && appMode !== 'survival' && Number(wpnSel.value) >= 0) ? WEAPONS[Number(wpnSel.value)].cost : 0); }
  else { renderUnitOpts(coins, limited, prevU, 0); renderWpnOpts(coins, limited, prevW, (limited && Number(unitSel.value) >= 0) ? UNITS[Number(unitSel.value)].cost : 0); }
}
const refreshUnitList = () => refreshPickers(false);
const getPwrCost = () => 60 + waveUpgrades * 50;
function updateHud() {
  const s = battle.state, w = battle.getWaveConfig(s.wave), reds = battle.fighters.filter((f) => f.team === 'red').length, blues = battle.fighters.filter((f) => f.team === 'blue').length;
  s.bestWave = Math.max(s.bestWave || 1, s.wave || 1);
  bestPill.style.display = appMode === 'campaign' ? 'inline-block' : 'none';
  bestPill.textContent = `🌟 Best: W${s.bestWave}`;
  coinPill.style.display = (appMode === 'campaign' || appMode === 'pvp') ? 'inline-block' : 'none';
  coinPill.textContent = appMode === 'pvp' ? `📡 $${pvpCoins}` : `🪙 $${s.coins}`;
  topBar.style.display = s.running ? 'none' : 'flex'; dock.style.display = (s.running && appMode !== 'survival') ? 'none' : 'flex';
  stopBtn.style.display = (s.running && appMode !== 'lab') ? 'flex' : 'none';
  pvpBar.style.display = (!s.running && appMode === 'pvp') ? 'flex' : 'none';
  if (s.running && appMode !== 'survival') { drawer.style.display = 'none'; overlay.style.display = 'none'; }
  modeSel.style.display = s.running ? 'none' : 'block'; unitSel.style.display = appMode === 'lab' ? 'none' : 'block';
  pickRow.style.display = appMode === 'lab' ? 'none' : 'flex'; battleBar.style.display = appMode === 'lab' ? 'none' : 'flex';
  labBar.style.display = appMode === 'lab' ? 'flex' : 'none';
  arenaSel.style.display = (!s.running && appMode !== 'pvp' && arenaList.length) ? 'block' : 'none';
  const canPickFreeSkin = appMode === 'sandbox' || (appMode === 'campaign' && s.skinUnlocked);
  unlockSkinBtn.style.display = (!s.running && appMode === 'campaign' && !s.skinUnlocked) ? 'block' : 'none';
  skinSel.style.display = (!s.running && canPickFreeSkin) ? 'block' : 'none';
  const showRefund = !s.running && (appMode === 'campaign' || appMode === 'pvp' || appMode === 'sandbox');
  refundBtn.style.display = showRefund ? 'block' : 'none'; if (!showRefund && refundMode) { refundMode = false; updateRefundBtn(); }
  autoBtn.style.display = (s.running || appMode === 'survival') ? 'none' : 'block'; fightBtn.style.display = (s.running || appMode === 'survival') ? 'none' : 'block';
  nxtBtn.style.display = (!s.running && ((appMode === 'campaign' && (s.waveWon || s.waveLost)) || (appMode === 'pvp' && (blues > 0 || reds > 0)))) ? 'block' : 'none';
  pwrBtn.style.display = (!s.running && (appMode === 'campaign' || appMode === 'pvp')) ? 'block' : 'none';
  const pCost = getPwrCost(); pwrBtn.textContent = waveUpgrades >= 2 ? '⚡ Maxed' : `⚡ +$${pCost}`;
  pwrBtn.style.opacity = (waveUpgrades >= 2 || (appMode === 'campaign' && s.coins < pCost)) ? '0.45' : '1';
  nxtBtn.textContent = appMode === 'pvp' ? '🔄 Reset' : s.waveWon ? (s.wave >= 15 ? `🔥 Wave ${s.wave + 1}` : '⏭️ Next Wave') : '🔄 Retry Wave';
  if (!s.running && appMode === 'campaign') saveGame(s);
  if (appMode === 'pvp' && !s.running && (blues > 0 || reds > 0)) status.textContent = blues > reds ? '🏆 BLUE WINS! Tap Reset!' : '🏆 RED WINS! Tap Reset!';
  else if (appMode === 'survival') status.textContent = `💀 Survival W${s.survWave} | Left: ${reds}`;
  else if (appMode === 'sandbox') status.textContent = refundMode ? '💰 SEND HOME — Tap unit' : `🔵(${blues}) vs 🔴(${reds})`;
  else if (s.waveWon) status.textContent = s.wave === 15 ? '🏆 BOSS CLEARED! Tap Wave 16!' : `🎉 VICTORY! (${blues} left)`;
  else if (s.waveLost) status.textContent = `💥 DEFEATED! (${reds} Left)`;
  else if (appMode === 'campaign') status.textContent = refundMode ? `💰 SEND HOME ($${s.coins})` : `💰${w.title} | 🔵(${blues}) vs 🔴(${reds})`;
  refreshPickers(false);
}
const battle = createBattleManager(scene, sfx, updateHud, arenaMgr.obstacles);
let savedData = {};
try { savedData = JSON.parse(localStorage.getItem('johnnySimSave') || '{}'); Object.assign(battle.state, savedData); } catch (_) {}
battle.state.bestWave = Math.max(battle.state.bestWave || 1, battle.state.wave || 1);
battle.state.running = false; battle.state.champion = false; battle.state.mode = 'campaign';
const savedSkinIdx = (ARMORS || []).findIndex((a) => a.hex === battle.state.johnnyColor);
if (savedSkinIdx >= 0) skinSel.value = savedSkinIdx;
refreshUnitList();
function refundUnit(f) {
  if (!f || battle.state.running) return false;
  const idx = battle.fighters.indexOf(f); if (idx === -1) return false;
  const back = getUnitCost(f); scene.remove(f.mesh); battle.fighters.splice(idx, 1);
  swoopLeft = 0; onSwoopDone = null; squadSwooped = false;
  if (appMode === 'campaign' && f.team === 'blue') { battle.state.coins += back; battle.state.waveStartSquad = battle.fighters.filter((x) => x.team === 'blue').map((x) => ({ id: x.id, wid: x.wid || 'none', x: x.spawnX ?? x.mesh.position.x, z: x.spawnZ ?? x.mesh.position.z })); }
  else if (appMode === 'pvp') { pvpCoins += back; const di = pvpDraft.findIndex((d) => Math.hypot(d.x - f.mesh.position.x, d.z - f.mesh.position.z) < 0.8); if (di !== -1) pvpDraft.splice(di, 1); }
  sfx.play('click'); updateHud();
  status.textContent = (appMode === 'campaign' || appMode === 'pvp') ? `💰 Sent ${f.name} home (+$${back})!` : `💰 Sent ${f.name} home!`;
  return true;
}
function findOpenSpot(team, tapX, tapZ, minSpace) {
  const isFree = (px, pz) => !battle.fighters.some((f) => f.team === team && Math.hypot(f.mesh.position.x - px, f.mesh.position.z - pz) < minSpace);
  if (isFree(tapX, tapZ)) return { x: tapX, z: tapZ };
  const zMin = team === 'red' ? -15.8 : 8.9, zMax = team === 'red' ? -8.9 : 15.8;
  for (let ring = 1; ring <= 14; ring++) {
    const r = ring * Math.max(0.85, minSpace * 0.65);
    for (let step = 0; step < 12; step++) {
      const ang = (step / 12) * Math.PI * 2, cx = Math.max(-11.2, Math.min(11.2, tapX + Math.cos(ang) * r)), cz = Math.max(zMin, Math.min(zMax, tapZ + Math.sin(ang) * r));
      if (isFree(cx, cz)) return { x: cx, z: cz };
    }
  }
  return { x: tapX, z: tapZ };
}
async function deployAt(x, z) {
  if (battle.state.running || appMode === 'lab' || appMode === 'survival') return;
  const uidx = Number(unitSel.value), widx = Number(wpnSel.value);
  if (uidx < 0 || !UNITS[uidx]) { status.textContent = '⚠️ Not enough coins to deploy!'; sfx.play('hit'); return; }
  const u = UNITS[uidx], w = (widx >= 0 && WEAPONS[widx]) ? WEAPONS[widx] : WEAPONS[0], totalCost = u.cost + w.cost;
  const team = appMode === 'campaign' ? 'blue' : appMode === 'pvp' ? (pvp.getRole() || 'blue') : spawnTeam;
  if (appMode === 'campaign') {
    x = Math.max(-11.2, Math.min(11.2, x)); z = Math.max(8.9, Math.min(15.8, z));
    if (battle.state.coins < totalCost) { status.textContent = `⚠️ Need $${totalCost} (Have $${battle.state.coins})`; sfx.play('hit'); return; }
  } else if (appMode === 'pvp') {
    x = Math.max(-11.2, Math.min(11.2, x)); if (team === 'blue') z = Math.max(8.9, Math.min(15.8, z)); if (team === 'red') z = Math.max(-15.8, Math.min(-8.9, z));
    if (pvpCoins < totalCost) { status.textContent = `⚠️ Need $${totalCost} (Have $${pvpCoins})`; sfx.play('hit'); return; }
  }
  const spot = findOpenSpot(team, x, z, Math.max(1.8, Math.min(2.6, (u.size || 1.4) * 0.95)));
  x = spot.x; z = spot.z;
  if (appMode === 'campaign') battle.state.coins -= totalCost;
  if (appMode === 'pvp') { pvpCoins -= totalCost; pvpDraft.push({ u: u.id, w: w.id, x, z }); }
  await battle.spawn(u.id, team, x, z, null, w.id); sfx.play('laser');
  updateHud(); resetCam(team === 'red');
  const fundsLeft = appMode === 'campaign' ? battle.state.coins : appMode === 'pvp' ? pvpCoins : Infinity;
  if (Number.isFinite(fundsLeft) && fundsLeft < Math.min(...UNITS.map((item) => item.cost)) && !squadSwooped) {
    squadSwooped = true; triggerSquadSwoop(() => resetCam(team === 'red'));
  }
}
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let downXY = [0, 0], isDown = false, wasDragged = false;
renderer.domElement.addEventListener('pointerdown', (e) => { downXY = [e.clientX, e.clientY]; isDown = true; wasDragged = false; });
renderer.domElement.addEventListener('pointermove', (e) => { if (isDown && Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) > 16) { wasDragged = true; manualCamTimer = 4.0; swoopLeft = 0; onSwoopDone = null; } });
renderer.domElement.addEventListener('pointercancel', () => { isDown = false; wasDragged = false; });
renderer.domElement.addEventListener('pointerup', (e) => {
  const dragged = wasDragged || Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) > 16; isDown = false; wasDragged = false;
  if (dragged || battle.state.running || appMode === 'lab' || appMode === 'survival') return;
  ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ptr, camera);
  const hit = new THREE.Vector3(), hasGroundHit = ray.ray.intersectPlane(plane, hit) && hit.length() < 48;
  if (refundMode) {
    const myTeam = appMode === 'campaign' ? 'blue' : appMode === 'pvp' ? (pvp.getRole() || 'blue') : spawnTeam;
    let best = null, bestScore = Infinity; const bodyPt = new THREE.Vector3();
    for (const f of battle.fighters.filter((x) => x.team === myTeam)) {
      const pos = f.mesh.position, h = 1.9 * f.sc, r = Math.max(0.8, 1.0 * f.sc);
      for (const yOff of [0.25 * h, 0.6 * h, 0.95 * h]) { bodyPt.set(pos.x, pos.y + yOff, pos.z); const d = ray.ray.distanceToPoint(bodyPt); if (d < r * 0.85 && d < bestScore) { bestScore = d; best = f; } }
      if (hasGroundHit) { const gd = Math.hypot(pos.x - hit.x, pos.z - hit.z); if (gd < r && gd < bestScore) { bestScore = gd; best = f; } }
    }
    if (best && refundUnit(best)) return;
    status.textContent = '⚠️ Tap closer to a unit to send them home!'; sfx.play('hit'); return;
  }
  if (hasGroundHit) deployAt(hit.x, hit.z);
});
const battleBar = document.createElement('div'); battleBar.style.cssText = 'display:flex;gap:5px;'; dock.appendChild(battleBar);
const refundBtn = mkBtn(battleBar, '💰 Send Home', '#475569', () => { refundMode = !refundMode; updateRefundBtn(); updateHud(); });
function updateRefundBtn() { refundBtn.textContent = refundMode ? '✅ Place Mode' : '💰 Send Home'; refundBtn.style.background = refundMode ? '#dc2626' : '#475569'; }
const autoBtn = mkBtn(battleBar, '⚡ Auto-Place', '#0284c7', async () => {
  refundMode = false; updateRefundBtn();
  const isRed = (appMode === 'sandbox' && spawnTeam === 'red') || (appMode === 'pvp' && (pvp.getRole() || spawnTeam) === 'red');
  const team = isRed ? 'red' : 'blue', uidx = Number(unitSel.value), widx = Number(wpnSel.value);
  if (uidx < 0 || !UNITS[uidx]) { status.textContent = '⚠️ Not enough coins to Auto-Place!'; sfx.play('hit'); return; }
  const u = UNITS[uidx], w = (widx >= 0 && WEAPONS[widx]) ? WEAPONS[widx] : WEAPONS[0], totalCost = u.cost + w.cost;
  if (appMode === 'campaign' && battle.state.coins < totalCost) { status.textContent = `⚠️ Need $${totalCost} (Have $${battle.state.coins})`; sfx.play('hit'); return; }
  if (appMode === 'pvp' && pvpCoins < totalCost) { status.textContent = `⚠️ Need $${totalCost} (Have $${pvpCoins})`; sfx.play('hit'); return; }
  const existing = battle.fighters.filter((f) => f.team === team), total = existing.length + 1;
  const avgSc = existing.reduce((a, b) => a + b.sc, 0) / existing.length || Math.max(1.0, (u.size || 1.4) * 0.65);
  existing.forEach((f, i) => { const slot = battle.getFormSlot(i, total, isRed, avgSc); f.spawnX = slot.x; f.spawnZ = slot.z; f.mesh.position.set(slot.x, 0, slot.z); });
  const slot = battle.getFormSlot(total - 1, total, isRed, avgSc); await deployAt(slot.x, slot.z);
});
const fightBtn = mkBtn(battleBar, '⚔️ FIGHT!', '#16a34a', () => {
  refundMode = false; updateRefundBtn();
  if (appMode === 'pvp') { if (!pvpDraft.length) { status.textContent = '⚠️ Place at least 1 unit first!'; return; } pvp.setReady(pvpDraft); return; }
  if (!battle.fighters.some((f) => f.team === 'blue') || !battle.fighters.some((f) => f.team === 'red')) { status.textContent = '⚠️ Tap Blue Zone or Place 1 unit first!'; return; }
  const launchCombat = () => { if (battle.startBattle()) { manualCamTimer = 0; combatCamClock = 0; arenaSel.style.display = 'none'; shake(0.22, 0.25); } };
  if (!squadSwooped) { squadSwooped = true; triggerSquadSwoop(launchCombat); } else { swoopLeft = 0; onSwoopDone = null; launchCombat(); }
});
let waveUpgrades = 0;
const pwrBtn = mkBtn(battleBar, '⚡ +$60', '#9333ea', () => {
  if (appMode === 'pvp') { status.textContent = '⚠️ Use your $600 to draft units in PvP!'; return; }
  if (waveUpgrades >= 2) { status.textContent = '⚠️ Max 2 power-ups per wave!'; return; }
  const cost = getPwrCost(); if (appMode === 'campaign' && battle.state.coins < cost) { status.textContent = `⚠️ Need $${cost} for Power!`; return; }
  if (appMode === 'campaign') battle.state.coins -= cost;
  waveUpgrades++; battle.state.hpMult += 0.22; battle.state.dmgMult += 0.20;
  for (const f of battle.fighters) if (f.team === 'blue') {
    f.vetLvl = (f.vetLvl || 1) + 2; f.maxHp = Math.round(f.maxHp * 1.22); f.hp = f.maxHp; f.dmg = Math.round(f.dmg * 1.20);
    f.hpFill.scale.x = 1; f.hpFill.position.x = 0; const baseScale = f.baseSc || f.sc || 1.0; f.baseSc = baseScale;
    const ratio = Math.min(1.15, 1 + ((f.vetLvl - 1) * 0.025));
    f.sc = baseScale * ratio; f.mesh.scale.setScalar((f.meshScale || f.sc) * ratio);
  }
  sfx.play('victory'); shake(0.2, 0.25); updateHud(); status.textContent = `⚡ Squad Powered Up! (${2 - waveUpgrades} upgrades left)`;
});
const nxtBtn = mkBtn(battleBar, '🔄 Reset', '#ea580c', async () => {
  refundMode = false; updateRefundBtn(); squadSwooped = false; battle.state.running = false; battle.state.finisher = null; overlay.style.display = 'none'; waveUpgrades = 0;
if (appMode === 'pvp') { pvp.resetRound(true); battle.clearTeam(); pvpCoins = 600; pvpDraft = []; resetCam(pvp.getRole() === 'client' || spawnTeam === 'red'); updateHud(); return; }
  const won = battle.state.waveWon, restore = !won && appMode === 'campaign';
  if (won) { battle.state.wave += 1; battle.state.bestWave = Math.max(battle.state.bestWave, battle.state.wave); }
  if (!won && !restore) battle.clearTeam();
  refreshUnitList(); await battle.loadWave(battle.state.wave, won, restore); resetCam();
});
const labBar = document.createElement('div'); labBar.style.cssText = 'display:none;flex-wrap:wrap;gap:6px;'; dock.appendChild(labBar);
mkBtn(labBar, '🦖 Godzilla Skin', '#0ea5e9', () => { const label = bossLab.cycleArmor(); const idx = (ARMORS || []).findIndex((a) => a.name === label); if (idx >= 0) skinSel.value = idx; saveGame(battle.state); status.textContent = `${label} (Active in Battle)!`; });
mkBtn(labBar, '🚀 Mount', '#d97706', () => { battle.state.johnnyMount = (battle.state.johnnyMount + 1) % 4; saveGame(battle.state); status.textContent = bossLab.cycleMount(); });
mkBtn(labBar, '🔥 Atomic', '#ef4444', () => { bossLab.triggerUltimate('atomic'); shake(0.25, 0.3); });
mkBtn(labBar, '☄️ Meteor', '#ea580c', () => { bossLab.triggerUltimate('meteor'); shake(0.28, 0.35); });
mkBtn(labBar, '💥 Stomp', '#16a34a', () => { bossLab.triggerUltimate('stomp'); shake(0.32, 0.3); });
mkBtn(labBar, '⚡ Omega', '#9333ea', () => { bossLab.triggerUltimate('omega'); shake(0.25, 0.3); });
const bossLab = createBossLab(scene, sfx);
const clock = new THREE.Clock(), camGoal = new THREE.Vector3(), posGoal = new THREE.Vector3();
(function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const showSurvivors = !battle.state.running && (battle.state.waveWon || battle.state.waveLost || (appMode === 'pvp' && battle.fighters.length > 0 && !(battle.fighters.some((f) => f.team === 'blue') && battle.fighters.some((f) => f.team === 'red'))));
  if (!battle.state.running && swoopLeft > 0) {
    swoopLeft = Math.max(0, swoopLeft - dt * 3.1); const angle = swoopEndAngle + swoopLeft;
    controls.target.set(swoopCx, 1.0, swoopCz);
    clampCamInside(camera.position.set(swoopCx + Math.sin(angle) * swoopR, swoopH, swoopCz + Math.cos(angle) * swoopR));
    if (swoopLeft <= 0 && onSwoopDone) { const cb = onSwoopDone; onSwoopDone = null; cb(); }
  } else if (manualCamTimer > 0) { manualCamTimer -= dt; }
  else if (battle.state.finisher && appMode !== 'lab') {
    const fin = battle.state.finisher, tp = fin.targetMesh ? fin.targetMesh.position : fin;
    const dir = getMyTeam() === 'red' ? -1 : 1, zoomDist = Math.max(4.8, fin.sc * 2.6);
    const side = (fin.px === undefined && fin.px < 0) ? -1 : 1, sx = (fin.px || 0.85) * side, sz = (fin.pz || 0.25) * side;
    camGoal.set(tp.x, (tp.y || 0) + 0.9 * fin.sc, tp.z);
    clampCamInside(posGoal.set(tp.x + sx * zoomDist * 0.65, (tp.y || 0) + 2.4 + fin.sc * 0.4, tp.z + (sz * 0.55 + 0.45 * dir) * zoomDist));
    controls.target.lerp(camGoal, Math.min(1, dt * 10.0)); camera.position.lerp(posGoal, Math.min(1, dt * 8.5));
  } else if ((battle.state.running || showSurvivors) && battle.fighters.length && appMode !== 'lab') {
    const myTeam = getMyTeam(), baseAngle = myTeam === 'red' ? Math.PI : 0;
    if (battle.state.running) combatCamClock += dt * 0.38;
    const flankYaw = baseAngle + 0.78 + Math.sin(combatCamClock) * 0.34;
    const pitch = innerWidth > innerHeight ? 0.34 : 0.28;
    const pts = [];
    for (const f of battle.fighters) {
      if (f.specTimer && f.isJohnny && f.specTimer > 0.35) shake(0.22, 0.22);
      pts.push({ x: f.mesh.position.x, y: f.sc * 0.95, z: f.mesh.position.z, r: Math.max(0.85, f.sc * 1.05), sc: f.sc });
    }
    const pose = computeFrustumPose(pts, flankYaw, pitch, 1.08, 8.2, 28.0);
    camGoal.set(pose.cx, pose.cy, pose.cz);
    clampCamInside(posGoal.set(pose.px, pose.py, pose.pz));
    controls.target.lerp(camGoal, dt * 3.0); camera.position.lerp(posGoal, dt * 3.2);
  }
  arenaMgr.update(dt);
  battle.update(dt, camera);
  bossLab.update(dt, clock.elapsedTime);
  controls.update();
  if (shakeTime > 0) { shakeTime -= dt; camera.position.x += (Math.random() - 0.5) * shakeMag; camera.position.y += (Math.random() - 0.5) * shakeMag; }
  renderer.render(scene, camera);
})();
(async () => {
  const initSquad = (savedData && savedData.waveStartSquad) ? savedData.waveStartSquad : [];
  for (let i = 0; i < initSquad.length; i++) { const b = initSquad[i], slot = battle.getFormSlot(i, initSquad.length, false, 1.0); await battle.spawn(b.id, 'blue', slot.x, slot.z, null, b.wid || 'none'); }
  if (!battle.fighters.some((f) => f.team === 'blue') && (battle.state.coins || 0) < 15) battle.state.coins = Math.max(battle.state.waveStartCoins || 0, 120 + battle.state.wave * 60);
  await battle.loadWave(battle.state.wave);
  resetCam(false);
})();
})();
