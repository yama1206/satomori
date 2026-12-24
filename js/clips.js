// 狩人の動き（キー姿勢）。武器の技の表は hunter-moves.js
import {clip,EASE} from './kit.js?v=0.8.1';
import {weapon,weaponType,ranged,MOVESET} from './state.js?v=0.8.1';
// ---------- 狩人の姿勢 ----------
const hp0=(o)=>Object.assign({uArmL:[0,0,0.12],uArmR:[0,0,-0.12],fArmL:[-0.2,0,0],fArmR:[-0.2,0,0]},o);
export const STAND=hp0({uArmL:[.025,0,.14],uArmR:[.025,0,-.14],fArmL:[-.08,0,-.065],fArmR:[-.08,0,.065],handL:[.025,0,.015],handR:[.025,0,-.015]});
export const GUARD={spine:[0.06,-0.28,0],chest:[0.04,-0.12,0],head:[0,0.36,0],uArmR:[-0.55,0,-0.22],fArmR:[-0.95,0,0],handR:[0.95,0,0],uArmL:[-0.5,0,0.3],fArmL:[-1,0,0],
 thighL:[-0.18,0,0.08],shinL:[0.28,0,0],footL:[-0.08,0,0],thighR:[0.2,0,-0.1],shinR:[0.22,0,0],footR:[-0.15,0,0],_r:[-0.05,0,0]};
