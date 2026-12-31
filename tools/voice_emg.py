#!/usr/bin/env python3
"""비상상황의 안내 방송과 무전 목소리를 만들어 voice/emg.js 하나로 묶는다. 목소리와 방식은 voice_qwen.py, voice_radio.py와 같다. 문장은 fault.js와 똑같아야 한다.
  voice_emg.py make <모델폴더> <작업폴더> <받아쓰기 모듈 폴더> [a c m f A C]   voice_emg.py pack <작업폴더> <voice폴더>"""
import sys, os, json, base64, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); import voice, voice_radio as r, voice_qwen as q
A = ['출입문 고장으로 잠시 정차하고 있습니다. 잠시만 기다려 주시기 바랍니다.', '열차 안에서 연기가 발생했습니다. 침착하게 옆 칸으로 이동해 주시기 바랍니다.', '안전을 위해 모두 내려 주시기 바랍니다. 직원의 안내에 따라 주시기 바랍니다.',
     '차량 이상으로 천천히 운행하고 있습니다. 양해 바랍니다.', '차량 점검을 위해 잠시 정차하겠습니다. 잠시만 기다려 주시기 바랍니다.', '전기 공급이 끊겨 잠시 정차하겠습니다. 비상등이 켜져 있으니 자리에서 기다려 주시기 바랍니다.',
     '앞쪽 신호를 확인하기 위해 잠시 정차하겠습니다.', '선로에 이물질이 있어 잠시 정차하겠습니다. 잠시만 기다려 주시기 바랍니다.', '조치를 마쳐 다시 출발하겠습니다. 기다려 주셔서 감사합니다.']
C = ['역 직원을 보내겠습니다.', '문을 잠근 뒤 출발하세요.', '소방대를 다음 역에 보냈습니다.', '멈추지 말고 다음 역까지 오세요.', '고장 난 장치를 끄고 계속 운행하세요.', '다음 역에 정비 직원을 보내겠습니다.', '열차를 세우고 그 칸의 브레이크를 끊으세요.', '뒤 열차는 세워 두었습니다.',
     '전기 공급을 되살리는 중입니다.', '열차를 세우고 기다리세요.', '전기가 다시 들어갔습니다.', '차단기를 넣고 출발하세요.', '신호 장애를 확인했습니다.', '시속 25km 이하로 조심해서 오세요.', '신호가 정상으로 돌아왔습니다.', '평소대로 운행하세요.', '작업자가 치우고 있습니다.', '앞에서 멈추고 기다리세요.', '선로를 다 치웠습니다.', '출발해도 좋습니다.']
ME = ['문 하나가 닫히지 않습니다.', '연기가 나고 있습니다.', '동력 장치에 이상이 있습니다.', '브레이크가 풀리지 않습니다.', '전기가 끊겼습니다.', '앞쪽 신호가 꺼졌습니다.', '선로에 이물질이 있습니다.']
# 나중에 더한 문장(객실 연기: 그 자리에 세우고 119가 온다). emg.js는 그대로 두고 emg2.js로 따로 묶는다
A2 = ['열차 안에서 연기가 발생해 열차를 세웠습니다. 소방대원이 오고 있으니 침착하게 옆 칸으로 이동해 주시기 바랍니다.']
C2 = ['119가 바로 출동했습니다.', '그 자리에 열차를 세우세요.', '소방대가 안전을 확인했습니다.', '조심해서 출발하세요.']
# 역 사이에 비상 제동으로 섰을 때 119나 112가 오는 상황. emg3.js로 따로 묶는다(pack3)
C3 = ['119 구급대를 보냈습니다.', '그 자리에서 기다리세요.', '112에 신고했습니다.', '경찰이 갈 때까지 기다리세요.', '환자를 구급차로 옮겼습니다.', '경찰이 승객을 데려갔습니다.']
ME3 = ['승객이 쓰러져 열차를 세웠습니다.', '소매치기가 있어 열차를 세웠습니다.', '승객끼리 다퉈 열차를 세웠습니다.', '취한 승객이 있어 열차를 세웠습니다.']
SETS = {'c3': C3, 'm3': ME3, 'f3': ME3, 'a': A, 'c': C, 'm': ME, 'f': ME, 'A': A2, 'C': C2}
if __name__ == '__main__':
    a = sys.argv
    if a[1] == 'make':
        voice.COMMON = []; q.ORDER = []; q.MIN = .4; voice.spoken = r.spoken; mod, out, aux = map(os.path.abspath, a[2:5]); REF, REFT = q.REF, q.REFT
        for k in a[5:] or 'acmf':
            q.REF, q.REFT = (REF, REFT) if k in 'aA' else (f'{HERE}/voice_ref/r_{k[0].lower()}.flac', r.T1 if k[0] in 'cC' else r.T2); f = f'/tmp/emg_{k}.json'; json.dump({'x': SETS[k]}, open(f, 'w')); print('==', k, len(SETS[k]), flush=True); q.main(mod, f, f'{out}/{k}', aux)
    else:
        def enc(k, t, *o): return base64.b64encode(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{a[2]}/{k}/{voice.name(t)}.mp3', *o, '-f', 'mp3', '-'], capture_output=True, check=True).stdout).decode()
        D = lambda k, *o: json.dumps({t: enc(k, t, *o) for t in SETS[k]}, ensure_ascii=False, separators=(',', ':')); lo = ('-ar', '16000', '-c:a', 'libmp3lame', '-b:a', '24k')
        if a[1] == 'pack3': open(f'{a[3]}/emg3.js', 'w').write('window.RVE={' + ','.join(f'{k}:{D(k + "3", *lo)}' for k in 'cmf') + '};\n'); sys.exit()
        open(f'{a[3]}/emg.js', 'w').write('window.VOX=Object.assign(window.VOX||{},' + D('a', '-c:a', 'copy') + ');window.RVX=window.RVX||{};window.RVE={' + ','.join(f'{k}:{D(k, *lo)}' for k in 'cmf') + '};\n')
        open(f'{a[3]}/emg2.js', 'w').write('window.VOX=Object.assign(window.VOX||{},' + D('A', '-c:a', 'copy') + ');window.RVE={c:' + D('C', *lo) + '};\n')
