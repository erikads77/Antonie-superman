"""Bakt echte dakvormen (3D BAG, LoD 2.2) voor het hele speelveld (het centrum van Zeist) naar zeist/bag.bin.
Bron: https://3dbag.nl (TU Delft 3D geoinformation, CC BY 4.0). Gebruik: python3 bake_bag.py <cachemap>"""
import json,math,sys,os,re,subprocess,time,zlib
import numpy as np, mapbox_earcut as earcut
LAT0,LON0=52.0865,5.2450
MX=111320*math.cos(math.radians(LAT0));MY=110574
HERE=os.path.dirname(os.path.abspath(__file__));CACHE=sys.argv[1]
def rd(lat,lon):
    p=0.36*(lat-52.15517440);l=0.36*(lon-5.38720621)
    x=155000+190094.945*l-11832.228*p*l-114.221*p**2*l-32.391*l**3-0.705*p-2.340*p**3*l-0.608*p*l**3-0.008*l**2+0.148*p**2*l**3
    y=463000+309056.544*p+3638.893*l**2+73.077*p**2-157.984*p*l**2+59.788*p**3+0.433*l-6.439*p**2*l**2-0.032*p*l+0.092*l**4-0.054*p*l**4
    return x,y
def wgs(x,y):
    dx=(x-155000)*1e-5;dy=(y-463000)*1e-5
    lat=52.15517440+(3235.65389*dy-32.58297*dx**2-0.24750*dy**2-0.84978*dx**2*dy-0.06550*dy**3-0.01709*dx**2*dy**2-0.00738*dx+0.00530*dx**4-0.00039*dx**2*dy**3+0.00033*dx**4*dy-0.00012*dx*dy)/3600
    lon=5.38720621+(5260.52916*dx+105.94684*dx*dy+2.45656*dx*dy**2-0.81885*dx**3+0.05594*dx*dy**3-0.05607*dx**3*dy+0.01199*dy-0.00256*dx**3*dy**2+0.00128*dx*dy**4+0.00022*dy**2-0.00022*dx**2+0.00026*dx**5)/3600
    return lat,lon
def local(x,y):
    lat,lon=wgs(x,y);return (lon-LON0)*MX,(lat-LAT0)*MY
def fetch(url,key):
    f=os.path.join(CACHE,key+'.json')
    if not os.path.exists(f):
        for attempt in range(4):
            r=subprocess.run(['curl','-s','-m','90','-A','map-dev-script','-o',f,'-w','%{http_code}',url],capture_output=True,text=True).stdout
            if r=='200': break
            time.sleep(2+attempt*3)
        time.sleep(.25)
    return json.load(open(f))
s=open(os.path.join(HERE,'..','data.js'),encoding='utf8').read();D=json.loads(s[s.index('window.ZDATA=')+13:-2])
# het hele speelveld (data.js: area), in vier tegels
ax0,ax1,ay0,ay1=D['area'];zones=[]
for i in range(2):
    for j in range(2):
        x0=ax0+(ax1-ax0)*i/2;x1=ax0+(ax1-ax0)*(i+1)/2;y0=ay0+(ay1-ay0)*j/2;y1=ay0+(ay1-ay0)*(j+1)/2
        zones.append(rd(LAT0+y0/MY,LON0+x0/MX)+rd(LAT0+y1/MY,LON0+x1/MX))
seen=set();chunks=[];rings=[];nb=0;nt=0
def tri(ring_sets,V):
    out=[]
    for rs in ring_sets:
        pts=[V[i] for r in rs for i in r]
        if len(pts)<3: continue
        P=np.array(pts);n=np.zeros(3)
        o=np.array([V[i] for i in rs[0]])
        for a,b in zip(o,np.roll(o,-1,axis=0)): n+=[(a[1]-b[1])*(a[2]+b[2]),(a[2]-b[2])*(a[0]+b[0]),(a[0]-b[0])*(a[1]+b[1])]
        ax=int(np.argmax(np.abs(n)));keep=[k for k in range(3) if k!=ax]
        ends=np.cumsum([len(r) for r in rs]).astype(np.uint32)
        idx=earcut.triangulate_float64(np.ascontiguousarray(P[:,keep]),ends)
        flat=[i for r in rs for i in r]
        out+=[flat[i] for i in idx]
    return out
