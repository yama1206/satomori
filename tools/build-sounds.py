"""効果音を作る：CC0 の素材（snd/SOURCES.md）を重ね、高さ・長さ・大きさをそろえて snd/*.mp3 に書き出す。

使い方：python tools/build-sounds.py 素材のフォルダー   （numpy と ffmpeg が要る。素材は配布元の zip をほどいた物）
沼の獣の音は計算だけで作るので、python tools/build-sounds.py --swamp で、素材がなくても作り直せる。
"""
import subprocess, sys
from pathlib import Path
import numpy as np

SR = 44100
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent/'snd'
FILES = {p.name: p for p in sorted(SRC.rglob('*')) if p.suffix in ('.ogg', '.wav', '.mp3') and not p.name.startswith('._') and '__MACOSX' not in str(p)}
noise = np.random.default_rng(7)

def read(name, rate=1.0, start=0, length=None):
    path = SRC/name if '/' in name else FILES[name]
    # rate：1より小さいと、低くゆっくりになる
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-af', f'aresample={SR},asetrate={int(SR*rate)},aresample={SR}', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float)
    if start == 0 and length is None: # 前後の無音を落とす
        on = np.where(np.abs(x) > np.abs(x).max()*.02)[0]; x = x[max(0, on[0]-60):on[-1]+400]
    else: x = x[int(start*SR):None if length is None else int((start+length)*SR)]
    return x/np.abs(x).max()

def band(x, low, high): # 周波数でけずる（端はなだらか）
    f = np.fft.rfftfreq(len(x)*2, 1/SR)+1e-9
    return np.fft.irfft(np.fft.rfft(x, len(x)*2)/np.sqrt(1+(low/f)**4)/np.sqrt(1+(f/high)**4))[:len(x)]
def fade(x, tail=.03, head=.002):
    x = x.copy(); a, b = min(len(x), int(head*SR)), min(len(x), int(tail*SR)); x[:a] *= np.linspace(0, 1, a); x[len(x)-b:] *= np.linspace(1, 0, b)**2; return x
def mix(*layers): # (音, 大きさ, 始まる秒)
    out = np.zeros(max(int(at*SR)+len(x) for x, _, at in layers))
    for x, gain, at in layers: i = int(at*SR); out[i:i+len(x)] += fade(x)*gain
    return out
def whoosh(seconds, low, high, peak=.55): # 風切り：大きくなって消える雑音
    t = np.linspace(0, 1, int(seconds*SR)); shape = np.where(t < peak, (t/peak)**2, np.clip((1-t)/(1-peak), 0, 1)**1.6)
    x = band(noise.normal(size=len(t)), low, high)*shape; return x/np.abs(x).max()
def thump(f0, f1, seconds): # 低い打撃
    t = np.arange(int(seconds*SR))/SR; f = f1+(f0-f1)*np.exp(-t*22); return np.tanh(2.5*np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*5/seconds)) # 倍音を足して、スマホの小さなスピーカーでも聞こえるように
def drum(f=82, seconds=.9): # 和太鼓
    t = np.arange(int(seconds*SR))/SR; skin = band(noise.normal(size=len(t)), 200, 1800)*np.exp(-t*60); skin /= np.abs(skin).max()
    return mix((thump(f*1.7, f, seconds), 1, 0), (thump(f*2.6, f*1.59, seconds*.5), .35, 0), (skin, .35, 0))
def ring(freqs, seconds, attack=.004): # 鈴・ため
    t = np.arange(int(seconds*SR))/SR; x = sum(np.sin(2*np.pi*f*t)*np.exp(-t*(3+i*1.5)/seconds)/(i+1) for i, f in enumerate(freqs)); return x*np.minimum(1, t/attack)/len(freqs)

def save(name, x, loud=.2, kbps=80, once=True):
    if once: x = fade(x)
    x = band(x, 45, 16000); heard = band(x, 110, 9000)
    n = int(.05*SR); total = np.cumsum(np.concatenate([np.zeros(n), heard**2, np.zeros(n)])); power = np.sqrt((total[n:]-total[:-n]).max()/n); x = np.tanh(x*loud/power*1.05)*.95 # 感じる大きさをそろえる
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', f'{kbps}k', '-map_metadata', '-1', OUT/f'{name}.mp3'], input=x.astype(np.float32).tobytes(), check=True)

