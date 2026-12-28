# 입체로 만든 뒤 정면에서 구워 색/법선/마스크로 저장
import bpy,sys,random,math,numpy as np
from mathutils import noise,Vector
from PIL import Image
kind=sys.argv[sys.argv.index('--')+1]; R=random.Random(7); bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
MATS={}
def mat(c,mask=0,rough=.8,tex=None):
    k=(tuple(c),mask,tex)
    if k in MATS: return MATS[k]
    m=bpy.data.materials.new('m%d_%s'%(len(MATS),mask)); m.use_nodes=True; n=m.node_tree.nodes; n.clear(); d=n.new('ShaderNodeBsdfDiffuse'); o=n.new('ShaderNodeOutputMaterial'); d.inputs[0].default_value=(*c,1); l=m.node_tree.links; l.new(d.outputs[0],o.inputs[0]); m['mask']=mask; m['c']=c
    if tex:
        g=n.new('ShaderNodeTexCoord'); t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=tex[0]; t.inputs['Detail'].default_value=8; mp=n.new('ShaderNodeMapRange'); mp.inputs[1].default_value=.3; mp.inputs[2].default_value=.7; mp.inputs[3].default_value=1-tex[1]; mp.inputs[4].default_value=1+tex[1]*.5; mx=n.new('ShaderNodeVectorMath'); mx.operation='SCALE'; mx.inputs[0].default_value=c; l.new(g.outputs['Object'],t.inputs['Vector']); l.new(t.outputs[0],mp.inputs[0]); l.new(mp.outputs[0],mx.inputs['Scale']); l.new(mx.outputs[0],d.inputs[0])
    MATS[k]=m; return m
BX={}
def box(x,y,w,h,z0,z1,m): BX.setdefault(m.name,(m,[]))[1].append((x,y,w,h,z0,z1)) # 왼아래 기준, z가 밖
def flush():
    for nm,(m,L) in BX.items():
        v=[];f=[]
        for x,y,w,h,a,b in L:
            i=len(v); v+=[(x,y,a),(x+w,y,a),(x+w,y+h,a),(x,y+h,a),(x,y,b),(x+w,y,b),(x+w,y+h,b),(x,y+h,b)]; f+=[(i+4,i+5,i+6,i+7),(i,i+1,i+5,i+4),(i+1,i+2,i+6,i+5),(i+2,i+3,i+7,i+6),(i+3,i,i+4,i+7)]
        me=bpy.data.meshes.new(nm); me.from_pydata(v,[],f); me.materials.append(m); S.collection.objects.link(bpy.data.objects.new(nm,me))
def lin(h): return tuple(((h>>s&255)/255)**2.2 for s in (16,8,0))
W=24.
def glass(x,y,w,h,z,curt=.45,frame=lin(0xe8e8e4),mul=1,ft=.06):
    r=R.random(); base=mat(lin(R.choice([0x27313a,0x2f3b44,0x1f282f,0x36434b])),1+int(r*6)); box(x,y,w,h,z-.02,z,base)
    if R.random()<curt: # 커튼, 블라인드는 유리 안쪽 색으로
        a=R.random()*.5+.2; c=mat(lin(R.choice([0x8f8b80,0xa39b8c,0x7f868a,0x988f84])),1+int(r*6),tex=None); sd=R.random()<.5
        if R.random()<.5: box(x,y+h*(1-a),w,h*a,z,z+.004,c)
        else: box(x if sd else x+w*(1-a),y,w*a,h,z,z+.004,c)
    F=mat(frame); 
    for i in range(mul+1): box(x+w*i/mul-ft/2,y,ft,h,z,z+.07,F)
    box(x,y-ft/2,w,ft,z,z+.07,F); box(x,y+h-ft/2,w,ft,z,z+.07,F)
