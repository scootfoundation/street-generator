#!/usr/bin/env python3
"""Makes assets/landmarks: the shapes of well-known tall buildings, one file per 5 degree square.

  python3 tools/make-landmarks.py WORKDIR [list shapes auckland bake cells]

list      tall structures worldwide, with how many Wikipedias cover each (Wikidata, CC0)
shapes    their building outlines and parts (OpenStreetMap, ODbL), about 25 minutes, a dozen landmarks a request;
          carries on where it stopped. Please do not run it more often than needed: volunteers pay for the server
auckland  every building of about 60 m and up in central Auckland, which stands behind Dominion Road
bake      picks the parts that belong to each landmark and reads their tags; says which had no usable shape
cells     adds the height of the ground (Terrain Tiles) and writes the files

One landmark: [name, lat, lon, height, ground above sea level, Wikipedias, parts]. One part: [bottom, top, roof shape,
roof height, roof direction, material, wall colour, roof colour, outline, holes..., ridge runs across]. Parts are in
tenths of a metre, east and south of the landmark. js/real/landmarks.js turns them into surfaces. Needs Pillow."""
import collections,csv,io,json,math,os,re,subprocess,sys,time
from concurrent.futures import ThreadPoolExecutor
import concurrent.futures as cf
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets','landmarks')
def q(s):
    r=subprocess.run(['curl','-s','-m','75','-A','street-generator-dev','-H','Accept: text/csv','https://query.wikidata.org/sparql','--data-urlencode','query='+s],capture_output=True,text=True).stdout
    return list(csv.DictReader(io.StringIO(r)))

def step_list():
    A=q('SELECT ?i ?h ?c ?s WHERE { ?v wikibase:quantityAmount ?h ; wikibase:quantityUnit wd:Q11573 . FILTER(?h >= 40 && ?h < 900) ?i p:P2048/psv:P2048 ?v . ?i wdt:P625 ?c ; wikibase:sitelinks ?s . FILTER(?s >= 25) }')
    print(len(A)); A+=q('SELECT ?i ?h ?c ?s WHERE { ?v wikibase:quantityAmount ?h ; wikibase:quantityUnit wd:Q11573 . FILTER(?h >= 88 && ?h < 900) ?i p:P2048/psv:P2048 ?v . ?i wdt:P625 ?c ; wikibase:sitelinks ?s . FILTER(?s >= 8) }')
    D={}
    for r in A:
        k=r['i'].split('/')[-1]; m=re.match(r'Point\(([-\d.]+) ([-\d.]+)\)',r['c'])
        if not m: continue
        d=D.setdefault(k,dict(h=0,s=int(r['s']),lon=float(m[1]),lat=float(m[2]))); d['h']=max(d['h'],float(r['h']))
    ks=list(D); print(len(ks))
    for i in range(0,len(ks),300):
        for r in q('SELECT ?i ?l (GROUP_CONCAT(DISTINCT ?tl;separator="|") AS ?t) (SAMPLE(?e) AS ?x) WHERE { VALUES ?i {'+' '.join('wd:'+k for k in ks[i:i+300])+'} ?i wdt:P31 ?c . ?c rdfs:label ?tl FILTER(LANG(?tl)="en") OPTIONAL{?i rdfs:label ?l FILTER(LANG(?l)="en")} OPTIONAL{?i wdt:P576 ?e} } GROUP BY ?i ?l'):
            D[r['i'].split('/')[-1]].update(n=r['l'],t=r['t'],x=r['x'])
    json.dump(D,open('wd.json','w'))
    D=json.load(open('wd.json'))
    A=q('SELECT ?i ?h ?c ?s WHERE { ?v wikibase:quantityAmount ?h ; wikibase:quantityUnit wd:Q11573 . FILTER(?h >= 150 && ?h < 900) ?i p:P2048/psv:P2048 ?v . ?i wdt:P625 ?c ; wikibase:sitelinks ?s . FILTER(?s >= 4 && ?s < 8) }')
    new=[]
    for r in A:
        k=r['i'].split('/')[-1]; m=re.match(r'Point\(([-\d.]+) ([-\d.]+)\)',r['c'])
        if k in D or not m: continue
        D[k]=dict(h=float(r['h']),s=int(r['s']),lon=float(m[1]),lat=float(m[2])); new.append(k)
    for i in range(0,len(new),300):
        for r in q('SELECT ?i ?l (GROUP_CONCAT(DISTINCT ?tl;separator="|") AS ?t) (SAMPLE(?e) AS ?x) WHERE { VALUES ?i {'+' '.join('wd:'+k for k in new[i:i+300])+'} ?i wdt:P31 ?c . ?c rdfs:label ?tl FILTER(LANG(?tl)="en") OPTIONAL{?i rdfs:label ?l FILTER(LANG(?l)="en")} OPTIONAL{?i wdt:P576 ?e} } GROUP BY ?i ?l'):
            D[r['i'].split('/')[-1]].update(n=r['l'],t=r['t'],x=r['x'])
    bad=re.compile(r'waterfall|bridge|viaduct|\bdam\b|power station|mountain|\bhill\b|volcan|park|tree|wreck|coaster|destroyed|demolished|proposed|under construction|unfinished|guyed|mast|chimney|cliff|rock|island|cave|amusement|ride|ship|geyser|crane|canyon|peak|lake|river|wind|pylon|quarry|city$|human settlement|town|village',re.I)
    ok=re.compile(r'skyscraper|tower|church|cathedral|basilica|mosque|minaret|temple|monument|statue|obelisk|column|building|hotel|hall|capitol|parliament|palace|castle|pyramid|arch|lighthouse|museum|memorial|mausoleum|stadium|opera|concert|library|university|pagoda|stupa|Ferris|structure|landmark|daibutsu|sculpture|chapel|observ',re.I)
    K={}
    for k,d in D.items():
        t=d.get('t','')
        if not d.get('n') or d.get('x') or not ok.search(t): continue
        tt='|'.join(x for x in t.split('|') if not re.search('transmitter mast|World Heritage|Unesco|Rathaus',x))
        if bad.search(tt) and not(d['s']>60 and not re.search('destroyed|demolished|proposed',tt)): continue
        if re.search('bridge',tt): continue
        K[k]=d
    for k,n,h,la,lo,s in [('Q12506','Hagia Sophia',55,41.00855,28.98,150),('Q157229','Frauenkirche Dresden',91,51.0519,13.7416,60)]: K.setdefault(k,dict(n=n,h=h,lat=la,lon=lo,s=s,t=''))
    json.dump(K,open('cand.json','w'))

