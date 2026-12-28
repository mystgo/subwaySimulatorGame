"""역 이름을 영어 안내 방송용으로 옮긴다. 국어의 로마자 표기법(소리 나는 대로)에, 뜻으로 옮기는 말(공항, 구청, 대학 등)을 더했다."""
import re
I=['g','kk','n','d','tt','r','m','b','pp','s','ss','','j','jj','ch','k','t','p','h']
V=['a','ae','ya','yae','eo','e','yeo','ye','o','wa','wae','oe','yo','u','wo','we','wi','yu','eu','ui','i']
F=['','k','k','k','n','n','n','t','l','k','m','l','l','l','p','l','m','p','p','t','t','ng','t','t','k','t','p','t']  # 받침 소리
LINK={1:'g',2:'kk',4:'n',7:'d',8:'r',16:'m',17:'b',19:'s',20:'ss',22:'j',23:'ch',24:'k',25:'t',26:'p',9:'lg',18:'ps',5:'nj',6:'n',15:'r',13:'lt',10:'lm',11:'lb'}
def rr(w):
    S=[(ord(c)-0xAC00) for c in w]; L=[[s//588,s%588//28,s%28] for s in S]; out=''
    for i,(a,v,f) in enumerate(L):
        nx=L[i+1] if i+1<len(L) else None; pv=L[i-1] if i else None; ini=I[a]
        if pv:
            q=pv[2]; k=F[q]
            if a==5: ini={'l':'l','n':'l' }.get(k,'n' if k else 'r')
            elif a==2 and k=='l': ini='l'
            elif a==11: ini=''
            elif a==18 and k in('k','t','p'): ini='h' if k!='t' else ''
        out+=ini+V[v]; k=F[f]
        if nx:
            b=nx[0]
            if b==11 and f in LINK: k='l' if (f==8 and False) else LINK[f]
            elif b in(2,6): k={'k':'ng','t':'n','p':'m'}.get(k,k)
            elif b==5: k={'k':'ng','t':'n','p':'m','n':'l'}.get(k,k)
            if b==2 and f==8: k='l'
        out+=k
    return out
SAY={'서울':'Seoul','시청':'City Hall','서울역':'Seoul Station','종합운동장':'Sports Complex','김포공항':'Gimpo International Airport','인천공항1터미널':'Incheon International Airport Terminal 1','인천공항2터미널':'Incheon International Airport Terminal 2','공항화물청사':'Airport Cargo Terminal','고속터미널':'Express Bus Terminal','남부터미널':'Nambu Bus Terminal','동대문역사문화공원':'Dongdaemun History and Culture Park','어린이대공원':"Children's Grand Park",'올림픽공원':'Olympic Park','월드컵경기장':'World Cup Stadium','디지털미디어시티':'Digital Media City','국회의사당':'National Assembly','경찰병원':'National Police Hospital','중앙보훈병원':'VHS Medical Center','학여울':'Hangnyeoul','대공원':'Seoul Grand Park','경마공원':'Seoul Racecourse Park','국제업무지구':'International Business District','센트럴파크':'Central Park','인천대입구':'Incheon National University','테크노파크':'Technopark','지식정보단지':'BIT Zone','캠퍼스타운':'Campus Town','에버랜드':'Everland','삼성중앙':'Samseong Jungang','서울숲':'Seoul Forest','서울대벤처타운':'Seoul National University Venture Town','서울지방병무청':'Seoul Regional Military Manpower Administration','보라매병원':'Boramae Medical Center','서울대입구':'Seoul National University','교대':'Seoul National University of Education','외대앞':'Hankuk University of Foreign Studies','이대':'Ewha Womans University','건대입구':'Konkuk University','홍대입구':'Hongik University','고려대':'Korea University','한국항공대':'Korea Aerospace University','서강대':'Sogang University','총신대입구(이수)':'Chongshin University','숙대입구':"Sookmyung Women's University",'한양대':'Hanyang University','경기대':'Kyonggi University','가천대':'Gachon University','경인교대입구':'Gyeongin National University of Education','성신여대입구':"Sungshin Women's University",'한성대입구':'Hansung University','숭실대입구':'Soongsil University','한양대앞':'Hanyang University at Ansan','성균관대':'Sungkyunkwan University','한국외대앞':'Hankuk University of Foreign Studies','동두천중앙':'Dongducheon Jungang','용인중앙시장':'Yongin Jungang Market','시청·용인대':'City Hall, Yongin University','운동장·송담대':'Stadium, Songdam College','경기도청북부청사':'Gyeonggi Provincial Office','의정부시청':'Uijeongbu City Hall','오산대':'Osan University','평택지제':'Pyeongtaek Jije','신촌':'Sinchon','원종':'Wonjong','박물관':'National Museum','가산디지털단지':'Gasan Digital Complex','구로디지털단지':'Guro Digital Complex','4.19민주묘지':'April 19th National Cemetery','종로3가':'Jongno samga','종로5가':'Jongno oga','을지로3가':'Euljiro samga','을지로4가':'Euljiro saga','을지로입구':'Euljiro 1-ga','강남대':'Kangnam University','광운대':'Kwangwoon University','명지대':'Myongji University','인하대':'Inha University','한대앞':'Hanyang University at Ansan','동대입구':'Dongguk University','공항시장':'Airport Market','청주공항':'Cheongju International Airport','인천대공원':'Incheon Grand Park','정부과천청사':'Government Complex Gwacheon','전대·에버랜드':'Everland','인천터미널':'Incheon Bus Terminal','청라국제도시':'Cheongna International City','킨텍스':'KINTEX','압구정로데오':'Apgujeong Rodeo','부천종합운동장':'Bucheon Stadium','아시아드경기장':'Asiad Stadium','가정중앙시장':'Gajeong Jungang Market','여수엑스포':'Yeosu Expo','남동인더스파크':'Namdong Induspark','경전철의정부':'Uijeongbu','삼산체육관':'Samsan Gymnasium','예술회관':'Arts Center','양재시민의숲':"Yangjae Citizen's Forest",'주안국가산단':'Juan National Industrial Complex','경인교대입구':'Gyeongin National University of Education','총신대입구':'Chongshin University'}
def say(n):
    if n in SAY: return SAY[n]
    b=re.sub(r'\(.*?\)','',n).strip()
    if b in SAY: return SAY[b]
    if b.endswith('입구') and len(b)>3: b=b[:-2]
    for a,e in (('구청','-gu Office'),('시청',' City Hall'),('시장',' Market'),('공원',' Park'),('경기장',' Stadium'),('산업단지',' Industrial Complex')):
        if b.endswith(a) and len(b)>len(a)+1: return rr(re.sub('[^가-힣]','',b[:-len(a)])).capitalize()+e
    return ' '.join(rr(p).capitalize() if re.fullmatch('[가-힣]+',p) else p for p in re.findall('[가-힣]+|[^가-힣]+',b))
if __name__=='__main__':
    assert [say(x) for x in('왕십리','종로','신림','선릉','독립문','압구정','삼각지','답십리')]==['Wangsimni','Jongno','Sillim','Seolleung','Dongnimmun','Apgujeong','Samgakji','Dapsimni'],[say(x) for x in('왕십리','종로','신림','선릉','독립문','압구정','삼각지','답십리')]
