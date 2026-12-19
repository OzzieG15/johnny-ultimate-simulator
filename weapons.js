import * as THREE from 'three';
export const WEAPONS = [
  { id: 'none', name: '⚔️ Melee Only', cost: 0, dmgBonus: 0, hpBonus: 0, range: 0, color: 0xffffff },
  { id: 'rockets', name: '🚀 Rocket Pods', cost: 35, dmgBonus: 22, hpBonus: 20, range: 16, color: 0xf97316 },
  { id: 'plasma', name: '⚡ Plasma Laser', cost: 45, dmgBonus: 28, hpBonus: 15, range: 18, color: 0x00f0ff },
  { id: 'flamer', name: '🔥 Flamethrower', cost: 40, dmgBonus: 25, hpBonus: 25, range: 9, color: 0xef4444 },
  { id: 'spikes', name: '🗡️ Cyber Spikes', cost: 25, dmgBonus: 18, hpBonus: 45, range: 0, color: 0xa855f7 }
];
export function attachWeapon(mesh, weaponId) {
  const w = WEAPONS.find((x) => x.id === weaponId);
  if (!w || w.id === 'none') return w || WEAPONS[0];
  const grp = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.3 });
  const glowMat = new THREE.MeshStandardMaterial({ color: w.color, emissive: w.color, emissiveIntensity: 1.8 });
  const add = (geo, mat, x, y, z, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); grp.add(m);
  };
  if (w.id === 'rockets') {
    [-0.55, 0.55].forEach((sx) => {
      add(new THREE.BoxGeometry(0.32, 0.36, 0.58), darkMat, sx, 1.15, 0.05);
      add(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 8), glowMat, sx, 1.18, 0.08, Math.PI / 2);
    });
  } else if (w.id === 'plasma') {
    add(new THREE.BoxGeometry(0.26, 0.28, 0.75), darkMat, 0.58, 1.05, 0.25);
    add(new THREE.CylinderGeometry(0.07, 0.09, 0.85, 8), glowMat, 0.58, 1.05, 0.35, Math.PI / 2);
    add(new THREE.OctahedronGeometry(0.16, 0), glowMat, 0.58, 1.25, 0.1);
  } else if (w.id === 'flamer') {
    add(new THREE.CylinderGeometry(0.14, 0.14, 0.55, 8), glowMat, -0.45, 1.0, -0.2);
    add(new THREE.BoxGeometry(0.24, 0.24, 0.72), darkMat, -0.55, 0.98, 0.28);
    add(new THREE.CylinderGeometry(0.1, 0.06, 0.25, 8), glowMat, -0.55, 0.98, 0.68, Math.PI / 2);
  } else if (w.id === 'spikes') {
    [[-0.45, 1.1, 0, 0.5], [0.45, 1.1, 0, -0.5], [-0.35, 1.45, -0.1, 0.3], [0.35, 1.45, -0.1, -0.3], [0, 1.55, -0.15, 0]].forEach(([x, y, z, rz]) => {
      add(new THREE.ConeGeometry(0.12, 0.55, 5), glowMat, x, y, z, -0.2, rz);
    });
  }
  mesh.add(grp);
  return w;
}
export function createProjectileSystem(scene) {
  const shots = [];
  function fire(fromPos, toPos, colorHex, speed = 26) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: colorHex }));
    m.position.copy(fromPos); m.position.y += 1.0;
    const dir = new THREE.Vector3().subVectors(toPos, fromPos).setY(0).normalize();
    scene.add(m);
    shots.push({ m, dir, speed, life: 0.75 });
  }
  function update(dt) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.m.position.addScaledVector(s.dir, s.speed * dt);
      s.life -= dt;
      if (s.life <= 0) { scene.remove(s.m); shots.splice(i, 1); }
    }
  }
  return { fire, update };
}
