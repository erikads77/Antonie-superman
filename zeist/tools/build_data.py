import json,math,collections,re
LAT0,LON0=52.0865,5.2450
MX=111320*math.cos(math.radians(LAT0));MY=110574
def toM(lat,lon): return ((lon-LON0)*MX,(lat-LAT0)*MY)
ways=json.load(open('roads.json'))['elements']
MAJOR={'primary','secondary','tertiary','primary_link','secondary_link','tertiary_link'}
pos={};adj=collections.defaultdict(set);einfo={}
syn=[-1]
names=[];nidx={}
def nm(s):
    if s not in nidx: nidx[s]=len(names);names.append(s)
    return nidx[s]
for w in ways:
    t=w['tags']
    if t.get('access') in('private','no'): continue
    ids=w['nodes'];g=w['geometry'];info=(1 if t['highway'] in MAJOR else 0, nm(t.get('name','')))
    prev=None
    for i,(nid,p) in enumerate(zip(ids,g)):
        xy=toM(p['lat'],p['lon']);pos[nid]=xy
        if prev is not None:
            a=prev;pa=pos[a];d=math.dist(pa,xy);k=int(d//30)
            chain=[a]
            for j in range(1,k+1):
                f=j/(k+1);syn[0]-=1;sid=syn[0];pos[sid]=(pa[0]+(xy[0]-pa[0])*f,pa[1]+(xy[1]-pa[1])*f);chain.append(sid)
            chain.append(nid)
            for u,v in zip(chain,chain[1:]):
                if u!=v: adj[u].add(v);adj[v].add(u);einfo[(u,v)]=einfo[(v,u)]=info
        prev=nid
# grootste component
seen=set();best=[]
for s in adj:
    if s in seen: continue
    comp=[s];seen.add(s);q=[s]
    while q:
        u=q.pop()
        for v in adj[u]:
            if v not in seen: seen.add(v);comp.append(v);q.append(v)
    if len(comp)>len(best): best=comp
main=set(best);print('verts',len(adj),'main',len(main))
verts=list(main)
# grid voor snappen
grid=collections.defaultdict(list)
for v in verts:
    x,y=pos[v];grid[(int(x//60),int(y//60))].append(v)
def snap(x,y,maxd):
    b=None;bd=maxd;gx,gy=int(x//60),int(y//60);r=int(maxd//60)+1
    for i in range(gx-r,gx+r+1):
        for j in range(gy-r,gy+r+1):
            for v in grid.get((i,j),()):
                d=math.dist(pos[v],(x,y))
                if d<bd: bd=d;b=v
    return b
forced=set()
# POI's
EM={'pizza':'🍕','burger':'🍔','sushi':'🍣','japanese':'🍣','kebab':'🥙','turkish':'🥙','chinese':'🥡','asian':'🥡','thai':'🍜','indian':'🍛','italian':'🍝','ice_cream':'🍦','friture':'🍟','fish':'🐟','greek':'🥙','pancake':'🥞','chicken':'🍗','sandwich':'🥪','coffee_shop':'☕','mexican':'🌮','steak_house':'🥩','indonesian':'🍛','vietnamese':'🍜'}
pois=[];seenp=set()
for e in json.load(open('pois.json'))['elements']:
    t=e['tags'];lat=e.get('lat') or e['center']['lat'];lon=e.get('lon') or e['center']['lon']
    a=t.get('amenity');sh=t.get('shop');name=t.get('name') or t.get('brand')
    if not name: continue
    name=re.sub(r'\s+',' ',name).strip()[:28]
    if a in('restaurant','fast_food','cafe','ice_cream','pub','bar') or sh=='bakery':
        typ='f';em='🍽️'
        for c in (t.get('cuisine') or '').split(';'):
            if c.strip() in EM: em=EM[c.strip()];break
        else:
            em={'cafe':'☕','ice_cream':'🍦','pub':'🍺','bar':'🍹','fast_food':'🍟'}.get(a,'🥐' if sh=='bakery' else '🍽️')
        if a in('pub','bar'): continue
    elif t.get('tourism')=='hotel': typ='h';em='🏨'
    elif a=='fuel': typ='g';em='⛽'
    elif sh in('supermarket','convenience') and 'Faunaland' not in (t.get('name') or ''): typ='s';em='🛒'
    elif sh=='bicycle': typ='b';em='🔧'
    else: continue
    x,y=toM(lat,lon);v=snap(x,y,130)
    if v is None: continue
    key=(typ,name,v)
    if key in seenp: continue
    seenp.add(key);forced.add(v);pois.append([typ,em,name,v,round(x),round(y)])
LM=[["slot","Slot Zeist","🏰",52.078988,5.234202],["figi","Figi","🍿",52.081751,5.239340],["walkart","Walkartpark","🌳",52.084061,5.240535],["broeder","Broederplein","⛪",52.079734,5.237129],["belcour","Belcour","🛍️",52.086553,5.241658],["wilhelmina","Wilhelminapark","🦆",52.085811,5.246919],["herten","Hertenkamp","🦌",52.084543,5.255299],["bus","Busstation","🚌",52.089463,5.249794],["zwembad","Zwembad Dijnselburg","🏊",52.105873,5.240866],["saestum","Sportpark Saestum","⚽",52.089723,5.208156],["hockey","Schaerweijde","🏑",52.104075,5.265934],["knvb","KNVB Campus","🦁",52.087680,5.290455],["station","Station Driebergen-Zeist","🚆",52.066138,5.258770],["lflat","L-flat","🏢",52.101640,5.232710],["vollenhove","Winkelcentrum Vollenhove","🛒",52.100517,5.221709],["vrije","Stichtse Vrije School","🎨",52.099488,5.259613],["heide","Heidestein","🐑",52.074621,5.281399],["bos","Zeisterbos","🌲",52.089386,5.266512],["blikken","Blikkenburg","🛡️",52.073271,5.235284],["ccz","Christelijk College Zeist","🎒",52.076345,5.265694],["olz","Blikkenburgerlaan","📚",52.074737,5.242816],["breul","De Breul","🌿",52.069651,5.260695]]
for typ,em,name,lat,lon in (('p','🚓','Politiebureau Zeist',52.0840724,5.2375019),('t','🏛️','Gemeentehuis Zeist',52.0823808,5.2389682)):
    x,y=toM(lat,lon);v=snap(x,y,200);forced.add(v);pois.append([typ,em,name,v,round(x),round(y)])
for id_,name,em,lat,lon in LM:
    x,y=toM(lat,lon);v=snap(x,y,300)
    if v is None: print('no road',name);continue
    forced.add(v);pois.append(['l',em,name,v,round(x),round(y),id_])
# buslijnen: per lijnnummer de richting met de meeste haltes binnen het gebied
bn={e['id']:e for e in json.load(open('busnodes.json'))['elements']}
lines={}
for r in json.load(open('bus.json'))['elements']:
    if r['type']!='relation': continue
    t=r['tags'];ref=t.get('ref','')
    if ref not in('34','350','56','57','58','59','73','74','43'): continue
    seq=[]
    for m in r['members']:
        if m['type']!='node' or m['ref'] not in bn: continue
        n=bn[m['ref']];x,y=toM(n['lat'],n['lon']);v=snap(x,y,120)
        if v is None: continue
        name=n.get('tags',{}).get('name') or ''
        if seq and (seq[-1][0]==v or (name and seq[-1][1]==name)): 
            if name and not seq[-1][1]: seq[-1]=(seq[-1][0],name)
            continue
        seq.append((v,name))
    seq=[s_ for s_ in seq if s_[1]]
    if len(seq)>=4 and (ref not in lines or len(seq)>len(lines[ref][2])): lines[ref]=(t.get('from','').split(',')[0],t.get('to','').split(',')[0],seq)
stopname={}
for ref,(a,b,seq) in lines.items():
    for v,name in seq: forced.add(v);stopname[v]=name
# comprimeer
deg={v:len(adj[v]&main) for v in main}
isnode={v for v in main if deg[v]!=2 or v in forced}
nid={v:i for i,v in enumerate(sorted(isnode,key=lambda v:pos[v]))}
edges=[];done=set()
for a in isnode:
    for nb in adj[a]:
        if nb not in main or (a,nb) in done: continue
        path=[a,nb];done.add((a,nb))
        while path[-1] not in isnode:
            nx=[v for v in adj[path[-1]] if v!=path[-2] and v in main]
            if not nx: break
            path.append(nx[0])
        if path[-1] not in isnode: continue
        done.add((path[-1],path[-2]))
        if a==path[-1]: continue
        cls,name=einfo[(path[0],path[1])]
        mid=[]
        # vereenvoudig: laat synthetische tussenpunten op rechte stukken weg
        pts=[pos[v] for v in path]
        keep=[pts[0]]
        for i in range(1,len(pts)-1):
            ax,ay=keep[-1];bx,by=pts[i+1];px,py=pts[i]
            L=math.dist((ax,ay),(bx,by)) or 1
            off=abs((bx-ax)*(ay-py)-(ax-px)*(by-ay))/L
            if off>1.2 or math.dist(keep[-1],pts[i])>120: keep.append(pts[i])
        for p in keep[1:]: mid+= [round(p[0]),round(p[1])]
        edges.append([nid[a],nid[path[-1]],cls,name,mid])
nodes=[None]*len(nid)
for v,i in nid.items(): nodes[i]=[round(pos[v][0]),round(pos[v][1])]
for p in pois: p[3]=nid[p[3]]
bus=[[ref,a,b,[nid[v] for v,_ in seq]] for ref,(a,b,seq) in sorted(lines.items(),key=lambda kv:int(kv[0]))]
stops={nid[v]:n for v,n in stopname.items()}
print('bus',[(l[0],l[1],l[2],len(l[3])) for l in bus],len(stops))
print('nodes',len(nodes),'edges',len(edges),'pois',len(pois),collections.Counter(p[0] for p in pois))
out={'nodes':[c for n in nodes for c in n],'edges':edges,'names':names,'pois':pois,'bus':bus,'stops':stops}
s='// Stratennet en plekken van Zeist, afgeleid van OpenStreetMap (© OpenStreetMap-bijdragers, ODbL).\n// Gemaakt met een script; coördinaten in meters ten opzichte van 52.0865, 5.2450.\nwindow.ZDATA='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n'
s=s.replace('Diebergen','Driebergen')   # tikfout in de OSM-bron
open('/home/user/Antonie-superman/zeist/data.js','w').write(s);print(len(s.encode()))
