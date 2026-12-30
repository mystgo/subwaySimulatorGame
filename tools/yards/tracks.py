# 100m 단면 -> 구간별 선로 수. 코드: 100 단선, 그 밖은 10*왼쪽에 더 있는 선로 + 오른쪽에 더 있는 선로(0 복선, 한쪽에 넷까지)
import pickle,json,collections,numpy as np
A=pickle.load(open('tk.pkl','rb'));f='/home/user/subwaysimulatorgame/routes.json';R=json.load(open(f));MAIN={'KTX','SRT','ITX-새마을','무궁화'};tot=collections.Counter()
for k,r in enumerate(R):
  C=[];S=[];z={a[0]:a[1] for a in [*r['s'],*r['p']]};z=sorted((z['용산'],z['구로'])) if '용산' in z and '구로' in z else (0,0)
  q0={a[0]:a[1] for a in [*r['s'],*r['p']]};HG=(q0['용산'],q0['노량진']) if '용산' in q0 and '노량진' in q0 else None # 한강철교: A·B선은 25~30m씩 떨어진 단선 다리, C·D선은 복선 다리
  for d,fl,rs in A[k]:
    hg=HG and HG[0]+300<d<HG[1]-150;W=36 if hg else 27;LM=100 if hg else 52;rs=[x for x in rs if abs(x[0])<(104 if hg else 62)];S.append(None) # 이만큼까지 떨어진 선로를 나란한 선로로 본다(한강철교는 다리가 둘씩 떨어져 있다)
    t=[]
    for x in sorted(x[0] for x in rs if x[3]==(fl==1)) or sorted(x[0] for x in rs):
      if not t or x-t[-1]>2.4:t.append(x)
    if not t or min(map(abs,t))>7:C.append(None);continue
    i=min(range(len(t)),key=lambda j:abs(t[j]))
    if len(t)==1:C.append(100 if len(rs)==1 and(r['k'] in MAIN or r['k']=='6') else 0);continue
    a=b=i
    while a>0 and t[a]-t[a-1]<W:a-=1
    while b<len(t)-1 and t[b+1]-t[b]<W:b+=1
    n=b-a+1;p=i-a
    if n<4 or fl==1:C.append(0);continue   # 세 줄은 대피선이 대부분이라 복선으로 본다
    # 우리 선로 한 쌍: 줄 수가 짝수면 바깥부터 둘씩 묶고, 홀수면 가운데가 노선에 가까운 쌍. 나머지는 왼쪽, 오른쪽에 몇 줄인지(둘씩, 넷까지)
    h=p//2*2 if n%2==0 else min((q for q in(p-1,p) if 0<=q<n-1),key=lambda q:abs(t[a+q]+t[a+q+1]))
    o=(t[a+h]+t[a+h+1])/2 if t[a+h+1]-t[a+h]<9 else t[i];lf=[o-x for x in t[a:a+h]][::-1];rt=[x-o for x in t[a+h+2:b+1]];lf=[x for x in lf if x<LM];rt=[x for x in rt if x<LM];S[-1]=(lf,rt)
    C.append(min(6,len(lf)//2*2)*10+min(6,len(rt)//2*2))
  # 빈 곳은 앞 값으로, 튀는 값은 둘레의 가장 흔한 값으로
  last=0
  for i,c in enumerate(C):
    if c is None:C[i]=last
    last=C[i]
  C=[collections.Counter(C[max(0,i-2):i+3]).most_common(1)[0][0] for i in range(len(C))]
  while 1:
    U=[];[U[-1].__setitem__(1,U[-1][1]+1) if U and U[-1][0]==c else U.append([c,1]) for c in C]
    s=[j for j,(c,n) in enumerate(U) if n<(12 if c==100 else 5)]
    if not s or len(U)==1:break
    j=min(s,key=lambda j:U[j][1]);o=[U[q] for q in(j-1,j+1) if 0<=q<len(U)];U[j][0]=0 if any(q[0]==0 for q in o) else max(o,key=lambda q:q[1])[0];C=[c for c,n in U for _ in range(n)]
  for j in range(1,len(U)-1): # 복복선 사이에 잠깐 비는 곳은 이어 준다
    if U[j][0]==0 and U[j][1]<8 and 0<U[j-1][0]<100 and 0<U[j+1][0]<100:U[j][0]=U[j-1][0]
  if sum(n for c,n in U if c==100)<.06*len(C):U=[[0 if c==100 else c,n] for c,n in U]
  def J(U):
    V=[]
    for c,n in U:
      if V and V[-1][0]==c:V[-1][1]+=n
      else:V.append([c,n])
    return V
  U=J(U)
  while 1: # 복복선 안에서 좌우가 잠깐 뒤집히는 곳은 긴 쪽을 따른다
    s=[j for j,(c,n) in enumerate(U) if 0<c<100 and n<7 and any(0<=q<len(U) and 0<U[q][0]<100 for q in(j-1,j+1))]
    if not s:break
    j=min(s,key=lambda j:U[j][1]);U[j][0]=max([U[q] for q in(j-1,j+1) if 0<=q<len(U) and 0<U[q][0]<100],key=lambda q:q[1])[0];U=J(U)
  for u in U: # 600m도 안 되는 복복선은 역 구내로 본다
    if 0<u[0]<100 and u[1]<6:u[0]=0
  V=[]
  for c,n in U:
    if V and V[-1][0]==c:V[-1][1]+=n
    else:V.append([c,n])
  U=V;pos=0
  for j,(c,n) in enumerate(U): # 용산~구로는 끝까지 세 복선이라 비어 나온 곳은 뒤 값을 쓴다
    if c==0 and z[0]+1000<pos*100<z[1] and j+1<len(U) and n<40:U[j][0]=U[j+1][0]
    pos+=n
  U=J(U);L=[];pos=0
  for c,n in U:L+=[pos*100,c];pos+=n
  SINGLE={'경의중앙선':(0,'문산'),'2호선 신정지선':('까치산',0)} # 지도로는 가려지지 않는 단선: 임진강~문산, 까치산역 구내
  if r['n'] in SINGLE:
    p={a[0]:a[1] for a in r['s']};a,b=SINGLE[r['n']]
    if b:x=p[b]-300;L=[0,100]+[v for i in range(0,len(L),2) for v in ((max(L[i],x),L[i+1]) if (L[i+2] if i+2<len(L) else 1e9)>x else ())]
    else:L=[v for i in range(0,len(L),2) if L[i]<p[a]-400 for v in L[i:i+2]]+[p[a]-400,100]
  # 서울~구로는 세 복선이 입체로 엇갈려 자동으로는 가려지지 않는다. 지도 단면을 읽어 정한 값: 기차는 1호선이 왼쪽에 있다가 노량진을 지나 오른쪽으로 바뀐다
  if '용산' in q0 and '구로' in q0 and q0['용산']<q0['구로']:
    e=q0['구로']+(1000 if r['k'] in MAIN else 400);X=[(0,40),(q0['노량진']+900,4)] if r['k'] in MAIN else [(q0['서울']+400,4),(q0['용산']-200,22),(q0['대방']-115,40),(q0['신도림']-100,20)] if '남영' in q0 else []
    if X:
      at=[v for z,v in zip(L[::2],L[1::2]) if z<=e][-1];pre=[v for i in range(0,len(L),2) if L[i]<X[0][0] for v in L[i:i+2]];rest=[v for i in range(0,len(L),2) if L[i]>e for v in L[i:i+2]];L=[*pre,*(v for x in X for v in (int(round(x[0],-2)),x[1])),int(round(e,-2)),at,*rest]
      L=[v for i in range(0,len(L),2) if i==0 or L[i+1]!=L[i-1] for v in L[i:i+2]]
  # 옆 선로까지의 실제 거리: 구간마다 [시작(100m), 왼쪽 수, 오른쪽 수, 거리(0.5m)…], 100m마다 왼쪽 가까운 것부터 그다음 오른쪽
  r['w']=[]
  for q in range(0,len(L),2):
    c=L[q+1]
    if not 0<c<100:continue
    a0=round(L[q]/100);b0=min(len(S),round((L[q+2] if q+2<len(L) else r['len'])/100));nl,nr=c//10,c%10;P=[]
    for e,cnt in((0,nl),(1,nr)):
      pv=np.full(b0-a0,2.2)
      for m in range(cnt):
        v=np.array([S[x][e][m] if S[x] and len(S[x][e])>m else np.nan for x in range(a0,b0)]);ok=~np.isnan(v)
        v=np.interp(np.arange(len(v)),np.where(ok)[0],v[ok]) if ok.any() else pv+4.3
        E=np.pad(v,3,mode='edge');v=np.array([np.median(E[x:x+7]) for x in range(len(v))]);E=np.pad(v,1,mode='edge');v=(E[:-2]+E[1:-1]+E[2:])/3
        pv=np.maximum(v,pv+(4.6 if m==0 else 4.0));P.append(pv)
    r['w'].append([a0,nl,nr,*(int(round(p[x]*2)) for x in range(b0-a0) for p in P)])
  r['l']=L if L!=[0,0] else [];c=collections.Counter()
  for a,n in U:c['단선' if a==100 else '복선' if a==0 else '세 줄 이상']+=n
  tot[r['k']]+=1;print(r['n'],{a:f"{b/10:.0f}km" for a,b in c.items()},len(U))
open(f,'w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in R)+'\n]')