if kind=='apt':
    wall=mat(lin(0xd9d4c8),0,tex=(1.2,.10)); band=mat(lin(0xeae7df),0,tex=(1.5,.06)); dk=mat(lin(0x8f8a80)); W2=lin(0xdedede)
    for u in range(2):
        for fl in range(8):
            X=u*12;Y=fl*3; box(X,Y,12,3,-1.4,-1.3,dk)
            box(X,Y+.28,.35,2.72,-1.4,0,wall); box(X+11.65,Y+.28,.35,2.72,-1.4,0,wall); box(X,Y,12,.28,-1.4,.06,band)
            box(X,Y+.28,12,.72,-.12,0,wall) # 난간벽
            glass(X+.4,Y+1.0,3.6,1.75,-.1,mul=3); glass(X+4.25,Y+1.0,4.6,1.75,-.1,mul=4); 
            box(X+4.0,Y,.25,3,-1.4,0,wall); box(X+8.85,Y,.3,3,-1.4,.05,wall)
            box(X+.35,Y+2.78,8.6,.22,-.5,0,wall)
            # 작은방 창과 실외기 칸
            box(X+9.15,Y,2.5,3,-.35,-.05,wall); glass(X+9.4,Y+1.15,1.4,1.3,-.03,mul=2)
            lv=mat(lin(0xb4b6b4))
            for q in range(9): box(X+10.95,Y+.9+q*.18,.6,.09,-.05,.02,lv)
            box(X+4.4,Y+.95,4.3,.05,0,.05,mat(lin(0xc7cac9)))
elif kind=='office':
    al=mat(lin(0xa9b0b3)); sp=mat(lin(0x3b4a54),9)
    for fl in range(8):
        for i in range(16):
            x=i*1.5;y=fl*3; g=R.random(); 
            box(x,y+.75,1.5,2.25,-.05,0,mat(lin(R.choice([0x31424d,0x2b3a45,0x3a4c57])),1+int((R.random() if i%4 else R.random())*6)))
            if R.random()<.35: a=R.random()*.8+.2; box(x,y+.75+2.25-a,1.5,a,0,.003,mat(lin(0x9da5a6),1+int(g*6)))
            box(x,y,1.5,.75,-.05,.01,sp); box(x-.035,y,.07,3,0,.16,al)
        box(0,fl*3-.04,24,.08,0,.12,al); box(0,fl*3+.72,24,.05,0,.1,al)
elif kind=='villa':
    mo=mat(lin(0x9a9288)); bw,bh=.24,.075; cols=[mat(lin(c)) for c in (0x9c5a40,0xa5644a,0x8d4f38,0xae7055,0x95583f)]
    wins=[]
    for fl in range(8):
        for i in range(4): X=i*6;Y=fl*3; wins+=[(X+.8,Y+.9,2.2,1.5),(X+4.0,Y+1.1,1.1,1.2)]
    def inw(x,y): return any(a-.02<x+bw and x<a+w+.02 and b-.02<y+bh and y<b+h+.02 for a,b,w,h in wins)
    for r in range(int(24/bh)):
        for c in range(100):
            x=c*bw+(r%2)*bw/2;y=r*bh
            if x+bw>24.01 or y%3<.22 or inw(x,y): continue
            box(x,y,bw,bh,-.3,-.012,mo); box(x+.006,y+.006,bw-.012,bh-.012,-.05,R.random()*.006,R.choice(cols))
    sl=mat(lin(0xcfc9bd),0,tex=(2,.12)); st=mat(lin(0xd4d6d4)); 
    for fl in range(8): box(0,fl*3,24,.22,-.1,.05,sl)
    for a,b,w,h in wins:
        glass(a,b,w,h,-.14,mul=2,frame=lin(0xf0f0ec),ft=.08); box(a-.06,b-.12,w+.12,.1,-.1,.09,sl); box(a-.05,b+h,w+.1,.12,-.1,.06,sl)
        if w>2:
            for q in range(12): box(a+q*w/11-.012,b-.02,.025,.75,.12,.145,st)
            box(a,b+.72,w,.04,.1,.16,st)
        elif R.random()<.7: u=mat(lin(0xdadbd6)); box(a+.1,b-.85,.85,.62,0,.34,u); box(a+.2,b-.78,.5,.48,.34,.345,mat(lin(0x777a78)))
    for i in range(4): box(i*6+5.6,0,.07,24,.0,.09,mat(lin(0xd8b23a)))
