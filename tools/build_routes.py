import json,re,collections,heapq,math,numpy as np,shapely
from multiprocessing import Pool
from pyproj import Transformer
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
T=Transformer.from_crs(4326,5179,always_xy=True)
def tm(c):
    c=np.asarray(c,float); x,y=T.transform(c[:,0],c[:,1]); return np.c_[x-1000000,y-1900000]
def norm(n): 
    n=n or ''
    if '구미' in n and '김천' in n: return '김천구미'
    return re.sub(r'\(.*?\)|역$','',n).strip()
segs=[json.loads(l) for l in open('ov_segment.jsonl')]
bad={'is_abandoned','is_disused'}
N={};P=[];adj=collections.defaultdict(list)
fpts=[];fval=[]
def node(k):
    if k not in N: N[k]=len(P);P.append(k)
    return N[k]
for s in segs:
    if any(set(v)&bad and (not b or b[1]-b[0]>.5) for v,b in s['f']) or re.match(r'\(?구\)? |.*레일바이크',s['n'] or ''): continue
    if s['c'] in('funicular','narrow_gauge','tram'): continue
    q=tm(s['g']); L=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]
    if L[-1]<=0: continue
    if any('is_under_construction' in v for v,b in s['f']): s['c']='uc'
    hs='고속선' in (s['n'] or ''); 
    # flags sampled every 20m
    m=max(2,int(L[-1]/20)+1); dd=np.linspace(0,L[-1],m); fl=np.zeros(m,int)
    for v,b in s['f']:
        k=1 if 'is_tunnel' in v else 2 if 'is_bridge' in v else 0
        if k:
            a,z=b or (0,1); fl[(dd/L[-1]>=a-1e-6)&(dd/L[-1]<=z+1e-6)]=k
    fpts.append(np.c_[np.interp(dd,L,q[:,0]),np.interp(dd,L,q[:,1])]); fval.append(fl)
    G2=[];
    for a,b,l in zip(s['g'],s['g'][1:],np.diff(L)):
        k=max(1,int(l/80)); G2+=[[a[0]+(b[0]-a[0])*i/k,a[1]+(b[1]-a[1])*i/k] for i in range(k)]
    G2.append(s['g'][-1]); q=tm(G2); L=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]
    ids=[node((round(a[0],5),round(a[1],5))) for a in G2]
    for i in range(len(ids)-1):
        w=L[i+1]-L[i]
        adj[ids[i]].append((ids[i+1],w,s['c'],hs)); adj[ids[i+1]].append((ids[i],w,s['c'],hs))
PT=tm(P); 
FT=cKDTree(np.vstack(fpts)); FV=np.concatenate(fval)
ST=collections.defaultdict(list)
infra=[json.loads(l) for l in open('ov_infrastructure.jsonl')]
for r in infra: ST[norm(r['n'])].append((tm(r['g'][:1])[0],r['c']))
KT=cKDTree(PT)
print('양평',ST['양평']);ST['양평']=[z for z in ST['양평'] if z[0][0]>-30000]
for i in [i for i in list(adj) if len(adj[i])==1]:
    j0=adj[i][0][0]; dr=PT[i]-PT[j0]; dr/=np.hypot(*dr)+1e-9
    best=None
    for j in KT.query_ball_point(PT[i],1400):
        v=PT[j]-PT[i]; l=np.hypot(*v)
        if j!=i and l>1 and v@dr/l>.94 and (best is None or l<best[0]): best=(l,j)
    if best: adj[i].append((best[1],best[0]*2,'gap',False)); adj[best[1]].append((i,best[0]*2,'gap',False))
def cost(w,c,hs,fast,kind):
    f={'standard_gauge':1,'subway':1.5,'uc':3}.get(c,4)
    if hs: f*= .6 if fast else (1.3 if kind in('KTX','SRT') else 6)
    return w*f
