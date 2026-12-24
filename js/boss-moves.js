// ===== 大型獣の攻撃の表 =====
// 1体につき10種類。old は形が boss-attacks.js にある攻撃、それ以外はここだけで完結する。
// 時間はすべて動きの時間（秒）。beat＝最初に当たる時、active＝当たる時間の合計、dur＝動きの終わり。
// shape(c) が当たる場所（areas）と体の移動（path）を返す。area の from/until は beat からの秒。
// keys は四つ足の骨の動き。

import {keepPoint} from './arena.js?v=0.8.0';

const X = v => [v, 0, 0];
const legs = (f, fl, b, bl) => ({fUL:X(f), fUR:X(f), fLL:X(fl), fLR:X(fl), bUL:X(b), bUR:X(b), bLL:X(bl), bLR:X(bl)});
const REAR = {neck:X(-.35), head:X(.15), jaw:X(.45), ...legs(-.9, 1.25, .6, -.1), tail1:X(-.3), _r:[0, 0, -.6]};
const INHALE = {neck:X(-.4), head:X(-.2), jaw:X(.2), _r:[.02, -.35, -.12]};
const CROUCH = {neck:X(.2), ...legs(-.28, .42, .4, .3), _r:[-.25, 0, .03]};
const LAND = {neck:X(.34), ...legs(.15, .12, .1, .15), _r:[-.2, 0, .06]};
const AIR = (h, pitch = -.1) => ({...legs(-.6, .7, .6, -.1), tail1:X(-.2), _r:[h, 0, pitch]});
const GAPE = {neck:X(-.25), head:X(-.15), jaw:X(.8), _r:[-.1, -.3, -.04]};
const SNAP = {neck:X(.16), head:X(.1), jaw:X(.02), ...legs(-.25, .1, .3, 0), _r:[-.08, .45, .05]};
const DIG = {neck:X(.72), head:X(.3), ...legs(-.2, .4, .05, .15), _r:[-.16, 0, .07]};
const TOSS = {neck:X(-.55), head:X(-.38), _r:[.06, .25, -.2]};
const COIL = {neck:[.1, -.35, 0], tail1:[.1, .75, 0], tail2:[0, .45, 0], ...legs(-.1, .25, .15, .25), _r:[-.18, 0, 0]};
const WHIRL = {neck:[.1, .4, 0], tail1:[.1, -.6, 0], tail2:[0, -.45, 0], ...legs(-.1, .25, .15, .25), _r:[-.16, 0, 0]};
const claw = s => {
  const side = s > 0 ? 'L' : 'R';
  return [
    {['fU'+side]:[-1.2, 0, .25*s], ['fL'+side]:X(.5), neck:[-.1, .35*s, 0], jaw:X(.35), _r:[.04, -.15, -.2]},
    {['fU'+side]:[.25, 0, -.3*s], ['fL'+side]:X(.1), neck:[.16, -.35*s, 0], jaw:X(.1), _r:[-.1, .4, .06]}];
};
// 続けて跳ぶ：[踏み切り, 着地] の並び
const jumps = (list, h, end, pitch) => [[0, {}], ...list.flatMap(([up, down], i) => [
  [i ? up : up*.8, CROUCH], [(up+down)/2, AIR(h, pitch), 'out'], [down, LAND, 'in2']]), [list.at(-1)[1]+.25, LAND], [end, {}]];
const bites = (times, end) => [[0, {}], ...times.flatMap(t => [[t-.18, GAPE, 'out'], [t, SNAP, 'in2']]), [times.at(-1)+.2, SNAP], [end, {}]];
const hold = (a, t1, b, t2, t3, end) => [[0, {}], [t1, a, 'out'], [t2, b, 'in2'], [t3, b], [end, {}]];

const front = {face:'front'}, around = {face:'any'}, behind = {face:'back'};
const old = (id, near, far, w = 3, more = front) => ({id, old:true, near, far, w, ...more});

// ----- 同じ種類の攻撃の形 -----
const rush = (points, times, radius) => c => {
  const stops = [c.here, ...points(c)], path = [], areas = [];
  times.forEach(([a, b], i) => {
    const p = stops[i], q = stops[i+1], yaw = Math.atan2(q.x-p.x, q.z-p.z);
    path.push({a, b, x0:p.x, z0:p.z, x1:q.x, z1:q.z, yaw});
    areas.push(c.lane(p, q, radius, a, b));
  });
  return {path, areas};
};
// 撃ち出す物：標的のまわりへ山なりに飛び、落ちた所に当たる
const shots = (offsets, radius, beat, gap, height) => c => ({areas:offsets.map(([side, ahead], i) => ({
  ...c.circle(c.near(side, ahead), radius, beat+gap*i, beat+gap*i+.2), shot:{...c.front(1.9), y:height, flight:.55}}))});
