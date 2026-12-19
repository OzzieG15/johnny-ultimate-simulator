import * as THREE from 'three';
export const ARENAS = [
  { name: '⚡ Cyber Colosseum', sky: 0x0f172a, fog: 0x0f172a, floor: 0x1e293b, grid: 0x38bdf8, accent: 0x0ea5e9, prop: 'cyber' },
  { name: '🌋 Volcanic Caldera', sky: 0x260c07, fog: 0x3b1209, floor: 0x1c1917, grid: 0xf97316, accent: 0xea580c, prop: 'lava' },
  { name: '🦖 Prehistoric Jungle', sky: 0x163828, fog: 0x1e4d37, floor: 0x284b26, grid: 0x4ade80, accent: 0x22c55e, prop: 'jungle' },
  { name: '❄️ Frozen Tundra', sky: 0x1e3a5f, fog: 0x38bdf8, floor: 0xe2e8f0, grid: 0x7dd3fc, accent: 0x38bdf8, prop: 'ice' },
  { name: '👽 Alien Wasteland', sky: 0x1e1035, fog: 0x2e1065, floor: 0x27173d, grid: 0xc084fc, accent: 0xa855f7, prop: 'alien' },
  { name: '🏜️ Desert Canyon', sky: 0x7c2d12, fog: 0x9a3412, floor: 0xb45309, grid: 0xfbbf24, accent: 0xf59e0b, prop: 'desert' },
  { name: '👻 Haunted Graveyard', sky: 0x090d16, fog: 0x111827, floor: 0x1f2937, grid: 0x34d399, accent: 0x10b981, prop: 'spooky' },
  { name: '☁️ Sky Fortress', sky: 0x0284c7, fog: 0x7dd3fc, floor: 0xcbd5e1, grid: 0xfef08a, accent: 0xeab308, prop: 'sky' }
];
export function createArenaManager(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(24, 48), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(23.5, 24.2, 48), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);
  const props = new THREE.Group();
  group.add(props);
  function buildProps(type, accentHex) {
    while (props.children.length) props.remove(props.children[0]);
    const mat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.5, metalness: 0.3 });
    const glowMat = new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 1.4 });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.3;
      const dist = 17 + (i % 2) * 3;
      const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist;
      let mesh;
      if (type === 'cyber' || type === 'sky') {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4 + (i % 3), 1.1), type === 'cyber' ? glowMat : mat);
        mesh.position.set(x, 2, z);
      } else if (type === 'lava' || type === 'alien') {
        mesh = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.2, 5), glowMat);
        mesh.position.set(x, 1.5, z);
      } else if (type === 'ice') {
        mesh = new THREE.Mesh(new THREE.ConeGeometry(1.2, 4.2, 4), glowMat);
        mesh.position.set(x, 2, z);
      } else if (type === 'spooky') {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 0.35), mat);
        mesh.position.set(x, 1.1, z);
        mesh.lookAt(0, 1.1, 0);
      } else {
        mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + (i % 2) * 0.5, 0), mat);
        mesh.position.set(x, 1.0, z);
      }
      mesh.castShadow = true;
      props.add(mesh);
    }
  }
  function setArena(idx) {
    const a = ARENAS[idx] || ARENAS[0];
    scene.background = new THREE.Color(a.sky);
    scene.fog = new THREE.Fog(a.fog, 26, 75);
    floorMat.color.setHex(a.floor);
    ringMat.color.setHex(a.grid);
    buildProps(a.prop, a.accent);
    return a;
  }
  setArena(0);
  return { setArena };
}
