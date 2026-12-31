# 노선과 도로·하천이 엇갈리는 곳: routes.json의 x = [거리 m, 종류, 노선 방향 폭 m, …]
# 종류 1 철교(밑에 도로), 2 지하차도·굴다리 위, 3 하천·골짜기 위의 짧은 철교, 4 위로 지나는 고가도로, 5 위로 지나는 육교
# 지도 자료(ov_segment.jsonl 철도, ov_road.jsonl 노선 가까이의 도로)가 있는 폴더에서: crossings.py <routes.json>
import json,sys,collections,numpy as np,shapely
from sections import tm
F=sys.argv[1];R=json.load(open(F));DEAD={'is_abandoned','is_disused','is_under_construction'};B=[]
for l in open('ov_segment.jsonl'):
  s=json.loads(l)
  if {q for a,_ in s['f'] for q in a}&DEAD:continue
  for v,b in s['f']:
    if 'is_bridge' in v:ln=shapely.LineString(tm(s['g']));a,c=b or [0,1];B.append(shapely.LineString([ln.interpolate(t,normalized=True) for t in np.linspace(a,c,12)]))
BT=shapely.STRtree(B);H=[json.loads(l) for l in open('ov_road.jsonl')];G=[shapely.LineString(tm(h['g'])) for h in H];T=shapely.STRtree(G)
WD=dict(motorway=26,trunk=22,primary=22,secondary=16,tertiary=12,residential=7,unclassified=7,living_street=6,service=5,track=4.5);FOOT={'footway','path','steps','cycleway','pedestrian'};tot=collections.Counter()
for r in R:
  q=np.array(r['g']).reshape(-1,2).cumsum(0).astype(float);g=shapely.LineString(q);sc=r['len']/g.length
  def fat(d):return next((c for z,c in reversed(list(zip(r['f'][::2],r['f'][1::2]))) if z<=d),0)
  br=[]
  for i in BT.query(g.buffer(12),'intersects'):
    c=B[i].coords;d=[g.project(shapely.Point(p))*sc for p in(c[0],c[5],c[-1])];o=[shapely.Point(p).distance(g) for p in(c[0],c[5],c[-1])]
    if max(o)<8 and abs(abs(d[2]-d[0])-B[i].length)<.12*B[i].length+3:br.append((min(d),max(d)))
  M=[]
  for a,b in sorted(br):
    if M and a<M[-1][1]+4:M[-1][1]=max(b,M[-1][1])
    else:M.append([a,b])
  M=[(a,b) for a,b in M if b-a<160 and b-a>3 and fat((a+b)/2)==0];X=[];used=set();P=[shapely.LineString(q[i:i+9]) for i in range(0,len(q)-1,8)];E=[]
  for a,b in zip(*T.query(P,'intersects')):
    for p in shapely.get_parts(shapely.intersection(P[a],G[b])):
      if p.geom_type!='Point':continue
      d=g.project(p);z=G[b].project(p);L=G[b].length;m=np.diff([np.array(g.interpolate(x).coords[0]) for x in(d-5,d+5)],axis=0)[0];n=np.diff([np.array(G[b].interpolate(x).coords[0]) for x in(max(0,z-5),min(L,z+5))],axis=0)[0]
      s=abs(m[0]*n[1]-m[1]*n[0])/(np.hypot(*m)*np.hypot(*n)+1e-9);fl={v for vs,b2 in H[b]['f'] for v in vs if (b2 or [0,1])[0]*L-3<=z<=(b2 or [0,1])[1]*L+3};d*=sc
      if fat(d)!=0 or 'is_indoor' in fl or s<.4:continue
      E.append((d,H[b]['c'],fl,s))
  for d,c,fl,s in sorted(E,key=lambda e:e[0]):
    i=next((i for i,(a,b) in enumerate(M) if a-6<d<b+6),None)
    if 'is_bridge' in fl:X.append([d,5 if c in FOOT else 4,3 if c in FOOT else WD.get(c,6)*(.6 if c in('motorway','trunk','primary') else .8)/max(s,.6)])
    elif i is not None:
      if c not in FOOT:used.add(i)
    elif 'is_tunnel' in fl and c not in FOOT:X.append([d,2,WD.get(c,6)/max(s,.6)])
  for i,(a,b) in enumerate(M):X.append([(a+b)/2,1 if i in used else 3,max(6,b-a)])
  X.sort();O=[]
  for d,k,w in X: # 나란한 상하행 도로는 하나로
    for o in reversed(O[-4:]):
      if (o[1]==k or {o[1],k}=={1,3} or {o[1],k}=={1,2} or {o[1],k}=={2,3}) and d-w/2<o[0]+o[2]/2+(6 if k in(4,5) else 9):
        a,b=min(o[0]-o[2]/2,d-w/2),max(o[0]+o[2]/2,d+w/2)
        if b-a>(60 if k!=4 else 45):break
        o[0],o[2],o[1]=(a+b)/2,b-a,min(o[1],k);break
    else:O.append([d,k,w])
  r['x']=[int(round(v)) for o in O for v in o]
  for o in O:tot[o[1]]+=1
  if r['n'] in('경부선 KTX','1호선 경부·장항'):z={a[0]:a[1] for a in [*r['s'],*r['p']]};print(r['n'],[tuple(map(round,o)) for o in O if z['서울']<o[0]<z['용산']+200])
open(F,'w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in R)+'\n]');print(tot)