const wave = (outer, t0, t1) => c => ({areas:[c.ring(c.here, 1.6, outer, .45, t0, t1)]});
const dropOn = (a, b, radius, short = 0) => c => {
  const to = c.beyond(c.target, -short);
  return {path:[{a, b, x0:c.here.x, z0:c.here.z, ...c.end(to), ease:true}], areas:[c.circle(c.target, radius, b, b+.22)]};
};
const fan = (angles, length, radius, t0, t1) => c => ({areas:angles.map(a => c.lane(c.front(2, 0, a), c.front(length, 0, a), radius, t0, t1))});
const through = (c, over) => c.beyond(c.target, over);

// 横へ回り込んでから標的へ飛び込む
const flank = (side, ahead, hop, strike, radius, over) => c => {
  const s = c.random() < .5 ? -1 : 1, p = c.near(side*s, ahead), q = c.target, yaw = Math.atan2(q.x-p.x, q.z-p.z);
  const e = {x:q.x+Math.sin(yaw)*over, z:q.z+Math.cos(yaw)*over};
  return {
    path:[{a:hop[0], b:hop[1], x0:c.here.x, z0:c.here.z, ...c.end(p), ease:true},
      {a:strike[0], b:strike[1], x0:p.x, z0:p.z, ...c.end(e), yaw}],
    areas:[c.lane(p, over > 0 ? e : q, radius, strike[0], strike[1])]};
};

