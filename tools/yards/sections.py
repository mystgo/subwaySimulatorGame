# 역마다 노선을 가로로 자른 단면: 나란한 선로의 위치와 승강장의 [시작,끝] (노선 진행 방향 오른쪽이 +)
import json,re,collections,numpy as np,shapely
from shapely import STRtree
from pyproj import Transformer
TR=Transformer.from_crs(4326,5179,always_xy=True)
def tm(c): c=np.asarray(c,float);x,y=TR.transform(c[:,0],c[:,1]);return np.c_[x-1000000,y-1900000]
rail=[];rinfo=[]
for l in open('ov_segment.jsonl'):
  s=json.loads(l);fl={v for a,b in s['f'] for v in a}
  # unknown: 폐선, 공사 중인 터널처럼 열차가 다니지 않는 선로
  if fl&{'is_abandoned','is_disused','is_under_construction'} or s['c'] in('funicular','tram','unknown'):continue
  rail.append(shapely.LineString(tm(s['g'])));rinfo.append((s['c'],s['n'] or '',[b or [0,1] for v,b in s['f'] if 'is_tunnel' in v]))
plat=[];pinfo=[];st=collections.Counter()
for l in open('pf_infrastructure.jsonl'):
  s=json.loads(l)
  if s['c']!='platform':continue
  t=s['t'];bus=t.get('bus')=='yes' or t.get('highway') in('platform','bus_stop');tr=t.get('railway') in('platform','platform_edge') or t.get('train')=='yes' or t.get('subway')=='yes' or t.get('light_rail')=='yes';st[(s['k'],bus,tr)]+=1
  if bus and not tr:continue
  g=tm(s['g']);plat.append(shapely.make_valid(shapely.Polygon(g)) if s['k']=='Polygon' and len(g)>3 else shapely.LineString(g) if len(g)>1 else shapely.Point(g[0]));pinfo.append((s['k'],s['l'],t.get('ref'),t.get('layer')))
print(st)
RT,PT=STRtree(rail),STRtree(plat)
def cross(p,u,half,wid=130):
  n=np.array([u[1],-u[0]]);R=collections.defaultdict(list);S=[]
  for q in np.linspace(-.7,.7,5):
    c=p+u*half*q;ln=shapely.LineString([c-n*wid,c+n*wid]);rs=[];ps=[]
    for i in RT.query(ln,'intersects'):
      x=shapely.intersection(rail[i],ln)
      for pt in shapely.get_parts(x):
        if pt.geom_type!='Point':continue
        a=np.array(pt.coords[0]);d=shapely.line_locate_point(rail[i],pt);e=np.array(rail[i].interpolate(min(d+4,rail[i].length)).coords[0])-np.array(rail[i].interpolate(max(d-4,0)).coords[0]);e/=np.hypot(*e)+1e-9
        if abs(e@u)>.97:z=d/rail[i].length;rs.append((float((a-c)@n),)+rinfo[i][:2]+(any(q0-5/rail[i].length<=z<=q1+5/rail[i].length for q0,q1 in rinfo[i][2]),))
    for i in PT.query(ln,'intersects'):
      x=shapely.intersection(plat[i],ln)
      for g in shapely.get_parts(x):
        b=[float((np.array(z)-c)@n) for z in g.coords] if g.geom_type in('Point','LineString') else []
        if b:ps.append((min(b),max(b),pinfo[i][0],pinfo[i][1]))
    S.append((sorted(rs),sorted(ps)))
  return S
if __name__=='__main__':
  R=json.load(open('routes.json'));print({k:(v if not isinstance(v,list) else str(v)[:120]) for k,v in R[0].items()})
