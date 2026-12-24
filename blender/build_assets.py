# Gera todos os modelos do jogo: python3 blender/build_assets.py -> src/assets/island.glb
import bpy, math, random, os
from mathutils import Vector, Matrix
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
COL=bpy.context.scene.collection
MAT=bpy.data.materials.new('vc'); MAT.use_nodes=True
bs=MAT.node_tree.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value=.75
vc=MAT.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name='Col'
MAT.node_tree.links.new(vc.outputs['Color'],bs.inputs['Base Color'])
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]+[1]
def fin(ob,col,smooth=True,col2=None):
    """aplica modificadores/transformacao e pinta vertices (col2 = cor do topo)"""
    bpy.context.view_layer.update()
    me=bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    me.transform(ob.matrix_world)
    n=bpy.data.objects.new('p',me); COL.objects.link(n); bpy.data.objects.remove(ob)
    a=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); c1=lin(col); c2=lin(col2 or col)
    zs=[v.co.z for v in me.vertices]; lo,hi=min(zs),max(zs)
    for i,v in enumerate(me.vertices):
        t=(v.co.z-lo)/max(hi-lo,1e-5); a.data[i].color=[c1[k]*(1-t)+c2[k]*t for k in range(4)]
    me.materials.clear(); me.materials.append(MAT)
    for p in me.polygons: p.use_smooth=smooth
    return n
