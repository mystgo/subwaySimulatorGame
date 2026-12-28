# 동작 원본 → 뼈의 세계 회전. blender -- m|f 몫
import bpy,sys,os,numpy as np
from mathutils import Matrix
a=sys.argv[sys.argv.index('--')+1:]; g=a[0]; part=int(a[1]); os.makedirs('anim',exist_ok=True)
B=['Pelvis','Spine','Spine1','Spine2','Neck','Head','L Clavicle','L UpperArm','L Forearm','L Hand','L Finger1','R Clavicle','R UpperArm','R Forearm','R Hand','R Finger1','L Thigh','L Calf','L Foot','L Toe0','R Thigh','R Calf','R Foot','R Toe0']
F=['walk_neutral','idle_neutral_01','idle_look_around_01','cell_phone_textmessage','sit_chair_idle_neutral_01','run_neutral','gestic_talk_neutral_01','gestic_listen_neutral_01','gestic_shrug_01','gestic_listen_sad_01','cell_phone_talk_01','idle_waiting_01','idle_yawn_01','idle_scratch_head_01','gestic_presentation_right_01','sit_chair_idle_look_around','sit_chair_idle_waiting_01','sit_chair_idle_touch_face','sit_chair_idle_yawn','sit_chair_idle_relaxed_01']
for f in F[part::2]:
    if not os.path.exists(f'rb/{g}_{f}.max.fbx'): print('없음',g,f); continue
    if os.path.exists(f'anim/{g}_{f}.npy'): continue
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f'rb/{g}_{f}.max.fbx'); A=next(o for o in bpy.data.objects if o.type=='ARMATURE'); S=bpy.context.scene
    act=[x for x in bpy.data.actions if x.name.startswith('Bip01|')][0]; f0,f1=map(int,act.frame_range); st=1 if f1-f0<80 else 2; R=[]
    for t in range(f0,f1+1,st): S.frame_set(t); R.append([np.array(A.matrix_world@A.pose.bones['Bip01 '+q].matrix) for q in B])
    np.save(f'anim/{g}_{f}.npy',np.array(R,'f4')); print('ANIM',g,f,f0,f1,st,flush=True)
