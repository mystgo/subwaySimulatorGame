import json,re,collections
P=json.load(open('wiki/p.json'));K={'1':'1','2':'2','3':'3','4':'4','5':'5','6':'6','7':'7','8':'8','9':'9','Gyeongui–Jungang':'경의·중앙','Gyeongui-Jungang':'경의·중앙','Gyeongjung':'경의·중앙','gyeongjung':'경의·중앙','Gyeongchun Local':'경춘','ui':'W','gtxa':'GTX-A','Gyeongui':'경의·중앙','Jungang':'경의·중앙','AREX':'공항철도','Airport':'공항철도','Suin–Bundang':'수인·분당','Suin-Bundang':'수인·분당','Bundang':'수인·분당','Suin':'수인·분당','Shinbundang':'신분당','Gyeongchun':'경춘','Gyeonggang':'경강','Seohae':'서해','GTX-A':'GTX-A','Incheon 1':'인천1','Incheon 2':'I2','Ui':'W','Ui LRT':'W','Sillim':'Silim','Gimpo Goldline':'김포 골드라인','Gimpo':'김포 골드라인','U':'U','EverLine':'용인','Everline':'용인'}
names=collections.Counter()
def key(l,sysn=''):
  l=l.strip().replace(' Line','');l=re.sub('^Line ','',l)
  if 'Incheon' in sysn and l in'12':return {'1':'인천1','2':'I2'}[l]
  if l in('I1','I2'):return {'I1':'인천1','I2':'I2'}[l]
  names[l]+=l not in K;return K.get(l)
def lines(x):
  R=[]
  for m in re.finditer(r"\{\{\s*(?:rail color box|rcb)\s*\|([^{}]*)\}\}|\{\{\s*rint\s*\|\s*[Ss]eoul\s*\|\s*([^|}]*)",x):
    if m[1]:
      l=re.search(r'line\s*=\s*([^|]*)',m[1]);s=re.search(r'system\s*=\s*([^|]*)',m[1]);k=l and key(l[1],s[1] if s else '')
    else:k=key(m[2])
    if k and k not in R:R.append(k)
  return R
O={};src=collections.Counter()
for t,x in P.items():
  h=re.search(r'(?:hangul|native_name)\s*=\s*([^\n|<}]*)',x)
  if not h:continue
  n=re.sub(r'\(.*?\)|（.*?）|[\s\[\]]','',h[1]);n=re.sub('역$','',n) if len(n)>2 else n
  L=re.search(r'\|\s*lines?\s*=(.*?)\n\s*\|\s*\w+\s*=',x,re.S);ls=lines(L[1]) if L else []
  # 배치표: 승강장과 노선이 나오는 차례
  for sec in re.split(r'\n\{\|',x)[1:]:
    tk=[]
    for m in re.finditer(r'([Ii]sland [Pp]latform)|([Ss]ide [Pp]latform)|rcr\|([^|}]*)\|([^|}]*)\}|#(?:\{\{)?[^\n]{0,60}?>\'*(?:\[\[)?([^\'<\]|]*?Line[^\'<\]|]*)',sec):
      if m[1]:tk.append('I')
      elif m[2]:tk.append('S')
      else:
        k=key(m[4],m[3]) if m[4] else key(m[5])
        if k and (not tk or tk[-1]!=k or 1):tk.append(k)
    for k in set(tk)-{'I','S'}:
      s=[c for c in tk if c in('I','S',k)];q=re.sub(r'(L)\1+','L',''.join('L' if c==k else c for c in s))
      isl=True if 'LIL' in q else False if re.search('SLS',q) else None
      if isl is None and len(set(tk)-{'I','S'})==1:isl=True if 'I' in q and 'S' not in q else False if 'S' in q and 'I' not in q else None
      if isl is not None and k+'|'+n not in O:O[k+'|'+n]={'isl':isl,'q':q};src['배치표']+=1
  p=re.search(r'\|\s*platforms?\s*=\s*([^\n]*)',x);tr=re.search(r'\|\s*tracks\s*=\s*(\d+)',x);p=p[1] if p else ''
  if len(ls)==1 and p:
    k=ls[0]+'|'+n;m=re.match(r'(\d+)',p);v=None
    if re.search('side',p) and not re.search('island',p):v=False
    elif re.search('island',p) and not re.search('side',p):v=True
    elif m and tr and tr[1]=='2':v={'1':True,'2':False}.get(m[1])
    if v is not None:
      if k in O and O[k]['isl']!=v:src['어긋남']+=1
      elif k not in O:O[k]={'isl':v,'q':'info'};src['정보표']+=1
for t,x in P.items():
  h=re.search(r'(?:hangul|native_name)\s*=\s*([^\n|<}]*)',x);L=re.search(r'\|\s*lines?\s*=(.*?)\n\s*\|\s*\w+\s*=',x,re.S);ls=lines(L[1]) if L else []
  if not h or len(ls)!=1:continue
  n=re.sub(r'\(.*?\)|（.*?）|[\s\[\]]','',h[1]);n=re.sub('역$','',n) if len(n)>2 else n;k=ls[0]+'|'+n
  p=re.search(r'\|\s*platforms?\s*=\s*([^\n]*)',x);tr=re.search(r'\|\s*tracks\s*=\s*([^\n]*)',x);p=p[1] if p else '';tr=tr[1] if tr else ''
  if tr[:1]!='4':continue
  if re.match(r'2\D*side',p) or 'bypass' in tr:O.setdefault(k,{'isl':False,'q':'bypass'}).update(ex='otto',isl=False);src['통과선']+=1
  elif re.search(r'2 island|\b2\D*island',p) or k in O and O[k]['q'].count('LIL')>1:O.setdefault(k,{'isl':False,'q':'2섬'}).update(ex='tPooPt',isl=False);src['두 섬']+=1
