# Navio pirata da Meshy em um GLB leve (textura 1024 JPEG): python3 blender/merge_ship.py
import bpy,os
H=os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=f'{H}/ship/base.glb')
for i in bpy.data.images:
  if i.size[0]>1024: i.scale(1024,1024)
for m in bpy.data.materials:
  if m.use_nodes:
    for n in m.node_tree.nodes:
      if n.type=='BSDF_PRINCIPLED':
        for k in ('Metallic','Roughness'):
          s=n.inputs.get(k)
          if s and s.is_linked:
            for l in list(s.links): m.node_tree.links.remove(l)
        n.inputs['Metallic'].default_value=0; n.inputs['Roughness'].default_value=.8
        nm=n.inputs.get('Normal')
        if nm and nm.is_linked:
          for l in list(nm.links): m.node_tree.links.remove(l)
for o in bpy.data.objects:
  if o.type=='MESH': print(o.name,len(o.data.polygons),[round(x,2) for x in o.dimensions])
bpy.ops.export_scene.gltf(filepath=f'{H}/../src/assets/ship.glb',export_format='GLB',export_image_format='JPEG',export_jpeg_quality=80,export_yup=True,export_tangents=False)
