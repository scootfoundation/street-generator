# Measures the surroundings of a place in Auckland from open survey data: roofs, heights and trees within 1.7 km.
#   pip install rasterio pyproj scipy pillow
#   python3 measure.py work-folder [lat lon]        downloads (about 2 minutes), then writes work-folder/raw.json
#   node pack.mjs work-folder/raw.json ../../assets/around/valley-road.json nz
# Ground and surface heights: Auckland LiDAR 1 m DEM and DSM (2024). Photos: Auckland 0.075 m urban aerial photos (2024).
# Both from LINZ and Auckland Council, CC BY 4.0, in the public buckets nz-elevation and nz-imagery. The photos only give
# the colour of each roof and crown; no photo is kept. Outlines and streets: OpenStreetMap, ODbL.
# For another town, change the folder names and sheet numbers below, and add the place to PLACES in js/around/survey.js.
import json,os,re,sys,urllib.parse,urllib.request
import numpy as np,rasterio
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageDraw
from pyproj import Transformer
from rasterio.warp import Resampling
from scipy import ndimage as nd
os.environ.setdefault('GDAL_DISABLE_READDIR_ON_OPEN','EMPTY_DIR')
D=sys.argv[1].rstrip('/')+'/';lat,lon=(float(v) for v in sys.argv[2:4]) if len(sys.argv)>3 else (-36.876,174.75102)
R=1700;n=2*R;KX=111320*np.cos(np.radians(lat));KZ=110540
T=Transformer.from_crs(4326,2193,always_xy=True);I=Transformer.from_crs(2193,4326,always_xy=True);E0,N0=T.transform(lon,lat)
def lst(b,p):
    out=[];tok=''
    import urllib.parse as u
    while 1:
        t=urllib.request.urlopen(f'https://{b}.s3-ap-southeast-2.amazonaws.com/?list-type=2&prefix={p}'+(('&continuation-token='+u.quote(tok)) if tok else '')).read().decode()
        out+=re.findall(r'<Key>([^<]*\.tiff)',t);m=re.search('<NextContinuationToken>([^<]*)',t)
        if not m:return out
        tok=m[1]
def grid(b,pre,res,bands,out,half):
    n=int(2*half/res); A=np.zeros((bands,n,n),np.float32 if bands==1 else np.uint8); 
    if bands==1:A[:]=np.nan
    tr=from_origin(E0-half,N0+half,res,res)
    def one(k):
        try:
            with rasterio.open(f'/vsicurl/https://{b}.s3-ap-southeast-2.amazonaws.com/{k}') as s:
                B=s.bounds
                if B.right<E0-half or B.left>E0+half or B.top<N0-half or B.bottom>N0+half:return None
                w=rasterio.windows.from_bounds(max(B.left,E0-half),max(B.bottom,N0-half),min(B.right,E0+half),min(B.top,N0+half),s.transform)
                W=int(round(w.width*s.res[0]/res));H=int(round(w.height*s.res[0]/res))
                if W<1 or H<1:return None
                d=s.read(list(range(1,bands+1)),window=w,out_shape=(bands,H,W),resampling=Resampling.average)
                return d,int(round((max(B.left,E0-half)-E0+half)/res)),int(round((N0+half-min(B.top,N0+half))/res)),s.nodata
        except Exception as e: print(k,e);return None
    with ThreadPoolExecutor(12) as ex:
        for r in ex.map(one,pre):
            if r is None: continue
            d,x,y,nd=r; h=min(d.shape[1],n-y);w=min(d.shape[2],n-x);d=d[:,:h,:w]
            if bands==1:
                d=np.where((d==nd)|(d<-100),np.nan,d);t=A[:,y:y+h,x:x+w];A[:,y:y+h,x:x+w]=np.where(np.isnan(d),t,d)
            else:A[:,y:y+h,x:x+w]=np.where(d.sum(0)>0,d,A[:,y:y+h,x:x+w])
    np.save(out,A[0] if bands==1 else A); print(out,A.shape,np.isnan(A).mean() if bands==1 else (A.sum(0)==0).mean())
def download():
    a=f'(around:1750,{lat},{lon})'
    q=f'[out:json][timeout:90];(way{a}[building];relation{a}[building];way{a}[highway];way{a}[leisure~"^(park|garden|pitch|playground)$"];way{a}[landuse];way{a}[natural~"^(water|wood|scrub)$"];way{a}[amenity=parking];);out geom;'
    open(D+'osm.json','wb').write(urllib.request.urlopen('https://ovp.dresel.systems/api-oc/interpreter',urllib.parse.urlencode({'data':q}).encode()).read())
    for k in('dem','dsm'):
        ks=[x for d in('auckland-part-1_2024','auckland-part-2_2024') for x in lst('nz-elevation',f'auckland/{d}/{k}_1m/2193/BA')]
        grid('nz-elevation',ks,1,1,D+k+'.npy',R)
    def near(x): # sheets BA31 and BA32 lie side by side, 50 columns each
        m=re.search(r'(BA3\d)_1000_(\d\d)(\d\d)',x);return abs(int(m[2])-40)<=4 and abs(int(m[3])+(50 if m[1]=='BA32' else 0)-50.5)<=6
    grid('nz-imagery',[x for s in('BA31','BA32') for x in lst('nz-imagery',f'auckland/auckland_2024_0.075m/rgb/2193/{s}_1000_') if near(x)],.3,3,D+'rgb.npy',R)
