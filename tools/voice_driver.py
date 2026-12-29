#!/usr/bin/env python3
"""무전 기관사 목소리(문장이 많아 빠른 모델로): Supertonic 3(MIT) 남성 목소리. voice_driver.py <목소리 번호> <작업폴더> <몫> <전체>  — syn.py(모델 실행)가 있는 폴더에서 돌린다."""
import sys, os, re, subprocess, difflib, numpy as np
sys.path[:0] = [os.getcwd(), os.path.dirname(os.path.abspath(__file__))]; import syn, voice, voice_radio as v
sid, out, a, n = int(sys.argv[1]), sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); os.makedirs(out + '/d', exist_ok=True); T = syn.tts(1); R = syn.asr(); c = lambda s: re.sub('[^가-힣]', '', s)
for t in [*v.D, *v.ST][a::n]:
    p = f'{out}/d/{voice.name(t)}.mp3'
    if os.path.exists(p): continue
    best = None
    for k, sp in ((20, 1.0), (26, .94), (24, 1.05), (32, .97)):
        x, sr = syn.gen(T, v.spoken(t), sid, k, sp); on = np.flatnonzero(np.abs(x) > .012); x = x[max(0, on[0] - 1500):on[-1] + 2600]; s = difflib.SequenceMatcher(None, c(v.spoken(t)), c(syn.hear(R, x, sr))).ratio()
        if best is None or s > best[0]: best = (s, x)
        if s > .88: break
    x = best[1] * min(.09 / np.sqrt((best[1] ** 2).mean()), .95 / np.abs(best[1]).max()); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', p + '.t.mp3'], input=x.astype('<f4').tobytes(), check=True); os.replace(p + '.t.mp3', p); print(f'{best[0]:.2f}\t{t}', flush=True)
