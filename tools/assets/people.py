import bpy,sys,os,json,struct,numpy as np
from mathutils import Matrix
from PIL import Image
name=sys.argv[sys.argv.index('--')+1]; LOD=int(os.environ.get('TRI','4200')); OUT='ppl2/' if LOD>2000 else 'ppl2_lo/'; os.makedirs(OUT,exist_ok=True); SRC={'Crew_Female':'Business_Female_03','Crew_Male':'Pilot_Male_01'}.get(name,name); g='f' if 'Female' in name else 'm'
B=['Pelvis','Spine','Spine1','Spine2','Neck','Head','L Clavicle','L UpperArm','L Forearm','L Hand','L Finger1','R Clavicle','R UpperArm','R Forearm','R Hand','R Finger1','L Thigh','L Calf','L Foot','L Toe0','R Thigh','R Calf','R Foot','R Toe0']
PAR=[-1,0,1,2,3,4,3,6,7,8,9,3,11,12,13,14,0,16,17,18,0,20,21,22]
def load(f): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath='rb/'+f)
def arm(): return next(o for o in bpy.data.objects if o.type=='ARMATURE')
load(SRC+'.fbx'); A=arm(); W=A.matrix_world; rest=np.array([np.array(W@A.data.bones['Bip01 '+q].matrix_local) for q in B])
M=next(o for o in bpy.data.objects if o.type=='MESH'); bpy.context.view_layer.objects.active=M
# 뼈 합치기
def tgt(n):
    n=n.replace('Bip01 ','')
    if n in B: return B.index(n)
    for s in 'LR':
        if n.startswith(s+' Finger'): return B.index(s+(' Hand' if n.startswith(s+' Finger0') else ' Finger1'))
    return 5
vg={v.index:tgt(v.name) for v in M.vertex_groups}
# 감량: 얼굴은 남기고 몸은 줄인다
hd=[i for i,m in enumerate(M.data.materials) if 'body' not in m.name]; tris=sum(len(p.vertices)-2 for p in M.data.polygons)
G=M.vertex_groups.new(name='dec'); hv=set(v for p in M.data.polygons if p.material_index in hd for v in p.vertices)
G.add([v.index for v in M.data.vertices if v.index not in hv],1,'REPLACE'); G.add(list(hv),.35,'REPLACE')
m=M.modifiers.new('d','DECIMATE'); m.ratio=min(1,LOD/tris); m.vertex_group='dec'; m.use_collapse_triangulate=True
while M.modifiers[0].name!='d': bpy.ops.object.modifier_move_up(modifier='d')
bpy.ops.object.modifier_apply(modifier='d')
me=M.data; me.calc_loop_triangles(); uv=me.uv_layers[0].data; MW=M.matrix_world; N3=MW.to_3x3().normalized(); cn=me.corner_normals
pre=[f for f in os.listdir('rb') if f.endswith('_color.tga') and f[:4]==me.materials[0].name[:4]]
def atlas(out):
    im=Image.new('RGBA',(1152,768),(128,110,100,255))
    for s,k in ((0,'body'),(1,'head'),(2,'opacity')):
        f=[q for q in pre if k in q]
        if not f: continue
        t=Image.open('rb/'+f[0]); t=t.convert('RGBA') if s==2 else t.convert('RGB').convert('RGBA'); x,y,w,h={0:(0,0,768,768),1:(768,0,384,384),2:(768,384,384,384)}[s]; im.paste(t.resize((w,h),Image.LANCZOS),(x,y))
    im.save(out,quality=84,method=6)
if LOD>2000: atlas('ppl/'+name+'.webp')
def slot(n): return 0 if 'body' in n else 1 if 'head' in n else 2
sl=[slot(x.name) for x in me.materials]; RECT={0:(0,0,768,768),1:(768,0,384,384),2:(768,384,384,384)}
key={};P=[];Nn=[];U=[];J=[];Wt=[];I=[]; order=sorted(me.loop_triangles,key=lambda t:sl[t.material_index]); nsol=0
for t in order:
    s=sl[t.material_index]; x,y,w,h=RECT[s]
    if s<2: nsol+=3
    for l,v in zip(t.loops,t.vertices):
        u=uv[l].uv; a=(x+1+(u[0]%1.0000001)*(w-2))/1152; b=(y+1+(1-u[1]%1.0000001)*(h-2))/768; n=(N3@cn[l].vector).normalized(); k=(v,round(a,4),round(b,4),round(n.x,1),round(n.y,1),round(n.z,1))
        if k not in key:
            key[k]=len(P); V=me.vertices[v]; P.append(MW@V.co); Nn.append(n); U.append((a,b)); d={}
            for e in V.groups:
                if e.group in vg: d[vg[e.group]]=d.get(vg[e.group],0)+e.weight
            z=sorted(d.items(),key=lambda q:-q[1])[:4] or [(0,1)]; S=sum(q[1] for q in z); z+=[(0,0)]*(4-len(z)); ww=[round(q[1]/S*255) for q in z]; ww[0]+=255-sum(ww); J.append([q[0] for q in z]); Wt.append(ww)
        I.append(key[k])
