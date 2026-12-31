#!/usr/bin/env python3
"""안내 방송 음성 만들기(더 자연스러운 모델). Qwen3-TTS 1.7B(Apache License 2.0)를 쓴다.
목소리는 VoiceDesign 모델에 "40세 안팎의 뉴스 앵커 말투"라는 글만 주어 새로 만든 가상의 목소리(voice_ref/ga.flac)이고, Base 모델이 그 목소리로 모든 문장을 읽는다. 실제 인물의 목소리가 아니다.
  voice_qwen.py <모델폴더> <text.json> <작업폴더> [받아쓰기 모듈 폴더]   그다음  voice.py pack <text.json> <작업폴더> <voice폴더>
이미 만든 문장은 건너뛴다. 받아쓰기로 확인해 틀리거나 늘어진 문장은 다시 만든다."""
import sys, os, re, json, time, difflib, subprocess, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import voice
ORDER = ['2', '5', 'KTX', '1', '3', '4', '7', '9', '무궁화', 'ITX-새마을', '6', '8', '신분당', '수인·분당', '경의·중앙', '공항철도', 'SRT']
TEMP = .6  # 억양이 달라지는 폭. 무전처럼 편한 말은 더 높인다
MIN = .7  # 이보다 짧으면 잘못 만든 것으로 본다
REF = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voice_ref/ga.flac'); REFT = '이번 역은 왕십리, 왕십리역입니다. 내리실 문은 오른쪽입니다. 오호선으로 갈아타실 분은 이번 역에서 내리시기 바랍니다.'
def tidy(x, sr):  # 앞뒤 침묵을 자르고, 말 사이가 너무 비면 줄인다
    n = sr // 100; e = np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same')); on = e > max(.004, e.max() * .03); k = np.flatnonzero(on)
    if not len(k): return x[:0]
    keep = np.ones(len(x), bool); keep[:max(0, k[0] - sr // 20)] = 0; keep[k[-1] + sr // 8:] = 0; g = np.flatnonzero(np.diff(k) > sr * .42)
    for i in g: keep[k[i] + int(sr * .21):k[i + 1] - int(sr * .21)] = 0
    y = x[keep]; f = min(len(y) // 4, sr // 100); y[:f] *= np.linspace(0, 1, f); y[-f:] *= np.linspace(1, 0, f); return y
def main(model, text, out, aux=None):
    import torch; from qwen_tts import Qwen3TTSModel; os.makedirs(out, exist_ok=True); torch.set_num_threads(4)
    J = json.load(open(text)); L = [*voice.COMMON]; [L.extend(J[k]) for k in ORDER + [k for k in J if k not in ORDER]]; L = [t for t in dict.fromkeys(L) if not os.path.exists(f'{out}/{voice.name(t)}.mp3')]
    say = lambda t: voice.english(t) if t[:3] in ('EN:', 'EM:') else voice.spoken(t); lim = lambda t: int((1.9 + len(say(t)) * (.085 if t[0] == 'E' else .21)) * 12.5 * 1.15); clean = lambda s: re.sub('[^가-힣]', '', s); hear = None
    if aux: sys.path.insert(0, aux); os.chdir(aux); import syn; R = syn.asr(); hear = lambda t, x, sr: difflib.SequenceMatcher(None, clean(voice.spoken(t)), clean(syn.hear(R, x, sr))).ratio()
    m = Qwen3TTSModel.from_pretrained(model, device_map='cpu', dtype=torch.bfloat16, attn_implementation='sdpa'); ref = m.create_voice_clone_prompt(ref_audio=REF, ref_text=REFT); best = {}; tries = {}; t0 = time.time(); done = 0; N = len(L); win = 96
    while L:
        W = L[:win]; W.sort(key=lim); mid = W[:16] if len(W) <= 16 else W[(q := min(range(0, len(W) - 15, 16), key=lambda i: -sum(tries.get(t, 0) for t in W[i:i + 16]))):q + 16]; mid = mid[-3:] if max(map(lim, mid)) > 130 else mid; torch.manual_seed(7 + sum(tries.get(t, 0) for t in mid) + len(L))
        w, sr = m.generate_voice_clone(text=[say(t) for t in mid], language=['English' if t[0] == 'E' and t[2:3] == ':' else 'Korean' for t in mid], voice_clone_prompt=ref * len(mid), max_new_tokens=max(map(lim, mid)), temperature=TEMP, top_p=.9, subtalker_temperature=TEMP)
        for t, x in zip(mid, w):
            x = tidy(np.asarray(x, dtype=np.float32).copy(), sr); tries[t] = tries.get(t, 0) + 1; d = len(x) / sr; full = lim(t) / 12.5; en = t[:3] in ('EN:', 'EM:'); s = 0 if d < MIN or d > full * .97 else (1 if en or not hear else hear(t, x, sr))
            if t not in best or s > best[t][0]: best[t] = (s, x)
            if best[t][0] < .86 and tries[t] < 4 or best[t][0] == 0 and tries[t] < 9: continue
            if not len(best[t][1]): print('못 만듦', t, flush=True); L.remove(t); best.pop(t); continue
            s, x = best.pop(t); x = x * min(.09 / np.sqrt((x ** 2).mean()), .95 / np.abs(x).max()); p = f'{out}/{voice.name(t)}.mp3'
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', p + '.tmp.mp3'], input=x.astype('<f4').tobytes(), check=True); os.replace(p + '.tmp.mp3', p); L.remove(t); done += 1; print(f'{s:.2f}\t{tries[t]}\t{len(x) / sr:.1f}\t{t}', flush=True)
        print(f'# {done}/{N} {time.time() - t0:.0f}s', flush=True)
if __name__ == '__main__': main(*sys.argv[1:])
