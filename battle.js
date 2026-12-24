import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { UNITS, WAVES } from './units.js';
import { WEAPONS, attachWeapon, createProjectileSystem } from './weapons.js';
export function createBattleManager(scene, sfx, onState, obstacles = []) {
  const loader = new GLTFLoader(), cache = new Map(), fighters = [], blasts = [], ragdolls = [];
  const projectiles = createProjectileSystem(scene);
  const state = { mode: 'campaign', wave: 1, survWave: 1, coins: 200, waveStartCoins: 200, waveStartSquad: [], waveLost: false, running: false, unlockedJohnny: false, hpMult: 1.0, dmgMult: 1.0, johnnyColor: 0x0f0f0f, johnnyMount: 0, survivalUnit: 'johnny', survivalWpn: 'none', waveWon: false, champion: false, champs: 0, bestSurv: 1, bestCoins: 200, bestTime: 0, runStart: Date.now(), finisher: null };
  const repoGlbsPromise = (async () => {
    try {
      const m = location.hostname.match(/^([^.]+)\.github\.io$/);
      const repo = location.pathname.split('/').filter(Boolean)[0];
      if (!m || !repo) return [];
      const r = await fetch(`https://github.com{m[1]}/${repo}/git/trees/HEAD?recursive=1`);
      if (!r.ok) return [];
      const d = await r.json();
      return (d.tree || []).map((x) => x.path).filter((p) => /\.glb$/i.test(p));
    } catch { return []; }
  })();
  function resolveRepoGlb(wanted, glbs) {
    if (!glbs.length) return wanted;
    const exact = glbs.find((g) => g.toLowerCase() === wanted.toLowerCase());
    if (exact) return exact;
    const base = wanted.replace(/\.glb$/i, '').split('-')[0].toLowerCase();
    const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const stem = norm(base).replace(/arnabee/, 'armabee');
    const isEvo = /evolv/i.test(base);
    const hits = glbs.filter((g) => {
      const gn = norm(g.replace(/\.glb$/i, '').split('-')[0]);
      return (gn.includes(stem) || stem.includes(gn)) && (/evolv/i.test(g) === isEvo);
    });
    hits.sort((a, b) => a.length - b.length);
    return hits[0] || wanted;
  }
  function getFormSlot(idx, total, isRed, scaleBoost = 1.0) {
    const s = Math.max(1.0, Math.min(1.85, scaleBoost)), cols = s > 1.45 ? 4 : 5;
    const row = Math.floor(idx / cols), rowCount = Math.min(cols, total - row * cols), col = (idx % cols) - (rowCount - 1) * 0.5;
    return { x: Math.max(-11.2, Math.min(11.2, col * 2.55 * s)), z: (isRed ? -1 : 1) * Math.min(15.4, 11.4 + row * 2.1 * s) };
  }
  function getWaveConfig(num) {
    if (num <= WAVES.length) { const w = WAVES[num - 1]; return num === 15 ? { ...w, title: 'FINAL BOSS: Kaiju Gauntlet!' } : w; }
    const extra = num - WAVES.length;
    const bosses = ['supreme_johnny', 'johnny', 'blue_demon', 'yeti_alpha', 'mush_king', 'dragon_evo', 'demon_alt', 'trex'];
    const elites = ['dragon', 'apato', 'trike', 'stego', 'alien_alt', 'alpaking_evo', 'goleling_evo', 'ninja_alt'];
    const b1 = bosses[(extra - 1) % bosses.length], b2 = bosses[(extra + 2) % bosses.length], b3 = bosses[(extra + 4) % bosses.length];
    const e1 = elites[(extra - 1) % elites.length], e2 = elites[(extra + 3) % elites.length];
    return { wave: num, title: `Endless Wave ${num}`, coins: Math.min(640, 460 + extra * 15), enemies: [[b1, extra >= 4 ? 2 : 1], [b2, 1], [b3, extra >= 2 ? 1 : 0], [e1, 2], [e2, 2]].filter((x) => x[1] > 0) };
  }
  function getUnitValue(unitId, weaponId = 'none') {
    const u = UNITS.find((x) => x.id === unitId), w = WEAPONS.find((x) => x.id === weaponId);
    return (u ? u.cost : 0) + (w ? w.cost : 0);
  }
  function refundFighter(targetFighter) {
    const idx = fighters.indexOf(targetFighter);
    if (idx === -1) return 0;
    const f = fighters.splice(idx, 1)[0]; scene.remove(f.mesh);
    const val = getUnitValue(f.id, f.wId), blues = fighters.filter((x) => x.team === 'blue');
    const avgSc = blues.length ? blues.reduce((a, b) => a + b.sc, 0) / blues.length : 1.0;
    blues.forEach((b, i) => { const slot = getFormSlot(i, blues.length, false, avgSc); b.spawnX = slot.x; b.spawnZ = slot.z; b.mesh.position.set(slot.x, 0, slot.z); });
    if (state.mode === 'campaign') snapshotBlues();
    onState(fighters); return val;
  }
  function refundAllBlues() {
    let total = 0;
    for (let i = fighters.length - 1; i >= 0; i--) {
      if (fighters[i].team === 'blue') { total += getUnitValue(fighters[i].id, fighters[i].wId); scene.remove(fighters[i].mesh); fighters.splice(i, 1); }
    }
    if (state.mode === 'campaign') snapshotBlues();
    onState(fighters); return total;
  }
  function loadModel(file) {
    if (!cache.has(file)) {
      cache.set(file, repoGlbsPromise.then((glbs) => new Promise((res) => {
        const resolved = resolveRepoGlb(file, glbs);
        const candidates = [resolved, file];
        if (file.includes('-')) {
          const [prefix, rest] = file.split('-');
          candidates.push(`${prefix}-${rest.replace(/0/g, 'O').replace(/l/g, 'I')}`, `${prefix}-${rest.replace(/O/g, '0').replace(/I/g, 'l')}`, `${prefix}.glb`);
        }
        const uniqueFiles = [...new Set(candidates)];
        const tryNext = (idx) => {
          if (idx >= uniqueFiles.length) {
            const fb = new THREE.Mesh(new THREE.BoxGeometry(1, 1.5, 1), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
            fb.position.y = 0.75; const w = new THREE.Group(); w.add(fb);
            res({ scene: w, clips: [], rawH: 1.5, topY: 1.5 }); return;
          }
          loader.load('./' + uniqueFiles[idx], (g) => {
            const box = new THREE.Box3().setFromObject(g.scene), sz = box.getSize(new THREE.Vector3());
            res({ scene: g.scene, clips: g.animations || [], rawH: Math.max(1.0, Math.min(5, sz.y || 2)), topY: Math.max(1.0, Math.min(8, box.max.y || 2)) });
          }, undefined, () => tryNext(idx + 1));
        };
        tryNext(0);
      })));
    }
    return cache.get(file).then(({ scene: orig, clips, rawH, topY }) => ({ mesh: SkeletonUtils.clone(orig), clips, rawH, topY }));
  }
  const getJohnnyTitle = (id = 'hero_johnny') => id === 'supreme_johnny' ? 'SUPREME COLOSSAL JOHNNY' : id === 'johnny' ? 'GODZILLA JOHNNY' : id === 'titan_johnny' ? 'TITAN JOHNNY' : 'HERO JOHNNY';
  const getJohnnyScale = (id, sz = null) => sz ? Math.max(1.0, Math.min(3.4, sz * 0.75)) : id === 'supreme_johnny' ? 3.25 : id === 'johnny' ? 2.55 : id === 'titan_johnny' ? 1.85 : 1.25;
  function addJohnnyGear(mesh, col, midx) {
    for (let i = mesh.children.length - 1; i >= 0; i--) { if (mesh.children[i].userData && mesh.children[i].userData.jGear) mesh.remove(mesh.children[i]); }
    const grp = new THREE.Group(); grp.userData.jGear = true;
    const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.3 }), dark = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.25 });
    const add = (g, m, p, rx = 0, rz = 0) => { const s = new THREE.Mesh(g, m); s.position.set(...p); s.rotation.set(rx, 0, rz); grp.add(s); };
    [[0, 1.92, 0.01, 0.13, 0.028, -0.22], [0, 1.82, -0.03, 0.15, 0.03, -0.4], [0, 1.69, -0.075, 0.14, 0.028, -0.58], [0, 1.04, -0.1, 0.12, 0.024, -0.78]].forEach(([x, y, z, l, r, rx]) => add(new THREE.CylinderGeometry(0, r, l, 3), mat, [x, y, z], rx));
    if (midx === 1) [-1, 1].forEach((s) => { add(new THREE.BoxGeometry(0.55, 0.06, 0.22), dark, [s * 0.42, 1.52, -0.22], 0, -s * 0.25); add(new THREE.BoxGeometry(0.45, 0.04, 0.16), mat, [s * 0.48, 1.48, -0.22], 0, -s * 0.23); });
    else if (midx === 2) [-0.24, 0.24].forEach((x) => { add(new THREE.CylinderGeometry(0.05, 0.06, 0.42, 8), dark, [x, 1.62, -0.16], Math.PI / 2); add(new THREE.SphereGeometry(0.045, 8, 8), mat, [x, 1.62, 0.04]); });
    else if (midx === 3) { add(new THREE.BoxGeometry(0.22, 0.22, 0.12), dark, [0, 1.5, -0.18]); [-0.22, 0.22].forEach((x) => { add(new THREE.CylinderGeometry(0.03, 0.04, 0.55, 8), dark, [x, 1.68, -0.22], -0.2); add(new THREE.TorusGeometry(0.09, 0.02, 8, 16), mat, [x, 1.86, -0.28], Math.PI / 2); }); }
    else [[0, 1.56, -0.19, 0.28, 0.038, 0.048], [0, 1.5, -0.22, 0.36, 0.048], [0, 1.34, -0.22, 0.36, 0.048], [0, 1.19, -0.2, 0.26, 0.038]].forEach(([x, y, z, l, r]) => add(new THREE.CylinderGeometry(0, r, l, 3), mat, [x, y, z], -1.05));
    mesh.add(grp);
  }
  function applyJohnnySkin(colHex) {
    state.johnnyColor = colHex;
    const hasCustomSkin = colHex && colHex !== 0x0f0f0f && state.mode !== 'pvp';
    for (const f of fighters) {
      if (f.isJohnny && f.team === 'blue') {
        f.jCol = colHex; addJohnnyGear(f.mesh, colHex, state.johnnyMount);
        if (hasCustomSkin && !f.hasSkinBoost) { f.hasSkinBoost = true; f.maxHp = Math.round(f.maxHp * 1.08); f.hp = Math.min(f.maxHp, Math.round(f.hp * 1.08)); f.dmg = Math.round(f.dmg * 1.08); syncHpBar(f); }
      }
    }
  }
  function launchFireworks() {
    const cols = [0x38bdf8, 0xfacc15, 0xf43f5e, 0x22c55e, 0xa855f7];
    for (let w = 0; w < 6; w++) {
      setTimeout(() => {
        sfx.play(w % 2 === 0 ? 'atomic' : 'rocket');
        const cx = (Math.random() - 0.5) * 16, cy = 6 + Math.random() * 5, cz = -4 - (Math.random() - 0.5) * 12, col = cols[w % cols.length];
        for (let i = 0; i < 30; i++) {
          const p = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), new THREE.MeshBasicMaterial({ color: col })); p.position.set(cx, cy, cz);
          scene.add(p); blasts.push({ m: p, v: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.25, Math.random() - 0.5).normalize().multiplyScalar(10 + Math.random() * 6), life: 1.5 });
        }
      }, w * 450);
    }
  }
  function knockOut(dead, fromPos) {
    const dir = new THREE.Vector3().subVectors(dead.mesh.position, fromPos).setY(0);
    if (dir.lengthSq() < 0.01) dir.set(Math.random() - 0.5, 0, Math.random() - 0.5);
    dir.normalize(); scene.add(dead.mesh);
    ragdolls.push({ mesh: dead.mesh, vx: dir.x * (6 + Math.random() * 4), vy: 6 + Math.random() * 4, vz: dir.z * (6 + Math.random() * 4), rx: (Math.random() - 0.5) * 10, rz: (Math.random() - 0.5) * 10, life: 0.95 });
  }
  function syncHpBar(f) {
    const pct = Math.max(0, Math.min(1, f.hp / f.maxHp)), barScale = Math.min(1.05, 0.72 / Math.max(0.55, f.sc));
    f.hpFill.scale.x = Math.max(0.001, pct); f.hpFill.position.x = -(1 - pct) * 0.52;
    f.hpFill.material.color.setHex(pct > 0.6 ? 0x22c55e : pct > 0.3 ? 0xfacc15 : 0xef4444);
    f.hpBg.scale.set(barScale, barScale, 1);
  }
  const getEffectiveArmor = (f) => Math.max(0.56, (f.armorMult || 1.0) - (Math.max(0, (f.sc - 1.0) * 0.04) + Math.max(0, (f.sc / Math.max(0.4, f.baseSc)) - 1) * 0.16));
  const getEffectiveDmg = (f, target, mult = 1.0) => Math.round(f.dmg * (1 + (Math.max(1.0, f.sc / Math.max(0.4, f.baseSc)) - 1.0) * 0.32) * (f.role === 'fast' && target && target.sc >= 2.2 ? 1.28 : 1.0) * (f.role === 'ranged' ? 1.18 : 1.0) * mult);
  function applyDamage(target, rawDmg) {
    if (!target || target.hp <= 0) return;
    target.hp = Math.max(0, target.hp - Math.max(1, Math.round(rawDmg * getEffectiveArmor(target)))); syncHpBar(target);
  }
  const clampArena = (pos) => { pos.x = Math.max(-16.5, Math.min(16.5, pos.x)); pos.z = Math.max(-16.5, Math.min(16.5, pos.z)); };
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
        if (toO.length() < 14.0 && toO.normalize().angleTo(baseDir) < 0.72) { applyDamage(o, spDmg * 0.95); o.mesh.position.addScaledVector(toO, 2.2); clampArena(o.mesh.position); }
      }
    } else if (move === 1) {
      sfx.play('rocket');
      for (let i = 0; i < 10; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.68, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff4500 }));
        p.position.set(target.mesh.position.x + (Math.random() - 0.5) * 10, 15 + Math.random() * 5, target.mesh.position.z + (Math.random() - 0.5) * 9);
        scene.add(p); blasts.push({ m: p, v: new THREE.Vector3(0, -22, 0), life: 0.75 });
      }
      for (const o of fighters) if (o.team !== f.team && o.hp > 0 && o !== target && o.mesh.position.distanceTo(target.mesh.position) < 7.0) applyDamage(o, spDmg * 0.9);
    } else if (move === 2) {
      sfx.play('laser');
      const beamDist = Math.max(14.0, f.mesh.position.distanceTo(target.mesh.position) + 3.0);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, beamDist, 10), new THREE.MeshBasicMaterial({ color: col }));
      beam.position.copy(f.mesh.position).addScaledVector(baseDir, beamDist * 0.5); beam.position.y = 1.4 * f.sc;
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), baseDir); scene.add(beam);
      blasts.push({ m: beam, sweepOrigin: f.mesh.position.clone(), sweepDist: beamDist, sweepYaw: baseYaw, sweepSign, life: 0.68, maxLife: 0.68 });
      for (const o of fighters) if (o.team !== f.team && o.hp > 0 && o !== target) {
        const toO = new THREE.Vector3().subVectors(o.mesh.position, f.mesh.position).setY(0);
        if (toO.length() < beamDist && toO.normalize().angleTo(baseDir) < 0.72) applyDamage(o, spDmg * 0.95);
      }
    } else {
      sfx.play('stomp');
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 2.5, 32), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(target.mesh.position.x, 0.16, target.mesh.position.z);
      scene.add(ring); blasts.push({ m: ring, ring: true, life: 0.8 });
      for (const o of fighters) if (o.team !== f.team && o.hp > 0 && o.mesh.position.distanceTo(target.mesh.position) < 9.5) {
        o.mesh.position.add(new THREE.Vector3().subVectors(o.mesh.position, f.mesh.position).setY(0).normalize().multiplyScalar(3.4));
        clampArena(o.mesh.position); if (o !== target) applyDamage(o, spDmg * 0.8);
      }
    }
  }
  function pickClip(clips, keys, fallbackAtk = false, allowFallback = true) {
    for (const k of keys) { const found = clips.find((c) => c.name.toLowerCase().includes(k)); if (found) return found; }
    if (fallbackAtk) { const alt = clips.find((c) => !/idle|stand|breath|walk|run|death|die/i.test(c.name)); if (alt) return alt; }
    return allowFallback ? (clips[0] || null) : null;
  }
  async function spawn(unitId, team, x, z, customSize = null, weaponId = 'none', enemyMult = 1.0) {
    const def = UNITS.find((u) => u.id === unitId) || UNITS[0], isJohnny = def.id.includes('johnny'), isBoss = !isJohnny && def.id.includes('dragon');
    const targetH = (customSize || def.size || 1.4) * (isBoss ? 1.05 : 1.0);
    const { mesh, clips, rawH, topY } = await loadModel(isJohnny ? 'Johnny Unleashed.glb' : def.file);
    const sc = isJohnny ? getJohnnyScale(def.id, customSize) : Math.min(3.0, Math.max(isBoss ? 1.75 : 0.45, (targetH / rawH) * (isBoss ? 1.5 : 1.15)));
    mesh.scale.setScalar(sc); mesh.position.set(x, 0, z); mesh.rotation.y = team === 'blue' ? Math.PI : 0;
    const jCol = team === 'blue' ? state.johnnyColor : 0xff1e4f, barY = isJohnny ? 2.12 : (topY + 0.3);
    if (isJohnny) { addJohnnyGear(mesh, jCol, team === 'blue' ? state.johnnyMount : 0); sfx.play('johnnyEntrance'); }
    const wpn = attachWeapon(mesh, weaponId);
    let mixer = null, actions = {};
    if (clips.length) {
      mixer = new THREE.AnimationMixer(mesh);
      const ic = pickClip(clips, ['idle', 'stand', 'breath']), rc = pickClip(clips, ['run', 'walk', 'move', 'jump', 'fly'], false, !isJohnny), ac = pickClip(clips, ['attack', 'bite', 'punch', 'slash', 'shoot', 'headbutt', 'hit', 'kick'], true);
      if (ic) actions.idle = mixer.clipAction(ic);
      if (rc) actions.run = mixer.clipAction(rc);
      if (ac) actions.atk = mixer.clipAction(ac);
      if (actions.idle) actions.idle.play();
    }
    const barScale = Math.min(1.05, 0.72 / Math.max(0.55, sc));
    const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.16), new THREE.MeshBasicMaterial({ color: team === 'blue' ? 0x38bdf8 : 0xf43f5e, side: THREE.DoubleSide }));
    hpBg.position.set(0, barY, 0); hpBg.scale.set(barScale, barScale, 1);
    const hpBack = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.11), new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })); hpBack.position.z = 0.005; hpBg.add(hpBack);
    const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.08), new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide })); hpFill.position.z = 0.01; hpBg.add(hpFill);
    mesh.add(hpBg); scene.add(mesh);
    const isPvp = state.mode === 'pvp', endlessExtra = Math.max(0, state.wave - 15);
    const campScale = (!isPvp && team === 'red' && state.mode === 'campaign') ? (1 + Math.min(14, state.wave - 1) * 0.08 + (state.wave >= 15 ? 0.25 : 0) + Math.min(2.6, endlessExtra * 0.14)) : 1.0;
    const sizeHpMult = customSize ? (1 + customSize * 0.65) : 1.0, sizeDmgMult = customSize ? (1 + customSize * 0.35) : 1.0;
    const hasSkinBoost = !isPvp && isJohnny && team === 'blue' && state.johnnyColor !== 0x0f0f0f, skinMult = hasSkinBoost ? 1.08 : 1.0;
    const teamHpMult = isPvp ? 1.0 : (team === 'blue' ? state.hpMult * skinMult : enemyMult * campScale);
    const teamDmgMult = isPvp ? 1.0 : (team === 'blue' ? state.dmgMult * skinMult : enemyMult * (1 + (campScale - 1) * 0.85));
    const maxHp = Math.round(((def.hp + wpn.hpBonus) * teamHpMult) * sizeHpMult), dmg = Math.round(((def.dmg + wpn.dmgBonus) * teamDmgMult) * sizeDmgMult);
    const startLvl = def.id === 'titan_johnny' ? 5 : def.id === 'johnny' ? 11 : def.id === 'supreme_johnny' ? 15 : 1;
    const baseRange = Math.max(wpn.range || 0, def.role === 'ranged' ? 12.0 : 0);
    const armorMult = def.role === 'tank' ? 0.72 : def.id === 'supreme_johnny' ? 0.78 : def.id === 'johnny' ? 0.82 : def.id === 'titan_johnny' ? 0.86 : isJohnny ? 0.90 : isBoss ? 0.80 : 1.0;
    const laneBias = Math.max(-1, Math.min(1, x / 10.0)) || (Math.random() < 0.5 ? -0.45 : 0.45);
    const spdVar = 0.93 + Math.random() * 0.14;
    fighters.push({ id: def.id, wId: weaponId, name: isJohnny ? getJohnnyTitle(def.id) : def.name, role: def.role || 'fighter', isJohnny, hasSkinBoost, jCol, baseSc: sc, sc, armorMult, vetLvl: startLvl, atkCount: 0, specCount: 0, specAnim: 0, specTimer: 0, dodgeTimer: 0, dodgeCd: 0, dodgeDir: 1, ducking: false, laneBias, strafeDir: (laneBias >= 0 ? 1 : -1), strafePhase: Math.random() * 6.28, spawnX: x, spawnZ: z, moving: false, team, mesh, mixer, actions, curAnim: 'idle', lunge: 0, hpBg, hpFill, maxHp, hp: maxHp, dmg, spd: def.spd * 0.58 * spdVar, sr: 0, cd: 0, range: baseRange > 0 ? Math.min(12.0, baseRange) : 0, wColor: wpn.color });
    onState(fighters);
  }
  function snapshotBlues() {
    state.waveStartCoins = state.coins;
    state.waveStartSquad = fighters.filter((f) => f.team === 'blue').map((f) => ({ id: f.id, wId: f.wId || 'none', x: f.spawnX ?? f.mesh.position.x, z: f.spawnZ ?? f.mesh.position.z }));
  }
  function regroupBlues() {
    const blues = fighters.filter((f) => f.team === 'blue'), avgSc = blues.length ? blues.reduce((a, b) => a + b.sc, 0) / blues.length : 1.0;
    blues.forEach((f, idx) => {
      const slot = getFormSlot(idx, blues.length, false, avgSc);
      f.spawnX = slot.x; f.spawnZ = slot.z; f.mesh.position.set(slot.x, 0, slot.z); f.mesh.rotation.set(0, Math.PI, 0);
      f.sc = Math.min(f.baseSc * 1.12, f.baseSc * (1 + Math.max(0, (f.vetLvl - 1)) * 0.01));
      f.mesh.scale.setScalar(f.sc); f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.2)); syncHpBar(f);
    });
  }
  function clearTeam(team = null) {
    for (let i = fighters.length - 1; i >= 0; i--) if (!team || fighters[i].team === team) { scene.remove(fighters[i].mesh); fighters.splice(i, 1); }
    onState(fighters);
  }
  async function loadWave(num, keepBlues = false, restoreLost = false) {
    state.wave = Math.max(1, num); state.running = false; state.waveWon = false; state.champion = false; state.finisher = null;
    if (state.wave === 1 && !keepBlues && !restoreLost) { state.runStart = Date.now(); if (!fighters.some((f) => f.team === 'blue')) { state.coins = 200; state.hpMult = 1.0; state.dmgMult = 1.0; state.waveStartSquad = []; } }
    if (restoreLost && state.waveStartSquad.length) {
      clearTeam(); state.coins = Math.max(state.coins, state.waveStartCoins) + (state.wave >= 14 && (state.waveStartCoins || 0) < 120 ? 90 : 0);
      for (let i = 0; i < state.waveStartSquad.length; i++) { const b = state.waveStartSquad[i], slot = getFormSlot(i, state.waveStartSquad.length, false, 1.15); await spawn(b.id, 'blue', slot.x, slot.z, null, b.wId); }
    } else if (keepBlues) regroupBlues();
    state.waveLost = false; snapshotBlues(); clearTeam('red');
    const w = getWaveConfig(state.wave), flat = [];
    for (const [uid, count, sz] of w.enemies) for (let i = 0; i < count; i++) flat.push({ uid, sz });
    const avgEnemySc = flat.length ? flat.reduce((a, b) => a + (b.sz || 1.4) * 0.65, 0) / flat.length : 1.0;
    await Promise.all(flat.map((item, idx) => {
      const slot = getFormSlot(idx, flat.length, true, avgEnemySc);
      const wpn = state.wave >= 10 && idx % 2 === 0 ? 'plasma' : state.wave >= 6 && idx % 3 === 0 ? 'plasma' : state.wave >= 4 && idx % 4 === 0 ? 'rockets' : 'none';
      return spawn(item.uid, 'red', slot.x, slot.z, item.sz || null, wpn);
    }));
    onState(fighters);
  }
  async function startSurvival(reset = true) {
    state.mode = 'survival'; state.running = false; state.champion = false; state.finisher = null;
    if (reset) { state.survWave = 1; clearTeam(); await spawn(state.survivalUnit || 'johnny', 'blue', 0, 6, null, state.survivalWpn); }
    else {
      clearTeam('red');
      for (const f of fighters) if (f.team === 'blue') {
        f.vetLvl++; f.maxHp = Math.round(f.maxHp * 1.12); f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.25));
        f.dmg = Math.round(f.dmg * 1.1); f.sc = Math.min(f.baseSc * 1.25, f.baseSc * (1 + (f.vetLvl - 1) * 0.02));
        f.mesh.scale.setScalar(f.sc); syncHpBar(f);
      }
    }
    const jobs = [], eMult = 1 + (state.survWave - 1) * 0.18;
    if (state.survWave % 5 === 0) jobs.push(spawn(state.survWave >= 15 ? 'supreme_johnny' : state.survWave >= 10 ? 'blue_demon' : 'mush_king', 'red', 0, -13, 2.2, 'plasma', eMult));
    const count = Math.min(20, 4 + state.survWave * 2), pool = UNITS.filter((u) => !u.boss && !u.file.includes('dragon') && u.minWave <= Math.min(14, state.survWave + 2));
    for (let i = 0; i < count; i++) { const u = pool[i % pool.length], ang = (i / count) * Math.PI * 2; jobs.push(spawn(u.id, 'red', Math.cos(ang) * 13, Math.sin(ang) * 13, null, i % 5 === 0 ? 'rockets' : 'none', eMult)); }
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
    const base = target.role === 'fast' ? 0.34 : target.isJohnny ? (isRanged ? 0.28 : 0.20) : target.role === 'ranged' ? 0.24 : 0.15;
    if (Math.random() < base + (state.mode !== 'pvp' && target.team === 'blue' ? 0.03 : 0)) {
      target.dodgeTimer = 0.28; target.dodgeCd = 2.4; target.dodgeDir = Math.random() < 0.5 ? 1 : -1;
      target.ducking = Boolean(target.isJohnny && isRanged); target.lunge = 0; return true;
    }
    return false;
  }
  function update(rawDt, camera) {
    let dt = rawDt;
    if (state.finisher) { state.finisher.timer -= rawDt; dt = rawDt * 0.28; if (state.finisher.timer <= 0) state.finisher = null; }
    projectiles.update(dt);
    for (let i = blasts.length - 1; i >= 0; i--) {
      const b = blasts[i];
      if (b.delay && b.delay > 0) { b.delay -= dt; continue; }
      b.life -= dt;
      if (b.ring) { b.m.scale.addScalar(dt * 18); b.m.material.opacity = b.life * 1.4; }
      else if (b.sweepOrigin) {
        const yaw = b.sweepYaw + (1 - Math.max(0, b.life / b.maxLife) - 0.5) * 1.35 * b.sweepSign, dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        b.m.position.copy(b.sweepOrigin).addScaledVector(dir, b.sweepDist * 0.5); b.m.position.y = 1.4; b.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      } else b.m.position.addScaledVector(b.v, dt);
      if (b.life <= 0) { scene.remove(b.m); blasts.splice(i, 1); }
    }
    for (let i = ragdolls.length - 1; i >= 0; i--) { const r = ragdolls[i]; r.life -= dt; r.vy -= 22 * dt; r.mesh.position.x += r.vx * dt; r.mesh.position.y = Math.max(0.2, r.mesh.position.y + r.vy * dt); r.mesh.position.z += r.vz * dt; r.mesh.rotation.x += r.rx * dt; r.mesh.rotation.z += r.rz * dt; if (r.life <= 0) { scene.remove(r.mesh); ragdolls.splice(i, 1); } }
    for (const f of fighters) {
      if (f.mixer) f.mixer.update(dt);
      f.hpBg.lookAt(camera.position);
      if (f.dodgeCd > 0) f.dodgeCd = Math.max(0, f.dodgeCd - dt);
      if (f.dodgeTimer > 0) { f.dodgeTimer = Math.max(0, f.dodgeTimer - dt); if (f.dodgeTimer <= 0) f.ducking = false; }
      if (f.ducking) { f.mesh.scale.set(f.sc * 1.08, f.sc * 0.62, f.sc * 1.08); f.mesh.rotation.x = 0.48; f.mesh.position.y = 0; }
      else {
        f.mesh.scale.setScalar(f.sc);
        if (f.specTimer > 0) {
          f.specTimer -= dt;
          if (f.specAnim === 4) { f.mesh.position.y = Math.sin((1 - f.specTimer / 0.68) * Math.PI) * 2.4; f.mesh.rotation.x = -0.25; }
          else { f.mesh.rotation.x = -0.35; f.mesh.rotation.y += dt * 2.4 * (f.specCount % 2 === 0 ? 1 : -1); }
          f.mesh.rotation.z = Math.sin(performance.now() * 0.03) * 0.12;
        } else if (f.lunge > 0) { f.lunge = Math.max(0, f.lunge - dt * 2.4); const sw = Math.sin(f.lunge * Math.PI); f.mesh.rotation.x = sw * 0.42; f.mesh.rotation.y += sw * 0.5; f.mesh.rotation.z = -sw * 0.2; }
        else if (f.moving) { f.mesh.rotation.x = 0.12; f.mesh.rotation.z = Math.sin(performance.now() * 0.009) * 0.03; }
        else { f.mesh.rotation.x = 0; f.mesh.rotation.z = Math.sin(performance.now() * 0.003) * 0.04; f.mesh.position.y = 0; }
        if (f.lunge > 0) { f.lunge = Math.max(0, f.lunge - dt * 2.6); f.mesh.rotation.x = Math.sin(f.lunge * Math.PI) * 0.42; } else if (f.specTimer <= 0 && !f.moving) f.mesh.rotation.x = 0;
      }
    }
    if (!state.running) return;
    const now = performance.now() * 0.0018, isPvp = state.mode === 'pvp';
    const blueAlive = fighters.filter((x) => x.team === 'blue' && x.hp > 0).length, redAlive = fighters.filter((x) => x.team === 'red' && x.hp > 0).length;
    for (const f of [...fighters]) {
      if (f.hp <= 0) continue;
      let target = null, best = Infinity;
      const hurtGiant = !f.isJohnny ? fighters.find((a) => a.team === f.team && a.hp > 0 && a.isJohnny && a.hp < a.maxHp * 0.85) : null;
      for (const o of fighters) if (o.team !== f.team && o.hp > 0) {
        let score = f.mesh.position.distanceTo(o.mesh.position) + Math.abs(o.mesh.position.x - f.mesh.position.x) * 0.45, crowd = 0;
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
      if (f.specTimer <= 0) f.mesh.rotation.y = Math.atan2(dx, dz);
      const reach = (f.isJohnny && (f.atkCount % 2 === 0) && dist <= 12.0) ? 12.0 : Math.max(1.65 + (f.sc + target.sc) * 0.54, f.range || 0);
      f.cd = Math.max(0, f.cd - dt);
      let vx = 0, vz = 0;
      if (f.dodgeTimer > 0 && !f.ducking) { vx = perpX * f.spd * 2.8 * f.dodgeDir; vz = perpZ * f.spd * 2.8 * f.dodgeDir; }
      else if (dist > reach) {
        f.moving = true;
        const moveAct = f.actions.run || (f.isJohnny ? f.actions.atk : f.actions.idle);
        if (f.mixer && f.curAnim !== 'run' && moveAct) { moveAct.reset().fadeIn(0.15).play(); f.curAnim = 'run'; }
        const laneSwing = (f.role === 'fast' ? 0.65 : 0.42) * f.laneBias + Math.sin(now * 1.3 + f.strafePhase) * 0.25 * f.strafeDir;
        vx = (dirX + perpX * laneSwing) * f.spd; vz = (dirZ + perpZ * laneSwing) * f.spd;
      } else {
        f.moving = false; if (f.specTimer <= 0) f.mesh.position.y = 0;
        if (f.mixer && f.curAnim !== 'atk' && f.actions.atk) { f.actions.atk.reset().fadeIn(0.15).play(); f.curAnim = 'atk'; }
        const circle = (0.35 * f.laneBias) + Math.sin(now * 1.2 + f.strafePhase) * 0.35 * f.strafeDir, stepBack = (f.range > 0 && dist < 5.5) ? -0.45 : 0;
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
            applyDamage(target, hitDmg);
            if (!isSpecial && f.isJohnny && f.sc >= 1.8) for (const o of fighters) if (o !== target && o.team !== f.team && o.hp > 0 && o.mesh.position.distanceTo(target.mesh.position) < 4.5) applyDamage(o, hitDmg * 0.5);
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
      f.mesh.position.z = Math.max(-16.5, Math.min(16.5, f.mesh.position.z + vz * dt));
      if (f.dodgeTimer > 0 && !f.isJohnny) f.mesh.position.y = Math.sin((f.dodgeTimer / 0.28) * Math.PI) * 0.55;
      else if (dist > reach) f.mesh.position.y = Math.abs(Math.sin(performance.now() * 0.015 + f.sc * 5)) * 0.2;
    }
    for (let i = fighters.length - 1; i >= 0; i--) if (fighters[i].hp <= 0) {
      const dead = fighters.splice(i, 1)[0], killer = fighters.find((x) => x.team !== dead.team);
      if (fighters.filter((x) => x.team === dead.team).length === 0 && killer) {
        state.finisher = { x: (dead.mesh.position.x + killer.mesh.position.x) * 0.5, y: 1.1 * Math.max(dead.sc, killer.sc), z: (dead.mesh.position.z + killer.mesh.position.z) * 0.5, sc: Math.max(dead.sc, killer.sc), timer: 0.95 };
        sfx.play('stomp');
      }
      knockOut(dead, killer ? killer.mesh.position : new THREE.Vector3());
    }
    const blues = fighters.filter((f) => f.team === 'blue').length, reds = fighters.filter((f) => f.team === 'red').length;
    if (state.running && (blues === 0 || reds === 0)) {
      state.running = false;
      for (const f of fighters) { f.moving = false; f.ducking = false; if (f.mixer && f.curAnim !== 'idle' && f.actions.idle) { f.actions.idle.reset().fadeIn(0.15).play(); f.curAnim = 'idle'; } }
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
