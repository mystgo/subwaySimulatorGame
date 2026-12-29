# 승강장의 실제 길이(m)를 지도의 승강장 모양에서 재어 routes.json의 q에 적는다. 0은 지도에 없는 역(노선의 기본 길이를 쓴다)
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from sections import *
from shapely.ops import substring
F=sys.argv[1];R=json.load(open(F));MAIN={'KTX','SRT','ITX-새마을','무궁화'};BIG={'서울'}
def one(k):
  r=R[k];ln=shapely.LineString(np.array(r['g']).reshape(-1,2).cumsum(0).astype(float));out=[]
  for (n,d),y in zip([x[:2] for x in [*r['s'],*r['p']]],r['y']):
    f=0
    for z,c in zip(r['f'][::2],r['f'][1::2]):
      if z<=d:f=c
    bare='-' in y;a0,b0=max(0,d-330),min(ln.length,d+330);seg=substring(ln,a0,b0);band=seg.buffer(48 if bare else 8.5,cap_style='flat');I=[]
    if d<330:band=band.union(shapely.LineString([seg.coords[0],ln.interpolate(0).coords[0]]).buffer(1) if 0 else band)
    for i in PT.query(band,'intersects'):
      if pinfo[i][0]!='Polygon':continue
      l=pinfo[i][1]
      if l is not None and (l<0)!=(f==1):continue
      for g in shapely.get_parts(shapely.intersection(plat[i],band)):
        if g.geom_type!='Polygon':continue
        q=[ln.project(shapely.Point(c)) for c in g.exterior.coords];a,b=min(q),max(q)
        if b-a>12:I.append([a,b])
    I.sort();M=[]
    for a,b in I:
      if M and a-M[-1][1]<18:M[-1][1]=max(b,M[-1][1])
      else:M.append([a,b])
    M=[m for m in M if m[0]<d+90 and m[1]>d-90];L=0
    if M:
      a,b=max(M,key=lambda m:m[1]-m[0]);L=b-a
      # 노선의 맨 끝 역은 선로가 역 가운데에서 끝나므로 반쪽만 재진다
      if d<40 or d>ln.length-40:L=2*max(abs(a-d),abs(b-d))
    if r['k'] in MAIN and n in BIG: # 선로 끝에서 시작하는 큰 역은 역 둘레의 가장 긴 승강장으로 잰다
      p=ln.interpolate(d).buffer(150);v=[]
      for i in PT.query(p,'intersects'):
        if pinfo[i][0]=='Polygon' and not(pinfo[i][1] or 0)<0:
          c=np.array(plat[i].minimum_rotated_rectangle.exterior.coords);v.append(max(np.hypot(*(c[1]-c[0])),np.hypot(*(c[2]-c[1]))))
      if v:L=min(500,max(v))
    out.append(round(L) if 45<=L<=520 else 0)
  return out
if __name__=='__main__':
  from multiprocessing import Pool
  with Pool(3) as p:A=p.map(one,range(len(R)),chunksize=1)
  # 같은 역은 같은 종류의 노선끼리 가장 많이 나온 값(가운데 값)으로 맞춘다
  MAIN={'KTX','SRT','ITX-새마을','무궁화'};D=collections.defaultdict(list)
  key=lambda r,n,y:(n,r['k'] if r['k'] not in MAIN else 'M','-' in y)
  for r,q in zip(R,A):
    for x,y,l in zip([*r['s'],*r['p']],r['y'],q):
      if l:D[key(r,x[0],y)].append(l)
  for r,q in zip(R,A):r['q']=[int(np.median(D[key(r,x[0],y)])) if D.get(key(r,x[0],y)) else 0 for x,y in zip([*r['s'],*r['p']],r['y'])]
  # 어긋난 승강장이 이어져 재지거나 조각만 재진 값은 버린다. STD는 그 노선 승강장의 기본 길이
  STD={'1':200,'2':200,'3':200,'4':200,'5':160,'6':160,'7':160,'8':120,'9':160,'경의·중앙':160,'경춘':160,'경강':80,'서해':80,'수인·분당':120,'신분당':120,'공항철도':120,'GTX-A':160,'인천1':160};W={}
  for r in R:
    if r['k'] in MAIN:continue
    s=STD.get(r['k'],40)
    for i,x in enumerate([*r['s'],*r['p']]):
      l=r['q'][i]
      if l and not s*.98<=l<=max(s*1.45,s+75):l=r['q'][i]=0
      W[x[0]]=max(W.get(x[0],0),l or s+10)
  for r in R:
    if r['k'] not in MAIN:continue
    for i,(x,y) in enumerate(zip([*r['s'],*r['p']],r['y'])):
      l=r['q'][i];w=W.get(x[0],0)
      if '-' in y or l<w:l=w if w and (l<w or l>w*1.5) else l
      r['q'][i]=min(l,500)
  open(F,'w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in R)+'\n]')
  for k in dict.fromkeys(r['k'] for r in R):
    v=[(l,x[0]) for r in R if r['k']==k for x,l in zip([*r['s'],*r['p']],r['q'])];w=sorted({(l,n) for l,n in v if l});print(k,f'{sum(1 for l,n in v if l)}/{len(v)}','가운데',w[len(w)//2][0] if w else '-',w[:4],w[-4:])
  for n in('서울','남영','용산','노량진','수원','대전','부산','심천','지탄','원동','강릉'):print(n,{r['k']+('-' if '-' in y else ''):l for r in R for x,y,l in zip([*r['s'],*r['p']],r['y'],r['q']) if x[0]==n})
