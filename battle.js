import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { UNITS, WAVES } from './units.js';
import { attachWeapon, createProjectileSystem } from './weapons.js';
export function createBattleManager(scene, sfx, onState) {
  const loader = new GLTFLoader(), cache = new Map(), fighters = [], blasts = [], ragdolls = [];
  const projectiles = createProjectileSystem(scene);
  const state = { mode: 'campaign', wave: 1, survWave: 1, coins: 180, waveStartCoins: 180, waveStartSquad: [], waveLost: false, running: false, unlockedJohnny: false, hpMult: 1.0, dmgMult: 1.0, johnnyColor: 0x00f0ff, johnnyMount: 0, survWeapon: 'none', waveWon: false, champion: false, champs: 0, bestSurv: 1, bestCoins: 180, bestTime: 0, runStart: Date.now() };
  function loadModel(file) {
    if (!cache.has(file)) {
      cache.set(file, new Promise((res) => {
        loader.load('./' + file, (g) => {
          const box = new THREE.Box3().setFromObject(g.scene);
          const rawH = Math.max(1.0, Math.min(8, box.getSize(new THREE.Vector3()).y || 2));
          res({ scene: g.scene, clips: g.animations || [], rawH });
        }, undefined, () => {
          const fb = new THREE.Mesh(new THREE.BoxGeometry(1, 1.5, 1), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
          fb.position.y = 0.75; const w = new THREE.Group(); w.add(fb); res({ scene: w, clips: [], rawH: 1.5 });
        });
      }));
    }
    return cache.get(file).then(({ scene: orig, clips, rawH }) => ({ mesh: SkeletonUtils.clone(orig), clips, rawH }));
  }
  function getJohnnyTitle(lvl) {
    if (lvl >= 15) return '💀 SUPREME COLOSSAL JOHNNY';
    if (lvl >= 13) return '👑 GODZILLA KING JOHNNY';
    if (lvl >= 11) return '🦖 KAIJU LORD JOHNNY';
    if (lvl >= 9) return '🌌 GALACTIC JOHNNY';
    if (lvl >= 7) return '☄️ OMEGA JOHNNY';
    if (lvl >= 5) return '🔥 TITAN JOHNNY';
    if (lvl >= 3) return '⚡ SUPER JOHNNY';
    return '⭐ JOHNNY';
  }
  function makeNameTag(text, colHex) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(15,23,42,0.78)'; g.fillRect(16, 12, 480, 72);
    g.strokeStyle = '#' + colHex.toString(16).padStart(6, '0'); g.lineWidth = 4; g.strokeRect(16, 12, 480, 72);
    g.font = 'bold 30px system-ui, sans-serif'; g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 50);
    const tex = new THREE.CanvasTexture(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sp.scale.set(2.05, 0.36, 1); sp.position.y = 2.48;
    return { sp, tex, c };
  }
  function updateJohnnyRank(f, lvl) {
    if (!f.tag) return;
    const title = getJohnnyTitle(lvl);
    if (f.lastTitle === title) return;
    f.lastTitle = title;
    const g = f.tag.c.getContext('2d'); g.clearRect(0, 0, 512, 96);
    g.fillStyle = 'rgba(15,23,42,0.82)'; g.fillRect(16, 12, 480, 72);
    g.strokeStyle = '#' + f.jCol.toString(16).padStart(6, '0'); g.lineWidth = 4; g.strokeRect(16, 12, 480, 72);
    g.font = 'bold 30px system-ui, sans-serif'; g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(title, 256, 50); f.tag.tex.needsUpdate = true;
  }
  function addJohnnyGear(mesh, col, mIdx) {
    const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.25 });
    const add = (g, m, p, rx = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(rx, 0, rz); mesh.add(o); };
    [[0, 1.92, 0.01, 0.13, 0.026, -0.22], [0, 1.92, -0.03, 0.15, 0.03, -0.4], [0, 1.89, -0.075, 0.14, 0.028, -0.58], [0, 1.84, -0.1, 0.12, 0.024, -0.78]].forEach(([x, y, z, l, r, rx]) => add(new THREE.CylinderGeometry(0, r, l, 4), mat, [x, y, z], rx));
    if (mIdx === 1) [-1, 1].forEach((s) => { add(new THREE.BoxGeometry(0.55, 0.06, 0.22), dark, [s * 0.42, 1.52, -0.22], 0, -s * 0.25); add(new THREE.BoxGeometry(0.45, 0.04, 0.16), mat, [s * 0.46, 1.48, -0.22], 0, -s * 0.25); });
    else if (mIdx === 2) [-0.24, 0.24].forEach((x) => [1.62, 1.38].forEach((y) => { add(new THREE.CylinderGeometry(0.05, 0.06, 0.42, 8), dark, [x, y, -0.18], Math.PI / 2); add(new THREE.SphereGeometry(0.045, 8, 8), mat, [x, y, 0.04]); }));
    else if (mIdx === 3) [-0.22, 0.22].forEach((x) => { add(new THREE.CylinderGeometry(0.03, 0.04, 0.55, 8), dark, [x, 1.68, -0.22], -0.2); add(new THREE.TorusGeometry(0.09, 0.02, 8, 16), mat, [x, 1.88, -0.26], Math.PI / 2); });
    else [[0, 1.66, -0.19, 0.28, 0.038], [0, 1.5, -0.22, 0.36, 0.048], [0, 1.34, -0.22, 0.36, 0.048], [0, 1.19, -0.2, 0.26, 0.036], [-0.145, 0.045, -0.095, 0.14, 0.024], [0.145, 0.045, -0.095, 0.14, 0.024]].forEach(([x, y, z, l, r]) => add(new THREE.CylinderGeometry(0, r, l, 3), mat, [x, y, z], -1.05));
  }
  function launchFireworks() {
    const cols = [0x00f0ff, 0xff1aff, 0xfacc15, 0xff4500, 0x22c55e, 0xa855f7];
    for (let w = 0; w < 6; w++) {
      setTimeout(() => {
        sfx.play(w % 2 === 0 ? 'atomic' : 'rocket');
        const cx = (Math.random() - 0.5) * 16, cy = 6 + Math.random() * 5, cz = 4 + (Math.random() - 0.5) * 12, col = cols[w % cols.length];
        for (let i = 0; i < 30; i++) {
          const p = new THREE.Mesh(new THREE.SphereGeometry(0.38, 6, 6), new THREE.MeshBasicMaterial({ color: col }));
          p.position.set(cx, cy, cz);
          const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.25, Math.random() - 0.5).normalize().multiplyScalar(11 + Math.random() * 8);
          scene.add(p); blasts.push({ m: p, v, life: 1.3 });
        }
      }, w * 450);
    }
  }
  function knockOut(f, fromPos) {
    const dir = new THREE.Vector3().subVectors(f.mesh.position, fromPos).setY(0);
    if (dir.lengthSq() < 0.01) dir.set(Math.random() - 0.5, 0, Math.random() - 0.5);
    dir.normalize();
    ragdolls.push({ mesh: f.mesh, vx: dir.x * (9 + Math.random() * 6), vy: 7 + Math.random() * 5, vz: dir.z * (9 + Math.random() * 6), rx: (Math.random() - 0.5) * 12, rz: (Math.random() - 0.5) * 12, life: 1.1 });
  }
  function triggerJohnnySpecial(f, target) {
    const move = f.specCount % 4, col = f.jCol; f.specCount++; f.specAnim = move + 1; f.specTimer = 0.55;
    f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.01));
    const jp = f.hp / f.maxHp; f.hpFill.scale.x = jp; f.hpFill.position.x = -(1 - jp) * 0.52;
    if (move === 0) {
      sfx.play('atomic');
      for (let i = 0; i < 20; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.3, 6, 6), new THREE.MeshBasicMaterial({ color: col }));
        p.position.copy(f.mesh.position).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.5 * f.sc, 0));
        const dir = new THREE.Vector3().subVectors(target.mesh.position, f.mesh.position).setY(0).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), (Math.random() - 0.5) * 0.55);
        scene.add(p); blasts.push({ m: p, v: dir.multiplyScalar(15), life: 0.6 });
      }
    } else if (move === 1) {
      sfx.play('rocket');
      for (let i = 0; i < 10; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), new THREE.MeshBasicMaterial({ color: col }));
        p.position.set(target.mesh.position.x + (Math.random() - 0.5) * 8, 14 + Math.random() * 6, target.mesh.position.z + (Math.random() - 0.5) * 8);
        scene.add(p); blasts.push({ m: p, v: new THREE.Vector3(0, -24, 0), life: 0.6 });
      }
    } else if (move === 2) {
      sfx.play('laser');
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 15, 8), new THREE.MeshBasicMaterial({ color: col }));
      const dir = new THREE.Vector3().subVectors(target.mesh.position, f.mesh.position).setY(0).normalize();
      beam.position.copy(f.mesh.position).addScaledVector(dir, 7.5); beam.position.y = 1.4 * f.sc;
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      scene.add(beam); blasts.push({ m: beam, v: new THREE.Vector3(), life: 0.45 });
    } else {
      sfx.play('stomp');
      const r = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.6, 28), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }));
      r.rotation.x = -Math.PI / 2; r.position.set(f.mesh.position.x, 0.14, f.mesh.position.z);
      scene.add(r); blasts.push({ m: r, ring: true, life: 0.6 });
    }
    for (const o of fighters) {
      if (o.team !== f.team && o.hp > 0 && o.mesh.position.distanceTo(target.mesh.position) < 8) {
        o.mesh.position.add(new THREE.Vector3().subVectors(o.mesh.position, f.mesh.position).setY(0).normalize().multiplyScalar(2.8));
        if (o !== target) { o.hp -= Math.round(f.dmg * 0.75); const pct = Math.max(0, o.hp / o.maxHp); o.hpFill.scale.x = Math.max(0.001, pct); o.hpFill.position.x = -(1 - pct) * 0.52; }
      }
    }
  }
  function pickClip(clips, keys, fallbackAtk = false) {
    for (const k of keys) { const found = clips.find((c) => c.name.toLowerCase().includes(k)); if (found) return found; }
    if (fallbackAtk) { const act = clips.find((c) => !/idle|stand|breath|walk|run|death|die/i.test(c.name)); if (act) return act; }
    return clips[0] || null;
  }
  async function spawn(unitId, team, x, z, customSize = null, weaponId = 'none', enemyMult = 1.0) {
    const def = UNITS.find((u) => u.id === unitId) || UNITS[0];
    const { mesh, clips, rawH } = await loadModel(def.file);
    const isBoss = !!def.boss || def.id.includes('dragon');
    const targetH = (customSize || def.size || 1.4) * (isBoss ? 1.65 : 1.0);
    const isJohnny = def.file === 'Johnny Unleashed.glb';
    const minSc = isBoss ? 1.75 : 0.45;
    const maxJ = team === 'red' ? 3.8 : 2.95;
    const sc = isJohnny ? Math.min(maxJ, Math.max(0.95, targetH * 0.62)) : Math.min(3.0, Math.max(minSc, (targetH / rawH) * (isBoss ? 1.5 : 1.0)));
    mesh.scale.setScalar(sc); mesh.position.set(x, 0, z); mesh.rotation.y = team === 'blue' ? Math.PI : 0;
    const jCol = team === 'blue' ? state.johnnyColor : 0xff1aff;
    let tag = null;
    if (isJohnny) { addJohnnyGear(mesh, jCol, team === 'blue' ? state.johnnyMount : 0); tag = makeNameTag(def.id === 'titan_johnny' ? '🔥 TITAN JOHNNY' : def.id === 'supreme_johnny' ? '💀 SUPREME COLOSSAL JOHNNY' : def.id === 'johnny' ? '👑 COLOSSAL JOHNNY' : '⭐ JOHNNY', jCol); mesh.add(tag.sp); sfx.play('johnnyEntrance'); }
    const wpn = attachWeapon(mesh, weaponId);
    let mixer = null, actions = {};
    if (clips.length) {
      mixer = new THREE.AnimationMixer(mesh);
      const ic = pickClip(clips, ['idle', 'stand', 'breath']), rc = pickClip(clips, ['run', 'walk', 'move', 'jump', 'fly']), ac = pickClip(clips, ['attack', 'bite', 'punch', 'slash', 'shoot', 'headbutt', 'hit', 'kick'], true);
      if (ic) actions.idle = mixer.clipAction(ic); if (rc) actions.run = mixer.clipAction(rc); if (ac) actions.atk = mixer.clipAction(ac);
      if (actions.idle) actions.idle.play();
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55 * sc, 0.75 * sc, 24), new THREE.MeshBasicMaterial({ color: team === 'blue' ? 0x38bdf8 : 0xf43f5e, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; mesh.add(ring);
    const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.14), new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }));
    const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.1), new THREE.MeshBasicMaterial({ color: team === 'blue' ? 0x22c55e : 0xef4444, side: THREE.DoubleSide }));
    hpFill.position.z = 0.01; hpBg.add(hpFill); hpBg.position.y = isJohnny ? 2.1 : rawH + 0.3; mesh.add(hpBg); scene.add(mesh);
    const campScale = (team === 'red' && state.mode === 'campaign') ? (1 + (state.wave - 1) * 0.14 + (state.wave === 15 ? 1.5 : 0)) : 1.0;
    const maxHp = Math.round((def.hp + wpn.hpBonus) * (team === 'blue' ? state.hpMult : enemyMult * campScale) * (customSize ? 2.0 : 1));
    const dmg = Math.round((def.dmg + wpn.dmgBonus) * (team === 'blue' ? state.dmgMult : enemyMult * (1 + (campScale - 1) * 0.6)));
    const startLvl = def.id === 'titan_johnny' ? 5 : def.id === 'johnny' ? 13 : def.id === 'supreme_johnny' ? 15 : 1;
    const fObj = { id: def.id, wId: weaponId, name: def.name, role: def.role || 'fighter', isJohnny, jCol, tag, lastTitle: '', baseScale: sc, vetLvl: startLvl, atkCount: 0, specCount: 0, specAnim: 0, specTimer: 0, moving: false, team, mesh, mixer, actions, curAnim: 'idle', lunge: 0, hpBg, hpFill, hp: maxHp, maxHp, dmg, spd: def.spd * 0.78, sc: targetH, cd: 0, boss: isBoss, range: wpn.range || (def.role === 'ranged' ? 11 : 0), wColor: wpn.color };
    if (isJohnny) updateJohnnyRank(fObj, Math.max(startLvl, Math.round((state.dmgMult - 1) * 10) + 1));
    fighters.push(fObj); onState(state, fighters);
  }
  function snapshotBlues() {
    state.waveStartCoins = state.coins;
    state.waveStartSquad = fighters.filter((f) => f.team === 'blue').map((f) => ({ id: f.id, wId: f.wId || 'none', x: f.mesh.position.x, z: f.mesh.position.z }));
  }
  function regroupBlues() {
    let idx = 0;
    for (const f of fighters) {
      if (f.team !== 'blue') continue;
      const col = (idx % 6) - 2.5, row = Math.floor(idx / 6); idx++; f.vetLvl++;
      f.mesh.position.set(col * 2.6, 0, 11 + row * 2.5); f.mesh.rotation.set(0, Math.PI, 0);
      f.mesh.scale.setScalar(Math.min(f.baseScale * 1.6, f.baseScale * (1 + (f.vetLvl - 1) * 0.04)));
      f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.15));
      const pct = f.hp / f.maxHp; f.hpFill.scale.x = pct; f.hpFill.position.x = -(1 - pct) * 0.52;
    }
  }
  function clearTeam(team = null) {
    for (let i = fighters.length - 1; i >= 0; i--) { if (!team || fighters[i].team === team) { scene.remove(fighters[i].mesh); fighters.splice(i, 1); } }
    onState(state, fighters);
  }
  async function loadWave(wNum, keepBlues = false, restoreLost = false) {
    state.wave = Math.max(1, Math.min(15, wNum)); state.running = false; state.waveWon = false; state.champion = false;
    if (state.wave === 1 && !keepBlues && !restoreLost) { state.runStart = Date.now(); if (!fighters.some((f) => f.team === 'blue')) { state.coins = 180; state.hpMult = 1.0; state.dmgMult = 1.0; state.waveStartSquad = []; } }
    if (restoreLost && state.waveStartSquad.length) {
      clearTeam('blue'); state.coins = state.waveStartCoins;
      for (const b of state.waveStartSquad) await spawn(b.id, 'blue', b.x, b.z, null, b.wId);
    } else if (keepBlues) regroupBlues();
    state.waveLost = false; snapshotBlues();
    clearTeam('red');
    const w = WAVES[state.wave - 1], jobs = []; let idx = 0;
    for (const [uid, count, sz] of w.enemies) {
      for (let c = 0; c < count; c++) {
        const col = (idx % 6) - 2.5, row = Math.floor(idx / 6);
        const wpn = state.wave >= 7 && idx % 3 === 0 ? 'plasma' : state.wave >= 4 && idx % 4 === 0 ? 'rockets' : 'none';
        jobs.push(spawn(uid, 'red', col * 2.6 + (Math.random() - 0.5), -14 - row * 2.5, sz || null, wpn)); idx++;
      }
    }
    await Promise.all(jobs); onState(state, fighters);
  }
  async function startSurvival(reset = true) {
    state.mode = 'survival'; state.running = false; state.champion = false;
    if (reset) { state.survWave = 1; clearTeam(); await spawn('titan_johnny', 'blue', 0, 2, null, state.survWeapon); }
    else {
      clearTeam('red');
      for (const f of fighters) if (f.team === 'blue') {
        f.vetLvl++; f.maxHp = Math.round(f.maxHp * 1.06); f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.2)); f.dmg = Math.round(f.dmg * 1.06);
        f.mesh.scale.setScalar(Math.min(f.baseScale * 1.8, f.baseScale * (1 + (f.vetLvl - 1) * 0.05)));
        const pct = f.hp / f.maxHp; f.hpFill.scale.x = pct; f.hpFill.position.x = -(1 - pct) * 0.52;
        if (f.isJohnny) updateJohnnyRank(f, state.survWave);
      }
    }
    const jobs = [], eMult = 1 + (state.survWave - 1) * 0.18;
    if (state.survWave % 5 === 0) jobs.push(spawn(state.survWave >= 15 ? 'johnny' : state.survWave >= 10 ? 'blue_demon' : 'mush_king', 'red', 0, -18, 3.4, 'plasma', eMult));
    const count = 9 + state.survWave * 4;
    const pool = UNITS.filter((u) => !u.boss && !u.file.includes('Johnny') && u.minWave <= Math.min(14, state.survWave * 2));
    for (let i = 0; i < count; i++) { const u = pool[i % pool.length], ang = (i / count) * Math.PI * 2; jobs.push(spawn(u.id, 'red', Math.cos(ang) * 18, Math.sin(ang) * 18, null, i % 5 === 0 ? 'rockets' : 'none', eMult)); }
    await Promise.all(jobs); state.running = true; onState(state, fighters);
  }
  function startBattle() {
    if (!fighters.some((f) => f.team === 'blue') || !fighters.some((f) => f.team === 'red')) return false;
    if (state.mode === 'campaign') snapshotBlues();
    state.running = true; state.waveWon = false; state.waveLost = false; state.champion = false; sfx.play('johnnyEntrance'); onState(state, fighters); return true;
  }
  function update(dt, camera) {
    projectiles.update(dt);
    for (let i = blasts.length - 1; i >= 0; i--) { const b = blasts[i]; b.life -= dt; if (b.ring) { b.m.scale.addScalar(dt * 14); b.m.material.opacity = b.life * 2; } else b.m.position.addScaledVector(b.v, dt); if (b.life <= 0) { scene.remove(b.m); blasts.splice(i, 1); } }
    for (let i = ragdolls.length - 1; i >= 0; i--) { const r = ragdolls[i]; r.life -= dt; r.vy -= 22 * dt; r.mesh.position.x += r.vx * dt; r.mesh.position.y = Math.max(0.2, r.mesh.position.y + r.vy * dt); r.mesh.position.z += r.vz * dt; r.mesh.rotation.x += r.rx * dt; r.mesh.rotation.z += r.rz * dt; if (r.life <= 0) { scene.remove(r.mesh); ragdolls.splice(i, 1); } }
    for (const f of fighters) {
      if (f.mixer) f.mixer.update(dt);
      f.hpBg.lookAt(camera.position);
      if (f.isJohnny) {
        updateJohnnyRank(f, Math.max(state.survWave, f.vetLvl, Math.round((state.dmgMult - 1) * 10) + 1));
        if (f.specTimer > 0) {
          f.specTimer -= dt;
          if (f.specAnim === 4) { f.mesh.position.y = Math.sin((1 - f.specTimer / 0.55) * Math.PI) * 2.2; f.mesh.rotation.x = 0.25; }
          else { f.mesh.rotation.x = -0.32; f.mesh.rotation.z = Math.sin(performance.now() * 0.03) * 0.14; }
        } else if (f.lunge > 0) { f.lunge = Math.max(0, f.lunge - dt * 3.2); const sw = Math.sin(f.lunge * Math.PI); f.mesh.rotation.x = sw * 0.42; f.mesh.rotation.y += sw * 0.5; f.mesh.rotation.z = -sw * 0.2; }
        else if (f.moving) { f.mesh.rotation.z = Math.sin(performance.now() * 0.012) * 0.12; f.mesh.rotation.x = 0.14; }
        else { f.mesh.rotation.x = 0; f.mesh.rotation.z = Math.sin(performance.now() * 0.003) * 0.04; f.mesh.position.y = 0; }
      } else if (f.lunge > 0) { f.lunge = Math.max(0, f.lunge - dt * 3.5); f.mesh.rotation.x = Math.sin(f.lunge * Math.PI) * 0.42; } else f.mesh.rotation.x = 0;
    }
    if (!state.running) return;
    for (const f of [...fighters]) {
      if (f.hp <= 0) continue;
      let target = null, best = Infinity;
      for (const o of fighters) { if (o.team !== f.team && o.hp > 0) { let d = f.mesh.position.distanceTo(o.mesh.position); if (f.role === 'fast' && o.role === 'ranged') d *= 0.65; if (d < best) { best = d; target = o; } } }
      if (!target) continue;
      const dist = f.mesh.position.distanceTo(target.mesh.position), dx = target.mesh.position.x - f.mesh.position.x, dz = target.mesh.position.z - f.mesh.position.z;
      f.mesh.rotation.y = Math.atan2(dx, dz);
      const reach = Math.max(1.2 + (f.sc + target.sc) * 0.42, f.range || 0);
      if (dist > reach) {
        f.moving = true;
        if (f.mixer && f.curAnim !== 'run' && f.actions.run) { f.actions[f.curAnim]?.fadeOut(0.15); f.actions.run.reset().fadeIn(0.15).play(); f.curAnim = 'run'; }
        f.mesh.position.x += (dx / dist) * f.spd * dt; f.mesh.position.z += (dz / dist) * f.spd * dt; f.mesh.position.y = Math.abs(Math.sin(performance.now() * 0.011 + f.sc * 5)) * 0.22;
      } else {
        f.moving = false; if (f.specTimer <= 0) f.mesh.position.y = 0;
        if (f.mixer && f.curAnim !== 'atk' && f.actions.atk) { f.actions[f.curAnim]?.fadeOut(0.15); f.actions.atk.reset().fadeIn(0.15).play(); f.curAnim = 'atk'; }
        f.cd -= dt;
        if (f.cd <= 0) {
          f.cd = f.isJohnny ? 0.95 : (f.range > 0 ? 1.3 : 1.05); f.lunge = 1.0; f.atkCount++;
          let hitDmg = f.dmg;
          if (f.isJohnny && f.atkCount % 2 === 0) { triggerJohnnySpecial(f, target); hitDmg = Math.round(hitDmg * 1.45); }
          else if (f.range > 0) { projectiles.fire(f.mesh.position, target.mesh.position, f.wColor); sfx.play('rocket'); }
          else sfx.play(f.boss ? 'stomp' : 'hit');
          target.hp -= hitDmg;
          const pct = Math.max(0, target.hp / target.maxHp); target.hpFill.scale.x = Math.max(0.001, pct); target.hpFill.position.x = -(1 - pct) * 0.52;
        }
      }
    }
    for (let i = fighters.length - 1; i >= 0; i--) { if (fighters[i].hp <= 0) { const dead = fighters.splice(i, 1)[0]; const killer = fighters.find((x) => x.team !== dead.team); knockOut(dead, killer ? killer.mesh.position : new THREE.Vector3()); } }
    const blues = fighters.filter((f) => f.team === 'blue').length, reds = fighters.filter((f) => f.team === 'red').length;
    if (state.running && (blues === 0 || reds === 0)) {
      state.running = false;
      for (const f of fighters) { f.moving = false; if (f.mixer && f.actions.idle) { f.actions[f.curAnim]?.fadeOut(0.15); f.actions.idle.reset().fadeIn(0.15).play(); f.curAnim = 'idle'; } }
      if (blues > 0) {
        sfx.play('victory');
        if (state.mode === 'survival') { state.survWave++; state.bestSurv = Math.max(state.bestSurv, state.survWave); setTimeout(() => startSurvival(false), 1600); }
        else if (state.mode === 'campaign') {
          state.waveWon = true; state.coins += WAVES[state.wave - 1].coins; state.bestCoins = Math.max(state.bestCoins, state.coins);
          if (state.wave === 15) {
            state.unlockedJohnny = true; state.champion = true; state.champs++;
            const elapsed = Math.round((Date.now() - (state.runStart || Date.now())) / 1000);
            if (elapsed > 5 && (!state.bestTime || elapsed < state.bestTime)) state.bestTime = elapsed;
            launchFireworks();
          }
        }
      } else if (state.mode === 'campaign') { state.waveLost = true; }
      onState(state, fighters);
    }
  }
  return { state, fighters, spawn, clearTeam, loadWave, startSurvival, startBattle, update };
}
