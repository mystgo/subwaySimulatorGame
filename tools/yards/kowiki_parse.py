# 한국어 위키백과의 승강장 그림을 읽는다. {{!}}(또는 |)는 선로, 글자는 승강장. 위쪽 역 이름으로 방향을 맞춘다
import json,re,sys
K=sys.argv[1];O=json.load(open(K+'/p.json'));X=json.load(open(K+'/x.json'));R=json.load(open('routes.json'));MAIN={'KTX','SRT','ITX-새마을','무궁화'}
base=lambda s:re.sub(r'\s*\(.*?\)','',s).strip().removesuffix('역')
def docs(n):
  L=[O.get(n+'역','')]+[v for k,v in X.items() if k.split('역 (')[0]==n];return [d for d in L if len(d)>900]
def fig(t):  # 글 안의 그림을 모두: (위 이름들, 줄, 아래 이름들, 제목)
  F=[];hd=''
  for m in re.finditer(r'\n(==+)([^=\n]+)\1|\{\|(?:(?!\n\|\}).)*?↑.*?\n\|\}',t,re.S):
    if m[1]:hd=m[2].strip();continue
    b=m[0];u=b.index('↑');d=b.find('↓',u)
    if d<0:continue
    names=lambda s:[base(x) for x in re.findall(r'\[\[([^\]|#]+)',s)]
    top=b[:u];mid=b[u+1:d];bot=b[d:];bot=re.split(r'\n\|\}|\n\{\|',bot)[0]
    row=[l for l in mid.split('\n') if '{{!}}' in l or 'background' in l]
    if not row:
      row=[l for l in mid.split('\n') if re.search(r'\d',re.sub('<[^>]*>','',l)) ]
    F.append((names(top),' '.join(row),names(bot),hd,b[:0]))
  return F
def toks(row):
  s=re.sub(r'^\s*\|+','',row);cs=[]
  s=re.sub(r'<ref.*?(/>|</ref>)|<!--.*?-->','',s,flags=re.S)
  s=re.sub(r'\{\{한국 철도 노선색\|([^}]*)\}\}',lambda m:'@'+m[1].replace('|','_')+'@',s);s=s.replace('{{!}}','¦').replace('&#124;','¦').replace('&nbsp;',' ')
  o=[]
  for m in re.finditer(r'¦|\||<[^>]*>|[^<¦|]+',s):
    x=m[0]
    if x in '¦|':o.append(['t']);cs=cs
    elif x[0]=='<':
      c=re.search('@(.*?)@',x);cs=[c[1]] if c else ([] if x.startswith('</') else cs)
    elif re.search(r'[0-9０-９가-힣A-Z]',x):
      w=re.sub(r'\{\{.*?\}\}','',x)
      if not re.search(r'[0-9０-９가-힣A-Z]',w):continue
      if o and o[-1][0]=='P':o[-1][1].append((w.strip(),*cs))
      else:o.append(['P',[(w.strip(),*cs)]])
  return o
if __name__=='__main__':
  E=json.load(open(K+'/e.json'));out={};miss=[]
  for r in R:
    if r['k'] in MAIN:continue
    st=sorted([*r['s'],*r['p']],key=lambda a:a[1]);nm=[re.sub(r'\s*\(.*','',a[0]).strip() for a in st]
    for i,(n,d) in enumerate(st):
      key=r['k']+'|'+n;pv,nx=set(nm[max(0,i-3):i]),set(nm[i+1:i+4]);best=None
      for t in docs(base(n+'역') if n.endswith(' ') else n):
        for a,row,b,hd,_ in fig(t):
          A,B=set(a),set(b);f=2*len(A&nx)+2*len(B&pv);g=2*len(A&pv)+2*len(B&nx) # f: 위가 다음 역 = 왼쪽부터 그대로
          s=max(f,g)
          if s and (best is None or s>best[0]):best=(s,f>=g,row,hd)
      if not best:miss.append(key);continue
      T=toks(best[2]);T=T if best[1] else T[::-1];y=''.join(q[0] for q in T)
      if key not in out or best[0]>out[key][0]:out[key]=(best[0],y,[q[1] if len(q)>1 else 0 for q in T],best[3])
  json.dump(out,open(K+'/k.json','w'),ensure_ascii=False);import collections
  print(len(out),'없음',len([m for m in set(miss) if m not in out]));print(collections.Counter(v[1] for v in out.values()).most_common(40))
