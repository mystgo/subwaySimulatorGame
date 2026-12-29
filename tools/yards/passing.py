# 기차가 서지 않고 지나는 전철역(남영, 노량진 …)을 routes.json의 p와 y에 넣는다. sections.py가 읽는 지도 자료가 있는 폴더에서 돌린다
# y에서 '-'는 우리 선로 바로 옆에 승강장이 없다는 뜻이다. 그 바깥에 다른 선로와 승강장이 이어진다
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from sections import *
F=sys.argv[1];R=json.load(open(F));NEAR=60
# 단면만으로는 우리 선로를 잘못 고르는 곳. 구로~천안은 네 줄 가운데 안쪽 두 줄이 기차 길이고, 천안 아래 장항선은 전철과 같은 선로를 쓴다
HAND={'대방':'oo-PttPttP','석수':'toot','관악':'toot','명학':'toot','금정':'tPtPt-oo-tPtt','군포':'ttoott','당정':'Pt-oo-tP','의왕':'ttttootttt','성균관대':'toot','화서':'Pt-oo-tP','세류':'Pt-oo-tPttt','병점':'tttPt-oo-tPtt','세마':'Pt-oo-tP','오산대':'Pt-oo-tP','송탄':'Pt-oo-tPt','직산':'ttoottt','두정':'tPtt-oo-tPt'}
M1=next(r for r in R if r['n']=='1호선 경부·장항');HAND.update({n[0]:y for n,y in zip(M1['s'],M1['y']) if n[0] in('봉명','쌍용','탕정','배방')})
def und(g):return np.array(g).reshape(-1,2).cumsum(0).astype(float)
G=[und(r['g']) for r in R];LN=[shapely.LineString(q) for q in G]
def flag(r,d):
  f=0
  for z,c in zip(r['f'][::2],r['f'][1::2]):
    if z<=d:f=c
  return f
def layout(i,d):
  C=collections.Counter()
  for x in(-40,-20,0,20,40):
    ln=LN[i];c=np.clip(d+x,1,ln.length-1);a,b=[np.array(ln.interpolate(np.clip(c+z,0,ln.length)).coords[0]) for z in(-50,50)];u=(b-a)/np.hypot(*(b-a))
    rs,ps=cross(np.array(ln.interpolate(c).coords[0]),u,.001,60)[0];t=[]
    for z in rs:
      if not t or z[0]-t[-1]>2.2:t.append(z[0])
    P=[]
    for a,b,k,l in sorted(ps,key=lambda z:z[:2]):
      if P and a-P[-1][1]<1.2:P[-1][1]=max(b,P[-1][1])
      elif b-a>1:P.append([a,b])
    t=[x for x in t if not any(a+.4<x<b-.4 for a,b in P)]
    if len(t)<2:continue
    # 우리 선로 한 쌍: 가장 가까운 선로와, 승강장이 끼지 않은 이웃
    k=min(range(len(t)),key=lambda j:abs(t[j]));N=[j for j in(k-1,k+1) if 0<=j<len(t) and abs(t[j]-t[k])<7.5 and not any(min(t[j],t[k])<(a+b)/2<max(t[j],t[k]) for a,b in P)]
    if not N:continue
    j=min(N,key=lambda j:abs(t[j]));lo,hi=sorted((k,j));s=['','']
    for e,(x0,w) in enumerate(((t[lo],-1),(t[hi],1))):
      I=sorted([((x-x0)*w,'t',0) for x in t if (x-x0)*w>.5]+[(min((a-x0)*w,(b-x0)*w),'P',max((a-x0)*w,(b-x0)*w)) for a,b in P if ((a+b)/2-x0)*w>0]);px=0;n=0
      if I and I[0][1]=='P' and I[0][0]<4.5:px=I[0][2];I=I[1:]
      else:s[e]='-'
      for g,c,h in I:
        if g-px>16:break
        n=n+1 if c=='t' else 0
        if n<=4:s[e]+=c
        px=h or g
    C[s[0][::-1]+'oo'+s[1]]+=1
  return C.most_common(1)[0][0] if C else ''
if __name__=='__main__':
  E=collections.defaultdict(list)
  for i,r in enumerate(R):
    if r['k'] in('1','경의·중앙','경춘','수인·분당','경강','서해'):
      for n,d in r['s']:
        if flag(r,d)!=1:E[n].append(LN[i].interpolate(d*LN[i].length/r['len']))
  A={}
  for i,r in enumerate(R):
    if r['k'] not in('KTX','SRT','ITX-새마을','무궁화'):continue
    n0=len(r['s']);P=[[*p,y] for p,y in zip(r['p'],r['y'][n0:])];add=[]
    for n,L in E.items():
      p=min(L,key=LN[i].distance);w=LN[i].distance(p)
      if w>NEAR:continue
      d=LN[i].project(p)
      if any(n==x[0] or abs(d-x[1])<350 for x in [*r['s'],*P,*add]):continue
      if flag(r,d)==1:print('  터널',r['n'],n,round(d));continue
      add.append([n,round(d),HAND.get(n) or layout(i,d)])
    for x in P:
      if x[0] in HAND:x[2]=HAND[x[0]]
      if x[2]=='?':x[2]=layout(i,x[1])
    P=sorted(P+add,key=lambda x:x[1]);r['p']=[x[:2] for x in P];r['y'][n0:]=[x[2] for x in P]
    if add:print(r['n'],len(add),' '.join(f'{n}:{y}' for n,d,y in sorted(add,key=lambda x:x[1])))
  open(F,'w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in R)+'\n]')
