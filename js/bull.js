// 四つ足の大型獣の体（GLBの形を骨組みに付ける）と動き。狩場の大型獣は stages.js で決まる
import {T,V,P,clamp,toon,gtex,olMat,SPH,joint,clip} from './kit.js?v=0.8.0';
import {M} from './state.js?v=0.8.0';
import {boss,stage} from './stages.js?v=0.8.0';
import {MOVES} from './boss-moves.js?v=0.8.0';
import {hinge as crocHinge,separateCrocJaw} from './croc-jaw.js?v=0.8.0';
import {MOUTHS,openMouth,gripSkin,insideMesh,hingeOf} from './boss-mouth.js?v=0.8.0';
const QV='?v=0.8.0';
function loadImg(src){return new Promise((ok,ng)=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);ok({w:im.width,h:im.height,d:g.getImageData(0,0,im.width,im.height).data})};im.onerror=ng;im.src=src})}
function imgBox(I){let x0=I.w,x1=0,y0=I.h,y1=0;for(let y=0;y<I.h;y+=2)for(let x=0;x<I.w;x+=2){const i=(y*I.w+x)*4;if(Math.min(I.d[i],I.d[i+1],I.d[i+2])<235){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}return{x0,x1,y0,y1}}
// 絵をそのまま貼る（頂点の色ではなく、画素の細かさで投影する）。texB が無いときは texF だけ
function projMat(texF,texB){const m=new T.MeshToonMaterial({gradientMap:gtex});m.userData.u={texF:{value:texF},texB:{value:texB||texF}};
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,m.userData.u);
  s.vertexShader='attribute vec2 uvF;attribute vec2 uvB;attribute float wgt;varying vec2 vF;varying vec2 vB;varying float vW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvF=uvF;vB=uvB;vW=wgt;');
  s.fragmentShader='uniform sampler2D texF;uniform sampler2D texB;varying vec2 vF;varying vec2 vB;varying float vW;\n'+s.fragmentShader.replace('#include <map_fragment>','diffuseColor.rgb*=mix(texture2D(texB,vB).rgb,texture2D(texF,vF).rgb,vW);')};
 m.customProgramCacheKey=()=>'proj';return m}
// 絵のカメラから見えている頂点か（奥にあって隠れている所に手前の色を塗らない）。X,Yは画面、Zは手前ほど大
function visible(n,idx,X,Y,Z,res=320,eps=0.02){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<n;i++){if(X[i]<x0)x0=X[i];if(X[i]>x1)x1=X[i];if(Y[i]<y0)y0=Y[i];if(Y[i]>y1)y1=Y[i]}
 const sc=(res-1)/Math.max(x1-x0,y1-y0),zb=new Float32Array(res*res).fill(-1e9),sx=i=>(X[i]-x0)*sc,sy=i=>(Y[i]-y0)*sc;
 for(let t=0;t<idx.length;t+=3){const a=idx[t],b=idx[t+1],c=idx[t+2],ax=sx(a),ay=sy(a),bx=sx(b),by=sy(b),cx=sx(c),cy=sy(c);
  const minx=Math.max(0,Math.floor(Math.min(ax,bx,cx))),maxx=Math.min(res-1,Math.ceil(Math.max(ax,bx,cx))),miny=Math.max(0,Math.floor(Math.min(ay,by,cy))),maxy=Math.min(res-1,Math.ceil(Math.max(ay,by,cy)));
  const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(d)<1e-9)continue;
  for(let y=miny;y<=maxy;y++)for(let x=minx;x<=maxx;x++){const w1=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/d,w2=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/d,w3=1-w1-w2;if(w1<-0.01||w2<-0.01||w3<-0.01)continue;
   const z=w1*Z[a]+w2*Z[b]+w3*Z[c],k=y*res+x;if(z>zb[k])zb[k]=z}}
 const out=new Uint8Array(n);for(let i=0;i<n;i++){const x=Math.round(sx(i)),y=Math.round(sy(i));let m=-1e9;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=clamp(x+dx,0,res-1),yy=clamp(y+dy,0,res-1);m=Math.max(m,zb[yy*res+xx])}out[i]=Z[i]>=m-eps?1:0}return out}
