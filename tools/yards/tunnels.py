# 터널 표시(routes.json의 f: 시작 m, 0 땅 위 1 터널 2 다리)를 지도의 선로와 맞춘다. sections.py가 읽는 지도 자료가 있는 폴더에서: tunnels.py <routes.json 경로>
# 25m마다 가로로 잘라, 둘레 12m 안의 선로가 모두 터널이면 터널, 모두 땅 위면 터널이 아니다. 섞여 있거나 선로가 없으면 지금 값을 둔다
from sections import *
import sys
from multiprocessing import Pool
F=sys.argv[1];R=json.load(open(F));ST=25
def one(k):
  r=R[k];q=np.array(r['g']).reshape(-1,2).cumsum(0).astype(float);L=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];sc=r['len']/L[-1];o=[];f=0;j=0;z=r['f']
  at=lambda d:np.array([np.interp(d/sc,L,q[:,0]),np.interp(d/sc,L,q[:,1])])
  for d in np.arange(0,r['len'],ST):
    while j<len(z) and z[j]<=d:f=z[j+1];j+=2
    a,b=at(max(0,d-25)),at(min(r['len'],d+25));u=(b-a)/(np.hypot(*(b-a))+1e-9);n=np.array([u[1],-u[0]]);c=at(d);ln=shapely.LineString([c-n*12,c+n*12]);T=[]
    for i in RT.query(ln,'intersects'):
      for p in shapely.get_parts(shapely.intersection(rail[i],ln)):
        if p.geom_type!='Point':continue
        s=shapely.line_locate_point(rail[i],p);e=np.array(rail[i].interpolate(min(s+4,rail[i].length)).coords[0])-np.array(rail[i].interpolate(max(s-4,0)).coords[0]);e/=np.hypot(*e)+1e-9
        if abs(e@u)>.97:l=rail[i].length;T.append(any(a*l-5<=s<=b*l+5 for a,b in rinfo[i][2]))
    o.append((f,None if not T else 1 if all(T) else 0 if not any(T) else None))
  N=[1 if m==1 else 0 if m==0 and f==1 else f for f,m in o]
  def runs(V):
    U=[]
    for c in V:
      if U and U[-1][0]==c:U[-1][1]+=1
      else:U.append([c,1])
    return U
  while 1: # 짧게 튀는 것은 둘레를 따른다(터널 50m, 터널 사이 틈 75m)
    U=runs(N);s=[j for j,(c,n) in enumerate(U) if 0<j<len(U)-1 and (c==1 and n<3 or c!=1 and n<4 and U[j-1][0]==U[j+1][0]==1)]
    if not s:break
    j=s[0];U[j][0]=U[j-1][0] if U[j-1][0]!=1 or U[j][0]!=1 else 0;N=[c for c,n in U for _ in range(n)]
  L=[];p=0
  for c,n in runs(N):L+=[p*ST,c];p+=n
  return k,L
if __name__=='__main__':
  with Pool(4) as p:A=dict(p.imap_unordered(one,range(len(R))))
  at=lambda f,d:next((c for z,c in reversed(list(zip(f[::2],f[1::2]))) if z<=d),0)
  tl=lambda f,e:sum(b-a for a,c,b in zip(f[::2],f[1::2],[*f[2::2],e]) if c==1);seen=set()
  for k,r in enumerate(R):
    o=r['f'];r['f']=A[k];ch=[]
    for i,(n,d) in enumerate([*r['s'],*r['p']]):
      a,b=at(o,d)==1,at(r['f'],d)==1
      if a!=b and (n,b) not in seen:seen.add((n,b));ch.append(f"{n}{'→지하' if b else '→지상'}({r['y'][i]})")
    if o!=r['f']:print(r['n'],f"터널 {tl(o,r['len'])/1000:.1f} → {tl(r['f'],r['len'])/1000:.1f}km",' '.join(ch))
  open(F,'w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in R)+'\n]')
