import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { UNITS, WAVES } from './units.js?v=2';
import { attachWeapon, createProjectileSystem } from './weapons.js';
export function createBattleManager(scene, sfx, onState) {
  const loader = new GLTFLoader();
  const cache = new Map();
  const fighters = [];
  const projectiles = createProjectileSystem(scene);
  const state = { mode: 'campaign', wave: 1, coins: 180, waveStartCoins: 180, running: false, unlockedJohnny: false, hpMult: 1.0, dmgMult: 1.0 };
  function loadModel(file) {
    if (!cache.has(file)) {
      cache.set(file, new Promise((res) => {
        loader.load('./' + file, (g) => res({ scene: g.scene, clips: g.animations || [] }), undefined, () => {
          const fallback = new THREE.Mesh(new THREE.BoxGeometry(1, 1.5, 1), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
          fallback.position.y = 0.75;
          const wrap = new THREE.Group(); wrap.add(fallback); res({ scene: wrap, clips: [] });
        });
      }));
    }
    return cache.get(file).then(({ scene: orig, clips }) => ({ mesh: SkeletonUtils.clone(orig), clips }));
  }
  function pickClip(clips, keys) {
    for (const k of keys) {
      const found = clips.find((c) => c.name.toLowerCase().includes(k));
      if (found) return found;
    }
    return clips[0] || null;
  }
  async function spawn(unitId, team, x, z, customScale = null, weaponId = 'none') {
    const def = UNITS.find((u) => u.id === unitId) || UNITS[0];
    const { mesh, clips } = await loadModel(def.file);
    const sc = customScale || def.scale;
    mesh.scale.setScalar(sc);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = team === 'blue' ? Math.PI : 0;
    const wpn = attachWeapon(mesh, weaponId);
    let mixer = null, actions = {};
    if (clips.length) {
      mixer = new THREE.AnimationMixer(mesh);
      const idleC = pickClip(clips, ['idle', 'stand', 'breath']);
      const runC = pickClip(clips, ['run', 'walk', 'move', 'jump', 'fly']);
      const atkC = pickClip(clips, ['attack', 'bite', 'punch', 'slash', 'hit', 'kick', 'headbutt']);
      if (idleC) actions.idle = mixer.clipAction(idleC);
      if (runC) actions.run = mixer.clipAction(runC);
      if (atkC) actions.atk = mixer.clipAction(atkC);
      if (actions.idle) actions.idle.play();
    }
    const col = team === 'blue' ? 0x38bdf8 : 0xf43f5e;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.65 * sc, 0.85 * sc, 24), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; mesh.add(ring);
    const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.14), new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }));
    const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.1), new THREE.MeshBasicMaterial({ color: team === 'blue' ? 0x22c55e : 0xef4444, side: THREE.DoubleSide }));
    hpFill.position.z = 0.01; hpBg.add(hpFill); hpBg.position.y = 2.1; mesh.add(hpBg);
    scene.add(mesh);
    const multHp = team === 'blue' ? state.hpMult : 1;
    const multDmg = team === 'blue' ? state.dmgMult : 1;
    const maxHp = Math.round((def.hp + wpn.hpBonus) * multHp * (customScale ? 2.5 : 1));
    const dmg = Math.round((def.dmg + wpn.dmgBonus) * multDmg);
    fighters.push({ id: def.id, name: def.name, role: def.role || 'fighter', team, mesh, mixer, actions, curAnim: 'idle', lunge: 0, hpBg, hpFill, hp: maxHp, maxHp, dmg, spd: def.spd, sc, cd: 0, boss: !!def.boss, range: wpn.range || (def.role === 'ranged' ? 11 : 0), wColor: wpn.color });
    onState(state, fighters);
  }
  function setAnim(f, mode) {
    if (!f.mixer || f.curAnim === mode || !f.actions[mode]) return;
    if (f.actions[f.curAnim]) f.actions[f.curAnim].fadeOut(0.15);
    f.actions[mode].reset().fadeIn(0.15).play();
    f.curAnim = mode;
  }
  function clearTeam(team = null) {
    if (team === 'blue' && !state.running && state.mode === 'campaign') state.coins = state.waveStartCoins;
    for (let i = fighters.length - 1; i >= 0; i--) {
      if (!team || fighters[i].team === team) { scene.remove(fighters[i].mesh); fighters.splice(i, 1); }
    }
    onState(state, fighters);
  }
  async function loadWave(wNum) {
    state.wave = Math.max(1, Math.min(15, wNum));
    state.running = false;
    state.waveStartCoins = state.coins;
    clearTeam('red');
    const w = WAVES[state.wave - 1];
    let idx = 0;
    for (const [uid, count, sc] of w.enemies) {
      for (let c = 0; c < count; c++) {
        const col = (idx % 6) - 2.5, row = Math.floor(idx / 6);
        const wpn = state.wave >= 8 && idx % 4 === 0 ? 'plasma' : state.wave >= 5 && idx % 5 === 0 ? 'rockets' : 'none';
        await spawn(uid, 'red', col * 2.8 + (Math.random() - 0.5), -14 - row * 2.8, sc || null, wpn);
        idx++;
      }
    }
    onState(state, fighters);
  }
  function startBattle() {
    if (!fighters.some((f) => f.team === 'blue') || !fighters.some((f) => f.team === 'red')) return false;
    state.running = true;
    sfx.play('johnnyEntrance');
    onState(state, fighters);
    return true;
  }
  function update(dt, camera) {
    projectiles.update(dt);
    for (const f of fighters) {
      if (f.mixer) f.mixer.update(dt);
      f.hpBg.lookAt(camera.position);
      if (f.lunge > 0) { f.lunge = Math.max(0, f.lunge - dt * 4); f.mesh.rotation.x = Math.sin(f.lunge * Math.PI) * 0.45; }
      else f.mesh.rotation.x = 0;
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
      const dist = f.mesh.position.distanceTo(target.mesh.position);
      const dx = target.mesh.position.x - f.mesh.position.x, dz = target.mesh.position.z - f.mesh.position.z;
      f.mesh.rotation.y = Math.atan2(dx, dz);
      const reach = Math.max(1.4 + (f.sc + target.sc) * 0.45, f.range || 0);
      if (dist > reach) {
        setAnim(f, 'run');
        f.mesh.position.x += (dx / dist) * f.spd * dt;
        f.mesh.position.z += (dz / dist) * f.spd * dt;
        f.mesh.position.y = Math.abs(Math.sin(performance.now() * 0.014 + f.sc * 5)) * 0.22;
      } else {
        f.mesh.position.y = 0;
        setAnim(f, 'atk');
        f.cd -= dt;
        if (f.cd <= 0) {
          f.cd = f.range > 0 ? 1.1 : 0.85;
          f.lunge = 1.0;
          if (f.range > 0) { projectiles.fire(f.mesh.position, target.mesh.position, f.wColor); sfx.play('rocket'); }
          else sfx.play(f.boss ? 'stomp' : 'hit');
          target.hp -= f.dmg;
          const pct = Math.max(0, target.hp / target.maxHp);
          target.hpFill.scale.x = Math.max(0.001, pct);
          target.hpFill.position.x = -(1 - pct) * 0.52;
          if (target.hp <= 0) {
            scene.remove(target.mesh);
            const ti = fighters.indexOf(target);
            if (ti > -1) fighters.splice(ti, 1);
          }
        }
      }
    }
    const blues = fighters.filter((f) => f.team === 'blue').length;
    const reds = fighters.filter((f) => f.team === 'red').length;
    if (state.running && (blues === 0 || reds === 0)) {
      state.running = false;
      for (const f of fighters) setAnim(f, 'idle');
      if (blues > 0) {
        sfx.play('victory');
        if (state.mode === 'campaign') {
          const w = WAVES[state.wave - 1];
          state.coins += w.coins;
          if (state.wave === 15) state.unlockedJohnny = true;
          else state.wave++;
        }
      } else if (state.mode === 'campaign') { state.coins = state.waveStartCoins; }
      onState(state, fighters);
    }
  }
  return { state, fighters, spawn, clearTeam, loadWave, startBattle, update };
}