def step_shapes():
    os.makedirs("raw",exist_ok=True)
    K=json.load(open('cand.json'))
    def part(lat,lon):
        if lon>110 and lat< -8 or lon>155 and lat<20 or lon< -140 and lat<15: return 'api-oc'
        if -170<lon< -30: return 'api-na' if lat>23 and not(lat<27 and lon>-80) else 'api-ca' if lat>7 and not(lat<12.6 and lon>-77.3) else 'api-sa'
        if lat<36 and -26<lon<52 and not(lat>29 and lon>34) and not(lat>12.5 and lon>42) and not(lat>34.4 and lon>20): return 'api-af'
        if lat>34 and lon<45 and not(lat<42 and lon>29.5) or lat>42 and lon<60: return 'api'
        return 'api-as'
    B={}
    for k,d in sorted(K.items(),key=lambda x:-x[1]['s']):
        if not os.path.exists(f'raw/{k}.json'): B.setdefault(part(d['lat'],d['lon']),[]).append(k)
    N=12
    def run(r):
        L=B[r]
        for i in range(0,len(L),N):
            ks=L[i:i+N]; u=''
            for k in ks:
                d=K[k]; a=f"(around:{max(60,min(140,d['h']*.5)):.0f},{d['lat']:.5f},{d['lon']:.5f})"
                u+=f'way{a}["building:part"];relation{a}["building:part"];way{a}[building][~"^(height|wikidata|building:levels)$"~"."];relation{a}[building][~"^(height|wikidata|building:levels)$"~"."];way{a}[man_made=tower];relation{a}[man_made=tower];way["wikidata"="{k}"]{a};relation["wikidata"="{k}"]{a};'
            q=f'[out:json][timeout:100];({u});out body geom;'
            for t in range(3):
                T=time.time(); p=subprocess.run(['curl','-s','-m','110','-A','street-generator-dev',f'https://ovp.dresel.systems/{r}/interpreter','--data-urlencode','data='+q],capture_output=True,text=True).stdout
                try: E=json.loads(p); assert not E.get('remark'); E=E['elements']; break
                except Exception as e: print(r,i,'fail',p[:120].replace('\n',' '),flush=True); time.sleep(8*(t+1)); E=None
            if E is None: continue
            print(r,i,len(L),len(E),len(p)//1024,'KB',round(time.time()-T,1),flush=True)
            for k in ks:
                d=K[k]; kx=111320*math.cos(d['lat']*math.pi/180); o=[]
                for e in E:
                    b=e.get('bounds'); 
                    if not b: continue
                    x=max(b['minlon']-d['lon'],0,d['lon']-b['maxlon'])*kx; z=max(b['minlat']-d['lat'],0,d['lat']-b['maxlat'])*110540
                    if math.hypot(x,z)<150: o.append(e)
                json.dump(o,open(f'raw/{k}.json','w'))
    with cf.ThreadPoolExecutor(3) as x: list(x.map(run,list(B)))
    print({r:len(l) for r,l in B.items()})

def step_auckland():
    # six floors and up: these fill in the horizon between the towers
    around='(around:6000,-36.8585,174.7600)[building]';tall='[height~"^([2-9][0-9]|[1-9][0-9][0-9])([.]|$| )"]';floors='["building:levels"~"^([6-9]|[1-9][0-9])$"]'
    q='[out:json][timeout:100];('+''.join(f'{k}{around}{w};' for k in('way','relation') for w in(tall,floors))+')->.a;(.a;way(around.a:1)["building:part"];);out body geom;'
    p=subprocess.run(['curl','-s','-m','110','-A','street-generator-dev','https://ovp.dresel.systems/api-oc/interpreter','--data-urlencode','data='+q],capture_output=True,text=True).stdout
    open('akl.json','w').write(p);
    E=json.load(open('akl.json'))['elements'];K=json.load(open('cand.json'));n=0
    kx=111320*math.cos(-36.85*math.pi/180)
    for e in E:
        t=e['tags']
        if 'building:part' in t or t.get('wikidata') in K: continue
        b=e['bounds'];la=(b['minlat']+b['maxlat'])/2;lo=(b['minlon']+b['maxlon'])/2;h=float(t['height']) if t.get('height') else float(t['building:levels'])*3.3
        k='osm-%s-%d'%(e['type'],e['id']);near=[q for q in E if max(q['bounds']['minlon']-b['maxlon'],b['minlon']-q['bounds']['maxlon'],0)*kx<1 and max(q['bounds']['minlat']-b['maxlat'],b['minlat']-q['bounds']['maxlat'],0)*110540<1 and (q is e or 'building:part' in q['tags'])]
        e['tags']=dict(t,wikidata=k,height=str(h));K[k]=dict(n=t.get('name',''),h=h,lat=la,lon=lo,s=2,t='skyscraper',x='');json.dump(near,open(f'raw/{k}.json','w'));n+=1
    json.dump(K,open('cand.json','w'));print(n)

K={}
try: from PIL import ImageColor
except ImportError: ImageColor=None
NAMED=dict(white='#f2f2ee',black='#1c1c1e',grey='#808080',gray='#808080',red='#a33a30',brown='#7a5238',silver='#b9bdc0',gold='#c9a04a',green='#5d7f63',blue='#4d6f94',yellow='#d8bd62',beige='#dccfae',orange='#cc7037',tan='#c7ae86',lightgrey='#c8c8c6',darkgrey='#55575a',lightgray='#c8c8c6',darkgray='#55575a',lightblue='#a9c3d4',darkgreen='#3c5c44',copper='#6f9c86',cream='#e8dfc4',darkblue='#2d4460')
def col(c):
    if not c: return None
    c=c.strip().lower().split(';')[0]
    if c in NAMED: return NAMED[c]
    if re.fullmatch('#[0-9a-f]{3}',c): return '#'+''.join(x*2 for x in c[1:])
    if re.fullmatch('#[0-9a-f]{6}',c): return c
    try: return '#%02x%02x%02x'%ImageColor.getrgb(c)[:3]
    except Exception: return None
def num(v):
    if not v: return None
    v=v.replace(',','.'); m=re.match(r"\s*(-?[\d.]+)\s*(ft|'|feet)?",v)
    try: return float(m[1])*(.3048 if m[2] else 1)
    except Exception: return None
def area(r): return sum(r[i-1][0]*r[i][1]-r[i][0]*r[i-1][1] for i in range(len(r)))/2
def inside(r,x,z):
    c=False
    for i in range(len(r)):
        a,b=r[i],r[i-1]
        if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]: c=not c
    return c
