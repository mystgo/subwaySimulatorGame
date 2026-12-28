import json,numpy as np,shapely
from pyproj import Transformer
T=Transformer.from_crs(4326,5179,always_xy=True)
def topo(f):
    d=json.load(open(f));t=d.get('transform');A=[]
    for a in d['arcs']:
        a=np.array(a,float)
        if t:a=np.cumsum(a,0)*t['scale']+t['translate']
        x,y=T.transform(a[:,0],a[:,1]);A.append(np.c_[x-1e6,y-1.9e6])
    return d,A
def ring(A,r):
    o=[]
    for i in r:
        a=A[i] if i>=0 else A[~i][::-1]; o+=list(a[1:] if o else a)
    return np.array(o)
def polys(g): return [g['arcs']] if g['type']=='Polygon' else g['arcs'] if g['type']=='MultiPolygon' else []
enc=lambda c:np.diff(np.round(c/10).astype(int),axis=0,prepend=np.zeros((1,2),int)).ravel().tolist()
def simp(c,t): return shapely.get_coordinates(shapely.simplify(shapely.LineString(c),t))
D='dl/southkorea-maps/kostat/2018/json/'
d,A=topo(D+'skorea-provinces-2018-topo-simple.json'); k=list(d['objects'])[0]
land=[]
for g in d['objects'][k]['geometries']:
    for p in polys(g):
        c=ring(A,p[0])
        if len(c)<4: continue
        P=shapely.Polygon(c)
        if P.area<4e5: continue
        c=simp(c,60)
        if len(c)>3: land.append(enc(c))
use={}
for g in d['objects'][k]['geometries']:
    for p in polys(g):
        for r in p:
            for i in r: j=i if i>=0 else ~i; use[j]=use.get(j,0)+1
prov=[enc(simp(A[i],80)) for i,n in use.items() if n>1]
d,A=topo(D+'skorea-municipalities-2018-topo-simple.json'); k=list(d['objects'])[0];use={}
for g in d['objects'][k]['geometries']:
    for p in polys(g):
        for r in p:
            for i in r: j=i if i>=0 else ~i; use[j]=use.get(j,0)+1
sig=[enc(simp(A[i],100)) for i,n in use.items() if n>1]
d,A=topo('dl/seoul-subway/data/basemap.topo.json');water=[]
for g in d['objects']['water']['geometries']:
    for p in polys(g):
        c=ring(A,p[0])
        if len(c)<4 or shapely.Polygon(c).area<6e4: continue
        c=simp(c,12)
        if len(c)>3: water.append(enc(c))
o=dict(land=land,prov=prov,sig=sig,water=water)
s=json.dumps(o,separators=(',',':'));print({k:(len(v),len(json.dumps(v))) for k,v in o.items()})
open('map.json','w').write(s)
