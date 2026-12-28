import json,re,collections
strip=lambda n:'서울' if n=='서울역' else re.sub(r'\(.*?\)','',n)
net=json.load(open('dl/seoul-subway/data/network.json'));NM=[strip(s['n']) for s in net['stations']]
R=json.load(open('routes.json'));M={r['n']:r for r in json.load(open('metro_routes.json'))}
c={r['k']:r['c'] for r in json.load(open('/home/user/korea-rail-sim/routes.json'))}
R=[M.get(r['n'],r) for r in R]
for r in R:
    r['c']=c[r['k']]
    for s in r['s']: s[0]=strip(s[0])
by=collections.defaultdict(list)
for i,r in enumerate(R):
    if r['k'] in '123456789': by[r['k']].append((i,[s[0] for s in r['s']]))
def fit(l,names):
    best=None
    for i,S in by[l]:
        for d in (0,1):
            Q=S[::-1] if d else S; k=-1;ix=[]
            for n in names:
                try:k=Q.index(n,k+1)
                except ValueError:break
                ix.append(k)
            else:
                key=(len(S),)
                sp=ix[-1]-ix[0]
                if best is None or sp<best[0]: best=(sp,i,d,ix)
    return best
out={'src':'서울 열린데이터광장, wantaekchoi/seoul-subway 가공본','pat':[],'day':{}}
P={};bad=collections.Counter()
for day,f in (('w',1),('h',3)):
    T=[]
    for x in json.load(open(f'dl/seoul-subway/data/timetable-{f}.json')):
        n=[NM[i] for i in x['s']];o=x['o'];parts=[(0,len(n))]
        if len(n)<2: continue
        if x['l']=='2' and '성수' in n[1:-1]:
            k=n.index('성수',1); parts=[(0,k+1),(k,len(n))]
        for a,b in parts:
            q=fit(x['l'],n[a:b])
            if not q: bad[x['l'],n[a],n[b-1],b-a]+=1; continue
            _,i,d,ix=q; of=[v-o[a] for v in o[a:b]]
            key=(i,d,tuple(ix),tuple(of))
            if key not in P:
                P[key]=len(out['pat']); out['pat'].append([i,d,ix[0],[q-p for p,q in zip(ix,ix[1:])],[(q-p)//5 for p,q in zip(of,of[1:])]])
            T.append([P[key],x['t']+o[a]])
    T.sort(key=lambda z:z[1]); out['day'][day]=[v for t in T for v in t]; print(day,len(T))
print('unmatched',sum(bad.values()),bad.most_common(25));print(len(out['pat']),'patterns')
ex=collections.Counter()
for i,d,a,g,o in out['pat']: ex[R[i]['n'],max(g)>1]+=1
print(ex)
D='/home/user/korea-rail-sim/'
open(D+'routes.json','w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in R)+'\n]')
open(D+'timetable.json','w').write('{"src":%s,\n"pat":[\n%s\n],\n"day":%s}'%(json.dumps(out['src'],ensure_ascii=False),',\n'.join(json.dumps(p,separators=(',',':')) for p in out['pat']),json.dumps(out['day'],separators=(',',':'))))
