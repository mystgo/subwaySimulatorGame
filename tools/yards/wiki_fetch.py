import urllib.request,urllib.parse,urllib.error,json,time,re,os
def G(**k):
  for _ in range(12):
    try:
      time.sleep(5);return json.load(urllib.request.urlopen(urllib.request.Request('https://en.wikipedia.org/w/api.php?'+urllib.parse.urlencode(dict(format='json',formatversion=2,maxlag=5,**k)),headers={'User-Agent':'rail-sim-station-check/1.0 (non-commercial game; low volume)'}),timeout=30))
    except urllib.error.HTTPError as e:time.sleep(int(e.headers.get('Retry-After') or 20)+3)
    except Exception as e:time.sleep(15)
  raise SystemExit('실패')
T=set();c={}
while 1:
  d=G(action='query',list='categorymembers',cmtitle='Category:Seoul Metropolitan Subway stations',cmlimit=500,cmnamespace=0,**c);T|={m['title'] for m in d['query']['categorymembers']};c=d.get('continue');print('목록',len(T),flush=True)
  if not c:break
T=sorted(T|set(json.load(open('wiki/t.json'))));O=json.load(open('wiki/p.json')) if os.path.exists('wiki/p.json') else {}
T=[t for t in T if t not in O]
for i in range(0,len(T),50):
  d=G(action='query',prop='revisions',rvprop='content',rvslots='main',titles='|'.join(T[i:i+50]))
  for p in d['query']['pages']:
    if 'revisions' in p:O[p['title']]=p['revisions'][0]['slots']['main']['content']
  json.dump(O,open('wiki/p.json','w'),ensure_ascii=False);print(len(O),'/',len(T),flush=True)
print('done')
