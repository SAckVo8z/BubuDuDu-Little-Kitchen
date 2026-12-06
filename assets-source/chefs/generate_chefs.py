"""Local Blender generator for Little Kitchen. Source graphics never embedded."""
import bpy, math, sys, json, struct
from mathutils import Vector
from pathlib import Path
HERE=Path(__file__).parent
C={}
def rgba(h):
 a=[int(h[i:i+2],16)/255 for i in (0,2,4)]
 return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in a)+(1,)
def mat(name,h,rough=.75):
 if name in C:return C[name]
 m=bpy.data.materials.new(name);m.diffuse_color=rgba(h);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=rgba(h);p.inputs['Roughness'].default_value=rough
 C[name]=m;return m
def assign(o,m):
 if m:o.data.materials.append(m)
 return o
def spow(v,p):return math.copysign(abs(v)**p,v)
def shape(n,pos,s,m,parent=None,pow=(1,1,1),segs=28,rings=18):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=segs,ring_count=rings)
 o=bpy.context.object;o.name=n;o.parent=parent;o.location=pos
 for v in o.data.vertices:
  for a in range(3):v.co[a]=spow(v.co[a],pow[a])*s[a]
 for f in o.data.polygons:f.use_smooth=True
 return assign(o,m)
def empty(n,pos=(0,0,0),parent=None):
 o=bpy.data.objects.new(n,None);bpy.context.collection.objects.link(o);o.parent=parent;o.location=pos
 return o
def mesh(n,vertices,faces,m,parent):
 me=bpy.data.meshes.new(n);me.from_pydata(vertices,[],faces);me.update()
 o=bpy.data.objects.new(n,me);bpy.context.collection.objects.link(o);o.parent=parent
 return assign(o,m)
def stroke(n,points,width,m,parent):
 cu=bpy.data.curves.new(n,'CURVE');cu.dimensions='3D';cu.resolution_u=8;cu.bevel_depth=width;cu.bevel_resolution=3
 sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(points)-1)
 for b,p in zip(sp.bezier_points,points):b.co=p;b.handle_left_type='AUTO';b.handle_right_type='AUTO'
 o=bpy.data.objects.new(n,cu);bpy.context.collection.objects.link(o);o.parent=parent
 return assign(o,m)
def select_tree(root):
 bpy.ops.object.select_all(action='DESELECT');root.select_set(True)
 for o in root.children_recursive:o.select_set(True)
 bpy.context.view_layer.objects.active=root
def export(root,name,animated=True):
 select_tree(root)
 supported=set(bpy.ops.export_scene.gltf.get_rna_type().properties.keys())
 kw=dict(filepath=str(HERE/(name+'.glb')),export_format='GLB',use_selection=True,export_yup=True,export_apply=True,export_animations=animated,export_cameras=False,export_lights=False)
 if animated:
  for k,v in dict(export_animation_mode='SCENE',export_anim_scene_split_object=False,export_frame_range=True).items():
   if k in supported:kw[k]=v
 bpy.ops.export_scene.gltf(**kw)
 if animated:
  p=HERE/(name+'.glb');b=p.read_bytes();jlen=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+jlen])
  for a in j.get('animations',[]):a["name"]="Walk"
  raw=json.dumps(j,separators=(',',':')).encode();raw+=b' '*(-len(raw)%4)
  rest=b[20+jlen:];tmp=p.with_suffix('.tmp')
  tmp.write_bytes(struct.pack('<4sII',b'glTF',2,20+len(raw)+len(rest))+struct.pack('<I4s',len(raw),b'JSON')+raw+rest)
  tmp.replace(p)
