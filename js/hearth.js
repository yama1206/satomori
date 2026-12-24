// 守る相手：里の門と「猟火の炉」。炎の大きさで残りの力が分かる
import {T,V,part,CYL,rnd} from './kit.js?v=0.1.0';
import {CORE_R} from './field-map.js?v=0.1.0';
import {merge,mix,step} from './stage-kit.js?v=0.1.0';
import {addFx} from './fx.js?v=0.1.0';

const WOOD=0x7a3b26,ROOF=0x39424a,STONE=0x8d8778;
const box=(parent,size,color,pos,rot)=>part(parent,new T.BoxGeometry(...size),color,pos,null,rot,.02);

export function buildHearth(scene,field){
 const {x,z}=field.fire,hearth=new T.Group();hearth.position.set(x,0,z);scene.add(hearth);
 // 石を2段に組んだ炉
 part(hearth,CYL,STONE,[0,.3,0],[CORE_R,.6,CORE_R],null,.03);part(hearth,CYL,0xa39c8b,[0,.75,0],[CORE_R*.78,.35,CORE_R*.78],null,.03);
 for(let i=0;i<5;i++)part(hearth,CYL,0x4a2f1c,[Math.cos(i*1.257)*.45,1.25,Math.sin(i*1.257)*.45],[.13,1.3,.13],[Math.sin(i*1.257)*-.55,0,Math.cos(i*1.257)*.55],.015);
 const cone=(r,h,y,a)=>[new T.ConeGeometry(r,h,8).translate(Math.cos(a)*r*.5,y+h/2,Math.sin(a)*r*.5),(px,py)=>{const k=step(1.2,3.6,py);return [1.7,mix(1,.32,k),mix(.3,.05,k)]}];
 const flame=new T.Mesh(merge(T,[cone(.85,2.6,1,0),cone(.6,2.1,1,2.1),cone(.6,1.8,1,4.2),cone(.4,3.1,1,1)]),new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.9,fog:false}));
 hearth.add(flame);
 const light=new T.PointLight(0xff9040,30,18,1.8);light.position.set(0,3,0);hearth.add(light);

 // 炉の後ろに里の門と柵
 const gate=new T.Group();gate.position.set(x-8,0,z);gate.rotation.y=Math.PI/2;scene.add(gate);
 for(const s of [-1,1]){box(gate,[.55,4.6,.55],WOOD,[s*2.6,2.3,0]);box(gate,[.4,3.6,.4],WOOD,[s*2.6,1.8,-1.4])}
 box(gate,[6.6,.45,.5],WOOD,[0,3.7,0]);box(gate,[5.4,.35,.35],WOOD,[0,2.95,0]);
 for(const s of [-1,1])box(gate,[7.6,.22,1.9],ROOF,[0,5,s*.75],[s*.5,0,0]);
 box(gate,[7.8,.3,.35],ROOF,[0,5.5,0]);
 for(const s of [-1,1])for(let i=0;i<9;i++)box(gate,[.62,2.2+.12*(i%2),.22],0x6b4a30,[s*(3.4+i*.68),1.1,.1*Math.sin(i)]);

 let time=0,force=1,flash=0;
 return {
  // share：炉の残り（0〜1）
  set(share){force=share},
  hit(){flash=.4;for(let i=0;i<6;i++){const m=new T.Mesh(new T.SphereGeometry(1,6,5),new T.MeshBasicMaterial({color:0xffa040,transparent:true})),v=V(rnd(-2,2),rnd(2,5),rnd(-2,2));
   m.position.set(x+rnd(-1,1),1.4,z+rnd(-1,1));m.scale.setScalar(rnd(.05,.12));addFx(m,.7,(f,dt)=>{m.position.addScaledVector(v,dt);v.y-=9*dt;m.material.opacity=1-f.t/f.life})}},
  update(dt){
   time+=dt;flash=Math.max(0,flash-dt);
   const k=.35+.65*force,wind=1+.1*Math.sin(time*11)+.07*Math.sin(time*17.3);
   flame.scale.set((2-wind)*k,wind*k,(2-wind)*k);flame.position.y=1.05*(1-k);flame.rotation.y=time*.8;light.intensity=(26+6*Math.sin(time*13))*k+flash*60;
  },
 };
}
