// 守る相手：里の門。残りの力が減ると門の板が落ち、なくなると扉が開く。両わきは塀、後ろは里の家
import {T,V,part,clamp,rnd,toon,olMat} from './kit.js?v=0.8.0';
import {merge,mix,seeded,step} from './stage-kit.js?v=0.8.0';
import {addFx,dust} from './fx.js?v=0.8.0';
import {sfx} from './sound.js?v=0.8.0';

const WOOD=0x7a3b26,BOARD=0x8a5c36,LOG=0x6b4a30,TILE=0x39424a,STONE=0x8d8778,IRON=0x33302e,WALL=0xd8c8a4,THATCH=0x8a7444;
const tint=color=>{const c=new T.Color(color),rgb=[c.r,c.g,c.b];return ()=>rgb};
const box=(size,color,[x,y,z],tilt=0)=>[new T.BoxGeometry(...size).rotateZ(tilt).translate(x,y,z),tint(color)];
const tube=(top,low,h,color,[x,y,z],sides=8)=>[new T.CylinderGeometry(top,low,h,sides).translate(x,y,z),tint(color)];
// 棟が南北に走る、切妻の屋根
function roof(x,y,z,long,deep,rise,thick,color){
 const run=deep/2,slope=Math.atan2(rise,run),size=Math.hypot(run,rise)+.2;
 return [...[-1,1].map(s=>box([size,thick,long],color,[x+s*run/2,y+rise/2,z],-s*slope)),box([.4,.35,long+.2],color,[x,y+rise+.1,z])];
}