for zi,z in enumerate(zones):
    url='https://api.3dbag.nl/collections/pand/items?bbox=%.0f,%.0f,%.0f,%.0f&limit=100'%z;page=0
    ox,oy=local((z[0]+z[2])/2,(z[1]+z[3])/2);ox=round(ox);oy=round(oy)
    ch={'o':[ox,oy],'rv':[],'ri':[],'rt':[],'wv':[],'wi':[],'wt':[]}
    while url:
        d=fetch(url,'z%d_%d'%(zi,page));page+=1
        if not d.get('features'): break
        T=d['metadata']['transform'];sc=T['scale'];tr=T['translate']
        for f in d.get('features',[]):
            if f['id'] in seen: continue
            seen.add(f['id'])
            V=[(v[0]*sc[0]+tr[0],v[1]*sc[1]+tr[1],v[2]*sc[2]+tr[2]) for v in f['vertices']]
            pand=f['CityObjects'][f['id']];at=pand['attributes']
            if (at.get('b3_opp_grond') or 0)<40 or at.get('b3_h_maaiveld') is None: continue
            g0=at['b3_h_maaiveld'];roof=[];wall=[]
            for cid in pand.get('children',[]):
                geo=[g for g in f['CityObjects'][cid]['geometry'] if g['lod']=='2.2']
                if not geo: continue
                g=geo[0];surf=g['semantics']['surfaces'];vals=g['semantics']['values']
                for si,shell in enumerate(g['boundaries']):
                    for fi,face in enumerate(shell):
                        t=surf[vals[si][fi]]['type']
                        if t=='GroundSurface': continue
                        (roof if t=='RoofSurface' else wall).append(face)
            if not roof: continue
            tint=zlib.crc32(f['id'].encode())%251
            for faces,kv,ki,kn in((roof,'rv','ri','rt'),(wall,'wv','wi','wt')):
                idx=tri(faces,V);m={};base=len(ch[kv])//3
                for i in idx:
                    if i not in m:
                        m[i]=len(m);x,y=local(V[i][0],V[i][1])
                        ch[kv]+=[round((x-ox)*10),round((y-oy)*10),max(0,round((V[i][2]-g0)*10))]
                    ch[ki].append(base+m[i])
                ch[kn]+=[tint]*len(m);nt+=len(idx)//3
            nb+=1
        url=next((l['href'] for l in d.get('links',[]) if l['rel']=='next'),None)
    c=[wgs(z[0]-2,z[1]-2),wgs(z[2]+2,z[1]-2),wgs(z[2]+2,z[3]+2),wgs(z[0]-2,z[3]+2)]
    ring=[[round(b,6),round(a,6)] for a,b in c];ring.append(ring[0]);rings.append([ring])
    if ch['rt']: chunks.append(ch)
    print('zone',zi,'pages',page,'buildings',nb,'tris',nt,flush=True)
import struct
meta={'zones':rings,'chunks':[]};blob=b''
def pad(b): return b+b'\0'*((4-len(b)%4)%4)
for ch in chunks:
    meta['chunks'].append({'o':ch['o'],'rv':len(ch['rt']),'ri':len(ch['ri']),'wv':len(ch['wt']),'wi':len(ch['wi'])})
    for kv,kt,ki in(('rv','rt','ri'),('wv','wt','wi')):
        blob+=pad(np.clip(np.array(ch[kv]),-32767,32767).astype('<i2').tobytes())+pad(np.array(ch[kt],dtype='u1').tobytes())+np.array(ch[ki],dtype='<u4').tobytes()
j=pad(json.dumps(meta,separators=(',',':')).encode())
# 3D BAG (LoD 2.2), (c) 3D BAG / TU Delft, CC BY 4.0. Indeling: u32 lengte van de JSON-kop, de kop, dan per zone dak en muur:
# punten (int16, decimeters t.o.v. o), tint per punt (uint8), driehoeken (uint32).
open(os.path.join(HERE,'..','bag.bin'),'wb').write(struct.pack('<I',len(j))+j+blob);print('bytes',4+len(j)+len(blob),'buildings',nb,'tris',nt)
