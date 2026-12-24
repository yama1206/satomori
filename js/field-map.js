// ===== 守りの場の形 =====
// 里の門から道が2〜3本のび、東の獣の口につながる。形は決まった種から作るので、いつも同じになる。
// 座標は x が東、z が南。戦いの計算は高さ0の平らな地面のまま。
import {clamp, seeded} from './stage-kit.js?v=0.7.0';

export const TILE = 2.2; // もんだんの1マスを何mにするか
const STEP = 2.5;        // 段1つ分の高さ（見た目だけ）

// areas: x,y 中心 / rx,ry 広さ（マス） / up 高さの段。links: 道。rocks: [左上x,左上y,大きさ]。scatter: ばらまく岩と木
// gate の所が、守る「里の門」（東を向く）。lanes は、獣が森の口から里の前までたどるエリアの順
const MAPS = {
  meadow:{W:66, H:46, seed:707, trail:1.4, path:[2.1, 2.3], bend:2,
  areas:[
    {x:12, y:23, rx:9.5, ry:9, up:0, kind:'start', name:'里の門前'},
    {x:31, y:11, rx:7, ry:5, up:0, name:'北の辻'},
    {x:31, y:35, rx:7, ry:5, up:0, name:'南の辻'},
    {x:35, y:23, rx:6.5, ry:4.5, up:0, name:'中の原'},
    {x:56, y:11, rx:5.5, ry:5, up:0, name:'北の森口'},
    {x:56, y:35, rx:5.5, ry:5, up:0, name:'南の森口'},
  ],
  links:[[0,1],[0,2],[1,4],[2,5],[1,3],[2,3]], lanes:[[4,1,0],[5,2,0]],
  rocks:[[34,8,1],[27,37,1],[37.5,21,1]],
  scatter:[{n:3, kind:'tree', areas:[3]}, {n:2, kind:'rock', areas:[1,2]}],
  tall:[[3,8],[1,3],[2,3]], flowers:[[3,4],[0,3]],
  gate:[5.6,23], bones:[[58,33]]},
  // 小川で東西に分かれ、2本の橋だけでつながる。3本目の道（南の獣道）は橋を通らず、里のすぐ南へ出る
  forest:{W:68, H:54, seed:811, trail:1.3, path:[2.2, 2.4], bend:1.4,
    areas:[
      {x:12, y:25, rx:9.5, ry:9, up:0, kind:'start', name:'里の裏門'},
      {x:29, y:12, rx:7, ry:5.5, up:0, name:'北の橋詰'},
      {x:29, y:38, rx:7, ry:5.5, up:0, name:'南の橋詰'},
      {x:49, y:12, rx:6.5, ry:5, up:0, name:'北の対岸'},
      {x:49, y:38, rx:6.5, ry:5, up:0, name:'南の対岸'},
      {x:62, y:25, rx:5.5, ry:6, up:0, name:'古木の森口'},
      {x:15, y:48, rx:5.5, ry:4.5, up:0, name:'南の獣道'},
    ],
    links:[[0,1],[0,2],[1,3],[2,4],[3,5],[4,5],[1,2],[0,6]], lanes:[[5,3,1,0],[5,4,2,0],[6,0]],
    creek:[[42,-24],[41,-3],[39,12],[42,25],[39,38],[41,54],[40,78]], creekWide:1.8, bridges:[[1,3],[2,4]], bridgeWide:1.45,
    rocks:[[31,8.5,1],[50,41,1]], pillars:[[24.5,8.8],[33.6,8.8]], treeSize:1.15,
    scatter:[{n:2, kind:'tree', areas:[3,4]}, {n:2, kind:'rock', areas:[1,2]}],
    tall:[[3,4],[4,4],[2,3]], flowers:[], caps:[[23,36],[53,9],[45,41],[17,51],[6,31]],
    gate:[5.6,25], bones:[[64,28]]},
  // 水に囲まれた平らな島々（水面をまっすぐにするため、段は付けない）。北と南の岸の道に、まん中の泥地を抜ける3本目が加わる
  swamp:{W:70, H:52, seed:923, trail:1.4, path:[2.2, 2.5], bend:1.8,
    areas:[
      {x:12, y:26, rx:9.5, ry:9, up:0, kind:'start', name:'里の水門前'},
      {x:32, y:11, rx:7.5, ry:5.5, up:0, name:'北の葦原'},
      {x:32, y:41, rx:7.5, ry:5.5, up:0, name:'南の葦原'},
      {x:36, y:26, rx:7, ry:5, up:0, name:'底なしの泥地'},
      {x:58, y:11, rx:5.5, ry:5, up:0, name:'北の沼口'},
      {x:58, y:41, rx:5.5, ry:5, up:0, name:'南の沼口'},
      {x:62, y:26, rx:5.5, ry:4.5, up:0, name:'霧の沼口'},
    ],
    links:[[0,1],[0,2],[0,3],[1,4],[2,5],[3,6],[1,3],[2,3]], lanes:[[4,1,0],[5,2,0],[6,3,0]],
    rocks:[[35,7,1],[28,43.5,1]], pools:[[36.5,13.6,2.6],[34.5,43.6,2.3],[36,22.4,2.5],[39.5,29,2.2]], logs:[[33,29.6,1.3]],
    scatter:[], mud:[[[30,24.5],[37,26],[43,27]]], tall:[[1,4],[2,4],[3,2]], flowers:[], caps:[[27,8],[37,44],[31,28],[60,29],[60,8]],
    gate:[5.6,26], bones:[[60,38]]},
};


