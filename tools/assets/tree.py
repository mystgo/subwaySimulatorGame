import bpy,sys,json,math,os,numpy as np
from PIL import Image
k,src,leaf,sc,tint=sys.argv[sys.argv.index('--')+1:][:5]; tint=[float(x) for x in tint.split(',')]; o=json.load(open('ez/'+src+'.json')); A='ez/package/src/lib/assets/'
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
def mk(n,g,m):
    v=np.array(g['p']).reshape(-1,3)[:,[0,2,1]]*[1,-1,1]; f=np.array(g['i']).reshape(-1,3); me=bpy.data.meshes.new(n); me.from_pydata(v.tolist(),[],f.tolist()); u=np.array(g['u']).reshape(-1,2); l=me.uv_layers.new(); l.data.foreach_set('uv',u[f.ravel()].ravel()); me.materials.append(m); me.shade_smooth(); ob=bpy.data.objects.new(n,me); S.collection.objects.link(ob); return v
def mat(img,alpha,tint):
    m=bpy.data.materials.new('m'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear(); t=n.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(os.path.abspath(img)); d=n.new('ShaderNodeBsdfDiffuse'); o=n.new('ShaderNodeOutputMaterial'); mx=n.new('ShaderNodeVectorMath'); mx.operation='MULTIPLY'; mx.inputs[1].default_value=tint; l.new(t.outputs[0],mx.inputs[0]); l.new(mx.outputs[0],d.inputs[0]); out=d
    if alpha:
        tr=n.new('ShaderNodeBsdfTranslucent'); l.new(mx.outputs[0],tr.inputs[0]); a=n.new('ShaderNodeMixShader'); a.inputs[0].default_value=.35; l.new(d.outputs[0],a.inputs[1]); l.new(tr.outputs[0],a.inputs[2]); tp=n.new('ShaderNodeBsdfTransparent'); mt=n.new('ShaderNodeMath'); mt.operation='GREATER_THAN'; mt.inputs[1].default_value=.5; l.new(t.outputs[1],mt.inputs[0]); b=n.new('ShaderNodeMixShader'); l.new(mt.outputs[0],b.inputs[0]); l.new(tp.outputs[0],b.inputs[1]); l.new(a.outputs[0],b.inputs[2]); out=b; m['al']=1
    l.new(out.outputs[0],o.inputs[0]); return m
bk='pine' if 'pine' in src else 'oak'
vb=mk('b',o['b'],mat(A+f'bark/{bk}_color_1k.jpg',0,(.8,.75,.7))); vl=mk('l',o['l'],mat(A+f'leaves/{leaf}_color.png',1,tint))
v=np.concatenate([vb,vl]); r=np.abs(v[:,:2]).max(); H=v[:,2].max(); size=max(2*np.hypot(v[:,0],v[:,1]).max()*.98,H)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']; g=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-1; mr.inputs[2].default_value=1; mr.inputs[3].default_value=.35; mr.inputs[4].default_value=1.75; nt.links.new(g.outputs['Generated'],sp.inputs[0]); nt.links.new(sp.outputs[2],mr.inputs[0]); nt.links.new(mr.outputs[0],bg.inputs[1])
cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; cd.ortho_scale=size; cd.clip_end=9999; c=bpy.data.objects.new('c',cd); S.collection.objects.link(c); S.camera=c
S.render.engine='CYCLES'; S.cycles.samples=28; S.cycles.use_denoising=True; S.cycles.max_bounces=4; S.cycles.transparent_max_bounces=24; S.render.film_transparent=True; S.render.resolution_x=S.render.resolution_y=448; S.view_settings.view_transform='Standard'; S.render.image_settings.color_mode='RGBA'
def views(tag):
    for i in range(4):
        a=i*math.pi/2; c.location=(math.sin(a)*500,-math.cos(a)*500,size/2); c.rotation_euler=(math.pi/2,0,a); S.render.filepath=os.path.abspath(f'bk/t_{k}_{tag}{i}.png'); bpy.ops.render.render(write_still=True)
views('c')
S.cycles.samples=8; S.cycles.use_denoising=False; S.view_settings.view_transform='Raw'
for m in bpy.data.materials:
    n=m.node_tree.nodes; l=m.node_tree.links
    g=n.new('ShaderNodeNewGeometry'); vt=n.new('ShaderNodeVectorTransform'); vt.vector_type='NORMAL'; vt.convert_from='WORLD'; vt.convert_to='CAMERA'
    # 잎은 수관 바깥을 향하는 부드러운 법선을 섞는다
    if m.get('al'):
        s=n.new('ShaderNodeVectorMath'); s.operation='SUBTRACT'; s.inputs[1].default_value=(0,0,H*.45); l.new(g.outputs['Position'],s.inputs[0]); q=n.new('ShaderNodeVectorMath'); q.operation='NORMALIZE'; l.new(s.outputs[0],q.inputs[0]); ad=n.new('ShaderNodeVectorMath'); ad.operation='MULTIPLY_ADD'; ad.inputs[1].default_value=(.45,)*3; l.new(g.outputs['Normal'],ad.inputs[0]); l.new(q.outputs[0],ad.inputs[2]); q2=n.new('ShaderNodeVectorMath'); q2.operation='NORMALIZE'; l.new(ad.outputs[0],q2.inputs[0]); src2=q2.outputs[0]
    else: src2=g.outputs['Normal']
    l.new(src2,vt.inputs[0]); a=n.new('ShaderNodeVectorMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=(.5,.5,-.5); a.inputs[2].default_value=(.5,.5,.5); l.new(vt.outputs[0],a.inputs[0]); e=n.new('ShaderNodeEmission'); l.new(a.outputs[0],e.inputs[0]); o2=[x for x in n if x.type=='OUTPUT_MATERIAL'][0]
    if m.get('al'): b=o2.inputs[0].links[0].from_node; l.new(e.outputs[0],b.inputs[2])
    else: l.new(e.outputs[0],o2.inputs[0])
views('n'); print('DONE',k,'H/size',H/size)
