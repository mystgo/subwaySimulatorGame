# 100m 단면 -> 구간별 선로 수. 코드: 100 단선, 그 밖은 10*왼쪽에 더 있는 선로 + 오른쪽에 더 있는 선로(0 복선, 한쪽에 넷까지)
import pickle,json,collections
A=pickle.load(open('tk.pkl','rb'));f='/home/user/subwaysimulatorgame/routes.json';R=json.load(open(f));MAIN={'KTX','SRT','ITX-새마을','무궁화'};tot=collections.Counter()
for k,r in enumerate(R):
  C=[];z={a[0]:a[1] for a in [*r['s'],*r['p']]};z=sorted((z['용산'],z['구로'])) if '용산' in z and '구로' in z else (0,0)
  for d,fl,rs in A[k]:
    W=27 if z[0]<d<z[1] else 16 # 한강철교는 다리가 둘씩 떨어져 있다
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
    C.append(min(4,h//2*2)*10+min(4,(n-2-h)//2*2))
  # 빈 곳은 앞 값으로, 튀는 값은 둘레의 가장 흔한 값으로
  last=0
  for i,c in enumerate(C):
    if c is None:C[i]=last
    last=C[i]
  for _ in range(2):C=[collections.Counter(C[max(0,i-3):i+4]).most_common(1)[0][0] for i in range(len(C))]
  while 1:
    U=[];[U[-1].__setitem__(1,U[-1][1]+1) if U and U[-1][0]==c else U.append([c,1]) for c in C]
    s=[j for j,(c,n) in enumerate(U) if n<(12 if c==100 else 7)]
    if not s or len(U)==1:break
    j=min(s,key=lambda j:U[j][1]);o=[U[q] for q in(j-1,j+1) if 0<=q<len(U)];U[j][0]=0 if any(q[0]==0 for q in o) else max(o,key=lambda q:q[1])[0];C=[c for c,n in U for _ in range(n)]
  for j in range(1,len(U)-1): # 복복선 사이에 잠깐 비는 곳은 이어 준다
    if U[j][0]==0 and U[j][1]<30 and 0<U[j-1][0]<100 and 0<U[j+1][0]<100:U[j][0]=U[j-1][0]
  if sum(n for c,n in U if c==100)<.06*len(C):U=[[0 if c==100 else c,n] for c,n in U]
  def J(U):
    V=[]
    for c,n in U:
      if V and V[-1][0]==c:V[-1][1]+=n
      else:V.append([c,n])
    return V
  U=J(U)
  while 1: # 복복선 안에서 좌우가 잠깐 뒤집히는 곳은 긴 쪽을 따른다
    s=[j for j,(c,n) in enumerate(U) if 0<c<100 and n<12 and any(0<=q<len(U) and 0<U[q][0]<100 for q in(j-1,j+1))]
    if not s:break
    j=min(s,key=lambda j:U[j][1]);U[j][0]=max([U[q] for q in(j-1,j+1) if 0<=q<len(U) and 0<U[q][0]<100],key=lambda q:q[1])[0];U=J(U)
  for u in U: # 1.5km도 안 되는 복복선은 역 구내로 본다
    if 0<u[0]<100 and u[1]<15:u[0]=0
  V=[]
  for c,n in U:
    if V and V[-1][0]==c:V[-1][1]+=n
    else:V.append([c,n])
  U=V;pos=0
  for j,(c,n) in enumerate(U): # 용산~구로는 끝까지 세 복선이라 비어 나온 곳은 뒤 값을 쓴다
    if c==0 and z[0]+1500<pos*100<z[1] and j+1<len(U) and n<40:U[j][0]=U[j+1][0]
    pos+=n
  U=J(U);L=[];pos=0
  for c,n in U:L+=[pos*100,c];pos+=n
  SINGLE={'경의중앙선':(0,'문산'),'2호선 신정지선':('까치산',0)} # 지도로는 가려지지 않는 단선: 임진강~문산, 까치산역 구내
  if r['n'] in SINGLE:
    p={a[0]:a[1] for a in r['s']};a,b=SINGLE[r['n']]
    if b:x=p[b]-300;L=[0,100]+[v for i in range(0,len(L),2) for v in ((max(L[i],x),L[i+1]) if (L[i+2] if i+2<len(L) else 1e9)>x else ())]
    else:L=[v for i in range(0,len(L),2) if L[i]<p[a]-400 for v in L[i:i+2]]+[p[a]-400,100]
  r['l']=L if L!=[0,0] else [];c=collections.Counter()
  for a,n in U:c['단선' if a==100 else '복선' if a==0 else '세 줄 이상']+=n
  tot[r['k']]+=1;print(r['n'],{a:f"{b/10:.0f}km" for a,b in c.items()},len(U))
open(f,'w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in R)+'\n]')
