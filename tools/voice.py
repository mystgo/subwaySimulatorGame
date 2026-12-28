#!/usr/bin/env python3
"""안내 방송 음성 만들기. text.json({노선키: [문장]})을 읽어 문장마다 소리를 만들고 voice/*.js로 묶는다.
음성 모델: Supertonic 3 (Supertone Inc., MIT License), sherpa-onnx로 실행.
  synth.py 처럼 나눠 돌리기:  voice.py make <모델폴더> <text.json> <작업폴더> <몫> <전체>   그다음  voice.py pack <text.json> <작업폴더> <voice폴더>"""
import sys, json, os, re, hashlib, subprocess, base64
COMMON = ['내리실 문은 왼쪽입니다.', '내리실 문은 오른쪽입니다.', '이 역은 우리 열차의 종착역입니다.', '출입문을 닫겠습니다.']
SINO = '영일이삼사오육칠팔구'
def spoken(t):  # 숫자와 영문을 소리 나는 대로
    t = t.replace('GTX-A', '지티엑스 에이').replace('인천1 노선', '인천 일호선').replace('인천2 노선', '인천 이호선').replace('인천1', '인천 일호선').replace('인천2', '인천 이호선')
    return re.sub(r'\d', lambda m: SINO[int(m[0])], t)
name = lambda t: hashlib.sha1(t.encode()).hexdigest()[:16]
every = lambda f: COMMON + sorted({t for v in json.load(open(f)).values() for t in v} - set(COMMON))
def make(model, text, out, part, parts, hear=None):
    import sherpa_onnx as so, numpy as np
    f = {k: f'{model}/{v}' for k, v in dict(duration_predictor='duration_predictor.int8.onnx', text_encoder='text_encoder.int8.onnx', vector_estimator='vector_estimator.int8.onnx', vocoder='vocoder.int8.onnx', tts_json='tts.json', unicode_indexer='unicode_indexer.bin', voice_style='voice.bin').items()}
    tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(supertonic=so.OfflineTtsSupertonicModelConfig(**f), num_threads=1, provider='cpu')))
    os.makedirs(out, exist_ok=True)
    for t in every(text)[part::parts]:
        p = f'{out}/{name(t)}.mp3'
        if os.path.exists(p): continue
        best = None
        for steps, speed in ((8, 1.0), (12, .95), (10, 1.05)):
            g = so.GenerationConfig(); g.sid = 0; g.num_steps = steps; g.speed = speed; g.extra['lang'] = 'ko'
            a = tts.generate(spoken(t), g); x = np.array(a.samples, dtype=np.float32); on = np.flatnonzero(np.abs(x) > .012)
            x = x[max(0, on[0] - 1500):on[-1] + 3000]; x = x * min(.09 / np.sqrt((x ** 2).mean()), .95 / np.abs(x).max()); s = hear(t, x, a.sample_rate) if hear else 1
            if best is None or s > best[0]: best = (s, x)
            if s >= .9: break
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(a.sample_rate), '-ac', '1', '-i', '-', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '32k', p + '.tmp.mp3'], input=best[1].astype('<f4').tobytes(), check=True); os.replace(p + '.tmp.mp3', p)
        print(f'{best[0]:.2f}\t{t}', flush=True)
def pack(text, out, dest):
    os.makedirs(dest, exist_ok=True); sets = {'all': COMMON, **json.load(open(text))}
    for k, v in sets.items():
        d = {t: base64.b64encode(open(f'{out}/{name(t)}.mp3', 'rb').read()).decode() for t in v if k == 'all' or t not in COMMON}
        open(f"{dest}/{'-'.join(f'{ord(c):x}' for c in k)}.js", 'w').write('window.VOX=Object.assign(window.VOX||{},' + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + ');\n')
if __name__ == '__main__':
    a = sys.argv
    if a[1] == 'make': make(a[2], a[3], a[4], int(a[5]), int(a[6]))
    else: pack(*a[2:5])
