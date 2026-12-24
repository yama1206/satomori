// ===== 広いマップの景色の共通部品：地形の網、場所さがし、野営の道具、描く物のしぼりこみ =====
// 形は field-map.js、ステージごとの見た目は field-meadow.js・field-forest.js・field-swamp.js・field-shore.js。
import {SIGHT, clamp, merge, mix, stageOf, step} from './stage-kit.js?v=0.6.0';

export const BLOCK = 44; // 画面の外と遠い所を描かないための、ひとまとまりの大きさ
export const block = o => Math.floor(o.x/BLOCK)+':'+Math.floor(o.z/BLOCK);

// 地形：升目の網。崖のふちの点は、ふちの線の上へ寄せて、ぎざぎざをなくす
export function buildGround(T, scene, material, field, {height, dirt, bed, edge = field.land}, lite) {
  const cell = lite ? 2.2 : 1.6, {size} = field, w = size.x+size.margin*2-4, d = size.z+size.margin*2-4, nx = Math.ceil(w/cell), nz = Math.ceil(d/cell), row = nx+1, count = row*(nz+1);
  const pos = new Float32Array(count*3), color = new Float32Array(count*3), splat = new Float32Array(count*2), land = edge, {lift} = field;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    let x = (i/nx-.5)*w, z = (j/nz-.5)*d; const o = land(x, z);
    if (Math.abs(o) < cell*.5) { const gx = (land(x+.6, z)-land(x-.6, z))/1.2, gz = (land(x, z+.6)-land(x, z-.6))/1.2, g = gx*gx+gz*gz; if (g > .2) { x -= gx*o/g; z -= gz*o/g; } }
    const k = j*row+i, out = -land(x, z), tone = 1.02+.07*Math.sin(x*.07+z*.05)+.05*Math.sin(x*.16-z*.13+2), foot = 1-.2*(1-step(0, 3.5, Math.abs(out)));
    pos.set([x, height(x, z)+lift(x, z), z], k*3); color.set([tone*foot*.98, tone*foot, tone*foot*.94], k*3);
    splat[k*2] = out < 1 ? dirt(x, z)*(1-bed(x, z)) : 0; splat[k*2+1] = out < 1 ? bed(x, z) : 0;
  }
  const index = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j*row+i; index.push(a, a+row, a+1, a+1, a+row, a+row+1); }
  const whole = new T.BufferGeometry(), at = (name, list, n) => whole.setAttribute(name, new T.BufferAttribute(list, n));
  at('position', pos, 3); at('color', color, 3); at('splat', splat, 2); whole.setIndex(index); whole.computeVertexNormals();
  for (let k = 0; k < count; k++) pos[k*3+1] -= lift(pos[k*3], pos[k*3+2]);
  // 点はみんなで使い、面だけをまとまりに分ける
  const parts = [], n = Math.round(BLOCK/cell);
  for (let j = 0; j < nz; j += n) for (let i = 0; i < nx; i += n) {
    const list = [], box = new T.Box3(), p = new T.Vector3();
    for (let b = j; b < Math.min(nz, j+n); b++) for (let a = i; a < Math.min(nx, i+n); a++) { const o = (b*nx+a)*6; for (let q = 0; q < 6; q++) { list.push(index[o+q]); box.expandByPoint(p.fromArray(pos, index[o+q]*3)); } }
    const g = new T.BufferGeometry(); for (const name of ['position', 'color', 'splat', 'normal']) g.setAttribute(name, whole.attributes[name]);
    g.setIndex(list); g.boundingSphere = box.getBoundingSphere(new T.Sphere()); g.boundingSphere.radius += 2;
    const mesh = new T.Mesh(g, material); mesh.receiveShadow = true; scene.add(mesh); parts.push(mesh);
  }
  return parts;
}

// 決まった乱数で、マップ全体から test を通る場所を count 個さがす
export function finder(field, random, height, edge = field.land) {
  const {size} = field, w = size.x+size.margin*1.5, d = size.z+size.margin*1.5;
  return (count, gap, test, tries = 30) => {
    const out = [], near = new Map(), key = (i, j) => i*4096+j;
    for (let n = 0; out.length < count && n < count*tries; n++) {
      const x = (random()-.5)*w, z = (random()-.5)*d; if (!test(x, z, edge(x, z))) continue;
      const i = Math.floor(x/(gap || 1)), j = Math.floor(z/(gap || 1));
      if (gap) {
        let ok = true; for (let a = -1; a < 2 && ok; a++) for (let b = -1; b < 2 && ok; b++) for (const o of near.get(key(i+a, j+b)) || []) if (Math.hypot(o.x-x, o.z-z) < gap) { ok = false; break; }
        if (!ok) continue;
      }
      const o = {x, y:height(x, z), z, turn:random()*6.28}; out.push(o);
      if (gap) { const k = key(i, j); if (!near.has(k)) near.set(k, []); near.get(k).push(o); }
    }
    return out;
  };
}

