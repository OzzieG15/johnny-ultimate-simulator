import * as THREE from 'three';
export const ARENAS = [
  { name: '🏟️ Cyber Colosseum', skyTop: 0x070b14, skyBot: 0x0369a1, fog: 0x0c192c, floor: '#141e30', vein: '#38bdf8', ring: 0x00f0ff, accent: 0x1e293b, prop: 'cyber' },
  { name: '🌋 Volcanic Caldera', skyTop: 0x140402, skyBot: 0x9a3412, fog: 0x290c04, floor: '#1c1413', vein: '#ff5e00', ring: 0xff5500, accent: 0x362624, prop: 'lava' },
  { name: '🌴 Prehistoric Jungle', skyTop: 0x091e16, skyBot: 0x22c55e, fog: 0x143326, floor: '#1e381b', vein: '#4ade80', ring: 0x4ade80, accent: 0x15803d, prop: 'jungle' },
  { name: '❄️ Frozen Tundra', skyTop: 0x0f172a, skyBot: 0x38bdf8, fog: 0x1e3a5f, floor: '#94a3b8', vein: '#e0f2fe', ring: 0x7dd3fc, accent: 0x64748b, prop: 'ice' },
  { name: '👽 Alien Wasteland', skyTop: 0x110520, skyBot: 0x9333ea, fog: 0x220b47, floor: '#1f1236', vein: '#e879f9', ring: 0xd946ef, accent: 0x581c87, prop: 'alien' },
  { name: '🏜️ Desert Canyon', skyTop: 0x2c0d05, skyBot: 0xd97706, fog: 0x6b240b, floor: '#78350f', vein: '#fbbf24', ring: 0xfacc15, accent: 0x92400e, prop: 'desert' },
  { name: '👻 Haunted Graveyard', skyTop: 0x060911, skyBot: 0x059669, fog: 0x0d1520, floor: '#141a24', vein: '#34d399', ring: 0x10b981, accent: 0x283242, prop: 'spooky' },
  { name: '☁️ Sky Fortress', skyTop: 0x0284c7, skyBot: 0xfde047, fog: 0x0ea5e9, floor: '#cbd5e1', vein: '#facc15', ring: 0xfef08a, accent: 0xe2e8f0, prop: 'sky' }
];
function makeTextures(baseHex, veinHex) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = baseHex; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = i % 2 ? 'rgba(0,0,0,0.24)' : 'rgba(255,255,255,0.04)';
    g.fillRect((i * 97) % 512, (i * 151) % 512, 4 + (i % 6), 4 + (i % 6));
  }
  const e = document.createElement('canvas'); e.width = e.height = 512;
  const eg = e.getContext('2d');
  eg.strokeStyle = veinHex; eg.shadowColor = veinHex; eg.shadowBlur = 4; eg.lineWidth = 1.6;
  const pts = [];
  for (let y = 0; y <= 4; y++) {
    for (let x = 0; x <= 4; x++) {
      const jx = (x === 0 || x === 4) ? 0 : Math.sin(x * 12.9 + y * 78.2) * 38;
      const jy = (y === 0 || y === 4) ? 0 : Math.cos(x * 45.1 + y * 19.7) * 38;
      pts.push([x * 128 + jx, y * 128 + jy]);
    }
  }
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const i = y * 5 + x;
      eg.beginPath(); eg.moveTo(...pts[i]); eg.lineTo(...pts[i + 1]); eg.lineTo(...pts[i + 6]); eg.lineTo(...pts[i + 5]); eg.closePath(); eg.stroke();
    }
  }
  const map = new THREE.CanvasTexture(c), emap = new THREE.CanvasTexture(e);
  [map, emap].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 14); });
  return { map, emap };
}
export function createArenaManager(scene) {
  const group = new THREE.Group(); scene.add(group);
  const skyCanvas = document.createElement('canvas'); skyCanvas.width = 4; skyCanvas.height = 128;
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  group.add(new THREE.Mesh(new THREE.SphereGeometry(125, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })));
  const floorMat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.08, emissive: 0xffffff, emissiveIntensity: 1.5 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; group.add(floor);
  const moatMat = new THREE.MeshBasicMaterial({ color: 0xff5500, side: THREE.DoubleSide });
  const moat = new THREE.Mesh(new THREE.RingGeometry(39.8, 43.8, 64), moatMat);
  moat.rotation.x = -Math.PI / 2; moat.position.y = 0.02; group.add(moat);
  const midRing = new THREE.Mesh(new THREE.RingGeometry(19.7, 20.0, 64), new THREE.MeshBasicMaterial({ color: 0xff5500, side: THREE.DoubleSide }));
  midRing.rotation.x = -Math.PI / 2; midRing.position.y = 0.03; group.add(midRing);
  const props = new THREE.Group(); group.add(props);
  const emberGeo = new THREE.BufferGeometry();
  const emberPos = new Float32Array(110 * 3);
  for (let i = 0; i < 110; i++) {
    emberPos[i * 3] = (Math.random() - 0.5) * 76;
    emberPos[i * 3 + 1] = Math.random() * 18;
    emberPos[i * 3 + 2] = (Math.random() - 0.5) * 76;
  }
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({ color: 0xff6a00, size: 0.38 });
  group.add(new THREE.Points(emberGeo, emberMat));
  function addMesh(geo, mat, x, y, z, rx = 0, ry = 0) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0);
    m.castShadow = true; m.receiveShadow = true; props.add(m); return m;
  }
  function buildProps(a) {
    while (props.children.length) props.remove(props.children[0]);
    const rockMat = new THREE.MeshStandardMaterial({ color: a.accent, roughness: 0.85, flatShading: true });
    const glowMat = new THREE.MeshBasicMaterial({ color: a.ring });
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2;
      const h = 7 + (i % 5) * 3.2, r = 5.4 + (i % 3) * 1.3;
      const x = Math.cos(ang) * 44.2, z = Math.sin(ang) * 44.2;
      addMesh(new THREE.ConeGeometry(r, h, 5), rockMat, x, h * 0.48, z, 0, i * 0.7);
      addMesh(new THREE.DodecahedronGeometry(r * 0.75, 0), rockMat, Math.cos(ang + 0.08) * 43.2, h * 0.25, Math.sin(ang + 0.08) * 43.2, i, i * 0.4);
      if (i % 3 === 0) addMesh(new THREE.BoxGeometry(0.55, h * 0.78, 0.55), glowMat, Math.cos(ang) * 41.6, h * 0.38, Math.sin(ang) * 41.6, 0, -ang);
    }
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + 0.14, dist = 14 + (i % 5) * 4.8;
      const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist, s = 0.7 + (i % 3) * 0.45;
      if (i % 5 === 0) {
        addMesh(new THREE.CylinderGeometry(0.65 * s, 2.0 * s, 2.1 * s, 6), rockMat, x, 1.05 * s, z, 0, i);
        addMesh(new THREE.CylinderGeometry(0.55 * s, 0.55 * s, 0.15, 6), glowMat, x, 2.12 * s, z);
      } else {
        addMesh(new THREE.DodecahedronGeometry(1.05 * s, 0), rockMat, x, 0.65 * s, z, i * 0.6, i * 0.9);
      }
    }
  }
  function setArena(idx) {
    const a = ARENAS[idx] || ARENAS[0];
    const sg = skyCanvas.getContext('2d');
    const grad = sg.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#' + a.skyTop.toString(16).padStart(6, '0'));
    grad.addColorStop(0.58, '#' + a.skyBot.toString(16).padStart(6, '0'));
    grad.addColorStop(1, '#' + a.fog.toString(16).padStart(6, '0'));
    sg.fillStyle = grad; sg.fillRect(0, 0, 4, 128); skyTex.needsUpdate = true;
    scene.fog = new THREE.Fog(a.fog, 46, 125);
    const { map, emap } = makeTextures(a.floor, a.vein);
    floorMat.map = map; floorMat.emissiveMap = emap; floorMat.needsUpdate = true;
    moatMat.color.setHex(a.ring); midRing.material.color.setHex(a.ring); emberMat.color.setHex(a.ring);
    buildProps(a);
    return a;
  }
  function update(dt) {
    const pos = emberGeo.attributes.position.array;
    for (let i = 1; i < pos.length; i += 3) { pos[i] += dt * 1.8; if (pos[i] > 18) pos[i] = 0.4; }
    emberGeo.attributes.position.needsUpdate = true;
  }
  setArena(0);
  return { setArena, update };
}