def sph(loc,sc,col,rot=(0,0,0),s=14,col2=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=s,ring_count=max(6,s*2//3),location=loc,rotation=rot); o=bpy.context.object
    o.scale=sc if hasattr(sc,'__len__') else (sc,)*3; return fin(o,col,col2=col2)
def box(loc,size,col,rot=(0,0,0),bev=.04,seg=2,smooth=True,col2=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot); o=bpy.context.object; o.scale=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bev: m=o.modifiers.new('b','BEVEL'); m.width=bev; m.segments=seg
    return fin(o,col,smooth,col2)
def cyl(loc,r1,r2,h,col,rot=(0,0,0),v=12,bev=0,smooth=True,col2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r1,radius2=r2,depth=h,location=loc,rotation=rot); o=bpy.context.object
    if bev: m=o.modifiers.new('b','BEVEL'); m.width=bev; m.segments=2; m.limit_method='ANGLE'
    return fin(o,col,smooth,col2)
def tor(loc,R,r,col,rot=(0,0,0),sc=(1,1,1),M=16,m=7):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=M,minor_segments=m,location=loc,rotation=rot)
    o=bpy.context.object; o.scale=sc; return fin(o,col)
def raw(vs,fs,col,smooth=True,col2=None):
    me=bpy.data.meshes.new('m'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('m',me); COL.objects.link(o); return fin(o,col,smooth,col2)
def join(name,parts,origin=(0,0,0),parent=None):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts: p.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]; bpy.ops.object.join(); o=bpy.context.object
    o.data.transform(Matrix.Translation(-Vector(origin))); o.name=name; o.data.name=name; o.location=origin
    # sombreamento por angulo
    for e in o.data.edges: pass
    if parent: o.parent=parent; o.location=Vector(origin)-Vector(parent['org'])
    o['org']=origin; return o

# ---------- SOBREVIVENTE (frente = -Y) ----------
SK='F0B085';HR='4A2618';VE='FF6A1F';VE2='FF8A3A';WH='FFF6E6';SH='16808C';SO='FFD23F';DK='23242E'
hips=bpy.data.objects.new('hero',None); COL.objects.link(hips); hips['org']=(0,0,0)
body=join('body',[
  sph((0,0,.80),(.25,.20,.30),WH), sph((0,0,.62),(.262,.215,.17),SH),
  box((-.135,-.13,.86),(.22,.17,.40),VE,bev=.07,seg=3,col2=VE2), box((.135,-.13,.86),(.22,.17,.40),VE,bev=.07,seg=3,col2=VE2),
  box((0,.14,.86),(.46,.17,.42),VE,bev=.08,seg=3,col2=VE2),
  box((-.215,0,.84),(.12,.3,.30),VE,bev=.05,seg=3), box((.215,0,.84),(.12,.3,.30),VE,bev=.05,seg=3),
  tor((0,0,.78),.262,.026,DK,sc=(1.08,.97,1.3),M=22), box((0,-.245,.78),(.10,.05,.085),SO,bev=.015),
  box((0,.232,.95),(.26,.02,.05),'FFF0B0',bev=.01), box((0,.232,.82),(.26,.02,.05),'FFF0B0',bev=.01),
  cyl((0,0,1.04),.10,.09,.14,SK)],(0,0,.55),hips)
hd=[sph((0,0,1.36),(.335,.315,.315),SK,s=22), sph((0,-.315,1.31),(.055,.06,.048),'E89A70'),
  sph((-.335,0,1.33),(.06,.045,.08),SK), sph((.335,0,1.33),(.06,.045,.08),SK),
  sph((0,.05,1.44),(.36,.325,.29),HR,s=18,col2='6B3A22')]
for sx in(-1,1):
  hd+=[sph((sx*.125,-.272,1.375),(.072,.045,.092),'FFFFFF'), sph((sx*.118,-.306,1.37),(.042,.026,.062),DK), sph((sx*.105,-.33,1.395),.016,'FFFFFF',s=8),
       box((sx*.13,-.292,1.505),(.12,.04,.032),HR,rot=(0,sx*.16,0),bev=.012), sph((sx*.2,-.245,1.27),(.05,.03,.032),'F59A7C')]
hd+=[tor((0,-.272,1.245),.06,.013,'8C3A2E',rot=(math.pi/2-.35,0,0),sc=(1,.5,1))]
for i in range(15):
  a=i*2.399; r=.31*math.sqrt(i/15); hd.append(sph((math.cos(a)*r*1.05,.06+math.sin(a)*r*.95,1.70-.75*r*r-.03*(i%3)),(.115,.115,.10),HR,s=9,col2='7A4327'))
for i in range(5): hd.append(sph((-.22+.11*i,-.235+abs(i-2)*.03,1.585-abs(i-2)*.018),(.085,.07,.07),HR,s=9,col2='7A4327'))
# oculos de mergulho na testa
hd+=[tor((0,.02,1.60),.345,.026,'1B1D26',rot=(-.22,0,0),sc=(1,.93,1.4),M=24)]
for sx in(-1,1): hd+=[tor((sx*.105,-.318,1.665),.088,.028,SO,rot=(math.pi/2-.45,0,0),M=16), sph((sx*.105,-.316,1.665),(.082,.035,.082),'4FD6E8',rot=(-.45,0,0),s=12,col2='C8FAFF')]
join('head',hd,(0,0,1.08),hips)
for n,s in(('armL',1),('armR',-1)):
  join(n,[sph((s*.29,0,.96),(.095,.095,.10),WH), cyl((s*.325,0,.86),.066,.078,.2,WH,rot=(0,-s*.18,0)), cyl((s*.35,-.01,.73),.05,.058,.19,SK,rot=(0,-s*.12,0)),
     sph((s*.36,-.015,.615),(.072,.075,.08),SK), tor((s*.355,-.012,.685),.056,.018,'2BB8A8',M=12)],(s*.27,0,.97),hips)
for n,s in(('legL',1),('legR',-1)):
  join(n,[cyl((s*.125,0,.47),.12,.13,.23,SH,bev=.02,col2='1E9AA6'), cyl((s*.125,0,.27),.062,.075,.24,SK), cyl((s*.125,0,.185),.075,.078,.08,WH),
     sph((s*.13,-.05,.095),(.105,.175,.095),'E8343F',col2='FF5A55'), box((s*.13,-.05,.032),(.2,.35,.06),WH,bev=.028,seg=3), box((s*.13,-.12,.17),(.11,.09,.03),WH,rot=(-.5,0,0),bev=.01)],(s*.125,0,.56),hips)

# ---------- PALMEIRAS ----------
def palm(name,H,lean,leaves):
  P=[];vs=[];fs=[];N=9;K=8
  def c(t): return Vector((lean*t*t,0,H*t))
  for i in range(N*2):
    t=(i//2+(i%2)*.92)/N; p=c(min(t,1)); r=(.24-.11*t)*(1.0 if i%2==0 else 1.2)+(.1*(1-t)**8)
    for k in range(K): a=k/K*math.tau; vs.append((p.x+math.cos(a)*r,p.y+math.sin(a)*r,p.z))
  for i in range(N*2-1):
    for k in range(K): fs.append((i*K+k,i*K+(k+1)%K,(i+1)*K+(k+1)%K,(i+1)*K+k))
  P.append(raw(vs,fs,'8A5A34',col2='C79A62')); top=c(1)
  for j in range(leaves):
    inner=j>=leaves-3; a=j/(leaves-3)*math.tau if not inner else j*2.1+.4
    L=2.5*random.uniform(.9,1.12)*(0.72 if inner else 1); up=.75 if inner else .34; S=8; vs=[];fs=[]
    d=Vector((math.cos(a),math.sin(a),0)); n=Vector((-d.y,d.x,0))
    for s in range(S+1):
      t=s/S; q=top+d*(L*t*(1-.14*t))+Vector((0,0,.12+up*1.5*t-2.05*t*t*(0.65 if inner else 1)))
      w=.46*math.sin(math.pi*min(1,t*.86+.12))**.8*(1 if s%2 else .74)
      vs+=[q-n*w-Vector((0,0,w*.5)),q+Vector((0,0,.05)),q+n*w-Vector((0,0,w*.5))]
    for s in range(S): b=s*3; fs+=[(b,b+3,b+4,b+1),(b+1,b+4,b+5,b+2)]
    o=raw(vs,fs,['1F8A3B','2BA046','3DB54A'][j%3],col2='8EDB55'); P.append(o)
  for j in range(4): P.append(sph(top+Vector((math.cos(j*1.6)*.2,math.sin(j*1.6)*.2,-.12)),.15,'6B3F20',s=9,col2='8F5B30'))
  return join(name,P)
palm('palmA',4.6,1.1,11); palm('palmB',3.5,-.6,11); palm('palmC',5.8,1.7,13)
# arvore larga tropical
random.seed(7); P=[cyl((0,0,1.1),.32,.22,2.2,'6B4428',v=9,col2='8A5A34')]
for a2 in(0,2.1,4.2): P.append(cyl((math.cos(a2)*.35,math.sin(a2)*.35,1.9),.12,.06,1.3,'6B4428',rot=(math.sin(a2)*.7,-math.cos(a2)*.7,0),v=6))
for i in range(9):
  a2=i*2.39; r=.2+.9*math.sqrt(i/9); P.append(sph((math.cos(a2)*r,math.sin(a2)*r,2.6+random.uniform(-.2,.5)),(1.0,1.0,.75),['1E7A35','2A8F3E','3BA04A'][i%3],s=10,col2='7ACC52'))
join('treeBroad',P)
# bananeira
P=[cyl((0,0,.8),.13,.1,1.6,'8BA84A',v=8,col2='B8CF6A')]
for j in range(7):
  a2=j/7*math.tau; d=Vector((math.cos(a2),math.sin(a2),0)); n=Vector((-d.y,d.x,0)); vs=[];fs=[]
  for st in range(7):
    t=st/6; q=Vector((0,0,1.55))+d*(1.5*t)+Vector((0,0,.55*t-.9*t*t)); w=.32*math.sin(math.pi*min(1,t*.9+.08)); vs+=[q-n*w,q+Vector((0,0,.04)),q+n*w]
  for st in range(6): bb=st*3; fs+=[(bb,bb+3,bb+4,bb+1),(bb+1,bb+4,bb+5,bb+2)]
  P.append(raw(vs,fs,['3FA34A','56B84E'][j%2],col2='9BDB6A'))
for k in range(5): P.append(sph((.12+.05*math.cos(k*1.3),.05*math.sin(k*1.3),1.25-k*.08),(.05,.05,.16),'F2D23A',rot=(0,.5,k),s=7))
join('banana',P)

# ---------- VEGETACAO / PEDRAS ----------
def rock(name,s,c1,c2,seed):
  random.seed(seed); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1); o=bpy.context.object
  for v in o.data.vertices: v.co*=random.uniform(.84,1.14); v.co.z=max(v.co.z,-.35)*s[2]; v.co.x*=s[0]; v.co.y*=s[1]
  m=o.modifiers.new('b','BEVEL'); m.width=.06; m.segments=1
  return join(name,[fin(o,c1,False,c2)])
rock('rockA',(1,.85,.9),'6F6A73','B9B2A8',3); rock('rockB',(.75,1,1.35),'655F6C','AFA79F',11)
P=[]
for i in range(8):
  a=i*2.4; r=.45*math.sqrt(i/8); P.append(sph((math.cos(a)*r,math.sin(a)*r,.34+.2*(1-r*2)),(.36,.36,.33),'1D7F3A',s=9,col2='63C24A'))
join('bush',P)
P=[]
for j in range(9):
  a=j/9*math.tau; d=Vector((math.cos(a),math.sin(a),0)); n=Vector((-d.y,d.x,0)); vs=[];fs=[]
  for s in range(6):
    t=s/5; q=d*(.95*t)+Vector((0,0,.1+1.1*t-1.0*t*t)); w=.17*math.sin(math.pi*min(1,t*.85+.13)); vs+=[q-n*w,q+Vector((0,0,-.05)),q+n*w]
  for s in range(5): b=s*3; fs+=[(b,b+3,b+4,b+1),(b+1,b+4,b+5,b+2)]
  P.append(raw(vs,fs,'1C8C4C',col2='7BD65A'))
join('fern',P)
P=[]
for j in range(7):
  a=j*.9; d=Vector((math.cos(a),math.sin(a),0))*.13; n=Vector((-d.y,d.x,0))*.32
  P.append(raw([d*.4-n,d*.4+n,d*1.9+Vector((0,0,.42+.1*(j%3)))],[(0,1,2)],'3C9E3C',col2='A6E066'))
join('grass',P)
def flower(name,c):
  P=[cyl((0,0,.2),.02,.02,.4,'3C9E3C',v=6)]
  for j in range(5): a=j/5*math.tau; P.append(sph((math.cos(a)*.12,math.sin(a)*.12,.42),(.1,.1,.04),c,s=8))
  P.append(sph((0,0,.44),(.06,.06,.05),'FFD23F',s=8)); return join(name,P)
flower('flowerA','FF5C8A'); flower('flowerB','FFFFFF')

# ---------- MADEIRA ----------
W1='9A6436';W2='C68C50';W3='7A4B28'
join('plank',[box((0,0,-.09),(.62,2.4,.18),W1,bev=.035,smooth=False,col2=W2), cyl((.0,1.02,.01),.035,.035,.05,DK,v=6), cyl((0,-1.02,.01),.035,.035,.05,DK,v=6)])
P=[box((-.96+.48*i,0,-.11),(.45,2.4,.22),W1,bev=.035,smooth=False,col2=W2) for i in range(5)]
P+=[box((0,y,-.3),(2.3,.2,.2),W3,bev=.03,smooth=False) for y in(-.8,.8)]
join('platform',P)
join('post',[cyl((0,0,-1.5),.15,.15,4.4,W3,v=9,bev=.03,col2=W2), tor((0,0,.45),.16,.04,'E8D3A0',M=12), tor((0,0,.53),.16,.04,'E8D3A0',M=12)])
join('sign',[box((0,0,.6),(.12,.1,1.2),W3,bev=.02,smooth=False), box((.05,-.06,1.05),(.95,.08,.36),W1,rot=(0,.05,0),bev=.03,smooth=False,col2=W2), raw([(.35,-.11,1.18),(.35,-.11,.92),(.5,-.11,1.05)],[(0,1,2)],WH), box((.05,-.11,1.05),(.6,.02,.07),WH,bev=0)])
# bau
join('chestBase',[box((0,0,.26),(.95,.62,.5),W1,bev=.05,smooth=False,col2=W2)]+[box((x,0,.27),(.1,.66,.54),SO,bev=.02) for x in(-.36,.36)]+[box((0,0,.5),(.82,.5,.04),'FFC21A',bev=.01)]+[sph((-.3+.15*i,(-.1 if i%2 else .1),.53),(.11,.11,.07),'FFD84A',s=9) for i in range(5)])
P=[]
for x,w,c,r in((0,.95,W1,.31),(-.36,.1,SO,.335),(.36,.1,SO,.335)):
  vs=[];fs=[];K=10
  for sx in(-1,1):
    for k in range(K+1): a=k/K*math.pi; vs.append((x+sx*w/2,math.cos(a)*r,math.sin(a)*r*.85))
  for k in range(K): fs.append((k,k+1,K+2+k,K+1+k))
  fs+= [tuple(range(K,-1,-1)),tuple(range(K+1,2*K+2))]; P.append(raw(vs,fs,c,False,W2 if c==W1 else 'FFE27A'))
P.append(box((0,-.34,-.03),(.2,.07,.22),SO,bev=.03))
for p in P: p.data.transform(Matrix.Translation((0,0,.52)))
join('chestLid',P,(0,.31,.52))
join('coin',[cyl((0,0,0),.27,.27,.085,'F5A80F',rot=(math.pi/2,0,0),v=20,bev=.02,col2='FFD83D'), cyl((0,0,0),.17,.17,.115,'FFE875',rot=(math.pi/2,0,0),v=20,bev=.015)])
# barco
vs=[];fs=[];S=10;K=6
for i in range(S+1):
  t=i/S; y=-1.9+3.8*t; w=.85*(math.sin(math.pi*(min(1,.18+t*.95)))**.55) if t>.02 else .04; rise=.42*abs(2*t-1)**2.4*(1 if t<.5 else .4)
  for k in range(K+1): a=k/K*math.pi; vs.append((-math.cos(a)*w,y,.55+rise-math.sin(a)**.8*(.62)))
for i in range(S):
  for k in range(K): b=i*(K+1)+k; fs.append((b,b+1,b+K+2,b+K+1))
fs.append(tuple(S*(K+1)+k for k in range(K+1)))
me=bpy.data.meshes.new('h'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('h',me); COL.objects.link(o); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.09; m.offset=1
hull=fin(o,'D8432F',True,'FF7A3D')
join('boat',[hull]+[box((0,y,.5),(1.5,.34,.08),W1,bev=.02,smooth=False,col2=W2) for y in(-.6,.55)]+[box((0,0,.14),(1.0,2.6,.06),W2,bev=.02,smooth=False), box((0,1.88,.72),(.36,.3,.5),'F4F1E8',bev=.07), box((0,1.95,.2),(.1,.12,.8),DK,bev=.02), tor((.82,-.1,.5),.24,.07,'FFFFFF',rot=(0,math.pi/2,0)), ])
# acampamento
vs=[(-1.3,-1.2,0),(1.3,-1.2,0),(0,-1.35,1.75),(-1.3,1.2,0),(1.3,1.2,0),(0,1.2,1.75)]
o=bpy.data.objects.new('t',bpy.data.meshes.new('t')); o.data.from_pydata(vs,[],[(0,2,5,3),(1,4,5,2),(3,5,4)]); COL.objects.link(o); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.06
join('tent',[fin(o,'F2E3C0',False,'FFB03B'), box((0,0,.02),(2.2,2.3,.06),'3E8FA8',bev=.02), box((-.45,.3,.16),(.7,1.5,.2),'E8554E',bev=.08,seg=3), cyl((0,-1.3,.9),.045,.045,1.9,W3,v=7)])
P=[cyl((math.cos(a)*.25,math.sin(a)*.25,.12),.07,.06,.75,W3,rot=(1.25,0,a+1.57),v=7) for a in(0,1.26,2.5,3.77,5.0)]
P+=[sph((math.cos(i/9*6.283)*.6,math.sin(i/9*6.283)*.6,.07),(.16,.14,.12),'8A858C',s=7) for i in range(9)]
join('campfire',P)
join('barrel',[cyl((0,0,.25),.28,.34,.5,W1,v=12,col2=W2),cyl((0,0,.7),.34,.28,.4,W2,v=12,col2=W1),tor((0,0,.22),.31,.03,DK),tor((0,0,.72),.335,.03,DK)])
join('crate',[box((0,0,.4),(.74,.74,.74),W2,bev=.02,smooth=False)]+[box((x*.36,y*.36,.4),(.13,.13,.82),W1,bev=.02,smooth=False) for x in(-1,1) for y in(-1,1)]+[box((0,y*.37,z),(.7,.06,.12),W1,bev=.015,smooth=False) for y in(-1,1) for z in(.08,.72)]+[box((x*.37,0,z),(.06,.7,.12),W1,bev=.015,smooth=False) for x in(-1,1) for z in(.08,.72)])


# ---------- CRIATURAS (frente = -Y) ----------
def empty(n):
  e=bpy.data.objects.new(n,None); COL.objects.link(e); e['org']=(0,0,0); return e
CR='E8432E';CR2='FF8456'
cr=empty('crab')
P=[sph((0,0,.36),(.52,.38,.24),CR,s=18,col2=CR2), sph((0,-.02,.27),(.46,.35,.16),'FFD9A8',s=14)]
for sx in(-1,1):
  P+=[cyl((sx*.15,-.3,.62),.032,.03,.22,CR,v=8), sph((sx*.15,-.31,.75),(.095,.085,.105),'FFFFFF',s=12), sph((sx*.14,-.385,.755),(.045,.03,.062),DK,s=9),
      box((sx*.16,-.36,.885),(.17,.04,.04),'8E1F18',rot=(0,-sx*.45,0),bev=.012)]
  for k in range(3): P.append(sph((sx*(.12+.13*k),.06+.05*k,.575-.035*k),(.045,.045,.025),'FFC59A',s=8))
P.append(tor((0,-.365,.36),.09,.016,'8E1F18',rot=(math.pi/2,0,0),sc=(1,.55,1),M=12,m=6))
join('crabBody',P,(0,0,.3),cr)
for n,s in(('crabLegL',1),('crabLegR',-1)):
  P=[]
  for k in range(3):
    y=-.14+.17*k; P+=[cyl((s*.56,y,.31),.05,.045,.3,CR,rot=(0,s*1.15,0),v=8), cyl((s*.75,y,.15),.045,.012,.34,CR2,rot=(0,math.pi+s*.35*-1,0),v=8), sph((s*.69,y,.3),.052,CR,s=8)]
  join(n,P,(s*.42,0,.32),cr)
for n,s in(('crabClawL',1),('crabClawR',-1)):
  join(n,[cyl((s*.53,-.24,.4),.06,.075,.26,CR,rot=(1.2,0,s*.7),v=9), sph((s*.64,-.43,.46),(.19,.22,.17),CR,s=14,col2=CR2),
    sph((s*.55,-.63,.49),(.075,.18,.09),CR2,rot=(0,0,s*-.35),s=10), sph((s*.74,-.63,.47),(.065,.16,.075),CR2,rot=(0,0,s*.3),s=10)]+[sph((s*(.585),-.6-.07*k,.5),(.03,.025,.03),'FFF1DC',s=7) for k in range(2)],(s*.45,-.15,.38),cr)

sh=empty('shark'); G='5F7F98';G2='7FA3BA'
def fin3(vs,col,th=.1):
  """lamina fechada, mais grossa no meio e fina na borda"""
  c=sum((Vector(v) for v in vs),Vector())/len(vs); n=Vector((0,0,0))
  for k in range(len(vs)): n+=(Vector(vs[k])-c).cross(Vector(vs[(k+1)%len(vs)])-c)
  n=n.normalized()*th; m=len(vs); V=[tuple(v) for v in vs]+[tuple(c+n),tuple(c-n)]
  return raw(V,[(k,(k+1)%m,m) for k in range(m)]+[((k+1)%m,k,m+1) for k in range(m)],col,False,G2)
P=[sph((0,0,0),(.48,1.45,.46),G,s=22,col2=G2), sph((0,-.1,-.13),(.43,1.28,.36),'F2F6F4',s=18), sph((0,-1.28,.03),(.26,.34,.22),G2,s=14),
   fin3([(0,-.35,.36),(0,.35,.36),(0,.42,1.12),(0,.22,1.1)],G)]
for sx in(-1,1):
  P+=[fin3([(sx*.35,-.45,-.1),(sx*.35,.15,-.1),(sx*1.15,.42,-.3),(sx*1.1,.2,-.3)],G), sph((sx*.3,-.93,.13),(.07,.09,.1),'FFFFFF',s=10), sph((sx*.335,-.95,.13),(.05,.06,.06),DK,s=8), box((sx*.29,-.97,.25),(.16,.06,.04),'3E5568',rot=(0,-sx*.5,.2*sx),bev=.012)]
  for k in range(3): P.append(box((sx*.468,-.35+.12*k,.02),(.02,.03,.22),'3E5568',bev=.008))
P.append(sph((0,-1.16,-.16),(.27,.24,.1),'7A1F28',s=14))
for k in range(7): a=-1.1+k*.366; P.append(cyl((math.sin(a)*.24,-1.14-math.cos(a)*.22,-.1),.035,0,.11,'FFFFFF',rot=(math.pi,0,0),v=6))
join('sharkBody',P,(0,0,0),sh)
join('sharkTail',[sph((0,1.55,.02),(.18,.55,.17),G,s=14,col2=G2), fin3([(0,1.8,.14),(0,2.14,.05),(0,2.66,.82),(0,2.4,.78)],G), fin3([(0,1.85,-.08),(0,2.14,.05),(0,2.52,-.46),(0,2.34,-.42)],G)],(0,1.15,0),sh)

PU='8A3FA8';PU2='C766D6'
oc=empty('octo')
P=[sph((0,.12,1.75),(1.55,1.45,1.65),PU,s=28,col2=PU2), sph((0,0,.5),(1.35,1.25,.85),PU,s=22)]
R2=random.Random(4)
for k in range(13):
  a=R2.uniform(0,6.28); e=R2.uniform(.75,1.3); r=R2.uniform(.12,.26); P.append(sph((math.cos(a)*math.cos(e)*1.5,.12+math.sin(a)*math.cos(e)*1.4,1.75+math.sin(e)*1.6),(r,r,r*.6),'E79BEA',s=10))
for sx in(-1,1): P+=[sph((sx*.58,-1.08,1.35),(.42,.3,.46),'FFF3C4',s=18), sph((sx*.54,-1.33,1.33),(.17,.1,.3),DK,s=14), sph((sx*.46,-1.42,1.48),.055,'FFFFFF',s=8), box((sx*.6,-1.27,1.84),(.85,.22,.17),PU,rot=(.2,-sx*.42,0),bev=.07,seg=3)]
P+=[tor((0,-1.2,.62),.2,.08,'5A2470',rot=(math.pi/2,0,0),M=16)]
join('octoHead',P,(0,0,0),oc)
P=[cyl((0,0,.4),.42,.35,.8,PU,v=14,col2=PU2), sph((0,0,0),(.42,.42,.3),PU,s=14), sph((0,0,.8),(.35,.35,.25),PU2,s=14)]
for k in range(3):
  for sx in(-1,1): P.append(sph((sx*.14,-.37+.018*k,.12+.26*k),(.1,.06,.1),'FFC9E4',s=9))
join('tentSeg',P)
# ---------- ARMAS ----------
join('oar',[cyl((0,0,.35),.035,.035,1.25,W2,v=9,col2='E0A868'), box((0,0,1.15),(.3,.055,.56),'E8432E',bev=.025,col2='FF7A4A'), box((0,0,1.3),(.31,.06,.07),WH,bev=.01), sph((0,0,-.28),(.06,.05,.05),W3,s=9)])
# ---------- PESCA ----------
P=[cyl((0,0,.95),.03,.012,2.3,'C9A25A',v=8,col2='E8C77A')]
for k in range(5): P.append(tor((0,0,.25+k*.45),.032,.011,'7A5A2A',M=8,m=5))
P+=[tor((0,.035,2.05),.025,.006,'DDDDDD',rot=(math.pi/2,0,0),M=8,m=4), sph((0,0,-.22),(.045,.045,.06),'7A5A2A',s=8)]
join('rod0',P)
P=[cyl((0,0,1.0),.028,.01,2.5,'2B3A55',v=8,col2='4A6A9A'), cyl((0,0,-.05),.042,.04,.5,'1B1B1B',v=10), cyl((0,-.09,.18),.1,.1,.07,'C9CED6',rot=(0,math.pi/2,0),v=16,col2='FFFFFF'), cyl((.06,-.09,.18),.02,.02,.08,'E8432E',rot=(0,math.pi/2,0),v=8), box((0,-.05,.18),(.03,.08,.03),'C9CED6')]
for k in range(4): P.append(tor((0,.035,.6+k*.5),.03-.004*k,.006,'DDDDDD',rot=(math.pi/2,0,0),M=8,m=4))
join('rod1',P)
join('motor',[box((0,0,.32),(.34,.42,.36),'E8432E',bev=.05,seg=2,col2='FF7A4A'), box((0,0,.55),(.3,.36,.1),'2B2B2B',bev=.03,seg=1), cyl((0,.05,-.05),.05,.05,.6,'3A3A3A',v=8), sph((0,.05,-.38),(.06,.06,.06),'3A3A3A',s=8)]+[box((0,.05+(.1 if k else -.1),-.38),(.03,.2,.05),'C9CED6',rot=(0,.5*(1 if k else -1),0),bev=.01,seg=1) for k in(0,1)])
join('oarIcon',[box((0,0,0),(.1,.1,.1),'A86E3C')])
join('bobber',[sph((0,0,.04),(.11,.11,.09),'E8432E',s=12), sph((0,0,-.05),(.1,.1,.08),'FFFFFF',s=12), cyl((0,0,.16),.012,.012,.12,'FFD23F',v=6)])
# ---------- PECAS DE CONSTRUCAO (grade de 2 m; origem no centro da base; frente = -y) ----------
BB,BB2,TH,TH2,WD,WD2,WD3='C9A25A','E0BE72','D8B45A','A8823A','A86E3C','7A4A26','C08A52'
P=[box((x,0,-.08),(.2,2,.14),BB if k%2 else BB2,bev=.02,seg=1) for k,x in enumerate([-.9+i*.2 for i in range(10)])]
P+=[box((0,y,-.17),(2,.12,.08),BB2,bev=.01,seg=1) for y in(-.8,.8)]+[cyl((x,y,-.5),.07,.07,.8,WD2,v=6) for x in(-.85,.85) for y in(-.85,.85)]
join('pc_floor1',P)
P=[box((0,0,-.1),(2,2,.2),WD,bev=.02,seg=1)]+[box((0,y,.002),(1.98,.02,.005),WD2,bev=0) for y in(-.5,0,.5)]+[cyl((x,y,-.6),.09,.09,.9,WD2,v=6) for x in(-.85,.85) for y in(-.85,.85)]
join('pc_floor2',P)
P=[cyl((x,0,1.2),.07,.07,2.4,WD2,v=6) for x in(-.93,.93)]+[box((0,0,1.2),(1.8,.14,2.3),TH,bev=.03,seg=1,col2=TH2)]
P+=[box((0,0,z),(1.86,.18,.06),TH2,bev=.01,seg=1) for z in(.45,1.2,1.95)]
join('pc_wall1',P)
P=[box((0,0,1.2),(2,.16,2.4),WD,bev=.02,seg=1)]+[box((x,-.085,1.2),(.06,.01,2.38),WD2,bev=0) for x in(-.5,0,.5)]+[box((x,0,1.2),(.12,.2,2.4),WD2,bev=.01,seg=1) for x in(-.95,.95)]
join('pc_wall2',P)
P=[box((0,0,.4),(2,.16,.8),WD,bev=.02,seg=1), box((0,0,2.15),(2,.16,.5),WD,bev=.02,seg=1), box((-.75,0,1.35),(.5,.16,1.1),WD,bev=.02,seg=1), box((.75,0,1.35),(.5,.16,1.1),WD,bev=.02,seg=1)]
P+=[box((0,0,.82),(1.1,.26,.06),WD3,bev=.01,seg=1), box((0,0,1.35),(.05,.06,1.1),WD2,bev=0), box((0,0,1.35),(1,.06,.05),WD2,bev=0)]+[box((x,0,1.2),(.12,.2,2.4),WD2,bev=.01,seg=1) for x in(-.95,.95)]
join('pc_window2',P)
P=[box((-.75,0,1.2),(.5,.16,2.4),WD,bev=.02,seg=1), box((.75,0,1.2),(.5,.16,2.4),WD,bev=.02,seg=1), box((0,0,2.25),(1,.16,.3),WD,bev=.02,seg=1)]+[box((x,0,1.2),(.12,.2,2.4),WD2,bev=.01,seg=1) for x in(-.95,.95)]
join('pc_door2',P)
P=[box((.5,0,1.0),(1,.1,2.0),WD3,bev=.02,seg=1)]+[box((.5,-.055,z),(.9,.02,.12),WD2,bev=0) for z in(.4,1.6)]+[sph((.88,-.08,1.0),.05,'FFD23F',s=6)]
join('pc_doorP',P,(0,0,0))
P=[box((0,0,.14),(2.3,2.3,.28),TH,bev=.05,seg=1,col2=TH2)]+[box((0,y,.3),(2.2,.12,.08),TH2,bev=.02,seg=1) for y in(-.7,0,.7)]+[box((x,0,.06),(.1,2.3,.16),TH2,bev=.02,seg=1) for x in(-1.1,1.1)]
join('pc_roof1',P)
P=[box((0,0,.1),(2.2,2.2,.2),WD,bev=.02,seg=1)]+[box((x,0,.24),(.36,2.24,.1),WD3 if k%2 else WD2,bev=.02,seg=1) for k,x in enumerate([-.9+i*.45 for i in range(5)])]
join('pc_roof2',P)
P=[]
for i in range(6): P+=[box((0,1.667-i*.667,(i+1)*.4-.07),(1.8,.69,.14),WD3 if i%2 else WD,bev=.02,seg=1), box((0,1.667-i*.667,(i+1)*.2-.1),(1.7,.6,max(.05,(i+1)*.4-.2)),WD2,bev=0)]
for x in(-.95,.95): P+=[box((x,0,1.75),(.1,4.6,.12),WD2,bev=.01,seg=1,rot=(-.54,0,0))]+[cyl((x,y,1.2-y*.6+.25),.05,.05,1.0,WD2,v=6) for y in(1.6,0,-1.6)]
join('pc_stairs2',P)
P=[cyl((x,0,.55),.07,.06,1.1,WD2,v=6) for x in(-.95,0,.95)]+[box((0,0,z),(2,.08,.1),WD,bev=.01,seg=1) for z in(.4,.85)]
join('pc_fence1',P)
P=[cyl((0,0,.7),.05,.04,1.4,WD2,v=6), cyl((0,0,1.45),.09,.06,.14,'5A3A1A',v=8), sph((0,0,1.62),(.12,.12,.2),'FF9A2A',s=8), sph((0,0,1.66),(.07,.07,.13),'FFE08A',s=6)]
join('pc_torch',P)
P=[box((0,0,.15),(1.1,2.1,.3),WD2,bev=.03,seg=1), box((0,0,.36),(1,1.95,.16),'5DBA4A',bev=.06,seg=1,col2='8ED86A'), box((0,.82,.48),(.8,.34,.12),'F4EEDC',bev=.05,seg=1)]
join('pc_bed1',P)
P=[]
for sx in(-1,1):
  for k in range(5): a2=k*1.26; P.append(sph((sx*.26+math.cos(a2)*.06,.02+math.sin(a2)*.06,.2+((k%2)-.5)*.05),(.13,.13,.13),'FFFFFF',s=9,col2='DDDDDD'))
  P.append(tor((sx*.2,.02,.15),.07,.025,'FFFFFF',rot=(0,math.pi/2*sx*.6,0),M=10,m=5))
join('hairPuffs',P)
P=[sph((0,0,0),(.05,.05,.05),'FF4F8B',s=8)]+[sph((sx*.09,0,.01),(.08,.035,.06),'FF6FA8',rot=(0,sx*.3,0),s=9) for sx in(-1,1)]
join('hairBow',P)
join('coconut',[sph((0,0,0),.17,'6B3F20',s=12,col2='9A6436')]+[sph((x,-.145,y),.026,'2E1A0E',s=7) for x,y in((-.05,.05),(.05,.05),(0,-.03))])
join('cannon',[cyl((0,-.28,.36),.15,.2,.85,'3A3F4C',rot=(math.pi/2-.16,0,0),v=14,bev=.03), tor((0,-.69,.43),.16,.045,SO,rot=(math.pi/2-.16,0,0)), tor((0,-.1,.33),.185,.035,SO,rot=(math.pi/2-.16,0,0)), box((0,0,.12),(.42,.6,.22),W1,bev=.04,smooth=False,col2=W2), sph((0,.17,.29),.17,'3A3F4C',s=12)])
join('heart',[sph((-.12,0,.1),(.17,.1,.17),'FF3B5C',s=12), sph((.12,0,.1),(.17,.1,.17),'FF3B5C',s=12), cyl((0,0,-.1),.0,.265,.34,'FF3B5C',v=14)])


# ---------- COMIDA E FOGUEIRA ----------
join('wood',[cyl((0,0,.08),.07,.055,.95,W3,rot=(0,math.pi/2,.3),v=8,col2=W1), cyl((0,.1,.1),.055,.045,.8,W1,rot=(0,math.pi/2,-.35),v=8,col2=W2), cyl((.18,.16,.17),.03,.015,.28,W3,rot=(.9,0,-.6),v=6)])
random.seed(5); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=.2); o=bpy.context.object
for v in o.data.vertices: v.co*=random.uniform(.8,1.15); v.co.z=v.co.z*.75+.14
join('flint',[fin(o,'3C4452',False,'93A3B8')])
P=[sph((0,0,.2),(.19,.16,.21),'FF8A1F',s=14,col2='FFC83A'), sph((-.07,.02,.16),(.15,.15,.16),'F0503A',s=12,col2='FF9A3A'), cyl((0,0,.43),.018,.014,.1,W3,v=6)]
P+=[raw([(0,0,.44),(.12,-.07,.5),(.3,0,.45),(.12,.07,.5)],[(0,1,2,3)],'2BA046',col2='8EDB55')]
join('fruit',P)
fh=empty('fish')
def fishparts(c,c2,eye=True):
  P=[sph((0,0,0),(.12,.34,.17),c,s=14,col2=c2), fin3b([(0,-.02,.14),(0,.16,.13),(0,.14,.27)],c2), fin3b([(.1,-.06,-.02),(.1,.07,-.04),(.24,.1,-.08)],c2), fin3b([(-.1,-.06,-.02),(-.1,.07,-.04),(-.24,.1,-.08)],c2)]
  for sx in(-1,1): P+=[sph((sx*.1,-.2,.04),(.035,.045,.045),'FFFFFF',s=8), sph((sx*.122,-.205,.04),(.02,.026,.028),DK,s=7)]
  return P
def fin3b(vs,col): return raw(vs,[tuple(range(len(vs)))],col,False)
join('fishBody',fishparts('FF9A1F','FFD84A'),(0,0,0),fh)
join('fishTail',[fin3b([(0,.28,0),(0,.52,.17),(0,.44,0),(0,.52,-.17)],'FF7A1F')],(0,.28,0),fh)
join('meat',[sph((0,0,.16),(.17,.2,.14),'FF6A48',s=12,col2='FFB49A'), sph((-.1,-.2,.17),(.07,.15,.08),'FF8456',rot=(0,0,.3),s=9), sph((.1,-.2,.17),(.06,.13,.07),'FF8456',rot=(0,0,-.3),s=9), cyl((0,.22,.14),.05,.06,.16,'E8432E',rot=(math.pi/2,0,0),v=8)])
join('roast',[cyl((0,0,0),.02,.02,1.1,W3,v=7,col2=W2), sph((0,0,.2),(.14,.13,.17),'8A4218',s=11,col2='D98A3A'), sph((0,0,.43),(.12,.11,.13),'9A4E1E',s=11,col2='E29A48')])
join('rawSkewer',[cyl((0,0,0),.02,.02,1.1,W3,v=7,col2=W2), sph((0,0,.2),(.14,.13,.17),'FF7A5A',s=11,col2='FFC0A8'), sph((0,0,.43),(.12,.11,.13),'FF8A6A',s=11,col2='FFD0BA')])
join('barrier',[box((0,0,.55),(2.5,.12,.2),WH,bev=.02,smooth=False), box((0,0,.95),(2.5,.12,.2),WH,bev=.02,smooth=False)]+[box((-.95+.63*k,-.065,z),(.3,.02,.2),'E8343F',bev=0,smooth=False) for k in range(4) for z in(.55,.95)]+[box((x,0,.55),(.16,.2,1.15),W3,bev=.02,smooth=False) for x in(-1.05,1.05)])


# ---------- ARVORE DE FRUTA, MINERIOS, CONSTRUCOES ----------
rt=random.Random(12)
P=[cyl((0,0,.9),.26,.17,1.9,'7A4B28',v=10,col2='A06B3C'), cyl((.35,0,2.0),.11,.07,1.0,'8A5A34',rot=(0,.75,0),v=8), cyl((-.35,.05,2.0),.11,.07,1.0,'8A5A34',rot=(0,-.75,0),v=8)]
for (x,y,z,r) in ((0,0,3.0,1.0),(.85,.1,2.7,.75),(-.85,.1,2.75,.78),(.1,.75,2.7,.75),(.1,-.7,2.6,.72),(.45,.35,3.5,.65),(-.4,.2,3.45,.66)): P.append(sph((x,y,z),(r,r,r*.8),'2E8B3A',s=13,col2='86CF4E'))
join('mango',P)
P=[]
for i in range(6):
  a=i*1.05; r=0 if i==0 else .42; h=1.5 if i==0 else rt.uniform(.6,1.1); P.append(cyl((math.cos(a)*r,math.sin(a)*r,h*.42),.24 if i==0 else .17,.02,h,'1B1830',rot=(math.sin(a)*-.35*(i>0),math.cos(a)*.35*(i>0),a),v=6,smooth=False,col2='7C6BE0'))
join('crystal',P)
join('obsidian',[cyl((0,0,.2),.15,.02,.42,'1B1830',rot=(.2,.3,0),v=6,smooth=False,col2='8F7DF0'), cyl((.12,.05,.13),.1,.01,.28,'1B1830',rot=(0,.7,0),v=6,smooth=False,col2='7C6BE0')])
join('iron',[box((0,0,.1),(.46,.24,.16),'8C95A3',bev=.04,smooth=False,col2='D5DCE6'), box((.06,.05,.25),(.4,.2,.14),'8C95A3',rot=(0,0,.4),bev=.04,smooth=False,col2='E2E8F0'), cyl((-.16,0,.2),.05,.05,.05,'B5552B',v=8)])
P=[raw([(-.05,0,.05),(.28,-.16,.1),(.75,0,.04),(.28,.16,.1)],[(0,1,2,3)],'2E8B3A',col2='8EDB55'), raw([(0,0,.07),(.1,.3,.13),(.5,.55,.05),(.36,.2,.12)],[(0,1,2,3)],'3DA045',col2='A6E066'), raw([(0,0,.07),(.36,-.2,.12),(.5,-.55,.05),(.1,-.3,.13)],[(0,1,2,3)],'3DA045',col2='A6E066')]
join('leaf',P)
P=[cyl((0,0,.7),.2,.13,1.5,'4A4350',rot=(.08,0,0),v=8,col2='6C6472')]
for a,h,l in((0,1.2,.9),(2.2,1.0,.8),(4.1,1.35,.95),(5.3,.8,.6)): P.append(cyl((math.cos(a)*l*.33,math.sin(a)*l*.33,h+l*.3),.08,.02,l,'5A525F',rot=(math.sin(a)*-.85,math.cos(a)*.85,0),v=6))
join('deadtree',P)
# naufragio
P=[]
for k in range(6):
  y=-2.6+k*1.05
  for sx in(-1,1):
    for q in range(4): a=.15+q*.36; P.append(box((sx*(.5+math.sin(a)*1.35),y,.15+q*.48),(.16,.2,.62),W3,rot=(0,sx*(1.15-a),0),bev=.02,smooth=False))
  if k<5:
    for q in(0,1,2): P.append(box((-(.62+q*.45),y+.5,.2+q*.5),(.1,1.0,.34),W1,rot=(0,-.75+q*.28,0),bev=.02,smooth=False,col2=W2))
P+=[cyl((.1,-.4,1.9),.12,.09,4.2,W3,rot=(.5,.35,0),v=8), box((.4,.2,.5),(.8,.6,.5),'7B8494',rot=(.2,.1,.5),bev=.04,smooth=False,col2='B5552B'), tor((0,-3.3,.9),.4,.07,'B5552B',rot=(1.2,0,0))]
join('wreck',P)
TH='C9963F';TH2='F0CB6E'
# tenda construida: aberta para a camera
P=[box((sx*.92,0,1.13),(.09,3.0,2.75),'E9D9B4',rot=(0,sx*-.72,0),bev=.02,smooth=False,col2='3FA7B5') for sx in(-1,1)]
P+=[box((0,0,.04),(2.9,2.8,.07),'7E5A36',bev=.02,smooth=False), raw([(-1.75,1.4,.08),(1.75,1.4,.08),(0,1.4,2.1)],[(0,1,2)],'D8C79E',False)]+[cyl((0,y,1.1),.06,.06,2.35,W3,v=8) for y in(-1.45,1.45)]
join('shelterTent',P)
# palafita: origem no topo do piso
P=[box((-1.4+.4*i,0,-.08),(.37,3.2,.16),W1,bev=.025,smooth=False,col2=W2) for i in range(8)]+[cyl((sx*1.35,sy*1.35,-3.6),.17,.15,9.4,W3,v=9,col2=W2) for sx in(-1,1) for sy in(-1,1)]
P+=[box((0,1.35,.75),(2.7,.1,.12),W2,bev=.02,smooth=False)]+[box((sx*1.35,0,.75),(.1,2.7,.12),W2,bev=.02,smooth=False) for sx in(-1,1)]
P+=[box((sx*.35,-1.66,-3.2),(.09,.09,7.2),W3,bev=.015,smooth=False) for sx in(-1,1)]+[box((0,-1.66,.2-.45*k),(.7,.09,.09),W2,bev=.015,smooth=False) for k in range(16)]
P+=[box((sx*1.35,0,-3.0),(.1,3.6,.14),W1,rot=(.85,0,0),bev=.02,smooth=False) for sx in(-1,1)]
join('stilt',P)
# abrigo de pedra
P=[];rs=random.Random(3)
def wall(x0,y0,x1,y1,h):
  n=max(2,round(math.hypot(x1-x0,y1-y0)/.62)); 
  for r in range(h):
    for k in range(n):
      t=(k+.5+(.25 if r%2 else -.25)*(0<k<n-1))/n; g=rs.choice(['7E7A86','8F8A94','A19B9F','736F7C']); P.append(box((x0+(x1-x0)*t,y0+(y1-y0)*t,.26+r*.5),(.66 if abs(x1-x0)>.1 else .5,.5 if abs(x1-x0)>.1 else .66,.5),g,rot=(rs.uniform(-.04,.04),0,rs.uniform(-.06,.06)),bev=.07,smooth=False))
wall(-1.7,1.45,1.7,1.45,5); wall(-1.65,-1.3,-1.65,1.2,5); wall(1.65,-1.3,1.65,1.2,5)
P+=[box((0,-.02,2.62),(4.0,3.4,.26),'8F8A94',bev=.06,smooth=False,col2='BDB7B8'), box((0,-.02,2.86),(3.5,2.9,.2),'7E7A86',bev=.06,smooth=False,col2='A9A3A6'), box((0,0,.03),(3.3,2.9,.06),'6B5A4A',bev=0,smooth=False), box((0,-1.5,2.4),(3.6,.3,.3),W3,bev=.03,smooth=False)]
join('stonehut',P)
# torre de obsidiana
OB='1F1B36';OB2='5B4CB8'
P=[box((0,0,-.15),(3.5,3.5,.3),OB,bev=.05,smooth=False,col2=OB2)]+[cyl((sx*1.4,sy*1.4,-3.8),.34,.24,9.0,OB,v=6,smooth=False,col2=OB2) for sx in(-1,1) for sy in(-1,1)]+[cyl((sx*1.45,sy*1.45,1.15),.13,.12,2.4,OB,v=6,smooth=False,col2='8F7DF0') for sx in(-1,1) for sy in(-1,1)]
P+=[cyl((0,0,2.75),2.75,.35,1.0,OB,rot=(0,0,math.pi/4),v=4,smooth=False,col2='7C6BE0'), sph((0,0,3.4),(.2,.2,.26),'FFD23F',s=8)]+[box((0,1.45,.5),(2.8,.16,.9),OB,bev=.03,smooth=False,col2=OB2)]+[box((sx*1.45,0,.5),(.16,2.8,.9),OB,bev=.03,smooth=False,col2=OB2) for sx in(-1,1)]
P+=[box((sx*.35,-1.85,-3.2),(.1,.1,7.2),'8C95A3',bev=.015,smooth=False) for sx in(-1,1)]+[box((0,-1.85,.2-.45*k),(.7,.1,.1),'C5CCD6',bev=.015,smooth=False) for k in range(16)]
join('tower',P)
join('spear',[cyl((0,0,.45),.033,.033,1.7,W2,v=8,col2='E0A868'), cyl((0,0,1.5),.1,.005,.5,'8C95A3',v=4,smooth=False,col2='F2F6FA'), tor((0,0,1.24),.05,.025,'E8432E',M=10), sph((0,0,-.4),(.05,.05,.05),'FFD23F',s=8)])
# tampa do barco: so mascara a agua (mesma borda do casco)
vs=[(0,0,.5)];n2=0
for side in(-1,1):
  for i in range(11):
    k=i if side<0 else 10-i; t=k/10; y=-1.9+3.8*t; w=(.85*(math.sin(math.pi*(min(1,.18+t*.95)))**.55) if t>.02 else .04); w=w.real if isinstance(w,complex) else w; rise=.42*abs(2*t-1)**2.4*(1 if t<.5 else .4); vs.append((side*w,y,.55+rise-.03))
m=len(vs)-1; join('boatMask',[raw(vs,[(0,1+k,1+(k+1)%m) for k in range(m)],'FFFFFF')])

# ---------- FERRAMENTAS E BANCADA (expansao) ----------
HEADS=[('C98A4B','E8B070'),('7E838C','B9BEC6'),('B8C2CE','F2F6FA')]
for i,(hc,hc2) in enumerate(HEADS):
  join('axe%d'%i,[cyl((0,0,.4),.034,.034,1.0,W2,v=8,col2='E0A868'), box((.13,0,.84),(.26,.07,.22),hc,bev=.03,col2=hc2), cyl((.27,0,.84),.13,.13,.07,hc2,rot=(math.pi/2,0,0),v=12), sph((0,0,-.1),.045,W3,s=8)])
  join('pick%d'%i,[cyl((0,0,.4),.034,.034,1.0,W2,v=8,col2='E0A868'), cyl((0,0,.88),.06,.06,.16,hc,v=8), cyl((.2,0,.9),.055,.01,.42,hc,rot=(0,math.pi/2-.25,0),v=6,col2=hc2), cyl((-.2,0,.9),.055,.01,.42,hc,rot=(0,-math.pi/2+.25,0),v=6,col2=hc2), sph((0,0,-.1),.045,W3,s=8)])
def bench(t):
  P=[box((0,0,.82),(1.5,.85,.14),W2,bev=.03,smooth=False,col2=W1)]+[box((x*.62,y*.32,.4),(.14,.14,.8),W1,bev=.02,smooth=False) for x in(-1,1) for y in(-1,1)]+[box((0,0,.25),(1.3,.7,.06),W1,bev=.015,smooth=False)]
  P+=[cyl((.38,-.15,.92),.03,.03,.5,W2,rot=(0,math.pi/2,.4),v=7), box((.55,-.1,.93),(.16,.05,.12),'8A8F99',bev=.02)]
  if t>=1: P+=[box((-.35,0,1.0),(.5,.42,.22),'7E838C',bev=.05,col2='B9BEC6'), sph((-.5,.25,.95),(.14,.12,.1),'8A858C',s=8)]
  if t>=2: P+=[box((-.35,0,1.17),(.56,.26,.14),'5C6470',bev=.03,col2='C5CCD6'), cyl((-.08,0,1.21),.1,.02,.24,'5C6470',rot=(0,math.pi/2,0),v=8), box((0,.43,.82),(1.5,.04,.12),'E8432E',bev=.01)]
  join('bench%d'%t,P)
for t in range(3): bench(t)

# ---------- MORCEGO DA NOITE (expansao) ----------
BT='5B3E8C';BT2='8A6BC8'
bt=empty('bat')
P=[sph((0,0,0),(.26,.3,.24),BT,s=14,col2=BT2), sph((0,-.04,-.08),(.2,.2,.14),'C9B6F0',s=10)]
for sx in(-1,1):
  P+=[cyl((sx*.13,.02,.26),.08,.0,.2,BT,v=6,col2=BT2), sph((sx*.09,-.25,.06),(.075,.05,.085),'FFE14A',s=9), sph((sx*.09,-.29,.06),(.03,.02,.045),DK,s=7), cyl((sx*.05,-.27,-.07),.022,.0,.07,'FFFFFF',rot=(math.pi,0,0),v=5)]
join('batBody',P,(0,0,0),bt)
for n,sx in(('batWingL',1),('batWingR',-1)):
  P=[box((sx*.5,.02,.02),(.66,.4,.03),BT,bev=.012,col2=BT2)]+[box((sx*(.28+.2*k),-.12,.03),(.03,.36,.04),'3A2660',rot=(0,0,sx*(.3-.25*k)),bev=.01) for k in range(3)]
  join(n,P,(sx*.18,0,.02),bt)

# ---------- ANIMAIS DOMAVEIS (expansao) ----------
JG='F2B33D';JG2='FFD27A';SP='3B2414'
jg=empty('jaguar')
P=[sph((0,0,.62),(.34,.72,.32),JG,s=16,col2=JG2), sph((0,.1,.5),(.27,.55,.2),'FFF1D0',s=12)]
P+=[sph((0,-.82,.82),(.27,.3,.25),JG,s=14,col2=JG2), sph((0,-1.05,.76),(.15,.13,.11),'FFF1D0',s=10), sph((0,-1.16,.8),(.05,.035,.035),SP,s=7)]
for sx in(-1,1):
  P+=[cyl((sx*.16,-.78,1.08),.08,.02,.14,JG,v=7), sph((sx*.11,-1.04,.9),(.05,.03,.045),'2E7D32',s=8), sph((sx*.11,-1.07,.9),(.022,.015,.03),DK,s=6)]
random.seed(11)
for k in range(22):
  a=random.uniform(0,6.283); y=random.uniform(-.55,.6); P.append(sph((math.cos(a)*.31,y,.62+math.sin(a)*.28),(.055,.055,.03),SP,s=6))
join('jagBody',P,(0,0,.6),jg)
join('jagTail',[cyl((0,.95,.72),.06,.04,.7,JG,rot=(-1.0,0,0),v=8,col2=SP), sph((0,1.25,.95),.055,SP,s=7)],(0,.68,.7),jg)
for n,x,y in(('jagLegFL',.18,-.5),('jagLegFR',-.18,-.5),('jagLegBL',.18,.5),('jagLegBR',-.18,.5)):
  join(n,[cyl((x,y,.3),.085,.07,.5,JG,v=8,col2=JG2), sph((x,y-.04,.06),(.09,.12,.06),'FFF1D0',s=8)],(x,y,.55),jg)
pa=empty('parrot')
RD,RD2,BL,YL,GN='E02A2A','FF5A3A','2D6FD8','FFC21A','2DB34A'
P=[sph((0,0,.22),(.12,.13,.2),RD,rot=(.35,0,0),s=14,col2=RD2), sph((0,-.04,.18),(.085,.09,.13),RD2,rot=(.35,0,0),s=10),
   sph((0,-.07,.44),(.105,.11,.1),RD,s=14,col2=RD2)]
for sx in(-1,1): P+=[sph((sx*.07,-.12,.45),(.035,.04,.045),'FFF6EA',s=8), sph((sx*.083,-.135,.46),.02,DK,s=6), sph((sx*.09,-.14,.47),.007,'FFFFFF',s=4)]
P+=[sph((0,-.17,.42),(.045,.07,.06),'F2E6C9',rot=(.6,0,0),s=10), cyl((0,-.225,.375),.03,.0,.07,'F2E6C9',rot=(math.pi/2+1.2,0,0),v=8), sph((0,-.15,.37),(.035,.04,.03),'3A3A3A',s=8)]
for k,(c,l) in enumerate(((BL,.42),(RD,.36),(BL,.3))):
  h=l*.55; P.append(sph(((k-1)*.03,.08+h*.83,.12-h*.56),(.035,.022,h),c,rot=(.98,0,(k-1)*.15),s=8))
P+=[cyl((sx*.04,-.02,.02),.012,.012,.06,'8A8A8A',v=5) for sx in(-1,1)]+[sph((sx*.04,-.05,-.01),(.015,.05,.012),'8A8A8A',s=5) for sx in(-1,1)]
join('parBody',P,(0,0,.2),pa)
for n,sx in(('parWingL',1),('parWingR',-1)):
  join(n,[sph((sx*.11,.06,.26),(.05,.13,.16),RD,rot=(.4,0,0),s=10), sph((sx*.13,.12,.18),(.045,.12,.13),YL,rot=(.5,0,0),s=9), sph((sx*.14,.2,.1),(.04,.13,.11),BL,rot=(.6,0,0),s=9)],(sx*.08,0,.3),pa)
tu=empty('turtle')
P=[sph((0,0,.22),(.5,.6,.26),'3E8F4E',s=16,col2='7ED65A'), sph((0,0,.12),(.48,.56,.1),'E8D7A0',s=12)]
for (x,y) in((0,0),(.22,.2),(-.22,.2),(.22,-.2),(-.22,-.2),(0,.38),(0,-.38)): P.append(cyl((x,y,.4),.12,.1,.06,'2D6E3B',v=6))
P+=[sph((0,-.7,.18),(.15,.18,.13),'9ACD62',s=12), sph((.07,-.82,.24),.025,DK,s=6), sph((-.07,-.82,.24),.025,DK,s=6)]
join('turShell',P,(0,0,.2),tu)
for n,sx,y in(('turFinL',1,-.3),('turFinR',-1,-.3)):
  join(n,[sph((sx*.55,y,.12),(.24,.1,.04),'9ACD62',s=9)],(sx*.38,y,.14),tu)

for o in bpy.data.objects:
  if o.type=='MESH':
    o.data.color_attributes.active_color_index=0; o.data.color_attributes.render_color_index=0
tot=0
for o in bpy.data.objects:
  if o.type=='MESH':
    t=sum(len(p.vertices)-2 for p in o.data.polygons); tot+=t; print(o.name,t)
print('tris',tot)
here=os.path.dirname(os.path.abspath(__file__))
bpy.ops.export_scene.gltf(filepath=os.path.join(here,'../src/assets/island.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_yup=True,export_animations=False,export_texcoords=False)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(here,'island_assets.blend'))
