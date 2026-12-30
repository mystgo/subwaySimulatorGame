# 역 사이: 노선이 실제 선로 위에 있는지, 옆 선로 수·좌우·간격이 지도와 같은지 100m마다 센다
import pickle,json,collections,numpy as np
A=pickle.load(open('tk.pkl','rb'));R=json.load(open('routes.json'));T=collections.Counter();W=[]
for k,r in enumerate(R):
  st=[(s[1],s[0]) for s in [*r['s'],*r['p']]];l=r.get('l') or [0,0];c=collections.Counter();bad=[]
  for d,f,rs in A[k]:
    near=min(abs(d-z) for z,_ in st);c['n']+=1;t=[]
    for x in sorted(x[0] for x in rs if x[3]==(f==1)) or sorted(x[0] for x in rs):
      if not t or x-t[-1]>2.4:t.append(x)
    m=min(map(abs,t),default=99)
    if m>6:c['off']+=1;bad.append(d)
    if any(x[3] for x in rs if abs(x[0])<6)!=(f==1) and any(abs(x[0])<6 for x in rs):c['tun']+=1
    if near<450 or f==1 or m>6:continue
    q=0
    for a,b in zip(l[::2],l[1::2]):
      if a<=d:q=b
    g=1 if q==100 else 2+q//10+q%10;own=min(range(len(t)),key=lambda j:abs(t[j]));a=b=own
    while a>0 and t[a]-t[a-1]<24:a-=1
    while b<len(t)-1 and t[b+1]-t[b]<24:b+=1
    n=b-a+1;c['open']+=1;c['same']+=n==g;c['dn%+d'%max(-3,min(3,g-n))]+=1
    if abs(g-n)>=2:c['big']+=1;W.append((r['n'],d,g,n))
  T.update(c);p=lambda a,b='n':100*c[a]/max(1,c[b])
  if p('off')>2 or p('tun')>3 or p('big','open')>3:
    Q=[];[Q[-1].__setitem__(1,x) if Q and x-Q[-1][1]<=300 else Q.append([x,x]) for x in bad]
    print(r['n'],f"벗어남{p('off'):.1f}% 터널표시{p('tun'):.1f}% 선로수같음{p('same','open'):.0f}% 둘이상다름{p('big','open'):.1f}%",[(round(a/1000,1),round(b/1000,1)) for a,b in Q][:8])
print(dict(T));pickle.dump(W,open('W.pkl','wb'))
Q=[]
for n,d,g,m in W:
  if Q and Q[-1][0]==n and d-Q[-1][2]<=300:Q[-1][2]=d;Q[-1][5]+=1
  else:Q.append([n,d,d,g,m,1])
Q=[q for q in Q if q[5]>=5];print(len(Q))
for q in sorted(Q,key=lambda q:-q[5])[:40]:
  r=next(r for r in R if r['n']==q[0]);S=sorted((s[1],s[0]) for s in [*r['s'],*r['p']]);a=[n for z,n in S if z<=q[1]][-1:];b=[n for z,n in S if z>=q[2]][:1];print(q[0],a,b,f'{q[1]/1000:.1f}~{q[2]/1000:.1f}km 게임{q[3]} 지도{q[4]} ({q[5]})')
