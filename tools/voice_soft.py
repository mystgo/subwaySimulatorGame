#!/usr/bin/env python3
"""안내 방송 억양 다듬기. 녹음의 음높이가 오르내리는 폭을 줄이고, 말 중간 끝이 갑자기 치솟는 곳을 누른다. 길이와 목소리는 그대로다.
한국어 안내(window.VOX)만 고치고 영어 안내와 무전(window.RVE)은 그대로 둔다.
  voice_soft.py <원래 voice폴더> <새 폴더> <작업폴더> [몫 전체]     몫을 주면 문장만 미리 만든다. 몫 없이 부르면 묶는다
praat-parselmouth와 ffmpeg가 필요하다. 이미 다듬은 파일에 다시 쓰지 않는다."""
import sys, os, re, json, glob, base64, hashlib, subprocess, numpy as np
K, CAP, MID = .68, 4.5, 211  # 폭을 줄이는 배수, 위로 벗어나도 되는 반음, 이 목소리의 가운데 음높이(Hz)
SR = 24000
def pcm(b): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'], input=b, capture_output=True, check=True).stdout, np.float32)
def enc(x):  # 파일로 써야 앞뒤 빈 곳의 길이가 적혀 시작이 밀리지 않는다
    p = f'/tmp/vsoft{os.getpid()}.mp3'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '48k', p], input=x.astype('<f4').tobytes(), check=True); return open(p, 'rb').read()
def soft(x, K=K):
    import parselmouth; from parselmouth.praat import call
    s = parselmouth.Sound(x.astype(float), SR); M = call(s, 'To Manipulation', .01, 110, 480); T = call(M, 'Extract pitch tier'); n = call(T, 'Get number of points')
    if n < 8: return x
    t = [call(T, 'Get time from index', i) for i in range(1, n + 1)]; f = np.array([call(T, 'Get value at index', i) for i in range(1, n + 1)]); z = 12 * np.log2(f / MID) * K; z = np.where(z > CAP, CAP + (z - CAP) * .3, z)
    z = np.array([np.median(z[max(0, i - 2):i + 3]) for i in range(n)]); z = np.convolve(np.pad(z, 2, 'edge'), np.ones(5) / 5, 'valid')
    call(T, 'Remove points between', 0, s.duration)
    for a, b in zip(t, z): call(T, 'Add point', a, float(MID * 2 ** (b / 12)))
    call([M, T], 'Replace pitch tier'); y = np.asarray(call(M, 'Get resynthesis (overlap-add)').values[0], dtype=np.float32)[:len(x)]; y = np.pad(y, (0, len(x) - len(y)))
    return y * min(np.sqrt((x ** 2).mean() / max(1e-9, (y ** 2).mean())), .95 / np.abs(y).max())
ENT = re.compile(r'"((?:[^"\\]|\\.)*)":"(SUQz[A-Za-z0-9+/=]+|//[A-Za-z0-9+/=]+)"')
def parts(src):  # 안내 방송 묶음이 든 파일마다 (이름, 앞부분, 나머지)
    for f in sorted(glob.glob(src + '/*.js')):
        t = open(f).read()
        if t.startswith('window.VOX='): i = t.find(');window.'); i = len(t) if i < 0 else i; yield os.path.basename(f), t[:i], t[i:]
key = lambda b: hashlib.sha1(b.encode()).hexdigest()[:20]
if __name__ == '__main__':
    src, dst, work = sys.argv[1:4]; os.makedirs(work, exist_ok=True); ok = lambda k: not re.match('E[NM]:', k)
    if len(sys.argv) > 4:
        i, n = map(int, sys.argv[4:6]); L = {key(b): b for _, h, _ in parts(src) for k, b in ENT.findall(h) if ok(k)}
        for h in sorted(L)[i::n]:
            p = f'{work}/{h}.mp3'
            if not os.path.exists(p): open(p + '.t', 'wb').write(enc(soft(pcm(base64.b64decode(L[h]))))); os.replace(p + '.t', p)
    else:
        os.makedirs(dst, exist_ok=True); c = 0
        for f, h, r in parts(src):
            def sub(m):
                global c
                if not ok(m[1]): return m[0]
                c += 1; return f'"{m[1]}":"' + base64.b64encode(open(f'{work}/{key(m[2])}.mp3', 'rb').read()).decode() + '"'
            open(f'{dst}/{f}', 'w').write(ENT.sub(sub, h) + r)
        print(c, '문장')