json.dump(O,open('wiki/w.json','w'),ensure_ascii=False)
print(src,len(O));print(names.most_common(25))
if __name__=='__main__':
  import pickle
  c=collections.defaultdict(collections.Counter);bad=[]
  for k,rn,n,f,e in pickle.load(open('xc.pkl','rb')):
    w=O.get(k+'|'+n);
    if e and e[1]:
      a='P' in e[1][1];c[e[0]]['없음' if w is None else '같음' if w['isl']==a else '다름']+=1
      if w and w['isl']!=a:bad.append((e[0],k,n,'위키섬' if w['isl'] else '위키상대',w['q'],'|'.join(e[1])))
  print({k:dict(v) for k,v in c.items()})
  for s in 'GP':
    b=[z for z in dict.fromkeys(bad) if z[0]==s];print(s,len(b),b[:22])
# 환승역: 승강장 수의 합으로 나머지 노선을 가린다
import pickle
XC=pickle.load(open('xc.pkl','rb'));on=collections.defaultdict(set)
for k,rn,n,f,e in XC:
  if k not in('KTX','SRT','무궁화','ITX-새마을'):on[n].add(k)
osm={k+'|'+n:'P' in e[1][1] for k,rn,n,f,e in XC if e and e[0]=='P'};add=0;left=[]
for t,x in P.items():
  h=re.search(r'(?:hangul|native_name)\s*=\s*([^\n|<}]*)',x)
  if not h:continue
  n=re.sub(r'\(.*?\)|（.*?）|[\s\[\]]','',h[1]);n=re.sub('역$','',n) if len(n)>2 else n
  L=[k for k in on.get(n,())];p=re.search(r'\|\s*platforms?\s*=\s*([^\n]*)',x);tr=re.search(r'\|\s*tracks\s*=\s*([^\n]*)',x);m=p and re.match(r'(\d+)\b',p[1]);q=tr and re.match(r'(\d+)\b',tr[1])
  un=[k for k in L if k+'|'+n not in O and k+'|'+n not in osm]
  if not un:continue
  if m and q and int(q[1])==2*len(L):
    N=int(m[1])-sum(1 if (O.get(k+'|'+n) or {'isl':osm.get(k+'|'+n)})['isl'] else 2 for k in L if k not in un)
    v=True if N==len(un) else False if N==2*len(un) else None
    if v is not None:
      for k in un:O[k+'|'+n]={'isl':v,'q':'합'};add+=1
      continue
  s=re.sub(r'\s+',' ',x);left.append((n,un,p and p[1][:80],tr and tr[1][:60],[a[-60:] for a in re.findall(r'.{60}(?:island|side) platform',s)][:2]))
json.dump(O,open('wiki/w.json','w'),ensure_ascii=False);print('합으로',add,'남음',sum(len(z[1]) for z in left))
have={re.sub('역$','',z[0]) for z in left};no=[(n,k) for n in on for k in on[n] if k+'|'+n not in O and k+'|'+n not in osm and n not in have]
for z in left:print(*z)
print('글 없음',len(no),no)
S=lambda v,q='글':{'isl':v,'q':q}
M={'시청':'1- 2+','교대':'2- 3+','을지로3가':'2- 3+','을지로4가':'2- 5+','신당':'2- 6+','삼각지':'4- 6+','초지':'서해-','샛강':'9b Silim-','이매':'수인·분당- 경강+','인천':'수인·분당-','석계':'6-','구리':'8-','오리':'수인·분당2','망포':'수인·분당2','고색':'수인·분당2','탕정':'12','신논현':'92 신분당-','동작':'92 4-','김포공항':'92','마곡나루':'9-','중앙보훈병원':'9-','강동':'5+'}
for n in '봉화산 보라매공원 청담 국제업무지구 상일동 새절 상월곡 수락산'.split():  # 승강장 둘 사이에 선로가 하나 더 있는 역: 문은 안쪽으로 열린다
  for k in on[n]:M.setdefault(n,'');M[n]+=f' {k}+'
for n,v in M.items():
  for z in v.split():
    k,c=z[:-1],z[-1];
    if k+'|'+n in O:continue
    O[k+'|'+n]={'+':S(True),'-':S(False),'b':dict(S(False),ex='otto'),'2':dict(S(False),ex='tPooPt')}[c]
gp={k+'|'+n:'P' in e[1][1] for k,rn,n,f,e in XC if e and e[0]=='G'};two=0
for n,un,p,tr,_ in left:
  u=[k for k in un if k+'|'+n not in O]
  if len(un)==2 and len(on[n])==2 and re.match('3',p or '') and re.match('4',tr or '') and len(u)==2:
    g=[gp.get(k+'|'+n) for k in u]
    if g[0]!=g[1]:
      i=0 if g[0] else 1;O[u[i]+'|'+n]=S(True,'간격');O[u[1-i]+'|'+n]=S(False,'간격');two+=1
json.dump(O,open('wiki/w.json','w'),ensure_ascii=False)
rest=sorted({k+'|'+n for n in on for k in on[n] if k+'|'+n not in O and k+'|'+n not in osm});print('간격으로',two,'추정',len(rest),'전체',sum(len(v) for v in on.values()));print(' '.join(rest))