def cen(r):
    A=area(r)
    if abs(A)<.01: return [sum(p[0] for p in r)/len(r),sum(p[1] for p in r)/len(r)]
    x=z=0
    for i in range(len(r)):
        a,b=r[i-1],r[i]; k=a[0]*b[1]-b[0]*a[1]; x+=(a[0]+b[0])*k; z+=(a[1]+b[1])*k
    return [x/6/A,z/6/A]
def dseg(p,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1]; l=dx*dx+dz*dz; f=0 if not l else max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l)); return math.hypot(a[0]+dx*f-p[0],a[1]+dz*f-p[1])
def near(r,p,m): return inside(r,*p) or any(dseg(p,r[i-1],r[i])<m for i in range(len(r)))
def thin(r,e):
    out=r[:]; ch=True
    while ch and len(out)>4:
        ch=False
        for i in range(len(out)):
            if dseg(out[i],out[i-1],out[(i+1)%len(out)])<e: del out[i]; ch=True; break
    return out
def join(ws): # outer ways of a relation into rings
    ws=[w[:] for w in ws if len(w)>1]; R=[]
    while ws:
        w=ws.pop()
        while math.dist(w[0],w[-1])>.05:
            for i,q in enumerate(ws):
                if math.dist(w[-1],q[0])<.05: w+=q[1:]; del ws[i]; break
                if math.dist(w[-1],q[-1])<.05: w+=q[::-1][1:]; del ws[i]; break
            else: break
        else:
            if len(w)>3: R.append(w[:-1])
    return R
