#!/usr/bin/env python3
"""무전에서 주고받는 편한 말(radio.js의 TALK, CALLS)을 한 마디씩 통째로 녹음해 voice/radio-t?.js로 묶는다. 토막을 이어 붙이지 않아 억양이 자연스럽다. 모델은 voice_qwen.py와 같고, 목소리는 모두 만들어 낸 가상의 목소리다.
  voice_talk.py make <모델폴더> <작업폴더> <받아쓰기 모듈 폴더> [c d m f]   voice_talk.py pack <작업폴더> <voice폴더>
기관사(d) 목소리의 본(voice_ref/r_d.flac)은 voice_driver.py의 목소리로 읽힌 것이라 역 이름 녹음과 같은 사람으로 들린다."""
import sys, os, json, base64, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); import voice, voice_radio as r, voice_qwen as q
JS = r"""const s=require('fs').readFileSync(process.argv[1],'utf8'),g=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a))+b.length);const {T,C}=new Function(g('const TALK = {','\n};')+g('const CALLS = [',']] ];')+'return{T:TALK,C:CALLS}')();
const f=x=>Array.isArray(x)?x:Object.values(x).flat(),K={me:'ahead fine crowd test where track gap xfer load shift hi',c:'empty good crowdA testA road',d:'trackA gapA xferA loadY loadN shiftA hiA'},o={};for(const k in K)o[k]=K[k].split(' ').flatMap(n=>f(T[n]));o.d.push('지금은 역과 역 사이를 달리고 있습니다.');
for(const [w,t,...A] of C){const v=w==='c'?'c':'d';o[v].push(t);for(const [,m,a] of A){o.me.push(m);o[v].push(a)}}for(const k in o)o[k]=[...new Set(o[k])];console.log(JSON.stringify(o))"""
O = json.loads(subprocess.run(['node', '-e', JS, HERE + '/../radio.js'], capture_output=True, check=True, text=True).stdout); SETS = {'c': O['c'], 'd': O['d'], 'm': O['me'], 'f': O['me']}
if __name__ == '__main__':
    a = sys.argv
    if a[1] == 'list': print({k: len(v) for k, v in SETS.items()})
    elif a[1] == 'make':
        voice.COMMON = []; q.ORDER = []; q.MIN = .5; q.TEMP = .85; voice.spoken = r.spoken; mod, out, aux = map(os.path.abspath, a[2:5])
        for k in a[5:] or 'cdmf': q.REF = f'{HERE}/voice_ref/r_{k}.flac'; q.REFT = r.T1 if k == 'c' else r.T2; f = f'{out}/../talk_{k}.json'; os.makedirs(out, exist_ok=True); json.dump({'x': SETS[k]}, open(f, 'w')); print('==', k, len(SETS[k]), flush=True); q.main(mod, f, f'{out}/{k}', aux)
    else:
        enc = lambda k, t: base64.b64encode(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{a[2]}/{k}/{voice.name(t)}.mp3', '-ar', '16000', '-c:a', 'libmp3lame', '-b:a', '24k', '-f', 'mp3', '-'], capture_output=True, check=True).stdout).decode()
        for k in SETS: open(f'{a[3]}/radio-t{k}.js', 'w').write(f'window.RVX=window.RVX||{{}};RVX.{k}=Object.assign(RVX.{k}||{{}},' + json.dumps({t: enc(k, t) for t in SETS[k]}, ensure_ascii=False, separators=(',', ':')) + ');\n')
