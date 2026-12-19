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
scene.add(new THREE.HemisphereLight(0x7dd3fc, 0x1e293b, 1.2));
const dirLight = new THREE.DirectionalLight(0xffffff, 1.8);
dirLight.position.set(8, 16, 10);
dirLight.castShadow = true;
scene.add(dirLight);
const floor = new THREE.Mesh(new THREE.CircleGeometry(22, 48), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
scene.add(new THREE.GridHelper(32, 32, 0x38bdf8, 0x334155));
const topBar = document.createElement('div');
topBar.style.cssText = 'position:fixed;top:68px;left:12px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;z-index:20';
document.body.appendChild(topBar);
const sel = document.createElement('select');
sel.style.cssText = 'padding:7px;border-radius:8px;background:#1e293b;color:#fff;border:1px solid #38bdf8;font-size:12px';
TRACKS.forEach((t, i) => { const o = document.createElement('option'); o.value = i; o.textContent = t.name; sel.appendChild(o); });
sel.onchange = () => sfx.setTrack(Number(sel.value));
topBar.appendChild(sel);
const mBtn = document.createElement('button');
mBtn.textContent = '🎵 Music';
mBtn.style.cssText = 'padding:7px 9px;border:none;border-radius:8px;background:#0284c7;color:#fff;font-weight:700;font-size:12px';
mBtn.onclick = () => { mBtn.textContent = sfx.toggleMusic() ? '🎵 Music' : '🎵 Off'; };
topBar.appendChild(mBtn);
const muteBtn = document.createElement('button');
muteBtn.textContent = '🔊 All';
muteBtn.style.cssText = 'padding:7px 9px;border:none;border-radius:8px;background:#334155;color:#fff;font-weight:700;font-size:12px';
muteBtn.onclick = () => {
  sfx.muted = !sfx.muted;
  if (sfx.muted) sfx.bgm.pause();
  else if (!sfx.musicMuted) sfx.bgm.play().catch(() => {});
  muteBtn.textContent = sfx.muted ? '🔇 Muted' : '🔊 All';
};
topBar.appendChild(muteBtn);
const vol = document.createElement('input');
vol.type = 'range'; vol.min = 0; vol.max = 1; vol.step = 0.05; vol.value = 0.38;
vol.style.cssText = 'width:70px;accent-color:#38bdf8';
vol.oninput = () => { sfx.bgm.volume = Number(vol.value); };
topBar.appendChild(vol);
const bar = document.createElement('div');
bar.style.cssText = 'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:6px;width:95%;z-index:20';
document.body.appendChild(bar);
const mkBtn = (label, bg, fn) => {
  const b = document.createElement('button');
  b.textContent = label;
  b.style.cssText = `padding:9px 12px;border:none;border-radius:10px;background:${bg};color:#fff;font-weight:700;font-size:12px;cursor:pointer`;
  b.onclick = fn;
  bar.appendChild(b);
};
let johnny = null, animMode = 'idle', animTimer = 0, godzillaOn = false;
const spikes = [], origMats = new Map(), particles = [];
function toggleGodzilla() {
  if (!johnny) return;
  godzillaOn = !godzillaOn;
  sfx.play(godzillaOn ? 'johnnyEntrance' : 'laser');
  johnny.traverse((c) => {
    if (!c.isMesh) return;
    if (godzillaOn) {
      if (!origMats.has(c)) origMats.set(c, c.material);
      const m = c.material.clone();
      m.color.multiplyScalar(0.45);
      m.emissive = new THREE.Color(0x0284c7);
      m.emissiveIntensity = 0.35;
      m.metalness = 0.7;
      c.material = m;
    } else if (origMats.has(c)) c.material = origMats.get(c);
  });
  spikes.forEach(s => s.visible = godzillaOn);
  status.textContent = godzillaOn ? 'Godzilla Atomic Armor ON!' : 'Original Armor';
}
function spawnAtomicBreath() {
  sfx.play('atomic');
  animMode = 'roar'; animTimer = 1.4;
  for (let i = 0; i < 32; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.18 + Math.random() * 0.24, 8, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x38bdf8 : 0x7dd3fc }));
    p.position.set((Math.random() - 0.5) * 0.4, 3.1 + (Math.random() - 0.5) * 0.3, 1.1);
    p.userData = { vz: 0.26 + Math.random() * 0.14, vx: (Math.random() - 0.5) * 0.05, vy: (Math.random() - 0.5) * 0.04, life: 45 };
    scene.add(p); particles.push(p);
  }
}
mkBtn('⚡ Entrance', '#0284c7', () => { sfx.play('johnnyEntrance'); animMode = 'stomp'; animTimer = 0.9; });
mkBtn('🔥 Atomic Breath', '#2563eb', spawnAtomicBreath);
mkBtn('🦖 Godzilla Skin', '#0ea5e9', toggleGodzilla);
mkBtn('💥 Stomp', '#7c3aed', () => { sfx.play('stomp'); animMode = 'stomp'; animTimer = 0.8; });
new GLTFLoader().load('./Johnny Unleashed.glb', (gltf) => {
  johnny = gltf.scene;
  johnny.scale.setScalar(2.2);
  johnny.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  const sMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.4, roughness: 0.2 });
  [[0, 1.65, -0.18, 0.26], [0, 1.35, -0.26, 0.34], [0, 1.05, -0.28, 0.3], [-0.32, 1.45, -0.05, 0.22], [0.32, 1.45, -0.05, 0.22]].forEach(([x, y, z, h]) => {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.1, h, 5), sMat);
    sp.position.set(x, y, z); sp.rotation.x = -0.45; sp.visible = false;
    johnny.add(sp); spikes.push(sp);
  });
  scene.add(johnny);
  status.textContent = 'Johnny Ready! Pick a track & test!';
});
const clock = new THREE.Clock();
(function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta(), t = clock.elapsedTime;
  if (johnny) {
    if (animTimer > 0) {
      animTimer -= dt;
      johnny.position.y = animMode === 'stomp' ? Math.abs(Math.sin(animTimer * 10)) * 0.9 : 0;
      johnny.rotation.x = animMode === 'roar' ? -0.18 : 0;
    } else {
      johnny.position.y = Math.sin(t * 2.6) * 0.06;
      johnny.rotation.x = 0;
      johnny.rotation.z = Math.sin(t * 1.8) * 0.03;
    }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.position.addScaledVector(new THREE.Vector3(p.userData.vx, p.userData.vy, p.userData.vz), 1); p.scale.multiplyScalar(1.02);
    if (--p.userData.life <= 0) { scene.remove(p); particles.splice(i, 1); }
  }
  controls.update(); renderer.render(scene, camera);
})();
