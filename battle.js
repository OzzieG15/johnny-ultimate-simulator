import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { UNITS, WAVES } from './units.js';
import { attachWeapon, createProjectileSystem } from './weapons.js';
export function createBattleManager(scene, sfx, onState) {
  const loader = new GLTFLoader(), cache = new Map(), fighters = [], blasts = [];
  const projectiles = createProjectileSystem(scene);
  const state = { mode: 'campaign', wave: 1, coins: 180, waveStartCoins: 180, running: false, unlockedJohnny: false, hpMult: 1.0, dmgMult: 1.0 };
  function loadModel(file) {
    if (!cache.has(file)) {
      cache.set(file, new Promise((res) => {
        loader.load('./' + file, (g) => res({ scene: g.scene, clips: g.animations || [] }), undefined, () => {
          const fb = new THREE.Mesh(new THREE.BoxGeometry(1, 1.5, 1), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
          fb.position.y = 0.75; const w = new THREE.Group(); w.add(fb); res({ scene: w, clips: [] });
        });
      }));
    }
    return cache.get(file).then(({ scene: orig, clips }) => ({ mesh: SkeletonUtils.clone(orig), clips }));
  }
  function addJohnnySpikes(mesh, isBoss) {
    const col = isBoss ? 0xff1aff : 0x00f0ff;
    const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.2 });
    const add = (g, p, rx = 0) => { const m = new THREE.Mesh(g, mat); m.position.set(...p); m.rotation.x = rx; mesh.add(m); };
    [[0, 1.92, 0.01, 0.13, 0.026, -0.22], [0, 1.92, -0.03, 0.15, 0.03, -0.4], [0, 1.89, -0.075, 0.14, 0.028, -0.58], [0, 1.84, -0.1, 0.12, 0.024, -0.78]].forEach(([x, y, z, l, r, rx]) => add(new THREE.CylinderGeometry(0, r, l, 4), [x, y, z], rx));
    [[0, 1.66, -0.19, 0.28, 0.038], [0, 1.5, -0.22, 0.36, 0.048], [0, 1.34, -0.22, 0.36, 0.048], [0, 1.19, -0.2, 0.26, 0.036], [-0.145, 0.045, -0.095, 0.14, 0.024], [0.145, 0.045, -0.095, 0.14, 0.024]].forEach(([x, y, z, l, r]) => add(new THREE.CylinderGeometry(0, r, l, 3), [x, y, z], -1.05));
  }
  function triggerJohnnySpecial(f, target) {
    const isAtomic = f.atkCount % 2 === 1, col = f.id === 'johnny' ? 0xff1aff : 0x00f0ff;
    sfx.play(isAtomic ? 'atomic' : 'stomp');
    if (isAtomic) {
      for (let i = 0; i < 14; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), new THREE.MeshBasicMaterial({ color: col }));
        p.position.copy(f.mesh.position).add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 1.7 * f.sc, 0));
        const dir = new THREE.Vector3().subVectors(target.mesh.position, f.mesh.position).setY(0).normalize();
        scene.add(p); blasts.push({ m: p, v: dir.multiplyScalar(14 + Math.random() * 6), life: 0.45 });
      }
    } else {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.5, 1.2, 24), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
      r.rotation.x = -Math.PI / 2; r.position.set(f.mesh.position.x, 0.12, f.mesh.position.z);
      scene.add(r); blasts.push({ m: r, ring: true, life: 0.45 });
    }
  }
  function pickClip(clips, keys) {
    for (const k of keys) { const found = clips.find((c) => c.name.toLowerCase().includes(k)); if (found) return found; }
    return clips[0] || null;
  }
  async function spawn(unitId, team, x, z, customScale = null, weaponId = 'none') {
    const def = UNITS.find((u) => u.id === unitId) || UNITS[0];
    const { mesh, clips } = await loadModel(def.file);
    const sc = customScale || def.scale; mesh.scale.setScalar(sc); mesh.position.set(x, 0, z);
    mesh.rotation.y = team === 'blue' ? Math.PI : 0;
    const isJohnny = def.id === 'hero_johnny' || def.id === 'johnny';
    if (isJohnny) { addJohnnySpikes(mesh, def.id === 'johnny'); sfx.play('johnnyEntrance'); }
    const wpn = attachWeapon(mesh, weaponId);
    let mixer = null, actions = {};
    if (clips.length) {
      mixer = new THREE.AnimationMixer(mesh);
      const ic = pickClip(clips, ['idle', 'stand', 'breath']), rc = pickClip(clips, ['run', 'walk', 'move', 'jump', 'fly']), ac = pickClip(clips, ['attack', 'bite', 'punch', 'slash', 'hit', 'kick']);
      if (ic) actions.idle = mixer.clipAction(ic); if (rc) actions.run = mixer.clipAction(rc); if (ac) actions.atk = mixer.clipAction(ac);
      if (actions.idle) actions.idle.play();
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.65 * sc, 0.85 * sc, 24), new THREE.MeshBasicMaterial({ color: team === 'blue' ? 0x38bdf8 : 0xf43f5e, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; mesh.add(ring);
    const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.14), new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }));
    const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.1), new THREE.MeshBasicMaterial({ color: team === 'blue' ? 0x22c55e : 0xef4444, side: THREE.DoubleSide }));
    hpFill.position.z = 0.01; hpBg.add(hpFill); hpBg.position.y = 2.1; mesh.add(hpBg); scene.add(mesh);
    const maxHp = Math.round((def.hp + wpn.hpBonus) * (team === 'blue' ? state.hpMult : 1) * (customScale ? 2.5 : 1));
    const dmg = Math.round((def.dmg + wpn.dmgBonus) * (team === 'blue' ? state.dmgMult : 1));
    fighters.push({ id: def.id, name: def.name, role: def.role || 'fighter', isJohnny, atkCount: 0, team, mesh, mixer, actions, curAnim: 'idle', lunge: 0, hpBg, hpFill, hp: maxHp, maxHp, dmg, spd: def.spd, sc, cd: 0, boss: !!def.boss, range: wpn.range || (def.role === 'ranged' ? 11 : 0), wColor: wpn.color });
    onState(state, fighters);
  }
  function clearTeam(team = null) {
    if (team === 'blue' && !state.running && state.mode === 'campaign') state.coins = state.waveStartCoins;
    for (let i = fighters.length - 1; i >= 0; i--) { if (!team || fighters[i].team === team) { scene.remove(fighters[i].mesh); fighters.splice(i, 1); } }
    onState(state, fighters);
  }
  async function loadWave(wNum) {
    state.wave = Math.max(1, Math.min(15, wNum)); state.running = false; state.waveStartCoins = state.coins; clearTeam('red');
    const w = WAVES[state.wave - 1]; let idx = 0;
    for (const [uid, count, sc] of w.enemies) {
      for (let c = 0; c < count; c++) {
        const col = (idx % 6) - 2.5, row = Math.floor(idx / 6);
        const wpn = state.wave >= 8 && idx % 4 === 0 ? 'plasma' : state.wave >= 5 && idx % 5 === 0 ? 'rockets' : 'none';
        await spawn(uid, 'red', col * 2.8 + (Math.random() - 0.5), -14 - row * 2.8, sc || null, wpn); idx++;
      }
    }
    onState(state, fighters);
  }
  function startBattle() {
    if (!fighters.some((f) => f.team === 'blue') || !fighters.some((f) => f.team === 'red')) return false;
    state.running = true; sfx.play('johnnyEntrance'); onState(state, fighters); return true;
  }
  function update(dt, camera) {
    projectiles.update(dt);
    for (let i = blasts.length - 1; i >= 0; i--) {
      const b = blasts[i]; b.life -= dt;
      if (b.ring) { b.m.scale.addScalar(dt * 12); b.m.material.opacity = b.life * 2; } else b.m.position.addScaledVector(b.v, dt);
      if (b.life <= 0) { scene.remove(b.m); blasts.splice(i, 1); }
    }
    for (const f of fighters) {
      if (f.mixer) f.mixer.update(dt);
      f.hpBg.lookAt(camera.position);
      if (f.lunge > 0) { f.lunge = Math.max(0, f.lunge - dt * 4); f.mesh.rotation.x = Math.sin(f.lunge * Math.PI) * 0.45; } else f.mesh.rotation.x = 0;
    }
    if (!state.running) return;
    for (const f of [...fighters]) {
      if (f.hp <= 0) continue;
      let target = null, best = Infinity;
      for (const o of fighters) {
        if (o.team !== f.team && o.hp > 0) {
          let d = f.mesh.position.distanceTo(o.mesh.position);
          if (f.role === 'fast' && o.role === 'ranged') d *= 0.65;
          if (d < best) { best = d; target = o; }
        }
      }
      if (!target) continue;
      const dist = f.mesh.position.distanceTo(target.mesh.position), dx = target.mesh.position.x - f.mesh.position.x, dz = target.mesh.position.z - f.mesh.position.z;
      f.mesh.rotation.y = Math.atan2(dx, dz);
      const reach = Math.max(1.4 + (f.sc + target.sc) * 0.45, f.range || 0);
      if (dist > reach) {
        if (f.mixer && f.curAnim !== 'run' && f.actions.run) { f.actions[f.curAnim]?.fadeOut(0.15); f.actions.run.reset().fadeIn(0.15).play(); f.curAnim = 'run'; }
        f.mesh.position.x += (dx / dist) * f.spd * dt; f.mesh.position.z += (dz / dist) * f.spd * dt;
        f.mesh.position.y = Math.abs(Math.sin(performance.now() * 0.014 + f.sc * 5)) * 0.22;
      } else {
        f.mesh.position.y = 0;
        if (f.mixer && f.curAnim !== 'atk' && f.actions.atk) { f.actions[f.curAnim]?.fadeOut(0.15); f.actions.atk.reset().fadeIn(0.15).play(); f.curAnim = 'atk'; }
        f.cd -= dt;
        if (f.cd <= 0) {
          f.cd = f.range > 0 ? 1.1 : 0.85; f.lunge = 1.0; f.atkCount++;
          let hitDmg = f.dmg;
          if (f.isJohnny && f.atkCount % 3 === 0) { triggerJohnnySpecial(f, target); hitDmg = Math.round(hitDmg * 1.6); }
          else if (f.range > 0) { projectiles.fire(f.mesh.position, target.mesh.position, f.wColor); sfx.play('rocket'); }
          else sfx.play(f.boss ? 'stomp' : 'hit');
          target.hp -= hitDmg;
          const pct = Math.max(0, target.hp / target.maxHp);
          target.hpFill.scale.x = Math.max(0.001, pct); target.hpFill.position.x = -(1 - pct) * 0.52;
          if (target.hp <= 0) { scene.remove(target.mesh); const ti = fighters.indexOf(target); if (ti > -1) fighters.splice(ti, 1); }
        }
      }
    }
    const blues = fighters.filter((f) => f.team === 'blue').length, reds = fighters.filter((f) => f.team === 'red').length;
    if (state.running && (blues === 0 || reds === 0)) {
      state.running = false;
      for (const f of fighters) if (f.mixer && f.actions.idle) { f.actions[f.curAnim]?.fadeOut(0.15); f.actions.idle.reset().fadeIn(0.15).play(); f.curAnim = 'idle'; }
      if (blues > 0) { sfx.play('victory'); if (state.mode === 'campaign') { state.coins += WAVES[state.wave - 1].coins; if (state.wave === 15) state.unlockedJohnny = true; else state.wave++; } }
      else if (state.mode === 'campaign') state.coins = state.waveStartCoins;
      onState(state, fighters);
    }
  }
  return { state, fighters, spawn, clearTeam, loadWave, startBattle, update };
}
