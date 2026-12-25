import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { UNITS, WAVES } from './units.js';
import { WEAPONS, attachWeapon, createProjectileSystem } from './weapons.js';
export function createBattleManager(scene, sfx, onState, obstacles = []) {
  const loader = new GLTFLoader(), cache = new Map(), fighters = [], blasts = [], ragdolls = [];
  const projectiles = createProjectileSystem(scene);
  const state = { mode: 'campaign', wave: 1, survWave: 1, coins: 200, waveStartCoins: 200, waveStartSquad: [], waveLost: false, running: false, unlockedJohnny: false, hpMult: 1.0, dmgMult: 1.0, johnnyColor: 0x0f0f0f, johnnyMount: 0, survivalUnit: 'johnny', survivalWpn: 'none', waveWon: false, champion: false, champs: 0, bestSurv: 1, bestCoins: 200, bestTime: 0, runStart: Date.now(), finisher: null };
  function getFormSlot(idx, total, isRed, scaleBoost = 1.0) {
    const s = Math.max(1.0, Math.min(1.85, scaleBoost)), cols = s > 1.45 ? 4 : 5;
    const row = Math.floor(idx / cols), rowCount = Math.min(cols, total - row * cols), col = (idx % cols) - (rowCount - 1) * 0.5;
    return { x: Math.max(-11.2, Math.min(11.2, col * 2.55 * s)), z: (isRed ? -1 : 1) * Math.min(15.4, 11.4 + row * 2.1 * s) };
  }
  function getWaveConfig(num) {
    if (num <= WAVES.length) return WAVES[num - 1];
    const extra = num - WAVES.length;
    const bosses = ['supreme_johnny', 'johnny', 'blue_demon', 'yeti_alpha', 'mush_king', 'dragon_evo', 'demon_alt', 'trex'];
    const elites = ['dragon', 'apato', 'trike', 'stego', 'alien_alt', 'alpaking_evo', 'goleling_evo', 'ninja_alt'];
    const b1 = bosses[(extra - 1) % bosses.length], b2 = bosses[(extra + 2) % bosses.length], b3 = bosses[(extra + 4) % bosses.length];
    const e1 = elites[(extra - 1) % elites.length], e2 = elites[(extra + 3) % elites.length];
    return { wave: num, title: `Endless Wave ${num}`, coins: Math.min(840, 460 + extra * 15), enemies: [[b1, extra > 4 ? 2 : 1], [b2, 1], [b3, extra > 2 ? 1 : 0], [e1, 2], [e2, 2]].filter((x) => x[1] > 0) };
  }
  function getUnitValue(unitId, weaponId = 'none') {
    const u = UNITS.find((x) => x.id === unitId), w = WEAPONS.find((x) => x.id === weaponId);
    return (u ? u.cost : 0) + (w ? w.cost : 0);
  }
  function refundFighter(targetFighter) {
    const idx = fighters.indexOf(targetFighter);
    if (idx === -1) return 0;
    const f = fighters.splice(idx, 1)[0]; scene.remove(f.mesh);
    const val = getUnitValue(f.id, f.wid), blues = fighters.filter((x) => x.team === 'blue');
    const avgSc = blues.length ? blues.reduce((a, b) => a + b.sc, 0) / blues.length : 1.0;
    blues.forEach((b, i) => { const slot = getFormSlot(i, blues.length, false, avgSc); b.spawnX = slot.x; b.spawnZ = slot.z; b.mesh.position.set(slot.x, 0, slot.z); });
    if (state.mode === 'campaign') snapshotBlues();
    onState(fighters); return val;
  }
  function refundAllBlues() {
    let total = 0;
    for (let i = fighters.length - 1; i >= 0; i--) {
      if (fighters[i].team === 'blue') { total += getUnitValue(fighters[i].id, fighters[i].wid); scene.remove(fighters[i].mesh); fighters.splice(i, 1); }
    }
    if (state.mode === 'campaign') snapshotBlues();
    onState(fighters); return total;
  }
  function loadModel(file) {
    if (!cache.has(file)) {
      const candidates = [file];
      if (file.includes('-')) {
        const [prefix, rest] = file.split('-');
        candidates.push(`${prefix}-${rest.replace(/0/g, 'O').replace(/l/g, 'I')}`, `${prefix}-${rest.replace(/O/g, '0').replace(/I/g, 'l')}`, `${prefix}.glb`);
      }
      candidates.push('Green Blob.glb');
      const uniqueFiles = [...new Set(candidates)];
      cache.set(file, new Promise((res) => {
        const tryNext = (idx) => {
          if (idx >= uniqueFiles.length) {
            const fb = new THREE.Mesh(new THREE.BoxGeometry(1, 1.5, 1), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
            fb.position.y = 0.75; const w = new THREE.Group(); w.add(fb);
            return res({ scene: w, clips: [], rawH: 1.5, topY: 1.5 });
          }
          loader.load(`./${uniqueFiles[idx]}`, (g) => {
            g.scene.traverse((c) => { if (c.isMesh || c.isSkinnedMesh) { c.visible = true; c.frustumCulled = false; } });
            const box = new THREE.Box3().setFromObject(g.scene), sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
            if (file === 'Johnny.glb') {
              const wrap = new THREE.Group();
              g.scene.position.set(-ctr.x, -box.min.y, -ctr.z);
              wrap.add(g.scene);
              const nBox = new THREE.Box3().setFromObject(wrap), nSz = nBox.getSize(new THREE.Vector3());
              return res({ scene: wrap, clips: g.animations || [], rawH: Math.max(0.01, nSz.y || 2), topY: Math.max(0.01, nBox.max.y || 2) });
            }
            res({ scene: g.scene, clips: g.animations || [], rawH: Math.max(0.01, sz.y || 2), topY: Math.max(0.01, box.max.y || 2) });
          }, undefined, () => tryNext(idx + 1));
        };
        tryNext(0);
      }));
    }
    return cache.get(file).then(({ scene: orig, clips, rawH, topY }) => ({ mesh: SkeletonUtils.clone(orig), clips, rawH, topY }));
  }
  const getJohnnyTitle = (id = 'hero_johnny') => id === 'supreme_johnny' ? 'SUPREME COLOSSAL JOHNNY' : id === 'johnny' ? 'GODZILLA JOHNNY' : id === 'titan_johnny' ? 'TITAN JOHNNY' : 'HERO JOHNNY';
  const getJohnnyScale = (id, sz = null) => sz ? Math.max(1.0, Math.min(3.4, sz * 0.73)) : id === 'supreme_johnny' ? 3.35 : id === 'johnny' ? 2.55 : id === 'titan_johnny' ? 1.85 : 1.25;
  function addJohnnyGear(mesh, col, mIdx, rawH = 2.0) {
    let spineBone = null;
    mesh.traverse((c) => {
      if (c.userData && c.userData.jGear && c.parent) c.parent.remove(c);
      if (!spineBone && c.isBone && /spine2|spine1|chest|upperchest|spine|torso/i.test(c.name)) spineBone = c;
    });
    const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.4 }), dark = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.25 });
    const grp = new THREE.Group(); grp.userData.jGear = true;
    const add = (g, m, p, rx = 0, rz = 0) => { const s = new THREE.Mesh(g, m); s.position.set(...p); s.rotation.set(rx, 0, rz); grp.add(s); };
    if (mIdx === 1) [-1, 1].forEach((s) => { add(new THREE.BoxGeometry(0.65, 0.08, 0.26), dark, [s * 0.48, 0.15, -0.32], 0, -s * 0.25); add(new THREE.BoxGeometry(0.55, 0.05, 0.20), mat, [s * 0.54, 0.11, -0.32], 0, -s * 0.25); });
    else if (mIdx === 2) [-0.26, 0.26].forEach((x) => { add(new THREE.CylinderGeometry(0.06, 0.07, 0.46, 8), dark, [x, 0.25, -0.24], Math.PI / 2); add(new THREE.SphereGeometry(0.055, 8, 8), mat, [x, 0.25, -0.02]); });
    else if (mIdx === 3) { add(new THREE.BoxGeometry(0.26, 0.26, 0.14), dark, [0, 0.12, -0.28]); [-0.24, 0.24].forEach((x) => { add(new THREE.CylinderGeometry(0.035, 0.045, 0.60, 8), dark, [x, 0.32, -0.30]); add(new THREE.TorusGeometry(0.11, 0.025, 6, 16), mat, [x, 0.52, -0.28], Math.PI / 2); }); }
    else [[0, 0.34, -0.26, 0.42, 0.065], [0, 0.14, -0.32, 0.54, 0.080], [0, -0.06, -0.32, 0.56, 0.080], [0, -0.25, -0.28, 0.40, 0.060], [-0.18, 0.08, -0.26, 0.30, 0.045], [0.18, 0.08, -0.26, 0.30, 0.045]].forEach(([x, y, z, l, r]) => add(new THREE.CylinderGeometry(0, r, l, 4), mat, [x, y, z], -1.15));
    const unitScale = rawH / 2.0;
    if (spineBone) {
      const bw = new THREE.Vector3(); spineBone.getWorldScale(bw);
      const ls = (unitScale / Math.max(0.001, bw.y)) * (mesh.scale.y || 1);
      grp.scale.setScalar(ls);
      spineBone.add(grp);
    } else { grp.scale.setScalar(unitScale); grp.position.y = 1.35 * unitScale; mesh.add(grp); }
  }
  function applyJohnnySkin(colHex) {
    state.johnnyColor = colHex;
    const hasCustomSkin = colHex && colHex !== 0x0f0f0f && state.mode !== 'pvp';
    for (const f of fighters) {
      if (f.isJohnny && f.team === 'blue') {
        f.jCol = colHex;
        addJohnnyGear(f.mesh, colHex, state.johnnyMount, f.rawH || 2.0);
        if (hasCustomSkin && !f.hasSkinBoost) { f.hasSkinBoost = true; f.maxHp = Math.round(f.maxHp * 1.08); f.hp = Math.round(f.hp * 1.08); f.dmg = Math.round(f.dmg * 1.08); syncHpBar(f); }
      }
    }
  }
  function launchFireworks() {
    const cols = [0x38bdf8, 0xfacc15, 0xf43f5e, 0x22c55e, 0xa855f7];
    for (let w = 0; w < 6; w++) {
      setTimeout(() => {
        sfx.play(w % 2 === 0 ? 'atomic' : 'rocket');
        const cx = (Math.random() - 0.5) * 14, cy = 6 + Math.random() * 5, cz = -4 - (Math.random() - 0.5) * 12, col = cols[w % cols.length];
        for (let i = 0; i < 30; i++) {
          const p = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: col }));
          p.position.set(cx, cy, cz);
          scene.add(p); blasts.push({ m: p, v: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.25, Math.random() - 0.5).normalize().multiplyScalar(10 + Math.random() * 6), life: 1.5 });
        }
      }, w * 450);
    }
  }
  function knockOut(dead, fromPos) {
    const dir = new THREE.Vector3().subVectors(dead.mesh.position, fromPos).setY(0);
    if (dir.lengthSq() < 0.01) dir.set(Math.random() - 0.5, 0, Math.random() - 0.5);
    dir.normalize(); scene.add(dead.mesh);
    ragdolls.push({ mesh: dead.mesh, vx: dir.x * (6 + Math.random() * 4), vy: 6 + Math.random() * 4, vz: dir.z * (6 + Math.random() * 4), rx: (Math.random() - 0.5) * 10, rz: (Math.random() - 0.5) * 10, life: 0.85 });
  }
  function syncHpBar(f) {
    const pct = Math.max(0, Math.min(1, f.hp / f.maxHp)), barScale = Math.min(1.05, 0.72 / Math.max(0.55, f.sc));
    f.hpFill.scale.x = Math.max(0.001, pct); f.hpFill.position.x = -(1 - pct) * 0.52;
    f.hpFill.material.color.setHex(pct > 0.6 ? 0x22c55e : pct > 0.3 ? 0xfacc15 : 0xef4444);
    f.hpBg.scale.set(barScale, barScale, 1);
  }
  function getEffectiveArmor(f) { return Math.max(0.36, (f.armorMult || 1.0) - (Math.max(0, f.sc - 1.0) * 0.04) + Math.max(0, (f.sc / Math.max(0.4, f.baseSc)) - 1) * 0.16); }
  function getEffectiveDmg(f, target, mult = 1.0) { return Math.round(f.dmg * (1 + (Math.max(1.0, f.sc / Math.max(0.4, f.baseSc)) - 1) * 0.32) * (f.role === 'fast' && target && target.sc >= 2.2 ? 1.28 : 1.0) * (f.role === 'ranged' ? 1.18 : 1.0) * mult); }
  function applyDamage(target, rawDmg, attacker = null) {
    if (!target || target.hp <= 0) return;
    if (attacker) target.lastAttacker = attacker;
    const dealt = Math.max(1, Math.round(rawDmg * getEffectiveArmor(target)));
    if (target.hp - dealt <= 0 && !state.finisher && fighters.filter((x) => x.team === target.team && x.hp > 0).length === 1) {
      const k = attacker || target.lastAttacker || fighters.find((x) => x.team !== target.team && x.hp > 0);
      const dx = k ? (target.mesh.position.x - k.mesh.position.x) : 1, dz = k ? (target.mesh.position.z - k.mesh.position.z) : 0, len = Math.max(0.01, Math.hypot(dx, dz));
      state.finisher = { targetMesh: target.mesh, x: target.mesh.position.x, y: 0.9 * target.sc, z: target.mesh.position.z, px: dx / len, pz: dz / len, sc: target.sc, timer: 2.1 };
      sfx.play('stomp');
    }
    target.hp = Math.max(0, target.hp - dealt); syncHpBar(target);
  }
  const clampArena = (pos) => { pos.x = Math.max(-16.5, Math.min(16.5, pos.x)); pos.z = Math.max(-16.5, Math.min(18.5, pos.z)); };
  function triggerJohnnySpecial(f, target, comebackMult = 1.0) {
    const move = f.specCount % 4, col = f.jCol; f.specCount++; f.specAnim = move + 1; f.specTimer = 0.68;
    f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.012)); syncHpBar(f);
    const baseDir = new THREE.Vector3().subVectors(target.mesh.position, f.mesh.position).setY(0).normalize();
    const baseYaw = Math.atan2(baseDir.x, baseDir.z), sweepSign = f.specCount % 2 === 0 ? 1 : -1, spDmg = getEffectiveDmg(f, target, comebackMult);
    if (move === 0) {
      sfx.play('atomic');
      for (let i = 0; i < 34; i++) {
        const frac = i / 33, p = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshBasicMaterial({ color: col }));
        p.position.copy(f.mesh.position).add(new THREE.Vector3(0, 1.5 * f.sc, 0));
        scene.add(p); blasts.push({ m: p, v: baseDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (frac - 0.5) * 1.25 * sweepSign).multiplyScalar(17), life: 0.58, delay: frac * 0.22 });
      }
      for (const o of fighters) if (o.team !== f.team && o.hp > 0 && o !== target) {
        const toO = new THREE.Vector3().subVectors(o.mesh.position, f.mesh.position).setY(0);
        if (toO.length() < 14.0 && toO.normalize().angleTo(baseDir) < 0.72) { applyDamage(o, spDmg * 0.95, f); o.mesh.position.addScaledVector(toO, 2.2); clampArena(o.mesh.position); }
      }
    } else if (move === 1) {
      sfx.play('rocket');
      for (let i = 0; i < 10; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.68, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff4500 }));
        p.position.set(target.mesh.position.x + (Math.random() - 0.5) * 10, 15 + Math.random() * 5, target.mesh.position.z + (Math.random() - 0.5) * 9);
        scene.add(p); blasts.push({ m: p, v: new THREE.Vector3(0, -22, 0), life: 0.75 });
      }
      for (const o of fighters) if (o.team !== f.team && o.hp > 0 && o !== target && o.mesh.position.distanceTo(target.mesh.position) < 7.0) applyDamage(o, spDmg * 0.9, f);
    } else if (move === 2) {
      sfx.play('laser');
      const beamDist = Math.max(14.0, f.mesh.position.distanceTo(target.mesh.position) + 3.0);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, beamDist, 10), new THREE.MeshBasicMaterial({ color: col }));
      beam.position.copy(f.mesh.position).addScaledVector(baseDir, beamDist * 0.5); beam.position.y = 1.4 * f.sc;
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), baseDir); scene.add(beam);
      blasts.push({ m: beam, sweepOrigin: f.mesh.position.clone(), sweepDist: beamDist, sweepYaw: baseYaw, sweepSign, life: 0.68, maxLife: 0.68 });
      for (const o of fighters) if (o.team !== f.team && o.hp > 0 && o !== target) {
        const toO = new THREE.Vector3().subVectors(o.mesh.position, f.mesh.position).setY(0);
        if (toO.length() < beamDist && toO.normalize().angleTo(baseDir) < 0.72) applyDamage(o, spDmg * 0.95, f);
      }
    } else {
      sfx.play('stomp');
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 2.5, 32), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(target.mesh.position.x, 0.18, target.mesh.position.z);
      scene.add(ring); blasts.push({ m: ring, ring: true, life: 0.8 });
      for (const o of fighters) if (o.team !== f.team && o.hp > 0 && o !== target && o.mesh.position.distanceTo(target.mesh.position) < 9.5) {
        o.mesh.position.add(new THREE.Vector3().subVectors(o.mesh.position, f.mesh.position).setY(0).normalize().multiplyScalar(3.4));
        clampArena(o.mesh.position); if (o !== target) applyDamage(o, spDmg * 0.8, f);
      }
    }
  }
  function pickClip(clips, keys, fallbackAtk = false) {
    const valid = clips.filter((c) => c.duration > 0.25 && !/t-?pose|bind|rest/i.test(c.name));
    const pool = valid.length ? valid : clips;
    for (const k of keys) { const found = pool.find((c) => c.name.toLowerCase().includes(k)); if (found) return found; }
    if (fallbackAtk) { const alt = pool.find((c) => !/idle|stand|breath|walk|run|death|die/i.test(c.name)); if (alt) return alt; }
    return pool[0] || null;
  }
  function playAnim(f, key) {
    if (!f.mixer || f.curAnim === key) return;
    const next = f.actions[key] || f.actions.idle || f.actions.run || f.actions.atk;
    if (!next) return;
    const prev = f.actions[f.curAnim];
    if (prev && prev !== next) prev.fadeOut(0.16);
    next.reset().fadeIn(0.16).play();
    f.curAnim = key;
  }
  async function spawn(unitId, team, x, z, customSize = null, weaponId = 'none', enemyMult = 1.0) {
    const def = UNITS.find((u) => u.id === unitId) || UNITS[0], isJohnny = def.id.includes('johnny'), isBoss = !isJohnny && def.id.includes('dragon');
    const targetH = (customSize || def.size || 1.4) * (isBoss ? 1.05 : 1.0);
    const { mesh, clips, rawH, topY } = await loadModel(isJohnny ? 'Johnny.glb' : def.file);
    const sc = isJohnny ? getJohnnyScale(def.id, customSize) : Math.min(3.0, Math.max(isBoss ? 1.75 : 0.45, (targetH / rawH) * (isBoss ? 1.9 : 1.15)));
    const meshScale = isJohnny ? (sc * (1.85 / Math.max(0.01, rawH))) : sc;
    mesh.scale.setScalar(meshScale); mesh.position.set(x, 0, z); mesh.rotation.y = team === 'blue' ? Math.PI : 0;
    const jCol = team === 'blue' ? state.johnnyColor : 0xff1e4f, barY = topY + 0.35;
    if (isJohnny) { addJohnnyGear(mesh, jCol, team === 'blue' ? state.johnnyMount : 0, rawH); sfx.play('johnnyEntrance'); }
    const wpn = attachWeapon(mesh, weaponId);
    let mixer = null, actions = {};
    if (clips.length) {
      mixer = new THREE.AnimationMixer(mesh);
      const valid = clips.filter((c) => c.duration > 0.25 && !/t-?pose|bind|rest/i.test(c.name));
      const pool = valid.length ? valid : clips;
      const ic = pickClip(pool, ['idle', 'stand', 'breath']);
      const rc = pickClip(pool, ['run', 'walk', 'move', 'jump', 'fly']) || pool[1] || ic;
      const ac = pickClip(pool, ['attack', 'bite', 'punch', 'slash', 'shoot', 'headbutt', 'hit', 'kick', 'swing'], true) || pool[pool.length - 1] || ic;
      if (ic) actions.idle = mixer.clipAction(ic);
      if (rc) actions.run = mixer.clipAction(rc);
      if (ac) actions.atk = mixer.clipAction(ac);
      if (actions.idle) actions.idle.play();
    }
    const barScale = Math.min(1.05, 0.72 / Math.max(0.55, meshScale));
    const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.16), new THREE.MeshBasicMaterial({ color: team === 'blue' ? 0x38bdf8 : 0xf43f5e, side: THREE.DoubleSide }));
    hpBg.position.set(0, barY, 0); hpBg.scale.set(barScale, barScale, 1);
    const hpBack = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.11), new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }));
    hpBack.position.z = 0.005; hpBg.add(hpBack);
    const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.08), new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide }));
    hpFill.position.z = 0.01; hpBg.add(hpFill);
    mesh.add(hpBg); scene.add(mesh);
    const isPvp = state.mode === 'pvp', endlessExtra = Math.max(0, state.wave - 15);
    const campScale = (!isPvp && team === 'red' && state.mode === 'campaign') ? (1 + Math.min(14, state.wave - 1) * 0.08 + (state.wave > 15 ? 0.25 : 0) + Math.min(2.6, endlessExtra * 0.14)) : 1.0;
    const sizeHpMult = customSize ? (1 + (customSize * 0.65)) : 1.0, sizeDmgMult = customSize ? (1 + (customSize * 0.15)) : 1.0;
    const hasSkinBoost = !isPvp && isJohnny && team === 'blue' && state.johnnyColor !== 0x0f0f0f, skinMult = hasSkinBoost ? 1.08 : 1.0;
    const teamHpMult = isPvp ? 1.0 : (team === 'blue' ? state.hpMult * skinMult : enemyMult * campScale);
    const teamDmgMult = isPvp ? 1.0 : (team === 'blue' ? state.dmgMult * skinMult : enemyMult * (1 + (campScale - 1) * 0.85));
    const maxHp = Math.round(((def.hp + wpn.hpBonus) * teamHpMult) * sizeHpMult), dmg = Math.round(((def.dmg + wpn.dmgBonus) * teamDmgMult) * sizeDmgMult);
    const baseSc = isJohnny ? getJohnnyScale(def.id, null) : sc;
    const startLvl = def.id === 'titan_johnny' ? 5 : def.id === 'johnny' ? 11 : def.id === 'supreme_johnny' ? 15 : 1;
    const baseRange = Math.max(wpn.range || 0, def.role === 'ranged' ? 12.0 : 0);
    const armorMult = def.role === 'tank' ? 0.72 : def.id === 'supreme_johnny' ? 0.78 : def.id === 'johnny' ? 0.82 : def.id === 'titan_johnny' ? 0.88 : def.id === 'hero_johnny' ? 0.90 : isBoss ? 0.80 : 1.0;
    const laneBias = Math.max(-1, Math.min(1, x / 10.0)) || (Math.random() > 0.5 ? 0.45 : -0.45);
    const spdVar = 0.93 + Math.random() * 0.14;
    fighters.push({ id: def.id, wid: weaponId, name: isJohnny ? getJohnnyTitle(def.id) : def.name, role: def.role || 'fighter', mesh, hpBg, hpFill, team, isJohnny, jCol, rawH, meshScale, hasSkinBoost, sc, baseSc, armorMult, vetLvl: startLvl, atkCount: 0, specCount: 0, specAnim: 0, specTimer: 0, dodgeTimer: 0, dodgeCd: 0, dodgeDir: 1, ducking: false, laneBias, strafeDir: (laneBias >= 0 ? 1 : -1), strafePhase: Math.random() * 6.28, spawnX: x, spawnZ: z, moving: false, mixer, actions, curAnim: 'idle', lunge: 0, lastAttacker: null, hp: maxHp, maxHp, dmg, spd: def.spd * spdVar, sr: 0, cd: 0, range: baseRange > 0 ? Math.min(12.0, baseRange) : 0, wColor: wpn.color });
    onState(fighters);
  }
  function snapshotBlues() {
    state.waveStartCoins = state.coins;
    state.waveStartSquad = fighters.filter((f) => f.team === 'blue').map((f) => ({ id: f.id, wid: f.wid || 'none', x: f.spawnX ?? f.mesh.position.x, z: f.spawnZ ?? f.mesh.position.z }));
  }
  function regroupBlues() {
    const blues = fighters.filter((f) => f.team === 'blue'), avgSc = blues.length ? blues.reduce((a, b) => a + b.sc, 0) / blues.length : 1.0;
    blues.forEach((f, idx) => {
      const slot = getFormSlot(idx, blues.length, false, avgSc);
      f.spawnX = slot.x; f.spawnZ = slot.z; f.mesh.position.set(slot.x, 0, slot.z); f.mesh.rotation.set(0, Math.PI, 0);
      const ratio = Math.min(1.12, 1 + Math.max(0, (f.vetLvl - 1)) * 0.01);
      f.sc = f.baseSc * ratio;
      f.mesh.scale.setScalar((f.meshScale || f.sc) * ratio); f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.2)); syncHpBar(f);
    });
  }
  function clearTeam(team = null) {
    for (let i = fighters.length - 1; i >= 0; i--) if (!team || fighters[i].team === team) { scene.remove(fighters[i].mesh); fighters.splice(i, 1); }
    for (let i = ragdolls.length - 1; i >= 0; i--) { scene.remove(ragdolls[i].mesh); ragdolls.splice(i, 1); }
    onState(fighters);
  }
  async function loadWave(num, keepBlues = false, restoreLost = false) {
    state.wave = Math.max(1, num); state.running = false; state.waveWon = false; state.champion = false; state.finisher = null;
    if (state.wave === 1 && !keepBlues && !restoreLost) { state.runStart = Date.now(); if (fighters.some((f) => f.team === 'blue')) { state.coins = 200; state.hpMult = 1.0; state.dmgMult = 1.0; state.waveStartSquad = []; } }
    if (restoreLost && state.waveStartSquad.length) {
      clearTeam(); state.coins = Math.max(state.coins, state.waveStartCoins) + (state.wave === 14 ? 80 : 0);
      const jobs = [];
      for (let i = 0; i < state.waveStartSquad.length; i++) { const b = state.waveStartSquad[i], slot = getFormSlot(i, state.waveStartSquad.length, false, 1.15); jobs.push(spawn(b.id, 'blue', slot.x, slot.z, null, b.wid)); }
      await Promise.all(jobs); regroupBlues();
    } else if (!keepBlues) clearTeam(); else { regroupBlues(); clearTeam('red'); }
    state.waveLost = false;
    const w = getWaveConfig(state.wave), flat = [];
    for (const [uid, count, sz] of w.enemies) for (let i = 0; i < count; i++) flat.push({ uid, sz });
    const avgEnemySc = flat.length ? flat.reduce((a, b) => a + (b.sz || 1.4), 0) / flat.length : 1.4;
    await Promise.all(flat.map((item, idx) => {
      const slot = getFormSlot(idx, flat.length, true, avgEnemySc);
      const wpn = state.wave >= 10 && idx % 2 === 0 ? 'plasma' : state.wave >= 6 && idx % 3 === 0 ? 'plasma' : state.wave >= 4 && idx % 4 === 0 ? 'rockets' : 'none';
      return spawn(item.uid, 'red', slot.x, slot.z, item.sz || null, wpn);
    }));
    onState(fighters);
  }
  async function startSurvival(reset = true) {
    state.mode = 'survival'; state.running = false; state.waveWon = false; state.champion = false; state.finisher = null;
    if (reset) { state.survWave = 1; clearTeam(); await spawn(state.survivalUnit || 'johnny', 'blue', 0, 6, null, state.survivalWpn); }
    else {
      clearTeam('red');
      for (const f of fighters) if (f.team === 'blue') {
        f.mesh.position.set(0, 0, 6); f.maxHp = Math.round(f.maxHp * 1.12); f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.25));
        f.dmg = Math.round(f.dmg * 1.1);
        const ratio = Math.min(1.25, 1 + (f.vetLvl - 1) * 0.02);
        f.sc = f.baseSc * ratio; f.mesh.scale.setScalar((f.meshScale || f.sc) * ratio); syncHpBar(f);
      }
    }
    const jobs = [], eMult = 1 + (state.survWave - 1) * 0.18;
    if (state.survWave % 5 === 0) jobs.push(spawn(state.survWave >= 15 ? 'supreme_johnny' : state.survWave >= 10 ? 'blue_demon' : 'mush_king', 'red', 0, -13, 2.2, 'plasma', eMult));
    const count = Math.min(20, 4 + state.survWave * 2), pool = UNITS.filter((u) => !u.boss && !u.file.includes('dragon') && u.minWave <= Math.min(14, state.survWave + 2));
    for (let i = 0; i < count; i++) { const u = pool[i % pool.length], ang = (i / count) * Math.PI * 2;
      jobs.push(spawn(u.id, 'red', Math.cos(ang) * 13, Math.sin(ang) * 13, null, i % 5 === 0 ? 'rockets' : 'none', eMult)); }
    await Promise.all(jobs); state.running = true; onState(fighters);
  }
  function startBattle() {
    if (!fighters.some((f) => f.team === 'blue') || !fighters.some((f) => f.team === 'red')) return false;
    if (state.mode === 'campaign') snapshotBlues();
    state.running = true; state.waveWon = false; state.waveLost = false; state.champion = false; state.finisher = null;
    sfx.play('johnnyEntrance'); onState(fighters); return true;
  }
  function tryDodge(target, isRanged = false) {
    if (target.dodgeTimer > 0) return true;
    if (target.dodgeCd > 0 || target.role === 'tank') return false;
    const base = target.role === 'fast' ? 0.34 : target.isJohnny ? (isRanged ? 0.28 : 0.20) : target.role === 'ranged' ? 0.24 : 0.16;
    if (Math.random() < base * (state.mode !== 'pvp' && target.team === 'blue' ? 1.03 : 0.9)) {
      target.dodgeTimer = 0.28; target.dodgeCd = 2.4; target.dodgeDir = Math.random() < 0.5 ? 1 : -1;
      target.ducking = Boolean(target.isJohnny && isRanged); target.lunge = 0; return true;
    }
    return false;
  }
  function update(rawDt, camera) {
    let dt = rawDt;
    if (state.finisher) { state.finisher.timer -= rawDt; dt = rawDt * 0.22; if (state.finisher.timer <= 0) state.finisher = null; }
    projectiles.update(dt);
    for (let i = blasts.length - 1; i >= 0; i--) {
      const b = blasts[i];
      if (b.delay && b.delay > 0) { b.delay -= dt; continue; }
      b.life -= dt;
      if (b.ring) { b.m.scale.addScalar(dt * 18); b.m.material.opacity = b.life * 1.4; }
      else if (b.sweepOrigin) {
        const yaw = b.sweepYaw + (1 - Math.max(0, b.life / b.maxLife) - 0.5) * 1.35 * b.sweepSign, dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        b.m.position.copy(b.sweepOrigin).addScaledVector(dir, b.sweepDist * 0.5); b.m.position.y = 1.4;
        b.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      } else b.m.position.addScaledVector(b.v, dt);
      if (b.life <= 0) { scene.remove(b.m); blasts.splice(i, 1); }
    }
    for (let i = ragdolls.length - 1; i >= 0; i--) {
      const r = ragdolls[i]; r.life -= dt; r.vy -= 22 * dt;
      r.mesh.position.x += r.vx * dt; r.mesh.position.y = Math.max(0.2, r.mesh.position.y + r.vy * dt); r.mesh.position.z += r.vz * dt;
      r.mesh.rotation.x += r.rx * dt; r.mesh.rotation.z += r.rz * dt; if (r.life <= 0) { scene.remove(r.mesh); ragdolls.splice(i, 1); }
    }
    for (const f of fighters) {
      if (f.mixer) f.mixer.update(dt);
      if (f.hpBg) f.hpBg.lookAt(camera.position);
      if (f.dodgeCd > 0) f.dodgeCd = Math.max(0, f.dodgeCd - dt);
      if (f.dodgeTimer > 0) { f.dodgeTimer = Math.max(0, f.dodgeTimer - dt); if (f.dodgeTimer === 0) f.ducking = false; }
      const isRigged = Boolean(f.mixer), ms = f.meshScale || f.sc;
      if (f.ducking) { f.mesh.scale.set(ms * 1.08, ms * 0.62, ms * 1.08); f.mesh.rotation.x = 0.48; f.mesh.position.y = 0; }
      else {
        f.mesh.scale.setScalar(ms);
        if (f.specTimer > 0) {
          f.specTimer -= dt;
          if (f.specAnim === 4) { f.mesh.position.y = Math.sin((1 - f.specTimer / 0.68) * Math.PI) * 2.4; if (!isRigged) f.mesh.rotation.x = -0.25; }
          else if (!isRigged) { f.mesh.rotation.x = -0.35; f.mesh.rotation.y += dt * 2.4 * (f.specCount % 2 === 0 ? 1 : -1); }
          if (!isRigged) f.mesh.rotation.z = Math.sin(performance.now() * 0.03) * 0.12;
        } else if (f.lunge > 0) {
          f.lunge = Math.max(0, f.lunge - dt * 2.4);
          if (!isRigged) { const sw = Math.sin(f.lunge * Math.PI); f.mesh.rotation.x = sw * 0.42; f.mesh.rotation.y += sw * 0.5; f.mesh.rotation.z = -sw * 0.2; }
        } else if (f.moving) {
          if (!isRigged) { f.mesh.rotation.x = 0.12; f.mesh.rotation.z = Math.sin(performance.now() * 0.009) * 0.03; }
          else { f.mesh.rotation.x = 0; f.mesh.rotation.z = 0; f.mesh.position.y = 0; }
        } else {
          f.mesh.rotation.x = 0; f.mesh.rotation.z = isRigged ? 0 : Math.sin(performance.now() * 0.003) * 0.04; f.mesh.position.y = 0;
        }
      }
      if (!isRigged && f.specTimer <= 0 && !f.moving && f.lunge <= 0) f.mesh.rotation.x = 0;
    }
    if (!state.running) return;
    const now = performance.now() * 0.0018, isPvp = state.mode === 'pvp';
    const blueAlive = fighters.filter((x) => x.team === 'blue' && x.hp > 0).length, redAlive = fighters.filter((x) => x.team === 'red' && x.hp > 0).length;
    for (const f of [...fighters]) {
      if (f.hp <= 0) continue;
      let target = null, best = Infinity;
      const hurtGiant = !f.isJohnny ? fighters.find((a) => a.team === f.team && a.hp > 0 && a.isJohnny && a.hp < a.maxHp * 0.85) : null;
      for (const o of fighters) if (o.team !== f.team && o.hp > 0) {
        let score = f.mesh.position.distanceTo(o.mesh.position) - Math.abs(o.mesh.position.x - f.mesh.position.x) * 0.45, crowd = 0;
        for (const ally of fighters) if (ally !== f && ally.team === f.team && ally.hp > 0 && ally.mesh.position.distanceTo(o.mesh.position) < 3.6) crowd++;
        if (o.role === 'tank') score *= 0.76;
        if (crowd >= 2) score += crowd * 1.4;
        if (hurtGiant && o.mesh.position.distanceTo(hurtGiant.mesh.position) < 5.5) score *= 0.65;
        if (f.role === 'fast' && (o.role === 'ranged' || o.sc >= 2.2)) score *= 0.62;
        if (o.hp / o.maxHp < 0.4 && score < 12) score *= 0.72;
        if (score < best) { best = score; target = o; }
      }
      if (!target) continue;
      const dist = f.mesh.position.distanceTo(target.mesh.position), dx = target.mesh.position.x - f.mesh.position.x, dz = target.mesh.position.z - f.mesh.position.z;
      const dirX = dx / Math.max(0.01, dist), dirZ = dz / Math.max(0.01, dist), perpX = -dirZ, perpZ = dirX;
      if (f.specTimer <= 0 || f.mixer) f.mesh.rotation.y = Math.atan2(dx, dz);
      const reach = Math.max(1.65 + (f.sc + target.sc) * 0.54, f.range || 0);
      f.cd = Math.max(0, f.cd - dt);
      let vx = 0, vz = 0;
      if (f.dodgeTimer > 0 && !f.ducking) { vx = perpX * f.spd * 2.8 * f.dodgeDir; vz = perpZ * f.spd * 2.8 * f.dodgeDir; }
      else if (dist > reach) {
        f.moving = true;
        playAnim(f, 'run');
        const laneSwing = (f.role === 'fast' ? 0.65 : 0.42) * f.laneBias * Math.sin(now * 1.3 + f.strafePhase) + 0.25 * f.strafeDir;
        vx = (dirX + perpX * laneSwing) * f.spd; vz = (dirZ + perpZ * laneSwing) * f.spd;
      } else {
        f.moving = false; if (f.specTimer <= 0) f.mesh.position.y = 0;
        playAnim(f, 'atk');
        const circle = (0.35 + f.laneBias) * Math.sin(now * 1.2 + f.strafePhase) + 0.35 * f.strafeDir, stepBack = (f.range > 0 && dist < 5.5) ? -0.45 : 0;
        vx = (perpX * circle + dirX * stepBack) * f.spd; vz = (perpZ * circle + dirZ * stepBack) * f.spd;
        if (f.cd <= 0) {
          const blueHeroic = (!isPvp && f.team === 'blue' && blueAlive <= 2 && redAlive > blueAlive);
          const comebackDmg = blueHeroic ? 1.15 : 1.0, comebackCd = blueHeroic ? 0.9 : 1.0;
          f.cd = (f.isJohnny ? 1.18 : f.range > 0 ? 1.4 : 1.2) * comebackCd; f.lunge = 1.0; f.atkCount++;
          let hitDmg = getEffectiveDmg(f, target, comebackDmg);
          const isSpecial = f.isJohnny && f.atkCount % 2 === 1, isRanged = !isSpecial && f.range > 0;
          if (isSpecial) { triggerJohnnySpecial(f, target, comebackDmg); hitDmg = Math.round(hitDmg * 1.28); }
          else if (isRanged) { projectiles.fire(f.mesh.position, target.mesh.position, f.wColor); sfx.play('rocket'); }
          else sfx.play(f.boss ? 'stomp' : 'hit');
          if (isSpecial || !tryDodge(target, isRanged)) {
            applyDamage(target, hitDmg, f);
            if (isSpecial && f.isJohnny && f.sc >= 1.8) for (const o of fighters) if (o !== target && o.team !== f.team && o.hp > 0 && o.mesh.position.distanceTo(target.mesh.position) < 4.5) applyDamage(o, hitDmg * 0.5, f);
          }
        }
      }
      for (const o of fighters) if (o !== f && o.hp > 0) {
        const ox = f.mesh.position.x - o.mesh.position.x, oz = f.mesh.position.z - o.mesh.position.z, od = Math.hypot(ox, oz), minSep = (f.sc + o.sc) * 1.05;
        if (od > 0.001 && od < minSep) { const push = ((minSep - od) / minSep) * f.spd * 1.65; vx += (ox / od) * push; vz += (oz / od) * push; }
      }
      for (const ob of obstacles) {
        const ox = f.mesh.position.x - ob.x, oz = f.mesh.position.z - ob.z, od = Math.hypot(ox, oz), safeR = ob.r + f.sc * 0.65;
        if (od > 0.001 && od < safeR + 1.4) {
          const nx = ox / od, nz = oz / od, tangent = (nx * dirZ - nz * dirX) >= 0 ? 1 : -1, steer = Math.max(0, (safeR + 1.4 - od) / 1.4) * f.spd * 1.8;
          vx += (nx - nz * tangent * 1.4) * steer; vz += (nz + nx * tangent * 1.4) * steer;
        }
      }
      f.mesh.position.x = Math.max(-16.5, Math.min(16.5, f.mesh.position.x + vx * dt));
      f.mesh.position.z = Math.max(-16.5, Math.min(18.5, f.mesh.position.z + vz * dt));
      if (!f.mixer) {
        if (f.dodgeTimer > 0 && !f.isJohnny) f.mesh.position.y = Math.sin((f.dodgeTimer / 0.28) * Math.PI) * 0.55;
        else if (dist > reach) f.mesh.position.y = Math.abs(Math.sin(performance.now() * 0.015 + f.sc * 5)) * 0.2;
      }
    }
    for (let i = fighters.length - 1; i >= 0; i--) if (fighters[i].hp <= 0) {
      const dead = fighters.splice(i, 1)[0], killer = dead.lastAttacker || fighters.find((x) => x.team !== dead.team);
      knockOut(dead, killer ? killer.mesh.position : new THREE.Vector3());
    }
    const blues = fighters.filter((f) => f.team === 'blue').length, reds = fighters.filter((f) => f.team === 'red').length;
    if (state.running && (blues === 0 || reds === 0)) {
      state.running = false;
      if (blues > 0) {
        sfx.play('victory');
        if (state.mode === 'survival') { state.survWave++; state.bestSurv = Math.max(state.bestSurv, state.survWave); setTimeout(() => startSurvival(false), 1600); }
        else if (state.mode === 'campaign') {
          state.waveWon = true; state.coins += getWaveConfig(state.wave).coins; state.bestCoins = Math.max(state.bestCoins, state.coins);
          if (state.wave === 15) {
            state.unlockedJohnny = true; state.champs++;
            const elapsed = Math.round((Date.now() - (state.runStart || Date.now())) / 1000);
            if (elapsed > 5 && (!state.bestTime || elapsed < state.bestTime)) state.bestTime = elapsed;
            launchFireworks();
          }
        }
      } else if (state.mode === 'campaign') state.waveLost = true;
      onState(fighters);
    }
  }
  return { state, fighters, getWaveConfig, getFormSlot, refundFighter, refundAllBlues, applyJohnnySkin, spawn, clearTeam, loadWave, startSurvival, startBattle, update };
}
