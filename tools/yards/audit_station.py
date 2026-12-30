import sys,pickle,re,collections,json
sys.path.insert(0,'/home/user/subwaysimulatorgame/tools/yards')
import encode as E
R=json.load(open('routes.json'));A=pickle.load(open('st.pkl','rb'))
C=collections.Counter();out=collections.defaultdict(list)
def norm(y): # 게임이 실제로 그리는 순서로 푼다
  a,b=y.index('o'),y.rindex('o')
  if a==b:return y.replace('o','t').replace('-','')
  if 'P' in y[a+1:b]:return y.replace('o','t')
  l,m,r=y[:a],y[a:b+1],y[b+1:]
  l=l[:-1] if l.endswith('-') else l if l.endswith('P') else l+'P'
  r=r[1:] if r.startswith('-') else r if r.startswith('P') else 'P'+r
  return (l+m+r).replace('o','t')
def sq(s):return re.sub('t{4,}','tttt',s) # 넷 넘는 유치선은 넷으로 본다
def raw(rs,ps,f):
  I=E.items(rs,ps,f);T=[i for i,q in enumerate(I) if q[1]=='t']
  if not T:return None
  i0=min(T,key=lambda i:abs(I[i][0]))
  if abs(I[i0][0])>9:return 'off'
  a=b=i0
  while a>0 and abs(I[a-1][3]-I[a][2])<20:a-=1
  while b<len(I)-1 and abs(I[b+1][2]-I[b][3])<20:b+=1
  # 줄 끝의 승강장은 남긴다
  return sq(''.join(q[1] for q in I[a:b+1])),i0-a,[round(q[0],1) for q in I[a:b+1]]
for k,S in A.items():
  r=R[k]
  for n,d,ps,f,y,X in S:
    y0=y;y=y or 'oo'
    if f==1:C['지하']+=1;continue
    L=[raw(a,b,f) for a,b in X];off=sum(q=='off' or q is None for q in L);L=[q for q in L if q and q!='off']
    if off>=3 or not L:C['선로에서 벗어남/지도없음']+=1;out['벗어남'].append((r['n'],n,f));continue
    c=collections.Counter(q[0] for q in L);g=sq(norm(y))
    gt=g.count('t');gp=g.count('P');mt=[q[0].count('t') for q in L];mp=[q[0].count('P') for q in L]
    if g in c:C['순서까지 같음']+=1
    elif gt in mt and gp in mp:C['수는 같음']+=1
    elif not any(mp):C['지도에 승강장 없음, 선로 '+('같음' if gt in mt else '다름')]+=1;(out['승강장없고 선로다름'].append((r['n'],n,y,c.most_common(1)[0][0])) if gt not in mt else 0)
    else:
      dt=min((abs(gt-x) for x in mt));dp=min(abs(gp-x) for x in mp);C[f'다름 선로{min(dt,3)} 승강장{min(dp,3)}']+=1;out['다름'].append((dt+dp,r['n'],n,y,c.most_common(2)))
for a,b in C.most_common():print(b,a)
u={}
for q in sorted(out['다름'],key=lambda q:-q[0]):u.setdefault((q[2],q[3]),q)
print(len(u));[print(q) for q in list(u.values())[:150]]
u={q[1:]:q for q in out['승강장없고 선로다름']};print('noP',len(u));[print(q) for q in list(u.values())[:25]]
u={q[1]:q for q in out['벗어남']};print('off',len(u),list(u.values())[:40]);print(out['y없음'][:20])
pickle.dump(dict(out),open('out.pkl','wb'))
