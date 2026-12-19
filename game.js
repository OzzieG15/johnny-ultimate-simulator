import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { sfx, TRACKS } from './audio.js';
const status = document.getElementById('status');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f172a);
scene.fog = new THREE.Fog(0x0f172a, 25, 70);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 120);
camera.position.set(0, 6, 14);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2, 0);
controls.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x334155, 1.6));
const dirLight = new THREE.DirectionalLight(0xffffff, 2.0);
dirLight.position.set(8, 16, 10); dirLight.castShadow = true; scene.add(dirLight);
const floor = new THREE.Mesh(new THREE.CircleGeometry(22, 48), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
scene.add(new THREE.GridHelper(32, 32, 0x00f0ff, 0x334155));
const topBar = document.createElement('div');
topBar.style.cssText = 'position:fixed;top:68px;left:12px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;z-index:20';
document.body.appendChild(topBar);
const sel = document.createElement('select');
sel.style.cssText = 'padding:7px;border-radius:8px;background:#1e293b;color:#fff;border:1px solid #00f0ff;font-size:12px';
TRACKS.forEach((t, i) => { const o = document.createElement('option'); o.value = i; o.textContent = t.name; sel.appendChild(o); });
sel.onchange = () => sfx.setTrack(Number(sel.value)); topBar.appendChild(sel);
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
bar.style.cssText = 'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:6px;width:95%;z-index:20';
document.body.appendChild(bar);
const mkBtn = (label, bg, fn) => {
  const b = document.createElement('button'); b.textContent = label;
  b.style.cssText = `padding:9px 11px;border:none;border-radius:10px;background:${bg};color:#fff;font-weight:700;font-size:12px;cursor:pointer`;
  b.onclick = fn; bar.appendChild(b);
};
const G_MODES = [
  { name: 'Original Tactical', hex: null },
  { name: '⚡ Electric Cyan Godzilla', hex: 0x00f0ff },
  { name: '💗 Evolved Pink Godzilla', hex: 0xff1aff },
  { name: '🔥 Burning Magma Godzilla', hex: 0xff5500 },
  { name: '🟣 Shin Purple Godzilla', hex: 0xb026ff }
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
      const m = c.material.clone(); m.color.multiplyScalar(0.85); m.metalness = 0.65; m.roughness = 0.3; c.material = m;
    } else if (origMats.has(c)) c.material = origMats.get(c);
  });
  if (active && glowMat) { glowMat.color.setHex(gm.hex); glowMat.emissive.setHex(gm.hex); }
  gParts.forEach(p => p.visible = active);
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
mkBtn('💥 Stomp', '#7c3aed', () => { sfx.play('stomp'); animMode = 'stomp'; animTimer = 0.8; spawnParticles(24, 0.3, 0.2, 0.08); });
mkBtn('⚡ Omega Beam', '#4f46e5', () => { sfx.play('laser'); animMode = 'roar'; animTimer = 1.0; spawnParticles(28, 3.4, 0.45, 0.01); });
new GLTFLoader().load('./Johnny Unleashed.glb', (gltf) => {
  johnny = gltf.scene; johnny.scale.setScalar(2.2);
  johnny.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  glowMat = new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 2.6, roughness: 0.1 });
  const addPart = (geo, pos, rot = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, glowMat); m.position.set(...pos); m.rotation.set(...rot); m.visible = false; johnny.add(m); gParts.push(m);
  };
  addPart(new THREE.BoxGeometry(0.14, 0.02, 0.03), [0, 1.88, 0.11]);
  addPart(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 8), [0, 1.5, 0.16], [Math.PI / 2, 0, 0]);
  [[-0.12, 0.68, 0.08], [0.12, 0.68, 0.08]].forEach(p => addPart(new THREE.BoxGeometry(0.035, 0.025, 0.02), p));
  [[0, 2.04, 0.03, 0.11, 0.022, -0.35], [0, 2.02, -0.04, 0.13, 0.025, -0.55], [0, 1.96, -0.1, 0.11, 0.022, -0.75]].forEach(([x, y, z, len, r, rx]) => {
    addPart(new THREE.CylinderGeometry(0, r, len, 4), [x, y, z], [rx, 0, 0]);
  });
  [[0, 1.72, -0.17, 0.16, 0.03], [0, 1.52, -0.21, 0.24, 0.04], [0, 1.3, -0.22, 0.24, 0.04], [0, 1.08, -0.19, 0.18, 0.03]].forEach(([x, y, z, len, r]) => {
    addPart(new THREE.CylinderGeometry(0, r, len, 4), [x, y, z], [-0.95, 0, 0]);
  });
  auraLight = new THREE.PointLight(0x00f0ff, 3.8, 6); auraLight.position.set(0, 1.5, 0.5); auraLight.visible = false; johnny.add(auraLight);
  auraRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.85, 36), new THREE.MeshBasicMaterial({ color: 0x64748b, side: THREE.DoubleSide }));
  auraRing.rotation.x = -Math.PI / 2; auraRing.position.y = 0.03; scene.add(auraRing);
  scene.add(johnny); status.textContent = 'Johnny Ready! Tap Godzilla Mode to cycle colors!';
});
const clock = new THREE.Clock();
(function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta(), t = clock.elapsedTime;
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
