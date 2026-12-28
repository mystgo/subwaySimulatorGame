# 동작 묶기: 세계 회전을 사원수로 줄여 남녀 한 벌씩. 앉은 자세에 상체 동작을 얹는 등 조합 동작도 만든다
import numpy as np, json
B=['Pelvis','Spine','Spine1','Spine2','Neck','Head','L Clavicle','L UpperArm','L Forearm','L Hand','L Finger1','R Clavicle','R UpperArm','R Forearm','R Hand','R Finger1','L Thigh','L Calf','L Foot','L Toe0','R Thigh','R Calf','R Foot','R Toe0']
PAR=[-1,0,1,2,3,4,3,6,7,8,9,3,11,12,13,14,0,16,17,18,0,20,21,22]; I={n:i for i,n in enumerate(B)}
UP=[I[n] for n in ('Spine1','Spine2','Neck','Head')]; LA=[6,7,8,9,10]; RA=[11,12,13,14,15]
def rot(m): r=m[...,:3,:3]; return r/np.linalg.norm(r,axis=-2,keepdims=True)
def ax(a,t): c,s=np.cos(t),np.sin(t); return np.array({'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[a],float)
C=np.array([[1,0,0],[0,0,1],[0,-1,0]],float)
def quat(R):
    q=np.empty(R.shape[:-2]+(4,)); K=np.stack([1+R[...,0,0]+R[...,1,1]+R[...,2,2],1+R[...,0,0]-R[...,1,1]-R[...,2,2],1-R[...,0,0]+R[...,1,1]-R[...,2,2],1-R[...,0,0]-R[...,1,1]+R[...,2,2]],-1); k=K.argmax(-1)
    for ix in np.ndindex(k.shape):
        r=R[ix]; s=2*np.sqrt(K[ix][k[ix]]); q[ix]=[(s/4,(r[2,1]-r[1,2])/s,(r[0,2]-r[2,0])/s,(r[1,0]-r[0,1])/s),((r[2,1]-r[1,2])/s,s/4,(r[0,1]+r[1,0])/s,(r[0,2]+r[2,0])/s),((r[0,2]-r[2,0])/s,(r[0,1]+r[1,0])/s,s/4,(r[1,2]+r[2,1])/s),((r[1,0]-r[0,1])/s,(r[0,2]+r[2,0])/s,(r[1,2]+r[2,1])/s,s/4)][k[ix]]
    return q  # w x y z
out={}
for g in 'fm':
    L=lambda f:np.load(f'anim/{g}_{f}.npy').astype(float)
    fps=lambda f:15 if len(L(f))*1.0 and f not in ('walk_neutral','run_neutral','gestic_shrug_01') else 30
    def cut(f,n,a=0,b=None,loop=False): # a,b 초
        X=L(f); F=fps(f); i0=int(a*F); i1=len(X)-1 if b is None else min(len(X)-1,int(b*F)); ix=np.linspace(i0,i1,n,endpoint=False).round().astype(int); Y=X[ix]; R=rot(Y); p=Y[:,0,:3,3].copy(); return R,p,(i1-i0)/F
    h0=L('idle_neutral_01')[0][0][2,3]; clips={}
    def add(k,R,p,d,move=False):
        base=p.mean(0); q=np.stack([p[:,0]-(p[:,0] if move else base[0]),p[:,1]-(p[:,1] if move else base[1]),p[:,2]],1)/h0; clips[k]=(R,q,d)
    # 걷기, 뛰기: 한 걸음 주기
    add('walk',*cut('walk_neutral',16,0,32/30),True)
    X=rot(L('run_neutral')); d=[np.abs(X[i]-X[0]).mean() for i in range(12,len(X))]; e=12+int(np.argmin(d)); print(g,'run 주기',e,min(d)); add('run',*cut('run_neutral',12,0,e/30),True)
    add('idle',*cut('idle_neutral_01',16)); add('look',*cut('idle_look_around_01',18)); x=len(L('cell_phone_textmessage'))/15; add('phone',*cut('cell_phone_textmessage',14,x*.25,x*.55)); add('talk',*cut('gestic_talk_neutral_01',18,4,11)); add('listen',*cut('gestic_listen_neutral_01',12,4,12)); add('miss',*cut('gestic_shrug_01',14)); add('sad',*cut('gestic_listen_sad_01',12,3,10)); add('call',*cut('cell_phone_talk_01',14,12,22)); add('wait',*cut('idle_waiting_01',18,6,18)); add('yawn',*cut('idle_yawn_01',18)); add('scratch',*cut('idle_scratch_head_01',16)); add('show',*cut('gestic_presentation_right_01',16,1,9))
    add('sit',*cut('sit_chair_idle_neutral_01',6,4,12)); add('sitlook',*cut('sit_chair_idle_look_around',18)); add('sitwait',*cut('sit_chair_idle_waiting_01',16,5,16)); add('sitface',*cut('sit_chair_idle_touch_face',16)); add('sityawn',*cut('sit_chair_idle_yawn',18)); add('sitrelax',*cut('sit_chair_idle_relaxed_01',8,4,14))
    S=clips['sit']; at=lambda n:np.arange(n)*len(S[0])//n
    # 앉아서 휴대폰: 고개를 숙이고 두 손은 휴대폰 동작
    P=clips['phone']; n=12; R=S[0][at(n)].copy(); src=P[0][:n]; R[:,LA+RA]=src[:,LA+RA]; R[:,4]=src[:,4]; R[:,5]=ax('x',.12)@src[:,5]; add('sitphone',R,S[1][at(n)]*h0,8)
    # 졸기: 고개가 천천히 떨어졌다가 들린다
    n=16; R=S[0][at(n)].copy(); 
    for i in range(n):
        t=i/n; w=.42+.30*np.sin(min(t/.8,1)*np.pi/2)-(.35 if t>.86 else 0); r=.12*np.sin(t*6.28); R[i,3]=ax('x',.06)@R[i,3]; R[i,4]=ax('y',r*.5)@ax('x',w*.45)@R[i,4]; R[i,5]=ax('y',r)@ax('x',w)@R[i,5]
    add('doze',R,S[1][at(n)]*h0,9)
    # 옆 사람과 이야기: 왼쪽/오른쪽. 고개와 어깨를 돌리고 손짓은 한쪽 팔만
    T=clips['talk']; n=16
    for k,s in (('sittalkL',1),('sittalkR',-1)):
        R=S[0][at(n)].copy(); arm=RA if s>0 else LA
        for i in range(n):
            nod=.07*np.sin(i/n*6.28*3); R[i,2]=ax('z',s*.10)@R[i,2]; R[i,3]=ax('z',s*.18)@R[i,3]; R[i,4]=ax('z',s*.45)@R[i,4]; R[i,5]=ax('z',s*(.85+.12*np.sin(i/n*6.28)))@ax('x',nod)@R[i,5]
            for b in arm: R[i,b]=ax('z',s*.2)@T[0][i,b]
        add(k,R,S[1][at(n)]*h0,7)
    # 손잡이 잡기: 오른팔을 위로
    n=12; Q=clips['idle']; R=Q[0][:n].copy(); G=L('idle_neutral_01')
    def aim(b,ch,to): # 뼈 b가 자식 ch 쪽을 to로 향하게, 뼈의 회전에 최소 회전을 더한다
        off=np.linalg.inv(G[0][b])@G[0][ch][:,3]; off=off[:3]*np.linalg.norm(G[0][b][:3,0]); to=np.array(to,float); to/=np.linalg.norm(to)
        for i in range(n):
            v=R[i,b]@off; v/=np.linalg.norm(v); c=np.cross(v,to); s=np.linalg.norm(c); 
            if s<1e-6: continue
            c/=s; K=np.array([[0,-c[2],c[1]],[c[2],0,-c[0]],[-c[1],c[0],0]]); t=np.arctan2(s,v@to); M=np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K; 
            j=[b]+[q for q in range(24) if anc(q,b)]
            for q in j: R[i,q]=M@R[i,q]
    def anc(q,b):
        while q>=0:
            q=PAR[q]
            if q==b: return True
        return False
    sw=[-.30,-.45,.85]; aim(12,13,[-.55,-.35,.75]); aim(13,14,[.10,-.25,.97]); aim(14,15,[.05,-.15,1]); add('strap',R,Q[1][:n]*h0,10)
    # 돌발 상황: 비틀거리기, 말다툼, 쪼그려 돕기, 수갑, 쓰러짐, 취해서 잠듦
    add('walkdrunk',*cut('walk_drunk',24),True); add('drunk',*cut('idle_drunk_01',18,0,9)); add('crouch',*cut('crouch_idle',8,0,6)); add('angry',*cut('gestic_talk_angry_01',20,2,9))
    def cuffs(src,k,n,d,move,A=None):
        global R_
        Q=clips[src]; X=Q[0][:n].copy()
        for i in range(n):
            for sd,(u,f,h,fi) in ((1,(7,8,9,10)),(-1,(12,13,14,15))):
                for b,ch,to in ((u,f,A and [sd*.16,.05,-.98] or [sd*.12,.42,-.9]),(f,h,A and [sd*.02,-.34,-.93] or [-sd*.62,.35,-.70]),(h,fi,A and [0,-.45,-.9] or [-sd*.5,.1,-.85])):
                    off=np.linalg.inv(G[0][b])@G[0][ch][:,3]; off=off[:3]*np.linalg.norm(G[0][b][:3,0]); t=np.array(to,float); t/=np.linalg.norm(t); v=X[i,b]@off; v/=np.linalg.norm(v); c_=np.cross(v,t); s_=np.linalg.norm(c_)
                    if s_<1e-6: continue
                    c_/=s_; K=np.array([[0,-c_[2],c_[1]],[c_[2],0,-c_[0]],[-c_[1],c_[0],0]]); th=np.arctan2(s_,v@t); M=np.eye(3)+np.sin(th)*K+(1-np.cos(th))*K@K
                    for q in [b]+[q for q in range(24) if anc(q,b)]: X[i,q]=M@X[i,q]
            if not A: X[i,5]=ax('x',.35)@X[i,5]; X[i,4]=ax('x',.15)@X[i,4]
        p=Q[1][:n]*h0; clips[k]=(X,p/h0,d)
    cuffs('walk','cuffwalk',16,clips['walk'][2],True); cuffs('idle','cuff',6,5,False); cuffs('walk','carry',16,clips['walk'][2],True,1); cuffs('idle','hold',6,5,False,1)
    n=4; R=clips['idle'][0][:n].copy(); R=ax('x',-np.pi/2)@R; p=np.tile([0,0,.13],(n,1)); clips['lie']=(R,p/h0,6)
    n=16; D_=clips['doze']; R=D_[0][:n].copy()
    for b,w in ((1,.10),(2,.12),(3,.12),(4,.2),(5,.3)): R[:,b]=ax('y',w)@R[:,b]
    for b in LA+RA: R[:,b]=ax('y',.2)@R[:,b]
    add('slump',R,D_[1][:n]*h0,12)
    rows=0; meta={}; qs=[];ps=[]
    for k,(R,p,d) in clips.items():
        yaw=np.degrees(np.arctan2(*(R[:,3]@np.array([0,0,1.]))[:, :2].mean(0))); meta[k]=[rows,len(R),round(float(d),3)]; rows+=len(R); qs.append(quat(C@R@C.T)); ps.append(p@C.T)
    out[g]=(meta,np.concatenate(qs),np.concatenate(ps)); print(g,rows,{k:v[2] for k,v in meta.items()})
assert out['f'][0].keys()==out['m'][0].keys()
np.savez('clips.npz',fq=out['f'][1],fp=out['f'][2],mq=out['m'][1],mp=out['m'][2]); json.dump({g:out[g][0] for g in 'fm'},open('clips.json','w'))
