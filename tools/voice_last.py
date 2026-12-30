#!/usr/bin/env python3
"""종착역 안내 방송. 앞마디("이번 역은 우리 열차의 종착역인")만 새로 녹음하고, 역 이름은 이미 있는 녹음("이번 역은 ○○, ○○역입니다.")에서 앞마디를 건너뛰고 이어 튼다. 목소리와 방식은 voice_qwen.py와 같다.
  voice_last.py make <모델폴더> <작업폴더> <받아쓰기 모듈 폴더>          새 문장 녹음
  voice_last.py cut <받아쓰기 모듈 폴더> <작업폴더> <몫> <전체>          녹음마다 역 이름이 시작하는 때 찾기
  작업폴더/head.json: 앞마디를 자를 때(초) {S, S0, M0}. seam()으로 찾는다
  voice_last.py pack <작업폴더> <voice폴더>                              voice/last.js로 묶기"""
import sys, os, re, json, glob, base64, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); import voice
HEAD = {'S': '이번 역은 우리 열차의 종착역인 서울, 서울역입니다.', 'M': '잠시 후 우리 열차의 종착역인 부산역에 도착하겠습니다.'}  # 이어 붙일 앞마디만 잘라 쓴다
SAY = ['두고 내리시는 물건이 없는지 다시 한번 살펴보시기 바랍니다.', '오늘도 저희 열차를 이용해 주셔서 감사합니다. 안녕히 가십시오.', '우리 열차의 종착역입니다. 한 분도 빠짐없이 모두 내려 주시기 바랍니다.']
SR = 16000
def pcm(b, sr=SR):
    import numpy as np; return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-ar', str(sr), '-ac', '1', '-f', 'f32le', '-'], input=b, capture_output=True, check=True).stdout, np.float32)
def seam(R, x, last):  # last('은', '후', '인') 바로 뒤, 가장 조용한 때(초)
    import numpy as np; st = R.create_stream(); st.accept_waveform(SR, x); R.decode_stream(st); T, S = st.result.tokens, st.result.timestamps
    i = next((i for i, t in enumerate(T[:-1]) if t.strip() == last), None)
    if i is None: return None
    j = next((j for j in range(i + 1, len(T)) if t_ok(T[j])), None)
    if j is None: return None
    e = np.sqrt(np.convolve(x ** 2, np.ones(240) / 240, 'same')); a, b = int((S[i] + .08) * SR), int((S[j] + .06) * SR); k = a + int(np.argmin(e[a:b]))
    q = e[k] * 1.6 + 1e-4; r = k
    while r < b and e[r] < q: r += 1  # 조용한 구간의 끝: 바로 다음 소리 앞
    return round(max(k, r - int(.05 * SR)) / SR, 3), round(float(e[k] / e.max()), 3)
def comma(x):  # 앞마디와 역 이름이 붙어 있으면 쉼표 자리에서 자른다("…종착역인 ○○역입니다")
    import numpy as np; e = np.sqrt(np.convolve(x ** 2, np.ones(240) / 240, 'same')); q = e < max(.003, e.max() * .035); b, r0 = (0, 0), None
    for i in range(int(.85 * SR), len(x) - int(.55 * SR)):
        if q[i]: r0 = i if r0 is None else r0; b = max(b, (i - r0, i))
        else: r0 = None
    return (round((b[1] - .03 * SR) / SR, 3), 0) if b[0] > .06 * SR else None
def cut(R, x, t):
    if t[0] != '이': return seam(R, x, '후')
    r = seam(R, x, '은'); return r if r and r[1] <= .05 else comma(x) or r
t_ok = lambda t: bool(re.search('[가-힣]', t))
def asr(aux): sys.path.insert(0, aux); os.chdir(aux); import syn; return syn.asr()
if __name__ == '__main__':
    a = sys.argv; p = os.path.abspath
    if a[1] == 'make':
        import voice_qwen as q; voice.COMMON = []; q.ORDER = []; f = p(a[3]) + '.json'; json.dump({'x': [*HEAD.values(), *SAY]}, open(f, 'w')); q.main(p(a[2]), f, p(a[3]), p(a[4]))
    elif a[1] == 'cut':
        out = p(a[3]); V = {}
        for f in glob.glob(HERE + '/../voice/*.js'):
            if not re.search('radio|emg|last', f): s = open(f).read(); V.update(json.loads(s[s.index('||{},') + 5:s.rindex(')')]))
        R = asr(p(a[2])); L = sorted(t for t in V if re.match('이번 역은|우리 열차는 잠시', t))[int(a[4])::int(a[5])]; O = {t: cut(R, pcm(base64.b64decode(V[t])), t) for t in L}; json.dump(O, open(f'{out}/cut{a[4]}.json', 'w'), ensure_ascii=False)
    else:
        W = p(a[2]); O = {}; [O.update(json.load(open(f))) for f in glob.glob(W + '/cut*.json')]; H = json.load(open(W + '/head.json')); b64 = lambda b: base64.b64encode(b).decode()
        P = lambda k: f'{W}/{voice.name(HEAD[k])}.mp3'; cut1 = lambda i, a, b: f'[{i}]atrim={a}:{b},asetpts=N/SR/TB,afade=t=in:d=0.01,afade=t=out:st={b - a - .03:.3f}:d=0.03'
        def head(k):  # 기차용은 "잠시 후"만 쓰고 "우리 열차의 종착역인"은 지하철용에서 가져온다
            g = cut1(0, 0, H['S']) + '[o]' if k == 'S' else cut1(0, 0, H['M0']) + '[a];' + cut1(1, H['S0'], H['S']) + '[b];[a][b]concat=n=2:v=0:a=1[o]'
            return b64(subprocess.run(['ffmpeg', '-v', 'error', *(['-i', P('S')] if k == 'S' else ['-i', P('M'), '-i', P('S')]), '-filter_complex', g, '-map', '[o]', '-c:a', 'libmp3lame', '-b:a', '40k', '-f', 'mp3', '-'], capture_output=True, check=True).stdout)
        V = {'L:' + k: head(k) for k in HEAD} | {t: b64(open(f'{W}/{voice.name(t)}.mp3', 'rb').read()) for t in SAY}; J = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
        open(p(a[3]) + '/last.js', 'w').write('window.VOX=Object.assign(window.VOX||{},' + J(V) + ');window.LCUT=' + J({t: v[0] for t, v in sorted(O.items()) if v}) + ';\n')
