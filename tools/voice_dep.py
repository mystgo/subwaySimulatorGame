#!/usr/bin/env python3
"""출발한 뒤 '어디서 어디까지 가는 열차'라는 방송을 만들어 voice/dep-0..15.js로 묶는다. 목소리와 방식은 voice_qwen.py와 같다.
문장(dep_text.json)은 게임의 Snd.depText가 모든 노선과 시간표의 열차에 대해 만든 것이다. 노선이나 역 이름이 바뀌면 다시 뽑는다.
  voice_dep.py make <모델폴더> <작업폴더> <받아쓰기 모듈 폴더>   voice_dep.py pack <작업폴더> <voice폴더>"""
import sys, os, re, json, base64
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); import voice, voice_qwen as q
from voice_plat import SAY
L = json.load(open(HERE + '/dep_text.json')); no = lambda t: sum(map(ord, t)) % 16
def spoken(t):
    t = SAY(t.replace('GTX-A', '지티엑스 에이').replace('·', ' ')).replace('4.19', '사일구'); t = re.sub(r'(\d)호선', lambda m: '일이삼사오육칠팔구'[int(m[1]) - 1] + '호선', t); return re.sub(r'\d', lambda m: '영일이삼사오육칠팔구'[int(m[0])], t)
if __name__ == '__main__':
    a = sys.argv
    if a[1] == 'make':
        voice.COMMON = []; q.ORDER = []; q.MIN = 1; q.TEMP = .75; voice.spoken = spoken; mod, out, aux = map(os.path.abspath, a[2:5]); os.makedirs(out, exist_ok=True); f = out + '/../dep.json'; json.dump({'x': L}, open(f, 'w')); q.main(mod, f, out, aux)
    else:
        for i in range(16):
            V = {t: base64.b64encode(open(f'{a[2]}/{voice.name(t)}.mp3', 'rb').read()).decode() for t in L if no(t) == i}
            open(f'{a[3]}/dep-{i}.js', 'w').write('window.VOX=Object.assign(window.VOX||{},' + json.dumps(V, ensure_ascii=False, separators=(',', ':')) + ');\n')