def mainroute(a):
    kind,name,seq,hw=a; tk=seq.split(); names=tk[::2]; sp=list(map(int,tk[1::2]))
    def cand(n):
        o={}
        for p,c in ST[n]:
            for i in KT.query_ball_point(p,300): 
                v=3*math.dist(PT[i],p)+(3e5 if c=='subway_station' else 0); o[i]=min(o.get(i,1e18),v)
        return o
    front={i:(v,None) for i,v in cand(names[0]).items()}; layers=[]
    for n,v in zip(names[1:],sp):
        dist={};prev={};h=[(c,i,-1) for i,(c,_) in front.items()];heapq.heapify(h);tg=cand(n);stop=None;res={}
        while h:
            c,i,p=heapq.heappop(h)
            if i in dist: continue
            if stop and c>stop: break
            dist[i]=c;prev[i]=p
            if i in tg:
                res[i]=(c+tg[i],i); stop=stop or c+1500
            for j,w,cl,hs in adj[i]:
                if j not in dist: heapq.heappush(h,(c+cost(w,cl,hs,v>=200,kind),j,i))
        if not res: return name,'NO PATH to '+n
        layers.append(prev); front=res
    i=min(front,key=lambda k:front[k][0]); path=[]
    marks=[]
    for prev in reversed(layers):
        marks.append(i)
        while True:
            path.append(i)
            if prev[i]==-1: break
            i=prev[i]
        path.pop()
    path.append(i);marks.append(i);path.reverse();marks.reverse()
    # remove retraced spurs
    pos=[PT[k] for k in marks]
    return finish(kind,name,PT[path],[(n,p) for n,p in zip(names,pos)],sp,hw)
def finish(kind,name,xy,stops,sp,hw,loop=False,metro=None):
    # drop back-and-forth spurs (a,b,a)
    out=[]
    for p in xy:
        p=tuple(p)
        if out and p==out[-1]: continue
        if len(out)>1 and p==out[-2]: out.pop(); continue
        out.append(p)
    xy=np.array(out)
    step=10
    L=np.r_[0,np.cumsum(np.hypot(*np.diff(xy,axis=0).T))]; n=int(L[-1]/step)+1
    u=np.linspace(0,L[-1],n); q=np.c_[np.interp(u,L,xy[:,0]),np.interp(u,L,xy[:,1])]
    sig=(30 if metro else 130 if max(sp)>=200 else 60)/step
    if loop: q[:-1]=gaussian_filter1d(q[:-1],sig,axis=0,mode='wrap'); q[-1]=q[0]
    else: 
        e=q[[0,-1]].copy(); q=gaussian_filter1d(q,sig,axis=0,mode='nearest'); q[0]=e[0];q[-1]=e[1]
    ls=shapely.simplify(shapely.LineString(q),.8); c=np.round(shapely.get_coordinates(ls)).astype(int)
    c=c[np.r_[True,np.any(np.diff(c,axis=0)!=0,axis=1)]]
    L=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; ln=shapely.LineString(c)
    uu=np.arange(0,L[-1],25); pp=shapely.get_coordinates(shapely.line_interpolate_point(ln,uu))
    sd=[];lo=0
    fine=np.arange(0,L[-1]+5,5); fp=shapely.get_coordinates(shapely.line_interpolate_point(ln,fine))
    for i,(nm,p) in enumerate(stops):
        if i==0: x=0
        elif i==len(stops)-1: x=L[-1]
        else:
            dd=np.hypot(*(fp-p).T); dd[fine<lo+200]=1e9
            # first local minimum close to the station
            m=dd.min(); k=int(np.argmax(dd<=m+60)); k=k+int(np.argmin(dd[k:k+60])); x=fine[k]
        sd.append([nm,int(round(x))]);lo=x
    dist,ix=FT.query(pp); fl=np.where(dist<70,FV[ix],0)
    # majority smoothing over 100 m
    runs=[]
    for i,f in enumerate(fl):
        if runs and runs[-1][1]==f: continue
        runs.append([int(uu[i]),int(f)])
    ch=True
    while ch:
        ch=False
        for i in range(1,len(runs)-1):
            if runs[i+1][0]-runs[i][0]<(150 if runs[i][1]!=2 else 50):
                runs.pop(i);ch=True;break
        i=1
        while i<len(runs):
            if runs[i][1]==runs[i-1][1]: runs.pop(i)
            else:i+=1
    ps=[]
    if not metro:
        used={s[0] for s in sd}
        for nm,l in ST.items():
            if not nm or nm in used: continue
            for p,cl in l:
                if cl=='subway_station': continue
                pt=shapely.Point(p)
                if ln.distance(pt)<70:
                    x=ln.project(pt)
                    if all(abs(x-y)>600 for _,y in sd): ps.append([nm,int(x)]);break
        ps.sort(key=lambda z:z[1])
    dc=np.diff(c,axis=0,prepend=np.zeros((1,2),int)).ravel().tolist()
    return dict(k=kind,n=name,h=float(hw),v=sp,s=sd,p=ps,f=[y for x in runs for y in x],g=dc,len=int(L[-1]),**({'loop':1} if loop else {}))