def shapes(e,la,lo):
    kx=111320*math.cos(la*math.pi/180); xz=lambda g:[((p['lon']-lo)*kx,(la-p['lat'])*110540) for p in g if p]
    if e['type']=='way':
        r=xz(e.get('geometry',[])); return [(r[:-1],[])] if len(r)>3 and math.dist(r[0],r[-1])<.05 else []
    M=e.get('members',[]); o=join([xz(m['geometry']) for m in M if m.get('role') in('outer','outline','') and m.get('geometry')]); h=join([xz(m['geometry']) for m in M if m.get('role')=='inner' and m.get('geometry')])
    return [(r,[q for q in h if inside(r,*q[0])]) for r in o]
SHAPE={'pyramidal':'p','cone':'p','conical':'p','spire':'p','dome':'d','spherical':'d','onion':'o','skillion':'s','gabled':'g','hipped':'h','half-hipped':'g','gambrel':'g','mansard':'g','round':'r','side_hipped':'g','saltbox':'g','circular':'d'}
WIN=re.compile('skyscraper|tower block|office|hotel|residential|apartment|building complex|multi',re.I); HOLY=re.compile('church|cathedral|basilica|mosque|temple|chapel|monument|memorial|castle|palace|mausoleum|museum|opera|stadium|pagoda|minaret',re.I)
UNBUILT={'2 World Trade Center','15 Penn Plaza','3 Hudson Boulevard'} # on the map, but not standing when last checked, January 2027
SKIP={'Q62939'} # only a plain outline of a shape that is anything but plain
LIFT={'Q9202':93}
# iron towers, which plain outlines cannot show: [height, half the width there]..., where the legs join, colours
IRON={'Q243':([[0,62.4,0],[57.6,33,1],[115.7,18.5,1],[276,5.2,1],[330,.6,0]],150,'#75603f',''),'Q183536':([[0,40,0],[55,23,0],[145,10.5,1],[250,4,1],[333,.5,0]],95,'#d2512b','#e9e6de')}
disc=lambda x,z,r,n=10:([(x+r*math.cos(i/n*2*math.pi),z+r*math.sin(i/n*2*math.pi)) for i in range(n)],[])
# the map has only Liberty's pedestal: a plain figure to stand on it. x, z, radius, foot, top, shape
FIGURE={'Q9202':('#7fa796',[(0,0,5.4,46.9,58,''),(0,0,4.7,58,69,''),(0,0,3.9,69,77,''),(0,0,2.3,77,85,'d'),(2.6,2.6,1.1,72,89.5,''),(2.6,2.6,1.6,89.5,93,'p'),(-2.6,1.6,1.6,64,73,'')])}
SQUARE={'Q37200':(230.3,146.6),'Q208358':(215.3,143.5),'Q216865':(53,260,-9,'#d9d6cd')} # plain pyramids: side, height, turned by, colour
# Auckland's Sky Tower is mapped as a few pale rings, and its dark glass bands are what people know it by: modelled here, on the mapped spot and to its real height. [from, to, radius there, radius at the top, glass?] in metres
SKY=[(0,168,6.2,5.8),(160,163,7.4,7.4),(168,176,5.8,8.6),(176,181,9,9.6,1),(181,182.5,10.4,11),(182.5,187,11,16.5),(187,191,16.6,17.4,1),(191,192.4,19,19),(192.4,196.5,14.6,14.2,1),(196.5,197.8,15.4,15.4),(197.8,202,12.4,12,1),(202,203.4,13,13),(203.4,214,9.4,7.6),(214,215.6,9.6,9.6),(215.6,224,6.4,5.8,1),(224,226,8.2,8.2),(226,246,4.1,3.6),(246,247.4,5.4,5.4),(247.4,272,2.7,2.4),(272,273,3.6,3.6),(273,300,1.7,1.4),(300,301,2.2,2.2),(301,328,.9,.5)]
def skytower(x,z,pale='#8f8a88',dark='#0e151b'):
    r1=lambda P:[round(v*10) for p in P for v in p]
    o=[[round(a*10),round(b*10),'f',round(t/r*1000),-1,'c',dark if g else pale,'',r1(disc(x,z,r,20)[0]),0] for a,b,r,t,*g in SKY]
    for i in range(8): # the legs: thin fins that slope up to the shaft
        a=i*math.pi/4; c,s=math.cos(a),math.sin(a); R=[(x+c*u-s*v,z+s*u+c*v) for u,v in((5,-1),(14,-1),(14,1),(5,1))]; R=R if area(R)>0 else R[::-1]
        o.append([0,340,'s',338,(90+i*45)%360,'c',pale,'',r1(R),0])
    return o
