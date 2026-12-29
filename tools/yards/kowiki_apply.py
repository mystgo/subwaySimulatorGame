# 한국어 위키백과로 확인한 배치를 routes.json에 적는다. 사용: kowiki_apply.py <폴더>  (e.json: 역마다 자료 출처)
import json,sys,collections
K=sys.argv[1];E=json.load(open(K+'/e.json'));k=json.load(open(K+'/k.json'));R=json.load(open('routes.json'))
# 그림이 복잡하거나 글로만 적힌 곳. 본문을 읽고 노선 방향 왼쪽부터 적었다
H={'2|신도림':'PtoPotP','2|신설동':'','2|까치산':'oP','5|까치산':'ooPt','3|수서':'tPoo','4|총신대입구 ':'','5|방화':'oPtPo','5|김포공항':'','7|온수':'oPtPo','7|장암':'oPo','인천1|박촌':'oPtPo','인천1|동막':'tPoPo',
'6|역촌':'oP','6|불광':'Po','6|독바위':'Po','6|연신내':'oP','6|구산':'oP','6|응암':'toPot','경의·중앙|운천':'Po','경의·중앙|공덕':'','경의·중앙|효창공원앞':'','공항철도|공덕':'','공항철도|김포공항':'oPo',
'수인·분당|청량리':'oPo','수인·분당|왕십리':'oPotPt','수인·분당|도곡':'oPo','수인·분당|수서':'','수인·분당|기흥':'tPooPt','수인·분당|수원':'','신분당|논현':'oPo','서해|김포공항':'','서해|소사':'',
'GTX-A|운정중앙':'','GTX-A|킨텍스':'','GTX-A|대곡':'','GTX-A|연신내':'','GTX-A|서울':'','GTX-A|수서':'oPo','GTX-A|동탄':'tPottoPt','인천1|검단호수공원':'','W|신설동':'','I2|주안':'','김포 골드라인|김포공항':'','용인|기흥':'PoPoP','7|부천종합운동장':'oPo'}
Y={'PttP':'','tPt':'oPo'};n=collections.Counter();no=[]
for r in R:
  for i,(a,y) in enumerate(zip([*r['s'],*r['p']],r['y'])):
    q=r['k']+'|'+a[0]
    if q not in E:continue
    new=H.get(q)
    if new is None and E[q][0]=='추정':
      new=Y.get(k[q][1]) if q in k else None
      if new is None:no.append(q);continue
    if new is None:continue
    n['바뀜' if new!=y else '그대로']+=1;r['y'][i]=new
open('routes.json','w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in R)+'\n]');print(n,'못 정함',no)