export const MOVES = {
  meadow_bull:[
    old('stomp',0,6.2), old('butt',0,6.2), old('headLift',0,8.6), old('leapSlam',0,6,2,around), old('shockFan',3,12.5),
    old('cprep',6,30,4), old('rearKick',0,7.4,7,behind), old('sideCheck',0,6.8,6,{face:'side'}),
    {id:'returnRush', label:'折り返し突進', near:8, far:24, w:3, ...front, damage:40, beat:.95, active:1.95, dur:3.5, fx:'rush', gallop:[[.95,1.7],[2.15,2.9]],
      shape:rush(c => [through(c, 6), c.here], [[.95,1.7],[2.15,2.9]], 1.85),
      keys:[[0,{}],[.4,DIG,'out'],[.9,{...DIG,_r:[-.2,-.3,.06]}],[2.9,DIG],[3.5,{}]]},
    {id:'rockToss', label:'大地えぐり', near:7, far:24, w:3, ...front, damage:34, beat:1.3, active:.65, dur:2.1, fx:'rock',
      shape:shots([[0,0],[-3.4,.6],[3.4,.6]], 1.75, 1.3, .2, 1.4), keys:hold(DIG, .5, TOSS, .78, 1.1, 2.1)},
  ],
  wolf:[
    old('stomp',0,6.4), old('butt',0,6.4), old('cprep',6,13,4),
    {id:'clawPair', label:'両爪の引っかき', near:0, far:6.4, w:4, ...front, damage:30, beat:.62, active:.7, dur:1.8, fx:'slash',
      shape:c => ({path:[c.step(.52,.7,1), c.step(1.0,1.2,1.3)], areas:[c.circle(c.front(3.4,1.1),2,.62,.82), c.circle(c.front(4.5,-1.1),2,1.12,1.32)]}),
      keys:[[0,{}],[.42,claw(1)[0],'out'],[.64,claw(1)[1],'in2'],[.94,claw(-1)[0],'out'],[1.14,claw(-1)[1],'in2'],[1.35,claw(-1)[1]],[1.8,{}]]},
    {id:'biteCombo', label:'三連かみつき', near:0, far:8.5, w:4, ...front, damage:32, beat:.6, active:1.1, dur:2.3, fx:'slash',
      shape:c => ({path:[c.step(.48,.62,1.5), c.step(.93,1.07,1.7), c.step(1.38,1.52,2)],
        areas:[c.circle(c.front(4.1),1.6,.6,.76), c.circle(c.front(5.8),1.6,1.05,1.21), c.circle(c.front(7.8),1.9,1.5,1.7)]}),
      keys:bites([.6,1.05,1.5], 2.3)},
    {id:'tailSpin', label:'回転なぎ払い', near:0, far:5.2, w:3, ...around, damage:34, beat:.62, active:.45, dur:1.6, fx:'slash', spin:[.55,1.07,1],
      shape:c => ({areas:[c.circle(c.here,4.3,.62,1.07)]}), keys:[[0,{}],[.45,COIL,'out'],[.68,WHIRL],[1.05,WHIRL],[1.6,{}]]},
    {id:'backPounce', label:'飛び退き強襲', near:0, far:7, w:3, ...front, damage:40, beat:1.6, active:.22, dur:2.4, fx:'quake',
      shape:c => {
        const back = c.front(-6);
        return {path:[{a:.25,b:.65,x0:c.here.x,z0:c.here.z,...c.end(back),ease:true},
          {a:1.15,b:1.6,x0:back.x,z0:back.z,...c.end(c.beyond(c.target,-1.2)),ease:true}], areas:[c.circle(c.target,2.7,1.6,1.82)]};
      },
      keys:jumps([[.25,.65],[1.15,1.6]], 1.1, 2.4)},
    {id:'flankBite', label:'回り込みかみつき', near:4, far:13, w:3, ...front, damage:35, beat:1.22, active:.3, dur:2.1, fx:'slash',
      shape:flank(5, 1, [.3,.78], [1.22,1.52], 1.7, -1.2),
      keys:[[0,{}],[.28,CROUCH],[.54,AIR(.7),'out'],[.78,CROUCH,'in2'],[1.1,GAPE,'out'],[1.4,SNAP,'in2'],[1.6,SNAP],[2.1,{}]]},
    {id:'howlWave', label:'遠吠えの衝撃波（転がって抜ける）', near:0, far:12, w:2, ...around, damage:28, beat:1.1, active:.95, dur:2.6, fx:'howl',
      shape:wave(11, 1.1, 2.05), keys:[[0,{}],[.5,{neck:X(.4),_r:[-.15,0,.04]},'out'],[1.0,{neck:X(-1.05),head:X(-.6),jaw:X(.8),_r:[-.1,0,-.12]},'out2'],
        [2.0,{neck:X(-1),head:X(-.55),jaw:X(.8),_r:[-.1,0,-.12]}],[2.6,{}]]},
    {id:'crossRush', label:'疾風の三連駆け', rage:true, near:5, far:20, w:5, ...front, damage:36, beat:.85, active:2.1, dur:3.7, fx:'rush', gallop:[[.85,1.3],[1.65,2.1],[2.5,2.95]],
      shape:rush(c => [through(c, 6), c.near(6,-3), c.near(-6,2)], [[.85,1.3],[1.65,2.1],[2.5,2.95]], 1.5),
      keys:[[0,{}],[.4,CROUCH,'out'],[.8,CROUCH],[2.95,LAND],[3.7,{}]]},
  ],
  swamp_croc:[
    old('crocBite',0,8,4), old('crocSweep',0,7.5,7,behind),
    {id:'doubleBite', label:'二連かみつき', near:0, far:9, w:3, ...front, damage:36, beat:.65, active:.75, dur:2, fx:'slash',
      shape:c => ({path:[c.step(.52,.67,1.6), c.step(1.1,1.27,2)], areas:[c.circle(c.front(5),1.7,.65,.83), c.circle(c.front(7),1.9,1.22,1.4)]}), keys:bites([.65,1.22], 2)},
    {id:'deathRoll', label:'回転かみつき', near:3, far:12, w:3, ...front, damage:45, beat:.9, active:.75, dur:2.4, fx:'mudrush', roll:[.85,1.65,2],
      shape:c => {
        const to = c.front(Math.min(11, c.d+2.5));
        return {path:[{a:.9,b:1.65,x0:c.here.x,z0:c.here.z,...c.end(to)}], areas:[c.lane(c.front(2.6),c.beyond(to,2.6),1.7,.9,1.65)]};
      },
      keys:[[0,{}],[.5,GAPE,'out'],[.85,{...SNAP,...legs(.5,.2,.5,.2)},'in2'],[1.65,{...SNAP,...legs(.5,.2,.5,.2)}],[2.4,{}]]},
    {id:'bellySlide', label:'腹すべり突進', near:8, far:26, w:4, ...front, damage:40, beat:1, active:.95, dur:2.8, fx:'mudrush',
      shape:c => {
        const to = c.front(Math.min(22, Math.max(12, c.d+5)));
        return {path:[{a:1,b:1.95,x0:c.here.x,z0:c.here.z,...c.end(to)}], areas:[c.lane(c.here,to,2,1,1.95)]};
      },
      keys:[[0,{}],[.5,{...CROUCH,_r:[-.1,-.5,0]},'out'],[.95,{...CROUCH,jaw:X(.3),_r:[-.1,-.6,0]}],[1.1,{...legs(.9,.1,.9,.1),jaw:X(.15),_r:[-.16,.2,0]},'in2'],
        [1.95,{...legs(.9,.1,.9,.1),jaw:X(.15),_r:[-.16,.1,0]}],[2.8,{}]]},
    {id:'tailSlam', label:'尻尾たたきつけ', near:0, far:8, w:6, ...behind, damage:42, beat:.95, active:.24, dur:1.9, fx:'quake',
      shape:c => ({areas:[c.lane(c.front(-3),c.front(-5.6),1.6,.95,1.19)]}),
      keys:[[0,{}],[.65,{neck:X(.2),tail1:X(.95),tail2:X(.5),_r:[-.05,0,.05]},'out'],[.8,{neck:X(.2),tail1:X(1.05),tail2:X(.6),_r:[-.05,0,.05]}],
        [.95,{tail1:X(-.06),_r:[.05,0,0]},'in2'],[1.3,{tail1:X(-.04)}],[1.9,{}]]},
    {id:'tailCyclone', label:'尻尾大回転', near:0, far:7, w:3, ...around, damage:38, beat:.75, active:.6, dur:2, fx:'mudrush', spin:[.65,1.35,1],
      shape:c => ({areas:[c.circle(c.here,5.4,.75,1.35)]}), keys:[[0,{}],[.55,COIL,'out'],[.8,WHIRL],[1.35,WHIRL],[2,{}]]},
    {id:'waterJet', label:'水鉄砲', near:6, far:22, w:4, ...front, damage:34, beat:1, active:.6, dur:2.2, fx:'water',
      shape:c => ({areas:[c.lane(c.front(2.8),c.front(21),1.1,1,1.6)]}), keys:hold(INHALE, .7, {neck:X(-.22), jaw:X(.55), _r:[0,.2,-.04]}, .97, 1.65, 2.2)},
    {id:'leapBite', label:'飛びかかり', near:5, far:13, w:3, ...front, damage:42, beat:1.15, active:.24, dur:2.2, fx:'quake', shape:dropOn(.6,1.15,2.6,2.6),
      keys:[[0,{}],[.5,CROUCH,'out'],[.85,{...AIR(1.2,-.12),jaw:X(.9),neck:X(-.2)},'out'],[1.15,{...LAND,jaw:X(.02)},'in2'],[1.5,LAND],[2.2,{}]]},
    {id:'mudWave', label:'泥の大波', rage:true, near:4, far:20, w:5, ...front, damage:38, beat:1.2, active:1.1, dur:2.8, fx:'mudwave',
      shape:fan([-.5,0,.5], 19, 1.75, 1.2, 2.3), keys:[[0,{}],[.6,{...REAR,tail1:X(.55)},'out'],[1.0,{...REAR,tail1:X(.55)}],[1.2,LAND,'in2'],[1.9,LAND],[2.8,{}]]},
  ],
};