elif kind=='shop':
    tl=[mat(lin(c)) for c in (0xc9c7c0,0xc3c1ba,0xcfcdc7)]; gr=mat(lin(0x8a8882))
    for r in range(40):
        for c in range(40):
            x=c*.6;y=r*.6; f=y%3
            if .85<f+.3<2.65: continue
            box(x,y,.6,.6,-.4,-.01,gr); box(x+.008,y+.008,.584,.584,-.02,0,R.choice(tl))
    for fl in range(8):
        for i in range(8):
            x=i*3;y=fl*3; glass(x+.12,y+.62,2.76,1.75,-.16,curt=.55,mul=2,frame=lin(0x4d5356)); box(x-.12,y+.6,.24,1.8,-.2,0,tl[i%3])
            if R.random()<.28: c=lin(R.choice([0x2a63a8,0xb63328,0x2d7a4a,0xd6a021,0x5a3a80,0xe9e7e0])); box(x+.3,y+.75,2.4,R.choice([.35,.5,1.3]),-.155,-.15,mat(c,8))
        box(0,fl*3+.5,24,.12,-.1,.05,mat(lin(0xb9b7b0)))
elif kind=='ballast':
    W=1.6; cols=[mat(lin(c),0,tex=(30,.45)) for c in (0x9a9690,0x85817b,0xaaa59c,0x8f8577,0x77746f,0xa0917f)]
    protos=[]
    for q in range(26):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4,radius=1); o=bpy.context.object; pl=[(Vector([R.gauss(0,1) for _ in range(3)]).normalized(),.62+R.random()*.3) for _ in range(13)]; off=Vector([R.random()*99 for _ in range(3)])
        for v in o.data.vertices:
            d=v.co.normalized(); r=min([1]+[h/max(d.dot(n),1e-3) for n,h in pl if d.dot(n)>0]); v.co=d*(r+noise.noise(d*3+off)*.05+noise.noise(d*11+off)*.018)
        o.data.materials.append(R.choice(cols)); S.collection.objects.unlink(o); protos.append(o.data)
    n=3000
    for i in range(n):
        x,y=R.random()*W,R.random()*W; z=R.random()*.05-.055*(i<n*.3); s=.022+R.random()*.017; ro=[R.random()*6.3 for _ in range(3)]; sc=(s*(.8+R.random()*.6),s*(.8+R.random()*.3),s*(.6+R.random()*.3)); me=R.choice(protos)
        for dx in (0,-W,W):
            for dy in (0,-W,W):
                if -.06<x+dx<W+.06 and -.06<y+dy<W+.06: o=bpy.data.objects.new('s',me); o.location=(x+dx,y+dy,z); o.rotation_euler=ro; o.scale=sc; S.collection.objects.link(o)
    box(-1,-1,4,4,-.1,-.06,mat((.03,.027,.024)))
flush()
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1)
cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; cd.ortho_scale=W; co=bpy.data.objects.new('c',cd); co.location=(W/2,W/2,20); S.collection.objects.link(co); S.camera=co
S.render.engine='CYCLES'; S.cycles.samples=24; S.cycles.use_denoising=True; S.cycles.max_bounces=3; S.render.resolution_x=S.render.resolution_y=1024; S.view_settings.view_transform='Raw' if 0 else 'Standard'; S.render.image_settings.file_format='PNG'
S.render.filepath='//x' ; import os; P=os.path.abspath('bk/'+kind)
S.render.filepath=P+'_c.png'; bpy.ops.render.render(write_still=True)
# 법선과 마스크: 재질을 발광으로 바꿔 한 번 더
S.cycles.samples=16; S.cycles.use_denoising=False; S.view_settings.view_transform='Raw'; S.cycles.max_bounces=0
def redo(fn):
    for m in bpy.data.materials:
        n=m.node_tree.nodes; l=m.node_tree.links; o=[q for q in n if q.type=='OUTPUT_MATERIAL'][0]; e=n.new('ShaderNodeEmission'); fn(m,n,l,e); l.new(e.outputs[0],o.inputs[0])
def nrm(m,n,l,e):
    g=n.new('ShaderNodeNewGeometry'); a=n.new('ShaderNodeVectorMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=a.inputs[2].default_value=(.5,.5,.5); l.new(g.outputs['Normal'],a.inputs[0]); l.new(a.outputs[0],e.inputs[0])
S.render.image_settings.color_depth='16'
redo(nrm); S.render.filepath=P+'_n.png'; bpy.ops.render.render(write_still=True)
def msk(m,n,l,e): v=m.get('mask',0); e.inputs[0].default_value=(1 if v else 0,(v if v<8 else 0)/8,0,1)
redo(msk); S.cycles.samples=4; S.render.filepath=P+'_m.png'; bpy.ops.render.render(write_still=True)
print('DONE',kind)