R = read
def several(name, items, **kw):
    for i, x in enumerate(items): save(f'{name}{i+1}', x, **kw)

# ---------- 沼の獣（計算だけで作る） ----------
def swamp():
    wet = np.random.default_rng(11)
    def hiss(seconds, low, high): return band(wet.normal(size=int(seconds*SR)), low, high)
    def shape(n, peak=.2): t = np.linspace(0, 1, n); return np.minimum(t/peak, 1)*np.clip((1-t)/(1-peak), 0, 1)**1.3
    def croak(pitch, seconds, rate, bend=0): # 蛙：のどの低い声を、こまかく区切る
        t = np.arange(int(seconds*SR))/SR; f = pitch*(1+bend*t/seconds); p = 2*np.pi*np.cumsum(f)/SR
        voice = sum(np.sin(p*k)*np.exp(-((k*pitch-620)/520)**2) for k in range(1, 16)); pulse = np.maximum(0, np.sin(2*np.pi*rate*t))**1.5
        x = voice*(.12+pulse)*shape(len(t), .12); return x/np.abs(x).max()
    def squelch(seconds, f0, f1, bubbles=5): # ぬめり：しめった雑音と、上がる泡
        n = int(seconds*SR); x = hiss(seconds, 250, 1500)*shape(n, .3)*(.6+.4*np.sin(2*np.pi*27*np.arange(n)/SR)); x /= np.abs(x).max(); layers = [(x, .55, 0)]
        for i in range(bubbles):
            m = int(.07*SR); t = np.arange(m)/m; f = (f0+(f1-f0)*wet.random())*(1+.9*t)
            layers.append((np.sin(2*np.pi*np.cumsum(f)/SR)*np.sin(np.pi*t)**2, .7, seconds*.85*i/bubbles))
        return mix(*layers)
    def puff(seconds, low, high): x = hiss(seconds, low, high)*shape(int(seconds*SR), .08); return x/np.abs(x).max()
    several('frog', [croak(118, .42, 24, .12), croak(104, .5, 20, .18)], loud=.16)
    save('frogHurt', croak(190, .18, 30, -.3), loud=.12)
    save('frogDie', mix((croak(128, .62, 17, -.45), 1, 0), (squelch(.3, 260, 520, 3), .6, .35)), loud=.16)
    several('leech', [squelch(.34, 260, 620), squelch(.4, 220, 540, 6)], loud=.12)
    save('leechHurt', squelch(.18, 420, 800, 3), loud=.11)
    save('leechDie', mix((squelch(.5, 180, 420, 7), 1, 0), (thump(130, 60, .2), .5, .05)), loud=.15)
    save('shroom', mix((whoosh(.7, 160, 900, .85), 1, 0), (croak(70, .6, 11, .3), .35, .05)), loud=.12) # 息を吸ってふくらむ
    save('shroomHurt', mix((thump(210, 110, .14), 1, 0), (puff(.16, 500, 2600), .5, 0)), loud=.12)
    save('shroomDie', mix((thump(150, 55, .3), 1, 0), (puff(.7, 300, 2400), .7, .05)), loud=.16)
    save('spore', mix((thump(180, 70, .22), .8, 0), (puff(.9, 350, 3400), 1, 0)), loud=.18)

