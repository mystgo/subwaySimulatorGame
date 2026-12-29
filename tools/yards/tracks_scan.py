# 역 사이 철길: 100m마다 가로로 잘라 우리 노선과 나란한 선로 수와 자리를 센다
from sections import *
import sys,pickle
from multiprocessing import Pool
R=json.load(open('/home/user/subwaysimulatorgame/routes.json'))
def one(k):
  r=R[k];q=np.array(r['g']).reshape(-1,2).cumsum(0).astype(float);L=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];sc=r['len']/L[-1]
  at=lambda d:np.array([np.interp(d/sc,L,q[:,0]),np.interp(d/sc,L,q[:,1])]);o=[]
  for d in np.arange(50,r['len'],100):
    a,b=at(max(0,d-25)),at(min(r['len'],d+25));u=(b-a)/(np.hypot(*(b-a))+1e-9);rs,ps=cross(at(d),u,.001,108)[0]
    f=0
    for z,c in zip(r['f'][::2],r['f'][1::2]):
      if z<=d:f=c
    o.append((d,f,[(round(x[0],1),x[0+1],x[2],x[3]) for x in rs]))
  return k,o
if __name__=='__main__':
  with Pool(4) as p:A=dict(p.imap_unordered(one,range(len(R))))
  pickle.dump(A,open('tk.pkl','wb'))
  for k in range(len(R)):
    r=R[k];c=collections.Counter();off=0;tn=0
    for d,f,rs in A[k]:
      t=sorted(x[0] for x in rs if x[3]==(f==1)) or sorted(x[0] for x in rs);t=[x for i,x in enumerate(t) if i==0 or x-t[i-1]>2];n=[x for x in t if abs(x)<9];c[min(4,len([x for x in t if abs(x)<14]))]+=1
      if not n or min(map(abs,n))>6:off+=1
      tn+=(f==1)!=any(x[3] for x in rs if abs(x[0])<6)
    m=sum(c.values());print(k,r['k'],r['n'],f"{r['len']/1000:.0f}km",'선로수',{i:f'{100*v//m}%' for i,v in sorted(c.items())},'벗어남',f'{100*off/m:.0f}%','터널표시다름',f'{100*tn/m:.0f}%')
