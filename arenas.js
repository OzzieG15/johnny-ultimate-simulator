import * as THREE from 'three';
export const ARENAS = [
  { name: '🏟️ Cyber Colosseum', skyTop: 0x060913, skyBot: 0x0284c7, fog: 0x0b172a, floor: '#131d31', vein: '#38bdf8', ring: 0x00f0ff, accent: 0x1e293b, prop: 'cyber' },
  { name: '🌋 Volcanic Caldera', skyTop: 0x140402, skyBot: 0x9a3412, fog: 0x290c04, floor: '#1c1413', vein: '#ff5e00', ring: 0xff5500, accent: 0x362524, prop: 'lava' },
  { name: '🌴 Prehistoric Jungle', skyTop: 0x091e16, skyBot: 0x22c55e, fog: 0x143326, floor: '#1e381b', vein: '#4ade80', ring: 0x4ade80, accent: 0x15803d, prop: 'jungle' },
  { name: '❄️ Frozen Tundra', skyTop: 0x0f172a, skyBot: 0x38bdf8, fog: 0x1e3a5f, floor: '#94a3b8', vein: '#e0f2fe', ring: 0x7dd3fc, accent: 0x64748b, prop: 'ice' },
  { name: '🛸 Alien Wasteland', skyTop: 0x110520, skyBot: 0x9333ea, fog: 0x220b47, floor: '#1f1238', vein: '#e879f9', ring: 0xd946ef, accent: 0x381c57, prop: 'alien' },
  { name: '🏜️ Desert Canyon', skyTop: 0x2c0d05, skyBot: 0xd97706, fog: 0x60240d, floor: '#78350f', vein: '#fbbf24', ring: 0xfacc15, accent: 0x92400e, prop: 'desert' },
  { name: '👻 Haunted Graveyard', skyTop: 0x060911, skyBot: 0x059669, fog: 0x081520, floor: '#141a24', vein: '#34d399', ring: 0x10b981, accent: 0x283242, prop: 'spooky' },
  { name: '☁️ Sky Fortress', skyTop: 0x0284c7, skyBot: 0xfde047, fog: 0x0ea5e9, floor: '#cbd5e1', vein: '#facc15', ring: 0xfef08a, accent: 0xe2e8f0, prop: 'sky' }
];
function makeTextures(baseHex, veinHex) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = baseHex; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 950; i++) {
    g.fillStyle = i % 2 ? 'rgba(0,0,0,0.24)' : 'rgba(255,255,255,0.05)';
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
  const obstacles = [];
  const skyCanvas = document.createElement('canvas'); skyCanvas.width = 4; skyCanvas.height = 128;
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  group.add(new THREE.Mesh(new THREE.SphereGeometry(125, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })));
  const floorMat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.08, emissive: 0xffffff, emissiveIntensity: 1.5 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; group.add(floor);
  const daisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.35 });
  const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.6, 0.16, 48), daisMat); dais1.position.y = 0.06; group.add(dais1);
  const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.4, 0.18, 48), daisMat); dais2.position.y = 0.2; group.add(dais2);
  const moatMat = new THREE.MeshBasicMaterial({ color: 0xff5500, side: THREE.DoubleSide });
  const mkRing = (r1, r2, y) => { const m = new THREE.Mesh(new THREE.RingGeometry(r1, r2, 64), moatMat); m.rotation.x = -Math.PI / 2; m.position.y = y; group.add(m); return m; };
  mkRing(39.6, 43.0, 0.02); mkRing(19.6, 20.1, 0.03); mkRing(6.6, 6.9, 0.15); mkRing(4.6, 4.9, 0.3);
  const props = new THREE.Group(); group.add(props);
  const emberGeo = new THREE.BufferGeometry();
  const emberPos = new Float32Array(160 * 3);
  for (let i = 0; i < 160; i++) { emberPos[i * 3] = (Math.random() - 0.5) * 76; emberPos[i * 3 + 1] = Math.random() * 18; emberPos[i * 3 + 2] = (Math.random() - 0.5) * 76; }
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({ color: 0xff6a00, size: 0.38 });
  group.add(new THREE.Points(emberGeo, emberMat));
  function addMesh(geo, mat, x, y, z, rx = 0, ry = 0) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0);
    m.castShadow = true; m.receiveShadow = true; props.add(m); return m;
  }
  function buildProps(a) {
    while (props.children.length) props.remove(props.children[0]);
    obstacles.length = 0;
    const rockMat = new THREE.MeshStandardMaterial({ color: a.accent, roughness: 0.82, flatShading: true });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.4 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
    const glowMat = new THREE.MeshBasicMaterial({ color: a.ring });
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2, rx = Math.cos(ang) * 24.5, rz = Math.sin(ang) * 24.5;
      const pad = addMesh(new THREE.RingGeometry(0.85, 1.35, 8), glowMat, rx, 0.04, rz, -Math.PI / 2, ang);
      pad.castShadow = false;
      if (k % 2 === 1) {
        const px = Math.cos(ang) * 0.2, pz = Math.sin(ang) * 0.2;
        addMesh(new THREE.BoxGeometry(0.65, 1.35, 0.65), darkMat, px, 0.72, pz, 0, -ang);
        addMesh(new THREE.BoxGeometry(0.78, 0.18, 0.78), glowMat, px, 1.45, pz, 0, -ang);
        obstacles.push({ x: px, z: pz, r: 1.3 });
      } else {
        obstacles.push({ x: rx, z: rz, r: 1.5 });
      }
    }
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2, wx = Math.cos(ang) * 40.5, wz = Math.sin(ang) * 40.5, tx = Math.cos(ang) * 44.5, tz = Math.sin(ang) * 44.5;
      const h = 8.5 + (i % 5) * 3.2, r = 5.0 + (i % 3) * 1.2;
      addMesh(new THREE.BoxGeometry(7.2, 2.2, 1.4), darkMat, wx, 1.1, wz, 0, -ang);
      addMesh(new THREE.BoxGeometry(7.2, 0.6, 1.5), rockMat, wx, 2.5, wz, 0, -ang);
      addMesh(new THREE.BoxGeometry(6.8, 0.25, 1.5), glowMat, wx, 2.25, wz, 0, -ang);
      if (a.prop === 'cyber' || a.prop === 'sky') {
        const m = a.prop === 'cyber' ? darkMat : rockMat;
        addMesh(new THREE.BoxGeometry(4.6, h, 3.6), m, tx, h * 0.5, tz, 0, -ang);
        addMesh(new THREE.BoxGeometry(3.2, h + 3.4, 2.6), m, tx, (h + 3.4) * 0.5, tz, 0, -ang);
        addMesh(new THREE.CylinderGeometry(0.12, 0.2, 3.0, 6), glowMat, tx, h + 5.0, tz);
        if (i % 4 === 1) addMesh(new THREE.ConeGeometry(1.9, 0.6, 8), glowMat, tx, h + 3.6, tz, 0.5, -ang);
        [0.32, 0.62, 0.8].forEach((f) => addMesh(new THREE.BoxGeometry(4.8, 0.32, 3.8), glowMat, tx, h * f, tz, 0, -ang));
        addMesh(new THREE.BoxGeometry(0.45, h * 0.85, 3.8), glowMat, tx, h * 0.5, tz, 0, -ang);
        if (i % 3 === 0) addMesh(new THREE.BoxGeometry(9.2, 0.85, 1.6), glowMat, tx, h * 0.5, tz, 0, -ang);
      } else if (a.prop === 'jungle') {
        addMesh(new THREE.CylinderGeometry(0.55, 0.9, h * 0.9, 8), woodMat, tx, h * 0.45, tz);
        addMesh(new THREE.ConeGeometry(4.4, 3.2, 7), rockMat, tx, h * 0.88, tz, 0, i);
        addMesh(new THREE.ConeGeometry(3.1, 2.8, 7), rockMat, tx, h * 1.1, tz, 0, i + 1);
      } else {
        addMesh(new THREE.ConeGeometry(r, h, 5), rockMat, tx, h * 0.48, tz, 0, i * 0.7);
        addMesh(new THREE.DodecahedronGeometry(r * 0.75, 0), rockMat, Math.cos(ang + 0.08) * 43.2, h * 0.28, Math.sin(ang + 0.08) * 43.2);
        if (i % 3 === 0) addMesh(new THREE.BoxGeometry(0.6, h * 0.82, 0.6), glowMat, Math.cos(ang) * 41.8, h * 0.4, Math.sin(ang) * 41.8, 0, -ang);
      }
    }
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2, dist = 26.5 + (i % 3) * 3.8;
      const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist;
      obstacles.push({ x, z, r: 1.5 });
      if (a.prop === 'cyber') {
        addMesh(new THREE.CylinderGeometry(1.4, 1.6, 0.45, 6), darkMat, x, 0.22, z);
        addMesh(new THREE.CylinderGeometry(0.95, 1.2, 0.45, 6), darkMat, x, 0.62, z);
        addMesh(new THREE.OctahedronGeometry(0.65, 0), glowMat, x, 1.65, z, 0, i);
      } else if (a.prop === 'sky') {
        addMesh(new THREE.BoxGeometry(3.2, 0.55, 0.55), darkMat, x, 0.48, z, 0, -ang + Math.PI / 2);
        addMesh(new THREE.BoxGeometry(3.3, 0.18, 0.62), glowMat, x, 0.75, z, 0, -ang + Math.PI / 2);
      } else if (a.prop === 'jungle') {
        addMesh(new THREE.CylinderGeometry(0.28, 0.42, 2.6, 5), woodMat, x, 1.3, z);
        addMesh(new THREE.ConeGeometry(1.9, 1.5, 6), rockMat, x, 2.7, z, 0, i);
      } else {
        addMesh(new THREE.DodecahedronGeometry(0.95, 0), rockMat, x, 0.6, z, i, i * 0.9);
        addMesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), darkMat, x + 0.9, 0.35, z + 0.5, 0.5, 0.5);
        addMesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), rockMat, x - 0.85, 0.95, z + 0.25, 0, 1.1);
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
    daisMat.color.setHex(a.accent); moatMat.color.setHex(a.ring); emberMat.color.setHex(a.ring);
    buildProps(a);
    return a;
  }
  function update(dt) {
    const pos = emberGeo.attributes.position.array;
    for (let i = 1; i < pos.length; i += 3) { pos[i] += dt * 1.8; if (pos[i] > 18) pos[i] = 0.4; }
    emberGeo.attributes.position.needsUpdate = true;
  }
  setArena(0);
  return { setArena, update, obstacles };
}
