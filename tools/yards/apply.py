import pickle,json,collections,os
O=pickle.load(open('xc.pkl','rb'));f='routes.json';R=json.load(open(f));it=iter(O)
W=json.load(open('wiki/w.json')) if os.path.exists('wiki/w.json') else {}
n=0;c=collections.Counter()
for r in R:
  y=[]
  for nm,d in [*r['s'],*r['p']]:
    k,rn,n2,fl,e=next(it);assert (k,n2)==(r['k'],nm)
    s=''
    if e and e[1]:L,m,Q=e[1];s=L[::-1]+'o'+m+'o'+Q
    w=W.get(k+'|'+nm)
    if w is not None and (fl==1 or not e or e[0]!='P'):
      isl=w['isl'];have='P' in s[s.find('o'):s.rfind('o')] if s else None
      if have!=isl or not s:s='oPo' if isl else 'oo'
      if w.get('ex'):s=w['ex']
      c['위키']+=1
    elif e:c['지도 승강장' if e[0]=='P' else '지도 선로 간격']+=1
    else:c['없음']+=1
    y.append('' if s=='oo' else s)
  r['y']=y
open(f,'w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in R)+'\n]');print(c,os.path.getsize(f))
