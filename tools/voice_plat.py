#!/usr/bin/env python3
"""출발하기 전 승강장 방송(곧 출발하니 빨리 타 달라는 말)을 만들어 voice/plat.js로 묶는다. 목소리와 방식은 voice_qwen.py와 같다. 문장은 sound.js의 plat과 똑같아야 한다.
  voice_plat.py make <모델폴더> <작업폴더> <받아쓰기 모듈 폴더> [몇째 몫 모두 몇]   voice_plat.py pack <작업폴더> <voice폴더>"""
import sys, os, json, base64
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); import voice, voice_qwen as q
GO = {'KTX': '부산 서울 목포 용산 여수엑스포 진주 포항', 'KTX-이음': '강릉 서울 부전 청량리 문경 판교', 'SRT': '부산 수서 목포', 'ITX-새마을': '부산 서울 목포 용산 여수엑스포', '새마을': '익산 용산', 'ITX-마음': '부전 강릉', 'ITX-청춘': '춘천 용산',
      '무궁화': '부산 서울 목포 용산 여수엑스포 익산 동해 청량리 강릉 동대구 부전 순천 광주송정 제천 대전 영주 김천'}
name = lambda t: t + '호' if t == '무궁화' or t == '새마을' else t
HURRY = '아직 타지 못하신 고객께서는 빨리 승차해 주시기 바랍니다.'
L = [HURRY, '열차가 곧 출발하겠습니다.', '출입문이 곧 닫힙니다. 빨리 승차해 주시기 바랍니다.'] + [f'{d}행 {name(t)} 열차가 곧 출발하겠습니다.' for t, D in GO.items() for d in D.split()]
SAY = lambda s: s.replace('KTX-이음', '케이티엑스 이음').replace('KTX', '케이티엑스').replace('SRT', '에스알티').replace('ITX-', '아이티엑스 ')
if __name__ == '__main__':
    a = sys.argv
    if a[1] == 'make':
        voice.COMMON = []; q.ORDER = []; q.MIN = 1; voice.spoken = SAY; mod, out, aux = map(os.path.abspath, a[2:5]); i, n = map(int, a[5:7] or (0, 1)); f = f'{out}/../plat{i}.json'; os.makedirs(out, exist_ok=True); json.dump({'x': L[i::n]}, open(f, 'w')); q.main(mod, f, out, aux)
    else:
        V = {t: base64.b64encode(open(f'{a[2]}/{voice.name(t)}.mp3', 'rb').read()).decode() for t in L}
        open(f'{a[3]}/plat.js', 'w').write('window.VOX=Object.assign(window.VOX||{},' + json.dumps(V, ensure_ascii=False, separators=(',', ':')) + ');\n'); print(len(V), '문장')