def bake(k):
    d=K[k]
    if k in SKIP or d['n'] in UNBUILT: return None,'skip'
    if k in LIFT: d['h']=LIFT[k]
    f=f'raw/{k}.json'
    if not os.path.exists(f): return None,'nofile'
    E=json.load(open(f)); la,lo=d['lat'],d['lon']; t=d.get('t',''); P=[];B=[]
    for e in E:
        T=e['tags']
        if 'building:part' in T and T['building:part']!='no':
            for s in shapes(e,la,lo): P.append((T,s,cen(s[0])))
        else:
            for s in shapes(e,la,lo):
                if abs(area(s[0]))>4: B.append((T,s,e))
    hk=lambda b:num(b[0].get('height')) or (num(b[0].get('building:levels')) or 0)*3.5
    O=[b for b in B if b[0].get('wikidata')==k and 'building' in b[0]] or [b for b in B if b[0].get('wikidata')==k and abs(area(b[1][0]))<30000]
    if not O:
        O=[b for b in B if inside(b[1][0],0,0)]; 
        if O: O=[max(O,key=lambda b:(hk(b),-abs(area(b[1][0]))))]
    L=[p for p in P if any(near(b[1][0],p[2],2) for b in O)] if O else []
    if not O and P: # a cluster of parts that touch, from the one nearest the point
        p0=min(P,key=lambda p:0 if inside(p[1][0],0,0) else min(math.hypot(*q) for q in p[1][0]))
        if inside(p0[1][0],0,0) or min(math.hypot(*q) for q in p0[1][0])<25:
            L=[p0];rest=[p for p in P if p is not p0];ch=True
            while ch:
                ch=False
                for p in rest[:]:
                    if math.hypot(*p[2])<90 and any(near(q[1][0],c,.6) for q in L for c in p[1][0][:40]): L.append(p);rest.remove(p);ch=True
    
    if k in IRON:
        p,j,c,c2=IRON[k]; r=max((b[1][0] for b in O),key=lambda r:abs(area(r)),default=None); e=max(((r[i-1],r[i]) for i in range(len(r))),key=lambda e:math.dist(*e)) if r else ((0,0),(1,0)); d['h']=p[-1][0]
        if r: c0=cen(r); d['lat']-=c0[1]/110540; d['lon']+=c0[0]/(111320*math.cos(la*math.pi/180))
        return [[0,p[-1][0]*10,'L',0,round(math.degrees(math.atan2(e[1][1]-e[0][1],e[1][0]-e[0][0]))),'m',c,c2,[round(v*10) for q in p for v in q[:2]],sum(1<<i for i,q in enumerate(p) if q[2])*1000+j]],'iron'
    if d['n']=='Sky Tower' and -37<la<-36:
        x,z=max((c for T,s,c in L if (num(T.get('height')) or 0)>280),key=lambda c:-math.hypot(*c)); return skytower(x,z),'model'
    top=lambda T:num(T.get('height')) or ((num(T.get('building:levels')) or 0)+(num(T.get('building:min_level')) or 0)*0)*3.5
    out=[];win=bool(WIN.search(t)) and not HOLY.search(t); gen='stone' if HOLY.search(t) else 'win' if win else 'conc'
    def put(T,s,y0,y1,sh,rh,c=None,m=None):
        r=thin(s[0],.12 if len(s[0])<40 else .25); 
        if len(r)<3 or abs(area(r))<.15: return
        if area(r)<0: r=r[::-1]
        hs=[thin(h,.3) for h in s[1] if abs(area(h))>6]; hs=[h[::-1] if area(h)>0 else h for h in hs]
        mt=(T.get('building:material') or T.get('material') or '').lower(); c=c or col(T.get('building:colour') or T.get('building:color') or T.get('colour')); rc=col(T.get('roof:colour') or T.get('roof:color'))
        w='w' if win and not re.search('metal|steel',mt) and y1-y0>7 else 'g' if re.search('glass|mirror',mt) else 'm' if re.search('metal|steel|copper|gold|alum',mt) else 'c'
        if w=='w' and (mt in('brick','stone','limestone','concrete','masonry','sandstone','granite') ): w='b'
        a=num(T.get('roof:direction')); 
        if a is None: a={'n':0,'ne':45,'e':90,'se':135,'s':180,'sw':225,'w':270,'nw':315,'nne':22.5,'ene':67.5,'ese':112.5,'sse':157.5,'ssw':202.5,'wsw':247.5,'wnw':292.5,'nnw':337.5}.get((T.get('roof:direction') or '').lower())
        out.append([round(y0*10),round(y1*10),sh,round(rh*10),-1 if a is None else round(a),w,c or '',rc or '',*[[round(v*10) for p in q for v in p] for q in [r,*hs]], 1 if T.get('roof:orientation')=='across' else 0])
    if k in SQUARE:
        a,h,w,c=(*SQUARE[k],0,'#c8ad7c')[:4] if len(SQUARE[k])<4 else SQUARE[k]; a/=math.sqrt(2)
        put({},([(a*math.cos(math.radians(w+t)),a*math.sin(math.radians(w+t))) for t in (-135,-45,45,135)],[]),0,h,'p',h,c); return out,'pyramid'
    if k in FIGURE:
        q=[c for T,s,c in L if (num(T.get('height')) or 0)>40]; q=q[0] if q else [0,0]
        for x,z,r,a,b,sh in FIGURE[k][1]: put({},disc(q[0]+x,q[1]+z,r),a,b,sh,min(b-a,4) if sh else 0,FIGURE[k][0])
    for T,s,c in L:
        y1=top(T); y0=num(T.get('min_height')); 
        if y0 is None: y0=(num(T.get('building:min_level')) or 0)*3.5
        sh=SHAPE.get((T.get('roof:shape') or 'flat').lower(),''); rh=num(T.get('roof:height')) or (num(T.get('roof:levels')) or 0)*3
        R=math.sqrt(abs(area(s[0]))/math.pi)
        if not y1: continue
        if not T.get('height'): y1+=rh
        if sh and not rh:
            an=num(T.get('roof:angle')); rh=R*math.tan(math.radians(an)) if an and an<85 else R if sh in 'do' else min(R,(y1-y0)) if sh=='p' else min(R*.5,(y1-y0)*.5)
        if y1>d['h']*1.25+10 or y1<=y0: continue
        put(T,s,y0,y1,sh,min(rh,y1-y0) if sh else 0)
    mx=max([p[1]/10 for p in out],default=0); how='parts'
    if mx<d['h']*.55: # parts missing or only low ones
        how='none'; outl=[b for b in O if abs(area(b[1][0]))>4]
        if outl:
            b=max(outl,key=lambda b:(hk(b),abs(area(b[1][0])))); A=abs(area(b[1][0])); h=num(b[0].get('height')) or d['h']; h=h if .6*d['h']<h<1.15*d['h'] else d['h']; R=math.sqrt(A/math.pi)
            if re.search('pyramid',t,re.I) and 'skyscraper' not in t: out=[]; put(b[0],b[1],0,h,'p',h,'#c8ad7c'); how='pyramid'
            elif win and (A<9000 and h/R>1.6 or k.startswith('osm-')): out=[p for p in out if 0]; sh=SHAPE.get((b[0].get('roof:shape') or '').lower(),''); rh=num(b[0].get('roof:height')) or 0; put(b[0],b[1],0,h,sh if rh else '',rh); how='outline'
            elif re.search('tower|minaret|column|obelisk|lighthouse',t,re.I) and not re.search('church|cathedral|basilica|castle',t,re.I) and h/R>5: out=[]; how='shaft'; put(b[0],b[1],0,h,'t',h)
            else: out=[]
        else: out=[]
    if k.startswith('osm-') and int(k.split('-')[-1])%5<3: # not every block is glass: most of the plainer ones are concrete with windows
        for p in out: p[5]='b' if p[5]=='w' else p[5]
    return out,how
