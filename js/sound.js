// 音（短い効果音を合成）
let AC=null;export function audio(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state!=='running')AC.resume()?.catch?.(()=>{})}
export const silent=()=>AC?.state!=='running';
// iPhone：消音スイッチが入っていても、ゲームの音を出す
try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
function noise(dur){const b=AC.createBuffer(1,AC.sampleRate*dur,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const s=AC.createBufferSource();s.buffer=b;return s}
function env(g,t,a,peak,dec){g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+a+dec)}
export function sfx(k){if(!AC)return;const t=AC.currentTime,out=AC.destination;
 const nz=(dur,type,f0,f1,peak,q=1)=>{const s=noise(dur),f=AC.createBiquadFilter(),g=AC.createGain();f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+dur);env(g,t,0.01,peak,dur);s.connect(f).connect(g).connect(out);s.start(t);s.stop(t+dur+0.05)};
 const tone=(dur,type,f0,f1,peak)=>{const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);env(g,t,0.005,peak,dur);o.connect(g).connect(out);o.start(t);o.stop(t+dur+0.05)};
 if(k.startsWith('swing')){const lv=+k[5]||0;nz(0.22+lv*0.05,'bandpass',600,2200+lv*400,0.25+lv*0.08,1.2)}
 else if(k==='hit'){nz(0.15,'lowpass',2500,300,0.6);tone(0.18,'sine',140,50,0.7)}
 else if(k==='hitBig'){nz(0.28,'lowpass',3000,200,0.8);tone(0.32,'sine',120,35,0.9)}
 else if(k==='hurt'){tone(0.25,'square',300,90,0.15);nz(0.2,'lowpass',1200,200,0.4)}
 else if(k==='roar'){nz(1.4,'bandpass',300,160,0.6,2);tone(1.4,'sawtooth',95,60,0.2);tone(1.2,'sawtooth',140,85,0.12)}
 else if(k==='roarS'){nz(0.5,'bandpass',400,200,0.4,2);tone(0.5,'sawtooth',120,70,0.12)}
 else if(k==='stomp'){tone(0.5,'sine',90,30,0.9);nz(0.5,'lowpass',800,100,0.7)}
 else if(k==='step'){tone(0.12,'sine',80,40,0.35)}
 else if(k==='scrape'){nz(0.25,'lowpass',1500,400,0.25)}
 else if(k.startsWith('charge')){tone(0.15,'triangle',400+(+k[6])*200,800+(+k[6])*300,0.18)}
 else if(k==='sheathe'){nz(0.12,'highpass',3000,5000,0.15)}}
