import * as THREE from 'three';
export const WEAPONS = [
  { id: 'none', name: '⚔️ Melee Only', cost: 0, dmgBonus: 0, hpBonus: 0, range: 0, color: 0xffffff },
  { id: 'rockets', name: '🚀 Rocket Pods', cost: 35, dmgBonus: 22, hpBonus: 20, range: 18, color: 0xff6a00 },
  { id: 'plasma', name: '⚡ Plasma Laser', cost: 45, dmgBonus: 28, hpBonus: 15, range: 20, color: 0x00f0ff },
  { id: 'flamer', name: '🔥 Flamethrower', cost: 40, dmgBonus: 25, hpBonus: 25, range: 11, color: 0xff2a00 },
  { id: 'spikes', name: '🗡️ Cyber Spikes', cost: 25, dmgBonus: 18, hpBonus: 45, range: 0, color: 0xa855f7 }
];
export function attachWeapon(mesh, weaponId) {
  const w = WEAPONS.find((x) => x.id === weaponId);
  if (!w || w.id === 'none') return w || WEAPONS[0];
  const box = new THREE.Box3().setFromObject(mesh);
  const size = box.getSize(new THREE.Vector3());
  const hw = Math.min(0.55, Math.max(0.18, size.x * 0.24));
  const cy = Math.min(1.5, Math.max(0.5, size.y * 0.65));
  const grp = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.3 });
  const glowMat = new THREE.MeshStandardMaterial({ color: w.color, emissive: w.color, emissiveIntensity: 2.0 });
  const add = (geo, mat, x, y, z, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); grp.add(m);
  };
  if (w.id === 'rockets') {
    [-hw, hw].forEach((sx) => {
      add(new THREE.BoxGeometry(0.24, 0.28, 0.52), darkMat, sx, cy + 0.1, 0.02);
      add(new THREE.CylinderGeometry(0.09, 0.09, 0.58, 8), glowMat, sx, cy + 0.12, 0.08, Math.PI / 2);
    });
  } else if (w.id === 'plasma') {
    add(new THREE.BoxGeometry(0.22, 0.24, 0.68), darkMat, hw + 0.06, cy, 0.2);
    add(new THREE.CylinderGeometry(0.06, 0.08, 0.78, 8), glowMat, hw + 0.06, cy, 0.32, Math.PI / 2);
    add(new THREE.OctahedronGeometry(0.14, 0), glowMat, hw + 0.06, cy + 0.2, 0.06);
  } else if (w.id === 'flamer') {
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.48, 8), glowMat, -hw, cy, -0.16);
    add(new THREE.BoxGeometry(0.2, 0.2, 0.68), darkMat, -hw - 0.05, cy, 0.22);
    add(new THREE.CylinderGeometry(0.09, 0.05, 0.24, 8), glowMat, -hw - 0.05, cy, 0.62, Math.PI / 2);
  } else if (w.id === 'spikes') {
    [[-hw * 0.9, cy + 0.05, 0, 0.65], [hw * 0.9, cy + 0.05, 0, -0.65], [-hw * 0.6, cy + 0.28, -0.08, 0.35], [hw * 0.6, cy + 0.28, -0.08, -0.35], [0, cy + 0.38, -0.1, 0]].forEach(([x, y, z, rz]) => {
      add(new THREE.ConeGeometry(0.08, 0.44, 5), glowMat, x, y, z, -0.25, rz);
    });
  }
  mesh.add(grp);
  return w;
}
export function createProjectileSystem(scene) {
  const shots = [], booms = [];
  function fire(fromPos, toPos, colorHex, speed = 15) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.95, 8), new THREE.MeshBasicMaterial({ color: colorHex }));
    m.position.copy(fromPos); m.position.y += 1.2;
    const dir = new THREE.Vector3().subVectors(toPos, fromPos).setY(0).normalize();
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    scene.add(m);
    shots.push({ m, dir, speed, colorHex, target: toPos.clone(), life: 1.4 });
  }
  function update(dt) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.m.position.addScaledVector(s.dir, s.speed * dt);
      s.life -= dt;
      if (s.life <= 0 || s.m.position.distanceTo(s.target) < 1.2) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 10), new THREE.MeshBasicMaterial({ color: s.colorHex, transparent: true, opacity: 0.9 }));
        b.position.copy(s.m.position); scene.add(b); booms.push({ m: b, life: 0.25 });
        scene.remove(s.m); shots.splice(i, 1);
      }
    }
    for (let i = booms.length - 1; i >= 0; i--) {
      const b = booms[i]; b.m.scale.multiplyScalar(1.12); b.life -= dt; b.m.material.opacity = b.life * 3.5;
      if (b.life <= 0) { scene.remove(b.m); booms.splice(i, 1); }
    }
  }
  return { fire, update };
}
