import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export const ARMORS = [
  { name: 'Original Tactical', hex: null, metal: 0.2 },
  { name: 'Electric Cyan Godzilla', hex: 0x00f0ff, metal: 0.35 },
  { name: 'Evolved Pink Godzilla', hex: 0xff1aff, metal: 0.35 },
  { name: 'Burning Magma Godzilla', hex: 0xff5500, metal: 0.35 },
  { name: 'Shin Purple Godzilla', hex: 0xa020f0, metal: 0.45 },
  { name: 'Cyber Gold Armor', hex: 0xfacc15, metal: 0.75 },
  { name: 'Molten Lava Armor', hex: 0xff4500, metal: 0.45 }
];
export const MOUNTS = ['Godzilla Spines', 'Mecha Jet Wings', 'Quad Doom Turrets', 'Tesla Coils'];
export function createBossLab(scene, sfx) {
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  let johnny = null, mixer = null, armorIdx = 0, mountIdx = 0, animMode = 'idle', animTimer = 0;
  const mountGroups = [], fx = [];
  const glowMat = new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 2.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 });
  new GLTFLoader().load('./Johnny.glb', (g) => {
    johnny = g.scene;
    let spineBone = null;
    johnny.traverse((c) => {
      if (c.isMesh || c.isSkinnedMesh) { c.visible = true; c.frustumCulled = false; }
      if (!spineBone && c.isBone && /spine2|spine1|chest|upperchest|spine|torso/i.test(c.name)) spineBone = c;
    });
    const box = new THREE.Box3().setFromObject(johnny), sz = box.getSize(new THREE.Vector3()), rawH = Math.max(0.5, sz.y);
    const sc = 3.2 / rawH;
    johnny.scale.setScalar(sc);
    johnny.position.y = -box.min.y * sc;
    root.add(johnny);
    if (g.animations && g.animations.length) {
      mixer = new THREE.AnimationMixer(johnny);
      const idle = g.animations.find((c) => /idle|stand|breath/i.test(c.name)) || g.animations[0];
      if (idle) mixer.clipAction(idle).play();
    }
    const addM = (grp, geo, mat, x, y, z, rx = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); grp.add(m);
    };
    const gearHolder = new THREE.Group();
    const unitScale = rawH / 2.0;
    if (spineBone) {
      const boneWorld = new THREE.Vector3();
      spineBone.getWorldScale(boneWorld);
      const localScale = (unitScale / Math.max(0.01, boneWorld.y)) * sc;
      gearHolder.scale.setScalar(localScale);
      gearHolder.position.set(0, -1.42 * localScale, -0.04 * localScale);
      spineBone.add(gearHolder);
    } else {
      gearHolder.scale.setScalar(unitScale);
      johnny.add(gearHolder);
    }
    const g0 = new THREE.Group();
    [[0, 1.68, -0.20, 0.34, 0.048], [0, 1.50, -0.24, 0.44, 0.060], [0, 1.32, -0.24, 0.46, 0.060], [0, 1.15, -0.21, 0.32, 0.046], [-0.15, 1.44, -0.20, 0.24, 0.034], [0.15, 1.44, -0.20, 0.24, 0.034]].forEach(([x, y, z, l, r]) => addM(g0, new THREE.CylinderGeometry(0, r, l, 4), glowMat, x, y, z, -1.05));
    const g1 = new THREE.Group(); g1.visible = false;
    [-1, 1].forEach((s) => {
      addM(g1, new THREE.BoxGeometry(0.75, 0.28, 0.06), darkMat, s * 0.48, 1.35, -0.2, 0, -s * 0.35);
      addM(g1, new THREE.BoxGeometry(0.82, 0.07, 0.08), glowMat, s * 0.5, 1.08, -0.2, 0, -s * 0.35);
      addM(g1, new THREE.CylinderGeometry(0.06, 0.08, 0.32, 8), glowMat, s * 0.26, 1.28, -0.24);
    });
    const g2 = new THREE.Group(); g2.visible = false;
    [[-0.28, 1.75], [0.28, 1.75], [-0.32, 1.42], [0.32, 1.42]].forEach(([x, y]) => {
      addM(g2, new THREE.BoxGeometry(0.16, 0.16, 0.42), darkMat, x, y, -0.12);
      addM(g2, new THREE.CylinderGeometry(0.05, 0.05, 0.48, 8), glowMat, x, y, -0.05, Math.PI / 2);
    });
    const g3 = new THREE.Group(); g3.visible = false;
    [-0.22, 0.22].forEach((s) => {
      addM(g3, new THREE.CylinderGeometry(0.04, 0.05, 0.75, 8), darkMat, s, 1.65, -0.2);
      [1.45, 1.65, 1.85].forEach((y) => addM(g3, new THREE.TorusGeometry(0.11, 0.025, 6, 14), glowMat, s, y, -0.2, Math.PI / 2));
    });
    [g0, g1, g2, g3].forEach((m) => { gearHolder.add(m); mountGroups.push(m); });
  });
  function cycleArmor() {
    if (!johnny) return '';
    armorIdx = (armorIdx + 1) % ARMORS.length;
    const a = ARMORS[armorIdx];
    const col = a.hex || 0x00f0ff;
    glowMat.color.setHex(col); glowMat.emissive.setHex(col);
    sfx.play('laser'); return a.name;
  }
  function cycleMount() {
    mountIdx = (mountIdx + 1) % MOUNTS.length;
    mountGroups.forEach((g, i) => g.visible = i === mountIdx);
    sfx.play('rocket'); return MOUNTS[mountIdx];
  }
  function burst(cnt, y0, vz, vy, drop = false) {
    const col = ARMORS[armorIdx].hex || 0x00f0ff;
    for (let i = 0; i < cnt; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(drop ? 0.55 : 0.22, 8, 8), new THREE.MeshBasicMaterial({ color: col }));
      p.position.set(drop ? (Math.random() - 0.5) * 14 : (Math.random() - 0.5) * 0.5, drop ? 10 + Math.random() * 8 : y0, drop ? (Math.random() - 0.5) * 14 : 1.1);
      p.userData = { vx: (Math.random() - 0.5) * 0.08, vy: drop ? -0.45 : (Math.random() - 0.5) * vy, vz: drop ? 0 : vz + Math.random() * 0.14, life: 44 };
      root.add(p); fx.push(p);
    }
  }
  function triggerUltimate(kind) {
    if (kind === 'atomic') { sfx.play('atomic'); animMode = 'roar'; animTimer = 1.3; burst(34, 4.1, 0.32, 0.05); }
    else if (kind === 'meteor') { sfx.play('rocket'); animMode = 'stomp'; animTimer = 1.1; burst(18, 18, 0, 0, true); }
    else if (kind === 'stomp') { sfx.play('stomp'); animMode = 'stomp'; animTimer = 0.85; burst(28, 0.3, 0.24, 0.07); }
    else if (kind === 'omega') { sfx.play('laser'); animMode = 'roar'; animTimer = 1.0; burst(30, 3.5, 0.52, 0.01); }
  }
  function update(dt, t) {
    if (!root.visible) return;
    if (mixer) mixer.update(dt);
    if (johnny && !mixer) {
      if (animTimer > 0) { animTimer -= dt; johnny.position.y = animMode === 'stomp' ? Math.abs(Math.sin(animTimer * 10)) * 0.9 : 0; johnny.rotation.x = animMode === 'roar' ? -0.18 : 0; }
      else { johnny.position.y = Math.sin(t * 2.6) * 0.06; johnny.rotation.x = 0; johnny.rotation.z = Math.sin(t * 1.6) * 0.03; }
    }
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i]; p.position.x += p.userData.vx; p.position.y += p.userData.vy; p.position.z += p.userData.vz;
      if (p.position.y < 0.2) p.position.y = 0.2;
      if (--p.userData.life <= 0) { root.remove(p); fx.splice(i, 1); }
    }
  }
  return { setVisible: (v) => root.visible = v, cycleArmor, cycleMount, triggerUltimate, update };
}
