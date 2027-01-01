# 경부선 가산디지털단지~직산 네 줄 구간의 역 구조. 1=1호선(바깥 두 줄), K=KTX·일반열차(가운데 두 줄), P=승강장, t=대피선. OSM 선로·승강장 단면으로 확인(진행방향 왼쪽부터)
import json
L=dict(가산디지털단지='P1KK1P',독산='P1KK1P',금천구청='tt1PKKP1ttt',석수='1PKKP1',관악='1PKKP1',안양='tt1PKKP1tt',명학='1PKKP1',금정='t4P1KK1P4t',군포='t1PKKP1t',당정='P1KK1P',의왕='tttt1PKKP1tttt',성균관대='1PKKP1',화서='P1KK1P',수원='ttP1tPKKPt1Ptttt',세류='P1KK1Ptttt',병점='tttP1KK1Pttt',세마='P1KK1P',오산대='P1KK1P',오산='tP1PKKP1Ptt',진위='P1KK1P',송탄='P1KK1Pt',서정리='ttP1PKKP1Ptt',평택지제='P1KK1P',평택='tt1PKKP1Pttt',성환='ttP1PKKP1Ptttt',직산='t1PKKP1tt',두정='1PtKKtP1')
def mk(s,own):
    o=''.join('o' if c==own else 'P' if c=='P' else 't' for c in s);a,b=o.index('o'),o.rindex('o');l,m,r=o[:a],o[a+1:b],o[b+1:]
    if 'P' in m and m[-1]=='P': return l+'o'+m+'o'+r
    l='' if l=='P' else l[:-1] if l[-1:]=='P' else l+'-' if l else ''; r='' if r=='P' else r[1:] if r[:1]=='P' else '-'+r if r else ''
    return l+'o'+m+'o'+r
if __name__=='__main__':
    P='/home/user/subwaysimulatorgame/routes.json';R=json.load(open(P));C={}
    for r in R:
        N=[s[0] for s in r['s']+r['p']]
        if '가산디지털단지' not in N or r['k']=='7': continue
        for j,x in enumerate(N):
            if x in L and not(x=='두정' and r['k']!='1'): y=mk(L[x],'1' if r['k']=='1' else 'K');C[(x,r['k']=='1')]=(r['y'][j],y);r['y'][j]=y
    for k,v in C.items():
        if v[0]!=v[1]: print(k,*v)
    open(P,'w').write('['+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in R)+']\n')
