# 전수검사: 게임이 그리는 선로·승강장을 지도 원본 단면과 역마다, 100m마다 견준다
import sys;sys.path.insert(0,'/home/user/subwaysimulatorgame/tools/yards')
from sections import *
import pickle
from multiprocessing import Pool
R=json.load(open('routes.json'))
def geo(r):
  q=np.array(r['g']).reshape(-1,2).cumsum(0).astype(float);L=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];sc=r['len']/L[-1];return lambda d:np.array([np.interp(d/sc,L,q[:,0]),np.interp(d/sc,L,q[:,1])])
def fl(r,d):
  f=0
  for z,c in zip(r['f'][::2],r['f'][1::2]):
    if z<=d:f=c
  return f
def one(k):
  r=R[k];at=geo(r);S=[];nm=[(s[0],s[1],0) for s in r['s']]+[(p[0],p[1],1) for p in r['p']]
  for i,(n,d,ps) in enumerate(nm):
    a,b=at(max(0,d-25)),at(min(r['len'],d+25));u=(b-a)/(np.hypot(*(b-a))+1e-9)
    S.append((n,d,ps,fl(r,d),(r.get('y') or [None]*999)[i],cross(at(d),u,40,60)))
  return k,S
if __name__=='__main__':
  with Pool(4) as p:A=dict(p.imap_unordered(one,range(len(R))))
  pickle.dump(A,open('st.pkl','wb'));print(sum(len(v) for v in A.values()))