// 線分までの距離
function toSegment(x, z, a, b) {
  const dx = b.x-a.x, dz = b.z-a.z, t = clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz || 1), 0, 1);
  return Math.hypot(x-a.x-dx*t, z-a.z-dz*t);
}
// だ円の内側なら正、外なら負の、ふちまでのおよその距離
function inOval(x, z, {x:cx, z:cz, rx, rz, box}) {
  if (box) return Math.min(rx-Math.abs(x-cx), rz-Math.abs(z-cz)); // 四角い部屋
  const u = x-cx, v = z-cz, k0 = Math.hypot(u/rx, v/rz), k1 = Math.hypot(u/rx/rx, v/rz/rz);
  return k1 > 1e-6 ? -k0*(k0-1)/k1 : Math.min(rx, rz);
}
const toLine = (x, z, points) => { let d = 1e9; for (let i = 1; i < points.length; i++) d = Math.min(d, toSegment(x, z, points[i-1], points[i])); return d; };

// 点と点の間をなめらかな曲線でつなぐ
function smooth(p, cuts = 6) {
  const out = [];
  for (let i = 0; i+1 < p.length; i++) for (let k = 0; k < cuts; k++) {
    const a = p[Math.max(0, i-1)], b = p[i], c = p[i+1], d = p[Math.min(p.length-1, i+2)], t = k/cuts;
    const f = n => .5*(2*b[n]+(c[n]-a[n])*t+(2*a[n]-5*b[n]+4*c[n]-d[n])*t*t+(3*b[n]-a[n]-3*c[n]+d[n])*t*t*t);
    out.push({x:f('x'), z:f('z')});
  }
  return [...out, p[p.length-1]];
}

