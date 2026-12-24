// ===== 小型獣：道をたどって里の門へ向かい、近くの狩人や設置物を襲う =====
// ホストだけが考えて動かし、仲間の画面は送られた様子をなぞる。獣は自然の生き物なので、飾りや防具は付けない。
import {createSlimes} from './slime.js?v=0.8.1';
import {createBeasts} from './mob-beasts.js?v=0.8.1';
import {hold} from './arena.js?v=0.8.1';

export const MOB_NAMES = {slime:'スライム', field_rat:'ネズミ', wild_boar:'猪', forest_wolf:'森狼', beetle:'甲虫', worker_bee:'働き蜂', leech:'大ヒル', poison_frog:'毒ガエル', spore_mushroom:'胞子キノコ'};
export const MOB_DEFS = {
  slime:     {hp:230, atk:21, def:0, look:'slime', ai:'hop',   spd:3.0, r:.55, h:.9,  slam:1.9, wind:.8, wood:4},
  field_rat: {hp:80,  atk:10, def:0, look:'rat',   ai:'melee', spd:4.4, r:.32, h:.45, reach:.85, wind:.32, wood:2},
  wild_boar: {hp:200, atk:18, def:2, look:'boar',  ai:'dash',  spd:3.6, r:.55, h:.95, dash:13, reach:1.3, wind:.75, wood:6},
  // 森の獣。guard：正面からの攻撃を弾く　heavy：ひるみにくい　fly：ふだん飛ぶ高さ（柵を越え、罠を踏まない）
  forest_wolf: {hp:170, atk:18, def:0, look:'wolf',   ai:'dash',  spd:4.8, r:.55, h:1.05, dash:14, reach:1.3, wind:.6, wood:5},
  beetle:      {hp:330, atk:22, def:5, look:'beetle', ai:'melee', spd:2.2, r:.7,  h:.85, reach:1.45, wind:.7, guard:true, heavy:true, wood:9},
  worker_bee:  {hp:120, atk:14, def:0, look:'bee',    ai:'dash',  spd:4.4, r:.42, h:.8,  dash:12, reach:1.3, wind:.65, fly:1.05, wood:4},
  // 沼の獣。leap：跳んでいる間は柵を越え、罠を踏まない　drain：狩人にかみつくと傷がいえる　cloud：まわり全部に効く胞子の広さ
  leech:          {hp:120, atk:13, def:0, look:'leech',  ai:'melee', spd:3.3, r:.42, h:.45, reach:1.15, wind:.55, drain:30, wood:3},
  poison_frog:    {hp:160, atk:17, def:0, look:'frog',   ai:'dash',  spd:3.8, r:.5,  h:.8,  dash:11, reach:1.3, wind:.7, leap:true, wood:5},
  spore_mushroom: {hp:320, atk:22, def:2, look:'shroom', ai:'spore', spd:2.1, r:.55, h:1.25, cloud:3, wind:1.1, heavy:true, wood:9},
};
const MIN_ATTACK_GAP = 3;

