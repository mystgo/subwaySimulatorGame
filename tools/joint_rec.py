#!/usr/bin/env python3
"""객차 안 녹음에서 바퀴가 레일 이음매를 지나는 순간만 잘라 run/joint.js로 묶는다.  joint_rec.py <157492.mp3> <run 폴더>
원본: Freesound 157492 (caquet, CC BY 4.0). 이음매마다 1.5~1.8초 간격으로 작은 '덜'과 큰 '쿠궁'이 되풀이된다. 늘 깔린 바탕 소음은 덜어 내고 때리는 소리만 남긴다."""
import sys, subprocess, base64, json, numpy as np
SR = 24000; N = 512; H = 128; PRE, POST, SLOT, WANT = .36, .42, 1.0, 12
def main(src, out):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-af', 'highpass=f=90', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, '<f4')
    n = SR // 100; e = np.sqrt((x[:len(x) // n * n].reshape(-1, n) ** 2).mean(1)); e = np.convolve(e, np.ones(12) / 12, 'same'); w = np.hanning(N); ev = []
    st = lambda y: np.array([np.fft.rfft(y[i:i + N] * w) for i in range(0, len(y) - N, H)])
    # 이음매는 200~700Hz에서 도드라지고, 앞뒤 이음매가 거의 같은 간격으로 있다. 정차할 때의 쇳소리 등은 이 조건에서 빠진다
    lo = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-af', 'highpass=f=200,lowpass=f=700', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, '<f4')
    e = np.sqrt((lo[:len(lo) // n * n].reshape(-1, n) ** 2).mean(1)); e = np.convolve(e, np.ones(12) / 12, 'same'); K = [k for k in range(100, len(e) - 100) if e[k] == e[k - 60:k + 61].max() and e[k] > 1.8 * np.median(e[k - 90:k + 91])]
    for u, k in enumerate(K):
        if not 0 < u < len(K) - 1 or not all(135 < z < 190 for z in (k - K[u - 1], K[u + 1] - k)) or abs(K[u + 1] + K[u - 1] - 2 * k) > 12: continue
        bg = np.median(e[k - 100:k + 100]); c = k * n; a = c - int(PRE * SR); y = x[a - N:c + int(POST * SR) + N]
        Z = st(y); q = np.r_[x[c - int(1.0 * SR):c - int(.45 * SR)], x[c + int(.5 * SR):c + int(1.0 * SR)]]; B = np.median(np.abs(st(q)), 0); M = np.abs(Z); hf = Z.shape[1] * 2000 // (SR // 2)
        lone = float((M[:, hf:].max(1) / (np.median(M[:, hf:], 1) + 1e-6)).max())  # 새소리·금속음처럼 한 음만 튀는 순간은 뺀다
        calm = float(np.sort(e[k - 95:k + 95])[-60] / bg); G = np.clip(1 - 2 * B / (M + 1e-9), .04, 1); G = (G + np.roll(G, 1, 0) + np.roll(G, -1, 0)) / 3
        o = np.zeros(len(y)); s = np.zeros(len(y)) + 1e-6
        for i, z in enumerate(Z * G): o[i * H:i * H + N] += np.fft.irfft(z) * w; s[i * H:i * H + N] += w ** 2
        o = (o / np.maximum(s, .1))[N:-N]; f = SR // 25; o[:f] *= np.linspace(0, 1, f); g = SR // 6; o[-g:] *= np.linspace(1, 0, g) ** 2
        ev.append((e[k] / bg / max(1, calm / 1.5) / max(1, lone / 14), k / 100, o))
    ev.sort(key=lambda t: -t[0]); ev = sorted(ev[:WANT], key=lambda t: t[1]); print(len(ev), [(t, round(float(r), 1)) for r, t, _ in ev])
    y = np.zeros(int(SR * SLOT * len(ev))); 
    for i, (_, _, o) in enumerate(ev): c = np.convolve(o ** 2, np.ones(SR // 10) / (SR // 10), 'same').max() ** .5; o = np.tanh(o * .24 / c); y[int(i * SLOT * SR) + SR // 20:][:len(o)] = o
    b = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', 'equalizer=f=550:t=q:w=.8:g=3,treble=g=3:f=1500', '-c:a', 'libmp3lame', '-b:a', '64k', '-f', 'mp3', '-'], input=y.astype('<f4').tobytes(), capture_output=True, check=True).stdout
    open(f'{out}/joint.js', 'w').write('window.REC=Object.assign(window.REC||{},' + json.dumps({'joint': {'hit': [base64.b64encode(b).decode(), [len(ev), SLOT, round(PRE + .05, 2)]]}}, separators=(',', ':')) + ');\n'); print(len(b) // 1024, 'KB')
if __name__ == '__main__': main(*sys.argv[1:])
