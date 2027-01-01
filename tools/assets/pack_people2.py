# 추가 인물 묶기: 모형은 crowd2.js, 그림은 p20.webp부터. 그림을 바로 못 읽는 곳을 위해 pack3.js에도 담는다
import json,base64,shutil,numpy as np
N=open('nn.txt').read().split(); OUT='/home/user/subwaysimulatorgame/assets/'; b=b''; H=[]; js='window.KP=window.KP||{};'
def put(d):
    global b; b+=b'\0'*(-len(b)%4); o=len(b); b+=d; return o
for i,n in enumerate(N):
    j=json.load(open(f'ppl2/{n}.json')); l=json.load(open(f'ppl2_lo/{n}.json')); k=f'p{20+i}'; h={'n':k,'g':j['g'],'v':j['v'],'i':j['i'],'h0':round(j['h0'],4)}; h['o']=put(open(f'ppl2/{n}.bin','rb').read()); h['lo']=[put(open(f'ppl2_lo/{n}.bin','rb').read()),l['v'],l['i']]; h['b']=put(np.hstack([np.array(j['off']),np.array(j['ri']).reshape(24,12)]).astype('<f4').tobytes()); H.append(h)
    shutil.copy(f'ppl/{n}.webp',OUT+k+'.webp'); js+=f'KP.{k}="{base64.b64encode(open(OUT+k+".webp","rb").read()).decode()}";'
open(OUT+'pack3.js','w').write(js); open(OUT+'crowd2.js','w').write('window.KP=window.KP||{};KP.who2='+json.dumps(H,separators=(',',':'))+';KP.mesh2="'+base64.b64encode(b).decode()+'";'); print(len(b)//1024,len(js)//1024)