export const GATE_HALF = 2.8; // 門の幅の半分
export function createField(id) {
  const map = MAPS[id];
  const random = seeded(map.seed), rnd = (a, b) => a+random()*(b-a);
  const X = tx => (tx-map.W/2)*TILE, Z = ty => (ty-map.H/2)*TILE, at = ([tx, ty]) => ({x:X(tx), z:Z(ty)});
  const areas = map.areas.map((a, i) => ({i, x:X(a.x), z:Z(a.y), rx:a.rx*TILE, rz:a.ry*TILE, up:a.up, kind:a.kind || 'area', name:a.name, box:map.rooms}));
  const [start] = areas;
  // 入口から近い順に番号を付ける
  const next = areas.map(() => []), order = [0];
  for (const [i, j] of map.links) { next[i].push(j); next[j].push(i); }
  for (const i of order) for (const j of next[i]) if (!order.includes(j)) order.push(j);
  order.forEach((i, n) => { areas[i].n = n+1; areas[i].next = next[i]; });

  const roads = map.links.map(([i, j]) => { // 少し曲げた道
    const a = areas[i], b = areas[j], len = Math.hypot(b.x-a.x, b.z-a.z), bend = map.bend ? rnd(-map.bend, map.bend)*TILE : 0;
    const wide = rnd(...map.path)*TILE, points = [];
    for (let k = 0; k <= 10; k++) { const t = k/10, o = Math.sin(t*Math.PI)*bend; points.push({x:a.x+(b.x-a.x)*t-(b.z-a.z)/len*o, z:a.z+(b.z-a.z)*t+(b.x-a.x)/len*o}); }
    return {points, wide};
  });
  const brook = map.brook?.map(at), creek = map.creek && smooth(map.creek.map(at)), creek2 = map.creek2 && smooth(map.creek2.map(at)), toCreek = (x, z) => Math.min(toLine(x, z, creek), creek2 ? toLine(x, z, creek2) : 1e9), creekWide = (map.creekWide || 0)*TILE;
  // 橋：道と小川が交わる所。turn は渡る向き
  // 浅瀬（ford）も橋と同じように、川を歩いてわたれる幅だけ通す
  const bridges = [...(map.bridges || []), ...(map.fords || [])].map(([i, j]) => {
    const line = smooth(roads[map.links.findIndex(l => l[0] === i && l[1] === j)].points); let k = 1;
    for (let n = 1; n < line.length-1; n++) if (toCreek(line[n].x, line[n].z) < toCreek(line[k].x, line[k].z)) k = n;
    return {x:line[k].x, z:line[k].z, turn:Math.atan2(line[k+1].x-line[k-1].x, line[k+1].z-line[k-1].z), ford:!!map.fords, wide:(map.bridgeWide || map.fordWide)*TILE, long:creekWide+3};
  });

  const basin = map.basin && {...at([map.basin.x, map.basin.y]), rx:map.basin.rx*TILE, rz:map.basin.ry*TILE};

  // ---------- 通れる所の地図：1mごとに、いちばん近い壁までの距離（壁の中は負）・道までの距離・河原までの距離 ----------
  const MARGIN = 46, nx = Math.ceil(map.W*TILE)+MARGIN*2+1, nz = Math.ceil(map.H*TILE)+MARGIN*2+1, x0 = -(nx-1)/2, z0 = -(nz-1)/2;
  const open = new Float32Array(nx*nz), trail = new Float32Array(nx*nz), stones = new Float32Array(nx*nz).fill(1e6), dry = creek ? new Float32Array(nx*nz) : open, stream = creek && new Float32Array(nx*nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0+i, z = z0+j, k = j*nx+i;
    let d = -1e9, t = 1e9;
    for (const a of areas) d = Math.max(d, inOval(x, z, a));
    for (const road of roads) { const far = toLine(x, z, road.points); t = Math.min(t, far); d = Math.max(d, road.wide-far); }
    open[k] = map.rooms ? d : d+1.1*Math.sin(x*.21+z*.13)+.8*Math.sin(z*.33-x*.17+2)-.4; trail[k] = t; if (brook) stones[k] = toLine(x, z, brook);
    if (creek) { // 小川で道を切り、橋の幅だけ通す
      dry[k] = open[k]; stream[k] = toCreek(x, z); if (basin) stream[k] = Math.min(stream[k], creekWide-inOval(x, z, basin)); let cut = stream[k]-creekWide;
      if (cut < 12) for (const b of bridges) { const u = x-b.x, v = z-b.z, s = Math.sin(b.turn), c = Math.cos(b.turn); cut = Math.max(cut, Math.min(b.wide-Math.abs(u*c-v*s), b.long+4-Math.abs(u*s+v*c))); }
      open[k] = Math.min(open[k], cut);
    }
  }
  const read = list => (x, z) => {
    const u = clamp(x-x0, 0, nx-1.001), v = clamp(z-z0, 0, nz-1.001), i = u|0, j = v|0, a = u-i, b = v-j, k = j*nx+i;
    return (list[k]*(1-a)+list[k+1]*a)*(1-b)+(list[k+nx]*(1-a)+list[k+nx+1]*a)*b;
  };
  const land = read(open); // 岩や木を数えない、壁までの距離

  // ---------- 岩と木 ----------
  const solids = [];
  for (const [tx, ty, k] of map.rocks) solids.push({kind:'rock', ...at([tx+k/2, ty+k/2]), r:k*TILE*.5, big:true});
  for (const [tx, ty, r] of map.pools || []) solids.push({kind:'pool', ...at([tx, ty]), r});
  for (const [tx, ty] of map.pillars || []) solids.push({kind:'pillar', ...at([tx, ty]), r:1.6, tall:5});
  if (map.tower) solids.push({kind:'tower', ...at(map.tower), r:2.2});
  for (const [tx, ty, turn] of map.logs || []) { const p = at([tx, ty]); solids.push({kind:'log', ...p, r:1, turn}); for (const s of [-3.4, -1.7, 1.7, 3.4]) solids.push({kind:'part', x:p.x+Math.sin(turn)*s, z:p.z+Math.cos(turn)*s, r:.9}); }
  for (const s of map.scatter) {
    const pool = s.areas ? s.areas.map(i => areas[i]) : areas.slice(1);
    for (let n = 0, tries = 0; n < s.n && tries < s.n*60; tries++) {
      const r = s.kind === 'tree' ? map.treeSize || .75 : s.kind === 'pool' ? rnd(2.1, 3.3) : 1.25, a = pool[Math.floor(random()*pool.length)], turn = random()*Math.PI*2, far = Math.sqrt(random());
      const x = a.x+Math.cos(turn)*a.rx*far, z = a.z+Math.sin(turn)*a.rz*far;
      // エリアの真ん中は空けておく。壁やほかの物とは、ボスが通れるだけ離す
      if (Math.hypot(x-a.x, z-a.z) < 9 || land(x, z) < r+5 || solids.some(o => Math.hypot(o.x-x, o.z-z) < o.r+r+5)) continue;
      solids.push({kind:s.kind, x, z, r}); n++;
    }
  }
  // 里の門と塀：この線より西へは入れない
  const gate = at(map.gate), wall = gate.x+.7;
  // p にいちばん近い、門の前の点
  const gatePoint = p => ({x:wall, z:clamp(p.z, gate.z-GATE_HALF, gate.z+GATE_HALF)});

  const room = (x, z) => { let d = Math.min(land(x, z), x-wall); for (const o of solids) { const far = Math.hypot(x-o.x, z-o.z)-o.r; if (far < d) d = far; } return d; };
  // 体（太さ body）を、通れる所まで押し戻す
  function push(o, body) {
    for (let n = 0; n < 4; n++) {
      const d = room(o.x, o.z); if (d >= body) return;
      let gx = room(o.x+.3, o.z)-room(o.x-.3, o.z), gz = room(o.x, o.z+.3)-room(o.x, o.z-.3); const g = Math.hypot(gx, gz);
      if (g < 1e-4) { gx = start.x-o.x; gz = start.z-o.z; }
      const s = (body-d)/(g < 1e-4 ? Math.hypot(gx, gz) || 1 : g); o.x += gx*s; o.z += gz*s;
    }
  }
  // a から b へまっすぐ進んで、太さ body の体が行ける所まで
  function reach(a, b, body) {
    const len = Math.hypot(b.x-a.x, b.z-a.z); if (len < .01) return {x:b.x, z:b.z};
    const dx = (b.x-a.x)/len, dz = (b.z-a.z)/len; let last = room(a.x, a.z), far = 0;
    while (far < len) {
      const go = Math.min(len, far+.5), d = room(a.x+dx*go, a.z+dz*go);
      if (d < body && d < last) break; // 壁ぎわから離れる時は進める
      last = d; far = go;
    }
    return {x:a.x+dx*far, z:a.z+dz*far};
  }
  const sees = (a, b, body = .2) => { const e = reach(a, b, body); return Math.hypot(e.x-b.x, e.z-b.z) < .6; };

  // ---------- 道さがし（大きな体用）：目的地からの歩数の表を作り、数の小さい方へ進む ----------
  const CELL = 2, cx = Math.ceil(map.W*TILE/CELL), cz = Math.ceil(map.H*TILE/CELL), ox = -cx*CELL/2, oz = -cz*CELL/2;
  const inStart = (x, z) => Math.hypot((x-start.x)/(start.rx+3), (z-start.z)/(start.rz+3)) < 1;
  const free = new Uint8Array(cx*cz); // 大きな体で通れる升。橋は細いので、少しゆるく見る
  for (let k = 0; k < free.length; k++) { const x = ox+(k%cx+.5)*CELL, z = oz+(Math.floor(k/cx)+.5)*CELL; free[k] = room(x, z) > (bridges.some(b => Math.hypot(x-b.x, z-b.z) < b.long+3) ? 1.5 : 2) && !inStart(x, z) ? 1 : 0; }
  const cellOf = p => clamp(Math.floor((p.z-oz)/CELL), 0, cz-1)*cx+clamp(Math.floor((p.x-ox)/CELL), 0, cx-1);
  const middle = k => ({x:ox+(k%cx+.5)*CELL, z:oz+(Math.floor(k/cx)+.5)*CELL});
  const around = (k, reachCells) => { const list = [], i = k%cx, j = Math.floor(k/cx); for (let b = Math.max(0, j-reachCells); b <= Math.min(cz-1, j+reachCells); b++) for (let a = Math.max(0, i-reachCells); a <= Math.min(cx-1, i+reachCells); a++) list.push(b*cx+a); return list; };
  function flow(to) {
    const steps = new Int32Array(cx*cz).fill(-1), queue = [];
    for (const k of around(cellOf(to), 2)) if (free[k]) { steps[k] = 0; queue.push(k); }
    for (let h = 0; h < queue.length; h++) { const k = queue[h], i = k%cx; for (const n of [i ? k-1 : -1, i < cx-1 ? k+1 : -1, k-cx, k+cx]) if (n >= 0 && n < steps.length && free[n] && steps[n] < 0) { steps[n] = steps[k]+1; queue.push(n); } }
    return {to:{x:to.x, z:to.z}, steps};
  }
  // 表に沿って、今いる所から次に目指す場所。着いていれば null
  function guide(p, {to, steps}) {
    let k = cellOf(p);
    if (steps[k] < 0) { // 壁ぎわ：近くの通れる升のうち、目的地に近い方へ
      let best = -1, cost = 1e9;
      for (const n of around(k, 4)) if (steps[n] >= 0) { const m = middle(n), c = steps[n]+Math.hypot(m.x-p.x, m.z-p.z)/CELL*1.5+(sees(p, m, 1.5) ? 0 : sees(p, m, .8) ? 8 : 50); if (c < cost) { cost = c; best = n; } }
      if (best < 0) return to;
      if (steps[best] <= 1) return null;
      k = best;
    }
    if (steps[k] <= 1) return null;
    let aim = middle(k);
    for (let n = 0; n < 9 && steps[k] > 0; n++) {
      const i = k%cx; let down = k; // ななめは、両どなりも通れる時だけ
      for (const o of around(k, 1)) if (steps[o] >= 0 && steps[o] < steps[down] && (o%cx === i || Math.abs(o-k) === 1 || steps[Math.floor(k/cx)*cx+o%cx] >= 0 && steps[Math.floor(o/cx)*cx+i] >= 0)) down = o;
      if (down === k) break; k = down;
      const m = middle(k); if ((n || Math.hypot(aim.x-p.x, aim.z-p.z) > .5) && !sees(p, m, 1.5)) break; aim = m; // 角に当たる時は、先に今の升の真ん中へ
    }
    return aim;
  }
  function areaAt(x, z) { let best = null, far = 1.25; for (const a of areas) { const d = Math.hypot((x-a.x)/a.rx, (z-a.z)/a.rz); if (d < far) { far = d; best = a; } } return best; }
  // エリアの中の、通れる場所
  function spotIn(area, body, pick = Math.random) {
    for (let n = 0; n < 40; n++) { const a = pick()*Math.PI*2, r = Math.sqrt(pick())*.8, x = area.x+Math.cos(a)*area.rx*r, z = area.z+Math.sin(a)*area.rz*r; if (room(x, z) > body) return {x, z}; }
    return {x:area.x, z:area.z};
  }

  // ---------- 見た目の高さ：エリアごとの段を、間の道でなめらかにつなぐ（GLSL 側と同じ式） ----------
  const small = (x, z) => .3*(.45*Math.sin(.13*x+.07*z+.6)+.35*Math.sin(-.08*x+.15*z+2.1)+.2*Math.sin(.21*x-.11*z+4));
  const flat = areas.every(a => a.up === start.up);
  function lift(x, z) {
    if (flat) return start.up*STEP+small(x, z);
    let sum = 0, high = 0;
    for (const a of areas) { const d = Math.max(0, Math.hypot((x-a.x)/a.rx, (z-a.z)/a.rz)-1), q = d*d+.03, w = 1/(q*q); sum += w; high += w*a.up; }
    return high/sum*STEP+small(x, z);
  }
  // 獣の通り道：森の口から里の前まで、道のりの点を並べる
  const lanes = map.lanes.map(ids => {
    const points = [{x:areas[ids[0]].x, z:areas[ids[0]].z}];
    for (let n = 1; n < ids.length; n++) {
      const [a, b] = [ids[n-1], ids[n]], k = map.links.findIndex(l => l.includes(a) && l.includes(b)), line = map.links[k][0] === a ? roads[k].points : [...roads[k].points].reverse();
      for (let i = 2; i < line.length; i += 2) points.push(line[i]);
    }
    return {points};
  });

  const num = v => v.toFixed(5), liftGLSL = `
float stageWave(vec2 p){
  float s=${flat ? '1' : '0'}.,h=${flat ? num(start.up*STEP) : '0.'},d,w;
  ${flat ? '' : areas.map(a => `d=max(0.,length((p-vec2(${num(a.x)},${num(a.z)}))*vec2(${num(1/a.rx)},${num(1/a.rz)}))-1.);w=d*d+.03;w=1./(w*w);s+=w;h+=w*${num(a.up*STEP)};`).join('\n  ')}
  return h/s+.3*(.45*sin(.13*p.x+.07*p.y+.6)+.35*sin(-.08*p.x+.15*p.y+2.1)+.2*sin(.21*p.x-.11*p.y+4.));
}`;

  return {map, areas, start, lanes, roads, solids, gate, gatePoint, bones:map.bones.map(at), size:{x:map.W*TILE, z:map.H*TILE, margin:MARGIN},
    spawn:{x:start.x, z:start.z, yaw:Math.PI/2}, land, room, push, reach, sees, flow, guide, areaAt, spotIn, inStart,
    trail:read(trail), stones:read(stones), brookWide:(map.brookWide || 0)*TILE, dry:read(dry), creek, stream:creek ? read(stream) : () => 1e6, creekWide, bridges, basin, X, Z, lift, liftGLSL};
}

// 道をたどる：m.step は次の点の番号。着いたら次へ進める。最後の点まで来ていれば null
export function nextOnLane(m, lane, near) {
  const {points} = lane;
  // 追いかけたり押されたりして道をそれた後は、いちばん近い先の点から続ける
  let best = m.step, far = Infinity;
  for (let i = m.step; i < points.length; i++) { const d = Math.hypot(points[i].x-m.x, points[i].z-m.z); if (d < far) { far = d; best = i; } }
  m.step = far < near ? best+1 : best;
  return points[m.step] || null;
}
