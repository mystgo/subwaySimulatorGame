from sections import *
import sys
from multiprocessing import Pool
R=json.load(open('routes.json'))
def und(g):
  g=np.array(g).reshape(-1,2).cumsum(0).astype(float);return g
def one(k):
  r=R[k];q=und(r['g']);L=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];sc=r['len']/L[-1];out=[]
  at=lambda d:np.array([np.interp(d/sc,L,q[:,0]),np.interp(d/sc,L,q[:,1])])
  for n,d in [*r['s'],*r['p']]:
    a,b=at(max(0,d-60)),at(min(r['len'],d+60));u=(b-a)/(np.hypot(*(b-a))+1e-9)
    f=0
    for z,c in zip(r['f'][::2],r['f'][1::2]):
      if z<=d:f=c
    S=[cross(at(d+x),u,1,130) for x in (0,)]
    # 5개 단면은 승강장 길이 안에서
    S=[]
    for x in (-55,-30,0,30,55):
      p=at(np.clip(d+x,0,r['len']));S+=cross(p,u,.001)[:1]
    out.append((r['k'],r['n'],n,d,f,S))
  return out
if __name__=='__main__':
  with Pool(3) as p:A=[x for o in p.map(one,range(len(R)),chunksize=2) for x in o]
  import pickle;pickle.dump(A,open('xa.pkl','wb'))
  D={}
  for k,rn,n,d,f,S in A:
    ok=sum(1 for rs,ps in S if any(b>-14 and a<14 for a,b,*_ in ps));v=(ok,k,f,S);D[(n,k)]=max(D.get((n,k),(-1,)),v,key=lambda z:z[0])
  c=collections.defaultdict(lambda:[0,0])
  for (n,k),v in D.items():c[k][0]+=1;c[k][1]+=v[0]>=2
  print({k:f'{b}/{a}' for k,(a,b) in c.items()})
  for key in [('서울','KTX'),('용산','KTX'),('용산','1'),('서울','1'),('대전','KTX'),('부산','KTX'),('시청','2'),('강남','2'),('왕십리','5'),('영등포','1'),('노원','7'),('김포공항','9')]:
    v=D.get(key)
    if v:print(key,'f',v[2],*[('R',[round(r[0],1) for r in rs],'P',[(round(a,1),round(b,1)) for a,b,*_ in ps]) for rs,ps in v[3][2:3]])
