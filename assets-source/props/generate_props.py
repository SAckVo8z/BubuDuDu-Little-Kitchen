"""Original, local 3D restaurant prop pack. Blender Z up, exports glTF Y up, front +Z."""
import bpy,math,sys
from pathlib import Path
HERE=Path(__file__).parent
P={
 'line':'354760','wood':'D58D55','side':'A75B52','cream':'FFF1B8','top':'FAD58B','dark':'2F6687',
 'teal':'43BFBD','mint':'8EE2CB','navy':'4A558D','violet':'8676D6','lav':'BBA3FA','sky':'83D6F3',
 'tangerine':'F1975A','coral':'E96F66','tomato':'C75552','metal':'839EB5','steel':'4B6887',
 'lemon':'FFE274','rose':'ED9DA4','glint':'FFF9E0','leaf':'79B994','apron':'F5AD9A',
 'charcoal':'473F54','grain':'F2BD72','lettuce':'7EBA69','darkbrown':'735046','dough':'D58F55',
 'cola_red':'D2212A','cola_shadow':'A61926','cola_cream':'FFF3DC','cola_dark':'562937',
 'white':'FEF9E7','glass':'ACDEDF','water':'73C2E0','copper':'AC654B'
}
M={}
def rgb(h):
 a=[int(h[i:i+2],16)/255 for i in (0,2,4)]
 return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in a)+(1,)
def mat(k):
 if k in M:return M[k]
 m=bpy.data.materials.new('Kitchen.'+k);m.diffuse_color=rgb(P[k]);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=m.diffuse_color;p.inputs['Roughness'].default_value=.65 if k in ['metal','glass'] else .76
 M[k]=m;return m
def empty(n):
 o=bpy.data.objects.new(n,None);bpy.context.collection.objects.link(o);return o
def finish(o,n,m,r,pos,rot):
 o.name=n;o.parent=r;o.location=pos;o.rotation_euler=rot;o.data.materials.append(mat(m));return o
def box(r,n,pos,d,m,b=.06,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1)
 o=bpy.context.object
 for v in o.data.vertices:
  for i in range(3):v.co[i]*=d[i]
 o=finish(o,n,m,r,pos,rot)
 if b:
  md=o.modifiers.new('Rounded toy trim','BEVEL');md.width=min(b,min(d)*.47);md.segments=3
  md2=o.modifiers.new('Weighted normal','WEIGHTED_NORMAL')
 return o
def oval(r,n,pos,sc,m,rot=(0,0,0)):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12)
 o=bpy.context.object
 for v in o.data.vertices:
  for i in range(3):v.co[i]*=sc[i]
 for f in o.data.polygons:f.use_smooth=True
 return finish(o,n,m,r,pos,rot)
def cyl(r,n,pos,ra,dep,m,count=24,rot=(0,0,0),r2=None):
 bpy.ops.mesh.primitive_cone_add(vertices=count,radius1=ra,radius2=ra if r2 is None else r2,depth=dep)
 o=bpy.context.object
 for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
 o=finish(o,n,m,r,pos,rot)
 md=o.modifiers.new('Soft edges','BEVEL');md.width=min(.018,dep/5,ra/6);md.segments=2
 return o
def bowl(r,n,pos,radius,m,profile=[(.05,.015),(.77,.015),(.91,.04),(1,.09),(.96,.11),(.86,.08),(.10,.058),(.02,.058)]):
 count=24;v=[];polys=[]
 for scale,z in profile:
  for i in range(count):
   t=math.tau*i/count;v.append((radius*scale*math.cos(t),radius*scale*math.sin(t),z))
 for j in range(len(profile)-1):
  for i in range(count):
   u=j*count+i;w=j*count+(i+1)%count;polys.append((u,w,w+count,u+count))
 me=bpy.data.meshes.new(n);me.from_pydata(v,[],polys);me.update()
 o=bpy.data.objects.new(n,me);bpy.context.collection.objects.link(o)
 for f in me.polygons:f.use_smooth=True
 return finish(o,n,m,r,pos,(0,0,0))
def cooktop(r,c):
 box(r,'Hard rubber toes',(0,0,.035),(.64,.54,.07),'line',.03)
 box(r,'Rounded body',(0,0,.117),(.73,.61,.15),c,.085)
 box(r,'Lift-top',(0,.015,.205),(.7,.57,.046),'metal',.03)
 for x,ma in [(.18,'lemon'),(.28,'coral')]:oval(r,'Control',(x,-.30,.138),(.039,.019,.027),ma)