export const moveOf = (boss, id) => {
  const move = MOVES[boss]?.find(entry => entry.id === id);
  return move && !move.old ? move : null;
};

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t*t*(3-2*t);
const ARENA = 45;

// 次に何をするか。最近使った3つは選ばない
export function chooseMove(boss, {distance, angle, recent = [], rage = false, poison = 0, random = Math.random}) {
  const turn = Math.abs(angle);
  const fits = MOVES[boss].filter(m => distance >= m.near && distance <= m.far && (rage || !m.rage) && !(m.poison && poison > 0) &&
    (m.face === 'any' || (m.face === 'front' ? turn <= .55 : m.face === 'side' ? turn > .72 && turn < 2.3 : turn > 1.95)));
  const fresh = fits.filter(m => !recent.slice(-3).includes(m.id));
  if (!fresh.length) return turn > .55 ? 'turn' : distance > 4.5 ? 'walk' : fits.find(m => m.id !== recent.at(-1))?.id || 'walk';
  // 横を向いたままなら、まわりへの攻撃ばかりにならないよう、向き直ることもある
  const extra = turn > .55 ? ['turn', 4] : ['walk', distance > 12 ? 4 : 0];
  let roll = random()*fresh.reduce((sum, m) => sum+m.w, extra[1]);
  for (const m of fresh) if ((roll -= m.w) < 0) return m.id;
  return extra[0];
}