function loadTex(src){return new Promise((ok,ng)=>new T.TextureLoader().load(src,t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;ok(t)},undefined,ng))}
export const MN=['neck','head','jaw','fUL','fLL','fUR','fLR','bUL','bLL','bUR','bLR','tail1','tail2'];
export const MB={neck:[0.25,0,0],head:[-0.05,0,0],tail1:[-0.95,0,0],tail2:[-0.3,0,0]};
export const MCL={};
export function mkBullClips(rig){const B=MB;
 makeGrasslandClips(rig,B,1);
 // 表（boss-moves.js）の動き
 for(const move of MOVES[stage.boss])if(!move.old)MCL[move.id]=clip(rig,B,move.keys||[[0,{}],[move.dur,{}]]);
 if(stage.boss==='swamp_croc'){
  MCL.crocBite=clip(rig,B,[[0,{}],[.46,{neck:[-.18,0,0],head:[-.10,0,0],jaw:[.71,0,0],_r:[-.11,-.22,0]},'out'],
   [.62,{head:[.12,0,0],jaw:[.03,0,0],_r:[-.08,.30,0]},'in2'],[1.18,{}]],{hit:[.54,.73],move:[[.43,.66,1.65]]});
  MCL.crocSweep=clip(rig,B,[[0,{}],[.53,{neck:[0,-.24,0],tail1:[0,.62,0],tail2:[0,.32,0]},'out'],
   [.74,{neck:[0,.20,0],tail1:[0,-.83,0],tail2:[0,-.40,0]},'in2'],[.92,{tail1:[0,-.62,0],tail2:[0,-.31,0]},'out'],[1.40,{}]],{hit:[.55,.92]});
 }
 MCL.roar=clip(rig,B,[[0,{}],[0.5,{neck:[-0.05,0,0],head:[0.35,0,0],jaw:[0.15,0,0],_r:[0.06,0,0],fUL:[0.15,0,0],fUR:[0.15,0,0]},'out'],
  [0.75,{neck:[-0.7,0,0],head:[-0.35,0,0],jaw:[0.85,0,0],tail1:[-0.2,0,0],_r:[-0.1,0,-0.1],bUL:[0.1,0,0],bUR:[0.1,0,0],fUL:[-0.15,0,0.12],fUR:[-0.15,0,-0.12]},'out2'],
  [2.0,{neck:[-0.65,0,0],head:[-0.3,0,0],jaw:[0.9,0,0],tail1:[-0.1,0,0],_r:[-0.1,0,-0.1],bUL:[0.1,0,0],bUR:[0.1,0,0],fUL:[-0.15,0,0.12],fUR:[-0.15,0,-0.12]}],[2.5,{}]],{shout:0.7,shoutEnd:2.0});
 MCL.stomp=clip(rig,B,[[0,{}],[0.45,{neck:[0.45,0,0],_r:[-0.18,0,0],fLL:[0.4,0,0],fLR:[0.4,0,0],bLL:[0.3,0,0],bLR:[0.3,0,0]},'out'],
  [1.0,{neck:[-0.35,0,0],head:[0.15,0,0],jaw:[0.45,0,0],fUL:[-0.95,0,0],fLL:[1.3,0,0],fUR:[-0.8,0,0],fLR:[1.2,0,0],bUL:[0.6,0,0],bUR:[0.6,0,0],bLL:[-0.1,0,0],bLR:[-0.1,0,0],tail1:[-0.4,0,0],_r:[0,0,-0.62]},'out'],
  [1.12,{neck:[-0.4,0,0],head:[0.15,0,0],jaw:[0.5,0,0],fUL:[-1.0,0,0],fLL:[1.35,0,0],fUR:[-0.85,0,0],fLR:[1.25,0,0],bUL:[0.62,0,0],bUR:[0.62,0,0],tail1:[-0.4,0,0],_r:[0,0,-0.64]}],
  [1.3,{neck:[0.6,0,0],head:[0,0,0],jaw:[0.1,0,0],fUL:[-0.25,0,0],fLL:[0.05,0,0],fUR:[-0.2,0,0],fLR:[0.05,0,0],bUL:[-0.05,0,0],bUR:[-0.05,0,0],bLL:[0.25,0,0],bLR:[0.25,0,0],_r:[-0.25,0,0.06]},'in'],
  [1.75,{neck:[0.55,0,0],fUL:[-0.2,0,0],fUR:[-0.15,0,0],fLL:[0.1,0,0],fLR:[0.1,0,0],_r:[-0.2,0,0.04]}],[2.4,{}]],{slam:1.3});
 MCL.butt=clip(rig,B,[[0,{}],[0.5,{neck:[0.45,-0.65,0],head:[0.2,-0.35,0.35],fUL:[0.2,0,0],fUR:[0.25,0,0],bUL:[-0.15,0,0],bUR:[-0.1,0,0],_r:[-0.12,-0.35,0]},'out'],
  [0.68,{neck:[0.4,0.75,0],head:[-0.15,0.45,-0.35],fUL:[-0.3,0,0],fUR:[-0.25,0,0],bUL:[0.2,0,0],bUR:[0.25,0,0],_r:[-0.05,0.45,0]},'in2'],
  [0.95,{neck:[0.35,0.8,0],head:[-0.2,0.5,-0.4],_r:[-0.05,0.5,0]},'out'],[1.65,{}]],{hit:[0.52,0.7],move:[[0.48,0.7,1.6]]});
 MCL.cprep=clip(rig,B,[[0,{}],[0.35,{neck:[0.7,0,0],head:[0.3,0,0],fUR:[-0.55,0,0],fLR:[1.0,0,0],_r:[-0.15,0,0.03]},'out'],[0.55,{neck:[0.72,0,0],head:[0.3,0,0],fUR:[0.4,0,0],fLR:[0.2,0,0],_r:[-0.15,0,0.03]},'in2'],
  [0.75,{neck:[0.7,0,0],head:[0.3,0,0],fUR:[-0.55,0,0],fLR:[1.0,0,0],_r:[-0.15,0,0.03]},'out'],[0.95,{neck:[0.72,0,0],head:[0.3,0,0],fUR:[0.4,0,0],fLR:[0.2,0,0],_r:[-0.15,0,0.03]},'in2'],
  [1.25,{neck:[0.75,0,0],head:[0.3,0,0],bUL:[0.2,0,0],bUR:[0.2,0,0],bLL:[0.3,0,0],bLR:[0.3,0,0],_r:[-0.25,-0.1,0.04]}]],{scrape:[0.55,0.95]});
 MCL.brake=clip(rig,B,[[0,{neck:[0.6,0,0],head:[0.2,0,0]}],[0.3,{neck:[0.1,0,0],head:[-0.1,0,0],fUL:[-0.55,0,0],fUR:[-0.5,0,0],fLL:[0.1,0,0],fLR:[0.1,0,0],bUL:[-0.35,0,0],bUR:[-0.35,0,0],bLL:[0.5,0,0],bLR:[0.5,0,0],_r:[-0.15,0,-0.08]},'out'],[0.9,{}]]);
 MCL.flinch=clip(rig,B,[[0,{}],[0.15,{neck:[-0.25,0.55,0],head:[0,0.4,0.45],jaw:[0.5,0,0],fLL:[0.7,0,0],fLR:[0.3,0,0],_r:[-0.15,0,0.05]},'out'],
  [0.6,{neck:[0.3,-0.45,0],head:[0.1,-0.3,-0.3],jaw:[0.3,0,0],fLR:[0.6,0,0],fLL:[0.2,0,0],_r:[-0.2,-0.2,0.04]},'io'],[1.4,{}]]);
 const fold={neck:[0.85,0,0],head:[0.35,0,0],jaw:[0.25,0,0],fUL:[-1.35,0,0.1],fLL:[2.4,0,0],fUR:[-1.35,0,-0.1],fLR:[2.4,0,0],bUL:[1.0,0,0.15],bLL:[-2.2,0,0],bUR:[1.0,0,-0.15],bLR:[-2.2,0,0],tail1:[-1.3,0,0]};
 MCL.die=clip(rig,B,[[0,{}],[0.5,{neck:[-0.5,0,0],head:[-0.2,0,0],jaw:[0.8,0,0],_r:[0,0,-0.15]},'out'],[1.4,Object.assign({},fold,{_r:[-1.3,0,0.06]}),'in2'],[1.6,Object.assign({},fold,{_r:[-1.22,0,0.05]})],[3,Object.assign({},fold,{_r:[-1.25,0,0.05]})]])
 // ワニは背が低いので、口を開けて腹ばいに伸びる
 if(stage.boss==='swamp_croc'){
  const flat={neck:[.04,.18,0],head:[-.02,.1,.12],jaw:[.3,0,0],fUL:[-.75,0,.35],fLL:[.5,0,0],fUR:[-.75,0,-.35],fLR:[.5,0,0],bUL:[.75,0,.35],bLL:[-.5,0,0],bUR:[.75,0,-.35],bLR:[-.5,0,0],tail1:[-.1,.3,0],tail2:[-.1,.35,0]};
  MCL.die=clip(rig,B,[[0,{}],[.5,{neck:[-.5,0,0],head:[-.2,0,0],jaw:[.8,0,0],_r:[0,0,-.15]},'out'],[1.4,{...flat,_r:[-.36,0,.04]},'in2'],[1.6,{...flat,_r:[-.3,0,.03]}],[3,{...flat,_r:[-.34,0,.03]}]]);
 }}
