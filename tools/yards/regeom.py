# KTX가 서울(용산)~금천구청에서 옆 전철 선로 위에 그려진 것을 바로잡는다: 이 구간은 무궁화호 노선의 선형을 그대로 쓴다
import json,sys,numpy as np
F=sys.argv[1];R=json.load(open(F));D={r['n']:r for r in R}
def pts(r):
  q=np.array(r['g']).reshape(-1,2).cumsum(0).astype(float);L=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];return q,L*r['len']/L[-1]
for n,src in {'경부선 KTX':'경부선 무궁화','경전선 KTX':'경부선 무궁화','동해선 KTX':'경부선 무궁화','호남선 KTX':'호남선 무궁화','전라선 KTX':'전라선 무궁화'}.items():
  r,m=D[n],D[src];a={s[0]:s[1] for s in [*r['s'],*r['p']]};b={s[0]:s[1] for s in [*m['s'],*m['p']]};s0=r['s'][0][0];end='금천구청'
  K=sorted((a[x],b[x]) for x in a if x in b and a[x]<=a[end] and x!=s0);K=[(0,b[s0])]+K;o=b[s0];xs=[k[0] for k in K];ys=[k[1]-o for k in K];sh=ys[-1]-xs[-1]
  if abs(sh)<1 and max(abs(x-y) for x,y in zip(xs,ys))<1:continue
  mp=lambda d:int(round(np.interp(d,xs,ys) if d<=xs[-1] else d+sh))
  q,L=pts(r);q2,L2=pts(m);A=q2[(L2>=o)&(L2<=b[end])];first=[np.interp(o,L2,q2[:,j]) for j in(0,1)];B=q[L>a[end]+60];G=np.round(np.vstack([[first],A[1:] if len(A) and np.hypot(*(A[0]-first))<8 else A,B])).astype(int);G=G[np.r_[True,np.any(np.diff(G,axis=0)!=0,axis=1)]]
  tot=np.hypot(*np.diff(G,axis=0).T.astype(float)).sum();print(n,'이음매',round(float(np.hypot(*(B[0]-A[-1])))),'m, 길이',r['len'],'->',r['len']+round(sh),'도형',round(tot))
  r['g']=[int(v) for v in np.vstack([G[:1],np.diff(G,axis=0)]).ravel()];r['len']+=round(sh)
  for k in('s','p'):
    for t in r[k]:t[1]=mp(t[1])
  r['f']=[mp(v) if i%2==0 else v for i,v in enumerate(r['f'])]
open(F,'w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in R)+'\n]')
