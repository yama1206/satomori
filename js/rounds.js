// 自分だけの進み具合：強化の3択と、設置の選択。新しい戦いで全部消える
import {H} from './state.js?v=0.2.0';
import {BOONS,offer} from './boons.js?v=0.2.0';
import {ask,def} from './defense.js?v=0.2.0';
import {sfx} from './sound.js?v=0.2.0';

export const run={wave:1,phase:'prep',choices:null,at:0,taken:[]};
export function newRound(){Object.assign(run,{wave:1,phase:'prep',choices:null,at:0,taken:[]})}
export function choose(i){
 const id=run.choices?.[i];if(!id)return;
 run.choices=null;run.taken.push(id);sfx('charge2');
 if(BOONS[id].team)ask({type:'team-boon',id});else BOONS[id].apply(H.buffs);
}
// 波が終わったら3つ見せる。選ばないまま次の波が来たら、今の選択をもらう
export function followRun(){
 const changed=def.phase!==run.phase||def.wave!==run.wave;
 if(changed&&def.phase==='prep'&&def.wave>run.wave)Object.assign(run,{choices:offer(),at:0});
 if(def.phase!=='prep'&&run.choices)choose(run.at);
 const from=run.phase;run.phase=def.phase;run.wave=def.wave;
 return changed?from:null;
}
