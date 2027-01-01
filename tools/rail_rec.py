#!/usr/bin/env python3
"""실제 열차 녹음에서 출발(acc), 달리는 중(cru), 정차(brk) 구간을 잘라 run/c/*.js로 묶는다.  rail_rec.py <mp3 폴더> <run/c 폴더>
원본에는 안내 방송과 승객의 말이 섞여 있다. 받아쓰기나 음성 검출은 희미한 말을 놓치므로, 구간을 바꿀 때는 주파수마다 바탕을 뺀 스펙트로그램에서 말소리 물결무늬가 없는지 눈으로 확인한다.
원본: Freesound (번호는 소리 번호, 이용 조건은 NOTICES.md)
표: 묶음 = (소리 번호, {구간: (시작 초, 끝 초, [[초, km/h]...] 또는 달리는 속도)}). 시작 초가 목록이면 여러 토막을 크기를 맞춰 잇는다. 속도는 녹음 속 기어 소리의 높이 변화로 어림했다."""
import sys, subprocess, base64, json, os, numpy as np
SR = 24000
REC = {
    'l1': (855257, {'cru': ([(8.7, 13.4), (14.1, 16.4)], 0, 65)}),
    'l2': (885706, {'acc': (27.5, 53, [[27.8, 0], [46, 60], [53, 64]]), 'cru': (67.6, 82.3, 66), 'brk': (96.3, 103.7, [[96.3, 27], [103.4, 0]])}),  # 정차할 때는 안내 방송이 겹쳐서 말이 끝난 뒤만 쓴다
    'l4': (167737, {'acc': (69.5, 84.5, [[69.8, 0], [84.5, 48]]), 'brk': (12, 28.3, [[12, 50], [28, 0]])}),
    'l5': (855258, {'cru': (156, 170, 66)}),
    'l7': (32872, {'acc': (3.8, 20, [[4.6, 0], [16.5, 36], [20, 45]]), 'cru': (22, 58, 60), 'brk': (79.2, 90.3, [[79.2, 22], [84, 10], [90, 0]])}),
    'l8': (663788, {'acc': (68.2, 82, [[69.2, 0], [81, 40]]), 'brk': (29.5, 39.2, [[29.5, 22], [38.7, 0]])}),
    'x1': (419485, {'cru': (0.2, 9.2, 70)}), 'x2': (419486, {'cru': (4.7, 17, 70)}),
    'ktx': (652702, {'cru': (87.2, 104.4, 200)}),
}
# 달리는 중 녹음에 섞인 옷깃과 종이가 바스락거리는 소리, 압축 잡음은 이 주파수 위에 몰려 있다. 짧은 녹음을 되풀이해 틀면 두드러지므로 걷어 낸다
TOP = {'l1': 4200, 'l2': 5000, 'l5': 6000, 'l7': 3800, 'x1': 3800, 'x2': 6000, 'ktx': 5000}
def top(y, hz): F = np.fft.rfft(y); f = np.fft.rfftfreq(len(y), 1 / SR); return np.fft.irfft(F / np.sqrt(1 + (f / hz) ** 12), len(y)).astype('f4')
def piece(x, L):  # 토막마다 크기를 맞추고 0.25초씩 겹쳐 잇는다
    f = SR // 4; o = None
    for a, b in L:
        y = x[int(a * SR):int(b * SR)].copy(); y *= .05 / np.sqrt((y ** 2).mean())
        if o is None: o = y; continue
        w = np.sin(np.linspace(0, np.pi / 2, f)); o = np.concatenate([o[:-f], o[-f:] * w[::-1] + y[:f] * w, y[f:]])
    return o
def main(src, out):
    os.makedirs(out, exist_ok=True)
    for k, (i, P) in REC.items():
        if not P: continue
        # 마이크를 스치는 소리와 휴대폰이 못 내는 낮은 울림을 줄여 전동기와 레일 소리가 들리게 한다
        x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{src}/{i}.mp3', '-af', 'highpass=f=70,bass=g=-9:f=260', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, '<f4')
        cut = {n: piece(x, q[0]) if isinstance(q[0], list) else x[int(q[0] * SR):int(q[1] * SR)].copy() for n, q in P.items()}; cut.update({n: top(y, TOP[k]) for n, y in cut.items() if n == 'cru'}); cut.update({n: piece(np.concatenate([y, y[::-1]]), [(0, len(y) / SR), (len(y) / SR, 2 * len(y) / SR)]) for n, y in cut.items() if n == 'cru' and len(y) < 8 * SR})  # 짧은 녹음은 뒤집어 이어 두 배로 늘린다
        rms = lambda y: float(np.sqrt((y ** 2).mean())); ref = rms(cut['cru']) if 'cru' in cut else rms(cut['acc'][-4 * SR:]) if 'acc' in cut else rms(cut['brk']); o = {}
        for n, y in cut.items():
            if n != 'cru': c = np.cumsum(np.pad(y ** 2, SR, 'edge'), dtype=float); e = np.sqrt(np.maximum(0, c[2 * SR:] - c[:-2 * SR]) / (2 * SR))[:len(y)] / ref; y = y * np.clip(.42 / np.maximum(e, 1e-4), 1, 5)  # 너무 작게 녹음된 곳만 키운다
            g = .1 / ref; f = SR // 100; y[:f] *= np.linspace(0, 1, f); y[-f:] *= np.linspace(1, 0, f); y = np.tanh(y * g / .85) * .85
            b = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', '-f', 'mp3', '-'], input=y.astype('<f4').tobytes(), capture_output=True, check=True).stdout
            m = P[n][2]; o[n] = [base64.b64encode(b).decode(), [[round(t - P[n][0], 2), v] for t, v in m] if isinstance(m, list) else m]; print(k, n, f'{len(y) / SR:.1f}s {len(b) // 1024}KB rms {rms(y):.3f} max {abs(y).max():.2f}')
        open(f'{out}/{k}.js', 'w').write('window.REC=Object.assign(window.REC||{},' + json.dumps({k: o}, separators=(',', ':')) + ');\n')
if __name__ == '__main__': main(*sys.argv[1:])
