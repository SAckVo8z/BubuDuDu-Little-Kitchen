"""Little Kitchen dining table. Only writes table-two-seat.glb; Blender Z-up."""
from pathlib import Path
import math
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
root=bpy.data.objects.new('Little Kitchen dining table and two chairs',None)
bpy.context.collection.objects.link(root)
palette={
 'Honey oak':'DEAA63','Maple apron':'F2CB8E','Toasted oak':'A97040','Dark end grain':'935C39',
 'Mint upholstery':'76C4AA','Sage piping':'428E79','Pale mint buttons':'A6DBC2',
 'Oak grain':'C59558','Oak glint':'E8B974','Warm joint':'AD7245'
}
def material(name):
 m=bpy.data.materials.get('Dining.'+name)
 if m:return m
 rgb=[int(palette[name][i:i+2],16)/255 for i in (0,2,4)]
 rgba=tuple((c/12.92 if c<.04045 else ((c+.055)/1.055)**2.4) for c in rgb)+(1,)
 m=bpy.data.materials.new('Dining.'+name);m.diffuse_color=rgba;m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=rgba
 p.inputs['Roughness'].default_value=.82 if 'upholstery' in name else .67
 return m
def finish(o,name,color):
 o.name=name;o.parent=root;o.data.materials.append(material(color))
 return o
def rounded(name,pos,w,d,h,r,color,bevel=.008):
 # Rounded plan-view silhouette, independent of the thinner edge bevel.
 x,y,z=pos;verts=[]
 for ht in (-h/2,h/2):
  for sx,sy,a in [(1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)]:
   for k in range(5):
    t=math.radians(a+k*22.5)
    verts.append((sx*(w/2-r)+math.cos(t)*r,sy*(d/2-r)+math.sin(t)*r,ht))
 n=len(verts)//2
 faces=[tuple(range(n-1,-1,-1)),tuple(range(n,n*2))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
 o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);o.location=pos
 finish(o,name,color)
 if bevel:
  md=o.modifiers.new('Soft hand-rounded edge','BEVEL');md.width=bevel;md.segments=2
  o.modifiers.new('Smooth shading normals','WEIGHTED_NORMAL')
 return o
def rod(name,a,b,r1,r2,color):
 a,b=Vector(a),Vector(b);axis=b-a
 bpy.ops.mesh.primitive_cone_add(vertices=14,radius1=r1,radius2=r2,depth=axis.length,location=(a+b)*.5)
 o=finish(bpy.context.object,name,color);o.rotation_mode='QUATERNION';o.rotation_quaternion=axis.to_track_quat('Z','Y')
 for poly in o.data.polygons:poly.use_smooth=len(poly.vertices)==4
 return o
def grain(name,pts,r,color):
 cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=0;cu.resolution_u=6
 sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
 for bp,p in zip(sp.bezier_points,pts):
  bp.co=p;bp.handle_left_type='AUTO';bp.handle_right_type='AUTO'
 o=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(o);finish(o,name,color)
 return o

for sx in [-1,1]:
 for sy in [-1,1]:
  rod('Splayed oak table leg',(sx*.445,sy*.267,.025),(sx*.400,sy*.232,.605),.037,.054,'Toasted oak')
  rounded('Rounded table foot',(sx*.445,sy*.267,.020),.080,.080,.040,.027,'Dark end grain',.008)
rounded('Light maple table apron',(0,0,.577),1.035,.665,.117,.133,'Maple apron',.016)
rounded('Toasted edge band',(0,0,.631),1.157,.778,.056,.157,'Toasted oak',.011)
rounded('Rounded honey oak tabletop',(0,0,.665),1.192,.824,.084,.162,'Honey oak',.012)
for row,dx in [(-.270,.01),(-.192,-.075),(-.086,.049),(.037,-.028),(.157,.068),(.266,-.045)]:
 grain('Curved oak growth line',[(x+dx,row+dy,.7075) for x,dy in [(-.38,0),(-.21,.008),(-.09,.019),(.11,.017),(.29,.006),(.39,0)]],.0024,'Oak grain')
for row,dx in [(-.222,.19),(-.011,-.21),(.219,.18)]:
 grain('Soft oak grain glint',[(dx-.123,row,.7076),(dx-.048,row+.009,.7076),(dx+.050,row+.008,.7076),(dx+.102,row,.7076)],.0030,'Oak glint')
for side in [-1,1]:
 y=.620*side
 for sx in [-1,1]:
  for sy in [-1,1]:
   rod('Splayed chair leg',(sx*.163,y+sy*.119,.020),(sx*.141,y+sy*.100,.337),.025,.036,'Toasted oak')
  rod('Curved backrest support',(sx*.145,y+.110*side,.300),(sx*.164,y+.160*side,.661),.025,.035,'Toasted oak')
 for sy in [-1,1]:
  rounded('Chair side stretcher',(0,y+sy*.094,.133),.298,.047,.038,.017,'Warm joint',.006)
 rounded('Visible honey oak seat shell',(0,y,.337),.425,.329,.086,.087,'Maple apron',.012)
 rounded('Sage welt edge',(0,y,.375),.397,.306,.028,.084,'Sage piping',.006)
 rounded('Mint chair seat cushion',(0,y,.379),.384,.291,.030,.084,'Mint upholstery',.008)
 rounded('Curved honey oak chair back',(0,y+.171*side,.612),.429,.087,.188,.043,'Maple apron',.013)
 rounded('Sage chair back piping',(0,y+.128*side,.613),.365,.047,.138,.023,'Sage piping',.007)
 rounded('Mint chair back pillow',(0,y+.109*side,.613),.341,.046,.118,.022,'Mint upholstery',.010)
 for x in [-.075,.075]:
  bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=6,radius=1,location=(x,y+.082*side,.616))
  o=finish(bpy.context.object,'Button tuft','Pale mint buttons');o.scale=(.018,.008,.017)
  for poly in o.data.polygons:poly.use_smooth=True

for o in bpy.context.selected_objects:o.select_set(False)
root.select_set(True)
for o in root.children:o.select_set(True)
bpy.context.view_layer.objects.active=root
output=Path(__file__).resolve().parents[2]/'public'/'models'/'table-two-seat.glb'
temp=output.with_name('.'+output.name)
bpy.ops.export_scene.gltf(filepath=str(temp),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_apply=True,export_cameras=False,export_lights=False)
with temp.open('rb') as f:
 if f.read(4)!=b'glTF':raise RuntimeError('bad GLB')
temp.replace(output)
print(output)