// ctx：{T, scene, SPH, V, rnd, clamp, wrapA, addFx, dust, shake, sfx, …}
//  follow()：仲間の画面か　goal(m)：次に向かう相手や場所　victims(m)：攻撃が当たりうる相手　hurt：当てた時
export function createMobs(ctx) {
  const {T, scene, SPH, V, rnd, clamp, wrapA} = ctx;
  const list = [], marks = [];
  const markGeo = new T.CircleGeometry(1, 40).rotateX(-Math.PI/2), ringGeo = new T.RingGeometry(.9, 1, 40).rotateX(-Math.PI/2);
  const markMat = new T.MeshBasicMaterial({color:0xff3020, transparent:true, opacity:.22, depthWrite:false});
  const ringMat = new T.MeshBasicMaterial({color:0xff5030, transparent:true, opacity:.7, depthWrite:false});
  const slimes = createSlimes(ctx), beasts = createBeasts(ctx), ANIM = {slime:slimes.animate, beast:beasts.animate};

  // ---------- 出現 ----------
  let serial = 0;
  function spawn(id, x, z, opts = {}) {
    const d = MOB_DEFS[id], rig = d.look === 'slime' ? slimes.build() : beasts.build(d.look), scale = opts.scale || rnd(.92, 1.08);
    rig.o.traverse(o => { if (o.isMesh) o.castShadow = true; });
    rig.o.scale.setScalar(scale); scene.add(rig.o);
    const hp = Math.round(d.hp*(opts.share || 1));
    const m = {uid:++serial, id, d, rig, J:rig.J, o:rig.o, x, z, yaw:opts.yaw ?? 0, scale, hp, maxHp:hp, state:'chase', t:0, idle:rnd(0, 9), hx:x, ph:rnd(0, 6), aggro:true, cd:rnd(.3, 1.2), alt:d.fly || 0, fallV:0,
      moving:false, speedNow:0, dead:false, hate:0, lane:opts.lane, step:1, side:rnd(-1.6, 1.6)};
    list.push(m); place(m);
    return m;
  }
  const place = m => { m.o.position.set(m.x, m.alt, m.z); m.o.rotation.y = m.yaw; };
  function remove(i) { const m = list[i]; scene.remove(m.o); m.rig.dispose?.(); if (m.mark) m.mark.life = 0; list.splice(i, 1); }
  const clear = () => { while (list.length) remove(0); };
  function mark(x, z, r, life) {
    const g = new T.Group(), fill = new T.Mesh(markGeo, markMat), edge = new T.Mesh(ringGeo, ringMat);
    fill.scale.setScalar(r); edge.scale.setScalar(r); g.add(fill, edge); g.position.set(x, .04, z); scene.add(g);
    const item = {g, life, t:0}; marks.push(item); return item;
  }
  function puff(x, y, z, color, n, size) {
    for (let i = 0; i < n; i++) {
      const mesh = new T.Mesh(SPH, new T.MeshBasicMaterial({color, transparent:true, opacity:.55, depthWrite:false}));
      mesh.position.set(x+rnd(-.4, .4)*size, y+rnd(0, .6)*size, z+rnd(-.4, .4)*size);
      mesh.scale.setScalar(rnd(.2, .45)*size);
      const v = V(rnd(-1, 1), rnd(.2, 1), rnd(-1, 1)).multiplyScalar(size);
      ctx.addFx(mesh, 1.2, (f, dt) => { mesh.position.addScaledVector(v, dt); mesh.scale.multiplyScalar(1+dt*.9); mesh.material.opacity = .55*(1-f.t/f.life); });
    }
  }

  // ---------- 攻撃 ----------
  function hurtAll(m, dmg, kind, inside) {
    let bled = false; // 狩人に当たったか
    for (const p of ctx.victims(m)) if (!p.dead && inside(p) && ctx.hurt(dmg, kind, p.x-m.x, p.z-m.z, p)) bled = true;
    return bled;
  }
  function inFront(m, p) {
    const dx = p.x-m.x, dz = p.z-m.z, d = Math.hypot(dx, dz);
    if (d > m.d.reach*m.scale+.45) return false;
    return d < .6 || (dx*Math.sin(m.yaw)+dz*Math.cos(m.yaw))/d > .45;
  }
  // 飛ぶ獣の高さ（足の先から地面まで）。攻撃の時と息切れの時は低くなるので、近くの武器も届く
  function fly(m, dt) {
    const h = m.d.fly, [to, rate] = {wind:[h+.3, 5], dash:[.3, 7], strike:[.45, 14], hit:[.35, 9], recover:[.45, 4]}[m.state] || [h, 3];
    m.alt += (to-m.alt)*Math.min(1, dt*rate);
  }
  const attacking = state => state === 'wind' || state === 'strike' || state === 'dash';
  function begin(m, state) {
    // 空振りでもひるみでも、次の攻撃まで間をあける
    if (attacking(m.state) && !attacking(state)) m.cd = Math.max(m.cd, MIN_ATTACK_GAP+rnd(0, 1));
    m.state = state; m.t = 0; m.hitDone = false;
  }

  function think(m, dt) {
    const d = m.d, goal = ctx.goal(m), dx = goal.x-m.x, dz = goal.z-m.z, dist = Math.hypot(dx, dz), face = Math.atan2(dx, dz);
    const turn = (a, rate) => { m.yaw += clamp(wrapA(a-m.yaw), -rate*dt, rate*dt); };
    const walk = (speed, dir = m.yaw) => { m.x += Math.sin(dir)*speed*dt; m.z += Math.cos(dir)*speed*dt; m.moving = speed > .05; m.speedNow = speed; };
    m.moving = false; m.speedNow = 0; m.cd -= dt; m.t += dt; m.hate = Math.max(0, m.hate-dt);
    switch (m.state) {
      case 'hit': if (m.t > (d.heavy ? .6 : .32)) begin(m, 'chase'); return;
      case 'recover': turn(face, 2.5); if (m.t > .7) begin(m, 'chase'); return;
      case 'chase': {
        turn(face, d.heavy ? 2.4 : 5.5);
        if (goal.way) { walk(d.spd); return; }
        const aligned = Math.abs(wrapA(face-m.yaw)) < .5;
        // 飛ぶ獣は、次の攻撃まで相手のまわりを回る
        if (d.fly && m.cd > 0 && dist < 5.5) { walk(d.spd*.5, face+(m.side < 0 ? -1 : 1)*(dist < 3.4 ? 2.1 : 1.35)); return; }
        if (d.ai === 'dash') {
          if (d.leap && goal.work?.kind === 'fence' && m.cd <= 0 && aligned) { begin(m, 'wind'); m.dashMode = true; return; } // 柵は跳び越える
          if (dist > 3.2 && dist < 11 && m.cd <= 0 && aligned) { begin(m, 'wind'); m.dashMode = true; }
          else if (dist < 1.6 && m.cd <= 0 && aligned) { begin(m, 'wind'); m.dashMode = false; }
          else if (dist > 1.2) walk(d.spd*(dist > 11 ? 1 : .6));
          return;
        }
        if (d.ai === 'hop') { if (dist < 3.4 && m.cd <= 0) begin(m, 'wind'); else if (dist > .9) walk(d.spd); return; }
        if (d.ai === 'spore') { if (dist < d.cloud*.75 && m.cd <= 0) begin(m, 'wind'); else if (dist > 1) walk(d.spd); return; }
        if (dist < d.reach*m.scale+.25 && m.cd <= 0 && aligned) begin(m, 'wind');
        else if (dist > d.reach*m.scale*.7) walk(d.spd);
        return;
      }
      case 'wind':
        if (d.ai === 'spore') { if (!m.hitDone) { m.hitDone = true; m.mark = mark(m.x, m.z, d.cloud, d.wind+.1); } }
        else if (d.ai !== 'hop') turn(face, 2.2);
        else if (!m.hitDone) { // 構えた最初の1回だけ、ねらう場所と予告を決める
          m.hitDone = true; m.tx = m.x+clamp(dx, -3, 3); m.tz = m.z+clamp(dz, -3, 3); m.mark = mark(m.tx, m.tz, d.slam*m.scale, d.wind+.55);
        }
        if (m.t >= d.wind) { if (d.ai === 'dash' && m.dashMode) { begin(m, 'dash'); m.dashYaw = m.yaw; } else begin(m, 'strike'); }
        return;
      case 'dash': {
        walk(d.dash, m.dashYaw);
        const near = p => Math.hypot(p.x-m.x, p.z-m.z) < (d.r+.55)*m.scale;
        if (!m.hitDone && ctx.victims(m).some(p => !p.dead && near(p))) { m.hitDone = true; hurtAll(m, d.atk*1.25, d.leap ? 'hit' : 'down', near); }
        if (m.t > (d.leap ? .6 : .7)) { if (d.leap) ctx.dust(V(m.x, 0, m.z), 4, .5); begin(m, 'recover'); }
        return;
      }
      case 'strike':
        if (d.ai === 'spore') {
          if (!m.hitDone) { m.hitDone = true; spores(m); hurtAll(m, d.atk, 'hit', p => Math.hypot(p.x-m.x, p.z-m.z) < d.cloud+.3); }
          if (m.t > .6) begin(m, 'recover');
          return;
        }
        if (d.ai === 'hop') {
          m.x += (m.tx-m.x)*Math.min(1, dt*7); m.z += (m.tz-m.z)*Math.min(1, dt*7);
          if (m.t >= .5 && !m.hitDone) { m.hitDone = true; land(m); ctx.shake(.08); hurtAll(m, d.atk, 'hit', p => Math.hypot(p.x-m.x, p.z-m.z) < d.slam*m.scale+.35); }
          if (m.t > .75) begin(m, 'recover');
          return;
        }
        if (m.t < .18) walk(2.4*m.scale); // かみつき・牙：前に少し踏みこむ
        if (!m.hitDone && m.t > .08) { m.hitDone = true; if (hurtAll(m, d.atk, 'hit', p => inFront(m, p)) && d.drain) m.hp = Math.min(m.maxHp, m.hp+d.drain); }
        if (m.t > .45) begin(m, 'recover');
    }
  }
  function land(m) { ctx.dust(V(m.x, 0, m.z), 8, m.d.slam*.5); puff(m.x, .15, m.z, 0x8fe0ec, 6, .7); }

  const spores = m => puff(m.x, .6, m.z, 0xc070b0, 16, 1.6);
  const leaping = m => Boolean(m.d.leap && m.state === 'dash');

  // ---------- 1コマ ----------
  function update(dt, H) {
    for (let i = list.length-1; i >= 0; i--) {
      const m = list[i]; m.idle += dt;
      if (m.dead) {
        m.t += dt;
        if (m.alt > 0) { m.fallV += 9.8*dt; m.alt = Math.max(0, m.alt-m.fallV*dt); if (!m.alt) ctx.dust(V(m.x, 0, m.z), 4, .4); }
        if (m.rig.kind === 'slime') slimes.die(m, dt); else { beasts.die(m); m.o.rotation.z = m.fall*clamp(m.t/.35, 0, 1)*Math.PI/2; }
        m.o.position.y = m.t > 1.6 ? -(m.t-1.6)*.8 : m.alt;
        if (m.t > 3) remove(i);
        continue;
      }
      if (ctx.follow()) follow(m, dt); else think(m, dt);
      if (m.d.fly) fly(m, dt);
      ANIM[m.rig.kind](m, dt);
    }
    for (let i = 0; i < list.length; i++) { // 体の押し合い
      const a = list[i]; if (a.dead) continue;
      for (let j = i+1; j < list.length; j++) {
        const b = list[j]; if (b.dead) continue;
        const dx = b.x-a.x, dz = b.z-a.z, d = Math.hypot(dx, dz), r = a.d.r*a.scale+b.d.r*b.scale;
        if (d < r && d > 1e-4) { const push = (r-d)/2/d; a.x -= dx*push; a.z -= dz*push; b.x += dx*push; b.z += dz*push; }
      }
      if (!H.dead) {
        const dx = H.x-a.x, dz = H.z-a.z, d = Math.hypot(dx, dz), r = a.d.r*a.scale+.35;
        if (d < r && d > 1e-4) { H.x = a.x+dx/d*r; H.z = a.z+dz/d*r; }
      }
      if (!a.d.fly && !leaping(a)) ctx.block(a, a.d.r*a.scale); hold(a, 46, a.d.r*a.scale); place(a);
    }
    for (let i = marks.length-1; i >= 0; i--) {
      const k = marks[i]; k.t += dt;
      k.g.children[0].material.opacity = .14+Math.abs(Math.sin(k.t*8))*.14;
      if (k.t > k.life) { scene.remove(k.g); marks.splice(i, 1); }
    }
  }

  // 狩人の攻撃が当たる球（名前 'mob:番号'）。小さな相手にも当てやすいよう、体の上にもう1つ重ねる
  function spheres() {
    const out = [];
    for (const m of list) if (!m.dead) {
      const r = Math.max(.6, m.d.r*m.scale*1.2), y = m.d.fly ? m.alt+.4*m.scale : Math.max(r*.7, m.d.h*m.scale*.45);
      if (m.d.fly) { out.push(['mob:'+m.uid, V(m.x, y, m.z), r], ['mob:'+m.uid, V(m.x, Math.max(r*.7, y-r), m.z), r*.9]); continue; } // 下からも届くように
      out.push(['mob:'+m.uid, V(m.x, y, m.z), r], ['mob:'+m.uid, V(m.x, y+r*1.1, m.z), r*.9]);
    }
    return out;
  }
  const byUid = uid => list.find(m => m.uid === uid), byPart = name => byUid(Number(name.slice(4)));
  // 戻り値：実際のダメージ。from が狩人なら、しばらくその近くの狩人を追いかける
  function strike(m, amount, from, heavy = true) {
    if (!m || m.dead) return null;
    let dmg = Math.max(1, Math.round(amount*(1-m.d.def*.04))), guarded = false;
    if (m.d.guard && from) { // 硬い正面（左右70度まで）は、ほとんど通らない
      const fx = from.x-m.x, fz = from.z-m.z, d = Math.hypot(fx, fz) || 1;
      if ((fx*Math.sin(m.yaw)+fz*Math.cos(m.yaw))/d > .342) { dmg = Math.max(1, Math.round(dmg*.4)); guarded = true; }
    }
    if (ctx.follow()) { ctx.strike(m, amount, from, heavy); return {dmg, guarded, m}; } // 体力を減らすのはホスト
    m.hp -= dmg; if (from) m.hate = 5;
    if (m.hp <= 0) { fell(m); return {dmg, guarded, killed:true, m}; }
    if (heavy && m.state !== 'dash' && (!m.d.heavy || dmg > m.maxHp*.35)) { begin(m, 'hit'); if (m.mark) m.mark.life = 0; }
    if (from && heavy && !m.d.heavy) { const fx = m.x-from.x, fz = m.z-from.z, d = Math.hypot(fx, fz) || 1; m.x += fx/d*.35; m.z += fz/d*.35; }
    return {dmg, guarded, m};
  }
  function fell(m) { m.dead = true; m.t = 0; m.fall = Math.random() < .5 ? 1 : -1; if (m.mark) m.mark.life = 0; ctx.onKill(m); }

  // ---------- 共闘：様子を小さな数の列で送る ----------
  const STATES = ['hit', 'chase', 'recover', 'wind', 'dash', 'strike'], IDS = Object.keys(MOB_DEFS), r2 = n => Math.round(n*100)/100;
  const pack = () => list.map(m => [m.uid, IDS.indexOf(m.id), r2(m.x), r2(m.z), r2(wrapA(m.yaw)), Math.ceil(m.hp), m.dead ? -1 : STATES.indexOf(m.state), r2(m.t),
    (m.moving ? 1 : 0)+(m.dashMode ? 2 : 0), r2(m.speedNow), r2(m.tx || 0), r2(m.tz || 0), r2(m.scale)]);
  function unpack(rows) {
    const seen = new Set();
    for (const row of rows) {
      if (!Array.isArray(row) || row.length !== 13 || !row.every(Number.isFinite) || !IDS[row[1]]) continue;
      const [uid, id, x, z, yaw, hp, s, t, bits, speed, tx, tz, scale] = row; seen.add(uid);
      let m = byUid(uid);
      if (!m) { if (s < 0) continue; m = spawn(IDS[id], x, z, {scale}); m.uid = uid; m.yaw = yaw; }
      if (m.dead) continue;
      Object.assign(m, {net:{x, z, yaw}, hp, dashMode:Boolean(bits & 2), moving:Boolean(bits & 1), speedNow:speed, tx, tz});
      if (s < 0) { fell(m); continue; }
      const state = STATES[s] || 'chase';
      if (state !== m.state || t < m.t-.25) {
        Object.assign(m, {state, t, hitDone:false});
        if (state === 'wind' && m.d.ai === 'hop') m.mark = mark(tx, tz, m.d.slam*m.scale, Math.max(.1, m.d.wind+.55-t));
        if (state === 'wind' && m.d.ai === 'spore') m.mark = mark(x, z, m.d.cloud, Math.max(.1, m.d.wind+.1-t));
        if (state === 'hit' && m.mark) m.mark.life = 0;
      }
    }
    for (let i = list.length-1; i >= 0; i--) if (!list[i].dead && !seen.has(list[i].uid)) remove(i);
  }
  function follow(m, dt) {
    m.t += dt; if (!m.net) return;
    const far = Math.hypot(m.net.x-m.x, m.net.z-m.z), k = far > 6 ? 1 : 1-Math.exp(-dt*(m.state === 'dash' ? 18 : 11));
    m.x += (m.net.x-m.x)*k; m.z += (m.net.z-m.z)*k; m.yaw += wrapA(m.net.yaw-m.yaw)*k;
    if (m.state === 'strike' && m.d.ai === 'hop' && !m.hitDone && m.t >= .5) { m.hitDone = true; land(m); }
    if (m.state === 'strike' && m.d.ai === 'spore' && !m.hitDone) { m.hitDone = true; spores(m); }
  }
  const alive = () => list.filter(m => !m.dead).length;
  const load = ids => beasts.load(ids.map(id => MOB_DEFS[id].look).filter(look => look !== 'slime'));
  return {list, leaping, load, spawn, clear, update, spheres, strike, byPart, byUid, alive, pack, unpack};
}