// 弓は左手だけで持つので、右手は剣を握る形にせず、立ち姿と同じように下ろす
if(ranged)for(const n of ['uArmR','fArmR','handR'])GUARD[n]=STAND[n];
export const HC={};
export function mkHunterClips(rig){const G=GUARD;
 HC.atk1=clip(rig,G,[[0,{}],
  [0.42,{spine:[-0.25,-0.1,0],chest:[-0.15,0,0],head:[0.25,0.1,0],uArmR:[-2.9,0,-0.1],fArmR:[-0.5,0,0],handR:[-0.8,0,0],thighL:[-0.35,0,0.1],shinL:[0.35,0,0],thighR:[0.3,0,-0.1],shinR:[0.15,0,0],_r:[-0.08,0,0]},'out'],
  [0.46,{spine:[-0.28,-0.1,0],chest:[-0.17,0,0],head:[0.28,0.1,0],uArmR:[-2.95,0,-0.1],fArmR:[-0.5,0,0],handR:[-0.85,0,0],thighL:[-0.38,0,0.1],shinL:[0.4,0,0],thighR:[0.32,0,-0.1],shinR:[0.18,0,0],_r:[-0.1,0,0]}],
  [0.57,{spine:[0.55,-0.05,0],chest:[0.3,0,0],head:[-0.5,0,0],uArmR:[-1.0,0,-0.1],fArmR:[-0.2,0,0],handR:[0.6,0,0],thighL:[-0.85,0,0.1],shinL:[0.95,0,0],footL:[-0.1,0,0],thighR:[0.55,0,-0.1],shinR:[0.3,0,0],_r:[-0.3,0.25,0]},'in'],
  [0.8,{spine:[0.62,-0.05,0],chest:[0.32,0,0],head:[-0.55,0,0],uArmR:[-0.9,0,-0.1],fArmR:[-0.15,0,0],handR:[0.72,0,0],thighL:[-0.9,0,0.1],shinL:[1.0,0,0],footL:[-0.1,0,0],thighR:[0.6,0,-0.1],shinR:[0.32,0,0],_r:[-0.32,0.28,0]},'out'],
  [1.35,{}]],{hold:0.46,hit:[0.49,0.6],win:[0.62,1.25],cancel:0.85,move:[[0.42,0.6,0.8]],dmg:[100,145,195,260],next:'atk2',stop:[0.09,0.04]});
 HC.atk2=clip(rig,G,[[0,{}],
  [0.36,{spine:[0.12,-1.25,0],chest:[0.02,-0.4,0],head:[0,1.25,0],uArmR:[-1.3,0,-0.45],fArmR:[-0.3,0,0],handR:[1.4,0,1.4],thighL:[-0.3,0,0.25],shinL:[0.42,0,0],thighR:[0.22,0,-0.3],shinR:[0.4,0,0],_r:[-0.15,0,0]},'out'],
  [0.55,{spine:[0.15,1.15,0],chest:[0.05,0.42,0],head:[0,-1.05,0],uArmR:[-1.3,0,-0.45],fArmR:[-0.3,0,0],handR:[1.4,0,1.4],thighL:[-0.45,0,0.3],shinL:[0.5,0,0],thighR:[0.35,0,-0.3],shinR:[0.35,0,0],_r:[-0.2,0.3,0]},'in2'],
  [0.72,{spine:[0.18,1.3,0],chest:[0.06,0.45,0],head:[0,-1.15,0],uArmR:[-1.2,0,-0.45],fArmR:[-0.3,0,0],handR:[1.4,0,1.4],thighL:[-0.45,0,0.3],shinL:[0.5,0,0],thighR:[0.35,0,-0.3],shinR:[0.35,0,0],_r:[-0.2,0.32,0]},'out'],
  [1.25,{}]],{hit:[0.39,0.56],win:[0.6,1.15],cancel:0.75,move:[[0.34,0.56,0.6]],dmg:[95],next:'atk3',stop:[0.07,0]});
 HC.atk3=clip(rig,G,[[0,{}],
  [0.3,{spine:[0.55,0.3,0],chest:[0.2,0,0],head:[-0.4,-0.2,0],uArmR:[-0.3,0,-0.2],fArmR:[-0.2,0,0],handR:[1.0,0,0],thighL:[-0.6,0,0.1],shinL:[0.9,0,0],thighR:[0.4,0,-0.1],shinR:[0.6,0,0],_r:[-0.3,0,0]},'out'],
  [0.48,{spine:[-0.3,-0.2,0],chest:[-0.2,0,0],head:[0.3,0.1,0],uArmR:[-2.6,0,-0.1],fArmR:[-0.3,0,0],handR:[1.2,0,0],thighL:[-0.25,0,0.1],shinL:[0.2,0,0],thighR:[0.3,0,-0.1],shinR:[0.1,0,0],_r:[0.02,0.3,0]},'in2'],
  [0.65,{spine:[-0.34,-0.2,0],chest:[-0.22,0,0],head:[0.32,0.1,0],uArmR:[-2.7,0,-0.1],fArmR:[-0.35,0,0],handR:[1.1,0,0],thighL:[-0.25,0,0.1],shinL:[0.2,0,0],thighR:[0.3,0,-0.1],shinR:[0.1,0,0],_r:[0.02,0.32,0]},'out'],
  [1.15,{}]],{hit:[0.32,0.5],win:[0.55,1.05],cancel:0.7,move:[[0.28,0.48,0.5]],dmg:[90],next:'atk1',stop:[0.07,0]});
 // モンハン風の技：もんだんモーションが無い武器はこの手付けの姿勢で動く
 const STYLE={
  over:[{spine:[-.25,-.1,0],chest:[-.15,0,0],uArmR:[-2.9,0,-.1],fArmR:[-.5,0,0],handR:[-.8,0,0],_r:[-.08,0,0]},
   {spine:[.55,-.05,0],chest:[.3,0,0],head:[-.5,0,0],uArmR:[-1,0,-.1],fArmR:[-.2,0,0],handR:[.6,0,0],thighL:[-.85,0,.1],shinL:[.95,0,0],thighR:[.55,0,-.1],_r:[-.3,.25,0]}],
  side:[{spine:[.12,-1.25,0],chest:[.02,-.4,0],head:[0,1.25,0],uArmR:[-1.3,0,-.45],fArmR:[-.3,0,0],handR:[1.4,0,1.4]},
   {spine:[.15,1.15,0],chest:[.05,.42,0],head:[0,-1.05,0],uArmR:[-1.3,0,-.45],fArmR:[-.3,0,0],handR:[1.4,0,1.4],thighL:[-.45,0,.3],shinL:[.5,0,0],_r:[-.2,.3,0]}],
  thrust:[{uArmR:[-.85,0,-.28],fArmR:[-1.7,0,0],spine:[-.1,-.3,0]},{uArmR:[-1.6,0,-.06],fArmR:[-.14,0,0],spine:[.18,.2,0],thighL:[-.6,0,.1],shinL:[.6,0,0]}],
  upper:[{spine:[.55,.3,0],chest:[.2,0,0],uArmR:[-.3,0,-.2],handR:[1,0,0],thighL:[-.6,0,.1],shinL:[.9,0,0],_r:[-.3,0,0]},
   {spine:[-.3,-.2,0],chest:[-.2,0,0],uArmR:[-2.6,0,-.1],fArmR:[-.3,0,0],handR:[1.2,0,0],_r:[.02,.3,0]}],
  spin:[{spine:[.1,-1.3,0],chest:[0,-.4,0],uArmR:[-1.3,0,-.5],uArmL:[-1.2,0,.5]},{spine:[.1,1.4,0],chest:[0,.45,0],uArmR:[-1.3,0,-.5],uArmL:[-1.2,0,.5],_r:[-.1,.4,0]}],
  tackle:[{spine:[.3,-.6,0],uArmR:[-.4,0,-.5],uArmL:[-.3,0,.6]},{spine:[.45,-.9,0],chest:[.2,-.3,0],uArmL:[-.3,0,.9],thighL:[-.8,0,.1],shinL:[.8,0,0],_r:[-.25,0,0]}],
  bash:[{uArmL:[-.6,0,.6],spine:[0,.4,0]},{uArmL:[-1.5,0,.1],fArmL:[-.2,0,0],spine:[.2,-.5,0],_r:[-.1,0,0]}],
  shot:[{chest:[0,-.35,0],uArmL:[-1.55,0,.06],fArmL:[0,0,0],uArmR:[-1.25,0,-.2],fArmR:[-.6,0,0]},
   {chest:[0,-.4,0],uArmL:[-1.55,0,.06],fArmL:[0,0,0],uArmR:[-1.3,0,-.6],fArmR:[-1.9,0,0]}],
  fade:[{spine:[-.2,0,0],uArmR:[-2.2,0,-.2]},{spine:[.4,.6,0],uArmR:[-1.1,0,-.3],thighR:[-.6,0,0],shinR:[.7,0,0],_r:[-.2,.2,0]}],
  pose:[{chest:[-.2,0,0],uArmR:[-2,0,-.6],uArmL:[-2,0,.6]},{chest:[.1,0,0],uArmR:[-.8,0,-.9],uArmL:[-.8,0,.9]}],
 };
 const CAP={greatsword:.85,tachi:.45,hammer:.6,lance:.42,sword:.32,dual:.28,bow:.5}[weapon.type]||.4;
 for(const [id,m0] of Object.entries(MOVESET.moves)){
  // もんだんモーションの速さが不自然にならないよう、当たりまでの時間をモーションに合わせて伸ばす
  let m=m0;
  if(m0.motion&&(m0.hit||m0.hits)){
   const sp=m0.hits?[m0.hits[0][0],m0.hits.at(-1)[1]]:m0.hit,mid=(sp[0]+sp[1])/2,[,st,ct]=m0.motion;
   const k=Math.max(1,Math.min((ct-st)/1.15,CAP)/mid);
   if(k>1.01){const sc=v=>v*k;m={...m0,dur:sc(m0.dur),hit:m0.hit?.map(sc),hits:m0.hits?.map(w=>w.map(sc)),win:m0.win&&sc(m0.win),cancel:m0.cancel&&sc(m0.cancel),
    hold:m0.hold&&{...m0.hold,at:sc(m0.hold.at)},move:m0.move?.map(([a,b,d])=>[sc(a),sc(b),d]),guardFrames:m0.guardFrames?.map(sc)}}
  }
  const span=m.hits?[m.hits[0][0],m.hits.at(-1)[1]]:m.hit||[m.dur*.4,m.dur*.6];
  const t1=Math.max(.05,Math.min(m.hold?.at??span[0]*.7,span[0]-.03)),t2=Math.max(t1+.04,(span[0]+span[1])/2);
  const [raised,strike]=STYLE[m.style]||STYLE.over;
  let keys=[[0,{}],[t1,raised,'out'],[t2,strike,'in2'],[Math.max(m.dur,t2+.1),{}]];
  if(m.style==='charge'){
   // ため斬り：大剣を真上に振りかぶって止め、真下へまっすぐ振り下ろす
   const up={spine:[-.25,0,0],chest:[-.15,0,0],head:[.25,0,0],uArmR:[-2.9,0,-.1],fArmR:[-.5,0,0],handR:[.5,0,0],thighL:[-.35,0,.1],shinL:[.35,0,0],thighR:[.3,0,-.1],shinR:[.15,0,0],_r:[-.08,0,0]};
   const top={...up,spine:[-.28,0,0],chest:[-.17,0,0],uArmR:[-2.95,0,-.1],handR:[.55,0,0],thighL:[-.38,0,.1],shinL:[.4,0,0],_r:[-.1,0,0]};
   const down={spine:[.55,0,0],chest:[.3,0,0],head:[-.5,0,0],uArmR:[-1,0,-.1],fArmR:[-.2,0,0],handR:[.6,0,0],thighL:[-.85,0,.1],shinL:[.95,0,0],footL:[-.1,0,0],thighR:[.55,0,-.1],shinR:[.3,0,0],_r:[-.3,0,0]};
   const low={...down,spine:[.62,0,0],chest:[.32,0,0],head:[-.55,0,0],uArmR:[-.9,0,-.1],fArmR:[-.15,0,0],handR:[.72,0,0],thighL:[-.9,0,.1],shinL:[1,0,0],_r:[-.32,0,0]};
   const hold=m.hold?.at??span[0]*.85;
   keys=[[0,{}],[hold*.9,up,'out'],[hold,top],[span[0]+.04,down,'in'],[Math.min(m.dur-.15,span[1]+.22),low,'out'],[m.dur,{}]];
  }
  HC['atk_'+id]=clip(rig,G,keys,{
   id,hold:m.hold?.at,holdBtn:m.hold?.btn,holdMotion:m.hold?.motion,hit:m.hit||(m.hits?span:undefined),hits:m.hits,
   win:[m.win??m.dur*.7,m.dur],cancel:m.cancel??m.dur*.7,move:m.move||[],next:m.next||{},
   dmg:m.dmgs||[Math.round(100*weaponType.power*(m.dmg??1))],stop:weapon.type==='greatsword'?[.09,.04]:[ranged?.035:.055,.025],
   motion:m.motion,armor:m.armor,sweep:m.sweep,guardFrames:m.guardFrames,glow:m.glow,pierce:m.pierce,stun:m.stun,
   reach:m.reach,arc:m.arc,walk:m.walk,repeat:m.repeat,demonOnly:m.demonOnly,
  });
 }
 HC.hop=clip(rig,STAND,[[0,{}],[.1,{spine:[.2,0,0],thighL:[-.5,0,0],shinL:[.8,0,0],thighR:[-.3,0,0],shinR:[.6,0,0],_r:[-.08,0,0]},'out'],[.42,{}]],{move:[[0,.28,2.28,EASE.dodge]],ifr:[.02,.24]});
 const tuck={spine:[0.7,0,0],chest:[0.5,0,0],head:[0.5,0,0],thighL:[-1.9,0,0.1],shinL:[2.2,0,0],thighR:[-1.9,0,-0.1],shinR:[2.2,0,0],uArmL:[-1.2,0,0.3],fArmL:[-1.5,0,0],uArmR:[-1.2,0,-0.3],fArmR:[-1.5,0,0]};
 HC.roll=clip(rig,STAND,[[0,{spine:[0.3,0,0],thighL:[-0.6,0,0],shinL:[0.9,0,0],thighR:[-0.3,0,0],shinR:[0.6,0,0],_r:[-0.15,0,0]}],
  [0.1,Object.assign({},tuck,{_r:[-0.25,0,0.9]}),'in2'],[0.3,Object.assign({},tuck,{_r:[-0.15,0,3.3]}),'lin'],[0.46,Object.assign({},tuck,{_r:[-0.25,0,5.6]}),'lin'],
  [0.56,{spine:[0.35,0,0],thighL:[-0.9,0,0.1],shinL:[1.3,0,0],thighR:[-0.2,0,-0.1],shinR:[0.6,0,0],_r:[-0.3,0,2*Math.PI]},'out'],[0.72,{_r:[-0.05,0,2*Math.PI]}]],{move:[[0,0.56,4.08,EASE.dodge]],ifr:[0.03,0.4]});
 HC.hit=clip(rig,STAND,[[0,{}],[0.1,{spine:[-0.45,0,0.2],head:[-0.35,0,0],uArmL:[0.4,0,0.5],uArmR:[0.4,0,-0.5],thighL:[-0.3,0,0],shinL:[0.4,0,0],_r:[-0.08,-0.15,0]},'out'],[0.5,{}]]);
 const lie={spine:[0.1,0,0],head:[0.3,0,0],uArmL:[0,0,1.2],uArmR:[0,0,-1.2],thighL:[-0.3,0,0.2],thighR:[-0.1,0,-0.2],shinL:[0.5,0,0],_r:[-0.45,0,-Math.PI/2]};
 HC.down=clip(rig,STAND,[[0,{}],[0.18,{spine:[-0.5,0,0],head:[-0.4,0,0],uArmL:[-1.5,0,0.8],uArmR:[-1.5,0,-0.8],thighL:[-0.8,0,0],shinL:[1.2,0,0],thighR:[-0.4,0,0],shinR:[0.8,0,0],_r:[0.35,0,-0.9]},'out'],
  [0.45,lie,'in2'],[0.55,Object.assign({},lie,{_r:[-0.4,0,-Math.PI/2]})],[1.4,lie],
  [1.85,{spine:[0.4,0,0],thighL:[-1.5,0,0.1],shinL:[2.1,0,0],thighR:[-0.3,0,0],shinR:[1.9,0,0],footR:[0.6,0,0],uArmL:[-0.4,0,0.2],uArmR:[-0.3,0,-0.2],_r:[-0.42,0,0]}],[2.25,{}]],{ifr:[0,2.1]});
 HC.cover=clip(rig,STAND,[[0,{}],[0.15,{spine:[0.45,0,0],head:[0.35,0,0],uArmL:[-2.3,0,0.75],fArmL:[-2.0,0,0],uArmR:[-2.3,0,-0.75],fArmR:[-2.0,0,0],thighL:[-0.6,0,0.15],shinL:[0.9,0,0],thighR:[-0.3,0,-0.15],shinR:[0.7,0,0],_r:[-0.2,0,0]},'out'],
  [1.2,{spine:[0.5,0,0],head:[0.4,0,0],uArmL:[-2.3,0,0.75],fArmL:[-2.0,0,0],uArmR:[-2.3,0,-0.75],fArmR:[-2.0,0,0],thighL:[-0.6,0,0.15],shinL:[0.9,0,0],thighR:[-0.3,0,-0.15],shinR:[0.7,0,0],_r:[-0.22,0,0]}],[1.5,{}]]);
 HC.sheathe=clip(rig,G,[[0,{}],[0.35,{uArmR:[-2.6,0,-0.5],fArmR:[-1.7,0,0],handR:[-0.6,0,0],head:[0,0.2,0],spine:[0.05,-0.15,0]},'out'],[0.45,{uArmR:[-2.7,0,-0.5],fArmR:[-1.8,0,0],handR:[-0.6,0,0]}],[0.8,STAND]],{swap:0.4});
 HC.draw=clip(rig,STAND,[[0,{}],[.35,{uArmR:[-2.6,0,-.5],fArmR:[-1.7,0,0],handR:[-.6,0,0]}],[.8,G]],{swap:.34});
 HC.drawn=G}

