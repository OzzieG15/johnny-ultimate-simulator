import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { sfx, TRACKS } from './audio.js';
import { ARENAS, createArenaManager } from './arenas.js?v=3';
const status = document.getElementById('status');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 160);
camera.position.set(0, 7, 16);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2, 0);
controls.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0x475569, 2.4));
const dirLight = new THREE.DirectionalLight(0xffffff, 2.8);
dirLight.position.set(8, 16, 10);
dirLight.castShadow = true;
scene.add(dirLight);
const arenaMgr = createArenaManager(scene);
const topBar = document.createElement('div');
topBar.style.cssText = 'position:fixed;top:68px;left:12px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;width:94%;z-index:20;';
document.body.appendChild(topBar);
const mkSel = (items, fn) => {
  const s = document.createElement('select');
  s.style.cssText = 'padding:7px;border-radius:8px;background:#1e293b;color:#fff;border:1px solid #38bdf8;font-size:12px;max-width:150px';
  items.forEach((it, i) => { const o = document.createElement('option'); o.value = i; o.textContent = it.name; s.appendChild(o); });
  s.onchange = () => fn(Number(s.value));
  topBar.appendChild(s); return s;
};
mkSel(ARENAS, (i) => { const a = arenaMgr.setArena(i); sfx.play('laser'); status.textContent = 'Arena: ' + a.name; });
mkSel(TRACKS, (i) => sfx.setTrack(i));
const mBtn = document.createElement('button');
mBtn.textContent = '🎵 Music'; mBtn.style.cssText = 'padding:7px 9px;border:none;border-radius:8px;background:#0284c7;color:#fff;font-weight:700;font-size:12px';
mBtn.onclick = () => { mBtn.textContent = sfx.toggleMusic() ? '🎵 Music' : '🎵 Off'; }; topBar.appendChild(mBtn);
const muteBtn = document.createElement('button');
muteBtn.textContent = '🔊 All'; muteBtn.style.cssText = 'padding:7px 9px;border:none;border-radius:8px;background:#334155;color:#fff;font-weight:700;font-size:12px';
muteBtn.onclick = () => {
  sfx.muted = !sfx.muted;
  if (sfx.muted) sfx.bgm.pause(); else if (!sfx.musicMuted) sfx.bgm.play().catch(() => {});
  muteBtn.textContent = sfx.muted ? '🔇 Muted' : '🔊 All';
};
topBar.appendChild(muteBtn);
const bar = document.createElement('div');
bar.style.cssText = 'position:fixed;bottom:18px;left:50%;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:6px;width:95%;z-index:20;';
document.body.appendChild(bar);
const mkBtn = (label, bg, fn) => {
  const b = document.createElement('button'); b.textContent = label;
  b.style.cssText = `padding:9px 11px;border:none;border-radius:10px;background:${bg};color:#fff;font-weight:700;font-size:12px;cursor:pointer`;
  b.onclick = fn; bar.appendChild(b);
};
const G_MODES = [
  { name: 'Original Tactical', hex: null },
  { name: '⚡ Electric Cyan Godzilla', hex: 0x00f0ff },
  { name: '🩷 Evolved Pink Godzilla', hex: 0xff1aff },
  { name: '🔥 Burning Magma Godzilla', hex: 0xff5500 },
  { name: '🔮 Shin Purple Godzilla', hex: 0xa020ff }
];
let johnny = null, animMode = 'idle', animTimer = 0, modeIdx = 0, auraLight = null, auraRing = null, glowMat = null;
const gParts = [], origMats = new Map(), particles = [];
function cycleGodzilla() {
  if (!johnny) return;
  modeIdx = (modeIdx + 1) % G_MODES.length;
  const gm = G_MODES[modeIdx], active = !!gm.hex;
  sfx.play(active ? 'johnnyEntrance' : 'laser');
  johnny.traverse((c) => {
    if (!c.isMesh || gParts.includes(c)) return;
    if (active) {
      if (!origMats.has(c)) origMats.set(c, c.material);
      const m = c.material.clone(); m.metalness = 0.25; m.roughness = 0.4; c.material = m;
    } else if (origMats.has(c)) c.material = origMats.get(c);
  });
  if (active && glowMat) { glowMat.color.setHex(gm.hex); glowMat.emissive.setHex(gm.hex); }
  gParts.forEach((p) => p.visible = active);
  if (auraLight) { auraLight.visible = active; if (active) auraLight.color.setHex(gm.hex); }
  if (auraRing) auraRing.material.color.setHex(active ? gm.hex : 0x64748b);
  status.textContent = gm.name;
}
function spawnParticles(count, yStart, speedZ, spreadY = 0.04) {
  const col = G_MODES[modeIdx].hex || 0x00f0ff;
  for (let i = 0; i < count; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.18 + Math.random() * 0.22, 8, 8), new THREE.MeshBasicMaterial({ color: col }));
    p.position.set((Math.random() - 0.5) * 0.4, yStart + (Math.random() - 0.5) * 0.25, 0.9);
    p.userData = { vz: speedZ + Math.random() * 0.14, vx: (Math.random() - 0.5) * 0.05, vy: (Math.random() - 0.5) * spreadY, life: 42 };
    scene.add(p); particles.push(p);
  }
}
mkBtn('⚡ Entrance', '#0284c7', () => { sfx.play('johnnyEntrance'); animMode = 'stomp'; animTimer = 0.9; });
mkBtn('🔥 Atomic Breath', '#2563eb', () => { sfx.play('atomic'); animMode = 'roar'; animTimer = 1.4; spawnParticles(32, 4.1, 0.28); });
mkBtn('🦖 Godzilla Mode', '#0ea5e9', cycleGodzilla);
mkBtn('💥 Stomp', '#7c3aed', () => { sfx.play('stomp'); animMode = 'stomp'; animTimer = 0.8; spawnParticles(24, 0.3, 0.2, 0.06); });
mkBtn('⚡ Omega Beam', '#4f46e5', () => { sfx.play('laser'); animMode = 'roar'; animTimer = 1.0; spawnParticles(28, 3.4, 0.45, 0.01); });
new GLTFLoader().load('./Johnny Unleashed.glb', (gltf) => {
  johnny = gltf.scene; johnny.scale.setScalar(2.2);
  johnny.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  glowMat = new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 2.6, roughness: 0.1 });
  const addPart = (geo, pos, rot = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, glowMat); m.position.set(...pos); m.rotation.set(...rot); m.visible = false;
    johnny.add(m); gParts.push(m);
  };
    addPart(new THREE.BoxGeometry(0.11, 0.025, 0.025), [0, 1.87, 0.105]);
  addPart(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12), [0, 1.5, 0.16], [Math.PI / 2, 0, 0]);
  [[-0.12, 0.68, 0.03], [0.12, 0.68, 0.03]].forEach((p) => addPart(new THREE.BoxGeometry(0.035, 0.025, 0.02), p));
  [[0, 1.925, 0.015, 0.13, 0.026, -0.22], [0, 1.92, -0.03, 0.15, 0.03, -0.4], [0, 1.89, -0.075, 0.14, 0.028, -0.58], [0, 1.845, -0.105, 0.12, 0.024, -0.78]].forEach(([x, y, z, len, r, rx]) => {
    addPart(new THREE.CylinderGeometry(0, r, len, 4), [x, y, z], [rx, 0, 0]);
  });
    [[0, 1.66, -0.19, 0.28, 0.038], [0, 1.5, -0.22, 0.36, 0.048], [0, 1.34, -0.22, 0.36, 0.048], [0, 1.19, -0.2, 0.26, 0.036], [-0.145, 0.045, -0.095, 0.14, 0.024], [0.145, 0.045, -0.095, 0.14, 0.024]].forEach(([x, y, z, len, r]) => {
    addPart(new THREE.CylinderGeometry(0, r, len, 3), [x, y, z], [-1.05, 0, 0]);
  });
  auraLight = new THREE.PointLight(0x00f0ff, 3.8, 8); auraLight.position.set(0, 1.5, 0.5); auraLight.visible = false; johnny.add(auraLight);
  auraRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.85, 36), new THREE.MeshBasicMaterial({ color: 0x64748b, side: THREE.DoubleSide }));
  auraRing.rotation.x = -Math.PI / 2; auraRing.position.y = 0.03; scene.add(auraRing);
  scene.add(johnny); status.textContent = 'Johnny Ready! Switch Arenas & Godzilla Modes!';
});
const clock = new THREE.Clock();
(function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta(), t = clock.elapsedTime;
  arenaMgr.update(dt);
  if (johnny) {
    if (animTimer > 0) { animTimer -= dt; johnny.position.y = animMode === 'stomp' ? Math.abs(Math.sin(animTimer * 10)) * 0.9 : 0; johnny.rotation.x = animMode === 'roar' ? -0.18 : 0; }
    else { johnny.position.y = Math.sin(t * 2.6) * 0.06; johnny.rotation.x = 0; johnny.rotation.z = Math.sin(t * 1.8) * 0.03; }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.position.addScaledVector(new THREE.Vector3(p.userData.vx, p.userData.vy, p.userData.vz), 1); p.scale.multiplyScalar(1.02);
    if (--p.userData.life <= 0) { scene.remove(p); particles.splice(i, 1); }
  }
  controls.update(); renderer.render(scene, camera);
})();