def apron(name,body):
 # Cloth hugs the same superellipsoid as the belly. Shallow relief keeps it
 # readable from the game camera, without taking space from the moving paws.
 bubu=name=='Bubu'
 fabric=mat(name+'.ApronCotton','E89197' if bubu else 'A4B879',.88)
 trim=mat(name+'.ApronBinding','AA5862' if bubu else '788D5E',.87)
 pocket=mat(name+'.ApronPocket','F4B0A8' if bubu else 'B8C8A0',.89)
 thread=mat(name+'.ApronThread','FCE5DA' if bubu else 'DAE2BE',.92)
 tie=mat(name+'.ApronTie','BE7880' if bubu else '90A46F',.89)
 group=empty('ChefApron',tuple(-v for v in body.location),body)
 def surface(x,z,gap=.009):
  q=max(.012,1-(abs(x)/.244)**(2/.96)-(abs(z-.287)/.225)**(2/.90))
  return x,.014-.218*q**(.96/2)-gap,z
 def panel(n,rows,m,gap=.009,cols=15):
  verts=[surface(w*t,z+curve*t*t,gap) for z,w,curve in rows for i in range(cols) for t in [-1+2*i/(cols-1)]]
  faces=[(i,i+1,i+cols+1,i+cols) for i in range((len(rows)-1)*cols) if i%cols!=cols-1]
  out=mesh(n,verts,faces,m,group)
  for f in out.data.polygons:f.use_smooth=True
  solid=out.modifiers.new('Cotton edge thickness','SOLIDIFY');solid.thickness=.0038
  # Exported with geometry modifiers, so the hem stays readable edge-on.
  return out
 def seam(n,points,m=trim,width=.0047,gap=.014):
  return stroke(n,[surface(x,z,gap) for x,z in points],width,m,group)
 rows=[(.139,.103,.008),(.150,.134,.006),(.181,.151,.004),(.226,.166,.002),(.273,.153,0),(.296,.124,0),(.316,.093,0),(.351,.080,-.004),(.363,.073,-.004)]
 panel('ApronBibFront',rows,fabric)
 for side in (-1,1):
  seam('ApronBoundEdge'+str(side),[(side*w,z+q) for z,w,q in rows],width=.0047)
 seam('ApronBoundHem',[(-.103,.147),(-.065,.141),(0,.139),(.065,.141),(.103,.147)])
 seam('ApronBibUpperBinding',[(-.073,.359),(0,.363),(.073,.359)],width=.0047)
 for side in (-1,1):
  seam('ApronNeckStrap'+str(side),[(side*.069,.356),(side*.077,.368),(side*.086,.391)],width=.009)
  seam('ApronWaistRibbon'+str(side),[(side*.128,.276),(side*.161,.269),(side*.170,.258)],tie,width=.011)
  seam('ApronPocketStitch'+str(side),[(side*.047,.171),(side*.051,.195),(side*.052,.224)],thread,width=.0018,gap=.016)
 panel('ApronRoundedPocket',[(.166,.044,.001),(.174,.050,.002),(.199,.055,.001),(.226,.056,0)],pocket,.012)
 seam('ApronPocketOpening',[(-.055,.225),(0,.228),(.055,.225)],trim,width=.0034,gap=.017)
 bx,by,bz=surface(-.150,.256,.017)
 shape('ApronSideKnot',(bx,by,bz),(.017,.014,.012),tie,group,(.85,.82,.80),14,9)
 for side in (-1,1):
  s=shape('ApronTieLoop'+str(side),(bx+side*.015,by,bz+side*.006),(.017,.011,.009),tie,group,(.84,.8,.8),14,9);s.rotation_euler.y=side*.45
 seam('ApronTieTail', [(-.148,.252),(-.145,.227),(-.156,.211)],tie,width=.006,gap=.017)
 seam('ApronTieFold', [(-.157,.252),(-.164,.237),(-.161,.221)],tie,width=.005,gap=.015)
 return group
def menu_toque(h,rz,who):
 cloth=mat('SoftCotton','FFFCF7')
 band=mat('FoldedCotton','F3EAE2')
 piping=mat('ToqueSeam','DEC7BA')
 cap_z=rz+.127
 hat_y=.012
 shape('ToqueBand',(0,hat_y,rz+.025),(.184,.158,.052),band,h,(.95,.97,.65))
 shape('ToqueFrontSeam',(0,hat_y,rz+.065),(.194,.160,.011),piping,h,(.96,.97,.75))
 # Weld fluffy folds into one continuous sculpt; the hat never separates from the head.
 cap=shape('ToqueCrown',(0,hat_y,cap_z),(.217,.159,.082),cloth,h,(.88,.95,.83),34,22)
 lobes=[cap]
 for x,y,z,sx,sy,sz in [(-.116,.003,.015,.114,.138,.086),(.008,.010,.045,.123,.145,.087),(.112,.013,.020,.117,.131,.078)]:
  lobes.append(shape('ToqueFold',(x,hat_y+y,cap_z+z),(sx,sy,sz),cloth,h,(.92,.94,.92),28,18))
 bpy.ops.object.select_all(action='DESELECT')
 for o in lobes:o.select_set(True)
 bpy.context.view_layer.objects.active=cap
 bpy.ops.object.join()
 remesh=cap.modifiers.new('Seamless chef cap','REMESH');remesh.mode='VOXEL';remesh.voxel_size=.009;remesh.use_smooth_shade=True
 bpy.ops.object.modifier_apply(modifier=remesh.name)
 sm=cap.modifiers.new('Soft fabric folds','SMOOTH');sm.factor=.72;sm.iterations=5
 bpy.ops.object.modifier_apply(modifier=sm.name)
 for face in cap.data.polygons:face.use_smooth=True

