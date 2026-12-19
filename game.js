import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { sfx } from './audio.js';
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
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(22, 48),
  new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
scene.add(new THREE.GridHelper(32, 32, 0x38bdf8, 0x334155));
const bar = document.createElement('div');
bar.style.cssText = 'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);display:flex;gap:8px;z-index:10';
document.body.appendChild(bar);
const mkBtn = (label, bg, fn) => {
  const b = document.createElement('button');
  b.textContent = label;
  b.style.cssText = `padding:10px 14px;border:none;border-radius:10px;background:${bg};color:#fff;font-weight:700;font-size:13px;cursor:pointer`;
  b.onclick = fn;
  bar.appendChild(b);
  return b;
};
let mixer, actions = [], activeIdx = 0;
const particles = [];
function spawnAtomicBreath() {
  sfx.play('atomic');
  for (let i = 0; i < 28; i++) {
    const p = new THREE.Mesh(
      new THREE.SphereGeometry(0.18 + Math.random() * 0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0x38bdf8 : 0x60a5fa })
    );
    p.position.set((Math.random() - 0.5) * 0.4, 3.1 + (Math.random() - 0.5) * 0.3, 1.1);
    p.userData = { vz: 0.24 + Math.random() * 0.14, vx: (Math.random() - 0.5) * 0.05, vy: (Math.random() - 0.5) * 0.04, life: 45 };
    scene.add(p);
    particles.push(p);
  }
}
mkBtn('⚡ Entrance', '#0284c7', () => { sfx.play('johnnyEntrance'); });
mkBtn('🔥 Atomic Breath', '#2563eb', spawnAtomicBreath);
mkBtn('🎬 Next Anim', '#7c3aed', () => {
  if (!actions.length) return;
  sfx.play('click');
  actions[activeIdx].stop();
  activeIdx = (activeIdx + 1) % actions.length;
  actions[activeIdx].reset().play();
  status.textContent = 'Anim: ' + actions[activeIdx].getClip().name;
});
const muteBtn = mkBtn('🔊 Sound On', '#334155', () => {
  sfx.muted = !sfx.muted;
  muteBtn.textContent = sfx.muted ? '🔇 Muted' : '🔊 Sound On';
});
new GLTFLoader().load('./Johnny Unleashed.glb', (gltf) => {
  const model = gltf.scene;
  model.scale.setScalar(2.2);
  model.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  scene.add(model);
  if (gltf.animations.length) {
    mixer = new THREE.AnimationMixer(model);
    actions = gltf.animations.map((clip) => mixer.clipAction(clip));
    actions[0].play();
    status.textContent = `Ready! (${actions.length} animations loaded)`;
  } else {
    status.textContent = 'Johnny Unleashed Ready!';
  }
});
const clock = new THREE.Clock();
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
(function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  if (mixer) mixer.update(dt);
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.position.x += p.userData.vx;
    p.position.y += p.userData.vy;
    p.position.z += p.userData.vz;
    p.scale.multiplyScalar(1.02);
    if (--p.userData.life <= 0) { scene.remove(p); particles.splice(i, 1); }
  }
  controls.update();
  renderer.render(scene, camera);
})();
