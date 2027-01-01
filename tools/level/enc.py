# 높이표를 routes.json에 넣는다: u = [거리, 높이×10, ...] 꺾은선
import json,pickle,numpy as np
P='/home/user/subwaysimulatorgame/routes.json'; R=json.load(open(P)); E=pickle.load(open('ev.pkl','rb')); tot=0; st=[]
def rdp(x,y,t):
    K=[0,len(x)-1]; Q=[(0,len(x)-1)]
    while Q:
        a,b=Q.pop()
        if b-a<2: continue
        e=abs(y[a:b+1]-np.interp(x[a:b+1],[x[a],x[b]],[y[a],y[b]])); i=int(e.argmax())
        if e[i]>t: K.append(a+i); Q+=[(a,a+i),(a+i,b)]
    return sorted(K)
for r,o in zip(R,E):
    d,h,f=o['d'],np.minimum(o['h'],9).copy(),o['f']
    for s in r['s']+r['p']: # 승강장 둘레는 높이가 고르다
        m=abs(d-s[1])<150; j=min(len(d)-1,int(s[1]/25))
        if f[j]==0 and m.any() and not (f[m]==1).any():
            v=h[m].max()
            if v>2 and all(abs(s[1]-q)>260 for q in o['lc']): w=np.maximum(0,v-np.maximum(0,abs(d-s[1])-150)*.02); k=(f!=1)&(abs(d-s[1])<450); h[k]=np.maximum(h[k],w[k])
    h[(f==2)]=0 # 다리 자체는 게임이 정한다
    # 다리와 만나는 쪽은 끝값을 이어 둔다
    idx=np.flatnonzero(f==2); z=h.copy()
    if len(idx): g=np.flatnonzero(f!=2); z[idx]=np.interp(d[idx],d[g],h[g]) if len(g) else 0
    K=rdp(d,z,.35); r['u']=[v for i in K for v in(int(d[i]),int(round(z[i]*10)))] if z.any() else []; tot+=len(r['u'])
    for s in r['s']:
        j=min(len(d)-1,int(s[1]/25))
        if f[j]==0 and z[j]>=2: st.append((s[0],r['k'],round(float(z[j]),1)))
open(P,'w').write('['+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in R)+']\n'); print('값',tot)
S={}
for a,b,c in st: S.setdefault(a,c)
print(len(S),S)