// 遺跡の柱：四角い台に、継ぎ目のある丸い柱。上は折れている
export function pillarGeometry(T, random) {
  const parts = [], stone = () => { const v = 1.15+random()*.3; return () => [v, v, v*.95]; };
  parts.push([new T.BoxGeometry(3, .5, 3).translate(0, .2, 0), stone()], [new T.BoxGeometry(2.5, .4, 2.5).translate(0, .62, 0), stone()]);
  for (let i = 0; i < 4; i++) { const g = new T.CylinderGeometry(.95-.03*i, .98-.03*i, 1.06, 11).rotateY(random()).translate((random()-.5)*.1, 1.35+i*1.08, (random()-.5)*.1); if (i === 3) { const p = g.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) > 4.8) p.setY(k, p.getY(k)+.5*Math.sin(p.getX(k)*3+1)-.35); g.computeVertexNormals(); } parts.push([g, stone()]); }
  parts.push([new T.CylinderGeometry(.9, .9, 1, 10).rotateZ(1.5).rotateY(.6).translate(1.7, .42, 1.1), stone()]);
  return merge(T, parts);
}
export function bonesGeometry(T) { // 大きなけもののあばら骨と頭
  const parts = [], old = (x, y) => { const v = .82+.18*step(0, .6, y); return [.86*v, .8*v, .66*v]; }, curve = (points, r) => parts.push([new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), 8, r, 5), old]);
  // 背骨を上にして、あばらが地面にささった形。前に角のある頭がころがる
  curve([[0,.5,-2.3],[0,.95,-1.4],[0,1.15,-.3],[0,1,.8],[0,.55,1.5]], .075);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const z = i*.42-1.4, h = 1.12-.055*(i-2.4)**2, w = .74-.05*(i-2.4)**2; curve([[0,h,z],[s*w*.75,h*.92,z-.04],[s*w,h*.5,z-.1],[s*w*.72,-.1,z-.16]], .045); }
  const skull = new T.SphereGeometry(.36, 10, 8), p = skull.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = z > 0 ? 1-z*1.15 : 1; p.setXYZ(i, p.getX(i)*k*.95, p.getY(i)*k*.85, z*(z > 0 ? 1.9 : 1)); } // 鼻先を細くのばす
  skull.computeVertexNormals(); parts.push([skull.rotateY(.5).translate(.25, .26, 2.35), old]);
  for (const s of [-1, 1]) { parts.push([new T.SphereGeometry(.085, 6, 5).translate(.25+s*.24+.1, .36, 2.5-s*.14), () => [.12, .1, .08]]); curve([[.25+s*.26,.42,2.25-s*.12],[.25+s*.62,.55,2.15-s*.3],[.25+s*.8,.9,2.35-s*.4]], .06); }
  return merge(T, parts);
}

// 広いマップの仕上げ：遠い所を描かない、木を入れかえる、カメラを壁に入れない
export function fieldStage({T, field, height, time, ground, green, lite, after, quality}) {
  // 段の高さは描く時に足すので、画面の外かどうかを調べる球も同じだけ持ち上げる
  const inside = T.Frustum.prototype.intersectsSphere, ball = new T.Sphere();
  T.Frustum.prototype.intersectsSphere = function(sphere) { ball.copy(sphere); ball.center.y += field.lift(ball.center.x, ball.center.z); ball.radius += Math.min(3, ball.radius*.3); return inside.call(this, ball); };
  const walls = field.solids.filter(o => o.r > 1 && ['rock', 'pillar'].includes(o.kind));
  const SWAP = lite ? 48 : 66, SMALL = lite ? 80 : 110, FAR = lite ? 180 : 230;
  const gap = (s, p) => Math.hypot(s.center.x-p.x, s.center.z-p.z)-s.radius;
  const stage = stageOf({height, time, tufts:green.tufts, quality, update(dt, p) {
    for (const m of ground) m.visible = gap(m.geometry.boundingSphere, p) < FAR;
    // 同じまとまりは、細かい木と軽い木のどちらかだけを出す
    for (const m of green.near) m.visible = Math.hypot((Math.floor(m.boundingSphere.center.x/BLOCK)+.5)*BLOCK-p.x, (Math.floor(m.boundingSphere.center.z/BLOCK)+.5)*BLOCK-p.z) < SWAP;
    for (const m of green.far) { const c = m.boundingSphere.center, d = Math.hypot((Math.floor(c.x/BLOCK)+.5)*BLOCK-p.x, (Math.floor(c.z/BLOCK)+.5)*BLOCK-p.z); m.visible = d >= SWAP && d < FAR+30; }
    for (const m of green.small) m.visible = gap(m.boundingSphere, p) < SMALL;
    after?.(p);
  }});
  // カメラと見る所の間に崖や大岩や里の門が入る時は、カメラを前へ寄せる
  let pull = 1;
  stage.camClip = (p, look, dt) => {
    let far = 1; const N = 14, eye = {x:look.x, y:look.y+.35, z:look.z};
    for (let i = 2; i <= N; i++) {
      const t = i/N, x = mix(eye.x, p.x, t), y = mix(eye.y, p.y, t), z = mix(eye.z, p.z, t);
      if (height(x, z) > y-.35 || x < field.gate.x+1 || walls.some(o => Math.hypot(x-o.x, z-o.z) < o.r+.3 && y < (o.tall || o.r*1.9+.5))) { far = (i-1.3)/N; break; }
    }
    pull = far < pull ? far : Math.min(far, pull+dt*1.6); pull = clamp(pull, .12, 1);
    p.x = mix(eye.x, p.x, pull); p.y = mix(eye.y, p.y, pull); p.z = mix(eye.z, p.z, pull); SIGHT.value = Math.hypot(p.x-look.x, p.y-look.y, p.z-look.z);
  };
  return Object.assign(stage, {field});
}