def map_menu_ink(h,who,front):
 m=bpy.data.materials.new(who+'.OriginalMenuInk')
 m.use_nodes=True;m.surface_render_method='BLENDED'
 n=m.node_tree.nodes;pr=n.get('Principled BSDF')
 tex=n.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(HERE/(who+'-menu-ink.png')),check_existing=True)
 tex.extension='CLIP';tex.interpolation='Linear'
 m.node_tree.links.new(tex.outputs['Color'],pr.inputs['Base Color'])
 m.node_tree.links.new(tex.outputs['Color'],pr.inputs['Emission Color'])
 m.node_tree.links.new(tex.outputs['Alpha'],pr.inputs['Alpha'])
 pr.inputs['Roughness'].default_value=.96;pr.inputs['Emission Strength'].default_value=.23
 x0,x1,z0,z1=-.441,.36,-.29,.09
 v=[];uv=[];dims=(46,27)
 for j in range(dims[1]):
  for i in range(dims[0]):
   u=i/(dims[0]-1);t=j/(dims[1]-1)
   v.append(front(x0+(x1-x0)*u,z0+(z1-z0)*t,.009));uv.append((u,t))
 w=dims[0]
 f=[(off,off+1,off+w+1,off+w) for off in range((dims[1]-1)*w) if off%w!=w-1]
 o=mesh('OriginalMenuFaceInk',v,f,m,h)
 layer=o.data.uv_layers.new(name='Menu face UV')
 for poly in o.data.polygons:
  poly.use_smooth=True
  for loop in poly.loop_indices:layer.data[loop].uv=uv[o.data.loops[loop].vertex_index]
 return o
