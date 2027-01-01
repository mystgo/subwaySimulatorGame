# 지도 자료와 질감을 <script>로 읽는 파일로 묶는다 (fetch가 막힌 곳에서도 열리도록)
import json,base64,glob,os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
J=lambda f:json.dumps(json.load(open(f)),ensure_ascii=False,separators=(',',':')).replace('\u2028','').replace('\u2029','')
open('data.js','w').write('window.KRS={"map.json":'+J('map.json')+',"routes.json":'+J('routes.json')+',"timetable.json":'+J('timetable.json')+',"names.json":'+J('names.json')+',"exits.json":'+J('exits.json')+'};')
import re
fs=sorted([f for f in glob.glob('assets/*.webp') if not re.search(r'/p[23]\d\.webp$',f)],key=os.path.getsize,reverse=True);B=[[],[],[]];z=[0]*3
for f in fs:
    i=z.index(min(z));B[i].append(f);z[i]+=os.path.getsize(f)
H='window.KP=window.KP||{};'
for i,b in enumerate(B): open(f'assets/pack{i}.js','w').write(H+''.join(f'KP.{os.path.basename(f)[:-5]}="{base64.b64encode(open(f,"rb").read()).decode()}";\n' for f in b))
open('assets/crowd.js','w').write(H+'KP.people='+J('assets/people.json')+';KP.mesh='+open('assets/people_mesh.json').read().strip()+';')
