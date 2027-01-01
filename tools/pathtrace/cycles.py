import bpy,json,numpy as np,math,sys,time
from mathutils import Matrix,Vector
a=dict(x.split('=') for x in sys.argv[1:]);S='/root/pt/scene/';H=json.load(open(S+'scene.json'));t0=time.time()
f32=lambda n:np.fromfile(S+n,'<f4');u32=lambda n:np.fromfile(S+n,'<u4')
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
def mat(k):
    o=H['mat'][k];m=bpy.data.materials.new(k);m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;b=N['Principled BSDF'];out=N['Material Output']
    I=lambda n:b.inputs[n]
    at=N.new('ShaderNodeVertexColor');at.layer_name='C';col=at.outputs['Color'];al=None
    if o.get('map'):
        t=N.new('ShaderNodeTexImage');t.image=bpy.data.images.load(S+o['map'],check_existing=True);t.image.alpha_mode='CHANNEL_PACKED'
        mx=N.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;mx.clamp_result=False;L.new(t.outputs['Color'],mx.inputs[6]);L.new(col,mx.inputs[7]);col=mx.outputs[2];al=t.outputs['Alpha']
        if k=='sign':
            mk=N.new('ShaderNodeMix');mk.data_type='RGBA';L.new(t.outputs['Color'],mk.inputs[0]);L.new(at.outputs['Color'],mk.inputs[6]);mk.inputs[7].default_value=(.85,.83,.76,1);col=mk.outputs[2]
    L.new(col,I('Base Color'));I('Roughness').default_value=max(.04,o.get('rough') or .9);I('Metallic').default_value=o.get('metal') or 0
    if k in('asphalt','bike','bus'):I('Roughness').default_value=.8
    if k in('paint','prius'):I('Coat Weight').default_value=1;I('Coat Roughness').default_value=.05
    if o.get('nmap'):
        n=N.new('ShaderNodeTexImage');n.image=bpy.data.images.load(S+o['nmap']);n.image.colorspace_settings.name='Non-Color';nm=N.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=o['ns'];L.new(n.outputs['Color'],nm.inputs['Color']);L.new(nm.outputs['Normal'],I('Normal'))
    if k=='shopglass':L.new(col,I('Emission Color'));I('Emission Strength').default_value=float(a.get('shop','.6'))
    if o.get('alpha') or k in('wear','decal'):
        if o.get('alpha') and not k.startswith('leaf'):
            g=N.new('ShaderNodeMath');g.operation='GREATER_THAN';g.inputs[1].default_value=.5;L.new(al,g.inputs[0]);al=g.outputs[0]
        L.new(al,I('Alpha'))
    if o.get('op',1)<1:I('Alpha').default_value=.3
    if k.startswith('leaf'):
        g=N.new('ShaderNodeHueSaturation');g.inputs['Value'].default_value=1.0;g.inputs['Saturation'].default_value=.9;L.new(col,g.inputs['Color']);L.new(g.outputs[0],I('Base Color'))
        I('Specular IOR Level').default_value=.25;I('Roughness').default_value=.6;tr=N.new('ShaderNodeBsdfTranslucent');h=N.new('ShaderNodeHueSaturation');h.inputs['Value'].default_value=1.5;h.inputs['Saturation'].default_value=1.1;L.new(col,h.inputs['Color']);L.new(h.outputs[0],tr.inputs['Color'])
        ms=N.new('ShaderNodeMixShader');ms.inputs[0].default_value=.45;tp=N.new('ShaderNodeBsdfTransparent');m2=N.new('ShaderNodeMixShader');b.inputs['Alpha'].default_value=1
        for l in list(L):
            if l.to_socket==I('Alpha'):L.remove(l)
        L.new(b.outputs[0],ms.inputs[1]);L.new(tr.outputs[0],ms.inputs[2]);L.new(al,m2.inputs[0]);L.new(tp.outputs[0],m2.inputs[1]);L.new(ms.outputs[0],m2.inputs[2]);L.new(m2.outputs[0],out.inputs[0])
    return m
mats={k:mat(k) for k in H['mat']}
def obj(name,P,Nn,uv,C,ix,k):
    me=bpy.data.meshes.new(name);n=len(P);q=len(ix)//3;B=np.stack([P[:,0],-P[:,2],P[:,1]],1);me.vertices.add(n);me.vertices.foreach_set('co',B.ravel().astype('f'));me.loops.add(q*3);me.loops.foreach_set('vertex_index',ix.astype('i'));me.polygons.add(q);me.polygons.foreach_set('loop_start',np.arange(0,q*3,3,dtype='i'))
    if uv is not None:
        l=me.uv_layers.new(name='U');l.uv.foreach_set('vector',uv[ix].ravel().astype('f'))
    c=me.color_attributes.new('C','FLOAT_COLOR','POINT');D=np.ones((n,4),'f');D[:,:3]=C;c.data.foreach_set('color',D.ravel());me.update();me.validate()
    if Nn is not None and len(me.loops)==q*3:
        Q=np.stack([Nn[:,0],-Nn[:,2],Nn[:,1]],1);Q/=np.linalg.norm(Q,axis=1,keepdims=True)+1e-9;me.normals_split_custom_set_from_vertices(Q)
    me.materials.append(mats[k]);o=bpy.data.objects.new(name,me);sc.collection.objects.link(o);return o
GC={}
def geo(g):
    if g not in GC:
        o=H['geo'][g];v=o['v'];GC[g]=(f32(o['p']).reshape(v,3),f32(o['n']).reshape(v,3),f32(o['uv']).reshape(v,2) if 'uv' in o else None,f32(o['c']).reshape(v,-1)[:,:3] if 'c' in o else None,u32(o['i']))
    return GC[g]
