# 단면 -> 짧은 글자: o 우리 노선의 두 선로, t 다른 선로, P 승강장 (노선 방향 왼쪽부터)
import pickle,collections,json,re
A=pickle.load(open('xa.pkl','rb'));MAIN={'KTX','SRT','ITX-새마을','무궁화'}
def items(rs,ps,f):
  tun=f==1
  R=[r for r in rs if r[3]==tun] or rs
  if tun and R:
    own=min(R,key=lambda r:abs(r[0]));R=[r for r in R if r[2]==own[2]]
  t=[]
  for x in sorted(r[0] for r in R):
    if t and x-t[-1]<2.6:
      if abs(x)<abs(t[-1]):t[-1]=x
    else:t.append(x)
  p=[]
  for a,b,ref,l in sorted(ps,key=lambda z:z[:2]):
    if l is not None and ((l<0)!=tun):continue
    if b-a<1.6 or b-a>28:continue
    if p and a-p[-1][1]<1.2:p[-1][1]=max(b,p[-1][1])
    else:p.append([a,b])
  t=[x for x in t if not any(a+.6<x<b-.6 for a,b in p)]
  p=[q for q in p if any(-1<q[0]-x<5 or -1<x-q[1]<5 for x in t)]
  return sorted([(x,'t',x,x) for x in t]+[((a+b)/2,'P',a,b) for a,b in p])
def enc(I):
  T=[i for i,q in enumerate(I) if q[1]=='t']
  if not T:return None
  i0=min(T,key=lambda i:abs(I[i][0]))
  if abs(I[i0][0])>9:return None
  a=b=i0
  while a>0 and I[a-1][1]=='t' and I[a][0]-I[a-1][0]<7.5:a-=1
  while b<len(I)-1 and I[b+1][1]=='t' and I[b+1][0]-I[b][0]<7.5:b+=1
  isP=lambda i:0<=i<len(I) and I[i][1]=='P'
  trk=lambda i,x:0<=i<len(I) and I[i][1]=='t' and abs(I[i][0]-x)<22
  n=b-a+1;PL,PR=isP(a-1),isP(b+1);BL=PL and trk(a-2,I[a][0]);BR=PR and trk(b+2,I[b][0]);src='P'
  if PL and PR and n>=2:lo,hi=a,b;k='A'
  elif PL and PR and n==1:
    if BL and (not BR or abs(I[a-2][0])<=abs(I[b+2][0])):lo,hi=a-2,a;k='B'
    elif BR:lo,hi=b,b+2;k='B'
    else:return ('S',None)
  elif n==1 and PL and b+2<len(I) and I[b+1][1]=='t' and I[b+1][0]-I[b][0]<14 and isP(b+2):lo,hi=b,b+1;k='A'
  elif n==1 and PR and a>1 and I[a-1][1]=='t' and I[a][0]-I[a-1][0]<14 and isP(a-2):lo,hi=a-1,a;k='A'
  elif BL:lo,hi=a-2,a;k='B'
  elif BR:lo,hi=b,b+2;k='B'
  elif PL or PR:
    if n>=2:lo,hi=(a,a+1) if PL else (b-1,b);k='A'
    else:return ('S',None)
  else:
    src='G';L=[(abs(I[i][0]-I[i0][0]),i) for i in (i0-1,i0+1) if trk(i,I[i0][0])]
    if not L:return None
    g,j=min(L);lo,hi=sorted((i0,j));k='B' if 7.5<=g<=20 else 'A' if g<7.5 else None
    if not k:return None
  def side(seq,x0):
    s='';px=x0;run=0
    for q in seq:
      if abs(q[0]-px)>24:break
      if q[1]=='t':
        run+=1
        if run>4:continue
      else:run=0
      s+=q[1];px=q[0]
    return s
  mid='P' if k=='B' else 't'*min(3,hi-lo-1)
  li,ri=lo-1,hi+1
  if k=='A':
    if isP(li):li-=1
    if isP(ri):ri+=1
  L=side(I[:li+1][::-1],I[lo][0]) if li>=0 else '';R=side(I[ri:],I[hi][0]) if ri<len(I) else ''
  return (src,(L,mid,R))
def one(f,S):
  C=collections.Counter()
  for rs,ps in S:
    e=enc(items(rs,ps,f)) if rs else None
    if e and e[1]:C[e]+=1+.01*len(''.join(e[1]))+(1 if e[0]=='P' else 0)
  return C.most_common(1)[0] if C else None
if __name__=='__main__':
  st=collections.defaultdict(collections.Counter);show={}
  O=[]
  for k,rn,n,d,f,S in A:
    r=one(f,S);O.append((k,rn,n,f,r and r[0]))
    st[k][(r[0][0]+('B' if r[0][1][1]=='P' else 'A')) if r else '-']+=1;show[(k,n)]=r
  pickle.dump(O,open('xc.pkl','wb'))
  for k,c in st.items():print(k,dict(c))
  for k,L in {'KTX':'서울 용산 영등포 광명 천안아산 오송 대전 동대구 부산 익산 광주송정 목포 여수엑스포 전주'.split(),'무궁화':'강경 태백 수원 조치원 제천'.split(),'1':'신도림 용산 영등포 구로 수원 인천 서울 시청 종로3가 청량리'.split(),'2':'강남 시청 신도림 성수 잠실 사당 왕십리 건대입구'.split(),'3':['경복궁','옥수','교대'],'4':['명동','노원','서울','사당'],'5':['광화문','왕십리','여의도'],'6':['이태원'],'7':['노원','건대입구'],'8':['잠실'],'9':['여의도','김포공항','동작','고속터미널'],'경의·중앙':['왕십리','용산','홍대입구']}.items():
    print(k,' '.join(f"{n}:{r[0][0]+'|'.join(r[0][1]) if r else '-'}" for n in L for r in [show.get((k,n))]))