def main():
    for old in OUT.glob('*.mp3'): old.unlink()
    # ---------- 狩人 ----------
    several('swing', [mix((whoosh(.34, 260, 2200), 1, 0), (R(s, .8), .45, .1)) for s in ('swish_2.wav', 'swish_4.wav')])
    several('swingBig', [mix((whoosh(.46, 150, 1700, .5), 1, 0), (whoosh(.3, 900, 5000, .6), .25, .1), (R(s, .55), .6, .12)) for s in ('swish_3.wav', 'swish_2.wav')])
    several('hit', [mix((R(a), .8, 0), (R(b, .8), .7, .005), (thump(170, 60, .16), .8, 0)) for a, b in (('chop.ogg', 'blade_03.ogg'), ('attack_01.ogg', 'sword_clash.4.ogg'), ('hit_03.ogg', 'blade_01.ogg'))])
    several('hitBig', [mix((R(a, .75), .8, 0), (R(b, .8), .8, 0), (R('sword_clash.9.ogg', .8), .25, .01), (thump(150, 42, .36), 1.1, 0)) for a, b in (('chop.ogg', 'slam_02.ogg'), ('attack_01.ogg', 'slam_04.ogg'))], loud=.26)
    several('guard', [mix((R(a, .85), .8, 0), (R('metal_slam_01.ogg', .9), .7, 0), (thump(140, 60, .2), .7, 0)) for a in ('sword_clash.1.ogg', 'sword_clash.9.ogg')])
    several('hurt', [mix((R(a, .9), .9, 0), (R('dropLeather.ogg'), .7, 0), (thump(160, 55, .2), .9, 0)) for a in ('hit_04.ogg', 'sfx100v2_hit_01.ogg')])
    several('roll', [mix((R(a), 1, 0), (R('dropLeather.ogg', .9), .8, .16), (whoosh(.28, 200, 1400), .35, 0)) for a in ('cloth1.ogg', 'cloth2.ogg')], loud=.12)
    save('draw', mix((R('drawKnife2.ogg', .85), 1, 0), (ring([2900, 4350, 6100], .45), .5, .12)), loud=.13)
    save('sheathe', mix((R('drawKnife3.ogg', .9), 1, 0), (R('metalLatch.ogg', .7), .7, .2)), loud=.13)
    save('bowDraw', mix((band(R('creak3.ogg', .8), 200, 3500), .7, 0), (R('handleSmallLeather2.ogg', .9), .7, .05)), loud=.08)
    several('bowShoot', [mix((R('Bow.wav', r), 1, 0), (whoosh(.2, 900, 5200, .25), .4, .08)) for r in (1, .92)], loud=.18)
    several('arrowHit', [mix((R(a), .8, 0), (thump(190, 80, .1), .7, 0)) for a in ('wood_hit_01.ogg', 'eat_02.ogg')], loud=.17)
    for level, base in ((1, 660), (2, 880), (3, 1174)): save(f'charge{level}', mix((ring([base, base*1.5, base*2.01], .5), 1, 0), (whoosh(.35, 1200, 6000, .3), .12*level, 0)), loud=.12)
    several('step', [band(R(f'footstep0{i}.ogg', .9), 60, 2600) for i in (0, 1, 2, 7)], loud=.1)
    save('down', mix((R('slam_03.ogg', .8), 1, 0), (R('dropLeather.ogg', .7), .8, .05), (R('metal_falling_02.ogg', .8), .25, .15)))
    save('rise', mix((ring([392, 587, 784, 1175], 1.4, .05), 1, 0), (ring([784, 1175], 1.2, .05), .5, .18)), loud=.13)
    save('thunder', mix((R('sfx100v2_thunder_01.ogg', 1.5, .6, 1.3), 1, 0), (R('sfx100v2_hit_03.ogg'), .6, 0)))
    # ---------- 小型獣 ----------
    several('boar', [mix((R('boar_0.ogg', r), 1, 0), (R('grunt_06.ogg', g), .55, .02)) for r, g in ((.95, 1.05), (.85, .95))], loud=.17)
    save('boarHurt', mix((R('boar_0.ogg', 1.25), 1, 0), (R('grunt_04.ogg', 1.05), .5, 0)), loud=.16)
    save('boarDie', mix((R('grunt_07.ogg', .9), .8, 0), (R('boar_0.ogg', .75), .9, .1), (R('slam_02.ogg', .8), .8, .55)), loud=.18)
    several('rat', [R('qubodupSqueakyRatAttack.ogg', r) for r in (.95, .85)], loud=.1)
    save('ratHurt', R('qubodupSqueakyRatPain.ogg', .92), loud=.1)
    save('ratDie', mix((R('qubodupSqueakyRatDeath.ogg', .85), 1, 0), (R('dropLeather.ogg', 1.1), .5, .3)), loud=.12)
    several('slime', [R(a) for a in ('water-splash-slime-sfx/slime_04.ogg', 'water-splash-slime-sfx/slime_15.ogg', 'water-splash-slime-sfx/slime_16.ogg')], loud=.12)
    save('slimeHurt', R('creature_slime_02.ogg'), loud=.13)
    save('slimeSlam', mix((R('splash_02.ogg', .8), 1, 0), (thump(130, 50, .25), .8, 0)))
    save('slimeDie', mix((R('creature_slime_01.ogg', .8), 1, 0), (R('bubble_01.ogg'), .6, .25)), loud=.17)
    # ---------- 暴角獣 ----------
    save('roar', mix((R('monster_roar.wav', 1.1, .15, 2.4), 1, 0), (R('monster_20.ogg', .6), .6, .1), (R('gorilla_snarl_02.ogg', .55), .3, .15)), loud=.3)
    several('growl', [R('monster_07.ogg', .8), R('roar_02.ogg', .7), mix((R('creature_roar_03.ogg', .7), 1, 0), (R('snore_02.ogg', .8), .5, .1))], loud=.2)
    save('bullHurt', mix((R('roar_04.ogg', .62), 1, 0), (R('troll_01.ogg', .6), .6, .05)), loud=.24)
    save('bullDie', mix((R('monster_roar.wav', .82, .3, 2.6), 1, 0), (R('die_03.ogg', .45), .5, 0), (R('slam_03.ogg', .5), 1, 1.35)), loud=.3)
    several('hoof', [mix((R(a, .7), 1, 0), (thump(95, 42, .2), 1, 0)) for a in ('sfx100v2_wood_hit_01.ogg', 'wood_hit_09.ogg')], loud=.2)
    several('scrape', [mix((R(a, .8), 1, 0), (whoosh(.4, 300, 2600, .4), .5, 0)) for a in ('stones_02.ogg', 'stones_03.ogg')], loud=.15)
    several('stomp', [mix((R('stomp_01.ogg', .7), 1, 0), (R('explosion.ogg', .4), .7, 0), (R(s, .8), .4, .06), (thump(90, 30, .7), 1.2, 0)) for s in ('stones_01.ogg', 'sfx100v2_stones_02.ogg')], loud=.3)
    # ---------- 設置物と里の門 ----------
    save('build', mix(*[(R(a), 1, t) for a, t in (('wood_hammer_01.ogg', 0), ('hammer_04.ogg', .17), ('wood_hammer_02.ogg', .34))], (thump(120, 60, .2), .7, .34)), loud=.18)
    save('sell', mix((R('wood_falling_05.ogg'), 1, 0), (R('wood_falling_02.ogg'), .7, .2)), loud=.14)
    save('break', mix((R('wood_breaking_01.ogg', .75), 1, 0), (R('wood_breaking_02.ogg', .85), .8, .08), (R('wood_falling_01.ogg', .8), .8, .2), (thump(110, 45, .3), .8, 0)))
    several('woodHit', [mix((R(a, .8), 1, 0), (thump(130, 60, .14), .6, 0)) for a in ('wood_slam_02.ogg', 'wood_hit_04.ogg', 'wood_misc_04.ogg')], loud=.16)
    save('trap', mix((R('metal_spring_01.ogg', .9), .7, 0), (R('sword_clash.8.ogg', .9), .5, 0), (R('wood_close_01.ogg'), .8, 0)), loud=.16)
    save('tower', mix((R('Bow.wav', 1.25), 1, 0), (whoosh(.16, 1200, 6000, .2), .3, .07)), loud=.12)
    save('deny', mix((R('wooden_01.ogg', .75), 1, 0), (R('wooden_01.ogg', .67), 1, .12)), loud=.13)
    several('core', [mix((R(s, .7), 1, 0), (R(w, .6), .9, 0), (R('wood_breaking_02.ogg', .9), .35, .05), (thump(100, 38, .4), 1, 0)) for s, w in (('slam_06.ogg', 'wood_slam_02.ogg'), ('slam_04.ogg', 'wood_hit_04.ogg'))], loud=.24)
    save('alarm', mix(*[(R('metalPot1.ogg', 1.3, 0, .35), 1, t) for t in (0, .22, .44)]), loud=.17) # 半鐘
    # ---------- 合図（太鼓・拍子木・鐘） ----------
    clap = lambda r: mix((R('wood_hit_07.ogg', r), 1, 0), (ring([1500*r, 2650*r], .18), .5, 0))
    save('wave', mix((drum(), 1, 0), (drum(), .85, .36), (drum(74), 1.1, .72), (drum(74), .4, .84)), loud=.28)
    save('bossWave', mix(*[(drum(70+i % 2*8), .4+.09*i, i*.13) for i in range(8)], (drum(58, 1.6), 1.4, 1.15), (R('gong_01.ogg', .45), .6, 1.15)), loud=.3)
    save('clear', mix((clap(1.9), .8, 0), (clap(1.9), .9, .2), (drum(92), .8, .42), (ring([523, 784, 1046, 1568], 1.5), .9, .42)), loud=.2)
    save('win', mix(*[(drum(80), .5+.06*i, t) for i, t in enumerate((0, .2, .4, .5, .6, .8))], (drum(64, 1.5), 1.2, 1.05), (ring([392, 523, 784, 1046, 1568], 2.4), 1, 1.05), (R('gong_01.ogg', .55), .5, 1.05)), loud=.26)
    save('lose', mix((R('gong_01.ogg', .35), 1, 0), (drum(52, 1.8), 1, 0), (R('spell_fire_03.ogg', .6), .4, .3)), loud=.24)
    save('tick', clap(2.1), loud=.1)
    save('ready', mix((clap(1.7), 1, 0), (clap(2.1), 1, .11)), loud=.13)
    # ---------- 画面 ----------
    save('move', R('switch3.wav', .8), loud=.045)
    save('ok', mix((R('item_wood_02.ogg', 1.2), .8, 0), (ring([1046, 1568], .25), .6, .02)), loud=.1)
    save('back', R('wooden_03.ogg', .9), loud=.08)
    save('boon', mix(*[(ring([f, f*2, f*3.01], .9), 1, i*.09) for i, f in enumerate((587, 784, 880, 1175))], (R('item_gem_01.ogg'), .4, .27)), loud=.15)
    # ---------- 鳴りつづける音（つなぎ目は js/sound.js が消す） ----------
    save('fire', R('x_fireplace-sound-loop/fire.wav', 1, 2, 11), loud=.09, kbps=64, once=False)
    save('forest', R('Forest_Ambience.mp3', 1, 1, 26), loud=.05, kbps=64, once=False)
    # ---------- 森の獣（乱数の順を変えないよう、最後に足す） ----------
    def buzz(f, seconds, rise=0): # 蜂の羽音：こまかくふるえる低い音
        t = np.arange(int(seconds*SR))/SR; p = 2*np.pi*np.cumsum(f*(1+rise*t/seconds+.03*np.sin(2*np.pi*23*t)))/SR
        return sum(np.sin(p*k)/k for k in range(1, 9))*np.sin(np.pi*np.minimum(1, t/seconds))**.5*(.8+.2*np.sin(2*np.pi*31*t))
    several('wolf', [R('barking_01.ogg', .85), R('barking_02.ogg', .85)], loud=.17)
    save('wolfHurt', R('barking_02.ogg', 1.25), loud=.12)
    save('wolfDie', mix((R('barking_01.ogg', .62), 1, 0), (R('dropLeather.ogg', .9), .6, .3)), loud=.16)
    save('howl', mix((R('howl.ogg', .55), 1, 0), (R('howl.ogg', .57), .4, .3)), loud=.27)
    several('beetle', [R(f'bug_0{i}.ogg', .7) for i in (1, 2)], loud=.13)
    save('beetleHurt', R('bug_03.ogg', .8), loud=.12)
    save('beetleDie', mix((R('bug_04.ogg', .6), 1, 0), (R('wood_hit_09.ogg', .7), .5, .2)), loud=.16)
    several('bee', [buzz(170, .5, .25), buzz(185, .42, .35)], loud=.09)
    save('beeHurt', buzz(230, .2, -.3), loud=.09)
    save('beeDie', buzz(210, .55, -.6), loud=.1)
    swamp()
swamp() if sys.argv[1] == '--swamp' else main()