# ---- metro
net=json.load(open('dl/seoul-subway/data/network.json'));nst=net['stations'];NM=[re.sub(r'\(.*?\)','',s['n']) for s in nst]
NP=tm([[s['lon'],s['lat']] for s in nst])
ML=collections.defaultdict(list)
for s in net['segments']:
    g=tm([[b,a] for a,b in s['g']]) if s.get('g') else NP[[s['a'],s['b']]]; ML[s['l']].append((s['a'],s['b'],s['m'],g))
def djk(G,a,b,ban=None):
    h=[(0,a,None)];pr={}
    while h:
        c,i,p=heapq.heappop(h)
        if i in pr: continue
        pr[i]=p
        if i==b:
            o=[i]
            while pr[o[-1]] is not None:o.append(pr[o[-1]])
            return c,o[::-1]
        for j,w,k in G[i]:
            if j not in pr and k!=ban: heapq.heappush(h,(c+w,j,k and i or i))
    return 1e18,None
def metroroutes():
    R=[]
    for l in open('metro.txt'):
        lid,name,seq,hw=l.strip().split('|'); E=ML[lid]
        G=collections.defaultdict(list)
        for k,(a,b,m,g) in enumerate(E): G[a].append((b,m,k));G[b].append((a,m,k))
        # drop express skips
        keep=[]
        for k,(a,b,m,g) in enumerate(E):
            c,p=djk(G,a,b,k)
            if p and len(p)>2 and c<m*1.12+150: continue
            keep.append(k)
        G=collections.defaultdict(list)
        for k in keep:
            a,b,m,g=E[k];G[a].append((b,m,k));G[b].append((a,m,k))
        nodes=collections.defaultdict(list)
        for i in G: nodes[NM[i]].append(i)
        loop=seq.endswith('*'); 
        sq=[nodes[t.replace('*','')] for t in seq.split()]
        if any(not x for x in sq): print('MISSING',name,[t for t,x in zip(seq.split(),sq) if not x]);continue
        full=[sq[0][0]]
        for t in sq[1:]:
            c,p=min((djk(G,full[-1],x) for x in t),key=lambda z:z[0])
            if not p: print('NOPATH',name,NM[full[-1]],NM[t[0]]);break
            full+=p[1:]
        xy=[]
        for a,b in zip(full,full[1:]):
            k=next(k for j,m,k in G[a] if j==b); g=E[k][3]
            if np.hypot(*(g[0]-NP[a]))>np.hypot(*(g[-1]-NP[a])): g=g[::-1]
            xy+=list(g)
        R.append(finish(lid,name,np.array(xy),[(NM[i],NP[i]) for i in full],[80]*(len(full)-1),hw,loop=loop,metro=1))
    return R
if __name__=='__main__':
    import os;ONLY=os.environ.get('ONLY_METRO')
    jobs=[] if ONLY else [l.strip().split('|') for l in open('routes.txt')]
    with Pool() as p:
        m=p.apply_async(metroroutes); A=p.map(mainroute,jobs,chunksize=1); M=m.get()
    B=[]
    for r in M+A:
        if isinstance(r,tuple): print(r);continue
        B.append(r); f=r['f']+[r['len'],0]; w=[0,0,0]
        for i in range(0,len(f)-2,2): w[f[i+1]]+=f[i+2]-f[i]
        dd=[b[1]-a[1] for a,b in zip(r['s'],r['s'][1:])]
        print(r['k'],r['n'],len(r['s']),'역',round(r['len']/1000,1),'km pts',len(r['g'])//2,'터널/교량 %d%% %d%%'%(100*w[1]/r['len'],100*w[2]/r['len']),'min간격',min(dd),'max',max(dd),'통과',len(r['p']))
    json.dump(B,open('metro_routes.json' if ONLY else 'routes.json','w'),ensure_ascii=False,separators=(',',':'))
