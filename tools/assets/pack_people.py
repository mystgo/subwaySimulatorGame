# 인물 자료 묶기: 모형(정밀, 가벼움) + 체형 + 남녀별 동작 한 벌
import json,struct,base64,shutil,numpy as np
N=open('names').read().split(); OUT='/home/user/subwaysimulatorgame/assets/'; b=b''; H=[]
def put(d):
    global b; b+=b'\0'*(-len(b)%4); o=len(b); b+=d; return o
for i,n in enumerate(N):
    j=json.load(open(f'ppl2/{n}.json')); l=json.load(open(f'ppl2_lo/{n}.json')); h={'n':f'p{i}','g':j['g'],'v':j['v'],'i':j['i'],'h0':round(j['h0'],4)}; h['o']=put(open(f'ppl2/{n}.bin','rb').read()); h['lo']=[put(open(f'ppl2_lo/{n}.bin','rb').read()),l['v'],l['i']]; h['b']=put(np.hstack([np.array(j['off']),np.array(j['ri']).reshape(24,12)]).astype('<f4').tobytes()); H.append(h)
Z=np.load('clips.npz'); C=json.load(open('clips.json')); M={}
for g in 'fm': q=Z[g+'q']; M[g]={'clips':C[g],'rows':len(q),'o':put((np.hstack([q.reshape(len(q),-1)/1,Z[g+'p']/2])*32767).round().clip(-32767,32767).astype('<i2').tobytes())}
json.dump({'who':H,'move':M},open(OUT+'people.json','w'),separators=(',',':')); open(OUT+'people_mesh.json','w').write(json.dumps(base64.b64encode(b).decode()))
for n,p in (('tex_Crew_Female',14),('tex_Crew_Male',15),('Police_Male_07',16),('Fire_Male_03',17)): shutil.copy(f'ppl2/{n}.webp',OUT+f'p{p}.webp')
print(len(b)//1024,'KB',[M[g]['rows'] for g in M])
