import bpy,sys,os,json,struct,numpy as np
from mathutils import Matrix
from PIL import Image
name=sys.argv[sys.argv.index('--')+1]; LOD=int(os.environ.get('TRI','4200')); OUT='ppl/' if LOD>2000 else 'ppl_lo/'; os.makedirs(OUT,exist_ok=True); g='f' if 'Female' in name else 'm'
B=['Pelvis','Spine','Spine1','Spine2','Neck','Head','L Clavicle','L UpperArm','L Forearm','L Hand','L Finger1','R Clavicle','R UpperArm','R Forearm','R Hand','R Finger1','L Thigh','L Calf','L Foot','L Toe0','R Thigh','R Calf','R Foot','R Toe0']
PAR=[-1,0,1,2,3,4,3,6,7,8,9,3,11,12,13,14,0,16,17,18,0,20,21,22]
def load(f): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath='rb/'+f)
def arm(): return next(o for o in bpy.data.objects if o.type=='ARMATURE')
CL=[('walk',f'{g}_walk_neutral',16,1,33),('idle',f'{g}_idle_neutral_01',20,1,351),('look',f'{g}_idle_look_around_01',20,1,None),('phone',f'{g}_cell_phone_textmessage',20,.25,.75),('sit',f'{g}_sit_chair_idle_neutral_01',2,1,40)]
anim={}
for k,f,n,a,b in CL:
    load(f+'.max.fbx'); A=arm(); S=bpy.context.scene; act=[x for x in bpy.data.actions if x.name.startswith('Bip01|')][0]; f0,f1=act.frame_range
    if b is None: b=f1
    if a<1: a,b=f0+(f1-f0)*a,f0+(f1-f0)*b
    fr=[]
    for i in range(n):
        t=a+(b-a)*i/n; S.frame_set(int(t),subframe=t%1); W=A.matrix_world
        fr.append([np.array((W@A.pose.bones['Bip01 '+q].matrix)) for q in B])
    anim[k]=(np.array(fr),(b-a)/30)
load(name+'.fbx'); A=arm(); W=A.matrix_world; rest=np.array([np.array(W@A.data.bones['Bip01 '+q].matrix_local) for q in B])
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
clips={};rows=[]
for k,(F,dur) in anim.items():
    clips[k]=[len(rows),len(F),round(dur,3)]; sc=rest[0][2,3]/anim['idle'][0][0][0][2,3]; base=F[:,0,:3,3].mean(0)
    for fr in F:
        T=[];row=[]
        for i,p in enumerate(PAR):
            t=np.eye(4); t[:3,:3]=rot(fr[i])
            if p<0: q=fr[0][:3,3]; t[:3,3]=[(q[0]-(q[0] if k=='walk' else base[0]))*sc,(q[1]-(q[1] if k=='walk' else base[1]))*sc,q[2]*sc]
            else: t[:3,3]=(T[p]@np.append(off[i],1))[:3]
            T.append(t); row.append((t@ri[i])[:3])
        rows.append(row)
R=np.array(rows)
# Blender(z위, -y앞) → three(y위, +z앞): (x,z,-y)
C=np.array([[1,0,0],[0,0,1],[0,-1,0]],float); P=np.array(P)@C.T; Nn=np.array(Nn)@C.T; R4=np.zeros_like(R); R4[...,:3]=C@R[...,:3]@C.T; R4[...,3]=R[...,3]@C.T
buf=b''.join([(P/2.4*32767).round().astype('<i2').tobytes(),(np.array(U)*65535).round().astype('<u2').tobytes(),(Nn*127).round().astype('i1').tobytes(),np.array(J,'u1').tobytes(),np.array(Wt).clip(0,255).astype('u1').tobytes()])
buf+=b'\0'*(-len(buf)%2)+np.array(I,'<u2').tobytes()+(R4/2.4*32767).round().clip(-32767,32767).astype('<i2').tobytes()
open(OUT+name+'.bin','wb').write(buf); json.dump({'n':name,'g':g,'v':len(P),'i':len(I),'sol':nsol,'rows':len(rows),'clips':clips,'len':len(buf)},open(OUT+name+'.json','w'))
im=Image.new('RGBA',(1152,768),(128,110,100,255))
for s,k in ((0,'body'),(1,'head'),(2,'opacity')):
    f=[q for q in pre if k in q]
    if not f: print('no',k); continue
    t=Image.open('rb/'+f[0]); t=t.convert('RGBA') if s==2 else t.convert('RGB').convert('RGBA'); x,y,w,h=RECT[s]; im.paste(t.resize((w,h),Image.LANCZOS),(x,y))
im.save(OUT+name+'.webp',quality=84,method=6)
print('OK',name,tris,len(I)//3,len(P),len(buf),os.path.getsize(OUT+name+'.webp'),clips,R4[...,1,3].min(),P.min(0),P.max(0))
