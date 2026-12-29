# 한국어 위키백과에서 전철역 문서를 받는다. 천천히, 50개씩
import urllib.request,urllib.parse,urllib.error,json,time,os,sys
O={} ;f=sys.argv[1]
if os.path.exists(f):O=json.load(open(f))
def G(**k):
  for _ in range(8):
    try:
      time.sleep(2);return json.load(urllib.request.urlopen(urllib.request.Request('https://ko.wikipedia.org/w/api.php',data=urllib.parse.urlencode(dict(format='json',formatversion=2,maxlag=5,**k)).encode(),headers={'User-Agent':'rail-sim-station-check/1.0 (non-commercial game; low volume)'}),timeout=40))
    except urllib.error.HTTPError as e:time.sleep(int(e.headers.get('Retry-After') or 15)+2)
    except Exception as e:print(e,flush=True);time.sleep(10)
  raise SystemExit('실패')
MAIN={'KTX','SRT','ITX-새마을','무궁화'}
N=sorted({a[0] for r in json.load(open('/home/user/subwaysimulatorgame/routes.json')) for a in [*r['s'],*r['p']]})
T=[t for n in N for t in [n+'역'] if t not in O]
for i in range(0,len(T),50):
  d=G(action='query',prop='revisions',rvprop='content',rvslots='main',redirects=1,titles='|'.join(T[i:i+50]))['query'];M={}
  for z in d.get('normalized',[])+d.get('redirects',[]):M[z['from']]=z['to']
  C={p['title']:p['revisions'][0]['slots']['main']['content'] for p in d['pages'] if 'revisions' in p}
  for t in T[i:i+50]:
    u=t
    for _ in range(4):u=M.get(u,u)
    O[t]=C.get(u,'')
  json.dump(O,open(f,'w'),ensure_ascii=False);print(len(O),'/',len(N),flush=True)