export function planMove(move, boss, player, random = Math.random) {
  const speed = boss.rage ? 1.2 : 1, dx = player.x-boss.x, dz = player.z-boss.z, d = Math.hypot(dx, dz);
  const aim = d > .001 ? Math.atan2(dx, dz) : boss.yaw;
  const yaw = move.face === 'back' || move.spin ? boss.yaw : aim;
  const keep = p => keepPoint(boss, p, ARENA);
  const here = {x:boss.x, z:boss.z}, target = keep({x:player.x, z:player.z}), s = v => (v-move.beat)/speed;
  const c = {
    here, target, d, random,
    // 前後・左右（左が＋）・角度ちがい
    front:(f, side = 0, turn = 0) => keep({x:here.x+Math.sin(yaw+turn)*f+Math.cos(yaw)*side, z:here.z+Math.cos(yaw+turn)*f-Math.sin(yaw)*side}),
    toward:f => keep({x:here.x+Math.sin(aim)*Math.min(f, d), z:here.z+Math.cos(aim)*Math.min(f, d)}),
    beyond:(p, f) => keep({x:p.x+Math.sin(aim)*f, z:p.z+Math.cos(aim)*f}),
    near:(side, ahead) => keep({x:target.x+Math.cos(aim)*side+Math.sin(aim)*ahead, z:target.z-Math.sin(aim)*side+Math.cos(aim)*ahead}),
    end:p => ({x1:p.x, z1:p.z}),
    circle:(p, radius, a, b) => ({kind:'circle', x:p.x, z:p.z, radius, from:s(a), until:s(b)}),
    lane:(p, q, radius, a, b) => ({kind:'lane', x:p.x, z:p.z, endX:q.x, endZ:q.z, radius, from:s(a), until:s(b)}),
    ring:(p, inner, radius, width, a, b) => ({kind:'ring', x:p.x, z:p.z, inner, radius, width, from:s(a), until:s(b)}),
  };
  let walked = 0;
  c.step = (a, b, n) => {
    const p = c.front(walked), q = c.front(walked += n);
    return {a, b, x0:p.x, z0:p.z, x1:q.x, z1:q.z, ease:true};
  };
  const {areas, path = []} = move.shape(c), windup = move.beat/speed, active = move.active/speed;
  return {attackId:move.id, label:move.label, kind:move.kind || 'down', damage:move.damage, yaw, fromYaw:boss.yaw, animationSpeed:speed, fx:move.fx,
    windup, active, recovery:Math.max(.3, move.dur/speed-windup-active), ...(move.interval ? {interval:move.interval} : {}),
    areas, path, startX:boss.x, startZ:boss.z};
}

const through01 = (t, [a, b]) => clamp((t-a)/(b-a), 0, 1);
export const spinAt = (move, t) => move?.spin ? ease(through01(t, move.spin))*move.spin[2]*Math.PI*2 : 0;
export const rollAt = (move, t) => move?.roll ? through01(t, move.roll)*move.roll[2]*Math.PI*2 : 0;
export const gallopAt = (move, t) => move?.gallop?.some(([a, b]) => t >= a && t <= b) || false;

// その時の体の位置と向き（t は動きの時間）。向きの違う移動の前には、先に向き直る
const TURN = .2;
export function placeAt(attack, move, t) {
  let x = attack.startX, z = attack.startZ, yaw = attack.yaw, before = attack.fromYaw, since = 0;
  for (const p of attack.path) {
    if (p.yaw !== undefined && t >= p.a-TURN && Math.abs(wrap(p.yaw-yaw)) > .01) { before = yaw; yaw = p.yaw; since = p.a-TURN; }
    if (t < p.a) break;
    const k = through01(t, [p.a, p.b]), q = p.ease ? ease(k) : k;
    x = p.x0+(p.x1-p.x0)*q; z = p.z0+(p.z1-p.z0)*q;
  }
  return {x, z, yaw:before+wrap(yaw-before)*ease(clamp((t-since)/TURN, 0, 1))+spinAt(move, t)};
}
