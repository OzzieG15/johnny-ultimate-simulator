import * as THREE from 'three';
export const ARENAS = [
  { name: '⚡ Cyber Colosseum', sky: 0x162447, fog: 0x162447, floor: '#28385e', fleck: '#38bdf8', ring: 0x00f0ff, accent: 0x0ea5e9, prop: 'cyber' },
  { name: '🌋 Volcanic Caldera', sky: 0x3b130b, fog: 0x4a180d, floor: '#3d2622', fleck: '#f97316', ring: 0xf97316, accent: 0xea580c, prop: 'lava' },
  { name: '🦖 Prehistoric Jungle', sky: 0x1f4e38, fog: 0x286146, floor: '#3b6e35', fleck: '#86efac', ring: 0x4ade80, accent: 0x16a34a, prop: 'jungle' },
  { name: '❄️ Frozen Tundra', sky: 0x2c5282, fog: 0x4299e1, floor: '#dbeafe', fleck: '#93c5fd', ring: 0x38bdf8, accent: 0x7dd3fc, prop: 'ice' },
  { name: '👽 Alien Wasteland', sky: 0x2a144d, fog: 0x3b1c6e, floor: '#3c2561', fleck: '#d8b4fe', ring: 0xc084fc, accent: 0xa855f7, prop: 'alien' },
  { name: '🏜️ Desert Canyon', sky: 0x9a3412, fog: 0xb45309, floor: '#d97706', fleck: '#fde68a', ring: 0xfbbf24, accent: 0xb45309, prop: 'desert' },
  { name: '👻 Haunted Graveyard', sky: 0x182032, fog: 0x1f2937, floor: '#374151', fleck: '#6ee7b7', ring: 0x34d399, accent: 0x6b7280, prop: 'spooky' },
  { name: '☁️ Sky Fortress', sky: 0x0ea5e9, fog: 0x7dd3fc, floor: '#e2e8f0', fleck: '#fef08a', ring: 0xfacc15, accent: 0xf8fafc, prop: 'sky' }
];
function makeFloorTex(baseHex, fleckHex) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = baseHex; g.fillRect(0, 0, 256, 256);
  g.fillStyle = fleckHex;
  for (let i = 0; i < 420; i++) {
    g.globalAlpha = 0.14 + (i % 4) * 0.05;
    g.fillRect((i * 73) % 256, (i * 139) % 256, 3 + (i % 5), 3 + (i % 4));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}
export function createArenaManager(scene) {
  const group = new THREE.Group(); scene.add(group);
  const floorMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.08 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(42, 64), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; group.add(floor);
  const mkRing = (r1, r2) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(r1, r2, 64), new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.03; group.add(m); return m;
  };
  const outerRing = mkRing(41.2, 42.0), midRing = mkRing(20.0, 20.3);
  const props = new THREE.Group(); group.add(props);
  function addBox(w, h, d, x, y, z, mat, ry = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; props.add(m);
  }
  function buildProps(type, accentHex, ringHex) {
    while (props.children.length) props.remove(props.children[0]);
    const mat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.65 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const glowMat = new THREE.MeshStandardMaterial({ color: ringHex, emissive: ringHex, emissiveIntensity: 1.5 });
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + 0.2, dist = 28 + (i % 3) * 4;
      const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist;
      if (type === 'cyber' || type === 'sky') {
        const baseM = type === 'cyber' ? darkMat : mat;
        addBox(2.2, 1.2, 2.2, x, 0.6, z, baseM);
        addBox(1.4, 3.6, 1.4, x, 2.6, z, baseM);
        addBox(1.6, 0.35, 1.6, x, 3.8, z, glowMat);
        addBox(0.7, 0.7, 0.7, x, 5.1, z, glowMat, 0.8);
      } else if (type === 'jungle') {
        addBox(0.7, 2.8, 0.7, x, 1.4, z, new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
        addBox(2.8, 1.2, 2.8, x, 3.0, z, mat, 0.4);
        addBox(1.9, 1.1, 1.9, x, 4.0, z, mat, 0.9);
        addBox(1.2, 0.8, 1.2, x + 1.5, 0.4, z + 0.8, darkMat, 0.3);
      } else if (type === 'lava' || type === 'alien') {
        addBox(2.4, 1.1, 2.2, x, 0.55, z, darkMat, 0.5);
        addBox(1.5, 1.6, 1.4, x - 0.2, 1.5, z + 0.1, darkMat, 1.1);
        addBox(0.55, 2.4, 0.55, x + 0.4, 1.6, z - 0.3, glowMat, 0.3);
        addBox(2.6, 0.08, 2.6, x - 2.2, 0.04, z + 1.2, glowMat, 0.7);
      } else if (type === 'ice') {
        for (let k = 0; k < 3; k++) addBox(0.7 - k * 0.15, 3.8 - k * 0.9, 0.7 - k * 0.15, x + k * 0.65, 1.5 - k * 0.3, z - k * 0.4, glowMat, k * 0.6);
      } else if (type === 'spooky') {
        addBox(1.4, 2.4, 0.35, x, 1.2, z, mat, -ang);
        addBox(0.9, 0.5, 0.35, x, 2.5, z, mat, -ang);
        addBox(0.45, 0.45, 0.45, x + 1.1, 0.35, z + 0.6, glowMat);
      } else {
        addBox(3.0, 1.2, 2.6, x, 0.6, z, mat, 0.2);
        addBox(2.1, 1.3, 1.8, x + 0.2, 1.8, z - 0.1, mat, 0.7);
        addBox(1.2, 1.1, 1.1, x - 0.2, 2.9, z + 0.1, mat, 1.2);
      }
    }
  }
  function setArena(idx) {
    const a = ARENAS[idx] || ARENAS[0];
    scene.background = new THREE.Color(a.sky);
    scene.fog = new THREE.Fog(a.fog, 42, 115);
    floorMat.map = makeFloorTex(a.floor, a.fleck);
    floorMat.needsUpdate = true;    outerRing.material.color.setHex(a.ring)   midRing.material.color.setHex(a.ring);
    buildProps(a.prop, a.accent, a.ring);
    return a;
  }
  setArena(0);
  return { setArena };
}
