#!/usr/bin/env python3
"""무전 목소리 만들기. voice_qwen.py와 같은 모델을 쓰고, 목소리는 글로만 설명해 새로 만든 가상의 목소리다(voice_ref/r_*.flac).
c 관제, m·f 나(남성·여성). d 기관사는 문장이 많아 voice_driver.py가 따로 만든다. 문장은 radio.js가 하는 말과 똑같아야 한다.
  voice_radio.py make <모델폴더> <작업폴더> <받아쓰기 모듈 폴더> [c m f]   voice_radio.py pack <작업폴더> <voice폴더>"""
import sys, os, re, json, base64, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); import voice, voice_qwen as q
S = '영일이삼사오육칠팔구'
def num(n):
    n = int(n); s = ''; 
    if n == 0: return '영'
    for u, k in ((1000, '천'), (100, '백'), (10, '십'), (1, '')):
        a = n // u; n %= u
        if a: s += (S[a] if a > 1 or u == 1 else '') + k
    return s
def spoken(t):
    t = t.replace('4.19', '사일구').replace('119', '일일구').replace('112', '일일이').replace('km', ' 킬로미터').replace('m입', ' 미터입')
    t = re.sub(r'(\d+)\.(\d)', lambda m: num(m[1]) + '점' + S[int(m[2])], t); return re.sub(r'\d+', lambda m: num(m[0]), t)
KM = [f'{i}m' for i in range(100, 1000, 100)] + [f'{i / 2:.1f}'.replace('.0', '') + 'km' for i in range(2, 10)] + [f'{i}km' for i in [*range(5, 10), *range(10, 50, 5), *range(50, 100, 10), *range(100, 500, 50)]]
DIST = [f'거리는 약 {k}입니다.' for k in KM]
ROAD = ['시야가 좋고 레일도 말라 있습니다.', '흐리지만 시야는 괜찮습니다.', '비 때문에 레일이 미끄럽습니다.', '제동을 일찍 잡으세요.', '눈이 쌓여 잘 미끄러집니다.', '역 앞에서 미리 줄이세요.']
D = ['정차 중입니다.', '이상 없습니다.', '알겠습니다.', '속도를 조금 낮춰 따라가겠습니다.', '승강장을 살피고 천천히 문을 닫겠습니다.', '네, 수고하십니다.', '안전 운행하세요.', '네, 조심해서 오세요.', '마주 가는 열차입니다.', '앞에 가는 열차입니다.', '지나오신 선로에 이상 없었습니까?', '간격 확인 부탁합니다.', '감사합니다.', '살피면서 가겠습니다.', *ROAD, *[f'시속 {k}km로 가고 있습니다.' for k in range(10, 340, 10)], *DIST]
C = ['알겠습니다.', '다음 역에 직원을 대기시키겠습니다.', '안내방송을 해 주세요.', '확인했습니다.', '무리하지 말고 제한 속도를 지키세요.', '이미 조정했습니다.', '안전하게 오세요.', '다음 역 도착 시각을 30초 늦춰 두었습니다.', '앞에 열차가 있습니다.', '앞쪽 가까이에는 열차가 없습니다.', '수고하십니다.', '계속 안전 운행 부탁합니다.', '예정보다 늦고 있습니다.', '무슨 일이 있습니까?', '서두르지 말고 오세요.', '잘하셨습니다.', '계속 안전하게 오세요.', *ROAD, *DIST]
ME = ['지금 어디쯤입니까?', '그쪽 선로는 어떻습니까?', '잠시 간격을 넉넉히 두고 와 주세요.', '이번 역에 갈아타는 승객이 많습니다.', '수고하십니다.', '안전 운행하세요.', '앞 구간 상황 알려 주세요.', '현재 이상 없습니다.', '예정보다 5분 넘게 늦습니다.', '승객이 많아 문을 늦게 닫았습니다.', '안전을 확인하느라 늦었습니다.', '알겠습니다.', '일찍 줄이겠습니다.', '이상 없습니다.', '속도를 조금 낮춰 오시는 게 좋겠습니다.', '확인했습니다.', '간격을 지키겠습니다.', *[f'예정보다 {k}초 늦습니다.' for k in (10, 20, 30, 60, 120, 180, 240)], *[f'{k}호차입니다.' for k in range(1, 21)], *[f'{e} 신고가 있습니다.' for e in ('소매치기', '취객', '말다툼', '쓰러진 승객')]]
R = json.load(open(HERE + '/../routes.json')); ST = sorted({f'{a[0].strip()}역 부근입니다.' for r in R for a in r['s']})
SETS = {'d': D, 'c': C, 'm': ME, 'f': ME, 's': ST}; T1 = '관제입니다. 앞에 열차가 있습니다. 거리는 약 이 킬로미터입니다. 서두르지 말고 안전하게 오세요. 수고하십니다.'; T2 = '왕십리역 부근입니다. 시속 팔십 킬로미터로 가고 있습니다. 선로에 이상 없습니다. 안전 운행하세요. 수고하십니다.'
packno = lambda t: sum(map(ord, t)) % 16  # 역 이름은 열여섯 묶음으로 나눠 쓸 것만 받는다. radio.js와 같은 셈
if __name__ == '__main__':
    a = sys.argv
    if a[1] == 'make':
        voice.COMMON = []; q.ORDER = []; q.MIN = .4; voice.spoken = spoken; aux = os.path.abspath(a[4]); out = os.path.abspath(a[3]); mod = os.path.abspath(a[2])
        for k in a[5:] or 'cmf':
            v = 'd' if k == 's' else k; q.REF = f'{HERE}/voice_ref/r_{v}.flac'; q.REFT = T1 if v == 'c' else T2; f = f'/tmp/radio_{k}.json'; json.dump({'x': SETS[k]}, open(f, 'w')); print('==', k, len(SETS[k]), flush=True); q.main(mod, f, f'{out}/{v}', aux)
    else:
        def enc(v, t): return base64.b64encode(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{a[2]}/{v}/{voice.name(t)}.mp3', '-ar', '16000', '-c:a', 'libmp3lame', '-b:a', '24k', '-f', 'mp3', '-'], capture_output=True, check=True).stdout).decode()
        def put(n, v, L): open(f'{a[3]}/radio-{n}.js', 'w').write(f"window.RVX=window.RVX||{{}};RVX.{v}=Object.assign(RVX.{v}||{{}}," + json.dumps({t: enc(v, t) for t in L}, ensure_ascii=False, separators=(',', ':')) + ');\n')
        for k in 'dcmf': put(k, k, SETS[k])
        for i in range(16): put(f's{i}', 'd', [t for t in ST if packno(t) == i])