tris=0
for j,e in enumerate(H['mesh']):
    k=e['mat'];o=H['mat'][k];base=np.array(o['color'] or [1,1,1],'f')*(.62 if k in('flags','plaza','white','pavers','kerb') else .8 if k in('asphalt','bike','bus','tactile') else 1);rep=o.get('rep',[1,1])
    if e.get('crowd'):
        n,v=e['n'],e['v'];P=f32(e['p']).reshape(-1,3);Nn=f32(e['nn']).reshape(-1,3);uv=np.tile(f32(e['uv']).reshape(v,2),(n,1));ix=u32(e['i']);ix=(ix[None]+np.arange(n)[:,None]*v).ravel();C=base[None]
    else:
        p,nn,u,c,i=geo(e['g']);n=e['n'];v=len(p);M=f32(e['m']).reshape(n,4,4) if 'm' in e else np.eye(4,dtype='f')[None]
        ic=f32(e['c']).reshape(n,3) if 'c' in e else np.ones((n,3),'f');cc=c if (c is not None and o['vc']) else np.ones((v,3),'f')
        if k.startswith('leaf') or k=='bark': # real instances
            me=None
            for q in range(n):
                if me is None or True:
                    if q==0:
                        ob=obj(f'{k}{j}',p,nn,u*rep if u is not None else None,np.minimum(cc*base*ic.mean(0),.95),i,k);me=ob.data
                    else: ob=bpy.data.objects.new(f'{k}{j}_{q}',me);sc.collection.objects.link(ob)
                X=Matrix(M[q].T.tolist());R=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)));ob.matrix_world=R@X@R.inverted();tris+=len(i)//3
            continue
        P=(np.einsum('vi,nij->nvj',p,M[:,:3,:3])+M[:,None,3,:3]).reshape(-1,3);S2=(M[:,:3,:3]**2).sum(2);Nn=np.einsum('vi,nij->nvj',nn,M[:,:3,:3]/np.maximum(S2,1e-9)[:,:,None]).reshape(-1,3);C=np.minimum((cc[None]*ic[:,None]).reshape(-1,3)*base,2.9 if o.get('map') else .9);ix=(i[None]+np.arange(n,dtype='u4')[:,None]*v).ravel();uv=None
        if u is not None:
            if 'cell' in e:
                w=f32(e['cell']);s=2. if k=='shopglass' else 4.;of=np.stack([w%s,s-1-np.floor(w/s)],1);uv=((of[:,None]+np.clip(u,.01,.99)[None])/s).reshape(-1,2)
            else: uv=np.tile(u*rep,(n,1))
    if uv is not None and o.get('flip') is False: uv=np.stack([uv[:,0],1-uv[:,1]],1)
    tris+=len(ix)//3;obj(f'{k}{j}',P,Nn,uv,C,ix,k)
print('built',round(time.time()-t0,1),'tris',tris,flush=True)
cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co;X=Matrix(np.array(H['cam']['m']).reshape(4,4).T.tolist());R=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)));co.matrix_world=R@X;cam.sensor_fit='VERTICAL';cam.angle=math.radians(H['cam']['fov']);cam.clip_end=3000;cam.clip_start=.1
d=H['sun'];d=Vector((d[0],-d[2],d[1]));el=math.radians(float(a['el'])) if 'el' in a else math.asin(d.z);az=math.atan2(d.x,d.y)+math.radians(float(a.get('az',0)))
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;nt=w.node_tree;s=nt.nodes.new('ShaderNodeTexSky');print([x.identifier for x in s.bl_rna.properties['sky_type'].enum_items],[p for p in dir(s) if not p.startswith(('_','bl_'))][-40:])
s.sky_type='MULTIPLE_SCATTERING';s.sun_elevation=el;s.sun_rotation=az;s.sun_size=math.radians(float(a.get('size',1.2)));s.sun_intensity=float(a.get('sun',1));s.altitude=10
for q in('aerosol_density','dust_density'):
    if hasattr(s,q):setattr(s,q,float(a.get('aer',1.5)))
nt.links.new(s.outputs[0],nt.nodes['Background'].inputs[0]);nt.nodes['Background'].inputs[1].default_value=float(a.get('sky',.1))
r=sc.render;r.engine='CYCLES';cy=sc.cycles;cy.device='CPU';cy.samples=int(a.get('n',16));cy.use_adaptive_sampling=True;cy.adaptive_threshold=.03;cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.max_bounces=int(a.get('b',8));cy.diffuse_bounces=min(5,int(a.get('b',8)));cy.transparent_max_bounces=24;cy.sample_clamp_indirect=6;cy.caustics_reflective=False;cy.caustics_refractive=False
r.resolution_x=int(a.get('w',600));r.resolution_y=r.resolution_x*2//3;r.resolution_percentage=100;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Base Contrast';sc.view_settings.exposure=float(a.get('ev',0));vl=sc.view_layers[0];vl.use_pass_mist=True;w.mist_settings.start=20;w.mist_settings.depth=900
sc.render.image_settings.media_type='MULTI_LAYER_IMAGE' if hasattr(sc.render.image_settings,'media_type') else None
sc.render.image_settings.file_format='OPEN_EXR_MULTILAYER';r.filepath=a['o']+'.exr'
if 'save' in a: bpy.ops.wm.save_as_mainfile(filepath='/root/pt/s.blend')
t1=time.time();bpy.ops.render.render(write_still=True);print('render',round(time.time()-t1,1))
sc.render.image_settings.media_type='IMAGE';sc.render.image_settings.file_format='PNG';bpy.data.images['Render Result'].save_render(a['o']+'.png',scene=sc)