function makeGrasslandClips(rig,base,tempo){
 const animated=(keys,impact,extra={})=>clip(rig,base,
  keys.map(([time,...pose])=>[time*tempo,...pose]),{impact:impact*tempo,...extra});
 MCL.headLift=animated([[0,{}],
  [.47,{neck:[.48,0,0],head:[.29,0,0],fUL:[.25,0,0],fUR:[.25,0,0],_r:[-.21,0,.11]},'out'],
  [.66,{neck:[-.18,0,0],head:[-.32,0,0],_r:[.06,.35,-.19]},'in2'],
  [.83,{neck:[-.46,0,0],head:[-.25,0,0],_r:[.12,.52,-.22]}],
  [1.29,{}]],.62,{move:[[.57*tempo,.84*tempo,1.15]]});
 MCL.rearKick=animated([[0,{}],
  [.44,{neck:[.25,0,0],fUL:[.31,0,0],fUR:[.31,0,0],bUL:[-.79,0,0],bUR:[-.79,0,0],_r:[-.16,0,.21]}],
  [.68,{neck:[.32,0,0],bUL:[1.01,0,0],bUR:[1.01,0,0],bLL:[-.26,0,0],bLR:[-.26,0,0],_r:[.07,0,.31]},'in2'],
  [.87,{bUL:[.18,0,0],bUR:[.18,0,0],_r:[-.09,0,.16]}],[1.27,{}]],.60);
 MCL.leapSlam=animated([[0,{}],
  [.43,{fUL:[-.30,0,0],fUR:[-.30,0,0],bUL:[.48,0,0],bUR:[.48,0,0],_r:[-.29,0,0]}],
  [.76,{fUL:[-.56,0,0],fUR:[-.56,0,0],fLL:[.70,0,0],fLR:[.70,0,0],_r:[1.03,0,-.10]},'out'],
  [1.07,{neck:[.34,0,0],_r:[-.12,0,.05]},'in2'],
  [1.25,{neck:[.30,0,0],_r:[-.16,0,.03]}],[1.78,{}]],1.07);
 MCL.shockFan=animated([[0,{}],
  [.48,{neck:[-.10,0,0],head:[-.25,0,0],fUL:[-.46,0,0],fUR:[-.46,0,0],_r:[.13,0,-.13]}],
  [.80,{neck:[.37,0,0],fUL:[.26,0,0],fUR:[.26,0,0],_r:[-.20,0,.12]},'in2'],
  [1.06,{neck:[.18,0,0],_r:[-.06,0,.04]}],[1.70,{}]],.80,{beat:.24*tempo});
 MCL.sideCheck=animated([[0,{}],
  [.39,{neck:[.16,0,0],fUL:[.24,0,.12],fUR:[.24,0,-.12],_r:[-.18,0,0]}],
  [.64,{neck:[.23,0,0],fUL:[-.22,0,0],fUR:[-.22,0,0],_r:[.11,0,0]},'in2'],
  [.89,{_r:[-.07,0,0]}],[1.27,{}]],.57,{shift:[.45*tempo,.75*tempo]});
}
export function bullGait(out,ph,amp,kind){ // kind:'walk'|'gallop'
 const g=kind==='gallop',offs=g?{fUL:0,fUR:0.12,bUL:0.5,bUR:0.62}:{fUL:0,bUR:0.02,fUR:0.5,bUL:0.52},o=Object.assign({},MB);
 for(const [u,l,f] of [['fUL','fLL',1],['fUR','fLR',1],['bUL','bLL',0],['bUR','bLR',0]]){const q=(ph+offs[u])*Math.PI*2,s=Math.sin(q),c=Math.cos(q);
  o[u]=[-(g?0.75:0.42)*amp*s+(f?0:0.05),0,0];o[l]=[(f?1:0.7)*(g?1.5:0.9)*amp*Math.max(0,c)+(f?0.05:0.1),0,0]}
 const q2=ph*Math.PI*4,q1=ph*Math.PI*2;
 o.neck=[MB.neck[0]+(g?0.45:0)+0.06*amp*Math.sin(q2),0,0];o.head=[MB.head[0]+(g?0.15:0),0,0];const low=stage.boss==='swamp_croc';o.tail1=[low?-.05:g?-0.3:-0.95,0.3*Math.sin(q1),0];o.tail2=[low?0:-0.3,0.2*Math.sin(q1-1),0]; // ワニの尾は地面と平ら
 o._r=g?[0.1*Math.sin(q1+1)-0.05,0,0.07*Math.sin(q1)*amp]:[0.05*amp*Math.cos(q2),0,0];return P(M.rig,o)}