# 동작: 세계 회전만 가져와 이 사람의 뼈 길이로 다시 세운다
def rot(m): r=m[:3,:3].copy(); return r/np.linalg.norm(r,axis=0)
ri=[np.linalg.inv(np.block([[rot(r),r[:3,3:4]],[np.zeros((1,3)),np.ones((1,1))]])) for r in rest]; off=[None if p<0 else (ri[p]@rest[i][:,3])[:3] for i,p in enumerate(PAR)]
C=np.array([[1,0,0],[0,0,1],[0,-1,0]],float); P=np.array(P)@C.T; Nn=np.array(Nn)@C.T
OFF=np.array([[0,0,0] if o is None else C@o for o in off]); RI=np.array([np.hstack([C@r[:3,:3]@C.T,(C@r[:3,3])[:,None]]) for r in ri]); H0=float(rest[0][2,3])
# 휴대폰: '휴대폰 보기' 자세에서 얼굴을 향하도록 오른손에 쥐여 준다. 25번째 뼈(24)에 묶어 다른 동작에서는 숨긴다
Z=np.load('clips.npz'); rs=json.load(open('clips.json'))[g]['phone'][0]+4; Q=Z[g+'q'][rs]; pp=Z[g+'p'][rs]*H0
def q2(q): w,x,y,z=q; return np.array([[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y)],[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],[2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)]])
T=[]
for i,p in enumerate(PAR): R_=q2(Q[i]); T.append((R_,pp if p<0 else T[p][0]@OFF[i]+T[p][1]))
hand,fing,head,lh=T[14][1],T[15][1],T[5][1]+np.array([0,.08,.08]),T[9][1]; print('손',hand.round(2),fing.round(2),'왼손',lh.round(2),'머리',head.round(2))
ce=hand+(fing-hand)*1.05; n=head-ce; n/=np.linalg.norm(n); ce=ce+n*.022; up=np.array([0,1.,0])-n*n[1]; up/=np.linalg.norm(up); rt=np.cross(up,n)
im=np.asarray(Image.open('ppl/'+(name if name[:4] not in ('Crew','Poli','Fire') else SRC if g=='f' else 'Business_Male_01')+'.webp').convert('RGBA'),float); L_=im[...,:3].sum(2)+(im[...,3]<250)*999; from numpy.lib.stride_tricks import sliding_window_view as sw; W_=sw(L_[4:760,4:760],(7,7))[::4,::4].mean((2,3)); yy,xx=np.unravel_index(W_.argmin(),W_.shape); pu=((xx*4+7.5)/1152,(yy*4+7.5)/768)
R_h,t_h=T[14]; M_=np.hstack([R_h@RI[14][:,:3],(R_h@RI[14][:,3]+t_h)[:,None]]); inv=np.linalg.inv(np.vstack([M_,[0,0,0,1]]))
for nn,u_,v_,d_,hu,hv in ((n,rt,up,.004,.036,.075),(-n,-rt,up,.004,.036,.075),(rt,up,n,.036,.075,.004),(-rt,-up,n,.036,.075,.004),(up,n,rt,.075,.004,.036),(-up,-n,rt,.075,.004,.036)):
    b0=len(P)
    for a_,b_ in ((-1,-1),(1,-1),(1,1),(-1,1)):
        w=ce+nn*d_+u_*a_*hu+v_*b_*hv; P=np.vstack([P,(inv@np.append(w,1))[:3]]); Nn=np.vstack([Nn,inv[:3,:3]@nn]); U.append(pu); J.append([24,0,0,0]); Wt.append([255,0,0,0])
    I+=[b0,b0+1,b0+2,b0,b0+2,b0+3]
buf=b''.join([(P/2.4*32767).round().astype('<i2').tobytes(),(np.array(U)*65535).round().astype('<u2').tobytes(),(Nn*127).round().astype('i1').tobytes(),np.array(J,'u1').tobytes(),np.array(Wt).clip(0,255).astype('u1').tobytes()])
buf+=b'\0'*(-len(buf)%2)+np.array(I,'<u2').tobytes()
open(OUT+name+'.bin','wb').write(buf); json.dump({'n':name,'g':g,'v':len(P),'i':len(I),'h0':H0,'off':OFF.round(5).tolist(),'ri':RI.round(5).tolist(),'len':len(buf)},open(OUT+name+'.json','w'))
if name[:4] not in ('Crew','Poli','Fire') or LOD<2000: print('OK',name,len(I)//3,len(P)); sys.exit()
im=Image.new('RGBA',(1152,768),(128,110,100,255))
for s,k in ((0,'body'),(1,'head'),(2,'opacity')):
    f=[q for q in pre if k in q]
    if not f: print('no',k); continue
    t=Image.open('rb/'+f[0]); t=t.convert('RGBA') if s==2 else t.convert('RGB').convert('RGBA'); x,y,w,h=RECT[s]; im.paste(t.resize((w,h),Image.LANCZOS),(x,y))
im.save(OUT+name+'.webp',quality=84,method=6)
print('OK',name,len(I)//3,len(P))
