"""Lighting validation uses re-imported shipped GLB geometry."""
import bpy,sys
from mathutils import Vector
from pathlib import Path
HERE=Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
def place(name,x):
 bpy.ops.import_scene.gltf(filepath=str(HERE/(name+'.glb')))
 o=bpy.data.objects.get(name.capitalize());o.location.x=x;return o
a=place('bubu',-.57);b=place('dudu',.57)
a.rotation_euler.z=-.08;b.rotation_euler.z=.14
for n in ['Bubu','Dudu']:
 o=bpy.data.objects[n]
 world=[q.matrix_world@Vector(c) for q in o.children_recursive if q.type=='MESH' for c in q.bound_box]
 print('BOUNDS',n,'xyz',[round(min(v[i] for v in world),3) for i in range(3)],[round(max(v[i] for v in world),3) for i in range(3)])
bpy.ops.object.camera_add(location=(.06,-4.8,2.07))
o=bpy.context.object;o.rotation_euler=(Vector((0,0,.57))-o.location).to_track_quat('-Z','Y').to_euler();o.data.type='ORTHO';o.data.ortho_scale=2.92;scene.camera=o
def area(name,pos,energy,size,shade):
 bpy.ops.object.light_add(type='AREA',location=pos)
 o=bpy.context.object;o.name=name;o.data.energy=energy;o.data.shape='DISK';o.data.size=size;o.data.color=shade
 o.rotation_euler=(Vector((0,0,.5))-o.location).to_track_quat('-Z','Y').to_euler()
area('Key',(-2.1,-3.4,4.7),620,4.0,(1,.94,.87))
area('Soft near-camera fill',(1.7,-2.8,2.2),285,3.7,(.91,.96,1))
area('Back sun',(0,2.7,3.5),430,3.0,(1,.93,.81))
m=bpy.data.materials.new('StudioGround');m.diffuse_color=(.76,.60,.44,1);m.use_nodes=True;m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=m.diffuse_color
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.01));bpy.context.object.data.materials.append(m)
if not scene.world:scene.world=bpy.data.worlds.new('Studio World')
scene.world.use_nodes=True;scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.82,.90,1,1);scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.26
engine_ids=set(x.identifier for x in scene.render.bl_rna.properties['engine'].enum_items)
scene.render.engine='BLENDER_EEVEE' if 'BLENDER_EEVEE' in engine_ids else ('BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in engine_ids else 'BLENDER_WORKBENCH')

scene.view_settings.view_transform='Standard'
scene.render.engine='BLENDER_WORKBENCH'
scene.display.shading.light='STUDIO'; scene.display.shading.color_type='MATERIAL'
scene.display.shading.show_shadows=True;scene.display.shading.show_cavity=False
scene.render.resolution_x=480; scene.render.resolution_y=290
scene.render.resolution_percentage=100
pivots=[]
for obj in (a,b):
 pivot=bpy.data.objects.new('Turntable',None);bpy.context.collection.objects.link(pivot);pivot.location.x=obj.location.x;obj.parent=pivot
 # The GLB walk clip includes root transforms. Freeze it for silhouette inspection.
 for n in [obj,*obj.children_recursive]:
  if n.animation_data:n.animation_data_clear()
 obj.location.x=0;obj.rotation_euler.z=0;pivots.append(pivot)
for angle,label in [(0,'front'),(-.72,'quarter'),(-1.5707963,'profile')]:
 pivots[0].rotation_euler.z=angle;pivots[1].rotation_euler.z=angle
 cam=scene.camera; cam.location=(0,-5,.86)
 cam.rotation_euler=(Vector((0,0,.66))-cam.location).to_track_quat('-Z','Y').to_euler()
 scene.render.filepath=str(HERE/('studio-'+label+'.png'))
 bpy.ops.render.render(write_still=True)