def rice(r):
 cyl(r,'Cooker feet',(0,0,.04),.27,.065,'line')
 cyl(r,'Rice cooker case',(0,0,.17),.34,.22,'tangerine',r2=.38)
 oval(r,'Open lid',(0,.035,.298),(.386,.34,.087),'cream')
 bowl(r,'Open rice bowl',(0,0,.288),.293,'line')
 oval(r,'Rice surface',(0,-.021,.38),(.245,.200,.055),'white')
 for i in range(12):
  x=(i%4-1.5)*.088; y=(i//4-1)*.057;oval(r,'Grain pile',(x,y,.408),(.049,.036,.023),'cream' if i%2 else 'white')
 box(r,'Latch',(0,-.355,.204),(.11,.047,.056),'lemon',.024)
 rod_between(r,'Wood scoop',(0.04,-.013,.402),(.32,.251,.61),.034,'wood')
 oval(r,'Scoop blade',(.076,-.017,.404),(.099,.085,.031),'wood')
def rod_between(r,n,a,b,radius,m):
 from mathutils import Vector
 u=Vector(a);v=Vector(b);o=cyl(r,n,(u+v)*.5,radius,(v-u).length,m,count=16)
 o.rotation_euler=(v-u).to_track_quat('Z','Y').to_euler();return o
def wok(r):
 cooktop(r,'coral')
 cyl(r,'Burner',(0,.03,.24),.235,.046,'charcoal')
 cyl(r,'Orange glow',(0,.03,.269),.17,.031,'tangerine')
 bowl(r,'Wok',(0,.02,.275),.304,'steel',[(.04,.013),(.54,.016),(.9,.082),(1,.125),(.95,.138),(.85,.105),(.25,.038),(.03,.039)])
 oval(r,'Fried rice',(0,.009,.387),(.207,.173,.036),'grain')
 for i in range(9):
  t=math.tau*i/9;oval(r,'Rice garnish',(.151*math.cos(t),.114*math.sin(t),.419),(.026,.018,.010),['lettuce','tomato','cream'][i%3])
 rod_between(r,'Rounded wok handle',(.23,.096,.344),(.49,.205,.45),.042,'wood')
def cola_sign(r):
 w,h=.554,.326
 x,y,z=0,-.325,.745
 me=bpy.data.meshes.new('Coca-Cola front decal')
 me.from_pydata([(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[],[(0,1,2,3)])
 me.update()
 obj=bpy.data.objects.new('Coca-Cola front decal',me);bpy.context.collection.objects.link(obj)
 obj.parent=r;obj.location=(x,y,z)
 uv=me.uv_layers.new(name='Label UV').data
 image=bpy.data.images.load(str(HERE/'cola-reference.png'),check_existing=True)
 # Crop around the exact submitted script and white ribbon; avoid the screenshot edges.
 for loop,value in zip(me.polygons[0].loop_indices,[(8/544,1-449/494),(532/544,1-449/494),(532/544,1-140/494),(8/544,1-140/494)]):
  uv[loop].uv=value
 m=bpy.data.materials.new('Coca-Cola label');m.use_nodes=True
 n=m.node_tree.nodes;pr=n.get('Principled BSDF');pr.inputs['Roughness'].default_value=.76
 texture=n.new('ShaderNodeTexImage');texture.image=image
 m.node_tree.links.new(texture.outputs['Color'],pr.inputs['Base Color'])
 me.materials.append(m)
 # The fixed overhead game camera also sees the matching branded lid.
 top=bpy.data.meshes.new('Coca-Cola lid decal')
 top.from_pydata([(-.279,-.202,.966),(.279,-.202,.966),(.279,.162,.966),(-.279,.162,.966)],[],[(0,1,2,3)])
 top.update()
 lid=bpy.data.objects.new('Coca-Cola lid decal',top);bpy.context.collection.objects.link(lid);lid.parent=r
 uvtop=top.uv_layers.new(name='Label UV').data
 for loop,value in zip(top.polygons[0].loop_indices,[(8/544,1-449/494),(532/544,1-449/494),(532/544,1-140/494),(8/544,1-140/494)]):
  uvtop[loop].uv=value
 top.materials.append(m)
def soda(r):
 box(r,'Coca-Cola rubber base',(0,0,.036),(.713,.638,.072),'cola_dark',.035)
 box(r,'Rounded cherry red dispenser',(0,0,.499),(.704,.596,.928),'cola_red',.106)
 box(r,'Red edging',(0,-.288,.748),(.594,.064,.357),'cola_red',.025)
 box(r,'Red sign bed',(0,-.310,.746),(.569,.026,.338),'cola_red',.02)
 cola_sign(r)
 box(r,'Red service rail',(0,-.312,.55),(.504,.078,.045),'cola_red',.018)
 for x in [-.145,0,.145]:oval(r,'Ruby selector button',(x,-.353,.550),(.032,.014,.014),'cola_shadow')
 box(r,'Dark cup recess',(0,-.304,.388),(.499,.053,.267),'cola_dark',.057)
 box(r,'Nozzle',(0,-.367,.510),(.062,.114,.05),'metal',.014)
 box(r,'Coca-Cola drip tray',(0,-.378,.244),(.549,.225,.05),'cola_shadow',.028)
 box(r,'Stainless drain grate',(0,-.408,.274),(.459,.162,.018),'metal',.012)
 for x in [-.168,-.098,.098,.168]:
  box(r,'Drain slot',(x,-.430,.284),(.027,.100,.007),'cola_dark',.003)
 cyl(r,'Cup',(0,-.433,.351),.068,.143,'cola_red',r2=.084)
 cyl(r,'Soda surface',(0,-.433,.425),.069,.019,'darkbrown')
 rod_between(r,'Soda straw',(0,-.433,.407),(.069,-.441,.548),.014,'cola_cream')
def burger(r,pos=(0,0,0),scale=1):
 x,y,z=pos;s=scale
 for n,ma,h,w,l in [('Bun base','dough',.045,.215,.045),('Meat','darkbrown',.09,.219,.031),('Lettuce','lettuce',.122,.231,.019),('Cheese','lemon',.144,.217,.021),('Top bun','tangerine',.16,.212,.078)]:
  oval(r,n,(x,y,z+h*s),(w*s,w*.88*s,l*s),ma)
 for i in range(7):
  t=i*math.tau/7;oval(r,'Sesame',(x+.13*s*math.cos(t),y+.106*s*math.sin(t),z+.219*s),(.025*s,.008*s,.007*s),'cream')
def grill(r):
 cooktop(r,'tangerine')
 box(r,'Cooking grate',(0,.04,.24),(.59,.47,.038),'charcoal',.045)
 for j in range(-4,5):box(r,'Grate rail',(j*.06,.039,.264),(.019,.39,.02),'metal',.007)
 burger(r,(0,.028,.265),.86)
def oven(r):
 box(r,'Oven slab',(0,0,.076),(.91,.74,.15),'side',.08)
 oval(r,'Rounded dome',(0,.056,.39),(.431,.364,.348),'tangerine')
 oval(r,'Stone front arch',(0,-.217,.39),(.337,.155,.254),'top')
 oval(r,'Recessed oven mouth',(0,-.344,.365),(.25,.034,.163),'charcoal')
 oval(r,'Wood fire visible',(0,-.377,.282),(.155,.016,.040),'coral')
 for i,size in enumerate([.062,.096,.074]):oval(r,'Flame fin',((i-1)*.072,-.402,.312),(.043,.015,size),'lemon')
 box(r,'Pizza stone',(0,-.294,.206),(.53,.29,.061),'cream',.039)
 for x,z in [(-.224,.467),(.238,.494),(-.163,.543),(.074,.601),(.297,.371)]:box(r,'Hand-set brick line',(x,-.321,z),(.058,.020,.026),'dough',.009)
def fryer(r):
 cooktop(r,'tangerine')
 box(r,'Fryer well',(0,.025,.238),(.56,.453,.085),'steel',.055)
 box(r,'Basket oil',(0,.026,.283),(.438,.36,.035),'grain',.043)
 for x in [-.15,0,.15]:
  for y in [-.105,.035,.124]:box(r,'Fries',(x,y,.321+abs(x)*.04),(.044,.044,.231),'lemon',.013,rot=(.11+x,-y*2,0))
 rod_between(r,'Fryer handle',(.03,.087,.281),(.448,-.134,.361),.033,'wood')
def washer(r):
 # The game's built-in wooden counter is the base; no cabinet face under the inset sink.
 box(r,'Dark curved basin bowl',(0,0,.629),(.743,.488,.119),'steel',.050)
 for y in [-.281,.281]:box(r,'Ceramic basin lip',(0,y,.670),(.965,.123,.090),'white',.040)
 for x in [-.421,.421]:box(r,'Ceramic basin side lip',(x,0,.670),(.124,.508,.090),'white',.040)
 oval(r,'Water surface',(0,-.022,.682),(.317,.204,.016),'water')
 cyl(r,'Drain basket',(0,-.047,.695),.074,.016,'metal')
 for i in range(5):
  angle=math.tau*i/5
  cyl(r,'Drain cutout',(.042*math.cos(angle),-.047+.042*math.sin(angle),.705),.010,.006,'charcoal',count=12)
 cyl(r,'Rounded faucet foot',(.218,.224,.718),.079,.051,'metal')
 rod_between(r,'Faucet riser',(.218,.224,.725),(.218,.224,.953),.033,'metal')
 oval(r,'Faucet curved shoulder',(.218,.219,.954),(.036,.042,.037),'metal')
 rod_between(r,'Faucet spout',(.218,.223,.955),(.218,-.037,.955),.029,'metal')
 rod_between(r,'Faucet end',(.218,-.036,.955),(.218,-.036,.909),.031,'metal')
 oval(r,'Faucet coral handle',(.218,.251,.979),(.048,.057,.023),'coral')
def table(r):
 for x in [-.38,.38]:
  for y in [-.22,.22]:box(r,'Curved table leg',(x,y,.288),(.10,.10,.576),'wood',.044)
 oval(r,'Tabletop lower band',(0,0,.594),(.577,.403,.059),'dough')
 oval(r,'Honey cream oval tabletop',(0,0,.638),(.596,.412,.069),'top')
 for y in [-.62,.62]:
  side=1 if y>=0 else -1
  for x in [-.137,.137]:
   for dy in [-.1,.1]:box(r,'Chair leg',(x,y+dy,.167),(.060,.06,.334),'copper',.027)
  box(r,'Chair seat',(0,y,.349),(.42,.325,.090),'gold' if 'gold' in P else 'lemon',.067)
  for x in [-.125,.125]:box(r,'Backrest post',(x,y+.125*side,.484),(.071,.07,.31),'teal',.032)
  box(r,'Mint chair back',(0,y+.147*side,.61),(.393,.082,.19),'teal',.044)
  bowl(r,'Plate for guest',(0,.228*side,.699),.143,'white',[(.03,.018),(.70,.018),(.96,.024),(1,.038),(.93,.043),(.75,.032),(.03,.031)])
def partition(r,is_pass=False):
 box(r,'Partition skirting',(0,0,.06),(1.14,.245,.12),'dark',.053)
 box(r,'Carved turquoise wall',(0,0,.372),(1.11,.216,.635),'teal',.073)
 for i in range(5):box(r,'Raised inset',(i*.201,-.118,.377),(.155,.024,.46),'mint',.039)
 box(r,'Soft cream trim',(0,0,.724),(1.16,.29,.097),'top',.042)
 if is_pass:
  for x in [-.493,.493]:box(r,'Serving window post',(x,.018,1.03),(.12,.16,.57),'tangerine',.045)
  box(r,'Open pass lintel',(0,.018,1.324),(1.14,.24,.11),'cream',.052)
  oval(r,'Service bell',(0,-.065,.782),(.123,.104,.055),'metal')
  oval(r,'Bell handle',(0,-.057,.838),(.036,.029,.027),'lemon')
def door(r,is_exit=False):
 tone='coral' if is_exit else 'lemon'
 for x in [-.45,.45]:box(r,'Rounded door post',(x,0,.626),(.157,.213,1.25),tone,.067)
 box(r,'Arched top trim',(0,0,1.232),(.998,.223,.248),tone,.093)
 box(r,'Door leaf',(0,.013,.565),(.768,.125,1.113),'apron' if is_exit else 'mint',.10)
 box(r,'Light blue transom leaf',(0,-.061,.826),(.56,.035,.440),'sky',.094)
 box(r,'Window mullion',(0,-.084,.83),(.034,.027,.405),'cream',.009)
 box(r,'Window crossbar',(0,-.084,.827),(.537,.027,.03),'cream',.01)
 oval(r,'Door handle',(.267,-.064,.527),(.040,.031,.036),'line')
 box(r,'Welcome threshold',(0,-.062,.044),(1.01,.268,.088),'cream',.038)
def pass_bell(r):
 box(r,'Serving counter',(0,0,.071),(.705,.51,.141),'teal',.06)
 oval(r,'Cream serving tray',(0,0,.151),(.268,.197,.036),'cream')
 oval(r,'Silver cloche',(0,0,.203),(.184,.154,.115),'metal')
 oval(r,'Cloche handle',(0,0,.317),(.037,.033,.030),'lemon')
assets={'rice-cooker':rice,'wok':wok,'soda':soda,'grill':grill,'oven':oven,'fryer':fryer,'washer':washer,'table-two-seat':table,'serving-pass':pass_bell,'partition-wall':partition,'partition-pass':lambda r:partition(r,True),'door-entrance':door,'door-exit':lambda r:door(r,True)}
selected=set(sys.argv[sys.argv.index('--')+1:]) if '--' in sys.argv else set()
for name,create in assets.items():
 if selected and name not in selected:continue
 bpy.ops.wm.read_factory_settings(use_empty=True);M.clear()
 root=empty(name);root['front']='+Z after export';root['origin']='ground'
 create(root)
 bpy.ops.object.select_all(action='DESELECT');root.select_set(True)
 for o in root.children_recursive:o.select_set(True)
 bpy.context.view_layer.objects.active=root
 bpy.ops.export_scene.gltf(filepath=str(Path.cwd()/'public'/'models'/(name+'.glb')) if selected else str(HERE/(name+'.glb')),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_apply=True,export_cameras=False,export_lights=False)

