# 지도의 단면과 한국어 위키백과의 승강장 구조를 사람이 맞춰 보고 고친 역 배치. (역, 노선 이름에 든 말 또는 '', 지금 값 또는 None, 새 값). tracks 뒤, pack 앞에 돌린다
import json
F='routes.json';R=json.load(open(F));Q=[
('임진강','경의중앙선',None,'Pot'),('신내','6호선',None,'tttoP'),('도봉산','7호선',None,'ooPtPttPt'),('서울','경의중앙선 서울역',None,'Pottt'),
('왕십리','수인분당선',None,'tttPtoPot'),('왕십리','경의중앙선',None,'ttPtoPott'),('왕십리','강릉선',None,'ttPtoPott'),('왕십리','경춘선',None,'ttPtoPott'),
('양정','경의중앙선',None,'otto'),('양정','강릉선',None,'Pt-oo-tP'),('양정','중앙선 KTX',None,'Pt-oo-tP'),('양정','중앙선 무궁화',None,'Pt-oo-tP'),('양정','태백선',None,'Pt-oo-tP'),
('용산','경부선 KTX',None,'ttPttPttPoo-tPttt'),('용산','경전선 KTX',None,'ttPttPttPoo-tPttt'),('용산','동해선 KTX',None,'ttPttPttPoo-tPttt'),
('용산','ITX-새마을','PtttPttPttPttPttotottt','ttPttPttPoo-tPttt'),('용산','무궁화','PtttPttPttPttPttotottt','ttPttPttPoo-tPttt'),
('천안','','tPttotttottPtttt','tPttottttttottPtttt'),('천안','장항선',None,'tPttPttttttttootttt'),
('세류','','Pt-oo-tPttt','Pt-oo-tPttttt'),('세류','','ottotttt','ottottttt'),('오산','','tttPtPtoPoPttt','tttPtootPttt'),('마석','ITX',None,'toottt'),
('병점','1호선 서동탄',None,'ttoPotttPtt'),('서대구','ITX',None,'Poo-ttP'),('서대구','무궁화',None,'Poo-ttP'),
('탕정','',None,'oo'),('탑석','',None,'oo'),('남원','',None,'ttoott'),('삼례','',None,'toot'),('임실','',None,'toott'),('남성현','',None,'toott'),('옥천','',None,'toot'),
('신탄진','','tttoPotttt','ttttoPotttt'),('신탄진','','ttttoott','ttttoPotttt'),('철암','',None,'tttttoott'),('현동','',None,'oPott'),('쌍룡','',None,'ttttoPotttt'),('사북','',None,'oPottt'),
('광양','',None,'tttttttootttt'),('청주','',None,'tttoottttt'),('음성','',None,'ttoot'),('봉양','충북선',None,'ttttoo'),('영천','중앙선',None,'tttoottttttt'),
('부강','','ttttoottt','tttttootttt'),('부강','','ttttootttt','tttttootttt'),('한림정','',None,'ttootttt'),('마산','경전선',None,'tttootttttt'),('범일','경부선 KTX',None,'tttootttt'),('범일','경부선 SRT',None,'tttootttt')]
n=0
for r in R:
  for i,s in enumerate([*r['s'],*r['p']]):
    for a,b,o,y in Q:
      if s[0]==a and b in r['n'] and (o is None or r['y'][i]==o) and r['y'][i]!=y:
        if a=='왕십리' and r['k'] in('2','5'):continue
        print(r['n'],a,r['y'][i] or 'oo','->',y);r['y'][i]='' if y=='oo' else y;n+=1;break
open(F,'w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in R)+'\n]');print(n)