// ===== 暴角獣の本物の3D（Hunyuan3Dの形を四つ足の骨組みに付ける） =====
const BULL3D={glb:'img/3d/src/bull_raw.glb',img:'img/3d/src/bull_front.png',face:'img/3d/src/bull_face.png',viewYaw:-45};
// boss.model がある獣は、色まで入った GLB をそのまま使う
export async function buildSkinnedBull(){
 const model=boss.model;
 const {GLTFLoader}=await import('../lib/jsm/loaders/GLTFLoader.js');
 const loader=new GLTFLoader();
 const [gl,IM,IFc]=await Promise.all([loader.loadAsync((model||BULL3D.glb)+QV),model?null:loadImg(BULL3D.img+QV),model?null:loadImg(BULL3D.face+QV)]);
 let source=null;
 gl.scene.updateMatrixWorld(true);
 gl.scene.traverse(mesh=>{if(mesh.isMesh&&!source)source=mesh});
 if(!source)throw new Error('大型獣の形状がありません');
 let geo=source.geometry.clone().applyMatrix4(source.matrixWorld);
 if(!geo.hasAttribute('normal'))geo.computeVertexNormals();
 let pos=geo.attributes.position,n=pos.count;
 const nor=geo.attributes.normal;
 if(!model){
 // 色：絵を描いたときの向き（斜め45度）から投影。裏側は反対側の同じ場所の色（左右同じ毛並み）
 const a=BULL3D.viewYaw*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),rx=(x,z)=>ca*x+sa*z,rz=(x,z)=>-sa*x+ca*z;
 let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<n;i++){const X=rx(pos.getX(i),pos.getZ(i)),Y=pos.getY(i);if(X<x0)x0=X;if(X>x1)x1=X;if(Y<y0)y0=Y;if(Y>y1)y1=Y}
 const ib=imgBox(IM),uvF=new Float32Array(n*2),wg=new Float32Array(n).fill(1),ia=geo.index?geo.index.array:[...Array(n).keys()];
 const PX=new Float32Array(n),PY=new Float32Array(n),PZ=new Float32Array(n);for(let i=0;i<n;i++){PX[i]=rx(pos.getX(i),pos.getZ(i));PY[i]=pos.getY(i);PZ[i]=rz(pos.getX(i),pos.getZ(i))}
 const vis=visible(n,ia,PX,PY,PZ,400,0.03);
 // 反対側（左右を入れかえた点）が見えているか
 const MX=new Float32Array(n),MZ=new Float32Array(n);for(let i=0;i<n;i++){MX[i]=rx(pos.getX(i),-pos.getZ(i));MZ[i]=rz(pos.getX(i),-pos.getZ(i))}
 const all=new Float32Array(n*2),allX=new Float32Array(n*2),allY=new Float32Array(n*2),allZ=new Float32Array(n*2);allX.set(PX);allX.set(MX,n);allY.set(PY);allY.set(PY,n);allZ.set(PZ);allZ.set(MZ,n);
 const visM=visible(2*n,ia,allX,allY,allZ,400,0.03).subarray(n);
 const furX=rx(0,0),furY=(y0+y1)*0.5;
 for(let i=0;i<n;i++){let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);const fz=rz(nor.getX(i),nor.getZ(i));
  if(!(vis[i]&&fz>-0.1)&&visM[i])z=-z;else if(!vis[i]&&!visM[i]){x=0;z=0}
  const X=rx(x,z),px=ib.x0+(X-x0)/(x1-x0)*(ib.x1-ib.x0),py=ib.y1-(y-y0)/(y1-y0)*(ib.y1-ib.y0);uvF[i*2]=px/IM.w;uvF[i*2+1]=1-py/IM.h}
 geo.setAttribute('uvB',new T.BufferAttribute(uvF,2));
 geo.rotateY(-Math.PI/2);
 }
 // 足の裏を0、高さをそろえる
 geo.computeBoundingBox();let bb=geo.boundingBox;const k=boss.height/(bb.max.y-bb.min.y),cx=(bb.max.x+bb.min.x)/2,cz=(bb.max.z+bb.min.z)/2;
 for(let i=0;i<n;i++)pos.setXYZ(i,(pos.getX(i)-cx)*k,(pos.getY(i)-bb.min.y)*k,(pos.getZ(i)-cz)*k);geo.computeBoundingBox();bb=geo.boundingBox;
 // 目印を形から測る：4本の足・腹・背・頭・尻尾
 const Hh=bb.max.y,feet={fL:[],fR:[],bL:[],bR:[]};let zMid=0;
 for(let i=0;i<n;i++)if(pos.getY(i)<Hh*0.12)zMid+=pos.getZ(i);
 let cnt=0;for(let i=0;i<n;i++)if(pos.getY(i)<Hh*0.12)cnt++;zMid/=cnt||1;
 for(let i=0;i<n;i++){const y=pos.getY(i);if(y>=Hh*0.12)continue;const x=pos.getX(i),z=pos.getZ(i);feet[(z>zMid?'f':'b')+(x>0?'L':'R')].push([x,z])}
 const avg=a2=>{let x=0,z=0;for(const p of a2){x+=p[0];z+=p[1]}return [x/(a2.length||1),z/(a2.length||1)]},F={};for(const kk in feet)F[kk]=avg(feet[kk]);
 if(model){
  const width=bb.max.x-bb.min.x,length=bb.max.z-bb.min.z;
  for(const key of Object.keys(feet)){
   if(feet[key].length<4)F[key]=[(key.endsWith('L')?1:-1)*width*.23,(key.startsWith('f')?1:-1)*length*.26];
  }
  if(Math.min(F.fL[1],F.fR[1])-Math.max(F.bL[1],F.bR[1])<length*.15){
   for(const key of Object.keys(feet))F[key][1]=(key.startsWith('f')?1:-1)*length*.26;
  }
 }
 const FZ=(F.fL[1]+F.fR[1])/2,HZ=(F.bL[1]+F.bR[1])/2,LX=(Math.abs(F.fL[0])+Math.abs(F.fR[0])+Math.abs(F.bL[0])+Math.abs(F.bR[0]))/4;
 let belly=Hh,top=0;for(let i=0;i<n;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);if(Math.abs(x)<LX*0.4&&z>HZ+0.3&&z<FZ-0.3){if(y<belly)belly=y;if(y>top)top=y}}
 if(model&&top-belly<Hh*.18){belly=Hh*.41;top=Hh*.78}
 const midY=(belly+top)/2,midZ=(FZ+HZ)/2,legTop=belly+(top-belly)*0.22;
 let hz=0,hy=0,hc=0;const zmax=bb.max.z,zmin=bb.min.z;for(let i=0;i<n;i++){const z=pos.getZ(i),y=pos.getY(i);if(z>zmax-1.0&&y<Hh*0.8&&Math.abs(pos.getX(i))<0.5){hz+=z;hy+=y;hc++}}hz/=hc||1;hy/=hc||1;
 if(model&&!hc){hz=zmax*.86;hy=Hh*.62}
 // 真正面の絵：正面を向いた面（顔・胸・前脚）はこちらを貼る
 if(!model){const fb2=imgBox(IFc),uvf=new Float32Array(n*2),w2=new Float32Array(n),ia=geo.index?geo.index.array:[...Array(n).keys()],PX=new Float32Array(n),PY=new Float32Array(n),PZ=new Float32Array(n);geo.computeVertexNormals();const nr=geo.attributes.normal;
  for(let i=0;i<n;i++){PX[i]=pos.getX(i);PY[i]=pos.getY(i);PZ[i]=pos.getZ(i)}const vf=visible(n,ia,PX,PY,PZ,400,0.04);
  for(let i=0;i<n;i++){const px=fb2.x0+(PX[i]-bb.min.x)/(bb.max.x-bb.min.x)*(fb2.x1-fb2.x0),py=fb2.y1-PY[i]/(bb.max.y)*(fb2.y1-fb2.y0);uvf[i*2]=px/IFc.w;uvf[i*2+1]=1-py/IFc.h;
   w2[i]=vf[i]?clamp((nr.getZ(i)-0.25)/0.35,0,1):0}
  geo.setAttribute('uvF',new T.BufferAttribute(uvf,2));geo.setAttribute('wgt',new T.BufferAttribute(w2,1))}
 // 骨組み
 const o=new T.Group(),pv=[0,legTop,HZ],pivot=joint('pivot',o,...pv),body=joint('body',pivot,-pv[0],-pv[1],-pv[2]),J={},W={};
 const put=(nm,parent,w)=>{W[nm]=V(...w);const pw=parent===body?V(0,0,0):W[parent.name];J[nm]=joint(nm,parent,w[0]-pw.x,w[1]-pw.y,w[2]-pw.z);return J[nm]};
 put('torso',body,[0,midY,midZ]);
 const croc=stage.boss==='swamp_croc',mouthCfg=MOUTHS[stage.boss];
 const neckW=[0,Math.max(midY,hy)+0.1,FZ-0.15];const bone=(name,at)=>mouthCfg?.bones?[0,mouthCfg.bones[name][1],mouthCfg.bones[name][0]]:at;
 if(mouthCfg?.bones)[hz,hy]=mouthCfg.bones.head;
 put('neck',J.torso,bone('neck',neckW));put('head',J.neck,bone('head',[0,hy+0.05,hz-0.25]));
 put('jaw',J.head,croc?crocHinge.toArray():mouthCfg?hingeOf(mouthCfg):[0,hy-0.35,hz]);
 for(const [u,l,f] of [['fUL','fLL','fL'],['fUR','fLR','fR'],['bUL','bLL','bL'],['bUR','bLR','bR']]){put(u,J.torso,[F[f][0],legTop,F[f][1]]);put(l,J[u],[F[f][0],legTop*0.48,F[f][1]])}
 if(croc){const root=HZ-.23;put('tail1',J.torso,[0,top*.52,root]);put('tail2',J.tail1,[0,top*.43,(root+zmin)*.5])}
 else{put('tail1',J.torso,[0,top-(top-belly)*0.25,zmin+0.45]);put('tail2',J.tail1,[0,top-(top-belly)*0.6,zmin+0.15])}
 o.updateMatrixWorld(true);
 const seg={torso:[V(0,midY,HZ-0.2),V(0,midY,FZ+0.1)],neck:[W.neck.clone(),W.head.clone()],head:[W.head.clone(),V(0,hy,zmax)],jaw:[W.jaw.clone(),W.jaw.clone()],tail1:[W.tail1.clone(),W.tail2.clone()],tail2:[W.tail2.clone(),V(0,belly,zmin)]};
 for(const [u,l] of [['fUL','fLL'],['fUR','fLR'],['bUL','bLL'],['bUR','bLR']]){seg[u]=[W[u].clone(),W[l].clone()];seg[l]=[W[l].clone(),V(W[l].x,0,W[l].z)]}
 // ワニは口の線で上下に切り、下あごを別の形にする
 const split=croc?separateCrocJaw(geo):null;if(split){geo.dispose();geo=split.upper;pos=geo.attributes.position;n=pos.count}
 let mouth=null;
 if(mouthCfg){mouth=openMouth(geo,mouthCfg);geo.dispose();geo=mouth.geometry;pos=geo.attributes.position;n=pos.count}
 const BN=['torso',...MN],bones=BN.map(nm=>J[nm]),bi=new Uint16Array(n*4),bw=new Float32Array(n*4),p=V(),ab=V(),ap=V();
 const dseg=nm=>{const [s0,s1]=seg[nm];ab.subVectors(s1,s0);ap.subVectors(p,s0);const L=ab.lengthSq(),t=L?clamp(ap.dot(ab)/L,0,1):0;return ap.addScaledVector(ab,-t).length()};
 for(let i=0;i<n;i++){p.fromBufferAttribute(pos,i);const c=[];
  if(croc&&p.z>=crocHinge.z-1e-5){bi[i*4]=BN.indexOf('head');bw[i*4]=1;continue}
  BN.forEach((nm,j)=>{if(nm==='jaw')return;const leg=/^[fb][UL][LR]$/.test(nm);
   if(leg){const front=nm[0]==='f',left=nm[2]==='L';if(p.y>legTop+0.15||(front?p.z<midZ:p.z>midZ)||(left?p.x<-0.05:p.x>0.05))return}
   if((nm==='neck'||nm==='head')&&p.z<FZ-0.3)return;if(nm.startsWith('tail')&&p.z>HZ-0.15)return;
   let d=dseg(nm);if(nm==='torso')d*=0.55;c.push([j,d])});
  c.sort((x,y)=>x[1]-y[1]);let sum=0;const tp=c.slice(0,3).map(([j,d])=>{const w=1/Math.pow(Math.max(d,0.03),4);sum+=w;return [j,w]});tp.forEach(([j,w],q)=>{bi[i*4+q]=j;bw[i*4+q]=w/sum})}
 geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(bi,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(bw,4));
 if(mouth)gripSkin(mouth,BN.indexOf('head'),BN.indexOf('jaw'));
 const material=model?source.material:projMat(await loadTex(BULL3D.face.replace('.png','_fill.jpg')+QV),await loadTex(BULL3D.img.replace('.png','_fill.jpg')+QV));
 const skel=new T.Skeleton(bones),sm=new T.SkinnedMesh(geo,material);sm.castShadow=true;sm.frustumCulled=false;o.add(sm);sm.bind(skel,sm.matrixWorld);
 let inside=null;
 if(mouth){material.side=T.DoubleSide;inside=insideMesh(mouth.inside,BN.indexOf('head'),BN.indexOf('jaw'));o.add(inside);inside.bind(skel,sm.matrixWorld)}
 if(split){
  const dark=new T.MeshBasicMaterial({color:0x39201e,side:T.DoubleSide}),attach=(geometry,mat,parent)=>{const m=new T.Mesh(geometry.translate(-W[parent].x,-W[parent].y,-W[parent].z),mat);J[parent].add(m);return m};
  attach(split.lower,material,'jaw').castShadow=true;attach(split.inside.clone(),dark,'head');attach(split.inside,dark,'jaw');
  const cone=new T.ConeGeometry(.022,.073,5),ivory=toon(0xd8c9a0);
  for(const [x,y,z] of split.teeth)for(const parent of ['head','jaw']){
   const upper=parent==='head',tooth=new T.Mesh(cone,ivory);tooth.position.set(x-W[parent].x,y-W[parent].y+(upper?-.025:.023),z-W[parent].z+(upper?0:.022));if(upper)tooth.rotation.z=Math.PI;J[parent].add(tooth);
  }
 }
 if(!model){const ol=new T.SkinnedMesh(geo,olMat(0.025));ol.frustumCulled=false;o.add(ol);ol.bind(skel,sm.matrixWorld);}
 // 目（怒ると赤く光る）
 const eyes=[];for(const x of[-1,1]){const e=new T.Mesh(SPH,new T.MeshBasicMaterial({color:0xffd040,transparent:true,opacity:0}));e.name='eye';e.scale.setScalar(0.06);e.position.set(x*0.42,0.12,0.25);const at=mouthCfg?.eyes;if(at){e.scale.setScalar(at[3]);e.position.set(x*at[0]+(at[4]||0),at[1]-W.head.y,at[2]+x*(at[5]||0)-W.head.z)}J.head.add(e);eyes.push(e)}
 return {o,pivot,body,J,rig:{J,names:MN,n:MN.length},bx:-pv[0],by:-pv[1],bz:-pv[2],skinned:true,mouth:mouthCfg&&(m=>{const nod=mouthCfg.nod||1;m.J.neck.rotation.x*=nod;m.J.head.rotation.x*=nod;m.J.jaw.rotation.x*=mouthCfg.gain;inside.setOpen(m.J.jaw.rotation.x)}),mouthPoint:croc?()=>J.jaw.localToWorld(V(0,.08,(zmax-W.jaw.z)*.6)):mouthCfg&&(()=>J.jaw.localToWorld(V(0,mouthCfg.floor*-.4,(zmax-W.jaw.z)*.45))),FZ,HZ,LX,midY,midZ,bodyR:(top-belly)*0.62,headZ:hz-W.head.z,tailTip:W.tail2.z-zmin}}
