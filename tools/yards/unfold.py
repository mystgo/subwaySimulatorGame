# 노선 선이 분기기에서 접혀 되돌아갔다 다시 나아가는 곳을 펴고, 그 뒤 역·터널·선로 수의 거리를 옮긴다: unfold.py <routes.json 경로>
import json,sys,numpy as np
F=sys.argv[1];R=json.load(open(F))
def fix(r,hand=None):
  q=np.array(r['g']).reshape(-1,2).cumsum(0).astype(float);L=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];sc=r['len']/L[-1]
  D=np.arange(0,r['len'],5.);X=np.c_[np.interp(D/sc,L,q[:,0]),np.interp(D/sc,L,q[:,1])];t=X[2:]-X[:-2];t/=np.hypot(*t.T)[:,None]+1e-9;D=D[1:-1];X=X[1:-1]
  rev=[i for i in range(6,len(t)) if t[i]@t[i-6]<-.1 and not any(t[j]@t[j-6]<-.1 for j in range(max(6,i-8),i))]
  if hand:rev=[0,0]
  if len(rev)<2:return (len(rev) and [round(float(D[i])) for i in rev]),0
  i,j=rev[0],rev[1]
  if D[j]-D[i]>400:return 'far',0
  if hand:
    a,b=[int(np.argmin(abs(D-d))) for d in hand[:2]];h=np.hypot(*(X[b]-X[a]));u=np.linspace(0,1,13)[:,None];ta,tb=t[max(0,a-3)],t[b+3]
    C=np.array(hand[2],float) if len(hand)>2 else (2*u**3-3*u**2+1)*X[a]+(u**3-2*u**2+u)*ta*h+(-2*u**3+3*u**2)*X[b]+(u**3-u**2)*tb*h
  else:
    a=max(0,i-10);ta=t[max(0,a-3)]
    b=next(k for k in range(j,len(D)) if (X[k]-X[a])@ta>90 and t[k]@ta>.5);tb=t[min(len(t)-1,b+3)];h=np.hypot(*(X[b]-X[a]));u=np.linspace(0,1,13)[:,None]
    C=(2*u**3-3*u**2+1)*X[a]+(u**3-2*u**2+u)*ta*h+(-2*u**3+3*u**2)*X[b]+(u**3-u**2)*tb*h
  A,B=D[a],D[b];Cl=np.r_[0,np.cumsum(np.hypot(*np.diff(C,axis=0).T))];n=Cl[-1];dl=n-(B-A)
  P=lambda d:np.array([np.interp(d/sc,L,q[:,0]),np.interp(d/sc,L,q[:,1])])
  def m(d):
    if d<=A:return d
    if d>=B:return d+dl
    k=np.argmin(np.hypot(*(C-P(d)).T));return A+Cl[k]
  k0=[k for k in range(len(q)) if L[k]*sc<A];k1=[k for k in range(len(q)) if L[k]*sc>B];Q=np.r_[q[k0],C,q[k1]].round().astype(int);g=np.diff(np.r_[[[0,0]],Q],axis=0);r['g']=[int(v) for v in g.ravel()]
  for x in [*r['s'],*r['p']]:x[1]=round(m(x[1]))
  for key in('f','l'):
    z=r.get(key) or [];o=[]
    for d,c in zip(z[::2],z[1::2]):
      d=round(m(d))
      if o and o[-2]>=d:o[-1]=c
      else:o+=[d,c]
    if z:r[key]=o
  r['len']=round(r['len']+dl);return f'{A:.0f}~{B:.0f}m 를 {n:.0f}m 로',1
TRI='영천삼각선'
def tri(): # 동대구에서 안동으로 가는 열차가 지나는 영천삼각선. 지도 자료(ov_segment.jsonl)가 있는 폴더에서 돌린다
  from pyproj import Transformer
  T=Transformer.from_crs(4326,5179,always_xy=True)
  for l in open('ov_segment.jsonl'):
    s=json.loads(l)
    if s['n']==TRI and s['c']=='standard_gauge':c=np.array(s['g']);x,y=T.transform(c[:,0],c[:,1]);c=np.c_[x-1e6,y-1.9e6];return c[::-1] if c[0][1]>c[-1][1] else c
def near(r,p):
  q=np.array(r['g']).reshape(-1,2).cumsum(0).astype(float);L=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];D=np.arange(0,L[-1],5.);X=np.c_[np.interp(D,L,q[:,0]),np.interp(D,L,q[:,1])];return D[np.argmin(np.hypot(*(X-p).T))]*r['len']/L[-1]
for r in R:
  z=dict((x[0],x[1]) for x in r['s'])
  if r['n']=='영동선 무궁화' and z['영천']>31800:c=tri();print(r['n'],TRI,fix(r,(near(r,c[0]),near(r,c[-1]),c))[0])
  if r['n']=='수인분당선' and z['왕십리']==2245:print(r['n'],'왕십리',fix(r,(2170,2420))[0])
  while 1:
    o,go=fix(r)
    if o:print(r['n'],o)
    if not go:break
open(F,'w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in R)+'\n]')
