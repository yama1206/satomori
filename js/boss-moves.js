// ===== 暴角獣の攻撃の表 =====
// 10種類。old は形が boss-attacks.js にある攻撃、それ以外はここだけで完結する。
// 時間はすべて動きの時間（秒）。beat＝最初に当たる時、active＝当たる時間の合計、dur＝動きの終わり。
// shape(c) が当たる場所（areas）と体の移動（path）を返す。area の from/until は beat からの秒。
// keys は四つ足の骨の動き。

import {keepPoint} from './arena.js?v=0.2.0';

const X = v => [v, 0, 0];
const legs = (f, fl, b, bl) => ({fUL:X(f), fUR:X(f), fLL:X(fl), fLR:X(fl), bUL:X(b), bUR:X(b), bLL:X(bl), bLR:X(bl)});
const DIG = {neck:X(.72), head:X(.3), ...legs(-.2, .4, .05, .15), _r:[-.16, 0, .07]};
const TOSS = {neck:X(-.55), head:X(-.38), _r:[.06, .25, -.2]};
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
const through = (c, over) => c.beyond(c.target, over);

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
