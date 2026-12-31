# 100m 단면 -> 구간별 선로 수. 코드: 100 단선, 그 밖은 10*왼쪽에 더 있는 선로 + 오른쪽에 더 있는 선로(0 복선, 한쪽에 여덟까지)
import pickle,json,collections,numpy as np
A=pickle.load(open('tk.pkl','rb'));f='/home/user/subwaysimulatorgame/routes.json';R=json.load(open(f));MAIN={'KTX','SRT','ITX-새마을','무궁화'};tot=collections.Counter()
for k,r in enumerate(R):
  C=[];S=[];z={a[0]:a[1] for a in [*r['s'],*r['p']]};z=sorted((z['용산'],z['구로'])) if '용산' in z and '구로' in z else (0,0)
  q0={a[0]:a[1] for a in [*r['s'],*r['p']]};HG=(q0['용산'],q0['노량진']) if '용산' in q0 and '노량진' in q0 else None # 한강철교: A·B선은 25~30m씩 떨어진 단선 다리, C·D선은 복선 다리
  for d,fl,rs in A[k]:
    hg=HG and HG[0]+300<d<HG[1]-150;W=36 if hg else 27;LM=100 if hg else 60;rs=[x for x in rs if abs(x[0])<(104 if hg else 62)];S.append(None) # 이만큼까지 떨어진 선로를 나란한 선로로 본다(한강철교는 다리가 둘씩 떨어져 있다)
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
    if n<3 or fl==1:C.append(0);continue
    # 우리 선로 한 쌍: 줄 수가 짝수면 바깥부터 둘씩 묶고, 홀수면 가운데가 노선에 가까운 쌍. 나머지는 왼쪽, 오른쪽에 몇 줄인지(둘씩, 넷까지)
    h=p//2*2 if hg and n%2==0 else min((q for q in(p-1,p) if 0<=q<n-1),key=lambda q:abs(t[a+q]+t[a+q+1])+3*max(0,t[a+q+1]-t[a+q]-6))
    o=(t[a+h]+t[a+h+1])/2 if t[a+h+1]-t[a+h]<9 else t[i];lf=[o-x for x in t[a:a+h]][::-1];rt=[x-o for x in t[a+h+2:b+1]];lf=[x for x in lf if x<LM];rt=[x for x in rt if x<LM];S[-1]=(lf,rt)
    C.append(min(8,len(lf)//2*2 if hg else len(lf))*10+min(8,len(rt)//2*2 if hg else len(rt)))
  # 빈 곳은 앞 값으로, 튀는 값은 둘레의 가장 흔한 값으로
  last=0
  for i,c in enumerate(C):
    if c is None:C[i]=last
    last=C[i]
  # 단선은 1.2km보다 길게 이어질 때만 단선으로 보고, 나머지는 왼쪽, 오른쪽을 따로 둘레 500m의 가운뎃값으로 고른다
  one=np.array([c==100 for c in C]);one=np.array([collections.Counter(one[max(0,i-3):i+4].tolist()).most_common(1)[0][0] for i in range(len(C))])
  def runs(V):
    U=[]
    for c in V:
      if U and U[-1][0]==c:U[-1][1]+=1
      else:U.append([c,1])
    return U
  O=runs(one.tolist())
  for j in range(1,len(O)-1):
    if O[j][0]==0 and O[j][1]<7:O[j][0]=1
  O=runs([c for c,n in O for _ in range(n)]);O=[[c and n>=12,n] for c,n in O];one=[c for c,n in O for _ in range(n)]
  if sum(one)<.06*len(C):one=[False]*len(C)
  med=lambda v:[int(sorted(q)[len(q)//2]) for q in(v[max(0,i-2):i+3] for i in range(len(v)))]
  lf=med([0 if c==100 else c//10 for c in C]);rt=med([0 if c==100 else c%10 for c in C]);tn=[fl==1 for d,fl,rs in A[k]]
  U=runs([100 if o else 0 if t else a*10+b for o,a,b,t in zip(one,lf,rt,tn)])
  L=[];pos=0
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
    if b0<=a0:continue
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