def chef(name):
 # Identity palette is intentionally separate from the two existing silhouettes.
 bubu=name=='Bubu'
 compact_head=bubu
 fur=mat(name+'.Fur','FFFDFC' if bubu else 'CC9775',.90)
 fur_bsdf=fur.node_tree.nodes.get('Principled BSDF')
 fur_bsdf.inputs['Emission Color'].default_value=fur.diffuse_color
 fur_bsdf.inputs['Emission Strength'].default_value=.16
 ear=mat(name+'.OuterEar','492D27' if bubu else 'B17C57')
 inner=mat(name+'.EarCenter','6B423A' if bubu else '6B402F')
 toe=mat(name+'.Paws','F5ECE6' if bubu else 'C6977B')
 eye=mat(name+'.EyesAndMouth','472820' if bubu else '49271D')
 cheek=mat(name+'.Cheeks','F2949E' if bubu else 'F8BA78')
 bow=mat(name+'.Bow','55362C')
 root=empty(name);root['front']='+Z in GLB';root['role']='chef'
 body=shape('Body',(0,.014,.287),(.244,.218,.225),fur,root,(.96,.96,.90)) 
 # Fill the upper chest behind the lower cheeks so the neck reads as a
 # single short silhouette even when the character walks or raises its chin.
 shape('JoinedShoulderVolume',(0,.004,.418),(.235,.178,.181),fur,root,(.92,.94,.92),28,18)
 apron(name,body)
 lf=empty('LeftFoot',(-.129,-.025,.107),root)
 rf=empty('RightFoot',(.129,-.025,.107),root)
 shape('LeftToe',(0,-.022,-.046),(.095,.119,.061),toe,lf,(.88,.93,.87),22,14)
 shape('RightToe',(0,-.022,-.046),(.095,.119,.061),toe,rf,(.88,.93,.87),22,14)
 la=empty('LeftArm',(-.206,-.001,.396),root);ra=empty('RightArm',(.206,-.001,.396),root)
 shape('LeftPaw',(-.044,-.002,-.092),(.068,.071,.120),fur,la,(.99,1,.94),22,14).rotation_euler.y=-.22
 shape('RightPaw',(.044,-.002,-.092),(.068,.071,.120),fur,ra,(.99,1,.94),22,14).rotation_euler.y=.22
 h=empty('Head',(0,0,.746),root);rx=.454 if compact_head else .456;ry=.378;rz=.363 if compact_head else .375
 power=(.85,.96,.77)
 def relief(x,z):
  muzzle=.037*math.exp(-((x/.148)**2+((z+.092)/.104)**2))
  cheeks=sum(.047*math.exp(-(((x-center)/.125)**2+((z+.102)/.112)**2)) for center in (-.259,.259))
  return muzzle+cheeks
 headmesh=shape('RoundedHead',(0,0,0),(rx,ry,rz),fur,h,power,72,48)
 for v in headmesh.data.vertices:
  if v.co.y<0:v.co.y-=relief(v.co.x,v.co.z)*min(1,-v.co.y/.22)**2
  else:v.co.y*=1.05
 headmesh.data.update()
 menu_toque(h,rz,name.lower())
 for side in (-1,1):
  x=side*(.338 if bubu else .342)
  level=rz-.054
  shape('Ear.'+str(side),(x,-.020,level),(.091,.106,.083) if bubu else (.109,.107,.094),ear,h,(1,1,1),24,16)
  if not bubu:shape('Inset.'+str(side),(x,-.094,level+.004),(.073,.023,.064),inner,h,(1,1,1),22,14)
 def front(x,z,offset=.0045):
  # x/z points follow the live 3D cheek surface, not a card or billboard.
  rem=max(.01,1-(abs(x)/rx)**(2/power[0])-(abs(z)/rz)**(2/power[2]))
  depth=ry*rem**(power[1]/2)
  return x,-depth-relief(x,z)*min(1,depth/.22)**2-offset,z
 # Round dot eyes, pink inset cheeks and a tiny curved smile match the new
 # reference. Inset paints follow the sculpt instead of floating on a decal.
 def mark(n,x,z,sx,sz,m):
  verts=[front(x,z,.004)]
  for ring in (.5,1):
   for i in range(32):
    a=math.tau*i/32;verts.append(front(x+sx*ring*math.cos(a),z+sz*ring*math.sin(a),.004))
  faces=[]
  for i in range(32):
   a=1+i;b=1+(i+1)%32;faces.extend([(0,a,b),(a,a+32,b+32,b)])
  o=mesh(n,verts,faces,m,h)
  for f in o.data.polygons:f.use_smooth=True
 for side in (-1,1):
  mark('DotEye.'+str(side),side*.159,-.018,.036,.039,eye)
  mark('Blush.'+str(side),side*.290,-.112,.092,.076,cheek)
 smile=[(-.046,-.077),(-.038,-.091),(-.018,-.092),(0,-.083),(.018,-.092),(.038,-.091),(.046,-.077)]
 stroke('SmallHappySmile',[front(x,z,.011) for x,z in smile],.008,eye,h)
 if bubu:
  shape('BowLeft',(-.048,-.240,.364),(.064,.046,.038),bow,root,(.8,.95,.9),20,12).rotation_euler.y=-.20
  shape('BowRight',(.048,-.240,.364),(.064,.046,.038),bow,root,(.8,.95,.9),20,12).rotation_euler.y=.20
  shape('BowKnot',(0,-.278,.361),(.026,.023,.025),bow,root,(.9,1,.9),16,10)
 scene=bpy.context.scene;scene.render.fps=24;scene.frame_start=1;scene.frame_end=20
 for frame in (1,5,10,15,20):
  a=(frame-1)/19*math.tau;bounce=math.sin(a)**2
  for o,v in ((lf,.26),(rf,-.26),(la,-.22),(ra,.22)):
   o.rotation_euler.x=math.sin(a)*v;o.keyframe_insert('rotation_euler',frame=frame,group='Walk')
   if o.animation_data and o.animation_data.action:o.animation_data.action.name=name+' Walk '+o.name
  h.location.z=.746+.027*bounce;h.rotation_euler.y=math.sin(a)*.035
  h.keyframe_insert('location',frame=frame,group='Walk');h.keyframe_insert('rotation_euler',frame=frame,group='Walk')
 scene.frame_set(1)
 return root
def reset():
 bpy.ops.wm.read_factory_settings(use_empty=True);C.clear()
def render_preview():
 reset();a=chef('Bubu');b=chef('Dudu');a.location.x=-.58;b.location.x=.58
 a.rotation_euler.z=-.11;b.rotation_euler.z=.14
 scene=bpy.context.scene
 bpy.ops.object.camera_add(location=(.06,-4.9,2.35));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,.58))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=2.92;scene.camera=cam
 floor=mat('PreviewGround','F7DDB4')
 bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.004));assign(bpy.context.object,floor)
 scene.render.engine='BLENDER_WORKBENCH';scene.display.shading.light='STUDIO';scene.display.shading.color_type='MATERIAL';scene.display.shading.show_shadows=True;scene.display.shading.show_cavity=True;scene.display.shading.cavity_type='BOTH'
 scene.view_settings.view_transform='Standard';scene.render.resolution_x=960;scene.render.resolution_y=560;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.filepath=str(HERE/'art-real3d-chefs-preview.png')
 bpy.ops.render.render(write_still=True)
if '--preview' in sys.argv:render_preview()
else:
 for n in (('Bubu',) if '--bubu-only' in sys.argv else ('Bubu','Dudu')):
  reset();root=chef(n);export(root,n.lower())

