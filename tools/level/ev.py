# 높은 철로 판정: 길이 밑으로 지나는 곳, 둑 표시, 고도를 모아 구간과 높이를 정한다
import json,pickle,numpy as np,shapely,time
from shapely import STRtree
from hi_lib import tm
t0=time.time()
R=json.load(open('/home/user/subwaysimulatorgame/routes.json')); rail,emb,road=pickle.load(open('o.pkl','rb')); OUT=pickle.load(open('hi.pkl','rb'))
pts=set(p for w in rail if w[1].get('tunnel')!='yes' for p in w[2]); H=[w for w in road if 'highway' in w[1]]
LC=[p for w in H if not w[1].get('bridge') and not w[1].get('tunnel') for p in w[2] if p in pts]; LC=tm(LC) if LC else np.zeros((0,2))
ROU=[]
for r in R: g=np.cumsum(np.array(r['g']).reshape(-1,2),axis=0).astype(float); ROU.append(shapely.linestrings(g))
def under(t): return t.get('tunnel') in('yes','culvert') or t.get('covered')=='yes' or (t.get('layer','0').lstrip('-').isdigit() and int(t.get('layer','0'))<0)
CAR={'motorway','trunk','primary','secondary','tertiary','unclassified','residential','living_street','service','track'}
RL=[w for w in H if w[1]['highway'] in CAR and not(w[1].get('bridge'))]; G=[shapely.linestrings(tm(w[2])) for w in RL]; tree=STRtree(G)
BR=[w for w in rail if w[1].get('bridge') and w[1].get('tunnel')!='yes']; BG=[shapely.linestrings(tm(w[2])) for w in BR]; BT=STRtree(BG); lt=STRtree(shapely.points(LC))
RES=[]
for r,o,ln in zip(R,OUT,ROU):
    d=o['d']; n=len(d); dem=np.minimum(o['hl'],o['hr']); mx=np.maximum(o['hl'],o['hr']); f=o['f']; h=np.zeros(n); S=np.zeros(n,bool); why=np.full(n,'',object)
    lc=[ln.project(shapely.points(*LC[i])) for i in lt.query(ln,predicate='dwithin',distance=5)]; blk=np.zeros(n,bool)
    for q in lc: blk[abs(d-q)<60]=1
    def put(m,v,c): 
        k=m&(v>h); h[k]=v[k] if hasattr(v,'__len__') else v; S[m]=1; why[k]=c
    V=lambda v:np.full(n,float(v)); ev=[]
    for i in tree.query(ln,predicate='intersects'):
        w=RL[i]; t=w[1]; p=G[i].intersection(ln); nm=t.get('name','')
        for q in shapely.get_parts(p):
            q=ln.project(q.centroid); j=min(n-1,int(q/25+.5))
            if f[j]==1: continue
            Q=ln.interpolate(q); rb=any(abs((BG[b].distance(Q)))<7 for b in BT.query(Q,predicate='dwithin',distance=7))
            if rb and not under(t): ev.append((q,5.5,'다리밑길'))
            elif rb: ev.append((q,4.5,'다리밑굴'))
            elif under(t) and '지하차도' not in nm: ev.append((q,4.5 if t['highway'] not in('service','track') else 4,'굴다리'))
    for q,v,c in ev: put(abs(d-q)<80,V(v),c)
    put(o['E']&(dem>-4),np.clip(dem,3.5,9),'둑'); put((o['W']>1)&(dem>-4),np.clip(dem,3.5,9),'둑선')
    st=np.zeros(n,bool)
    for q in [x[1] for x in r['s']+r['p']]: st[abs(d-q)<300]=1
    dem=np.where(np.nan_to_num(dem)>12,0,dem); m=(dem>2.5)&~st; i=0
    while i<n:
        j=i
        while j<n and m[j]==m[i]: j+=1
        if m[i] and j-i>=5: k=np.zeros(n,bool);k[i:j]=1; put(k,np.clip(dem,3,10),'고도')
        i=j
    b=(f==2); i=0
    while i<n: # 긴 고가는 높게, 짧은 다리는 길 하나 높이
        j=i
        while j<n and b[j]==b[i]: j+=1
        if b[i]: k=np.zeros(n,bool);k[i:j]=1; put(k,V(8 if j-i>8 else 5.5),'교량')
        i=j
    idx=np.flatnonzero(S)
    for a,b in zip(idx,idx[1:]):
        if 1<b-a<=12 and not blk[a:b].any() and not (f[a:b]==1).any(): h[a+1:b]=np.maximum(h[a+1:b],np.interp(d[a+1:b],[d[a],d[b]],[min(h[a],6),min(h[b],6)])); why[a+1:b]='사이'
    sl=.014 if r['k'] in('KTX','SRT','ITX-새마을','무궁화','경춘','경강','경의·중앙','1') else .025; stop=blk|(f==1); h[stop]=0
    for D in(range(1,n),range(n-2,-1,-1)): # 완만하게 이어 내려온다
        p=-1 if D.step==1 else 1
        for i in D:
            if not stop[i] and h[i+p]-sl*25>h[i]: h[i]=h[i+p]-sl*25; why[i]='비탈'
    far=np.full(n,1e9) # 터널 입구와 건널목에서는 땅 높이
    for i in range(n): far[i]=0 if stop[i] else (far[i-1]+25 if i else 1e9)
    for i in range(n-2,-1,-1): far[i]=min(far[i],far[i+1]+25)
    h=np.minimum(h,np.maximum(0,far-30)*.045); w=3; c=np.cumsum(np.r_[0,np.pad(h,w,'edge')]); g=(c[2*w+1:]-c[:-2*w-1])/(2*w+1); h=np.where(stop,0,np.where(far<100,np.minimum(g,h),g)); h[h<1]=0; S=h>0; RES.append(dict(h=h,S=S,f=f,d=d,why=why,dem=dem,lc=lc,ev=ev))
pickle.dump(RES,open('ev.pkl','wb')); print(round(time.time()-t0),'s 건널목',len(LC))
if __name__=='__main__':
    for z in(0,4,15,20,29,42):
        r,o=R[z],RES[z]; f0=(o['f']==0); print('\n##',r['n'],'지면',f0.sum()/40,'높음',(f0&o['S']).sum()/40,'건널목',len(o['lc']))
        from collections import Counter; print(Counter(o['why'][f0&o['S']]))
        T=[]
        for s in r['s']: i=min(len(o['d'])-1,int(s[1]/25)); T.append(f"{s[0]}{'터' if o['f'][i]==1 else '교' if o['f'][i]==2 else round(float(o['h'][i]),1) if o['S'][i] else '-'}({o['dem'][i]:.0f})")
        print(' '.join(T))
