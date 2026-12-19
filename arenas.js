import * as THREE from 'three';
export const ARENAS = [
  { name: '🏟️ Cyber Colosseum', skyTop: 0x090d16, skyBot: 0x0284c7, fog: 0x0f172a, floor: '#1e293b', vein: '#38bdf8', ring: 0x00f0ff, accent: 0x0ea5e9, prop: 'cyber' },
  { name: '🌋 Volcanic Caldera', skyTop: 0x1a0502, skyBot: 0xea580c, fog: 0x451206, floor: '#291d1b', vein: '#ff6a00', ring: 0xff5500, accent: 0x443330, prop: 'lava' },
  { name: '🌴 Prehistoric Jungle', skyTop: 0x0d281e, skyBot: 0x4ade80, fog: 0x1e4634, floor: '#2f522b', vein: '#86efac', ring: 0x4ade80, accent: 0x16a34a, prop: 'jungle' },
  { name: '❄️ Frozen Tundra', skyTop: 0x172554, skyBot: 0x7dd3fc, fog: 0x2c5282, floor: '#cbd5e1', vein: '#38bdf8', ring: 0x7dd3fc, accent: 0x93c5fd, prop: 'ice' },
  { name: '👽 Alien Wasteland', skyTop: 0x17082b, skyBot: 0xc084fc, fog: 0x2e1065, floor: '#2d1b4e', vein: '#e879f9', ring: 0xd946ef, accent: 0x7e22ce, prop: 'alien' },
  { name: '🏜️ Desert Canyon', skyTop: 0x431407, skyBot: 0xfbbf24, fog: 0x9a3412, floor: '#b45309', vein: '#fde047', ring: 0xfacc15, accent: 0x92400e, prop: 'desert' },
  { name: '👻 Haunted Graveyard', skyTop: 0x090d16, skyBot: 0x10b981, fog: 0x111827, floor: '#1f2937', vein: '#34d399', ring: 0x10b981, accent: 0x374151, prop: 'spooky' },
  { name: '☁️ Sky Fortress', skyTop: 0x0369a1, skyBot: 0xfef08a, fog: 0x38bdf8, floor: '#e2e8f0', vein: '#facc15', ring: 0xfef08a, accent: 0xf8fafc, prop: 'sky' }
];
function makeTextures(baseHex, veinHex) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = baseHex; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 650; i++) {
    g.fillStyle = i % 2 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.06)';
    g.fillRect((i * 97) % 512, (i * 151) % 512, 6 + (i % 10), 6 + (i % 8));
  }
  const e = document.createElement('canvas'); e.width = e.height = 512;
  const eg = e.getContext('2d');
  eg.strokeStyle = veinHex; eg.shadowColor = veinHex; eg.shadowBlur = 10;
  for (let i = 0; i < 26; i++) {
    let x = (i * 83) % 512, y = (i * 137) % 512;
    eg.lineWidth = 2 + (i % 3); eg.beginPath(); eg.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += Math.cos(i * 1.7 + s * 1.3) * 48; y += Math.sin(i * 2.1 + s * 1.1) * 48;
      eg.lineTo(x, y);
    }
    eg.stroke();
  }
  const map = new THREE.CanvasTexture(c), emap = new THREE.CanvasTexture(e);
  [map, emap].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); });
  return { map, emap };
}
export function createArenaManager(scene) {
  const group = new THREE.Group(); scene.add(group);
  const skyCanvas = document.createElement('canvas'); skyCanvas.width = 4; skyCanvas.height = 128;
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(125, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }));
  group.add(skyDome);
  const floorMat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.1, emissive: 0xffffff, emissiveIntensity: 1.3 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; group.add(floor);
  const moatMat = new THREE.MeshBasicMaterial({ color: 0xff5500, side: THREE.DoubleSide });
  const moat = new THREE.Mesh(new THREE.RingGeometry(39.8, 43.5, 64), moatMat);
  moat.rotation.x = -Math.PI / 2; moat.position.y = 0.02; group.add(moat);
  const midRing = new THREE.Mesh(new THREE.RingGeometry(19.6, 20.1, 64), new THREE.MeshBasicMaterial({ color: 0xff5500, side: THREE.DoubleSide }));
  midRing.rotation.x = -Math.PI / 2; midRing.position.y = 0.03; group.add(midRing);
  const props = new THREE.Group(); group.add(props);
  const emberGeo = new THREE.BufferGeometry();
  const emberPos = new Float32Array(90 * 3);
  for (let i = 0; i < 90; i++) {
    emberPos[i * 3] = (Math.random() - 0.5) * 76;
    emberPos[i * 3 + 1] = Math.random() * 18;
    emberPos[i * 3 + 2] = (Math.random() - 0.5) * 76;
  }
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({ color: 0xff6a00, size: 0.45 });
  group.add(new THREE.Points(emberGeo, emberMat));
  function addMesh(geo, mat, x, y, z, rx = 0, ry = 0) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0);
    m.castShadow = true; m.receiveShadow = true; props.add(m); return m;
  }
  function buildProps(a) {
    while (props.children.length) props.remove(props.children[0]);
    const rockMat = new THREE.MeshStandardMaterial({ color: a.accent, roughness: 0.78, flatShading: true });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, flatShading: true });
    const glowMat = new THREE.MeshBasicMaterial({ color: a.ring });
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + (i % 3) * 0.05;
      const h = 8 + (i % 4) * 3.8, r = 4.2 + (i % 3) * 1.4;
      const x = Math.cos(ang) * 44.5, z = Math.sin(ang) * 44.5;
      addMesh(new THREE.ConeGeometry(r, h, 6), a.prop === 'cyber' ? darkMat : rockMat, x, h * 0.48, z, 0, i);
      if (i % 2 === 0) addMesh(new THREE.BoxGeometry(0.65, h * 0.85, 0.65), glowMat, Math.cos(ang) * 42.3, h * 0.42, Math.sin(ang) * 42.3, 0, -ang);
    }
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + 0.18, dist = 16 + (i % 4) * 5.2;
      const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist, s = 0.8 + (i % 3) * 0.55;
      if (i % 4 === 0) {
        addMesh(new THREE.ConeGeometry(1.9 * s, 2.5 * s, 7), rockMat, x, 1.2 * s, z, 0, i);
        addMesh(new THREE.CylinderGeometry(0.55 * s, 0.65 * s, 0.3, 7), glowMat, x, 2.45 * s, z);
      } else {
        addMesh(new THREE.DodecahedronGeometry(1.15 * s, 0), rockMat, x, 0.75 * s, z, i * 0.5, i * 0.9);
      }
    }
  }
  function setArena(idx) {
    const a = ARENAS[idx] || ARENAS[0];
    const sg = skyCanvas.getContext('2d');
    const grad = sg.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#' + a.skyTop.toString(16).padStart(6, '0'));
    grad.addColorStop(0.55, '#' + a.skyBot.toString(16).padStart(6, '0'));
    grad.addColorStop(1, '#' + a.fog.toString(16).padStart(6, '0'));
    sg.fillStyle = grad; sg.fillRect(0, 0, 4, 128); skyTex.needsUpdate = true;
    scene.fog = new THREE.Fog(a.fog, 42, 120);
    const { map, emap } = makeTextures(a.floor, a.vein);
    floorMat.map = map; floorMat.emissiveMap = emap; floorMat.needsUpdate = true;
    moatMat.color.setHex(a.ring); midRing.material.color.setHex(a.ring); emberMat.color.setHex(a.ring);
    buildProps(a);
    return a;
  }
  function update(dt) {
    const pos = emberGeo.attributes.position.array;
    for (let i = 1; i < pos.length; i += 3) { pos[i] += dt * 1.8; if (pos[i] > 18) pos[i] = 0.4; }  emberGeo.attributes.position.needsUpdate = true;
  }
  setArena(0);
  return { setArena, update };
}