export function buildGate(scene,field){
 const {x,z}=field.gate,o=new T.Group(),random=seeded(31);o.position.set(x,0,z);scene.add(o);
 // 動かない物は1つの形にまとめる
 const still=[box([.45,.5,8.6],WOOD,[.1,5.1,0]),box([.4,.35,7],WOOD,[0,4.35,0]),...roof(-.5,5.35,0,10,4.4,1.3,.24,TILE)];
 for(const s of [-1,1])still.push(box([.75,5,.75],WOOD,[0,2.5,s*3.35]),box([1.1,.5,1.1],STONE,[0,.25,s*3.35]),box([.5,4.8,.5],WOOD,[-1.9,2.4,s*3.35]),box([2,.3,.3],WOOD,[-1,3.6,s*3.35]));
 for(const s of [-1,1]){
  for(let i=0;i<26;i++){const h=2.9+random()*.35,at=s*(4+i*.56);still.push(tube(.27,.29,h,LOG,[random()*.12,h/2,at],7),tube(0,.27,.5,BOARD,[0,h+.25,at],7))}
  for(const y of [.9,2.2])still.push(box([.16,.2,14.6],WOOD,[.34,y,s*11]));
  // 篝火の台
  for(let i=0;i<3;i++){const a=i*2.094;still.push([new T.CylinderGeometry(.05,.05,1.75,5).rotateZ(.25).translate(.2,.85,0).rotateY(a).translate(2.1,0,s*4.7),tint(IRON)])}
  still.push(tube(.5,.3,.45,IRON,[2.1,1.75,s*4.7]));
 }
 for(const [hx,hz,long] of [[-7.5,-11,6.5],[-9,1,7.5],[-7.5,12,6]])still.push(box([4.6,3.2,long],WALL,[hx,1.6,hz]),box([4.7,.3,long+.1],WOOD,[hx,3.1,hz]),...roof(hx,3.1,hz,long+1.4,6.4,2.5,.45,THATCH));
 const shape=merge(T,still),body=new T.Mesh(shape,toon(0xffffff,{vertexColors:true}));body.castShadow=true;body.receiveShadow=true;o.add(body,new T.Mesh(shape,olMat(.025)));
 // 「里」の額
 const cv=document.createElement('canvas');cv.width=cv.height=128;const g=cv.getContext('2d');
 g.fillStyle='#3a2414';g.fillRect(0,0,128,128);g.strokeStyle='#c8a050';g.lineWidth=8;g.strokeRect(8,8,112,112);g.fillStyle='#f2d890';g.font='bold 84px "Hiragino Mincho ProN","Yu Mincho",serif';g.textAlign='center';g.textBaseline='middle';g.fillText('里',64,68);
 const sign=new T.CanvasTexture(cv);sign.colorSpace=T.SRGBColorSpace;const plate=new T.Mesh(new T.PlaneGeometry(1.15,1.15).rotateY(Math.PI/2),new T.MeshBasicMaterial({map:sign}));plate.position.set(.36,4.75,0);o.add(plate);

 // 扉：左右に5枚ずつの板。傷むほど落ちていく
 const leaves=[-1,1].map(s=>{const leaf=new T.Group();leaf.position.set(0,0,s*3);o.add(leaf);for(const y of [1,3.1])part(leaf,new T.BoxGeometry(.14,.22,2.9),IRON,[.12,y,-s*1.5],null,null,.012);return {s,leaf}});
 const planks=[];
 for(let i=0;i<5;i++)for(const {s,leaf} of leaves){const m=part(leaf,new T.BoxGeometry(.16,4,.57),i%2?0x94643c:BOARD,[0,2.05,-s*(.3+i*.595)],null,null,.012);planks.push({m,s,y:m.position.y,down:0})}
 const ORDER=[8,3,5,0,7,2,9,4]; // 落ちる順。両はしの2枚は最後まで残る
 ORDER.forEach((k,i)=>{planks[k].until=.88-i*.105});

 const flames=[-1,1].map(s=>{
  const cone=(r,h,a)=>[new T.ConeGeometry(r,h,7).translate(Math.cos(a)*r*.5,h/2,Math.sin(a)*r*.5),(px,py)=>{const k=step(.1,1,py);return [1.7,mix(1,.32,k),mix(.3,.05,k)]}];
  const m=new T.Mesh(merge(T,[cone(.32,1,0),cone(.25,.85,2.1),cone(.2,1.2,4.2)]),new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.9,fog:false}));m.position.set(2.1,1.85,s*4.7);o.add(m);return m});
 const light=new T.PointLight(0xff9040,24,16,1.8);light.position.set(3,3,0);o.add(light);

 let time=0,share=1,shown=null,shakeT=0,open=0;
 return {
  // left：門の残り（0〜1）
  set(left){share=left},
  hit(){shakeT=.35;for(let i=0;i<5;i++){const m=new T.Mesh(new T.BoxGeometry(.05,.05,.3),toon(BOARD)),v=V(rnd(1,4),rnd(1,4),rnd(-2,2));
   m.position.set(x+.6,rnd(.8,2.5),z+rnd(-2.5,2.5));addFx(m,.7,(f,dt)=>{m.position.addScaledVector(v,dt);v.y-=9*dt;m.rotation.x+=dt*9;m.rotation.z+=dt*6})}},
  update(dt){
   time+=dt;shakeT=Math.max(0,shakeT-dt);
   for(const p of planks){
    const fallen=share<(p.until??-1);
    if(fallen&&!p.fallen&&shown!==null&&share<shown){const at=V(x+.6,1,z+p.s*3+p.m.position.z);dust(at,6,.7,0x8a6038);sfx('break',{at})}
    p.fallen=fallen;p.down=clamp(p.down+(fallen?dt*3:-dt*3),0,1);const k=p.down*p.down;
    p.m.position.y=p.y-k*2.9;p.m.position.x=k*.45;p.m.rotation.z=-k*.35;p.m.rotation.x=p.s*k*.2;
   }
   shown=share;
   open=clamp(open+(share<=0?dt*1.6:-dt*2),0,1);const k=1-(1-open)**2;
   for(const {s,leaf} of leaves){leaf.rotation.y=-s*k*1.9;leaf.position.x=shakeT?rnd(-.07,.07):0}
   flames.forEach((m,i)=>{const wind=1+.12*Math.sin(time*11+i*2)+.08*Math.sin(time*17.3+i);m.scale.set(2-wind,wind,2-wind);m.rotation.y=time+i});
   light.intensity=22+5*Math.sin(time*13);
  },
 };
}
