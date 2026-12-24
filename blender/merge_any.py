# Junta o personagem da Meshy e suas animacoes em um GLB leve: python3 blender/merge_hero.py
import bpy,os
W=os.environ.get('WHO','hero'); H=os.path.join(os.path.dirname(os.path.abspath(__file__)),W); OUT='hero' if W=='hero' else 'hero_'+W
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps=30
def imp(n):
  b=set(bpy.data.objects); a=set(bpy.data.actions); bpy.ops.import_scene.gltf(filepath=f'{H}/{n}.glb'); return [o for o in bpy.data.objects if o not in b],[x for x in bpy.data.actions if x not in a]
objs,_=imp('base'); arm=next(o for o in objs if o.type=='ARMATURE')
keep=set(objs); acts={}
for n in [x for x in ('idle','walk','run','jump','swim','slash','cheer','dead') if os.path.exists(f'{H}/{x}.glb')]:
  o,a=imp(n); act=max(a,key=lambda x:x.frame_range[1]); act.name=n; act.use_fake_user=True; acts[n]=act; print(n,[round(x) for x in act.frame_range])
  for x in o: bpy.data.objects.remove(x)
  for x in a:
    if x is not act: bpy.data.actions.remove(x)
ad=arm.animation_data_create(); ad.action=None
for t in list(ad.nla_tracks): ad.nla_tracks.remove(t)
for n,a in acts.items():
  t=ad.nla_tracks.new(); t.name=n; s=t.strips.new(n,1,a)
  if hasattr(s,'action_slot') and not s.action_slot and a.slots: s.action_slot=a.slots[0]
for i in bpy.data.images:
  if i.size[0]>1024: i.scale(1024,1024)
for o in list(bpy.data.objects):
  if o.type=='MESH':
    if not any(m.type=='ARMATURE' for m in o.modifiers): bpy.data.objects.remove(o); continue
    print(o.name,len(o.data.polygons),[round(x,2) for x in o.dimensions],o.parent)
print([b.name for b in arm.data.bones])
bpy.ops.export_scene.gltf(filepath=f'{H}/../../src/assets/'+OUT+'.glb',export_format='GLB',export_animation_mode='NLA_TRACKS',export_image_format='JPEG',export_jpeg_quality=82,export_yup=True,export_tangents=False,export_force_sampling=True,export_frame_step=2)
# textura separada: carrega como imagem comum em qualquer pagina
img=next(i for i in bpy.data.images if i.size[0]>0); img.filepath_raw=f'{H}/../../src/assets/'+OUT+'.jpg'; img.file_format='JPEG'; img.save(quality=84)
bpy.ops.export_scene.gltf(filepath=f'{H}/../../src/assets/'+OUT+'.glb',export_format='GLB',export_animation_mode='NLA_TRACKS',export_image_format='NONE',export_yup=True,export_force_sampling=True,export_frame_step=2)
bpy.ops.wm.save_as_mainfile(filepath=f'{H}/../'+OUT+'.blend')