def step_bake():
    K.update(json.load(open("cand.json")))
    C=collections.Counter(); R={}; miss=[]
    for k in K:
        o,how=bake(k); C[how]+=1
        if o: R[k]=(o,how)
        else: miss.append((K[k]['s'],K[k]['n'],how))
    print(C,len(R),sum(len(o) for o,_ in R.values())); print(sorted(miss,key=lambda m:-m[0])[:70])
    json.dump(K,open('used.json','w')); json.dump(R,open('baked.json','w'),separators=(',',':')); print(os.path.getsize('baked.json')//1024,'KB')

def step_cells():
    from PIL import Image
    K=json.load(open('used.json'));R=json.load(open('baked.json'));Z=12;os.makedirs('tiles',exist_ok=True)
    def px(la,lo): n=2**Z*256;return (lo+180)/360*n,(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n
    T=set()
    for k in R: x,y=px(K[k]['lat'],K[k]['lon']);T.add((int(x//256),int(y//256)))
    def get(t):
        f=f'tiles/{t[0]}_{t[1]}.png'
        if not os.path.exists(f): subprocess.run(['curl','-s','-m','40','-f','-o',f,f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{t[0]}/{t[1]}.png'])
    with ThreadPoolExecutor(8) as x:list(x.map(get,T))
    def elev(la,lo):
        x,y=px(la,lo);im=Image.open(f'tiles/{int(x//256)}_{int(y//256)}.png').convert('RGB');v=[]
        for a in range(-3,4):
            for b in range(-3,4):
                p=im.getpixel((min(255,max(0,int(x%256)+a)),min(255,max(0,int(y%256)+b))));v.append(p[0]*256+p[1]+p[2]/256-32768)
        v.sort();return max(0,v[len(v)//4])
    C=collections.defaultdict(list)
    for k,(o,how) in R.items():
        d=K[k];C[f"{math.floor(d['lat']/5)*5}_{math.floor(d['lon']/5)*5}"].append([d['n'],round(d['lat'],6),round(d['lon'],6),round(d['h']),round(elev(d['lat'],d['lon'])),d['s'],o])
    os.makedirs(OUT,exist_ok=True)
    for f in os.listdir(OUT): os.remove(OUT+'/'+f)
    for c,l in C.items(): json.dump(sorted(l,key=lambda q:-q[5]),open(f'{OUT}/{c}.json','w'),separators=(',',':'),ensure_ascii=False)
    json.dump(sorted(C),open(OUT+'/index.json','w'),separators=(',',':'))
    S=[os.path.getsize(f'{OUT}/{c}.json')//1024 for c in C];print(len(C),'cells',sum(S),'KB, largest',sorted(S)[-5:])

if __name__=='__main__':
    os.makedirs(sys.argv[1],exist_ok=True); os.chdir(sys.argv[1])
    for s in sys.argv[2:] or ['list','shapes','auckland','bake','cells']: globals()['step_'+s]()