if not os.path.exists(D+'rgb.npy'):download()
ndsm=np.load(D+'dsm.npy')-np.load(D+'dem.npy');rgb=np.load(D+'rgb.npy');rgb=np.stack([nd.zoom(c.astype(np.float32),n/rgb.shape[1],order=1) for c in rgb])
els=json.load(open(D+'osm.json'))['elements']
loc=lambda g:[[round((p['lon']-lon)*KX,1),round((lat-p['lat'])*KZ,1)] for p in g if p]
def px(g):
    X,Y=T.transform([p['lon'] for p in g if p],[p['lat'] for p in g if p]);return [(x-E0+R,N0+R-y) for x,y in zip(X,Y)]
out=dict(bld=[],roads=[],land=[],trees=[]);lab=Image.new('I',(n,n));dr=ImageDraw.Draw(lab)
def outlines(e):
    if e['type']=='way':yield e['geometry']
    elif e['type']=='relation':
        for m in e['members']:
            if m['role']=='outer' and m.get('geometry'):yield m['geometry']
for e in els:
    t=e.get('tags',{})
    if 'building' in t:
        if t['building'] in('roof','carport'):continue
        for g in outlines(e):
            if len(g)<4:continue
            p=px(g);out['bld'].append(dict(p=loc(g)[:-1],t=t['building']));dr.polygon(p,fill=len(out['bld']))
    elif 'highway' in t and e['type']=='way':
        if t.get('tunnel') or t['highway'] in('corridor','steps','footway','path') or int(t.get('layer','0') or 0)<0:continue
        out['roads'].append(dict(p=loc(e['geometry']),t={k:v for k,v in t.items() if k in('highway','lanes','width','service','oneway','cycleway','name')}))
    elif e['type']=='way' and len(e.get('geometry',[]))>3:
        k='park' if t.get('leisure') or t.get('landuse') in('grass','cemetery','recreation_ground') else 'wood' if t.get('natural') in('wood','scrub') or t.get('landuse')=='forest' else 'water' if t.get('natural')=='water' else 'parking' if t.get('amenity')=='parking' else 'paved' if t.get('landuse') in('retail','commercial','industrial') else ''
        if k:out['land'].append(dict(k=k,p=loc(e['geometry'])[:-1]))
L=np.array(lab);B=L>0
idx=nd.find_objects(L);hsv=None;keep=[]
for i,b in enumerate(out['bld']):
    s=idx[i] if i<len(idx) else None
    if s is None:continue
    m=L[s]==i+1;h=ndsm[s][m]
    if m.sum()<14:continue
    q=np.percentile(h,[25,50,92]);
    if q[1]<1.6:continue            # gone since the map was drawn
    hi=h>q[0];c=rgb[:,s[0],s[1]][:,m][:,hi];c=np.median(c,1)
    b.update(lo=round(float(q[0]),1),mid=round(float(q[1]),1),hi=round(float(q[2]),1),c=[int(v) for v in c]);keep.append(b)
out['bld']=keep
tree=(ndsm>2.2)&~nd.binary_dilation(B,iterations=1);tree=nd.binary_opening(tree,iterations=1)
ch=nd.gaussian_filter(np.where(tree,ndsm,0),1.1)
mk=np.zeros_like(B)
for lo,hi,w in((2,6,5),(6,11,7),(11,60,11)):
    mk|=(ch==nd.maximum_filter(ch,size=w))&(ch>=lo)&(ch<hi)
ys,xs=np.nonzero(mk&tree);mi=np.zeros((n,n),np.int32);mi[ys,xs]=np.arange(1,len(xs)+1)
d,(iy,ix)=nd.distance_transform_edt(mi==0,return_indices=True);own=np.where(tree&(d<12),mi[iy,ix],0)
area=np.bincount(own.ravel(),minlength=len(xs)+1)
cols=[np.bincount(own.ravel(),weights=rgb[k].ravel(),minlength=len(xs)+1)/np.maximum(area,1) for k in range(3)]
lo,la=I.transform(E0-R+xs+.5,N0+R-ys-.5)
for j,(x,y) in enumerate(zip(xs,ys)):
    a=area[j+1]
    if a<5:continue
    c=[int(v[j+1]) for v in cols]
    out['trees'].append([round((lo[j]-lon)*KX,1),round((lat-la[j])*KZ,1),round(float(ndsm[y,x]),1),round(float(np.sqrt(a/np.pi)),1),*c])
json.dump(out,open(D+'raw.json','w'));print({k:len(v) for k,v in out.items()})
t=np.array(out['trees']);print('h',np.percentile(t[:,2],[10,25,50,75,90,98]),'r',np.percentile(t[:,3],[10,25,50,75,90,98]))
h=np.array([b['mid'] for b in out['bld']]);print('bh',np.percentile(h,[5,25,50,75,95]),'rise',np.percentile([b['hi']-b['lo'] for b in out['bld']],[10,50,90]))
