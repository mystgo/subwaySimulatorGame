import numpy as np,os,json,glob,sys
from PIL import Image,ImageFilter
OUT='/home/user/korea-rail-sim/assets/'; rs=np.random.RandomState(3)
def sv(a,n,q=82): Image.fromarray((np.clip(a,0,1)*255).round().astype('u1')).save(OUT+n+'.webp',quality=q,method=6); print(n,os.path.getsize(OUT+n+'.webp')//1024,'KB')
def res(f,s): return np.asarray(Image.open(f).convert('RGB').resize((s,s),Image.LANCZOS),'f')/255
def blur(a,r): # 이어지는 흐림
    f=np.fft.rfft2(a);h,w=a.shape;y=np.fft.fftfreq(h)[:,None];x=np.fft.rfftfreq(w)[None];return np.fft.irfft2(f*np.exp(-2*(np.pi*r)**2*(x*x+y*y)),a.shape)
def nz(s,r): a=blur(rs.randn(s,s),r); return a/a.std()
def nm(h,k): dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k; n=np.dstack([-dx,dy,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2,keepdims=True); return n*.5+.5
what=sys.argv[1:]
if 'tex' in what:
    # 사진 질감: 평균 밝기를 맞춰 정점색과 곱하기 좋게
    def photo(src,n,s=1024,sat=1,lum=.62,ns=512,con=1):
        c=res(f'tex/{src}_Color.jpg',s)**2.2; m=c.mean((0,1)); g=c.mean(2,keepdims=True); c=g+(c-g)*sat; c=c/c.mean((0,1),keepdims=True)*(m*sat+m.mean()*(1-sat)); L=blur(g[...,0],s/14)[...,None]; c=c*(L.mean()/L)**.6; c=c/c.mean()*lum; c=lum*(c/lum)**con
        sv(np.clip(c,0,1)**(1/2.2),n+'_c',78); sv(res(f'tex/{src}_NormalGL.jpg',ns),n+'_n',84)
    photo('Concrete012','conc',lum=.6,sat=.35,con=1.2); photo('Grass004','grass',lum=.5,sat=1); photo('Ground037','ground',lum=.5,sat=.8); photo('Asphalt021','asph',s=512,sat=.5,lum=.55); photo('Metal063','metal',s=512,sat=.3,lum=.7,ns=256)
    s=1024; y,x=np.mgrid[0:s,0:s]
    # 승강장 바닥: 60cm 화강석 4×4, 반광
    def tiles(n,gw,base,spk,var,hue=0):
        t=s/n; gx=np.minimum(x%t,t-x%t);gy=np.minimum(y%t,t-y%t);g=np.clip((np.minimum(gx,gy)-gw)/1.5,0,1); id=(y//t).astype(int)*n+(x//t).astype(int); v=rs.rand(n*n)[id]; sp=nz(s,.7)*.6+nz(s,2)*.5+nz(s,5)*.3; c=base+(v-.5)*var+sp*spk; st=nz(s,60)*.012; c=np.dstack([c+hue*(v-.5)+st,c+st,c-hue*(v-.5)*.5+st]); c=c*g[...,None]+(np.array([.36,.35,.34]))*(1-g[...,None]); return c,g,v
    c,g,v=tiles(4,1.6,.74,.045,.05,.02); sv(c,'floor_c',80); h=g*1.0+blur(rs.randn(s,s),3)*.6; r=np.clip(.30+nz(s,30)*.05+nz(s,4)*.02+(1-g)*.5,0,1); n=nm(h,.9); n[...,2]=r; sv(n[::2,::2],'floor_n',88) # B=거칠기
    c,g,v=tiles(8,1.4,.86,.008,.05); c=np.where(g[...,None]<1,.62+(c-.62)*g[...,None],c); sv(c[::2,::2],'tile_c',82); t=s/8; hx=np.clip(np.minimum(np.minimum(x%t,t-x%t),np.minimum(y%t,t-y%t))/7,0,1); tilt=((v-.5)*(x%t)/t+(rs.rand(64)[((y//t)*8+(x//t)).astype(int)]-.5)*(y%t)/t)*1.4; n=nm(np.sqrt(hx)*3+tilt,.7); n[...,2]=np.clip(.14+(1-g)*.6,0,1); sv(n[::2,::2],'tile_n',90)
    # 점자블록: 30cm 한 장에 점 6×6 / 선 4줄 → 2장(점, 선) 가로 배치
    s2=512; yy,xx=np.mgrid[0:s2,0:s2]; u=xx/(s2/2); H=np.zeros((s2,s2)); t=s2/2
    px=(xx%t)/t*6%1-.5; py=(yy%t)/t*6%1-.5; H=np.clip((.33-np.hypot(px,py))*7,0,1); e=np.minimum(np.minimum(xx%t,t-xx%t),np.minimum(yy%t,t-yy%t)); H=H-(e<2.5)*.8; w=nz(s2,.8)*.02+nz(s2,40)*.03; ao=1-np.clip(blur(H,5)-H,0,1)*.5; sv(np.dstack([.93+w,.70+w,.10+w*.5])*ao[...,None],'tact_c',84); n=nm(H*5,.8); n[...,2]=.55; sv(n,'tact_n',90)
    # 스테인리스 결
    b=np.asarray(Image.fromarray(((rs.rand(512,512))*255).astype('u1')).resize((512,512)),'f')/255; f=np.fft.rfft2(b); X=np.fft.rfftfreq(512)[None]; Yf=np.fft.fftfreq(512)[:,None]; st=np.fft.irfft2(f*np.exp(-(X*70)**2)*(1-np.exp(-(Yf*30)**2)),(512,512)); st/=st.std(); sv(np.dstack([.86+st*.03]*3),'steel_c',80)
if 'fac' in what:
    for k in ('apt','office','villa','shop'):
        c=res(f'bk/{k}_c.png',1024); 
        if k=='apt': d=c.max(2)<.045; c[d]=[.84,.82,.78]
        st=nz(1024,1)*.012+nz(1024,30)*.012; c=c*(1+st[...,None]); sv(c,'f_'+k+'_c',80); m=res(f'bk/{k}_m.png',512); sv(np.dstack([m[...,0],m[...,1],np.zeros((512,512))]),'f_'+k+'_m',90)
if 'bal' in what:
    c=res('bk/ballast_c.png',1024)**2.2; c=c/c.mean()*.34; sv(np.clip(c,0,1)**(1/2.2),'ballast_c',76); sv(res('bk/ballast_n.png',1024),'ballast_n',80)
if 'tree' in what:
    K=['oak','ash','gink','yel','pine','pine2','bush']; s=320; C=np.zeros((len(K)*s,4*s,4),'f');N=np.zeros((len(K)*s//2,2*s,3),'f')
    for i,k in enumerate(K):
        for j in range(4):
            j0=j
            while not os.path.exists(f'bk/t_{k}_n{j0}.png'): j0-=1
            a=Image.open(f'bk/t_{k}_c{j0}.png').convert('RGBA'); A=np.asarray(a,'f')/255; al=A[...,3:]; rgb=A[...,:3]**2.2; q=al[...,0]>.5; tgt={'yel':.34,'gink':.22,'pine':.115,'pine2':.10}.get(k,.17); rgb=rgb*tgt/rgb[q].mean(); 
            if k=='gink': rgb*=np.array([.75,1.05,.6])
            if k=='yel': rgb*=np.array([1.35,1.0,.35])
            # 투명 부분에 잎 색을 번지게 해 테두리 방지
            w=q[...,None].astype('f'); num=rgb*w; den=w.copy()
            for r in (1,3,8,25):
                bl=np.dstack([blur(num[...,z],r) for z in range(3)]); bw=blur(den[...,0],r)[...,None]; fill=bl/np.maximum(bw,1e-4); rgb=np.where((den>.5)|(bw<1e-3),rgb,fill); den=np.maximum(den,(bw>1e-3))
                num=rgb*den
            out=np.dstack([np.clip(rgb,0,1)**(1/2.2),al]); C[i*s:(i+1)*s,j*s:(j+1)*s]=np.asarray(Image.fromarray((out*255).round().clip(0,255).astype('u1')).resize((s,s),Image.LANCZOS),'f')/255
            b=np.asarray(Image.open(f'bk/t_{k}_n{j0}.png').convert('RGBA').resize((s//2,s//2),Image.BOX),'f')/255; N[i*s//2:(i+1)*s//2,j*s//2:(j+1)*s//2]=np.where(b[...,3:]>.3,b[...,:3]/np.maximum(b[...,3:],.3),[.5,.6,.9])
    Image.fromarray((C*255).round().astype('u1')).save(OUT+'trees_c.webp',quality=82,method=6,exact=True); print('trees',os.path.getsize(OUT+'trees_c.webp')//1024); sv(N,'trees_n',82)
if 'ppl' in what:
    H=[];b=b''
    for f in sorted(glob.glob('ppl/*.json')):
        j=json.load(open(f)); d=open(f[:-5]+'.bin','rb').read(); d+=b'\0'*(-len(d)%4); j['o']=len(b); b+=d; k=len(H); j['n']='p%d'%k; H.append(j); open(OUT+'p%d.webp'%k,'wb').write(open(f[:-5]+'.webp','rb').read())
    open(OUT+'people.bin','wb').write(b); json.dump(H,open(OUT+'people.json','w'),separators=(',',':')); print('people',len(b)//1024,len(H))
