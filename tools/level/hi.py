# 철로가 둘레 땅보다 높은 곳(둑, 고가 옆) 찾기: OSM 둑·옹벽 + 위성 고도(DSM 30m)
import json,pickle,numpy as np,tifffile,shapely,time
from shapely import STRtree
from pyproj import Transformer
t0=time.time(); F=Transformer.from_crs(4326,5179,always_xy=True); I=Transformer.from_crs(5179,4326,always_xy=True)
R=json.load(open('/home/user/subwaysimulatorgame/routes.json')); rail,emb,road=pickle.load(open('o.pkl','rb'))
def tm(g): a=np.array(g); x,y=F.transform(a[:,0],a[:,1]); return np.c_[x-1e6,y-1.9e6]
def segs(W):
    S=[];
    for w in W: q=tm(w[2]); S.append(np.c_[q[:-1],q[1:]])
    S=np.concatenate(S); S=S[np.hypot(S[:,2]-S[:,0],S[:,3]-S[:,1])>1]; return S
def tree(S): return STRtree(shapely.linestrings(S.reshape(-1,2,2))),np.arctan2(S[:,3]-S[:,1],S[:,2]-S[:,0]),S
TE=tree(segs([w for w in rail if w[1].get('embankment') in('yes','left') and w[1].get('tunnel')!='yes']))
TW=tree(segs([w for w in emb if w[1].get('man_made')=='embankment' and '성' not in w[1].get('name','')])); TR=tree(segs([w for w in emb if w[1].get('barrier')=='retaining_wall']))
DEM={}
def dem(x,y):
    lo,la=I.transform(x+1e6,y+1.9e6); o=np.full(lo.shape,np.nan); k=np.floor(la).astype(int)*1000+np.floor(lo).astype(int)
    for c in np.unique(k):
        a,b=divmod(c,1000); n=f'N{a}_00_E{b}.tif'
        if n not in DEM:
            try: DEM[n]=tifffile.imread(n)
            except FileNotFoundError: DEM[n]=None
        D=DEM[n]
        if D is None: continue
        m=k==c; H,W=D.shape; u=(lo[m]-b)*W-.5; v=(a+1-la[m])*H-.5; i=np.clip(v.astype(int),0,H-2); j=np.clip(u.astype(int),0,W-2); p=np.clip(v-i,0,1); q=np.clip(u-j,0,1)
        o[m]=(D[i,j]*(1-q)+D[i,j+1]*q)*(1-p)+(D[i+1,j]*(1-q)+D[i+1,j+1]*q)*p
    return o
def near(T,x,y,a,d,tol=.45): # 나란한 선이 왼쪽/오른쪽에 있는지
    t,ang,S=T; P=shapely.points(x,y); i,j=t.query(P,predicate='dwithin',distance=d); da=np.abs((a[i]-ang[j]+np.pi/2)%np.pi-np.pi/2); k=da<tol; i,j=i[k],j[k]
    s=(S[j,0]-x[i])*-np.sin(a[i])+(S[j,1]-y[i])*np.cos(a[i]); l=np.zeros(len(x),bool); r=l.copy(); l[i[s>0]]=1; r[i[s<=0]]=1; return l,r
def box(a,w): c=np.cumsum(np.r_[0,np.nan_to_num(a)]); m=np.cumsum(np.r_[0,~np.isnan(a)]); i=np.arange(len(a)); p=np.clip(i-w,0,None); q=np.clip(i+w+1,None,len(a)); return (c[q]-c[p])/np.maximum(1,m[q]-m[p])
OUT=[]
for r in R:
    g=np.cumsum(np.array(r['g']).reshape(-1,2),axis=0).astype(float); L=np.r_[0,np.cumsum(np.hypot(*np.diff(g,axis=0).T))]; d=np.arange(0,L[-1],25.); x=np.interp(d,L,g[:,0]); y=np.interp(d,L,g[:,1])
    dx=np.gradient(x);dy=np.gradient(y); a=np.arctan2(dy,dx); nx,ny=-np.sin(a),np.cos(a)
    z=np.median([dem(x+nx*o,y+ny*o) for o in(-8,0,8)],0); z=box(z,2)
    def side(s): Z=np.array([dem(x+nx*s*o,y+ny*s*o) for o in range(45,170,14)]); Q=[Z]+[np.roll(Z,k,1) for k in(-2,2)]; return box(np.nanpercentile(np.concatenate(Q),20,axis=0),2)
    hl,hr=z-side(1),z-side(-1)
    el,er=near(TE,x,y,a,9); E=el|er; wl,wr=near(TW,x,y,a,38); rl,rr=near(TR,x,y,a,32)
    f=np.zeros(len(d),int)
    for i in range(0,len(r['f']),2): f[d>=r['f'][i]]=r['f'][i+1]
    OUT.append(dict(k=r['k'],n=r['n'],d=d,hl=hl,hr=hr,E=E,W=(wl.astype(int)+wr),Rw=(rl.astype(int)+rr),f=f))
pickle.dump(OUT,open('hi.pkl','wb')); print(round(time.time()-t0))
for o in OUT:
    m=np.minimum(o['hl'],o['hr']); g=o['f']==0; b=o['f']==2
    print(o['k'],o['n'],'km',round(g.sum()/40,1),'OSM둑',round((o['E']&g).sum()/40,1),'둑선',round(((o['W']>1)&g).sum()/40,1),'옹벽',round(((o['Rw']>0)&g).sum()/40,1),'고도>3',round(((m>3)&g).sum()/40,1),'| 지면 중앙값',round(float(np.nanmedian(m[g])) if g.any() else 0,1),'OSM둑 중앙값',round(float(np.nanmedian(m[g&o['E']])) if (g&o['E']).any() else 0,1),'다리',round(float(np.nanmedian(m[b])) if b.any() else 0,1))
